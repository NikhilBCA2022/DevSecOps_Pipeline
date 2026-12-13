const { HttpError } = require('../middleware/errors');
const { computeTotals } = require('../lib/pricing');

const ORDER_INCLUDE = { items: true, payments: true };

async function safeRelease(productClient, items) {
  try {
    await productClient.releaseStock(items);
  } catch (e) {
    // Do not mask the original outcome; surface in logs so an operator can reconcile stock.
    console.error('Failed to release reserved stock', JSON.stringify(items), e.message);
  }
}

// Checkout sequence:
//   1. load cart, 2. validate against live product data, 3. reserve stock (atomic, all-or-nothing),
//   4. create PENDING order with price snapshot, 5. charge (mock), 6. mark PAID and clear cart
//   or mark PAYMENT_FAILED and release the stock (cart is kept so the customer can retry).
// `deps` = { prisma, productClient, gateway } is injected so the logic can be unit-tested.
async function checkout(userId, payment, deps) {
  const { prisma, productClient, gateway } = deps;

  const cart = await prisma.cart.findUnique({ where: { userId }, include: { items: true } });
  if (!cart || cart.items.length === 0) throw new HttpError(400, 'Your cart is empty');

  const products = await productClient.getProducts(cart.items.map((i) => i.productId));
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = cart.items.map((item) => {
    const p = byId.get(item.productId);
    if (!p || !p.isActive) {
      throw new HttpError(409, 'A product in your cart is no longer available', { productId: item.productId });
    }
    if (p.stock < item.quantity) {
      throw new HttpError(409, `Not enough stock for ${p.name}`, { productId: item.productId, available: p.stock });
    }
    return { productId: p.id, productName: p.name, unitPriceCents: p.priceCents, quantity: item.quantity };
  });
  const totalCents = computeTotals(lines);
  const stockItems = lines.map((l) => ({ productId: l.productId, quantity: l.quantity }));

  await productClient.reserveStock(stockItems); // throws 409 if someone else took the stock meanwhile

  let order;
  try {
    order = await prisma.order.create({ data: { userId, totalCents, status: 'PENDING', items: { create: lines } } });
  } catch (e) {
    await safeRelease(productClient, stockItems);
    throw e;
  }

  const result = gateway.charge({ cardNumber: payment.cardNumber, amountCents: totalCents });
  const method = `CARD ****${payment.cardNumber.slice(-4)}`; // never store the full card number
  const paymentData = {
    method,
    amountCents: totalCents,
    reference: result.reference,
    status: result.success ? 'SUCCESS' : 'FAILED',
  };

  if (result.success) {
    const [paid] = await prisma.$transaction([
      prisma.order.update({
        where: { id: order.id },
        data: { status: 'PAID', payments: { create: paymentData } },
        include: ORDER_INCLUDE,
      }),
      prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
    ]);
    return { order: paid, paymentSuccess: true };
  }

  const failed = await prisma.order.update({
    where: { id: order.id },
    data: { status: 'PAYMENT_FAILED', payments: { create: paymentData } },
    include: ORDER_INCLUDE,
  });
  await safeRelease(productClient, stockItems);
  return { order: failed, paymentSuccess: false, failureReason: result.failureReason };
}

// Cancels a PENDING or PAID order and returns its stock. The conditional updateMany makes a double
// cancel (e.g. two browser tabs) release stock only once.
async function cancelOrder(orderId, user, deps) {
  const { prisma, productClient } = deps;
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order || (order.userId !== user.id && user.role !== 'ADMIN')) throw new HttpError(404, 'Order not found');

  const result = await prisma.order.updateMany({
    where: { id: orderId, status: { in: ['PENDING', 'PAID'] } },
    data: { status: 'CANCELLED' },
  });
  if (result.count === 0) throw new HttpError(409, `An order that is ${order.status} cannot be cancelled`);

  await safeRelease(productClient, order.items.map((i) => ({ productId: i.productId, quantity: i.quantity })));
  return prisma.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
}

module.exports = { checkout, cancelOrder, ORDER_INCLUDE };
