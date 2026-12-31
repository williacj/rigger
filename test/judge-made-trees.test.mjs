// ABOUTME: Tests how L1 tells the trees it made in a judge's directory from others there (`R-WORK-20`),
// through its own make with git answered in process: each thing it records of a tree, changed alone,
// is told apart.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { chmodSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';

import { WORKSPACE_REFUSED } from '../src/execution/workspace.mjs';
import { judgeMaker, treeAsRead } from './judge-record.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** L1's make of a judge's directory under a temporary worktree root. */
const madeUnder = (t) => judgeMaker(t, temporaryDirectory('rigger-judge-made-', { context: t }));

/** Everything in the judge's directory of `here` by path, mode, device, inode, status-change time and bytes, and the worktrees git lists. */
async function standing(here) {
  const paths = ['', ...readdirSync(here.path, { recursive: true }).sort()];
  return [await here.git.listing(), ...paths.map((name) => {
    const held = lstatSync(join(here.path, name), { bigint: true });
    return [name, held.mode, held.dev, held.ino, held.ctimeNs, held.isFile() ? readFileSync(join(here.path, name), 'base64') : ''];
  })];
}

/** Asserts that the next make in `here` is refused, naming its `head`, and changes nothing there. */
async function headRefused(here) {
  const before = await standing(here);
  await assert.rejects(here.make(), (failure) => failure.code === WORKSPACE_REFUSED && failure.message.includes(join(here.path, 'head')));
  assert.deepEqual(await standing(here), before);
}

/** How many times L1 recorded making the directory in `here`. */
const makes = (here) => here.events().filter(({ layer, event }) => layer === 'L1' && event === 'workspace.made').length;

// proves R-WORK-20, R-WORK-67
test('a judge\'s directory L1 made is made again while its trees are the ones it recorded, and refused, naming head and changing nothing there, once the status-change time of head\'s .git file alone differs', async (t) => {
  const here = madeUnder(t);
  await here.make();
  await here.make();
  assert.equal(makes(here), 2, 'unchanged trees were not made again');

  const git = join(here.path, 'head', '.git');
  const { changed: made, ...others } = treeAsRead(join(here.path, 'head'));
  const { mode } = lstatSync(git);
  // A change of mode to the mode a file has renews its status-change time and nothing else; it is
  // repeated until the file system's clock has moved on from the time it gave the file before.
  while (treeAsRead(join(here.path, 'head')).changed === made) chmodSync(git, mode);
  const { changed, ...still } = treeAsRead(join(here.path, 'head'));
  assert.notEqual(changed, made);
  assert.deepEqual({ ...still, mode: lstatSync(git).mode }, { ...others, mode });

  await headRefused(here);
});

/**
 * Runs `act` while the file system answers one thing about `head` otherwise than it is, and answers
 * how many such answers it gave: with `field`, one more than that field of each look at `at` in
 * `head`; with `bytes`, those bytes after the ones its `.git` file holds. It tells what a call asks
 * about by the device and inode there, however the call names it: by any form of path or, for a read,
 * by a descriptor.
 */
async function answering(t, here, { at = '.git', field, bytes }, act) {
  const { lstatSync: lstat, statSync: stat, fstatSync: fstat, readFileSync: read } = fs;
  const { dev, ino } = lstat(join(here.path, 'head', at), { bigint: true });
  const asked = (about) => {
    const held = (typeof about === 'number' ? fstat : stat)(about, { bigint: true, throwIfNoEntry: false });
    return held?.dev === dev && held.ino === ino;
  };
  let altered = 0;
  const looking = (look) => (about, ...options) => {
    const held = look(about, ...options);
    if (field === undefined || held === undefined || !asked(about)) return held;
    altered += 1;
    return Object.assign(held, { [field]: held[field] + (typeof held[field] === 'bigint' ? 1n : 1) });
  };
  const mocks = [
    t.mock.method(fs, 'lstatSync', looking(lstat)),
    t.mock.method(fs, 'statSync', looking(stat)),
    t.mock.method(fs, 'fstatSync', looking(fstat)),
    t.mock.method(fs, 'readFileSync', (about, ...options) => {
      const held = read(about, ...options);
      if (bytes === undefined || !asked(about)) return held;
      altered += 1;
      return Buffer.isBuffer(held) ? Buffer.concat([held, Buffer.from(bytes)]) : held + bytes;
    }),
  ];
  syncBuiltinESMExports();
  try {
    await act();
  } finally {
    for (const { mock } of mocks) mock.restore();
    syncBuiltinESMExports();
  }
  return altered;
}

// proves R-WORK-20
test('a judge\'s directory is refused, naming head, where head\'s device or inode, or its .git file\'s device, inode or bytes, is alone not what L1 recorded', async (t) => {
  const here = madeUnder(t);
  await here.make();
  for (const [name, change] of [
    ['the tree\'s device', { at: '', field: 'dev' }], ['the tree\'s inode', { at: '', field: 'ino' }],
    ['its .git file\'s device', { field: 'dev' }], ['its .git file\'s inode', { field: 'ino' }], ['its .git file\'s bytes', { bytes: 'more\n' }],
  ]) {
    await t.test(name, async (each) => {
      const before = await standing(here);
      const altered = await answering(each, here, change, () => assert.rejects(here.make(), (failure) => failure.code === WORKSPACE_REFUSED && failure.message.includes(join(here.path, 'head'))));
      assert.ok(altered > 0, 'L1 was answered nothing altered');
      assert.deepEqual(await standing(here), before);
    });
  }
  // The same directory, read as it is, is the one L1 recorded, so each refusal above was the change's.
  await here.make();
  assert.equal(makes(here), 2);
});
