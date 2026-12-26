const { z } = require('zod');

const uploadDocumentMetaSchema = z.object({
  documentType: z.enum([
    'ID_PROOF',
    'ADDRESS_PROOF',
    'PHOTO',
    'LEARNERS_LICENCE',
    'MEDICAL_CERTIFICATE',
    'OTHER',
  ]),
  documentNumber: z.string().trim().max(80).optional().or(z.literal('')),
  expiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expiry date must use YYYY-MM-DD format')
    .optional()
    .or(z.literal('')),
});

const verifyDocumentSchema = z.object({
  verificationStatus: z.enum(['VERIFIED', 'REJECTED', 'PENDING']),
  rejectionReason: z.string().trim().max(300).optional().or(z.literal('')),
});

module.exports = {
  uploadDocumentMetaSchema,
  verifyDocumentSchema,
};
