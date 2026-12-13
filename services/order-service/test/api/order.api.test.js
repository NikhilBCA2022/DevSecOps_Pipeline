jest.mock('../../src/db', () => ({
  prisma: {
    cart: { findUnique: jest.fn(), upsert: jest.fn() },
    cartItem: { findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
    order: { create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), findMany: jest.fn(), findUnique: jest.fn() },
    $transaction: jest.fn(),
  },
}));
jest.mock('../../src/lib/productClient', () => ({ getProducts: jest.fn(), reserveStock: jest.fn(), releaseStock: jest.fn() }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { prisma } = require('../../src/db');
const productClient = require('../../src/lib/productClient');
const { HttpError } = require('../../src/middleware/errors');
const app = require('../../src/app');

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const PID = '33333333-3333-4333-8333-333333333333';
const OID = '44444444-4444-4444-8444-444444444444';
const tok = (id, role = 'CUSTOMER') => `Bearer ${jwt.sign({ role, email: 'x@y.com' }, process.env.JWT_SECRET, { subject: id })}`;
const product = { id: PID, name: 'Mouse', priceCents: 1000, stock: 5, isActive: true };
const card = { cardholderName: 'Asha Rao', cardNumber: '4242424242424242', expiry: '12/99', cvv: '123' };

describe('authentication', () => {
  it.each([['/api/cart'], ['/api/orders'], ['/api/admin/orders']])('%s requires a token', async (path) => {
    expect((await request(app).get(path)).status).toBe(401);
  });
});

describe('cart', () => {
  it('returns an empty cart when the user has none', async () => {
    prisma.cart.findUnique.mockResolvedValue(null);
    const res = await request(app).get('/api/cart').set('Authorization', tok(USER));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], totalCents: 0, itemCount: 0 });
  });

  it('prices lines from the live catalogue and totals them', async () => {
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [{ productId: PID, quantity: 2 }] });
    productClient.getProducts.mockResolvedValue([product]);
    const res = await request(app).get('/api/cart').set('Authorization', tok(USER));
    expect(res.body.totalCents).toBe(2000);
    expect(res.body.itemCount).toBe(2);
    expect(res.body.items[0].name).toBe('Mouse');
  });

  it('flags products that have disappeared from the catalogue', async () => {
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [{ productId: PID, quantity: 1 }] });
    productClient.getProducts.mockResolvedValue([]);
    const res = await request(app).get('/api/cart').set('Authorization', tok(USER));
    expect(res.body.items[0].unavailable).toBe(true);
    expect(res.body.totalCents).toBe(0);
  });

  it('returns 503 when the product service is down', async () => {
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [{ productId: PID, quantity: 1 }] });
    productClient.getProducts.mockRejectedValue(new HttpError(503, 'Product service is unavailable'));
    expect((await request(app).get('/api/cart').set('Authorization', tok(USER))).status).toBe(503);
  });

  it('adds an item', async () => {
    productClient.getProducts.mockResolvedValue([product]);
    prisma.cart.upsert.mockResolvedValue({ id: 'c1' });
    prisma.cartItem.findUnique.mockResolvedValue(null);
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [{ productId: PID, quantity: 1 }] });
    const res = await request(app).post('/api/cart/items').set('Authorization', tok(USER)).send({ productId: PID, quantity: 1 });
    expect(res.status).toBe(201);
    expect(prisma.cartItem.upsert.mock.calls[0][0].create.quantity).toBe(1);
  });

  it('merges quantities when the product is already in the cart', async () => {
    productClient.getProducts.mockResolvedValue([product]);
    prisma.cart.upsert.mockResolvedValue({ id: 'c1' });
    prisma.cartItem.findUnique.mockResolvedValue({ id: 'i1', quantity: 2 });
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [{ productId: PID, quantity: 4 }] });
    await request(app).post('/api/cart/items').set('Authorization', tok(USER)).send({ productId: PID, quantity: 2 });
    expect(prisma.cartItem.upsert.mock.calls[0][0].update.quantity).toBe(4);
  });

  it('rejects quantity above 10 (validation)', async () => {
    const res = await request(app).post('/api/cart/items').set('Authorization', tok(USER)).send({ productId: PID, quantity: 11 });
    expect(res.status).toBe(400);
  });

  it('rejects a merged quantity above the per-product limit', async () => {
    productClient.getProducts.mockResolvedValue([{ ...product, stock: 50 }]);
    prisma.cart.upsert.mockResolvedValue({ id: 'c1' });
    prisma.cartItem.findUnique.mockResolvedValue({ id: 'i1', quantity: 8 });
    const res = await request(app).post('/api/cart/items').set('Authorization', tok(USER)).send({ productId: PID, quantity: 3 });
    expect(res.status).toBe(400);
  });

  it('returns 404 for an unknown product', async () => {
    productClient.getProducts.mockResolvedValue([]);
    const res = await request(app).post('/api/cart/items').set('Authorization', tok(USER)).send({ productId: PID, quantity: 1 });
    expect(res.status).toBe(404);
  });

  it('returns 409 for an out-of-stock product', async () => {
    productClient.getProducts.mockResolvedValue([{ ...product, stock: 0 }]);
    prisma.cart.upsert.mockResolvedValue({ id: 'c1' });
    prisma.cartItem.findUnique.mockResolvedValue(null);
    const res = await request(app).post('/api/cart/items').set('Authorization', tok(USER)).send({ productId: PID, quantity: 1 });
    expect(res.status).toBe(409);
  });

  it('returns 409 when asking for more than is in stock', async () => {
    productClient.getProducts.mockResolvedValue([{ ...product, stock: 2 }]);
    prisma.cart.upsert.mockResolvedValue({ id: 'c1' });
    prisma.cartItem.findUnique.mockResolvedValue(null);
    const res = await request(app).post('/api/cart/items').set('Authorization', tok(USER)).send({ productId: PID, quantity: 3 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/Only 2 left/);
  });

  it('PATCH returns 404 when the item is not in the cart', async () => {
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [] });
    prisma.cartItem.findUnique.mockResolvedValue(null);
    const res = await request(app).patch(`/api/cart/items/${PID}`).set('Authorization', tok(USER)).send({ quantity: 2 });
    expect(res.status).toBe(404);
  });

  it('DELETE removes the item for this user\'s cart only', async () => {
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [] });
    const res = await request(app).delete(`/api/cart/items/${PID}`).set('Authorization', tok(USER));
    expect(res.status).toBe(200);
    expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith({ where: { cartId: 'c1', productId: PID } });
  });
});

describe('checkout', () => {
  function primeCart() {
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [{ productId: PID, quantity: 2 }] });
    productClient.getProducts.mockResolvedValue([product]);
    productClient.reserveStock.mockResolvedValue();
    productClient.releaseStock.mockResolvedValue();
    prisma.order.create.mockResolvedValue({ id: OID });
    prisma.cartItem.deleteMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation((ops) => Promise.all(ops));
  }

  it('validates card details before touching the cart', async () => {
    const res = await request(app).post('/api/orders/checkout').set('Authorization', tok(USER)).send({ ...card, expiry: '01/20' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.some((d) => d.path === 'expiry')).toBe(true);
    expect(prisma.cart.findUnique).not.toHaveBeenCalled();
  });

  it('rejects an invalid card number', async () => {
    const res = await request(app).post('/api/orders/checkout').set('Authorization', tok(USER)).send({ ...card, cardNumber: '1234' });
    expect(res.status).toBe(400);
  });

  it('rejects an empty cart', async () => {
    prisma.cart.findUnique.mockResolvedValue({ id: 'c1', items: [] });
    const res = await request(app).post('/api/orders/checkout').set('Authorization', tok(USER)).send(card);
    expect(res.status).toBe(400);
  });

  it('creates a PAID order on success', async () => {
    primeCart();
    prisma.order.update.mockResolvedValue({ id: OID, status: 'PAID', payments: [{ status: 'SUCCESS' }], items: [] });
    const res = await request(app).post('/api/orders/checkout').set('Authorization', tok(USER)).send(card);
    expect(res.status).toBe(201);
    expect(res.body.order.status).toBe('PAID');
    expect(productClient.reserveStock).toHaveBeenCalledWith([{ productId: PID, quantity: 2 }]);
    expect(productClient.releaseStock).not.toHaveBeenCalled();
  });

  it('returns 402 and releases stock when the card is declined', async () => {
    primeCart();
    prisma.order.update.mockResolvedValue({ id: OID, status: 'PAYMENT_FAILED', payments: [{ status: 'FAILED' }], items: [] });
    const res = await request(app).post('/api/orders/checkout').set('Authorization', tok(USER)).send({ ...card, cardNumber: '4000000000000002' });
    expect(res.status).toBe(402);
    expect(res.body.error.message).toMatch(/Card declined/);
    expect(productClient.releaseStock).toHaveBeenCalledWith([{ productId: PID, quantity: 2 }]);
    expect(prisma.cartItem.deleteMany).not.toHaveBeenCalled();
  });

  it('returns 409 when stock was taken between cart and checkout', async () => {
    primeCart();
    productClient.reserveStock.mockRejectedValue(new HttpError(409, 'Insufficient stock or product unavailable'));
    const res = await request(app).post('/api/orders/checkout').set('Authorization', tok(USER)).send(card);
    expect(res.status).toBe(409);
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it('returns 503 when the product service is down', async () => {
    primeCart();
    productClient.getProducts.mockRejectedValue(new HttpError(503, 'Product service is unavailable'));
    expect((await request(app).post('/api/orders/checkout').set('Authorization', tok(USER)).send(card)).status).toBe(503);
  });
});

describe('orders', () => {
  const order = { id: OID, userId: USER, status: 'PAID', items: [{ productId: PID, quantity: 2 }], payments: [] };

  it('lists only the caller\'s orders', async () => {
    prisma.order.findMany.mockResolvedValue([order]);
    const res = await request(app).get('/api/orders').set('Authorization', tok(USER));
    expect(res.status).toBe(200);
    expect(prisma.order.findMany.mock.calls[0][0].where).toEqual({ userId: USER });
  });

  it('returns the caller\'s own order', async () => {
    prisma.order.findUnique.mockResolvedValue(order);
    expect((await request(app).get(`/api/orders/${OID}`).set('Authorization', tok(USER))).status).toBe(200);
  });

  it('returns 404 (not 403) for someone else\'s order', async () => {
    prisma.order.findUnique.mockResolvedValue(order);
    expect((await request(app).get(`/api/orders/${OID}`).set('Authorization', tok(OTHER))).status).toBe(404);
  });

  it('lets an admin read any order', async () => {
    prisma.order.findUnique.mockResolvedValue(order);
    expect((await request(app).get(`/api/orders/${OID}`).set('Authorization', tok(OTHER, 'ADMIN'))).status).toBe(200);
  });

  it('returns 400 for a malformed order id', async () => {
    expect((await request(app).get('/api/orders/abc').set('Authorization', tok(USER))).status).toBe(400);
  });

  it('cancels a paid order and returns stock', async () => {
    prisma.order.findUnique.mockResolvedValue(order);
    prisma.order.updateMany.mockResolvedValue({ count: 1 });
    productClient.releaseStock.mockResolvedValue();
    const res = await request(app).post(`/api/orders/${OID}/cancel`).set('Authorization', tok(USER));
    expect(res.status).toBe(200);
    expect(productClient.releaseStock).toHaveBeenCalledWith([{ productId: PID, quantity: 2 }]);
  });

  it('returns 409 when cancelling an already-cancelled order', async () => {
    prisma.order.findUnique.mockResolvedValue({ ...order, status: 'CANCELLED' });
    prisma.order.updateMany.mockResolvedValue({ count: 0 });
    const res = await request(app).post(`/api/orders/${OID}/cancel`).set('Authorization', tok(USER));
    expect(res.status).toBe(409);
    expect(productClient.releaseStock).not.toHaveBeenCalled();
  });

  it('GET /api/admin/orders is forbidden for customers and allowed for admins', async () => {
    expect((await request(app).get('/api/admin/orders').set('Authorization', tok(USER))).status).toBe(403);
    prisma.order.findMany.mockResolvedValue([order]);
    const ok = await request(app).get('/api/admin/orders').set('Authorization', tok(OTHER, 'ADMIN'));
    expect(ok.status).toBe(200);
    expect(ok.body.data).toHaveLength(1);
  });
});
