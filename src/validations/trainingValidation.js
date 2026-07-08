const { z } = require('zod');

const createTrainingSchema = z.object({
  title: z.string().min(2),
  description: z.string().min(3),
  video_url: z.string().url().optional().or(z.literal('')),
});

module.exports = {
  createTrainingSchema,
};
