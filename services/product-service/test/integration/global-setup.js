const path = require('path');
const { execSync } = require('child_process');
const { testDatabaseUrl } = require('./db-url');

// Applies the committed migrations to the *_test database before the suite runs.
module.exports = async () => {
  execSync('npx prisma migrate deploy', {
    cwd: path.join(__dirname, '..', '..'),
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: testDatabaseUrl('product_db_test') },
  });
};
