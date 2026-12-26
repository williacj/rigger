// ABOUTME: Tests L2's next action for a card: ignored when no kind selects it or, in Coding or
// Review, when its markers say a fresh verdict covers it, refused when two kinds select it
// or the form check refuses it, and otherwise dispatched under its one kind.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import config from '../rigger.config.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { acceptanceDigest, composeMarker } from '../src/workflow/marker.mjs';
import { panelOf, providerOf } from '../src/workflow/next-action.mjs';
import * as nextActionModule from '../src/workflow/next-action.mjs';
import { FIXED_LABELS } from '../src/config/validate.mjs';
import { CATEGORIES } from '../src/config/validate.mjs';

/** Two kinds, each selected by one label, in the shape a config's `kinds` takes. */
const KINDS = {
  change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] },
  spec: { select: { labels: ['type:spec'] }, maker: 'pm', judges: ['reviewer', 'owner'] },
};

/** A body whose acceptance passes the form check under the title `Add a verb`. */
const PASSING = '## Acceptance\n\n- The verb prints its help.\n';

/** A ready card titled `Add a verb`, numbered `number`, carrying `labels` and `body`. */
const card = (number, labels, body = PASSING) => ({ number, title: 'Add a verb', body, labels });

test('a ready card one kind selects and the form check admits is dispatched under that kind', () => {
  assert.deepEqual(nextAction(card(7, ['type:change']), KINDS), { action: 'dispatch', kind: 'change' });
});

test('a ready card selected by a kind other than the first is dispatched under that kind', () => {
  assert.deepEqual(nextAction(card(15, ['type:spec']), KINDS), { action: 'dispatch', kind: 'spec' });
});

// proves R-SCHED-13
test('a two-label kind selects a card carrying either one of its labels without the other', () => {
  const kinds = { ...KINDS, change: { ...KINDS.change, select: { labels: ['type:change', 'type:fix'] } } };
  assert.deepEqual(nextAction(card(17, ['type:fix']), kinds), { action: 'dispatch', kind: 'change' });
  assert.deepEqual(nextAction(card(18, ['type:change']), kinds), { action: 'dispatch', kind: 'change' });
});

// proves R-SCHED-11, R-SCHED-13
test('a ready card no kind selects is ignored, not refused', () => {
  assert.deepEqual(nextAction(card(8, ['area:demo']), KINDS), { action: 'ignore' });
});

test('a ready card one kind selects and the form check refuses is refused with the form check reason', () => {
  const given = card(9, ['type:change'], 'Context, and no acceptance.');
  assert.deepEqual(nextAction(given, KINDS), { action: 'refuse', card: 9, reason: 'missing acceptance: no plain `- ` bullet under a heading that is exactly `Acceptance`' });
});

test('a ready card one kind selects whose acceptance restates its title is refused with that reason', () => {
  const given = card(10, ['type:change'], '## Acceptance\n\n- Add a verb.\n');
  assert.deepEqual(nextAction(given, KINDS), { action: 'refuse', card: 10, reason: 'restated title' });
});

// proves R-SCHED-11
test('a ready card no kind selects and that has no acceptance is ignored, not refused', () => {
  assert.deepEqual(nextAction(card(11, [], 'Context, and no acceptance.'), KINDS), { action: 'ignore' });
});

// proves R-SCHED-12
test('a ready card two kinds select and the form check admits is refused with a reason naming both kinds', () => {
  const given = card(16, ['type:spec', 'type:change']);
  assert.deepEqual(nextAction(given, KINDS), {
    action: 'refuse',
    card: 16,
    reason: 'selected by more than one kind: change, spec',
  });
});

// proves R-SCHED-12
test('a ready card two kinds select and the form check would refuse is refused with a reason naming both kinds', () => {
  const given = card(12, ['type:spec', 'type:change'], 'Context, and no acceptance.');
  assert.deepEqual(nextAction(given, KINDS), {
    action: 'refuse',
    card: 12,
    reason: 'selected by more than one kind: change, spec',
  });
});

// proves R-SCHED-11
test('a ready card labelled type:epic is ignored under this repository config', () => {
  assert.deepEqual(nextAction(card(13, ['type:epic']), config.kinds), { action: 'ignore' });
});

// proves R-SCHED-11
test('a ready card carrying the declared epic label and type:change is ignored under this repository config, not pulled and not refused', () => {
  const given = card(19, ['type:epic', 'type:change']);
  assert.deepEqual(nextAction(given, config.kinds, config.epicLabel), { action: 'ignore' });
});

test('a ready card carrying the epic label and the labels of two kinds is ignored, not refused for being selected by two kinds', () => {
  const given = card(20, ['type:epic', 'type:change', 'type:spec']);
  assert.deepEqual(nextAction(given, KINDS, 'type:epic'), { action: 'ignore' });
});

test('a config declaring kind:epic has cards carrying kind:epic ignored, and type:epic read as an ordinary label', () => {
  assert.deepEqual(nextAction(card(21, ['kind:epic', 'type:change']), KINDS, 'kind:epic'), { action: 'ignore' });
  assert.deepEqual(
    nextAction(card(22, ['type:epic', 'type:change']), KINDS, 'kind:epic'),
    { action: 'dispatch', kind: 'change' },
  );
});

// ARCHITECTURE.md, below the extension-point table: where the declaration is absent no label marks
// an epic, and every card is selected by the kinds' own labels alone.
test('a config declaring no epic label marks no card an epic, so type:epic is an ordinary label', () => {
  assert.deepEqual(
    nextAction(card(23, ['type:epic', 'type:change']), KINDS),
    { action: 'dispatch', kind: 'change' },
  );
  assert.deepEqual(nextAction(card(24, ['type:epic']), KINDS), { action: 'ignore' });
});

// GitHub holds label names case-insensitively (#301's measurement), so a card carrying `type:bug`
// carries the label a kind declares as `Type:Bug`.

// proves R-SCHED-13
test('a card carrying a kind\'s label under another letter case is dispatched under that kind', () => {
  const kinds = { ...KINDS, bug: { ...KINDS.change, select: { labels: ['Type:Bug'] } } };
  assert.deepEqual(nextAction(card(25, ['type:bug']), kinds), { action: 'dispatch', kind: 'bug' });
});

// proves R-SCHED-11
test('a card carrying a label that differs from a kind\'s by more than letter case is ignored', () => {
  const kinds = { ...KINDS, bug: { ...KINDS.change, select: { labels: ['type:bug'] } } };
  assert.deepEqual(nextAction(card(26, ['type:bugs']), kinds), { action: 'ignore' });
});

// proves R-SCHED-12
test('a card two kinds select under different letter cases is refused naming both, in the config\'s order', () => {
  const kinds = {
    lower: { ...KINDS.change, select: { labels: ['bug'] } },
    title: { ...KINDS.change, select: { labels: ['Bug'] } },
  };
  assert.deepEqual(nextAction(card(27, ['BUG']), kinds), {
    action: 'refuse',
    card: 27,
    reason: 'selected by more than one kind: lower, title',
  });
});

// proves R-SCHED-11
test('a card carrying the epic label under another letter case is ignored, whatever kind it is selected by', () => {
  assert.deepEqual(nextAction(card(28, ['type:epic', 'type:change']), KINDS, 'Type:Epic'), { action: 'ignore' });
});

test('the body of issue #182, labelled type:change, is dispatched under the change kind', () => {
  const issue = JSON.parse(readFileSync(new URL('./fixtures/issue-182.json', import.meta.url), 'utf8'));
  assert.equal(issue.number, 182);
  const given = { ...issue, labels: ['type:change'] };
  assert.deepEqual(nextAction(given, config.kinds), { action: 'dispatch', kind: 'change' });
});

test('two cards differing only in priority and in the column they came from receive the same next action', () => {
  const bodies = [PASSING, 'Context, and no acceptance.'];
  const labelSets = [['type:change'], ['type:epic'], ['type:change', 'type:spec']];
  for (const body of bodies) {
    for (const labels of labelSets) {
      const high = { ...card(14, labels, body), column: 'Ready', fieldValues: { Priority: 'High' } };
      const low = { ...card(14, labels, body), column: 'Coding', fieldValues: { Priority: 'Low' } };
      assert.deepEqual(nextAction(low, KINDS), nextAction(high, KINDS));
    }
  }
});

/** The columns this repository's config declares, by key. */
const COLUMNS = config.board.columns;

/** `card(number, ['type:change'])`, in the column displayed as `column`. */
const cardInColumn = (number, column) => ({ ...card(number, ['type:change']), column });

/**
 * Card `number` in the column displayed as `column`, `stage` its key, with the facts L2's facts
 * call holds for it: where `sound`, one open pull request whose reviewer's marker at its head is
 * sound and whose mergeability the forge cannot yet say, and otherwise nothing on the forge.
 */
function withFacts(number, column, stage, sound) {
  const head = 'a'.repeat(40);
  const marker = composeMarker({ card: number, pull: 10 * number, head, digest: acceptanceDigest(PASSING), role: 'reviewer', provider: 'claude', verdict: 'sound', items: ['met'], coverage: 'covered' }, 'Sound, by reviewer');
  const read = (value) => ({ status: 'fulfilled', value });
  const forge = sound
    ? {
      stage, line: `rigger-${number}`, branch: true, open: [{ number: 10 * number, head, base: 'main' }], merged: [],
      pull: read({ number: 10 * number, base: 'c'.repeat(40), head }), diff: read(''), mergeable: read('unknown'), rules: read([]), checks: read({}),
      comments: read([{ body: marker, createdAt: '2026-10-01T11:00:00Z', id: 'IC_1', author: 'williacj', permission: 'write', edited: false }]), closed: [],
    }
    : { stage, line: `rigger-${number}`, branch: false, open: [], merged: [], closed: [] };
  return { ...cardInColumn(number, column), forge };
}

/** An L5 sink that records nothing, for an answer that records a marker it read. */
const quiet = { emitter: () => ({ emit: () => {} }) };

test('an unclaimed Coding card and an unclaimed Review card whose markers make them fresh are ignored', () => {
  for (const [stage, column] of [['coding', COLUMNS.coding], ['review', COLUMNS.review]]) {
    assert.equal(nextAction(withFacts(20, column, stage, true), KINDS, undefined, { sink: quiet }).action, 'ignore', column);
  }
});

test('an unclaimed Coding card and an unclaimed Review card no marker makes fresh are dispatched under their kind', () => {
  for (const [stage, column] of [['coding', COLUMNS.coding], ['review', COLUMNS.review]]) {
    assert.deepEqual(nextAction(withFacts(21, column, stage, false), KINDS, undefined, { sink: quiet }), { action: 'dispatch', kind: 'change' }, column);
  }
});

test('with no freshness injected, L2 treats every unclaimed Coding or Review card as not fresh', () => {
  for (const column of [COLUMNS.coding, COLUMNS.review]) {
    assert.deepEqual(nextAction(cardInColumn(22, column), KINDS, undefined, { columns: COLUMNS }), { action: 'dispatch', kind: 'change' }, column);
    assert.deepEqual(nextAction(cardInColumn(22, column), KINDS), { action: 'dispatch', kind: 'change' }, column);
  }
});

test('freshness is read for Coding and Review cards alone: a Ready card is dispatched whatever it answers', () => {
  const asked = [];
  const fresh = (given) => {
    asked.push(given.number);
    return true;
  };
  assert.deepEqual(nextAction(cardInColumn(23, COLUMNS.ready), KINDS, undefined, { columns: COLUMNS, fresh }), { action: 'dispatch', kind: 'change' });
  assert.deepEqual(asked, []);
});

test('nextAction no longer accepts an injected fresh: given { fresh: () => true } and markers at an older head, it still answers a judge dispatch', () => {
  const body = PASSING;
  const older = composeMarker({ card: 25, pull: 250, head: 'b'.repeat(40), digest: acceptanceDigest(body), role: 'reviewer', verdict: 'sound', items: ['met'], coverage: 'covered' }, 'Sound, by reviewer');
  const given = {
    ...cardInColumn(25, COLUMNS.review),
    forge: {
      stage: 'review', line: 'rigger-25', branch: true, open: [{ number: 250, head: 'a'.repeat(40), base: 'main' }], merged: [],
      pull: { status: 'fulfilled', value: { number: 250, base: 'c'.repeat(40), head: 'a'.repeat(40) } },
      diff: { status: 'fulfilled', value: 'diff --git a/x b/x\n' },
      comments: { status: 'fulfilled', value: [{ body: older, createdAt: '2026-10-01T11:00:00Z', id: 'IC_1', author: 'williacj', permission: 'write', edited: false }] }, closed: [],
    },
  };

  for (const options of [{ fresh: () => true }, { columns: COLUMNS, fresh: () => true }]) {
    const next = nextAction(given, KINDS, undefined, { ...options, roles: config.roles });

    assert.equal(next.action, 'judge', JSON.stringify(next));
    assert.deepEqual(next.judges.map((judge) => judge.role), ['reviewer']);
  }
});

/**
 * Roles for the provider cells below, written by hand: the maker `engineer` on `claude` unless a
 * `maker:codex` card label selects `codex`, and `reviewer` and `architect` on `claude`, `reviewer`
 * selecting `codex` where a card carries `judge:codex`.
 */
const PROVIDER_ROLES = {
  engineer: { agent: '.claude/agents/engineer.md', provider: 'claude', tier: 'standard', providerLabels: { 'maker:codex': 'codex', 'maker:claude': 'claude' } },
  reviewer: { agent: '.claude/agents/reviewer.md', provider: 'claude', tier: 'high', providerLabels: { 'judge:codex': 'codex', 'judge:claude': 'claude' } },
  architect: { agent: '.claude/agents/architect.md', provider: 'claude', tier: 'high' },
};

/** A `change` kind made by `engineer` and judged by `judges`. */
const judgedBy = (judges) => ({ select: { labels: ['type:change'] }, maker: 'engineer', judges });

// proves R-LOOP-16
test('a maker carrying none of its providerLabels runs on its provider, and one carrying a selecting label on the provider it selects', () => {
  assert.deepEqual(providerOf(card(1, ['type:change']), 'engineer', PROVIDER_ROLES.engineer), { provider: 'claude' });
  assert.deepEqual(providerOf(card(1, ['type:change', 'maker:codex']), 'engineer', PROVIDER_ROLES.engineer), { provider: 'codex' });
  assert.deepEqual(providerOf(card(1, ['type:change', 'Maker:Codex']), 'engineer', PROVIDER_ROLES.engineer), { provider: 'codex' });
});

// proves R-LOOP-16
test('a card carrying two labels that select different providers for one role is a conflict naming the role and each label', () => {
  const answer = providerOf(card(1, ['type:change', 'maker:codex', 'maker:claude']), 'engineer', PROVIDER_ROLES.engineer);
  assert.equal(answer.provider, undefined);
  assert.match(answer.conflict, /`engineer`/);
  assert.match(answer.conflict, /maker:codex \(codex\)/);
  assert.match(answer.conflict, /maker:claude \(claude\)/);
});

// proves R-LOOP-16
test('nextAction refuses a card whose labels select two providers for its maker, naming the role and each label, and dispatches its maker on the provider providerOf answers', () => {
  const kinds = { change: judgedBy(['reviewer']) };
  const given = card(30, ['type:change', 'maker:codex', 'maker:claude']);
  const before = structuredClone(given);
  const refused = nextAction(given, kinds, undefined, { roles: PROVIDER_ROLES });
  assert.deepEqual(given, before, 'L2 changed the card it refused');
  assert.equal(refused.action, 'refuse', JSON.stringify(refused));
  assert.match(refused.reason, /`engineer`.*maker:codex \(codex\).*maker:claude \(claude\)/);
  const sink = { emitter: () => ({ emit: () => {} }) };
  for (const [labels, provider] of [[[], 'claude'], [['maker:codex'], 'codex']]) {
    const next = nextAction(card(31, ['type:change', ...labels]), kinds, undefined, { roles: PROVIDER_ROLES, provisioning: {}, sink });
    assert.equal(next.maker?.provider, provider, JSON.stringify(next));
    assert.equal(next.maker.agent, '.claude/agents/engineer.md');
  }
});

// proves R-LOOP-16, R-LOOP-17
test('the panel function answers each judge entry in the kind\'s order: the owner by its role, a plain name on its role\'s provider label-selected, a fixed rule on its provider, and a map on its value for the maker\'s provider', () => {
  const kind = judgedBy([
    'reviewer',
    { role: 'architect', provider: 'codex' },
    'owner',
  ]);
  assert.deepEqual(panelOf(card(1, ['type:change']), kind, PROVIDER_ROLES), [{ role: 'reviewer', provider: 'claude' }, { role: 'architect', provider: 'codex' }, { role: 'owner' }]);
  assert.deepEqual(panelOf(card(1, ['type:change', 'judge:codex']), kind, PROVIDER_ROLES), [{ role: 'reviewer', provider: 'codex' }, { role: 'architect', provider: 'codex' }, { role: 'owner' }]);
  const mapped = judgedBy([{ role: 'reviewer', provider: { claude: 'codex', codex: 'claude' } }, 'owner']);
  assert.deepEqual(panelOf(card(1, ['type:change']), mapped, PROVIDER_ROLES), [{ role: 'reviewer', provider: 'codex' }, { role: 'owner' }]);
  assert.deepEqual(panelOf(card(1, ['type:change', 'maker:codex']), mapped, PROVIDER_ROLES), [{ role: 'reviewer', provider: 'claude' }, { role: 'owner' }]);
});

// proves R-LOOP-17
test('a judge entry carrying a rule reads neither its role\'s provider nor its providerLabels, so labels selecting two providers for that role are no conflict', () => {
  const given = card(1, ['type:change', 'judge:codex', 'judge:claude']);
  assert.deepEqual(panelOf(given, judgedBy([{ role: 'reviewer', provider: 'codex' }]), PROVIDER_ROLES), [{ role: 'reviewer', provider: 'codex' }]);
  assert.deepEqual(panelOf(given, judgedBy([{ role: 'reviewer', provider: { claude: 'claude' } }]), { ...PROVIDER_ROLES, reviewer: { ...PROVIDER_ROLES.reviewer, provider: 'codex' } }), [{ role: 'reviewer', provider: 'claude' }]);
});

// proves R-LOOP-16
test('the panel function answers one conflict in place of every entry where the card\'s labels select two providers for the maker or for a plain-named judge', () => {
  const kind = judgedBy(['reviewer', { role: 'architect', provider: 'codex' }, 'owner']);
  const maker = panelOf(card(1, ['type:change', 'maker:codex', 'maker:claude']), kind, PROVIDER_ROLES);
  assert.equal(maker.length, 1, JSON.stringify(maker));
  assert.deepEqual(Object.keys(maker[0]), ['conflict']);
  assert.match(maker[0].conflict, /`engineer`.*maker:codex \(codex\).*maker:claude \(claude\)/);
  const judge = panelOf(card(1, ['type:change', 'judge:codex', 'judge:claude']), kind, PROVIDER_ROLES);
  assert.equal(judge.length, 1, JSON.stringify(judge));
  assert.match(judge[0].conflict, /judge role `reviewer`.*judge:codex \(codex\).*judge:claude \(claude\)/);
});

test('the panel function and providerOf are exported from next-action.mjs beside tierOf', () => {
  for (const name of ['panelOf', 'providerOf', 'tierOf']) assert.equal(typeof nextActionModule[name], 'function', name);
});

// proves R-LOOP-16, R-GATE-9
test('handed this repository\'s config, the panel function requires codex of every agent judge without maker:codex and answers the owner by its role', () => {
  for (const [name, kind] of Object.entries(config.kinds)) {
    const panel = panelOf(card(1, kind.select.labels), kind, config.roles);
    assert.equal(panel.length, kind.judges.length, `${name}: ${JSON.stringify(panel)}`);
    for (const entry of panel) {
      if (entry.role === 'owner') assert.deepEqual(entry, { role: 'owner' }, name);
      else assert.equal(entry.provider, 'codex', `${name}: ${entry.role}`);
    }
  }
});

test('a maker:codex change card requires codex of its reviewer and of its architect', () => {
  const kind = config.kinds.change;
  const given = card(1, [...kind.select.labels, 'maker:codex']);
  assert.deepEqual(providerOf(given, 'engineer', config.roles.engineer), { provider: 'codex' });
  assert.deepEqual(panelOf(given, kind, config.roles), [{ role: 'reviewer', provider: 'codex' }, { role: 'architect', provider: 'codex' }]);
});

// proves R-ESCALATE-10
test('an escalation label leaves every unmerged active-stage card waiting before selection and form refusals', () => {
  const roles = {
    ...config.roles,
    engineer: {
      ...config.roles.engineer,
      labels: { 'tier:standard': 'standard', 'tier:high': 'high' },
      providerLabels: { 'provider:claude': 'claude', 'provider:codex': 'codex' },
    },
  };
  const cases = [
    { name: 'valid', labels: ['type:change'], body: PASSING },
    { name: 'missing acceptance', labels: ['type:change'], body: '' },
    { name: 'restated title', labels: ['type:change'], body: '## Acceptance\n\n- Add a verb.\n' },
    { name: 'unselected', labels: ['area:other'], body: PASSING },
    { name: 'several kinds', labels: ['type:change', 'type:spec'], body: PASSING },
    { name: 'epic', labels: ['type:change', 'type:epic'], body: PASSING },
    { name: 'tier conflict', labels: ['type:change', 'tier:standard', 'tier:high'], body: PASSING },
    { name: 'provider conflict', labels: ['type:change', 'provider:claude', 'provider:codex'], body: PASSING },
  ];
  for (const stage of ['ready', 'coding', 'review', 'owner']) {
    for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
      for (const branch of [false, true]) {
        for (const each of cases) {
          const given = {
            ...card(7, [...each.labels, label], each.body),
            forge: { stage, line: 'rigger-7', branch, open: [], merged: [], closed: [] },
          };
          assert.deepEqual(nextAction(given, KINDS, 'type:epic', { roles }),
            { action: 'ignore', escalated: true }, `${stage}/${label}/${branch}/${each.name}`);
        }
      }
    }
  }
});

// proves R-ESCALATE-10
test('a labelled merged card keeps its ordinary stage answer and an escalation diagnostic', () => {
  for (const stage of ['ready', 'coding', 'review', 'owner']) {
    for (const label of ['rigger:escalated', 'Rigger:Escalated']) {
      for (const branch of [false, true]) {
        for (const labels of [['type:change'], ['area:other'], ['type:change', 'type:epic']]) {
          const forge = { stage, line: 'rigger-7', branch, open: [], merged: [{ number: 71 }], closed: [] };
          const given = { ...card(7, labels), forge };
          const answer = nextAction({ ...given, labels: [...labels, label] }, KINDS, 'type:epic');
          assert.equal(answer.escalated, true, `${stage}/${label}/${branch}/${labels}`);
          if (!labels.includes('type:change') || labels.includes('type:epic')) assert.deepEqual(answer, { action: 'ignore', escalated: true });
          else if (['review', 'owner'].includes(stage)) assert.deepEqual(answer, { action: 'move', to: 'done', escalated: true });
          else {
            assert.equal(answer.action, 'refuse');
            assert.equal(answer.card, 7);
            assert.match(answer.reason, /#71, merged/);
          }
        }
      }
    }
  }
});


/** Facts of an open pull whose markers and merge gate admit the requested ordinary decision. */
function openPullDecision(stage, { reviewer, owner, ownerPanel = false, rounds } = {}) {
  const head = '6'.repeat(40);
  const comment = (role, ruling) => ({
    body: composeMarker({ card: 7, pull: 71, head, digest: acceptanceDigest(PASSING), role,
      ...(role === 'owner' ? {} : { provider: 'claude' }), verdict: 'sound', items: ['met'], coverage: 'covered', ...ruling }, `Ruled by ${role}`),
    createdAt: '2026-10-01T11:00:00Z', id: `IC_${role}`, author: 'williacj', permission: 'write', edited: false,
  });
  const comments = [
    ...(reviewer === undefined ? [] : [comment('reviewer', reviewer)]),
    ...(owner === undefined ? [] : [comment('owner', owner)]),
  ];
  const read = (value) => ({ status: 'fulfilled', value });
  return {
    given: { ...card(7, ['type:change']), forge: {
      stage, line: 'rigger-7', branch: true, open: [{ number: 71, head, base: 'main' }], merged: [],
      pull: read({ number: 71, base: '7'.repeat(40), head }), diff: read('diff --git a/x b/x\n'),
      comments: read(comments), mergeable: read('mergeable'), rules: read([]), checks: read({}), closed: [],
    } },
    kinds: { change: { ...KINDS.change, judges: ownerPanel ? ['reviewer', 'owner'] : ['reviewer'], ...(rounds === undefined ? {} : { rounds }) } },
  };
}

// proves R-ESCALATE-10
test('the label guard crosses every active stage and zero, one or several open pulls independently of branch presence', () => {
  for (const stage of ['ready', 'coding', 'review', 'owner']) {
    for (const branch of [false, true]) {
      for (const count of [0, 1, 2]) {
        for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
          const given = { ...card(7, ['type:change', label]), forge: {
            stage, line: 'rigger-7', branch, merged: [],
            open: Array.from({ length: count }, (_, at) => ({ number: 71 + at, head: '6'.repeat(40), base: 'main' })), closed: [],
          } };
          assert.deepEqual(nextAction(given, KINDS, undefined, { roles: PROVIDER_ROLES, sink: quiet }),
            { action: 'ignore', escalated: true }, `${stage}/${branch}/${count}/${label}`);
        }
      }
    }
  }
});

// proves R-ESCALATE-10, R-ESCALATE-11
test('an open-pull label withholds each reachable ordinary judge, merge, escalation, return and column move', () => {
  const critical = { verdict: 'critical', toSound: 'Keep the user files.' };
  const revision = { verdict: 'needs revision', items: ['unmet'], toSound: 'Print a help line.' };
  const insufficient = { coverage: 'insufficient', coverageReason: 'The card asks for two verbs.' };
  const cases = [
    { name: 'Review owed judge', stage: 'review', action: 'judge' },
    { name: 'Review merge', stage: 'review', reviewer: {}, action: 'merge' },
    { name: 'Owner merge', stage: 'owner', reviewer: {}, owner: {}, ownerPanel: true, action: 'merge' },
    { name: 'Review critical', stage: 'review', reviewer: critical, action: 'escalate', category: 'critical' },
    { name: 'Owner agent critical', stage: 'owner', reviewer: critical, ownerPanel: true, action: 'escalate', category: 'critical' },
    { name: 'Owner owner critical', stage: 'owner', reviewer: {}, owner: critical, ownerPanel: true, action: 'escalate', category: 'critical' },
    { name: 'Review spent round', stage: 'review', reviewer: revision, rounds: 1, action: 'escalate', category: 'ambiguous' },
    { name: 'Review return', stage: 'review', reviewer: insufficient, action: 'return' },
    { name: 'Owner return', stage: 'owner', reviewer: {}, owner: insufficient, ownerPanel: true, action: 'return' },
    { name: 'Review move to Owner', stage: 'review', reviewer: {}, ownerPanel: true, action: 'move', to: 'owner' },
    { name: 'Owner move to Review', stage: 'owner', owner: {}, ownerPanel: true, action: 'move', to: 'review' },
    { name: 'Coding revision', stage: 'coding', reviewer: revision, action: 'continue' },
    { name: 'Review revision', stage: 'review', reviewer: revision, action: 'continue' },
    { name: 'Owner revision', stage: 'owner', reviewer: {}, owner: revision, ownerPanel: true, action: 'continue' },
  ];
  for (const each of cases) {
    const { given, kinds } = openPullDecision(each.stage, each);
    const options = { roles: PROVIDER_ROLES, sink: quiet };
    const ordinary = nextAction(given, kinds, undefined, options);
    assert.equal(ordinary.action, each.action, `${each.name}: ${JSON.stringify(ordinary)}`);
    if (each.category !== undefined) assert.equal(ordinary.category, each.category, each.name);
    if (each.to !== undefined) assert.equal(ordinary.to, each.to, each.name);
    for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
      const labelled = { ...given, labels: [...given.labels, label] };
      assert.deepEqual(nextAction(labelled, kinds, undefined, options), { action: 'ignore', escalated: true }, each.name);
    }
  }
});


/** An otherwise eligible selected card with closed history, using the read boundary's full facts. */
function withClosedLine(stage, { branch = false, closed = [{ number: 733, head: 'd6d079f3258e1b74aad7baf725895b8d74c5b315', base: 'main' }], ...facts } = {}) {
  const given = withFacts(87, COLUMNS[stage], stage, false);
  return { ...given, forge: { ...given.forge, branch, closed, ...facts } };
}

// Removal identity follows the closed PR numbers and heads and the following maker, not page order.
// proves R-WORK-56
test('L2 identifies closed-card maker removal by stable closed numbers heads and its following action', () => {
  const closed = [{ number: 9, head: 'b'.repeat(40), base: 'main' }, { number: 3, head: 'a'.repeat(40), base: 'release' }];
  const answer = (closed, labels = ['type:change']) => nextAction({ ...withClosedLine('review', { closed }), labels }, KINDS);
  const first = answer(closed);
  const identity = nextActionModule.actionIdentity;

  assert.deepEqual(first.closed, [{ number: 3, head: 'a'.repeat(40) }, { number: 9, head: 'b'.repeat(40) }]);
  assert.deepEqual(first.following, { action: 'dispatch', kind: 'change' });
  assert.equal(identity(first), identity(answer([...closed].reverse().map((pull) => ({ ...pull, base: 'another-base' })))), 'page order and unrelated base names do not create a removal');
  assert.notEqual(identity(first), identity(answer([...closed, { number: 11, head: 'b'.repeat(40), base: 'main' }])), 'a new closed PR number is a new removal');
  assert.notEqual(identity(first), identity(answer([{ ...closed[0], head: 'c'.repeat(40) }, closed[1]])), 'a changed closed head is a new removal');
  assert.notEqual(identity(first), identity(answer(closed, ['type:spec'])), 'the following maker action participates in the identity');
  assert.equal(nextAction(withClosedLine('owner', { closed }), KINDS, undefined, { sink: quiet }).closed, undefined, 'non-maker removals keep their existing shape');
});

// proves R-WORK-37, R-WORK-38, R-WORK-39
test('L2 selects closed removal only for unlabelled Review or Owner cards with closed history and no open or merged pull', () => {
  for (const stage of ['review', 'owner']) for (const branch of [false, true]) {
    for (const count of [1, 2]) {
      const closed = Array.from({ length: count }, (_, at) => ({ number: 733 + at, head: String(at).repeat(40), base: 'main' }));
      const given = withClosedLine(stage, { branch, closed });
      const next = nextAction(given, KINDS, undefined, { sink: quiet });
      assert.equal(next.action, 'remove', `${stage}/${branch}/${count}: ${JSON.stringify(next)}`);
      if (stage === 'review' && !branch) {
        assert.deepEqual(next.following, { action: 'dispatch', kind: 'change' });
      } else {
        assert.deepEqual(next.following, {
          action: 'escalate', class: 'card-local', category: 'ambiguous', raiser: 'loop', destination: 'owner', line: 'rigger-87',
          reason: branch
            ? stage === 'owner' ? 'the forge holds its line of work rigger-87 with no pull request from it' : 'the forge holds its line of work, rigger-87, so its work would not start from the beginning'
            : 'the forge holds no pull request from its line of work rigger-87, open or merged',
        });
        assert.equal(Object.hasOwn(next.following, 'pull'), false, 'historical closed pulls supply no active pull');
        assert.equal(Object.hasOwn(next.following, 'head'), false, 'historical closed heads supply no active head');
      }
      for (const label of ['rigger:escalated', 'RIGGER:ESCALATED']) {
        assert.deepEqual(nextAction({ ...given, labels: [...given.labels, label] }, KINDS, undefined, { sink: quiet }), { action: 'ignore', escalated: true });
      }
      const withoutHistory = nextAction(withClosedLine(stage, { branch, closed: [] }), KINDS, undefined, { sink: quiet });
      assert.notEqual(withoutHistory.action, 'remove', `${stage}/${branch}: no closed history`);
      for (const count of [1, 2]) {
        const open = Array.from({ length: count }, (_, at) => ({ number: 870 + at, head: 'a'.repeat(40), base: 'main' }));
        const reviewed = withFacts(87, COLUMNS[stage], stage, true).forge;
        const opened = { ...given, forge: { ...given.forge, ...reviewed, branch, closed, open } };
        assert.notEqual(nextAction(opened, KINDS, undefined, { sink: quiet }).action, 'remove', `${stage}/${branch}: ${count} open`);
        const merged = Array.from({ length: count }, (_, at) => ({ number: 880 + at, head: 'b'.repeat(40), base: 'main' }));
        assert.deepEqual(nextAction(withClosedLine(stage, { branch, closed, merged }), KINDS, undefined, { sink: quiet }), { action: 'move', to: 'done' });
      }
    }
  }
  for (const stage of ['ready', 'coding']) for (const branch of [false, true]) {
    const next = nextAction(withClosedLine(stage, { branch }), KINDS, undefined, { sink: quiet });
    assert.equal(next.action, branch ? 'escalate' : 'dispatch', `${stage}/${branch}`);
  }
});


/** The board, the forge, the issue and the event record of card 87 in one row of the table below, and L2's answer to it through its facts call. */
async function tableAnswer({ stage, open, closed, merged, branch, labels, body, label, unread, events, timeline }) {
  const pulls = (first, count) => Array.from({ length: count }, (_, at) => ({ number: first + at, head: String(first + at).slice(-1).repeat(40), base: 'main' }));
  const issue = [...timeline, ...(label === 'off' ? [] : [{ kind: 'labeled', label: FIXED_LABELS.escalated }])];
  let read = false;
  const failing = (what) => { throw new Error(`the ${what} read fails`); };
  const held = { open: pulls(870, open), merged: pulls(880, merged), closed: pulls(890, closed) };
  const reads = {
    readBranches: async (lines) => Object.fromEntries(lines.map((line) => [line, branch])), readPullRequests: async () => held, readBranchHead: async () => 'f'.repeat(40),
    readMergeBase: async () => ({ mergeBase: 'b'.repeat(40), head: held.open[0].head }), readDiff: async () => 'diff --git a/x b/x\n', readComments: async () => [], readIssueComments: async () => [],
    readMergeable: async () => 'mergeable', readEffectiveRules: async () => [], readCheckStates: async () => ({}),
    readIssueTimeline: async () => { read = true; return unread ? failing('timeline') : issue; },
    readIssueLabelChanges: async () => (unread ? failing('label changes') : issue.filter(({ kind }) => kind !== 'comment')),
  };
  const settings = { ...config, kinds: KINDS, epicLabel: 'type:epic', roles: PROVIDER_ROLES, provisioning: {}, handLabels: [] };
  const given = { ...cardInColumn(87, settings.board.columns[stage]), body, labels: [...labels, ...(label === 'board' ? [FIXED_LABELS.escalated] : [])] };
  const decide = (each) => nextAction(each, settings.kinds, settings.epicLabel, { roles: settings.roles, sink: quiet });
  const facts = await factsCall({ config: settings, reads, decide, answers: { record: () => events, sink: quiet } })([given]);
  return { answer: facts(given), read };
}

/**
 * What each escalation leaves in the event record and on the issue: `lost`, whether the record shows its comment or its
 * move did not land, `doubted`, whether only its label is in doubt, and `raised`, whether its comment is on the issue
 * with no change of the label after it.
 */
const ESCALATIONS = (() => {
  const event = (fields) => ({ layer: 'L2', card: 87, ...fields });
  const raise = (reason, fields = {}) => event({ event: 'review.escalate', category: 'ambiguous', raiser: 'maker', destination: 'owner', reason, ...fields });
  const moved = event({ event: 'transition', cause: 'escalated' });
  const comment = (reason) => ({ kind: 'comment', permission: 'write', body: `Rigger escalates card #87 to the owner (ambiguous).\n\n${reason}\n` });
  const change = (kind) => ({ kind, label: FIXED_LABELS.escalated });
  const QUESTION = 'Which colour?';
  const at = { role: 'reviewer', head: '0'.repeat(40), digest: 'd'.repeat(64) };
  const failure = `Judge reviewer failed twice at head ${at.head}, acceptance ${at.digest}: dispatches one and two.`;
  const failed = event({ event: 'judge.failed', ...at });
  return {
    'none': { events: [], timeline: [] },
    'unfinished, its label refused': { doubted: true, raised: true, reason: QUESTION, events: [raise(QUESTION), moved], timeline: [comment(QUESTION)] },
    'unfinished, its move refused': { lost: true, raised: true, reason: QUESTION, events: [raise(QUESTION)], timeline: [comment(QUESTION)] },
    'unfinished, its comment refused': { lost: true, reason: QUESTION, events: [raise(QUESTION)], timeline: [] },
    'unfinished, a judge that failed twice, its move refused': { lost: true, raised: true, judge: true, reason: failure, events: [failed, failed, raise(failure, { raiser: 'loop' })], timeline: [comment(failure)] },
    'finished, sent to a role': { events: [raise(QUESTION, { destination: 'pm' })], timeline: [] },
    'finished, a maker dispatched since': { raised: true, reason: QUESTION, events: [raise(QUESTION), moved, { layer: 'L3', event: 'dispatch', card: 87, role: 'engineer', attempt: 1 }], timeline: [comment(QUESTION)] },
    'answered': { doubted: true, answered: true, events: [raise(QUESTION), moved], timeline: [comment(QUESTION), change('labeled'), change('unlabeled')] },
  };
})();

/**
 * The answer the binding text gives a row, and by which rule, worked out here and never asked of L2. `UE` is
 * `ARCHITECTURE.md`'s "An unfinished escalation", `LL` its "An escalation whose label never landed" and `AE` its "An
 * answered escalation". `acts` is the action, `names` what its reason or its card names, `removes` whether the card's
 * directories go first, and `reads` whether L2 reads the timeline.
 */
function ruled({ stage, open, closed, merged, branch, selected, label, unread, lost, doubted, raised, judge, answered, reason }) {
  const finishing = stage !== 'coding';
  const single = stage === 'owner' && open === 1;
  // What L2 answers for the card but for its label and its escalation.
  const hold = merged > 0 ? /#880, merged/ : open > 1 ? /#870, #871/ : stage === 'owner' ? /line of work rigger-87/ : /its line of work, rigger-87/;
  const work = () => {
    if (merged > 0) return finishing ? { rule: 'R-WORK-35', acts: 'move', to: 'done' } : { rule: 'R-WORK-55, R-ESCALATE-12', acts: 'escalate', names: hold };
    if (open === 1) {
      if (stage === 'review') return { rule: 'the review loop: a judge is owed', acts: 'judge' };
      return stage === 'owner' ? { rule: 'the review loop: no agent marker governs', acts: 'move', to: 'review' } : { rule: 'R-WORK-55, R-ESCALATE-12', acts: 'escalate', names: hold };
    }
    if (open > 1) return stage === 'coding' && !answered ? { rule: 'R-WORK-55, R-ESCALATE-12', acts: 'escalate', names: /its line of work, rigger-87/ } : { rule: 'R-ESCALATE-12', acts: 'escalate', names: hold };
    if (answered) return { rule: 'R-WORK-57', acts: 'dispatch' };
    if (stage === 'owner' || branch) return { rule: 'R-ESCALATE-12', acts: 'escalate', names: hold };
    return { rule: stage === 'review' ? 'R-WORK-24' : 'R-WORK-10', acts: 'dispatch' };
  };
  const retried = merged === 0 && (single ? raised === true : lost === true ? stage !== 'review' || judge === true : doubted === true && !answered);
  const again = { rule: single ? 'LL, no change of the label' : lost ? 'UE step 3' : 'UE step 4', acts: 'escalate', category: 'ambiguous', reason };
  const next = selected !== 'one kind' ? undefined : retried ? again : work();
  // LL and UE step 4 read the timeline whatever the next action. AE reads it before work, a hold, a retry or a judge.
  const whatever = single || (doubted === true && merged === 0);
  const reads = label !== 'board' && (whatever || (next !== undefined && next.acts !== 'move'));
  const known = label === 'board' || (label === 'timeline' && reads && !unread);
  // R-WORK-37 to R-WORK-39: in Review or Owner, no label, one closed and none open or merged.
  const eligible = finishing && !known && closed > 0 && open === 0 && merged === 0;
  const answer = (given, removes = false) => ({ removes, reads, ...given });

  if (known && merged === 0) return answer({ rule: 'R-ESCALATE-10', acts: 'ignore', escalated: true });
  if (selected === 'no kind' || selected === 'an epic') return answer({ rule: 'R-SCHED-11', acts: 'ignore', escalated: known });
  if (reads && unread && merged === 0 && whatever) return answer({ rule: single ? 'LL, the read failed' : 'UE, the read in step 4 failed', acts: 'refuse', names: selected === 'two kinds' ? /card #87 .*the timeline read fails; and .*: change, spec$/ : /card #87 .*the timeline read fails$/ });
  if (selected === 'two kinds') return answer({ rule: 'R-SCHED-12', acts: 'refuse', names: /change, spec/, escalated: known }, eligible);
  if (reads && unread && !whatever && next.acts !== 'judge') return answer({ rule: 'R-ESCALATE-33', acts: 'refuse', names: /card #87.*the timeline read fails/ });
  // A labelled card is escalated no further, so what holds its merged card is refused (R-ESCALATE-10, R-WORK-35).
  if (known && next.acts === 'escalate') return answer({ rule: 'R-ESCALATE-10, R-WORK-55', acts: 'refuse', names: next.names, escalated: true });
  return answer({ ...next, escalated: known }, eligible);
}

// The table: every combination of a card's column, its pull requests, the kinds that select it, its escalation label,
// the read of its issue's timeline and its escalation, each with the answer `ruled` works out from the binding text.
// The break: a guard asked before one that should have hidden it, so a combination of two of them is answered wrongly.
// A Ready card is outside it, because the facts call hands L2 no events of one.
// proves R-ESCALATE-9, R-ESCALATE-10, R-ESCALATE-33, R-WORK-37, R-WORK-38, R-WORK-39, R-WORK-56
test('1664: a card is answered as the binding text gives for every combination of its column, pull requests, kinds, escalation label, timeline read and escalation', async (t) => {
  const kinds = { 'one kind': ['type:change'], 'two kinds': ['type:change', 'type:spec'], 'no kind': ['area:other'], 'an epic': ['type:change', 'type:epic'] };
  const met = new Set();
  const asserted = (expected, { answer, read }, row) => {
    const said = `${row}: by ${expected.rule}`;
    assert.equal(read, expected.reads, `${said}, whether the timeline is read`);
    assert.equal(answer.action === 'remove', expected.removes, `${said}, whether its directories are removed first: ${JSON.stringify(answer)}`);
    const next = expected.removes ? answer.following : answer;
    assert.equal(next.action, expected.acts, `${said}: ${JSON.stringify(next)}`);
    if (expected.to !== undefined) assert.equal(next.to, expected.to, said);
    if (expected.names !== undefined) assert.match(next.reason, expected.names, said);
    if (expected.reason !== undefined) assert.deepEqual([next.category, next.reason, next.destination ?? 'owner'], [expected.category, expected.reason, 'owner'], `${said}: the original escalation`);
    if (next.action === 'refuse') assert.equal(next.card, 87, said);
    assert.equal(next.escalated ?? false, expected.escalated ?? false, `${said}: named as escalated`);
  };
  for (const stage of ['coding', 'review', 'owner']) for (const [name, escalation] of Object.entries(ESCALATIONS)) await t.test(`${stage}, ${name}`, async () => {
    for (const open of [0, 1, 2]) for (const closed of [0, 1]) for (const merged of [0, 1]) for (const branch of [false, true]) {
      for (const [selected, labels] of Object.entries(kinds)) for (const label of ['off', 'timeline', 'board']) for (const unread of [false, true]) {
        const row = { stage, open, closed, merged, branch, selected, label, unread, ...escalation };
        const expected = ruled(row);
        met.add(expected.rule);
        const said = `${open} open, ${closed} closed, ${merged} merged, ${branch ? 'its line' : 'no line'}, ${selected}, label ${label}, ${unread ? 'unreadable' : 'readable'}`;
        asserted(expected, await tableAnswer({ ...row, labels, body: PASSING }), said);
        // What refuses the work itself hides neither an escalation tried again nor a failed read of its label (UE: before any dispatch, move or merge).
        if (selected !== 'one kind' || !/^(UE|LL)/.test(expected.rule)) continue;
        asserted(expected, await tableAnswer({ ...row, labels, body: 'No acceptance.' }), `${said}, no acceptance`);
        asserted(expected, await tableAnswer({ ...row, labels: [...labels, 'maker:codex', 'maker:claude'], body: PASSING }), `${said}, two providers`);
      }
    }
  });
  assert.deepEqual([...met].sort(), ['LL, no change of the label', 'LL, the read failed', 'R-ESCALATE-10', 'R-ESCALATE-10, R-WORK-55', 'R-ESCALATE-12', 'R-ESCALATE-33', 'R-SCHED-11', 'R-SCHED-12',
    'R-WORK-10', 'R-WORK-24', 'R-WORK-35', 'R-WORK-55, R-ESCALATE-12', 'R-WORK-57', 'UE step 3', 'UE step 4', 'UE, the read in step 4 failed',
    'the review loop: a judge is owed', 'the review loop: no agent marker governs'], 'the premise: every rule answers a row');
});

// proves R-ESCALATE-12
test('closed removal preserves every nonforge refusal and converts only the forge refusal actually selected before bad form', () => {
  const roles = { ...PROVIDER_ROLES, engineer: { ...PROVIDER_ROLES.engineer, labels: { 'work:low': 'low', 'work:high': 'high' } } };
  const tier = 'carries labels selecting different tiers for its maker role `engineer`: work:low (low), work:high (high)';
  const provider = 'carries labels selecting different providers for its maker role `engineer`: maker:codex (codex), maker:claude (claude)';
  for (const stage of ['review', 'owner']) for (const branch of [false, true]) {
    const original = withClosedLine(stage, { branch });
    const held = branch
      ? stage === 'owner' ? 'the forge holds its line of work rigger-87 with no pull request from it' : 'the forge holds its line of work, rigger-87, so its work would not start from the beginning'
      : stage === 'owner' ? 'the forge holds no pull request from its line of work rigger-87, open or merged' : undefined;
    for (const [labels, conflicts] of [
      [['work:low', 'work:high'], [tier]],
      [['maker:codex', 'maker:claude'], [provider]],
      [['work:low', 'work:high', 'maker:codex', 'maker:claude'], [tier, provider]],
    ]) for (const malformed of [false, true]) {
      const given = { ...original, labels: [...original.labels, ...labels], body: malformed ? 'No acceptance.' : PASSING };
      const next = nextAction(given, KINDS, undefined, { roles, sink: quiet });
      assert.equal(next.action, 'remove');
      assert.deepEqual(next.following, { action: 'refuse', card: 87, reason: [...conflicts, ...(held === undefined ? [] : [held]), ...(malformed ? ['missing acceptance: no plain `- ` bullet under a heading that is exactly `Acceptance`'] : [])].join('; and ') });
    }
    const malformed = nextAction({ ...original, body: 'No acceptance.' }, KINDS, undefined, { roles, sink: quiet });
    assert.equal(malformed.action, 'remove');
    assert.deepEqual(malformed.following, held === undefined
      ? { action: 'refuse', card: 87, reason: 'missing acceptance: no plain `- ` bullet under a heading that is exactly `Acceptance`' }
      : { action: 'escalate', class: 'card-local', category: 'ambiguous', raiser: 'loop', destination: 'owner', reason: held, line: 'rigger-87' });
    const multiple = nextAction({ ...original, labels: ['type:change', 'type:spec'], body: 'No acceptance.' }, KINDS, undefined, { roles, sink: quiet });
    assert.deepEqual(multiple, { action: 'remove', following: { action: 'refuse', card: 87, reason: 'selected by more than one kind: change, spec' } });
    for (const labels of [[], ['type:epic', 'type:change']]) {
      assert.deepEqual(nextAction({ ...original, labels, body: 'No acceptance.' }, KINDS, 'type:epic', { roles, sink: quiet }), { action: 'ignore' });
    }
  }
});


import { WORKSPACE_NOT_MADE } from '../src/execution/workspace.mjs';

test('closed history never wraps current attempt outcomes workspace failure maker settlement continuation or a later attempt in removal', () => {
  const given = withClosedLine('review');
  const workspace = { status: 'rejected', reason: Object.assign(new Error('workspace denied'), { code: WORKSPACE_NOT_MADE, path: '/workspaces/rigger-87' }) };
  const rows = [
    [{ provisioning: {}, attempt: 2 }, 'dispatch'],
    [{ provisioning: { setup: { run: 'true' } }, outcomes: [{ status: 'fulfilled', value: { exit: 0 } }] }, 'dispatch', { ...KINDS, change: { ...KINDS.change, provisioning: ['setup'] } }],
    [{ provisioning: {}, workspace }, 'again'],
    [{ maker: { status: 'fulfilled', value: { exit: 1 } } }, 'settled'],
    [{ forge: { ...given.forge } }, 'dispatch'],
    [{ provisioning: {}, continuing: { action: 'continue', pull: 870, head: 'a'.repeat(40), markers: [] } }, 'dispatch'],
  ];
  for (const [options, expected, kinds = KINDS] of rows) {
    const next = nextAction(given, kinds, undefined, { roles: PROVIDER_ROLES, sink: quiet, ...options });
    assert.equal(next.action, expected, JSON.stringify(options));
  }
  const ignoredInputs = nextAction(given, KINDS, undefined, { roles: PROVIDER_ROLES, sink: quiet, attempt: 2, workspace, outcomes: [{ unrelated: true }] });
  assert.deepEqual(ignoredInputs, { action: 'remove', closed: [{ number: 733, head: 'd6d079f3258e1b74aad7baf725895b8d74c5b315' }], following: { action: 'dispatch', kind: 'change' } }, 'without provisioning the unrelated attempt inputs retain their old ignored meaning');
});

// proves R-SCHED-27
test('a Ready item carrying rigger:status has no card action', () => {
  assert.deepEqual(nextAction(card(960, ['type:change', 'rigger:status']), KINDS), { action: 'ignore' });
});

/** The facts the forge read gives L2 for a card, independent of its board labels. */
const statusForge = (stage, facts = {}) => ({
  stage, line: 'rigger-960', branch: false, open: [], merged: [], closed: [], ...facts,
});

// proves R-SCHED-27
test('the status label answers no action in each configured column', () => {
  for (const stage of ['ready', 'coding', 'review', 'owner']) {
    const given = { ...card(960, ['type:change', 'rigger:status']), column: COLUMNS[stage], forge: statusForge(stage) };
    assert.deepEqual(nextAction(given, KINDS), { action: 'ignore' }, stage);
  }
  assert.deepEqual(nextAction({ ...card(960, ['type:change', 'rigger:status']), column: COLUMNS.done }, KINDS), { action: 'ignore' });
});

// proves R-SCHED-27
test('the status label answers no action outside configured columns or with no column', () => {
  for (const column of ['Elsewhere', null]) {
    assert.deepEqual(nextAction({ ...card(960, ['type:change', 'rigger:status']), column }, KINDS), { action: 'ignore' }, String(column));
  }
});

// proves R-SCHED-27
test('the status label wins before one or several kinds select an item', () => {
  for (const labels of [['type:change'], ['type:change', 'type:spec']]) {
    const given = card(960, ['rigger:status', ...labels], 'No acceptance.');
    assert.deepEqual(nextAction(given, KINDS), { action: 'ignore' }, labels.join(','));
  }
});

// proves R-SCHED-27
test('the status label wins over the escalation label without a merged pull', () => {
  const given = { ...card(960, ['type:change', 'rigger:status', 'rigger:escalated']), forge: statusForge('review') };
  assert.deepEqual(nextAction(given, KINDS), { action: 'ignore' });
});

// proves R-SCHED-27
test('the status label wins over the escalation label merged-pull exception', () => {
  const given = { ...card(960, ['type:change', 'rigger:status', 'rigger:escalated']),
    forge: statusForge('review', { merged: [{ number: 1960 }] }) };
  assert.deepEqual(nextAction(given, KINDS), { action: 'ignore' });
});

// proves R-SCHED-27
test('the status label prevents a merged pull from moving a card to Done', () => {
  for (const stage of ['ready', 'coding', 'review', 'owner']) {
    const given = { ...card(960, ['type:change', 'rigger:status']),
      forge: statusForge(stage, { merged: [{ number: 1960 }] }) };
    assert.deepEqual(nextAction(given, KINDS), { action: 'ignore' }, stage);
  }
});

// proves R-SCHED-27
test('the status label withholds work for one or several open pulls', () => {
  const one = openPullDecision('review').given;
  assert.deepEqual(nextAction({ ...one, labels: [...one.labels, 'rigger:status'] }, KINDS), { action: 'ignore' });
  const several = { ...card(960, ['type:change', 'rigger:status']),
    forge: statusForge('owner', { open: [{ number: 1960 }, { number: 1961 }] }) };
  assert.deepEqual(nextAction(several, KINDS), { action: 'ignore' });
});

// proves R-SCHED-27
test('the status label prevents closed-pull directory removal between attempts', () => {
  for (const stage of ['review', 'owner']) {
    const given = withClosedLine(stage);
    assert.deepEqual(nextAction({ ...given, labels: [...given.labels, 'rigger:status'] }, KINDS), { action: 'ignore' }, stage);
  }
});

// proves R-SCHED-27
test('the status label is read without regard to letter case', () => {
  assert.deepEqual(nextAction(card(960, ['type:change', 'RIGGER:STATUS']), KINDS), { action: 'ignore' });
});

// proves R-SCHED-27
test('the next read after the status label is removed treats the issue as a card', () => {
  const given = card(960, ['type:change', 'rigger:status']);
  assert.deepEqual(nextAction(given, KINDS), { action: 'ignore' });
  assert.deepEqual(nextAction({ ...given, labels: ['type:change'] }, KINDS), { action: 'dispatch', kind: 'change' });
});

// proves R-SCHED-27
test('L2 reads the status label from FIXED_LABELS', () => {
  const original = FIXED_LABELS.status;
  try {
    FIXED_LABELS.status = 'rigger:notice';
    assert.deepEqual(nextAction(card(960, ['type:change', 'rigger:notice']), KINDS), { action: 'ignore' });
    assert.deepEqual(nextAction(card(960, ['type:change', 'rigger:status']), KINDS), { action: 'dispatch', kind: 'change' });
  } finally {
    FIXED_LABELS.status = original;
  }
});

// proves R-ESCALATE-15, R-ESCALATE-20
test('every escalate answer nextAction gives, from the loop\'s refusal and each of the review loop\'s three, carries the owner as its destination and one of the categories', () => {
  const critical = { verdict: 'critical', toSound: 'Keep the user files.' };
  const revision = { verdict: 'needs revision', items: ['unmet'], toSound: 'Print a help line.' };
  const sources = [
    ['an agent judge critical in Review', openPullDecision('review', { reviewer: critical })],
    ['an agent judge critical in Owner', openPullDecision('owner', { reviewer: critical, ownerPanel: true })],
    ['the owner critical', openPullDecision('owner', { reviewer: {}, owner: critical, ownerPanel: true })],
    ['rounds spent', openPullDecision('review', { reviewer: revision, rounds: 1 })],
  ];
  for (const [what, { given, kinds }] of sources) {
    const answer = nextAction(given, kinds, undefined, { roles: PROVIDER_ROLES, sink: quiet });
    assert.equal(answer.action, 'escalate', what);
    assert.equal(answer.destination, 'owner', what);
    assert.ok(CATEGORIES.includes(answer.category), what);
  }
  const removal = nextAction(withClosedLine('owner'), KINDS, undefined, { sink: quiet });
  assert.equal(removal.following.action, 'escalate', 'the loop\'s refusal');
  assert.equal(removal.following.destination, 'owner', 'the loop\'s refusal');
  assert.ok(CATEGORIES.includes(removal.following.category), 'the loop\'s refusal');
});

// proves R-ESCALATE-20
test('a card escalated to the owner gets no action until the owner removes the label, except that a merged pull request moves it to Done', () => {
  for (const stage of ['ready', 'coding', 'review', 'owner']) {
    const { given, kinds } = openPullDecision(stage === 'ready' || stage === 'coding' ? 'review' : stage, { reviewer: { verdict: 'critical', toSound: 'Keep the user files.' }, ownerPanel: stage === 'owner' });
    const labelled = { ...given, labels: [...given.labels, FIXED_LABELS.escalated], forge: { ...given.forge, stage } };
    assert.deepEqual(nextAction(labelled, kinds, undefined, { roles: PROVIDER_ROLES, sink: quiet }), { action: 'ignore', escalated: true }, stage);
    assert.equal(nextAction(given, kinds, undefined, { roles: PROVIDER_ROLES, sink: quiet }).action === 'ignore', false, `${stage}: unlabelled it has an action`);
  }
  for (const stage of ['review', 'owner']) {
    const merged = withClosedLine(stage, { closed: [], merged: [{ number: 880, head: 'b'.repeat(40), base: 'main' }] });
    const labelled = { ...merged, labels: [...merged.labels, FIXED_LABELS.escalated] };
    assert.deepEqual(nextAction(labelled, KINDS, undefined, { sink: quiet }), { action: 'move', to: 'done', escalated: true }, stage);
  }
});
