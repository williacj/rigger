// ABOUTME: Checks process-group selection and zombie wait status against real OS processes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PS } from '../src/substrate/process.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { until } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const { 20_000: SETTLES_WITHIN } = BOUNDS;

/** A direct child that creates a process group while retaining its parent's session. */
async function group(t) {
  const child = spawn('/usr/bin/perl', ['-e', '$|=1; setpgrp(0, 0); die "group: $!" if getpgrp != $$; print "$$\\n"; <>;'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const closed = once(child, 'close');
  t.after(async () => {
    child.kill('SIGKILL');
    await closed;
  });
  const [ready] = await once(child.stdout, 'data');
  assert.equal(Number(ready.toString().trim()), child.pid);
  return child.pid;
}

// Regression for the real process-group reads used by restart cleanup.
test('the process table selects one process group without selecting its session', SETTLES_WITHIN, async (t) => {
  const selected = await group(t);
  const other = await group(t);
  const sessions = spawnSync('/bin/ps', ['-p', `${selected},${other}`, '-o', 'sess='], { encoding: 'utf8' });
  assert.equal(sessions.status, 0, sessions.stderr);
  const rows = sessions.stdout.trim().split('\n').map((row) => row.trim());
  assert.equal(rows.length, 2);
  assert.equal(rows[0], rows[1], 'the control process must share the selected group\'s session');

  const result = spawnSync(PS, ['-g', String(selected), '-o', 'pid='], { encoding: 'utf8', env: { PATH: '', LC_ALL: 'C.UTF-8' } });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split(/\s+/).map(Number), [selected]);
});

// Regression for the real wait status carried into command results.
test('the process table reports an unreaped command exit as a hexadecimal wait status', SETTLES_WITHIN, async (t) => {
  const parent = spawn('/usr/bin/perl', ['-e', '$|=1; setpgrp(0, 0); my $child = fork // die $!; if (!$child) { exit 7; } print "$child\\n"; <>; waitpid($child, 0);'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const closed = once(parent, 'close');
  t.after(async () => {
    parent.stdin.end();
    await closed;
  });
  const [ready] = await once(parent.stdout, 'data');
  const child = Number(ready.toString().trim());
  await until(() => spawnSync('/bin/ps', ['-p', String(child), '-o', 'stat='], { encoding: 'utf8' }).stdout.startsWith('Z'), t);

  const result = spawnSync(PS, ['-g', String(parent.pid), '-o', 'pid=,stat=,xstat='], { env: process.env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const row = result.stdout.split('\n').map((line) => line.trim().split(/\s+/)).find(([pid]) => Number(pid) === child);
  assert.ok(row, 'the unreaped child was absent from its group');
  assert.equal(row[1][0], 'Z');
  assert.equal(row[2], '700', 'exit 7 must retain its POSIX wait status');
});

// The defect: a process that goes between the check of its name and the read of it taken as a failed read.
// Part of R-STATE-44, which it alone does not prove.
// Host reason: OS behaviour, which is what bash and cat answer as the name goes.
// Deterministic counterpart: test/network-boundary.test.mjs :: the real entry-point closure admits only the reviewed network boundaries,
// which holds the script's text whole, so it fails where the read's order or its exits change. Only a shell shows what they do.
test('the Linux process table reads a process that goes as its name is read as gone, and a name it cannot read as a failure', SETTLES_WITHIN, async (t) => {
  // proc(5): a live process has a directory named by its pid, whose `comm` holds its name and a
  // newline (proc_pid_comm(5)), and which goes with it. Only that and the reader are stood in for.
  for (const { name, directory, unreadable, goes, expected } of [
    { name: 'a process whose directory goes as its name is read', directory: true, goes: true, expected: { status: 1, stdout: '', stderr: /^$/ } },
    { name: 'a pid with no directory', expected: { status: 1, stdout: '', stderr: /^$/ } },
    { name: 'a live process', directory: true, expected: { status: 0, stdout: 'controlled\n', stderr: /^$/ } },
    { name: 'a name that cannot be read while the directory remains', directory: true, unreadable: true, expected: { status: 2, stdout: '', stderr: /could not be read/ } },
  ]) await t.test(name, (t) => {
    const root = temporaryDirectory('rigger-process-table-', { context: t });
    const proc = join(root, 'proc');
    const comm = join(proc, '4242', 'comm');
    mkdirSync(proc);
    if (directory) {
      mkdirSync(join(proc, '4242'));
      writeFileSync(comm, 'controlled\n');
    }
    if (unreadable) chmodSync(comm, 0o000);
    const reader = join(root, 'cat');
    writeFileSync(reader, `#!/bin/sh\n${goes ? `/bin/rm -r '${join(proc, '4242')}'\n` : ''}exec /bin/cat "$@"\n`, { mode: 0o755 });
    const script = join(root, 'process-table.sh');
    const text = readFileSync(new URL('../src/substrate/process-table.sh', import.meta.url), 'utf8');
    writeFileSync(script, text.replaceAll('/bin/cat', () => reader).replaceAll('/proc', () => proc), { mode: 0o755 });
    const read = spawnSync(script, ['-p', '4242', '-o', 'ucomm='], { encoding: 'utf8', env: { PATH: '', LC_ALL: 'C.UTF-8' } });
    assert.equal(read.stdout, expected.stdout);
    assert.match(read.stderr, expected.stderr);
    assert.equal(read.status, expected.status);
  });
});
