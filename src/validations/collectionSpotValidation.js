const { z } = require('zod');

const createCollectionSpotSchema = z.object({
  name: z.string().trim().min(2),
  address: z.string().trim().min(3),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  area: z.string().trim().min(2),
  status: z.string().trim().min(2).max(30).default('active'),
});

module.exports = {
  createCollectionSpotSchema,
};
