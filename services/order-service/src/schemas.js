const { z } = require('zod');
const { isExpired } = require('./lib/paymentGateway');

const EXPIRY_FORMAT = /^(0[1-9]|1[0-2])\/\d{2}$/;

const addItemSchema = z.object({
  productId: z.string().uuid('Invalid product id'),
  quantity: z.number({ invalid_type_error: 'Quantity must be a number' }).int().min(1, 'Quantity must be at least 1').max(10, 'At most 10 per product'),
});

const updateItemSchema = z.object({
  quantity: z.number({ invalid_type_error: 'Quantity must be a number' }).int().min(1, 'Quantity must be at least 1').max(10, 'At most 10 per product'),
});

const productIdParamSchema = z.object({ productId: z.string().uuid('Invalid product id') });
const idParamSchema = z.object({ id: z.string().uuid('Invalid order id') });

const checkoutSchema = z.object({
  cardholderName: z.string().trim().min(2, 'Name on card is required').max(100),
  cardNumber: z
    .string()
    .transform((s) => s.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^\d{16}$/, 'Card number must be 16 digits')),
  expiry: z
    .string()
    .trim()
    .regex(EXPIRY_FORMAT, 'Expiry must be MM/YY')
    .refine((v) => !EXPIRY_FORMAT.test(v) || !isExpired(v), 'Card has expired'),
  cvv: z.string().regex(/^\d{3,4}$/, 'CVV must be 3 or 4 digits'),
});

module.exports = { addItemSchema, updateItemSchema, productIdParamSchema, idParamSchema, checkoutSchema };
