export default {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  transform: {},
  verbose: true,
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
};
