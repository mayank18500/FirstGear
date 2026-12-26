const { z } = require('zod');

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

const recordPaymentSchema = z.object({
  learnerId: z.string().uuid('Select a valid learner'),
  enrollmentId: z.string().uuid().optional().or(z.literal('')),
  category: z.enum(['COURSE_FEE', 'EXTRA_LESSON', 'GOVT_LICENCE_FEE', 'OTHER']),
  method: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER']),
  amountInr: z.coerce.number().positive('Amount must be greater than 0').max(1000000),
  referenceNumber: z.string().trim().max(100).optional().or(z.literal('')),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
});

const createInvoiceSchema = z.object({
  learnerId: z.string().uuid('Select a valid learner'),
  enrollmentId: z.string().uuid().optional().or(z.literal('')),
  subtotalInr: z.coerce.number().min(0).max(1000000),
  gstRatePercent: z.coerce.number().min(0).max(28).default(18),
  // Government licence fee is pass-through & excluded from GST calculation
  govtFeeInr: z.coerce.number().min(0).max(100000).default(0),
  paymentIds: z.array(z.string().uuid()).optional(),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
});

const createPayrollSchema = z.object({
  instructorId: z.string().uuid('Select a valid instructor'),
  periodYear: z.coerce.number().int().min(2020).max(2100),
  periodMonth: z.coerce.number().int().min(1).max(12),
  baseSalary: z.coerce.number().min(0).max(500000),
  bonus: z.coerce.number().min(0).max(500000).default(0),
  deductions: z.coerce.number().min(0).max(500000).default(0),
  status: z.enum(['PENDING', 'PAID']).default('PENDING'),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
});

const createExpenseSchema = z.object({
  category: z.enum(['FUEL', 'SERVICE', 'FINE', 'SALARY', 'RENT', 'UTILITIES', 'INSURANCE', 'OTHER']),
  description: z.string().trim().min(2).max(200),
  amountInr: z.coerce.number().positive().max(2000000),
  expenseDate: dateOnly,
  vehicleId: z.string().uuid().optional().or(z.literal('')),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
});

module.exports = {
  recordPaymentSchema,
  createInvoiceSchema,
  createPayrollSchema,
  createExpenseSchema,
};
