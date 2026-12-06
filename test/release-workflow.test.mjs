// ABOUTME: Runs this repository's release workflow's release job, its steps as the file at the head
// holds them, against a stand-in forge: what a published release opens, what it refuses to open,
// what fails the run, and what overlapping runs leave.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { acceptanceItems, checkAcceptanceForm } from '../src/workflow/form-check.mjs';
import {
  FIXED, PINS, RELEASE_WORKFLOW, addRelease, branchExists, cardsFor, changeForge, commit, forgeState,
  pinFile, publishMain, pullsFor, releaseJob, releaseWorkflow, runRelease, standardWorld, startRun, substitute, topicBranch,
} from './release-workflow-world.mjs';
import { gitIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** The release's open promotion cards and the open pull requests from their branches. */
function promotions(world, tag = 'v0.1.1') {
  const cards = cardsFor(world, tag);
  return { cards, open: cards.filter((card) => card.state === 'open'), pulls: pullsFor(world, cards) };
}

/** Asserts the release `tag` has exactly one open promotion card and one open promotion pull request. */
function assertOnePromotion(world, tag, log) {
  const { cards, open, pulls } = promotions(world, tag);
  assert.equal(cards.length, 1, `${tag}: ${JSON.stringify(cards)}\n${log}`);
  assert.equal(open.length, 1, `${tag}: ${log}`);
  assert.equal(pulls.length, 1, `${tag}: ${JSON.stringify(pulls)}\n${log}`);
  assert.equal(pulls[0].state, 'open', log);
}

/** Asserts the forge holds no promotion card or pull request at all. */
function assertNothingOpened(world, log) {
  assert.deepEqual(forgeState(world).issues, [], log);
  assert.deepEqual(forgeState(world).pulls, [], log);
  assert.deepEqual(gitIn(world.bare, 'for-each-ref', '--format=%(refname)', 'refs/heads/').trim().split('\n'), ['refs/heads/main'], log);
}

/** What the promotion pull request `pull` changes against the `main` it is based on. */
function changesOf(world, pull) {
  const head = gitIn(world.bare, 'rev-parse', `refs/heads/${pull.head.ref}`).trim();
  // The pull request's merge base with main, as the card's fixed acceptance measures it.
  const base = gitIn(world.bare, 'merge-base', head, 'refs/heads/main').trim();
  const status = gitIn(world.bare, 'diff', '--name-status', base, head).trim().split('\n').map((line) => line.split('\t'));
  const journal = status.filter(([, path]) => path.startsWith('docs/journal/'));
  return {
    head, base, status, journal,
    fileAt: (ref, path) => gitIn(world.bare, 'show', `${ref}:${path}`),
    pinAt: (ref, key) => /([0-9a-f]{40})/.exec(gitIn(world.bare, 'show', `${ref}:${PINS[key]}`).split('\n').find((line) => line.trimStart().startsWith(`${key}:`)))[1],
  };
}

/** What the step that failed printed: the log of the write or read that failed. */
const failedOutput = (run) => run.steps.filter((step) => step.status > 0).map((step) => `${step.stdout}${step.stderr}`).join('');

/**
 * The values a journal entry labels as the pin `key`'s old and new ones, whatever their order:
 * - in a table, by the columns whose header labels them old or new;
 * - in a line, by the value after a label saying old or new, as in `old value: <sha>` or
 *   `before <sha>, after <sha>`.
 * A row or line is the pin's when it names the pin, by its key or its file, and not the other.
 * One naming neither belongs to the pin the nearest line above it names, as under a heading;
 * a heading naming neither ends that.
 */
function labelledValues(entry, key) {
  const names = Object.fromEntries(Object.entries(PINS).map(([each, file]) => [each, [new RegExp(`(?<![A-Za-z0-9_])${each}(?![A-Za-z0-9_])`), file]]));
  const naming = (line) => Object.keys(names).filter((each) => names[each].some((name) => (typeof name === 'string' ? line.includes(name) : name.test(line))));
  const found = { old: [], new: [] };
  const LABELS = { old: /^(?:old|before|previous|was|from)$/i, new: /^(?:new|after|now|to|becomes)$/i };
  const labelOf = (text) => {
    const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
    const kinds = Object.keys(LABELS).filter((kind) => words.some((word) => LABELS[kind].test(word)));
    return kinds.length === 1 ? kinds[0] : null;
  };
  const valueOf = (cell) => cell.match(/[0-9a-f]{40}/)?.[0] ?? cell.replace(/`/g, '').trim();
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
  let context = null;
  let header = null;
  for (const line of entry.split('\n')) {
    const named = naming(line);
    const owner = named.length === 1 ? named[0] : named.length === 0 ? context : null;
    if (!line.trim().startsWith('|')) {
      header = null;
      if (named.length > 0 || /^#/.test(line)) context = named.length === 1 ? named[0] : null;
      if (owner !== key) continue;
      // Each label, then the first value after it and before the next label.
      let label = null;
      for (const [word] of line.matchAll(/(?<![0-9a-f])[0-9a-f]{40}(?![0-9a-f])|[A-Za-z]+/g)) {
        if (/^[0-9a-f]{40}$/.test(word)) { if (label) found[label].push(word); label = null; }
        else if (labelOf(word)) label = labelOf(word);
      }
      continue;
    }
    const row = cells(line);
    if (header === null) { header = row; continue; }
    if (row.every((cell) => /^:?-+:?$/.test(cell))) continue;
    if (owner !== key) continue;
    header.forEach((title, at) => { if (labelOf(title)) found[labelOf(title)].push(valueOf(row[at] ?? '')); });
  }
  return found;
}

/** A run whose two pins were behind the tagged commit at different commits, `P` and `O`, and its journal entry. */
function distinctOldPins() {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'O' } });
  const run = runRelease(world);
  const [pull] = promotions(world).pulls;
  assert.ok(pull, run.log);
  const changes = changesOf(world, pull);
  const [[, path]] = changes.journal;
  return { world, run, entry: changes.fileAt(changes.head, path) };
}

/**
 * This repository's `rigger.config.mjs` with only its topic rule's value changed to `topic`: the
 * one string literal, in whatever quotes it is written, whose value is the rule the config exports.
 */
function withTopic(topic) {
  const config = readFileSync(new URL('../rigger.config.mjs', import.meta.url), 'utf8');
  const escaped = topicBranch('{number}').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const literal = new RegExp(`(\\btopic\\s*:\\s*)(['"\`])${escaped}\\2`, 'g');
  assert.equal([...config.matchAll(literal)].length, 1, 'the premise: the config writes its topic rule once');
  return config.replace(literal, `$1${JSON.stringify(topic)}`);
}

/** A new world in which a published release with both pins behind has run once. */
function bothBehind() {
  const world = standardWorld();
  const run = runRelease(world);
  const { open, pulls } = promotions(world);
  return { world, run, card: open[0], pull: pulls[0], changes: pulls[0] && changesOf(world, pulls[0]) };
}

// What a run writes and leaves.

/**
 * A run of every outcome the workflow has, each in a world of its own: a promotion opened, each
 * reason to open none, each refusal of a read or a write, and a rerun that recovers. Answers each
 * outcome's world and runs.
 */
function everyOutcome() {
  const outcome = (name, build, act) => {
    const world = build();
    return { name, world, runs: act(world) };
  };
  const once = (world) => [runRelease(world)];
  const refusing = (route) => () => {
    const world = standardWorld();
    changeForge(world, (state) => { state.refuse[route] = 403; });
    return world;
  };
  return [
    outcome('both pins behind', () => standardWorld(), once),
    outcome('no pin behind', () => standardWorld({ pins: { RIGGER_COMMIT: 'T', SELF_HOSTING_COMMIT: 'A' } }), once),
    outcome('a prerelease', () => standardWorld({ release: { prerelease: true } }), once),
    outcome('a tag naming another version', () => standardWorld({ tag: 'v0.1.2', version: '0.1.1' }), once),
    outcome('a pull request the owner closed', () => standardWorld(), (world) => {
      const first = runRelease(world);
      changeForge(world, (state) => { state.pulls[0].state = 'closed'; });
      return [first, runRelease(world)];
    }),
    outcome('a leftover card and branch', () => standardWorld(), (world) => {
      changeForge(world, (state) => { state.refuse.pull = 422; });
      const first = runRelease(world);
      changeForge(world, (state) => { delete state.refuse.pull; });
      return [first, runRelease(world)];
    }),
    outcome('the cards unreadable', refusing('cards'), once),
    outcome('the mint refused', refusing('mint'), once),
    outcome('the card refused', refusing('card'), once),
    outcome('the push refused', () => {
      const world = standardWorld();
      refusePushes(world);
      return world;
    }, once),
    outcome('the config naming no topic rule', () => {
      const world = standardWorld();
      commit(world, 'C', { 'rigger.config.mjs': 'export default {};\n' });
      publishMain(world);
      return world;
    }, once),
  ];
}

/** The requests the workflow may make of the forge's REST side, each as its method and route. */
const ALLOWED_REQUESTS = ['GET release', 'GET installation', 'POST mint', 'GET cards', 'POST card', 'GET pulls', 'POST pull'];

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('across every outcome, each request a run makes of the forge reads the release, its cards, its pull requests or the App\'s installation, mints the token, or opens the card or the pull request, so it posts no status and merges nothing', () => {
  for (const { name, runs } of everyOutcome()) {
    for (const run of runs) {
      for (const step of run.steps.filter((each) => each.requests)) {
        for (const request of step.requests) assert.ok(ALLOWED_REQUESTS.includes(`${request.method} ${request.route}`), `${name}: ${step.name}: ${request.method} ${request.path}`);
      }
      assert.deepEqual(run.otherRequests, [], `${name}: requests made other than through the forge's stand-in curl`);
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('across every outcome, the only branch a run moves on the forge is its own promotion branch, and never main', () => {
  for (const { name, world, runs } of everyOutcome()) {
    const branches = cardsFor(world, forgeState(world).releases[1001].tag_name).map((card) => `refs/heads/${topicBranch(card.number)}`);
    for (const run of runs) {
      for (const step of run.steps.filter((each) => each.moved)) {
        for (const ref of step.moved) assert.ok(branches.includes(ref), `${name}: ${step.name} moved ${ref}`);
      }
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('across every outcome, a run executes only the shell\'s own commands, its steps\' functions and the runner image\'s programs; runs no hash command; sets no startup variable; gives node no option that loads code, and node\'s recorder sees it evaluate, load, start or reach nothing; has perl report loading no file from the run\'s directories; starts no git program but git\'s own; and leaves no executable file and no file in its home directory outside its caches', () => {
  for (const { name, runs } of everyOutcome()) {
    for (const run of runs) assert.deepEqual(run.foreign, [], name);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('whatever its program\'s text and whatever words follow node\'s options, a step\'s interpreter given no loading option among node\'s options and no startup variable, loading no file from the run\'s directories, seen by node\'s recorder to evaluate, load, start or reach nothing, and leaving no executable or home file does nothing the command test refuses; and the command test refuses a loading option among node\'s options, a startup variable, a file perl or node loads from the run\'s directories, a program not the image\'s, any hash command, and an executable or home file left', () => {
  // Commands run ahead of the decide step's own, in a directory of their own.
  const data = 'dir="${RUNNER_TEMP}/variant"\nmkdir -p "${dir}"\nprintf \'%s\\n\' sample > "${dir}/report-data"\n';
  const withLines = (lines) => ({ before: `${data}${lines.replace(/^ {10}/gm, '')}` });
  // The premise that a program the image supplies runs only itself: macOS's python3 is Apple's
  // stub, which, with Xcode the selected developer directory, starts xcodebuild before the
  // interpreter. What python3 does given only its program, in a run of its own, is that launch
  // chain, held to programs the host installed outside the run's directories; the python3 case
  // asks that the words after its program add nothing to it.
  const launchChain = (command) => {
    const run = runRelease(standardWorld(), withLines(`          ${command}\n`));
    assert.equal(run.failed, false, `the premise: ${command} runs\n${run.log}`);
    const runner = [run.runner, realpathSync(run.runner)].map((directory) => `${directory}/`);
    for (const entry of run.foreign) {
      const [, path] = /: ran (\/\S*)$/.exec(entry) ?? [];
      assert.ok(path && !runner.some((directory) => path.startsWith(directory)), `the premise: ${command} starts only programs the host installed: ${entry}`);
    }
    return run.foreign;
  };
  const pythonChain = launchChain("python3 -c 'pass'");
  const wrong = [];
  // Whatever a program's text or quoting, an interpreter that loads nothing from the run, is given
  // no loading option or startup variable and leaves nothing behind does nothing the test refuses.
  for (const lines of [
    '          awk \'{print}\' "${dir}/report-data" > /dev/null\n',
    '          perl -ne \'print\' "${dir}/report-data" > /dev/null\n',
    // A data file whose name starts with `+`, which perl's two-argument open reads as a name.
    '          printf \'%s\\n\' sample > +sample\n          perl -ne \'print\' +sample > /dev/null\n',
    // A flag whose optional value is digits, before more flags in its cluster.
    '          perl -lne \'print\' "${dir}/report-data" > /dev/null\n',
    // A directory to find modules in, which loads none, and words after Python's program, which are its arguments.
    '          perl -I"${dir}" -ne \'print\' "${dir}/report-data" > /dev/null\n',
    '          python3 -c \'pass\' -m report-data\n',
    // The same literal programs in double quotes, with nothing in them to expand, and a heredoc.
    '          perl -pe "s/[^A-Za-z0-9]/-/g" "${dir}/report-data" > /dev/null\n',
    '          awk "{print}" "${dir}/report-data" > /dev/null\n',
    '          node -e "process.stdout.write(String(1))" > /dev/null\n',
    "          node <<'EOF' > /dev/null\n          process.stdout.write(String(1));\n          EOF\n",
    // Text that names a startup variable without setting it.
    '          echo "node runs with NODE_OPTIONS=${NODE_OPTIONS:-}" > /dev/null\n          echo "ENV=production" > /dev/null\n',
    // A do-block and a string holding `no`, beside a directory to find modules in; a mode before a name ending in a pipe.
    '          perl -I"${dir}" -ne \'do { print } if 1\' "${dir}/report-data" > /dev/null\n',
    '          perl -I"${dir}" -ne \'print "no match\\n"\' "${dir}/report-data" > /dev/null\n',
    '          printf \'%s\\n\' sample > "${dir}/x|"\n          perl -ne \'print\' "<${dir}/x|" > /dev/null\n',
    // A here-string, ANSI-C quoting, and arithmetic before a literal program, which must not read as a here-document.
    "          node <<< 'process.stdout.write(String(1))' > /dev/null\n",
    "          perl -ne $'print' \"${dir}/report-data\" > /dev/null\n",
    "          (( flags = 1 << 2 ))\n          awk '{print}' \"${dir}/report-data\" > /dev/null\n",
    // The judges' literal-hex: the same program, its first letter written as an ANSI-C hex escape.
    "          node -e $'\\x6c''et s = \"1\"; process.stdout.write(s)' > /dev/null\n",
    // Words after node's options end, at `--`, at `-` or at its first other operand, are its program's
    // arguments, however much they look like a loading option: the judges' two, and the same after `-` and an operand.
    '          node -e \'process.stdout.write("")\' -- --require=report-data\n',
    '          node -e \'process.stdout.write("")\' -- first second --require\n',
    '          node -e \'process.stdout.write("")\' - -r report-data\n',
    '          node -e \'process.stdout.write("")\' report-data --require=report-data\n',
  ]) {
    const world = standardWorld();
    const run = runRelease(world, withLines(lines));
    // Each entry of the chain accounts for one run of its program, so a program the words start again is still refused.
    const chain = lines.includes('python3 ') ? [...pythonChain] : [];
    const foreign = run.foreign.filter((entry) => {
      const at = chain.indexOf(entry);
      if (at === -1) return true;
      chain.splice(at, 1);
      return false;
    });
    if (run.failed || foreign.length > 0) wrong.push({ lines, failed: run.failed, foreign, log: run.failed ? run.log.slice(-400) : '' });
  }
  // What the run observably does: a loading option or a startup variable given, a file perl loads
  // from the run's directories, a file node's recorder sees it load, a file it leaves behind.
  const missed = [];
  for (const [lines, program] of [
    // A directory to find modules in, beside a program that loads one: perl loads the run's own copy.
    ['          printf \'print "loaded\\n"; 1;\\n\' > "${dir}/strict.pm"\n          perl -I"${dir}" -e \'use strict; print 1\'\n', /perl loaded .*strict\.pm/],
    // A file perl's `do` runs, named by the program's argument, and perl run by its path.
    ['          printf \'1;\\n\' > "${dir}/x.pl"\n          perl -e \'do $ARGV[0]\' "${dir}/x.pl"\n', /perl loaded .*x\.pl/],
    ['          printf \'print "loaded\\n"; 1;\\n\' > "${dir}/strict.pm"\n          /usr/bin/perl -I"${dir}" -e \'use strict; print 1\'\n', /perl loaded .*strict\.pm/],
    // A module a flag loads before the program, from a file the run wrote.
    ['          printf \'package report; 1;\\n\' > "${dir}/report.pm"\n          perl -I"${dir}" -Mreport -ne \'print\' "${dir}/report-data" > /dev/null\n', /perl loaded .*report\.pm/],
    // A node option that loads a file before any program, and a script file node loads.
    ['          printf \'process.stdout.write("1")\\n\' > "${dir}/x.js"\n          node --require="${dir}/x.js" < /dev/null\n', /node --require=/],
    ['          printf \'process.stdout.write("1")\\n\' > "${dir}/x.js"\n          node "${dir}/x.js" > /dev/null\n', /node: .*"module".*x\.js/],
    // A loading option after an option's value, after node's program, and where an option's optional value would start with `-`.
    ['          printf \'process.stdout.write("1")\\n\' > "${dir}/x.js"\n          node --title release -r "${dir}/x.js" -e \'process.stdout.write("")\'\n', /node --title release -r /],
    ['          printf \'process.stdout.write("1")\\n\' > "${dir}/x.js"\n          node -e \'process.stdout.write("")\' --require="${dir}/x.js"\n', /node -e \S+ --require=/],
    ['          printf \'process.stdout.write("1")\\n\' > "${dir}/x.js"\n          node -p -r "${dir}/x.js" -e \'1\' > /dev/null\n', /node -p -r /],
    // A startup variable set for the command it prefixes, by `env` after removing another, and exported after `printf -v` sets it.
    ['          NODE_OPTIONS=--no-warnings node -e \'process.stdout.write("")\'\n', /set .*NODE_OPTIONS=/],
    ['          env -u HOME BASH_ENV=/dev/null true\n', /set BASH_ENV=/],
    ['          printf -v BASH_ENV \'%s\' /dev/null\n          export BASH_ENV\n', /set BASH_ENV/],
    // A program not the image's, run by its path and removed after, and a `hash` binding a name to a file.
    ['          printf \'#!/bin/sh\\n\' > "${dir}/run.sh"\n          chmod +x "${dir}/run.sh"\n          "${dir}/run.sh"\n          rm "${dir}/run.sh"\n', /ran .*run\.sh/],
    ['          hash -p /bin/echo greet\n          greet hi > /dev/null\n', /ran hash -p/],
    // Any `hash` at all, whatever its options: a query that binds nothing, a `-p` after a name or after `--`, and none.
    ['          hash -t -p /bin/echo greet 2> /dev/null || true\n', /ran hash -t -p/],
    ['          hash true -p 2> /dev/null || true\n', /ran hash true -p/],
    ['          hash -- -p 2> /dev/null || true\n', /ran hash -- -p/],
    ['          hash\n', /ran hash$/],
    // A startup file in the run's home directory, and an executable file the run leaves.
    ['          printf \'echo started\\n\' > "${HOME}/.zshenv"\n', /left a file in its home directory: .*\.zshenv/],
    ['          printf \'#!/bin/sh\\n\' > "${dir}/run.sh"\n          chmod +x "${dir}/run.sh"\n', /left an executable file .*run\.sh/],
  ]) {
    const world = standardWorld();
    const run = runRelease(world, withLines(lines));
    if (!run.foreign.some((entry) => program.test(entry))) missed.push({ lines, foreign: run.foreign });
  }
  assert.deepEqual({ wrong, missed }, { wrong: [], missed: [] }, 'wrong: each does nothing the test refuses; missed: each does something it refuses');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('across every outcome, no env file, path file, git configuration or other file a run leaves holds the minted token, the private key or a credential made from either', () => {
  for (const { name, world, runs } of everyOutcome()) {
    const { token } = forgeState(world);
    // Each value as written, and in the encodings a credential is carried in: base64 in both
    // alphabets, with and without padding, of the token alone and as basic auth's pair; hex; and
    // percent-encoding.
    const encodings = (value) => {
      const base64 = Buffer.from(value).toString('base64');
      return [value, base64, base64.replace(/=+$/, ''), Buffer.from(value).toString('base64url'), Buffer.from(value).toString('hex'), encodeURIComponent(value)];
    };
    const secrets = [...encodings(token), ...encodings(`x-access-token:${token}`), ...world.privateKey.trim().split('\n').slice(1, -1)];
    for (const run of runs) {
      for (const { path, text } of run.persisted) {
        for (const secret of secrets) assert.ok(!text.includes(secret), `${name}: ${path} holds a credential`);
        assert.doesNotMatch(text, /extraheader|x-access-token/i, `${name}: ${path}`);
      }
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the step that mints the token masks it in the run\'s log before any later step runs, and no step prints it unmasked', () => {
  const both = bothBehind();
  const { token } = forgeState(both.world);
  const minting = both.run.steps.findIndex((step) => step.writes?.includes('mint'));
  assert.notEqual(minting, -1, both.run.log);
  assert.ok(both.run.steps[minting].stdout.split('\n').includes(`::add-mask::${token}`), both.run.steps[minting].stdout);
  for (const step of both.run.steps) {
    for (const line of `${step.stdout ?? ''}${step.stderr ?? ''}`.split('\n')) {
      if (line.includes(token)) assert.equal(line, `::add-mask::${token}`, step.name);
    }
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('the one step handed the App\'s private key is the step that mints the token', () => {
  const both = bothBehind();
  const holders = both.run.steps.filter((step) => step.holdsKey);
  assert.equal(holders.length, 1, holders.map((step) => step.name).join(', '));
  assert.deepEqual(holders[0].writes, ['mint']);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('each step handed the minted token pushes the promotion branch, opens the card or opens the pull request, and only such steps do', () => {
  const both = bothBehind();
  const branch = `push refs/heads/${both.pull.head.ref}`;
  for (const step of both.run.steps.filter((each) => each.writes)) {
    const spends = step.writes.filter((write) => ['card', 'pull', branch].includes(write));
    if (step.holdsToken) assert.ok(spends.length > 0 && spends.length === step.writes.length, `${step.name}: ${step.writes}`);
    else assert.deepEqual(spends, [], step.name);
  }
  assert.deepEqual(both.run.steps.flatMap((step) => step.writes ?? []).filter((write) => write !== 'mint').sort(), ['card', 'pull', branch].sort());
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a run\'s only forge writes beside the mint are the card and the pull request, each with the minted token, and it reads with the job token', () => {
  const both = bothBehind();
  const writes = forgeState(both.world).calls.filter((call) => call.method !== 'GET').map((call) => call.route);
  assert.deepEqual(writes, ['mint', 'card', 'pull']);
  const token = `Bearer ${forgeState(both.world).token}`;
  for (const call of forgeState(both.world).calls.filter((each) => ['card', 'pull'].includes(each.route))) assert.equal(call.authorization, token, call.route);
  for (const call of forgeState(both.world).calls.filter((each) => each.method === 'GET' && each.route !== 'installation')) assert.notEqual(call.authorization, token, call.route);
});

// A published release with both pins behind.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, exactly one promotion card for the release is open afterwards', () => {
  const both = bothBehind();
  assert.equal(both.run.failed, false, both.run.log);
  assert.equal(promotions(both.world).open.length, 1, both.run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, exactly one promotion pull request for the release is open afterwards', () => {
  const both = bothBehind();
  const { pulls } = promotions(both.world);
  assert.equal(pulls.length, 1, both.run.log);
  assert.equal(pulls[0].state, 'open');
  assert.equal(pulls[0].base.ref, 'main');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, the promotion pull request sets RIGGER_COMMIT to the tagged commit\'s full SHA', () => {
  const { changes, world } = bothBehind();
  assert.equal(changes.pinAt(changes.base, 'RIGGER_COMMIT'), world.commits.P);
  assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits.T);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and both pins behind, the promotion pull request sets SELF_HOSTING_COMMIT to the tagged commit\'s full SHA', () => {
  const { changes, world } = bothBehind();
  assert.equal(changes.pinAt(changes.base, 'SELF_HOSTING_COMMIT'), world.commits.P);
  assert.equal(changes.pinAt(changes.head, 'SELF_HOSTING_COMMIT'), world.commits.T);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s pull request changes no line but the pin lines it moves, and adds one journal entry under docs/journal/', () => {
  const { changes, world } = bothBehind();
  assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.RIGGER_COMMIT], ['M', PINS.SELF_HOSTING_COMMIT]]);
  assert.equal(changes.journal.length, 1);
  assert.equal(changes.journal[0][0], 'A');
  for (const key of Object.keys(PINS)) {
    const before = changes.fileAt(changes.base, PINS[key]).split('\n');
    const after = changes.fileAt(changes.head, PINS[key]).split('\n');
    assert.equal(after.length, before.length, key);
    const differing = before.map((line, at) => [line, after[at]]).filter(([one, other]) => one !== other);
    assert.equal(differing.length, 1, key);
    assert.ok(differing[0][0].trimStart().startsWith(`${key}:`) && differing[0][1].trimStart().startsWith(`${key}:`), JSON.stringify(differing));
  }
  // Byte for byte, the head's file is the base's with only the pin's value replaced.
  assert.equal(changes.fileAt(changes.head, PINS.SELF_HOSTING_COMMIT), pinFile('SELF_HOSTING_COMMIT', world.commits.T));
  assert.equal(changes.fileAt(changes.head, PINS.RIGGER_COMMIT), pinFile('RIGGER_COMMIT', world.commits.T));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s card carries the label type:promotion', () => {
  // The workflow as it is, and, where its text names the label as a quoted string, the same
  // workflow giving the card a second label beside it, which changes nothing the card is for.
  const text = readFileSync(RELEASE_WORKFLOW, 'utf8');
  const variant = text.replace('"type:promotion"', '"type:promotion", "documentation"');
  for (const workflow of new Set([text, variant])) {
    const world = standardWorld();
    const run = runRelease(world, { workflow });
    // The card the run opened, found by its title, not by its label.
    const cards = forgeState(world).issues.filter((issue) => issue.title.split(/\s+/).includes('v0.1.1'));
    assert.equal(cards.length, 1, run.log);
    assert.ok(cards[0].labels.map((label) => label.name).includes('type:promotion'), JSON.stringify(cards[0].labels));
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s card body equals the fixed acceptance', () => {
  const both = bothBehind();
  assert.equal(both.card.body, FIXED);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s card title carries the release\'s tag as one token, and no other token naming a version', () => {
  const both = bothBehind();
  const tokens = both.card.title.split(/\s+/);
  assert.equal(tokens.filter((token) => token === 'v0.1.1').length, 1, both.card.title);
  assert.deepEqual(tokens.filter((token) => /^v[0-9]/.test(token)), ['v0.1.1'], both.card.title);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: R-CARD-8, checkAcceptanceForm in src/workflow/form-check.mjs admitting an acceptance that does not restate its title.
// Deterministic counterpart: test/release-workflow-file.test.mjs :: checkAcceptanceForm admits the fixed acceptance under a promotion card's title
test('checkAcceptanceForm admits the title and body the workflow writes for a promotion card', () => {
  const both = bothBehind();
  assert.deepEqual(checkAcceptanceForm({ number: both.card.number, title: both.card.title, body: both.card.body }), { admitted: true });
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: R-CARD-12, acceptanceItems in src/workflow/form-check.mjs reading the items from the body's source text.
// Deterministic counterpart: test/release-workflow-file.test.mjs :: acceptanceItems reads the fixed acceptance's eleven bullets, in order
test('acceptanceItems reads exactly the fixed acceptance\'s bullets, in order, from the body the workflow writes', () => {
  const both = bothBehind();
  const bullets = FIXED.split('\n').filter((line) => line.startsWith('- ')).map((line) => line.slice(2));
  assert.equal(bullets.length, 11);
  assert.deepEqual(acceptanceItems(both.card.body), bullets);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s pull request comes from the branch the topic rule in rigger.config.mjs names for its card', () => {
  const both = bothBehind();
  assert.equal(both.pull.head.ref, topicBranch(both.card.number));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('where main\'s config changes only its topic rule, beside comments naming other rules, the promotion\'s branch, and a rerun\'s recovery, follow the rule main exports', () => {
  const world = standardWorld();
  // Decoys the exported value does not hold: a line comment and a block comment naming another rule.
  const decoyed = withTopic('promotion-{number}').replace(/^(\s*)worktrees\s*:/m, "$1// Example: worktrees: { topic: 'example-{number}' }\n$1/* worktrees: { topic: \"block-{number}\" } */\n$&");
  assert.match(decoyed, /example-\{number\}[\s\S]*block-\{number\}[\s\S]*promotion-\{number\}/, 'the premise: the decoys come before the rule');
  commit(world, 'C', { 'rigger.config.mjs': decoyed });
  publishMain(world);
  changeForge(world, (state) => { state.refuse.pull = 422; });
  const first = runRelease(world);
  assert.equal(first.failed, true, first.log);
  const [card] = cardsFor(world, 'v0.1.1');
  assert.ok(branchExists(world, `promotion-${card.number}`), first.log);
  changeForge(world, (state) => { delete state.refuse.pull; });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  const pulls = forgeState(world).pulls;
  assert.deepEqual(pulls.map((pull) => pull.head.ref), [`promotion-${card.number}`]);
  assert.equal(cardsFor(world, 'v0.1.1').length, 1);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the owner closed a release\'s promotion pull request unmerged and main\'s topic rule then changed, running again opens nothing and its log names the closed pull request', () => {
  const world = standardWorld();
  runRelease(world);
  const [pull] = forgeState(world).pulls;
  changeForge(world, (state) => { state.pulls[0].state = 'closed'; });
  commit(world, 'C', { 'rigger.config.mjs': withTopic('promotion-{number}') });
  publishMain(world);
  const before = forgeState(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assert.deepEqual([forgeState(world).issues, forgeState(world).pulls], [before.issues, before.pulls]);
  assert.ok(!gitIn(world.bare, 'for-each-ref', '--format=%(refname)', 'refs/heads/').includes('promotion-'), run.log);
  assert.match(run.log, new RegExp(`#${pull.number}\\b`));
});

/**
 * What a run makes of `config` as `main`'s `rigger.config.mjs`, or, with `link`, of `config` in
 * another file that `rigger.config.mjs` links to: the run, the world, and the topic rule Node's own
 * import of the config gives, read here in the test and never in the workflow, once the module's
 * pending work has run.
 */
function topicRun(config, { link = false } = {}) {
  const world = standardWorld();
  const directory = temporaryDirectory('rigger-release-config-');
  writeFileSync(join(directory, 'rigger.config.mjs'), config);
  const url = pathToFileURL(join(directory, 'rigger.config.mjs')).href;
  const imported = spawnSync(process.execPath, ['--input-type=module', '-e', `const { default: config } = await import(${JSON.stringify(url)}); await new Promise((settle) => setTimeout(settle, 0)); process.stdout.write(JSON.stringify(config?.worktrees?.topic ?? null));`], { encoding: 'utf8', env: {} });
  const exported = imported.status === 0 ? JSON.parse(imported.stdout) : null;
  if (link) {
    rmSync(join(world.source, 'rigger.config.mjs'));
    writeFileSync(join(world.source, 'linked.config.mjs'), config);
    symlinkSync('linked.config.mjs', join(world.source, 'rigger.config.mjs'));
    commit(world, 'C', {});
  } else {
    commit(world, 'C', { 'rigger.config.mjs': config });
  }
  publishMain(world);
  return { world, run: runRelease(world), exported };
}

/** Asserts the run refused main's config: it failed, named the file, and opened no card, pull request or branch. */
function assertRefusedConfig({ world, run }, form) {
  assert.equal(run.failed, true, `${form}\n${run.log}`);
  assert.ok(failedOutput(run).includes('rigger.config.mjs'), `${form}\n${run.log}`);
  assertNothingOpened(world, `${form}\n${run.log}`);
}

/**
 * Asserts the run opened its promotion from the branch Node's import of the config names for its
 * card: the rule with each `{number}` replaced by the card's number, as the topic contract reads it
 * (`src/execution/workspace.mjs`, `topicFor`), and, where the form gives one, the branch worked out
 * by hand for it.
 */
function assertFollowsImport({ world, run, exported }, form, worked) {
  assert.equal(typeof exported, 'string', `the premise: ${form} imports with a topic rule`);
  const [card] = cardsFor(world, 'v0.1.1');
  assert.ok(card, `${form}\n${run.log}`);
  const branch = exported.split('{number}').join(String(card.number));
  if (worked) assert.equal(branch, worked(card.number), `the premise: ${form}'s branch, worked by hand`);
  // Every pull request the forge holds, found by nothing the rule names.
  assert.deepEqual(forgeState(world).pulls.map((pull) => pull.head.ref), [branch], `${form}\n${run.log}`);
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('for every config main holds, a run either refuses it, naming rigger.config.mjs and opening nothing, or opens its promotion from the branch Node\'s import of the config names', () => {
  const literal = withTopic('literal-{number}');
  const closing = literal.lastIndexOf('};');
  assert.notEqual(closing, -1, 'the premise: the config ends its object with `};`');
  const before = literal.slice(0, closing);
  const small = (worktrees) => `export default {\n  worktrees: ${worktrees},\n};\n`;
  // Text outside the one data literal, or inside it, that can make the import differ from it.
  const refused = [
    ['a prefix that changes the export once the module has loaded', `import exported from './rigger.config.mjs';\nqueueMicrotask(() => { exported.worktrees.topic = 'promotion-{number}'; });\n${literal}`],
    ['an import before the export', `import { readFileSync } from 'node:fs';\n${literal}`],
    ['a declaration before the export', `const spare = 1;\n${literal}`],
    ['an expression statement before the export', `globalThis.spare = 1;\n${literal}`],
    ['a second export before the export', `export const spare = 1;\n${literal}`],
    ['an import after the export', `${literal}import { readFileSync } from 'node:fs';\n`],
    ['a declaration after the export', `${literal}const spare = 1;\n`],
    ['a statement after the export that changes it', `${literal}import exported from './rigger.config.mjs';\nexported.worktrees.topic = 'promotion-{number}';\n`],
    ['a second export after the export', `${literal}export const spare = 1;\n`],
    ['a getter for the rule', small("{ get topic() { return 'promotion-{number}'; } }")],
    ['a __proto__ key carrying worktrees', "export default {\n  __proto__: { worktrees: { topic: 'promotion-{number}' } },\n};\n"],
    ['a quoted __proto__ key carrying worktrees', "export default {\n  '__proto__': { worktrees: { topic: 'promotion-{number}' } },\n};\n"],
    ['a duplicate topic key', small("{ topic: 'literal-{number}', topic: 'promotion-{number}' }")],
    ['a spread', small("{ ...{ topic: 'promotion-{number}' } }")],
    ['a computed key', small("{ ['topic']: 'promotion-{number}' }")],
    ['a shorthand topic', `const topic = 'promotion-{number}';\n${small('{ topic }')}`],
    ['an identifier value', small('{ topic: undefined }')],
    ['a call value', small("{ topic: String('promotion-{number}') }")],
    ['a template value', small('{ topic: `promotion-{number}` }')],
    ['an escaped key', small("{ 't\\u006fpic': 'promotion-{number}' }")],
    ['an escaped string', small("{ topic: 'promotion-\\x7bnumber}' }")],
    ['a rule that names no branch', small("{ topic: 'promotion {number}' }")],
    ['a NUL in the rule, which the step\'s shell would drop', small("{ topic: 'pro\u0000motion-{number}' }")],
    ['a line comment a carriage return ends', `${before}  // a note\r worktrees: { topic: 'promotion-{number}' },\n};\n`],
    ['a line comment a line separator ends', `${before}  // a note\u2028 worktrees: { topic: 'promotion-{number}' },\n};\n`],
    ['a division after a brace', `${before}  spare: 0 + {} / 1, worktrees: { topic: 'promotion-{number}' },\n};\n`],
  ];
  // Data literals alone, in the forms a config is written in: each is read as Node imports it.
  const accepted = [
    ['the config at this head', readFileSync(new URL('../rigger.config.mjs', import.meta.url), 'utf8')],
    ['a commented-out example rule before the rule', withTopic('promotion-{number}').replace(/^(\s*)worktrees\s*:/m, "$1// worktrees: { topic: 'example-{number}' },\n$&")],
    ['line endings of carriage return and line feed', withTopic('promotion-{number}').replace(/\n/g, '\r\n')],
    ['trailing commas', "export default {\n  list: [1, 'two', true, null,],\n  worktrees: { topic: 'promotion-{number}', },\n}\n"],
    // Each `{number}` in the rule names the card, as the topic contract replaces every one.
    ['repeated placeholders', "export default { worktrees: { topic: 'promotion-{number}-{number}' } };\n", (number) => `promotion-${number}-${number}`],
    ['comments in every gap', "/* a */ // b\nexport /* c */ default /* d */ { /* e */ worktrees /* f */ : /* g */ { topic /* h */ : /* i */ \"promotion-{number}\" /* j */ , } /* k */ } /* l */ ; // m"],
  ];
  for (const [form, config, worked] of accepted) assertFollowsImport(topicRun(config), form, worked);
  for (const [form, config] of refused) assertRefusedConfig(topicRun(config), form);
  assertRefusedConfig(topicRun(withTopic('promotion-{number}'), { link: true }), 'a rigger.config.mjs that links to a config');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main\'s config names no topic rule, the run fails, its log names rigger.config.mjs, and it opens nothing', () => {
  const world = standardWorld();
  commit(world, 'C', { 'rigger.config.mjs': 'export default {};\n' });
  publishMain(world);
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.ok(failedOutput(run).includes('rigger.config.mjs'), run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry is named as AGENTS.md, "Version control", requires, with the promotion card\'s number as its card', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  assert.match(path, new RegExp(`^docs/journal/\\d{4}-\\d{2}-\\d{2}-\\d{4}-${both.card.number}-[a-z0-9]+(?:-[a-z0-9]+)*\\.md$`));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry opens with an ABOUTME: header', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  // The plain form or the HTML comment form, each of which AGENTS.md admits for Markdown.
  assert.match(both.changes.fileAt(both.changes.head, path).split('\n')[0], /^(?:<!--\s*)?ABOUTME: \S/);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records each moved pin\'s old value', () => {
  const { entry, world } = distinctOldPins();
  for (const [key, old] of [['RIGGER_COMMIT', world.commits.P], ['SELF_HOSTING_COMMIT', world.commits.O]]) {
    // The value the entry labels as the pin's old one, in whatever column or line order it gives it.
    assert.deepEqual([...new Set(labelledValues(entry, key).old)], [old], `${key}\n${entry}`);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records each moved pin\'s new value', () => {
  const { entry, world } = distinctOldPins();
  for (const [key, old] of [['RIGGER_COMMIT', world.commits.P], ['SELF_HOSTING_COMMIT', world.commits.O]]) {
    // The value the entry labels as the pin's new one, in whatever column or line order it gives it.
    assert.deepEqual([...new Set(labelledValues(entry, key).new)], [world.commits.T], `${key}\n${entry}`);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('a promotion\'s journal entry records the release\'s tag', () => {
  const both = bothBehind();
  const [[, path]] = both.changes.journal;
  assert.match(both.changes.fileAt(both.changes.head, path), /(?:^|[^\w.])v0\.1\.1(?![\w.]*\d)/);
});

// Which pins move.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given one pin behind and the other at or ahead of the tagged commit, the pull request changes only the pin that was behind', () => {
  for (const other of ['T', 'A']) {
    const world = standardWorld({ pins: { RIGGER_COMMIT: other, SELF_HOSTING_COMMIT: 'P' } });
    const run = runRelease(world);
    const { pulls } = promotions(world);
    assert.equal(pulls.length, 1, run.log);
    const changes = changesOf(world, pulls[0]);
    assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.SELF_HOSTING_COMMIT]], other);
    assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits[other]);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main holds a pin ahead of the tagged commit while the tagged commit\'s own copy of it is behind, the pull request leaves that pin unchanged', () => {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'A', SELF_HOSTING_COMMIT: 'P' } });
  assert.match(gitIn(world.bare, 'show', `v0.1.1:${PINS.RIGGER_COMMIT}`), new RegExp(`RIGGER_COMMIT: ${world.commits.P}`), 'the premise: the tagged commit\'s own copy is behind');
  const run = runRelease(world);
  const { pulls } = promotions(world);
  assert.equal(pulls.length, 1, run.log);
  const changes = changesOf(world, pulls[0]);
  assert.equal(changes.pinAt(changes.head, 'RIGGER_COMMIT'), world.commits.A);
  assert.ok(!changes.status.some(([, path]) => path === PINS.RIGGER_COMMIT), JSON.stringify(changes.status));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main\'s pin file names a pin\'s key again, in a comment and in a job\'s env, the run reads and moves only the pin in the file\'s top-level env', () => {
  const world = standardWorld();
  const decoy = world.commits.A;
  const text = pinFile('RIGGER_COMMIT', world.commits.P)
    .replace(/^env:\n/m, `env:\n  # RIGGER_COMMIT: ${decoy}\n`)
    .replace(/^jobs:\n/m, `jobs:\n  decoy:\n    env:\n      RIGGER_COMMIT: ${decoy}\n`);
  assert.equal(text.split(decoy).length, 3, 'the premise: the file names the key twice beside its pin');
  commit(world, 'D', { [PINS.RIGGER_COMMIT]: text });
  publishMain(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  const [pull] = promotions(world).pulls;
  const head = gitIn(world.bare, 'show', `refs/heads/${pull.head.ref}:${PINS.RIGGER_COMMIT}`);
  assert.equal(head, text.replace(`  RIGGER_COMMIT: ${world.commits.P}`, `  RIGGER_COMMIT: ${world.commits.T}`));
  assert.equal(head.split(decoy).length, 3, 'the decoys are left as they were');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given main\'s pin file in a form whose value YAML may read otherwise than its pin line shows, the run fails, its log names the file, and it opens nothing', () => {
  const pin = (world) => pinFile('RIGGER_COMMIT', world.commits.P);
  const forms = [
    ['a second document holding another value', (world, text) => `${text}---\nenv:\n  RIGGER_COMMIT: ${world.commits.A}\n`],
    ['a merge key in the top-level env', (world, text) => text.replace(/^env:\n/m, `env:\n  <<: { RIGGER_COMMIT: ${world.commits.A} }\n`)],
    ['the top-level env anchored and aliased', (world, text) => text.replace(/^env:\n/m, 'env: &pins\n').replace(/^jobs:\n/m, 'aliased: *pins\njobs:\n')],
    ['a tag on the pin', (world, text) => text.replace(`RIGGER_COMMIT: ${world.commits.P}`, `RIGGER_COMMIT: !!str ${world.commits.P}`)],
    // YAML reads `KEY:value` as one plain string, not a key and its value.
    ['the key joined to its value by a colon alone', (world, text) => text.replace(`RIGGER_COMMIT: ${world.commits.P}`, `RIGGER_COMMIT:${world.commits.P}`)],
  ];
  for (const [form, change] of forms) {
    const world = standardWorld();
    const text = change(world, pin(world));
    assert.notEqual(text, pin(world), `the premise: ${form} changes the file`);
    commit(world, 'D', { [PINS.RIGGER_COMMIT]: text });
    publishMain(world);
    const run = runRelease(world);
    assert.equal(run.failed, true, `${form}\n${run.log}`);
    assert.ok(failedOutput(run).includes(PINS.RIGGER_COMMIT), `${form}\n${run.log}`);
    assertNothingOpened(world, `${form}\n${run.log}`);
  }
});

// What opens nothing.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release and no pin behind, the run opens nothing and its log names that no pin is behind', () => {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'T', SELF_HOSTING_COMMIT: 'A' } });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
  assert.match(run.log, /\bno pin\b[^\n]*\bbehind\b/i);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release whose tagged commit main does not reach, the run opens nothing and its log names the tagged commit', () => {
  const world = standardWorld();
  gitIn(world.source, 'checkout', '-q', '-b', 'side', world.commits.T);
  const side = commit(world, 'S', { 'package.json': `${JSON.stringify({ name: 'widgets', version: '0.1.2' }, null, 2)}\n` });
  gitIn(world.source, 'tag', 'v0.1.2', side);
  gitIn(world.source, 'push', '-q', world.bare, 'refs/tags/v0.1.2:refs/tags/v0.1.2');
  addRelease(world, { id: 1002, tag: 'v0.1.2' });
  const run = runRelease(world, { id: 1002 });
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
  assert.ok(run.log.includes(side), run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a published release whose tag is not v followed by package.json\'s version at the tagged commit, the run opens nothing and its log names the tag and the version', () => {
  const world = standardWorld({ tag: 'v0.1.2', version: '0.1.1' });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
  assert.match(run.log, /^(?=.*\bv0\.1\.2\b)(?=.*(?:^|[^v.\d])0\.1\.1\b).*$/m);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release event for a draft, the run opens nothing', () => {
  const world = standardWorld({ release: { draft: true } });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release event for a prerelease, the run opens nothing', () => {
  const world = standardWorld({ release: { prerelease: true } });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a prerelease edited to be neither a draft nor a prerelease, exactly one promotion card and one promotion pull request for the release are open afterwards', () => {
  const world = standardWorld({ release: { prerelease: true } });
  const first = runRelease(world, { action: 'published' });
  assertNothingOpened(world, first.log);
  changeForge(world, (state) => { state.releases[1001].prerelease = false; });
  const run = runRelease(world, { action: 'released' });
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.1', run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release event for a release the forge no longer holds, deleted or unpublished, the run opens nothing', () => {
  for (const gone of [(state) => { delete state.releases[1001]; }, (state) => { state.releases[1001].draft = true; }]) {
    const world = standardWorld();
    const run = startRun(world);
    changeForge(world, gone);
    run.finish();
    assert.equal(run.failed, false, run.log);
    assertNothingOpened(world, run.log);
  }
});

// What fails the run.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a pin line at main absent or naming no full 40-hex SHA, the run fails and its log names the file', () => {
  const absent = standardWorld();
  commit(absent, 'N', { [PINS.SELF_HOSTING_COMMIT]: pinFile('SELF_HOSTING_COMMIT', absent.commits.P).split('\n').filter((line) => !line.includes('SELF_HOSTING_COMMIT:')).join('\n') });
  publishMain(absent);
  for (const world of [absent, standardWorld({ pins: { RIGGER_COMMIT: 'P', SELF_HOSTING_COMMIT: 'abc123' } })]) {
    const run = runRelease(world);
    assert.equal(run.failed, true, run.log);
    assert.ok(failedOutput(run).includes(PINS.SELF_HOSTING_COMMIT), run.log);
    assertNothingOpened(world, run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a pin naming a commit whose ancestry the run cannot read, the run fails and its log names the pin', () => {
  const world = standardWorld({ pins: { RIGGER_COMMIT: 'f'.repeat(40), SELF_HOSTING_COMMIT: 'P' } });
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.ok(failedOutput(run).includes('RIGGER_COMMIT'), run.log);
  assertNothingOpened(world, run.log);
});

// Earlier runs for the release.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a release with an open promotion card and pull request, running again opens no second card or pull request', () => {
  const world = standardWorld();
  runRelease(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.1', run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the owner closed a release\'s promotion pull request unmerged, running again opens nothing and its log names the closed pull request', () => {
  const world = standardWorld();
  runRelease(world);
  const [pull] = forgeState(world).pulls;
  changeForge(world, (state) => { state.pulls[0].state = 'closed'; });
  const before = forgeState(world);
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assert.deepEqual([forgeState(world).issues, forgeState(world).pulls], [before.issues, before.pulls]);
  assert.match(run.log, new RegExp(`#${pull.number}\\b`));
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the owner closed a release\'s promotion card and no promotion pull request exists, running again opens nothing and its log names the closed card', () => {
  const world = standardWorld();
  changeForge(world, (state) => {
    state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.1', body: FIXED, state: 'closed', labels: [{ name: 'type:promotion' }] });
    state.next = 10;
  });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assert.equal(forgeState(world).issues.length, 1);
  assert.deepEqual(forgeState(world).pulls, []);
  assert.equal(branchExists(world, topicBranch(9)), false);
  assert.match(run.log, /#9\b/);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given an earlier run left some but not all of its writes, running again leaves exactly one promotion card and pull request for the release', () => {
  // A card alone, where the push was refused; a card and its branch, where the pull request was.
  for (const leftover of ['push', 'pull']) {
    const world = standardWorld();
    if (leftover === 'push') refusePushes(world);
    else changeForge(world, (state) => { state.refuse.pull = 422; });
    const first = runRelease(world);
    assert.equal(first.failed, true, first.log);
    assert.equal(promotions(world).open.length, 1, first.log);
    assert.equal(branchExists(world, topicBranch(promotions(world).open[0].number)), leftover === 'pull');
    if (leftover === 'push') refusePushes(world, false);
    else changeForge(world, (state) => { delete state.refuse.pull; });
    const run = runRelease(world);
    assert.equal(run.failed, false, run.log);
    assertOnePromotion(world, 'v0.1.1', run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given an open promotion card for a release whose tag contains another release\'s tag, a run for the other release opens that release\'s own card', () => {
  const world = standardWorld();
  changeForge(world, (state) => {
    state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.10', body: FIXED, state: 'open', labels: [{ name: 'type:promotion' }] });
    state.next = 10;
  });
  const run = runRelease(world);
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.1', run.log);
  assert.equal(forgeState(world).issues.find((issue) => issue.number === 9).state, 'open');
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a read of the release\'s existing promotion cards or pull requests fails, the run fails and its log names that read', () => {
  for (const [route, named] of [['cards', /\bcards?\b/i], ['pulls', /\bpull requests?\b/i]]) {
    const world = standardWorld();
    changeForge(world, (state) => {
      state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.1', body: FIXED, state: 'open', labels: [{ name: 'type:promotion' }] });
      state.next = 10;
      state.refuse[route] = 502;
    });
    const run = runRelease(world);
    assert.equal(run.failed, true, run.log);
    assert.match(failedOutput(run), named, run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a read of the release\'s existing promotion cards or pull requests fails, the run opens no promotion card or pull request', () => {
  for (const route of ['cards', 'pulls']) {
    const world = standardWorld();
    changeForge(world, (state) => {
      state.issues.push({ number: 9, title: 'Promote the live pins to v0.1.1', body: FIXED, state: 'open', labels: [{ name: 'type:promotion' }] });
      state.next = 10;
      state.refuse[route] = 502;
    });
    const run = runRelease(world);
    assert.equal(forgeState(world).issues.length, 1, run.log);
    assert.deepEqual(forgeState(world).pulls, [], run.log);
    assert.ok(!forgeState(world).calls.some((call) => call.method !== 'GET'), run.log);
    assert.equal(branchExists(world, topicBranch(9)), false);
  }
});

// Refusals of the forge.

/**
 * Makes the forge's git side refuse, or again accept, every push that creates or moves a branch: a
 * branch's lock file cannot be made in a directory no one may write. No hook runs, so the run's own
 * trace shows only what the run started.
 */
function refusePushes(world, refuse = true) {
  chmodSync(join(world.bare, 'refs', 'heads'), refuse ? 0o555 : 0o755);
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses minting the release App\'s token, the run fails and its log names the mint', () => {
  for (const route of ['installation', 'mint']) {
    const world = standardWorld();
    changeForge(world, (state) => { state.refuse[route] = 403; });
    const run = runRelease(world);
    assert.equal(run.failed, true, run.log);
    assert.match(failedOutput(run), /\bmint/i, run.log);
    assertNothingOpened(world, run.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses the push of the promotion branch, the run fails and its log names the push', () => {
  const world = standardWorld();
  refusePushes(world);
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.match(failedOutput(run), /\bpush/i, run.log);
  assert.ok(failedOutput(run).includes(topicBranch(1)), run.log);
  assert.deepEqual(forgeState(world).pulls, []);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses opening the promotion card, the run fails and its log names that write', () => {
  const world = standardWorld();
  changeForge(world, (state) => { state.refuse.card = 403; });
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.match(failedOutput(run), /\bcard\b/i, run.log);
  assertNothingOpened(world, run.log);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given the forge refuses opening the promotion pull request, the run fails and its log names that write', () => {
  const world = standardWorld();
  changeForge(world, (state) => { state.refuse.pull = 403; });
  const run = runRelease(world);
  assert.equal(run.failed, true, run.log);
  assert.match(failedOutput(run), /\bpull request\b/i, run.log);
});

// Races.

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given a merge to main moves a pin after the run reads it and before it pushes, the branch is based on the main the run read and moves only pins behind at that base', () => {
  const world = standardWorld();
  const read = world.commits.M;
  const run = startRun(world);
  run.untilFetched();
  assert.equal(run.failed, false, run.log);
  commit(world, 'X', { [PINS.SELF_HOSTING_COMMIT]: pinFile('SELF_HOSTING_COMMIT', world.commits.T) });
  publishMain(world);
  run.finish();
  assert.equal(run.failed, false, run.log);
  const { pulls } = promotions(world);
  const changes = changesOf(world, pulls[0]);
  assert.equal(changes.base, read);
  assert.deepEqual(changes.status.filter(([, path]) => !path.startsWith('docs/journal/')), [['M', PINS.RIGGER_COMMIT], ['M', PINS.SELF_HOSTING_COMMIT]]);
});

/**
 * A world whose `main` reaches three releases, at `T`, `U` and `V`, with both pins behind all
 * three: `v0.1.1`, `v0.1.2` and `v0.1.3`, or the `versions` given.
 */
function threeReleases(versions = ['0.1.1', '0.1.2', '0.1.3']) {
  const world = standardWorld({ tag: `v${versions[0]}`, version: versions[0] });
  // Refs kept in one table rather than one file each, so tags differing only in case stay
  // distinct on a file system that compares names without case, as they are on the forge.
  for (const repository of [world.source, world.bare]) gitIn(repository, 'refs', 'migrate', '--ref-format=reftable');
  for (const [name, version, id] of [['U', versions[1], 1002], ['V', versions[2], 1003]]) {
    commit(world, name, { 'package.json': `${JSON.stringify({ name: 'widgets', version }, null, 2)}\n` });
    gitIn(world.source, 'tag', `v${version}`, world.commits[name]);
    addRelease(world, { id, tag: `v${version}` });
  }
  publishMain(world);
  return world;
}

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given an earlier release\'s promotion is open, a later release\'s run leaves the earlier card and pull request open and unchanged', () => {
  const world = threeReleases();
  runRelease(world, { id: 1001 });
  const earlier = promotions(world, 'v0.1.1');
  const branch = gitIn(world.bare, 'rev-parse', `refs/heads/${earlier.pulls[0].head.ref}`).trim();
  const run = runRelease(world, { id: 1002 });
  assert.equal(run.failed, false, run.log);
  assertOnePromotion(world, 'v0.1.2', run.log);
  assert.deepEqual(promotions(world, 'v0.1.1'), earlier);
  assert.equal(gitIn(world.bare, 'rev-parse', `refs/heads/${earlier.pulls[0].head.ref}`).trim(), branch);
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given two runs for the same release, which its one concurrency group runs one after the other in either finishing order, exactly one promotion card and pull request exist for it', () => {
  // The forge runs a group's runs one at a time (Workflow syntax, `concurrency`), and one
  // release's runs share a group (the concurrency test above), so overlapping runs of one release
  // finish one after the other.
  for (const order of [['published', 'released'], ['released', 'published']]) {
    const world = standardWorld();
    const runs = order.map((action) => runRelease(world, { action }));
    for (const run of runs) assert.equal(run.failed, false, run.log);
    assertOnePromotion(world, 'v0.1.1', runs.map((run) => run.log).join(''));
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given two releases\' runs overlapping, in either finishing order, each release has exactly one promotion card and pull request', () => {
  for (const first of [1001, 1002]) {
    const world = threeReleases();
    const [one, two] = [first, first === 1001 ? 1002 : 1001].map((id) => startRun(world, { id }));
    while (!one.done || !two.done) {
      if (!one.done) one.step();
      if (!two.done) two.step();
    }
    for (const run of [one, two]) assert.equal(run.failed, false, run.log);
    for (const tag of ['v0.1.1', 'v0.1.2']) assertOnePromotion(world, tag, one.log + two.log);
  }
});

// Host reason: wiring; it runs the release job's step text under bash with git, openssl and node.
// Rigger decision: none; the release workflow is this repository's own and ships in no package (D36, notes).
test('given three releases published while the first one\'s run is in progress, each release has exactly one promotion card once every run has ended', () => {
  // As the forge queues runs (Workflow syntax, `concurrency`): it compares group names without
  // regard to case; a run whose group has one running waits, replacing any run already waiting
  // there, which then never runs; a run whose group has none running starts.
  const { concurrency } = releaseJob(releaseWorkflow());
  const groupOf = (id, tag) => substitute(concurrency.group, { github: { event_name: 'release', event: { action: 'published', release: { id, tag_name: tag } } } }).toLowerCase();
  for (const versions of [['0.1.1', '0.1.2', '0.1.3'], ['0.2.0-rc.A', '0.2.0-rC.a', '0.2.0-RC.A']]) {
    const world = threeReleases(versions);
    const tags = versions.map((version) => `v${version}`);
    const first = startRun(world, { id: 1001 });
    first.untilFetched();
    const waiting = new Map();
    const later = [];
    for (const [id, tag] of [[1002, tags[1]], [1003, tags[2]]]) {
      if (groupOf(id, tag) === groupOf(1001, tags[0])) waiting.set(groupOf(id, tag), id);
      else later.push(runRelease(world, { id }));
    }
    first.finish();
    for (const id of waiting.values()) later.push(runRelease(world, { id }));
    for (const run of [first, ...later]) assert.equal(run.failed, false, run.log);
    for (const tag of tags) assertOnePromotion(world, tag, [first, ...later].map((run) => run.log).join(''));
  }
});
