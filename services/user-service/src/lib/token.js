const jwt = require('jsonwebtoken');
const config = require('../config');

// The user id goes in the standard "sub" claim; other services only need id, role and email.
function signToken(user) {
  return jwt.sign({ role: user.role, email: user.email }, config.jwtSecret, {
    subject: user.id,
    expiresIn: config.jwtExpiresIn,
  });
}

module.exports = { signToken };
