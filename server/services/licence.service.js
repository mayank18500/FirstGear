const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const { recordAuditLog } = require('./audit.service');
const { withDbRetry } = require('../utils/dbRetry');

const LL_MIN_WAIT_DAYS = 30;
const LL_VALIDITY_MONTHS = 6;
const EXPIRY_ALERT_DAYS = 30;

const parseDateOnly = (str) => new Date(`${str}T00:00:00.000Z`);

const addMonthsUtc = (date, months) => {
  const d = new Date(date.getTime());
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
};

const daysBetween = (fromDate, toDate) => {
  const ms = new Date(toDate).getTime() - new Date(fromDate).getTime();
  return Math.floor(ms / (24 * 60 * 60 * 1000));
};

const computeExpiryAlert = (expiryDate) => {
  const daysRemaining = daysBetween(new Date(), expiryDate);
  if (daysRemaining < 0) return { daysRemaining, expiryState: 'EXPIRED' };
  if (daysRemaining <= EXPIRY_ALERT_DAYS) return { daysRemaining, expiryState: 'EXPIRING_SOON' };
  return { daysRemaining, expiryState: 'VALID' };
};

const LICENCE_SELECT = {
  id: true,
  learnerId: true,
  licenceNumber: true,
  vehicleCategory: true,
  rtoOffice: true,
  issueDate: true,
  expiryDate: true,
  verificationStatus: true,
  verifiedAt: true,
  notes: true,
  createdAt: true,
  learner: {
    select: {
      id: true,
      learnerCode: true,
      user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
    },
  },
  verifiedBy: { select: { firstName: true, lastName: true } },
  _count: { select: { rtoTests: true } },
};

const formatLicence = (ll) => {
  const alert = computeExpiryAlert(ll.expiryDate);
  const earliestTestDate = new Date(ll.issueDate.getTime() + LL_MIN_WAIT_DAYS * 24 * 60 * 60 * 1000);
  const waitDaysRemaining = Math.max(0, daysBetween(new Date(), earliestTestDate));

  return {
    ...ll,
    ...alert,
    earliestTestDate,
    eligibleByWaitRule: waitDaysRemaining === 0,
    waitDaysRemaining,
    testCount: ll._count?.rtoTests ?? 0,
    learner: ll.learner
      ? {
          id: ll.learner.id,
          learnerCode: ll.learner.learnerCode,
          fullName: `${ll.learner.user.firstName} ${ll.learner.user.lastName}`.trim(),
          email: ll.learner.user.email,
          phone: ll.learner.user.phone,
        }
      : null,
    _count: undefined,
  };
};

const listLicences = async ({ requester, learnerId, alertOnly }) => {
  const where = {};
  if (requester.role.name === 'LEARNER') {
    if (!requester.learner?.id) return { items: [], alertsCount: 0 };
    where.learnerId = requester.learner.id;
  } else if (learnerId) {
    where.learnerId = learnerId;
  }

  const rows = await withDbRetry(() =>
    prisma.learnerLicence.findMany({
      where,
      select: LICENCE_SELECT,
      orderBy: { expiryDate: 'asc' },
    })
  );

  let items = rows.map(formatLicence);
  const alertsCount = items.filter((i) => i.expiryState !== 'VALID').length;
  if (alertOnly === 'true') {
    items = items.filter((i) => i.expiryState !== 'VALID');
  }

  return { items, alertsCount };
};

const upsertLicence = async ({ payload, actorId, ipAddress }) => {
  const learner = await prisma.learner.findUnique({ where: { id: payload.learnerId } });
  if (!learner) {
    throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const issueDate = parseDateOnly(payload.issueDate);
  // Business rule: Learner's Licence expires 6 months after issue date
  const expiryDate = payload.expiryDate
    ? parseDateOnly(payload.expiryDate)
    : addMonthsUtc(issueDate, LL_VALIDITY_MONTHS);

  if (expiryDate <= issueDate) {
    throw new AppError('Expiry date must be after issue date.', 400, 'INVALID_DATES');
  }

  const ll = await prisma.learnerLicence.upsert({
    where: {
      learnerId_vehicleCategory: {
        learnerId: payload.learnerId,
        vehicleCategory: payload.vehicleCategory,
      },
    },
    create: {
      learnerId: payload.learnerId,
      licenceNumber: payload.licenceNumber,
      vehicleCategory: payload.vehicleCategory,
      rtoOffice: payload.rtoOffice,
      issueDate,
      expiryDate,
      verificationStatus: 'PENDING',
      notes: payload.notes || null,
    },
    update: {
      licenceNumber: payload.licenceNumber,
      rtoOffice: payload.rtoOffice,
      issueDate,
      expiryDate,
      notes: payload.notes || null,
    },
    select: LICENCE_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'LEARNER_LICENCE_SAVE',
    entityType: 'LearnerLicence',
    entityId: ll.id,
    metadata: { licenceNumber: ll.licenceNumber, vehicleCategory: ll.vehicleCategory },
    ipAddress,
  });

  return formatLicence(ll);
};

const verifyLicence = async ({ id, payload, actorId, ipAddress }) => {
  const existing = await prisma.learnerLicence.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Learner licence not found.', 404, 'LICENCE_NOT_FOUND');
  }

  const ll = await prisma.learnerLicence.update({
    where: { id },
    data: {
      verificationStatus: payload.verificationStatus,
      verifiedById: payload.verificationStatus === 'PENDING' ? null : actorId,
      verifiedAt: payload.verificationStatus === 'PENDING' ? null : new Date(),
      ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
    },
    select: LICENCE_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'LEARNER_LICENCE_VERIFY',
    entityType: 'LearnerLicence',
    entityId: ll.id,
    metadata: { status: ll.verificationStatus },
    ipAddress,
  });

  return formatLicence(ll);
};

const RTO_TEST_SELECT = {
  id: true,
  testCode: true,
  attemptNumber: true,
  testDate: true,
  rtoOffice: true,
  result: true,
  examinerNotes: true,
  previousTestId: true,
  createdAt: true,
  learner: {
    select: {
      id: true,
      learnerCode: true,
      user: { select: { firstName: true, lastName: true, phone: true } },
    },
  },
  enrollment: {
    select: {
      id: true,
      enrollmentCode: true,
      course: { select: { name: true, code: true, vehicleCategory: true } },
    },
  },
  learnerLicence: {
    select: {
      id: true,
      licenceNumber: true,
      issueDate: true,
      expiryDate: true,
      verificationStatus: true,
    },
  },
  allocatedVehicle: {
    select: {
      id: true,
      vehicleCode: true,
      registrationNumber: true,
      make: true,
      model: true,
      vehicleType: true,
    },
  },
};

const formatRtoTest = (t) => ({
  ...t,
  learner: t.learner
    ? {
        id: t.learner.id,
        learnerCode: t.learner.learnerCode,
        fullName: `${t.learner.user.firstName} ${t.learner.user.lastName}`.trim(),
        phone: t.learner.user.phone,
      }
    : null,
});

const listRtoTests = async ({ requester, result, learnerId }) => {
  const where = {};
  if (requester.role.name === 'LEARNER') {
    if (!requester.learner?.id) return [];
    where.learnerId = requester.learner.id;
  } else if (learnerId) {
    where.learnerId = learnerId;
  }
  if (result) where.result = result;

  const tests = await withDbRetry(() =>
    prisma.rtoTest.findMany({
      where,
      select: RTO_TEST_SELECT,
      orderBy: { testDate: 'desc' },
    })
  );

  return tests.map(formatRtoTest);
};

const scheduleRtoTest = async ({ payload, actorId, ipAddress }) => {
  const [enrollment, ll] = await Promise.all([
    prisma.enrollment.findUnique({
      where: { id: payload.enrollmentId },
      include: { course: true },
    }),
    prisma.learnerLicence.findUnique({
      where: { id: payload.learnerLicenceId },
    }),
  ]);

  if (!enrollment) throw new AppError('Enrollment not found.', 404, 'ENROLLMENT_NOT_FOUND');
  if (!ll) throw new AppError('Learner licence not found.', 404, 'LICENCE_NOT_FOUND');
  if (ll.learnerId !== enrollment.learnerId) {
    throw new AppError('Learner licence does not belong to this learner.', 400, 'LICENCE_MISMATCH');
  }
  if (ll.verificationStatus !== 'VERIFIED') {
    throw new AppError(
      'Learner licence must be VERIFIED before scheduling an RTO driving test.',
      400,
      'LICENCE_NOT_VERIFIED'
    );
  }

  const testDate = new Date(payload.testDate);
  if (testDate <= new Date()) {
    throw new AppError('Test date must be in the future.', 400, 'PAST_TEST_DATE');
  }

  // BUSINESS RULE 1: Minimum 30-day waiting period after LL issue date
  const waitDays = daysBetween(ll.issueDate, testDate);
  if (waitDays < LL_MIN_WAIT_DAYS) {
    const earliest = new Date(ll.issueDate.getTime() + LL_MIN_WAIT_DAYS * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    throw new AppError(
      `Learner must wait at least 30 days after receiving a Learner's Licence. Earliest eligible test date: ${earliest}.`,
      400,
      'LL_WAIT_PERIOD_NOT_MET'
    );
  }

  // BUSINESS RULE 2: Learner's Licence must not be expired on test date
  if (testDate > new Date(`${ll.expiryDate.toISOString().slice(0, 10)}T23:59:59.999Z`)) {
    throw new AppError(
      `Learner's Licence expires on ${ll.expiryDate.toISOString().slice(0, 10)}. Renew it before scheduling a driving test.`,
      400,
      'LL_EXPIRED_ON_TEST_DATE'
    );
  }

  // BUSINESS RULE 3: Allocate learner's practice vehicle where available
  let allocatedVehicleId = payload.allocatedVehicleId || null;
  if (!allocatedVehicleId) {
    const recentLesson = await prisma.lesson.findFirst({
      where: { enrollmentId: enrollment.id },
      orderBy: { scheduledStart: 'desc' },
      include: { vehicle: true },
    });

    if (
      recentLesson?.vehicle &&
      recentLesson.vehicle.isActive &&
      recentLesson.vehicle.status === 'AVAILABLE'
    ) {
      allocatedVehicleId = recentLesson.vehicle.id;
    } else {
      const requiredType = enrollment.course.vehicleCategory === 'TWO_WHEELER' ? 'SCOOTER' : 'CAR';
      const fallback = await prisma.vehicle.findFirst({
        where: { isActive: true, status: 'AVAILABLE', vehicleType: requiredType },
      });
      allocatedVehicleId = fallback?.id || null;
    }
  }

  // Compute attempt number (supports retest linking)
  let attemptNumber = 1;
  if (payload.previousTestId) {
    const prev = await prisma.rtoTest.findUnique({ where: { id: payload.previousTestId } });
    if (prev && prev.learnerId === enrollment.learnerId) {
      attemptNumber = prev.attemptNumber + 1;
    }
  } else {
    const priorCount = await prisma.rtoTest.count({
      where: { learnerId: enrollment.learnerId, learnerLicenceId: ll.id },
    });
    attemptNumber = priorCount + 1;
  }

  const test = await prisma.rtoTest.create({
    data: {
      testCode: generateCode('RTO'),
      learnerId: enrollment.learnerId,
      enrollmentId: enrollment.id,
      learnerLicenceId: ll.id,
      attemptNumber,
      testDate,
      rtoOffice: payload.rtoOffice || ll.rtoOffice,
      allocatedVehicleId,
      result: 'SCHEDULED',
      previousTestId: payload.previousTestId || null,
      examinerNotes: payload.examinerNotes || null,
    },
    select: RTO_TEST_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: attemptNumber > 1 ? 'RTO_RETEST_SCHEDULE' : 'RTO_TEST_SCHEDULE',
    entityType: 'RtoTest',
    entityId: test.id,
    metadata: { testCode: test.testCode, attemptNumber, allocatedVehicleId },
    ipAddress,
  });

  return formatRtoTest(test);
};

const recordTestResult = async ({ id, payload, actorId, ipAddress }) => {
  const existing = await prisma.rtoTest.findUnique({ where: { id } });
  if (!existing) throw new AppError('RTO test not found.', 404, 'TEST_NOT_FOUND');

  const updated = await prisma.rtoTest.update({
    where: { id },
    data: {
      result: payload.result,
      ...(payload.examinerNotes !== undefined ? { examinerNotes: payload.examinerNotes || null } : {}),
    },
    select: RTO_TEST_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'RTO_TEST_RESULT',
    entityType: 'RtoTest',
    entityId: updated.id,
    metadata: { result: updated.result, attemptNumber: updated.attemptNumber },
    ipAddress,
  });

  return formatRtoTest(updated);
};

const addExtraLessons = async ({ enrollmentId, payload, actorId, ipAddress }) => {
  const existing = await prisma.enrollment.findUnique({ where: { id: enrollmentId } });
  if (!existing) throw new AppError('Enrollment not found.', 404, 'ENROLLMENT_NOT_FOUND');

  const updated = await prisma.enrollment.update({
    where: { id: enrollmentId },
    data: {
      lessonsTotal: { increment: payload.count },
      ...(payload.notes ? { notes: payload.notes } : {}),
    },
    select: {
      id: true,
      enrollmentCode: true,
      lessonsTotal: true,
      lessonsUsed: true,
    },
  });

  await recordAuditLog({
    actorId,
    action: 'ENROLLMENT_ADD_EXTRA_LESSONS',
    entityType: 'Enrollment',
    entityId: updated.id,
    metadata: { added: payload.count, newTotal: updated.lessonsTotal },
    ipAddress,
  });

  return updated;
};

module.exports = {
  LL_MIN_WAIT_DAYS,
  LL_VALIDITY_MONTHS,
  listLicences,
  upsertLicence,
  verifyLicence,
  listRtoTests,
  scheduleRtoTest,
  recordTestResult,
  addExtraLessons,
};
