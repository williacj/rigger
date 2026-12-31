// ABOUTME: Runs tools/coordinator/suite-slot.test.sh, the host-wide test slot's own tests, with stub
// `codex` and `gh` first on PATH, and checks it passed and left the tooling directory unchanged. Also
// checks the directory that file makes for itself under each form of TMPDIR.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, normalize } from 'node:path';

import { TOOLS, assertToolingClean, run, world } from './coordinator-fixtures.mjs';

// The slot is read from `CODEX_TOOLS_DIR` where it is set, as the launchers' tests read theirs.
const SLOT_DIR = process.env.CODEX_TOOLS_DIR || TOOLS;

test('suite-slot.test.sh passes every check it holds', () => {
  const w = world('coord-suite-slot-');
  const result = run(w, '/bin/bash', [join(SLOT_DIR, 'suite-slot.test.sh')], { timeout: 900_000 });

  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /^# pass [0-9]+ fail 0$/m);
  assert.doesNotMatch(result.stdout, /^FAIL /m);
  assertToolingClean();
});

test('with SUITE_SLOT_DIR unset, suite-slot.sh keeps its lock and log in suite-slot under RIGGER_WORKTREE_ROOT, and nothing under HOME', () => {
  const w = world('coord-suite-slot-root-');
  const root = join(w.base, 'root');
  const held = join(w.base, 'held');
  // The command copies the lock while it holds the slot, so the test reads where the lock was.
  const result = run(w, join(SLOT_DIR, 'suite-slot.sh'), ['wroot', '--', '/bin/sh', '-c', 'cat "$0/lock" > "$1"', join(root, 'suite-slot'), held], {
    env: { RIGGER_WORKTREE_ROOT: root, SUITE_SLOT_LOAD_CMD: 'echo 1' },
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(held, 'utf8'), /^label=wroot$/m, 'the lock was suite-slot/lock under RIGGER_WORKTREE_ROOT');
  assert.match(readFileSync(join(root, 'suite-slot', 'suite-slot.log'), 'utf8'), /event=end label=wroot/);
  assert.equal(existsSync(join(root, 'suite-slot', 'lock')), false, 'the lock is released');
  assert.deepEqual(readdirSync(w.home), []);
  assertToolingClean();
});

// The next two tests are harness diagnostics: no registered requirement covers this scratch directory.
test('suite-slot.test.sh names its own directory by an absolute, normal path whatever form TMPDIR takes', async (t) => {
  const w = world('coord-suite-slot-tmpdir-');
  const [caller, given] = [join(w.base, 'caller'), join(w.base, 'given')];
  mkdirSync(caller);
  mkdirSync(given);
  // The file calls the suite-slot.sh beside it, with a SUITE_SLOT_DIR in its own directory. This one
  // records that path at the file's first call and ends the file there.
  const tools = join(w.base, 'tools');
  const seen = join(w.base, 'seen');
  mkdirSync(tools);
  copyFileSync(join(SLOT_DIR, 'suite-slot.test.sh'), join(tools, 'suite-slot.test.sh'));
  writeFileSync(join(tools, 'suite-slot.sh'), `#!/bin/sh\nprintf '%s' "$SUITE_SLOT_DIR" > '${seen}'\nkill -TERM "$PPID"\n`, { mode: 0o755 });

  for (const [form, TMPDIR, parent] of [
    ['absolute with no final /', given, given],
    ['absolute with one final /', `${given}/`, given],
    ['absolute with two final /', `${given}//`, given],
    ['.', '.', caller],
    ['relative through ..', '../given', given],
  ]) {
    await t.test(`TMPDIR ${form}`, () => {
      rmSync(seen, { force: true });
      run(w, '/bin/bash', [join(tools, 'suite-slot.test.sh')], { env: { TMPDIR }, cwd: caller });
      const path = readFileSync(seen, 'utf8');
      assert.equal(path, normalize(path));
      assert.ok(path.startsWith(`${parent}/`), `${path} is not under ${parent}`);
    });
  }
});

test('suite-slot.test.sh stops before its first check, and removes nothing, where TMPDIR does not exist', () => {
  const w = world('coord-suite-slot-missing-');
  const [caller, missing] = [join(w.base, 'caller'), join(w.base, 'missing')];
  mkdirSync(caller);
  writeFileSync(join(caller, 'kept'), 'kept');
  // `run` fails the test at the time limit.
  const result = run(w, '/bin/bash', [join(SLOT_DIR, 'suite-slot.test.sh')], { env: { TMPDIR: missing }, cwd: caller, timeout: 30_000 });

  assert.doesNotMatch(result.stdout, /^(ok|FAIL) /m);
  assert.notEqual(result.status, 0);
  assert.deepEqual(readdirSync(caller), ['kept']);
  assert.equal(existsSync(missing), false);
});
