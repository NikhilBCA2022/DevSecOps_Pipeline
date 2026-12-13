// Builds the cart the client sees: DB rows (productId, quantity) enriched with live name/price/stock
// from the Product Service. Prices are always the current catalogue price, never stored in the cart.
async function buildCartView(prisma, productClient, userId) {
  const cart = await prisma.cart.findUnique({ where: { userId }, include: { items: { orderBy: { id: 'asc' } } } });
  const items = cart ? cart.items : [];
  if (items.length === 0) return { items: [], totalCents: 0, itemCount: 0 };

  const products = await productClient.getProducts(items.map((i) => i.productId));
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = items.map((i) => {
    const p = byId.get(i.productId);
    const unavailable = !p || !p.isActive;
    return {
      productId: i.productId,
      name: p ? p.name : 'Unavailable product',
      unitPriceCents: p ? p.priceCents : 0,
      quantity: i.quantity,
      stock: p ? p.stock : 0,
      unavailable,
      lineTotalCents: unavailable ? 0 : p.priceCents * i.quantity,
    };
  });
  return {
    items: lines,
    totalCents: lines.reduce((s, l) => s + l.lineTotalCents, 0),
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
  };
}

module.exports = { buildCartView };
