const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const { recordAuditLog } = require('./audit.service');

const LEARNER_SELECT = {
  id: true,
  learnerCode: true,
  dateOfBirth: true,
  gender: true,
  address: true,
  pickupAddress: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  prefersHomePickup: true,
  prefersWomanInstructor: true,
  parentAccessEnabled: true,
  parentEmail: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      phone: true,
      firstName: true,
      lastName: true,
      isActive: true,
      lastLoginAt: true,
    },
  },
  _count: {
    select: {
      enrollments: true,
      documents: true,
    },
  },
};

const formatLearner = (learner) => ({
  id: learner.id,
  learnerCode: learner.learnerCode,
  dateOfBirth: learner.dateOfBirth,
  gender: learner.gender,
  address: learner.address,
  pickupAddress: learner.pickupAddress,
  emergencyContactName: learner.emergencyContactName,
  emergencyContactPhone: learner.emergencyContactPhone,
  prefersHomePickup: learner.prefersHomePickup,
  prefersWomanInstructor: learner.prefersWomanInstructor,
  parentAccessEnabled: learner.parentAccessEnabled,
  parentEmail: learner.parentEmail,
  status: learner.status,
  createdAt: learner.createdAt,
  updatedAt: learner.updatedAt,
  user: learner.user
    ? {
        ...learner.user,
        fullName: `${learner.user.firstName} ${learner.user.lastName}`.trim(),
      }
    : null,
  enrollmentCount: learner._count?.enrollments ?? 0,
  documentCount: learner._count?.documents ?? 0,
});

const parseDateOnly = (str) => (str ? new Date(`${str}T00:00:00.000Z`) : null);

const listLearners = async ({ page = 1, limit = 10, search, status }) => {
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { learnerCode: { contains: search, mode: 'insensitive' } },
      { user: { firstName: { contains: search, mode: 'insensitive' } } },
      { user: { lastName: { contains: search, mode: 'insensitive' } } },
      { user: { email: { contains: search, mode: 'insensitive' } } },
      { user: { phone: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, items, grouped] = await Promise.all([
    prisma.learner.count({ where }),
    prisma.learner.findMany({
      where,
      select: LEARNER_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.learner.groupBy({
      by: ['status'],
      _count: { status: true },
    }),
  ]);

  const countsByStatus = grouped.reduce((acc, row) => {
    acc[row.status] = row._count.status;
    return acc;
  }, {});

  return {
    items: items.map(formatLearner),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    countsByStatus,
  };
};

const getLearnerDetail = async ({ learnerId, requester }) => {
  const learner = await prisma.learner.findUnique({
    where: { id: learnerId },
    select: {
      ...LEARNER_SELECT,
      enrollments: {
        orderBy: { enrolledAt: 'desc' },
        select: {
          id: true,
          enrollmentCode: true,
          status: true,
          agreedFeeInr: true,
          lessonsTotal: true,
          lessonsUsed: true,
          simulatorSessionsTotal: true,
          simulatorSessionsUsed: true,
          prefersHomePickup: true,
          prefersWomanInstructor: true,
          enrolledAt: true,
          completedAt: true,
          notes: true,
          course: {
            select: {
              id: true,
              code: true,
              name: true,
              vehicleCategory: true,
              lessonDurationMinutes: true,
            },
          },
        },
      },
      documents: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          documentType: true,
          fileName: true,
          mimeType: true,
          fileSizeBytes: true,
          documentNumber: true,
          verificationStatus: true,
          rejectionReason: true,
          expiryDate: true,
          verifiedAt: true,
          createdAt: true,
          verifiedBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      },
    },
  });

  if (!learner) {
    throw new AppError('Learner profile not found.', 404, 'LEARNER_NOT_FOUND');
  }

  // Enforce ownership: LEARNER may only view their own profile; INSTRUCTOR/others rejected until Phase 4 assignment
  const requesterRole = requester.role.name;
  if (requesterRole === 'LEARNER' && learner.user.id !== requester.id) {
    throw new AppError('You do not have permission to view this learner profile.', 403, 'FORBIDDEN');
  }
  if (!['ADMIN', 'STAFF', 'LEARNER'].includes(requesterRole)) {
    throw new AppError('Access restricted to authorized personnel.', 403, 'FORBIDDEN');
  }

  return {
    ...formatLearner(learner),
    enrollments: learner.enrollments.map((e) => ({
      ...e,
      agreedFeeInr: Number(e.agreedFeeInr),
    })),
    documents: learner.documents,
  };
};

const getMyLearnerProfile = async (userId) => {
  const learner = await prisma.learner.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!learner) {
    throw new AppError('Learner profile not found for this account.', 404, 'LEARNER_NOT_FOUND');
  }
  return getLearnerDetail({
    learnerId: learner.id,
    requester: { id: userId, role: { name: 'LEARNER' } },
  });
};

const registerLearnerByStaff = async ({ payload, actorId, ipAddress }) => {
  const existingEmail = await prisma.user.findUnique({ where: { email: payload.email } });
  if (existingEmail) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_TAKEN');
  }

  const normalizedPhone = payload.phone ? payload.phone.trim() : null;
  if (normalizedPhone) {
    const existingPhone = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
    if (existingPhone) {
      throw new AppError('An account with this phone number already exists.', 409, 'PHONE_TAKEN');
    }
  }

  const learnerRole = await prisma.role.findUnique({ where: { name: 'LEARNER' } });
  if (!learnerRole) {
    throw new AppError('LEARNER role not initialized. Run seed script.', 500, 'ROLES_NOT_SEEDED');
  }

  let selectedCourse = null;
  if (payload.courseId) {
    selectedCourse = await prisma.course.findUnique({ where: { id: payload.courseId } });
    if (!selectedCourse || !selectedCourse.isActive) {
      throw new AppError('Selected course is unavailable.', 400, 'COURSE_UNAVAILABLE');
    }
  }

  const passwordHash = await bcrypt.hash(payload.password, env.bcryptSaltRounds);

  // Atomic nested write: creates User + Learner + optional initial Enrollment in one round-trip
  const createdUser = await prisma.user.create({
    data: {
      roleId: learnerRole.id,
      email: payload.email,
      phone: normalizedPhone,
      firstName: payload.firstName,
      lastName: payload.lastName,
      passwordHash,
      isActive: true,
      learner: {
        create: {
          learnerCode: generateCode('LRN'),
          dateOfBirth: parseDateOnly(payload.dateOfBirth),
          gender: payload.gender || null,
          address: payload.address || null,
          pickupAddress: payload.pickupAddress || null,
          emergencyContactName: payload.emergencyContactName || null,
          emergencyContactPhone: payload.emergencyContactPhone || null,
          prefersHomePickup: Boolean(payload.prefersHomePickup),
          prefersWomanInstructor: Boolean(payload.prefersWomanInstructor),
          parentAccessEnabled: Boolean(payload.parentAccessEnabled),
          parentEmail: payload.parentEmail || null,
          status: 'ACTIVE',
          ...(selectedCourse
            ? {
                enrollments: {
                  create: {
                    enrollmentCode: generateCode('ENR'),
                    courseId: selectedCourse.id,
                    status: 'ACTIVE',
                    agreedFeeInr: selectedCourse.feeInr,
                    lessonsTotal: selectedCourse.totalLessons,
                    simulatorSessionsTotal: selectedCourse.simulatorSessions,
                    prefersHomePickup: Boolean(payload.prefersHomePickup),
                    prefersWomanInstructor: Boolean(payload.prefersWomanInstructor),
                  },
                },
              }
            : {}),
        },
      },
    },
    include: {
      learner: {
        select: LEARNER_SELECT,
      },
    },
  });

  await recordAuditLog({
    actorId,
    action: 'LEARNER_REGISTER',
    entityType: 'Learner',
    entityId: createdUser.learner.id,
    metadata: {
      learnerCode: createdUser.learner.learnerCode,
      courseCode: selectedCourse?.code || null,
    },
    ipAddress,
  });

  return formatLearner(createdUser.learner);
};

const updateLearnerProfile = async ({ learnerId, payload, requester, ipAddress }) => {
  const existing = await prisma.learner.findUnique({
    where: { id: learnerId },
    include: { user: true },
  });

  if (!existing) {
    throw new AppError('Learner profile not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const requesterRole = requester.role.name;
  if (requesterRole === 'LEARNER' && existing.userId !== requester.id) {
    throw new AppError('You do not have permission to update this profile.', 403, 'FORBIDDEN');
  }

  const normalizedPhone =
    payload.phone !== undefined ? (payload.phone ? payload.phone.trim() : null) : undefined;

  const updated = await prisma.learner.update({
    where: { id: learnerId },
    data: {
      ...(payload.dateOfBirth !== undefined
        ? { dateOfBirth: payload.dateOfBirth ? parseDateOnly(payload.dateOfBirth) : null }
        : {}),
      ...(payload.gender !== undefined ? { gender: payload.gender } : {}),
      ...(payload.address !== undefined ? { address: payload.address || null } : {}),
      ...(payload.pickupAddress !== undefined
        ? { pickupAddress: payload.pickupAddress || null }
        : {}),
      ...(payload.emergencyContactName !== undefined
        ? { emergencyContactName: payload.emergencyContactName || null }
        : {}),
      ...(payload.emergencyContactPhone !== undefined
        ? { emergencyContactPhone: payload.emergencyContactPhone || null }
        : {}),
      ...(payload.prefersHomePickup !== undefined
        ? { prefersHomePickup: payload.prefersHomePickup }
        : {}),
      ...(payload.prefersWomanInstructor !== undefined
        ? { prefersWomanInstructor: payload.prefersWomanInstructor }
        : {}),
      ...(payload.parentAccessEnabled !== undefined
        ? { parentAccessEnabled: payload.parentAccessEnabled }
        : {}),
      ...(payload.parentEmail !== undefined ? { parentEmail: payload.parentEmail || null } : {}),
      ...(payload.firstName !== undefined ||
      payload.lastName !== undefined ||
      normalizedPhone !== undefined
        ? {
            user: {
              update: {
                ...(payload.firstName !== undefined ? { firstName: payload.firstName } : {}),
                ...(payload.lastName !== undefined ? { lastName: payload.lastName } : {}),
                ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
              },
            },
          }
        : {}),
    },
    select: LEARNER_SELECT,
  });

  await recordAuditLog({
    actorId: requester.id,
    action: 'LEARNER_PROFILE_UPDATE',
    entityType: 'Learner',
    entityId: updated.id,
    ipAddress,
  });

  return formatLearner(updated);
};

const updateLearnerStatus = async ({ learnerId, status, actorId, ipAddress }) => {
  const existing = await prisma.learner.findUnique({ where: { id: learnerId } });
  if (!existing) {
    throw new AppError('Learner profile not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const updated = await prisma.learner.update({
    where: { id: learnerId },
    data: { status },
    select: LEARNER_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'LEARNER_STATUS_UPDATE',
    entityType: 'Learner',
    entityId: updated.id,
    metadata: { previousStatus: existing.status, newStatus: status },
    ipAddress,
  });

  return formatLearner(updated);
};

module.exports = {
  listLearners,
  getLearnerDetail,
  getMyLearnerProfile,
  registerLearnerByStaff,
  updateLearnerProfile,
  updateLearnerStatus,
};
