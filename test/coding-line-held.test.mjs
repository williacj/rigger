// ABOUTME: A Coding card with one open pull request, hand-labelled or not, and an answered card in
// the owner's column, each run through `once` over real git, the fake forge and logical agents:
// what is escalated, refused, continued, left waiting or merged.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  ANSWERED, ESCALATED, PERMISSIONS, answeredWorld, answering, by, cardOf, dispatchId, escalationText, failedRead, issueOf, mainHead, moving,
  permitAgain, pushLine, recordBefore,
} from './answered-escalation-world.mjs';
import { createFakeRepository, markerComment } from './fake-repository.mjs';
import { minimalConfig } from './optional-config.mjs';
import { ADMITTED, card as boardCard } from './verb-consumer.mjs';
import { factsCall } from '../src/workflow/facts.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';

/** The hand label the hand-labelled worlds declare and carry. */
const HAND = 'by-hand';

/** The minimal config under a kind judged by `judges`, with a second agent role and the hand label declared. */
function settingsFor(judges) {
  const settings = minimalConfig();
  return {
    ...settings,
    handLabels: [HAND],
    roles: { ...settings.roles, architect: { ...settings.roles.reviewer } },
    kinds: { change: { ...settings.kinds.change, judges } },
  };
}

/** A judge's ruling as `markerComment` takes it, by the state the card's tables name it. */
const RULED = {
  sound: {},
  insufficient: { coverage: 'insufficient', coverageReason: 'The card asks for two widgets.' },
  revision: { verdict: 'needs revision', items: ['unmet'], toSound: 'Make the widget blue.' },
  critical: { verdict: 'critical', items: ['unmet'], toSound: 'Never delete the widget.' },
};

/** The record of an answer to the first escalation, then of the dispatch whose ruling came after it. */
const AFTER_ANSWER = [
  { layer: 'L2', event: 'escalation.answers', answers: [1] },
  { layer: 'L1', dispatch: dispatchId(9), event: 'dispatch.start', command: 'claude', timeout: 1 },
];

/** The histories a row names, and the issue each leaves. */
const HISTORIES = { never: () => issueOf(10, []), answered: () => issueOf(10, [ANSWERED]) };

/** The forge's line of work `head` and the pull request from it numbered `number`, with `fields`. */
const pullOf = (world, number, head, fields = {}) => ({ number, head: world.line, sha: head, base: 'main', diff: '', mergeBase: mainHead(world), comments: [], ...fields });

/**
 * A world over card #10 in `column`, under a kind judged by `judges`, its line of work pushed and,
 * by default, one open pull request from it holding a marker for each `[role, state, fields]` of
 * `rulings`, the forge reading it as `mergeable`. Its issue is `issue`, by default the one `history`
 * leaves. `forge` answers the repository's facts in place of
 * that pull request, handed the world and the line's head.
 */
function lineWorld(t, { column = 'Coding', judges = ['reviewer'], rulings = [], history = 'never', issue = HISTORIES[history](), hand = false, mergeable = 'MERGEABLE', events = [], forge, plan = { engineer: { push: true }, reviewer: { findings: true } } } = {}) {
  const labels = ['type:change', ...(hand ? [HAND] : [])];
  const world = answeredWorld(t, { column, plan, settings: settingsFor(judges), issue: { ...issue, labels: [...new Set([...issue.labels, ...labels])] }, labels });
  const head = pushLine(world);
  const comments = rulings.map(([role, state, fields = {}]) => markerComment({ card: world.number, pull: 101, head, body: ADMITTED, role, items: ['met'], ...RULED[state], ...fields }));
  world.seed(forge === undefined
    ? { pullRequests: [pullOf(world, 101, head, { comments })], mergeable: { 101: mergeable } }
    : forge(world, head));
  recordBefore(world, events);
  const before = issue.comments.length;
  return Object.assign(world, { head, before });
}

/** Asserts `comment` names pull request #101 and `world`'s head as the work where `one` is open, and otherwise no pull request or head. */
function assertNamesPull(world, comment, one, what) {
  const named = comment.split('\n').filter((line) => /^(Pull request|Head): /.test(line));
  assert.deepEqual(named, one ? ['Pull request: #101', `Head: ${world.head}`] : [], `${what}: ${comment}`);
}

/** Asserts `world`'s run escalated the card as `category`, one new comment matching each of `names`, moved it to Owner and dispatched nobody. */
async function assertEscalated(world, category, names, what) {
  assert.deepEqual(world.requests, [], `${what}: no maker and no judge was dispatched`);
  const held = await cardOf(world);
  assert.equal(held.comments.length, world.before + 1, `${what}: one comment: ${held.comments.join('\n---\n')}`);
  const comment = held.comments.at(-1);
  assert.ok(comment.startsWith(`Rigger escalates card #10 to the owner (${category}).`), `${what}: ${comment}`);
  for (const name of names) assert.match(comment, name, what);
  assert.ok(held.labels.includes(ESCALATED), `${what}: the escalation label`);
  assert.equal(held.column, 'Owner', `${what}: moved to the owner's column`);
}

/** Asserts `world`'s run left the card in `column` with no new label or comment and dispatched nobody. */
async function assertUnchanged(world, column, what) {
  assert.deepEqual(world.requests, [], `${what}: nobody was dispatched`);
  const held = await cardOf(world);
  assert.equal(held.column, column, `${what}: the card stays in ${column}`);
  assert.ok(!held.labels.includes(ESCALATED), `${what}: no escalation label`);
  assert.equal(held.comments.length, world.before, `${what}: no comment`);
}

/** Removes the escalation label from `world`'s card's issue, as the owner does. */
async function unlabel(world) {
  const answer = await world.store.answer(['api', 'repos/acme/widgets/issues/10/labels/rigger%3Aescalated', '-X', 'DELETE'], { now: () => '2026-12-02T00:00:00Z', cwd: world.consumer });
  assert.equal(answer.status, 0, answer.stderr);
}

/** The pull request numbered `number` as `world`'s forge holds it. */
const pullOn = (world, number) => JSON.parse(readFileSync(world.statePath, 'utf8')).repository.pullRequests.find((pull) => pull.number === number);

/** The judge rows of C1 to C3, each one row of the card's table. */
const HELD_ROWS = {
  'C1, a judge owed': [],
  'C2, coverage insufficient': [['reviewer', 'insufficient']],
  'C3, every judge sound and mergeable': [['reviewer', 'sound']],
};

// proves R-ESCALATE-9, R-ESCALATE-12
test('rows C1 to C3: a Coding card with one open pull request is escalated as ambiguous, naming its line of work, its pull request and that pull request\'s head, in both histories', async (t) => {
  for (const [row, rulings] of Object.entries(HELD_ROWS)) {
    for (const history of Object.keys(HISTORIES)) {
      for (const judges of [['reviewer'], ['reviewer', 'owner']]) {
        const cell = `${row}, ${history}, judged by ${judges.join(' and ')}`;
        await t.test(cell, async (t) => {
          const world = lineWorld(t, { rulings, history, judges });

          await world.start();

          await assertEscalated(world, 'ambiguous', [/\brigger-10\b/], cell);
          assertNamesPull(world, (await cardOf(world)).comments.at(-1), true, cell);
        });
      }
    }
  }
});

// proves R-ESCALATE-6
test('row C4: a Coding card with a critical ruling is escalated as critical, naming the verdict, whatever its other judge rules', async (t) => {
  const rows = {
    'alone': { rulings: [['reviewer', 'critical']] },
    'beside a revision ruling': { judges: ['reviewer', 'architect'], rulings: [['reviewer', 'revision'], ['architect', 'critical']] },
    'beside an owed judge': { judges: ['reviewer', 'architect'], rulings: [['reviewer', 'critical']] },
  };
  for (const [row, given] of Object.entries(rows)) {
    await t.test(row, async (t) => {
      const world = lineWorld(t, given);

      await world.start();

      await assertEscalated(world, 'critical', [/Never delete the widget\./], row);
    });
  }
});

// proves R-ESCALATE-34, R-ESCALATE-6
test('row C4a: an answered Coding card is continued where every critical ruling came before the answer, and escalated as critical where one came after', async (t) => {
  await t.test('before the answer', async (t) => {
    const world = lineWorld(t, { history: 'answered', rulings: [['reviewer', 'critical']] });

    await world.start();

    assert.equal(world.makers().length, 1, 'the maker continues');
    assert.ok(!(await cardOf(world)).labels.includes(ESCALATED));
  });
  await t.test('after the answer', async (t) => {
    const world = lineWorld(t, { history: 'answered', rulings: [['reviewer', 'critical', { dispatch: dispatchId(9) }]], events: AFTER_ANSWER });

    await world.start();

    await assertEscalated(world, 'critical', [/Never delete the widget\./], 'after the answer');
  });
});

// proves R-CONFLICT-1
test('rows C5 to C7: a Coding card is continued for a revision ruling or a conflict and left for a later pull on unknown mergeability, escalating nothing', async (t) => {
  const rows = {
    'C5, a revision ruling': { rulings: [['reviewer', 'revision']], continues: true },
    'C6, sound and conflicting': { rulings: [['reviewer', 'sound']], mergeable: 'CONFLICTING', continues: true },
    'C7, sound and unknown': { rulings: [['reviewer', 'sound']], mergeable: 'UNKNOWN', continues: false },
  };
  for (const [row, { continues, ...given }] of Object.entries(rows)) {
    for (const history of Object.keys(HISTORIES)) {
      await t.test(`${row}, ${history}`, async (t) => {
        const world = lineWorld(t, { ...given, history });

        await world.start();

        if (continues) {
          assert.equal(world.makers().length, 1, `${row}: the maker continues`);
          assert.ok(!(await cardOf(world)).labels.includes(ESCALATED), `${row}: nothing escalated`);
        } else await assertUnchanged(world, 'Coding', row);
      });
    }
  }
});

/** Each way the forge holds a hand-labelled Coding card's line of work with no escalation to raise. */
const HAND_HELD = {
  ...Object.fromEntries(Object.entries(HELD_ROWS).map(([row, rulings]) => [row, { rulings }])),
  'its branch and no pull request': { forge: () => ({ pullRequests: [] }) },
  'two open pull requests': { forge: (world, head) => ({ pullRequests: [pullOf(world, 101, head), pullOf(world, 102, head)] }) },
  'a merged pull request': { forge: (world, head) => ({ pullRequests: [pullOf(world, 101, head, { merged: true })] }) },
};

// proves R-ESCALATE-36
test('a hand-labelled Coding card the forge holds a line of work for is refused and nothing else, in every row that would escalate it', async (t) => {
  for (const [row, given] of Object.entries(HAND_HELD)) {
    await t.test(row, async (t) => {
      const world = lineWorld(t, { ...given, hand: true });

      const answer = await world.start();

      await assertUnchanged(world, 'Coding', row);
      assert.match(answer.text, /refuse\s+#10 /, row);
    });
  }
});

// proves R-ESCALATE-6, R-ESCALATE-36
test('a hand-labelled Coding card with a critical ruling is escalated as critical', async (t) => {
  const world = lineWorld(t, { hand: true, rulings: [['reviewer', 'critical']] });

  await world.start();

  await assertEscalated(world, 'critical', [/Never delete the widget\./], 'C4');
});

// proves R-SCHED-48
test('a hand-labelled Coding card with a revision ruling is refused naming the hand label, dispatching no maker', async (t) => {
  const world = lineWorld(t, { hand: true, rulings: [['reviewer', 'revision']] });

  const answer = await world.start();

  await assertUnchanged(world, 'Coding', 'C5');
  assert.match(answer.text, /`by-hand`/);
});

// proves R-ESCALATE-36
test('a hand-labelled card in Review or in the owner\'s column, never escalated, is escalated as ambiguous for its branch or two pull requests', async (t) => {
  for (const column of ['Review', 'Owner']) {
    for (const row of ['its branch and no pull request', 'two open pull requests']) {
      await t.test(`${column}, ${row}`, async (t) => {
        const world = lineWorld(t, { ...HAND_HELD[row], column, hand: true });

        await world.start();

        await assertEscalated(world, 'ambiguous', [/rigger-10/], `${column}, ${row}`);
        assertNamesPull(world, (await cardOf(world)).comments.at(-1), false, `${column}, ${row}`);
      });
    }
  }
});

// proves R-ESCALATE-9, R-ESCALATE-12
test('a Ready card escalated for its line of work names its pull request and head where exactly one is open, and none otherwise', async (t) => {
  const rows = {
    'one open pull request': [{}, true],
    'one open and one merged': [{ forge: (world, head) => ({ pullRequests: [pullOf(world, 100, mainHead(world), { merged: true }), pullOf(world, 101, head)] }) }, true],
    ...Object.fromEntries(['its branch and no pull request', 'two open pull requests', 'a merged pull request'].map((row) => [row, [HAND_HELD[row], false]])),
  };
  for (const [row, [given, one]] of Object.entries(rows)) {
    await t.test(row, async (t) => {
      const world = lineWorld(t, { ...given, column: 'Ready' });

      await world.start();

      await assertEscalated(world, 'ambiguous', [/rigger-10/], row);
      assertNamesPull(world, (await cardOf(world)).comments.at(-1), one, row);
    });
  }
});

/** The owner's marker ruling, as `RULED` names it, `fields` apart. */
const owners = (state, fields = {}) => ['owner', state, fields];

/** An owner's card with every agent judge sound, under `given`. */
const ownerWorld = (t, { rulings = [], ...given } = {}) => lineWorld(t, { column: 'Owner', rulings: [['reviewer', 'sound'], ...rulings], ...given });

test('rows D1 and D3: an owner\'s card whose kind names no owner judge is merged, answered or never escalated', async (t) => {
  for (const history of Object.keys(HISTORIES)) {
    await t.test(history, async (t) => {
      const world = ownerWorld(t, { history });

      await world.start();

      assert.equal(pullOn(world, 101).merged, true, history);
      assert.deepEqual(world.requests, [], history);
    });
  }
});

// proves R-CONFLICT-1, R-ESCALATE-31
test('row D2: an answered owner\'s card whose pull request conflicts is continued, its maker given the owner\'s answer', async (t) => {
  const world = ownerWorld(t, { history: 'answered', mergeable: 'CONFLICTING' });

  await world.start();

  assert.equal(world.makers().length, 1);
  assert.match(world.makers()[0].input, /Blue, as the brand guide says\./);
});

// proves R-ESCALATE-6
test('the fourth owner\'s-column row: an owner\'s marker ruling a fault that must not merge escalates the card as critical, though its kind names no owner judge', async (t) => {
  const world = ownerWorld(t, { rulings: [owners('critical')] });

  await world.start();

  await assertEscalated(world, 'critical', [/Never delete the widget\./], 'the fourth row');
  assert.notEqual(pullOn(world, 101).merged, true);
});

// proves R-LOOP-11
test('row D5: an owner\'s card whose kind names the owner waits for the owner\'s marker', async (t) => {
  const world = ownerWorld(t, { judges: ['reviewer', 'owner'] });

  await world.start();

  await assertUnchanged(world, 'Owner', 'D5');
  assert.notEqual(pullOn(world, 101).merged, true);
});

// proves R-GATE-9
test('row D6: an owner\'s marker that is edited, unreadable or names a provider leaves the card waiting, though its kind names no owner judge', async (t) => {
  const rows = {
    edited: owners('sound'),
    unreadable: owners('sound', { items: ['met', 'met'] }),
    'names a provider': owners('sound', { provider: 'claude' }),
  };
  for (const [row, ruled] of Object.entries(rows)) {
    await t.test(row, async (t) => {
      const world = ownerWorld(t, { rulings: [ruled] });
      if (row === 'edited') {
        const { comments } = pullOn(world, 101);
        comments.at(-1).lastEditedAt = '2026-10-02T00:00:00Z';
        world.seed({ pullRequests: [pullOf(world, 101, world.head, { comments })], mergeable: { 101: 'MERGEABLE' } });
      }

      await world.start();

      await assertUnchanged(world, 'Owner', row);
      assert.notEqual(pullOn(world, 101).merged, true, row);
    });
  }
});

// proves R-SCHED-56
test('row D7: an owner\'s card on unknown mergeability or a required check still running is left for a later pull, waiting on the forge', async (t) => {
  const rules = { main: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'ci' }] } }] };
  const running = (world, head) => ({
    rules, checks: { [head]: [{ name: 'ci', status: 'in_progress', conclusion: null, app: { id: 1 } }] },
    mergeable: { 101: 'MERGEABLE' },
    pullRequests: [pullOf(world, 101, head, { comments: [markerComment({ card: 10, pull: 101, head, body: ADMITTED, items: ['met'] })] })],
  });
  for (const [row, given] of Object.entries({ 'unknown mergeability': { mergeable: 'UNKNOWN' }, 'a running check': { forge: running } })) {
    await t.test(row, async (t) => {
      const world = ownerWorld(t, given);

      await world.start();

      await assertUnchanged(world, 'Owner', row);
      assert.notEqual(pullOn(world, 101).merged, true, row);
    });
  }
  await t.test('waits on the forge', async () => {
    const head = 'a'.repeat(40);
    const repository = createFakeRepository({ issues: [issueOf(10, [])], pullRequests: [{ number: 101, head: 'rigger-10', sha: head, mergeable: 'unknown', comments: [markerComment({ card: 10, pull: 101, head, body: ADMITTED, items: ['met'] })] }] });
    const settings = settingsFor(['reviewer']);
    const card = boardCard(10, 'Owner', { labels: ['type:change'] });
    const decide = (each) => nextAction(each, settings.kinds, undefined, { roles: settings.roles, sink: { emitter: () => ({ emit: () => {} }) } });
    const next = (await factsCall({ config: settings, reads: repository.operations, decide })([card]))(card);

    assert.equal(next.action, 'ignore', JSON.stringify(next));
    assert.deepEqual(next.waits.map(({ on }) => on), ['forge']);
  });
});

test('row C3, a kind naming no owner judge: the comment says what removing the label does, and the next pull after it merges', async (t) => {
  const world = lineWorld(t, { rulings: [['reviewer', 'sound']] });
  await world.start();

  const comment = (await cardOf(world)).comments.at(-1);
  const sentences = comment.split(/(?<=\.)\s+/);
  for (const [fact, named] of Object.entries({
    'its agent judges are sound': [/judge/i, /sound/i],
    'removing the label merges the pull request': [/remov/i, /label/i, /merge/i],
    'a needs-revision verdict sends it back to its maker': [/`rigger verdict 101 needs-revision\b[^`]*`/, /maker/i],
  })) assert.ok(sentences.some((sentence) => named.every((name) => name.test(sentence))), `the comment says ${fact}: ${comment}`);

  await unlabel(world);
  permitAgain(world);
  await world.start();

  assert.equal(pullOn(world, 101).merged, true);
  assert.deepEqual(world.requests, []);
});

test('an owner\'s needs-revision ruling sends a card whose kind names no owner judge back to its maker', async (t) => {
  const world = ownerWorld(t, { rulings: [owners('revision')] });

  await world.start();

  assert.equal(world.makers().length, 1);
  assert.notEqual(pullOn(world, 101).merged, true);
});

// proves R-ESCALATE-12
test('a card left in Coding by a failed read after its continuing maker pushed is escalated at the next pull, and freed by removing the label', async (t) => {
  const world = lineWorld(t, { column: 'Review', judges: ['reviewer', 'owner'], rulings: [['reviewer', 'revision']] });
  let failing = true;
  answering(world, (args, forge) => (failing && world.makers().length > 0 && args.some((arg) => arg.includes(`pullRequests(headRefName: "${world.line}"`))
    ? failedRead('gh: HTTP 502 on the pull requests') : forge()));

  await world.start();
  assert.equal(world.makers().length, 1, 'the continuing maker ran');
  assert.equal((await cardOf(world)).column, 'Coding');
  failing = false;
  permitAgain(world);
  await world.start();

  const held = await cardOf(world);
  assert.equal(held.column, 'Owner');
  assert.ok(held.labels.includes(ESCALATED));
  assert.match(held.comments.at(-1), /^Rigger escalates card #10 to the owner \(ambiguous\)\./);
  assert.equal(world.makers().length, 1);

  await unlabel(world);
  permitAgain(world);
  await world.start();
  assert.equal((await cardOf(world)).column, 'Review', 'the first pull moves it to Review');
  permitAgain(world);
  await world.start();

  const judges = world.requests.filter(({ role }) => role === 'judge');
  assert.equal(judges.length, 1, 'the second pull dispatches the owed judge');
  assert.ok(judges[0].input.includes(pullOn(world, 101).sha), judges[0].input);
});

/** Which of an escalation's three writes `args`, a `gh` request, makes on card #10, or none. */
const writeOf = (args) => (moving(args) ? 'move' : args.includes(`labels[]=${ESCALATED}`) ? 'label'
  : args.some((arg) => arg.endsWith('/issues/10/comments')) && args.includes('POST') ? 'comment' : undefined);

/**
 * Has `world`'s forge answer the first `times` of an escalation's writes named `write` with a
 * failure, having made each where `taken`, answering how many it failed and what each comment
 * asked of it said.
 */
function failing(world, write, taken, times = 1) {
  const seen = { failed: 0, bodies: [] };
  answering(world, async (args, forge) => {
    const each = writeOf(args);
    if (each === 'comment') seen.bodies.push(args.find((arg) => arg.startsWith('body=')).slice('body='.length));
    if (each !== write || seen.failed === times) return forge();
    seen.failed += 1;
    if (taken) await forge();
    return failedRead('gh: HTTP 502 on the write');
  });
  return seen;
}

/** What escalation comment `body` says before the paragraph naming the work, and the acceptance item that paragraph names. */
const saidOf = (body) => ({ said: body.trim().split('\n\n').slice(0, -1).join('\n\n'), item: /^Acceptance item: .*$/m.exec(body)?.[0] });

/** Runs `world`'s next invocation, its fake forge holding its permissions again. */
async function nextRun(world) {
  permitAgain(world);
  return world.start();
}

/** Asserts `world`'s card stands escalated with `count` comments, the last saying what `first` did, unmerged, and nobody dispatched. */
async function assertStanding(world, count, first, what) {
  const held = await cardOf(world);
  assert.equal(held.comments.length, count, `${what}: ${held.comments.join('\n---\n')}`);
  assert.deepEqual(saidOf(held.comments.at(-1)), saidOf(first), `${what}: the same category, reason and acceptance item`);
  assert.ok(held.labels.includes(ESCALATED), `${what}: the escalation label`);
  assert.equal(held.column, 'Owner', what);
  assert.notEqual(pullOn(world, 101).merged, true, `${what}: not merged`);
  assert.deepEqual(world.requests, [], `${what}: nobody dispatched`);
}

/** The Coding cards rows P1 to P6 name, each as `lineWorld` takes it. */
const ESCALATING = {
  C1: { rulings: HELD_ROWS['C1, a judge owed'] },
  C2: { rulings: HELD_ROWS['C2, coverage insufficient'] },
  C3: { rulings: [['reviewer', 'sound']] },
  'C3, the owner a judge': { rulings: [['reviewer', 'sound']], judges: ['reviewer', 'owner'] },
  C4: { rulings: [['reviewer', 'critical']] },
};

/**
 * Rows P1 to P6: the write that failed and whether the forge made it, then what that leaves, the
 * comments added, the column and whether the label is on, and the comments added once a second
 * invocation has run.
 */
const PARTLY = {
  P1: { write: 'comment', taken: false, left: [0, 'Coding', false], then: 1 },
  P2: { write: 'comment', taken: true, left: [1, 'Coding', false], then: 2 },
  P3: { write: 'move', taken: false, left: [1, 'Coding', false], then: 2 },
  P4: { write: 'move', taken: true, left: [1, 'Owner', false], then: 2 },
  P5: { write: 'label', taken: false, left: [1, 'Owner', false], then: 2 },
  P6: { write: 'label', taken: true, left: [1, 'Owner', true], then: 1 },
};

/** Runs row `row` of `PARTLY` over the card `given`, asserting what the failed write left and then what the next invocation does. */
async function partly(t, row, given) {
  const { write, taken, left, then } = PARTLY[row];
  const world = lineWorld(t, given);
  const seen = failing(world, write, taken);

  await world.start();

  assert.equal(seen.failed, 1, `${row}: the ${write} failed`);
  const held = await cardOf(world);
  assert.deepEqual([held.comments.length - world.before, held.column, held.labels.includes(ESCALATED)], left, `${row}: what the forge holds between the two`);

  await nextRun(world);

  await assertStanding(world, world.before + then, seen.bodies[0], row);
}

// proves R-ESCALATE-9
test('rows P1 to P6: a Coding card whose escalation the forge took only in part is escalated again by the next invocation, saying the same, and left alone where the label landed', async (t) => {
  for (const row of Object.keys(PARTLY)) {
    for (const [card, given] of Object.entries(ESCALATING)) await t.test(`${row}, ${card}`, (t) => partly(t, row, given));
  }
  const answered = { ...ESCALATING, C4: { rulings: [['reviewer', 'critical', { dispatch: dispatchId(9) }]], events: AFTER_ANSWER } };
  for (const [card, given] of Object.entries(answered)) await t.test(`P5, ${card}, answered before`, (t) => partly(t, 'P5', { ...given, history: 'answered' }));
});

// proves R-ESCALATE-9
test('a card whose escalation label the forge refuses twice is escalated once for each invocation until the label lands', async (t) => {
  const world = lineWorld(t, ESCALATING.C3);
  const seen = failing(world, 'label', false, 2);

  await world.start();
  await nextRun(world);

  assert.equal(seen.failed, 2);
  assert.ok(!(await cardOf(world)).labels.includes(ESCALATED));

  await nextRun(world);

  await assertStanding(world, 3, seen.bodies[0], 'the third invocation');
});

/** Rigger's comment for an escalation a maker raised, over two paragraphs and on an acceptance item, written out by hand in the form Rigger posts it. */
const RAISED = 'Rigger escalates card #10 to the owner (recorded-decision).\n\nThe widget must be blue.\n\nThe recorded decision says green.\n\nAcceptance item: 1\nPull request: #101\nHead: 0123456789012345678901234567890123456789\nLine of work: rigger-10\n';

/** Card #10's issue holding that comment, and no change of the escalation label. */
const raisedOn = () => ({ ...issueOf(10, []), comments: [by('rigger-bot', RAISED)] });

/** The agent rulings and the mergeability an owner's card is met with, each as `lineWorld` takes it. */
const MET = {
  'sound and mergeable': { rulings: [['reviewer', 'sound']] },
  'sound and conflicting': { rulings: [['reviewer', 'sound']], mergeable: 'CONFLICTING' },
  'a judge owed': { rulings: [] },
  'a revision ruling': { rulings: [['reviewer', 'revision']] },
  'coverage insufficient': { rulings: [['reviewer', 'insufficient']] },
};

// proves R-ESCALATE-9
test('row P7: an owner\'s card whose maker\'s escalation never got its label is escalated again with its category, reason and acceptance item, whatever its judges rule', async (t) => {
  for (const [cell, given] of Object.entries(MET)) {
    await t.test(cell, async (t) => {
      const world = lineWorld(t, { ...given, column: 'Owner', issue: raisedOn() });

      await world.start();

      await assertStanding(world, 2, RAISED, cell);
    });
  }
});

// proves R-ESCALATE-9
test('a card escalated again for a label that never landed gets its ordinary answer once the owner removes the label', async (t) => {
  const world = lineWorld(t, { ...MET['sound and mergeable'], column: 'Owner', issue: raisedOn() });
  await world.start();
  await unlabel(world);

  await nextRun(world);

  assert.equal(pullOn(world, 101).merged, true);
});

/** What `world`'s card, its pull request and its agents show: its column, whether the pull request merged, how many makers ran, and the comments on each. */
async function shown(world) {
  const { column, comments } = await cardOf(world);
  const pull = pullOn(world, 101);
  return { column, merged: pull.merged === true, makers: world.makers().length, comments: comments.length - world.before, pullComments: pull.comments.length };
}

// proves R-ESCALATE-9
test('row P8: an owner\'s card whose issue\'s timeline cannot be read is refused naming the card and the read, and gets its ordinary answer at the next pull that reads it', async (t) => {
  const merged = { merged: true, column: 'Done' };
  const cells = {
    'D1': [{ ...MET['sound and mergeable'], history: 'answered' }, merged],
    'D2': [{ ...MET['sound and conflicting'], history: 'answered' }, { makers: 1 }],
    'D3, mergeable': [MET['sound and mergeable'], merged],
    'D3, conflicting': [MET['sound and conflicting'], { makers: 1 }],
    'D1, a judge owed': [{ ...MET['a judge owed'], history: 'answered' }, { column: 'Review' }],
    'D1, a revision ruling': [{ ...MET['a revision ruling'], history: 'answered' }, { column: 'Review' }],
    'D1, coverage insufficient': [{ ...MET['coverage insufficient'], history: 'answered' }, { comments: 1, pullComments: 2 }],
  };
  for (const [cell, [given, ordinary]] of Object.entries(cells)) {
    await t.test(cell, async (t) => {
      const world = lineWorld(t, { ...given, column: 'Owner' });
      const before = await shown(world);
      let unread = true;
      answering(world, (args, forge) => (unread && args.some((arg) => arg.includes('timelineItems(')) ? failedRead('gh: HTTP 502 on the timeline') : forge()));

      const answer = await world.start();

      assert.match(answer.text, /refuse\s+#10 .*issue #10's timeline.*HTTP 502 on the timeline/, cell);
      assert.deepEqual(world.requests, [], cell);
      assert.deepEqual(await shown(world), before, cell);

      unread = false;
      await nextRun(world);

      const after = await shown(world);
      for (const [fact, value] of Object.entries(ordinary)) assert.equal(after[fact], value, `${cell}: ${fact}: ${JSON.stringify(after)}`);
    });
  }
});

/** Whether `args`, a `gh` request, acts on a card or its pull request: a move, a label's addition, a comment or a merge. */
const acting = (args) => writeOf(args) !== undefined || (args.includes('PUT') && args.some((arg) => arg.endsWith('/merge'))) || (args.includes('POST') && args.some((arg) => arg.endsWith('/comments')));

/** The answers `world`'s record holds as first read, one array for each record. */
const firstRead = (world) => world.events().filter(({ card, event, dispatch }) => card === 10 && event === 'escalation.answers' && dispatch === null).map(({ answers }) => answers);

/** An owner's card the owner answered once, by what its judges ruled and its pull request's mergeability, and by what else decides its next action. */
const ANSWERED_ROWS = {
  ...Object.fromEntries(Object.entries({ sound: [['reviewer', 'sound']], owed: [], revision: [['reviewer', 'revision']], insufficient: [['reviewer', 'insufficient']] })
    .flatMap(([ruled, rulings]) => ['MERGEABLE', 'CONFLICTING', 'UNKNOWN'].map((mergeable) => [`${ruled}, ${mergeable}`, { rulings, mergeable }]))),
  'the owner a judge and its marker absent': { judges: ['reviewer', 'owner'], rulings: [['reviewer', 'sound']] },
  'a critical ruling before the answer': { rulings: [['reviewer', 'critical']] },
  'a hand label': { rulings: [['reviewer', 'revision']], hand: true },
  'a later escalation whose label never landed': { rulings: [['reviewer', 'sound']], issue: { ...issueOf(10, [{ ...ANSWERED, after: [by('rigger-bot', escalationText(10, 'ambiguous', 'And which shade?'))] }]) } },
};

// proves R-ESCALATE-34
test('an owner\'s card whose timeline shows an answer has it recorded once, from one read, before anything is done with the card, whatever is done', async (t) => {
  for (const [row, given] of Object.entries(ANSWERED_ROWS)) {
    await t.test(row, async (t) => {
      const world = lineWorld(t, { history: 'answered', ...given, column: 'Owner' });
      let reads = 0;
      let held;
      answering(world, (args, forge) => {
        const again = args.some((arg) => arg.includes('timelineItems(')) && (reads += 1) > 1;
        if (again || acting(args)) held ??= firstRead(world);
        return forge();
      });

      await world.start();

      assert.ok(reads > 0, `${row}: the timeline is read`);
      assert.deepEqual(held ?? firstRead(world), [[1]], `${row}: recorded before the first write and before any second read, or by the end where there is neither`);

      await nextRun(world);

      assert.deepEqual(firstRead(world), [[1]], `${row}: recorded once`);
    });
  }
});

// proves R-ESCALATE-11
test('a facts call handed no sink, as `rigger plan` makes it, answers an answered owner\'s card as one that records', async () => {
  const head = 'a'.repeat(40);
  const settings = settingsFor(['reviewer']);
  const decide = (each) => nextAction(each, settings.kinds, undefined, { roles: settings.roles, sink: { emitter: () => ({ emit: () => {} }) } });
  const reads = () => createFakeRepository({ issues: [issueOf(10, [ANSWERED])], permissions: PERMISSIONS, pullRequests: [{ number: 101, head: 'rigger-10', sha: head, mergeable: 'mergeable', comments: [markerComment({ card: 10, pull: 101, head, body: ADMITTED, items: ['met'] })] }] }).operations;
  const card = boardCard(10, 'Owner', { labels: ['type:change'] });

  const next = (await factsCall({ config: settings, reads: reads(), decide, answers: { record: () => [] } })([card]))(card);

  assert.deepEqual([next.action, next.pull], ['merge', 101], JSON.stringify(next));
});

/** Has `world`'s board show its items without the escalation label, as a board behind its issues does. */
function boardBehind(world) {
  answering(world, async (args, forge) => {
    const answer = await forge();
    if (!args.some((arg) => arg.includes('fieldValues('))) return answer;
    const label = JSON.stringify({ name: ESCALATED });
    return { ...answer, stdout: answer.stdout.replaceAll(`,${label}`, '') };
  });
}

// proves R-ESCALATE-9
test('row P9: an owner\'s card whose issue carries the escalation label the board does not show yet is left alone', async (t) => {
  const issue = { ...issueOf(10, []), comments: [by('rigger-bot', escalationText(10, ANSWERED.category, ANSWERED.reason))], opened: ['type:change'], labels: ['type:change', ESCALATED], events: [{ kind: 'labeled', label: ESCALATED, after: 1 }] };
  const world = lineWorld(t, { ...MET['sound and mergeable'], column: 'Owner', issue });
  boardBehind(world);
  const before = await shown(world);

  const answer = await world.start();

  assert.deepEqual(await shown(world), before);
  assert.deepEqual(world.requests, []);
  assert.doesNotMatch(answer.text, /(refuse|escalate)\S*\s+#10 /);
});

// proves R-ESCALATE-9, R-ESCALATE-11
test('row P10: an owner\'s card a person labelled before Rigger\'s comment and unlabelled after it is merged', async (t) => {
  const issue = {
    ...issueOf(10, []), comments: [by('rigger-bot', escalationText(10, ANSWERED.category, ANSWERED.reason))],
    events: [{ kind: 'labeled', label: ESCALATED, actor: 'williacj', after: 0 }, { kind: 'unlabeled', label: ESCALATED, actor: 'williacj', after: 1 }],
  };
  const world = lineWorld(t, { ...MET['sound and mergeable'], column: 'Owner', issue });

  await world.start();

  assert.equal(pullOn(world, 101).merged, true);
  assert.deepEqual(world.requests, []);
});
