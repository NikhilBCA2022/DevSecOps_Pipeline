const { z } = require('zod');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  password,
  name: z.string().trim().min(1, 'Name is required').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const idParamSchema = z.object({ id: z.string().uuid('Invalid id') });

const roleSchema = z.object({ role: z.enum(['CUSTOMER', 'ADMIN']) });

module.exports = { registerSchema, loginSchema, idParamSchema, roleSchema };
