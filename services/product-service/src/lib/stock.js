const { HttpError } = require('../middleware/errors');

// All-or-nothing: if any line cannot be reserved the transaction is rolled back and nothing is decremented.
// The conditional updateMany (stock >= quantity) is atomic in PostgreSQL, so two concurrent buyers of
// the last unit cannot both succeed.
async function reserveStock(prisma, items) {
  return prisma.$transaction(async (tx) => {
    for (const item of items) {
      const result = await tx.product.updateMany({
        where: { id: item.productId, isActive: true, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (result.count !== 1) {
        throw new HttpError(409, 'Insufficient stock or product unavailable', { productId: item.productId });
      }
    }
  });
}

async function releaseStock(prisma, items) {
  return prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.product.updateMany({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
  });
}

module.exports = { reserveStock, releaseStock };
