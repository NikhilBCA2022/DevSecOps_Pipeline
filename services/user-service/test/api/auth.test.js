jest.mock('../../src/db', () => ({
  prisma: { user: { findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn(), update: jest.fn() } },
}));

const request = require('supertest');
const bcrypt = require('bcrypt');
const { prisma } = require('../../src/db');
const app = require('../../src/app');
const { signToken } = require('../../src/lib/token');

const ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';
const baseUser = { id: ID, email: 'alice@example.com', name: 'Alice', role: 'CUSTOMER', createdAt: new Date(), updatedAt: new Date() };
const bearer = (u) => `Bearer ${signToken(u)}`;

describe('POST /api/auth/register', () => {
  const body = { email: 'Alice@Example.com', password: 'Passw0rd1', name: 'Alice' };

  it('creates a customer and returns a token without the password hash', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({ ...baseUser, ...data }));
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('alice@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data.role).toBeUndefined();
    expect(data.passwordHash).not.toBe('Passw0rd1');
    expect(await bcrypt.compare('Passw0rd1', data.passwordHash)).toBe(true);
  });

  it('ignores a role sent by the client', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({ ...baseUser, ...data }));
    const res = await request(app).post('/api/auth/register').send({ ...body, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
  });

  it('returns 409 when the email is already registered', async () => {
    prisma.user.findUnique.mockResolvedValue(baseUser);
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(409);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('returns 409 when a concurrent request wins the unique constraint', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(409);
  });

  it('returns 400 with field details for a weak password', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...body, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('password');
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token for correct credentials', async () => {
    const passwordHash = await bcrypt.hash('Passw0rd1', 4);
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, passwordHash });
    const res = await request(app).post('/api/auth/login').send({ email: 'alice@example.com', password: 'Passw0rd1' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('returns 401 for a wrong password', async () => {
    const passwordHash = await bcrypt.hash('Passw0rd1', 4);
    prisma.user.findUnique.mockResolvedValue({ ...baseUser, passwordHash });
    const res = await request(app).post('/api/auth/login').send({ email: 'alice@example.com', password: 'Wrong123' });
    expect(res.status).toBe(401);
  });

  it('returns the same 401 message for an unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    const res = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'Whatever1' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('returns 400 when the body is incomplete', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'alice@example.com' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/users/me', () => {
  it('requires a token', async () => {
    expect((await request(app).get('/api/users/me')).status).toBe(401);
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/api/users/me').set('Authorization', `${bearer(baseUser)}x`);
    expect(res.status).toBe(401);
  });

  it('returns the current user', async () => {
    prisma.user.findUnique.mockResolvedValue(baseUser);
    const res = await request(app).get('/api/users/me').set('Authorization', bearer(baseUser));
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(ID);
  });
});

describe('admin endpoints', () => {
  const admin = { ...baseUser, id: OTHER_ID, role: 'ADMIN' };

  it('GET /api/users is forbidden for customers', async () => {
    const res = await request(app).get('/api/users').set('Authorization', bearer(baseUser));
    expect(res.status).toBe(403);
  });

  it('GET /api/users lists users for admins', async () => {
    prisma.user.findMany.mockResolvedValue([baseUser]);
    const res = await request(app).get('/api/users').set('Authorization', bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('PATCH role changes another user', async () => {
    prisma.user.update.mockResolvedValue({ ...baseUser, role: 'ADMIN' });
    const res = await request(app).patch(`/api/users/${ID}/role`).set('Authorization', bearer(admin)).send({ role: 'ADMIN' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('ADMIN');
  });

  it('PATCH role refuses to change the admin\'s own role', async () => {
    const res = await request(app).patch(`/api/users/${OTHER_ID}/role`).set('Authorization', bearer(admin)).send({ role: 'CUSTOMER' });
    expect(res.status).toBe(400);
  });

  it('PATCH role returns 404 for an unknown user', async () => {
    prisma.user.update.mockRejectedValue(Object.assign(new Error('missing'), { code: 'P2025' }));
    const res = await request(app).patch(`/api/users/${ID}/role`).set('Authorization', bearer(admin)).send({ role: 'ADMIN' });
    expect(res.status).toBe(404);
  });

  it('PATCH role returns 400 for an invalid id', async () => {
    const res = await request(app).patch('/api/users/not-a-uuid/role').set('Authorization', bearer(admin)).send({ role: 'ADMIN' });
    expect(res.status).toBe(400);
  });
});

describe('misc', () => {
  it('GET /health is public', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('user-service');
  });
  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
  });
  it('serves the Swagger UI', async () => {
    const res = await request(app).get('/api-docs/');
    expect(res.status).toBe(200);
  });
});
