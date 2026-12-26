const { z } = require('zod');

const createEnrollmentSchema = z.object({
  learnerId: z.string().uuid('Valid learner ID is required'),
  courseId: z.string().uuid('Valid course ID is required'),
  agreedFeeInr: z.coerce.number().positive().max(500000).optional(),
  prefersHomePickup: z.boolean().optional(),
  prefersWomanInstructor: z.boolean().optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const updateEnrollmentStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED', 'ON_HOLD']),
  notes: z.string().trim().max(1000).optional(),
});

const listEnrollmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  learnerId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED', 'ON_HOLD']).optional(),
});

module.exports = {
  createEnrollmentSchema,
  updateEnrollmentStatusSchema,
  listEnrollmentsQuerySchema,
};
