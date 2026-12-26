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
          user: { select: { firstName: true, lastName: true } },
          lessons: { where: { status: 'COMPLETED' }, select: { id: true } },
          assessments: { select: { overallScore: true } },
        },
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

  const instructorPerformance = instructors.map((i) => ({
    employeeCode: i.employeeCode,
    instructorName: `${i.user.firstName} ${i.user.lastName}`.trim(),
    completedLessons: i.lessons.length,
    assessedCount: i.assessments.length,
    avgSkillScore:
      i.assessments.length > 0
        ? Number(
            (
              i.assessments.reduce((sum, a) => sum + Number(a.overallScore), 0) /
              i.assessments.length
            ).toFixed(2)
          )
        : null,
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
    },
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
