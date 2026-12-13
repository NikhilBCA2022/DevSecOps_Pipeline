const jwt = require('jsonwebtoken');
const { signToken } = require('../../src/lib/token');
const { toPublicUser } = require('../../src/lib/serialize');

const user = { id: '11111111-1111-4111-8111-111111111111', email: 'a@b.com', role: 'CUSTOMER', name: 'A', passwordHash: 'secret-hash' };

describe('signToken', () => {
  it('puts the user id in sub and role/email in claims', () => {
    const payload = jwt.verify(signToken(user), process.env.JWT_SECRET);
    expect(payload.sub).toBe(user.id);
    expect(payload.role).toBe('CUSTOMER');
    expect(payload.email).toBe('a@b.com');
    expect(payload.exp).toBeGreaterThan(payload.iat);
  });

  it('is rejected when verified with a different secret', () => {
    expect(() => jwt.verify(signToken(user), 'another-secret')).toThrow();
  });
});

describe('toPublicUser', () => {
  it('never exposes passwordHash', () => {
    const pub = toPublicUser(user);
    expect(pub.passwordHash).toBeUndefined();
    expect(pub.email).toBe('a@b.com');
  });
});
