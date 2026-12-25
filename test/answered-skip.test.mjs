// ABOUTME: Tests when a run with no clock trigger takes up again a card it set aside: `run` driven over
// the fake forge, real git and logical agents, with the owner's label removal made while it is up.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { once } from '../src/cli/once.mjs';
import { run } from '../src/cli/run.mjs';
import { removeClosers, seed as seedCloser } from './admission-world.mjs';
import { namesIn } from './admission-world.mjs';
import { ANSWERED, ESCALATED, askedMarker, failedRead, issueOf, mainHead, pushLine, ruling } from './answered-escalation-world.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { gitIn } from './git-repository.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalUntil, optionalWorld } from './optional-config-world.mjs';
import { ADMITTED, REPO, card } from './verb-consumer.mjs';

/**
 * Two higher-ranked cards, the card the run sets aside, the card in work while the owner answers, and
 * the cards waiting in Ready, in the order Rigger pulls cards of one column.
 */
const [G, H, S, M, L, N, K] = [8, 9, 10, 11, 12, 13, 14];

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
 * `pull(head)` answers, which `merged` has the forge hold as merged. `answer(args, forge, world)` stands before the forge at each request.
 */
function skipWorld(t, { items = ready(L), concurrency = 1, acts = {}, issues = [], line = false, pull, merged = false, seed = {}, config = {}, answer = (args, forge) => forge() } = {}) {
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
    ...(pull === undefined ? {} : { pullRequests: [{ number: PULL, head: world.line, sha: head, base: 'main', mergeBase: mainHead(world), diff: 'diff --git a/x b/x\n', comments: pull(head, world), ...(merged ? { merged } : {}) }], mergeable: { [PULL]: 'MERGEABLE' } }),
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
    concurrency,
    /** Each answer to card S's escalations L2 recorded in the last run, and each move of it out of Owner, in order. */
    acted: () => world.events().slice(from).filter(({ card }) => card === S)
      .flatMap((event) => (event.event === 'escalation.answers' ? [event.answers] : event.event === 'transition' && event.from === 'owner' ? [event.to] : [])),
    /** How many times the last run has released card S. */
    released: () => since().filter(({ event, card }) => event === 'slot.release' && card === S).length,
    /** The cards the last run claimed, in the order it claimed them. */
    pulled: () => since().filter(({ event }) => event === 'pull').map((event) => event.card),
    /** The number of the pull that made each of those claims, where no two pulls overlap. */
    pullsOfClaims: () => {
      let begun = 0;
      return since().flatMap((event) => {
        if (event.event === 'trigger' && event.trigger === 'pull') begun += 1;
        return event.event === 'pull' ? [begun] : [];
      });
    },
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

/** Whether the forge has had no request for a while, `requests()` counting them: a pull asks nothing once it has claimed, or claimed nothing, so it has ended there. */
function fallenQuiet(requests) {
  let [seen, quiet] = [0, 0];
  return () => { quiet = requests() === seen ? quiet + 1 : 0; seen = requests(); return quiet > 50; };
}

/** Opens `gate`, whose agent's end fires a pull of `world`, and waits until that pull has met `met`, or has asked the forge all it will, `requests()` counting. */
async function pullAfter(world, gate, requests, met) {
  const before = world.triggers().length;
  gate.open();
  await optionalUntil(() => world.triggers().length > before);
  const quiet = fallenQuiet(requests);
  await optionalUntil(() => met() || quiet());
  assert.ok(met(), `the run claimed ${world.pulled().join(', ')}, and the pull never did ${met}`);
}

/** Asserts the last run claimed `first` first and in that order, and with one slot one card at each of its first pulls. */
function claimsFirst(world, first) {
  assert.deepEqual(world.pulled().slice(0, first.length), first, `the run claimed ${world.pulled().join(', ')}`);
  if (world.concurrency === 1) assert.deepEqual(world.pullsOfClaims().slice(0, first.length), first.map((_, at) => at + 1), 'each pull claims one card in the one slot, and none claims nothing');
}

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
  const world = skipWorld(t, { items: ready(L, N, K), line: true, acts: {
    [S]: { engineer: [escalates()] }, [M]: { engineer: [whileOwnerAnswers(S)] }, [N]: { engineer: [whileOwnerAnswers(S)] },
  } });
  await world.drive();
  claimsFirst(world, [S, M, S, L, N, S]);
  assert.equal(world.started()[0].pulls, 3, 'S\'s first escalation was at its pull, so its maker first started at the third');
  assert.deepEqual(world.labelled().slice(0, 4), ['labeled', 'unlabeled', 'labeled', 'unlabeled']);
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

/**
 * S's `rounds`th escalation, each answered as the forge takes its label, while an older pull and a
 * newer one overlap it. The older begins as M's end frees a slot, S still at work, and is held at
 * its board read's answer, or with `heldAt` `facts` at its first request after that. The newer is the
 * one S's freed slot fires, which reads the answer and ends the skip. It is held as it then reads what
 * S is owed, or with `fills` runs on, H and G, answered meanwhile, taking both slots ahead of S.
 * Answers the claims made once the older pull has claimed a card, how many came before, and every claim of the run.
 */
async function overlapped(t, { rounds = 1, heldAt = 'board', fills = false }) {
  const [last, inWork, older, newer, next, higher] = Array.from({ length: 6 }, () => gate(t));
  const labels = ['type:change', ESCALATED];
  let [boards, timelines, answers, atFacts] = [0, 0, 0, false];
  const hold = async (held) => { held.reached = true; await held.opened; };
  const world = skipWorld(t, { concurrency: 2, line: true, issues: [issueWith(ANSWERED)],
    items: [...(fills ? [card(G, 'Owner', { labels }), card(H, 'Owner', { labels })] : []), ...ready(L)],
    answer: async (args, forge, world) => {
      const board = readsBoard(args);
      if (atFacts && !board) { atFacts = false; await hold(older); }
      const answered = await forge();
      if (board) {
        const at = boards += 1;
        // The older pull is the one after the pull of each round, and the next is the one H's end fires.
        if (at === rounds + 1) { if (heldAt === 'facts') atFacts = true; else await hold(older); }
        if (fills && at === rounds + 3) await hold(next);
      }
      if (args.includes(`labels[]=${ESCALATED}`) && answers < rounds) { answers += 1; timelines = 0; await world.unlabel(S); }
      // The newer pull reads the timeline to end the skip, then again for what S is owed.
      if (!fills && last.done && readsTimeline(args) && (timelines += 1) === 2) await hold(newer);
      return answered;
    }, acts: {
      [S]: { engineer: [...Array.from({ length: rounds - 1 }, () => escalates()), async (given) => { await hold(last); last.done = true; return escalates()(given); }] },
      [M]: { engineer: [heldBy(inWork)] }, [H]: { engineer: [heldBy(higher)] }, [G]: { engineer: [heldBy(newer)] },
    } });
  // A run that ends no skip claims L in place of S, and fails here rather than waiting on.
  const reaches = async (...held) => {
    await optionalUntil(() => held.every(({ reached }) => reached) || world.pulled().includes(L));
    assert.ok(held.every(({ reached }) => reached), `the run claimed ${world.pulled().join(', ')}, and S's skip never ended`);
  };
  const running = world.drive();
  await reaches(last, inWork);
  inWork.open();
  await reaches(older);
  if (fills) { await world.unlabel(G); await world.unlabel(H); }
  last.open();
  await reaches(newer);
  if (fills) { await reaches(higher); higher.open(); await reaches(next); }
  const before = world.pulled().length;
  older.open();
  await optionalUntil(() => world.pulled().length > before);
  const claimed = world.pulled();
  newer.open();
  next.open();
  await running;
  return { before, claimed, all: world.pulled() };
}

test('E11 orders: a pull whose board read began before S\'s latest escalation claims another card, not S, whichever pull ended the skip', async (t) => {
  for (const [order, given, earlier] of [
    ['the newer pull has ended the skip and is still deciding as the older read is answered', {}, [S, M]],
    ['the older read is answered before the escalation, and its pull goes on once the newer has ended the skip', { heldAt: 'facts' }, [S, M]],
    ['the newer pull has ended the skip and gone, having had no slot for S', { fills: true }, [S, M, G, H]],
    ['the older read began after S\'s first escalation and before its second', { rounds: 2 }, [S, M, S]],
  ]) {
    await t.test(order, async (t) => {
      const { before, claimed, all } = await overlapped(t, given);
      assert.deepEqual(claimed, [...earlier, L], 'the older pull has a slot free, and claims L in it');
      assert.equal(before, earlier.length);
      assert.ok(all.includes(S, claimed.length), `a later or newer pull claims S, of ${all.join(', ')}`);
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
  await optionalUntil(fallenQuiet(() => requests));
  assert.deepEqual(world.pulled(), [S, M, L], 'the pull that found admission closed claims nothing');
  removeClosers(join(world.consumer, '.rigger'));
  second.open();
  const { text } = await running;
  assert.match(text, /paused by hand/, 'a pull read admission closed');
  claimsFirst(world, [S, M, L, S]);
});

/** The line Claude Code 2.1.358 prints where a usage limit refuses its session, which then exits 1, as card #2005 records it. */
const LIMITED = `${JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: 1798236000 } })}\n`;

// The break: an answer read while a usage limit holds admission closed starts its card into the
// limit, or is spent there and the card never starts again.
// proves R-FAIL-9, R-SCHED-70
test('E12 usage limit: a card whose escalation role met a usage limit, answered while that limit closes admission, is claimed at a later pull that finds it open', async (t) => {
  const config = minimalConfig();
  const [first, second] = [gate(t), gate(t)];
  let requests = 0;
  const world = skipWorld(t, { concurrency: 3, items: ready(L, N), config: { escalate: { ambiguous: 'pm' }, roles: { ...config.roles, pm: { ...config.roles.reviewer } } },
    answer: async (args, forge) => { requests += 1; return forge(); },
    acts: { [S]: { engineer: [escalates()], reviewer: [{ print: LIMITED, exit: 1 }] }, [M]: { engineer: [heldBy(first)] }, [L]: { engineer: [heldBy(second)] } } });
  const state = join(world.consumer, '.rigger');
  const running = world.drive();
  await optionalUntil(() => first.reached && second.reached && world.released() === 1);
  assert.deepEqual(world.labelled(), ['labeled'], 'the stopped role left the escalation to the owner');
  assert.match(namesIn(state).join(), /^hold-/, 'the limit closed admission');
  await optionalUntil(fallenQuiet(() => requests));
  await world.unlabel(S);
  await pullAfter(world, first, () => requests, () => world.acted().length > 0);
  await optionalUntil(fallenQuiet(() => requests));
  assert.deepEqual(world.pulled(), [S, M, L], 'the pull that read the answer claimed nothing past the closed admission');
  removeClosers(state);
  second.open();
  await running;
  claimsFirst(world, [S, M, L, S]);
  assert.equal(world.started().length, 2, 'the answered card is worked again');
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

/** Whether `args`, a `gh` request, reads card S's label history, as a failed timeline read then does. */
const readsHistory = (args) => args.some((arg) => arg.includes(`/issues/${S}/events?`));

/**
 * Two pulls whose board reads both begin after the run set S aside, each reading S's timeline to end
 * the skip. M's end fires the older and L's the newer, so both slots are free. The peer reads the
 * answer first and ends the skip. The other, the newer of the two with `last` 2, is held until then at
 * `holds`: its `timeline` read, the label `history` it asks for once that read has failed, or, with its
 * read failed and S refused before the skip ends, the `facts` it reads next. `outcome` is what its
 * timeline read answers: it `fails`, shows the `answer`, or is `stale`, answered before the removal to a
 * board read showing no label. The peer is `held` as it then reads what S is owed, or that read `fails`,
 * or it `runs` on, claiming S to move it and
 * then for its judge, which leaves no marker, before the other pull goes on. `waiting` are the cards in Ready beside S.
 * `pull` is S's open pull request, as `skipWorld` takes it. Answers the claims and S's maker
 * starts once the other pull has decided, the claims of the whole run, S's maker and judge starts in it, each
 * line refusing S for the failed read, and what `acted` says of S.
 */
async function beside(t, { last = 1, holds = 'timeline', outcome = 'fails', peer = 'held', waiting = [N], pull }) {
  const [first, second, older, other, next, later] = Array.from({ length: 6 }, () => gate(t));
  let [armed, requests, timelines, atFacts] = [false, 0, 0, false];
  const hold = async (held) => { held.reached = true; await held.opened; };
  const world = skipWorld(t, { items: ready(L, ...waiting), concurrency: 2, line: true, pull, answer: async (args, forge) => {
    requests += 1;
    if (outcome === 'stale' && armed && readsBoard(args)) return withoutLabel(await forge());
    if (atFacts) { atFacts = false; await hold(other); }
    if (armed && readsTimeline(args)) {
      const at = timelines += 1;
      if (at === last) {
        const before = await forge();
        if (holds === 'timeline') await hold(other);
        return { fails: failedRead('gh: HTTP 502'), stale: before }[outcome] ?? forge();
      }
      if (at < last) await hold(older);
      if (at === 3) {
        next.reached = true;
        if (peer === 'fails') return failedRead('gh: HTTP 502');
        if (peer === 'held') await next.opened;
      }
    }
    if (timelines === 1 && readsHistory(args)) {
      if (holds === 'history') await hold(other);
      atFacts = holds === 'facts';
    }
    return forge();
  }, acts: { [M]: { engineer: [heldBy(first)] }, [L]: { engineer: [heldBy(second)] }, ...Object.fromEntries([S, N, K].map((number) => [number, { engineer: [heldBy(later)] }])) } });
  // Waits for `met`, and fails rather than waiting on once the run has made more than `most` claims, as one that ends no skip does.
  const reaches = async (what, met, most = 3) => {
    await optionalUntil(() => met() || world.pulled().length > most);
    assert.ok(met(), `${what}, but the run claimed ${world.pulled().join(', ')}`);
  };
  const every = 4 + waiting.length;
  const running = world.drive();
  await reaches('M and L are in work', () => first.reached && second.reached);
  if (outcome !== 'stale') await world.unlabel(S);
  armed = true;
  first.open();
  await reaches('the older pull is held', () => (last === 1 ? other : older).reached);
  if (outcome === 'stale') await world.unlabel(S);
  second.open();
  await reaches('the newer pull has read the timeline', () => (last === 1 ? next : other).reached);
  older.open();
  await reaches('the peer has ended the skip', () => next.reached);
  if (peer === 'fails') await reaches('the peer has claimed', () => world.pulled().length > 3, every);
  if (peer === 'runs') await reaches('S\'s judge has ended', () => world.started('reviewer').length > 0 && world.released() > 2, every + 1);
  const pulls = world.triggers().length;
  other.open();
  await optionalUntil(fallenQuiet(() => requests));
  const claimed = world.pulled();
  const starts = world.started().length;
  // Where the other pull claims S only to move it, S's release fires a later one.
  if (pull === undefined || outcome !== 'answer') assert.equal(world.triggers().length, pulls, 'no later pull has begun');
  next.open();
  if (peer === 'held' && claimed.length === 4) await reaches('the peer has claimed S', () => world.pulled().length > claimed.length, every);
  later.open();
  const { text } = await running;
  const refusals = text.split('\n').filter((line) => /^ {2}refuse {2}#10 /.test(line) && line.includes('HTTP 502'));
  return { claimed, starts, acted: world.acted(), all: world.pulled(), started: world.started().length, judged: world.started('reviewer').length, refusals };
}

/** Asserts `refusals` are one line, naming S's timeline read. */
function refusedOnce(refusals) {
  assert.equal(refusals.length, 1, refusals.join('\n'));
  assert.match(refusals[0], /timeline/i);
}

// proves R-ESCALATE-33, R-SCHED-65
test('E15 orders: a pull whose own timeline read of S shows no new answer claims another card, not S, though a pull beside it ends the skip', async (t) => {
  for (const [order, given] of [
    ['the older pull\'s read fails before the newer ends the skip', { holds: 'facts' }],
    ['the newer pull ends the skip once the older\'s read has failed, before it refuses S', { holds: 'history' }],
    ['the newer pull ends the skip before the older\'s read fails', {}],
    ['the newer pull ends the skip before the older\'s read fails, and the older fills both slots', { waiting: [N, K] }],
    ['the older pull ends the skip before the newer\'s read fails', { last: 2 }],
    ['the older pull ends the skip before the newer\'s read fails, and the newer fills both slots', { last: 2, waiting: [N, K] }],
    ['the older pull\'s read was answered before the removal, and the newer ends the skip', { outcome: 'stale' }],
  ]) {
    await t.test(order, async (t) => {
      const { claimed, starts, all, started, refusals } = await beside(t, given);
      assert.deepEqual(claimed, [S, M, L, ...(given.waiting ?? [N])], 'the pull that read no new answer claims the other cards it has slots for');
      assert.equal(starts, 0);
      // The pull that read the answer claims S where a slot is left, and otherwise a later pull does.
      assert.equal(all[claimed.length], S);
      assert.equal(started, 1);
      if (given.outcome === 'stale') assert.deepEqual(refusals, []);
      else refusedOnce(refusals);
    });
  }
});

// proves R-SCHED-65
test('E1 orders: a pull whose own timeline read of S shows the answer claims S, though a pull beside it ended the skip first', async (t) => {
  for (const [order, given, claims] of [
    ['the newer pull has ended the skip and is still deciding', { outcome: 'answer' }, [S, M, L, S, N]],
    ['the older pull has ended the skip and is still deciding', { outcome: 'answer', last: 2 }, [S, M, L, S, N]],
    ['the newer pull has ended the skip, and its next read of S fails', { outcome: 'answer', peer: 'fails' }, [S, M, L, N, S]],
  ]) {
    await t.test(order, async (t) => {
      const { claimed, started, refusals } = await beside(t, given);
      assert.deepEqual(claimed, claims, 'the pull that ended the skip has not claimed S, and the other does');
      assert.equal(started, 1);
      if (given.peer === 'fails') refusedOnce(refusals);
    });
  }
});

// proves R-SCHED-65
test('E1 once: an answer a second pull reads once S\'s judge has run for it has that judge run no second time', async (t) => {
  const { claimed, judged } = await beside(t, { outcome: 'answer', peer: 'runs', pull: () => [] });
  // The pull that ended the skip moves S to Review, where its judge is then owed.
  assert.deepEqual(claimed, [S, M, L, S, N, S]);
  assert.equal(judged, 1, 'the judge that left no marker is not asked again at that head');
});

// Once the pull that ended the skip has read answer 1, a person labels S and answers it again, and only the older pull
// reads answer 2. That pull claims S to move it to Done, its pull request having merged, the board refuses the move, and the run
// sets S aside on that answer. L2 reads no timeline before that move, as it does before one of a card with an open pull request.
// proves R-SCHED-65
test('E1 later: a second answer that only the pull claiming S reads is not used again once its claim sets S aside', async (t) => {
  const [first, second, older, newer] = Array.from({ length: 4 }, () => gate(t));
  let [armed, refusing, requests, timelines, refused] = [false, false, 0, 0, 0];
  const world = skipWorld(t, { concurrency: 2, pull: () => [], merged: true, answer: async (args, forge) => {
    requests += 1;
    if (refusing && args.some((arg) => arg.includes('updateProjectV2ItemFieldValue'))) { refused += 1; return failedRead('gh: HTTP 502'); }
    if (armed && readsTimeline(args)) { if ((timelines += 1) === 1) await heldBy(older)(); }
    // The newer pull has ended the skip, and reads S's line of work for what S is owed.
    else if (timelines === 2 && !newer.reached && args.some((arg) => arg.includes(`rigger-${S}`))) await heldBy(newer)();
    return forge();
  }, acts: { [M]: { engineer: [heldBy(first)] }, [L]: { engineer: [heldBy(second)] } } });
  const running = world.drive();
  await optionalUntil(() => first.reached && second.reached);
  await world.unlabel(S);
  armed = true;
  await pullAfter(world, first, () => requests, () => older.reached);
  await pullAfter(world, second, () => requests, () => newer.reached);
  await world.gh('api', `repos/${REPO}/issues/${S}/labels`, '-X', 'POST', '-f', `labels[]=${ESCALATED}`);
  await world.unlabel(S);
  assert.deepEqual(world.pulled(), [S, M, L]);
  refusing = true;
  older.open();
  await optionalUntil(() => world.released() >= 2);
  newer.open();
  await running;
  assert.ok(refused > 0, 'the board refused the move the older pull claimed S for');
  assert.deepEqual(world.pulled(), [S, M, L, S], 'no pull claims S on the second answer again');
});

// proves R-ESCALATE-33
test('E15 at work: a pull whose board read ends once another pull has claimed S neither reads its timeline nor says the run skips it', async (t) => {
  const [first, second, board, later] = Array.from({ length: 4 }, () => gate(t));
  let [armed, failing, requests, failed] = [false, false, 0, 0];
  const world = skipWorld(t, { concurrency: 2, line: true, answer: async (args, forge) => {
    requests += 1;
    if (failing && readsTimeline(args)) { failed += 1; return failedRead('gh: HTTP 502'); }
    const answered = await forge();
    if (armed && !board.reached && readsBoard(args)) await heldBy(board)();
    return answered;
  }, acts: { [M]: { engineer: [heldBy(first)] }, [L]: { engineer: [heldBy(second)] }, [S]: { engineer: [heldBy(later)] } } });
  const running = world.drive();
  await optionalUntil(() => first.reached && second.reached);
  await world.unlabel(S);
  armed = true;
  await pullAfter(world, first, () => requests, () => board.reached);
  await pullAfter(world, second, () => requests, () => world.pulled().includes(S, 3));
  await optionalUntil(() => later.reached);
  failing = true;
  board.open();
  await optionalUntil(fallenQuiet(() => requests));
  failing = false;
  later.open();
  const { text } = await running;
  assert.equal(failed, 0);
  assert.doesNotMatch(text, /refuse {2}#10 .*this run skips it/);
});

// L2 reads an Owner card's timeline again before it moves a card holding an open pull request.
// proves R-ESCALATE-33, R-SCHED-65
test('E15 pull request: S is moved out of Owner by a pull that read its answer twice, once the answer is recorded, and never by one whose read failed', async (t) => {
  for (const [order, given, claims] of [
    ['the older pull\'s read fails, and the newer ends the skip and moves S', {}, [S, M, L, N, S]],
    ['the newer pull ends the skip and its second read fails, and the older, having read the answer, moves S', { outcome: 'answer', peer: 'fails' }, [S, M, L, N, S]],
  ]) {
    await t.test(order, async (t) => {
      const { claimed, all, acted, refusals } = await beside(t, { ...given, pull: () => [] });
      assert.deepEqual(claimed.slice(0, 4), claims.slice(0, 4), 'a pull whose read of S failed claims N, not S');
      assert.deepEqual(all.slice(0, 5), claims);
      assert.deepEqual(acted, [[1], 'review']);
      refusedOnce(refusals);
    });
  }
});

// proves R-SCHED-65
test('E4 pull request: an answer L2 read as it moved S out of Owner is the one the run knows, though the read before S\'s judge fails', async (t) => {
  let [failing, moved] = [false, false];
  const world = skipWorld(t, { items: judgedItems, pull: () => [], issues: [issueWith(ANSWERED)], answer: async (args, forge, world) => {
    if (failing && readsTimeline(args)) {
      if (moved) return failedRead('gh: HTTP 502');
      moved = true;
    }
    const answered = await forge();
    if (args.includes(`labels[]=${ESCALATED}`)) { failing = false; await world.unlabel(S); }
    return answered;
  } });
  await world.drive(once);
  await world.move(S, 'Owner');
  failing = true;
  await world.drive();
  assert.ok(moved);
  assert.deepEqual(world.labelled().slice(-2), ['labeled', 'unlabeled']);
  claimsFirst(world, [S, S, S]);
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
