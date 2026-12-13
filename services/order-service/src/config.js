require('dotenv').config();

function required(name) {
  const value = process.env[name];
  if (!value || value.startsWith('CHANGE_ME')) {
    throw new Error(`Missing required environment variable ${name} (see .env.example)`);
  }
  return value;
}

module.exports = {
  port: Number(process.env.PORT || 4003),
  jwtSecret: required('JWT_SECRET'),
  internalApiKey: required('INTERNAL_API_KEY'),
  productServiceUrl: (process.env.PRODUCT_SERVICE_URL || 'http://localhost:4002').replace(/\/+$/, ''),
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
};
