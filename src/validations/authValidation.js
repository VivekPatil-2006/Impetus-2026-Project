const { z } = require('zod');

const allowedRoles = [
  'ulb_operator',
  'state_analyst',
  'citizen',
  'driver',
  'green_champion',
];

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(7).max(20),
  role: z.enum(allowedRoles).default('ulb_operator'),
  password: z.string().min(6).max(64),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(64),
});

module.exports = {
  registerSchema,
  loginSchema,
};
