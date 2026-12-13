const { charge, isExpired, DECLINED_CARD, INSUFFICIENT_FUNDS_CARD } = require('../../src/lib/paymentGateway');

describe('mock payment gateway', () => {
  it('approves an ordinary card', () => {
    const r = charge({ cardNumber: '4242424242424242', amountCents: 5000 });
    expect(r.success).toBe(true);
    expect(r.reference.startsWith('MOCK-')).toBe(true);
  });
  it('declines the designated decline card', () => {
    const r = charge({ cardNumber: DECLINED_CARD, amountCents: 5000 });
    expect(r.success).toBe(false);
    expect(r.failureReason).toBe('Card declined');
  });
  it('fails the designated insufficient-funds card', () => {
    const r = charge({ cardNumber: INSUFFICIENT_FUNDS_CARD, amountCents: 5000 });
    expect(r.success).toBe(false);
    expect(r.failureReason).toBe('Insufficient funds');
  });
  it('generates a unique reference per charge', () => {
    const a = charge({ cardNumber: '4242424242424242', amountCents: 100 });
    const b = charge({ cardNumber: '4242424242424242', amountCents: 100 });
    expect(a.reference === b.reference).toBe(false);
  });
  it('rejects zero, negative and fractional amounts', () => {
    expect(() => charge({ cardNumber: '4242424242424242', amountCents: 0 })).toThrow();
    expect(() => charge({ cardNumber: '4242424242424242', amountCents: -5 })).toThrow();
    expect(() => charge({ cardNumber: '4242424242424242', amountCents: 1.5 })).toThrow();
  });
});

describe('isExpired', () => {
  const now = new Date(Date.UTC(2026, 11, 12)); // 12 Dec 2026
  it('treats a past month as expired', () => {
    expect(isExpired('11/26', now)).toBe(true);
    expect(isExpired('12/20', now)).toBe(true);
  });
  it('treats the current month as still valid (valid through its last day)', () => {
    expect(isExpired('12/26', now)).toBe(false);
  });
  it('is expired from the first day after the expiry month', () => {
    expect(isExpired('12/26', new Date(Date.UTC(2027, 0, 1)))).toBe(true);
  });
  it('treats future dates as valid', () => {
    expect(isExpired('01/27', now)).toBe(false);
    expect(isExpired('12/39', now)).toBe(false);
  });
  it('treats malformed values as expired', () => {
    expect(isExpired('13/30', now)).toBe(true);
    expect(isExpired('1/30', now)).toBe(true);
    expect(isExpired('', now)).toBe(true);
  });
});
