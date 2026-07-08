const { z } = require('zod');

const createInventoryItemSchema = z.object({
  title: z.string().min(2),
  description: z.string().min(3),
  stock: z.coerce.number().int().min(0).default(0),
  image_url: z
    .string()
    .optional()
    .or(z.literal(''))
    .refine(
      (value) =>
        value === undefined ||
        value === '' ||
        value.startsWith('data:image/') ||
        value.startsWith('http://') ||
        value.startsWith('https://'),
      'image_url must be a valid image data URL or http(s) URL',
    ),
});

module.exports = {
  createInventoryItemSchema,
};
