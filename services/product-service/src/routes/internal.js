const express = require('express');
const { prisma } = require('../db');
const { batchSchema, stockItemsSchema } = require('../schemas');
const { validate } = require('../middleware/validate');
const internalAuth = require('../middleware/internalAuth');
const { asyncHandler } = require('../middleware/errors');
const { reserveStock, releaseStock } = require('../lib/stock');

const router = express.Router();
router.use(internalAuth);

router.post(
  '/products/batch',
  validate(batchSchema),
  asyncHandler(async (req, res) => {
    const data = await prisma.product.findMany({
      where: { id: { in: req.body.ids } },
      select: { id: true, name: true, priceCents: true, stock: true, isActive: true },
    });
    res.json({ data });
  })
);

router.post(
  '/stock/reserve',
  validate(stockItemsSchema),
  asyncHandler(async (req, res) => {
    await reserveStock(prisma, req.body.items);
    res.json({ reserved: true });
  })
);

router.post(
  '/stock/release',
  validate(stockItemsSchema),
  asyncHandler(async (req, res) => {
    await releaseStock(prisma, req.body.items);
    res.json({ released: true });
  })
);

module.exports = router;
