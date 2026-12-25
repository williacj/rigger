// ABOUTME: Tests a dispatch's scratch directory in L1: the path each dispatch gets, the event of its
// make, and what its removal takes, keeps and names once the dispatch has ended.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import rigger from '../rigger.config.mjs';
import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { makeScratch, removeCardDirectories, removeScratch } from '../src/execution/workspace.mjs';
import { writeGroups, recordPath } from '../src/execution/groups.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { bareCloneInto, cloneInto, gitIn, lockWorktreeAt, repositoryAt, worktreeAt, worktreeList } from './git-repository.mjs';
import { loopAgent } from './loop-agent.mjs';
import { manualClock } from './loop-clock.mjs';
import { controlledLayout, keeping } from './provider-codex-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { ADDING, workspaces } from '../src/substrate/worktrees.mjs';
import { listingCommandLines } from './process-fixtures.mjs';

/** Two dispatch ids of the form L3 gives, whose first eight hex digits are the same. */
const ID = 'd-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const TWIN = 'd-0a1b2c3d-5e5f-4a6b-8c7d-9e0f1a2b3c4d';

/** A worktree root, a repository beside it, the state directory with a sink on it, and card 12's scratch base. */
function world(t, { refuses = () => false, adds = [] } = {}) {
  const directory = realpathSync.native(temporaryDirectory('rigger-scratch-', { context: t }));
  const root = join(directory, 'worktrees');
  mkdirSync(root);
  const repository = repositoryAt(join(directory, 'repository'), { README: 'fixture\n' });
  const state = join(directory, '.rigger');
  const recording = openSink({ directory: state, run: 'r-scratch', now: () => 0 });
  const sink = { ...recording, emitter: (context) => {
    const emitter = recording.emitter(context);
    return { ...emitter, emit: (event, fields) => {
      if (refuses(event)) throw new Error(`ENOSPC: no space left for ${event}`);
      return emitter.emit(event, fields);
    } };
  } };
  const base = join(root, 'scratch', 'rigger-12');
  const events = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  // Git is real, under L0's deadlines on a clock that never advances.
  const { host, table } = loopAgent(manualClock());
  // L0 reads every process before it removes a lock, and is answered this one and those `adds` names.
  Object.assign(host, { execFile: listingCommandLines(adds).execFile, pid: () => process.pid, uid: () => process.getuid() });
  const make = (dispatch = ID, role = 'reviewer') => makeScratch({ host, base, role, card: 12, dispatch, repository, sink });
  const remove = (path, over = {}) => removeScratch({ host, state, path, card: 12, role: 'reviewer', dispatch: ID, escalated: false, repository, sink, record: events, ...over });
  /** The events of L1's removals, without the envelope, in order. */
  const removals = () => events().filter(({ event }) => ['workspace.left', 'workspace.removed'].includes(event)).map(({ ts, run, layer, ...rest }) => rest);
  return { directory, root, repository, state, sink, host, table, base, events, make, remove, removals };
}

/** Every path under `path`, with each file's bytes and each link's target, so two readings compare whole. */
function contents(path) {
  return readdirSync(path, { withFileTypes: true, recursive: true }).map((each) => {
    const at = join(each.parentPath, each.name);
    return [at, each.isFile() ? readFileSync(at, 'base64') : each.isDirectory() ? 'directory' : 'other'];
  }).sort(([one], [other]) => (one < other ? -1 : 1));
}

// proves R-WORK-45
test('a dispatch\'s scratch directory lies at scratch/<topic>/ and the first eight hex digits of its id, and is empty when Rigger makes it', async (t) => {
  const here = world(t);
  const made = await here.make();
  assert.equal(made, join(here.root, 'scratch', 'rigger-12', '0a1b2c3d'));
  assert.deepEqual(readdirSync(made), []);
});

// proves R-WORK-45
test('given anything already at a dispatch\'s path, Rigger makes the directory with one more digit of the id, passing over the hyphen, and changes nothing in what was there', async (t) => {
  const kinds = {
    'a retained git checkout': (at) => repositoryAt(at, { kept: 'work\n' }),
    'a worktree of the repository': (at, here) => worktreeAt(here.repository, at, 'left-here'),
    'a file': (at) => writeFileSync(at, 'kept\n'),
    'a symbolic link to nothing': (at) => symlinkSync('/nowhere/at/all', at),
    'a directory no one can read': (at) => { mkdirSync(at); chmodSync(at, 0); },
  };
  for (const [what, put] of Object.entries(kinds)) {
    const here = world(t);
    mkdirSync(here.base, { recursive: true });
    const first = join(here.base, '0a1b2c3d');
    put(first, here);
    const reading = () => (what === 'a directory no one can read' ? lstatSync(first).mode : lstatSync(first).isDirectory() ? contents(first) : lstatSync(first).ino);
    const before = reading();
    const registered = worktreeList(here.repository);
    assert.equal(await here.make(), join(here.base, '0a1b2c3d4'), what);
    assert.equal(await here.make(TWIN), join(here.base, '0a1b2c3d5'), `${what}, for another dispatch`);
    assert.deepEqual(reading(), before, what);
    assert.equal(worktreeList(here.repository), registered, what);
  }
});

// proves R-WORK-45
test('given a worktree an earlier dispatch left where the file system will not resolve it, the next dispatch still gets its directory', async (t) => {
  const here = world(t);
  const earlier = await here.make();
  const shut = join(earlier, 'shut');
  mkdirSync(shut);
  worktreeAt(here.repository, join(shut, 'tree'), 'left-here');
  chmodSync(shut, 0);
  assert.deepEqual(readdirSync(await here.make(TWIN)), []);
});

// proves R-WORK-45
test('a git checkout at scratch/<topic>/<role> refuses no dispatch of that role, and is unchanged', async (t) => {
  const here = world(t);
  mkdirSync(here.base, { recursive: true });
  const old = repositoryAt(join(here.base, 'reviewer'), { kept: 'work\n' });
  const before = contents(old);
  assert.deepEqual(readdirSync(await here.make()), []);
  assert.deepEqual(contents(old), before);
});

test('the event of a scratch directory\'s make holds its role, real path, device and inode, under the whole dispatch id', async (t) => {
  const here = world(t);
  const linked = join(here.directory, 'linked');
  symlinkSync(here.root, linked);
  const made = await makeScratch({ host: here.host, base: join(linked, 'scratch', 'rigger-12'), role: 'architect', card: 12, dispatch: ID, repository: here.repository, sink: here.sink });
  const { dev, ino } = lstatSync(made, { bigint: true });
  const events = here.events().filter(({ event }) => event === 'workspace.made').map(({ layer, card, dispatch, role, path, device, inode }) => ({ layer, card, dispatch, role, path, device, inode }));
  assert.deepEqual(events, [{ layer: 'L1', card: 12, dispatch: ID, role: 'architect', path: join(here.base, '0a1b2c3d'), device: String(dev), inode: String(ino) }]);
});

test('a make that fails once the directory exists, its event refused among them, carries the directory\'s path', async (t) => {
  const here = world(t, { refuses: (event) => event === 'workspace.made' });
  await assert.rejects(here.make(), (failure) => {
    assert.equal(failure.code, 'EVENT_REFUSED');
    assert.equal(failure.scratch, join(here.base, '0a1b2c3d'));
    return true;
  });
  const outside = world(t);
  mkdirSync(join(outside.root, '.git'));
  await assert.rejects(outside.make(), (failure) => {
    assert.equal(failure.code, 'SCRATCH_REFUSED');
    assert.equal(failure.scratch, undefined, 'it names a directory it never made');
    return true;
  });
});

test('for each role the config names, the TMPDIR the Codex adapter sets is 22 bytes longer than the worktree root\'s real path and the topic together', async (t) => {
  for (const role of Object.keys(rigger.roles)) {
    const here = world(t);
    const linked = join(here.directory, 'a-longer-spelling-of-the-root');
    symlinkSync(here.root, linked);
    const scratch = await makeScratch({ host: here.host, base: join(linked, 'scratch', 'rigger-12'), role, card: 12, dispatch: ID, repository: here.repository, sink: here.sink });
    const { agent, directory, host, onPath } = controlledLayout(t);
    onPath({ skills: [] });
    const { env } = await ADAPTERS.codex.invocation({ agent, tier: 'standard', prompt: 'p', directory, scratch, emitter: keeping(), host });
    assert.equal(Buffer.byteLength(env.TMPDIR), Buffer.byteLength(here.root) + Buffer.byteLength('rigger-12') + 22, `${role}: ${env.TMPDIR}`);
  }
});

/** Each row of R-WORK-78 that retains a leftover, by how its "Situation" opens there. */
const ROWS = {
  sign: 'a sign under R-STATE-31 or R-STATE-46',
  escalated: 'a card carrying the escalation label when its dispatch ends',
  untaken: "a git checkout, or a worktree of the repository Rigger works, under the scratch directory, that Rigger does not take as the dispatch's",
  elsewhere: 'a worktree of another repository',
  failed: 'a removal that fails wholly or partway through',
};

/** Asserts that `answer` retained `path` whole under the row `row`, and that the event record says so. */
function retainedAs(here, answer, path, row, message) {
  assert.equal(answer.left.length, 1, `${message}: ${JSON.stringify(answer)}`);
  const [{ reason, ...left }] = answer.left;
  assert.equal(typeof reason, 'string');
  assert.ok(left.row.startsWith(ROWS[row]), `${message}: ${left.row}`);
  assert.deepEqual({ ...left, row: undefined }, { card: 12, role: 'reviewer', path, row: undefined }, message);
  assert.deepEqual(here.removals(), [{ event: 'workspace.left', card: 12, dispatch: ID, role: 'reviewer', path, row: left.row, reason }], message);
}

const branches = (repository) => gitIn(repository, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').trim().split('\n');

/** Each way a worktree can be locked: as an interrupted `git worktree add` leaves it, with another reason, and with none. */
const LOCKS = {
  'as an interrupted add leaves it': (repository, tree) => lockWorktreeAt(repository, tree, ADDING),
  'with another reason': (repository, tree) => lockWorktreeAt(repository, tree, 'mine'),
  'with no reason': (repository, tree) => lockWorktreeAt(repository, tree),
};

// proves R-WORK-78
test('a removal takes each leftover the table removes: files, a verdict, links and never their targets, repositories, and worktrees with their registration and not their branch', async (t) => {
  const kinds = {
    'nothing at all': () => {},
    'what an adapter made, and a file holding a verdict': (at) => { mkdirSync(join(at, 'tmp')); mkdirSync(join(at, 'home')); writeFileSync(join(at, 'verdict.md'), 'sound\n'); },
    'directories without write permission': (at) => { mkdirSync(join(at, 'shut', 'deep'), { recursive: true }); writeFileSync(join(at, 'shut', 'deep', 'file'), ''); chmodSync(join(at, 'shut', 'deep'), 0o500); chmodSync(join(at, 'shut'), 0o500); },
    'a repository with a commit': (at) => repositoryAt(join(at, 'own'), { a: 'a\n' }),
    'a repository at the directory itself': (at) => repositoryAt(at, { a: 'a\n' }),
    'a bare repository': (at, here) => bareCloneInto(here.repository, join(at, 'bare.git')),
    'a repository with a remote': (at, here) => cloneInto(here.repository, join(at, 'cloned')),
    'a worktree of a repository inside': (at) => worktreeAt(repositoryAt(join(at, 'own'), { a: 'a\n' }), join(at, 'own-tree'), 'inner'),
    'a worktree of the repository': (at, here) => worktreeAt(here.repository, join(at, 'deep', 'tree'), 'made-by-session'),
    ...Object.fromEntries(Object.entries(LOCKS).map(([kind, lock]) => [`a worktree of the repository locked ${kind}`,
      (at, here) => { worktreeAt(here.repository, join(at, 'tree'), 'made-by-session'); lock(here.repository, join(at, 'tree')); }])),
    'a worktree of the repository whose .git is gone': (at, here) => { worktreeAt(here.repository, join(at, 'tree'), 'made-by-session'); rmSync(join(at, 'tree', '.git')); },
    'a worktree of the repository already deleted': (at, here) => { worktreeAt(here.repository, join(at, 'tree'), 'made-by-session'); rmSync(join(at, 'tree'), { recursive: true }); },
  };
  for (const [what, put] of Object.entries(kinds)) {
    const here = world(t);
    const outside = join(here.directory, 'outside');
    mkdirSync(outside);
    writeFileSync(join(outside, 'kept'), 'kept\n');
    const registered = worktreeList(here.repository);
    const path = await here.make();
    symlinkSync(outside, join(path, 'link'));
    symlinkSync(join(outside, 'kept'), join(path, 'file-link'));
    put(path, here);
    const held = branches(here.repository);

    assert.deepEqual(await here.remove(path), { left: [], unrecorded: [] }, what);

    assert.equal(lstatSync(path, { throwIfNoEntry: false }), undefined, what);
    assert.equal(readFileSync(join(outside, 'kept'), 'utf8'), 'kept\n', what);
    assert.equal(worktreeList(here.repository), registered, what);
    assert.deepEqual(branches(here.repository), held, what);
    assert.deepEqual(here.removals(), [{ event: 'workspace.removed', card: 12, dispatch: ID, role: 'reviewer', path }], what);
  }
});

// proves R-WORK-78
test('a locked worktree in the scratch directory that a live git worktree add may be making keeps its registration and its lock, and is named', async (t) => {
  for (const [kind, lock] of Object.entries(LOCKS)) {
    const here = world(t, { adds: ['git worktree add --lock tree'] });
    const path = await here.make();
    const tree = worktreeAt(here.repository, join(path, 'tree'), 'made-by-session');
    lock(here.repository, tree);
    const registered = worktreeList(here.repository);

    const { left } = await here.remove(path);

    assert.deepEqual(left.map((each) => [each.path, each.card, each.role]), [[tree, 12, 'reviewer']], `${kind}: ${JSON.stringify(left)}`);
    // git adds a `prunable` line for no locked worktree, so the listing is the same bytes.
    assert.equal(worktreeList(here.repository), registered, kind);
  }
});

// proves R-WORK-78
test('L0 removes a lock of another reason, or of none, only where its caller took the worktree and nothing is at its path', async (t) => {
  for (const kind of ['with another reason', 'with no reason']) {
    const here = world(t);
    const adapter = workspaces({ host: here.host, repository: here.repository, emitter: here.sink.emitter({ layer: 'L0' }) });
    const tree = worktreeAt(here.repository, join(here.directory, 'theirs'), 'theirs');
    LOCKS[kind](here.repository, tree);
    const locked = () => /^locked/m.test(worktreeList(here.repository));

    await assert.rejects(adapter.unlock(tree, { taken: true }), /leaves its lock in place/, `${kind}: it stands`);
    rmSync(tree, { recursive: true });
    await assert.rejects(adapter.unlock(tree), /leaves its lock in place/, `${kind}: nobody took it`);
    assert.equal(locked(), true, kind);
    await adapter.unlock(tree, { taken: true });
    assert.equal(locked(), false, kind);
  }
});

// proves R-WORK-78
test('a checkout whose git directory lies outside the scratch directory, and is no worktree of the repository, is retained whole and named', async (t) => {
  const kinds = {
    'a worktree of another repository': (at, here) => worktreeAt(repositoryAt(join(here.directory, 'other'), { a: 'a\n' }), join(at, 'tree'), 'theirs'),
    'a repository with a separate git directory': (at, here) => { mkdirSync(join(at, 'split')); writeFileSync(join(at, 'split', '.git'), `gitdir: ${join(repositoryAt(join(here.directory, 'apart'), { a: 'a\n' }), '.git')}\n`); },
    'a .git linked to a git directory outside': (at, here) => { mkdirSync(join(at, 'tree')); symlinkSync(join(here.repository, '.git'), join(at, 'tree', '.git')); },
    'a copy of a worktree of the repository': (at, here) => {
      worktreeAt(here.repository, join(here.directory, 'elsewhere'), 'theirs');
      mkdirSync(join(at, 'copy'));
      writeFileSync(join(at, 'copy', '.git'), readFileSync(join(here.directory, 'elsewhere', '.git')));
    },
    'a .git naming no directory there is': (at) => { mkdirSync(join(at, 'tree')); writeFileSync(join(at, 'tree', '.git'), 'gitdir: /nowhere/at/all\n'); },
  };
  for (const [what, put] of Object.entries(kinds)) {
    const here = world(t);
    const path = await here.make();
    writeFileSync(join(path, 'beside'), 'beside\n');
    put(path, here);
    const before = contents(path);
    const registered = worktreeList(here.repository);

    retainedAs(here, await here.remove(path), path, 'elsewhere', what);

    assert.deepEqual(contents(path), before, what);
    assert.equal(worktreeList(here.repository), registered, what);
  }
});

/** Each way L1 cannot show that the directory at a dispatch's path is the one it made for it. */
const UNSHOWN = {
  'a make event that was refused': async (t) => {
    const here = world(t, { refuses: (event) => event === 'workspace.made' });
    const path = await here.make().catch((failure) => failure.scratch);
    return { here, path };
  },
  'a record that cannot be read': async (t) => {
    const here = world(t);
    return { here, path: await here.make(), over: { record: () => { throw new Error('the record is damaged'); } } };
  },
  'a newer make at the path naming another dispatch': async (t) => {
    const here = world(t);
    const path = await here.make();
    const { dev, ino } = lstatSync(path, { bigint: true });
    here.sink.emitter({ layer: 'L1', card: 12, dispatch: TWIN }).emit('workspace.made', { role: 'reviewer', path, device: String(dev), inode: String(ino) });
    return { here, path };
  },
  'another directory put at the path': async (t) => {
    const here = world(t);
    const path = await here.make();
    // Both exist at once, so their inodes differ.
    mkdirSync(join(here.directory, 'theirs'));
    renameSync(path, join(here.directory, 'ours'));
    renameSync(join(here.directory, 'theirs'), path);
    return { here, path };
  },
};

// proves R-WORK-78
test('a git checkout in a directory L1 cannot show it made for the dispatch is retained unchanged and named, and a directory holding none is removed', async (t) => {
  const checkouts = {
    'a repository': (at) => repositoryAt(join(at, 'own'), { a: 'a\n' }),
    'a bare repository': (at, here) => bareCloneInto(here.repository, join(at, 'bare')),
    'a worktree of the repository': (at, here) => worktreeAt(here.repository, join(at, 'tree'), 'made-there'),
    'a worktree of the repository whose .git is gone': (at, here) => { worktreeAt(here.repository, join(at, 'tree'), 'made-there'); rmSync(join(at, 'tree', '.git')); },
  };
  for (const [why, unshown] of Object.entries(UNSHOWN)) {
    for (const [what, put] of Object.entries(checkouts)) {
      const { here, path, over } = await unshown(t);
      put(path, here);
      const before = contents(path);
      const registered = worktreeList(here.repository);
      retainedAs(here, await here.remove(path, over), path, 'untaken', `${what}, ${why}`);
      assert.deepEqual(contents(path), before, `${what}, ${why}`);
      assert.equal(worktreeList(here.repository), registered, `${what}, ${why}`);
    }
    const { here, path, over } = await unshown(t);
    writeFileSync(join(path, 'file'), 'file\n');
    assert.deepEqual((await here.remove(path, over)).left, [], why);
    assert.equal(existsSync(path), false, why);
  }
});

// proves R-WORK-78
test('a link or a file put at the scratch path is removed as itself, and a link put at its parent keeps everything it leads to', async (t) => {
  const here = world(t);
  const target = repositoryAt(join(here.directory, 'theirs'), { a: 'a\n' });
  const before = contents(target);
  const path = await here.make();
  rmSync(path, { recursive: true });
  symlinkSync(target, path);
  assert.deepEqual((await here.remove(path)).left, []);
  assert.equal(lstatSync(path, { throwIfNoEntry: false }), undefined);
  assert.deepEqual(contents(target), before);

  const moved = world(t);
  const made = await moved.make();
  renameSync(moved.base, join(moved.directory, 'moved'));
  symlinkSync(join(moved.directory, 'moved'), moved.base);
  retainedAs(moved, await moved.remove(made), made, 'failed', 'a linked scratch base');
  assert.ok(existsSync(join(moved.directory, 'moved', '0a1b2c3d')));
});

// proves R-WORK-78
test('L1 retains a dispatch\'s scratch directory while its record of process groups holds an unsettled entry or a standing sign for it, or cannot be read, and removes it where every entry is another dispatch\'s', async (t) => {
  const entry = (over) => ({ group: 4242, started: 1, dispatch: ID, card: 12, ...over });
  const unread = [{ kind: 'dispatch', reason: 'the census gave no answer' }];
  const cases = {
    'an unsettled entry of the dispatch': [entry({})],
    'an unsettled entry naming the directory': (path) => [entry({ dispatch: TWIN, scratch: { path } })],
    'a settled entry whose read failed': [entry({ settled: true, unread })],
    'a settled entry whose group could not be read': [entry({ settled: true, unread: [{ kind: 'group', group: 4242, reason: 'no answer' }] })],
    'a settled entry whose process still stands': [entry({ settled: true, unended: [{ pid: 4243, started: 1 }] })],
  };
  for (const [what, entries] of Object.entries(cases)) {
    const here = world(t);
    const path = await here.make();
    repositoryAt(join(path, 'own'), { a: 'a\n' });
    const before = contents(path);
    writeGroups(here.state, typeof entries === 'function' ? entries(path) : entries);
    // The process table answers no read, so no process is shown gone.
    here.host.spawnSync = () => ({ status: 1, stdout: '', stderr: 'no answer' });
    retainedAs(here, await here.remove(path), path, 'sign', what);
    assert.deepEqual(contents(path), before, what);
  }
  const damaged = world(t);
  const path = await damaged.make();
  writeFileSync(recordPath(damaged.state), '{');
  retainedAs(damaged, await damaged.remove(path), path, 'sign', 'an unreadable record');
  assert.ok(existsSync(path));

  const other = world(t);
  const made = await other.make();
  writeGroups(other.state, [entry({ dispatch: TWIN }), entry({ group: 4244, dispatch: TWIN, settled: true, unread })]);
  assert.deepEqual((await other.remove(made)).left, []);
  assert.equal(existsSync(made), false);
});

// proves R-WORK-78
test('a process a failed write left out of the record keeps the directory of its dispatch while it stands, and no other', async (t) => {
  const here = world(t);
  const path = await here.make();
  const twin = await here.make(TWIN);
  mkdirSync(join(here.state, 'groups.json.partial'));
  assert.throws(() => writeGroups(here.state, [{ group: 4242, started: 1, dispatch: ID, card: 12 }], { host: here.host }));
  rmSync(join(here.state, 'groups.json.partial'), { recursive: true });
  const { spawnSync } = here.host;
  here.host.spawnSync = () => ({ status: 1, stdout: '', stderr: 'no answer' });
  assert.deepEqual((await here.remove(twin, { dispatch: TWIN })).left, []);
  const [left] = (await here.remove(path)).left;
  assert.equal(left?.row.startsWith(ROWS.sign), true, `retained as ${JSON.stringify(left)}`);
  assert.ok(existsSync(path));
  here.host.spawnSync = spawnSync;
  // A process table that answers, and lists another process alone, shows the one left out gone.
  here.table.push({ pid: 5151, group: 5151, ppid: 1, state: 'S', name: 'other', command: 'other', started: 'Thu Oct 29 12:00:00 2026' });
  assert.deepEqual((await here.remove(path)).left, []);
});

// proves R-WORK-78
test('a card carrying the escalation label keeps the scratch directory whole', async (t) => {
  const here = world(t);
  const path = await here.make();
  writeFileSync(join(path, 'evidence'), 'evidence\n');
  retainedAs(here, await here.remove(path, { escalated: true }), path, 'escalated', 'escalated');
  assert.equal(readFileSync(join(path, 'evidence'), 'utf8'), 'evidence\n');
});

// proves R-WORK-45, R-WORK-78
test('where a removal fails partway, each path that remains is retained and named, and the next dispatch of the card and role gets an empty directory', async (t) => {
  const here = world(t);
  const path = await here.make();
  writeFileSync(join(path, 'gone'), 'gone\n');
  chmodSync(here.base, 0o500);
  const answer = await here.remove(path);
  chmodSync(here.base, 0o700);
  retainedAs(here, answer, path, 'failed', 'a base that takes no removal');
  assert.deepEqual(readdirSync(path), []);
  writeFileSync(join(path, 'left'), 'left\n');
  const next = await here.make(TWIN);
  assert.notEqual(next, path);
  assert.deepEqual(readdirSync(next), []);
});

// proves R-WORK-78
test('a check the file system or git gives no answer to retains the directory whole and names it', async (t) => {
  const shut = world(t);
  const path = await shut.make();
  mkdirSync(join(path, 'shut'));
  chmodSync(join(path, 'shut'), 0);
  retainedAs(shut, await shut.remove(path), path, 'failed', 'an unreadable directory');
  assert.ok(existsSync(join(path, 'shut')));

  const broken = world(t);
  const made = await broken.make();
  retainedAs(broken, await broken.remove(made, { repository: join(broken.directory, 'no-repository') }), made, 'failed', 'a git that answers nothing');
  assert.ok(existsSync(made));
});

// proves R-WORK-78
test('an event of the removal the sink refuses, L0\'s or L1\'s, is answered as unrecorded, and the directory is still removed', async (t) => {
  for (const refused of ['workspace.removed', 'call.end']) {
    let refusing = false;
    const here = world(t, { refuses: (event) => refusing && event === refused });
    const path = await here.make();
    worktreeAt(here.repository, join(path, 'tree'), 'made-by-session');
    refusing = true;
    const answer = await here.remove(path);
    assert.deepEqual(answer.left, [], refused);
    assert.ok(answer.unrecorded.length > 0, refused);
    for (const { event, card, role, reason } of answer.unrecorded) assert.deepEqual([event, card, role, /ENOSPC/.test(reason)], [refused, 12, 'reviewer', true]);
    assert.equal(existsSync(path), false, refused);
    assert.ok(!worktreeList(here.repository).includes(path), refused);
  }
});

// proves R-WORK-78
test('removing one judge\'s scratch directory changes nothing in another\'s of the same card', async (t) => {
  const here = world(t);
  const path = await here.make();
  const other = await here.make('d-9f8e7d6c-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'architect');
  worktreeAt(here.repository, join(path, 'tree'), 'one');
  worktreeAt(here.repository, join(other, 'tree'), 'two');
  const before = contents(other);
  assert.deepEqual((await here.remove(path)).left, []);
  assert.deepEqual(contents(other), before);
  assert.ok(worktreeList(here.repository).includes(join(other, 'tree')));
});

test('removing a card\'s directories names the role of each scratch directory from the event of its make, an old one\'s from its name, and none where neither gives it', async (t) => {
  const here = world(t);
  const made = await here.make();
  const old = join(here.base, 'architect');
  const unknown = join(here.base, '9f8e7d6c');
  mkdirSync(old);
  mkdirSync(unknown);
  await removeCardDirectories({ host: here.host, root: here.root, topic: 'rigger-{number}', card: 12, repository: here.repository, sink: here.sink, record: here.events });
  const roles = Object.fromEntries(here.removals().map(({ path, role }) => [path, role]));
  assert.deepEqual(roles, { [made]: 'reviewer', [old]: 'architect', [unknown]: undefined, [here.base]: undefined });
});
