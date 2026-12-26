const crypto = require('crypto');
const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const { recordAuditLog } = require('./audit.service');

const ENQUIRY_SELECT = {
  id: true,
  enquiryCode: true,
  fullName: true,
  email: true,
  phone: true,
  source: true,
  status: true,
  prefersHomePickup: true,
  prefersWomanInstructor: true,
  notes: true,
  followUpDate: true,
  convertedAt: true,
  convertedLearnerId: true,
  createdAt: true,
  updatedAt: true,
  interestedCourse: {
    select: {
      id: true,
      code: true,
      name: true,
      feeInr: true,
    },
  },
  assignedTo: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
    },
  },
  convertedLearner: {
    select: {
      id: true,
      learnerCode: true,
    },
  },
};

const formatEnquiry = (enquiry) => ({
  ...enquiry,
  interestedCourse: enquiry.interestedCourse
    ? {
        ...enquiry.interestedCourse,
        feeInr: Number(enquiry.interestedCourse.feeInr),
      }
    : null,
});

const parseDateOnly = (dateStr) => (dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : null);

const splitFullName = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/);
  const firstName = parts[0] || 'Learner';
  const lastName = parts.slice(1).join(' ') || '-';
  return { firstName, lastName };
};

const listEnquiries = async ({ page = 1, limit = 10, search, status }) => {
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { enquiryCode: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, items, grouped] = await Promise.all([
    prisma.enquiry.count({ where }),
    prisma.enquiry.findMany({
      where,
      select: ENQUIRY_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.enquiry.groupBy({
      by: ['status'],
      _count: { status: true },
    }),
  ]);

  const countsByStatus = grouped.reduce((acc, row) => {
    acc[row.status] = row._count.status;
    return acc;
  }, {});

  return {
    items: items.map(formatEnquiry),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    countsByStatus,
  };
};

const createEnquiry = async ({ payload, actorId, ipAddress }) => {
  const enquiry = await prisma.enquiry.create({
    data: {
      enquiryCode: generateCode('ENQ'),
      fullName: payload.fullName,
      email: payload.email || null,
      phone: payload.phone,
      source: payload.source || 'WALK_IN',
      status: 'NEW',
      interestedCourseId: payload.interestedCourseId || null,
      prefersHomePickup: Boolean(payload.prefersHomePickup),
      prefersWomanInstructor: Boolean(payload.prefersWomanInstructor),
      notes: payload.notes || null,
      followUpDate: parseDateOnly(payload.followUpDate),
      assignedToId: actorId || null,
    },
    select: ENQUIRY_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'ENQUIRY_CREATE',
    entityType: 'Enquiry',
    entityId: enquiry.id,
    metadata: { enquiryCode: enquiry.enquiryCode, source: enquiry.source },
    ipAddress,
  });

  return formatEnquiry(enquiry);
};

const updateEnquiry = async ({ id, payload, actorId, ipAddress }) => {
  const existing = await prisma.enquiry.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Enquiry not found.', 404, 'ENQUIRY_NOT_FOUND');
  }
  if (existing.status === 'CONVERTED' && payload.status && payload.status !== 'CONVERTED') {
    throw new AppError('A converted enquiry status cannot be changed.', 400, 'ENQUIRY_CONVERTED');
  }

  const enquiry = await prisma.enquiry.update({
    where: { id },
    data: {
      ...(payload.fullName !== undefined ? { fullName: payload.fullName } : {}),
      ...(payload.email !== undefined ? { email: payload.email || null } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
      ...(payload.source !== undefined ? { source: payload.source } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.interestedCourseId !== undefined
        ? { interestedCourseId: payload.interestedCourseId || null }
        : {}),
      ...(payload.prefersHomePickup !== undefined
        ? { prefersHomePickup: payload.prefersHomePickup }
        : {}),
      ...(payload.prefersWomanInstructor !== undefined
        ? { prefersWomanInstructor: payload.prefersWomanInstructor }
        : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes || null } : {}),
      ...(payload.followUpDate !== undefined
        ? { followUpDate: payload.followUpDate ? parseDateOnly(payload.followUpDate) : null }
        : {}),
      ...(payload.assignedToId !== undefined ? { assignedToId: payload.assignedToId || null } : {}),
    },
    select: ENQUIRY_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'ENQUIRY_UPDATE',
    entityType: 'Enquiry',
    entityId: enquiry.id,
    metadata: { status: enquiry.status },
    ipAddress,
  });

  return formatEnquiry(enquiry);
};

const convertEnquiryToEnrollment = async ({ id, payload, actorId, ipAddress }) => {
  const [enquiry, course, learnerRole] = await Promise.all([
    prisma.enquiry.findUnique({ where: { id } }),
    prisma.course.findUnique({ where: { id: payload.courseId } }),
    prisma.role.findUnique({ where: { name: 'LEARNER' } }),
  ]);

  if (!enquiry) {
    throw new AppError('Enquiry not found.', 404, 'ENQUIRY_NOT_FOUND');
  }
  if (enquiry.status === 'CONVERTED') {
    throw new AppError('This enquiry has already been converted.', 409, 'ALREADY_CONVERTED');
  }
  if (!course || !course.isActive) {
    throw new AppError('Selected course is not available.', 400, 'COURSE_UNAVAILABLE');
  }
  if (!learnerRole) {
    throw new AppError('LEARNER role not initialized. Run seed script.', 500, 'ROLES_NOT_SEEDED');
  }

  // Reuse an existing learner account if the email matches; otherwise create one atomically
  const existingUser = await prisma.user.findUnique({
    where: { email: payload.email },
    include: { role: true, learner: true },
  });

  let passwordHash = null;
  let generatedTempPassword = null;
  if (!existingUser) {
    generatedTempPassword =
      payload.tempPassword || `Fg@${crypto.randomBytes(4).toString('hex')}1A`;
    passwordHash = await bcrypt.hash(generatedTempPassword, env.bcryptSaltRounds);
  } else if (existingUser.role.name !== 'LEARNER' || !existingUser.learner) {
    throw new AppError(
      'This email belongs to a non-learner account and cannot be converted as a learner.',
      409,
      'EMAIL_ROLE_CONFLICT'
    );
  }

  const agreedFee = payload.agreedFeeInr ?? Number(course.feeInr);
  const homePickup = payload.prefersHomePickup ?? enquiry.prefersHomePickup;
  const womanInstructor = payload.prefersWomanInstructor ?? enquiry.prefersWomanInstructor;

  const result = await prisma.$transaction(
    async (tx) => {
      let learner = existingUser?.learner || null;

      if (!learner) {
        const { firstName, lastName } = splitFullName(enquiry.fullName);
        const createdUser = await tx.user.create({
          data: {
            roleId: learnerRole.id,
            email: payload.email,
            phone: enquiry.phone,
            firstName,
            lastName,
            passwordHash,
            isActive: true,
            learner: {
              create: {
                learnerCode: generateCode('LRN'),
                prefersHomePickup: homePickup,
                prefersWomanInstructor: womanInstructor,
                pickupAddress: payload.pickupAddress || null,
                status: 'ACTIVE',
              },
            },
          },
          include: { learner: true },
        });
        learner = createdUser.learner;
      }

      const enrollment = await tx.enrollment.create({
        data: {
          enrollmentCode: generateCode('ENR'),
          learnerId: learner.id,
          courseId: course.id,
          status: 'ACTIVE',
          agreedFeeInr: agreedFee,
          lessonsTotal: course.totalLessons,
          simulatorSessionsTotal: course.simulatorSessions,
          prefersHomePickup: homePickup,
          prefersWomanInstructor: womanInstructor,
          notes: payload.notes || enquiry.notes || null,
        },
        include: {
          course: { select: { id: true, code: true, name: true, feeInr: true } },
        },
      });

      const updatedEnquiry = await tx.enquiry.update({
        where: { id: enquiry.id },
        data: {
          status: 'CONVERTED',
          convertedLearnerId: learner.id,
          convertedAt: new Date(),
          interestedCourseId: course.id,
        },
        select: ENQUIRY_SELECT,
      });

      return { updatedEnquiry, learner, enrollment };
    },
    { maxWait: 10000, timeout: 15000 }
  );

  await recordAuditLog({
    actorId,
    action: 'ENQUIRY_CONVERT_TO_ENROLLMENT',
    entityType: 'Enquiry',
    entityId: enquiry.id,
    metadata: {
      enquiryCode: enquiry.enquiryCode,
      learnerCode: result.learner.learnerCode,
      enrollmentCode: result.enrollment.enrollmentCode,
      courseCode: course.code,
    },
    ipAddress,
  });

  return {
    enquiry: formatEnquiry(result.updatedEnquiry),
    learner: result.learner,
    enrollment: {
      ...result.enrollment,
      agreedFeeInr: Number(result.enrollment.agreedFeeInr),
      course: {
        ...result.enrollment.course,
        feeInr: Number(result.enrollment.course.feeInr),
      },
    },
    tempPasswordIssued: Boolean(generatedTempPassword),
    ...(payload.tempPassword ? {} : generatedTempPassword ? { tempPassword: generatedTempPassword } : {}),
  };
};

module.exports = {
  listEnquiries,
  createEnquiry,
  updateEnquiry,
  convertEnquiryToEnrollment,
};
