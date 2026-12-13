const { checkout, cancelOrder } = require('../../src/services/orders');
const gateway = require('../../src/lib/paymentGateway');
const { HttpError } = require('../../src/middleware/errors');

async function rejection(promise) {
  try { await promise; } catch (e) { return e; }
  throw new Error('Expected the promise to reject');
}

// Hand-written fakes (no mocking framework) so the orchestration logic is tested in isolation.
function makeDeps({ cartItems = [{ productId: 'p1', quantity: 2 }], products, reserveError, createError } = {}) {
  const catalogue = products || [{ id: 'p1', name: 'Mouse', priceCents: 1000, stock: 10, isActive: true }];
  const log = { reserve: [], release: [], orderCreate: [], orderUpdate: [], cartCleared: 0 };
  const prisma = {
    cart: { findUnique: async () => (cartItems ? { id: 'cart-1', items: cartItems } : null) },
    order: {
      create: async ({ data }) => { if (createError) throw createError; log.orderCreate.push(data); return { id: 'order-1', ...data }; },
      update: async ({ where, data }) => { log.orderUpdate.push(data); return { id: where.id, status: data.status, payments: [data.payments.create] }; },
    },
    cartItem: { deleteMany: async () => { log.cartCleared += 1; return { count: 1 }; } },
    $transaction: async (ops) => Promise.all(ops),
  };
  const productClient = {
    getProducts: async () => catalogue,
    reserveStock: async (items) => { if (reserveError) throw reserveError; log.reserve.push(items); },
    releaseStock: async (items) => { log.release.push(items); },
  };
  return { log, deps: { prisma, productClient, gateway } };
}

const goodCard = { cardNumber: '4242424242424242', cardholderName: 'A B', expiry: '12/99', cvv: '123' };
const declinedCard = { ...goodCard, cardNumber: '4000000000000002' };
const brokeCard = { ...goodCard, cardNumber: '4000000000009995' };

describe('checkout', () => {
  it('pays: reserves stock, snapshots prices, marks PAID and clears the cart', async () => {
    const { deps, log } = makeDeps();
    const r = await checkout('user-1', goodCard, deps);
    expect(r.paymentSuccess).toBe(true);
    expect(r.order.status).toBe('PAID');
    expect(log.reserve).toEqual([[{ productId: 'p1', quantity: 2 }]]);
    expect(log.orderCreate[0].totalCents).toBe(2000);
    expect(log.orderCreate[0].items.create[0]).toEqual({ productId: 'p1', productName: 'Mouse', unitPriceCents: 1000, quantity: 2 });
    expect(log.cartCleared).toBe(1);
    expect(log.release).toHaveLength(0);
  });

  it('stores only the last four card digits', async () => {
    const { deps, log } = makeDeps();
    const r = await checkout('user-1', goodCard, deps);
    expect(r.order.payments[0].method).toBe('CARD ****4242');
    expect(JSON.stringify(log).includes('4242424242424242')).toBe(false);
  });

  it('declined card: order PAYMENT_FAILED, stock released, cart kept', async () => {
    const { deps, log } = makeDeps();
    const r = await checkout('user-1', declinedCard, deps);
    expect(r.paymentSuccess).toBe(false);
    expect(r.failureReason).toBe('Card declined');
    expect(r.order.status).toBe('PAYMENT_FAILED');
    expect(r.order.payments[0].status).toBe('FAILED');
    expect(log.release).toEqual([[{ productId: 'p1', quantity: 2 }]]);
    expect(log.cartCleared).toBe(0);
  });

  it('insufficient funds behaves like a decline with its own reason', async () => {
    const { deps } = makeDeps();
    const r = await checkout('user-1', brokeCard, deps);
    expect(r.paymentSuccess).toBe(false);
    expect(r.failureReason).toBe('Insufficient funds');
  });

  it('rejects an empty cart', async () => {
    const { deps } = makeDeps({ cartItems: [] });
    expect((await rejection(checkout('user-1', goodCard, deps))).status).toBe(400);
  });

  it('rejects when the user has no cart at all', async () => {
    const { deps } = makeDeps({ cartItems: null });
    expect((await rejection(checkout('user-1', goodCard, deps))).status).toBe(400);
  });

  it('rejects when stock is lower than the quantity, without reserving or creating an order', async () => {
    const { deps, log } = makeDeps({ products: [{ id: 'p1', name: 'Mouse', priceCents: 1000, stock: 1, isActive: true }] });
    const e = await rejection(checkout('user-1', goodCard, deps));
    expect(e.status).toBe(409);
    expect(log.reserve).toHaveLength(0);
    expect(log.orderCreate).toHaveLength(0);
  });

  it('rejects an inactive product', async () => {
    const { deps } = makeDeps({ products: [{ id: 'p1', name: 'Mouse', priceCents: 1000, stock: 10, isActive: false }] });
    expect((await rejection(checkout('user-1', goodCard, deps))).status).toBe(409);
  });

  it('rejects a product that no longer exists', async () => {
    const { deps } = makeDeps({ products: [] });
    expect((await rejection(checkout('user-1', goodCard, deps))).status).toBe(409);
  });

  it('propagates a reservation conflict and creates no order', async () => {
    const { deps, log } = makeDeps({ reserveError: new HttpError(409, 'Insufficient stock or product unavailable') });
    expect((await rejection(checkout('user-1', goodCard, deps))).status).toBe(409);
    expect(log.orderCreate).toHaveLength(0);
    expect(log.release).toHaveLength(0);
  });

  it('releases stock if the order row cannot be created', async () => {
    const { deps, log } = makeDeps({ createError: new Error('db down') });
    const e = await rejection(checkout('user-1', goodCard, deps));
    expect(e.message).toBe('db down');
    expect(log.release).toEqual([[{ productId: 'p1', quantity: 2 }]]);
  });
});

describe('cancelOrder', () => {
  function cancelDeps(order, updateCount) {
    const log = { release: [] };
    const prisma = { order: { findUnique: async () => order, updateMany: async () => ({ count: updateCount }) } };
    const productClient = { releaseStock: async (items) => { log.release.push(items); } };
    return { log, deps: { prisma, productClient } };
  }
  const order = { id: 'o1', userId: 'user-1', status: 'PAID', items: [{ productId: 'p1', quantity: 2 }] };

  it('cancels the owner\'s order and returns the stock', async () => {
    const { deps, log } = cancelDeps(order, 1);
    await cancelOrder('o1', { id: 'user-1', role: 'CUSTOMER' }, deps);
    expect(log.release).toEqual([[{ productId: 'p1', quantity: 2 }]]);
  });

  it('hides other customers\' orders behind a 404', async () => {
    const { deps } = cancelDeps(order, 1);
    expect((await rejection(cancelOrder('o1', { id: 'user-2', role: 'CUSTOMER' }, deps))).status).toBe(404);
  });

  it('lets an admin cancel any order', async () => {
    const { deps, log } = cancelDeps(order, 1);
    await cancelOrder('o1', { id: 'admin-1', role: 'ADMIN' }, deps);
    expect(log.release).toHaveLength(1);
  });

  it('returns 409 and releases nothing when the order is not cancellable', async () => {
    const { deps, log } = cancelDeps({ ...order, status: 'CANCELLED' }, 0);
    expect((await rejection(cancelOrder('o1', { id: 'user-1', role: 'CUSTOMER' }, deps))).status).toBe(409);
    expect(log.release).toHaveLength(0);
  });

  it('returns 404 for an unknown order', async () => {
    const { deps } = cancelDeps(null, 0);
    expect((await rejection(cancelOrder('nope', { id: 'user-1', role: 'CUSTOMER' }, deps))).status).toBe(404);
  });
});
