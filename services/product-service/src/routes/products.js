const express = require('express');
const { prisma } = require('../db');
const { productCreateSchema, productUpdateSchema, listQuerySchema, idParamSchema } = require('../schemas');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errors');

const router = express.Router();

router.get(
  '/',
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { search, category, inStock, page, limit } = req.query;
    const where = { isActive: true };
    if (category) where.category = category;
    if (inStock) where.stock = { gt: 0 };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [total, data] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({ where, orderBy: { name: 'asc' }, skip: (page - 1) * limit, take: limit }),
    ]);
    res.json({ data, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
  })
);

// Must be declared before '/:id'
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const rows = await prisma.product.findMany({
      where: { isActive: true },
      distinct: ['category'],
      select: { category: true },
      orderBy: { category: 'asc' },
    });
    res.json({ data: rows.map((r) => r.category) });
  })
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product || !product.isActive) throw new HttpError(404, 'Product not found');
    res.json({ product });
  })
);

router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  validate(productCreateSchema),
  asyncHandler(async (req, res) => {
    try {
      const product = await prisma.product.create({ data: req.body });
      res.status(201).json({ product });
    } catch (e) {
      if (e.code === 'P2002') throw new HttpError(409, 'A product with this SKU already exists');
      throw e;
    }
  })
);

router.put(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validate(idParamSchema, 'params'),
  validate(productUpdateSchema),
  asyncHandler(async (req, res) => {
    try {
      const product = await prisma.product.update({ where: { id: req.params.id }, data: req.body });
      res.json({ product });
    } catch (e) {
      if (e.code === 'P2025') throw new HttpError(404, 'Product not found');
      throw e;
    }
  })
);

// Soft delete: keeps the row so historical orders still make sense.
router.delete(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    try {
      await prisma.product.update({ where: { id: req.params.id }, data: { isActive: false } });
      res.status(204).end();
    } catch (e) {
      if (e.code === 'P2025') throw new HttpError(404, 'Product not found');
      throw e;
    }
  })
);

module.exports = router;
