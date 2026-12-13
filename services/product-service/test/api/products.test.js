jest.mock('../../src/db', () => ({
  prisma: {
    product: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { prisma } = require('../../src/db');
const app = require('../../src/app');

const PID = '33333333-3333-4333-8333-333333333333';
const product = { id: PID, sku: 'S1', name: 'Mouse', description: 'd', category: 'Electronics', priceCents: 1000, stock: 5, imageUrl: null, isActive: true };
const token = (role) => `Bearer ${jwt.sign({ role, email: 'x@y.com' }, process.env.JWT_SECRET, { subject: '44444444-4444-4444-8444-444444444444' })}`;
const KEY = { 'x-internal-api-key': 'test-internal-key' };

describe('GET /api/products', () => {
  it('returns a page with pagination metadata', async () => {
    prisma.product.count.mockResolvedValue(25);
    prisma.product.findMany.mockResolvedValue([product]);
    const res = await request(app).get('/api/products?page=2&limit=10');
    expect(res.status).toBe(200);
    expect(res.body.pagination).toEqual({ page: 2, limit: 10, total: 25, totalPages: 3 });
    expect(prisma.product.findMany.mock.calls[0][0]).toMatchObject({ skip: 10, take: 10 });
  });

  it('only queries active products and applies search and category filters', async () => {
    prisma.product.count.mockResolvedValue(0);
    prisma.product.findMany.mockResolvedValue([]);
    await request(app).get('/api/products?search=mouse&category=Electronics&inStock=true');
    const { where } = prisma.product.findMany.mock.calls[0][0];
    expect(where.isActive).toBe(true);
    expect(where.category).toBe('Electronics');
    expect(where.stock).toEqual({ gt: 0 });
    expect(where.OR).toHaveLength(2);
  });

  it('rejects an out-of-range limit', async () => {
    expect((await request(app).get('/api/products?limit=500')).status).toBe(400);
  });
});

describe('GET /api/products/:id', () => {
  it('returns the product', async () => {
    prisma.product.findUnique.mockResolvedValue(product);
    expect((await request(app).get(`/api/products/${PID}`)).status).toBe(200);
  });
  it('hides inactive products', async () => {
    prisma.product.findUnique.mockResolvedValue({ ...product, isActive: false });
    expect((await request(app).get(`/api/products/${PID}`)).status).toBe(404);
  });
  it('returns 400 for a malformed id', async () => {
    expect((await request(app).get('/api/products/abc')).status).toBe(400);
  });
  it('serves /categories before /:id', async () => {
    prisma.product.findMany.mockResolvedValue([{ category: 'Books' }, { category: 'Home' }]);
    const res = await request(app).get('/api/products/categories');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(['Books', 'Home']);
  });
});

describe('admin product management', () => {
  const body = { sku: 'NEW-1', name: 'New', category: 'Misc', priceCents: 500, stock: 3 };

  it('POST requires authentication', async () => {
    expect((await request(app).post('/api/products').send(body)).status).toBe(401);
  });
  it('POST is forbidden for customers', async () => {
    expect((await request(app).post('/api/products').set('Authorization', token('CUSTOMER')).send(body)).status).toBe(403);
    expect(prisma.product.create).not.toHaveBeenCalled();
  });
  it('POST creates for admins', async () => {
    prisma.product.create.mockResolvedValue({ ...product, ...body });
    const res = await request(app).post('/api/products').set('Authorization', token('ADMIN')).send(body);
    expect(res.status).toBe(201);
  });
  it('POST rejects a negative price', async () => {
    const res = await request(app).post('/api/products').set('Authorization', token('ADMIN')).send({ ...body, priceCents: -1 });
    expect(res.status).toBe(400);
  });
  it('POST returns 409 for a duplicate SKU', async () => {
    prisma.product.create.mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' }));
    const res = await request(app).post('/api/products').set('Authorization', token('ADMIN')).send(body);
    expect(res.status).toBe(409);
  });
  it('PUT updates and returns 404 when missing', async () => {
    prisma.product.update.mockResolvedValueOnce({ ...product, priceCents: 2000 });
    const ok = await request(app).put(`/api/products/${PID}`).set('Authorization', token('ADMIN')).send({ priceCents: 2000 });
    expect(ok.status).toBe(200);
    prisma.product.update.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'P2025' }));
    const missing = await request(app).put(`/api/products/${PID}`).set('Authorization', token('ADMIN')).send({ priceCents: 2000 });
    expect(missing.status).toBe(404);
  });
  it('PUT rejects an empty body', async () => {
    expect((await request(app).put(`/api/products/${PID}`).set('Authorization', token('ADMIN')).send({})).status).toBe(400);
  });
  it('DELETE soft-deletes (isActive=false)', async () => {
    prisma.product.update.mockResolvedValue({ ...product, isActive: false });
    const res = await request(app).delete(`/api/products/${PID}`).set('Authorization', token('ADMIN'));
    expect(res.status).toBe(204);
    expect(prisma.product.update.mock.calls[0][0].data).toEqual({ isActive: false });
  });
  it('DELETE is forbidden for customers', async () => {
    expect((await request(app).delete(`/api/products/${PID}`).set('Authorization', token('CUSTOMER'))).status).toBe(403);
  });
});

describe('internal API', () => {
  it('rejects calls without the internal key', async () => {
    expect((await request(app).post('/internal/products/batch').send({ ids: [PID] })).status).toBe(401);
  });
  it('rejects a wrong key of the same length', async () => {
    const res = await request(app).post('/internal/products/batch').set('x-internal-api-key', 'test-internal-kez').send({ ids: [PID] });
    expect(res.status).toBe(401);
  });
  it('batch returns product data', async () => {
    prisma.product.findMany.mockResolvedValue([product]);
    const res = await request(app).post('/internal/products/batch').set(KEY).send({ ids: [PID] });
    expect(res.status).toBe(200);
    expect(res.body.data[0].id).toBe(PID);
  });
  it('reserve returns 409 when stock is insufficient', async () => {
    prisma.$transaction.mockImplementation(async (fn) => fn({ product: { updateMany: async () => ({ count: 0 }) } }));
    const res = await request(app).post('/internal/stock/reserve').set(KEY).send({ items: [{ productId: PID, quantity: 99 }] });
    expect(res.status).toBe(409);
    expect(res.body.error.details.productId).toBe(PID);
  });
  it('reserve succeeds when stock is available', async () => {
    prisma.$transaction.mockImplementation(async (fn) => fn({ product: { updateMany: async () => ({ count: 1 }) } }));
    const res = await request(app).post('/internal/stock/reserve').set(KEY).send({ items: [{ productId: PID, quantity: 1 }] });
    expect(res.status).toBe(200);
  });
  it('release validates its body', async () => {
    expect((await request(app).post('/internal/stock/release').set(KEY).send({ items: [] })).status).toBe(400);
  });
});
