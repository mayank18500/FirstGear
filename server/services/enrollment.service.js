const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const { recordAuditLog } = require('./audit.service');

const ENROLLMENT_SELECT = {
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
  learner: {
    select: {
      id: true,
      learnerCode: true,
      user: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
        },
      },
    },
  },
  course: {
    select: {
      id: true,
      code: true,
      name: true,
      vehicleCategory: true,
      lessonDurationMinutes: true,
      feeInr: true,
    },
  },
};

const formatEnrollment = (item) => ({
  ...item,
  agreedFeeInr: Number(item.agreedFeeInr),
  learner: item.learner
    ? {
        ...item.learner,
        fullName: `${item.learner.user.firstName} ${item.learner.user.lastName}`.trim(),
        email: item.learner.user.email,
        phone: item.learner.user.phone,
        user: undefined,
      }
    : null,
  course: item.course
    ? {
        ...item.course,
        feeInr: Number(item.course.feeInr),
      }
    : null,
});

const listEnrollments = async ({ page = 1, limit = 10, learnerId, courseId, status, requester }) => {
  const where = {};
  if (requester.role.name === 'LEARNER') {
    if (!requester.learner?.id) {
      return {
        items: [],
        pagination: { page, limit, total: 0, totalPages: 1 },
      };
    }
    where.learnerId = requester.learner.id;
  } else if (learnerId) {
    where.learnerId = learnerId;
  }

  if (courseId) where.courseId = courseId;
  if (status) where.status = status;

  const skip = (page - 1) * limit;

  const [total, items] = await Promise.all([
    prisma.enrollment.count({ where }),
    prisma.enrollment.findMany({
      where,
      select: ENROLLMENT_SELECT,
      orderBy: { enrolledAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    items: items.map(formatEnrollment),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const createEnrollment = async ({ payload, actorId, ipAddress }) => {
  const [learner, course] = await Promise.all([
    prisma.learner.findUnique({ where: { id: payload.learnerId } }),
    prisma.course.findUnique({ where: { id: payload.courseId } }),
  ]);

  if (!learner) {
    throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');
  }
  if (!course || !course.isActive) {
    throw new AppError('Selected course is not active or does not exist.', 400, 'COURSE_UNAVAILABLE');
  }

  const enrollment = await prisma.enrollment.create({
    data: {
      enrollmentCode: generateCode('ENR'),
      learnerId: learner.id,
      courseId: course.id,
      status: 'ACTIVE',
      agreedFeeInr: payload.agreedFeeInr ?? course.feeInr,
      lessonsTotal: course.totalLessons,
      simulatorSessionsTotal: course.simulatorSessions,
      prefersHomePickup: payload.prefersHomePickup ?? learner.prefersHomePickup,
      prefersWomanInstructor: payload.prefersWomanInstructor ?? learner.prefersWomanInstructor,
      notes: payload.notes || null,
    },
    select: ENROLLMENT_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'ENROLLMENT_CREATE',
    entityType: 'Enrollment',
    entityId: enrollment.id,
    metadata: {
      enrollmentCode: enrollment.enrollmentCode,
      learnerCode: learner.learnerCode,
      courseCode: course.code,
    },
    ipAddress,
  });

  return formatEnrollment(enrollment);
};

const updateEnrollmentStatus = async ({ id, payload, actorId, ipAddress }) => {
  const existing = await prisma.enrollment.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Enrollment not found.', 404, 'ENROLLMENT_NOT_FOUND');
  }

  const enrollment = await prisma.enrollment.update({
    where: { id },
    data: {
      status: payload.status,
      ...(payload.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
    },
    select: ENROLLMENT_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'ENROLLMENT_STATUS_UPDATE',
    entityType: 'Enrollment',
    entityId: enrollment.id,
    metadata: { previousStatus: existing.status, newStatus: payload.status },
    ipAddress,
  });

  return formatEnrollment(enrollment);
};

module.exports = {
  listEnrollments,
  createEnrollment,
  updateEnrollmentStatus,
};
