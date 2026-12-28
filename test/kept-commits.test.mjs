// ABOUTME: Runs `rigger once` and `rigger run` over a card whose makers stop with commits they never
// pushed: what Rigger keeps and prints, which later maker is told of it, and what every maker is told
// of its time limit. Git is real, and the forge and the agents are the shared doubles.
import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';

import { ANSWERED, answerLater, answeredWorld, dispatchId, failedRead, issueOf, pushLine, recordBefore, ruleAs, ruling } from './answered-escalation-world.mjs';
import { filesOn, inLine, restartCommands, runNamed } from './answered-escalation-world.mjs';
import { gitIn, removeWorktreeAt, worktreeAt } from './git-repository.mjs';
import { cloneInto } from './git-repository.mjs';
import { minimalConfig } from './optional-config.mjs';
import { optionalRun, optionalUntil, optionalWorld } from './optional-config-world.mjs';
import { namesIn, removeClosers } from './admission-world.mjs';
import { card as boardCard } from './verb-consumer.mjs';
import { recordPath } from '../src/execution/groups.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { GIT_TIMEOUT } from '../src/substrate/worktrees.mjs';
import { columnChanges } from '../src/workflow/transitions.mjs';

const UNTOLD = /never pushed|refs\/rigger\/kept/;

/** The words `R-WORK-83`'s card gives a maker told of the set at `ref`, whose workspace starts at `start`. */
const words = (ref, start) => `An earlier attempt at this card left commits that were never pushed, at \`${ref}\`. They are unfinished, and no judge has ruled on them. Read them with \`git log -p ${start}..${ref}\`. Reuse only what meets the acceptance, and leave the rest.`;

/** Commits `count` files named for `name` in the checkout at `cwd`, and answers the last commit. */
function commits(cwd, name, count = 1) {
  for (let at = 1; at <= count; at += 1) {
    writeFileSync(join(cwd, `${name}-${at}`), `${name}\n`);
    gitIn(cwd, 'add', `${name}-${at}`);
    gitIn(cwd, 'commit', '-qm', `${name} ${at}`);
  }
  return gitIn(cwd, 'rev-parse', 'HEAD').trim();
}

/** Each ref Rigger keeps in `repository`, as git lists them. */
const keptIn = (repository) => gitIn(repository, 'for-each-ref', '--format=%(refname)', 'refs/rigger/kept').split('\n').filter((ref) => ref !== '');
const keptAt = (tip, card = 10) => `refs/rigger/kept/rigger-${card}/${tip}`;

/**
 * A `once` world over card 10, whose issue holds no escalation, its nth maker acting as `makers[n]`
 * says before it exits 1, or as `plan` has it exit. `tips` holds what each act answered.
 */
function stopping(t, makers, { plan = { engineer: { exit: 1 } }, ...given } = {}) {
  const tips = [];
  let ran = 0;
  const world = answeredWorld(t, {
    issue: issueOf(10, []), plan, ...given,
    beforeAgent: async (request, built) => {
      if (!/as the maker for card/.test(request.input)) return;
      const act = makers[ran];
      ran += 1;
      if (act !== undefined) tips.push(await act(request.cwd, built));
    },
  });
  return Object.assign(world, { tips });
}

// The break: every maker is told of whatever was kept, so one misled maker misleads the next.
// proves R-WORK-82, R-WORK-83
test('of five makers in a row that each leave commits, the second and fourth are told of the set before them and the first, third and fifth of none', async (t) => {
  const world = stopping(t, [1, 2, 3, 4, 5].map((n) => (cwd) => commits(cwd, `maker-${n}`)));
  for (let at = 0; at < 5; at += 1) await world.start();
  const makers = world.makers();
  assert.equal(makers.length, 5, world.answer().text);
  for (const at of [0, 2, 4]) assert.doesNotMatch(makers[at].input, UNTOLD, `maker ${at + 1}`);
  for (const at of [1, 3]) {
    assert.ok(makers[at].input.includes(words(keptAt(world.tips[at - 1]), makers[at].head)), `maker ${at + 1}: ${makers[at].input}`);
    assert.deepEqual(makers[at].input.match(/refs\/rigger\/kept\/\S+?(?=`)/g), Array(2).fill(keptAt(world.tips[at - 1])), `maker ${at + 1} is told of that set alone`);
  }
});

/** The reviewer's sound marker or, given `verdict`, that one, on pull request 101 of `world`'s card at `head`. */
const ruledAt = (world, head, verdict = 'needs revision') => [ruling(world, { head, verdict })];

/** Seeds pull request 101 of `world`'s card at `head`, which the reviewer sent back, as the forge holds it, in place of what it held. */
function returnedAt(world, head) {
  world.seed({ issues: [issueOf(10, [])], pullRequests: [{ number: 101, head: world.line, sha: head, base: 'main', diff: '', comments: ruledAt(world, head) }] });
}

/** The branch `name` of `world`'s forge moved, as from another checkout, to a new commit on `parent`, which is answered. */
function forgeMoved(world, name, parent) {
  const sha = gitIn(world.origin, '-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', 'commit-tree', 'main^{tree}', '-p', parent, '-m', `${name} moved`).trim();
  gitIn(world.origin, 'update-ref', `refs/heads/${name}`, sha);
  return sha;
}

/**
 * Runs `once` with the forge failing every read from the moment the card's workspace is made, so the
 * commits are kept and recorded, and no maker is dispatched for them.
 */
async function stoppedBeforeItsMaker(world) {
  const forge = world.store.answer;
  const before = world.events().length;
  const makers = world.makers().length;
  const made = () => world.events().slice(before).some(({ event }) => event === 'workspace.made');
  world.store.answer = (args, context) => (made() ? failedRead('the forge is down') : forge.call(world.store, args, context));
  await world.start();
  world.store.answer = forge;
  assert.ok(made(), `the workspace was made: ${world.answer().text}`);
  assert.equal(world.makers().length, makers, 'and no maker ran in it');
}

/** `world`'s board as a person sets it: each card in the column `columns` gives it. */
function boardSet(world, columns) {
  const state = world.state();
  state.writes = [];
  for (const item of state.model.items) item.column = columns[item.number];
  writeFileSync(world.statePath, JSON.stringify(state));
}

/** Asserts what `world`'s newest maker is told: of the set at `tip` alone, or, with none, of no set. */
function told(world, tip, what) {
  const { input, head } = world.makers().at(-1);
  if (tip === undefined) assert.doesNotMatch(input, UNTOLD, what);
  else {
    assert.ok(input.includes(`${words(keptAt(tip), head)}\n`), `${what}: ${input}`);
    assert.deepEqual([...new Set(input.match(/refs\/rigger\/kept\/[^`\s]+/g))], [keptAt(tip)], what);
  }
}

/** Runs `once` in `world`, whose nth maker this is to be. */
async function runs(world, nth, what) {
  await world.start();
  assert.equal(world.makers().length, nth, `${what}: maker ${nth} ran: ${world.answer().text}`);
}

const leaves = (name) => (cwd) => commits(cwd, name);

// The break: the set is named by its age alone, so a maker is sent to work its start already holds, does not share, or that is gone.
// proves R-WORK-83
test('which maker is told of a set, in each row R-WORK-83 gives for a card a person or a maker left commits on', async (t) => {
  const branch = (world) => gitIn(world.consumer, 'rev-parse', 'refs/heads/rigger-10').trim();
  const rows = {
    'T1, a fresh start that main has left behind': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      const start = forgeMoved(world, 'main', 'main');
      await runs(world, 2, 'second');
      assert.equal(world.makers()[1].head, start);
      return [world, world.tips[0]];
    },
    'T2, a continued start on an open pull request': async () => {
      const world = stopping(t, [leaves('one')], { column: 'Coding' });
      returnedAt(world, pushLine(world));
      await runs(world, 1, 'first');
      await runs(world, 2, 'second');
      assert.match(world.makers()[1].input, /This is a continuing attempt on its open pull request #101/);
      return [world, world.tips[0]];
    },
    'T2, a continued start with no open pull request': async () => {
      const world = stopping(t, [leaves('one')], { issue: issueOf(10, [ANSWERED]) });
      pushLine(world);
      await runs(world, 1, 'first');
      answerLater(world, ANSWERED);
      await runs(world, 2, 'second');
      assert.match(world.makers()[1].input, /continue the card's work from it/);
      return [world, world.tips[0]];
    },
    'T3, the workspace made again, a step having failed in the one before': async () => {
      const settings = minimalConfig();
      settings.kinds.change.provisioning = ['prepare'];
      const world = stopping(t, [leaves('one')], { settings: { ...settings, provisioning: { prepare: { run: 'true', required: true } } } });
      await runs(world, 1, 'first');
      const before = world.events().length;
      await spawningBy(world, missingOnce(), '/bin/sh');
      const since = world.events().slice(before);
      assert.equal(since.filter(({ event, dispatch }) => event === 'workspace.made' && dispatch == null).length, 2, 'made twice');
      assert.equal(since.filter(({ event }) => event === 'workspace.kept').length, 1, 'and the set kept at the first');
      assert.equal(world.makers().length, 2, world.answer().text);
      return [world, world.tips[0]];
    },
    'T3, Rigger restarted': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      await stoppedBeforeItsMaker(world);
      await runs(world, 2, 'second');
      return [world, world.tips[0]];
    },
    'T4, two sets since the last maker ran': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      const newer = commits(join(world.workspaceRoot, 'rigger-10'), 'a person\'s');
      await runs(world, 2, 'second');
      assert.deepEqual(keptIn(world.consumer).sort(), [keptAt(world.tips[0]), keptAt(newer)].sort());
      return [world, newer];
    },
    'T5, the maker before had a set it was not told of': async () => {
      const world = stopping(t, [leaves('one'), leaves('two')], { column: 'Coding' });
      returnedAt(world, pushLine(world));
      await runs(world, 1, 'first');
      const amended = forgeMoved(world, 'rigger-10', 'main');
      returnedAt(world, amended);
      await runs(world, 2, 'second');
      told(world, undefined, 'T8 first');
      await runs(world, 3, 'third');
      assert.ok(keptIn(world.consumer).includes(keptAt(world.tips[1])), 'the premise: the second maker left a set');
      return [world, undefined];
    },
    'T6, the last maker was told of it and left none': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await runs(world, 2, 'second');
      told(world, world.tips[0], 'the premise');
      await runs(world, 3, 'third');
      return [world, undefined];
    },
    'T7, since pushed to the pull request': async () => {
      const world = stopping(t, [leaves('one')], { column: 'Coding' });
      returnedAt(world, pushLine(world));
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      gitIn(world.consumer, 'push', '-q', 'origin', `${world.tips[0]}:refs/heads/rigger-10`);
      returnedAt(world, world.tips[0]);
      await runs(world, 2, 'second');
      assert.equal(world.makers()[1].head, world.tips[0]);
      return [world, undefined];
    },
    'T7, since held by main': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      gitIn(world.consumer, 'push', '-q', 'origin', `${world.tips[0]}:refs/heads/main`);
      await runs(world, 2, 'second');
      return [world, undefined];
    },
    'T8, the line of work amended': async () => {
      const world = stopping(t, [leaves('one')], { column: 'Coding' });
      returnedAt(world, pushLine(world));
      await runs(world, 1, 'first');
      const amended = forgeMoved(world, 'rigger-10', 'main');
      returnedAt(world, amended);
      await runs(world, 2, 'second');
      assert.equal(world.makers()[1].head, amended);
      assert.deepEqual(keptIn(world.consumer), [keptAt(world.tips[0])]);
      return [world, undefined];
    },
    'T8, the line of work rebased': async () => {
      const world = stopping(t, [leaves('one')], { column: 'Coding' });
      returnedAt(world, pushLine(world));
      await runs(world, 1, 'first');
      const rebased = forgeMoved(world, 'rigger-10', forgeMoved(world, 'main', 'main'));
      returnedAt(world, rebased);
      await runs(world, 2, 'second');
      assert.equal(world.makers()[1].head, rebased);
      assert.deepEqual(keptIn(world.consumer), [keptAt(world.tips[0])]);
      return [world, undefined];
    },
    'T9, a person\'s commits and no maker before': async () => {
      const world = stopping(t, []);
      const tip = commits(worktreeAt(world.consumer, join(world.directory, 'theirs'), 'rigger-10'), 'theirs');
      removeWorktreeAt(world.consumer, join(world.directory, 'theirs'));
      assert.equal(branch(world), tip);
      await runs(world, 1, 'first');
      assert.deepEqual(keptIn(world.consumer), [keptAt(tip)]);
      return [world, undefined];
    },
    'T10, removed by a person': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      gitIn(world.consumer, 'update-ref', '-d', keptAt(world.tips[0]));
      await runs(world, 2, 'second');
      return [world, undefined];
    },
    ...Object.fromEntries(['refs/heads', 'REFS/HEADS'].map((within) => [`T10, removed by a person with the card's branch, beside a branch ${within}/rigger-10`, async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      gitIn(world.consumer, 'update-ref', '-d', keptAt(world.tips[0]));
      removeWorktreeAt(world.consumer, join(world.workspaceRoot, 'rigger-10'));
      gitIn(world.consumer, 'branch', '-D', 'rigger-10');
      commits(worktreeAt(world.consumer, join(world.directory, 'theirs'), `${within}/rigger-10`), 'theirs');
      await runs(world, 2, 'second');
      assert.deepEqual(keptIn(world.consumer), []);
      return [world, undefined];
    }])),
    'T10, removed by a person, with an older set kept since the last maker ran': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      const newer = commits(join(world.workspaceRoot, 'rigger-10'), 'a person\'s');
      await stoppedBeforeItsMaker(world);
      gitIn(world.consumer, 'update-ref', '-d', keptAt(newer));
      await runs(world, 2, 'second');
      assert.deepEqual(keptIn(world.consumer), [keptAt(world.tips[0])]);
      return [world, undefined];
    },
    'T11, Rigger killed with a maker\'s start recorded': async () => {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      await stoppedBeforeItsMaker(world);
      recordBefore(world, [
        { layer: 'L3', dispatch: dispatchId(1), event: 'dispatch', role: 'engineer', tier: 'standard', attempt: 1 },
        { layer: 'L1', dispatch: dispatchId(1), event: 'dispatch.start', command: 'claude', timeout: 1 },
      ]);
      await runs(world, 2, 'second');
      return [world, undefined];
    },
  };
  for (const [name, row] of Object.entries(rows)) {
    await t.test(name, async () => { const [world, tip] = await row(); told(world, tip, name); });
  }
});

// The break: following one of the two instructions undoes the other, so the earlier files come back, or commits of either are lost.
// proves R-WORK-83, R-WORK-84
test('a maker told both to start again over an earlier line and of a kept set can follow both, and loses the commits of neither', async (t) => {
  const before = {
    'a maker that went on from the earlier line': () => {},
    'a maker that itself started again, and stopped before its push': ({ cwd, input }, world) => {
      for (const command of restartCommands({ input }, world).slice(0, 2)) runNamed({ cwd }, command);
    },
  };
  for (const [name, start] of Object.entries(before)) {
    await t.test(`the set left by ${name}`, async (t) => {
      const restarting = name !== Object.keys(before)[0];
      let tip;
      const world = answeredWorld(t, { plan: { engineer: { exit: 1 } }, beforeAgent: (request, world) => {
        const { cwd, input } = request;
        if (world.makers().length === 1) {
          start(request, world);
          commits(cwd, 'unfit');
          tip = commits(cwd, 'useful');
          return;
        }
        const [fetch, merge, push] = restartCommands(request, world);
        const read = /`git log (-p [0-9a-f]{40}\.\.refs\/rigger\/kept\/[^`\s]+)`/.exec(input);
        assert.ok(read, input);
        assert.ok(input.indexOf(merge) < read.index, 'it is told to put the earlier commits beneath its work before it is told of the set');
        runNamed(request, fetch);
        runNamed(request, merge);
        const shown = gitIn(cwd, 'log', ...read[1].split(' '));
        for (const file of ['unfit-1', 'useful-1']) assert.ok(shown.includes(`+++ b/${file}`), `the log shows ${file}`);
        // It writes again what meets the acceptance, and leaves the rest.
        writeFileSync(join(cwd, 'useful-1'), 'useful\n');
        gitIn(cwd, 'add', 'useful-1');
        gitIn(cwd, 'commit', '-qm', 'The work, from the beginning.');
        runNamed(request, push);
      } });
      const other = cloneInto(world.origin, join(world.directory, 'earlier'));
      world.earlier = commits(other, 'abandoned');
      gitIn(other, 'push', '-q', 'origin', `HEAD:refs/heads/${world.line}`);
      const closed = { pullRequests: [{ number: 101, head: world.line, sha: world.earlier, base: 'main', diff: '', comments: [], closed: true }] };
      if (restarting) world.seed(closed);
      await runs(world, 1, 'first');
      assert.deepEqual(world.fixtureErrors, [], world.answer().text);
      world.seed(closed);
      answerLater(world, ANSWERED);
      boardSet(world, { 10: 'Ready' });

      await runs(world, 2, 'second');

      assert.deepEqual(world.fixtureErrors, [], world.answer().text);
      told(world, tip, 'the maker starting again');
      assert.ok(inLine(world, world.earlier), 'the pushed line holds the earlier commit');
      assert.deepEqual(filesOn(world, world.line), { ...filesOn(world, 'main'), 'useful-1': 'useful\n' }, 'and the files of the main line and the new work alone');
      assert.deepEqual(keptIn(world.consumer), [keptAt(tip)], 'the set is still kept');
      assert.deepEqual(keptIn(world.origin), [], 'and never reached the forge');
    });
  }
});

/** Runs `once` in `world` with each start of `program` made by `spawn`, which is handed the world's own start of it and its arguments. */
async function spawningBy(world, spawn, program = 'claude') {
  const running = world.start();
  const installed = realHost.spawn;
  // `start` puts back what it replaced once the verb ends.
  Object.defineProperty(realHost, 'spawn', { configurable: true, value: (command, ...rest) => (command === program ? spawn(() => installed(command, ...rest), rest[0]) : installed(command, ...rest)) });
  return running;
}

/** A spawn for `spawningBy` that finds its program missing at its first start, as an uninstalled one answers, so that command never starts. */
function missingOnce() {
  let missed = false;
  return (start) => {
    if (missed) return start();
    missed = true;
    throw Object.assign(new Error('the program is missing'), { code: 'ENOENT' });
  };
}

/** Runs `once` in `world`, whose maker commits `one` and works on until its time limit passes on the world's clock, when L0's kill ends it. */
async function outOfTime(world) {
  let child;
  world.acts = async (cwd) => {
    world.tips.push(commits(cwd, 'one'));
    await optionalUntil(() => world.clock.pending() > 0);
    await world.clock.advance(world.clock.now() + 14_400_000);
    child.signalCode = 'SIGKILL';
    child.emit('exit', null, 'SIGKILL');
    child.stdout.end();
    child.stderr.end();
    return new Promise(() => {});
  };
  await spawningBy(world, (start) => { child = start(); return child; });
}

// The break: a maker that never started uses the telling up, or one that may have run does not.
// proves R-WORK-83
test('a set keeps its turn where a maker is refused before its command starts and the record says so, and loses it to a start that signs of an earlier dispatch\'s process stopped', async (t) => {
  const world = stopping(t, [leaves('one')]);
  await runs(world, 1, 'first');
  await spawningBy(world, missingOnce());
  const refused = world.events().filter(({ event }) => event === 'maker.failed');
  assert.equal(refused.length, 1, 'one maker was refused');
  assert.ok(world.events().some(({ event, dispatch }) => event === 'dispatch.start' && dispatch === refused[0].dispatch), 'though its start was recorded');
  assert.equal(world.makers().length, 2, 'and the next maker ran');
  told(world, world.tips[0], 'after a maker refused before its command started');

  const stopped = stopping(t, [leaves('one')]);
  await runs(stopped, 1, 'first');
  const record = recordPath(join(stopped.consumer, '.rigger'));
  const forge = stopped.store.answer;
  const before = stopped.events().length;
  stopped.store.answer = (args, context) => {
    if (stopped.events().slice(before).some(({ event }) => event === 'workspace.made')) {
      writeFileSync(record, JSON.stringify([{ group: 900_000_900, started: 1, dispatch: dispatchId(9), card: 10, settled: true, unread: [{ kind: 'dispatch', reason: 'its processes could not be read' }] }]));
    }
    return forge.call(stopped.store, args, context);
  };
  await stopped.start().catch(() => {});
  stopped.store.answer = forge;
  assert.equal(stopped.makers().length, 1, 'the signs stopped the second maker\'s start');
  const since = stopped.events().slice(before);
  assert.equal(since.filter(({ event }) => event === 'dispatch.start').length, 1, JSON.stringify(since));
  assert.deepEqual(since.filter(({ event }) => event === 'maker.failed'), []);
  writeFileSync(record, '[]');
  await runs(stopped, 2, 'second');
  told(stopped, undefined, 'after a start that signs stopped');
});

const LIMITED = `${JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: 1798236000 } })}\n`;

// The break: a maker's work is lost to one kind of stop and kept for the others.
// proves R-WORK-82, R-WORK-83
test('a maker\'s commits are kept, and the next maker is told of them, however that maker ended', async (t) => {
  const ended = (world) => world.events().findLast(({ layer, event }) => layer === 'L1' && event === 'dispatch.end');
  const state = (world) => join(world.consumer, '.rigger');
  const endings = {
    'out of time': { first: outOfTime, acts: [(cwd, world) => world.acts(cwd)],
      shown: (world) => assert.equal(world.events().filter(({ event }) => event === 'dispatch.timeout').length, 1) },
    'at a usage limit': { plan: { engineer: { exit: 1, print: LIMITED } },
      shown: (world) => { assert.match(namesIn(state(world)).join(), /^hold-/); removeClosers(state(world)); } },
    'exited non-zero': { shown: (world) => assert.equal(ended(world).exit, 1) },
    'exited 0 without pushing': { plan: { engineer: { exit: 0 } },
      shown: (world) => {
        assert.equal(ended(world).exit, 0);
        answerLater(world, ANSWERED);
        // The owner takes the escalation label off.
        const forge = world.state();
        for (const held of [forge.repository.issues[0], forge.model.items[0]]) held.labels = ['type:change'];
        writeFileSync(world.statePath, JSON.stringify(forge));
        boardSet(world, { 10: 'Ready' });
      } },
    'Rigger killed while it ran': { shown: (world) => {
      // What a kill leaves: the maker's workspace, and a record that ends at its start.
      const lines = readFileSync(join(state(world), 'events.jsonl'), 'utf8').split('\n');
      const at = lines.findLastIndex((line) => line.includes('"event":"dispatch.start"'));
      writeFileSync(join(state(world), 'events.jsonl'), `${lines.slice(0, at + 1).join('\n')}\n`);
      assert.equal(ended(world), undefined);
    } },
  };
  for (const [name, { plan, first = (world) => world.start(), acts = [leaves('one')], shown }] of Object.entries(endings)) {
    const world = stopping(t, acts, plan === undefined ? {} : { plan });
    await first(world);
    assert.equal(world.makers().length, 1, name);
    shown(world);
    await runs(world, 2, name);
    assert.deepEqual(keptIn(world.consumer), [keptAt(world.tips[0])], name);
    told(world, world.tips[0], name);
  }
});

// The break: a judge or an escalation role takes the set's turn, or is told of it.
// proves R-WORK-83
test('a judge that ran since a set was recorded is told of no set, and leaves the next maker told of it', async (t) => {
  let world;
  world = answeredWorld(t, {
    issue: issueOf(10, []), column: 'Coding', plan: { engineer: { exit: 1 } },
    beforeAgent: (request) => {
      if (world.makers().length === 1 && world.tip === undefined) world.tip = commits(request.cwd, 'one');
      else if (request.input !== undefined && !/as the maker for card/.test(request.input)) ruleAs(world, request, 'needs revision');
    },
  });
  const head = pushLine(world);
  returnedAt(world, head);
  await runs(world, 1, 'first');
  await stoppedBeforeItsMaker(world);
  const kept = world.events().findLastIndex(({ event }) => event === 'workspace.kept');
  // The owner's edit takes the ruling away and puts the card back in review, so a judge rules at the same head.
  const state = world.state();
  state.repository.pullRequests[0].comments = [];
  state.writes = [];
  state.model.items[0].column = 'Review';
  writeFileSync(world.statePath, JSON.stringify(state));

  while (world.makers().length < 2 && world.requests.length < 4) await world.start();

  const judges = world.requests.filter(({ role }) => role === 'judge');
  assert.equal(judges.length, 1, 'one judge ran between');
  assert.doesNotMatch(judges[0].input, UNTOLD);
  assert.ok(world.events().slice(kept).some(({ event, role }) => event === 'dispatch' && role === 'reviewer'), 'after the set was recorded');
  assert.equal(world.makers().length, 2, world.answer().text);
  told(world, world.tip, 'after the judge');
});

// The break: the role an escalation went to counts as a maker of the card.
// proves R-WORK-83
test('an escalation role that ran since a set was recorded leaves the next maker told of it', async (t) => {
  const world = stopping(t, [leaves('one')]);
  await runs(world, 1, 'first');
  await stoppedBeforeItsMaker(world);
  recordBefore(world, [
    { layer: 'L3', dispatch: dispatchId(2), event: 'dispatch', role: 'pm', tier: 'standard' },
    { layer: 'L1', dispatch: dispatchId(2), event: 'dispatch.start', command: 'claude', timeout: 1 },
    { layer: 'L1', dispatch: dispatchId(2), event: 'dispatch.end', exit: 0 },
  ]);
  await runs(world, 2, 'second');
  told(world, world.tips[0], 'after the role');
});

/** The lines `world`'s verb printed that name a kept set. */
const printed = (world) => [...world.written, world.answer()?.text ?? ''].join('\n').split('\n').filter((line) => /never pushed/.test(line));

// The break: the owner is never told where the commits are, is told twice, or is told only when the attempt goes on.
// proves R-WORK-82
test('once and run each print one line for each set they keep, naming the verb, the card, how many commits and where, and print it too where the attempt fails after it', async (t) => {
  const main = (world) => gitIn(world.origin, 'rev-parse', 'main').trim();
  for (const [verb, start] of [['once', (world) => world.start()], ['run', (world) => world.start(optionalRun, { stopAtDrain: true })]]) {
    for (const [count, said] of [[1, '1 commit'], [3, '3 commits']]) {
      const world = stopping(t, [(cwd) => commits(cwd, 'one', count)]);
      await runs(world, 1, 'first');
      assert.deepEqual(printed(world), []);
      world.written.length = 0;
      await start(world);
      const ref = keptAt(world.tips[0]);
      assert.deepEqual(printed(world), [`rigger ${verb}: card #10: kept ${said} never pushed, at ${ref}`], verb);
      assert.deepEqual(world.events().filter(({ event }) => event === 'workspace.kept').map(({ layer, card, ref: at, count: held, start: from }) => ({ layer, card, ref: at, count: held, start: from })),
        [{ layer: 'L1', card: 10, ref, count, start: main(world) }], verb);
    }
  }
  // A clock keeps the run up, so it writes once its cards have settled and answers again as it is stopped.
  const both = optionalWorld(t, 'minimal', {
    settings: { ...minimalConfig(), clock: { poll: 1000, triggers: { report: { interval: 60000, anchor: '2099-01-01T00:00Z', catchUp: 'skip', job: 'report' } } } },
    items: [10, 11].map((number) => boardCard(number, 'Ready')), plan: { 10: { engineer: { exit: 1 } }, 11: { engineer: { exit: 1 } } },
    beforeAgent: (request) => { commits(request.cwd, `work-${both.starts.length}`); },
  });
  for (const number of [10, 11]) { boardSet(both, { 10: 'Backlog', 11: 'Backlog', [number]: 'Coding' }); await both.start(); }
  boardSet(both, { 10: 'Coding', 11: 'Coding' });
  both.written.length = 0;
  both.start(optionalRun);
  await optionalUntil(() => both.written.length > 0);
  await both.stop();
  assert.deepEqual(printed(both).map((line) => /card #\d+/.exec(line)[0]).sort(), ['card #10', 'card #11'], 'a run says each set once, and not again as it is stopped');

  const world = stopping(t, [leaves('one')]);
  await runs(world, 1, 'first');
  world.written.length = 0;
  await stoppedBeforeItsMaker(world);
  assert.deepEqual([...new Set(printed(world))], [`rigger once: card #10: kept 1 commit never pushed, at ${keptAt(world.tips[0])}`], 'the attempt failed after the keep');
});

/** How L0 records each way git can be ended before it answers, by what comes before the signal that ends it. */
const ENDINGS = {
  'a signal': { outcome: 'failed', before: async () => {} },
  'its time limit': { outcome: 'timed-out', before: (world) => world.clock.advance(world.clock.now() + GIT_TIMEOUT) },
};

/** Runs `once` in `world`, each git call that did its work and that `which` picks ended as `ENDINGS` has `how`, before it answers. */
const endingGit = (world, how, which) => spawningBy(world, (start, args) => {
  const child = start();
  const emit = child.emit.bind(child);
  child.emit = (event, ...given) => {
    if (event !== 'exit' || given[0] !== 0 || !which(args)) return emit(event, ...given);
    ENDINGS[how].before(world).then(() => emit('exit', null, 'SIGKILL'));
    return true;
  };
  return child;
}, 'git');

/** Every call that appends a line `named` picks to the record refused, as a full disk refuses it, while `during` runs. */
async function refusingToRecord(named, during) {
  const append = fs.appendFileSync;
  let refused = 0;
  fs.appendFileSync = (path, data, ...rest) => {
    if (/^\{"ts"/.test(String(data)) && named(JSON.parse(data))) { refused += 1; throw new Error('the disk refuses the record'); }
    return append(path, data, ...rest);
  };
  syncBuiltinESMExports();
  try { await during(); } finally { fs.appendFileSync = append; syncBuiltinESMExports(); }
  return refused;
}

// The break: a maker runs over work Rigger never recorded, or the set is never told of.
// proves R-WORK-82, R-WORK-83, R-RECORD-9
test('where the record refuses a set, no maker runs, the refusal is reported and the earlier workspace stands, and the next attempt prints and records that set and tells the maker', async (t) => {
  const refusals = {
    'the set\'s own record': ({ event }) => event === 'workspace.kept',
    'the record of the git call that wrote it': ({ event, operation, outcome }) => event === 'call.end' && operation === 'update-ref' && outcome === 'ok',
  };
  for (const [what, named] of Object.entries(refusals)) {
    const world = stopping(t, [(cwd) => { const tip = commits(cwd, 'one'); writeFileSync(join(cwd, 'loose'), 'never added\n'); return tip; }]);
    await runs(world, 1, 'first');
    const path = join(world.workspaceRoot, 'rigger-10');
    world.written.length = 0;

    assert.ok(await refusingToRecord(named, () => world.start().catch(() => {})) > 0, `the sink refused ${what}`);

    assert.equal(world.makers().length, 1, 'no maker ran');
    const said = world.failure()?.message ?? world.answer().text;
    assert.match(said, /the disk refuses the record/);
    if (world.failure() === undefined) assert.notEqual(world.answer().code, 0, said);
    assert.equal(readFileSync(join(path, 'loose'), 'utf8'), 'never added\n');
    assert.equal(gitIn(world.consumer, 'rev-parse', 'refs/heads/rigger-10').trim(), world.tips[0]);
    assert.deepEqual(world.events().filter(({ event }) => event === 'workspace.kept'), []);

    const line = `rigger once: card #10: kept 1 commit never pushed, at ${keptAt(world.tips[0])}`;
    assert.deepEqual(keptIn(world.consumer), [keptAt(world.tips[0])], what);
    assert.deepEqual(printed(world), [line], `${what}: the refused attempt says where the commits are, once`);
    world.written.length = 0;
    await runs(world, 2, 'second');
    assert.deepEqual(keptIn(world.consumer), [keptAt(world.tips[0])]);
    assert.equal(world.events().filter(({ event }) => event === 'workspace.kept').length, 1);
    assert.deepEqual(printed(world), [line]);
    told(world, world.tips[0], 'the next attempt');
  }
});

// The break: something fails between git's write of the ref and the verb's next text, and nobody learns where the commits are.
// proves R-WORK-82
test('whichever record is refused, or git call does not start or is ended by a signal or its time limit once its work is done, after git has written a kept set and before its maker starts, the verb prints where the set is each time git answers that it wrote it', async (t) => {
  const failing = {
    record: async (world, nth) => {
      let failed;
      await refusingToRecord((line) => nth(() => { failed = `${line.event} ${line.operation ?? ''}`; }), () => world.start().catch(() => {}));
      return failed;
    },
    git: async (world, nth) => {
      let failed;
      await spawningBy(world, (start, args) => {
        if (nth(() => { failed = args.find((arg) => !arg.startsWith('-')); })) throw Object.assign(new Error('git did not start'), { code: 'ENOENT' });
        return start();
      }, 'git').catch(() => {});
      return failed;
    },
    ...Object.fromEntries(Object.keys(ENDINGS).map((how) => [how, async (world, nth) => {
      let failed;
      await endingGit(world, how, (args) => nth(() => { failed = args.find((arg) => !arg.startsWith('-')); })).catch(() => {});
      return failed;
    }])),
  };
  for (const [kind, attempt] of Object.entries(failing)) {
    const failures = [];
    for (let at = 0; ; at += 1) {
      const world = stopping(t, [leaves('one')]);
      await runs(world, 1, 'first');
      world.written.length = 0;
      let met = 0;
      const failed = await attempt(world, (hit) => {
        if (!existsSync(join(world.consumer, '.git', keptAt(world.tips[0]))) || world.makers().length > 1) return false;
        met += 1;
        if (met !== at + 1) return false;
        hit();
        return true;
      });
      if (failed === undefined) break;
      failures.push(failed);
      // An attempt whose git call failed is made once more, and says the set again where git answers again that it wrote it.
      const line = `rigger once: card #10: kept 1 commit never pushed, at ${keptAt(world.tips[0])}`;
      const writes = world.events().filter(({ event, operation, outcome }) => event === 'call.end' && operation === 'update-ref' && outcome === 'ok');
      assert.deepEqual(printed(world), Array(kind === 'record' ? 1 : writes.length).fill(line), `${kind} ${at}, ${failed}`);
    }
    assert.ok(failures.includes({ record: 'workspace.made ', git: 'worktree' }[kind] ?? 'update-ref'), `the premise: ${failures}`);
  }
});

// The break: a maker runs, and the old work goes, though git kept nothing.
// proves R-WORK-82, R-FAIL-8
test('where git refuses to keep the commits, no maker runs, the attempt is answered as a workspace not made that names why, and the branch and the earlier workspace stand', async (t) => {
  const world = stopping(t, [(cwd) => { const tip = commits(cwd, 'one'); writeFileSync(join(cwd, 'loose'), 'never added\n'); return tip; }]);
  await runs(world, 1, 'first');
  gitIn(world.consumer, 'update-ref', 'refs/rigger/kept/rigger-10', 'HEAD');

  await world.start().catch(() => {});

  assert.equal(world.makers().length, 1, 'no maker ran');
  const failed = world.events().filter(({ event }) => event === 'workspace.failed');
  assert.equal(failed.length, 2, 'the attempt was made twice, as a workspace not made is');
  assert.ok(failed.every(({ reason }) => reason.includes(keptAt(world.tips[0]))), JSON.stringify(failed));
  assert.match(namesIn(join(world.consumer, '.rigger')).join(), /^hold-/, 'and the second, the same way, closed admission');
  assert.equal(readFileSync(join(world.workspaceRoot, 'rigger-10', 'loose'), 'utf8'), 'never added\n');
  assert.equal(gitIn(world.consumer, 'rev-parse', 'refs/heads/rigger-10').trim(), world.tips[0]);
  assert.deepEqual(printed(world), []);
});

// The break: the owner is told of commits git never answered it kept, or the next attempt loses or doubles the set.
// proves R-WORK-82, R-WORK-83, R-FAIL-8
test('where git is ended just after it writes the ref and before it answers, the attempt fails as where git refuses, with no line printed, and the next attempt keeps the same ref, prints it and tells the maker', async (t) => {
  for (const [how, { outcome }] of Object.entries(ENDINGS)) {
    const world = stopping(t, [(cwd) => { const tip = commits(cwd, 'one'); writeFileSync(join(cwd, 'loose'), 'never added\n'); return tip; }]);
    await runs(world, 1, 'first');
    const ref = keptAt(world.tips[0]);
    const state = join(world.consumer, '.rigger');
    world.written.length = 0;

    const heldAtEnd = [];
    await endingGit(world, how, (args) => args[0] === 'update-ref' && heldAtEnd.push(...keptIn(world.consumer))).catch(() => {});

    assert.deepEqual(heldAtEnd, [ref, ref], `the premise: ${how} ended git once it had written the ref, at both tries`);
    assert.deepEqual(world.events().filter(({ operation }) => operation === 'update-ref').map((end) => end.outcome), [outcome, outcome], how);
    assert.equal(world.makers().length, 1, `${how}: no maker ran`);
    const failed = world.events().filter(({ event }) => event === 'workspace.failed');
    assert.equal(failed.length, 2, `${how}: the attempt was made twice, as a workspace not made is`);
    for (const said of [...failed.map(({ reason }) => reason), world.answer().text]) assert.ok(said.includes(ref), `${how}: ${said}`);
    assert.equal(readFileSync(join(world.workspaceRoot, 'rigger-10', 'loose'), 'utf8'), 'never added\n', how);
    assert.equal(gitIn(world.consumer, 'rev-parse', 'refs/heads/rigger-10').trim(), world.tips[0], how);
    assert.deepEqual(printed(world), [], how);
    assert.deepEqual(world.events().filter(({ event }) => event === 'workspace.kept'), [], how);

    assert.match(namesIn(state).join(), /^hold-/, how);
    removeClosers(state);
    await runs(world, 2, 'second');
    assert.deepEqual(keptIn(world.consumer), [ref], how);
    assert.deepEqual(printed(world), [`rigger once: card #10: kept 1 commit never pushed, at ${ref}`], how);
    told(world, world.tips[0], how);
  }
});

// The break: a branch git was stopped from finding or reading is taken for one the card has not, so its commits go.
// proves R-WORK-82, R-FAIL-8
test('where git is ended before it answers whether the card\'s branch exists or what it holds, no maker runs, nothing is kept, and the branch and the earlier workspace stand', async (t) => {
  for (const question of ['show-ref', 'rev-parse']) for (const how of Object.keys(ENDINGS)) {
    const world = stopping(t, [(cwd) => { const tip = commits(cwd, 'one'); writeFileSync(join(cwd, 'loose'), 'never added\n'); return tip; }]);
    await runs(world, 1, 'first');
    let asked = 0;

    await endingGit(world, how, (args) => args[0] === question && args.at(-1) === 'refs/heads/rigger-10' && (asked += 1)).catch(() => {});

    assert.equal(asked, 2, `the premise: ${how} ended ${question} at both tries`);
    assert.equal(world.makers().length, 1, `${how}: no maker ran`);
    assert.equal(world.events().filter(({ event }) => event === 'workspace.failed').length, 2, how);
    assert.deepEqual(keptIn(world.consumer), [], how);
    assert.equal(gitIn(world.consumer, 'rev-parse', 'refs/heads/rigger-10').trim(), world.tips[0], how);
    assert.equal(readFileSync(join(world.workspaceRoot, 'rigger-10', 'loose'), 'utf8'), 'never added\n', how);
  }
});

// The break: Rigger pushes what it kept, or takes it away with the card's directories.
// proves R-WORK-82
test('a kept set stays in the repository, and never reaches the forge, once its card\'s next maker pushes and its pull request merges, and once a pull request closes unmerged', async (t) => {
  for (const end of ['merged', 'closed']) {
    const world = stopping(t, [leaves('one'), (cwd) => commits(cwd, 'two')]);
    await runs(world, 1, 'first');
    await runs(world, 2, 'second');
    const second = join(world.workspaceRoot, 'rigger-10');
    gitIn(second, 'push', '-q', 'origin', 'rigger-10');
    assert.equal(gitIn(world.origin, 'rev-parse', 'rigger-10').trim(), world.tips[1]);
    if (end === 'merged') gitIn(second, 'push', '-q', 'origin', 'rigger-10:main');
    world.seed({ issues: [issueOf(10, [])], pullRequests: [{ number: 101, head: world.line, sha: world.tips[1], base: 'main', diff: '', comments: [], [end]: true }] });
    const state = world.state();
    Object.assign(state, { writes: [] });
    state.model.items[0].column = 'Review';
    writeFileSync(world.statePath, JSON.stringify(state));

    for (let at = 0; at < 3 && existsSync(second); at += 1) await world.start();

    assert.equal(existsSync(second), false, `${end}: Rigger removed the card's directories: ${world.answer().text}`);
    assert.deepEqual(keptIn(world.consumer), [keptAt(world.tips[0])], end);
    assert.equal(gitIn(world.consumer, 'show', `${keptAt(world.tips[0])}:one-1`), 'one\n', end);
    assert.deepEqual(keptIn(world.origin), [], end);
  }
});

// The break: a card is told of another's work, or loses its set's turn to another's maker.
// proves R-WORK-83
test('cards 1 and 10, each with a set and the other\'s maker running between that set\'s record and its telling, are each told of their own set alone', async (t) => {
  for (const [first, second] of [[1, 10], [10, 1]]) {
    const tips = {};
    const inputs = { 1: [], 10: [] };
    const world = optionalWorld(t, 'minimal', {
      items: [1, 10].map((number) => boardCard(number, 'Ready')), plan: Object.fromEntries([1, 10].map((number) => [number, { engineer: { exit: 1 } }])),
      beforeAgent: (request) => {
        const number = Number(/as the maker for card #(\d+)/.exec(request.input)[1]);
        inputs[number].push({ input: request.input, head: gitIn(request.cwd, 'rev-parse', 'HEAD').trim() });
        tips[number] ??= commits(request.cwd, `card-${number}`);
      },
    });
    const makers = () => [...inputs[1], ...inputs[10]];
    const only = (number) => boardSet(world, { 1: 'Backlog', 10: 'Backlog', [number]: 'Coding' });
    for (const number of [first, second]) { only(number); await world.start(); }
    only(first);
    await stoppedBeforeItsMaker(Object.assign(world, { makers }));
    for (const number of [second, first]) { only(number); await world.start(); }

    const order = world.events().filter(({ event, role }) => event === 'workspace.kept' || (event === 'dispatch' && role === 'engineer')).map(({ event, card }) => `${event} ${card}`);
    assert.deepEqual(order.slice(2), [`workspace.kept ${first}`, `workspace.kept ${second}`, `dispatch ${second}`, `dispatch ${first}`], 'the other card\'s maker ran in between');
    for (const number of [first, second]) {
      const [, { input, head }] = inputs[number];
      assert.ok(input.includes(words(keptAt(tips[number], number), head)), `card ${number}: ${input}`);
      assert.deepEqual([...new Set(input.match(/refs\/rigger\/kept\/[^`\s]+/g))], [keptAt(tips[number], number)]);
    }
  }
});

// The break: a maker learns of its limit only by losing its work to it.
// proves R-WORK-83
test('every maker is told its role\'s limit in whole minutes and to commit as it goes, as it starts a card and as it continues one, and no judge is told of a set', async (t) => {
  for (const [timeout, said] of [[undefined, '240 minutes'], [5_459_999, '90 minutes'], [60_000, '1 minute'], [59_999, 'less than 1 minute']]) {
    const settings = minimalConfig();
    if (timeout !== undefined) settings.roles.engineer.timeout = timeout;
    const line = `This dispatch is stopped after ${said}. Commit as you go: a stop keeps your commits on this machine, and loses edits you have not committed.\n`;
    const fresh = stopping(t, [], { settings });
    await runs(fresh, 1, said);
    assert.ok(fresh.makers()[0].input.includes(line), fresh.makers()[0].input);
    const continued = stopping(t, [], { settings, column: 'Coding' });
    returnedAt(continued, pushLine(continued));
    await runs(continued, 1, said);
    assert.match(continued.makers()[0].input, /This is a continuing attempt/);
    assert.ok(continued.makers()[0].input.includes(line), continued.makers()[0].input);
  }
});

/**
 * L2's composition of makers over the event record `record`, for cards whose timelines hold no
 * escalation: `told` answers the ref a maker of card `number` is told of, or undefined where it is told
 * of none, given the sets L1 answers, `kept`, and `reads` how often L2 has read the record.
 */
function composing(record) {
  let reads = 0;
  const l2 = columnChanges({ config: minimalConfig(), sink: { emitter: () => ({ emit() {} }) }, items: {}, reads: { readIssueTimeline: async () => [] }, answers: () => { reads += 1; return record; } });
  const maker = { role: 'engineer', instruction: 'Do the work.\n\n' };
  return {
    reads: () => reads,
    told: async (number, kept, continued) => /at `(refs\/rigger\/kept\/[^`]+)`/.exec((await l2.composed({ number }, maker, 'd-next', undefined, undefined, kept === undefined ? undefined : { kept, continued })).instruction)?.[1],
  };
}

// The break: every maker of every card costs a read of a record that only grows.
// proves R-WORK-83
test('composing the maker of a card with no kept set reads the event record no more than composing it without the question does', async () => {
  const [unasked, none, one] = [composing([]), composing([]), composing([])];
  await unasked.told(10);
  await none.told(10, [], false);
  await one.told(10, [{ ref: 'refs/rigger/kept/rigger-10/a', builds: true, ahead: true, start: 'b' }], false);
  assert.equal(none.reads(), unasked.reads());
  assert.ok(one.reads() > none.reads(), 'the premise: the count sees the read a kept set needs');
});

/** A repeatable generator of whole numbers below `n`, the minimal standard one, from `seed`. */
function drawing(seed) {
  let state = seed;
  return (n) => { state = (state * 48_271) % 2_147_483_647; return state % n; };
}

// The break: some order of stops, restarts and refusals tells two makers in a row, or one set to two makers.
// proves R-WORK-83
test('over 3,000 random histories of cards 1 and 10, no two makers of a card in a row are told of a set, and each is told what the table gives', async () => {
  const draw = drawing(2_131);
  const seen = { told: 0, untold: 0 };
  for (let history = 0; history < 3_000; history += 1) {
    const record = [];
    const l2 = composing(record);
    // Each card's own diary: what was kept and who ran, in order, from which the expected answer is read afresh.
    const diary = { 1: [], 10: [] };
    let serial = 0;
    const note = (number, layer, event, fields, dispatch) => record.push({ layer, event, card: number, dispatch, ...fields });
    for (let step = 0; step < 14; step += 1) {
      const number = [1, 10][draw(2)];
      const own = diary[number];
      const act = ['keep', 'keep', 'maker', 'maker', 'maker', 'refused', 'signs', 'judge', 'pm', 'step'][draw(10)];
      const id = `d-${serial += 1}`;
      if (act === 'keep') {
        // Now and then a set is kept again at the commit of an older one.
        const older = own.filter(({ ref }) => ref !== undefined);
        const ref = older.length > 0 && draw(4) === 0 ? older[draw(older.length)].ref : `refs/rigger/kept/rigger-${number}/${id}`;
        note(number, 'L1', 'workspace.kept', { ref, count: 1, start: 's' });
        own.push({ ref });
        continue;
      }
      if (['judge', 'pm', 'step'].includes(act)) {
        note(number, 'L3', 'dispatch', act === 'step' ? { step: 'prepare', attempt: 1 } : { role: act }, id);
        note(number, 'L1', 'dispatch.start', {}, id);
        continue;
      }
      const refs = [...new Set(own.flatMap(({ ref }) => ref ?? []))].filter(() => draw(8) !== 0);
      const kept = refs.map((ref) => ({ ref, start: 's', builds: draw(6) !== 0, ahead: draw(6) !== 0 }));
      const continued = draw(2) === 0;
      const answer = await l2.told(number, kept, continued);

      const last = own.findLastIndex(({ ran }) => ran);
      const newest = own.slice(last + 1).findLast(({ ref }) => ref !== undefined)?.ref;
      const turn = last < 0 || own[last].turn ? undefined : newest;
      const set = kept.find(({ ref }) => ref === turn);
      const expected = set?.ahead && (set.builds || !continued) ? turn : undefined;
      assert.equal(answer, expected, JSON.stringify({ history, number, own, kept, continued }));

      note(number, 'L3', 'dispatch', { role: 'engineer', attempt: 1 }, id);
      note(number, 'L1', 'dispatch.start', {}, id);
      if (act === 'refused') {
        note(number, 'L2', 'maker.failed', {}, id);
        continue;
      }
      if (answer !== undefined) assert.ok(!own[last].told, `two makers in a row were told: ${JSON.stringify(own)}`);
      own.push({ ran: true, turn: turn !== undefined, told: answer !== undefined });
      seen[answer === undefined ? 'untold' : 'told'] += 1;
    }
  }
  assert.ok(seen.told > 1_000 && seen.untold > 1_000, `the histories told ${seen.told} makers and left ${seen.untold} untold`);
});
