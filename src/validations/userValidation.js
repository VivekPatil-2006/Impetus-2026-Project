const { z } = require('zod');

const roleUpdateSchema = z.object({
  role: z.enum([
    'ulb_operator',
    'state_analyst',
    'citizen',
    'driver',
    'admin',
    'kabadiwala',
    'green_champion',
  ]),
});

module.exports = {
  roleUpdateSchema,
};
