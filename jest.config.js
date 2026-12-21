module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Runs once the test framework is loaded (it needs `expect`).
  setupFilesAfterEnv: ['<rootDir>/jest.setupAfterEnv.js'],
  // Claude Code keeps other sessions' checkouts in .claude/worktrees/.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
};
