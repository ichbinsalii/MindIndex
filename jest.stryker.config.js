// Jest settings for `npm run mutation` only. src/core is pure TypeScript, so its tests run in plain
// Node without the React Native preset, which would be set up again for every mutant. The research
// prototypes (temporal-*) are not used by the app and are left out, with their simulation tests.
// Two analytics tests import the localised interface and need the full preset, so they are left out too.
module.exports = {
  testEnvironment: 'node',
  transform: { '^.+\\.tsx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testMatch: [
    '<rootDir>/tests/unit/{analytics,assessment,experiments,scoring,statistics}/**/*.test.ts',
    '<rootDir>/src/core/**/*.test.ts',
  ],
  testPathIgnorePatterns: ['/node_modules/', 'scoring/temporal-', 'fixed-b-generate', 'analytics/findingSentence', 'analytics/lifestyle-eligibility'],
};
