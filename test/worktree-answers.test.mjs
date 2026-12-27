// ABOUTME: Checks what L0's workspace adapter reads from real git repositories whose names hold a
// Unicode line or paragraph separator. No process works in a directory with such a name.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { workspaces } from '../src/substrate/worktrees.mjs';
import { fakeHost } from './fake-host.mjs';
import { clonedFromOrigin, gitIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const SEPARATORS = [['U+2028', '\u2028'], ['U+2029', '\u2029']];

/** A clone of an `origin`, and L0's adapter over it: real git under a controlled process table. */
function world(t) {
  const directory = realpathSync.native(temporaryDirectory('rigger-worktree-answers-', { context: t }));
  const { origin, repository } = clonedFromOrigin(directory);
  const paths = new Map([[repository, { dev: 1, ino: 2, directory: true, executable: true }]]);
  const { host } = fakeHost({ paths });
  return { directory, origin, repository, adapter: workspaces({ host, repository, emitter: { emit: () => {} }, rejectFailedChecks: true }) };
}

// A name that ends as a commit's id would after the separator must not be read as the commit.
test('the main line is the whole branch origin\'s HEAD names, and its commit, where the name holds a Unicode line or paragraph separator', async (t) => {
  for (const [label, mark] of SEPARATORS) for (const name of [`ma${mark}in`, `ma${mark}fade`]) await t.test(`S4 ${label} before ${name.slice(3)}`, async (t) => {
    const { origin, repository, adapter } = world(t);
    gitIn(origin, 'branch', '-m', 'main', name);
    assert.equal(gitIn(origin, 'symbolic-ref', 'HEAD'), `refs/heads/${name}\n`, 'origin\'s HEAD names another branch, so this proves nothing');
    const commit = gitIn(repository, 'rev-parse', 'HEAD').trim();

    let line;
    await assert.doesNotReject(async () => { line = await adapter.fetchMainLine(); }, `the main line ${JSON.stringify(name)} must be read`);
    assert.equal(line.branch, name);
    assert.equal(line.commit, commit);
  });
});

test('a removal check answers that a directory is no linked worktree where its .git names a missing directory whose name holds a Unicode line or paragraph separator', async (t) => {
  for (const [label, mark] of SEPARATORS) await t.test(`S5 ${label}`, async (t) => {
    const { directory, adapter } = world(t);
    const path = join(directory, 'left');
    mkdirSync(path);
    writeFileSync(join(path, '.git'), `gitdir: /x/go${mark}ne\n`);

    let linked;
    await assert.doesNotReject(async () => { linked = await adapter.isWorktree(path); }, `the check must answer for ${JSON.stringify(mark)}`);
    assert.equal(linked, false, JSON.stringify(mark));
  });
});

// Git drops a carriage return that ends the line, so the path read here is not the one git followed.
test('a removal check gives no answer where the line naming a .git directory ends in a carriage return', async (t) => {
  const { directory, adapter } = world(t);
  const path = join(directory, 'left');
  mkdirSync(path);
  writeFileSync(join(path, '.git'), 'gitdir: /x/gone\r\n');

  await assert.rejects(adapter.isWorktree(path));
});
