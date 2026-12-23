// ABOUTME: Shares preexisting card histories and expected admission and rule outcomes across run boundaries.

import assert from 'node:assert/strict';
import { KINDS, PROJECT, REPO, card, consumerConfig } from './verb-consumer.mjs';
import { markerComment } from './fake-repository.mjs';
import { join } from 'node:path';
import { admissionOf, closerText, seed, TIME } from './admission-world.mjs';
import { eventsOf } from './claim-world.mjs';

/** The first line `gh` prints for the refusal, as #1090 recorded it and the private fixture answered it on 2026-11-05. */
const FEATURE_REFUSED = 'gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)';

/** A kind that ends with the owner, `change`, and one that names no owner, `merged`, each under two agent judges. */
const privateFreeSettings = () => ({ ...consumerConfig(1), kinds: {
  change: { ...KINDS.change, judges: ['reviewer', 'architect', 'owner'] },
  merged: { ...KINDS.change, select: { labels: ['type:merged'] }, judges: ['reviewer', 'architect'] },
} });

/** A stand-in plan under which card `number`'s maker opens a pull request and both agent judges write sound markers. */
const panelled = (number) => ({ [number]: { engineer: { pr: true }, reviewer: { findings: true }, architect: { findings: true } } });

/** What the fake board holds and every merge sent: the facts each row's claim and write oracle reads. */
const forgeOf = async ({ fake }) => {
  const model = await fake.model();
  return { columns: Object.fromEntries((await model.operations.readItems()).map(({ number, column }) => [number, column])), writes: model.writes(),
    merges: fake.sent().filter((args) => args[1]?.endsWith('/merge')) };
};

/** The events a consumer's stream holds, as `eventsOf` reads them, for `run` alone where one is named. */
const streamOf = ({ consumer }, run) => eventsOf({ consumer }).filter((event) => run === undefined || event.run === run);

/** The pull request a seeded card holds: #70 from rigger-10 at this head, its markers `comments`. */
const SEEDED_HEAD = 'c'.repeat(40);
const seededPull = (comments) => ({ branches: ['rigger-10'], mergeable: { 70: 'MERGEABLE' }, pullRequests: [{ number: 70, head: 'rigger-10', sha: SEEDED_HEAD, mergeBase: 'd'.repeat(40), comments }] });
const soundMarkers = (...roles) => roles.map((role) => markerComment({ card: 10, pull: 70, head: SEEDED_HEAD, body: card(10, 'Review').body, role }));

/** Each preexisting card a run can meet, by name: its column, labels and markers. */
const PREEXISTING = {
  'a Review card of a kind ending with the owner': { column: 'Review', labels: ['type:change'], roles: ['reviewer', 'architect'] },
  'a Review card of a kind naming no owner': { column: 'Review', labels: ['type:merged'], roles: ['reviewer', 'architect'] },
  'an Owner card with no owner verdict': { column: 'Owner', labels: ['type:change'], roles: ['reviewer', 'architect'] },
  'an Owner card with a sound owner verdict': { column: 'Owner', labels: ['type:change'], roles: ['reviewer', 'architect', 'owner'] },
};

function policyCases(make) {
  /** A consumer holding the preexisting card named `name`, under the rules answer `rules`, with `admission` open, closed or unreadable. */
  function preexisting(name, rules, admission) {
    const { column, labels, roles } = PREEXISTING[name];
    const world = make([card(10, column, { labels })], { rules, seeded: seededPull(soundMarkers(...roles)) });
    if (admission === 'closed') seed(world.state, 'owner-c3.json', closerText({ reason: 'paused by the owner' }));
    if (admission === 'unreadable') seed(world.state, 'not-a-closer');
    return world;
  }

  /** What a run must do, each a claim, a write, an exit and an output oracle written by hand. */
  const ANSWERS = {
    moved: { code: 0, column: 'Owner', moves: 1, out: 'rigger run: card #10 moved to owner' },
    stays: { code: 0, moves: 0, out: 'no card was pullable' },
    closed: { code: 0, moves: 0, out: `admission is closed by owner: paused by the owner; time ${TIME}` },
    unreadable: { code: 1, moves: 0, err: '/not-a-closer (no closer form)' },
    rulesFailed: { code: 1, moves: 0, err: 'read of the base branch\'s effective rules failed' },
  };

  /** The line `run` and `plan` print for a merge the refusal holds back, written out by hand. */
  const REFUSED_MERGE_LINE = `  refuse  #10  pull request #70 is not merged, because the forge offers this repository no effective rules for its base branch, so the checks they require are unavailable evidence: readEffectiveRules on board ${PROJECT} failed: reading effective rules for branch main in ${REPO}, ${FEATURE_REFUSED}`;

  /** `answer`, with the line a person reads for the refused merge beside its own output. */
  const refusing = (answer) => ({ ...answer, refusal: REFUSED_MERGE_LINE });

  /** Asserts run's output, exit, claims and writes over the preexisting card `name` meet `answer`. */
  async function runsAs(name, rules, admission, answer) {
    const world = preexisting(name, rules, admission);
    const at = `${name}, admission ${admission}`;
    const before = await forgeOf(world);
    const ran = await world.verb('run');
    const after = await forgeOf(world);
    assert.equal(ran.code, answer.code, `${at}: ${ran.out}${ran.err}`);
    if (answer.out !== undefined) assert.ok(ran.out.includes(answer.out), `${at}: ${ran.out}`);
    if (answer.err !== undefined) assert.ok(ran.err.includes(answer.err), `${at}: ${ran.err}`);
    if (answer.refusal !== undefined) assert.ok(`${ran.out}\n${ran.err}`.split('\n').includes(answer.refusal), `${at}: ${ran.out}${ran.err}`);
    assert.deepEqual(after.columns, { 10: answer.column ?? PREEXISTING[name].column }, at);
    assert.equal(after.writes.length - before.writes.length, answer.moves, at);
    assert.deepEqual(after.merges, [], at);
    assert.equal(streamOf(world).filter(({ layer, event }) => layer === 'L3' && event === 'dispatch').length, 0, at);
    assert.equal(streamOf(world).filter(({ layer, event }) => layer === 'L3' && event === 'pull').length, answer.moves, at);
  }

  async function verified() {
    const [owned, merged, waiting, verdict] = Object.keys(PREEXISTING);
    for (const name of [owned, waiting]) {
      await runsAs(name, FEATURE_REFUSED, 'open', name === owned ? ANSWERS.moved : ANSWERS.stays);
      await runsAs(name, FEATURE_REFUSED, 'closed', ANSWERS.closed);
      await runsAs(name, FEATURE_REFUSED, 'unreadable', ANSWERS.unreadable);
    }
    for (const name of [merged, verdict]) {
      await runsAs(name, FEATURE_REFUSED, 'open', refusing(ANSWERS.stays));
      await runsAs(name, FEATURE_REFUSED, 'closed', refusing(ANSWERS.closed));
      await runsAs(name, FEATURE_REFUSED, 'unreadable', refusing(ANSWERS.unreadable));
    }
  }

  async function denied() {
    const denied = 'gh: Resource not accessible by integration (HTTP 403)';
    const [owned, merged, waiting, verdict] = Object.keys(PREEXISTING);
    for (const name of [owned, merged, verdict]) {
      for (const admission of ['open', 'closed', 'unreadable']) await runsAs(name, denied, admission, ANSWERS.rulesFailed);
    }
    await runsAs(waiting, denied, 'open', ANSWERS.stays);
    await runsAs(waiting, denied, 'closed', ANSWERS.closed);
    await runsAs(waiting, denied, 'unreadable', ANSWERS.unreadable);
  }

  async function plan() {
    const [owned, merged, , verdict] = Object.keys(PREEXISTING);
    const moving = await preexisting(owned, FEATURE_REFUSED, 'open').verb('plan');
    assert.equal(moving.code, 0, moving.out + moving.err);
    assert.match(moving.out, /pull {4}#10 {2}move to owner/, moving.out);
    for (const name of [merged, verdict]) {
      const planned = await preexisting(name, FEATURE_REFUSED, 'open').verb('plan');
      assert.equal(planned.code, 0, planned.out + planned.err);
      assert.match(planned.out, /nothing would be pulled, and refuses 1 card/, planned.out);
      assert.ok(planned.out.split('\n').includes(REFUSED_MERGE_LINE), planned.out);
      assert.doesNotMatch(planned.out, /merge pull request #/, planned.out);
      assert.match((await preexisting(name, undefined, 'open').verb('plan')).out, /merge pull request #70/, 'with the rules served plan shows the merge, so the refusal alone holds it');
    }
  }

  const pausedReview = () => preexisting(Object.keys(PREEXISTING)[0], FEATURE_REFUSED, 'closed');
  return { verified, denied, plan, pausedReview };
}

/** The roles the stand-in ran for card `number`, in order. */
const rolesRan = (agent, number) => agent.runs().filter(({ card }) => card === number).map(({ role }) => role);

async function assertUnreadablePull(world, agent, ran) {
  assert.notEqual(ran.code, 0, ran.out);
  assert.ok(ran.err.includes(`${join(admissionOf(world.state), 'not-a-closer')} (no closer form)`), ran.err);
  assert.doesNotMatch(ran.err, /effective rules/, ran.err);
  const forge = await forgeOf(world);
  // Every role finished. The move to Owner needs a claim, and this pull claims nothing.
  assert.deepEqual(forge.columns, { 10: 'Review', 20: 'Ready' }, ran.err);
  assert.deepEqual(forge.merges, []);
  assert.deepEqual(rolesRan(agent, 10).sort(), ['architect', 'engineer', 'reviewer']);
  assert.deepEqual(rolesRan(agent, 20), []);
  assert.deepEqual(streamOf(world).filter(({ layer, event }) => layer === 'L3' && event === 'pull').map(({ card: held }) => held), [10]);
  const trigger = streamOf(world).map(({ event, trigger: fired }) => (event === 'trigger' ? fired : event));
  assert.ok(trigger.lastIndexOf('pull') > trigger.indexOf('slot.release'), 'a pull fired on the freed slot');
}

export { assertUnreadablePull, rolesRan, policyCases, panelled, FEATURE_REFUSED, privateFreeSettings, forgeOf, streamOf };
