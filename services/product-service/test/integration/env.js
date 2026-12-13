const { testDatabaseUrl } = require('./db-url');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-not-for-production';
process.env.INTERNAL_API_KEY = 'test-internal-key';
process.env.DATABASE_URL = testDatabaseUrl('product_db_test');
