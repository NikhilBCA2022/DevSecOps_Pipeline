const { productCreateSchema, productUpdateSchema, listQuerySchema, stockItemsSchema } = require('../../src/schemas');

const valid = { sku: 'SKU-1', name: 'Thing', category: 'Misc', priceCents: 1000, stock: 5 };

describe('productCreateSchema', () => {
  it('applies defaults', () => {
    const p = productCreateSchema.parse(valid);
    expect(p.description).toBe('');
    expect(p.isActive).toBe(true);
  });
  it.each([
    ['zero price', { priceCents: 0 }],
    ['negative price', { priceCents: -5 }],
    ['fractional price', { priceCents: 10.5 }],
    ['negative stock', { stock: -1 }],
    ['blank name', { name: ' ' }],
    ['bad image url', { imageUrl: 'not a url' }],
  ])('rejects %s', (label, override) => {
    expect(productCreateSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });
});

describe('productUpdateSchema', () => {
  it('requires at least one field', () => {
    expect(productUpdateSchema.safeParse({}).success).toBe(false);
  });
  it('does not accept a new sku (immutable)', () => {
    expect(productUpdateSchema.parse({ name: 'X', sku: 'NEW' }).sku).toBeUndefined();
  });
});

describe('listQuerySchema', () => {
  it('coerces and defaults paging', () => {
    expect(listQuerySchema.parse({})).toMatchObject({ page: 1, limit: 12, inStock: false });
    expect(listQuerySchema.parse({ page: '3', limit: '5', inStock: 'true' })).toMatchObject({ page: 3, limit: 5, inStock: true });
  });
  it('rejects limit above 50 and page below 1', () => {
    expect(listQuerySchema.safeParse({ limit: '51' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ page: '0' }).success).toBe(false);
  });
});

describe('stockItemsSchema', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  it('rejects duplicate product ids', () => {
    expect(stockItemsSchema.safeParse({ items: [{ productId: id, quantity: 1 }, { productId: id, quantity: 2 }] }).success).toBe(false);
  });
  it('rejects zero quantity and empty lists', () => {
    expect(stockItemsSchema.safeParse({ items: [{ productId: id, quantity: 0 }] }).success).toBe(false);
    expect(stockItemsSchema.safeParse({ items: [] }).success).toBe(false);
  });
});
