const { registerSchema, loginSchema, roleSchema } = require('../../src/schemas');

describe('registerSchema', () => {
  const valid = { email: ' Test@Example.COM ', password: 'Passw0rdOK', name: ' Alice ' };

  it('accepts valid input and normalises email and name', () => {
    const r = registerSchema.parse(valid);
    expect(r.email).toBe('test@example.com');
    expect(r.name).toBe('Alice');
  });

  it('strips unknown fields such as role (no privilege escalation via payload)', () => {
    const r = registerSchema.parse({ ...valid, role: 'ADMIN' });
    expect(r.role).toBeUndefined();
  });

  it.each([
    ['short password', { password: 'Ab1' }],
    ['password without a number', { password: 'OnlyLetters' }],
    ['password without a letter', { password: '12345678' }],
    ['password over 72 chars', { password: 'a1'.repeat(40) }],
    ['invalid email', { email: 'not-an-email' }],
    ['blank name', { name: '   ' }],
  ])('rejects %s', (label, override) => {
    expect(registerSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('requires a password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false);
  });
  it('lower-cases the email', () => {
    expect(loginSchema.parse({ email: 'A@B.com', password: 'x' }).email).toBe('a@b.com');
  });
});

describe('roleSchema', () => {
  it('accepts only known roles', () => {
    expect(roleSchema.safeParse({ role: 'ADMIN' }).success).toBe(true);
    expect(roleSchema.safeParse({ role: 'SUPERUSER' }).success).toBe(false);
  });
});
