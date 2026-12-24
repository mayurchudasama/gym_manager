const path = require('path');

// Jest's root is the monorepo, so the shared business rules (packages/domain) are tested and counted in coverage
// with the app (coverage skips files outside the root). App files are under <rootDir>/apps/mobile.
const app = '<rootDir>/apps/mobile';
const babel = [require.resolve('babel-jest'), {configFile: path.join(__dirname, 'babel.config.js')}];

module.exports = {
  rootDir: path.resolve(__dirname, '../..'),
  roots: [app, '<rootDir>/packages/domain'],
  preset: './apps/mobile/node_modules/@react-native/jest-preset',
  // babel-jest and the Babel config come from this app (the monorepo root has neither). The first key replaces the
  // preset's own babel-jest entry, which would be looked up from the monorepo root.
  transform: {
    '^.+\\.(js|ts|tsx)$': babel,
    '^.+\.(js|jsx|mjs|ts|tsx)$': babel,
  },
  testEnvironmentOptions: {customExportConditions: ['node', 'node-addons']},
  setupFilesAfterEnv: [`${app}/test/jest.setup.js`],
  // Flow tests run the server's gym code (apps/server/src/gym); its imports resolve from this app's node_modules.
  moduleDirectories: ['node_modules', `${app}/node_modules`],
  testPathIgnorePatterns: ['/node_modules/', '/e2e/'],
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-.*|@react-navigation/.*|@testing-library/react-native|react-redux|@reduxjs/toolkit|@tanstack/.*|msw|@mswjs|@open-draft|until-async|rettime|outvariant|headers-polyfill|is-node-process)/)'],
  collectCoverageFrom: [
    'apps/mobile/src/**/*.{ts,tsx}',
    'packages/domain/src/**/*.ts',
    '!**/*.d.ts',
    '!**/index.{ts,tsx}',
    '!**/__tests__/**',
  ],
  coverageDirectory: path.join(__dirname, 'coverage'),
  coverageThreshold: {global: {statements: 80, branches: 75, functions: 80, lines: 80}},
  coverageReporters: ['text', 'lcov', 'json-summary'],
  watchman: false,
  clearMocks: true,
  restoreMocks: true,
};
