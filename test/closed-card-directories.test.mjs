// ABOUTME: Tests what `rigger run` removes at a drain of the directories of cards whose issues are
// closed, what it keeps and names, and when it looks.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, chmodSync, existsSync, mkdirSync, promises, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { run as runVerb } from '../src/cli/run.mjs';
import { writeGroups } from '../src/execution/groups.mjs';
import { emptyDirectory, makeScratch, removeCardDirectories } from '../src/execution/workspace.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { claimWithAgent, plannedAgent, refusingAppend } from './claim-world.mjs';
import { held, names, put } from './directory-contents.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { branchWorktreeAt, detachedWorktreeAt, gitIn, lockWorktreeAt, removeWorktreeAt, repositoryAt, worktreeList } from './git-repository.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { pullAt, pushed, standing } from './standing-directories.mjs';
import { ADMITTED, card, consumerConfig } from './verb-consumer.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

const ESCALATED = 'rigger:escalated';

/** The issue the fake repository holds for `item`, a card on the board. */
const issueOf = ({ number, title, body, labels }) => ({ number, title, body, labels });

/** Card `number`'s scratch directory, made by L1 as a dispatch of the reviewer had it, with a file left in it. */
async function scratchFor(made, number, dispatch = 'd-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d') {
  const path = await makeScratch({ ...made.asked, base: join(made.asked.root, 'scratch', `rigger-${number}`), role: 'reviewer', card: number, dispatch });
  put(path, { 'left.txt': 'left\n' });
  return path;
}

/** Every directory L1 made for the card `made` describes, by name. */
const directoriesOf = (made) => ({ workspace: made.workspace, judge: made.judge, escalation: made.escalation, scratch: made.scratch });

/** Which of `paths`, by name, are still there. */
const standingOf = (paths) => Object.keys(paths).filter((which) => existsSync(paths[which]));

/**
 * `rigger run` over a consumer of its own, whose board holds `items`. Each of `cards` has the
 * directories an earlier Rigger left, its issue closed unless its `open` says otherwise. `arrange`
 * changes what is left, handed each card's paths, the consumer and the fake forge, before the run.
 * `linked` has the worktree root be a link from the start. `hooks` are the run's agent's.
 */
function world({ items = [], cards = { 12: {} }, arrange = () => {}, seeded = () => ({}), plan = {}, verb = runVerb, refuse, linked = false, ...hooks } = {}) {
  const agent = plannedAgent(plan);
  Object.assign(agent, hooks);
  const made = {};
  const built = claimWithAgent(agent, { items }, { verb, refuse, settings: consumerConfig(3), prepare: async ({ consumer, fake }) => {
    if (linked) {
      mkdirSync(join(dirname(consumer), 'elsewhere'));
      symlinkSync('elsewhere', join(dirname(consumer), 'widgets-worktrees'));
    }
    for (const [number, { built: untracked = false }] of Object.entries(cards)) {
      made[number] = await standing(consumer, { card: Number(number), built: untracked });
      made[number].scratch = await scratchFor(made[number], Number(number));
    }
    const issues = [...items.map(issueOf), ...Object.keys(cards).filter((number) => !items.some((item) => item.number === Number(number))).map((number) => issueOf(card(Number(number), 'Done')))];
    const issueStates = Object.fromEntries(Object.entries(cards).filter(([, { open }]) => !open).map(([number]) => [number, 'closed']));
    seedRepositoryAt(fake.statePath, { issues, issueStates, ...seeded(consumer) });
    await arrange({ made, consumer, fake });
  } });
  const events = () => readEvents(join(built.consumer, '.rigger'));
  return { ...built, agent, made, events, said: ({ out, err }) => `${out}${err}` };
}

// proves R-WORK-85
test('rigger run removes every directory of a card whose issue was closed by a merge, by a person or as not planned, in Done or off the board', SETTLES_WITHIN, async () => {
  // The forge answers one state for all three: the read asks no reason.
  const here = world({
    items: [card(12, 'Done'), card(14, 'Done')],
    cards: { 12: {}, 13: {}, 14: {} },
    seeded: (consumer) => ({ branches: ['rigger-12'], pullRequests: [pullAt(consumer, pushed(consumer, 12), { merged: true })] }),
  });
  const said = here.said(await here.ran);
  assert.match(said, /no card was pullable/);
  for (const number of [12, 13, 14]) assert.deepEqual(standingOf(directoriesOf(here.made[number])), [], said);
  const registered = worktreeList(here.consumer);
  assert.doesNotMatch(registered, /widgets-worktrees/, registered);
});

// proves R-WORK-85
test('a closed card carrying the escalation label has its directories removed, and an open one keeps them', SETTLES_WITHIN, async () => {
  const labels = ['type:change', ESCALATED];
  const here = world({ items: [card(12, 'Done', { labels }), card(13, 'Owner', { labels })], cards: { 12: {}, 13: { open: true } } });
  const said = here.said(await here.ran);
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), [], said);
  assert.deepEqual(standingOf(directoriesOf(here.made[13])), ['workspace', 'judge', 'escalation', 'scratch'], said);
  for (const path of Object.values(directoriesOf(here.made[13]))) assert.ok(!said.includes(path), said);
});

const ALL = ['workspace', 'judge', 'escalation', 'scratch'];

/** The path of each directory in `kept`, as `rigger run` names it: the workspace, each role's directory, each scratch directory. */
const namedPaths = (made, kept) => kept.map((which) => made[which]);

/** Has the run's host answer the census of working directories with what `answer` gives `execFile`'s callback, handed the host. */
const census = (answer) => ({ host }) => {
  const { execFile } = host;
  host.execFile = (tool, args, options, done) => {
    if (tool !== host.lsof) return execFile(tool, args, options, done);
    queueMicrotask(() => done(...answer(host)));
    return { kill: () => true, stdout: null, stderr: null };
  };
};

/**
 * What `lsof -a -d cwd -u <uid> -F pun` prints for this run's own process, and then `others`. The form
 * is that of `lsof` 4.91 on macOS 27.2.1 on 2026-12-29, which listed itself, its caller and every other
 * process of the user with a `p`, a `u`, an `f` and an `n` line, the last an absolute path.
 */
const listed = (others) => (host) => [null, `p${host.pid()}\nu${host.uid()}\nfcwd\nn/\n${others(host)}`, ''];

/** A process of this run's user working in `directory`. */
const occupied = (directory) => census(listed((host) => `p900000077\nu${host.uid()}\nfcwd\nn${realpathSync.native(directory())}\n`));

/** Has the workspace hold another branch than the card's, or none where `flag` is `--detach`, and then `files`. */
const elsewhere = (files, ...flag) => ({ made }) => {
  gitIn(made[12].workspace, 'switch', '-q', ...(flag.length > 0 ? flag : ['-c', 'personal']));
  put(made[12].workspace, files);
};

/** Has the event record hold a line that is no event. */
const damaged = ({ consumer }) => appendFileSync(streamPath(join(consumer, '.rigger')), 'not an event\n');

/** Has the event record of `consumer` hold what `change` makes of each event it holds. */
const rewritten = (consumer, change) => {
  const state = join(consumer, '.rigger');
  writeFileSync(streamPath(state), readEvents(state).map((event) => `${JSON.stringify(change(event))}\n`).join(''));
};

/** Writes `files` in the workspace of `made`. */
const inWorkspace = (files) => ({ made }) => put(made[12].workspace, files);

/** Adds, before the run, what `.gitignore` covers in the workspace, so it is committed as the card's own. */
const ignoring = (lines, files = {}) => ({ made }) => {
  put(made[12].workspace, { '.gitignore': lines, ...files });
  gitIn(made[12].workspace, 'add', '.gitignore');
  gitIn(made[12].workspace, 'commit', '-qm', 'ignore');
};

/**
 * Each row of `### R-WORK-85 — A closed card's directories` that says "kept" or "removed". `kept`
 * are the directories still there afterwards, and `why` what the output says of each. A row whose
 * `kept` is empty removes all of them.
 */
const ROWS = {
  'the issue closed': { kept: [] },
  'the closed card carries the escalation label': { labels: true, kept: [] },
  'the issue open': { open: true, kept: ALL, named: false },
  'the issue\'s state not read': { kept: ALL, named: false, answering: (args) => (/issue\(number: 12\) \{ state/.test(args.join(' ')) ? { status: 1, stdout: '', stderr: 'gh: unavailable' } : undefined) },
  // The failure `throughL0` in `src/substrate/forge/runners.mjs` gives a read whose `call.end` the sink refused.
  'the issue\'s state read, and the sink refused the read\'s event': { kept: ALL, named: false, says: /the sink refused L0's call\.end/, answering: (args) => {
    if (!/issue\(number: 12\) \{ state/.test(args.join(' '))) return undefined;
    throw Object.assign(new Error('the sink refused L0\'s call.end {}, so it went unrecorded: ENOSPC'), { code: EVENT_REFUSED, unrecorded: [{ event: 'call.end' }] });
  } },
  'a changed tracked file': { arrange: inWorkspace({ 'rigger.config.mjs': 'changed\n' }), kept: ALL, why: /rigger\.config\.mjs/ },
  'an untracked file no .gitignore matches': { arrange: inWorkspace({ 'notes.txt': 'mine\n' }), kept: ALL, why: /notes\.txt/ },
  'a tracked file missing, as an emptied workspace leaves it': { arrange: ({ made }) => rmSync(join(made[12].workspace, 'rigger.config.mjs')), kept: [] },
  'only ignored files, the escalation note and the agent CLI\'s temporary files': { arrange: ignoring('.env\n*.db\n', { '.env': 'secret\n', 'local.db': 'rows\n', '.rigger-escalation.md': 'note\n', '.claude-tmp/x': 'tmp\n' }), kept: [] },
  // A submodule never checked out, as the index records one: a gitlink and an empty folder.
  'a submodule': { arrange: ({ made }) => {
    mkdirSync(join(made[12].workspace, 'sub'));
    gitIn(made[12].workspace, 'update-index', '--add', '--cacheinfo', `160000,${gitIn(made[12].workspace, 'rev-parse', 'HEAD').trim()},sub`);
    gitIn(made[12].workspace, 'commit', '-qm', 'sub');
  }, kept: ALL, why: /submodule.*\bsub\b/ },
  'a .git below the root': { arrange: inWorkspace({ 'deep/.GIT/x': 'x\n' }), kept: ALL, why: /deep\/\.GIT/ },
  'another worktree of the repository inside it': { arrange: ({ made, consumer }) => detachedWorktreeAt(consumer, join(made[12].workspace, 'nested'), 'HEAD'), kept: ALL, why: /nested\/\.git/ },
  'another branch checked out, and an untracked file': { arrange: elsewhere({ 'notes.txt': 'mine\n' }), kept: ALL, why: /notes\.txt/ },
  'another branch checked out, and a changed tracked file': { arrange: elsewhere({ 'rigger.config.mjs': 'changed\n' }), kept: ALL, why: /rigger\.config\.mjs/ },
  'no branch checked out, and an untracked file': { arrange: elsewhere({ 'notes.txt': 'mine\n' }, '--detach'), kept: ALL, why: /notes\.txt/ },
  'another branch checked out, and no change': { arrange: elsewhere({}), kept: ['workspace'], why: /the branch personal/ },
  'no branch checked out, and no change': { arrange: elsewhere({}, '--detach'), kept: ['workspace'], why: /a detached HEAD/ },
  'a workspace git no longer takes for a worktree': { arrange: ({ made }) => rmSync(join(made[12].workspace, '.git')), kept: ALL, why: /not a worktree/ },
  'a locked worktree holding an untracked file': { arrange: ({ made }) => { put(made[12].workspace, { 'notes.txt': 'mine\n' }); lockWorktreeAt(made[12].asked.repository, made[12].workspace, 'mine'); }, kept: ALL, why: /notes\.txt/ },
  'a .git in the agent CLI\'s temporary directory': { arrange: inWorkspace({ '.claude-tmp/repo/.git/x': 'x\n' }), kept: [] },
  'a commit the forge lacks': { arrange: ({ made }) => { put(made[12].workspace, { 'work.txt': 'work\n' }); gitIn(made[12].workspace, 'add', 'work.txt'); gitIn(made[12].workspace, 'commit', '-qm', 'unpushed'); }, kept: [] },
  'a process working in the workspace': { observe: (made) => occupied(() => made[12].workspace), kept: ALL, why: /process/ },
  'a process working in a judge\'s directory': { observe: (made) => occupied(() => join(made[12].judge, 'head')), kept: ALL, why: /process/ },
  'a process working in the directory that holds a card\'s judges\' directories': { observe: (made) => occupied(() => dirname(made[12].judge)), kept: ALL, why: /process/ },
  'a process working in a scratch directory': { observe: (made) => occupied(() => made[12].scratch), kept: ALL, why: /process/ },
  'this run\'s own process working in a scratch directory': { observe: (made) => census((host) => [null, `p${host.pid()}\nu${host.uid()}\nfcwd\nn${realpathSync.native(made[12].scratch)}\n`, '']), kept: ALL, why: /process/ },
  'a dispatch whose end the record does not show': { entry: {}, kept: ALL, why: /settled/ },
  'processes that cannot be read': { observe: () => census(() => [Object.assign(new Error('denied'), { code: 2 }), '', 'lsof: denied']), kept: ALL, why: /lsof: denied/ },
  'a process listed with no directory': { observe: () => census(listed((host) => `p900000077\nu${host.uid()}\nfcwd\n`)), kept: ALL, why: /900000077/ },
  'a process listed with a reason in its directory\'s place': { observe: () => census(listed((host) => `p900000077\nu${host.uid()}\nfcwd\nncannot read it\n`)), kept: ALL, why: /900000077/ },
  'a process listed with no user': { observe: (made) => census(listed(() => `p900000077\nfcwd\nn${realpathSync.native(made[12].workspace)}\n`)), kept: ALL, why: /900000077/ },
  'a listing without this run\'s own process': { observe: () => census((host) => [null, `p900000077\nu${host.uid()}\nfcwd\nn/\n`, '']), kept: ALL, why: /this process/ },
  'a workspace that cannot be read': { arrange: ({ made }) => chmodSync(join(made[12].workspace, 'sealed'), 0o000), before: ({ made }) => mkdirSync(join(made[12].workspace, 'sealed')), kept: ALL, why: /sealed|EACCES|permission/i },
  'a workspace the event record does not show Rigger made': { arrange: ({ consumer }) => rmSync(streamPath(join(consumer, '.rigger'))), kept: ALL, why: /record/ },
  // Rigger's own workspace, whose `.git` something wrote again with the bytes it held.
  'a workspace whose own .git file is younger than the record of its make': { arrange: ({ made }) => writeFileSync(join(made[12].workspace, '.git'), readFileSync(join(made[12].workspace, '.git'))), kept: ALL, why: /\.git.*younger/ },
  'a record of the make whose time cannot be read': { arrange: ({ consumer }) => rewritten(consumer, (event) => (event.event === 'workspace.made' ? { ...event, ts: 'no time' } : event)), kept: ALL, why: /not a recorded event/ },
  'an event record that cannot be read': { arrange: damaged, kept: ALL, why: /not a recorded event/ },
  'an event record that cannot be read, the workspace gone already': { arrange: ({ made, consumer }) => { removeWorktreeAt(consumer, made[12].workspace, true); damaged({ consumer }); }, kept: ALL.slice(1), why: /not a recorded event/ },
  'scratch directories that cannot be searched': { observe: (made) => () => chmodSync(dirname(dirname(made[12].scratch)), 0o600), restore: ({ made }) => chmodSync(dirname(dirname(made[12].scratch)), 0o700), kept: ALL, namedAs: { scratch: 'scratch/rigger-12' }, why: /EACCES|permission/i },
  'a worktree a person locked': { arrange: ({ made }) => lockWorktreeAt(made[12].asked.repository, made[12].workspace, 'mine'), kept: ['workspace'], why: /locked with the reason "mine"/ },
  'a judge\'s directory holding a change and a commit on no branch': { arrange: ({ made }) => {
    const head = join(made[12].judge, 'head');
    put(head, { 'judged.txt': 'x\n' });
    gitIn(head, 'add', 'judged.txt');
    gitIn(head, 'commit', '-qm', 'on no branch');
    put(join(made[12].escalation, 'main'), { 'uncommitted.txt': 'x\n' });
  }, kept: [] },
  'a git checkout in a scratch directory': { arrange: ({ made }) => repositoryAt(join(made[12].scratch, 'theirs'), { a: 'a\n' }), kept: ['scratch'], why: /a git checkout/ },
  'a removal that fails partway': { arrange: ({ made }) => chmodSync(dirname(made[12].scratch), 0o500), kept: ['scratch'], why: /EACCES|permission/i, restore: ({ made }) => chmodSync(dirname(made[12].scratch), 0o700) },
  'an event of the removal Rigger cannot record': { refuse: ({ layer, event }) => { if (layer === 'L1' && event === 'workspace.removed') throw new Error('ENOSPC'); }, kept: ['judge', 'escalation', 'scratch'], why: /workspace\.removed/ },
};

// proves R-WORK-85
test('each row of R-WORK-85\'s table that says kept or removed: what stays is unchanged and named with why', async (t) => {
  for (const [row, { labels = false, open = false, kept, why, named = true, namedAs = {}, says, arrange, before: first, restore, entry, observe, answering, refuse }] of Object.entries(ROWS)) await t.test(row, SETTLES_WITHIN, async () => {
    let held_;
    const here = world({
      items: [card(12, 'Done', labels ? { labels: ['type:change', ESCALATED] } : {})],
      cards: { 12: { open } },
      refuse,
      arrange: async (given) => {
        first?.(given);
        await arrange?.(given);
        held_ = Object.fromEntries(kept.map((which) => [which, held(given.made[12][which])]));
      },
      answering: entry === undefined ? answering : (args) => {
        // Written once the run has started, so the start's kill of recorded groups does not meet it.
        if (/issue\(number: 12\) \{ state/.test(args.join(' '))) writeGroups(join(here.consumer, '.rigger'), [{ group: 4242, started: 1, dispatch: 'd-earlier', card: 12, ...entry }]);
        return undefined;
      },
      observe: observe === undefined ? undefined : (given) => observe(here.made)(given),
    });
    const said = here.said(await here.ran);
    restore?.({ made: here.made });
    assert.deepEqual(standingOf(directoriesOf(here.made[12])), kept, said);
    if (says !== undefined) assert.match(said, says);
    // A removal that failed partway may have changed what it left.
    if (restore === undefined) for (const which of kept) assert.deepEqual(held(here.made[12][which]), held_[which], `${which}\n${said}`);
    const paths = Object.values(directoriesOf(here.made[12]));
    const lines = said.split('\n').filter((line) => paths.some((path) => line.includes(path)));
    if (!named || kept.length === 0) return assert.deepEqual(lines, []);
    for (const which of kept) {
      const path = namedAs[which] ?? here.made[12][which];
      assert.ok(said.split('\n').some((line) => line.includes('#12') && line.includes(`${path} `) && why.test(line)), `${path}\n${said}`);
    }
    // What was removed is not named. A refused event's own line spells the path it left unrecorded.
    if (refuse === undefined) for (const which of ALL.filter((each) => !kept.includes(each))) assert.ok(!said.includes(here.made[12][which]), `${which}\n${said}`);
  });
});

// proves R-WORK-85
test('a workspace holding a commit the forge lacks is removed, and the local branch still holds the commit', SETTLES_WITHIN, async () => {
  let commit;
  const here = world({ items: [card(12, 'Done')], arrange: ({ made }) => {
    put(made[12].workspace, { 'work.txt': 'work\n' });
    gitIn(made[12].workspace, 'add', 'work.txt');
    gitIn(made[12].workspace, 'commit', '-qm', 'unpushed');
    commit = gitIn(made[12].workspace, 'rev-parse', 'HEAD').trim();
  } });
  const said = here.said(await here.ran);
  assert.equal(existsSync(here.made[12].workspace), false, said);
  assert.equal(gitIn(here.consumer, 'rev-parse', 'rigger-12').trim(), commit);
});

/** A worktree a person makes at card 12's workspace path, on its branch. */
const persons = (made, consumer) => {
  branchWorktreeAt(consumer, made.workspace, 'rigger-12');
};

// proves R-WORK-85
test('a worktree a person made at a card\'s workspace path and on its branch is left with every directory of the card, each named', async (t) => {
  const cases = {
    'no record of Rigger\'s shows it made a workspace there': ({ made, consumer }) => {
      removeWorktreeAt(consumer, made[12].workspace, true);
      rmSync(streamPath(join(consumer, '.rigger')));
      gitIn(consumer, 'branch', '-f', 'rigger-12', 'HEAD');
      persons(made[12], consumer);
    },
    'it was made after Rigger removed its own workspace': ({ made, consumer }) => {
      removeWorktreeAt(consumer, made[12].workspace, true);
      appendFileSync(streamPath(join(consumer, '.rigger')), `${JSON.stringify({ ts: '2026-10-29T12:00:00.000Z', run: 'r-earlier', layer: 'L1', card: 12, event: 'workspace.removed', path: join(realpathSync.native(dirname(made[12].workspace)), 'rigger-12') })}\n`);
      persons(made[12], consumer);
    },
    'it was made after a person removed Rigger\'s own workspace by hand': ({ made, consumer }) => {
      removeWorktreeAt(consumer, made[12].workspace, true);
      persons(made[12], consumer);
    },
    'it was made after Rigger removed its own workspace and could not record that': async ({ made, consumer }) => {
      const { asked } = made[12];
      const refusing = { emitter: (context, events = asked.sink.emitter(context)) => ({ emit: (event, fields) => { if (event === 'workspace.removed') throw new Error('ENOSPC'); events.emit(event, fields); } }) };
      await assert.rejects(removeCardDirectories({ ...asked, sink: refusing }), { code: EVENT_REFUSED });
      assert.deepEqual(standingOf(directoriesOf(made[12])), ALL.slice(1), 'the premise: the workspace alone went');
      persons(made[12], consumer);
    },
    // Rigger 0.3.0 recorded a make by the path as spelled, and a removal by its real path.
    'an older Rigger recorded its make through a link that is a directory now': { linked: true, arrange: async ({ made, consumer }) => {
      const { asked, workspace } = made[12];
      const real = realpathSync.native(workspace);
      const root = dirname(workspace);
      rewritten(consumer, (event) => (event.event === 'workspace.made' && event.path === real ? { ...event, path: join(realpathSync.native(dirname(root)), basename(root), basename(workspace)) } : event));
      removeWorktreeAt(consumer, real, true);
      asked.sink.emitter({ layer: 'L1', card: 12 }).emit('workspace.removed', { path: real });
      rmSync(root);
      renameSync(join(dirname(root), 'elsewhere'), root);
      persons(made[12], consumer);
    } },
    'a link at the path leads to it, made since Rigger made its own there': ({ made, consumer }) => {
      removeWorktreeAt(consumer, made[12].workspace, true);
      const theirs = join(dirname(consumer), 'theirs');
      branchWorktreeAt(consumer, theirs, 'rigger-12');
      symlinkSync(theirs, made[12].workspace);
    },
    'a link above the path leads to it, made since Rigger made its own there': ({ made, consumer }) => {
      removeWorktreeAt(consumer, made[12].workspace, true);
      const root = dirname(made[12].workspace);
      renameSync(root, join(dirname(root), 'elsewhere'));
      symlinkSync('elsewhere', root);
      branchWorktreeAt(consumer, join(dirname(root), 'elsewhere', 'rigger-12'), 'rigger-12');
    },
  };
  for (const [name, given] of Object.entries(cases)) await t.test(name, SETTLES_WITHIN, async () => {
    const { arrange, linked } = typeof given === 'function' ? { arrange: given } : given;
    let before;
    let theirs;
    const here = world({ items: [card(12, 'Done')], linked, arrange: async (given) => {
      await arrange(given);
      theirs = realpathSync.native(given.made[12].workspace);
      before = held(theirs);
    } });
    const said = here.said(await here.ran);
    assert.ok(existsSync(theirs), said);
    assert.deepEqual(held(theirs), before);
    assert.deepEqual(standingOf(directoriesOf(here.made[12])), ALL, said);
    for (const path of namedPaths(here.made[12], ALL)) assert.ok(said.split('\n').some((line) => line.includes(path) && line.includes('#12')), `${path}\n${said}`);
  });
});

// proves R-WORK-85
test('a make whose recorded time L1 cannot read keeps the workspace and every directory of the card, and one it can read does not', SETTLES_WITHIN, async () => {
  const here = world({ items: [card(12, 'Done')], cards: { 12: { open: true } } });
  await here.ran;
  const { asked } = here.made[12];
  census(listed(() => ''))(asked);
  // Loaded here, so that `proof:diff` can load the file where L1 has no such look.
  const { closedCardsHandle } = await import('../src/execution/workspace.mjs');
  const look = (ts) => closedCardsHandle({ ...asked, record: () => asked.record().map((event) => (event.event === 'workspace.made' && event.role === undefined && ts !== undefined ? { ...event, ts } : event)) }).remove(12);
  const kept = await look('no time');
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), ALL);
  for (const { reason } of kept.left) assert.match(reason, /record of making it/);
  assert.deepEqual(kept.left.map(({ path }) => path).sort(), Object.values(directoriesOf(here.made[12])).sort());
  assert.deepEqual(await look(), { left: [], unrecorded: undefined });
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), []);
});

// proves R-WORK-85
test('a worktree Rigger made under a worktree root named through a link is removed with the card\'s other directories', SETTLES_WITHIN, async () => {
  const here = world({ items: [card(12, 'Done')], cards: { 12: {} }, linked: true });
  const said = here.said(await here.ran);
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), [], said);
  assert.doesNotMatch(worktreeList(here.consumer), /rigger-12/);
});

// proves R-WORK-85, R-WORK-80
test('directories an emptying left, with git\'s registration of each worktree, are removed', SETTLES_WITHIN, async () => {
  const here = world({ items: [card(12, 'Done')], arrange: async ({ made, consumer }) => {
    const { asked, workspace, judge } = made[12];
    const head = gitIn(workspace, 'rev-parse', 'HEAD').trim();
    for (const role of [undefined, 'reviewer']) assert.deepEqual(await emptyDirectory({ ...asked, role, head, provider: 'claude', escalated: false }), { left: [], unrecorded: [] });
    const registered = worktreeList(consumer);
    for (const tree of [workspace, join(judge, 'main'), join(judge, 'head')]) {
      assert.deepEqual(names(tree), ['.git'], tree);
      assert.ok(registered.includes(`worktree ${realpathSync.native(tree)}\n`), registered);
    }
  } });
  const said = here.said(await here.ran);
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), [], said);
  assert.doesNotMatch(worktreeList(here.consumer), /widgets-worktrees/);
});

/** How an emptying can end before it has deleted everything: what its delete of a covered file does. */
const STOPPED = {
  'fails to delete a file': async (path) => { throw Object.assign(new Error(`EBUSY: resource busy, unlink '${path}'`), { code: 'EBUSY' }); },
  // Rigger killed: the delete never answers, and nothing after it runs.
  'is cut short': () => new Promise(() => {}),
};

/** Where the `.gitignore` lies that covers what an emptying leaves, by the directory holding it. */
const COVERING = { 'at the root': '', 'in a subdirectory': 'packages/app' };

// proves R-WORK-85, R-WORK-80
test('a closed card\'s workspace whose emptying stopped partway is removed, and kept where a person has since added a file no .gitignore matches', async (t) => {
  for (const [how, refused] of Object.entries(STOPPED)) for (const [where, below] of Object.entries(COVERING)) for (const added of [false, true]) {
    await t.test(`an emptying that ${how}, the .gitignore ${where}${added ? ', and a file a person added' : ''}`, SETTLES_WITHIN, async () => {
      const covered = [join(below, 'local.db'), join(below, 'node_modules', 'a', 'index.js')];
      const here = world({ items: [card(12, 'Done')], arrange: async ({ made }) => {
        const { asked, workspace } = made[12];
        put(workspace, { [join(below, '.gitignore')]: 'node_modules/\n*.db\n', [join(below, 'app.js')]: 'app\n' });
        gitIn(workspace, 'add', '.');
        gitIn(workspace, 'commit', '-qm', 'ignore');
        put(workspace, Object.fromEntries(covered.map((file) => [file, 'x\n'])));
        const stuck = Promise.withResolvers();
        // The names come sorted, so a `.gitignore` is met before what it covers.
        const files = { ...promises, readdir: async (...args) => (await promises.readdir(...args)).sort((one, other) => ((one.name ?? one) < (other.name ?? other) ? -1 : 1)), unlink: async (path) => {
          if (!covered.some((file) => path.endsWith(`/${file}`))) return promises.unlink(path);
          stuck.resolve();
          return refused(path);
        } };
        const emptying = emptyDirectory({ ...asked, head: gitIn(workspace, 'rev-parse', 'HEAD').trim(), provider: 'claude', escalated: false, files });
        await (how === 'is cut short' ? stuck.promise : emptying);
        assert.ok(covered.some((file) => existsSync(join(workspace, file))), 'the premise: the emptying left a covered file');
        if (added) put(workspace, { [join(below, 'notes.txt')]: 'mine\n' });
      } });
      const said = here.said(await here.ran);
      assert.deepEqual(standingOf(directoriesOf(here.made[12])), added ? ALL : [], said);
      if (added) assert.match(said, /holds uncommitted or untracked files \S*notes\.txt\n/);
    });
  }
});

/** Where the sink refuses an event in the look at card 12, the first of two closed cards: what stays of it, and the event. */
const REFUSED = {
  'its issue\'s read': { kept: ALL, event: /call\.end/, answering: (args) => {
    if (!/issue\(number: 12\) \{ state/.test(args.join(' '))) return undefined;
    throw Object.assign(new Error('the sink refused L0\'s call.end {}, so it went unrecorded: ENOSPC'), { code: EVENT_REFUSED, unrecorded: [{ event: 'call.end' }] });
  } },
  // Past the issue's read, the first of L0's calls about card 12 is git's, which checks what the workspace holds.
  'the checks of what its workspace holds': { kept: ALL, event: /call\.end/, refused: ({ layer, event, card: number }) => layer === 'L0' && event === 'call.end' && number === 12 },
  'its removal': { kept: ALL.slice(1), event: /workspace\.removed/, refused: ({ layer, event }) => layer === 'L1' && event === 'workspace.removed' },
};

// proves R-WORK-85, R-RECORD-9
test('once the sink refuses an event the look ends: no later closed card is read or removed at that drain, the refusal is said, and the next drain removes both', async (t) => {
  for (const [name, { kept, event, refused = () => false, answering = () => undefined }] of Object.entries(REFUSED)) await t.test(name, SETTLES_WITHIN, async () => {
    let refusing = false;
    let recovered = false;
    const reads = [];
    const here = world({
      items: [card(12, 'Done'), card(13, 'Done')], cards: { 12: {}, 13: {} },
      // Only the first refusal is made, so that what follows it is the look's own choice.
      refuse: (given) => { if (!recovered && !refusing && refused(given)) { refusing = true; throw new Error('ENOSPC'); } },
      answering: (args) => {
        const read = /issue\(number: (\d+)\) \{ state/.exec(args.join(' '));
        if (read !== null) reads.push(Number(read[1]));
        return recovered ? undefined : answering(args);
      },
    });
    const said = here.said(await here.ran);
    assert.deepEqual(standingOf(directoriesOf(here.made[12])), kept, said);
    assert.deepEqual(standingOf(directoriesOf(here.made[13])), ALL, said);
    assert.deepEqual(reads, [12], 'card 13\'s issue is not read');
    assert.match(said, event);
    recovered = true;
    const again = await here.invoke();
    for (const number of [12, 13]) assert.deepEqual(standingOf(directoriesOf(here.made[number])), [], again.stdout + again.stderr);
  });
});

// proves R-WORK-85
test('nothing of a closed card is removed while another card is at work, and it is removed once the run drains', SETTLES_WITHIN, async () => {
  const sessions = [];
  let atDrain;
  const standingNow = () => standingOf(directoriesOf(here.made[12]));
  const here = world({
    items: [card(13, 'Ready')],
    // Each agent's session looks at card 12's directories while card 13 is at work.
    beforeAgent: () => { sessions.push(standingNow()); },
    // Handed each event as the sink writes it: the first drain's trigger comes before the look.
    refuse: ({ layer, event, trigger }) => { if (layer === 'L3' && event === 'trigger' && trigger === 'drain') atDrain ??= standingNow(); },
    plan: { 13: { engineer: { pr: true }, reviewer: { findings: true } } },
    cards: { 12: {} },
    // The stand-in's pull request rewrites the fake repository without its issue states.
    answering: (args) => {
      if (!/issue\(number: 12\) \{ state/.test(args.join(' '))) return undefined;
      const state = JSON.parse(readFileSync(here.fake.statePath, 'utf8'));
      state.repository.issueStates = { 12: 'closed' };
      writeFileSync(here.fake.statePath, JSON.stringify(state));
      return undefined;
    },
  });
  const said = here.said(await here.ran);
  assert.deepEqual(sessions, [ALL, ALL], said);
  // At the drain each directory stands, so nothing took one before, a judge's settle included.
  assert.deepEqual(atDrain, ALL, said);
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), [], said);
});

// proves R-WORK-85
test('a card in Review whose closed issue had its directories removed starts its next judge in a new directory once reopened', SETTLES_WITHIN, async () => {
  let head;
  const sessions = [];
  const here = world({
    items: [card(12, 'Review')],
    plan: { 12: { reviewer: { findings: true } } },
    cards: { 12: {} },
    seeded: (consumer) => {
      head = pushed(consumer, 12);
      return { branches: ['rigger-12'], mergeable: { 1012: 'UNKNOWN' }, pullRequests: [pullAt(consumer, head, { comments: [markerComment({ card: 12, pull: 1012, head, body: ADMITTED, role: 'reviewer' })] })] };
    },
  });
  here.agent.beforeAgent = ({ cwd }) => sessions.push({ cwd, left: existsSync(join(dirname(cwd), 'head', 'built.o')) });
  const first = here.said(await here.ran);
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), [], first);
  assert.deepEqual(sessions, [], first);
  // Reopened, with a commit pushed since, so a judge is owed at the new head.
  const tree = gitIn(here.consumer, 'rev-parse', 'HEAD^{tree}').trim();
  const next = gitIn(here.consumer, 'commit-tree', '-p', head, '-m', 'more work', tree).trim();
  gitIn(here.consumer, 'push', '-q', 'origin', `${next}:refs/heads/rigger-12`);
  const state = JSON.parse(readFileSync(here.fake.statePath, 'utf8'));
  state.repository.issueStates = {};
  state.repository.pullRequests[0].sha = next;
  writeFileSync(here.fake.statePath, JSON.stringify(state));
  const again = await here.invoke();
  assert.deepEqual(sessions, [{ cwd: join(here.made[12].judge, 'main'), left: false }], again.stdout + again.stderr);
});
