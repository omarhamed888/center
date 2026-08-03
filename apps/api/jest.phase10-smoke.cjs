/**
 * Phase 10 unit-only smoke project.
 * Aggregates auth + authz + backfill + key domain unit specs + Nest surface contract.
 * Does NOT run disposable E2E (see test:phase10:smoke:e2e).
 */
module.exports = {
  displayName: 'phase10-smoke',
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testEnvironment: 'node',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  testMatch: [
    '<rootDir>/src/auth/**/*.spec.ts',
    '<rootDir>/src/authorization/**/*.spec.ts',
    '<rootDir>/src/backfill/**/*.spec.ts',
    '<rootDir>/src/parity/**/*.spec.ts',
    '<rootDir>/src/database/**/*.spec.ts',
    '<rootDir>/src/identity/**/*.spec.ts',
    '<rootDir>/src/people/**/*.spec.ts',
    '<rootDir>/src/groups/**/*.spec.ts',
    '<rootDir>/src/exams/**/*.spec.ts',
    '<rootDir>/src/financials/**/*.spec.ts',
    '<rootDir>/src/reports/**/*.spec.ts',
    '<rootDir>/src/commands/**/*.spec.ts',
    '<rootDir>/src/settings/**/*.spec.ts',
    '<rootDir>/src/integrations/**/*.spec.ts',
    '<rootDir>/src/operational-audit/**/*.spec.ts',
    '<rootDir>/src/common/**/*.spec.ts',
  ],
};
