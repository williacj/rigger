// ABOUTME: Ways a judge leaves git listing a worktree whose path L1 cannot resolve, and a judge's
// replacement of a worktree on real git, for the tests of the next make and of the removal of that
// judge's directory.

import { chmodSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { makeScratch, removeScratch } from '../src/execution/workspace.mjs';
import { committedAt, detachedWorktreeAt, gitIn, lockWorktreeAt, removeWorktreeAt, worktreeList } from './git-repository.mjs';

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

/**
 * A judge replaces the worktree of `repository` at `at` with one of its own, on real git: removes it,
 * adds a detached worktree there at `commit`, and writes a sentinel in it.
 */
export function replaceWithJudges(repository, at, commit = headOf(repository)) {
  removeWorktreeAt(repository, at, true);
  detachedWorktreeAt(repository, at, commit);
  writeFileSync(join(at, 'sentinel'), 'the judge\'s\n');
}

/** A worktree git lists in `aside` whose path leads nowhere, a link to itself, and that path, locked first with the reason `locked` where one is given. */
export function linkedElsewhere(repository, aside, locked) {
  const at = added(repository, join(aside, 'elsewhere'));
  if (locked !== undefined) lockWorktreeAt(repository, at, locked);
  linkedInPlace(at);
  return at;
}

/**
 * A worktree git lists in `aside` whose path cannot be resolved, since the directory it lies in
 * cannot be searched, and that path, locked first with the reason `locked` where one is given.
 */
export function unsearchableElsewhere(repository, aside, locked) {
  const at = added(repository, join(aside, 'shut', 'elsewhere'));
  if (locked !== undefined) lockWorktreeAt(repository, at, locked);
  chmodSync(join(aside, 'shut'), 0o444);
  return at;
}

/** Cell U1 of #1727: `head` a link to itself. */
export const HEAD_LINKED = ['head linked to itself', 'head', ({ head }) => linkedInPlace(head)];

/** Cell U4a of #1727: `head` a worktree the judge re-added, beside a worktree elsewhere that is a link to itself. */
export const HEAD_BESIDE_LINK = ['head replaced, beside a worktree elsewhere linked to itself', 'head', ({ repository, head, aside }) => {
  replaceWithJudges(repository, head);
  linkedElsewhere(repository, aside);
}];

/**
 * Each way a judge changes its directory, holding `main` and `head`, so that a path git lists cannot be
 * resolved: what it is, the tree a refusal names, and `arrange`, handed the `repository`, the trees `main`
 * and `head`, and `aside`, a directory outside the judge's. The classes are those of the architect's
 * eighth ruling on #1727, "Other paths in the class", with the ninth's split of a worktree elsewhere.
 */
export const UNRESOLVED = [
  HEAD_LINKED,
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
  ['a worktree git lists inside main, linked to itself', join('main', 'inner'), ({ repository, main }) => {
    linkedInPlace(added(repository, join(main, 'inner')));
  }],
  ['head linked to itself, where git lists a worktree that was inside it', 'head', ({ repository, head }) => {
    added(repository, join(head, 'inner'));
    linkedInPlace(head);
  }],
  ['head replaced, where git lists a worktree that was inside it under a directory that cannot be searched', 'head', ({ repository, head }) => {
    replaceWithJudges(repository, head);
    rmSync(added(repository, join(head, 'shut', 'inner')), { recursive: true });
    chmodSync(join(head, 'shut'), 0o444);
  }],
  HEAD_BESIDE_LINK,
  ['head linked to itself, beside a worktree elsewhere linked to itself that a person locked', 'head', ({ repository, head, aside }) => {
    linkedElsewhere(repository, aside, 'kept by a person');
    linkedInPlace(head);
  }],
  ['head replaced, beside a worktree elsewhere that cannot be searched', 'head', ({ repository, head, aside }) => {
    replaceWithJudges(repository, head);
    unsearchableElsewhere(repository, aside);
  }],
];

/**
 * The changes of that class that go with a person's lock, as `UNRESOLVED` holds them: `head`'s own;
 * one on a worktree elsewhere that cannot be searched; and one on a worktree elsewhere replaced with
 * a link into a directory that cannot be searched, whose own path L1 can read while its real path it
 * cannot, cell U8 of #1727 (the architect's tenth ruling).
 */
export const UNRESOLVED_LOCKED = [
  ['head locked by a person and linked to itself', 'head', ({ repository, head }) => {
    lockWorktreeAt(repository, head, 'kept by a person');
    linkedInPlace(head);
  }],
  ['head linked to itself, beside a worktree elsewhere that cannot be searched and a person locked', 'head', ({ repository, head, aside }) => {
    unsearchableElsewhere(repository, aside, 'kept by a person');
    linkedInPlace(head);
  }],
  ['head linked to itself, beside a worktree elsewhere a person locked and replaced with a link into a directory that cannot be searched', 'head', ({ repository, head, aside }) => {
    const at = linkedElsewhere(repository, aside, 'kept by a person');
    mkdirSync(join(aside, 'shut'), { mode: 0o444 });
    linkedInPlace(at, join(aside, 'shut', 'tree'));
    linkedInPlace(head);
  }],
];

/**
 * What a judge's dispatch for card `card` leaves in `here`, a world with `root`, `repository`, `sink`,
 * `events` and `state`, where it made a worktree in its scratch directory under a directory L1 cannot
 * search, or, where `itself`, one that is such a directory: L1's own make and removal, the removal failing. Answers `tree`, the worktree's path, the
 * path retained as `left`, and `held`, which reads, with the directory opened to read it, git's
 * registration of the worktree, the commit at its detached `HEAD` and the bytes of its sentinel.
 */
export async function unreadableLeftover(here, card, itself = false) {
  const dispatch = 'd-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
  const { root, repository, sink, events, state } = here;
  const path = await makeScratch({ base: join(root, 'scratch', `rigger-${card}`), role: 'reviewer', card, dispatch, repository, sink });
  const tree = added(repository, join(path, 'shut', 'tree'));
  const shut = itself ? tree : dirname(tree);
  committedAt(tree);
  chmodSync(shut, 0);
  const { left } = await removeScratch({ state, path, card, role: 'reviewer', dispatch, escalated: false, repository, sink, record: events });
  const held = () => {
    chmodSync(shut, 0o700);
    try {
      return { registered: worktreeList(repository).split('\n\n').find((record) => record.startsWith(`worktree ${tree}\n`)), commit: gitIn(tree, 'rev-parse', 'HEAD').trim(), sentinel: readFileSync(join(tree, 'sentinel'), 'utf8') };
    } finally {
      chmodSync(shut, 0);
    }
  };
  return { path, tree, left: left.map((each) => each.path), held };
}
