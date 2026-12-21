// ABOUTME: Prints, one to a line, the deterministic test files the change being committed touches,
// or `all` where the whole tier must run. Temporary under owner ruling PV-U82 (card #1816); #1820
// removes it. Run as `node --experimental-vm-modules --no-warnings` from the worktree's top.
//
// The change is every path whose index entry differs from HEAD's tree, and HEAD is a merge's
// first parent. A deterministic test file is a `.test.mjs` under `test/` that `test/suite.sh`'s
// host list does not name. It is touched where it, or a file it reaches through static imports
// and `export … from` with relative specifiers, read from the index, is in the change. A file the
// change or that walk holds whose static imports cannot be read sends `all`.

import { execFileSync } from 'node:child_process';
import { SourceTextModule } from 'node:vm';
import { posix } from 'node:path';

const RUNNER = ['test/suite.sh', 'test/suite-guard.cjs', 'test/suite-path.cjs', 'package.json', 'package-lock.json'];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });

/** The whole tier: printed, and the process ends. */
function all() {
  process.stdout.write('all\n');
  process.exit(0);
}

let change;
try {
  git('rev-parse', '--verify', '-q', 'HEAD');
  change = git('diff', '--cached', '--name-only', '--no-renames', '-z', 'HEAD').split('\0').filter(Boolean);
} catch {
  all();
}
if (change.some((path) => RUNNER.includes(path) || path.startsWith('.githooks/'))) all();

/** Each index entry by path: its mode and object id. */
const index = new Map();
for (const entry of git('ls-files', '-s', '-z').split('\0').filter(Boolean)) {
  const [meta, path] = entry.split('\t');
  const [mode, oid] = meta.split(' ');
  index.set(path, { mode, oid });
}

const blob = (path) => git('cat-file', 'blob', index.get(path).oid);

const suite = index.has('test/suite.sh') ? blob('test/suite.sh') : '';
const hostList = /^host_tests='\n([^']*)'/m.exec(suite)?.[1].split('\n').filter(Boolean) ?? [];
const tests = [...index.keys()]
  .filter((path) => path.startsWith('test/') && path.endsWith('.test.mjs') && !hostList.includes(path))
  .sort();

/**
 * The path a relative specifier names, as Node loads it: a URL whose query and fragment name no
 * file, and whose percent-escapes decode. One that does not decode sends the whole tier.
 */
function filePart(specifier) {
  try {
    return decodeURIComponent(specifier.replace(/[?#].*$/s, ''));
  } catch {
    return all();
  }
}

/** The index paths a file imports statically by relative specifier, memoised. */
const imported = new Map();
function importsOf(path) {
  if (!imported.has(path)) {
    const entry = index.get(path);
    let found = [];
    if (entry && /\.m?js$/.test(path)) {
      if (!/^100[67][0-9]{2}$/.test(entry.mode)) all();
      let module;
      try {
        module = new SourceTextModule(blob(path), { identifier: path });
      } catch {
        all();
      }
      const specifiers = module.moduleRequests?.map((request) => request.specifier) ?? module.dependencySpecifiers;
      found = specifiers
        .filter((specifier) => specifier.startsWith('./') || specifier.startsWith('../'))
        .map((specifier) => posix.normalize(posix.join(posix.dirname(path), filePart(specifier))));
    }
    imported.set(path, found);
  }
  return imported.get(path);
}

// A changed file whose static imports cannot be read sends the whole tier, reached or not.
for (const path of change) importsOf(path);

/**
 * Whether a walk from `start` through static imports reaches a path in the change. The walk reads
 * every file it reaches, so one whose imports cannot be read sends the whole tier.
 */
const changed = new Set(change);
function touches(start) {
  const seen = new Set([start]);
  for (const path of seen) {
    for (const next of importsOf(path)) seen.add(next);
  }
  return [...seen].some((path) => changed.has(path));
}

const selected = tests.filter(touches);
process.stdout.write(selected.map((path) => `${path}\n`).join(''));
