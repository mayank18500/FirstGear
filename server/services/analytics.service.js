const prisma = require('../config/prisma');
const { getDayBoundsUtc } = require('../utils/schedule');
const { withDbRetry } = require('../utils/dbRetry');

const csvEscape = (value) => {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

const getDashboardAnalytics = async () => {
  const now = new Date();
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  const { start: todayStart, end: todayEnd } = getDayBoundsUtc(todayStr);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalLearners,
    activeEnrollments,
    totalInstructors,
    availableVehicles,
    todaysLessons,
    completedPayments,
    enrollmentsWithCourse,
    enquiriesTotal,
    enquiriesConverted,
    firstAttemptTests,
    expenses,
    instructors,
    allLearnerLicences,
    allRtoTests,
    allLessonsForAttribution,
  ] = await Promise.all([
    withDbRetry(() => prisma.learner.count()),
    withDbRetry(() => prisma.enrollment.count({ where: { status: 'ACTIVE' } })),
    withDbRetry(() => prisma.instructor.count({ where: { isActive: true } })),
    withDbRetry(() => prisma.vehicle.count({ where: { isActive: true, status: 'AVAILABLE' } })),
    withDbRetry(() =>
      prisma.lesson.count({
        where: {
          scheduledStart: { gte: todayStart, lte: todayEnd },
          status: { in: ['SCHEDULED', 'RESCHEDULED', 'COMPLETED'] },
        },
      })
    ),
    withDbRetry(() =>
      prisma.payment.findMany({
        where: { status: 'COMPLETED' },
        select: {
          amountInr: true,
          category: true,
          paidAt: true,
          enrollment: { select: { course: { select: { code: true, name: true } } } },
        },
      })
    ),
    withDbRetry(() =>
      prisma.enrollment.findMany({
        include: {
          course: { select: { code: true, name: true } },
          payments: {
            where: { status: 'COMPLETED', category: { not: 'GOVT_LICENCE_FEE' } },
            select: { amountInr: true },
          },
        },
      })
    ),
    withDbRetry(() => prisma.enquiry.count()),
    withDbRetry(() => prisma.enquiry.count({ where: { status: 'CONVERTED' } })),
    withDbRetry(() =>
      prisma.rtoTest.findMany({
        where: { attemptNumber: 1, result: { in: ['PASSED', 'FAILED'] } },
        select: { result: true },
      })
    ),
    withDbRetry(() =>
      prisma.expense.findMany({
        select: {
          category: true,
          amountInr: true,
          vehicle: { select: { vehicleCode: true } },
        },
      })
    ),
    withDbRetry(() =>
      prisma.instructor.findMany({
        where: { isActive: true },
        select: {
          id: true,
          employeeCode: true,
          vehicleCategory: true,
          user: { select: { firstName: true, lastName: true } },
          lessons: { where: { status: 'COMPLETED' }, select: { id: true, learnerId: true } },
          assessments: { select: { overallScore: true } },
        },
      })
    ),
    withDbRetry(() =>
      prisma.learnerLicence.findMany({
        select: { learnerId: true, verificationStatus: true },
      })
    ),
    withDbRetry(() =>
      prisma.rtoTest.findMany({
        select: {
          learnerId: true,
          enrollmentId: true,
          attemptNumber: true,
          result: true,
        },
      })
    ),
    withDbRetry(() =>
      prisma.lesson.findMany({
        where: { status: { in: ['COMPLETED', 'SCHEDULED', 'RESCHEDULED'] } },
        select: { enrollmentId: true, instructorId: true, learnerId: true, status: true },
      })
    ),
  ]);

  let daily = 0;
  let weekly = 0;
  let monthly = 0;
  let totalSchoolRevenue = 0;
  let totalGovtPassThrough = 0;
  const courseRevMap = new Map();

  for (const p of completedPayments) {
    const amt = Number(p.amountInr);
    if (p.category === 'GOVT_LICENCE_FEE') {
      totalGovtPassThrough += amt;
      continue;
    }
    totalSchoolRevenue += amt;
    if (p.paidAt >= todayStart && p.paidAt <= todayEnd) daily += amt;
    if (p.paidAt >= weekAgo) weekly += amt;
    if (p.paidAt >= monthAgo) monthly += amt;

    const courseName = p.enrollment?.course?.name || 'Other / General';
    courseRevMap.set(courseName, (courseRevMap.get(courseName) || 0) + amt);
  }

  let outstandingPaymentsTotal = 0;
  for (const e of enrollmentsWithCourse) {
    const paid = e.payments.reduce((s, p) => s + Number(p.amountInr), 0);
    outstandingPaymentsTotal += Math.max(0, Number(e.agreedFeeInr) - paid);
  }

  const runningCosts = { fuel: 0, service: 0, fines: 0, total: 0 };
  const vehicleCostMap = new Map();
  for (const ex of expenses) {
    const amt = Number(ex.amountInr);
    if (ex.category === 'FUEL') runningCosts.fuel += amt;
    else if (ex.category === 'SERVICE') runningCosts.service += amt;
    else if (ex.category === 'FINE') runningCosts.fines += amt;

    if (ex.vehicle?.vehicleCode && ['FUEL', 'SERVICE', 'FINE'].includes(ex.category)) {
      vehicleCostMap.set(ex.vehicle.vehicleCode, (vehicleCostMap.get(ex.vehicle.vehicleCode) || 0) + amt);
    }
  }
  runningCosts.total = runningCosts.fuel + runningCosts.service + runningCosts.fines;

  const firstAttemptPassed = firstAttemptTests.filter((t) => t.result === 'PASSED').length;
  const firstAttemptPassPercent =
    firstAttemptTests.length > 0
      ? Number(((firstAttemptPassed / firstAttemptTests.length) * 100).toFixed(1))
      : 0;

  const enquiryConversionRate =
    enquiriesTotal > 0 ? Number(((enquiriesConverted / enquiriesTotal) * 100).toFixed(1)) : 0;

  // === Licence Conversion Funnel (distinct learners) ===
  const llLearnerIds = new Set();
  const verifiedLlLearnerIds = new Set();
  for (const ll of allLearnerLicences) {
    llLearnerIds.add(ll.learnerId);
    if (ll.verificationStatus === 'VERIFIED') verifiedLlLearnerIds.add(ll.learnerId);
  }

  const passedLearnerIds = new Set();
  const passedFirstAttemptIds = new Set();
  const appearedLearnerIds = new Set();
  const scheduledTestLearnerIds = new Set();
  const failedLearnerIds = new Set();

  for (const t of allRtoTests) {
    if (t.result === 'SCHEDULED') scheduledTestLearnerIds.add(t.learnerId);
    if (['PASSED', 'FAILED', 'ABSENT'].includes(t.result)) appearedLearnerIds.add(t.learnerId);
    if (t.result === 'PASSED') {
      passedLearnerIds.add(t.learnerId);
      if (t.attemptNumber === 1) passedFirstAttemptIds.add(t.learnerId);
    }
    if (t.result === 'FAILED') failedLearnerIds.add(t.learnerId);
  }

  const passedAfterRetestIds = new Set(
    [...passedLearnerIds].filter((id) => !passedFirstAttemptIds.has(id))
  );
  const failedPendingRetestIds = new Set(
    [...failedLearnerIds].filter((id) => !passedLearnerIds.has(id))
  );

  const licenceSummary = {
    totalLearners,
    withLearnerLicence: llLearnerIds.size,
    verifiedLearnerLicence: verifiedLlLearnerIds.size,
    scheduledTests: scheduledTestLearnerIds.size,
    appearedForTest: appearedLearnerIds.size,
    gotPermanentLicence: passedLearnerIds.size,
    passedFirstAttempt: passedFirstAttemptIds.size,
    passedAfterRetest: passedAfterRetestIds.size,
    failedPendingRetest: failedPendingRetestIds.size,
    licenceConversionPercent:
      totalLearners > 0
        ? Number(((passedLearnerIds.size / totalLearners) * 100).toFixed(1))
        : 0,
    testSuccessPercent:
      appearedLearnerIds.size > 0
        ? Number(((passedLearnerIds.size / appearedLearnerIds.size) * 100).toFixed(1))
        : 0,
  };

  // === Worker / Instructor Performance Hierarchy ===
  // Determine primary instructor per enrollment (most completed lessons, fallback most lessons)
  const enrollmentInstructorCounts = new Map();
  const instructorUniqueLearners = new Map();
  for (const l of allLessonsForAttribution) {
    if (!instructorUniqueLearners.has(l.instructorId)) {
      instructorUniqueLearners.set(l.instructorId, new Set());
    }
    instructorUniqueLearners.get(l.instructorId).add(l.learnerId);

    if (!enrollmentInstructorCounts.has(l.enrollmentId)) {
      enrollmentInstructorCounts.set(l.enrollmentId, new Map());
    }
    const counts = enrollmentInstructorCounts.get(l.enrollmentId);
    const weight = l.status === 'COMPLETED' ? 10 : 1;
    counts.set(l.instructorId, (counts.get(l.instructorId) || 0) + weight);
  }

  const primaryInstructorByEnrollment = new Map();
  for (const [enrollmentId, counts] of enrollmentInstructorCounts.entries()) {
    let bestInsId = null;
    let bestWeight = -1;
    for (const [insId, w] of counts.entries()) {
      if (w > bestWeight) {
        bestWeight = w;
        bestInsId = insId;
      }
    }
    if (bestInsId) primaryInstructorByEnrollment.set(enrollmentId, bestInsId);
  }

  const instructorTestedLearners = new Map();
  const instructorPassedLearners = new Map();
  for (const t of allRtoTests) {
    if (!['PASSED', 'FAILED'].includes(t.result)) continue;
    const insId = primaryInstructorByEnrollment.get(t.enrollmentId);
    if (!insId) continue;
    if (!instructorTestedLearners.has(insId)) instructorTestedLearners.set(insId, new Set());
    instructorTestedLearners.get(insId).add(t.learnerId);
    if (t.result === 'PASSED') {
      if (!instructorPassedLearners.has(insId)) instructorPassedLearners.set(insId, new Set());
      instructorPassedLearners.get(insId).add(t.learnerId);
    }
  }

  const maxCompletedLessons = Math.max(1, ...instructors.map((i) => i.lessons.length));
  const rawPerformance = instructors.map((i) => {
    const completedLessons = i.lessons.length;
    const assessedCount = i.assessments.length;
    const avgSkillScore =
      assessedCount > 0
        ? Number(
            (i.assessments.reduce((sum, a) => sum + Number(a.overallScore), 0) / assessedCount).toFixed(2)
          )
        : null;
    const uniqueLearners = instructorUniqueLearners.get(i.id)?.size || 0;
    const learnersTested = instructorTestedLearners.get(i.id)?.size || 0;
    const learnersPassed = instructorPassedLearners.get(i.id)?.size || 0;
    const passRate =
      learnersTested > 0 ? Number(((learnersPassed / learnersTested) * 100).toFixed(1)) : null;

    // Composite performance score (0-100), dynamically re-weighted for available signals
    const components = [
      { value: (completedLessons / maxCompletedLessons) * 100, weight: 0.35 },
      ...(avgSkillScore !== null ? [{ value: (avgSkillScore / 5) * 100, weight: 0.35 }] : []),
      ...(passRate !== null ? [{ value: passRate, weight: 0.30 }] : []),
    ];
    const totalWeight = components.reduce((s, c) => s + c.weight, 0);
    const hasActivity = completedLessons > 0 || assessedCount > 0 || learnersTested > 0;
    const performanceScore =
      hasActivity && totalWeight > 0
        ? Number((components.reduce((s, c) => s + c.value * c.weight, 0) / totalWeight).toFixed(1))
        : 0;

    return {
      employeeCode: i.employeeCode,
      instructorName: `${i.user.firstName} ${i.user.lastName}`.trim(),
      vehicleCategory: i.vehicleCategory,
      completedLessons,
      assessedCount,
      avgSkillScore,
      uniqueLearners,
      learnersTested,
      learnersPassed,
      passRate,
      performanceScore,
    };
  });

  rawPerformance.sort(
    (a, b) =>
      b.performanceScore - a.performanceScore ||
      b.learnersPassed - a.learnersPassed ||
      b.completedLessons - a.completedLessons ||
      (b.avgSkillScore || 0) - (a.avgSkillScore || 0)
  );

  const instructorPerformance = rawPerformance.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));

  return {
    kpis: {
      totalLearners,
      activeEnrollments,
      totalInstructors,
      availableVehicles,
      todaysLessons,
      outstandingPaymentsTotal: Number(outstandingPaymentsTotal.toFixed(2)),
      firstAttemptPassPercent,
      enquiryConversionRate,
      learnersLicensed: licenceSummary.gotPermanentLicence,
      licenceConversionPercent: licenceSummary.licenceConversionPercent,
    },
    licenceSummary,
    revenue: {
      daily: Number(daily.toFixed(2)),
      weekly: Number(weekly.toFixed(2)),
      monthly: Number(monthly.toFixed(2)),
      totalSchoolRevenue: Number(totalSchoolRevenue.toFixed(2)),
      totalGovtPassThrough: Number(totalGovtPassThrough.toFixed(2)),
    },
    courseWiseRevenue: [...courseRevMap.entries()].map(([courseName, revenue]) => ({
      courseName,
      revenue: Number(revenue.toFixed(2)),
    })),
    vehicleRunningCosts: {
      ...runningCosts,
      byVehicle: [...vehicleCostMap.entries()].map(([vehicleCode, cost]) => ({
        vehicleCode,
        cost: Number(cost.toFixed(2)),
      })),
    },
    instructorPerformance,
  };
};

const exportCsvReport = async (type) => {
  if (type === 'revenue') {
    const rows = await prisma.payment.findMany({
      orderBy: { paidAt: 'desc' },
      include: {
        learner: { select: { learnerCode: true, user: { select: { firstName: true, lastName: true } } } },
        enrollment: { select: { course: { select: { name: true } } } },
      },
    });
    const header = ['Receipt', 'Date', 'LearnerCode', 'Learner', 'Course', 'Category', 'Method', 'AmountINR', 'Status'];
    const lines = rows.map((p) =>
      [
        p.receiptNumber,
        p.paidAt.toISOString(),
        p.learner.learnerCode,
        `${p.learner.user.firstName} ${p.learner.user.lastName}`,
        p.enrollment?.course?.name || '',
        p.category,
        p.method,
        Number(p.amountInr),
        p.status,
      ]
        .map(csvEscape)
        .join(',')
    );
    return { filename: 'firstgear-revenue-report.csv', csv: [header.join(','), ...lines].join('\n') };
  }

  if (type === 'learners') {
    const rows = await prisma.learner.findMany({
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { firstName: true, lastName: true, email: true, phone: true } } },
    });
    const header = ['LearnerCode', 'Name', 'Email', 'Phone', 'Status', 'HomePickup', 'WomanInstructor'];
    const lines = rows.map((l) =>
      [
        l.learnerCode,
        `${l.user.firstName} ${l.user.lastName}`,
        l.user.email,
        l.user.phone || '',
        l.status,
        l.prefersHomePickup ? 'Yes' : 'No',
        l.prefersWomanInstructor ? 'Yes' : 'No',
      ]
        .map(csvEscape)
        .join(',')
    );
    return { filename: 'firstgear-learners-report.csv', csv: [header.join(','), ...lines].join('\n') };
  }

  if (type === 'fleet') {
    const rows = await prisma.expense.findMany({
      where: { category: { in: ['FUEL', 'SERVICE', 'FINE', 'INSURANCE'] } },
      orderBy: { expenseDate: 'desc' },
      include: { vehicle: { select: { vehicleCode: true, registrationNumber: true } } },
    });
    const header = ['Date', 'Category', 'VehicleCode', 'Registration', 'Description', 'AmountINR'];
    const lines = rows.map((e) =>
      [
        e.expenseDate.toISOString().slice(0, 10),
        e.category,
        e.vehicle?.vehicleCode || '',
        e.vehicle?.registrationNumber || '',
        e.description,
        Number(e.amountInr),
      ]
        .map(csvEscape)
        .join(',')
    );
    return { filename: 'firstgear-fleet-costs-report.csv', csv: [header.join(','), ...lines].join('\n') };
  }

  // Default: enquiries
  const rows = await prisma.enquiry.findMany({
    orderBy: { createdAt: 'desc' },
    include: { interestedCourse: { select: { name: true } } },
  });
  const header = ['EnquiryCode', 'Name', 'Phone', 'Email', 'Source', 'Status', 'CourseInterest'];
  const lines = rows.map((e) =>
    [
      e.enquiryCode,
      e.fullName,
      e.phone,
      e.email || '',
      e.source,
      e.status,
      e.interestedCourse?.name || '',
    ]
      .map(csvEscape)
      .join(',')
  );
  return { filename: 'firstgear-enquiries-report.csv', csv: [header.join(','), ...lines].join('\n') };
};

module.exports = {
  getDashboardAnalytics,
  exportCsvReport,
};
