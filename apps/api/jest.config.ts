import type { Config } from 'jest';

const commun = {
  testEnvironment: 'node',
  transform: { '^.+\\.ts$': '@swc/jest' },
  modulePathIgnorePatterns: ['<rootDir>/dist'],
};

const config: Config = {
  projects: [
    {
      ...commun,
      displayName: 'unitaires',
      testMatch: ['<rootDir>/src/**/*.test.ts', '<rootDir>/tests/unitaires/**/*.test.ts'],
    },
    {
      ...commun,
      displayName: 'integration',
      testMatch: ['<rootDir>/tests/integration/**/*.test.ts'],
    },
  ],
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/**/*.test.ts'],
  testTimeout: 60_000,
};

export default config;
