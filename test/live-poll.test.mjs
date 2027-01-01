// ABOUTME: Proves the poll interval is live through the `run` verb on an injected clock: each poll
// is timed from the config file as it is then, a refused or a non-live change is recorded once, and a
// pull and a merge keep their bounds across a change of interval.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import * as live from '../src/config/live.mjs';
import { validate } from '../src/config/validate.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';
import rigger from '../rigger.config.mjs';
import { START, manualClock } from './clock-report-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { HOURLY_REPORT, keptUpRunVerb } from './kept-up-verb-world.mjs';
import { run as runVerb } from './inline-verbs.mjs';
import { positive } from './loop-world.mjs';
import { SETTLES_WITHIN as BOUNDS } from './settles-within.mjs';
import { ADMITTED, REPO, card } from './verb-consumer.mjs';

const { 60_000: SETTLES_WITHIN } = BOUNDS;

/**
 * The `run` verb kept up over `items` on a manual clock, at the poll of 1000 ms its world declares,
 * with `armed` holding the time of each timer the clock was asked for, in order.
 */
function polling(options = {}) {
  const clock = manualClock();
  const armed = [];
  const schedule = clock.schedule;
  clock.schedule = (call, delay) => {
    armed.push(clock.now() + delay);
    return schedule(call, delay);
  };
  // The `run` verb with the live settings' own reader, which `inline-verbs.mjs` otherwise withholds.
  const verb = (given) => runVerb({ ...given, reread: live.liveSettings });
  const here = keptUpRunVerb({ clock, triggers: HOURLY_REPORT, verb, ...options });
  const path = join(here.consumer, 'rigger.config.mjs');
  const stream = join(here.consumer, '.rigger');
  const events = () => (existsSync(streamPath(stream)) ? readEvents(stream) : []);
  const config = () => JSON.parse(readFileSync(path, 'utf8').slice('export default '.length, -2));
  return {
    ...here,
    clock,
    events,
    /** Saves the consumer's config with `edit` applied to it as it is now. */
    edit: (edit) => {
      const next = config();
      edit(next);
      writeFileSync(path, `export default ${JSON.stringify(next)};\n`);
    },
    /** Settles once the next poll is set for `at` milliseconds after the start. */
    setFor: (at) => positive(() => armed.at(-1) === START + at, 20_000)
      .catch(() => assert.fail(`the next poll is set for ${armed.at(-1) - START} ms after the start, not ${at}`)),
    /** How long after the start each pull trigger was recorded. */
    pulls: () => events().filter(({ event, trigger }) => event === 'trigger' && trigger === 'pull').map(({ ts }) => Date.parse(ts) - START),
    named: (name) => events().filter(({ layer, event }) => layer === 'L3' && event === name),
  };
}

// proves R-CONFIG-13
test('a poll interval saved while run runs sets the time of each poll after it, and a poll already set keeps its time', SETTLES_WITHIN, async () => {
  const here = polling();
  try {
    await here.setFor(1000);
    here.edit((config) => { config.clock.poll = 5000; });
    await here.clock.advance(START + 999);
    assert.deepEqual(here.pulls(), [0], 'no poll before the one already set');
    await here.clock.advance(START + 1000);
    assert.deepEqual(here.pulls(), [0, 1000], 'the poll already set kept its time');
    await here.setFor(6000);
    await here.clock.advance(START + 5999);
    assert.deepEqual(here.pulls(), [0, 1000], 'no poll before the saved interval');
    here.edit((config) => { config.clock.poll = 200; });
    await here.clock.advance(START + 6000);
    await here.setFor(6200);
    await here.clock.advance(START + 6200);
    assert.deepEqual(here.pulls(), [0, 1000, 6000, 6200]);
    assert.deepEqual([...here.named('config.refused'), ...here.named('config.changed')], [], 'the live setting is neither refused nor a change to wait for a restart');
  } finally {
    await here.ended();
  }
});

// proves R-CONFIG-14
test('a re-read that finds the configuration invalid keeps the last valid interval, records each distinct refusal once until a valid read, and leaves run running', SETTLES_WITHIN, async () => {
  const here = polling();
  let ran = false;
  here.running.then(() => { ran = true; });
  /** Saves `edit` with the poll already set for `at`, and fires that poll and the one after it, each still 1000 ms apart. */
  const twoPolls = async (at, edit) => {
    await here.setFor(at);
    here.edit(edit);
    for (const each of [at, at + 1000]) {
      await here.clock.advance(START + each);
      await here.setFor(each + 1000);
    }
  };
  const reasons = () => here.named('config.refused').map(({ reason }) => reason);
  try {
    await twoPolls(1000, (config) => { config.clock.poll = 0; });
    assert.equal(reasons().length, 1, `one record over two reads: ${reasons()}`);
    assert.match(reasons()[0], /`clock\.poll`.*0/);
    await twoPolls(3000, (config) => { delete config.clock; });
    assert.equal(reasons().length, 2, `the removed clock is another refusal: ${reasons()}`);
    assert.match(reasons()[1], /`clock\.poll`/);
    const triggers = HOURLY_REPORT;
    await twoPolls(5000, (config) => { config.clock = { poll: 1000, triggers }; });
    assert.equal(reasons().length, 2, 'a valid read records nothing');
    await twoPolls(7000, (config) => { config.clock.poll = 0; });
    assert.deepEqual(reasons().slice(2), [reasons()[0]], 'the same refusal is recorded again after a valid read');
    assert.deepEqual(here.pulls(), [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000]);
    assert.equal(ran, false, 'run is still running');
  } finally {
    await here.ended();
  }
});

// proves R-CONFIG-15
test('a re-read that finds a setting that is not live changed keeps the value the start read and records the change once, naming the key', SETTLES_WITHIN, async () => {
  const here = polling();
  try {
    await here.setFor(1000);
    // The template's placeholder Namespace is one the validator refuses, so a read that judged it,
    // in place of the start's, would be refused.
    here.edit((config) => {
      config.temporal.namespace = 'your-temporal-namespace';
      config.concurrency = 'many';
    });
    for (const at of [1000, 2000, 3000]) {
      await here.clock.advance(START + at);
      await here.setFor(at + 1000);
    }
    assert.deepEqual(here.named('config.changed').map(({ key }) => key).sort(), ['concurrency', 'temporal.namespace']);
    assert.deepEqual(here.named('config.refused'), [], 'the start\'s values are the ones judged');
    assert.deepEqual(here.pulls(), [0, 1000, 2000, 3000]);
  } finally {
    await here.ended();
  }
});

// proves R-CONFIG-13
test('clock.poll is refused, by name, below 1, above 86,400,000 and where it is not a whole number, and accepted at each end', () => {
  const polled = (poll) => validate({ ...rigger, clock: { poll } }).filter((refusal) => refusal.includes('`clock.poll`'));
  for (const poll of [0, 86_400_001, 1.5]) assert.equal(polled(poll).length, 1, `${poll}: ${polled(poll)}`);
  for (const poll of [1, 86_400_000]) assert.deepEqual(validate({ ...rigger, clock: { poll } }), [], `${poll}`);
});

// proves R-CONFIG-13
test('a card that enters Ready before the poll interval grows is pulled no later than the larger interval after it did', SETTLES_WITHIN, async () => {
  const here = polling({ items: [card(10, 'Done')], plan: { 10: { engineer: { hold: true } } } });
  try {
    await here.setFor(1000);
    await here.clock.advance(START + 300);
    const state = JSON.parse(readFileSync(here.fake.statePath, 'utf8'));
    state.model.items[0].column = 'Ready';
    writeFileSync(here.fake.statePath, JSON.stringify(state));
    here.edit((config) => { config.clock.poll = 5000; });
    await here.clock.advance(START + 1000);
    const [pulled] = here.named('pull');
    assert.ok(pulled, 'the card was pulled');
    assert.ok(Date.parse(pulled.ts) - START <= 300 + 5000, pulled.ts);
  } finally {
    await here.ended();
  }
});

// proves R-CONFIG-13
test('a card whose checks pass before the poll interval grows is merged no later than the larger interval after they did', SETTLES_WITHIN, async () => {
  const head = 'a'.repeat(40);
  const here = polling({ items: [card(10, 'Review')] });
  seedRepositoryAt(here.fake.statePath, {
    repo: REPO,
    // The forge's shapes for a required check and its run: GitHub's REST reference, "Get rules for a
    // branch" and "List check runs for a Git reference", as `test/fake-gh.mjs` answers each.
    rules: { main: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'ci' }] } }] },
    checks: { [head]: [{ name: 'ci', status: 'in_progress', conclusion: null, app: { id: 15368 } }] },
    mergeable: { 101: 'MERGEABLE' },
    pullRequests: [{
      number: 101, head: 'rigger-10', sha: head, mergeable: 'mergeable', mergeBase: '7'.repeat(40),
      comments: [markerComment({ card: 10, pull: 101, head, body: ADMITTED })],
    }],
  });
  const merged = () => here.named('merge.end');
  try {
    await here.setFor(1000);
    assert.deepEqual(merged(), [], 'not merged while its check is pending');
    await here.clock.advance(START + 300);
    const state = JSON.parse(readFileSync(here.fake.statePath, 'utf8'));
    state.repository.checks[head] = [{ name: 'ci', status: 'completed', conclusion: 'success', app: { id: 15368 } }];
    writeFileSync(here.fake.statePath, JSON.stringify(state));
    here.edit((config) => { config.clock.poll = 5000; });
    await here.clock.advance(START + 1000);
    await positive(() => merged().length === 1);
    assert.ok(Date.parse(merged()[0].ts) - START <= 300 + 5000, merged()[0].ts);
  } finally {
    await here.ended();
  }
});
