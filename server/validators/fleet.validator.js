const { z } = require('zod');

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

const createServiceLogSchema = z.object({
  vehicleId: z.string().uuid(),
  serviceDate: dateOnly,
  serviceType: z.string().trim().min(2).max(100),
  workshop: z.string().trim().max(120).optional().or(z.literal('')),
  odometerKm: z.coerce.number().int().min(0),
  costInr: z.coerce.number().min(0).max(1000000),
  nextServiceDue: dateOnly.optional().or(z.literal('')),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
});

const createFuelLogSchema = z.object({
  vehicleId: z.string().uuid(),
  fillDate: dateOnly,
  litres: z.coerce.number().positive().max(500),
  costInr: z.coerce.number().positive().max(100000),
  odometerKm: z.coerce.number().int().min(0),
  station: z.string().trim().max(120).optional().or(z.literal('')),
});

const createFineSchema = z.object({
  vehicleId: z.string().uuid(),
  instructorId: z.string().uuid().optional().or(z.literal('')),
  challanNumber: z.string().trim().max(60).optional().or(z.literal('')),
  fineDate: dateOnly,
  violation: z.string().trim().min(2).max(200),
  amountInr: z.coerce.number().positive().max(200000),
  status: z.enum(['UNPAID', 'PAID', 'DISPUTED']).default('UNPAID'),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
});

const updateFineStatusSchema = z.object({
  status: z.enum(['UNPAID', 'PAID', 'DISPUTED']),
});

const createDrivingLogSchema = z.object({
  vehicleId: z.string().uuid(),
  instructorId: z.string().uuid(),
  startedAt: z.string().datetime({ offset: true }),
  endedAt: z.string().datetime({ offset: true }).optional().or(z.literal('')),
  startOdometer: z.coerce.number().int().min(0),
  endOdometer: z.coerce.number().int().min(0).optional(),
  purpose: z.string().trim().max(200).optional().or(z.literal('')),
});

const reportBreakdownSchema = z.object({
  vehicleId: z.string().uuid(),
  location: z.string().trim().max(200).optional().or(z.literal('')),
  description: z.string().trim().min(3).max(500),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
});

const resolveBreakdownSchema = z.object({
  status: z.enum(['IN_REPAIR', 'RESOLVED']),
  resolutionNotes: z.string().trim().max(400).optional().or(z.literal('')),
});

module.exports = {
  createServiceLogSchema,
  createFuelLogSchema,
  createFineSchema,
  updateFineStatusSchema,
  createDrivingLogSchema,
  reportBreakdownSchema,
  resolveBreakdownSchema,
};
