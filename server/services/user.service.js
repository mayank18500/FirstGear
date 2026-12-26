const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const { SAFE_USER_SELECT, formatUser } = require('./auth.service');
const { recordAuditLog } = require('./audit.service');

const listUsers = async ({ page = 1, limit = 10, search, role }) => {
  const where = {};

  if (role) {
    where.role = { name: role };
  }

  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [total, users, roleCounts] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: SAFE_USER_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.role.findMany({
      select: {
        name: true,
        _count: { select: { users: true } },
      },
    }),
  ]);

  const countsByRole = roleCounts.reduce((acc, r) => {
    acc[r.name] = r._count.users;
    return acc;
  }, {});

  return {
    items: users.map(formatUser),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    countsByRole,
  };
};

const createUserByAdmin = async ({ payload, actorId, ipAddress }) => {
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

  const roleRecord = await prisma.role.findUnique({ where: { name: payload.role } });
  if (!roleRecord) {
    throw new AppError(`Role "${payload.role}" not found. Run database seed first.`, 400, 'ROLE_NOT_FOUND');
  }

  const passwordHash = await bcrypt.hash(payload.password, env.bcryptSaltRounds);

  const data = {
    roleId: roleRecord.id,
    email: payload.email,
    phone: normalizedPhone,
    firstName: payload.firstName,
    lastName: payload.lastName,
    passwordHash,
    isActive: true,
  };

  if (payload.role === 'LEARNER') {
    data.learner = {
      create: {
        learnerCode: generateCode('LRN'),
        gender: payload.gender || null,
        status: 'ACTIVE',
      },
    };
  } else if (payload.role === 'INSTRUCTOR') {
    data.instructor = {
      create: {
        employeeCode: generateCode('INS'),
        gender: payload.gender || null,
        vehicleCategory: payload.vehicleCategory || 'FOUR_WHEELER',
        shiftStart: payload.shiftStart || '06:00',
        shiftEnd: payload.shiftEnd || '14:00',
        isActive: true,
      },
    };
  } else if (payload.role === 'STAFF') {
    data.staff = {
      create: {
        employeeCode: generateCode('STF'),
        designation: payload.designation || 'Front Desk Coordinator',
        department: payload.department || 'Operations',
      },
    };
  }

  // Atomic nested write: creates User + role profile in one round-trip
  const createdUser = await prisma.user.create({
    data,
    select: SAFE_USER_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'ADMIN_CREATE_USER',
    entityType: 'User',
    entityId: createdUser.id,
    metadata: { role: payload.role, email: createdUser.email },
    ipAddress,
  });

  return formatUser(createdUser);
};

module.exports = {
  listUsers,
  createUserByAdmin,
};
