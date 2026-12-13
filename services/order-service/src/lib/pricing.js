const { HttpError } = require('../middleware/errors');

const MAX_QUANTITY_PER_ITEM = 10;

function lineTotal(unitPriceCents, quantity) {
  if (!Number.isInteger(unitPriceCents) || unitPriceCents < 0 || !Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError('Invalid unit price or quantity');
  }
  return unitPriceCents * quantity;
}

function computeTotals(lines) {
  return lines.reduce((sum, l) => sum + lineTotal(l.unitPriceCents, l.quantity), 0);
}

// New quantity after adding to an existing cart line, enforcing the per-product limit.
function nextQuantity(existing, toAdd, max = MAX_QUANTITY_PER_ITEM) {
  const total = existing + toAdd;
  if (total > max) throw new HttpError(400, `You can buy at most ${max} of one product per order`);
  return total;
}

module.exports = { MAX_QUANTITY_PER_ITEM, lineTotal, computeTotals, nextQuantity };
