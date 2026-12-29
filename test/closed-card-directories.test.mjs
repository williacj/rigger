// ABOUTME: Tests what `rigger run` removes at a drain of the directories of cards whose issues are
// closed, what it keeps and names, and when it looks.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { run as runVerb } from '../src/cli/run.mjs';
import { writeGroups } from '../src/execution/groups.mjs';
import { makeScratch } from '../src/execution/workspace.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';
import { claimWithAgent, plannedAgent, refusingAppend } from './claim-world.mjs';
import { held, put } from './directory-contents.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import { branchWorktreeAt, gitIn, lockWorktreeAt, removeWorktreeAt, repositoryAt, worktreeList } from './git-repository.mjs';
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
 * `hooks` are the run's agent's.
 */
function world({ items = [], cards = { 12: {} }, arrange = () => {}, seeded = () => ({}), plan = {}, verb = runVerb, refuse, ...hooks } = {}) {
  const agent = plannedAgent(plan);
  Object.assign(agent, hooks);
  const made = {};
  const built = claimWithAgent(agent, { items }, { verb, refuse, settings: consumerConfig(3), prepare: async ({ consumer, fake }) => {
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

/** A process working in `directory`, as `lsof` lists it under the run's own host, which answers this run's user. */
const occupied = (directory) => ({ host }) => {
  const { execFile } = host;
  host.execFile = (tool, args, options, done) => {
    if (tool !== host.lsof) return execFile(tool, args, options, done);
    queueMicrotask(() => done(null, `p900000077\nu${host.uid()}\nfcwd\nn${realpathSync.native(directory())}\n`, ''));
    return { kill: () => true, stdout: null, stderr: null };
  };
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
  'a .git in the agent CLI\'s temporary directory': { arrange: inWorkspace({ '.claude-tmp/repo/.git/x': 'x\n' }), kept: [] },
  'a commit the forge lacks': { arrange: ({ made }) => { put(made[12].workspace, { 'work.txt': 'work\n' }); gitIn(made[12].workspace, 'add', 'work.txt'); gitIn(made[12].workspace, 'commit', '-qm', 'unpushed'); }, kept: [] },
  'a process working in the workspace': { observe: (made) => occupied(() => made[12].workspace), kept: ALL, why: /process/ },
  'a process working in a judge\'s directory': { observe: (made) => occupied(() => join(made[12].judge, 'head')), kept: ALL, why: /process/ },
  'a process working in a scratch directory': { observe: (made) => occupied(() => made[12].scratch), kept: ALL, why: /process/ },
  'a dispatch whose end the record does not show': { entry: {}, kept: ALL, why: /settled/ },
  'processes that cannot be read': { observe: () => ({ host }) => {
    const { execFile } = host;
    host.execFile = (tool, args, options, done) => {
      if (tool !== host.lsof) return execFile(tool, args, options, done);
      queueMicrotask(() => done(Object.assign(new Error('denied'), { code: 2 }), '', 'lsof: denied'));
      return { kill: () => true, stdout: null, stderr: null };
    };
  }, kept: ALL, why: /lsof: denied/ },
  'a workspace that cannot be read': { arrange: ({ made }) => chmodSync(join(made[12].workspace, 'sealed'), 0o000), before: ({ made }) => mkdirSync(join(made[12].workspace, 'sealed')), kept: ALL, why: /sealed|EACCES|permission/i },
  'a workspace the event record does not show Rigger made': { arrange: ({ consumer }) => rmSync(streamPath(join(consumer, '.rigger'))), kept: ALL, why: /record/ },
  'an event record that cannot be read': { arrange: ({ consumer }) => appendFileSync(streamPath(join(consumer, '.rigger')), 'not an event\n'), kept: ALL, why: /event|JSON|line/i },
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
  for (const [row, { labels = false, open = false, kept, why, named = true, arrange, before: first, restore, entry, observe, answering, refuse }] of Object.entries(ROWS)) await t.test(row, SETTLES_WITHIN, async () => {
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
    // A removal that failed partway may have changed what it left.
    if (restore === undefined) for (const which of kept) assert.deepEqual(held(here.made[12][which]), held_[which], `${which}\n${said}`);
    const paths = Object.values(directoriesOf(here.made[12]));
    const lines = said.split('\n').filter((line) => paths.some((path) => line.includes(path)));
    if (!named || kept.length === 0) return assert.deepEqual(lines, []);
    for (const path of namedPaths(here.made[12], kept)) assert.ok(lines.some((line) => line.includes('#12') && line.includes(path) && why.test(line)), `${path}\n${said}`);
    // A refused event is said on a line of its own, which spells the path of what it left unrecorded.
    assert.equal(lines.length, kept.length + (refuse === undefined ? 0 : 1), said);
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
  };
  for (const [name, arrange] of Object.entries(cases)) await t.test(name, SETTLES_WITHIN, async () => {
    let before;
    const here = world({ items: [card(12, 'Done')], arrange: (given) => {
      arrange(given);
      before = held(given.made[12].workspace);
    } });
    const said = here.said(await here.ran);
    assert.deepEqual(standingOf(directoriesOf(here.made[12])), ALL, said);
    assert.deepEqual(held(here.made[12].workspace), before);
    for (const path of namedPaths(here.made[12], ALL)) assert.ok(said.split('\n').some((line) => line.includes(path) && line.includes('#12')), `${path}\n${said}`);
  });
});

// proves R-WORK-85, R-WORK-80
test('directories an emptying left, with git\'s registration of each worktree, are removed', SETTLES_WITHIN, async () => {
  const here = world({ items: [card(12, 'Done')], arrange: ({ made }) => {
    for (const tree of [made[12].workspace, join(made[12].judge, 'main'), join(made[12].judge, 'head')]) {
      for (const name of gitIn(tree, 'ls-files', '-z').split('\0').filter(Boolean)) rmSync(join(tree, name), { recursive: true, force: true });
    }
  } });
  const said = here.said(await here.ran);
  assert.deepEqual(standingOf(directoriesOf(here.made[12])), [], said);
  assert.doesNotMatch(worktreeList(here.consumer), /widgets-worktrees/);
});

// proves R-WORK-85
test('nothing of a closed card is removed while another card is at work, and it is removed once the run drains', SETTLES_WITHIN, async () => {
  const here = world({
    items: [card(13, 'Ready')],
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
  const observed = [];
  const made = here.made;
  // Each agent's session looks at card 12's directories while card 13 is at work.
  const agent = here.agent;
  agent.beforeAgent = () => observed.push(standingOf(directoriesOf(made[12])));
  const said = here.said(await here.ran);
  assert.equal(observed.length, 2, said);
  for (const each of observed) assert.deepEqual(each, ALL, said);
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
