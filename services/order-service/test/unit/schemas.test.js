const { checkoutSchema, addItemSchema } = require('../../src/schemas');

const PID = '11111111-1111-4111-8111-111111111111';
const card = { cardholderName: 'Asha Rao', cardNumber: '4242 4242 4242 4242', expiry: '12/99', cvv: '123' };

describe('checkoutSchema', () => {
  it('accepts a valid card and strips spaces from the number', () => {
    expect(checkoutSchema.parse(card).cardNumber).toBe('4242424242424242');
  });
  it.each([
    ['15-digit number', { cardNumber: '424242424242424' }],
    ['letters in number', { cardNumber: '4242abcd42424242' }],
    ['expired card', { expiry: '01/20' }],
    ['bad expiry format', { expiry: '2030-12' }],
    ['month 13', { expiry: '13/30' }],
    ['2-digit cvv', { cvv: '12' }],
    ['non-numeric cvv', { cvv: 'abc' }],
    ['blank cardholder', { cardholderName: ' ' }],
  ])('rejects %s', (label, override) => {
    expect(checkoutSchema.safeParse({ ...card, ...override }).success).toBe(false);
  });
});

describe('addItemSchema', () => {
  it('accepts 1 to 10', () => {
    expect(addItemSchema.safeParse({ productId: PID, quantity: 1 }).success).toBe(true);
    expect(addItemSchema.safeParse({ productId: PID, quantity: 10 }).success).toBe(true);
  });
  it.each([[0], [11], [1.5], ['2']])('rejects quantity %p', (q) => {
    expect(addItemSchema.safeParse({ productId: PID, quantity: q }).success).toBe(false);
  });
  it('rejects a non-uuid product id', () => {
    expect(addItemSchema.safeParse({ productId: '123', quantity: 1 }).success).toBe(false);
  });
});
