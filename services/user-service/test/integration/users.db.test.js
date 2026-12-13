// Integration tests: real Express app + real Prisma + real PostgreSQL (user_db_test).
const request = require('supertest');
const { prisma } = require('../../src/db');
const app = require('../../src/app');

beforeAll(async () => { await prisma.user.deleteMany(); });
afterAll(async () => { await prisma.user.deleteMany(); await prisma.$disconnect(); });

const creds = { email: 'int.user@example.com', password: 'Passw0rd1', name: 'Integration User' };

describe('user service + database', () => {
  it('registers a user and stores only a bcrypt hash', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(201);
    const row = await prisma.user.findUnique({ where: { email: creds.email } });
    expect(row).not.toBeNull();
    expect(row.role).toBe('CUSTOMER');
    expect(row.passwordHash).not.toContain('Passw0rd1');
    expect(row.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects a duplicate email (case-insensitive) and keeps exactly one row', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...creds, email: 'INT.USER@example.com' });
    expect(res.status).toBe(409);
    expect(await prisma.user.count({ where: { email: creds.email } })).toBe(1);
  });

  it('enforces email uniqueness at the database level', async () => {
    await expect(
      prisma.user.create({ data: { email: creds.email, passwordHash: 'x', name: 'Dup' } })
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('logs in and the token works against /api/users/me', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password });
    expect(login.status).toBe(200);
    const me = await request(app).get('/api/users/me').set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(creds.email);
  });

  it('rejects a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: creds.email, password: 'Nope12345' });
    expect(res.status).toBe(401);
  });

  it('lets an admin list users and change a role, persisted in the database', async () => {
    const adminReg = await request(app).post('/api/auth/register').send({ email: 'int.admin@example.com', password: 'Passw0rd1', name: 'Admin' });
    await prisma.user.update({ where: { email: 'int.admin@example.com' }, data: { role: 'ADMIN' } });
    const login = await request(app).post('/api/auth/login').send({ email: 'int.admin@example.com', password: 'Passw0rd1' });
    const token = login.body.token;
    const list = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(2);

    const target = await prisma.user.findUnique({ where: { email: creds.email } });
    const patch = await request(app).patch(`/api/users/${target.id}/role`).set('Authorization', `Bearer ${token}`).send({ role: 'ADMIN' });
    expect(patch.status).toBe(200);
    expect((await prisma.user.findUnique({ where: { id: target.id } })).role).toBe('ADMIN');
    expect(adminReg.status).toBe(201);
  });
});
