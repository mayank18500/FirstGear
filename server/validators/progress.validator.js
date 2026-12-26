const { z } = require('zod');

const score = z.coerce.number().int().min(1, 'Score must be 1 to 5').max(5, 'Score must be 1 to 5');

const upsertAssessmentSchema = z.object({
  clutchControl: score,
  steeringControl: score,
  brakingSmoothness: score,
  laneDiscipline: score,
  parkingSkill: score,
  trafficAwareness: score,
  roadSignCompliance: score,
  readyForTest: z.boolean().optional().default(false),
  feedback: z.string().trim().max(1000).optional().or(z.literal('')),
  homework: z.string().trim().max(500).optional().or(z.literal('')),
});

const parentAccessSchema = z.object({
  enabled: z.boolean(),
  parentEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Valid parent email required')
    .optional()
    .or(z.literal('')),
  regenerateToken: z.boolean().optional().default(false),
});

module.exports = {
  upsertAssessmentSchema,
  parentAccessSchema,
};
