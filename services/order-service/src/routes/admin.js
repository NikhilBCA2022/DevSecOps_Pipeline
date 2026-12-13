const express = require('express');
const { prisma } = require('../db');
const { ORDER_INCLUDE } = require('../services/orders');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();

router.get(
  '/orders',
  authenticate,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const data = await prisma.order.findMany({ include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' }, take: 200 });
    res.json({ data });
  })
);

module.exports = router;
