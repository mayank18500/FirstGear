const { z } = require('zod');

const isoDateTime = z.string().datetime({ offset: true, message: 'Provide a valid ISO timestamp with timezone offset' });

const bookLessonSchema = z.object({
  enrollmentId: z.string().uuid('Select a valid enrollment'),
  scheduledStart: isoDateTime,
  instructorId: z.string().uuid().optional().or(z.literal('')),
  vehicleId: z.string().uuid().optional().or(z.literal('')),
  homePickup: z.boolean().optional(),
  pickupAddress: z.string().trim().max(250).optional().or(z.literal('')),
  womanInstructorRequested: z.boolean().optional(),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

const rescheduleLessonSchema = z.object({
  scheduledStart: isoDateTime,
  instructorId: z.string().uuid().optional().or(z.literal('')),
  vehicleId: z.string().uuid().optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional(),
});

const cancelLessonSchema = z.object({
  reason: z.string().trim().max(300).optional().or(z.literal('')),
});

const availabilityQuerySchema = z.object({
  enrollmentId: z.string().uuid().optional(),
  vehicleType: z.enum(['CAR', 'SCOOTER']).optional(),
  scheduledStart: isoDateTime,
  durationMinutes: z.coerce.number().int().refine((v) => [30, 45, 60].includes(v), {
    message: 'Duration must be 30, 45, or 60 minutes',
  }),
  womanInstructorOnly: z.enum(['true', 'false']).optional(),
});

const listLessonsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  instructorId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
  learnerId: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

module.exports = {
  bookLessonSchema,
  rescheduleLessonSchema,
  cancelLessonSchema,
  availabilityQuerySchema,
  listLessonsQuerySchema,
};
