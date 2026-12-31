// ABOUTME: Tests `rigger report` over real consumer event streams for L3 signals and marker
// dispatch checks, through the real bin and an isolated fake board.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { chmodSync, existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

import config from './config-without-clock.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';
import { loop } from '../src/scheduling/loop.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';
import { refusingWrites } from './notice-forge.mjs';
import { createFakeBoard } from './fake-board.mjs';
import { repositoryIn } from './git-repository.mjs';
import { waitFor } from './loop-world.mjs';
import { factsOverNothing, oneOpenFromEveryLine } from './loop-world.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { positive } from './loop-world.mjs';
import { WAIT_WITHIN } from './loop-world.mjs';
import { settledOf } from './loop-world.mjs';
import { standInAgent } from './stub-claude.mjs';
import { mkdirSync } from 'node:fs';
import { repositoryAt } from './git-repository.mjs';
import { BACKSTOP, EXIT_IF_WARMING, realNow, until, warmed } from './process-fixtures.mjs';
import { oneTurn, steppedClock } from './loop-world.mjs';
import { readsWith } from './loop-world.mjs';
import { makingJudgeDirectories } from './loop-world.mjs';
import { holdAgentFiles } from './loop-world.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).bin.rigger);

/** The stream a consumer's state directory holds, as the sink names it. */
const streamIn = (consumer) => join(consumer, '.rigger', 'events.jsonl');

/** One kind, selected by one label, in the shape a config's `kinds` takes. */
const KINDS = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['owner'] } };

/** A ready issue numbered `number` that L2 would dispatch: one kind selects it and its acceptance passes. */
const readyCard = (number) => ({
  type: 'issue', repository: config.repo, number, title: 'Add a verb', body: '## Acceptance\n\n- The verb prints its help.\n', labels: ['type:change'], column: config.board.columns.ready,
});

/** When every recorded run's clock starts: minute 0. */
const START = Date.parse('2026-01-01T00:00:00.000Z');

/**
 * Records one run of L3's real loop, over the fake board holding ready cards `cards`, into the
 * state directory `directory`, through L5's real sink, with L2's real column changes. The run's N
 * is `concurrency`. Each card's maker is a stand-in agent L1 runs, first on the PATH L3 hands it,
 * which holds until the test releases it at the minute `releases` gives: each entry is a minute
 * and the cards whose makers are released at that minute, exiting zero. The run's clock reads `START`
 * plus the minute of the entry being released, so every event carries a time the test chose.
 * `entry` is the loop's entry point the run goes through: `run`, or `pull` to fire the pull
 * trigger once, which records no `run.start` and so no N.
 *
 * The rest induce a fault or watch a wait. The makers of the cards in `exits` exit at once, never
 * held and never released. `readColumns` stands in for the board's column read where given. `looked`
 * is called at each look of a positive wait, and `cleaning` at each turn of a failed run's cleanup.
 */
async function recordRun(directory, { run = 'r-237', concurrency = 3, cards, releases, entry = 'run', exits = [], readColumns, looked = () => {}, cleaning = () => {} }) {
  let minute = 0;
  // The number of cards the loop is handed, read before the caller can lengthen `cards`.
  const handed = cards.length;
  const sink = openSink({ directory, run, now: () => START + minute * 60_000 });
  const fake = createFakeBoard({ columns: Object.values(config.board.columns), items: cards.map(readyCard) });
  const settings = { ...config, concurrency };
  const l2 = columnChanges({ config: settings, sink, items: fake.operations, reads: readsWith(oneOpenFromEveryLine), repositoryWrites: refusingWrites(), board: fake.operations });
  const board = {
    readColumns: readColumns ?? (async () => {
      await fake.operations.readColumns();
      return { ...config.board.columns };
    }),
    readPriority: () => fake.operations.readPriority(),
  };
  const agent = standInAgent(Object.fromEntries(cards.map((number) => [number, { engineer: { hold: !exits.includes(number) } }])));
  const returned = new Set();
  let stopping = false;
  // The cards whose maker stand-in has started and is unreleased, by its started marker.
  const held = () => cards.filter((number) => !returned.has(number) && agent.held(number));
  // A card whose maker the test released has nothing more for L2 to do in this run.
  const decide = (card, outcomes, attempt) => (stopping || returned.has(card.number) ? { action: 'ignore' } : nextAction(card, KINDS, undefined, { roles: settings.roles, provisioning: {}, outcomes, sink, ...attempt }));
  /** The cards whose slot releases this run has recorded so far. */
  const releasedCards = () => (existsSync(streamPath(directory)) ? readEvents(directory) : [])
    .filter((event) => event.run === run && event.layer === 'L3' && event.event === 'slot.release').map((event) => event.card);
  /** How many slot releases this run has recorded so far. */
  const releasesRecorded = () => releasedCards().length;
  /** Whether a maker ended that the test never released, which leaves no start for a wait to see. */
  const endedUnreleased = () => releasedCards().some((card) => !returned.has(card));
  /**
   * Whether the loop has made every start it can: every returned card's slot release is recorded,
   * and under `run` its maker stand-in holds as many cards as there are slots, or every card not
   * yet returned where fewer remain, and under `pull`, which refills no slot, every card the pull
   * claimed less those returned.
   */
  const everyStartMade = () => releasesRecorded() === returned.size && held().length === (entry === 'run'
    ? Math.min(concurrency, cards.length - returned.size)
    : Math.min(concurrency, cards.length) - returned.size);
  /**
   * Whether every start the loop can make over the cards it was handed is held: `everyStartMade`
   * over `handed` cards rather than `cards`, which a test that fails a wait lengthens past any card
   * the loop can start.
   */
  const startsSettled = () => releasesRecorded() === returned.size && held().length === (entry === 'run'
    ? Math.min(concurrency, handed - returned.size)
    : Math.min(concurrency, handed) - returned.size);
  // The positive waits' clock, which the test holds. It stands still while the loop can still make
  // a start, or while every start the wait expects is held. Once the loop can make no more starts
  // and the wait still expects one, or a maker has ended unreleased, each read passes the wait's
  // whole bound, so the wait fails then, naming its bound, however fast the host runs. Settled
  // starts stay held until the test releases one, so `everyStartMade`, read after `startsSettled`,
  // sees no earlier state.
  let elapsed = 0;
  const now = () => {
    looked();
    return endedUnreleased() || (startsSettled() && !everyStartMade()) ? (elapsed += WAIT_WITHIN) : elapsed;
  };
  // The scratch directories and their repository lie outside the consumer's checkout, which holds
  // the state directory, since L1 refuses a scratch directory inside any checkout.
  const outside = temporaryDirectory('rigger-report-scratch-');
  const repository = repositoryAt(join(outside, 'repository'));
  const workspace = async (card) => {
    const path = join(directory, 'workspaces', `rigger-${card}`);
    mkdirSync(path, { recursive: true });
    holdAgentFiles(path);
    return { path, scratch: join(outside, 'scratch', `rigger-${card}`), repository };
  };
  const running = loop({ config: settings, board, decide, facts: factsOverNothing(settings, decide), l2, sink, kill: async () => {}, workspace, judgeDirectory: makingJudgeDirectories(temporaryDirectory('rigger-judge-directories-')), removeDirectories: async () => {}, state: directory, environment: { ...process.env, PATH: agent.first() }, run })[entry]();
  // A run that fails while a positive wait is still looking is read once the wait has ended.
  running.catch(() => {});
  try {
    // Positive: until every start the loop can make is held.
    await positive(everyStartMade, WAIT_WITHIN, now);
    for (const [at, numbers] of releases) {
      minute = at;
      for (const number of numbers) {
        assert.ok(held().includes(number), `card #${number}'s maker is not held at minute ${at}`);
        returned.add(number);
        agent.release(number);
      }
      // Positive: until every start the loop can make is held.
      await positive(everyStartMade, WAIT_WITHIN, now);
    }
    await running;
    assert.deepEqual(cards.filter((number) => agent.held(number)), [], 'a maker stand-in was still held when the run ended');
  } catch (failure) {
    stopping = true;
    const settled = settledOf(running);
    const released = new Set();
    // Until the run settles, or the backstop has passed on either clock, for a run that never does.
    const began = performance.now();
    const beganReal = realNow();
    while (!settled() && performance.now() - began < BACKSTOP && realNow() - beganReal < BACKSTOP) {
      cleaning();
      for (const number of cards) {
        const pid = agent.holder(number);
        if (pid !== undefined && !released.has(pid)) {
          released.add(pid);
          agent.release(number);
        }
      }
      await new Promise((resolve) => setImmediate(resolve));
    }
    throw failure;
  }
}

/**
 * Five ready cards under N 3. By hand: #1, #2 and #3 are pulled at minute 0; #1 returns at 30 and
 * #4 is pulled; #2 returns at 60 and #5 is pulled; #3 returns at 90, #4 at 120 and #5 at 150, when
 * the run drains. The span is minute 0 to minute 150, 2.5 h, over which 5 slots are released, so
 * throughput is 5 / 2.5 = 2 per hour. The pull-to-release intervals are 30, 60, 90, 90 (30 to 120)
 * and 90 (60 to 150) minutes, 360 minutes or 6 h, so utilization is 6 / (3 x 2.5) = 0.8.
 */
const FIVE_CARDS = { cards: [1, 2, 3, 4, 5], releases: [[30, [1]], [60, [2]], [90, [3]], [120, [4]], [150, [5]]] };

/** Every maker stand-in pid recorded for workspaces belonging to this run's state directory. */
function makerPidsIn(directory) {
  const workspaces = `${realpathSync.native(directory)}/workspaces/`;
  return readdirSync(tmpdir()).filter((name) => name.startsWith('rigger-stand-in-')).flatMap((name) => {
    const path = join(tmpdir(), name, 'runs.jsonl');
    try {
      return readFileSync(path, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
        .filter((run) => existsSync(run.cwd) && realpathSync.native(run.cwd).startsWith(workspaces))
        .map((run) => run.pid);
    } catch (failure) {
      if (failure.code === 'ENOENT') return [];
      throw failure;
    }
  });
}

/** A failed recordRun has ended every L3 claim and every stand-in it started. */
function assertRecordRunEnded(directory) {
  const events = readEvents(directory).filter((event) => event.run === 'r-237' && event.layer === 'L3');
  const cardsAt = (name) => events.filter((event) => event.event === name).map((event) => event.card).sort((a, b) => a - b);
  assert.ok(cardsAt('pull').length > 0, 'the loop recorded no pull');
  assert.deepEqual(cardsAt('slot.release'), cardsAt('pull'), 'an L3 pull kept its slot after recordRun rejected');
  const pids = makerPidsIn(directory);
  assert.ok(pids.length > 0, 'the stand-in recorded no maker process');
  for (const pid of pids) {
    try {
      process.kill(pid, 0);
      assert.fail(`maker stand-in ${pid} is alive after recordRun rejected`);
    } catch (failure) {
      if (failure.code !== 'ESRCH') throw failure;
    }
  }
}

/** Forces a failed wait or held check, then reads the failure and everything the loop left behind. */
async function failedRecordRun({ entry, cards, concurrency, releases, inflate = false }, expectedFailure) {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  const directory = join(consumer, '.rigger');
  const recording = recordRun(directory, { cards, concurrency, releases, entry });
  if (inflate) cards.length += 1;

  await assert.rejects(recording, expectedFailure);
  assertRecordRunEnded(directory);
}

/** The unchanged error thrown by `positive(everyStartMade)`. */
function waitFailure(failure) {
  assert.equal(failure.constructor, Error);
  assert.match(failure.message, /^the condition .* did not hold within 5000 ms$/s);
  return true;
}

test('recordRun run ends its loop and makers when the first positive wait fails', async () => {
  // The board and stand-ins are made for two cards; the first wait expects an impossible third.
  await failedRecordRun({ entry: 'run', cards: [1, 2], concurrency: 3, releases: [], inflate: true }, waitFailure);
});

test('recordRun pull ends its loop and makers when the first positive wait fails', async () => {
  await failedRecordRun({ entry: 'pull', cards: [1, 2], concurrency: 3, releases: [], inflate: true }, waitFailure);
});

test('recordRun run ends its loop and makers when a released card is not held', async () => {
  // Only card 1 is on the board; the release check names card 2.
  await failedRecordRun({ entry: 'run', cards: [1], concurrency: 1, releases: [[30, [2]]] }, (failure) => {
    assert.equal(failure.code, 'ERR_ASSERTION');
    assert.equal(failure.message, "card #2's maker is not held at minute 30");
    return true;
  });
});

test('recordRun pull ends its loop and makers when a released card is not held', async () => {
  await failedRecordRun({ entry: 'pull', cards: [1], concurrency: 1, releases: [[30, [2]]] }, (failure) => {
    assert.equal(failure.code, 'ERR_ASSERTION');
    assert.equal(failure.message, "card #2's maker is not held at minute 30");
    return true;
  });
});

test('recordRun run ends its loop and makers when a later positive wait fails', async () => {
  // Both makers first hold; after card 1 returns, the next wait expects two still held.
  await failedRecordRun({ entry: 'run', cards: [1, 2], concurrency: 2, releases: [[30, [1]]], inflate: true }, waitFailure);
});

// Harness diagnostics for #1838: a recording's waits end where their conditions never hold.

/** A state directory in a new consumer checkout. */
const newState = () => join(realpathSync(repositoryIn('rigger-report-')), '.rigger');

test('a recording whose maker exits without being released rejects with its wait\'s own message, with no step of the host\'s clock', async (t) => {
  // L1's deadlines are held by mocked timers, so the test arms none on the host.
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  // Stepped only in cleanup, to end a wait that is still looking.
  const clock = steppedClock(t);
  const directory = newState();
  const releaseRecorded = () => existsSync(streamPath(directory)) && readEvents(directory).some(({ event }) => event === 'slot.release');
  let looks = 0;
  let failure;
  let settled = false;
  const recording = recordRun(directory, { cards: [1], concurrency: 1, releases: [], exits: [1], looked: () => { if (releaseRecorded()) looks += 1; } })
    .catch((thrown) => { failure = thrown; }).finally(() => { settled = true; });
  try {
    await until(() => looks >= 10 || settled, t);
    assert.ok(looks < 10, 'the wait was still looking 10 looks after the slot release was recorded');
    assert.match(failure?.message ?? '', /^the condition .*releasesRecorded\(\).* did not hold within 5000 ms$/s);
  } finally {
    if (!settled) clock.step(BACKSTOP);
    await recording;
  }
});

test('a recording whose board column read never answers rejects with its wait\'s own failure, though its loop\'s run never settles', async (t) => {
  const clock = steppedClock(t);
  let answer;
  const unanswered = new Promise((resolve, reject) => { answer = reject; });
  let cleanups = 0;
  let failure;
  let settled = false;
  const recording = recordRun(newState(), { cards: [1], concurrency: 1, releases: [], readColumns: () => unanswered, cleaning: () => { cleanups += 1; } })
    .catch((thrown) => { failure = thrown; }).finally(() => { settled = true; });
  try {
    clock.step(BACKSTOP);
    await until(() => cleanups > 0 || settled, t);
    clock.step(2 * BACKSTOP);
    for (let look = 0; look < 10 && !settled; look += 1) await oneTurn();
    assert.equal(settled, true, 'whether the recording had rejected 10 looks after its cleanup\'s bound passed');
    assert.match(failure?.message ?? '', /^the condition .*releasesRecorded\(\).* did not hold within 406000 ms$/s);
  } finally {
    // Lets the loop's run settle, so a cleanup still looking ends.
    answer(new Error('the column read is answered at last'));
    await recording;
  }
});

/** The value a report prints for `signal`, one of L3's, as a number, or undefined where it prints none. */
const printed = (text, signal) => {
  const found = text.match(new RegExp(`L3 ${signal}: (\\d+(?:\\.\\d+)?)`));
  return found ? Number(found[1]) : undefined;
};

/** Runs the real bin's `report` with `cwd` as its working directory. */
function report(cwd) {
  const ran = spawnSync(process.execPath, [bin, 'report'], { cwd, encoding: 'utf8' });
  assert.equal(ran.error, undefined);
  return { out: ran.stdout, err: ran.stderr, code: ran.status };
}

/** Record the layer events in one run without starting an agent or reaching a forge. */
function recordEvents(consumer, run, events) {
  const sink = openSink({ directory: join(consumer, '.rigger'), run, now: () => START });
  for (const { layer, card, dispatch, event, fields } of events) {
    sink.emitter({ layer, card, dispatch }).emit(event, fields);
  }
}

/** The L2 read of one agent marker, in the shape the review loop records. */
function markerRead({ card = 660, role = 'reviewer', dispatch = 'd-missing', pull = 42, head = 'head-a', evidence = 'evidence-a', reason } = {}) {
  return { layer: 'L2', card, dispatch, event: 'marker.read', fields: {
    role, pull, head, digest: 'acceptance-a', evidence, verdict: reason ? null : 'sound', edited: false,
    ...(reason ? { reason } : {}),
  } };
}

/** One L3 role dispatch and its L1 start, with the facts a judge dispatch records. */
function judgeStart({ card = 660, role = 'reviewer', dispatch = 'd-judge', pull = 42, head = 'head-a', evidence = 'evidence-a', step } = {}) {
  return [
    { layer: 'L3', card, dispatch, event: 'dispatch', fields: step ? { step, role } : { role, tier: 'standard' } },
    { layer: 'L1', card, dispatch, event: 'dispatch.start', fields: step ? { command: 'npm' } : {
      command: 'agent', facts: { card, pull, head, revision: 'acceptance-a' }, digest: evidence,
    } },
  ];
}

/** Report an independently written marker stream and return only its named marker lines. */
function namedMarkerLines(reads, starts = [], { earlier = false } = {}) {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  if (earlier) recordEvents(consumer, 'r-dispatch', starts);
  recordEvents(consumer, 'r-read', [...(earlier ? [] : starts), ...reads]);
  const ran = report(consumer);
  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /markers no dispatch wrote/);
  return { lines: ran.out.split('\n').filter((line) => line.startsWith('  card #')), out: ran.out };
}

test('report names an agent marker whose dispatch has no recorded start', () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  recordEvents(consumer, 'r-read', [markerRead()]);

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /markers no dispatch wrote/);
  assert.match(ran.out, /card #660.*reviewer.*head-a.*d-missing/);
});

test('report names no agent marker whose card, role, pull, head and evidence join its dispatch', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-judge' })], judgeStart());
  assert.deepEqual(lines, []);
});

test('report names a marker whose dispatch started at another head', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-judge', head: 'head-b' })], judgeStart());
  assert.match(lines[0], /card #660.*reviewer.*head-b.*d-judge/);
});

test('report names markers whose dispatch is for another card or role', () => {
  const reads = [markerRead({ dispatch: 'd-card', card: 661 }), markerRead({ dispatch: 'd-role', role: 'architect' })];
  const starts = [...judgeStart({ dispatch: 'd-card' }), ...judgeStart({ dispatch: 'd-role' })];
  const { lines } = namedMarkerLines(reads, starts);
  assert.equal(lines.length, 2);
  assert.match(lines[0], /card #661.*reviewer.*d-card/);
  assert.match(lines[1], /card #660.*architect.*d-role/);
});

test('report names a marker whose pull differs from its dispatch start', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-judge', pull: 43 })], judgeStart());
  assert.equal(lines.length, 1);
});

test('report names a marker whose evidence digest differs from its dispatch start', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-judge', evidence: 'other-evidence' })], judgeStart());
  assert.equal(lines.length, 1);
});

test('report names an agent marker with no dispatch id', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: null })]);
  assert.match(lines[0], /dispatch null/);
});

test('report names both distinct markers that name one dispatch id', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-judge', head: 'head-b' }), markerRead({ dispatch: 'd-judge', head: 'head-c' })], judgeStart());
  assert.equal(lines.length, 2);
});

test('report names both distinct joining markers that share a dispatch id', () => {
  const real = markerRead({ dispatch: 'd-judge' });
  real.fields.verdict = 'needs revision';
  const forged = markerRead({ dispatch: 'd-judge' });
  const { lines } = namedMarkerLines([real, forged], judgeStart());
  assert.equal(lines.length, 2, JSON.stringify(lines));
});

test('report names one marker read on three pulls at most once', () => {
  const reads = [42, 43, 44].map((pull) => markerRead({ pull }));
  const { lines } = namedMarkerLines(reads);
  assert.equal(lines.length, 1);
});

test('report names no owner marker, even without a dispatch', () => {
  const { lines } = namedMarkerLines([markerRead({ role: 'owner' })]);
  assert.deepEqual(lines, []);
});

test('report joins a marker read in a later run to its earlier dispatch', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-judge' })], judgeStart(), { earlier: true });
  assert.deepEqual(lines, []);
});

test('report names a marker when L3 recorded a dispatch but L1 refused its start', () => {
  const [l3] = judgeStart({ dispatch: 'd-refused' });
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-refused' })], [l3]);
  assert.equal(lines.length, 1);
});

test('report names a marker using a maker dispatch id', () => {
  const starts = judgeStart({ dispatch: 'd-maker', role: 'engineer' });
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-maker' })], starts);
  assert.equal(lines.length, 1);
});

test('report names a marker using a judge provisioning step dispatch id', () => {
  const starts = judgeStart({ dispatch: 'd-step', step: 'install' });
  const { lines } = namedMarkerLines([markerRead({ dispatch: 'd-step' })], starts);
  assert.equal(lines.length, 1);
});

test('report names an unreadable agent marker with its recorded reason', () => {
  const { lines } = namedMarkerLines([markerRead({ dispatch: null, reason: 'marker could not be parsed' })]);
  assert.match(lines[0], /marker could not be parsed/);
});

test('report does not name an edited marker when its dispatch joins', () => {
  const edited = markerRead({ dispatch: 'd-judge' });
  edited.fields.edited = true;
  const { lines } = namedMarkerLines([edited], judgeStart());
  assert.deepEqual(lines, []);
});

test('report treats one joining marker read before and after an edit as one marker', () => {
  const before = markerRead({ dispatch: 'd-judge' });
  const after = markerRead({ dispatch: 'd-judge' });
  after.fields.edited = true;
  const { lines } = namedMarkerLines([before, after], judgeStart());
  assert.deepEqual(lines, []);
});

test('report states both edges below its marker heading', () => {
  const { out } = namedMarkerLines([markerRead()]);
  assert.match(out, /markers no dispatch wrote\n(?:  card[^\n]*\n)*  only markers L2 recorded in this state directory are named\n  markers of role owner are never checked/);
});

/** Any line of L1's or L2's sections: a heading, a duration, the stream's count, or a rate or its absence. */
const L1_L2_SIGNAL = /^L[12]$|survivor rate|host-fault rate|dispatch\.end events|^ *dispatch \S+(?:, card #\d+)?: \d+ ms$/m;

test('report over a state directory holding no event stream says no events are recorded, naming the path it looked at', () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /no events are recorded/, ran.out);
  assert.ok(ran.out.includes(streamIn(consumer)), ran.out);
  assert.doesNotMatch(`${ran.out}${ran.err}`, L1_L2_SIGNAL);
});

// proves R-SAFE-5
test('report run against the source tree it is running from exits non-zero and names R-SAFE-5', () => {
  const ran = report(root);

  assert.notEqual(ran.code, 0, ran.out);
  assert.match(ran.err, /R-SAFE-5/, ran.err);
});

test('report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions', async () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  await recordRun(join(consumer, '.rigger'), FIVE_CARDS);

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.equal(printed(ran.out, 'throughput'), 2, ran.out);
  assert.equal(printed(ran.out, 'utilization'), 0.8, ran.out);
});

test('report over a run whose first and last events share a timestamp says the span is zero and prints no signal value', async () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  // Every card returns at minute 0, the minute the run starts, so every event carries one time.
  await recordRun(join(consumer, '.rigger'), { cards: [1, 2], releases: [[0, [1, 2]]] });

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /the span is zero/, ran.out);
  assert.doesNotMatch(ran.out, /throughput:|utilization:/, ran.out);
});

test('report computes utilization from the N the run recorded, not the concurrency the config declares', async () => {
  // The config declares N 5, and the run recorded N 3. Utilization over N 5 would be
  // 6 / (5 x 2.5) = 0.48; over the recorded N 3 it is 0.8, as FIVE_CARDS works out.
  const consumer = realpathSync(repositoryIn('rigger-report-', { 'rigger.config.mjs': `export default ${JSON.stringify({ ...config, concurrency: 5 })};\n` }));
  await recordRun(join(consumer, '.rigger'), { ...FIVE_CARDS, concurrency: 3 });

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.equal(printed(ran.out, 'utilization'), 0.8, ran.out);
});

test('report over a stream holding the layers a maker\'s dispatch records prints no signal for any other layer', async () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  await recordRun(join(consumer, '.rigger'), FIVE_CARDS);
  const layers = new Set(readFileSync(streamIn(consumer), 'utf8').trim().split('\n').map((line) => JSON.parse(line).layer));
  // L0 records a call.end for each git call, and a kill or sweep only where the host needed one.
  assert.deepEqual([...layers].filter((layer) => layer !== 'L0').sort(), ['L1', 'L2', 'L3']);

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.match(ran.out, /\bL3\b/, ran.out);
  assert.doesNotMatch(ran.out.replace(/^  only markers L2 recorded in this state directory are named\n/m, ''), /\bL[5-9]\b/, ran.out);
  assert.match(ran.out, /^L0$/m, ran.out);
  assert.match(ran.out, /^L1$/m, ran.out);
  assert.match(ran.out, /^L2$/m, ran.out);
  assert.match(ran.out, /^L4$/m, ran.out);
});

test('report over a stream holding a line that does not parse exits non-zero, names that line, and prints no signal', async () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  await recordRun(join(consumer, '.rigger'), FIVE_CARDS);
  const whole = readFileSync(streamIn(consumer), 'utf8').trim().split('\n');
  // The damage sits at line 3, with whole events either side of it.
  writeFileSync(streamIn(consumer), `${[...whole.slice(0, 2), '{"ts":"2026-01-01T00:', ...whole.slice(2)].join('\n')}\n`);

  const ran = report(consumer);

  assert.notEqual(ran.code, 0, ran.out);
  assert.match(ran.err, /\bline 3\b/, ran.err);
  assert.doesNotMatch(`${ran.out}${ran.err}`, /throughput|utilization/);
  assert.doesNotMatch(`${ran.out}${ran.err}`, L1_L2_SIGNAL);
});

test('report leaves the stream\'s bytes as they were', async () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  await recordRun(join(consumer, '.rigger'), FIVE_CARDS);
  const before = readFileSync(streamIn(consumer));

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.ok(readFileSync(streamIn(consumer)).equals(before), 'the stream changed under report');
});

test('report over a run that recorded no N prints its throughput and says it has no utilization', async () => {
  // A pull fired alone records no run.start. Two cards returning at 30 and 60 minutes: 2 slot
  // releases over the span from minute 0 to minute 60, 1 h, so throughput is 2 per hour.
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  await recordRun(join(consumer, '.rigger'), { cards: [1, 2], releases: [[30, [1]], [60, [2]]], entry: 'pull' });

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.equal(printed(ran.out, 'throughput'), 2, ran.out);
  assert.equal(printed(ran.out, 'utilization'), undefined, ran.out);
  assert.match(ran.out, /recorded no N/, ran.out);
});

test('report over a stream holding two runs prints each run\'s signals over that run\'s own span and N', async () => {
  // The first run is FIVE_CARDS: 2 per hour and 0.8. The second, recorded after it into the same
  // stream under N 1, pulls #1 at minute 0 and releases it at 60, a span of 1 h: 1 per hour, and
  // utilization 1 / (1 x 1) = 1. Merged into one span and one N the figures would be neither.
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  await recordRun(join(consumer, '.rigger'), FIVE_CARDS);
  await recordRun(join(consumer, '.rigger'), { run: 'r-second', concurrency: 1, cards: [1], releases: [[60, [1]]] });

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  const [first, second] = ran.out.slice(ran.out.indexOf('\nL3\n')).split(/^  run /m).slice(1);
  assert.match(first, /^r-237:/, ran.out);
  assert.match(second, /^r-second:/, ran.out);
  assert.deepEqual([printed(first, 'throughput'), printed(first, 'utilization')], [2, 0.8], ran.out);
  assert.deepEqual([printed(second, 'throughput'), printed(second, 'utilization')], [1, 1], ran.out);
});

/**
 * A directory that is the whole of the path a recorded run is given. It holds a stand-in for each
 * command a verb here could start, `git` and `gh`, and each records the call before anything
 * else: `gh` then refuses it, and `git` hands it on to the git the suite's own path finds. A
 * command started by name is found here or nowhere, so the record is every command the run issued
 * by name, and one it could not find would have left the run short of the output it is held to.
 * A command started by its absolute path is out of the record's reach.
 * Each stand-in is run once before this returns (`warmed`), exiting before it records anything.
 */
function recordingPath() {
  const dir = temporaryDirectory('rigger-report-path-');
  const git = process.env.PATH.split(delimiter).map((entry) => join(entry, 'git')).find((path) => existsSync(path));
  assert.ok(git && !git.includes("'"), `the suite's path holds no git this stand-in can name: ${git}`);
  const record = 'printf \'%s\\n\' "${0##*/} $*" >> "${0%/*}/calls"';
  for (const [name, then] of [['gh', 'exit 1'], ['git', `exec '${git}' "$@"`]]) {
    writeFileSync(join(dir, name), ['#!/bin/sh', EXIT_IF_WARMING, record, then, ''].join('\n'));
    chmodSync(join(dir, name), 0o755);
    warmed(join(dir, name));
  }
  const calls = join(dir, 'calls');
  return { dir, calls: () => (existsSync(calls) ? readFileSync(calls, 'utf8').split('\n').filter(Boolean) : []) };
}

test('report issues no gh command, by a record of every command it issues', async () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  await recordRun(join(consumer, '.rigger'), FIVE_CARDS);
  const path = recordingPath();

  const ran = spawnSync(process.execPath, [bin, 'report'], { cwd: consumer, encoding: 'utf8', env: { ...process.env, PATH: path.dir } });

  // The run did its whole work under the recording path, so nothing it needed was out of reach.
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(printed(ran.stdout, 'throughput'), 2, ran.stdout);
  const calls = path.calls();
  // Naming the tree it runs against is git's answer, so git is asked, and nothing else is.
  assert.ok(calls.length > 0, 'the record holds no command, so nothing shows it was being kept');
  assert.deepEqual(calls.filter((call) => !call.startsWith('git ')), [], calls.join('\n'));
});

test('the recording path, once made, has recorded no command', () => {
  assert.deepEqual(recordingPath().calls(), []);
});

/** Runs the real bin's `report` over a stream holding `runs`, each a run id and the events it records, in order. */
function reported(runs) {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  for (const [run, events] of runs) recordEvents(consumer, run, events);
  const ran = report(consumer);
  assert.equal(ran.code, 0, ran.err);
  return ran.out;
}

/** The lines of `out` under the unindented heading `layer`, up to the next unindented line. */
function section(out, layer) {
  const lines = out.split('\n');
  const start = lines.indexOf(layer);
  assert.notEqual(start, -1, `no ${layer} section in:\n${out}`);
  const end = lines.findIndex((line, index) => index > start && !line.startsWith(' '));
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

/** The lines of a section under its heading `heading`, `run <id>` or `across the stream`, unindented. */
function under(lines, heading) {
  const start = lines.indexOf(`  ${heading}`);
  assert.notEqual(start, -1, `no heading "${heading}" in:\n${lines.join('\n')}`);
  const end = lines.findIndex((line, index) => index > start && !line.startsWith('    '));
  return lines.slice(start + 1, end === -1 ? undefined : end).map((line) => line.slice(4));
}

/** The rate `name` among `lines` as [rate, numerator, denominator], or the line saying why it has none. */
function rateIn(lines, name) {
  const found = lines.filter((line) => line.startsWith(`${name}: `) || line.startsWith(`no ${name}: `));
  assert.equal(found.length, 1, `not one ${name} line in:\n${lines.join('\n')}`);
  const figures = found[0].match(new RegExp(`^${name}: (\\d+(?:\\.\\d+)?) \\(.* (\\d+), over .* (\\d+)\\)$`));
  return figures ? figures.slice(1).map(Number) : found[0];
}

/** One L1 `dispatch.end` of `dispatch`, taking `ms`, under `card` where one is given, with `fields` besides. */
const ended = (dispatch, ms, { card, ...fields } = {}) => ({ layer: 'L1', card, dispatch, event: 'dispatch.end',
  // L1 records `reason` in place of `exit` where it got no result for the command (`src/execution/run.mjs`).
  fields: 'reason' in fields ? { ms, ...fields } : { exit: 0, ms, ...fields } });

/** One L0 kill event `name` carrying `dispatch`, as L0 records a survivor or group it killed. */
const killed = (name, dispatch, card = 7) => ({ layer: 'L0', card, dispatch, event: name, fields: { pid: 4242 } });

test('report prints an L0 section, then L1, then L2, then L3, then L4, each headed by its layer, ahead of the marker check', () => {
  const out = reported([['r-a', [ended('d-1', 1000, { card: 7 })]]]);
  const headings = out.split('\n').filter((line) => /^L\d$/.test(line) || line === 'markers no dispatch wrote');
  assert.deepEqual(headings, ['L0', 'L1', 'L2', 'L3', 'L4', 'markers no dispatch wrote'], out);
});

test('report lists each dispatch.end of a run under that run, with its card where it carries one, and counts it across the stream', () => {
  const l1 = section(reported([['r-a', [ended('d-1', 1500, { card: 7 }), ended('d-2', 300)]]]), 'L1');
  const run = under(l1, 'run r-a');
  assert.ok(run.includes('dispatch d-1, card #7: 1500 ms'), run.join('\n'));
  assert.ok(run.includes('dispatch d-2: 300 ms'), run.join('\n'));
  assert.ok(under(l1, 'across the stream').includes('dispatch.end events: 2, each listed under its run'), l1.join('\n'));
});

/** The survivor rate L1's section prints for run `run`, and across the stream, over `runs`. */
function survivorRates(runs, run = runs[0][0]) {
  const l1 = section(reported(runs), 'L1');
  return { run: rateIn(under(l1, `run ${run}`), 'survivor rate'), stream: rateIn(under(l1, 'across the stream'), 'survivor rate') };
}

test('report counts a dispatch whose id a survivor.killed carries in the survivor rate\'s numerator', () => {
  // Two dispatches ended with a result, and L0 killed a survivor of d-1: 1 of 2, 0.5.
  const rates = survivorRates([['r-a', [ended('d-1', 100), ended('d-2', 100), killed('survivor.killed', 'd-1')]]]);
  assert.deepEqual(rates, { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report counts a dispatch whose id a group.killed carries in the survivor rate\'s numerator', () => {
  const rates = survivorRates([['r-a', [ended('d-1', 100), ended('d-2', 100), killed('group.killed', 'd-2')]]]);
  assert.deepEqual(rates, { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report lists the duration of a dispatch.end carrying reason and leaves it out of the survivor rate\'s denominator', () => {
  // d-2 got no result, so only d-1 is in the denominator, and L0 killed d-1's survivor: 1 of 1.
  const runs = [['r-a', [ended('d-1', 100), ended('d-2', 250, { reason: 'spawn ENOENT' }), killed('survivor.killed', 'd-1')]]];
  const l1 = section(reported(runs), 'L1');
  assert.ok(under(l1, 'run r-a').includes('dispatch d-2: 250 ms'), l1.join('\n'));
  assert.deepEqual(survivorRates(runs), { run: [1, 1, 1], stream: [1, 1, 1] });
});

test('report lists the duration of a dispatch.end carrying unread and keeps it in the survivor rate\'s denominator', () => {
  const runs = [['r-a', [ended('d-1', 120, { unread: 'the status could not be read' }), ended('d-2', 100), killed('survivor.killed', 'd-1')]]];
  const l1 = section(reported(runs), 'L1');
  assert.ok(under(l1, 'run r-a').includes('dispatch d-1: 120 ms'), l1.join('\n'));
  assert.deepEqual(survivorRates(runs), { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report counts a dispatch both kill events carry, or one carries twice, once in the survivor rate\'s numerator', () => {
  // Four kill events name two of three dispatches: 2 of 3, where counting events would give 4.
  const runs = [['r-a', [ended('d-1', 100), ended('d-2', 100), ended('d-3', 100),
    killed('survivor.killed', 'd-1'), killed('group.killed', 'd-1'), killed('group.killed', 'd-2'), killed('group.killed', 'd-2')]]];
  assert.deepEqual(survivorRates(runs), { run: [0.6667, 2, 3], stream: [0.6667, 2, 3] });
});

test('report counts a kill event carrying a dispatch id another run recorded for the run whose dispatch.end has that id', () => {
  const runs = [
    ['r-a', [ended('d-1', 100), ended('d-2', 100)]],
    ['r-b', [killed('survivor.killed', 'd-1'), ended('d-3', 100)]],
  ];
  assert.deepEqual(survivorRates(runs, 'r-a'), { run: [0.5, 1, 2], stream: [0.3333, 1, 3] });
  assert.deepEqual(survivorRates(runs, 'r-b').run, [0, 0, 1]);
});

test('report leaves out of the survivor rate\'s numerator a dispatch whose dispatch.end carries reason and whose id a kill event carries', () => {
  const runs = [['r-a', [ended('d-1', 100, { reason: 'spawn ENOENT' }), ended('d-2', 100), killed('survivor.killed', 'd-1')]]];
  assert.deepEqual(survivorRates(runs), { run: [0, 0, 1], stream: [0, 0, 1] });
});

test('report counts nowhere a kill event whose dispatch no dispatch.end in the stream carries', () => {
  const runs = [['r-a', [ended('d-1', 100), ended('d-2', 100), killed('survivor.killed', 'd-9'), killed('group.killed', 'd-9')]]];
  assert.deepEqual(survivorRates(runs), { run: [0, 0, 2], stream: [0, 0, 2] });
});

test('report counts nowhere a kill event whose dispatch is null or absent', () => {
  const runs = [['r-a', [ended('d-1', 100), ended('d-2', 100), killed('survivor.killed', null), killed('group.killed', undefined)]]];
  assert.deepEqual(survivorRates(runs), { run: [0, 0, 2], stream: [0, 0, 2] });
});

test('report leaves out of the survivor rate\'s numerator a dispatch only a timeout.killed or recorded.killed carries', () => {
  const runs = [['r-a', [ended('d-1', 100), ended('d-2', 100), killed('timeout.killed', 'd-1'), killed('recorded.killed', 'd-2')]]];
  assert.deepEqual(survivorRates(runs), { run: [0, 0, 2], stream: [0, 0, 2] });
});

test('report lists a provisioning step\'s dispatch.end and keeps it in the survivor rate\'s denominator', () => {
  const runs = [['r-a', [
    { layer: 'L3', card: 7, dispatch: 'd-step', event: 'dispatch', fields: { step: 'install', role: 'reviewer' } },
    ended('d-step', 400, { card: 7 }), ended('d-1', 100), killed('survivor.killed', 'd-step'),
  ]]];
  const l1 = section(reported(runs), 'L1');
  assert.ok(under(l1, 'run r-a').includes('dispatch d-step, card #7: 400 ms'), l1.join('\n'));
  assert.deepEqual(survivorRates(runs), { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

/** One L3 event `name` under `card`, as L3 records a claim. */
const claim = (name, card) => ({ layer: 'L3', card, event: name, fields: {} });

/** One L2 event `name` under `card`, carrying `fields`. */
const l2Event = (name, card, fields) => ({ layer: 'L2', card, event: name, fields });

/** One L2 maker.failed under `card`, as L2 records a maker that never started. */
const makerFailed = (card) => l2Event('maker.failed', card, { class: 'environment', reason: 'spawn ENOENT' });

test('report prints no duration line and no survivor rate for a run with no dispatch.end', () => {
  const l1 = section(reported([['r-a', [ended('d-1', 100)]], ['r-b', [claim('pull', 7)]]]), 'L1');
  assert.deepEqual(under(l1, 'run r-b'), ['no survivor rate: no dispatch in this run ended with a result']);
});

test('report prints no survivor rate across a stream with no dispatch.end, and never a 0', () => {
  const l1 = section(reported([['r-a', [claim('pull', 7)]]]), 'L1');
  assert.equal(rateIn(under(l1, 'across the stream'), 'survivor rate'), 'no survivor rate: no dispatch in the stream ended with a result');
});

/** The host-fault rate L2's section prints for run `run`, and across the stream, over `runs`. */
function hostFaultRates(runs, run = runs[0][0]) {
  const l2 = section(reported(runs), 'L2');
  return { run: rateIn(under(l2, `run ${run}`), 'host-fault rate'), stream: rateIn(under(l2, 'across the stream'), 'host-fault rate') };
}

test('report counts a maker.failed under a card in the host-fault numerator, over the run\'s work claims', () => {
  const runs = [['r-a', [claim('pull', 7), makerFailed(7), claim('slot.release', 7), claim('pull', 8)]]];
  assert.deepEqual(hostFaultRates(runs), { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report counts a judge.withheld under a card in the host-fault numerator', () => {
  const runs = [['r-a', [claim('pull', 7), l2Event('judge.withheld', 7, { role: 'reviewer', reason: 'no scratch', class: 'environment' }), claim('pull', 8)]]];
  assert.deepEqual(hostFaultRates(runs), { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report counts an environment attempt.failed carrying no maker in the host-fault numerator', () => {
  const runs = [['r-a', [claim('pull', 7), l2Event('attempt.failed', 7, { attempt: 1, class: 'environment', reason: 'fetch failed' }), claim('pull', 8)]]];
  assert.deepEqual(hostFaultRates(runs), { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report does not count an environment attempt.failed carrying maker, whose maker.failed is already counted', () => {
  const runs = [['r-a', [claim('pull', 7), makerFailed(7), l2Event('attempt.failed', 7, { attempt: 1, class: 'environment', maker: 'engineer', reason: 'spawn ENOENT' }), claim('pull', 8)]]];
  assert.deepEqual(hostFaultRates(runs), { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report does not count a card-local or out attempt.failed as a host fault', () => {
  const runs = [['r-a', [claim('pull', 7), l2Event('attempt.failed', 7, { attempt: 1, class: 'card-local', reason: 'workspace refused' }),
    claim('pull', 8), l2Event('attempt.failed', 8, { attempt: 1, class: 'out', reason: 'line moved' }), makerFailed(8)]]];
  assert.deepEqual(hostFaultRates(runs), { run: [0.5, 1, 2], stream: [0.5, 1, 2] });
});

test('report counts a pull with no merge.start under its card before that card\'s next pull as a work claim, and leaves out a merge claim', () => {
  // #7's first claim is a work claim: its merge.start follows #7's next pull. #8's claim and #7's
  // second are merge claims. One work claim, with one host fault: 1 of 1, where 3 pulls would give 1 of 3.
  const runs = [['r-a', [claim('pull', 7), makerFailed(7), claim('pull', 8), claim('merge.start', 8), claim('pull', 7), claim('merge.start', 7)]]];
  assert.deepEqual(hostFaultRates(runs), { run: [1, 1, 1], stream: [1, 1, 1] });
});

test('report prints no host-fault rate for a run with no work claim', () => {
  const l2 = section(reported([['r-a', [claim('pull', 7), claim('merge.start', 7)]], ['r-b', [claim('pull', 8)]]]), 'L2');
  assert.equal(rateIn(under(l2, 'run r-a'), 'host-fault rate'), 'no host-fault rate: no work claim in this run');
  assert.deepEqual(rateIn(under(l2, 'run r-b'), 'host-fault rate'), [0, 0, 1]);
});

test('report over two runs derives each run\'s L1 and L2 figures from its own events, and the stream\'s from both', () => {
  // r-a: d-1 killed, 1 of 1; one host fault over two work claims. r-b: neither of 2 killed; one
  // host fault over one work claim. The stream: 1 of 3, and 2 host faults over 3 work claims.
  const runs = [
    ['r-a', [claim('pull', 7), makerFailed(7), claim('pull', 8), ended('d-1', 100), killed('survivor.killed', 'd-1')]],
    ['r-b', [claim('pull', 9), l2Event('judge.withheld', 9, { role: 'reviewer', reason: 'no scratch', class: 'environment' }), ended('d-2', 100), ended('d-3', 100)]],
  ];
  assert.deepEqual(survivorRates(runs, 'r-a'), { run: [1, 1, 1], stream: [0.3333, 1, 3] });
  assert.deepEqual(survivorRates(runs, 'r-b').run, [0, 0, 2]);
  assert.deepEqual(hostFaultRates(runs, 'r-a'), { run: [0.5, 1, 2], stream: [0.6667, 2, 3] });
  assert.deepEqual(hostFaultRates(runs, 'r-b').run, [1, 1, 1]);
});

test('report\'s L1 and L2 figures do not change for an event or a field that no L1 or L2 signal reads', () => {
  const base = [claim('pull', 7), makerFailed(7), claim('pull', 8), ended('d-1', 100, { card: 7 }), ended('d-2', 100), killed('survivor.killed', 'd-1')];
  const noise = [
    { layer: 'L0', card: 7, event: 'call.end', fields: { system: 'git', operation: 'fetch', ms: 12, outcome: 'failed' } },
    { layer: 'L1', card: 8, dispatch: 'd-2', event: 'dispatch.start', fields: { command: 'agent' } },
    l2Event('attempt.decided', 7, { attempt: 1, decision: 'again' }),
    l2Event('review.waiting', 8, { category: 'ambiguous', raiser: 'loop', reason: 'x' }),
    { layer: 'L1', card: 8, dispatch: 'd-2', event: 'dispatch.timeout', fields: { timeout: 1000 } },
  ];
  // The same events with fields no signal reads added to them.
  const fielded = base.map((event) => ({ ...event, fields: { ...event.fields, queueDepth: 3, folderLeft: [], kept: 'x' } }));
  const sections = (events) => {
    const out = reported([['r-a', events]]);
    return [section(out, 'L1'), section(out, 'L2')];
  };
  const expected = sections(base);
  assert.deepEqual([rateIn(under(expected[0], 'run r-a'), 'survivor rate'), rateIn(under(expected[1], 'run r-a'), 'host-fault rate')], [[0.5, 1, 2], [0.5, 1, 2]]);
  assert.deepEqual(sections([...base, ...noise]), expected);
  assert.deepEqual(sections(fielded), expected);
});

/** The attempt counts and redo names, immediately after the stream's survivor rate. */
function attemptLines(runs) {
  const stream = under(section(reported(runs), 'L1'), 'across the stream');
  return stream.slice(stream.findIndex((line) => line.includes('survivor rate:')) + 1);
}

test('report counts first attempts from work claims with an L3 dispatch', () => {
  // "Redos after an interruption" counts claims, including provisioning, rather than dispatches.
  const cases = [
    ['one active claim', [claim('pull', 7), claim('dispatch', 7)], 1],
    ['no dispatch', [claim('pull', 7)], 0],
    ['provisioning only', [claim('pull', 7), { ...claim('dispatch', 7), fields: { step: 'install' } }], 1],
    ['merge claim', [claim('pull', 7), claim('dispatch', 7), claim('merge.start', 7)], 0],
    ['dispatch before pull', [claim('dispatch', 7), claim('pull', 7)], 0],
    ['another card dispatched', [claim('pull', 7), claim('dispatch', 8)], 0],
    ['another layer dispatched', [claim('pull', 7), { ...claim('dispatch', 7), layer: 'L1' }], 0],
    ['several dispatches in one claim', [claim('pull', 7), claim('dispatch', 7), claim('dispatch', 7)], 1],
    ['normally released claim', [claim('pull', 7), claim('dispatch', 7), claim('slot.release', 7)], 1],
    ['next pull bounds merge detection', [claim('pull', 7), claim('dispatch', 7), claim('pull', 7), claim('merge.start', 7)], 1],
    ['next pull bounds dispatch detection', [claim('pull', 7), claim('pull', 7), claim('dispatch', 7)], 1],
  ];
  const actual = Object.fromEntries(cases.map(([name, events]) => [name, attemptLines([['r-a', events]])]));
  const expected = Object.fromEntries(cases.map(([name, , first]) => [name, [`redos after an interruption: 0, first attempts: ${first}`]]));
  assert.deepEqual(actual, expected);
});

// proves R-STATE-3
test('report names redos after interruptions using the most recent earlier active work claim', () => {
  // Each expected count follows "Redos after an interruption", independently of workClaims.
  const active = (card = 7) => [claim('pull', card), claim('dispatch', card)];
  const cases = [
    ['redo beside another card first attempted', [['r-a', active()], ['r-b', [...active(), ...active(8)]]], 2, [[7, 'r-b']]],
    ['normal release', [['r-a', [...active(), claim('slot.release', 7)]], ['r-b', active()]], 2, []],
    ['same run', [['r-a', [...active(), ...active()]]], 2, []],
    ['idle intervening claim', [['r-a', active()], ['r-b', [claim('pull', 7), claim('slot.release', 7)]], ['r-c', active()]], 1, [[7, 'r-c']]],
    ['exit cleanup without release', [['r-a', [...active(), ended('d-a', 100, { card: 7 }), killed('group.killed', 'd-a')]], ['r-b', active()]], 1, [[7, 'r-b']]],
    ['redone transition alone', [['r-a', [l2Event('transition', 7, { cause: 'redone' })]]], 0, []],
    ['redone after normal release', [['r-a', [...active(), claim('slot.release', 7)]], ['r-b', [l2Event('transition', 7, { cause: 'redone' }), ...active()]]], 2, []],
    ['idle earlier claim', [['r-a', [claim('pull', 7)]], ['r-b', active()]], 1, []],
    ['merge intervening claim', [['r-a', active()], ['r-b', [...active(), claim('merge.start', 7)]], ['r-c', active()]], 1, [[7, 'r-c']]],
    ['most recent attempt ended normally', [['r-a', active()], ['r-b', [...active(), claim('slot.release', 7)]], ['r-c', active()]], 2, [[7, 'r-b']]],
    ['most recent attempt is in this run', [['r-a', active()], ['r-b', [...active(), ...active()]]], 2, [[7, 'r-b']]],
    ['release under another card', [['r-a', [...active(), claim('slot.release', 8)]], ['r-b', active()]], 1, [[7, 'r-b']]],
    ['release in another run', [['r-a', active()], ['r-b', [claim('slot.release', 7), ...active()]]], 1, [[7, 'r-b']]],
    ['release before pull', [['r-a', [claim('slot.release', 7), ...active()]], ['r-b', active()]], 1, [[7, 'r-b']]],
    ['each redo is named', [['r-z', active()], ['r-b', active()], ['r-a', active()]], 1, [[7, 'r-b'], [7, 'r-a']]],
    ['separate cards', [['r-a', active()], ['r-b', active(8)]], 2, []],
    ['unread events and fields', [
      ['r-a', [...active(), ended('d-a', 100, { card: 7 }), claim('pull', 9),
        { layer: 'L1', card: 9, event: 'dispatch.start', fields: {} }, ended('d-idle', 1, { card: 9 }),
        claim('dispatch.start', 9), claim('dispatch.end', 9), claim('unread', 9), l2Event('transition', 7, { cause: 'redone' })]],
      ['r-b', [...active(), ...active(8)].map((event) => ({ ...event, fields: { ...event.fields, interrupted: false, didSomething: false, merging: true, step: 'install' } }))],
    ], 2, [[7, 'r-b']]],
  ];
  const actual = Object.fromEntries(cases.map(([name, runs]) => [name, attemptLines(runs)]));
  const expected = Object.fromEntries(cases.map(([name, , first, redos]) => [name, [
    `redos after an interruption: ${redos.length}, first attempts: ${first}`,
    ...redos.map(([card, run]) => `redo after an interruption: card #${card}, run ${run}`),
  ]]));
  assert.deepEqual(actual, expected);
});

/** One L2 `transition` of `card` whose `cause` is `cause`, as L2's column changes record it. */
const transition = (card, cause) => l2Event('transition', card, { cause, from: 'review', to: 'coding' });

test('report counts rework per run and across the stream over the four causes that send a card back, and no other cause', () => {
  // By hand: r-a holds continued, conflicted, redone and merged, so 2; r-b holds continuedFromOwner,
  // conflictedFromOwner, continued, sound and rejudged, so 3; r-c holds none of the four, so 0; the stream 5.
  const out = reported([
    ['r-a', [transition(7, 'continued'), transition(8, 'conflicted'), transition(7, 'redone'), transition(8, 'merged')]],
    ['r-b', [transition(7, 'continuedFromOwner'), transition(9, 'conflictedFromOwner'), transition(9, 'continued'), transition(7, 'sound'), transition(9, 'rejudged')]],
    ['r-c', [transition(10, 'redone'), transition(10, 'mergedFromOwner'), claim('pull', 10)]],
  ]);
  const l4 = section(out, 'L4');
  assert.deepEqual([under(l4, 'run r-a')[0], under(l4, 'run r-b')[0], under(l4, 'run r-c')[0], under(l4, 'across the stream')[0]],
    ['rework: 2', 'rework: 3', 'rework: 0', 'rework: 5'], out);
});

/** The L4 lines across the stream that `runs` records. */
const l4Stream = (runs) => under(section(reported(runs), 'L4'), 'across the stream');

test('report derives the first-pass rate across the stream from merged cards with a marker read, over the rounds L2 counts', () => {
  // By hand: #7 merged, one round (head-a, read twice, once by the owner): numerator and denominator.
  // #8 merged from the owner, two rounds (head-a, head-b): denominator only. #9 merged, no marker
  // read: neither. #10 judged, never merged: neither. #11 merged in r-a, judged once in r-b: both.
  // So 2 of 3.
  const runs = [
    ['r-a', [
      markerRead({ card: 7 }), markerRead({ card: 7, role: 'owner' }), transition(7, 'merged'),
      markerRead({ card: 8 }), transition(8, 'continued'), markerRead({ card: 8, head: 'head-b' }), transition(8, 'mergedFromOwner'),
      transition(9, 'merged'),
      markerRead({ card: 10 }), transition(10, 'continued'),
      transition(11, 'merged'),
    ]],
    ['r-b', [markerRead({ card: 11 })]],
  ];
  assert.deepEqual(rateIn(l4Stream(runs), 'first-pass rate'), [0.6667, 2, 3]);
  assert.deepEqual([
    rateIn(l4Stream([['r-a', [markerRead({ card: 10 }), transition(10, 'continued')]]]), 'first-pass rate'),
    rateIn(l4Stream([['r-a', [transition(9, 'merged')]]]), 'first-pass rate'),
  ], Array(2).fill('no first-pass rate: no card in the stream was judged and merged'));
});

/**
 * One L3 `dispatch` of `card` by `role` at `tier`, as L3 records a maker's or a judge's
 * (`src/scheduling/loop.mjs`); a `tier` of undefined is left out, as JSON drops it.
 */
const dispatched = (card, role, tier, fields = {}) => ({ layer: 'L3', card, dispatch: `d-${card}-${role}`, event: 'dispatch',
  fields: { role, ...(tier === undefined ? {} : { tier }), attempt: 1, ...fields } });

test('report derives tier accuracy across the stream over card and role pairs, with a tier correction against the nearest earlier tiered dispatch', () => {
  // Each expected figure is counted by hand from the case's dispatches, in line order.
  const none = 'no tier accuracy: no card and role in the stream was dispatched at a tier';
  const cases = [
    ['one tier throughout', [['r-a', [dispatched(7, 'engineer', 'standard'), dispatched(7, 'engineer', 'standard')]]], [1, 1, 1]],
    ['a later dispatch at another tier', [['r-a', [dispatched(7, 'engineer', 'standard'), dispatched(7, 'engineer', 'high')]]], [0, 0, 1]],
    ['standard, high, standard', [['r-a', [dispatched(7, 'engineer', 'standard'), dispatched(7, 'engineer', 'high'), dispatched(7, 'engineer', 'standard')]]], [0, 0, 1]],
    ['two roles of one card, judged apart', [['r-a', [
      dispatched(7, 'engineer', 'standard'), dispatched(7, 'reviewer', 'high'), dispatched(7, 'engineer', 'standard'), dispatched(7, 'reviewer', 'standard'),
    ]]], [0.5, 1, 2]],
    ['two cards of one role, judged apart', [['r-a', [dispatched(7, 'engineer', 'standard'), dispatched(8, 'engineer', 'high'), dispatched(7, 'engineer', 'standard')]]], [1, 2, 2]],
    ['standard, no tier, high', [['r-a', [dispatched(7, 'engineer', 'standard'), dispatched(7, 'engineer'), dispatched(7, 'engineer', 'high')]]], [0, 0, 1]],
    ['standard, no tier, standard', [['r-a', [dispatched(7, 'engineer', 'standard'), dispatched(7, 'engineer'), dispatched(7, 'engineer', 'standard')]]], [1, 1, 1]],
    ['no tier, then standard', [['r-a', [dispatched(7, 'engineer'), dispatched(7, 'engineer', 'standard')]]], [1, 1, 1]],
    ['no tier only', [['r-a', [dispatched(7, 'engineer'), dispatched(7, 'engineer')]]], none],
    ['a step dispatch between, naming the role at another tier', [['r-a', [
      dispatched(7, 'reviewer', 'standard'), dispatched(7, 'reviewer', 'high', { step: 'install' }), dispatched(7, 'reviewer', 'standard'),
    ]]], [1, 1, 1]],
    ['a step dispatch alone, naming a judge\'s role', [['r-a', [dispatched(7, 'reviewer', 'high', { step: 'install' })]]], none],
    ['one pair across two runs', [['r-a', [dispatched(7, 'engineer', 'standard')]], ['r-b', [dispatched(7, 'engineer', 'high')]]], [0, 0, 1]],
    ['one tier across two runs', [['r-a', [dispatched(7, 'engineer', 'standard')]], ['r-b', [dispatched(7, 'engineer', 'standard')]]], [1, 1, 1]],
    ['no dispatch', [['r-a', [claim('pull', 7)]]], none],
  ];
  const actual = Object.fromEntries(cases.map(([name, runs]) => [name, rateIn(l4Stream(runs), 'tier accuracy')]));
  assert.deepEqual(actual, Object.fromEntries(cases.map(([name, , expected]) => [name, expected])));
});

test('report\'s L4 figures do not change for an event or a field that no L4 signal reads', () => {
  // By hand: rework 1 (continued); #7 merged after one round, 1 of 1; #7's engineer at one tier, 1 of 1.
  const base = [
    claim('pull', 7), dispatched(7, 'engineer', 'standard'), markerRead({ card: 7 }), transition(7, 'continued'),
    dispatched(7, 'engineer', 'standard'), transition(7, 'merged'),
  ];
  const noise = [
    { layer: 'L0', card: 7, event: 'call.end', fields: { system: 'git', operation: 'fetch', ms: 12, outcome: 'failed' } },
    { layer: 'L1', card: 7, dispatch: 'd-7-engineer', event: 'dispatch.start', fields: { command: 'agent' } },
    ended('d-7-engineer', 100, { card: 7 }),
    l2Event('attempt.decided', 7, { attempt: 1, decision: 'again' }),
    l2Event('review.waiting', 7, { category: 'ambiguous', raiser: 'loop', reason: 'x' }),
    claim('slot.release', 7), claim('merge.start', 7),
  ];
  // The same events with fields no L4 signal reads added to them.
  const fielded = base.map((event) => ({ ...event, fields: { ...event.fields, queueDepth: 3, folderLeft: [], kept: 'x', attempt: 9 } }));
  const l4 = (events) => section(reported([['r-a', events]]), 'L4');
  const expected = l4(base);
  assert.deepEqual([under(expected, 'run r-a'), under(expected, 'across the stream')[0], rateIn(under(expected, 'across the stream'), 'first-pass rate'),
    rateIn(under(expected, 'across the stream'), 'tier accuracy')], [['rework: 1'], 'rework: 1', [1, 1, 1], [1, 1, 1]]);
  assert.deepEqual(l4([...base, ...noise]), expected);
  assert.deepEqual(l4(fielded), expected);
});

/**
 * One L0 `call.end` of `system` ending in `outcome`, in the shape "L0's call events" gives it: a
 * forge call carries `side`, a git call `operation`, and both carry `ms`. `fields` replaces or adds
 * to those. An undefined `system` or `outcome` leaves that field out of the line.
 */
const callEnd = (system, outcome, fields = {}) => ({ layer: 'L0', event: 'call.end',
  fields: { system, ...(system === 'git' ? { operation: 'fetch' } : { side: 'read' }), ms: 7, outcome, ...fields } });

test('report prints the L0, L1, L2, L3 and L4 headings, then the marker check, and no other layer, for a stream holding events of each', () => {
  const out = reported([['r-a', [
    callEnd('forge', 'ok'), ended('d-1', 1000, { card: 7 }), transition(7, 'continued'), claim('pull', 7),
    { layer: 'L4', card: 7, event: 'quality.noted', fields: {} },
  ]]]);
  const headings = out.split('\n').filter((line) => /^L\d$/.test(line) || line === 'markers no dispatch wrote');
  assert.deepEqual(headings, ['L0', 'L1', 'L2', 'L3', 'L4', 'markers no dispatch wrote'], out);
  assert.deepEqual(out.split('\n').filter((line) => /^L\d/.test(line)), ['L0', 'L1', 'L2', 'L3', 'L4'], out);
});

/** What a stream's every run records beside its calls: a work claim and a dispatch that ended, so no run is only calls. */
const floor = [claim('pull', 7), ended('d-1', 100, { card: 7 })];

/**
 * The substrate fault rate of `system` over `events`, as `rateIn` reads its line, derived from
 * "What `report` derives": the denominator is the L0 `call.end` events whose `system` is `system`,
 * the numerator those whose `outcome` is `failed` or `timed-out`. Where the denominator is zero, the
 * line saying there is no rate, `where` naming the span.
 */
function expectedFaultRate(events, system, where) {
  const calls = events.filter(({ layer, event, fields }) => layer === 'L0' && event === 'call.end' && fields.system === system);
  const faults = calls.filter(({ fields }) => fields.outcome === 'failed' || fields.outcome === 'timed-out').length;
  return calls.length === 0 ? `no ${system} fault rate: no ${system} call in ${where}` : [Number((faults / calls.length).toFixed(4)), faults, calls.length];
}

/** The two rate lines under `heading` in `out`'s L0 section, checked to be exactly two, forge first and git second, each read by rateIn. */
function faultRates(out, heading) {
  const lines = under(section(out, 'L0'), heading);
  assert.equal(lines.length, 2, `not exactly two lines under "${heading}" in:\n${out}`);
  return { forge: rateIn(lines.slice(0, 1), 'forge fault rate'), git: rateIn(lines.slice(1), 'git fault rate') };
}

/**
 * Runs `report` over `runs` and asserts its L0 section: each run's heading in the order the runs
 * first appear, then `across the stream`, and under each the forge and git rates derived from the
 * events recorded there. Returns the output.
 */
function assertFaultRates(runs) {
  const out = reported(runs);
  const ids = [...new Set(runs.map(([run]) => run))];
  assert.deepEqual(section(out, 'L0').filter((line) => /^ {2}\S/.test(line)), [...ids.map((run) => `  run ${run}`), '  across the stream'], out);
  for (const run of ids) {
    const events = runs.filter(([id]) => id === run).flatMap(([, recorded]) => recorded);
    assert.deepEqual(faultRates(out, `run ${run}`), { forge: expectedFaultRate(events, 'forge', 'this run'), git: expectedFaultRate(events, 'git', 'this run') }, out);
  }
  const all = runs.flatMap(([, recorded]) => recorded);
  assert.deepEqual(faultRates(out, 'across the stream'), { forge: expectedFaultRate(all, 'forge', 'the stream'), git: expectedFaultRate(all, 'git', 'the stream') }, out);
  return out;
}

/** F7's calls before their fields change: one of each outcome of each system. */
const F7_CALLS = ['ok', 'failed', 'timed-out'].flatMap((outcome) => [callEnd('forge', outcome), callEnd('git', outcome)]);

/** Table F's streams, by row: each a list of runs, each a run id and the events it records, in order. */
const TABLE_F = {
  F1: [['r-a', [...floor, callEnd('forge', 'ok'), callEnd('forge', 'failed'), callEnd('forge', 'timed-out')]]],
  F2: [['r-a', [...floor, callEnd('forge', 'ok'), callEnd('git', 'ok'), callEnd('git', 'failed'), callEnd('git', 'timed-out')]]],
  F3: [['r-a', [...floor, callEnd('forge', 'failed'), callEnd('forge', 'cancelled'), callEnd('forge', undefined), callEnd('git', 'refused'), callEnd('git', undefined)]]],
  F5: [['r-a', [...floor, callEnd('forge', 'ok'), callEnd('git', 'ok'),
    ...['L1', 'L2', 'L3', 'L4'].flatMap((layer) => [{ ...callEnd('forge', 'failed'), layer }, { ...callEnd('git', 'timed-out'), layer }])]]],
  F4: [['r-a', [...floor, callEnd('forge', 'ok'), callEnd('git', 'ok'),
    callEnd('gh', 'failed'), callEnd('Git', 'failed'), callEnd(null, 'timed-out'), callEnd(undefined, 'failed'), callEnd('', 'failed')]]],
  F6: [['r-a', [...floor, callEnd('forge', 'failed'), callEnd('git', 'ok'),
    { layer: 'L5', event: 'push.end', fields: { ref: 'refs/rigger/events', outcome: 'failed', ms: 40, reason: 'git exited 128' } },
    { layer: 'L0', event: 'fetch.retried', fields: { ref: 'refs/heads/main', tries: 2 } },
    killed('survivor.killed', 'd-1'), killed('group.killed', 'd-1'), ended('d-2', 200, { card: 8 }),
    callEnd('git', 'timed-out')]]],
  F7: [['r-a', [...floor, ...F7_CALLS.map((call, index) => [
    { ...call, card: 9, dispatch: 'd-9', fields: { ...call.fields, side: 'item-write', operation: 'worktree', ms: 90_000 } },
    { ...call, fields: { system: call.fields.system, outcome: call.fields.outcome } },
    { ...call, card: 7, fields: { ...call.fields, queueDepth: 3, reason: 'timed-out', exit: 1, tries: 4, kept: 'x' } },
  ][index % 3])]]],
  F8: [
    ['r-a', [...floor, callEnd('forge', 'failed'), callEnd('git', 'ok')]],
    ['r-b', [...floor, callEnd('forge', 'timed-out'), callEnd('git', 'failed'), callEnd('git', 'failed')]],
    ['r-a', [callEnd('forge', 'ok'), callEnd('git', 'ok')]],
  ],
  F9: [['r-a', [...floor, callEnd('forge', 'failed'), callEnd('forge', 'ok')]], ['r-b', [...floor, callEnd('git', 'timed-out')]]],
  F10: [['r-a', [...floor, killed('survivor.killed', 'd-1')]], ['r-b', [...floor]]],
  F14: [['r-a', [...floor, callEnd('forge', 'ok'), callEnd('forge', 'ok'), callEnd('forge', null), callEnd('git', 'ok')]]],
};

test('report over a stream holding no call.end prints the L0 section, with no forge and no git fault rate in each run and across the stream (F10)', () => {
  const out = assertFaultRates(TABLE_F.F10);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: 'no forge fault rate: no forge call in this run', git: 'no git fault rate: no git call in this run' });
  assert.deepEqual(faultRates(out, 'across the stream'), { forge: 'no forge fault rate: no forge call in the stream', git: 'no git fault rate: no git call in the stream' });
});

test('report counts a forge call.end that failed or timed out in the run\'s forge fault rate, over every forge call.end (F1)', () => {
  // By hand: ok, failed and timed-out, one each, so 2 faults over 3 forge calls.
  const out = assertFaultRates(TABLE_F.F1);
  assert.deepEqual(faultRates(out, 'run r-a').forge, [0.6667, 2, 3], out);
});

test('report counts a git call.end that failed or timed out in the run\'s git fault rate, and leaves the forge rate to the forge calls (F2)', () => {
  // By hand: git ok, failed and timed-out, one each, so 2 of 3; the one forge call is ok, so forge is 0 of 1.
  const out = assertFaultRates(TABLE_F.F2);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [0, 0, 1], git: [0.6667, 2, 3] }, out);
  const forgeOnly = TABLE_F.F2.map(([run, events]) => [run, events.filter(({ fields }) => fields.system !== 'git')]);
  assert.deepEqual(faultRates(reported(forgeOnly), 'run r-a').forge, faultRates(out, 'run r-a').forge, out);
});

test('report counts a call.end whose outcome is none of ok, failed and timed-out, or is absent, in its system\'s denominator and not its numerator (F3)', () => {
  // By hand: forge failed, cancelled and no outcome, so 1 of 3; git refused and no outcome, so 0 of 2.
  const out = assertFaultRates(TABLE_F.F3);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [0.3333, 1, 3], git: [0, 0, 2] }, out);
});

test('report counts a call.end recorded under a layer other than L0 in neither rate (F5)', () => {
  // By hand: the L0 calls are one ok forge call and one ok git call, 0 of 1 each; the failed and
  // timed-out calls under L1 to L4 count nowhere.
  const out = assertFaultRates(TABLE_F.F5);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [0, 0, 1], git: [0, 0, 1] }, out);
});

test('report counts a call.end whose system is neither forge nor git, or is absent, in neither rate (F4)', () => {
  // By hand: one ok forge call and one ok git call, 0 of 1 each; the failed and timed-out calls of
  // gh, Git, null, no system and the empty system count nowhere.
  const out = assertFaultRates(TABLE_F.F4);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [0, 0, 1], git: [0, 0, 1] }, out);
});

/** The events F6 adds beside the calls: every one that is not an L0 `call.end`. */
const OTHER_EVENTS = new Set(['push.end', 'fetch.retried', 'survivor.killed', 'group.killed', 'dispatch.end']);

test('report prints the same L0 section for a stream with push.end, fetch.retried, kills and a dispatch.end beside its calls as without them (F6)', () => {
  // By hand: forge failed, 1 of 1; git ok and timed-out, 1 of 2. The failed push.end counts nowhere.
  const out = assertFaultRates(TABLE_F.F6);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [1, 1, 1], git: [0.5, 1, 2] }, out);
  const callsOnly = TABLE_F.F6.map(([run, events]) => [run, events.filter(({ event }) => !OTHER_EVENTS.has(event))]);
  assert.deepEqual(section(reported(callsOnly), 'L0'), section(out, 'L0'), out);
});

test('report prints the same L0 section for calls whose side, operation, ms, card and dispatch change, are absent, or are joined by fields no signal reads (F7)', () => {
  const out = assertFaultRates(TABLE_F.F7);
  // By hand: each system ok, failed and timed-out, so 2 of 3 each, whatever the other fields hold.
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [0.6667, 2, 3], git: [0.6667, 2, 3] }, out);
  assert.deepEqual(section(out, 'L0'), section(reported([['r-a', [...floor, ...F7_CALLS]]]), 'L0'), out);
});

test('report derives each run\'s fault rates from its own calls, and the stream\'s as the sums of the runs\' (F8)', () => {
  // By hand: r-a records forge failed, ok and git ok, ok, in two stretches: forge 1 of 2, git 0 of 2.
  // r-b: forge timed-out, 1 of 1; git failed, failed, 2 of 2. The stream: forge 2 of 3, git 2 of 4.
  const out = assertFaultRates(TABLE_F.F8);
  const [a, b, stream] = ['run r-a', 'run r-b', 'across the stream'].map((heading) => faultRates(out, heading));
  assert.deepEqual([a, b], [{ forge: [0.5, 1, 2], git: [0, 0, 2] }, { forge: [1, 1, 1], git: [1, 2, 2] }], out);
  assert.deepEqual(stream, { forge: [0.6667, 2, 3], git: [0.5, 2, 4] }, out);
  for (const system of ['forge', 'git']) {
    assert.deepEqual(stream[system].slice(1), [a[system][1] + b[system][1], a[system][2] + b[system][2]], out);
  }
});

test('report says a run with calls of one system only has no rate for the other, and never prints 0 for it (F9)', () => {
  const out = assertFaultRates(TABLE_F.F9);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [0.5, 1, 2], git: 'no git fault rate: no git call in this run' }, out);
  assert.deepEqual(faultRates(out, 'run r-b'), { forge: 'no forge fault rate: no forge call in this run', git: [1, 1, 1] }, out);
  assert.deepEqual(faultRates(out, 'across the stream'), { forge: [0.5, 1, 2], git: [1, 1, 1] }, out);
});

test('report prints a fault rate of 0 where no call of a system failed or timed out, and counts an outcome of null in the denominator (F14)', () => {
  // By hand: forge ok, ok and null, 0 of 3; git ok, 0 of 1. A zero numerator over calls is a rate of 0, not no rate.
  const out = assertFaultRates(TABLE_F.F14);
  assert.deepEqual(faultRates(out, 'run r-a'), { forge: [0, 0, 3], git: [0, 0, 1] }, out);
  assert.deepEqual(faultRates(out, 'across the stream'), { forge: [0, 0, 3], git: [0, 0, 1] }, out);
});

test('report over a state directory holding no stream prints no L0 heading and no fault rate, and says no events are recorded as it did (F11)', () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));

  const ran = report(consumer);

  assert.equal(ran.code, 0, ran.err);
  assert.equal(ran.out, `rigger report: no events are recorded; there is no stream at ${streamIn(consumer)}\n`, ran.out);
  assert.doesNotMatch(`${ran.out}${ran.err}`, /^L0$|fault rate/m);
});

test('report over a stream of calls holding a line that does not parse exits 1, names that line, and prints no L0 heading and no fault rate (F12)', () => {
  const consumer = realpathSync(repositoryIn('rigger-report-'));
  recordEvents(consumer, 'r-a', [...floor, ...F7_CALLS]);
  const whole = readFileSync(streamIn(consumer), 'utf8').trim().split('\n');
  // The damage sits at line 3, with whole calls either side of it.
  writeFileSync(streamIn(consumer), `${[...whole.slice(0, 2), '{"ts":"2026-01-01T00:', ...whole.slice(2)].join('\n')}\n`);

  const ran = report(consumer);

  assert.equal(ran.code, 1, ran.out);
  assert.match(ran.err, /^rigger report: .*\bline 3\b.*, so no signal is derived$/m, ran.err);
  assert.doesNotMatch(`${ran.out}${ran.err}`, /^L0$|fault rate/m);
});

test('report prints the same L1, L2, L3 and L4 sections and marker check for each Table F stream as for that stream with its call.end events removed', () => {
  // From the L1 heading to the end: every section after L0, and the marker check.
  const afterL0 = (out) => out.split('\n').slice(out.split('\n').indexOf('L1'));
  for (const [row, runs] of Object.entries(TABLE_F)) {
    const out = reported(runs);
    const without = reported(runs.map(([run, events]) => [run, events.filter(({ event }) => event !== 'call.end')]));
    assert.ok(afterL0(out).length > 1, `${row}: no L1 section in:\n${out}`);
    assert.deepEqual(afterL0(out), afterL0(without), `${row}:\n${out}`);
  }
});
