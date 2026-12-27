const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const { recordAuditLog } = require('./audit.service');
const { withDbRetry } = require('../utils/dbRetry');

const formatPayment = (p) => ({
  ...p,
  amountInr: Number(p.amountInr),
  learner: p.learner
    ? {
        id: p.learner.id,
        learnerCode: p.learner.learnerCode,
        fullName: `${p.learner.user.firstName} ${p.learner.user.lastName}`.trim(),
      }
    : null,
});

const listPayments = async ({ requester, learnerId, category }) => {
  const where = {};
  if (requester.role.name === 'LEARNER') {
    if (!requester.learner?.id) return { items: [], summary: { schoolTotal: 0, govtFeeTotal: 0 } };
    where.learnerId = requester.learner.id;
  } else if (learnerId) {
    where.learnerId = learnerId;
  }
  if (category) where.category = category;

  const rows = await withDbRetry(() =>
    prisma.payment.findMany({
      where,
      orderBy: { paidAt: 'desc' },
      include: {
        learner: {
          select: {
            id: true,
            learnerCode: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
        enrollment: {
          select: { id: true, enrollmentCode: true, course: { select: { name: true } } },
        },
      },
    })
  );

  let schoolTotal = 0;
  let govtFeeTotal = 0;
  for (const r of rows) {
    if (r.status !== 'COMPLETED') continue;
    const amt = Number(r.amountInr);
    if (r.category === 'GOVT_LICENCE_FEE') govtFeeTotal += amt;
    else schoolTotal += amt;
  }

  return {
    items: rows.map(formatPayment),
    summary: {
      schoolTotal: Number(schoolTotal.toFixed(2)),
      govtFeeTotal: Number(govtFeeTotal.toFixed(2)),
    },
  };
};

const recordPayment = async ({ payload, actorId, ipAddress }) => {
  const learner = await prisma.learner.findUnique({ where: { id: payload.learnerId } });
  if (!learner) throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');

  if (payload.enrollmentId) {
    const enr = await prisma.enrollment.findUnique({ where: { id: payload.enrollmentId } });
    if (!enr || enr.learnerId !== learner.id) {
      throw new AppError('Enrollment does not match learner.', 400, 'ENROLLMENT_MISMATCH');
    }
  }

  const payment = await prisma.payment.create({
    data: {
      receiptNumber: generateCode('RCP'),
      learnerId: learner.id,
      enrollmentId: payload.enrollmentId || null,
      category: payload.category,
      method: payload.method,
      amountInr: payload.amountInr,
      referenceNumber: payload.referenceNumber || null,
      status: 'COMPLETED',
      notes: payload.notes || null,
      recordedById: actorId,
    },
    include: {
      learner: {
        select: {
          id: true,
          learnerCode: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
      enrollment: {
        select: { id: true, enrollmentCode: true, course: { select: { name: true } } },
      },
    },
  });

  await recordAuditLog({
    actorId,
    action: 'PAYMENT_RECORD',
    entityType: 'Payment',
    entityId: payment.id,
    metadata: {
      receiptNumber: payment.receiptNumber,
      category: payment.category,
      method: payment.method,
      amountInr: Number(payment.amountInr),
    },
    ipAddress,
  });

  return formatPayment(payment);
};

const getBalances = async ({ requester }) => {
  if (requester.role.name === 'LEARNER' && !requester.learner?.id) {
    return { items: [], totalOutstandingInr: 0 };
  }
  const where = requester.role.name === 'LEARNER' ? { learnerId: requester.learner.id } : {};
  const enrollments = await withDbRetry(() =>
    prisma.enrollment.findMany({
      where,
      orderBy: { enrolledAt: 'desc' },
      include: {
        learner: {
          select: {
            id: true,
            learnerCode: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
        course: { select: { name: true, code: true } },
        payments: {
          where: { status: 'COMPLETED' },
          select: { category: true, amountInr: true },
        },
      },
    })
  );

  const items = enrollments.map((e) => {
    const agreedFee = Number(e.agreedFeeInr);
    let schoolPaid = 0;
    let govtPaid = 0;
    for (const p of e.payments) {
      const amt = Number(p.amountInr);
      if (p.category === 'GOVT_LICENCE_FEE') govtPaid += amt;
      else schoolPaid += amt;
    }
    const outstanding = Math.max(0, Number((agreedFee - schoolPaid).toFixed(2)));
    return {
      enrollmentId: e.id,
      enrollmentCode: e.enrollmentCode,
      learnerId: e.learner.id,
      learnerCode: e.learner.learnerCode,
      learnerName: `${e.learner.user.firstName} ${e.learner.user.lastName}`.trim(),
      courseName: e.course.name,
      agreedFeeInr: agreedFee,
      schoolPaidInr: Number(schoolPaid.toFixed(2)),
      govtFeePaidInr: Number(govtPaid.toFixed(2)),
      outstandingInr: outstanding,
    };
  });

  const totalOutstandingInr = Number(
    items.reduce((sum, i) => sum + i.outstandingInr, 0).toFixed(2)
  );

  return { items, totalOutstandingInr };
};

const listInvoices = async ({ requester }) => {
  if (requester.role.name === 'LEARNER' && !requester.learner?.id) {
    return [];
  }
  const where = requester.role.name === 'LEARNER' ? { learnerId: requester.learner.id } : {};
  const rows = await withDbRetry(() =>
    prisma.invoice.findMany({
      where,
      orderBy: { issuedAt: 'desc' },
      include: {
        learner: {
          select: {
            id: true,
            learnerCode: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
        enrollment: {
          select: { enrollmentCode: true, course: { select: { name: true } } },
        },
      },
    })
  );

  return rows.map((inv) => ({
    ...inv,
    subtotalInr: Number(inv.subtotalInr),
    gstRatePercent: Number(inv.gstRatePercent),
    cgstInr: Number(inv.cgstInr),
    sgstInr: Number(inv.sgstInr),
    govtFeeInr: Number(inv.govtFeeInr),
    totalAmountInr: Number(inv.totalAmountInr),
    learnerName: `${inv.learner.user.firstName} ${inv.learner.user.lastName}`.trim(),
    learnerCode: inv.learner.learnerCode,
  }));
};

const createGstInvoice = async ({ payload, actorId, ipAddress }) => {
  const learner = await prisma.learner.findUnique({ where: { id: payload.learnerId } });
  if (!learner) throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');

  // GST applies strictly to taxable school fees; govt licence fees are pass-through (0% GST)
  const subtotal = Number(payload.subtotalInr);
  const halfRate = Number(payload.gstRatePercent) / 2;
  const cgst = Number(((subtotal * halfRate) / 100).toFixed(2));
  const sgst = Number(((subtotal * halfRate) / 100).toFixed(2));
  const govtFee = Number(payload.govtFeeInr || 0);
  const totalAmount = Number((subtotal + cgst + sgst + govtFee).toFixed(2));

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNumber: generateCode('INV'),
      learnerId: learner.id,
      enrollmentId: payload.enrollmentId || null,
      subtotalInr: subtotal,
      gstRatePercent: payload.gstRatePercent,
      cgstInr: cgst,
      sgstInr: sgst,
      govtFeeInr: govtFee,
      totalAmountInr: totalAmount,
      notes: payload.notes || null,
      ...(payload.paymentIds?.length
        ? {
            payments: {
              connect: payload.paymentIds.map((id) => ({ id })),
            },
          }
        : {}),
    },
    include: {
      learner: {
        select: {
          learnerCode: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
  });

  await recordAuditLog({
    actorId,
    action: 'INVOICE_CREATE',
    entityType: 'Invoice',
    entityId: invoice.id,
    metadata: { invoiceNumber: invoice.invoiceNumber, totalAmount },
    ipAddress,
  });

  return {
    ...invoice,
    subtotalInr: Number(invoice.subtotalInr),
    gstRatePercent: Number(invoice.gstRatePercent),
    cgstInr: Number(invoice.cgstInr),
    sgstInr: Number(invoice.sgstInr),
    govtFeeInr: Number(invoice.govtFeeInr),
    totalAmountInr: Number(invoice.totalAmountInr),
  };
};

const listPayroll = async () => {
  const rows = await withDbRetry(() =>
    prisma.payrollRecord.findMany({
      orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }],
      include: {
        instructor: {
          select: {
            employeeCode: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    })
  );

  return rows.map((r) => ({
    ...r,
    baseSalary: Number(r.baseSalary),
    bonus: Number(r.bonus),
    deductions: Number(r.deductions),
    netPay: Number(r.netPay),
    instructorName: `${r.instructor.user.firstName} ${r.instructor.user.lastName}`.trim(),
    employeeCode: r.instructor.employeeCode,
  }));
};

const savePayroll = async ({ payload, actorId, ipAddress }) => {
  const instructor = await prisma.instructor.findUnique({
    where: { id: payload.instructorId },
    include: { user: true },
  });
  if (!instructor) throw new AppError('Instructor not found.', 404, 'INSTRUCTOR_NOT_FOUND');

  const netPay = Number(
    (Number(payload.baseSalary) + Number(payload.bonus || 0) - Number(payload.deductions || 0)).toFixed(2)
  );
  if (netPay < 0) throw new AppError('Net pay cannot be negative.', 400, 'INVALID_NET_PAY');

  const record = await prisma.payrollRecord.upsert({
    where: {
      instructorId_periodYear_periodMonth: {
        instructorId: payload.instructorId,
        periodYear: payload.periodYear,
        periodMonth: payload.periodMonth,
      },
    },
    create: {
      instructorId: payload.instructorId,
      periodYear: payload.periodYear,
      periodMonth: payload.periodMonth,
      baseSalary: payload.baseSalary,
      bonus: payload.bonus || 0,
      deductions: payload.deductions || 0,
      netPay,
      status: payload.status,
      paidAt: payload.status === 'PAID' ? new Date() : null,
      notes: payload.notes || null,
    },
    update: {
      baseSalary: payload.baseSalary,
      bonus: payload.bonus || 0,
      deductions: payload.deductions || 0,
      netPay,
      status: payload.status,
      paidAt: payload.status === 'PAID' ? new Date() : null,
      notes: payload.notes || null,
    },
  });

  if (payload.status === 'PAID') {
    await prisma.expense.create({
      data: {
        category: 'SALARY',
        description: `Payroll ${payload.periodYear}-${String(payload.periodMonth).padStart(2, '0')} (${instructor.user.firstName} ${instructor.user.lastName})`,
        amountInr: netPay,
        expenseDate: new Date(),
        recordedById: actorId,
      },
    });
  }

  await recordAuditLog({
    actorId,
    action: 'PAYROLL_SAVE',
    entityType: 'PayrollRecord',
    entityId: record.id,
    metadata: { status: record.status, netPay },
    ipAddress,
  });

  return {
    ...record,
    baseSalary: Number(record.baseSalary),
    bonus: Number(record.bonus),
    deductions: Number(record.deductions),
    netPay: Number(record.netPay),
  };
};

const listExpenses = async () => {
  const rows = await withDbRetry(() =>
    prisma.expense.findMany({
      orderBy: { expenseDate: 'desc' },
      include: {
        vehicle: { select: { vehicleCode: true, registrationNumber: true } },
      },
    })
  );
  return rows.map((e) => ({ ...e, amountInr: Number(e.amountInr) }));
};

const recordExpense = async ({ payload, actorId, ipAddress }) => {
  const expense = await prisma.expense.create({
    data: {
      category: payload.category,
      description: payload.description,
      amountInr: payload.amountInr,
      expenseDate: new Date(`${payload.expenseDate}T00:00:00.000Z`),
      vehicleId: payload.vehicleId || null,
      recordedById: actorId,
      notes: payload.notes || null,
    },
  });

  await recordAuditLog({
    actorId,
    action: 'EXPENSE_RECORD',
    entityType: 'Expense',
    entityId: expense.id,
    metadata: { category: expense.category, amountInr: Number(expense.amountInr) },
    ipAddress,
  });

  return { ...expense, amountInr: Number(expense.amountInr) };
};

module.exports = {
  listPayments,
  recordPayment,
  getBalances,
  listInvoices,
  createGstInvoice,
  listPayroll,
  savePayroll,
  listExpenses,
  recordExpense,
};
