// ABOUTME: Ways a judge leaves git listing a worktree whose path L1 cannot resolve, for the tests of the
// next make and of the removal of that judge's directory.

import { chmodSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { detachedWorktreeAt, gitIn, lockWorktreeAt, removeWorktreeAt } from './git-repository.mjs';

/** Puts a symbolic link to `target` where `at` is, whose worktree git goes on listing. */
export function linkedInPlace(at, target = at) {
  rmSync(at, { recursive: true, force: true });
  symlinkSync(target, at);
}

const headOf = (repository) => gitIn(repository, 'rev-parse', 'HEAD').trim();

/** Adds a detached worktree of `repository` at `at` and answers `at`. */
const added = (repository, at) => {
  detachedWorktreeAt(repository, at, headOf(repository));
  return at;
};

/** A judge replaces the worktree at `at` with one of its own, holding a sentinel. */
function replaced(repository, at) {
  removeWorktreeAt(repository, at, true);
  writeFileSync(join(added(repository, at), 'sentinel'), 'the judge\'s\n');
}

/** A worktree git lists in `aside`, whose path no read can resolve, and that path. */
export function unresolvedElsewhere(repository, aside) {
  const at = added(repository, join(aside, 'elsewhere'));
  linkedInPlace(at);
  return at;
}

/**
 * Each way a judge changes its directory, holding `main` and `head`, so that a path git lists cannot be
 * resolved: what it is, the tree a refusal names, and `arrange`, handed the `repository`, the trees `main`
 * and `head`, and `aside`, a directory outside the judge's. The classes are those of the architect's
 * eighth ruling on #1727, "Other paths in the class".
 */
export const UNRESOLVED = [
  ['head linked to itself', 'head', ({ head }) => linkedInPlace(head)],
  ['main linked to itself', 'main', ({ main }) => linkedInPlace(main)],
  ['main and head each linked to the other', 'head', ({ main, head }) => { linkedInPlace(main, head); linkedInPlace(head, main); }],
  ['head linked into a directory that cannot be searched', 'head', ({ head, aside }) => {
    mkdirSync(join(aside, 'shut'), { mode: 0o444 });
    linkedInPlace(head, join(aside, 'shut', 'tree'));
  }],
  ['head linked through a file', 'head', ({ head, aside }) => {
    writeFileSync(join(aside, 'file'), 'a file\n');
    linkedInPlace(head, join(aside, 'file', 'tree'));
  }],
  ['head a file, where git lists a worktree that was inside it', 'head', ({ repository, head }) => {
    added(repository, join(head, 'inner'));
    rmSync(head, { recursive: true });
    writeFileSync(head, 'the judge\'s\n');
  }],
  ['head linked to itself, where git lists a worktree that was inside it', 'head', ({ repository, head }) => {
    added(repository, join(head, 'inner'));
    linkedInPlace(head);
  }],
  ['head replaced, where git lists a worktree that was inside it under a directory that cannot be searched', 'head', ({ repository, head }) => {
    replaced(repository, head);
    rmSync(added(repository, join(head, 'shut', 'inner')), { recursive: true });
    chmodSync(join(head, 'shut'), 0o444);
  }],
  ['head replaced, beside a worktree elsewhere', 'head', ({ repository, head, aside }) => {
    replaced(repository, head);
    unresolvedElsewhere(repository, aside);
  }],
];

/** The two changes of that class that go with a person's lock, as `UNRESOLVED` holds them: `head`'s own, and one on a worktree elsewhere. */
export const UNRESOLVED_LOCKED = [
  ['head locked by a person and linked to itself', 'head', ({ repository, head }) => {
    lockWorktreeAt(repository, head, 'kept by a person');
    linkedInPlace(head);
  }],
  ['head linked to itself, beside a worktree elsewhere a person locked', 'head', ({ repository, head, aside }) => {
    lockWorktreeAt(repository, unresolvedElsewhere(repository, aside), 'kept by a person');
    linkedInPlace(head);
  }],
];
