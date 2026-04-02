module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  collectCoverageFrom: [
    'src/modules/**/*.js',
    'src/middlewares/**/*.js',
    'src/utils/**/*.js',
    '!src/**/*.test.js'
  ],
  coverageThreshold: {
    global: {
      // Baseline actual del proyecto; subir progresivamente en cada release
      branches: 2,
      functions: 3,
      lines: 20,
      statements: 20
    }
  },
  testTimeout: 30000,
  verbose: true
};
