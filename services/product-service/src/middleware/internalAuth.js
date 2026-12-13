const crypto = require('crypto');
const config = require('../config');
const { HttpError } = require('./errors');

// Protects /internal/* routes: only other ShopSphere services (holding the shared key) may call them.
function internalAuth(req, res, next) {
  const provided = Buffer.from(String(req.headers['x-internal-api-key'] || ''));
  const expected = Buffer.from(config.internalApiKey);
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return next(new HttpError(401, 'Invalid internal API key'));
  }
  return next();
}

module.exports = internalAuth;
