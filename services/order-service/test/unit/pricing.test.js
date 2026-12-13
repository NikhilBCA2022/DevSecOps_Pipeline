const { lineTotal, computeTotals, nextQuantity, MAX_QUANTITY_PER_ITEM } = require('../../src/lib/pricing');

describe('lineTotal', () => {
  it('multiplies unit price by quantity in integer cents', () => {
    expect(lineTotal(129900, 3)).toBe(389700);
  });
  it('rejects invalid input', () => {
    expect(() => lineTotal(-1, 1)).toThrow();
    expect(() => lineTotal(100, 0)).toThrow();
    expect(() => lineTotal(10.5, 1)).toThrow();
    expect(() => lineTotal(100, 1.5)).toThrow();
  });
});

describe('computeTotals', () => {
  it('sums all lines', () => {
    expect(computeTotals([{ unitPriceCents: 1000, quantity: 2 }, { unitPriceCents: 250, quantity: 4 }])).toBe(3000);
  });
  it('is zero for no lines', () => {
    expect(computeTotals([])).toBe(0);
  });
  it('does not suffer floating point drift (integer cents)', () => {
    expect(computeTotals([{ unitPriceCents: 10, quantity: 3 }, { unitPriceCents: 20, quantity: 1 }])).toBe(50);
  });
});

describe('nextQuantity', () => {
  it('adds to the existing quantity', () => {
    expect(nextQuantity(2, 3)).toBe(5);
  });
  it('allows exactly the maximum', () => {
    expect(nextQuantity(7, 3)).toBe(MAX_QUANTITY_PER_ITEM);
  });
  it('throws a 400 HttpError above the maximum', () => {
    let error;
    try { nextQuantity(8, 3); } catch (e) { error = e; }
    expect(error).toBeDefined();
    expect(error.status).toBe(400);
  });
});
