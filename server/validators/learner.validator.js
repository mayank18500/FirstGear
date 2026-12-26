const { z } = require('zod');
const { passwordSchema } = require('./auth.validator');

const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .optional()
  .or(z.literal(''));

const createLearnerSchema = z.object({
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
  dateOfBirth: optionalDate,
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  pickupAddress: z.string().trim().max(300).optional().or(z.literal('')),
  emergencyContactName: z.string().trim().max(100).optional().or(z.literal('')),
  emergencyContactPhone: z.string().trim().max(20).optional().or(z.literal('')),
  prefersHomePickup: z.boolean().optional().default(false),
  prefersWomanInstructor: z.boolean().optional().default(false),
  parentAccessEnabled: z.boolean().optional().default(false),
  parentEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid parent email')
    .optional()
    .or(z.literal('')),
  courseId: z.string().uuid().optional().or(z.literal('')),
});

const updateLearnerProfileSchema = z.object({
  firstName: z.string().trim().min(2).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{8,15}$/, 'Please provide a valid phone number')
    .optional()
    .or(z.literal('')),
  dateOfBirth: optionalDate.nullable(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).nullable().optional(),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  pickupAddress: z.string().trim().max(300).optional().or(z.literal('')),
  emergencyContactName: z.string().trim().max(100).optional().or(z.literal('')),
  emergencyContactPhone: z.string().trim().max(20).optional().or(z.literal('')),
  prefersHomePickup: z.boolean().optional(),
  prefersWomanInstructor: z.boolean().optional(),
  parentAccessEnabled: z.boolean().optional(),
  parentEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid parent email')
    .optional()
    .or(z.literal('')),
});

const updateLearnerStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'COMPLETED', 'DROPPED']),
});

const listLearnersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'COMPLETED', 'DROPPED']).optional(),
});

module.exports = {
  createLearnerSchema,
  updateLearnerProfileSchema,
  updateLearnerStatusSchema,
  listLearnersQuerySchema,
};
