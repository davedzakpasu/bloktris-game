module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Runs once the test framework is loaded (it needs `expect`).
  setupFilesAfterEnv: ['<rootDir>/jest.setupAfterEnv.js'],
  // Longer than one findBy*/waitFor may take (5 s, see jest.setupAfterEnv.js):
  // the first test to load the whole app can need 8 s or more on a cold run.
  testTimeout: 20000,
  // Not server/: the room server has its own packages and tests.
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  // Claude Code keeps other sessions' checkouts in .claude/worktrees/.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
};
