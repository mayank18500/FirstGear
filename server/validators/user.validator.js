const { z } = require('zod');
const { passwordSchema } = require('./auth.validator');

const createUserSchema = z.object({
  role: z.enum(['ADMIN', 'STAFF', 'INSTRUCTOR', 'LEARNER']),
  firstName: z.string().trim().min(2, 'First name must be at least 2 characters').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{8,15}$/, 'Please provide a valid phone number')
    .optional()
    .or(z.literal('')),
  password: passwordSchema,
  // Optional role-specific fields
  designation: z.string().trim().max(80).optional(),
  department: z.string().trim().max(80).optional(),
  vehicleCategory: z.enum(['TWO_WHEELER', 'FOUR_WHEELER', 'BOTH']).optional(),
  shiftStart: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Shift start must use HH:MM format')
    .optional(),
  shiftEnd: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Shift end must use HH:MM format')
    .optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
});

const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
  role: z.enum(['ADMIN', 'STAFF', 'INSTRUCTOR', 'LEARNER']).optional(),
});

module.exports = {
  createUserSchema,
  listUsersQuerySchema,
};
