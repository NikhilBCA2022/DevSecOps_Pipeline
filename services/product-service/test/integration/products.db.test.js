// Integration tests: real Express app + real Prisma + real PostgreSQL (product_db_test).
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { prisma } = require('../../src/db');
const app = require('../../src/app');

const KEY = { 'x-internal-api-key': 'test-internal-key' };
const admin = `Bearer ${jwt.sign({ role: 'ADMIN', email: 'a@b.com' }, process.env.JWT_SECRET, { subject: '55555555-5555-4555-8555-555555555555' })}`;

async function make(sku, stock, extra = {}) {
  return prisma.product.create({ data: { sku, name: `Item ${sku}`, description: 'd', category: 'Test', priceCents: 1000, stock, ...extra } });
}

beforeEach(async () => { await prisma.product.deleteMany(); });
afterAll(async () => { await prisma.product.deleteMany(); await prisma.$disconnect(); });

describe('product service + database', () => {
  it('lists only active products, filters by category and searches case-insensitively', async () => {
    await make('A1', 5, { name: 'Wireless Mouse', category: 'Electronics' });
    await make('A2', 5, { name: 'Clean Code', category: 'Books' });
    await make('A3', 5, { name: 'Hidden Mouse', category: 'Electronics', isActive: false });
    const all = await request(app).get('/api/products');
    expect(all.body.pagination.total).toBe(2);
    const search = await request(app).get('/api/products?search=MOUSE');
    expect(search.body.data.map((p) => p.sku)).toEqual(['A1']);
    const cat = await request(app).get('/api/products?category=Books');
    expect(cat.body.data.map((p) => p.sku)).toEqual(['A2']);
  });

  it('paginates', async () => {
    for (let i = 0; i < 5; i++) await make(`P${i}`, 1);
    const page = await request(app).get('/api/products?limit=2&page=3');
    expect(page.body.data).toHaveLength(1);
    expect(page.body.pagination.totalPages).toBe(3);
  });

  it('admin can create, update and soft-delete; SKU is unique', async () => {
    const create = await request(app).post('/api/products').set('Authorization', admin)
      .send({ sku: 'NEW-1', name: 'New', category: 'Misc', priceCents: 500, stock: 2 });
    expect(create.status).toBe(201);
    const dup = await request(app).post('/api/products').set('Authorization', admin)
      .send({ sku: 'NEW-1', name: 'Again', category: 'Misc', priceCents: 500, stock: 2 });
    expect(dup.status).toBe(409);
    const id = create.body.product.id;
    const upd = await request(app).put(`/api/products/${id}`).set('Authorization', admin).send({ priceCents: 900 });
    expect(upd.body.product.priceCents).toBe(900);
    expect((await request(app).delete(`/api/products/${id}`).set('Authorization', admin)).status).toBe(204);
    expect((await request(app).get(`/api/products/${id}`)).status).toBe(404);
    expect((await prisma.product.findUnique({ where: { id } })).isActive).toBe(false);
  });

  it('reserve decrements stock for all lines; release restores it', async () => {
    const a = await make('R1', 5);
    const b = await make('R2', 3);
    const items = [{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 3 }];
    expect((await request(app).post('/internal/stock/reserve').set(KEY).send({ items })).status).toBe(200);
    expect((await prisma.product.findUnique({ where: { id: a.id } })).stock).toBe(3);
    expect((await prisma.product.findUnique({ where: { id: b.id } })).stock).toBe(0);
    expect((await request(app).post('/internal/stock/release').set(KEY).send({ items })).status).toBe(200);
    expect((await prisma.product.findUnique({ where: { id: a.id } })).stock).toBe(5);
  });

  it('reserve is all-or-nothing: a failing line rolls back earlier lines', async () => {
    const a = await make('T1', 5);
    const b = await make('T2', 1);
    const res = await request(app).post('/internal/stock/reserve').set(KEY)
      .send({ items: [{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 4 }] });
    expect(res.status).toBe(409);
    expect((await prisma.product.findUnique({ where: { id: a.id } })).stock).toBe(5);
    expect((await prisma.product.findUnique({ where: { id: b.id } })).stock).toBe(1);
  });

  it('two concurrent buyers of the last unit: exactly one succeeds, stock never goes negative', async () => {
    const p = await make('LAST', 1);
    const body = { items: [{ productId: p.id, quantity: 1 }] };
    const [r1, r2] = await Promise.all([
      request(app).post('/internal/stock/reserve').set(KEY).send(body),
      request(app).post('/internal/stock/reserve').set(KEY).send(body),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    expect((await prisma.product.findUnique({ where: { id: p.id } })).stock).toBe(0);
  });

  it('refuses to reserve an inactive product', async () => {
    const p = await make('OFF', 10, { isActive: false });
    const res = await request(app).post('/internal/stock/reserve').set(KEY).send({ items: [{ productId: p.id, quantity: 1 }] });
    expect(res.status).toBe(409);
  });
});
