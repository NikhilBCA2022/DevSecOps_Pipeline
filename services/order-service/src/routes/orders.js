const express = require('express');
const { prisma } = require('../db');
const productClient = require('../lib/productClient');
const gateway = require('../lib/paymentGateway');
const { checkout, cancelOrder, ORDER_INCLUDE } = require('../services/orders');
const { checkoutSchema, idParamSchema } = require('../schemas');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errors');

const router = express.Router();
router.use(authenticate);

const deps = () => ({ prisma, productClient, gateway });

router.post(
  '/checkout',
  validate(checkoutSchema),
  asyncHandler(async (req, res) => {
    const result = await checkout(req.user.id, req.body, deps());
    if (!result.paymentSuccess) {
      // 402 Payment Required: the order exists as PAYMENT_FAILED, stock was released, the cart is intact.
      return res.status(402).json({ error: { message: `Payment failed: ${result.failureReason}` }, order: result.order });
    }
    return res.status(201).json({ order: result.order });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await prisma.order.findMany({
      where: { userId: req.user.id },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    res.json({ data });
  })
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: ORDER_INCLUDE });
    // 404 (not 403) for someone else's order so order ids cannot be probed.
    if (!order || (order.userId !== req.user.id && req.user.role !== 'ADMIN')) throw new HttpError(404, 'Order not found');
    res.json({ order });
  })
);

router.post(
  '/:id/cancel',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const order = await cancelOrder(req.params.id, req.user, deps());
    res.json({ order });
  })
);

module.exports = router;
