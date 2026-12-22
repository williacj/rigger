// ABOUTME: Runs `npm test` with the deterministic test files the change being committed touches,
// or says it ran none, or exits 3 where the whole tier must run. Temporary under owner ruling
// PV-U82 (card #1816); #1820 removes it. Run as `node --experimental-vm-modules --no-warnings` from
// the worktree's top. It exits 0 where it ran no test or a green run, and 10 where the run is red.
//
// Every path comes from git NUL-separated and reaches npm as one argument, so no character a name
// holds, a tab, a quote, a newline or a non-ASCII letter, changes which file runs.
//
// The change is every path whose index entry differs from HEAD's tree, and HEAD is a merge's
// first parent. A deterministic test file is a `.test.mjs` under `test/` that `test/suite.sh`'s
// host list does not name. It is touched where it, or a file it reaches through static imports
// and `export … from` with relative specifiers, read from the index, is in the change. The files
// read are those that walk reaches and every changed `.mjs`, `.cjs` or `.js` file: one whose static
// imports cannot be read, or name no file, sends the whole tier. Any other changed file no test
// reaches, Markdown or shell, is never read.

import { execFileSync, spawnSync } from 'node:child_process';
import { SourceTextModule } from 'node:vm';
import { posix } from 'node:path';

const RUNNER = ['test/suite.sh', 'test/suite-guard.cjs', 'test/suite-path.cjs', 'package.json', 'package-lock.json'];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });

/** The whole tier: the hook runs it once this process ends. */
function all() {
  process.exit(3);
}

let change;
try {
  git('rev-parse', '--verify', '-q', 'HEAD');
  change = git('diff', '--cached', '--name-only', '--no-renames', '-z', 'HEAD').split('\0').filter(Boolean);
} catch {
  all();
}
if (change.some((path) => RUNNER.includes(path) || path.startsWith('.githooks/'))) all();
const changed = new Set(change);

/** Each index entry by path: its mode and object id. */
const index = new Map();
for (const entry of git('ls-files', '-s', '-z').split('\0').filter(Boolean)) {
  const tab = entry.indexOf('\t');
  const path = entry.slice(tab + 1);
  const [mode, oid] = entry.slice(0, tab).split(' ');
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

/**
 * The index paths a file imports statically by relative specifier, memoised. Every file but JSON
 * is read as a module, whatever its name ends in. A specifier that names neither a file in the
 * index nor one the change deletes sends the whole tier rather than a guess: an extensionless name
 * with no such file, a directory, or one not there at all.
 */
const imported = new Map();
function importsOf(path) {
  if (!imported.has(path)) {
    const entry = index.get(path);
    let found = [];
    if (entry && !path.endsWith('.json')) {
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
      if (found.some((target) => !index.has(target) && !changed.has(target))) all();
    }
    imported.set(path, found);
  }
  return imported.get(path);
}

// A changed JavaScript module whose static imports cannot be read sends the whole tier, reached or
// not. A deleted one reads as importing nothing.
for (const path of change) if (/\.(mjs|cjs|js)$/.test(path)) importsOf(path);

/**
 * Whether a walk from `start` through static imports reaches a path in the change. The walk reads
 * every file it reaches, so one whose imports cannot be read sends the whole tier.
 */
function touches(start) {
  const seen = new Set([start]);
  for (const path of seen) {
    for (const next of importsOf(path)) seen.add(next);
  }
  return [...seen].some((path) => changed.has(path));
}

const selected = tests.filter(touches);
if (selected.length === 0) {
  process.stderr.write("ran no test: this change touches no deterministic test file, and CI's fast job runs the deterministic tier.\n");
  process.exit(0);
}
process.stderr.write(`running the deterministic test files this change touches:\n${selected.map((path) => `  ${path}\n`).join('')}`);
const run = spawnSync('npm', ['test', '--', ...selected], { stdio: 'inherit' });
process.exit(run.status === 0 ? 0 : 10);
