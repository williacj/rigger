// ABOUTME: Tests a dispatch's scratch directory in L1: the path each dispatch gets, the event of its
// make, and what its removal takes, keeps and names once the dispatch has ended.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import rigger from '../rigger.config.mjs';
import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { run as runVerb } from '../src/cli/run.mjs';
import { makeScratch, removeCardDirectories, removeScratch } from '../src/execution/workspace.mjs';
import { claimWithAgent, plannedAgent } from './claim-world.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { card } from './verb-consumer.mjs';
import { writeGroups, recordPath } from '../src/execution/groups.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { bareCloneInto, cloneInto, committedAt, detachedWorktreeAt, gitIn, lockWorktreeAt, removeWorktreeAt, repositoryAt, unlockWorktreeAt, worktreeAt, worktreeList } from './git-repository.mjs';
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
      if (refuses(event, fields)) throw new Error(`ENOSPC: no space left for ${event}`);
      return emitter.emit(event, fields);
    } };
  } };
  const base = join(root, 'scratch', 'rigger-12');
  const events = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  // Git is real, under L0's deadlines on a clock that never advances.
  const { host, table } = loopAgent(manualClock());
  // L0 reads every process before it removes a lock, and is answered this one and those `adds` names.
  Object.assign(host, { execFile: listingCommandLines(adds).execFile, pid: () => process.pid, uid: () => process.getuid() });
  const make = (dispatch = ID, role = 'reviewer', from = base) => makeScratch({ host, state, base: from, role, card: 12, dispatch, repository, sink });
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

// proves R-WORK-45, R-WORK-78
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
  for (const role of Object.keys(rigger.roles)) for (const cleared of [false, true]) {
    const here = world(t);
    const linked = join(here.directory, 'a-longer-spelling-of-the-root');
    symlinkSync(here.root, linked);
    // An escalation kept an earlier dispatch's directory, and the card's removal then took it.
    if (cleared) {
      await here.remove(await here.make(TWIN), { dispatch: TWIN, escalated: true });
      await cardRemoved(here);
    }
    const scratch = await makeScratch({ host: here.host, state: here.state, base: join(linked, 'scratch', 'rigger-12'), role, card: 12, dispatch: ID, repository: here.repository, sink: here.sink });
    const { agent, directory, host, onPath } = controlledLayout(t);
    onPath({ skills: [] });
    const { env } = await ADAPTERS.codex.invocation({ agent, tier: 'standard', prompt: 'p', directory, scratch, emitter: keeping(), host });
    assert.equal(Buffer.byteLength(env.TMPDIR), Buffer.byteLength(here.root) + Buffer.byteLength('rigger-12') + 22, `${role}${cleared ? ', once an earlier directory was cleared' : ''}: ${env.TMPDIR}`);
  }
});

/** Each row of R-WORK-78 that retains a leftover, by how its "Situation" opens there. */
const ROWS = {
  sign: 'a sign under R-STATE-31 or R-STATE-58',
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

// proves R-WORK-45, R-WORK-78
test('given a registration older than the make at or under a dispatch\'s path where nothing is, the dispatch gets the next digit, and its removal leaves the registration, its lock and what is staged there', async (t) => {
  const upper = (here) => join(here.base, '0A1B2C3D');
  const cases = {
    ...Object.fromEntries(Object.entries(LOCKS).map(([kind, lock]) => [`locked ${kind}`, { lock }])),
    'not locked': {},
    'deeper in the directory': { at: (here, path) => join(path, 'deep', 'tree'), lock: LOCKS['with another reason'] },
    'in another letter case': { at: upper, lock: LOCKS['with another reason'] },
    'with the root handed through a link': { linked: true, lock: LOCKS['with another reason'] },
  };
  for (const [what, { at = (here, path) => path, lock = () => {}, linked = false }] of Object.entries(cases)) {
    const here = world(t);
    const tree = at(here, join(here.base, '0a1b2c3d'));
    mkdirSync(dirname(tree), { recursive: true });
    detachedWorktreeAt(here.repository, tree, 'HEAD');
    lock(here.repository, tree);
    writeFileSync(join(tree, 'pending'), 'only staged\n');
    gitIn(tree, 'add', 'pending');
    // A person moves the worktree out by hand, so git still lists it at the path nothing is at.
    const aside = join(here.directory, 'aside');
    renameSync(tree, aside);
    rmSync(join(here.base, '0a1b2c3d'), { recursive: true, force: true });
    const registered = worktreeList(here.repository);
    // A disk that tells the two letter cases apart has nothing at the lower-case path.
    const folds = existsSync(here.base.toUpperCase());

    const alias = join(here.directory, 'alias');
    if (linked) symlinkSync(here.root, alias);
    const base = linked ? join(alias, relative(here.root, here.base)) : here.base;

    const path = await here.make(TWIN, 'reviewer', base);
    assert.equal(path, join(base, tree === upper(here) && !folds ? '0a1b2c3d' : '0a1b2c3d5'), what);
    assert.deepEqual(readdirSync(here.base), [relative(base, path)], `${what}: the directory L1 passed over is still there`);
    assert.deepEqual(await here.remove(path, { dispatch: TWIN }), { left: [], unrecorded: [] }, what);

    assert.equal(worktreeList(here.repository), registered, what);
    assert.equal(gitIn(aside, 'show', ':pending'), 'only staged\n', what);
  }
});

// proves R-WORK-45, R-WORK-78
test('given two dispatches whose ids share their first digits, and the first one\'s directory moved away before its removal, the second gets the next digit, and neither removal touches the other\'s', async (t) => {
  for (const linked of [false, true]) {
    const here = world(t);
    const alias = join(here.directory, 'alias');
    symlinkSync(here.root, alias);
    const base = linked ? join(alias, relative(here.root, here.base)) : here.base;
    const first = await here.make(ID, 'reviewer', base);
    renameSync(first, join(here.directory, 'aside'));

    const second = await here.make(TWIN, 'architect', base);
    assert.equal(second, join(base, '0a1b2c3d5'));
    writeFileSync(join(second, 'verdict'), 'sound\n');
    assert.deepEqual(await here.remove(first), { left: [], unrecorded: [] });
    assert.equal(readFileSync(join(second, 'verdict'), 'utf8'), 'sound\n');
    assert.deepEqual(await here.remove(second, { dispatch: TWIN, role: 'architect' }), { left: [], unrecorded: [] });

    const later = 'd-0a1b2c3d-6e5f-4a6b-8c7d-9e0f1a2b3c4d';
    assert.equal(await here.make(later, 'reviewer', base), first, 'the path is free once the first one\'s removal has ended');
  }
});

/** A card's directories removed, as after its merge or for its closed pull request. */
const cardRemoved = (here) => removeCardDirectories({ host: here.host, root: here.root, topic: 'rigger-{number}', card: 12, repository: here.repository, sink: here.sink, record: here.events });

/** The record's one entry, naming `path` as dispatch `ID`'s scratch directory. */
const recordedAs = (here, path, over) => writeGroups(here.state, [{ group: 4242, started: 1, dispatch: ID, card: 12, scratch: { path }, ...over }]);
const UNREAD = [{ kind: 'dispatch', reason: 'the census gave no answer' }];

/**
 * The life of a scratch directory's name: each way the directory comes to be gone, given its path,
 * and at each step whether the name is free for the next dispatch whose id has the same digits.
 */
const GONE = {
  'its own removal, whole': [
    [(here, path) => here.remove(path), true],
  ],
  'another process, while its dispatch runs, and then its own removal': [
    [(here, path) => renameSync(path, join(here.directory, 'aside')), false],
    [(here, path) => here.remove(path), true],
  ],
  'the card\'s removal, while its dispatch runs, and then its own removal': [
    [cardRemoved, false],
    [(here, path) => here.remove(path), true],
  ],
  'its own removal, partway, and then the card\'s': [
    [async (here, path) => { chmodSync(here.base, 0o500); const { left } = await here.remove(path); chmodSync(here.base, 0o700); assert.equal(left.length, 1); }, false],
    [cardRemoved, true],
  ],
  'a person, once the escalation label kept it': [
    [(here, path) => here.remove(path, { escalated: true }), false],
    [(here, path) => rmSync(path, { recursive: true }), true],
  ],
  'the card\'s removal, once the escalation label kept it': [
    [(here, path) => here.remove(path, { escalated: true }), false],
    [cardRemoved, true],
  ],
  'a person, once a checkout from elsewhere kept it': [
    [async (here, path) => { worktreeAt(repositoryAt(join(here.directory, 'theirs'), { a: 'a\n' }), join(path, 'tree'), 'theirs'); assert.equal((await here.remove(path)).left.length, 1); }, false],
    [cardRemoved, false],
    [(here, path) => rmSync(path, { recursive: true }), true],
  ],
  'the card\'s removal, once an unsettled entry kept it': [
    [async (here, path) => { recordedAs(here, path); assert.equal((await here.remove(path)).left.length, 1); }, false],
    [cardRemoved, false],
    [(here) => writeGroups(here.state, []), true],
  ],
  'the card\'s removal, once a sign kept it': [
    [async (here, path) => { recordedAs(here, path, { settled: true, unread: UNREAD }); assert.equal((await here.remove(path)).left.length, 1); }, false],
    [cardRemoved, false],
    [(here) => writeGroups(here.state, []), true],
  ],
  'the card\'s removal, once a sign naming its dispatch alone kept it': [
    [async (here, path) => { recordedAs(here, path, { scratch: undefined, settled: true, unread: UNREAD }); assert.equal((await here.remove(path)).left.length, 1); }, false],
    [cardRemoved, false],
    [(here) => writeGroups(here.state, []), true],
  ],
  'the card\'s removal, once a record nothing can read kept it': [
    [async (here, path) => { mkdirSync(here.state, { recursive: true }); writeFileSync(recordPath(here.state), '{'); assert.equal((await here.remove(path)).left.length, 1); }, false],
    [cardRemoved, false],
    [(here) => writeFileSync(recordPath(here.state), '[]'), true],
  ],
  'its own removal, git still listing a worktree there': [
    [async (here, path) => {
      const tree = detachedWorktreeAt(here.repository, join(path, 'tree'), 'HEAD');
      renameSync(tree, join(here.directory, 'aside'));
      LOCKS['with another reason'](here.repository, tree);
      await here.remove(path);
      assert.equal(existsSync(path), false);
      assert.ok(worktreeList(here.repository).includes(tree), 'git lists it no more');
    }, false],
    [(here, path) => { unlockWorktreeAt(here.repository, join(path, 'tree')); removeWorktreeAt(here.repository, join(path, 'tree')); }, true],
  ],
  'its own removal, once its scratch base was moved behind a link and back': [
    [async (here, path) => {
      const moved = join(here.directory, 'moved');
      renameSync(here.base, moved);
      symlinkSync(moved, here.base);
      assert.equal((await here.remove(path)).left.length, 1);
      rmSync(here.base);
      renameSync(moved, here.base);
    }, false],
    [cardRemoved, true],
  ],
};

// The break: a name is held for as long as Rigger runs, or is free while what ran there may still use it.
// proves R-WORK-45, R-WORK-78
test('a scratch directory\'s name goes to no other dispatch while its own, a process, a sign or a registration can still use the path, and goes to the next one as soon as none can and nothing is there, however the directory went', async (t) => {
  for (const [how, steps] of Object.entries(GONE)) for (const linked of [false, true]) {
    const here = world(t);
    const alias = join(here.directory, 'alias');
    symlinkSync(here.root, alias);
    const base = linked ? join(alias, relative(here.root, here.base)) : here.base;
    const path = join(here.base, '0a1b2c3d');
    assert.equal(await here.make(ID, 'reviewer', base), join(base, '0a1b2c3d'));
    for (const [at, [step, free]] of steps.entries()) {
      await step(here, path);
      const row = `${how}, step ${at + 1}${linked ? ', the root handed through a link' : ''}`;
      const next = await here.make(TWIN, 'architect', base);
      assert.equal(relative(base, next) === '0a1b2c3d', free, `${row}: ${next}`);
      assert.deepEqual(readdirSync(next), [], row);
      const { left } = await here.remove(next, { dispatch: TWIN, role: 'architect' });
      // A record nothing can read keeps every directory, so this one goes by hand.
      if (left.length > 0) rmSync(next, { recursive: true });
    }
  }
});

// proves R-WORK-45
test('once Rigger starts again, a name is free where nothing is at the path and L1\'s record names nothing there, and otherwise goes to no other dispatch', async (t) => {
  // A path no make of this process took stands for one an earlier Rigger made.
  const cases = {
    'the directory is gone and nothing is recorded': [() => {}, true],
    'the directory is there': [(here, path) => mkdirSync(path, { recursive: true }), false],
    'an unsettled entry names the path': [(here, path) => recordedAs(here, path), false],
    'a standing sign names the path': [(here, path) => recordedAs(here, path, { settled: true, unread: UNREAD }), false],
    'an entry names another path': [(here) => recordedAs(here, join(here.base, '9f8e7d6c')), true],
  };
  for (const [what, [before, free]] of Object.entries(cases)) {
    const here = world(t);
    before(here, join(here.base, '0a1b2c3d'));
    assert.equal(relative(here.base, await here.make(TWIN)), free ? '0a1b2c3d' : '0a1b2c3d5', what);
  }
});

// proves R-WORK-45
test('given a registration at each path a dispatch\'s id names, no scratch directory is made, and the failure names the last', async (t) => {
  const here = world(t);
  const short = 'd-0a1b2c3d';
  const tree = detachedWorktreeAt(here.repository, join(here.base, '0a1b2c3d'), 'HEAD');
  renameSync(tree, join(here.directory, 'aside'));
  await assert.rejects(here.make(short), (failure) => failure.message.includes(tree) && failure.scratch === undefined);
  assert.deepEqual(readdirSync(here.base), []);
});

// proves R-WORK-78
test('a worktree of the repository in the scratch directory whose .git names another worktree of it is removed with its own registration, and the other keeps its files, its registration, its lock and its commit', async (t) => {
  const here = world(t);
  const path = await here.make();
  const other = detachedWorktreeAt(here.repository, join(here.directory, 'other'), gitIn(here.repository, 'rev-parse', 'HEAD').trim());
  const commit = committedAt(other);
  writeFileSync(join(other, 'uncommitted'), 'uncommitted\n');
  LOCKS['with another reason'](here.repository, other);
  const [before, registered, status] = [contents(other), worktreeList(here.repository), gitIn(other, 'status', '--porcelain')];
  const tree = worktreeAt(here.repository, join(path, 'tree'), 'made-by-session');
  writeFileSync(join(tree, '.git'), readFileSync(join(other, '.git')));

  assert.deepEqual(await here.remove(path), { left: [], unrecorded: [] });

  assert.equal(existsSync(path), false);
  assert.deepEqual(contents(other), before);
  assert.equal(worktreeList(here.repository), registered);
  assert.equal(gitIn(other, 'rev-parse', 'HEAD').trim(), commit);
  assert.equal(gitIn(other, 'status', '--porcelain'), status);
  assert.ok(branches(here.repository).includes('made-by-session'));
});

/** Each place a checkout's `core.worktree` can say its working tree is, given the checkout, the scratch directory `at` and an `outside` directory. */
const TREES = {
  'its own root': (tree) => tree,
  'the directory above it': (tree) => join(tree, '..'),
  'another directory inside': (tree, at) => { mkdirSync(join(at, 'other-tree')); return join(at, 'other-tree'); },
  'a directory outside': (tree, at, outside) => outside,
  'a directory outside that uses its git directory': (tree, at, outside) => { writeFileSync(join(outside, '.git'), `gitdir: ${join(tree, '.git')}\n`); return outside; },
  'one that does not exist': (tree) => join(tree, 'nowhere', 'at', 'all'),
};

/** Each way a checkout says so that git heeds: the repository's config, and a worktree's own. Git 2.54.0 heeds no `core.worktree` of an included file. */
const SAYS = {
  'its config': (tree, value) => gitIn(tree, 'config', 'core.worktree', value),
  'its worktree config': (tree, value) => { gitIn(tree, 'config', 'extensions.worktreeConfig', 'true'); gitIn(tree, 'config', '--worktree', 'core.worktree', value); },
};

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
    ...Object.fromEntries(Object.entries(SAYS).flatMap(([how, says]) => Object.entries(TREES).map(([where, tree]) => [`a repository whose tree is ${where}, by ${how}`,
      (at, here, outside) => { const own = repositoryAt(join(at, 'own'), { a: 'a\n' }); says(own, tree(own, at, outside)); }]))),
    'a bare repository whose tree is a directory outside': (at, here, outside) => gitIn(bareCloneInto(here.repository, join(at, 'bare.git')), 'config', 'core.worktree', outside),
    'a repository holding the git directory of a submodule whose checkout was deleted': (at) => {
      const modules = join(repositoryAt(join(at, 'own'), { a: 'a\n' }), '.git', 'modules');
      const module = repositoryAt(join(at, 'module'), { a: 'a\n' });
      gitIn(module, 'config', 'core.worktree', '../../../module');
      mkdirSync(modules);
      renameSync(join(module, '.git'), join(modules, 'module'));
      rmSync(module, { recursive: true });
    },
    'a worktree of a repository inside': (at) => worktreeAt(repositoryAt(join(at, 'own'), { a: 'a\n' }), join(at, 'own-tree'), 'inner'),
    'a worktree of the repository': (at, here) => worktreeAt(here.repository, join(at, 'deep', 'tree'), 'made-by-session'),
    ...Object.fromEntries(Object.entries(TREES).map(([where, tree]) => [`a worktree of the repository whose tree is ${where}, by its worktree config`,
      (at, here, outside) => { const own = worktreeAt(here.repository, join(at, 'tree'), 'made-by-session'); SAYS['its worktree config'](own, tree(own, at, outside)); }])),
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
    put(path, here, outside);
    const held = branches(here.repository);
    const before = contents(outside);

    assert.deepEqual(await here.remove(path), { left: [], unrecorded: [] }, what);

    assert.equal(lstatSync(path, { throwIfNoEntry: false }), undefined, what);
    assert.deepEqual(contents(outside), before, what);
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
    // Git lists the path in each of these. What is there now is no worktree of the repository, so the listing alone does not make it one.
    'a .git of another repository where the repository has a worktree': (at, here) => { const tree = worktreeAt(here.repository, join(at, 'tree'), 'made-by-session'); writeFileSync(join(tree, '.git'), `gitdir: ${join(repositoryAt(join(here.directory, 'other'), { a: 'a\n' }), '.git')}\n`); },
    'a .git of a worktree of another repository where the repository has one': (at, here) => {
      const theirs = worktreeAt(repositoryAt(join(here.directory, 'other'), { a: 'a\n' }), join(here.directory, 'their-tree'), 'theirs');
      writeFileSync(join(worktreeAt(here.repository, join(at, 'tree'), 'made-by-session'), '.git'), readFileSync(join(theirs, '.git')));
    },
    'a .git naming the repository itself where it has a worktree': (at, here) => writeFileSync(join(worktreeAt(here.repository, join(at, 'tree'), 'made-by-session'), '.git'), `gitdir: ${join(here.repository, '.git')}\n`),
    'another repository that says the checkout is its tree': (at, here) => {
      const theirs = repositoryAt(join(here.directory, 'other'), { a: 'a\n' });
      mkdirSync(join(at, 'tree'));
      gitIn(theirs, 'config', 'core.worktree', join(at, 'tree'));
      writeFileSync(join(at, 'tree', '.git'), `gitdir: ${join(theirs, '.git')}\n`);
    },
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

/** Puts a checkout at `tree` whose `.git` holds `text`, or, given a link's target, is that link. */
const pointing = (tree, { text, link }) => {
  mkdirSync(tree, { recursive: true });
  if (link === undefined) writeFileSync(join(tree, '.git'), text);
  else symlinkSync(link, join(tree, '.git'));
  writeFileSync(join(tree, 'work'), 'work\n');
};

/**
 * Each way a checkout at `tree`, under the scratch directory `at`, names its git directory, and
 * whether git finds all of it inside `at`, or nothing where git finds no repository there. `mine` is a repository in `at` and `theirs` one outside.
 */
const POINTERS = {
  'a relative gitdir leading inside': [true, ({ tree }) => pointing(tree, { text: 'gitdir: ../mine/.git\n' })],
  'a relative gitdir leading outside': [false, ({ tree, theirs }) => pointing(tree, { text: `gitdir: ${relative(tree, theirs)}/.git\n` })],
  // Git reads a relative gitdir from the checkout, not from the file its .git links to.
  'a linked .git file whose gitdir leads outside from the checkout and inside from the file': [false, ({ at, tree, here }) => {
    repositoryAt(join(here.base, 'other'), { a: 'a\n' });
    repositoryAt(join(at, 'other'), { a: 'a\n' });
    mkdirSync(join(at, 'a', 'b'), { recursive: true });
    writeFileSync(join(at, 'a', 'b', 'pointer'), 'gitdir: ../../other/.git\n');
    pointing(tree, { link: join('..', 'a', 'b', 'pointer') });
  }],
  'a linked .git file whose gitdir leads inside from the checkout and outside from the file': [true, ({ here, tree }) => {
    repositoryAt(join(here.directory, 'mine'), { a: 'a\n' });
    mkdirSync(join(here.directory, 'apart'));
    writeFileSync(join(here.directory, 'apart', 'pointer'), 'gitdir: ../mine/.git\n');
    pointing(tree, { link: join(here.directory, 'apart', 'pointer') });
  }],
  'a chain of links ending inside': [true, ({ at, tree }) => { symlinkSync(join('mine', '.git'), join(at, 'first')); symlinkSync('first', join(at, 'second')); pointing(tree, { link: join('..', 'second') }); }],
  'a chain of links ending outside': [false, ({ at, tree, theirs }) => { symlinkSync(join(theirs, '.git'), join(at, 'first')); symlinkSync('first', join(at, 'second')); pointing(tree, { link: join('..', 'second') }); }],
  'a gitdir naming a link to a git directory inside': [true, ({ at, tree }) => { symlinkSync(join('mine', '.git'), join(at, 'linked')); pointing(tree, { text: `gitdir: ${join(at, 'linked')}\n` }); }],
  'a gitdir naming a link to a git directory outside': [false, ({ at, tree, theirs }) => { symlinkSync(join(theirs, '.git'), join(at, 'linked')); pointing(tree, { text: `gitdir: ${join(at, 'linked')}\n` }); }],
  'a git directory inside whose commondir leads inside': [true, ({ at, tree }) => { repositoryAt(tree, { a: 'a\n' }); writeFileSync(join(tree, '.git', 'commondir'), `${join(at, 'mine', '.git')}\n`); }],
  'a git directory inside whose commondir leads outside': [false, ({ tree, theirs }) => { repositoryAt(tree, { a: 'a\n' }); writeFileSync(join(tree, '.git', 'commondir'), `${join(theirs, '.git')}\n`); }],
  'a gitdir outside, with GIT_DIR naming one inside': [false, ({ tree, theirs }) => pointing(tree, { text: `gitdir: ${join(theirs, '.git')}\n` }), ({ mine }) => ({ GIT_DIR: join(mine, '.git') })],
  'a repository inside, with GIT_DIR and GIT_COMMON_DIR naming one outside': [true, ({ tree }) => repositoryAt(tree, { a: 'a\n' }), ({ theirs }) => ({ GIT_DIR: join(theirs, '.git'), GIT_COMMON_DIR: join(theirs, '.git') })],
  'a .git naming no directory there is': [undefined, ({ tree }) => pointing(tree, { text: 'gitdir: /nowhere/at/all\n' })],
  // Where git cannot follow the .git, it looks for a repository above. A bare one, or one whose tree is elsewhere, answers with no prefix.
  ...Object.fromEntries(Object.entries({ 'a repository': [], 'a bare repository': ['core.bare', 'true'], 'a repository whose tree is elsewhere': ['core.worktree', '../away'] }).map(([above, set]) => [
    `a .git linked to a directory that is away, in ${above} inside`, [undefined, ({ mine, at }) => {
      mkdirSync(join(mine, 'away'));
      pointing(join(mine, 'deep'), { link: '/nowhere/at/all/.git' });
      symlinkSync(join('mine', 'deep'), join(at, 'tree'));
      if (set.length > 0) gitIn(mine, 'config', ...set);
    }]])),
  'a repository inside whose tree is the directory above': [true, ({ tree }) => { repositoryAt(tree, { a: 'a\n' }); gitIn(tree, 'config', 'core.worktree', '../..'); }],
  'an empty .git, of which git finds no repository': [undefined, ({ tree }) => mkdirSync(join(tree, '.git'), { recursive: true })],
  'an empty .git in a repository inside, for which git answers of that repository': [undefined, ({ mine, at }) => { mkdirSync(join(mine, 'deep', '.git'), { recursive: true }); symlinkSync(join('mine', 'deep'), join(at, 'tree')); }],
  'a .git file git cannot read': [undefined, ({ tree }) => pointing(tree, { text: 'no gitdir\n' })],
};

// The expected answer is written beside each case, and git gives it too, asked in the checkout under a
// ceiling that stops it looking above and a tree that is the checkout, both by its environment, which L0
// clears. So the two are asked in different ways.
// proves R-WORK-78
test('L1 deletes a checkout in the scratch directory only where git, asked in it, answers with a git directory and a common directory inside, however its .git names them', async (t) => {
  for (const [what, [inside, put, environment = () => ({})]] of Object.entries(POINTERS)) {
    const here = world(t);
    const at = await here.make();
    const arranged = { here, at, tree: join(at, 'tree'), mine: repositoryAt(join(at, 'mine'), { a: 'a\n' }), theirs: repositoryAt(join(here.directory, 'theirs'), { a: 'a\n' }) };
    put(arranged);
    let answered;
    Object.assign(process.env, { GIT_CEILING_DIRECTORIES: dirname(realpathSync.native(arranged.tree)), GIT_WORK_TREE: arranged.tree });
    try {
      answered = gitIn(arranged.tree, 'rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir').trim().split('\n').map((directory) => realpathSync.native(directory));
    } catch { /* Git finds no repository there. */ } finally { delete process.env.GIT_CEILING_DIRECTORIES; delete process.env.GIT_WORK_TREE; }
    assert.equal(answered?.every((directory) => directory.startsWith(`${at}/`)), inside, `${what}: git answers ${answered}`);
    const [before, theirs] = [contents(at), contents(arranged.theirs)];
    const set = environment(arranged);
    Object.assign(process.env, set);
    let answer;
    try {
      answer = await here.remove(at);
    } finally {
      for (const name of Object.keys(set)) delete process.env[name];
    }
    if (inside) {
      assert.deepEqual(answer.left, [], what);
      assert.equal(existsSync(at), false, what);
    } else {
      retainedAs(here, answer, at, inside === undefined ? 'failed' : 'elsewhere', what);
      assert.deepEqual(contents(at), before, what);
    }
    assert.deepEqual(contents(arranged.theirs), theirs, what);
  }
});

/** Each thing another process can put in a scratch directory once git has answered of the repository `own` there, whose git directory is `own-git`, given another repository, `theirs`. */
const LATE = {
  'a worktree of another repository': (at, theirs) => worktreeAt(theirs, join(at, 'late'), 'late'),
  'a .git naming another repository, in place of the one git was asked about': (at, theirs) => { rmSync(join(at, 'own', '.git')); writeFileSync(join(at, 'own', '.git'), `gitdir: ${join(theirs, '.git')}\n`); },
  'another repository, written over what the .git git was asked about named': (at, theirs) => writeFileSync(join(at, 'own', '.git'), `gitdir: ${join(theirs, '.git')}\n`),
  'another repository, written over what the commondir git was asked about named': (at, theirs) => writeFileSync(join(at, 'own-git', 'commondir'), `${join(theirs, '.git')}\n`),
};

// proves R-WORK-78
test('a checkout that comes, or changes, in the scratch directory while git is asked about those there keeps the directory whole', async (t) => {
  for (const [what, put] of Object.entries(LATE)) {
    let asked = 0;
    let come = () => {};
    // L0 records the end of each call as git answers: the second is of `own-git`, and the last.
    const here = world(t, { refuses: (event, fields) => { if (event === 'call.end' && fields.operation === 'rev-parse' && (asked += 1) === 2) come(); return false; } });
    const path = await here.make();
    renameSync(join(repositoryAt(join(path, 'own'), { own: 'own\n' }), '.git'), join(path, 'own-git'));
    writeFileSync(join(path, 'own', '.git'), 'gitdir: ../own-git\n');
    writeFileSync(join(path, 'own-git', 'commondir'), '.\n');
    const theirs = repositoryAt(join(here.directory, 'theirs'), { a: 'a\n' });
    let before;
    come = () => { put(path, theirs); before = contents(path); };
    retainedAs(here, await here.remove(path), path, 'failed', what);
    assert.equal(asked, 2, `${what}: git was asked ${asked} times`);
    assert.deepEqual(contents(path), before, what);
  }
});

/** Each way the event record cannot show that the directory at a dispatch's path is the one L1 made for it, and whether what L1 remembers of its own makes still does. */
const UNSHOWN = {
  'a make event that was refused': [true, async (t) => {
    const here = world(t, { refuses: (event) => event === 'workspace.made' });
    const path = await here.make().catch((failure) => failure.scratch);
    return { here, path };
  }],
  'a record that cannot be read': [true, async (t) => {
    const here = world(t);
    return { here, path: await here.make(), over: { record: () => { throw new Error('the record is damaged'); } } };
  }],
  'a newer make at the path naming another dispatch': [false, async (t) => {
    const here = world(t);
    const path = await here.make();
    const { dev, ino } = lstatSync(path, { bigint: true });
    here.sink.emitter({ layer: 'L1', card: 12, dispatch: TWIN }).emit('workspace.made', { role: 'reviewer', path, device: String(dev), inode: String(ino) });
    return { here, path };
  }],
  'another directory put at the path': [false, async (t) => {
    const here = world(t);
    const path = await here.make();
    // Both exist at once, so their inodes differ.
    mkdirSync(join(here.directory, 'theirs'));
    renameSync(path, join(here.directory, 'ours'));
    renameSync(join(here.directory, 'theirs'), path);
    return { here, path };
  }],
  'another dispatch\'s make in this process at the path, whose event was refused': [false, async (t) => {
    const here = world(t, { refuses: (event) => event === 'workspace.made' });
    return { here, path: await here.make(TWIN, 'architect').catch((failure) => failure.scratch) };
  }],
  'another process\'s make at the path for another dispatch, once the first directory was gone': [false, async (t) => {
    const here = world(t);
    const path = await here.make();
    // Both exist at once, so their inodes differ.
    mkdirSync(join(here.directory, 'theirs'));
    renameSync(path, join(here.directory, 'ours'));
    renameSync(join(here.directory, 'theirs'), path);
    const { dev, ino } = lstatSync(path, { bigint: true });
    here.sink.emitter({ layer: 'L1', card: 12, dispatch: TWIN }).emit('workspace.made', { role: 'architect', path, device: String(dev), inode: String(ino) });
    return { here, path };
  }],
};

// proves R-WORK-78
test('a git checkout in a directory L1 cannot show it made for the dispatch is retained unchanged and named, and a directory holding none is removed only where the make of this process shows it is the dispatch\'s', async (t) => {
  const checkouts = {
    'a repository': (at) => repositoryAt(join(at, 'own'), { a: 'a\n' }),
    'a bare repository': (at, here) => bareCloneInto(here.repository, join(at, 'bare')),
    'a worktree of the repository': (at, here) => worktreeAt(here.repository, join(at, 'tree'), 'made-there'),
    'a worktree of the repository whose .git is gone': (at, here) => { worktreeAt(here.repository, join(at, 'tree'), 'made-there'); rmSync(join(at, 'tree', '.git')); },
  };
  for (const [why, [own, unshown]] of Object.entries(UNSHOWN)) {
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
    const answer = await here.remove(path, over);
    if (own) assert.deepEqual(answer.left, [], why);
    else retainedAs(here, answer, path, 'failed', why);
    assert.equal(existsSync(join(path, 'file')) ? readFileSync(join(path, 'file'), 'utf8') : undefined, own ? undefined : 'file\n', why);
  }
});

// proves R-WORK-78
test('a link or a file put at the scratch path is no directory L1 made, so it stays with everything it leads to, and so does a link put at its parent', async (t) => {
  const here = world(t);
  const target = repositoryAt(join(here.directory, 'theirs'), { a: 'a\n' });
  const before = contents(target);
  const path = await here.make();
  rmSync(path, { recursive: true });
  symlinkSync(target, path);
  retainedAs(here, await here.remove(path), path, 'failed', 'a link');
  assert.equal(readlinkSync(path), target);
  assert.deepEqual(contents(target), before);

  const filed = world(t);
  const file = await filed.make();
  rmSync(file, { recursive: true });
  writeFileSync(file, 'theirs\n');
  retainedAs(filed, await filed.remove(file), file, 'failed', 'a file');
  assert.equal(readFileSync(file, 'utf8'), 'theirs\n');

  const moved = world(t);
  const made = await moved.make();
  writeFileSync(join(made, 'witness'), 'witness\n');
  renameSync(moved.base, join(moved.directory, 'moved'));
  symlinkSync(join(moved.directory, 'moved'), moved.base);
  retainedAs(moved, await moved.remove(made), made, 'failed', 'a linked scratch base');
  assert.equal(readFileSync(join(moved.directory, 'moved', '0a1b2c3d', 'witness'), 'utf8'), 'witness\n');
});

// proves R-WORK-78
test('L1 retains a dispatch\'s scratch directory while its record of process groups holds an unsettled entry or a standing sign for it, or cannot be read, and removes it where every entry is another dispatch\'s', async (t) => {
  const entry = (over) => ({ group: 4242, started: 1, dispatch: ID, card: 12, ...over });
  const unread = [{ kind: 'dispatch', reason: 'the census gave no answer' }];
  const cases = {
    'an unsettled entry of the dispatch': [entry({})],
    'an unsettled entry naming the directory': (path) => [entry({ dispatch: TWIN, scratch: { path } })],
    'a settled entry naming the directory, whose read failed': (path) => [entry({ dispatch: TWIN, scratch: { path }, settled: true, unread })],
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
  // The record names a directory by its real path, whatever link the root is handed through.
  for (const over of [{}, { settled: true, unread }]) {
    const here = world(t);
    const alias = join(here.directory, 'alias');
    symlinkSync(here.root, alias);
    const path = await here.make(ID, 'reviewer', join(alias, relative(here.root, here.base)));
    writeFileSync(join(path, 'witness'), 'witness\n');
    writeGroups(here.state, [entry({ dispatch: TWIN, scratch: { path: join(here.base, '0a1b2c3d') }, ...over })]);
    retainedAs(here, await here.remove(path), path, 'sign', 'an entry naming the directory by its real path');
    assert.equal(readFileSync(join(path, 'witness'), 'utf8'), 'witness\n');
  }
  const damaged = world(t);
  const path = await damaged.make();
  writeFileSync(join(path, 'witness'), 'witness\n');
  writeFileSync(recordPath(damaged.state), '{');
  retainedAs(damaged, await damaged.remove(path), path, 'sign', 'an unreadable record');
  assert.equal(readFileSync(join(path, 'witness'), 'utf8'), 'witness\n');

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
  writeFileSync(join(path, 'witness'), 'witness\n');
  mkdirSync(join(here.state, 'groups.json.partial'));
  assert.throws(() => writeGroups(here.state, [{ group: 4242, started: 1, dispatch: ID, card: 12 }], { host: here.host }));
  rmSync(join(here.state, 'groups.json.partial'), { recursive: true });
  const { spawnSync } = here.host;
  here.host.spawnSync = () => ({ status: 1, stdout: '', stderr: 'no answer' });
  assert.deepEqual((await here.remove(twin, { dispatch: TWIN })).left, []);
  const [left] = (await here.remove(path)).left;
  assert.equal(left?.row.startsWith(ROWS.sign), true, `retained as ${JSON.stringify(left)}`);
  assert.equal(readFileSync(join(path, 'witness'), 'utf8'), 'witness\n');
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
  for (const at of [path, join(path, 'shut')]) writeFileSync(join(at, 'witness'), 'witness\n');
  chmodSync(join(path, 'shut'), 0);
  retainedAs(shut, await shut.remove(path), path, 'failed', 'an unreadable directory');
  chmodSync(join(path, 'shut'), 0o700);
  for (const at of [path, join(path, 'shut')]) assert.equal(readFileSync(join(at, 'witness'), 'utf8'), 'witness\n');

  const broken = world(t);
  const made = await broken.make();
  writeFileSync(join(made, 'witness'), 'witness\n');
  retainedAs(broken, await broken.remove(made, { repository: join(broken.directory, 'no-repository') }), made, 'failed', 'a git that answers nothing');
  assert.equal(readFileSync(join(made, 'witness'), 'utf8'), 'witness\n');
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

// proves R-WORK-45
test('L0 forgets no registration while git lists a worktree it cannot read that its caller spares, so that worktree keeps its detached commit, and forgets one whose directory is gone once it can', async (t) => {
  const here = world(t);
  const adapter = workspaces({ host: here.host, repository: here.repository, emitter: here.sink.emitter({ layer: 'L0' }), spared: (at) => at === join(here.directory, 'shut', 'tree') && !existsSync(at) });
  const head = gitIn(here.repository, 'rev-parse', 'HEAD').trim();
  const gone = detachedWorktreeAt(here.repository, join(here.directory, 'gone'), head);
  rmSync(gone, { recursive: true });
  const shut = join(here.directory, 'shut');
  const tree = detachedWorktreeAt(here.repository, join(shut, 'tree'), head);
  const commit = committedAt(tree);
  const registered = worktreeList(here.repository);
  chmodSync(shut, 0);
  await adapter.prune();
  await adapter.makeDetached(join(here.directory, 'next'), head);
  const beside = worktreeList(here.repository);
  chmodSync(shut, 0o700);
  assert.ok(beside.includes(`worktree ${tree}\n`) && beside.includes(`worktree ${gone}\n`), beside);
  assert.ok(registered.includes(`HEAD ${commit}`) && beside.includes(`HEAD ${commit}`), beside);
  assert.equal(gitIn(tree, 'rev-parse', 'HEAD').trim(), commit);
  await adapter.prune();
  assert.equal(worktreeList(here.repository).includes(gone), false);
  assert.ok(worktreeList(here.repository).includes(tree));
});

// proves R-WORK-87
test('a scratch directory kept for the escalation label is named in the output and the record with its card, role and row as its dispatch ends, and goes with the card\'s others once the issue is closed', async (t) => {
  const agent = plannedAgent({ 12: { engineer: { pr: true } } });
  const item = card(12, 'Ready');
  let statePath;
  /** Changes the fake repository's state with `change`. */
  const altered = (change) => {
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    change(state.repository);
    writeFileSync(statePath, JSON.stringify(state));
  };
  // The owner labels the card while its maker runs.
  agent.beforeAgent = () => altered((repository) => {
    if (!repository.issues[0].labels.includes('rigger:escalated')) repository.issues[0].labels.push('rigger:escalated');
  });
  const built = claimWithAgent(agent, { items: [item] }, { verb: runVerb, prepare: ({ fake }) => {
    statePath = fake.statePath;
    seedRepositoryAt(statePath, { issues: [{ number: 12, title: item.title, body: item.body, labels: [...item.labels] }] });
  } });
  const ran = await built.ran;
  const said = `${ran.out}${ran.err}`;
  const row = 'a card carrying the escalation label when its dispatch ends';
  const events = readEvents(join(built.consumer, '.rigger'));
  const scratch = events.find(({ layer, event, role, device }) => layer === 'L1' && event === 'workspace.made' && role === 'engineer' && device !== undefined).path;
  assert.ok(said.split('\n').some((line) => line.includes(`card #12's role \`engineer\` left ${scratch} `) && line.includes(row)), `${scratch}\n${said}`);
  const left = events.find(({ event, role, path }) => event === 'workspace.left' && role === 'engineer' && path === scratch);
  assert.deepEqual([left?.card, left?.row], [12, row]);
  assert.ok(existsSync(scratch), said);
  altered((repository) => { repository.issueStates = { 12: 'closed' }; });
  const again = await built.invoke();
  assert.equal(existsSync(scratch), false, again.stdout + again.stderr);
  assert.equal(existsSync(join(dirname(built.consumer), 'widgets-worktrees', 'rigger-12')), false, again.stdout + again.stderr);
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

// proves R-WORK-45
test('the removal of a merged card\'s directories leaves git listing a worktree another card\'s dispatch left where L1 cannot read it', async (t) => {
  const here = world(t);
  const path = await here.make();
  const shut = join(path, 'shut');
  mkdirSync(shut);
  const tree = detachedWorktreeAt(here.repository, join(shut, 'tree'), gitIn(here.repository, 'rev-parse', 'HEAD').trim());
  chmodSync(shut, 0);
  retainedAs(here, await here.remove(path), path, 'failed', 'the leftover');
  await removeCardDirectories({ host: here.host, root: here.root, topic: 'rigger-{number}', card: 13, repository: here.repository, sink: here.sink, record: here.events });
  chmodSync(shut, 0o700);
  assert.ok(worktreeList(here.repository).includes(`worktree ${tree}\n`));
});

// proves R-WORK-28
test('the removal of a card\'s directories settles beside another repository\'s worktree in its scratch directory, leaving it, though a directory there cannot be read', async (t) => {
  const here = world(t);
  const path = await here.make();
  const theirs = worktreeAt(repositoryAt(join(here.directory, 'other'), { a: 'a\n' }), join(path, 'tree'), 'theirs');
  writeFileSync(join(theirs, 'uncommitted'), 'uncommitted\n');
  mkdirSync(join(path, 'zz')); // Read after the worktree, which alone refuses the removal.
  chmodSync(join(path, 'zz'), 0);
  t.after(() => chmodSync(join(path, 'zz'), 0o700));
  await removeCardDirectories({ host: here.host, root: here.root, topic: 'rigger-{number}', card: 12, repository: here.repository, sink: here.sink, record: here.events });
  assert.equal(readFileSync(join(theirs, 'uncommitted'), 'utf8'), 'uncommitted\n');
  assert.ok(here.removals().some((each) => each.event === 'workspace.left' && each.path === path && each.reason.includes(theirs)), JSON.stringify(here.removals()));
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
