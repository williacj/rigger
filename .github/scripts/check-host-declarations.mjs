// ABOUTME: Checks the tests a change adds against the rules for added tests; its added-timer mode
// refuses an added conversion-list test whose run armed a real timer (D30 rule 6).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { eventBase, gitFacts as listFacts } from './check-test-list-growth.mjs';
import { hostTestListing, testRegistrationsIn } from '../../scripts/build-test-matrix.mjs';

/**
 * The lister: a `node --test` reporter naming, one JSON line each, every test the run reports at
 * nesting 0, which is every top-level test the file registers; that the file's own run reported
 * its summary; and the run's duration from its last summary. It never filters tests on
 * `data.file`: a test registered through a helper reports the helper's file, and one registered
 * through the runner's mock reports the mock's.
 */
export default async function* lister(source) {
  for await (const { type, data } of source) {
    if ((type === 'test:pass' || type === 'test:fail') && data.nesting === 0) yield JSON.stringify({ title: data.name }) + '\n';
    else if (type === 'test:summary' && data.file !== undefined) yield JSON.stringify({ loaded: true }) + '\n';
    else if (type === 'test:summary') yield JSON.stringify({ duration_ms: data.duration_ms }) + '\n';
  }
}

/** How many times each value occurs in a list. */
function counts(values) {
  const tally = new Map();
  for (const value of values) tally.set(value, (tally.get(value) ?? 0) + 1);
  return tally;
}

/**
 * A lister run's output for one file: how many top-level tests it registered under each title,
 * and the run's duration, or the reason the run gives no titles. On node:test v26.13.0 a file that
 * loads and registers a test reports its own summary; one that throws while loading, or registers
 * no test, reports none, and appears instead as one test named by its path, which is no title.
 */
export function listing(output) {
  const entries = output.split('\n').filter((line) => line !== '').map((line) => JSON.parse(line));
  const summary = entries.find((entry) => Object.hasOwn(entry, 'duration_ms'));
  if (!summary) return { error: 'ended before the runner reported its summary' };
  if (!entries.some((entry) => entry.loaded === true)) return { error: 'fails to load the file or registers no test' };
  const titles = entries.filter((entry) => Object.hasOwn(entry, 'title')).map(({ title }) => title);
  return { counts: counts(titles), duration_ms: summary.duration_ms };
}

/** The timer record's lines, from the text of its worker files: the files that ran, and each arm. */
export function parseRecord(text, name = 'record') {
  const ran = new Set();
  const arms = [];
  text.split('\n').forEach((line, index) => {
    if (line.trim() === '') return;
    let entry;
    try { entry = JSON.parse(line); }
    catch (error) { throw new Error(`timer record ${name} line ${index + 1} is not JSON: ${error.message}`); }
    if (!entry || typeof entry.file !== 'string' || !['file', 'test', 'api', 'delay'].every((key) => Object.hasOwn(entry, key))) {
      throw new Error(`timer record ${name} line ${index + 1} lacks the file, test, api and delay keys`);
    }
    if (entry.api === null) ran.add(entry.file);
    else arms.push({ file: entry.file, test: entry.test, api: entry.api, delay: entry.delay });
  });
  return { ran, arms };
}

/** Every worker file's lines in a record directory; a directory that is not there holds none. */
export function readRecord(directory) {
  let names;
  try { names = readdirSync(directory).filter((name) => name.endsWith('.jsonl')).sort(); }
  catch (error) { if (error.code === 'ENOENT') return { ran: new Set(), arms: [] }; throw error; }
  const record = { ran: new Set(), arms: [] };
  for (const name of names) {
    const part = parseRecord(readFileSync(join(directory, name), 'utf8'), name);
    for (const file of part.ran) record.ran.add(file);
    record.arms.push(...part.arms);
  }
  return record;
}

/**
 * The conversion-list files at the head whose text the change modifies, a file new at the head
 * included, or the reason a listed file cannot be read.
 */
export function modifiedConversionFiles({ base, head, facts }) {
  return facts.readLists(head).converting.flatMap((file) => {
    const after = facts.show(head, file);
    if (after === null) return [{ file, error: `on the conversion list at ${head} and not in that tree` }];
    const before = facts.show(base, file);
    return before === after ? [] : [{ file, atBase: before !== null }];
  });
}

/**
 * The added-timer mode between a base and a head, given the record the head's `npm test` wrote
 * (D30 rule 6). Each modified conversion-list file F is run under the lister at the head and, in
 * one worktree at the base, at the base; only the base run is held to `facts.bound` (T18). An arm recorded from F under title X is refused where
 * head(X) > base(X): base(X) is the base run's count of X, and head(X) the larger of the head
 * run's count and 1, since the arm proves the job's run registered X. A file whose run gives no
 * titles, and a file gaining a test the record never ran, are refused naming the file.
 */
export function addedTimers({ base, head, facts, record }) {
  const files = modifiedConversionFiles({ base, head, facts });
  if (files.length === 0) return { ok: true, errors: [] };
  const runnable = files.filter(({ error }) => !error);
  const heads = new Map(runnable.map(({ file }) => [file, facts.list(facts.root, file)]));
  const bases = facts.atBase(base, (directory) => new Map(runnable
    .map(({ file, atBase }) => [file, atBase ? facts.list(directory, file, facts.bound) : { counts: new Map() }])));
  const errors = [];
  for (const { file, error } of files) {
    if (error) { errors.push(`${file}: ${error}`); continue; }
    const after = heads.get(file);
    const before = bases.get(file);
    if (after.error) errors.push(`${file}: the head run ${after.error}`);
    if (before.error) errors.push(`${file}: the base run ${before.error}`);
    if (after.error || before.error) continue;
    const baseCount = (title) => before.counts.get(title) ?? 0;
    const added = [...after.counts].some(([title, count]) => count > baseCount(title));
    if (added && !record.ran.has(file)) {
      errors.push(`${file}: tests were added and the timer record shows no run of the file`);
      continue;
    }
    const armed = new Map();
    for (const entry of record.arms) {
      if (entry.file !== file || entry.test === null) continue;
      if (Math.max(after.counts.get(entry.test) ?? 0, 1) <= baseCount(entry.test)) continue;
      armed.set(entry.test, [...(armed.get(entry.test) ?? []), `${entry.api} with delay ${entry.delay}`]);
    }
    for (const [title, arms] of armed) errors.push(`${file}: added test ${JSON.stringify(title)} armed ${[...new Set(arms)].join(', ')}`);
  }
  return { ok: errors.length === 0, errors };
}

/**
 * The added-timer mode for a CI event: the head against its merge base with the commit the
 * list-growth check resolves for the event (D29 rule 11's base).
 */
export function checkAddedTimers(context, facts, record) {
  return compareForEvent(context, facts, (comparison) => addedTimers({ ...comparison, record }));
}

function compareForEvent(context, facts, compare) {
  try {
    const resolved = eventBase(context, facts);
    if (resolved.error) return { ok: false, errors: [resolved.error] };
    const base = facts.mergeBase(context.sha, resolved.base);
    if (!base) return { ok: false, errors: [`head ${context.sha} has no merge base with ${resolved.base}`] };
    return compare({ base, head: context.sha, facts });
  } catch (error) { return { ok: false, errors: [error.message] }; }
}

/** Consume one retained occurrence, where one remains. */
function takeCount(tally, key) {
  const remaining = tally.get(key) ?? 0;
  if (remaining === 0) return false;
  tally.set(key, remaining - 1);
  return true;
}

/** Match unchanged calls first so inserting before a duplicate cannot hide the inserted test. */
function addedRegistrations(before, after) {
  const key = ({ call, title, declaration }) => JSON.stringify([title, call, declaration]);
  const marked = ({ title, declaration }) => JSON.stringify([title, declaration]);
  const exact = counts(before.map(key));
  const titles = counts(before.map(({ title }) => title));
  const declarations = counts(before.filter(({ declaration }) => declaration !== null).map(marked));
  const unmatched = after.filter((test) => {
    if (!takeCount(exact, key(test))) return true;
    takeCount(titles, test.title);
    if (test.declaration !== null) takeCount(declarations, marked(test));
    return false;
  });
  // When a retained body was edited, match its declaration before falling back to title count.
  const unpaired = unmatched.filter((test) => {
    if (test.declaration === null || !takeCount(declarations, marked(test))) return true;
    takeCount(titles, test.title);
    return false;
  });
  // Match a declared occurrence before an undeclared same-title occurrence when neither
  // has a stronger retained identity. Otherwise the insertion order can hide the new test.
  const ambiguous = unpaired.filter((test) =>
    test.declaration === null || !takeCount(titles, test.title));
  return ambiguous.filter(({ title, declaration }) =>
    title === null || declaration !== null || !takeCount(titles, title));
}

/** The declaration mode uses the same event comparison as the added-timer mode. */
export function checkHostDeclarations(context, facts) {
  return compareForEvent(context, facts, addedHostTests);
}

/** A new registration that the host tier can see owes a host declaration. */
function addedHostTests({ base, head, facts }) {
  const before = facts.atBase(base, hostTestListing);
  const after = facts.atBase(head, hostTestListing);
  const errors = [];
  let converting;
  const boundedTests = new Map();

  function boundedCounterpart(file, title) {
    converting ??= new Set(facts.readLists(head).converting);
    if (after.has(file) || converting.has(file)) return false;
    if (!boundedTests.has(file)) {
      const source = facts.show(head, file);
      const tests = source === null ? [] : testRegistrationsIn(source, file);
      boundedTests.set(file, new Set(tests.map(({ title }) => title)));
    }
    return boundedTests.get(file).has(title);
  }
  for (const [file, tests] of after) {
    for (const { title, declaration, line } of addedRegistrations(before.get(file) ?? [], tests)) {
      if (title === null) errors.push(`${file}:${line}: added host test call has no readable title`);
      else if (declaration === null) errors.push(`${file}: added host test ${JSON.stringify(title)} has no valid host declaration`);
      else for (const [counterpart, name] of declaration) {
        if (!boundedCounterpart(counterpart, name)) {
          errors.push(`${file}: added host test ${JSON.stringify(title)} names no bounded counterpart ${counterpart}: ${JSON.stringify(name)}`);
        }
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

// How long one base run of one file may take (T18): four times the slowest base run measured. CI run
// 42895935883 (job 130109118574, ubuntu-latest, Node v26.13.0) ran every conversion-list file at
// merge base cd181d6f under the lister; the slowest was test/loop.test.mjs, at 149012 ms. The
// multiple of four is a judgment, leaving room for a slower runner and for the file's growth.
export const BASE_RUN_BOUND_MS = 4 * 149_012;

/**
 * A lister run of one file in `directory`: a full `node --test` run of it, with no skip, name or
 * only pattern, since the runner reports nothing for a test such a pattern filters out. It runs
 * under the environment of this process less Git's, the runner's own context and the timer
 * record, so it neither writes the record nor reports into a runner that started this check. A run
 * given a bound in milliseconds is stopped there; one given none runs to its end.
 */
export function listTitles(directory, file, bound) {
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => !key.startsWith('GIT_') && key !== 'NODE_TEST_CONTEXT' && key !== 'RIGGER_SUITE_TIMER_RECORD'));
  const ran = spawnSync(process.execPath, ['--test', `--test-reporter=${import.meta.url}`, '--test-reporter-destination=stdout', file], {
    cwd: directory, env, encoding: 'utf8', timeout: bound, maxBuffer: 64 * 1024 * 1024,
  });
  if (ran.error?.code === 'ETIMEDOUT') return { error: `ran past its bound of ${bound} ms` };
  if (ran.error) return { error: `could not run: ${ran.error.message}` };
  return listing(ran.stdout);
}

/**
 * The list-growth check's history reads, a file's text at a commit, or null where it is absent,
 * and the lister runs: at the head in `root`, and at a base in a worktree `atBase` makes. `execute`
 * runs the worktree's git commands, as `execFileSync` does.
 */
export function gitFacts(root = process.cwd(), { bound = BASE_RUN_BOUND_MS, execute = execFileSync } = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  return {
    ...listFacts(root),
    root,
    show(sha, path) {
      if (!/^[a-f0-9]{40}$/.test(sha ?? '')) throw new Error('invalid commit ' + sha);
      const listed = execFileSync('git', ['ls-tree', '-z', sha, '--', path], {
        cwd: root, env, timeout: 30_000, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8',
      });
      if (listed === '') return null;
      return execFileSync('git', ['show', `${sha}:${path}`], {
        cwd: root, env, timeout: 30_000, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8',
      });
    },
    /**
     * Runs `use` in a detached worktree at `sha`, made under a temporary directory and linked to
     * the head checkout's `node_modules`, then removes it, `git worktree remove --force` then
     * `git worktree prune`, however `use` ends.
     */
    atBase(sha, use) {
      const git = (...args) => execute('git', args, { cwd: root, env, timeout: 120_000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      const holder = mkdtempSync(join(tmpdir(), 'rigger-base-run-'));
      const directory = join(holder, 'base');
      try {
        git('worktree', 'add', '--detach', '--quiet', directory, sha);
        symlinkSync(join(root, 'node_modules'), join(directory, 'node_modules'));
        return use(directory);
      } finally {
        try { git('worktree', 'remove', '--force', directory); }
        finally {
          rmSync(holder, { recursive: true, force: true });
          git('worktree', 'prune');
        }
      }
    },
    bound,
    list: listTitles,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  const timer = mode === '--added-timer';
  try {
    if (mode !== undefined && !timer && mode !== '--committed') {
      throw new Error('usage: check-host-declarations.mjs [--added-timer|--committed]');
    }
    if (timer && !process.env.RIGGER_SUITE_TIMER_RECORD) throw new Error('RIGGER_SUITE_TIMER_RECORD names no record directory');
    const facts = gitFacts();
    let result;
    if (mode === '--committed') {
      const { RIGGER_PREFLIGHT_BASE: base, RIGGER_PREFLIGHT_HEAD: head } = process.env;
      for (const commit of [base, head]) {
        if (!facts.present(commit)) throw new Error(`commit ${commit} is not present in the clone`);
      }
      result = addedHostTests({ base, head, facts });
    } else {
      const context = {
        eventName: process.env.GITHUB_EVENT_NAME, ref: process.env.GITHUB_REF,
        sha: process.env.GITHUB_SHA, event: JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')),
      };
      result = timer
        ? checkAddedTimers(context, facts, readRecord(process.env.RIGGER_SUITE_TIMER_RECORD))
        : checkHostDeclarations(context, facts);
    }
    for (const error of result.errors) console.error(error);
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    console.error((timer ? 'added-timer' : 'host declaration') + ' check failed: ' + error.message);
    process.exitCode = 1;
  }
}
