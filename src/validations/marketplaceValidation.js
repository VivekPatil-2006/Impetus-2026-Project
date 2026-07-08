const { z } = require('zod');

const createListingSchema = z.object({
  product_name: z.string().min(2),
  price: z.coerce.number().positive(),
  description: z.string().min(5),
});

module.exports = {
  createListingSchema,
};
