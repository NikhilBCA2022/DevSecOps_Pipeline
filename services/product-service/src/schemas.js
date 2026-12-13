const { z } = require('zod');

const productCreateSchema = z.object({
  sku: z.string().trim().min(1, 'SKU is required').max(64),
  name: z.string().trim().min(1, 'Name is required').max(200),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().min(1, 'Category is required').max(100),
  priceCents: z.number({ invalid_type_error: 'Price must be a number' }).int('Price must be a whole number of cents').min(1, 'Price must be greater than zero').max(100000000),
  stock: z.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative').max(1000000).default(0),
  imageUrl: z.string().url().max(500).nullable().optional(),
  isActive: z.boolean().default(true),
});

// sku is immutable after creation; every other field is optional but at least one must be sent.
const productUpdateSchema = productCreateSchema
  .omit({ sku: true })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  inStock: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const idParamSchema = z.object({ id: z.string().uuid('Invalid product id') });

const batchSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) });

const stockItemsSchema = z.object({
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(1000) }))
    .min(1)
    .max(100)
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, {
      message: 'Each productId may appear only once',
    }),
});

module.exports = { productCreateSchema, productUpdateSchema, listQuerySchema, idParamSchema, batchSchema, stockItemsSchema };
