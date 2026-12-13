const { reserveStock, releaseStock } = require('../../src/lib/stock');

// Minimal fake of the Prisma client: $transaction just runs the callback with a fake tx.
function fakePrisma(updateManyImpl) {
  const calls = [];
  const tx = { product: { updateMany: async (args) => { calls.push(args); return updateManyImpl(args, calls.length); } } };
  return { calls, prisma: { $transaction: async (fn) => fn(tx) } };
}

describe('reserveStock', () => {
  it('decrements each line with a conditional update', async () => {
    const { prisma, calls } = fakePrisma(() => ({ count: 1 }));
    await reserveStock(prisma, [{ productId: 'a', quantity: 2 }, { productId: 'b', quantity: 1 }]);
    expect(calls).toHaveLength(2);
    expect(calls[0].where).toEqual({ id: 'a', isActive: true, stock: { gte: 2 } });
    expect(calls[0].data).toEqual({ stock: { decrement: 2 } });
  });

  it('throws 409 naming the product when a line cannot be reserved', async () => {
    const { prisma } = fakePrisma((args, n) => ({ count: n === 2 ? 0 : 1 }));
    let error;
    try {
      await reserveStock(prisma, [{ productId: 'a', quantity: 1 }, { productId: 'b', quantity: 5 }]);
    } catch (e) { error = e; }
    expect(error).toBeDefined();
    expect(error.status).toBe(409);
    expect(error.details).toEqual({ productId: 'b' });
  });
});

describe('releaseStock', () => {
  it('increments stock for every line', async () => {
    const { prisma, calls } = fakePrisma(() => ({ count: 1 }));
    await releaseStock(prisma, [{ productId: 'a', quantity: 3 }]);
    expect(calls[0].data).toEqual({ stock: { increment: 3 } });
  });
});
