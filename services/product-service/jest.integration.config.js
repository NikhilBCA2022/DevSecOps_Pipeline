module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/test/integration'],
  globalSetup: '<rootDir>/test/integration/global-setup.js',
  setupFiles: ['<rootDir>/test/integration/env.js'],
  testTimeout: 30000,
  testMatch: ['**/*.test.js'],
};
