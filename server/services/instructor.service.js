const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const { recordAuditLog } = require('./audit.service');

const INSTRUCTOR_SELECT = {
  id: true,
  employeeCode: true,
  gender: true,
  licenceNumber: true,
  licenceExpiryDate: true,
  vehicleCategory: true,
  specialization: true,
  shiftStart: true,
  shiftEnd: true,
  baseSalaryInr: true,
  isActive: true,
  joinedAt: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      isActive: true,
    },
  },
  _count: {
    select: { lessons: true },
  },
};

const formatInstructor = (item) => ({
  ...item,
  baseSalaryInr: item.baseSalaryInr !== null ? Number(item.baseSalaryInr) : null,
  lessonCount: item._count?.lessons ?? 0,
  user: item.user
    ? {
        ...item.user,
        fullName: `${item.user.firstName} ${item.user.lastName}`.trim(),
      }
    : null,
  _count: undefined,
});

const listInstructors = async ({ search, vehicleCategory, gender, isActive }) => {
  const where = {};
  if (vehicleCategory) where.vehicleCategory = vehicleCategory;
  if (gender) where.gender = gender;
  if (isActive !== undefined) where.isActive = isActive === 'true';
  if (search) {
    where.OR = [
      { employeeCode: { contains: search, mode: 'insensitive' } },
      { user: { firstName: { contains: search, mode: 'insensitive' } } },
      { user: { lastName: { contains: search, mode: 'insensitive' } } },
      { user: { email: { contains: search, mode: 'insensitive' } } },
    ];
  }

  const items = await prisma.instructor.findMany({
    where,
    select: INSTRUCTOR_SELECT,
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });

  return items.map(formatInstructor);
};

const createInstructor = async ({ payload, actorId, ipAddress }) => {
  if (payload.shiftEnd <= payload.shiftStart) {
    throw new AppError('Shift end time must be after shift start time.', 400, 'INVALID_SHIFT');
  }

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

  const role = await prisma.role.findUnique({ where: { name: 'INSTRUCTOR' } });
  if (!role) {
    throw new AppError('INSTRUCTOR role not seeded.', 500, 'ROLES_NOT_SEEDED');
  }

  const passwordHash = await bcrypt.hash(payload.password, env.bcryptSaltRounds);

  const createdUser = await prisma.user.create({
    data: {
      roleId: role.id,
      email: payload.email,
      phone: normalizedPhone,
      firstName: payload.firstName,
      lastName: payload.lastName,
      passwordHash,
      isActive: true,
      instructor: {
        create: {
          employeeCode: generateCode('INS'),
          gender: payload.gender || null,
          licenceNumber: payload.licenceNumber || null,
          licenceExpiryDate: payload.licenceExpiryDate
            ? new Date(`${payload.licenceExpiryDate}T00:00:00.000Z`)
            : null,
          vehicleCategory: payload.vehicleCategory,
          specialization: payload.specialization || null,
          shiftStart: payload.shiftStart,
          shiftEnd: payload.shiftEnd,
          baseSalaryInr: payload.baseSalaryInr ?? null,
          isActive: true,
        },
      },
    },
    include: {
      instructor: { select: INSTRUCTOR_SELECT },
    },
  });

  await recordAuditLog({
    actorId,
    action: 'INSTRUCTOR_CREATE',
    entityType: 'Instructor',
    entityId: createdUser.instructor.id,
    metadata: { employeeCode: createdUser.instructor.employeeCode },
    ipAddress,
  });

  return formatInstructor(createdUser.instructor);
};

const updateInstructor = async ({ id, payload, actorId, ipAddress }) => {
  const existing = await prisma.instructor.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Instructor not found.', 404, 'INSTRUCTOR_NOT_FOUND');
  }

  const nextStart = payload.shiftStart || existing.shiftStart;
  const nextEnd = payload.shiftEnd || existing.shiftEnd;
  if (nextEnd <= nextStart) {
    throw new AppError('Shift end time must be after shift start time.', 400, 'INVALID_SHIFT');
  }

  const normalizedPhone =
    payload.phone !== undefined ? (payload.phone ? payload.phone.trim() : null) : undefined;

  const updated = await prisma.instructor.update({
    where: { id },
    data: {
      ...(payload.gender !== undefined ? { gender: payload.gender } : {}),
      ...(payload.licenceNumber !== undefined
        ? { licenceNumber: payload.licenceNumber || null }
        : {}),
      ...(payload.licenceExpiryDate !== undefined
        ? {
            licenceExpiryDate: payload.licenceExpiryDate
              ? new Date(`${payload.licenceExpiryDate}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...(payload.vehicleCategory !== undefined ? { vehicleCategory: payload.vehicleCategory } : {}),
      ...(payload.specialization !== undefined
        ? { specialization: payload.specialization || null }
        : {}),
      ...(payload.shiftStart !== undefined ? { shiftStart: payload.shiftStart } : {}),
      ...(payload.shiftEnd !== undefined ? { shiftEnd: payload.shiftEnd } : {}),
      ...(payload.baseSalaryInr !== undefined ? { baseSalaryInr: payload.baseSalaryInr } : {}),
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
      ...(payload.firstName !== undefined ||
      payload.lastName !== undefined ||
      normalizedPhone !== undefined ||
      payload.isActive !== undefined
        ? {
            user: {
              update: {
                ...(payload.firstName !== undefined ? { firstName: payload.firstName } : {}),
                ...(payload.lastName !== undefined ? { lastName: payload.lastName } : {}),
                ...(normalizedPhone !== undefined ? { phone: normalizedPhone } : {}),
                ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
              },
            },
          }
        : {}),
    },
    select: INSTRUCTOR_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'INSTRUCTOR_UPDATE',
    entityType: 'Instructor',
    entityId: updated.id,
    metadata: { isActive: updated.isActive, shift: `${updated.shiftStart}-${updated.shiftEnd}` },
    ipAddress,
  });

  return formatInstructor(updated);
};

module.exports = {
  listInstructors,
  createInstructor,
  updateInstructor,
};
