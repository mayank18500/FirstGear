const { z } = require('zod');

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format');
const isoDateTime = z
  .string()
  .datetime({ offset: true, message: 'Provide a valid ISO timestamp with timezone offset' });

const upsertLicenceSchema = z.object({
  learnerId: z.string().uuid('Valid learner ID required'),
  licenceNumber: z.string().trim().toUpperCase().min(5, 'Licence number is required').max(40),
  vehicleCategory: z.enum(['TWO_WHEELER', 'FOUR_WHEELER', 'BOTH']),
  rtoOffice: z.string().trim().min(2, 'RTO office is required').max(100),
  issueDate: dateOnly,
  // Optional: server automatically sets expiryDate = issueDate + 6 months when omitted
  expiryDate: dateOnly.optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

const verifyLicenceSchema = z.object({
  verificationStatus: z.enum(['VERIFIED', 'REJECTED', 'PENDING']),
  notes: z.string().trim().max(500).optional(),
});

const scheduleRtoTestSchema = z.object({
  enrollmentId: z.string().uuid('Valid enrollment ID required'),
  learnerLicenceId: z.string().uuid('Valid learner licence ID required'),
  testDate: isoDateTime,
  rtoOffice: z.string().trim().min(2).max(100).optional(),
  allocatedVehicleId: z.string().uuid().optional().or(z.literal('')),
  previousTestId: z.string().uuid().optional().or(z.literal('')),
  examinerNotes: z.string().trim().max(500).optional().or(z.literal('')),
});

const recordTestResultSchema = z.object({
  result: z.enum(['PASSED', 'FAILED', 'ABSENT', 'CANCELLED']),
  examinerNotes: z.string().trim().max(500).optional().or(z.literal('')),
});

const addExtraLessonsSchema = z.object({
  count: z.coerce.number().int().min(1).max(20),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

module.exports = {
  upsertLicenceSchema,
  verifyLicenceSchema,
  scheduleRtoTestSchema,
  recordTestResultSchema,
  addExtraLessonsSchema,
};
