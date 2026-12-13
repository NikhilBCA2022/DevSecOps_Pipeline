require('dotenv').config();

function required(name) {
  const value = process.env[name];
  if (!value || value.startsWith('CHANGE_ME')) {
    throw new Error(`Missing required environment variable ${name} (see .env.example)`);
  }
  return value;
}

module.exports = {
  port: Number(process.env.PORT || 4002),
  jwtSecret: required('JWT_SECRET'),
  internalApiKey: required('INTERNAL_API_KEY'),
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
};
