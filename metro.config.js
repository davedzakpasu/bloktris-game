// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Keep Metro out of `.claude/` (Claude Code worktrees, each a full copy of the
// repo with its own node_modules). Without watchman, Metro's file watcher
// walks every folder it doesn't ignore, and crawling those copies takes longer
// than its start-up timeout ("Failed to start watch mode").
// Anchored to this project's root, so running Metro from inside a worktree
// (whose own path contains `.claude`) still works.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sep = '[\\\\/]';
const root = __dirname.split(/[\\/]/).map(escape).join(sep);
const blockList = config.resolver.blockList ?? [];
config.resolver.blockList = [
  ...(Array.isArray(blockList) ? blockList : [blockList]),
  new RegExp(`^(?:${root}${sep})?\\.claude(?:${sep}.*)?$`),
  // The room server, with its own node_modules. It imports the app's rules,
  // never the other way round.
  new RegExp(`^(?:${root}${sep})?server(?:${sep}.*)?$`),
];

module.exports = config;
