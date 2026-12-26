const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { recordAuditLog } = require('./audit.service');

const COURSE_SELECT = {
  id: true,
  code: true,
  name: true,
  description: true,
  vehicleCategory: true,
  feeInr: true,
  isPerLesson: true,
  totalLessons: true,
  lessonDurationMinutes: true,
  includesHomePickup: true,
  includesTheory: true,
  simulatorSessions: true,
  includesLicenceAssistance: true,
  includesRtoBooking: true,
  includesTestVehicle: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: { enrollments: true },
  },
};

const formatCourse = (course) => ({
  ...course,
  feeInr: Number(course.feeInr),
  enrollmentCount: course._count?.enrollments ?? 0,
  _count: undefined,
});

const listActiveCourses = async ({ includeInactive = false } = {}) => {
  const courses = await prisma.course.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ isActive: 'desc' }, { feeInr: 'asc' }],
    select: COURSE_SELECT,
  });

  return courses.map(formatCourse);
};

const getCourseById = async (id) => {
  const course = await prisma.course.findUnique({
    where: { id },
    select: COURSE_SELECT,
  });
  if (!course) {
    throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
  }
  return formatCourse(course);
};

const createCourse = async ({ payload, actorId, ipAddress }) => {
  const course = await prisma.course.create({
    data: {
      code: payload.code,
      name: payload.name,
      description: payload.description || null,
      vehicleCategory: payload.vehicleCategory,
      feeInr: payload.feeInr,
      isPerLesson: payload.isPerLesson ?? false,
      totalLessons: payload.totalLessons,
      lessonDurationMinutes: payload.lessonDurationMinutes,
      includesHomePickup: payload.includesHomePickup ?? false,
      includesTheory: payload.includesTheory ?? false,
      simulatorSessions: payload.simulatorSessions ?? 0,
      includesLicenceAssistance: payload.includesLicenceAssistance ?? false,
      includesRtoBooking: payload.includesRtoBooking ?? false,
      includesTestVehicle: payload.includesTestVehicle ?? false,
      isActive: payload.isActive ?? true,
    },
    select: COURSE_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'COURSE_CREATE',
    entityType: 'Course',
    entityId: course.id,
    metadata: { code: course.code, name: course.name, feeInr: Number(course.feeInr) },
    ipAddress,
  });

  return formatCourse(course);
};

const updateCourse = async ({ id, payload, actorId, ipAddress }) => {
  const existing = await prisma.course.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
  }

  const course = await prisma.course.update({
    where: { id },
    data: {
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.description !== undefined ? { description: payload.description || null } : {}),
      ...(payload.vehicleCategory !== undefined ? { vehicleCategory: payload.vehicleCategory } : {}),
      ...(payload.feeInr !== undefined ? { feeInr: payload.feeInr } : {}),
      ...(payload.isPerLesson !== undefined ? { isPerLesson: payload.isPerLesson } : {}),
      ...(payload.totalLessons !== undefined ? { totalLessons: payload.totalLessons } : {}),
      ...(payload.lessonDurationMinutes !== undefined
        ? { lessonDurationMinutes: payload.lessonDurationMinutes }
        : {}),
      ...(payload.includesHomePickup !== undefined
        ? { includesHomePickup: payload.includesHomePickup }
        : {}),
      ...(payload.includesTheory !== undefined ? { includesTheory: payload.includesTheory } : {}),
      ...(payload.simulatorSessions !== undefined
        ? { simulatorSessions: payload.simulatorSessions }
        : {}),
      ...(payload.includesLicenceAssistance !== undefined
        ? { includesLicenceAssistance: payload.includesLicenceAssistance }
        : {}),
      ...(payload.includesRtoBooking !== undefined
        ? { includesRtoBooking: payload.includesRtoBooking }
        : {}),
      ...(payload.includesTestVehicle !== undefined
        ? { includesTestVehicle: payload.includesTestVehicle }
        : {}),
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
    },
    select: COURSE_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'COURSE_UPDATE',
    entityType: 'Course',
    entityId: course.id,
    metadata: { code: course.code, isActive: course.isActive },
    ipAddress,
  });

  return formatCourse(course);
};

module.exports = {
  listActiveCourses,
  getCourseById,
  createCourse,
  updateCourse,
};
