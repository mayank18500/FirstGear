const { z } = require('zod');

const quizQuerySchema = z.object({
  category: z.enum(['ROAD_SIGNS', 'TRAFFIC_RULES', 'RIGHT_OF_WAY', 'SAFETY', 'PENALTIES']).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

const submitTestSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        selectedIndex: z.coerce.number().int().min(0).max(3),
      })
    )
    .min(1, 'Please answer at least one question')
    .max(50),
});

module.exports = {
  quizQuerySchema,
  submitTestSchema,
};
