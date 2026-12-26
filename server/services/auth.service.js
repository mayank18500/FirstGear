const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const {
  signAccessToken,
  generateRefreshToken,
  hashToken,
  getRefreshTokenExpiryDate,
} = require('../utils/token');
const { recordAuditLog } = require('./audit.service');
const { withDbRetry } = require('../utils/dbRetry');

const SAFE_USER_SELECT = {
  id: true,
  email: true,
  phone: true,
  firstName: true,
  lastName: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  role: {
    select: {
      id: true,
      name: true,
      description: true,
    },
  },
  learner: {
    select: {
      id: true,
      learnerCode: true,
      status: true,
      prefersHomePickup: true,
      prefersWomanInstructor: true,
      pickupAddress: true,
    },
  },
  instructor: {
    select: {
      id: true,
      employeeCode: true,
      vehicleCategory: true,
      shiftStart: true,
      shiftEnd: true,
      isActive: true,
    },
  },
  staff: {
    select: {
      id: true,
      employeeCode: true,
      designation: true,
      department: true,
    },
  },
};

const formatUser = (user) => ({
  id: user.id,
  email: user.email,
  phone: user.phone,
  firstName: user.firstName,
  lastName: user.lastName,
  fullName: `${user.firstName} ${user.lastName}`.trim(),
  role: user.role.name,
  isActive: user.isActive,
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
  profile: user.learner || user.instructor || user.staff || null,
});

// Public self-registration ALWAYS creates a LEARNER account
const registerLearner = async ({ payload, userAgent, ipAddress }) => {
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
    throw new AppError(
      'System roles are not initialized yet. Run database seed first.',
      500,
      'ROLES_NOT_SEEDED'
    );
  }

  const passwordHash = await bcrypt.hash(payload.password, env.bcryptSaltRounds);
  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashToken(rawRefreshToken);

  // Atomic nested write: creates User + Learner profile + initial RefreshToken in one round-trip
  const user = await prisma.user.create({
    data: {
      roleId: learnerRole.id,
      email: payload.email,
      phone: normalizedPhone,
      firstName: payload.firstName,
      lastName: payload.lastName,
      passwordHash,
      isActive: true,
      lastLoginAt: new Date(),
      learner: {
        create: {
          learnerCode: generateCode('LRN'),
          prefersHomePickup: Boolean(payload.prefersHomePickup),
          prefersWomanInstructor: Boolean(payload.prefersWomanInstructor),
          pickupAddress: payload.pickupAddress || null,
          status: 'ACTIVE',
        },
      },
      refreshTokens: {
        create: {
          tokenHash,
          userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
          ipAddress: ipAddress || null,
          expiresAt: getRefreshTokenExpiryDate(),
        },
      },
    },
    select: SAFE_USER_SELECT,
  });

  const accessToken = signAccessToken(user);

  await recordAuditLog({
    actorId: user.id,
    action: 'AUTH_REGISTER_LEARNER',
    entityType: 'User',
    entityId: user.id,
    metadata: { email: user.email, learnerCode: user.learner?.learnerCode },
    ipAddress,
  });

  return {
    user: formatUser(user),
    accessToken,
    rawRefreshToken,
  };
};

const loginUser = async ({ email, password, userAgent, ipAddress }) => {
  const userRecord = await withDbRetry(() =>
    prisma.user.findUnique({
      where: { email },
      include: {
        role: true,
        learner: true,
        instructor: true,
        staff: true,
      },
    })
  );

  if (!userRecord) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!userRecord.isActive) {
    throw new AppError(
      'Your account has been deactivated. Please contact the driving school admin.',
      403,
      'ACCOUNT_DISABLED'
    );
  }

  const passwordValid = await bcrypt.compare(password, userRecord.passwordHash);
  if (!passwordValid) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashToken(rawRefreshToken);

  // Atomic nested write: updates lastLoginAt and creates RefreshToken in one round-trip
  const user = await withDbRetry(() =>
    prisma.user.update({
      where: { id: userRecord.id },
      data: {
        lastLoginAt: new Date(),
        refreshTokens: {
          create: {
            tokenHash,
            userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
            ipAddress: ipAddress || null,
            expiresAt: getRefreshTokenExpiryDate(),
          },
        },
      },
      select: SAFE_USER_SELECT,
    })
  );

  const accessToken = signAccessToken(user);

  await recordAuditLog({
    actorId: user.id,
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
  });

  return {
    user: formatUser(user),
    accessToken,
    rawRefreshToken,
  };
};

const refreshUserSession = async ({ rawRefreshToken, userAgent, ipAddress }) => {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is missing.', 401, 'REFRESH_MISSING');
  }

  const incomingHash = hashToken(rawRefreshToken);
  const stored = await withDbRetry(() =>
    prisma.refreshToken.findUnique({
      where: { tokenHash: incomingHash },
      include: {
        user: {
          select: SAFE_USER_SELECT,
        },
      },
    })
  );

  if (!stored) {
    throw new AppError('Invalid refresh token.', 401, 'REFRESH_INVALID');
  }

  // Reuse detection: if a revoked token is presented again, revoke all active tokens for that user
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await recordAuditLog({
      actorId: stored.userId,
      action: 'AUTH_REFRESH_REUSE_DETECTED',
      entityType: 'User',
      entityId: stored.userId,
      ipAddress,
    });
    throw new AppError(
      'Session invalidated due to suspicious token reuse. Please sign in again.',
      401,
      'REFRESH_REUSED'
    );
  }

  if (stored.expiresAt <= new Date()) {
    throw new AppError('Session expired. Please sign in again.', 401, 'REFRESH_EXPIRED');
  }

  if (!stored.user || !stored.user.isActive) {
    throw new AppError('Account is disabled.', 403, 'ACCOUNT_DISABLED');
  }

  const nextRawRefreshToken = generateRefreshToken();
  const nextTokenHash = hashToken(nextRawRefreshToken);
  const accessToken = signAccessToken(stored.user);

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: stored.id },
      data: {
        revokedAt: new Date(),
        replacedByTokenHash: nextTokenHash,
      },
    }),
    prisma.refreshToken.create({
      data: {
        userId: stored.userId,
        tokenHash: nextTokenHash,
        userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
        ipAddress: ipAddress || null,
        expiresAt: getRefreshTokenExpiryDate(),
      },
    }),
  ]);

  return {
    user: formatUser(stored.user),
    accessToken,
    rawRefreshToken: nextRawRefreshToken,
  };
};

const logoutSession = async ({ rawRefreshToken, ipAddress }) => {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);

  const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!existing || existing.revokedAt) return;

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    actorId: existing.userId,
    action: 'AUTH_LOGOUT',
    entityType: 'User',
    entityId: existing.userId,
    ipAddress,
  });
};

const logoutAllSessions = async ({ userId, ipAddress }) => {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    actorId: userId,
    action: 'AUTH_LOGOUT_ALL',
    entityType: 'User',
    entityId: userId,
    ipAddress,
  });
};

const getCurrentUserProfile = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT,
  });

  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  return formatUser(user);
};

module.exports = {
  SAFE_USER_SELECT,
  formatUser,
  registerLearner,
  loginUser,
  refreshUserSession,
  logoutSession,
  logoutAllSessions,
  getCurrentUserProfile,
};
