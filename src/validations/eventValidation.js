const { z } = require('zod');

const createEventSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional().or(z.literal('')),
  location: z.string().min(2),
  start_date: z.string().datetime(),
  end_date: z.string().datetime().optional().or(z.literal('')),
  status: z.string().optional().or(z.literal('')),
});

module.exports = {
  createEventSchema,
};
