// The app's version, worked out from the commits since the last release:
//   type!: or a "BREAKING CHANGE:" line  -> major
//   feat:                                -> minor
//   fix:, perf:                          -> patch
//   anything else (docs, ci, test, ...)  -> no new version
//
//   npm run version:bump             write the version the commits call for
//   npm run version:bump -- minor    or choose the step (major, minor, patch)
//   npm run version:check            fail if the version is behind or the
//                                    files disagree (CI, on pull requests)
//
// Steps are counted from the last `v*` tag, not from the current files, so
// bumping twice changes nothing more.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const STEPS = ['none', 'patch', 'minor', 'major'];
// How many "version" fields at the top of each file are the app's own.
const FILES = { 'app.json': 1, 'package.json': 1, 'package-lock.json': 2 };
const FIELD = /("version": ")([^"]+)(")/g;

const git = (...args) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const parse = (version) => version.split('.').map(Number);

function compare(a, b) {
  const [x, y] = [parse(a), parse(b)];
  const i = x.findIndex((n, at) => n !== y[at]);
  return i < 0 ? 0 : x[i] - y[i];
}

function raise(version, step) {
  const [major, minor, patch] = parse(version);
  if (step === 'major') return `${major + 1}.0.0`;
  if (step === 'minor') return `${major}.${minor + 1}.0`;
  if (step === 'patch') return `${major}.${minor}.${patch + 1}`;
  return version;
}

function stepOf(message) {
  const [, type, breaking] = /^(\w+)(?:\([^)]*\))?(!)?:/.exec(message) ?? [];
  if (breaking || /^BREAKING CHANGE:/m.test(message)) return 'major';
  if (type === 'feat') return 'minor';
  return type === 'fix' || type === 'perf' ? 'patch' : 'none';
}

function readVersions() {
  return Object.entries(FILES).flatMap(([file, count]) =>
    [...readFileSync(file, 'utf8').matchAll(FIELD)]
      .slice(0, count)
      .map((match) => ({ file, version: match[2] })),
  );
}

function writeVersion(version) {
  for (const [file, count] of Object.entries(FILES)) {
    let seen = 0;
    const text = readFileSync(file, 'utf8').replace(
      FIELD,
      (field, before, _old, after) =>
        seen++ < count ? before + version + after : field,
    );
    writeFileSync(file, text);
  }
}

const [mode, asked] = process.argv.slice(2);
if (mode !== 'bump' && mode !== 'check') {
  fail('Usage: node scripts/version.mjs bump [major|minor|patch] | check');
}
if (asked && !STEPS.slice(1).includes(asked)) {
  fail(`Unknown step "${asked}": use major, minor or patch.`);
}

if (mode === 'bump') {
  try {
    git('fetch', '--quiet', '--tags', 'origin');
  } catch {
    console.warn('Could not fetch the tags: using the ones already here.');
  }
}

const released = git('tag', '--list', 'v*')
  .split('\n')
  .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag))
  .map((tag) => tag.slice(1))
  .sort(compare)
  .pop();
if (!released) fail('No v* tag found: fetch the tags first.');

const commits = git(
  'log',
  '--no-merges',
  '--format=%B%x00',
  `v${released}..HEAD`,
)
  .split('\0')
  .map((message) => message.trim())
  .filter(Boolean);
const called = commits
  .map(stepOf)
  .reduce((a, b) => (STEPS.indexOf(b) > STEPS.indexOf(a) ? b : a), 'none');
const step = asked ?? called;
const wanted = raise(released, step);

const versions = readVersions();
const current = versions[0].version;
console.log(
  `Released: ${released}. Commits since: ${commits.length}, step: ${step}. Version here: ${current}.`,
);

if (mode === 'check') {
  const odd = versions.find(({ version }) => version !== current);
  if (odd) {
    fail(
      `${odd.file} says ${odd.version}, app.json ${current}. Run: npm run version:bump`,
    );
  }
  if (compare(current, wanted) < 0) {
    fail(`These changes need version ${wanted}. Run: npm run version:bump`);
  }
  console.log('The version is right.');
} else if (compare(current, wanted) > 0) {
  // Set higher on purpose: keep it, but make the files agree.
  writeVersion(current);
  console.log(`Kept ${current}, already past ${wanted}.`);
} else {
  writeVersion(wanted);
  console.log(
    wanted === released
      ? 'No new version needed.'
      : `Version is now ${wanted}.`,
  );
}
