// ABOUTME: Tests when a run with no clock trigger takes up again a card it set aside: `run` driven over
// the fake forge, real git and logical agents, with the owner's label removal made while it is up.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { once } from '../src/cli/once.mjs';
import { run } from '../src/cli/run.mjs';
import { removeClosers, seed as seedCloser } from './admission-world.mjs';
import { ANSWERED, ESCALATED, askedMarker, failedRead, issueOf, mainHead, pushLine, ruling } from './answered-escalation-world.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { gitIn } from './git-repository.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalUntil, optionalWorld } from './optional-config-world.mjs';
import { ADMITTED, REPO, card } from './verb-consumer.mjs';

/**
 * A higher-ranked card, the card the run sets aside, the card in work while the owner answers, and
 * the cards waiting in Ready, in the order Rigger pulls cards of one column.
 */
const [H, S, M, L, N, K] = [9, 10, 11, 12, 13, 14];

/** The pull request open from S's line of work, where a test's forge holds one. */
const PULL = 101;

/** A maker that exits non-zero having pushed nothing, so the run is done with its card (`R-LOOP-19`), or a judge that leaves no marker. */
const FAILS = { exit: 1 };

/** The escalation note a maker posts, in the form its instruction gives, under its dispatch id. */
const noteUnder = (dispatch) => ['```rigger-escalation', 'category: ambiguous', 'item: 1', 'reason: Which blue is meant?', `dispatch: ${dispatch}`, '```', ''].join('\n');

/** A maker that posts its escalation note, pushes nothing and exits `exit`. */
const escalates = (exit = 0) => async ({ request, number, world }) => {
  const note = join(world.directory, `note-${number}.md`);
  writeFileSync(note, noteUnder(/^dispatch: (d-\S+)$/m.exec(request.input)[1]));
  await world.gh('issue', 'comment', String(number), '--body-file', note);
  return { exit };
};

/** An agent at whose start the owner removes the escalation label from each card of `cards`, and which then fails. */
const whileOwnerAnswers = (...cards) => async ({ world }) => {
  for (const number of cards) await world.unlabel(number);
  return FAILS;
};

/** An agent held until `gate` opens, which then fails. */
const heldBy = (gate) => async () => { gate.reached = true; await gate.opened; return FAILS; };

/** A gate a test opens by hand, and whether what it holds has reached it. It opens once `t` ends, so a test that failed first still ends. */
function gate(t) {
  const each = { reached: false };
  each.opened = new Promise((resolve) => { each.open = resolve; });
  t.after(each.open);
  return each;
}

/** The cards S, M and then each of `waiting`, all in Ready. */
const ready = (...waiting) => [S, M, ...waiting].map((number) => card(number, 'Ready'));

/** S in Review, where its open pull request's judge or maker is owed, and M and L in Ready. */
const judgedItems = [card(S, 'Review'), card(M, 'Ready'), card(L, 'Ready')];

/** Whether `args`, a `gh` request, reads a page of the board's items. */
const readsBoard = (args) => args.some((arg) => arg.startsWith('query=query') && arg.includes('projectV2(') && arg.includes('items('));
/** Whether `args`, a `gh` request, reads card S's issue timeline. */
const readsTimeline = (args) => args.some((arg) => arg.includes('timelineItems(') && new RegExp(`issue\\(number: ${S}\\)`).test(arg));

/** A board read's `answer` with the escalation label left out of every card, as a board that has not caught up with it. */
function withoutLabel(answer) {
  const strip = (value) => {
    if (Array.isArray(value)) return value.filter((each) => each?.name !== ESCALATED).map(strip);
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([key, held]) => [key, strip(held)]));
  };
  return { ...answer, stdout: JSON.stringify(strip(JSON.parse(answer.stdout))) };
}

/**
 * A world whose board holds `items`, S, M and L in Ready where none are given, run with no clock
 * trigger at N `concurrency`. `acts` holds, by card and then role, what each start of that agent
 * does in turn: a plan act, or a function handed `{ request, number, world }` that answers one. A
 * start past the last given fails as `FAILS` does. `issues` are those the forge holds more of than
 * the board does. `line` has the forge hold S's line of work, for which L2 escalates a Ready card at
 * the pull (`R-WORK-55`), and `pull` an open pull request from it, holding the comments
 * `pull(head)` answers. `answer(args, forge, world)` stands before the forge at each request.
 */
function skipWorld(t, { items = ready(L), concurrency = 1, acts = {}, issues = [], line = false, pull, seed = {}, config = {}, answer = (args, forge) => forge() } = {}) {
  const plan = {};
  const agents = [];
  const world = optionalWorld(t, 'minimal', {
    settings: { ...minimalConfig(), concurrency, ...config }, items, plan,
    beforeAgent: async (request) => {
      const number = Number(/card #(\d+)/i.exec(request.input)[1]);
      const role = basename(request.args[request.args.indexOf('--append-system-prompt-file') + 1], '.md');
      agents.push({ number, role, input: request.input, head: gitIn(request.cwd, 'rev-parse', 'HEAD').trim(), pulls: triggers().length });
      const next = acts[number]?.[role]?.shift() ?? FAILS;
      plan[number] = { ...plan[number], [role]: typeof next === 'function' ? await next({ request, number, world }) : next };
    },
  });
  Object.assign(world, { number: S, line: `rigger-${S}` });
  const head = line || pull !== undefined ? pushLine(world) : undefined;
  seedRepositoryAt(world.statePath, {
    ...seed,
    issues: items.map(({ number, title, body, labels }) => ({ number, title, body, labels, ...issues.find((each) => each.number === number) })),
    ...(pull === undefined ? {} : { pullRequests: [{ number: PULL, head: world.line, sha: head, base: 'main', mergeBase: mainHead(world), diff: 'diff --git a/x b/x\n', comments: pull(head, world) }], mergeable: { [PULL]: 'MERGEABLE' } }),
  });
  const forge = world.store.answer;
  world.store.answer = (args, context) => answer(args, () => forge(args, context), world);
  const gh = async (...args) => {
    const answered = await forge(args, { now: () => '2026-12-02T00:00:00Z', cwd: world.directory });
    assert.equal(answered.status, 0, answered.stderr);
  };
  let from = 0;
  const since = () => world.events().slice(from).filter(({ layer }) => layer === 'L3');
  const triggers = () => since().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull');
  return Object.assign(world, {
    gh, head, triggers,
    /** The owner's answer: the escalation label's removal from card `number`'s issue, which the timeline then holds. */
    unlabel: async (number = S) => {
      await gh('api', `repos/${REPO}/issues/${number}/labels/${encodeURIComponent(ESCALATED)}`, '-X', 'DELETE');
      world.answeredAt = triggers().length;
    },
    /** A person moving card `number` to `column` on the board. */
    move: async (number, column) => {
      const state = world.state();
      const item = (await createFakeBoard(state.model).operations.readItems()).find((each) => each.number === number);
      writeFileSync(world.statePath, JSON.stringify({ ...state, writes: [...state.writes, { operation: 'moveItem', args: [item.id, column] }] }));
    },
    /** The escalation label's changes in card S's issue, in order. */
    labelled: () => (world.state().repository.issues.find(({ number }) => number === S).events ?? []).filter(({ label }) => label === ESCALATED).map(({ kind }) => kind),
    /** Each start in the last run of card S's agent in `role`: the commit its directory held, its input, and how many pulls had begun. */
    started: (role = 'engineer') => agents.filter((each) => each.number === S && each.role === role),
    /** The cards the last run claimed, in the order it claimed them. */
    pulled: () => since().filter(({ event }) => event === 'pull').map((event) => event.card),
    /** Runs `verb` to its end. */
    drive: async (verb = run) => {
      from = world.events().length;
      agents.length = 0;
      const answered = await world.start(verb);
      assert.deepEqual(world.fixtureErrors, [], 'the logical agents did what the test scripted');
      return answered;
    },
  });
}

/** `body`'s issue for card S, holding `escalations` as `issueOf` takes them. */
const issueWith = (...escalations) => ({ ...issueOf(S, escalations), body: ADMITTED });

/** A judge's ruling on S's pull request that has its maker continue. */
const REVISE = (head, world) => [ruling(world, { pull: PULL, head, verdict: 'needs revision' })];

/** Asserts the last run claimed `first` first and in that order. */
const claimsFirst = (world, first) => assert.deepEqual(world.pulled().slice(0, first.length), first, `the run claimed ${world.pulled().join(', ')}`);

// proves R-SCHED-65, R-SCHED-69
test('E1: a card escalated as it is pulled, answered while another is in work, is claimed at the first pull after that', async (t) => {
  const world = skipWorld(t, { line: true, acts: { [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive();
  claimsFirst(world, [S, M, S]);
  assert.ok(world.pulled().includes(L));
});

// proves R-SCHED-65, R-SCHED-69
test('E2: a card its own maker escalated, answered while another is in work, is claimed at the first pull after that', async (t) => {
  const world = skipWorld(t, { acts: { [S]: { engineer: [escalates()] }, [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive();
  claimsFirst(world, [S, M, S]);
  assert.ok(world.pulled().includes(L));
});

// proves R-SCHED-65, R-SCHED-69
test('E3: a card one of its judges escalated, answered while another is in work, is claimed at the first pull after that', async (t) => {
  const world = skipWorld(t, { items: judgedItems, pull: () => [], acts: { [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive(once);
  assert.deepEqual(world.labelled(), [], 'the judge failing once escalates nothing');
  await world.drive();
  claimsFirst(world, [S, M, S]);
  assert.ok(world.pulled().includes(L));
});

// proves R-SCHED-65, R-SCHED-69
test('E4: a card answered before any pull has read the board since its escalation is claimed at the first pull after that', async (t) => {
  const world = skipWorld(t, { line: true, answer: async (args, forge, world) => {
    const answered = await forge();
    // The owner answers as the forge takes the label, before the pull S's freed slot fires has begun.
    if (args.includes(`labels[]=${ESCALATED}`) && world.labelled().length === 1) await world.unlabel(S);
    return answered;
  } });
  await world.drive();
  claimsFirst(world, [S, S]);
  assert.ok(world.pulled().includes(L));
});

test('E5: a card whose escalation label stays on is claimed at no later pull', async (t) => {
  const world = skipWorld(t, { line: true });
  await world.drive();
  assert.deepEqual(world.pulled(), [S, M, L]);
  assert.deepEqual(world.labelled(), ['labeled']);
});

test('E6 E16: a card whose label the board never shows, and nobody removed, is claimed at no later pull, whether or not its issue holds an older answer', async (t) => {
  for (const [row, issues] of [['E6', []], ['E16', [issueWith(ANSWERED)]]]) {
    await t.test(row, async (t) => {
      let hidden = 0;
      const world = skipWorld(t, { issues, acts: { [S]: { engineer: [escalates()] } }, answer: async (args, forge) => {
        const answered = await forge();
        if (!readsBoard(args)) return answered;
        if (answered.stdout.includes(ESCALATED)) hidden += 1;
        return withoutLabel(answered);
      } });
      await world.drive();
      assert.ok(hidden >= 2, 'two reads of the board had the label taken out of their answer');
      assert.equal(world.labelled().at(-1), 'labeled', 'the forge holds the label, and no removal after it');
      assert.deepEqual(world.pulled(), [S, M, L]);
    });
  }
});

test('E7: a card whose escalation label the forge refused is claimed at no later pull', async (t) => {
  const world = skipWorld(t, { line: true, seed: { labelReplies: { [S]: { status: '403', message: 'Label refused' } } } });
  const { text } = await world.drive();
  assert.match(text, /Label refused/, 'the forge refused the label');
  assert.deepEqual(world.pulled(), [S, M, L]);
});

test('E8: a card whose escalation went to a role, so it carries no label, is claimed at no later pull', async (t) => {
  const config = minimalConfig();
  const world = skipWorld(t, { config: { escalate: { ambiguous: 'pm' }, roles: { ...config.roles, pm: { ...config.roles.reviewer } } },
    acts: { [S]: { engineer: [escalates()], reviewer: [{}] } } });
  await world.drive();
  assert.equal(world.started('reviewer').length, 1, 'the role was dispatched for the escalation');
  assert.deepEqual(world.labelled(), []);
  assert.deepEqual(world.pulled(), [S, M, L]);
});

test('E9: a card set aside with no escalation is claimed at no later pull, whether or not its issue holds an older answer', async (t) => {
  for (const [held, issues] of [['no answer', []], ['an older answer', [issueWith(ANSWERED)]]]) {
    await t.test(held, async (t) => {
      const world = skipWorld(t, { items: judgedItems, pull: REVISE, issues });
      await world.drive();
      assert.equal(world.started().length, 1, 'S\'s maker ran, and exited non-zero with its pull request open');
      assert.equal(world.labelled().length, issues.length * 2, 'the run escalated nothing');
      assert.deepEqual(world.pulled(), [S, M, L]);
    });
  }
});

// proves R-SCHED-69
test('E10: a card its answered work escalates again is claimed only once the label is removed again', async (t) => {
  const world = skipWorld(t, { items: ready(L, N, K), acts: {
    [S]: { engineer: [escalates(), escalates()] }, [M]: { engineer: [whileOwnerAnswers(S)] }, [N]: { engineer: [whileOwnerAnswers(S)] },
  } });
  await world.drive();
  claimsFirst(world, [S, M, S, L, N, S]);
  assert.ok(world.pulled().includes(K));
});

test('E11: a pull whose board read began before the run set the card aside does not claim it, answered or not, and the next pull claims it only once answered', async (t) => {
  for (const answered of [false, true]) {
    await t.test(answered ? 'the label removed before that read ends' : 'the label left on', async (t) => {
      const [first, inWork, read, later] = [gate(t), gate(t), gate(t), gate(t)];
      let reads = 0;
      // S's line of work and older answer give L2 an action for S in Coding, which a skip ended too early would show.
      const world = skipWorld(t, { items: ready(L, N), concurrency: 2, line: true, issues: [issueWith(ANSWERED)], answer: async (args, forge) => {
        const held = await forge();
        // The run's second read of the board, which M's end begins, is answered only once the test lets it be.
        if (readsBoard(args) && (reads += 1) === 2) { read.reached = true; await read.opened; }
        return held;
      }, acts: {
        [S]: { engineer: [async (given) => { first.reached = true; await first.opened; return escalates()(given); }] },
        [M]: { engineer: [heldBy(inWork)] }, [L]: { engineer: [heldBy(later)] }, [N]: { engineer: [heldBy(later)] },
      } });
      const running = world.drive();
      await optionalUntil(() => first.reached && inWork.reached);
      inWork.open();
      await optionalUntil(() => read.reached);
      // Off Ready for the pull S's freed slot fires, N leaves that pull only L, and so the held one a free slot.
      await world.move(N, 'Backlog');
      first.open();
      await optionalUntil(() => world.pulled().includes(L));
      if (answered) await world.unlabel(S);
      read.open();
      await optionalUntil(() => world.pulled().length > 3);
      assert.deepEqual(world.pulled(), [S, M, L, N], 'the pull whose read S\'s setting aside overlapped has a slot free, and claims N in it, not S');
      later.open();
      await running;
      assert.deepEqual(world.pulled().slice(4, 5), answered ? [S] : []);
    });
  }
});

// proves R-SCHED-70
test('E12: a card answered while admission is closed at the first pull after that is claimed at a later pull that finds it open', async (t) => {
  const [first, second] = [gate(t), gate(t)];
  let requests = 0;
  const world = skipWorld(t, { concurrency: 2, line: true, answer: async (args, forge) => { requests += 1; return forge(); },
    acts: { [M]: { engineer: [heldBy(first)] }, [L]: { engineer: [heldBy(second)] } }, items: ready(L, N) });
  const running = world.drive();
  await optionalUntil(() => first.reached && second.reached);
  await world.unlabel(S);
  seedCloser(join(world.consumer, '.rigger'), 'owner-e12.json');
  const before = world.triggers().length;
  first.open();
  await optionalUntil(() => world.triggers().length > before);
  // The pull asks the forge nothing once it has read admission, so it has ended where the forge falls quiet.
  let [seen, quiet] = [0, 0];
  await optionalUntil(() => { quiet = requests === seen ? quiet + 1 : 0; seen = requests; return quiet > 50; });
  assert.deepEqual(world.pulled(), [S, M, L], 'the pull that found admission closed claims nothing');
  removeClosers(join(world.consumer, '.rigger'));
  second.open();
  const { text } = await running;
  assert.match(text, /paused by hand/, 'a pull read admission closed');
  claimsFirst(world, [S, M, L, S]);
});

// proves R-SCHED-71
test('E13: an answered card a higher-ranked one takes the only slot from is claimed at the next pull with a slot free', async (t) => {
  const world = skipWorld(t, { line: true, items: [card(H, 'Owner', { labels: ['type:change', ESCALATED] }), ...ready(L)],
    acts: { [M]: { engineer: [whileOwnerAnswers(H, S)] } } });
  await world.drive();
  claimsFirst(world, [S, M, H, S]);
  assert.ok(world.pulled().includes(L));
});

// proves R-SCHED-65
test('E14: a card answered after a run\'s last pull began is claimed first by the next invocation', async (t) => {
  let reads = 0;
  const world = skipWorld(t, { line: true, items: [card(S, 'Ready'), card(L, 'Backlog')], answer: async (args, forge, world) => {
    const held = await forge();
    // The first run's second read of the board is its last pull's: S's slot was freed, and nothing else is in Ready.
    if (readsBoard(args) && (reads += 1) === 2) await world.unlabel(S);
    return held;
  } });
  await world.drive();
  assert.deepEqual([world.pulled(), world.answeredAt, world.triggers().length], [[S], 2, 2], 'S was answered once the run\'s last pull had begun');
  await world.move(L, 'Ready');
  await world.drive();
  claimsFirst(world, [S]);
  assert.ok(world.pulled().includes(L));
});

// proves R-ESCALATE-33
test('E15: an answered card whose timeline read fails is refused by name, and claimed at the first later pull whose read succeeds', async (t) => {
  let failing = false;
  const world = skipWorld(t, { items: ready(L, N), line: true,
    answer: (args, forge) => (failing && readsTimeline(args) ? failedRead('gh: HTTP 502') : forge()),
    acts: {
      [M]: { engineer: [async ({ world }) => { await world.unlabel(S); failing = true; return FAILS; }] },
      [L]: { engineer: [async () => { failing = false; return FAILS; }] },
    } });
  const { text } = await world.drive();
  claimsFirst(world, [S, M, L, S]);
  assert.ok(world.pulled().includes(N));
  const refusals = text.split('\n').filter((line) => /^ {2}refuse {2}#10 /.test(line) && line.includes('HTTP 502'));
  assert.equal(refusals.length, 1, text);
  assert.match(refusals[0], /timeline/i);
});

// proves R-LOOP-19
test('E17: a card whose maker escalated and exited non-zero with nothing on the forge gets no second maker once answered', async (t) => {
  const world = skipWorld(t, { acts: { [S]: { engineer: [escalates(1)] }, [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive();
  assert.deepEqual(world.labelled(), ['labeled', 'unlabeled']);
  assert.ok(world.pulled().includes(L), 'a pull followed the answer');
  assert.equal(world.started().length, 1);
});

// proves R-SCHED-65, R-SCHED-69
test('E18: a card with an older answer its claim could not read is claimed at the first pull after its next answer', async (t) => {
  let failing = false;
  let failed = 0;
  const world = skipWorld(t, { items: judgedItems, pull: () => [], issues: [issueWith(ANSWERED)],
    answer: (args, forge) => {
      if (!failing || !readsTimeline(args)) return forge();
      failed += 1;
      return failedRead('gh: HTTP 502');
    },
    acts: { [S]: { reviewer: [FAILS, async () => { failing = false; return FAILS; }] }, [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive(once);
  failing = true;
  await world.drive();
  assert.equal(failed, 1, 'the timeline read at S\'s claim failed');
  claimsFirst(world, [S, M, S]);
  assert.ok(world.pulled().includes(L));
});

// proves R-SCHED-65, R-SCHED-69
test('E19: an answered card the owner also moves to Ready, Coding or Review is claimed at the first pull after that', async (t) => {
  for (const column of ['Ready', 'Coding', 'Review']) {
    await t.test(column, async (t) => {
      const world = skipWorld(t, { line: true, acts: { [M]: { engineer: [async ({ world }) => {
        await world.move(S, column);
        await world.unlabel(S);
        return FAILS;
      }] } } });
      await world.drive();
      claimsFirst(world, [S, M, S]);
      assert.ok(world.pulled().includes(L));
    });
  }
});

/** Asserts S's agent in `role` was started twice in the last run, the second time at a pull no later than the second after the owner's answer, answering that start. */
function dispatchedAgain(world, role = 'engineer') {
  const [, again] = world.started(role);
  assert.ok(again !== undefined, `S's ${role} is dispatched again`);
  assert.ok(again.pulls - world.answeredAt <= 2, `at pull ${again.pulls - world.answeredAt} after the answer`);
  return again;
}

// proves R-SCHED-65
test('A1: an answered card with a pull request to revise has its maker continue from the head it left unchanged', async (t) => {
  const world = skipWorld(t, { items: judgedItems, pull: REVISE, acts: { [S]: { engineer: [escalates()] }, [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive();
  assert.equal(dispatchedAgain(world).head, world.head);
});

// proves R-SCHED-65
test('A2: an answered card whose judge failed twice has that judge dispatched again at the same head', async (t) => {
  const world = skipWorld(t, { items: judgedItems, pull: () => [], acts: { [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive(once);
  await world.drive();
  assert.equal(askedMarker(dispatchedAgain(world, 'reviewer').input).head, world.head);
});

// proves R-SCHED-65
test('A3: an answered card with its line of work on the forge and no pull request has its maker continue from the line\'s head', async (t) => {
  const world = skipWorld(t, { issues: [issueWith(ANSWERED)], line: true, acts: { [S]: { engineer: [escalates()] }, [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive();
  assert.equal(dispatchedAgain(world).head, world.head);
});

// proves R-SCHED-65
test('A4: an answered card with nothing on the forge has its maker dispatched from the beginning', async (t) => {
  const world = skipWorld(t, { acts: { [S]: { engineer: [escalates()] }, [M]: { engineer: [whileOwnerAnswers(S)] } } });
  await world.drive();
  assert.equal(dispatchedAgain(world).head, mainHead(world));
});
