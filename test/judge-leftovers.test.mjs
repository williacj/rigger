// ABOUTME: Tests L1's removal of what a judge's dispatch left in the judge's directory once it ends
// (`R-WORK-67`): plain leftovers go, checkouts and entries there before it began stay, named.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { symlinkSync } from 'node:fs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { fileURLToPath } from 'node:url';

import template from '../templates/rigger.config.mjs';
import config from '../rigger.config.mjs';
import { agentFiles } from './verb-consumer.mjs';
import { serviceTemporalNow } from './service-consumer.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { WORKSPACE_REFUSED, makeJudgeDirectory } from '../src/execution/workspace.mjs';
import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { clonedFromOrigin, detachedWorktreeAt, gitIn, repositoryAt, withOrigin, worktreeList } from './git-repository.mjs';
import { KINDS, cardIn, judgeWorld, pullFor } from './judge-world.mjs';
import { COLUMNS } from './loop-world.mjs';
import { scratch, trackerWorld, turn, until } from './process-fixtures.mjs';
import { manualClock } from './clock-report-world.mjs';
import { standInAgent } from './stub-claude.mjs';
import { closeSync, openSync, rmSync } from 'node:fs';
import { workspaces } from '../src/substrate/worktrees.mjs';
import { namesPath, realPathUnread } from './judge-record.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { removeCardDirectories, makeScratch, removeScratch } from '../src/execution/workspace.mjs';

/**
 * A repository whose `origin` is a local bare repository holding card 42's pull request head on
 * `rigger-42`, a worktree root, a state directory and a sink, in a scratch directory torn down with
 * every process naming it. `make(role)` makes judge `role`'s directory for card 42 at that head
 * through L1. `judge(made, script)` runs `script` under `/bin/sh` as that judge's dispatch through
 * L1, with `main` as its working directory and the judge's directory as its own. `atEnd` holds, for
 * each L1 `dispatch.end` the sink was handed, its dispatch id and which of the paths `watch` names
 * were on disk at that moment. `hooks.callEnd`, which a test may set, is handed the fields of each
 * L0 `call.end` once the sink has it, as L0's git adapter records each git call it ends.
 */
function world(t) {
  const directory = scratch(t);
  const { source, origin, repository } = clonedFromOrigin(directory);
  gitIn(source, 'switch', '-q', '-c', 'rigger-42');
  gitIn(source, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-q', '--allow-empty', '-m', 'the maker\'s work');
  gitIn(source, 'push', '-q', origin, 'rigger-42');
  const head = gitIn(source, 'rev-parse', 'HEAD').trim();
  gitIn(source, 'switch', '-q', 'main');
  const root = join(directory, 'worktrees');
  const state = join(directory, '.rigger');
  const real = openSink({ directory: state, run: 'r-test', now: () => 0 });
  const watch = [];
  const atEnd = [];
  const hooks = { callEnd: () => {} };
  const sink = {
    emitter: (context) => {
      const emitter = real.emitter(context);
      return {
        emit: (event, fields) => {
          if (context.layer === 'L1' && event === 'dispatch.end') atEnd.push({ dispatch: context.dispatch, present: watch.filter((path) => existsSync(path)) });
          emitter.emit(event, fields);
          if (context.layer === 'L0' && event === 'call.end') hooks.callEnd(fields);
        },
      };
    },
  };
  const events = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  const make = (role = 'reviewer', over = {}) => makeJudgeDirectory({ root, topic: 'rigger-{number}', card: 42, role, head, repository, sink, record: events, ...over });
  const judge = (made, script, { role = 'reviewer', id = `d-${role}` } = {}) => dispatch({
    id, card: 42, directory: state, sink, command: '/bin/sh', args: ['-c', script], cwd: made.main, workspace: made.path,
    env: { PATH: process.env.PATH }, timeout: 60_000, judge: role,
  });
  /** The L1 `dispatch.end` of dispatch `id`, as the event record holds it. */
  const end = (id) => events().find((each) => each.layer === 'L1' && each.event === 'dispatch.end' && each.dispatch === id);
  /** Commits on `rigger-42` in `source` and pushes it to `origin`, handing back the new head. */
  const advance = () => {
    gitIn(source, 'switch', '-q', 'rigger-42');
    gitIn(source, '-c', 'user.email=fixture@example.invalid', '-c', 'user.name=fixture', 'commit', '-q', '--allow-empty', '-m', 'the maker\'s next work');
    gitIn(source, 'push', '-q', origin, 'rigger-42');
    const pushed = gitIn(source, 'rev-parse', 'HEAD').trim();
    gitIn(source, 'switch', '-q', 'main');
    return pushed;
  };
  return { directory, source, origin, repository, root, state, head, watch, atEnd, hooks, sink, events, make, judge, end, advance };
}

/**
 * Everything at `path`, read without following a link: each path under it, relative to it, with
 * its kind and its bytes, or where it is a symbolic link, its target, leaving out each name in
 * `without`. Two reads are equal only where the tree is byte-identical.
 */
function contents(path, prefix = '', without = []) {
  const held = lstatSync(join(path, prefix));
  if (held.isSymbolicLink()) return [[prefix, 'link', readlinkSync(join(path, prefix))]];
  if (!held.isDirectory()) return [[prefix, 'file', readFileSync(join(path, prefix)).toString('base64')]];
  return [[prefix, 'directory'], ...readdirSync(join(path, prefix)).filter((name) => !(prefix === '' && without.includes(name))).sort()
    .flatMap((name) => contents(path, join(prefix, name)))];
}

/**
 * Everything at `path`, as `contents` reads it, with each path's mode, device and inode beside it.
 * Two reads are equal only where no path was added, removed, rewritten, replaced or re-moded.
 */
function snapshot(path, prefix = '') {
  const held = lstatSync(join(path, prefix), { bigint: true });
  const identity = [prefix, String(held.mode), String(held.dev), String(held.ino)];
  if (held.isSymbolicLink()) return [[...identity, readlinkSync(join(path, prefix))]];
  if (!held.isDirectory()) return [[...identity, readFileSync(join(path, prefix)).toString('base64')]];
  return [identity, ...readdirSync(join(path, prefix)).sort().flatMap((name) => snapshot(path, join(prefix, name)))];
}

/** Whether `git worktree list` in `repository` lists the worktree at `path`. */
const listed = (repository, path) => worktreeList(repository).split('\n').includes(`worktree ${realpathSync.native(path)}`);

/** The entry of `judgeLeft` on dispatch `id`'s end in `here`'s record naming `path`, or nothing. */
const named = (here, id, path) => (here.end(id)?.judgeLeft ?? []).find((each) => each.path === path);

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('a directory evidence holding one file and a single file beside it, which a judge\'s dispatch writes in its judge\'s directory, are gone when L1 records the dispatch\'s end, and after it', async (t) => {
  const here = world(t);
  const made = await here.make();
  const evidence = join(made.path, 'evidence');
  const notes = join(made.path, 'notes.txt');
  here.watch.push(evidence, notes);

  await here.judge(made, 'mkdir ../evidence && echo found > ../evidence/findings.md && echo notes > ../notes.txt', { id: 'd-evidence' });

  assert.deepEqual(here.atEnd, [{ dispatch: 'd-evidence', present: [] }], 'a leftover was on disk when L1 recorded the dispatch\'s end');
  assert.equal(existsSync(evidence), false);
  assert.equal(existsSync(notes), false);
  assert.equal(here.end('d-evidence').judgeLeft, undefined, JSON.stringify(here.end('d-evidence')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('once a judge\'s dispatch left evidence and a file and they were removed, L1 makes the judge\'s directory again at a new head and the next dispatch of that judge starts', async (t) => {
  const here = world(t);
  const made = await here.make();
  await here.judge(made, 'mkdir ../evidence && echo found > ../evidence/findings.md && echo notes > ../notes.txt', { id: 'd-first' });

  const next = await here.make('reviewer', { head: here.advance() });
  await here.judge(next, 'true', { id: 'd-next' });

  const start = here.events().find((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === 'd-next');
  assert.equal(start?.workspace, made.path, JSON.stringify(start));
  assert.equal(here.end('d-next')?.exit, 0);
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('once a judge\'s dispatch left evidence and a file and failed, L1 makes the judge\'s directory again at the same head and the next dispatch of that judge starts', async (t) => {
  const here = world(t);
  const made = await here.make();
  await here.judge(made, 'mkdir ../evidence && echo found > ../evidence/findings.md && echo notes > ../notes.txt; exit 3', { id: 'd-failed' });
  assert.equal(here.end('d-failed').exit, 3);

  const again = await here.make();
  await here.judge(again, 'true', { id: 'd-again' });

  const start = here.events().find((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === 'd-again');
  assert.equal(start?.workspace, made.path, JSON.stringify(start));
  assert.equal(here.end('d-again')?.exit, 0);
});


// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a directory whose .git is an ordinary file, and names it, where git answers that file is no gitfile, while it removes the plain file beside it
// proves R-WORK-67
test('a symbolic link pointing outside the judge\'s directory is gone once the dispatch ends, while a new subdirectory holding a .git link to an ordinary file outside it stays, named with its card and role, and both targets are byte-identical', async (t) => {
  const here = world(t);
  const made = await here.make();
  const target = join(here.directory, 'outside');
  mkdirSync(target);
  writeFileSync(join(target, 'kept.txt'), 'outside the judge\'s directory\n');
  const ordinary = join(here.directory, 'ordinary.txt');
  writeFileSync(ordinary, 'an ordinary file\n');
  const before = contents(target);

  await here.judge(made, `ln -s '${target}' ../link && mkdir ../sub && ln -s '${ordinary}' ../sub/.git && git -C ../sub rev-parse --show-toplevel 2>&1 | grep -q 'invalid gitfile format'`, { id: 'd-links' });

  assert.equal(here.end('d-links').exit, 0, 'git did not answer "invalid gitfile format" for the subdirectory');
  assert.throws(() => lstatSync(join(made.path, 'link')), { code: 'ENOENT' });
  assert.equal(readlinkSync(join(made.path, 'sub', '.git')), ordinary);
  assert.deepEqual({ card: named(here, 'd-links', join(made.path, 'sub'))?.card, role: named(here, 'd-links', join(made.path, 'sub'))?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-links')));
  assert.deepEqual(contents(target), before);
  assert.equal(readFileSync(ordinary, 'utf8'), 'an ordinary file\n');
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a directory whose .git it cannot read, and names it, while it removes the plain file beside it
// proves R-WORK-67
test('a repository whose .git the judge leaves unreadable stays byte-identical once the dispatch ends, named with its card and role, while the plain file beside it is gone', async (t) => {
  const here = world(t);
  const made = await here.make();
  const repository = join(made.path, 'repo');
  const reference = join(here.directory, 'reference');
  t.after(() => { if (existsSync(join(repository, '.git'))) chmodSync(join(repository, '.git'), 0o755); });

  await here.judge(made, `git init -q ../repo && echo work > ../repo/work.txt && cp -R ../repo '${reference}' && chmod 000 ../repo/.git && echo plain > ../plain.txt`, { id: 'd-unreadable-git' });

  chmodSync(join(repository, '.git'), 0o755);
  assert.deepEqual(contents(repository), contents(reference));
  assert.equal(existsSync(join(made.path, 'plain.txt')), false);
  const entry = named(here, 'd-unreadable-git', repository);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-unreadable-git')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a worktree git registers in the judge's directory, with its .git moved out, and names it
// proves R-WORK-67
test('a worktree a judge\'s dispatch adds into a directory already in its judge\'s directory, and whose .git file it moves out, keeps every file byte-identical once it ends, named with its card and role, and git still lists it', async (t) => {
  const here = world(t);
  const made = await here.make();
  const extra = join(made.path, 'extra');
  mkdirSync(extra);
  const reference = join(here.directory, 'reference');
  const moved = join(here.directory, 'moved-gitfile');

  await here.judge(made, `git worktree add -q --detach ../extra && echo work > ../extra/work.txt && cp -R ../extra '${reference}' && mv ../extra/.git '${moved}'`, { id: 'd-existing' });

  assert.equal(here.end('d-existing').exit, 0);
  assert.ok(listed(here.repository, extra), worktreeList(here.repository));
  assert.deepEqual(contents(extra), contents(reference, '', ['.git']));
  const entry = named(here, 'd-existing', extra);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-existing')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 names main or head where the judge changed it, reads nothing inside it, and removes the plain file beside it
// proves R-WORK-67
test('a head the judge\'s dispatch replaces with a worktree of its own stays byte-identical once it ends, named with its card and role, and git still lists it', async (t) => {
  const here = world(t);
  const made = await here.make();
  const reference = join(here.directory, 'reference');

  await here.judge(made, `git worktree remove --force ../head && git worktree add -q --detach ../head && echo keep > ../head/judge-only.txt && cp -R ../head '${reference}'`, { id: 'd-head' });

  assert.equal(here.end('d-head').exit, 0);
  assert.deepEqual(contents(made.head), contents(reference));
  assert.ok(listed(here.repository, made.head), worktreeList(here.repository));
  const entry = named(here, 'd-head', made.head);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-head')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 refuses a judge's directory whose head is not the one L1 recorded making there, and changes nothing there
// proves R-WORK-20
test('a head the judge\'s dispatch replaces with a worktree of its own refuses the next make of that judge\'s directory, naming it, changes nothing there, and git still lists it', async (t) => {
  const here = world(t);
  const made = await here.make();
  await here.judge(made, 'git worktree remove --force ../head && git worktree add -q --detach ../head && echo keep > ../head/judge-only.txt', { id: 'd-head' });
  const before = snapshot(made.path);

  await assert.rejects(here.make(), (failure) => failure.code === WORKSPACE_REFUSED && failure.message.includes(made.head));

  assert.deepEqual(snapshot(made.path), before);
  assert.ok(listed(here.repository, made.head), worktreeList(here.repository));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes nothing, and names the judge's directory, where that directory is replaced while git is asked
// proves R-WORK-67
test('where the judge\'s directory is replaced while L1 asks git about its leftovers, L1 removes nothing from the replacement and names the directory with its card and role', async (t) => {
  const here = world(t);
  const made = await here.make();
  here.hooks.callEnd = ({ operation }) => {
    if (operation !== 'worktree' || existsSync(join(here.directory, 'moved-judge'))) return;
    renameSync(made.path, join(here.directory, 'moved-judge'));
    mkdirSync(join(made.path, 'evidence'), { recursive: true });
    writeFileSync(join(made.path, 'evidence', 'note'), 'the replacement\'s\n');
  };

  await here.judge(made, 'mkdir ../evidence && echo found > ../evidence/note', { id: 'd-replaced' });

  assert.ok(existsSync(join(here.directory, 'moved-judge')), 'the fixture did not replace the judge\'s directory');
  assert.equal(here.end('d-replaced').exit, 0);
  assert.equal(readFileSync(join(made.path, 'evidence', 'note'), 'utf8'), 'the replacement\'s\n');
  const entry = named(here, 'd-replaced', made.path);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-replaced')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('a repository a judge\'s dispatch makes with git init in a new subdirectory of its judge\'s directory is byte-identical once it ends, and its end names it with its card and role', async (t) => {
  const here = world(t);
  const made = await here.make();
  const repository = join(made.path, 'repo');
  const reference = join(here.directory, 'reference');

  await here.judge(made, `git init -q ../repo && echo work > ../repo/work.txt && cp -R ../repo '${reference}'`, { id: 'd-init' });

  assert.deepEqual(contents(repository), contents(reference));
  const entry = named(here, 'd-init', repository);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-init')));
  assert.match(entry.reason, /git checkout/);
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('a git repository a judge\'s dispatch copies into its judge\'s directory with cp -R is byte-identical once it ends, and its end names it with its card and role', async (t) => {
  const here = world(t);
  const made = await here.make();
  const copy = join(made.path, 'copy');

  await here.judge(made, `cp -R '${here.source}' ../copy`, { id: 'd-copy' });

  assert.deepEqual(contents(copy), contents(here.source));
  const entry = named(here, 'd-copy', copy);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-copy')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('a worktree a judge\'s dispatch adds with git worktree add in its judge\'s directory is still there and still listed once it ends, and its end names it with its card and role', async (t) => {
  const here = world(t);
  const made = await here.make();
  const extra = join(made.path, 'extra');

  await here.judge(made, 'git worktree add -q --detach ../extra', { id: 'd-worktree' });

  assert.equal(readFileSync(join(extra, 'README'), 'utf8'), 'one\n');
  assert.ok(listed(here.repository, extra), worktreeList(here.repository));
  const entry = named(here, 'd-worktree', extra);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-worktree')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps the whole judge's directory and names it where the directory itself is a checkout
// proves R-WORK-67
test('a judge\'s dispatch that runs git init on its judge\'s directory itself, from inside main, leaves the .git it made and every file there outside main and head byte-identical, and its end names it with its card and role', async (t) => {
  const here = world(t);
  const made = await here.make();
  const reference = join(here.directory, 'reference');

  await here.judge(made, `git init -q .. && echo keep > ../work.txt && mkdir '${reference}' && cp -R ../.git ../work.txt '${reference}'`, { id: 'd-root' });

  assert.equal(gitIn(made.path, 'rev-parse', '--show-toplevel').trim(), realpathSync.native(made.path));
  assert.deepEqual(contents(made.path, '', ['main', 'head']), contents(reference));
  const entry = named(here, 'd-root', made.path);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-root')));
});


// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('a worktree a judge\'s dispatch adds with git worktree add --detach and whose .git file it moves out keeps every file still at its path byte-identical once it ends, and git still lists it', async (t) => {
  const here = world(t);
  const made = await here.make();
  const extra = join(made.path, 'extra');
  const reference = join(here.directory, 'reference');
  const moved = join(here.directory, 'moved-gitfile');

  await here.judge(made, `git worktree add -q --detach ../extra && echo work > ../extra/work.txt && cp -R ../extra '${reference}' && mv ../extra/.git '${moved}'`, { id: 'd-moved-gitfile' });

  assert.equal(here.end('d-moved-gitfile').exit, 0);
  assert.deepEqual(contents(extra), contents(reference, '', ['.git']));
  assert.ok(listed(here.repository, extra), worktreeList(here.repository));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('a judge\'s dispatch that runs git init in a/b/repo, with a new, and writes a/note and a file in a directory already there, has both files removed once it ends, while a, a/b and a/b/repo stay', async (t) => {
  const here = world(t);
  const made = await here.make();
  mkdirSync(join(made.path, 'already'));
  const repository = join(made.path, 'a', 'b', 'repo');

  await here.judge(made, 'mkdir -p ../a/b && git init -q ../a/b/repo && echo plain > ../a/note && echo plain > ../already/new.txt', { id: 'd-nested' });

  assert.equal(existsSync(join(made.path, 'a', 'note')), false);
  assert.equal(existsSync(join(made.path, 'already', 'new.txt')), false);
  assert.equal(lstatSync(join(repository, '.git')).isDirectory(), true);
  assert.deepEqual(readdirSync(join(made.path, 'a')), ['b']);
  assert.ok(named(here, 'd-nested', repository), JSON.stringify(here.end('d-nested')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 names a new subdirectory it cannot read, and still removes the plain file beside it
// proves R-WORK-67
test('a new subdirectory a judge\'s dispatch leaves unreadable beside a plain file it wrote is named with its card and role once it ends, and the plain file is gone', async (t) => {
  const here = world(t);
  const made = await here.make();
  const locked = join(made.path, 'locked');
  t.after(() => { if (existsSync(locked)) chmodSync(locked, 0o755); });

  await here.judge(made, 'mkdir ../locked && echo kept > ../locked/inside.txt && chmod 000 ../locked && echo plain > ../plain.txt', { id: 'd-unreadable' });

  assert.equal(existsSync(join(made.path, 'plain.txt')), false);
  const entry = named(here, 'd-unreadable', locked);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-unreadable')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 refuses a judge's directory holding an entry that is no worktree, or a worktree of the repository other than main and head, naming it, and changes no path in it, its bytes, mode, device or inode
// proves R-WORK-20
test('a worktree a judge\'s dispatch adds with git worktree add --detach refuses the next make of that judge\'s directory, naming it, changes nothing there, and git still lists it', async (t) => {
  const here = world(t);
  const made = await here.make();
  const extra = join(made.path, 'extra');
  await here.judge(made, 'git worktree add -q --detach ../extra');
  const before = snapshot(made.path);

  await assert.rejects(here.make(), (failure) => failure.code === WORKSPACE_REFUSED && failure.message.includes(extra));

  assert.deepEqual(snapshot(made.path), before);
  assert.ok(listed(here.repository, extra), worktreeList(here.repository));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('a file a judge\'s dispatch writes inside a directory already in its judge\'s directory when it began is gone once it ends, and the directory is still there', async (t) => {
  const here = world(t);
  const made = await here.make();
  const already = join(made.path, 'already');
  mkdirSync(already);

  await here.judge(made, 'mkdir ../already/deeper && echo new > ../already/deeper/new.txt && echo new > ../already/new.txt');

  assert.deepEqual(readdirSync(already), []);
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 leaves each entry the listing held directly in the directory as it was, and names it
// proves R-WORK-67
test('an entry that is not a worktree, in a judge\'s directory before the dispatch began, is byte-identical once it ends, and the end names it with its card and role', async (t) => {
  const here = world(t);
  const made = await here.make();
  const evidence = join(made.path, 'evidence');
  mkdirSync(evidence);
  writeFileSync(join(evidence, 'findings.md'), 'from before\n');
  const before = contents(evidence);

  await here.judge(made, 'echo changed > ../evidence/later.md', { id: 'd-before' });

  assert.deepEqual(contents(evidence), before);
  const entry = named(here, 'd-before', evidence);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-before')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 refuses a judge's directory holding an entry that is no worktree, or a worktree of the repository other than main and head, naming it, and changes no path in it, its bytes, mode, device or inode
// proves R-WORK-20
test('an entry that is not a worktree, in a judge\'s directory before the dispatch began and kept once it ended, refuses the next make of that judge\'s directory, naming the path, and changes nothing there', async (t) => {
  const here = world(t);
  const made = await here.make();
  const evidence = join(made.path, 'evidence');
  mkdirSync(evidence);
  writeFileSync(join(evidence, 'findings.md'), 'from before\n');
  await here.judge(made, 'true');
  const before = snapshot(made.path);

  await assert.rejects(here.make(), (failure) => failure.code === WORKSPACE_REFUSED && failure.message.includes(evidence));

  assert.deepEqual(snapshot(made.path), before);
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 names a leftover whose removal fails, and leaves it
// proves R-WORK-67
test('a leftover whose removal fails stays in the judge\'s directory, and the dispatch\'s end names it with its card and role', async (t) => {
  const here = world(t);
  const made = await here.make();
  const locked = join(made.path, 'locked');
  t.after(() => chmodSync(locked, 0o755));

  await here.judge(made, 'mkdir ../locked && echo kept > ../locked/inside.txt && chmod 555 ../locked', { id: 'd-locked' });

  assert.equal(readFileSync(join(locked, 'inside.txt'), 'utf8'), 'kept\n');
  const entry = named(here, 'd-locked', join(locked, 'inside.txt'));
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-locked')));
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 neither lists nor removes anything inside main and head
// proves R-WORK-67
test('after a judge\'s dispatch that left leftovers ends, main and head are still registered with the repository', async (t) => {
  const here = world(t);
  const made = await here.make();

  await here.judge(made, 'mkdir ../evidence && echo found > ../evidence/findings.md && echo found > ../notes.txt');

  for (const tree of [made.main, made.head]) assert.ok(listed(here.repository, tree), `${tree} is not listed:\n${worktreeList(here.repository)}`);
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes nothing where the directory at the path is no longer the one listed, and names it
// proves R-WORK-67
test('where the judge\'s directory at its path is no longer the one L1 listed before the dispatch began, L1 removes nothing there and the end names it', async (t) => {
  const here = world(t);
  const made = await here.make();

  await here.judge(made, 'cd ../.. && mv reviewer reviewer-moved && mkdir reviewer && echo new > reviewer/new.txt', { id: 'd-moved' });

  assert.equal(readFileSync(join(made.path, 'new.txt'), 'utf8'), 'new\n');
  const entry = named(here, 'd-moved', made.path);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 42, role: 'reviewer' }, JSON.stringify(here.end('d-moved')));
  assert.match(entry.reason, /no longer the one L1 listed/);
});

// Host reason: wiring; a real judge's directory, made by L1 through git, and a real process dispatched there through L1's host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('two judges of one card dispatched together each have only their own leftovers removed', async (t) => {
  const here = world(t);
  const reviewer = await here.make('reviewer');
  const architect = await here.make('architect');
  const release = join(here.directory, 'release');
  execFileSync('mkfifo', [release]);
  const held = here.judge(architect, `echo mine > ../architect-evidence && cat '${release}' > /dev/null`, { role: 'architect' });
  await until(() => existsSync(join(architect.path, 'architect-evidence')), { signal: t.signal });

  await here.judge(reviewer, 'echo mine > ../reviewer-evidence');

  assert.deepEqual(readdirSync(reviewer.path).sort(), ['head', 'main']);
  assert.deepEqual(readdirSync(architect.path).sort(), ['architect-evidence', 'head', 'main']);
  writeFileSync(release, 'go\n');
  await held;
  assert.deepEqual(readdirSync(architect.path).sort(), ['head', 'main']);
});

// Host reason: wiring; L3 dispatches a spawned stand-in judge through L1's real host in a real judge's directory.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('L3 hands L2 a judge\'s outcome only after L1 recorded the dispatch\'s end with the evidence it left gone, as the event record\'s order shows', async (t) => {
  let evidence;
  const atEnd = [];
  const built = judgeWorld({
    cards: [cardIn(7, COLUMNS.review)],
    forge: { pullRequests: [pullFor(7)] },
    kinds: { change: { ...KINDS.change, judges: ['reviewer'] } },
    refuse: ({ layer, event }) => {
      if (layer === 'L1' && event === 'dispatch.end') atEnd.push(existsSync(evidence));
      return false;
    },
  });
  // The judge's directory holds a real `main`, a worktree of a real repository, so git can answer
  // L1's sweep; `head` stays a plain directory, as the harness makes both.
  const repository = repositoryAt(join(built.scratch, 'real-repository'), { README: 'one\n', ...agentFiles(config) });
  const judgeDirectory = async (card, role) => {
    const path = join(built.scratch, 'real-judges', `rigger-${card}`, role);
    mkdirSync(join(path, 'head'), { recursive: true });
    detachedWorktreeAt(repository, join(path, 'main'), 'HEAD');
    return { path, main: join(path, 'main'), head: join(path, 'head'), scratch: join(built.scratch, 'real-scratch', `rigger-${card}`), repository };
  };
  evidence = join(built.scratch, 'real-judges', 'rigger-7', 'reviewer', 'evidence');
  const agent = standInAgent({ '*': { reviewer: { exec: ['/bin/sh', '-c', 'mkdir ../evidence && echo found > ../evidence/findings.md'] } } });

  await loop({ ...built.handed, judgeDirectory, environment: { ...process.env, PATH: agent.first() } }).pull(1);

  assert.deepEqual(atEnd, [false], 'evidence was on disk when L1 recorded the judge\'s end');
  assert.equal(existsSync(evidence), false);
  const appends = built.log.filter((each) => each.append !== undefined).map(({ append }) => append);
  const end = appends.findIndex((each) => each.layer === 'L1' && each.event === 'dispatch.end');
  const acted = appends.findIndex((each, at) => at > end && each.layer === 'L2');
  assert.ok(end >= 0 && acted > end, `L2 recorded nothing after the judge's end: ${JSON.stringify(appends.map(({ layer, event }) => `${layer} ${event}`))}`);
  assert.equal(appends.slice(0, end).some((each) => each.layer === 'L2' && each.card === 7 && /judge|verdict|settle/.test(each.event)), false);
});

/**
 * Dispatches judge `reviewer` of card 42 in the real judge's directory `made` over `trackerWorld`'s
 * controlled process host, which starts no process, while L1 sweeps with real git, recording in
 * `here.atEnd`, as `world` does, whether the paths `here.watch` names were on disk at its end.
 */
function controlledJudge(t, here, made) {
  const clock = manualClock(0);
  const controlled = trackerWorld(clock);
  const start = () => {
    const running = dispatch({ id: 'd-controlled', card: 42, directory: here.state, sink: here.sink, command: '/controlled/command', args: [], cwd: made.main, workspace: made.path, env: {},
      timeout: 60_000, judge: 'reviewer', host: controlled.host, clock: clock.now });
    t.after(async () => { controlled.finish(); await Promise.allSettled([running]); });
    return running;
  };
  return { controlled, start };
}

// Host reason: wiring; a real judge's directory, made by L1 through git and swept with real git, around a command L1 dispatches over a controlled process host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('a judge\'s dispatch has its leftovers removed before L1 records its end, over a controlled process host', async (t) => {
  const here = world(t);
  const made = await here.make();
  const notes = join(made.path, 'notes.txt');
  here.watch.push(notes);
  const { controlled, start } = controlledJudge(t, here, made);
  const running = start();
  await turn(t);
  writeFileSync(notes, 'the agent\'s notes\n');
  controlled.finish(0);

  await running;

  assert.deepEqual(here.atEnd, [{ dispatch: 'd-controlled', present: [] }], 'notes.txt was on disk when L1 recorded the dispatch\'s end');
});

// Host reason: wiring; a real judge's directory, made by L1 through git and swept with real git, around a command L1 dispatches over a controlled process host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 removes a path the listing did not hold, at any depth, and one the listing held at another inode
// proves R-WORK-67
test('a judge\'s dispatch whose command started and wrote a file, and whose containment ends without a command result, as when L0 cannot read the leader\'s start, has the file removed before L1 records its end', async (t) => {
  const here = world(t);
  const made = await here.make();
  const notes = join(made.path, 'notes.txt');
  here.watch.push(notes);
  const { controlled, start } = controlledJudge(t, here, made);
  const spawned = controlled.host.spawn;
  controlled.host.spawn = (...given) => {
    writeFileSync(notes, 'written once the command started\n');
    return spawned(...given);
  };
  controlled.inject((tool, args) => (tool === controlled.host.ps && args.includes('-p') && args.at(-1) === 'lstart=' && args[args.indexOf('-p') + 1] === String(controlled.group)
    ? { status: 1, stdout: '', stderr: 'ps: the leader\'s start could not be read\n' } : undefined));

  const [outcome] = await Promise.allSettled([start()]);

  assert.equal(outcome.status, 'rejected');
  assert.equal(outcome.reason.result, undefined, 'the dispatch settled with a command result');
  assert.deepEqual(here.atEnd, [{ dispatch: 'd-controlled', present: [] }], 'notes.txt was on disk when L1 recorded the dispatch\'s end');
});

/** The package's root and the bin `rigger` runs as, for the verb tests below. */
const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = join(PACKAGE, JSON.parse(readFileSync(join(PACKAGE, 'package.json'), 'utf8')).bin.rigger);

/**
 * A consumer's world for `rigger once`, as `test/verbs-judges.test.mjs` builds one: a repository
 * with a local bare `origin`, holding the template's config, a fake `gh` holding card 40 in Review
 * with its one open pull request from `rigger-40`, and the template's `change` kind judged by
 * `reviewer` alone, which runs `script` under `/bin/sh` in its `main`. `seed`, where given, is a
 * required provisioning step the judge's `head` runs before it. `git`, where given, makes the shell
 * text a stand-in `git` first on the consumer's path runs before it runs the real git with the same
 * arguments, from the reviewer's directory and the world's own directory. `verb()` runs
 * `rigger once` and answers its output; `judge` is the reviewer's directory.
 */
function consumer(t, script, seed, git) {
  const directory = scratch(t);
  const judge = join(directory, 'widgets-worktrees', 'judges', 'rigger-40', 'reviewer');
  const agent = standInAgent({ '*': { reviewer: { exec: ['/bin/sh', '-c', script] } } });
  const wrapped = join(directory, 'git-first');
  if (git !== undefined) {
    mkdirSync(wrapped);
    const real = spawnSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(wrapped, 'git'), `#!/bin/sh\n# ABOUTME: Stands in for git on the consumer's path: acts as the test says, then runs the real git.\n${git(judge, directory)}\nexec '${real}' "$@"\n`);
    chmodSync(join(wrapped, 'git'), 0o755);
  }
  const kinds = Object.fromEntries(Object.entries(template.kinds).map(([name, kind]) => [name, { ...kind, provisioning: seed === undefined ? [] : ['seed'] }]));
  const config = { ...template, repo: 'acme/widgets', board: { ...template.board, project: 3 }, temporal: serviceTemporalNow(import.meta.url), kinds, provisioning: { seed: { run: seed ?? 'true', required: true } } };
  const target = withOrigin(repositoryAt(join(directory, 'target'), { 'rigger.config.mjs': `export default ${JSON.stringify(config)};\n`, ...agentFiles(config) }), join(directory, 'origin.git'));
  const main = gitIn(target, 'rev-parse', 'HEAD').trim();
  const trunk = gitIn(target, 'symbolic-ref', '--short', 'HEAD').trim();
  gitIn(target, 'switch', '-q', '-c', 'rigger-40');
  writeFileSync(join(target, 'widget.txt'), 'blue\n');
  gitIn(target, 'add', 'widget.txt');
  gitIn(target, 'commit', '-qm', 'The maker\'s work');
  const head = gitIn(target, 'rev-parse', 'HEAD').trim();
  gitIn(target, 'push', '-q', 'origin', 'rigger-40');
  gitIn(target, 'switch', '-q', trunk);
  mkdirSync(join(directory, 'fake'));
  const items = [{ type: 'issue', repository: 'acme/widgets', number: 40, title: 'Card 40', body: '## Acceptance\n\n- The widget turns blue when pressed.\n', labels: ['type:change'], column: template.board.columns.review }];
  const fake = installFakeGh(join(directory, 'fake'), {
    repo: 'acme/widgets', project: 3, board: { columns: Object.values(template.board.columns), fields: [{ name: template.board.priority.field, options: template.board.priority.options }], items },
  });
  seedRepository(fake, { pullRequests: [{ number: 140, head: 'rigger-40', sha: head, base: trunk, mergeBase: main, diff: 'diff --git a/widget.txt b/widget.txt\n+blue\n' }] });
  const environment = { ...process.env, PATH: [agent.dir, ...(git === undefined ? [] : [wrapped]), join(directory, 'fake'), process.env.PATH].join(delimiter) };
  const verb = () => {
    const ran = spawnSync(process.execPath, [BIN, 'once'], { cwd: target, encoding: 'utf8', env: environment, killSignal: 'SIGKILL' });
    assert.equal(ran.error, undefined);
    return `${ran.stdout}${ran.stderr}`;
  };
  /** Starts `rigger run` in the target, answering the child and its output so far, both streams. */
  const running = () => {
    const child = spawn(process.execPath, [BIN, 'run'], { cwd: target, env: environment, stdio: ['ignore', 'pipe', 'pipe'] });
    const output = { text: '' };
    child.stdout.on('data', (chunk) => { output.text += chunk; });
    child.stderr.on('data', (chunk) => { output.text += chunk; });
    const closed = new Promise((resolve) => child.on('close', (code, signal) => resolve({ code, signal })));
    t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL'); });
    return { child, output, closed };
  };
  return { directory, target, verb, running, events: () => readEvents(join(target, '.rigger')), judge };
}

/** Whether `said` holds a line, from `rigger` or the verb named `verb`, naming `path` as left in card 40's reviewer's directory. */
const printed = (said, path, verb = 'once') => said.split('\n').some((line) => [`rigger ${verb}: `, 'rigger: '].some((prefix) => line.startsWith(`${prefix}card #40's judge \`reviewer\` left ${path} in its directory: `)));

/** The `judgeLeft` entry naming `path` on the reviewer's `dispatch.end` in `here`'s record, or nothing. */
const recordedLeft = (here, path) => here.events().filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').flatMap((each) => each.judgeLeft ?? []).find((each) => each.path === path);

/**
 * Runs `rigger once` with the reviewer running `script`, after the step `seed` and with the stand-in
 * `git` where given, and checks that `leftover`, a path in the reviewer's directory, is still there,
 * and that the verb's output, which prints its name as `shown` where that is given, and the
 * reviewer's `dispatch.end` both name it with card 40 and role `reviewer`. Answers the world and
 * the output.
 */
function namedByOnce(t, script, leftover, { seed, git, shown } = {}) {
  const here = consumer(t, script, seed, git);
  t.after(() => {
    for (const each of ['locked', join('repo', '.git')]) if (existsSync(join(here.judge, each))) chmodSync(join(here.judge, each), 0o755);
  });

  const said = here.verb();

  const path = join(here.judge, leftover);
  assert.ok(existsSync(path), said);
  assert.ok(printed(said, shown === undefined ? path : join(here.judge, shown)), said);
  const entry = recordedLeft(here, path);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 40, role: 'reviewer' }, JSON.stringify(here.events().filter((each) => each.event === 'dispatch.end')));
  return { here, said };
}

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('rigger once names a repository a judge\'s dispatch makes with git init in a new subdirectory of its directory with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'git init -q ../repo', 'repo');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('rigger once names a git repository a judge\'s dispatch copies into its directory with cp -R with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'cp -R "$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")" ../copy', 'copy');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a checkout, everything in it and each directory holding it, names them, and removes every plain leftover beside them
// proves R-WORK-67
test('rigger once names a worktree a judge\'s dispatch adds with git worktree add in its directory with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'git worktree add -q --detach ../extra', 'extra');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps the whole judge's directory and names it where the directory itself is a checkout
// proves R-WORK-67
test('rigger once names the judge\'s directory, which its dispatch made a repository with git init from inside main, with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'git init -q .. && echo keep > ../work.txt', '');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 names a new subdirectory it cannot read, and still removes the plain file beside it
// proves R-WORK-67
test('rigger once names a subdirectory a judge\'s dispatch leaves unreadable with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'mkdir ../locked && echo kept > ../locked/inside.txt && chmod 000 ../locked && echo plain > ../plain.txt', 'locked');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 names a leftover whose removal fails, and leaves it
// proves R-WORK-67
test('rigger once names a leftover in a judge\'s directory whose removal fails with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'mkdir ../locked && echo kept > ../locked/inside.txt && chmod 555 ../locked', join('locked', 'inside.txt'));
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 leaves each entry the listing held directly in the directory as it was, and names it
// proves R-WORK-67
test('rigger once names an entry that is not a worktree, in a judge\'s directory before its dispatch began, with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'true', 'evidence', { seed: 'mkdir ../evidence && echo found > ../evidence/findings.md' });
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a directory whose .git it cannot read, and names it, while it removes the plain file beside it
// proves R-WORK-67
test('rigger once names a repository whose .git the judge leaves unreadable with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'git init -q ../repo && chmod 000 ../repo/.git && echo plain > ../plain.txt', 'repo');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a directory whose .git is an ordinary file, and names it, where git answers that file is no gitfile, while it removes the plain file beside it
// proves R-WORK-67
test('rigger once names a subdirectory holding a .git link to an ordinary file with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'echo ordinary > ../../ordinary.txt && mkdir ../sub && ln -s "$(cd ../.. && pwd -P)/ordinary.txt" ../sub/.git', 'sub');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and real git answers for a stale gitfile.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a directory whose .git points at no repository, and names it with what it holds, where git answers so, while it removes the plain file beside it
// proves R-WORK-67
test('rigger once names a directory whose .git points at an empty directory with its card and role, in its output and in the event record, keeps what it holds, and removes the plain file beside it', (t) => {
  const { here } = namedByOnce(t, "mkdir ../stale ../metadata && printf 'gitdir: ../metadata\\n' > ../stale/.git && echo work > ../stale/work.txt && echo plain > ../plain.txt", 'stale');
  assert.equal(readFileSync(join(here.judge, 'stale', 'work.txt'), 'utf8'), 'work\n');
  assert.equal(readFileSync(join(here.judge, 'stale', '.git'), 'utf8'), 'gitdir: ../metadata\n');
  assert.equal(existsSync(join(here.judge, 'plain.txt')), false);
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a directory, and names it, where git exits non-zero over it with any answer but that it is not a git repository
// proves R-WORK-67
test('rigger once names a repository git errors on with its card and role, in its output and in the event record, and removes the plain file beside it', (t) => {
  const { here } = namedByOnce(t, 'git init -q ../flaky && echo plain > ../plain.txt', 'flaky', {
    git: () => 'case "$(pwd -P) $*" in */flaky\\ *--show-toplevel*) echo "error: the test makes git fail here" >&2; exit 1 ;; esac',
  });
  assert.equal(existsSync(join(here.judge, 'plain.txt')), false);
});

// Host reason: wiring; the real `rigger once` reads, through L0's real adapter, what a stand-in git prints after its plain answer.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a directory, and names it, where git's plain answer there is followed by more output, while it removes the plain file beside it
// proves R-WORK-67
test('rigger once names a directory where git prints more after its plain answer with its card and role, in its output and in the event record, keeps what it holds, and removes the plain file beside it', (t) => {
  const { here } = namedByOnce(t, 'mkdir ../twolines && echo note > ../twolines/note.txt && echo plain > ../plain.txt', 'twolines', {
    git: () => 'case "$(pwd -P) $*" in */twolines\\ *--show-toplevel*) printf \'fatal: not a git repository (or any of the parent directories): .git\\nwarning: additional fixture diagnostic\\n\' >&2; exit 128 ;; esac',
  });
  assert.equal(readFileSync(join(here.judge, 'twolines', 'note.txt'), 'utf8'), 'note\n');
  assert.equal(existsSync(join(here.judge, 'plain.txt')), false);
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a leftover whose device or inode changes while git is asked, and names it, while it removes the plain file beside it
// proves R-WORK-67
test('rigger once names a leftover directory replaced while L1 asks git about it with its card and role, in its output and in the event record, keeps the replacement, and removes the plain file beside it', (t) => {
  const { here } = namedByOnce(t, 'mkdir ../evidence && echo found > ../evidence/note && echo plain > ../plain.txt', 'evidence', {
    git: (judge, directory) => `case "$*" in *"worktree list"*) if [ -d '${judge}/evidence' ] && [ ! -e '${directory}/swapped' ]; then : > '${directory}/swapped'; mv '${judge}/evidence' '${directory}/moved-evidence'; mkdir '${judge}/evidence'; echo replacement > '${judge}/evidence/note'; fi ;; esac`,
  });
  assert.ok(existsSync(join(here.directory, 'swapped')), 'the stand-in git did not replace the directory');
  assert.equal(readFileSync(join(here.judge, 'evidence', 'note'), 'utf8'), 'replacement\n');
  assert.equal(existsSync(join(here.judge, 'plain.txt')), false);
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 keeps a worktree git registers in the judge's directory, with its .git moved out, and names it
// proves R-WORK-67
test('rigger once names a worktree the judge adds into a directory already in its directory, and whose .git file it moves out, with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'git worktree add -q --detach ../extra && mv ../extra/.git ../../moved-gitfile', 'extra', { seed: 'mkdir ../extra' });
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 names main or head where the judge changed it, reads nothing inside it, and removes the plain file beside it
// proves R-WORK-67
test('rigger once names a head the judge replaces with a worktree of its own with its card and role, in its output and in the event record', (t) => {
  namedByOnce(t, 'git worktree remove --force ../head && git worktree add -q --detach ../head && echo keep > ../head/judge-only.txt', 'head');
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge in a judge's directory L1 made through git, and prints what L1 left.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: the shared escape writes each control character, and the line and paragraph separators, as an escape, and leaves other text as it is
// proves R-WORK-67
test('rigger once prints a kept repository whose name holds a newline on one line, the newline escaped', (t) => {
  const { said } = namedByOnce(t, 'git init -q "../re\npo"', 're\npo', { shown: 're\\npo' });
  assert.equal(said.split('\n').some((line) => line.endsWith('/re')), false, said);
});

// Host reason: OS behaviour; a real SIGTERM reaches the real `rigger run`, and L0's exit cleanup ends the dispatch and takes L1's exit steps.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: on Rigger's exit L1 writes to standard error the judge's directory and the head the judge replaced, one line to each, a newline and a tab in the name escaped, and the next make of that directory refuses that head
// proves R-WORK-67
test('rigger run ended by SIGTERM while a judge runs names the judge\'s directory as kept, with its card and role, in its output before it exits and in the event record', async (t) => {
  const here = consumer(t, 'git init -q ../repo && echo ready > ../repo/ready && exec /usr/bin/tail -f /dev/null');
  const run = here.running();
  await until(() => existsSync(join(here.judge, 'repo', 'ready')) || run.child.exitCode !== null || run.child.signalCode !== null, { signal: t.signal });
  assert.ok(existsSync(join(here.judge, 'repo', 'ready')), `rigger run ended before its judge was ready: ${run.output.text}`);

  run.child.kill('SIGTERM');
  const { signal, code } = await run.closed;

  assert.ok(signal === 'SIGTERM' || code !== 0, `rigger run ended with ${code} ${signal}`);
  assert.ok(existsSync(join(here.judge, 'repo', '.git')), run.output.text);
  assert.ok(printed(run.output.text, here.judge, 'run'), run.output.text);
  const entry = recordedLeft(here, here.judge);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 40, role: 'reviewer' }, run.output.text);
});

// Host reason: OS behaviour; a real SIGTERM reaches the real `rigger run`, and L0's exit cleanup ends the dispatch and takes L1's exit steps.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: on Rigger's exit L1 writes to standard error the judge's directory and the head the judge replaced, one line to each, a newline and a tab in the name escaped, and the next make of that directory refuses that head
// proves R-WORK-67
test('rigger run ended by SIGTERM while L1 asks git about a judge\'s leftovers names the judge\'s directory as kept, with its card and role, in its output before it exits and in the event record', async (t) => {
  const here = consumer(t, 'git init -q ../repo', undefined,
    (judge, directory) => `case "$(pwd -P) $*" in */repo\\ *--show-toplevel*) : > '${directory}/asking'; exec /usr/bin/tail -f /dev/null ;; esac`);
  const run = here.running();
  await until(() => existsSync(join(here.directory, 'asking')) || run.child.exitCode !== null || run.child.signalCode !== null, { signal: t.signal });
  assert.ok(existsSync(join(here.directory, 'asking')), `rigger run ended before L1 asked git: ${run.output.text}`);

  run.child.kill('SIGTERM');
  const { signal, code } = await run.closed;

  assert.ok(signal === 'SIGTERM' || code !== 0, `rigger run ended with ${code} ${signal}`);
  assert.ok(existsSync(join(here.judge, 'repo', '.git')), run.output.text);
  assert.ok(printed(run.output.text, here.judge, 'run'), run.output.text);
  const entry = recordedLeft(here, here.judge);
  assert.deepEqual({ card: entry?.card, role: entry?.role }, { card: 40, role: 'reviewer' }, run.output.text);
});

// Host reason: wiring; the real `rigger once` makes a judge's directory through L1, reading what the event record says L1 made there.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 refuses a judge's directory whose head is not the one L1 recorded making there, and changes nothing there
// proves R-WORK-20
test('rigger once, run again after a judge replaced its head, does not make that judge\'s directory, names the head, and leaves it as it was', (t) => {
  const here = consumer(t, 'if [ ! -e ../head/judge-only.txt ]; then git worktree remove --force ../head && git worktree add -q --detach ../head && echo keep > ../head/judge-only.txt; fi');
  const head = join(here.judge, 'head');
  const first = here.verb();
  assert.ok(printed(first, head), first);
  const before = snapshot(here.judge);

  const second = here.verb();

  assert.ok(second.includes(head), second);
  assert.deepEqual(snapshot(here.judge), before);
  const refused = here.events().filter((each) => each.layer === 'L1' && each.event === 'workspace.failed' && each.role === 'reviewer');
  assert.ok(refused.some((each) => JSON.stringify(each).includes(head)), JSON.stringify(refused));
});

/** A judge's script that replaces its `head` with a worktree of its own and writes `sentinel` there, once. */
const REPLACES_HEAD = 'if [ ! -e ../head/sentinel ]; then git worktree remove --force ../head && git worktree add -q --detach ../head && echo "the judge\'s" > ../head/sentinel; fi';

/** Sets the `worktrees.root` of the config in `here`'s target to `root`, as the next verb reads it. */
function rootedAt(here, root) {
  const file = join(here.target, 'rigger.config.mjs');
  const config = JSON.parse(readFileSync(file, 'utf8').replace(/^export default /, '').replace(/;\n$/, ''));
  writeFileSync(file, `export default ${JSON.stringify({ ...config, worktrees: { ...config.worktrees, root } })};\n`);
}

/**
 * Asserts that `said`, the output of a `rigger once` run after `here`'s reviewer replaced its head,
 * names the head at `shown`, that the event record holds a refused make of the reviewer's directory
 * naming it, that the reviewer's directory reads as `before` did, and that git still lists the head.
 */
function refusedHead(here, said, shown, before) {
  assert.ok(said.includes(shown), said);
  const refused = here.events().filter((each) => each.layer === 'L1' && each.event === 'workspace.failed' && each.role === 'reviewer');
  assert.ok(refused.some((each) => JSON.stringify(each).includes(shown)), JSON.stringify(refused));
  assert.deepEqual(snapshot(here.judge), before);
  assert.equal(readFileSync(join(here.judge, 'head', 'sentinel'), 'utf8'), 'the judge\'s\n');
  assert.ok(listed(here.target, join(here.judge, 'head')), worktreeList(here.target));
}

// Host reason: wiring; the real `rigger once` makes a judge's directory through L1 under the root its config names, reading what the event record says L1 made there.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 refuses a judge's directory whose head the judge replaced and its sweep kept, where the root it was kept under and the root it is made under are spelled differently, and where the spelling it was kept under is gone
// proves R-WORK-20
test('rigger once, run again under another spelling of its worktree root after a judge replaced its head, does not make that judge\'s directory, names the head, leaves every file in it as it was, and git still lists it', async (t) => {
  const rows = [
    ['S1, first under the root itself and next under a symbolic link to it', 'itself', 'alias'],
    ['S2, first under a symbolic link to the root and next under the root itself', 'alias', 'itself'],
    ['S3, first under the root itself and next under its path in another case, on a volume that folds case', 'itself', 'upper'],
  ];
  for (const [row, first, next] of rows) {
    await t.test(row, (each) => {
      const here = consumer(each, REPLACES_HEAD);
      const disk = join(here.directory, 'widgets-worktrees');
      mkdirSync(disk);
      symlinkSync(disk, join(here.directory, 'alias'));
      const upper = join(here.directory, 'WIDGETS-worktrees');
      const folds = existsSync(upper) && !readdirSync(here.directory).includes('WIDGETS-worktrees');
      const spelled = { itself: disk, alias: join(here.directory, 'alias'), upper: folds ? upper : undefined };
      if (spelled[next] === undefined) {
        each.skip('this volume does not fold case, so no spelling in another case names the root');
        return;
      }
      rootedAt(here, spelled[first]);
      const said = here.verb();
      assert.ok(printed(said, join(spelled[first], 'judges', 'rigger-40', 'reviewer', 'head')), said);
      writeFileSync(join(here.judge, 'head', 'original-only'), 'only in the kept head\n');
      const before = snapshot(here.judge);
      // The spelling the first invocation kept head under need not outlive it: S2's link goes.
      if (first === 'alias') {
        renameSync(spelled.alias, join(here.directory, 'old-alias'));
        assert.equal(existsSync(spelled.alias), false);
      }

      rootedAt(here, spelled[next]);
      const again = here.verb();

      refusedHead(here, again, join(spelled[next], 'judges', 'rigger-40', 'reviewer', 'head'), before);
    });
  }
});

// Host reason: OS behaviour; a real SIGTERM reaches the real `rigger run`, and L0's exit cleanup ends the dispatch and takes L1's exit steps, before the real `rigger once` makes the judge's directory again.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: on Rigger's exit L1 writes to standard error the judge's directory and the head the judge replaced, one line to each, a newline and a tab in the name escaped, and the next make of that directory refuses that head
// proves R-WORK-20
test('rigger once, run after rigger run was ended by SIGTERM while a judge that replaced its head ran, does not make that judge\'s directory, names the head, leaves the sentinel the judge wrote there as it was, and git still lists it', async (t) => {
  // A module preloaded into `rigger run` alone moves an unrelated leftover beside head out of the
  // judge's directory: in row "listing", as the listing before the dispatch reads the directory's
  // entries and finds it there, which fails that listing; in row "exit", which the test starts by
  // writing the leftover just before it sends SIGTERM, at the first read of a path in the judge's
  // directory while the leftover is there. It watches the file system alone: it adds no listener,
  // wraps nothing on the process and reads no stack, so it holds whatever L0 names its listener and
  // whatever other listeners the process holds, whenever they were added.
  const preload = join(temporaryDirectory('rigger-disappearing-', { context: t }), 'disappearing.mjs');
  writeFileSync(preload, [
    "import fs from 'node:fs';",
    "import { syncBuiltinESMExports } from 'node:module';",
    "import { join } from 'node:path';",
    'const mode = process.env.RIGGER_TEST_DISAPPEAR;',
    "if (process.argv[2] === 'run' && (mode === 'listing' || mode === 'exit')) {",
    "  const judge = join(process.cwd(), '../widgets-worktrees/judges/rigger-40/reviewer');",
    '  const real = { exists: fs.existsSync, rename: fs.renameSync };',
    '  let fired = false;',
    "  const directoryOf = (at) => { const path = String(at); return path === judge || path.startsWith(`${judge}/`) ? judge : undefined; };",
    "  const move = (directory) => { fired = true; real.rename(`${directory}/disappearing-leftover`, `${directory}/../moved-leftover`); };",
    "  const reading = (at) => { const directory = directoryOf(at); if (mode === 'exit' && !fired && directory !== undefined && String(at) !== directory && real.exists(`${directory}/disappearing-leftover`)) move(directory); };",
    "  for (const name of ['lstatSync', 'statSync', 'readFileSync', 'existsSync', 'accessSync', 'opendirSync']) {",
    '    const original = fs[name];',
    '    fs[name] = function (at, ...rest) { reading(at); return original.call(this, at, ...rest); };',
    '  }',
    '  const realpath = fs.realpathSync;',
    '  const native = realpath.native;',
    '  fs.realpathSync = Object.assign(function (at, ...rest) { reading(at); return realpath.call(this, at, ...rest); }, { native: (at, ...rest) => { reading(at); return native(at, ...rest); } });',
    '  const readdir = fs.readdirSync;',
    '  fs.readdirSync = function (at, ...rest) {',
    '    reading(at);',
    '    const names = readdir.call(this, at, ...rest);',
    "    const listed = names.some((entry) => (typeof entry === 'string' ? entry : entry.name) === 'disappearing-leftover');",
    "    if (mode === 'listing' && !fired && listed && directoryOf(at) === String(at)) move(String(at));",
    '    return names;',
    '  };',
    '  syncBuiltinESMExports();',
    '}',
  ].join('\n'));
  for (const row of ['listing', 'exit']) {
    await t.test(row, async (each) => {
      const saved = { NODE_OPTIONS: process.env.NODE_OPTIONS, RIGGER_TEST_DISAPPEAR: process.env.RIGGER_TEST_DISAPPEAR };
      process.env.NODE_OPTIONS = [saved.NODE_OPTIONS, `--import=${preload}`].filter(Boolean).join(' ');
      process.env.RIGGER_TEST_DISAPPEAR = row;
      // Only the first dispatch holds until SIGTERM; any later one, which the next make should have
      // refused, ends at once, so the refusal's assertions report it rather than wait on it. It takes
      // the one hold before it writes the sentinel the test waits for, so once the test may send
      // SIGTERM no later dispatch can hold, wherever the first is interrupted.
      const held = join(temporaryDirectory('rigger-held-', { context: each }), 'held');
      let here;
      try {
        // In row "listing", the leftover is there before the judge's dispatch is listed.
        here = consumer(each, `first=; if [ ! -e '${held}' ]; then : > '${held}' && first=1; fi; ${REPLACES_HEAD}; if [ -n "$first" ]; then exec /usr/bin/tail -f /dev/null; fi`, row === 'listing' ? "echo unrelated > ../disappearing-leftover" : undefined);
      } finally {
        for (const [name, value] of Object.entries(saved)) {
          if (value === undefined) delete process.env[name];
          else process.env[name] = value;
        }
      }
      const sentinel = join(here.judge, 'head', 'sentinel');
      const run = here.running();
      const written = () => existsSync(sentinel) && readFileSync(sentinel, 'utf8') === 'the judge\'s\n';
      await until(() => written() || run.child.exitCode !== null || run.child.signalCode !== null, { signal: each.signal });
      assert.ok(written(), `rigger run ended before its judge wrote the sentinel: ${run.output.text}`);
      if (row === 'exit') {
        writeFileSync(join(here.judge, 'disappearing-leftover'), 'unrelated\n');
        assert.equal(existsSync(join(dirname(here.judge), 'moved-leftover')), false, 'the leftover moved before SIGTERM was sent');
      }

      run.child.kill('SIGTERM');
      const { signal, code } = await run.closed;
      assert.ok(signal === 'SIGTERM' || code !== 0, `rigger run ended with ${code} ${signal}`);
      assert.ok(printed(run.output.text, join(here.judge, 'head'), 'run'), run.output.text);
      assert.equal(existsSync(join(here.judge, 'disappearing-leftover')), false, `the unrelated leftover did not disappear during the ${row}`);
      assert.equal(readFileSync(join(dirname(here.judge), 'moved-leftover'), 'utf8'), 'unrelated\n');
      const before = snapshot(here.judge);

      const again = here.verb();

      refusedHead(here, again, join(here.judge, 'head'), before);
    });
  }
});

/**
 * Runs `rigger run` in a consumer's world whose reviewer first takes the one hold, then runs
 * `script`, then writes `ready` beside its trees and holds, and ends the run with SIGKILL, which runs
 * none of Rigger's exit steps, once `ready` is there. Any later dispatch takes no hold, writes
 * `again` and ends at once, so a make that should have been refused is reported, not waited on.
 * Answers the world, and `again`'s path, having checked that the record holds no end of the dispatch.
 */
async function killedMidJudge(t, script) {
  const marks = temporaryDirectory('rigger-sigkill-', { context: t });
  const [held, ready, again] = ['held', 'ready', 'again'].map((name) => join(marks, name));
  const here = consumer(t, `if [ -e '${held}' ]; then : > '${again}'; exit 0; fi; : > '${held}'; ${script}; : > '${ready}'; exec /usr/bin/tail -f /dev/null`);
  const run = here.running();
  await until(() => existsSync(ready) || run.child.exitCode !== null || run.child.signalCode !== null, { signal: t.signal });
  assert.ok(existsSync(ready), `rigger run ended before its judge was ready: ${run.output.text}`);

  run.child.kill('SIGKILL');
  const { signal } = await run.closed;

  assert.equal(signal, 'SIGKILL');
  assert.deepEqual(here.events().filter(({ layer, event }) => layer === 'L1' && event === 'dispatch.end'), [], 'the killed run recorded an end');
  return { here, again };
}

// Host reason: OS behaviour; a real SIGKILL ends the real `rigger run` while a real judge it dispatched runs, so no exit step runs, before the real `rigger once` makes the judge's directory again.
// Ordinary decision counterpart: test/judge-made-trees.test.mjs :: a judge's directory L1 made is made again while its trees are the ones it recorded, and refused, naming head and changing nothing there, once the status-change time of head's .git file alone differs
// proves R-WORK-20, R-WORK-67
test('rigger once, run after rigger run was ended by SIGKILL while a judge that replaced its head ran, does not make that judge\'s directory, names the head, leaves the sentinel the judge wrote there as it was, and git still lists it', async (t) => {
  const { here, again } = await killedMidJudge(t, 'git worktree move ../head ../../moved-head && git worktree add -q --detach ../head && echo "the judge\'s" > ../head/sentinel');
  const before = snapshot(here.judge);

  const said = here.verb();

  refusedHead(here, said, join(here.judge, 'head'), before);
  assert.equal(existsSync(again), false, 'the judge was dispatched again');
});

// Host reason: OS behaviour; on macOS with APFS, git removes and adds a worktree at one path on the real file system while the real `rigger run` runs, and a real SIGKILL ends that run.
// Ordinary decision counterpart: test/judge-made-trees.test.mjs :: a judge's directory L1 made is made again while its trees are the ones it recorded, and refused, naming head and changing nothing there, once the status-change time of head's .git file alone differs
// proves R-WORK-20, R-WORK-67
test('rigger once, run after rigger run was ended by SIGKILL while a judge that removed its head and added it again at the same path ran, does not make that judge\'s directory, names the head, and leaves the sentinel the judge wrote there as it was', { skip: process.platform === 'darwin' ? false : 'the card proves this on macOS with APFS alone' }, async (t) => {
  const { here, again } = await killedMidJudge(t, 'git worktree remove ../head && git worktree add -q --detach ../head && echo "the judge\'s" > ../head/sentinel');
  const before = snapshot(here.judge);

  const said = here.verb();

  refusedHead(here, said, join(here.judge, 'head'), before);
  assert.equal(existsSync(again), false, 'the judge was dispatched again');
});

// Host reason: OS behaviour; a real SIGKILL ends the real `rigger run` while a real judge it dispatched runs, before the real `rigger once` ends that judge, makes its directory again and dispatches it.
// Ordinary decision counterpart: test/judge-made-trees.test.mjs :: a judge's directory L1 made is made again while its trees are the ones it recorded, and refused, naming head and changing nothing there, once the status-change time of head's .git file alone differs
// proves R-WORK-20
test('rigger once, run after rigger run was ended by SIGKILL while a judge that left its head in place ran, makes that judge\'s directory again and dispatches the judge', async (t) => {
  const { here, again } = await killedMidJudge(t, ': left in place');

  const said = here.verb();

  assert.ok(existsSync(again), said);
  const made = here.events().filter(({ layer, event, identities }) => layer === 'L1' && event === 'workspace.made' && identities !== undefined);
  assert.equal(made.length, 2, said);
});

/**
 * Card 42's reviewer's directory, made by L1 with real git through a symbolic link to `here`'s
 * worktree root, whose head the judge's dispatch replaced with a detached worktree of its own that
 * git lists, writing `sentinel` there, and whose sweep, through the link, kept and named that head
 * while its read of the head's real path failed as the file system answers it. Asserts those
 * premises: the read failed, the entry the dispatch's end holds for the head has no real path, and
 * its device and inode are the head's. Answers the link, the directory's place under the root, its
 * path through the root itself, and the device and inode of the head and of the administrative
 * directory `git rev-parse --absolute-git-dir` names in it, read when asked.
 */
async function keptUnderLinkOnHost(here) {
  mkdirSync(here.root, { recursive: true });
  const alias = `${here.root}-alias`;
  symlinkSync(here.root, alias);
  const made = await here.make('reviewer', { root: alias });
  const unread = realPathUnread(made.head, alias);
  try {
    await here.judge(made, REPLACES_HEAD, { id: 'd-kept' });
  } finally {
    unread.restore();
  }
  assert.equal(here.end('d-kept')?.exit, 0, JSON.stringify(here.end('d-kept')));
  const kept = named(here, 'd-kept', made.head);
  const held = lstatSync(made.head, { bigint: true });
  assert.ok(unread.failed.includes('ENOENT'), `the read of the head's real path did not fail: ${unread.failed}`);
  assert.equal(kept !== undefined && !('real' in kept), true, JSON.stringify(here.end('d-kept')));
  assert.equal(kept.identity, `${held.dev}:${held.ino}`);
  const under = join('judges', 'rigger-42', 'reviewer');
  const path = join(here.root, under);
  const head = join(path, 'head');
  const registration = () => [head, gitIn(head, 'rev-parse', '--absolute-git-dir').trim()].map((at) => {
    const each = lstatSync(at, { bigint: true });
    return `${each.dev}:${each.ino}`;
  });
  return { alias, under, path, registration };
}

/**
 * Asserts that `failure` is the next make's refusal of `path`, naming its head as spelled there, and
 * that the head reads as `before`, its registration as `registered`, and git still lists it.
 */
function keptHeadSurvives(here, failure, { path, registration }, before, registered) {
  assert.equal(failure?.code, WORKSPACE_REFUSED, String(failure));
  assert.ok(namesPath(failure.message, join(path, 'head')), failure.message);
  assert.deepEqual(snapshot(path), before);
  assert.equal(readFileSync(join(path, 'head', 'sentinel'), 'utf8'), 'the judge\'s\n');
  assert.deepEqual(registration(), registered);
  assert.ok(listed(here.repository, join(path, 'head')), worktreeList(here.repository));
}

// Host reason: wiring; L1 makes a judge's directory and sweeps it with real git, and real git registers the worktree the judge adds, whose registration the next make must leave.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: P1: L1 refuses a judge's directory whose head the judge replaced and its sweep kept under a symbolic link to the root without reading its real path, where the link now names another directory holding a head of its own, naming head, and changes nothing there or in the other directory
// proves R-WORK-20, R-WORK-67
test('P1: a head the judge replaced with a worktree of its own, kept under a symbolic link to the root without its real path, refuses the next make once the link names another directory holding a head of its own, and its files, its registration and that other directory are as they were', async (t) => {
  const here = world(t);
  const kept = await keptUnderLinkOnHost(here);
  const other = join(here.directory, 'elsewhere');
  mkdirSync(join(other, kept.under, 'head'), { recursive: true });
  writeFileSync(join(other, kept.under, 'head', 'other-only'), 'another directory\'s\n');
  rmSync(kept.alias);
  symlinkSync(other, kept.alias);
  assert.equal(realpathSync.native(join(kept.alias, kept.under, 'head')), realpathSync.native(join(other, kept.under, 'head')));
  const elsewhere = snapshot(other);
  const before = snapshot(kept.path);
  const registered = kept.registration();

  const failure = await here.make().then(() => undefined, (refused) => refused);

  keptHeadSurvives(here, failure, kept, before, registered);
  assert.deepEqual(snapshot(other), elsewhere);
});

// Host reason: wiring; L1 makes a judge's directory and sweeps it with real git, and real git registers the worktree the judge adds, whose registration the next make must leave.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: P2: L1 refuses a judge's directory whose head the judge replaced and its sweep kept under a symbolic link to the root without reading its real path, where the link is there when the next make is called and goes from inside its call to the adapter's listing, naming head, and changes nothing there
// proves R-WORK-20, R-WORK-67
test('P2: a head the judge replaced with a worktree of its own, kept under a symbolic link to the root without its real path, refuses the next make where the link goes while that make asks git to list the worktrees, and its files and its registration are as they were', async (t) => {
  const here = world(t);
  const kept = await keptUnderLinkOnHost(here);
  const before = snapshot(kept.path);
  const registered = kept.registration();
  let gone = false;
  // L0's adapter, whose listing first moves the link away, once.
  const worktrees = (options) => {
    const adapter = workspaces(options);
    const listing = adapter.listing.bind(adapter);
    return Object.assign(adapter, {
      listing: async () => {
        if (!gone) {
          renameSync(kept.alias, `${kept.alias}-gone`);
          gone = true;
        }
        return listing();
      },
    });
  };
  assert.ok(existsSync(join(kept.alias, kept.under, 'head')), 'the link is not there when the next make is called');

  const failure = await here.make('reviewer', { worktrees }).then(() => undefined, (refused) => refused);

  assert.equal(gone && !existsSync(kept.alias), true, 'the link did not go while the next make ran');
  keptHeadSurvives(here, failure, kept, before, registered);
});

// Host reason: wiring; L1 makes a judge's directory with real git, reading the event record its host's dispatches wrote, and dispatches the judge through that host.
// Ordinary decision counterpart: test/judge-leftovers-sweep.test.mjs :: L1 replaces the head it made itself, though the record names a head it kept for that judge earlier at another device and inode
// proves R-WORK-20
test('a head L1 made, which no judge replaced, is replaced by the next make, and the judge is dispatched, though the record names a head L1 kept for that judge earlier at another device and inode', async (t) => {
  const here = world(t);
  const first = await here.make();
  await here.judge(first, 'git worktree remove --force ../head && git worktree add -q --detach ../head && echo keep > ../head/judge-only.txt', { id: 'd-replaced' });
  // The judge's directory, the kept head in it, moves aside and stays there, so no head made later
  // takes the kept one's inode; L1 then makes the directory again where nothing is.
  const aside = join(here.directory, 'moved-aside');
  renameSync(first.path, aside);
  const identity = (at) => {
    const held = lstatSync(at, { bigint: true });
    return `${held.dev}:${held.ino}`;
  };
  const earlier = identity(join(aside, 'head'));
  const second = await here.make();
  const keptEarlier = here.events().filter(({ layer, event }) => layer === 'L1' && event === 'dispatch.end')
    .flatMap(({ judgeLeft }) => judgeLeft ?? []).filter(({ path, role }) => path === second.head && role === 'reviewer');
  assert.deepEqual(keptEarlier.map((entry) => entry.identity), [earlier]);
  const replaced = identity(second.head);
  assert.notEqual(earlier, replaced);
  // Held open across the make, the head it replaces keeps its inode, which no head made later can take.
  const open = openSync(second.head, 'r');
  t.after(() => closeSync(open));

  const third = await here.make();
  // The head the make left is a new worktree, detached at the head it was asked for, at neither inode before it.
  assert.ok(existsSync(third.head), 'the make left no head');
  assert.notEqual(identity(third.head), replaced);
  assert.notEqual(identity(third.head), earlier);
  assert.equal(gitIn(third.head, 'rev-parse', '--show-toplevel').trim(), realpathSync.native(third.head));
  assert.equal(gitIn(third.head, 'rev-parse', 'HEAD').trim(), here.head);
  assert.equal(gitIn(third.head, 'rev-parse', '--abbrev-ref', 'HEAD').trim(), 'HEAD');
  assert.ok(listed(here.repository, third.head), 'git does not list the head the make left');
  await here.judge(third, 'true', { id: 'd-next' });

  const makes = here.events().filter(({ layer, event, role }) => layer === 'L1' && ['workspace.removed', 'workspace.made'].includes(event) && role === 'reviewer').map(({ event }) => event);
  assert.deepEqual(makes, ['workspace.made', 'workspace.made', 'workspace.removed', 'workspace.made']);
  const start = here.events().find((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.dispatch === 'd-next');
  assert.equal(start?.workspace, second.path, JSON.stringify(start));
  assert.equal(here.end('d-next')?.exit, 0);
});

// Host reason: wiring; the real `rigger once` dispatches a spawned stand-in judge whose own git makes a repository and a worktree under the scratch directory L1 made for it.
// Ordinary decision counterpart: test/scratch-directory.test.mjs :: a removal takes each leftover the table removes: files, a verdict, links and never their targets, repositories, and worktrees with their registration and not their branch
// proves R-WORK-78
test('a git repository and a worktree of the repository a judge\'s dispatch makes in its scratch directory are gone once rigger once ends that dispatch, the worktree registered no more and its branch kept', (t) => {
  const here = consumer(t, [
    'set -e',
    'main=$PWD',
    'cd ../../../../scratch/rigger-40/*',
    'git init -q own',
    'git -C "$main" worktree add -q -b judged "$PWD/tree"',
    'git -C "$main" worktree list --porcelain > ../../../../listed',
    'ls -A > ../../../../held',
    'pwd -P > ../../../../at',
  ].join('\n'));

  const said = here.verb();

  const read = (name) => readFileSync(join(here.directory, name), 'utf8').trim();
  const path = read('at');
  assert.ok(['own', 'tree'].every((name) => read('held').split('\n').includes(name)), `the judge's session made neither: ${read('held')}`);
  assert.ok(read('listed').split('\n').includes(`worktree ${path}/tree`), read('listed'));
  assert.equal(existsSync(path), false, said);
  assert.equal(worktreeList(here.target).includes(path), false, worktreeList(here.target));
  assert.equal(gitIn(here.target, 'rev-parse', 'refs/heads/judged').trim(), gitIn(here.target, 'rev-parse', 'HEAD').trim());
  assert.deepEqual(here.events().filter((each) => each.event === 'workspace.removed').map(({ role, path: at }) => ({ role, path: at })), [{ role: 'reviewer', path }]);
  assert.equal(here.events().some((each) => each.event === 'workspace.left'), false, said);
});

// Host reason: OS behaviour; only a real mount puts a second file system under a directory L1 removes.
// Ordinary decision counterpart: test/scratch-directory.test.mjs :: a check the file system or git gives no answer to retains the directory whole and names it
// proves R-WORK-78
test('a volume mounted inside a dispatch\'s scratch directory, or at its path, keeps the directory whole, and every file on the volume, as the dispatch ends and as the card\'s directories are removed', { skip: process.platform === 'darwin' ? false : 'hdiutil makes and mounts the volume on macOS alone' }, async (t) => {
  for (const [name, within, late] of [['inside', ['volume']], ['at the path', []], ['inside, once git was asked about a repository there', ['volume'], true]]) {
    const directory = realpathSync.native(temporaryDirectory('rigger-mounted-', { context: t }));
    const repository = repositoryAt(join(directory, 'repository'), { README: 'fixture\n' });
    const state = join(directory, '.rigger');
    const recording = openSink({ directory: state, run: 'r-mounted', now: () => 0 });
    let answered = () => {};
    const sink = { ...recording, emitter: (context) => ({ emit: (event, fields) => { recording.emitter(context).emit(event, fields); if (fields.operation === 'rev-parse') answered(); } }) };
    const held = { host: realHost, card: 12, role: 'reviewer', dispatch: 'd-0a1b2c3d-4e5f', repository, sink };
    const path = await makeScratch({ ...held, base: join(directory, 'worktrees', 'scratch', 'rigger-12') });
    const beside = join(path, 'beside.txt');
    writeFileSync(beside, 'the session\'s\n');
    const volume = join(path, ...within);
    mkdirSync(volume, { recursive: true });
    const image = join(directory, 'image.dmg');
    execFileSync('/usr/bin/hdiutil', ['create', '-quiet', '-size', '2m', '-fs', 'HFS+', '-volname', 'fixture', image]);
    let mounted = false;
    const mount = () => {
      answered = () => {};
      execFileSync('/usr/bin/hdiutil', ['attach', '-quiet', '-nobrowse', '-mountpoint', volume, image]);
      mounted = true;
      assert.notEqual(lstatSync(volume).dev, lstatSync(directory).dev, `${name}: nothing was mounted`);
      writeFileSync(join(volume, 'kept.txt'), 'on the volume\n');
    };
    const detach = () => { if (mounted) execFileSync('/usr/bin/hdiutil', ['detach', '-quiet', '-force', volume]); mounted = false; };
    t.after(detach);
    if (late) { repositoryAt(join(path, 'own'), { a: 'a\n' }); answered = mount; } else mount();

    const { left } = await removeScratch({ ...held, state, path, escalated: false, record: () => readEvents(state) });

    assert.equal(mounted, true, `${name}: the volume was never mounted`);
    assert.equal(existsSync(join(volume, 'kept.txt')), true, `${name}: the file on the volume is gone`);
    assert.deepEqual(left.map((each) => [each.path, each.card, each.role]), [[path, 12, 'reviewer']], `${name}: ${JSON.stringify(left)}`);
    assert.ok(left[0].reason.includes(volume), `${name}: ${left[0].reason}`);

    const failure = await removeCardDirectories({ ...held, root: join(directory, 'worktrees'), topic: 'rigger-{number}', record: () => readEvents(state) }).catch((cause) => cause);
    assert.equal(existsSync(join(volume, 'kept.txt')), true, `${name}: the removal of the card's directories took the file on the volume`);
    // A repository beside the volume refuses the removal by itself, which settles.
    if (late) assert.equal(failure, undefined, `${name}: ${failure}`);
    else assert.ok(failure.errors.some((each) => each.message.includes(volume)), `${name}: ${failure}`);
    assert.ok(readEvents(state).some((each) => each.event === 'workspace.left' && each.path === path && each.reason.includes(late ? join(path, 'own') : volume) && each.row === undefined), name);
    detach();
    assert.equal(readFileSync(beside, 'utf8'), 'the session\'s\n', `${name}: the session's own file is gone`);
  }
});
