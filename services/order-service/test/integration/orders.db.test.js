// Integration tests: real Order Service + real Prisma + real PostgreSQL (order_db_test),
// talking over real HTTP to a small in-process fake of the Product Service's internal API.
const http = require('http');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { prisma } = require('../../src/db');
const app = require('../../src/app');

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const tok = (id, role = 'CUSTOMER') => `Bearer ${jwt.sign({ role, email: 'x@y.com' }, process.env.JWT_SECRET, { subject: id })}`;
const GOOD = { cardholderName: 'Asha Rao', cardNumber: '4242424242424242', expiry: '12/99', cvv: '123' };
const DECLINED = { ...GOOD, cardNumber: '4000000000000002' };

const MOUSE = '33333333-3333-4333-8333-333333333333';
const LAST = '44444444-4444-4444-8444-444444444444';
const catalogue = new Map();
let server;

function resetCatalogue() {
  catalogue.clear();
  catalogue.set(MOUSE, { id: MOUSE, name: 'Mouse', priceCents: 1000, stock: 5, isActive: true });
  catalogue.set(LAST, { id: LAST, name: 'Last Unit', priceCents: 500, stock: 1, isActive: true });
}

function startFakeProductService() {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => { raw += c; });
      req.on('end', () => {
        const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
        if (req.headers['x-internal-api-key'] !== 'test-internal-key') return send(401, { error: { message: 'bad key' } });
        const body = raw ? JSON.parse(raw) : {};
        if (req.url === '/internal/products/batch') return send(200, { data: body.ids.map((id) => catalogue.get(id)).filter(Boolean) });
        if (req.url === '/internal/stock/reserve') {
          for (const it of body.items) {
            const p = catalogue.get(it.productId);
            if (!p || !p.isActive || p.stock < it.quantity) {
              return send(409, { error: { message: 'Insufficient stock or product unavailable', details: { productId: it.productId } } });
            }
          }
          body.items.forEach((it) => { catalogue.get(it.productId).stock -= it.quantity; });
          return send(200, { reserved: true });
        }
        if (req.url === '/internal/stock/release') {
          body.items.forEach((it) => { catalogue.get(it.productId).stock += it.quantity; });
          return send(200, { released: true });
        }
        return send(404, { error: { message: 'not found' } });
      });
    });
    server.listen(4999, resolve);
  });
}

const stopServer = () => new Promise((resolve) => {
  if (!server || !server.listening) return resolve();
  if (server.closeAllConnections) server.closeAllConnections();
  return server.close(() => resolve());
});

const add = (user, productId, quantity) =>
  request(app).post('/api/cart/items').set('Authorization', tok(user)).send({ productId, quantity });
const pay = (user, card = GOOD) => request(app).post('/api/orders/checkout').set('Authorization', tok(user)).send(card);

beforeAll(startFakeProductService);
afterAll(async () => {
  await stopServer();
  await prisma.order.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.$disconnect();
});
beforeEach(async () => {
  resetCatalogue();
  await prisma.order.deleteMany();
  await prisma.cart.deleteMany();
});

describe('cart persistence', () => {
  it('stores one row per product and merges repeated adds', async () => {
    expect((await add(USER_A, MOUSE, 2)).status).toBe(201);
    const second = await add(USER_A, MOUSE, 1);
    expect(second.body.items[0].quantity).toBe(3);
    expect(second.body.totalCents).toBe(3000);
    expect(await prisma.cartItem.count()).toBe(1);
  });

  it('keeps carts separate per user', async () => {
    await add(USER_A, MOUSE, 1);
    const b = await request(app).get('/api/cart').set('Authorization', tok(USER_B));
    expect(b.body.items).toEqual([]);
  });

  it('refuses to add more than is in stock', async () => {
    const res = await add(USER_A, LAST, 2);
    expect(res.status).toBe(409);
    expect(await prisma.cartItem.count()).toBe(0);
  });
});

describe('checkout with the database and the product service', () => {
  it('successful payment: PAID order with price snapshot, payment row, stock decremented, cart cleared', async () => {
    await add(USER_A, MOUSE, 2);
    const res = await pay(USER_A);
    expect(res.status).toBe(201);
    const order = await prisma.order.findUnique({ where: { id: res.body.order.id }, include: { items: true, payments: true } });
    expect(order.status).toBe('PAID');
    expect(order.totalCents).toBe(2000);
    expect(order.items[0]).toMatchObject({ productName: 'Mouse', unitPriceCents: 1000, quantity: 2 });
    expect(order.payments).toHaveLength(1);
    expect(order.payments[0]).toMatchObject({ status: 'SUCCESS', method: 'CARD ****4242', amountCents: 2000 });
    expect(JSON.stringify(order).includes('4242424242424242')).toBe(false);
    expect(catalogue.get(MOUSE).stock).toBe(3);
    expect(await prisma.cartItem.count()).toBe(0);
  });

  it('declined payment: PAYMENT_FAILED, stock restored, cart kept for retry', async () => {
    await add(USER_A, MOUSE, 2);
    const res = await pay(USER_A, DECLINED);
    expect(res.status).toBe(402);
    const order = await prisma.order.findUnique({ where: { id: res.body.order.id }, include: { payments: true } });
    expect(order.status).toBe('PAYMENT_FAILED');
    expect(order.payments[0].status).toBe('FAILED');
    expect(catalogue.get(MOUSE).stock).toBe(5);
    expect(await prisma.cartItem.count()).toBe(1);
    const retry = await pay(USER_A);
    expect(retry.status).toBe(201);
  });

  it('keeps the purchase-time price when the catalogue price changes later', async () => {
    await add(USER_A, MOUSE, 1);
    const res = await pay(USER_A);
    catalogue.get(MOUSE).priceCents = 9999;
    const read = await request(app).get(`/api/orders/${res.body.order.id}`).set('Authorization', tok(USER_A));
    expect(read.body.order.items[0].unitPriceCents).toBe(1000);
    expect(read.body.order.totalCents).toBe(1000);
  });

  it('rejects checkout when stock disappeared after the item was added to the cart', async () => {
    await add(USER_A, MOUSE, 4);
    catalogue.get(MOUSE).stock = 2;
    const res = await pay(USER_A);
    expect(res.status).toBe(409);
    expect(await prisma.order.count()).toBe(0);
    expect(catalogue.get(MOUSE).stock).toBe(2);
  });

  it('two customers racing for the last unit: one order is PAID, the other gets 409 and no order row', async () => {
    await add(USER_A, LAST, 1);
    await add(USER_B, LAST, 1);
    const [a, b] = await Promise.all([pay(USER_A), pay(USER_B)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await prisma.order.count({ where: { status: 'PAID' } })).toBe(1);
    expect(await prisma.order.count()).toBe(1);
    expect(catalogue.get(LAST).stock).toBe(0);
  });
});

describe('order management', () => {
  it('cancelling a paid order restores stock exactly once', async () => {
    await add(USER_A, MOUSE, 2);
    const order = (await pay(USER_A)).body.order;
    expect(catalogue.get(MOUSE).stock).toBe(3);
    const first = await request(app).post(`/api/orders/${order.id}/cancel`).set('Authorization', tok(USER_A));
    expect(first.status).toBe(200);
    expect(first.body.order.status).toBe('CANCELLED');
    expect(catalogue.get(MOUSE).stock).toBe(5);
    const second = await request(app).post(`/api/orders/${order.id}/cancel`).set('Authorization', tok(USER_A));
    expect(second.status).toBe(409);
    expect(catalogue.get(MOUSE).stock).toBe(5);
  });

  it('isolates orders between users, while admins can see all', async () => {
    await add(USER_A, MOUSE, 1);
    const order = (await pay(USER_A)).body.order;
    expect((await request(app).get(`/api/orders/${order.id}`).set('Authorization', tok(USER_B))).status).toBe(404);
    expect((await request(app).get('/api/orders').set('Authorization', tok(USER_B))).body.data).toEqual([]);
    expect((await request(app).post(`/api/orders/${order.id}/cancel`).set('Authorization', tok(USER_B))).status).toBe(404);
    const all = await request(app).get('/api/admin/orders').set('Authorization', tok(USER_B, 'ADMIN'));
    expect(all.body.data).toHaveLength(1);
  });
});

describe('product service outage (keep this last: it stops the fake server)', () => {
  it('cart and checkout return 503 instead of crashing', async () => {
    await add(USER_A, MOUSE, 1);
    await stopServer();
    expect((await request(app).get('/api/cart').set('Authorization', tok(USER_A))).status).toBe(503);
    expect((await pay(USER_A)).status).toBe(503);
    expect(await prisma.order.count()).toBe(0);
  });
});
