const { testDatabaseUrl } = require('./db-url');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-not-for-production';
process.env.BCRYPT_ROUNDS = '4';
process.env.DATABASE_URL = testDatabaseUrl('user_db_test');
