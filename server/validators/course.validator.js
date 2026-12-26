const { z } = require('zod');

const createCourseSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{3,40}$/, 'Code must use uppercase letters, numbers, or underscores'),
  name: z.string().trim().min(2, 'Course name is required').max(100),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  vehicleCategory: z.enum(['TWO_WHEELER', 'FOUR_WHEELER', 'BOTH']),
  feeInr: z.coerce.number().positive('Fee must be greater than 0').max(500000),
  isPerLesson: z.boolean().optional().default(false),
  totalLessons: z.coerce.number().int().min(1).max(200),
  lessonDurationMinutes: z.coerce.number().int().min(15).max(180),
  includesHomePickup: z.boolean().optional().default(false),
  includesTheory: z.boolean().optional().default(false),
  simulatorSessions: z.coerce.number().int().min(0).max(50).optional().default(0),
  includesLicenceAssistance: z.boolean().optional().default(false),
  includesRtoBooking: z.boolean().optional().default(false),
  includesTestVehicle: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

const updateCourseSchema = createCourseSchema.partial().omit({ code: true });

module.exports = {
  createCourseSchema,
  updateCourseSchema,
};
