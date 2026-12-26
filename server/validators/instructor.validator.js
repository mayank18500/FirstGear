const { z } = require('zod');
const { passwordSchema } = require('./auth.validator');

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use HH:MM format');

const createInstructorSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email('Please provide a valid email'),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{8,15}$/, 'Please provide a valid phone number')
    .optional()
    .or(z.literal('')),
  password: passwordSchema,
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
  licenceNumber: z.string().trim().max(40).optional().or(z.literal('')),
  licenceExpiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .optional()
    .or(z.literal('')),
  vehicleCategory: z.enum(['TWO_WHEELER', 'FOUR_WHEELER', 'BOTH']).default('FOUR_WHEELER'),
  specialization: z.string().trim().max(120).optional().or(z.literal('')),
  shiftStart: timeSchema.default('06:00'),
  shiftEnd: timeSchema.default('14:00'),
  baseSalaryInr: z.coerce.number().min(0).max(500000).optional(),
});

const updateInstructorSchema = z.object({
  firstName: z.string().trim().min(2).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{8,15}$/, 'Please provide a valid phone number')
    .optional()
    .or(z.literal('')),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).nullable().optional(),
  licenceNumber: z.string().trim().max(40).nullable().optional().or(z.literal('')),
  licenceExpiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal('')),
  vehicleCategory: z.enum(['TWO_WHEELER', 'FOUR_WHEELER', 'BOTH']).optional(),
  specialization: z.string().trim().max(120).nullable().optional().or(z.literal('')),
  shiftStart: timeSchema.optional(),
  shiftEnd: timeSchema.optional(),
  baseSalaryInr: z.coerce.number().min(0).max(500000).nullable().optional(),
  isActive: z.boolean().optional(),
});

const listInstructorsQuerySchema = z.object({
  search: z.string().trim().optional(),
  vehicleCategory: z.enum(['TWO_WHEELER', 'FOUR_WHEELER', 'BOTH']).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

module.exports = {
  createInstructorSchema,
  updateInstructorSchema,
  listInstructorsQuerySchema,
};
