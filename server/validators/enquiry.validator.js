const { z } = require('zod');
const { passwordSchema } = require('./auth.validator');

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address')
  .optional()
  .or(z.literal(''));

const optionalDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .optional()
  .or(z.literal(''));

const createEnquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: optionalEmail,
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{8,15}$/, 'Please provide a valid phone number'),
  source: z
    .enum(['WALK_IN', 'PHONE', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'OTHER'])
    .optional()
    .default('WALK_IN'),
  interestedCourseId: z.string().uuid().optional().or(z.literal('')),
  prefersHomePickup: z.boolean().optional().default(false),
  prefersWomanInstructor: z.boolean().optional().default(false),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  followUpDate: optionalDateString,
});

const updateEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: optionalEmail,
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{8,15}$/, 'Please provide a valid phone number')
    .optional(),
  source: z.enum(['WALK_IN', 'PHONE', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'OTHER']).optional(),
  status: z.enum(['NEW', 'CONTACTED', 'FOLLOW_UP', 'LOST']).optional(),
  interestedCourseId: z.string().uuid().nullable().optional().or(z.literal('')),
  prefersHomePickup: z.boolean().optional(),
  prefersWomanInstructor: z.boolean().optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  followUpDate: optionalDateString.nullable(),
  assignedToId: z.string().uuid().nullable().optional().or(z.literal('')),
});

const convertEnquirySchema = z.object({
  courseId: z.string().uuid('Please select a valid course'),
  email: z.string().trim().toLowerCase().email('A valid email is required to create a learner account'),
  tempPassword: passwordSchema.optional(),
  agreedFeeInr: z.coerce.number().positive().max(500000).optional(),
  prefersHomePickup: z.boolean().optional(),
  prefersWomanInstructor: z.boolean().optional(),
  pickupAddress: z.string().trim().max(250).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const listEnquiriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
  status: z.enum(['NEW', 'CONTACTED', 'FOLLOW_UP', 'CONVERTED', 'LOST']).optional(),
});

module.exports = {
  createEnquirySchema,
  updateEnquirySchema,
  convertEnquirySchema,
  listEnquiriesQuerySchema,
};
