const express = require('express');
const { prisma } = require('../db');
const productClient = require('../lib/productClient');
const { buildCartView } = require('../lib/cartView');
const { nextQuantity } = require('../lib/pricing');
const { addItemSchema, updateItemSchema, productIdParamSchema } = require('../schemas');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errors');

const router = express.Router();
router.use(authenticate);

const view = (userId) => buildCartView(prisma, productClient, userId);

function assertStock(product, wanted) {
  if (product.stock === 0) throw new HttpError(409, 'This product is out of stock', { available: 0 });
  if (product.stock < wanted) throw new HttpError(409, `Only ${product.stock} left in stock`, { available: product.stock });
}

router.get('/', asyncHandler(async (req, res) => res.json(await view(req.user.id))));

router.post(
  '/items',
  validate(addItemSchema),
  asyncHandler(async (req, res) => {
    const { productId, quantity } = req.body;
    const [product] = await productClient.getProducts([productId]);
    if (!product || !product.isActive) throw new HttpError(404, 'Product not found');

    const cart = await prisma.cart.upsert({ where: { userId: req.user.id }, update: {}, create: { userId: req.user.id } });
    const key = { cartId_productId: { cartId: cart.id, productId } };
    const existing = await prisma.cartItem.findUnique({ where: key });
    const newQuantity = nextQuantity(existing ? existing.quantity : 0, quantity);
    assertStock(product, newQuantity);

    await prisma.cartItem.upsert({
      where: key,
      update: { quantity: newQuantity },
      create: { cartId: cart.id, productId, quantity: newQuantity },
    });
    res.status(201).json(await view(req.user.id));
  })
);

router.patch(
  '/items/:productId',
  validate(productIdParamSchema, 'params'),
  validate(updateItemSchema),
  asyncHandler(async (req, res) => {
    const { productId } = req.params;
    const cart = await prisma.cart.findUnique({ where: { userId: req.user.id } });
    const item = cart
      ? await prisma.cartItem.findUnique({ where: { cartId_productId: { cartId: cart.id, productId } } })
      : null;
    if (!item) throw new HttpError(404, 'Item is not in your cart');

    const [product] = await productClient.getProducts([productId]);
    if (!product || !product.isActive) throw new HttpError(409, 'This product is no longer available');
    assertStock(product, req.body.quantity);

    await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: req.body.quantity } });
    res.json(await view(req.user.id));
  })
);

router.delete(
  '/items/:productId',
  validate(productIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const cart = await prisma.cart.findUnique({ where: { userId: req.user.id } });
    if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id, productId: req.params.productId } });
    res.json(await view(req.user.id));
  })
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await prisma.cart.findUnique({ where: { userId: req.user.id } });
    if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    res.json(await view(req.user.id));
  })
);

module.exports = router;
