// ABOUTME: Tests what the claiming verbs do with a judge's directory once Rigger has read the judge's
// verdict, and with a card's workspace once the card moves to Review: when each is emptied, what is
// printed and recorded, that nothing else changes, and what becomes of directories still there.

import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, chmodSync, existsSync, promises, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { MockActivityEnvironment } from '@temporalio/testing';

import { once as onceVerb } from '../src/cli/once.mjs';
import { run as runVerb } from '../src/cli/run.mjs';
import { recordPath } from '../src/execution/groups.mjs';
import { emptyDirectory, emptyingHandle, makeEscalationDirectory, makeJudgeDirectory, makeWorkspace, workspaceHandle } from '../src/execution/workspace.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { labelsUnread, scratchEnded } from '../src/scheduling/loop.mjs';
import { workspaces } from '../src/substrate/worktrees.mjs';
import { composeMarker, parseMarker } from '../src/workflow/marker.mjs';
import template from '../templates/rigger.config.mjs';
import { activitiesWorld, NOW } from './activities-world.mjs';
import { closerText, seed } from './admission-world.mjs';
import { claimWithAgent, columnsOf, plannedAgent, refusingAppend } from './claim-world.mjs';
import { drained, held, names, put } from './directory-contents.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { fakeHost } from './fake-host.mjs';
import { markerComment } from './fake-repository.mjs';
import { gitIn, lockWorktreeAt, worktreeList } from './git-repository.mjs';
import { keptUpRunVerb } from './kept-up-verb-world.mjs';
import { loopAgent } from './loop-agent.mjs';
import { manualClock, START } from './loop-clock.mjs';
import { controlledWorld, waitFor } from './loop-world.mjs';
import { consumerRepository } from './once-consumer.mjs';
import { listingCommandLines } from './process-fixtures.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { standInFindings } from './stub-claude.mjs';
import { ADMITTED, KINDS, card, consumerConfig } from './verb-consumer.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

const NUMBER = 12;
const LINE = `rigger-${NUMBER}`;

/** The consumer's config with `judges` as the change kind's, each on Claude Code, and `over` beside it. */
const settingsWith = (judges, over = {}) => ({ ...consumerConfig(3), kinds: { ...KINDS, change: { ...KINDS.change, judges } }, ...over });

/** The state the fake forge holds, changed in place by `change`. */
function altered(fake, change) {
  const state = JSON.parse(readFileSync(fake.statePath, 'utf8'));
  change(state.repository, state);
  writeFileSync(fake.statePath, JSON.stringify(state));
}

/** The issue the fake repository holds for `item`, a card on the board. */
const issueOf = ({ number, title, body, labels }) => ({ number, title, body, labels });

/** Whether `args`, a forge command, is a read of a pull request's comments, which a judge's settle makes. */
const readsComments = (args) => /pullRequest\(number: \d+\) \{ comments\(/.test(args.join(' '));

/** Whether `args`, a forge command, is a read of one issue's labels. */
const readsLabels = (args) => /issue\(number: \d+\) \{ number title body state author/.test(args.join(' '));

/** Whether `args`, a forge command, moves a card. */
const movesCard = (args) => args.join(' ').includes('updateProjectV2ItemFieldValue');

/**
 * Card 12, in `column`, claimed by `verb` in a consumer of its own, whose agents do what `plan` gives
 * their role. `during[role]` runs first in that role's session, handed `cwd`, its `input`, `post`,
 * which posts its verdict changed as told, the consumer and the fake forge. Answers the paths of the
 * card's directories, what the verb printed, and the events of L1's emptyings.
 */
function claimed({ plan = { engineer: { pr: true }, reviewer: { findings: true } }, judges = ['reviewer'], column = 'Ready', during = {}, over, verb = onceVerb, refuse, prepare, labels, body, ...hooks } = {}) {
  const agent = plannedAgent({ [NUMBER]: plan });
  Object.assign(agent, hooks);
  const roleAt = (cwd) => (basename(cwd) === LINE ? 'engineer' : basename(dirname(cwd)));
  agent.beforeAgent = async ({ input, cwd }) => {
    const role = roleAt(cwd);
    const post = async (change = {}, reword = (text) => text) => {
      const [, , pull, , text] = standInFindings({ findings: true }, { card: NUMBER, role, input });
      const { marker } = parseMarker(text, 1);
      const answer = await built.fake.store.answer(['pr', 'comment', pull, '--body', reword(composeMarker({ ...marker, ...change }, `Ruled, by ${role}`))], { cwd, now: () => '2026-10-29T12:00:00Z' });
      assert.equal(answer.status, 0, answer.stderr);
    };
    await during[role]?.({ cwd, input, post, consumer: built.consumer, fake: built.fake, dispatch: /^dispatch: (d-[a-f0-9-]+)$/m.exec(input)?.[1] });
  };
  const board = { items: [card(NUMBER, column, { ...(labels && { labels }), ...(body !== undefined && { body }) })] };
  const built = claimWithAgent(agent, board, { settings: settingsWith(judges, over), verb, refuse, prepare: async (given) => {
    seedRepositoryAt(given.fake.statePath, { issues: [issueOf(board.items[0])] });
    await prepare?.(given);
  } });
  const root = join(dirname(built.consumer), 'widgets-worktrees');
  const events = () => readEvents(join(built.consumer, '.rigger'));
  return {
    ...built, agent, during, root, events,
    workspace: join(root, LINE),
    judge: (role = 'reviewer') => join(root, 'judges', LINE, role),
    /** The events of L1's emptyings, each as its name, path and role, its reason beside them where kept. */
    emptyings: () => events().filter(({ event, row }) => event === 'workspace.emptied' || (event === 'workspace.left' && row === undefined)),
    /** The id L3 recorded the first dispatch of `role` under. */
    dispatched: (role) => events().find((each) => each.layer === 'L3' && each.event === 'dispatch' && each.role === role).dispatch,
    columns: async () => columnsOf({ model: built.fake.model }),
    said: ({ out, err }) => `${out}${err}`.split('\n'),
  };
}

const JUST_GIT = ['.git'];
/** Asserts each worktree of the judge's directory at `path` holds nothing but `.git`. */
const judgeEmptied = (path) => { for (const tree of ['main', 'head']) assert.deepEqual(names(join(path, tree)), JUST_GIT, tree); };
/** Asserts each worktree of the judge's directory at `path` holds its checkout still. */
const judgeWhole = (path) => { for (const tree of ['main', 'head']) assert.ok(existsSync(join(path, tree, 'rigger.config.mjs')), tree); };

const LIMITED = `${JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: 1798236000 } })}\n`;

/** A reviewer whose dispatch runs past its time, one second. */
const BRIEF = { roles: { ...template.roles, reviewer: { ...template.roles.reviewer, timeout: 1000 } } };

// The break: emptying on how a dispatch ended, or on the verdict, rather than on its having been read.
// proves R-WORK-80
test('a judge\'s directory is emptied once its settle read its verdict, however the dispatch ended and whatever the verdict', async (t) => {
  const cases = {
    'the dispatch succeeded': {},
    'the dispatch exited non-zero': { act: { exit: 7 } },
    'the dispatch ran past its time': { act: { forever: true }, over: BRIEF },
    'a person stopped the dispatch': { signalled: ({ cwd }) => basename(dirname(cwd)) === 'reviewer' },
    'the dispatch was stopped at a usage limit': { act: { exit: 1, print: LIMITED } },
    'the verdict needs revision': { ruling: { verdict: 'needs revision', items: ['unmet'], toSound: 'Say more.' }, code: 0 },
    'the verdict escalates the card': { ruling: { verdict: 'critical', toSound: 'Keep the user files.' }, escalated: true },
  };
  for (const [name, { act = {}, ruling = {}, escalated = false, ...given }] of Object.entries(cases)) await t.test(name, SETTLES_WITHIN, async () => {
    const here = claimed({ plan: { engineer: { pr: true }, reviewer: act }, during: { reviewer: ({ cwd, post }) => {
      put(cwd, { 'changed-by-the-judge.txt': 'left\n' });
      return post(ruling);
    } }, ...given });
    const ran = await here.ran;
    judgeEmptied(here.judge());
    assert.deepEqual(here.emptyings().filter(({ role }) => role !== undefined).map(({ event, card, role, path, dispatch }) => ({ event, card, role, path, dispatch })),
      [{ event: 'workspace.emptied', card: NUMBER, role: 'reviewer', path: here.judge(), dispatch: here.dispatched('reviewer') }], here.said(ran).join('\n'));
    if (escalated) {
      const again = await here.invoke();
      assert.deepEqual(await here.columns(), { [NUMBER]: 'Owner' }, again.stdout + again.stderr);
      judgeEmptied(here.judge());
    }
  });
});

// The break: reading a judge's end, rather than its verdict, as the moment, or trying again later.
// proves R-WORK-80
test('a judge\'s directory is kept, with nothing printed or recorded of it, where its settle read no verdict of it or failed', async (t) => {
  let posted;
  const events = (matches) => refusingAppend((event) => matches(event), 'an event');
  const cases = {
    'no verdict': { during: () => {} },
    'a verdict Rigger cannot read': { during: ({ post }) => post({}, (text) => text.replace('verdict: sound', 'verdict: fine')) },
    'an edited verdict': { during: async ({ post, fake }) => {
      await post();
      altered(fake, ({ pullRequests: [pull] }) => { pull.comments.at(-1).lastEditedAt = '2026-10-29T12:01:00Z'; });
    } },
    'a verdict naming another provider': { during: ({ post }) => post({ provider: 'codex' }) },
    'a verdict for another head': { during: ({ post }) => post({ head: 'a'.repeat(40) }) },
    'a verdict for another acceptance': { during: ({ post }) => post({ digest: 'b'.repeat(64) }) },
    'the forge cannot be read for it': { during: ({ post }) => post().then(() => { posted = true; }), again: true,
      answering: (args) => (posted && readsComments(args) ? { status: 1, stdout: '', stderr: 'HTTP 502' } : undefined) },
    'the event of its verdict cannot be recorded': { during: ({ post }) => post(), refuse: events(({ event, role }) => event === 'marker.read' && role === 'reviewer') },
    'the event of its failure cannot be recorded': { during: ({ post }) => post(), act: { forever: true }, over: BRIEF, refuse: events(({ event }) => event === 'judge.failed') },
    'the event record cannot be read': { during: async ({ post, consumer }) => {
      await post();
      appendFileSync(streamPath(join(consumer, '.rigger')), 'no event\n');
    }, unreadable: true },
  };
  for (const [name, { during, act = {}, again = false, unreadable = false, ...given }] of Object.entries(cases)) await t.test(name, SETTLES_WITHIN, async () => {
    posted = false;
    const here = claimed({ plan: { engineer: { pr: true }, reviewer: act }, during: { reviewer: during }, ...given });
    const ran = await here.ran;
    assert.equal(here.agent.runs().filter(({ role }) => role === 'reviewer').length, 1, here.said(ran).join('\n'));
    judgeWhole(here.judge());
    assert.deepEqual(here.said(ran).filter((line) => line.includes('is finished with')), []);
    if (unreadable) {
      assert.doesNotMatch(readFileSync(streamPath(join(here.consumer, '.rigger')), 'utf8'), /"event":"workspace\.(?:emptied|left)"[^\n]*"role":"reviewer"/);
      return;
    }
    assert.deepEqual(here.emptyings().filter(({ role }) => role !== undefined), []);
    if (!again) return;
    // A later read shows the verdict, and nothing empties the directory for it.
    posted = false;
    here.agent.actions[NUMBER] = {};
    await here.invoke();
    judgeWhole(here.judge());
  });
});

// The break: emptying a workspace before the forge shows the card's work, or never for a continuing maker.
// proves R-WORK-80
test('a card\'s workspace is emptied where its maker\'s settle moved the card to Review, for a maker starting the work and for one continuing it, by a commit or by the description alone', SETTLES_WITHIN, async () => {
  const build = ({ cwd }) => put(cwd, { 'venv/.gitignore': '*\n', 'venv/lib': 'built\n' });
  const here = claimed({ plan: { engineer: { pr: true } }, during: { engineer: build, reviewer: ({ post }) => post({ verdict: 'needs revision', items: ['unmet'], toSound: 'Say more.' }) } });
  const first = await here.ran;
  assert.deepEqual(names(here.workspace), JUST_GIT, here.said(first).join('\n'));
  assert.deepEqual(here.emptyings().filter(({ role }) => role === undefined).map(({ event, card, path, dispatch }) => ({ event, card, path, dispatch })), [{ event: 'workspace.emptied', card: NUMBER, path: here.workspace, dispatch: here.dispatched('engineer') }]);
  assert.deepEqual(here.said(first).filter((line) => line.includes('is finished with')), [], 'a directory emptied prints no line');
  here.agent.actions[NUMBER] = { engineer: { push: true } };
  let whole;
  const before = here.agent.runs().length;
  const second = await here.invoke();
  assert.equal(here.agent.runs().slice(before).filter(({ role }) => role === 'engineer').length, 1, second.stdout + second.stderr);
  whole = here.emptyings().filter(({ role }) => role === undefined);
  assert.deepEqual(whole.map(({ event }) => event), ['workspace.emptied', 'workspace.emptied']);
  assert.deepEqual(names(here.workspace), JUST_GIT);
  // A maker that answers by the pull request's description alone (`R-LOOP-33`) pushes nothing, and its settle moves the card too.
  here.agent.actions[NUMBER] = { engineer: {} };
  here.during.engineer = (given) => { build(given); altered(here.fake, ({ pullRequests }) => { pullRequests[0].body += '\nWith more said.'; }); };
  const third = await here.invoke();
  assert.equal(here.events().filter(({ event }) => event === 'review.described').length, 1, third.stdout + third.stderr);
  const last = here.emptyings().filter(({ role }) => role === undefined);
  assert.deepEqual(last.map(({ event }) => event), ['workspace.emptied', 'workspace.emptied', 'workspace.emptied']);
  assert.deepEqual(names(here.workspace), JUST_GIT);
});

/** The note a maker escalates its card with, posted on the card's issue. */
const escalating = (category) => async ({ fake, cwd, dispatch }) => {
  const body = ['I cannot meet acceptance item 1.', '```rigger-escalation', `category: ${category}`, 'item: 1', 'reason: The required condition failed.', `dispatch: ${dispatch}`, '```'].join('\n');
  const reply = await fake.store.answer(['api', `repos/acme/widgets/issues/${NUMBER}/comments`, '-X', 'POST', '-f', `body=${body}`], { cwd, now: () => '2026-10-29T12:00:00Z' });
  assert.equal(reply.status, 0, reply.stderr);
};

// The break: emptying at the maker's end, or at any move to Review, rather than at its own settle's.
// proves R-WORK-80
test('a card\'s workspace is kept, with nothing printed or recorded of it, where its maker\'s settle did not move the card to Review and answer', async (t) => {
  let moving = false;
  const cases = {
    'no pull request, the one it continued closed while it ran': { column: 'Coding', says: /opened no pull request from rigger-12/, from: 'Review', plan: { engineer: { push: true } },
      prepare: ({ consumer, fake }) => {
        const head = pushed(consumer);
        const revise = markerComment({ card: NUMBER, pull: 1012, head, body: ADMITTED, verdict: 'needs revision', items: ['unmet'], toSound: 'Say more.' });
        seedRepositoryAt(fake.statePath, { branches: [LINE], issues: [issueOf(card(NUMBER, 'Review'))], pullRequests: [pullAt(consumer, head, { comments: [revise] })] });
      },
      during: { engineer: ({ fake }) => altered(fake, ({ pullRequests: [pull] }) => { pull.closed = true; }) } },
    'more than one pull request': { column: 'Coding', says: /holds more than one open pull request/, plan: { engineer: { pr: true } }, answered: (args, fake) => {
      if (args[0] === 'pr' && args[1] === 'create') altered(fake, ({ pullRequests }) => pullRequests.push({ ...pullRequests[0], number: 900 }));
    } },
    'an escalation by the maker': { column: 'Owner', says: /escalated critical for acceptance item 1/, plan: { engineer: { pr: true } }, during: { engineer: escalating('critical') } },
    'an escalation by Rigger': { column: 'Owner', says: /escalated ambiguous by Rigger/, plan: { engineer: {} } },
    'a maker that exited non-zero': { column: 'Coding', says: /its maker exited 7/, plan: { engineer: { pr: true, exit: 7 } } },
    'a move the board refused': { column: 'Coding', says: /move from coding to review \(Review\) was refused/, plan: { engineer: { pr: true } }, answering: (args) => (moving && movesCard(args) ? { status: 1, stdout: '', stderr: 'HTTP 502' } : undefined), during: { engineer: () => { moving = true; } } },
    'a settle that failed after the board took the move': { column: 'Review', says: /moved from coding to review, and the event sink refused/, plan: { engineer: { pr: true } }, refuse: refusingAppend(({ event, to }) => event === 'transition' && to === 'review', 'the move') },
    'a move after a role an escalation went to': { column: 'Review', says: /role `pm` handled its escalation/, plan: { engineer: { pr: true }, pm: {} }, during: { engineer: escalating('ambiguous') }, over: { escalate: { ...template.escalate, ambiguous: 'pm' } }, role: true },
  };
  for (const [name, { column, says, from = 'Ready', role = false, answered, during = {}, ...given }] of Object.entries(cases)) await t.test(name, SETTLES_WITHIN, async () => {
    moving = false;
    const engineer = async (session) => {
      put(session.cwd, { 'notes.txt': 'the maker\'s\n' });
      await during.engineer?.(session);
    };
    const here = claimed({ column: from, during: { engineer }, ...given, ...(answered && { answered: (args) => answered(args, here.fake) }) });
    // The forge command that opens the pull request is the stand-in's own, so the store is watched for it.
    if (answered) {
      const { answer } = here.fake.store;
      here.fake.store.answer = async (args, context) => {
        const reply = await answer(args, context);
        answered(args, here.fake);
        return reply;
      };
    }
    const ran = await here.ran;
    const said = here.said(ran).join('\n');
    assert.match(said, says);
    assert.deepEqual(await here.columns(), { [NUMBER]: column }, said);
    assert.ok(existsSync(join(here.workspace, 'notes.txt')), said);
    assert.ok(existsSync(join(here.workspace, 'rigger.config.mjs')), said);
    assert.deepEqual(here.emptyings().filter(({ role: each }) => each === undefined), []);
    assert.doesNotMatch(said, /is finished with/);
    if (role) {
      // The role's own directory, and each dispatch's scratch directory, are other requirements'.
      assert.ok(existsSync(join(here.root, 'escalations', LINE, 'pm', 'main', 'rigger.config.mjs')), said);
      assert.equal(here.agent.runs().filter((run) => run.role === 'pm').length, 1);
    }
  });
});

// proves R-WORK-80
test('given two judges, the first judge\'s directory is emptied while the second still runs', SETTLES_WITHIN, async () => {
  let seen;
  const here = claimed({ judges: ['reviewer', 'architect'], during: {
    reviewer: ({ post }) => post(),
    architect: async ({ cwd, post }) => {
      await waitFor(() => here.emptyings().some(({ role }) => role === 'reviewer'));
      judgeEmptied(here.judge('reviewer'));
      seen = names(cwd);
      await post();
    },
  }, plan: { engineer: { pr: true } } });
  await here.ran;
  assert.ok(seen.includes('rigger.config.mjs'), 'the second judge\'s own directory was whole while it ran');
  judgeEmptied(here.judge('architect'));
});

// The break: judges made ready beside the emptying, which holds a build for each at once.
// proves R-WORK-80
test('the emptying of the workspace has ended before L1 is asked for any judge\'s directory, whether it empties the workspace or leaves it', async (t) => {
  for (const [outcome, files] of [['workspace.emptied', {}], ['workspace.left', { 'new.txt': 'new\n' }]]) await t.test(outcome, SETTLES_WITHIN, async () => {
    const asked = [];
    const here = claimed({ judges: ['reviewer', 'architect'], during: { engineer: ({ cwd }) => put(cwd, files), reviewer: ({ post }) => post(), architect: ({ post }) => post() }, plan: { engineer: { pr: true } },
      observe: ({ host }) => {
        const { spawn } = host;
        host.spawn = (command, args, options) => {
          if (command === 'git' && args.some((arg) => String(arg).includes(join('judges', LINE)))) asked.push(here.emptyings().filter(({ role }) => role === undefined).map(({ event }) => event));
          return spawn(command, args, options);
        };
      } });
    await here.ran;
    assert.ok(asked.length > 0);
    for (const each of asked) assert.deepEqual(each, [outcome]);
    const events = here.events();
    const making = events.findIndex(({ event, role }) => event === 'workspace.making' && role !== undefined);
    assert.ok(making > events.findIndex(({ event }) => event === outcome), 'and before L1 records making one');
  });
});

// The break: a read of the labels made for the emptying, on top of the one after each dispatch.
// proves R-WORK-80
test('one attempt with a maker and two judges reads the card\'s labels once after each dispatch, and never for an emptying', SETTLES_WITHIN, async () => {
  const reads = [];
  const here = claimed({ judges: ['reviewer', 'architect'], during: { reviewer: ({ post }) => post(), architect: ({ post }) => post() }, plan: { engineer: { pr: true } }, answered: (args) => { if (readsLabels(args)) reads.push(args); } });
  await here.ran;
  assert.equal(here.agent.runs().length, 3);
  assert.equal(here.emptyings().length, 3);
  assert.equal(reads.length, 3);
});

// proves R-WORK-80
test('where the read of the labels as a dispatch ends fails, the directory it finished with is kept, and the next is emptied once a later read succeeds', async (t) => {
  for (const [name, failing, events] of [
    ['the maker\'s', 1, [['workspace.left', undefined], ['workspace.emptied', 'reviewer']]],
    ['the judge\'s', 2, [['workspace.emptied', undefined], ['workspace.left', 'reviewer']]],
  ]) await t.test(name, SETTLES_WITHIN, async () => {
    let working = false;
    let reads = 0;
    const answering = (args) => {
      if (!working || !readsLabels(args)) return undefined;
      reads += 1;
      return reads === failing ? { status: 1, stdout: '', stderr: 'HTTP 502' } : undefined;
    };
    const here = claimed({ during: { engineer: () => { working = true; }, reviewer: ({ post }) => post() }, answering });
    const ran = await here.ran;
    assert.equal(here.events().filter(({ event }) => event === 'labels.unread').length, 1, here.said(ran).join('\n'));
    assert.deepEqual(here.emptyings().map(({ event, role }) => [event, role]), events);
    assert.equal(here.emptyings().find(({ event }) => event === 'workspace.left').reason, `the latest read of card #${NUMBER}'s labels failed`);
  });
});

// The break: a read of the labels made for the emptying by a Temporal activity, or one that failed taken for no label.
// proves R-WORK-80
test('on Temporal\'s activities, one attempt with a maker and two judges reads the labels once after each dispatch and never for an emptying, and a failed read keeps the directory it finished with alone', async (t) => {
  for (const [name, failing] of [['every read succeeds', 0], ['the maker\'s read fails', 1], ['the first judge\'s read fails', 2], ['the second judge\'s read fails', 3]]) await t.test(name, SETTLES_WITHIN, async () => {
    const consumer = consumerRepository();
    const head = pushed(consumer);
    const { asked, workspace, judge } = await standing(consumer, { head });
    rmSync(join(workspace, 'built.o'));
    const { path: architect } = await makeJudgeDirectory({ ...asked, role: 'architect', head });
    const paths = [workspace, judge, architect];
    let reads = 0;
    const kinds = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer', 'architect'], provisioning: [] } };
    const roles = Object.fromEntries(['engineer', 'reviewer', 'architect'].map((role) => [role, { agent: `.claude/agents/${role}.md`, timeout: 7_200_000 }]));
    const here = activitiesWorld({ kinds, handed: { roles, provisioning: {} }, maker: () => ({ tip: head }), dispatching: {
      workspace: async () => ({ path: workspace, branch: LINE, scratch: '/scratch', repository: consumer }),
      judgeDirectory: async (card, role) => { const path = join(dirname(judge), role); return { path, main: join(path, 'main'), head: join(path, 'head'), scratch: '/scratch', repository: consumer }; },
      removeDirectories: async () => {}, contact: async () => true, after: () => () => {}, emptyDirectory: emptyingHandle(asked),
      role: async ({ answer, cwd }) => ({ command: '/agent', args: [], cwd, workspace: cwd, scratch: '/scratch/one', env: {}, timeout: answer.timeout }),
      dispatch: async () => ({ exit: 0, stdout: Buffer.from(''), stderr: Buffer.from('') }),
      l2: { carriesEscalation: async () => { reads += 1; if (reads === failing) throw new Error('HTTP 502'); return false; } },
    } });
    const env = new MockActivityEnvironment({ heartbeatTimeoutMs: 60_000, startToCloseTimeoutMs: 3_600_000, currentAttemptScheduledTimestampMs: NOW });
    const act = (activity, input = {}) => env.run(activity, { card: NUMBER, interval: 48_000, ...input });
    await act(here.acts.decide);
    await act(here.acts.changeColumn);
    await act(here.dispatches.prepareWorkspace);
    await act(here.dispatches.dispatchRole);
    here.alter((repository) => Object.assign(repository, { branches: [LINE], rules: { main: [] }, mergeable: { 1012: 'MERGEABLE' }, pullRequests: [pullAt(consumer, head)] }));
    assert.equal((await act(here.acts.settleMaker)).outcome, 'review');
    await act(here.dispatches.removeWorkspace, { finished: true });
    await act(here.acts.decide);
    for (const role of ['reviewer', 'architect']) {
      await act(here.dispatches.prepareWorkspace, { judge: role });
      await act(here.dispatches.dispatchRole, { judge: role });
      await act(here.acts.settleJudge, { judge: role });
      await act(here.dispatches.removeWorkspace, { finished: true, judge: role });
    }
    assert.equal(here.events().filter(({ layer, event }) => layer === 'L3' && event === 'dispatch').length, 3, 'the premise, a maker and two judges');
    assert.equal(reads, 3);
    assert.deepEqual(here.calls.filter(({ args }) => readsLabels(args)), [], 'and nothing else read the card\'s labels by itself');
    for (const [at, path] of paths.entries()) {
      for (const tree of at === 0 ? [path] : [join(path, 'main'), join(path, 'head')]) {
        if (at + 1 === failing) assert.ok(existsSync(join(tree, 'rigger.config.mjs')), `${tree} is kept`);
        else assert.deepEqual(names(tree), JUST_GIT, tree);
      }
    }
    assert.deepEqual(asked.record().filter(({ event }) => event === 'workspace.left').map(({ path, reason }) => [path, reason]), failing === 0 ? [] : [[paths[failing - 1], `the latest read of card #${NUMBER}'s labels failed`]]);
  });
});

// proves R-WORK-80
test('of a card\'s label reads made at once, the last begun of those that have ended says whether the labels were read', async (t) => {
  // Each read is named by its place in the order they began, and listed in the order they end.
  for (const [name, ends, unread] of [
    ['an earlier fails after a later succeeded', [[2, true], [1, false]], [false, false]],
    ['an earlier succeeds after a later failed', [[2, false], [1, true]], [true, true]],
    ['a later succeeds after an earlier failed', [[1, false], [2, true]], [true, false]],
    ['a later fails after an earlier succeeded', [[1, true], [2, false]], [false, true]],
    ['the first fails last, after the third failed and the second succeeded', [[3, false], [2, true], [1, false]], [true, true, true]],
  ]) await t.test(name, async () => {
    const latest = {};
    const reads = ends.map(() => Promise.withResolvers());
    const ended = reads.map(({ promise }, at) => scratchEnded({ path: '/scratch', card: NUMBER, role: 'reviewer', dispatch: `d-${at + 1}`, latest, l2: { carriesEscalation: () => promise }, removeScratch: async () => {}, sink: { emitter: () => ({ emit() {} }) } }));
    for (const [at, [began, succeeds]] of ends.entries()) {
      if (succeeds) reads[began - 1].resolve(false);
      else reads[began - 1].reject(new Error('HTTP 502'));
      await ended[began - 1];
      assert.equal(labelsUnread(latest), unread[at], `once read ${began} ended`);
    }
  });
});

// proves R-WORK-80
test('rigger once and rigger run print one line for each directory kept at its moment, with the card, the path, a judge\'s role and why, and record it with the same path and reason', async (t) => {
  for (const [name, verb] of [['once', onceVerb], ['run', runVerb]]) await t.test(name, SETTLES_WITHIN, async () => {
    const files = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((each) => [`${each}.txt`, each]));
    const here = claimed({ verb, plan: { engineer: { pr: true } }, during: { engineer: ({ cwd }) => put(cwd, files), reviewer: async ({ cwd, post, consumer }) => {
      lockWorktreeAt(consumer, cwd, 'mine');
      await post();
    } } });
    const ran = await here.ran;
    const lines = here.said(ran).filter((line) => line.includes('is finished with'));
    const work = 'it holds work the pull request lacks: uncommitted or untracked files a.txt, b.txt, c.txt and 2 more';
    assert.equal(lines.length, 2, here.said(ran).join('\n'));
    assert.equal(lines[0], `rigger ${name}: card #12's workspace, ${here.workspace}, is finished with and was kept: ${work}`);
    assert.ok(lines[1].startsWith(`rigger ${name}: card #12's judge \`reviewer\`'s directory, ${here.judge()}, is finished with and was kept: `), lines[1]);
    assert.match(lines[1], /locked with the reason "mine", so L1 leaves it as it is$/);
    const left = here.emptyings();
    assert.deepEqual(left.map(({ event, card, path, role, reason }) => ({ event, card, path, role, reason })), [
      { event: 'workspace.left', card: 12, path: here.workspace, role: undefined, reason: work },
      { event: 'workspace.left', card: 12, path: here.judge(), role: 'reviewer', reason: lines[1].split('was kept: ')[1] },
    ]);
    assert.ok(existsSync(join(here.workspace, 'e.txt')));
    judgeWhole(here.judge());
  });
});

// proves R-WORK-80, R-RECORD-9
test('where the sink refuses workspace.emptied, the directory stays emptied and once prints what went unrecorded, and the next event Rigger must record, refused too, stops the card there', async (t) => {
  for (const also of [false, true]) await t.test(also ? 'the next event is refused too' : 'that event alone', SETTLES_WITHIN, async () => {
    let refusing = false;
    const here = claimed({ refuse: refusingAppend(({ event }) => {
      if (event === 'workspace.emptied') refusing = true;
      return event === 'workspace.emptied' || (also && refusing);
    }, 'an event') });
    const ran = await here.ran;
    const said = here.said(ran);
    assert.deepEqual(names(here.workspace), JUST_GIT);
    assert.equal(said.filter((line) => line.startsWith('rigger once: the sink refused workspace.emptied as card #12\'s workspace was emptied, so it went unrecorded: ') && line.includes('EACCES')).length, 1, said.join('\n'));
    const judged = here.agent.runs().filter(({ role }) => role === 'reviewer').length;
    assert.equal(judged, also ? 0 : 1);
    if (also) assert.notEqual(ran.code, 0);
    else assert.equal(said.filter((line) => line.startsWith('rigger once: the sink refused workspace.emptied as card #12\'s judge `reviewer`\'s directory was emptied')).length, 1, said.join('\n'));
  });
});

/** What a run decided and did, without what names its own directories, ids or times. */
async function outcomes(here) {
  const events = here.events().filter(({ layer }) => ['L2', 'L3'].includes(layer));
  const state = JSON.parse(readFileSync(here.fake.statePath, 'utf8')).repository;
  return {
    columns: await here.columns(),
    verdicts: state.pullRequests[0].comments.map(({ body }) => parseMarker(body, 1).marker?.verdict),
    labels: state.issues[0].labels,
    runs: here.agent.runs().map(({ role }) => role),
    decided: events.map(({ layer, event, role, from, to, cause, action, decision, verdict, exit }) => ({ layer, event, role, from, to, cause, action, decision, verdict, exit })),
  };
}

/** What git lists of each worktree at or below `directory`, each read again from the worktree itself. */
const registeredTrees = (here, directory) => worktreeList(here.consumer).split('\n\n').filter((each) => each.startsWith(`worktree ${directory}`))
  .map((each) => [each, gitIn(each.split('\n')[0].slice('worktree '.length), 'rev-parse', '--absolute-git-dir', 'HEAD')]);

/** Checks a run in which each step of emptying the directory `which` names fails, in turn, against one where it succeeds. */
const failingSteps = (which) => async (t) => {
  /** One run, `fail` handed the host as the last forge command before this emptying is answered, and `heal` run as its event is recorded. */
  const running = async ({ fail = () => {}, heal = () => {}, refuse = false } = {}) => {
    let judged = false;
    let failing = false;
    let host;
    let advance;
    let git = 0;
    const here = claimed({ during: { engineer: () => { judged = false; }, reviewer: () => { judged = true; } },
      observe: (given) => {
        ({ host, advance } = given);
        const { spawn } = host;
        host.spawn = (command, args, options) => {
          if (command !== 'git' || !failing) return spawn(command, args, options);
          git += 1;
          return host.failGit?.(git, args, (changed = args) => spawn(command, changed, options)) ?? spawn(command, args, options);
        };
      },
      answered: (args) => {
        if (failing || !(which === 'workspace' ? !judged && movesCard(args) && here.agent.runs().length > 0 : judged && readsComments(args))) return;
        failing = true;
        fail({ host, advance, here });
      },
      refuse: (event) => {
        if (!failing || !['workspace.emptied', 'workspace.left'].includes(event.event)) return;
        if (event.role !== (which === 'workspace' ? undefined : 'reviewer')) return;
        failing = false;
        heal({ here });
        if (refuse) throw new Error('ENOSPC');
      } });
    const ran = await here.ran;
    return { here, ran, git, outcome: await outcomes(here), event: here.emptyings().find(({ role }) => role === (which === 'workspace' ? undefined : 'reviewer')) };
  };
  const whole = await running();
  assert.equal(whole.event.event, 'workspace.emptied', whole.here.said(whole.ran).join('\n'));
  assert.ok(whole.git >= 3, `${whole.git} git reads`);
  const checked = async (name, given, recorded = 'workspace.left') => t.test(name, SETTLES_WITHIN, async () => {
    const { here, ran, outcome, event } = await running(given);
    assert.equal(event?.event ?? null, recorded, here.said(ran).join('\n'));
    assert.deepEqual(outcome, whole.outcome);
    assert.equal(ran.code, whole.ran.code, here.said(ran).join('\n'));
  });
  const record = ({ here }) => recordPath(join(here.consumer, '.rigger'));
  await checked('the record of process groups cannot be read', { fail: (given) => chmodSync(record(given), 0o000), heal: (given) => chmodSync(record(given), 0o644) });
  for (let nth = 1; nth <= whole.git; nth += 1) {
    await checked(`git read ${nth} of ${whole.git}`, { fail: ({ host }) => { host.failGit = (count, args, start) => (count === nth ? start(['no-such-command']) : undefined); } });
  }
  if (which === 'workspace') await checked('a git read warns', { fail: ({ host }) => { host.failGit = (count, args, start) => {
    if (!args.includes('ls-files')) return undefined;
    const child = start();
    child.stderr.unshift('warning: could not open directory\n');
    return child;
  }; } });
  let unlink;
  // Healed at the test's end too, since a run that records no event of the emptying never heals it.
  t.after(() => unlink?.mock.restore());
  await checked('a delete', { fail: () => { unlink = mock.method(promises, 'unlink', async () => { throw new Error('EPERM: operation not permitted'); }); }, heal: () => unlink.mock.restore() });
  await checked('the event', { refuse: true }, null);
  for (const phase of ['the wait for L0\'s git queue', 'the git reads', ...(which === 'workspace' ? ['the search for another repository'] : []), 'the emptying']) {
    await t.test(`its time ran out in ${phase}`, SETTLES_WITHIN, async () => {
      const changes = [];
      const mocks = [];
      let release = () => {};
      let there;
      const fail = ({ host, advance, here }) => {
        const directory = which === 'workspace' ? here.workspace : here.judge();
        there = { directory, queueEmpty: () => workspaces({ host, repository: here.consumer, emitter: { emit() {} } }).topLevel(), before: held(directory), registered: registeredTrees(here, directory) };
        const passed = () => advance(120_000);
        const under = (path) => path === directory || String(path).startsWith(`${directory}/`);
        for (const name of ['unlink', 'rmdir', 'chmod']) {
          const real = promises[name];
          mocks.push(mock.method(promises, name, async (path, ...rest) => {
            if (under(path) && changes.push(`${name} ${path}`) === 2 && phase === 'the emptying') await passed();
            return real(path, ...rest);
          }));
        }
        if (phase === 'the search for another repository') {
          const real = promises.readdir;
          let searched = false;
          mocks.push(mock.method(promises, 'readdir', async (path, ...rest) => {
            if (under(path) && !searched) { searched = true; await passed(); }
            return real(path, ...rest);
          }));
        }
        if (phase === 'the git reads') host.failGit = (count) => { if (count === whole.git) advance(120_000); };
        if (phase === 'the wait for L0\'s git queue') {
          // Another git call holds the queue until this emptying has answered.
          const other = fakeHost({ table: [{ pid: 41, group: 41, ppid: 17, state: 'S', name: 'git', command: 'git', started: 'Thu Oct 29 12:00:00 2026' }], starts: [{ pid: 41 }] });
          Object.assign(other.host, { spawn: other.scriptedChild, stat: host.stat, realpath: host.realpath, access: host.access });
          const running = workspaces({ host: other.host, repository: here.consumer, emitter: { emit() {} } }).listing().catch(() => {});
          release = () => { other.host.signal(-41, 'SIGKILL'); return running; };
          const { schedule } = host.clock;
          host.clock.schedule = (done, delay) => {
            const timer = schedule(done, delay);
            if (delay === 120_000) { host.clock.schedule = schedule; setImmediate(passed); }
            return timer;
          };
        }
      };
      try {
        const { here, ran, outcome, event } = await running({ fail, heal: () => release() });
        assert.equal(event?.reason, 'the time L1 gives an emptying, 120000 ms, ran out', here.said(ran).join('\n'));
        assert.deepEqual(outcome, whole.outcome);
        assert.ok(outcome.runs.includes('reviewer'), 'the judge was dispatched');
        // A judge's emptying is the run's last work, so what it might still do is waited for.
        await drained(there.queueEmpty);
        assert.equal(changes.length, phase === 'the emptying' ? 2 : 0, changes.join('\n'));
        if (phase !== 'the emptying') assert.deepEqual(held(there.directory), there.before);
        assert.deepEqual(registeredTrees(here, there.directory), there.registered);
        assert.ok(there.registered.length > 0);
      } finally {
        for (const each of mocks) each.mock.restore();
      }
    });
  }
};

// The break: a failure of the emptying thrown into the maker's settle.
// proves R-WORK-80
test('whichever step of emptying a workspace fails, the verdict, the column, L2\'s next action and the dispatches that follow are those of a run where it succeeds', failingSteps('workspace'));

// The break: a failure of the emptying thrown into the judge's outcome.
// proves R-WORK-80
test('whichever step of emptying a judge\'s directory fails, the verdict, the column, L2\'s next action and the dispatches that follow are those of a run where it succeeds', failingSteps('judge'));

/**
 * The directories an earlier Rigger made for card 12 in `consumer`, each whole: its workspace at
 * `head`, judge `reviewer`'s and escalation role `pm`'s, made by L1 with what a build leaves in each.
 * `root` and `topic` are the config's. Answers their paths, and `asked`, what L1 was handed.
 */
async function standing(consumer, { root = join(dirname(consumer), 'widgets-worktrees'), topic = 'rigger-{number}', head } = {}) {
  const { host } = loopAgent(manualClock());
  Object.assign(host, { execFile: listingCommandLines([]).execFile, pid: () => process.pid, uid: () => process.getuid() });
  const state = join(consumer, '.rigger');
  const sink = openSink({ directory: state, run: 'r-earlier', now: () => START });
  const record = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  const asked = { host, state, root, topic, card: NUMBER, repository: consumer, sink, record };
  const { path: workspace } = await makeWorkspace({ ...asked, head });
  const at = head ?? gitIn(workspace, 'rev-parse', 'HEAD').trim();
  const { path: judge } = await makeJudgeDirectory({ ...asked, role: 'reviewer', head: at });
  const { path: escalation } = await makeEscalationDirectory({ ...asked, role: 'pm', head: at });
  for (const path of [workspace, join(judge, 'head'), join(escalation, 'main')]) put(path, { 'built.o': 'built\n' });
  return { asked, workspace, judge, escalation };
}

/** The maker's commit for card 12, pushed to its branch from a checkout of `consumer`'s main line, as its SHA. */
function pushed(consumer) {
  const tree = gitIn(consumer, 'rev-parse', 'HEAD^{tree}').trim();
  const commit = gitIn(consumer, 'commit-tree', '-p', 'HEAD', '-m', 'the work', tree).trim();
  gitIn(consumer, 'push', '-q', 'origin', `${commit}:refs/heads/${LINE}`);
  return commit;
}

/** Pull request #1012 from the card's branch at `head`, holding `comments` and `over`. */
const pullAt = (consumer, head, { comments = [], ...over } = {}) => ({ number: 1012, head: LINE, sha: head, mergeBase: gitIn(consumer, 'rev-parse', 'HEAD').trim(), diff: '', comments, ...over });
const soundAt = (head, role = 'reviewer') => markerComment({ card: NUMBER, pull: 1012, head, body: ADMITTED, role });

const CI = { main: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'ci' }] } }] };
const labelledRoles = (key, values) => ({ roles: { ...template.roles, engineer: { ...template.roles.engineer, [key]: values } } });

/**
 * The rows of `R-WORK-79`'s table marked in, by row or by one way it names. `seeded` is what the
 * forge holds, handed the consumer and the maker's pushed commit. `removed` is whether its directories
 * go; `says` is what the verb prints of the state, so a row is known to have been met.
 */
const STOPPED = {
  'its pull request merged': { column: 'Review', seeded: (consumer, head) => ({ pullRequests: [pullAt(consumer, head, { merged: true })] }), removed: true, ends: 'Done', says: /move.*done/ },
  'its pull request closed without merging': { column: 'Owner', seeded: (consumer, head) => ({ pullRequests: [pullAt(consumer, head, { closed: true })] }), removed: true, says: /#12/ },
  'moved to Done by a person before Rigger read the merge': { column: 'Done', seeded: (consumer, head) => ({ pullRequests: [pullAt(consumer, head, { merged: true })] }), says: /no card was pullable/ },
  'moved to Done with no merge': { column: 'Done', seeded: (consumer, head) => ({ pullRequests: [pullAt(consumer, head)] }), says: /no card was pullable/ },
  ...Object.fromEntries(['Ready', 'Coding', 'Review', 'Owner'].map((column) => [`the escalation label, in ${column}`, { column, labels: ['type:change', 'rigger:escalated'], seeded: (consumer, head) => ({ pullRequests: [pullAt(consumer, head, { comments: [soundAt(head)] })] }), says: /no card was pullable/ }])),
  'its issue closed, in Done': { column: 'Done', seeded: () => ({ issueStates: { [NUMBER]: 'closed' } }), says: /no card was pullable/ },
  'its issue closed, in Owner': { column: 'Owner', judges: ['reviewer', 'owner'], seeded: (consumer, head) => ({ issueStates: { [NUMBER]: 'closed' }, pullRequests: [pullAt(consumer, head, { comments: [soundAt(head)] })] }), says: /no card was pullable/ },
  'taken off the board': { offBoard: true, says: /no card was pullable/ },
  'admission closed by a hold': { column: 'Ready', closer: 'hold-a1-issue-55.json', says: /admission is closed/ },
  'admission closed by the owner\'s pause': { column: 'Ready', closer: 'owner-a1.json', says: /admission is closed/ },
  'refused for its acceptance\'s form': { column: 'Ready', body: 'Why this matters, and nothing more.', says: /#12 escalated ambiguous/ },
  'refused for its kinds': { column: 'Ready', labels: ['type:change', 'type:spec'], says: /#12.*kind/ },
  'refused for its tiers': { column: 'Ready', labels: ['type:change', 'tier:a', 'tier:b'], over: labelledRoles('labels', { 'tier:a': 'standard', 'tier:b': 'high' }), says: /#12.*tier/ },
  'refused for its providers': { column: 'Ready', labels: ['type:change', 'on:a', 'on:b'], over: labelledRoles('providerLabels', { 'on:a': 'claude', 'on:b': 'codex' }), says: /#12.*provider/ },
  'waiting for the owner\'s verdict': { column: 'Owner', judges: ['reviewer', 'owner'], seeded: (consumer, head) => ({ pullRequests: [pullAt(consumer, head, { comments: [soundAt(head)] })], mergeable: { 1012: 'MERGEABLE' } }), says: /no card was pullable/ },
  'its required checks still running': { column: 'Review', seeded: (consumer, head) => ({ rules: CI, pullRequests: [pullAt(consumer, head, { comments: [soundAt(head)] })], mergeable: { 1012: 'MERGEABLE' }, checks: { [head]: [{ name: 'ci', status: 'in_progress', conclusion: null }] } }), says: /no card was pullable/ },
  'its required checks not passing': { column: 'Review', seeded: (consumer, head) => ({ rules: CI, pullRequests: [pullAt(consumer, head, { comments: [soundAt(head)] })], mergeable: { 1012: 'MERGEABLE' }, checks: { [head]: [{ name: 'ci', status: 'completed', conclusion: 'failure' }] } }), says: /no card was pullable/ },
  'its mergeability unknown': { column: 'Review', seeded: (consumer, head) => ({ pullRequests: [pullAt(consumer, head, { comments: [soundAt(head)] })], mergeable: { 1012: 'UNKNOWN' } }), says: /no card was pullable/ },
};

// Rows that wait, and a card a person or an earlier Rigger moved to Review, are R-WORK-80's too:
// nothing there is a moment to empty a directory.
// proves R-WORK-79, R-WORK-80
test('each directory of a card that stopped being worked is removed or still there, whole, as each row of R-WORK-79\'s table marked in says', async (t) => {
  for (const [row, { column = 'Ready', seeded, removed = false, ends, says, closer, offBoard = false, ...given }] of Object.entries(STOPPED)) await t.test(row, SETTLES_WITHIN, async () => {
    let made;
    let before;
    const here = claimed({ column, plan: {}, ...given, prepare: async ({ consumer, fake }) => {
      const head = pushed(consumer);
      made = await standing(consumer);
      before = Object.fromEntries(['workspace', 'judge', 'escalation'].map((which) => [which, held(made[which])]));
      const issues = JSON.parse(readFileSync(fake.statePath, 'utf8')).repository.issues;
      seedRepositoryAt(fake.statePath, { branches: [LINE], issues, ...seeded?.(consumer, head) });
      if (offBoard) altered(fake, (repository, state) => { state.model.items = []; });
      if (closer) seed(join(consumer, '.rigger'), closer, closerText());
    } });
    const ran = await here.ran;
    const said = here.said(ran).join('\n');
    assert.match(said, says);
    assert.deepEqual(here.agent.runs(), [], said);
    for (const which of ['workspace', 'judge', 'escalation']) {
      if (removed) assert.equal(existsSync(made[which]), false, which);
      else assert.deepEqual(held(made[which]), before[which], which);
    }
    assert.deepEqual(here.emptyings(), []);
    if (ends !== undefined) assert.deepEqual(await here.columns(), { [NUMBER]: ends });
  });
});

// The break: emptying wherever Rigger moves a card to Review, rather than in its maker's settle.
// proves R-WORK-80
test('a card a later run moves to Review, its panel having lapsed, keeps its workspace whole', SETTLES_WITHIN, async () => {
  let made;
  let before;
  const here = claimed({ column: 'Owner', judges: ['reviewer', 'owner'], plan: { reviewer: { findings: true } }, prepare: async ({ consumer, fake }) => {
    const head = pushed(consumer);
    made = await standing(consumer, { head });
    before = held(made.workspace);
    seedRepositoryAt(fake.statePath, { branches: [LINE], issues: [issueOf(card(NUMBER, 'Owner'))], pullRequests: [pullAt(consumer, head)] });
  } });
  const said = here.said(await here.ran).join('\n');
  assert.ok(here.events().some(({ event, from, to }) => event === 'transition' && from === 'owner' && to === 'review'), said);
  assert.deepEqual(held(made.workspace), before);
  assert.deepEqual(here.emptyings().filter(({ role }) => role === undefined), []);
});

/** Each way a card stops at an attempt: the git and agent starts that are changed, what L2 decided, and what the verb says. */
const STOPS = {
  'two attempts failing in different host ways': { decided: ['again', 'stop'], says: /stopped after 2 attempts/, remade: true, starts: () => {
    let adds = 0;
    // The first attempt's workspace cannot be added, and the second's maker cannot be started.
    return (command, args) => {
      if (command === 'claude') throw Object.assign(new Error('spawn claude ENOENT'), { code: 'ENOENT', syscall: 'spawn claude' });
      return args.includes('add') && args.includes('worktree') && (adds += 1) === 1 ? ['no-such-command'] : args;
    };
  } },
  // The verb refuses a topic git refuses for card 1, so git is asked here about another branch than the topic's.
  'a branch name git refuses': { decided: ['stop'], says: /git refuses as a branch name/, starts: () => (command, args) => args.map((arg) => (args.includes('check-ref-format') && arg === LINE ? 'rigger..12' : arg)) },
};

// proves R-WORK-79
test('a card that stops at an attempt for the host, its branch name or its worktree root keeps every directory whole', async (t) => {
  for (const [name, { decided, says, remade = false, starts }] of Object.entries(STOPS)) await t.test(name, SETTLES_WITHIN, async () => {
    let made;
    let before;
    const here = claimed({ plan: {}, prepare: async ({ consumer }) => {
      made = await standing(consumer);
      before = [made.workspace, made.judge, made.escalation].map((path) => held(path));
    }, observe: ({ host }) => {
      const { spawn } = host;
      const changed = starts();
      host.spawn = (command, args, options) => spawn(command, changed(command, args), options);
    } });
    const said = here.said(await here.ran).join('\n');
    assert.match(said, says);
    assert.deepEqual(here.events().filter(({ event }) => event === 'attempt.decided').map(({ decision }) => decision), decided, said);
    // The second attempt replaced the workspace, and what it made is what is kept.
    if (remade) assert.ok(existsSync(join(made.workspace, 'rigger.config.mjs')));
    else assert.deepEqual(held(made.workspace), before[0]);
    assert.deepEqual([made.judge, made.escalation].map((path) => held(path)), before.slice(1));
    assert.deepEqual(here.emptyings(), []);
  });
  // The verb resolves the config's root, so only a loop handed another meets this one.
  await t.test('a worktree root that is no absolute path', SETTLES_WITHIN, async () => {
    const consumer = consumerRepository();
    const made = await standing(consumer);
    const before = [made.workspace, made.judge, made.escalation].map((path) => held(path));
    const { root, ...asked } = made.asked;
    const built = controlledWorld({ cards: [NUMBER], workspace: await workspaceHandle({ ...asked, root: basename(root) }) });
    const [ended] = await Promise.allSettled([built.loop.pull()]);
    assert.equal(ended.status, 'rejected');
    assert.deepEqual(built.events().filter(({ event }) => event === 'attempt.decided').map(({ decision }) => decision), ['stop']);
    assert.match(JSON.stringify(built.events().find(({ event }) => event === 'attempt.failed')), /ROOT_NOT_ABSOLUTE/);
    assert.deepEqual([made.workspace, made.judge, made.escalation].map((path) => held(path)), before);
  });
});

// proves R-WORK-79
test('a card a run held up by a clock trigger has set aside keeps its directories while the skip lasts', SETTLES_WITHIN, async () => {
  const clock = manualClock();
  const world = keptUpRunVerb({ items: [card(NUMBER, 'Ready')], plan: { [NUMBER]: { engineer: { exit: 7 } } }, clock, verb: async (options) => {
    made = await standing(options.target);
    before = [made.judge, made.escalation].map((path) => held(path));
    return runVerb(options);
  } });
  let made;
  let before;
  try {
    const events = () => (existsSync(streamPath(join(world.consumer, '.rigger'))) ? readEvents(join(world.consumer, '.rigger')) : []);
    const pulls = () => events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').length;
    await waitFor(() => events().some(({ event }) => event === 'slot.release'));
    const workspace = held(made.workspace);
    assert.ok(Object.keys(workspace).includes('rigger.config.mjs'));
    const seen = pulls();
    await clock.advance(clock.now() + 1000);
    await waitFor(() => pulls() > seen);
    assert.equal(world.agent.runs().length, 1, 'the card is skipped');
    assert.deepEqual(held(made.workspace), workspace);
    assert.deepEqual([made.judge, made.escalation].map((path) => held(path)), before);
    assert.deepEqual(events().filter(({ event }) => event === 'workspace.emptied'), []);
  } finally {
    await world.ended();
  }
});

// The break: a next start that finishes an emptying it finds half done, or a next use that refuses it.
// proves R-WORK-80, R-WORK-13, R-WORK-20
test('an emptying stopped partway by the engine\'s own end is taken no further by the next start, and the next use of each path replaces it', SETTLES_WITHIN, async () => {
  let made;
  let partly;
  let head;
  /** The commit the worktree at `path` holds, and every file there that differs from it: gone, changed, or not in it, ignored or not. */
  const checkout = (path) => ({ at: gitIn(path, 'rev-parse', 'HEAD').trim(), differing: [...gitIn(path, 'diff', '--name-only', 'HEAD').split('\n'), ...gitIn(path, 'ls-files', '--others').split('\n')].filter((each) => each !== '' && !each.startsWith('.claude-tmp/')) });
  const here = claimed({ column: 'Review', plan: {}, judges: ['reviewer', 'owner'], during: { reviewer: ({ cwd }) => { judged = ['main', 'head'].map((tree) => checkout(join(dirname(cwd), tree))); }, engineer: ({ cwd }) => { worked = checkout(cwd); } }, prepare: async ({ consumer, fake }) => {
    head = pushed(consumer);
    made = await standing(consumer, { head });
    // The engine's process ends as its second delete is under way: that call never answers.
    for (const [path, over] of [[made.workspace, { head, provider: 'claude' }], [made.judge, { role: 'reviewer' }]]) {
      put(path === made.judge ? join(path, 'main') : path, { '.gitignore': 'one/\ntwo/\n', 'one/a': 'a\n', 'two/b': 'b\n' });
      gitIn(path === made.judge ? join(path, 'main') : path, 'add', '.gitignore');
      if (path === made.workspace) {
        rmSync(join(path, 'built.o'));
        gitIn(path, 'commit', '-qm', 'the rules');
        gitIn(path, 'push', '-q', 'origin', `HEAD:refs/heads/${LINE}`);
        head = gitIn(path, 'rev-parse', 'HEAD').trim();
        over.head = head;
      }
      let deletes = 0;
      const reached = Promise.withResolvers();
      const unlink = async (at) => {
        deletes += 1;
        if (deletes < 2) return promises.unlink(at);
        reached.resolve();
        return new Promise(() => {});
      };
      const running = emptyDirectory({ ...made.asked, escalated: false, ...over, files: { ...promises, unlink } });
      await Promise.race([reached.promise, running.then((answer) => { throw new Error(`the emptying answered ${JSON.stringify(answer)}`); })]);
    }
    partly = [made.workspace, made.judge].map((path) => held(path));
    for (const tree of [made.workspace, join(made.judge, 'main'), join(made.judge, 'head')]) assert.ok(checkout(tree).differing.length > 0, `what is left at ${tree} is no fresh checkout`);
    seedRepositoryAt(fake.statePath, { branches: [LINE], issues: [issueOf(card(NUMBER, 'Review'))], pullRequests: [pullAt(consumer, head, { comments: [soundAt(head)] })] });
  } });
  let judged;
  let worked;
  await here.ran;
  assert.deepEqual([made.workspace, made.judge].map((path) => held(path)), partly, 'the next start deletes nothing more');
  altered(here.fake, ({ pullRequests: [pull] }, state) => {
    pull.comments = [];
    state.writes = [];
    state.model.items[0].column = 'Review';
  });
  await here.invoke();
  assert.deepEqual(judged?.map(({ differing }) => differing), [[], []], 'each worktree of the judge\'s next directory is a fresh checkout');
  assert.equal(judged[1].at, head);
  altered(here.fake, ({ pullRequests: [pull] }) => { pull.comments = [markerComment({ card: NUMBER, pull: 1012, head, body: ADMITTED, verdict: 'needs revision', items: ['unmet'], toSound: 'Say more.' })]; });
  const again = await here.invoke();
  assert.deepEqual(worked, { at: head, differing: [] }, `the card's next workspace is a fresh checkout: ${again.stdout}${again.stderr}`);
});
