const path = require('path');
// Reads POSTGRES_USER / POSTGRES_PASSWORD from the repo-root .env (or TEST_DATABASE_URL if set).
require('dotenv').config({ path: path.join(__dirname, '../../../../.env') });

function testDatabaseUrl(dbName) {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const user = process.env.POSTGRES_USER;
  const pass = process.env.POSTGRES_PASSWORD;
  if (!user || !pass) {
    throw new Error('Set TEST_DATABASE_URL, or create the repo-root .env with POSTGRES_USER and POSTGRES_PASSWORD.');
  }
  return `postgresql://${user}:${encodeURIComponent(pass)}@localhost:5432/${dbName}?schema=public`;
}

module.exports = { testDatabaseUrl };
