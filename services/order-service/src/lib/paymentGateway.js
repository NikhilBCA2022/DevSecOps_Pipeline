const crypto = require('crypto');

// MOCK payment gateway. No money moves and no real card network is contacted.
//   4000 0000 0000 0002  -> declined
//   4000 0000 0000 9995  -> insufficient funds
//   any other 16-digit number -> success
const DECLINED_CARD = '4000000000000002';
const INSUFFICIENT_FUNDS_CARD = '4000000000009995';

function charge({ cardNumber, amountCents }) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new RangeError('Invalid amount');
  const reference = `MOCK-${crypto.randomUUID()}`;
  if (cardNumber === DECLINED_CARD) return { success: false, reference, failureReason: 'Card declined' };
  if (cardNumber === INSUFFICIENT_FUNDS_CARD) return { success: false, reference, failureReason: 'Insufficient funds' };
  return { success: true, reference };
}

// A card is valid through the last day of its expiry month.
function isExpired(expiry, now = new Date()) {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  if (!match) return true;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const firstDayAfterExpiry = Date.UTC(year, month, 1); // month is 1-12 here, so this is the next month
  return now.getTime() >= firstDayAfterExpiry;
}

module.exports = { DECLINED_CARD, INSUFFICIENT_FUNDS_CARD, charge, isExpired };
