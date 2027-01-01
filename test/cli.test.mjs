// ABOUTME: Tests the CLI surface against the README's "Install and usage" block, which is the
// CLI spec: which verbs `--help` lists, in what order, and that every one of them has landed.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, readlinkSync } from 'node:fs';
import { delimiter, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LANDED, VERBS, help } from '../src/cli/verbs.mjs';
import { seed } from './admission-world.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { repositoryIn } from './git-repository.mjs';
import { consumerRepository } from './once-consumer.mjs';
import { standInAgent } from './stub-claude.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { COLUMNS, FIELDS, PROJECT, REPO, card } from './verb-consumer.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...parts) => readFileSync(join(root, ...parts), 'utf8');
const manifest = JSON.parse(read('package.json'));

/** The command's own entry point, read out of the manifest rather than typed here. */
function entryPoint() {
  const bin = manifest.bin?.rigger;
  assert.ok(bin, 'the package declares no `rigger` command for `--help` to be a command of');
  return join(root, bin);
}

/** What the command prints and exits with, given these arguments. */
function rigger(...args) {
  const ran = spawnSync(process.execPath, [entryPoint(), ...args], { encoding: 'utf8' });
  assert.equal(ran.error, undefined);
  return { out: ran.stdout, err: ran.stderr, code: ran.status };
}

/**
 * A text's lines, whichever endings it arrived with. A checkout on Windows carries the README
 * with CRLF, so a reader that splits on the newline alone leaves a carriage return on every line
 * and matches nothing on that host.
 */
const linesOf = (text) => text.replace(/\r\n/g, '\n').split('\n');

/** One `## ` section of a markdown document, its own heading line dropped. */
function section(markdown, heading) {
  const lines = linesOf(markdown);
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  assert.notEqual(start, -1, `the document has no \`## ${heading}\` section`);
  const after = lines.slice(start + 1);
  const end = after.findIndex((line) => line.startsWith('## '));
  return (end < 0 ? after : after.slice(0, end)).join('\n');
}

/**
 * The verbs the README's "Install and usage" block lists, in the order it lists them.
 *
 * `AGENTS.md`'s authority table makes the README the CLI contract and its verb list the spec, so
 * this reads that block rather than holding a list of its own. The scope is the fenced block
 * inside the section, because the README names verbs in its prose too — Prerequisites mentions
 * `setup-board`, and Status mentions `report` — and prose is not the contract.
 *
 * Only the invoked verb is taken, never the rest of the line: the `#` comment beside each
 * invocation is help text, which the block's own note puts outside the match.
 */
export function usageVerbs(readme, packageName) {
  const verbs = usageLines(readme, packageName).map(({ verb }) => verb);
  assert.ok(verbs.length > 0, `no line in the block invokes \`npx ${packageName} <verb>\``);
  return verbs;
}

/**
 * Each invocation in the README's "Install and usage" block, as its verb and the `#` comment
 * beside it, in the order the block lists them. A line with no comment carries `undefined`.
 */
function usageLines(readme, packageName) {
  const block = section(readme, 'Install and usage').match(/```[a-z]*\n([\s\S]*?)```/);
  assert.ok(block, "the README's Install and usage section holds no command block");
  const name = packageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Whatever follows the verb up to a `#` is its arguments, and is skipped, so an invocation
  // carrying one still names its verb.
  const invocation = new RegExp(`^npx\\s+${name}\\s+([\\w-]+)[^#]*(?:#\\s*(.*?))?\\s*$`);
  return block[1]
    .split('\n')
    .map((line) => line.match(invocation))
    .filter(Boolean)
    .map(([, verb, comment]) => ({ verb, comment }));
}

/** The `#` comment beside one verb's invocation in the README's "Install and usage" block. */
export function usageComment(readme, packageName, verb) {
  const found = usageLines(readme, packageName).filter((line) => line.verb === verb);
  assert.equal(found.length, 1, `the README's block invokes \`${verb}\` ${found.length} times, not once`);
  assert.ok(found[0].comment, `the README's block carries no comment beside \`${verb}\``);
  return found[0].comment;
}

/**
 * The verbs `--help` lists, in the order it lists them.
 *
 * Each verb is the first word of its line, so what the line says after it is help text and none
 * of this check's business: the acceptance puts help text outside the verb match.
 */
export function helpVerbs(help) {
  return helpLines(help).map(({ verb }) => verb);
}

/** Each line of the verb list `--help` prints, as its verb and the description after it. */
function helpLines(help) {
  const lines = linesOf(help);
  const start = lines.findIndex((line) => line.trim() === 'Verbs:');
  assert.notEqual(start, -1, 'the help output holds no verb list');
  const listed = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) break;
    const [, verb, summary] = line.trim().match(/^(\S+)\s*(.*)$/);
    listed.push({ verb, summary });
  }
  return listed;
}

/** The description `--help` prints beside one verb. */
export function helpSummary(help, verb) {
  const found = helpLines(help).filter((line) => line.verb === verb);
  assert.equal(found.length, 1, `\`--help\` lists \`${verb}\` ${found.length} times, not once`);
  return found[0].summary;
}

test('--help lists exactly the verbs the README lists, in that order and no others', () => {
  // The defect this catches is the CLI's verb list drifting from the README's: a verb the README
  // gained and the CLI never did, one the CLI kept after the README dropped it, a misspelling, or
  // the order rearranged. The expected list is derived from the README on every run, so editing
  // the README moves this test rather than needing the test edited with it.
  const shown = rigger('--help');

  assert.equal(shown.code, 0, `\`rigger --help\` failed: ${shown.err}`);
  assert.deepEqual(helpVerbs(shown.out), usageVerbs(read('README.md'), manifest.name));
});

test("--help describes doctor in the words of the README's comment beside doctor", () => {
  // The defect this catches is `doctor` gaining a check that the README's line names and `--help`
  // does not, or the reverse. Only `doctor` is held to its comment. The expected text is read from the README on every run, so rewording the README's comment moves
  // this test rather than needing the test edited with it.
  const shown = rigger('--help');

  assert.equal(shown.code, 0, `\`rigger --help\` failed: ${shown.err}`);
  assert.equal(helpSummary(shown.out, 'doctor'), usageComment(read('README.md'), manifest.name, 'doctor'));
});

test("--help describes once and run in the words of the README's comments beside them", () => {
  // The defect this catches is `--help` saying either stops short of what the README says it does, as
  // where it says a verb that also judges and merges ends once the maker has run.
  const shown = rigger('--help');

  assert.equal(shown.code, 0, `\`rigger --help\` failed: ${shown.err}`);
  for (const verb of ['once', 'run']) {
    assert.equal(helpSummary(shown.out, verb), usageComment(read('README.md'), manifest.name, verb));
  }
});

test("--help describes setup-gate in the words of the README's comment beside setup-gate, the wait for the installation among them", () => {
  // The defect this catches is one of the two gaining what `setup-gate` does while the other keeps the
  // old line, as where only the README says the run waits for the owner to install the App.
  const shown = rigger('--help');

  assert.equal(shown.code, 0, `\`rigger --help\` failed: ${shown.err}`);
  const beside = helpSummary(shown.out, 'setup-gate');
  assert.equal(beside, usageComment(read('README.md'), manifest.name, 'setup-gate'));
  assert.match(beside, /wait for you to install it on the configured repository and check that it is installed there; and last, write the ruleset$/);
});

test('README presents the required forge check as the merge boundary', () => {
  const readme = read('README.md');
  const gateRow = readme.split('\n').find((line) => line.startsWith('| **The gate is mechanical**'));

  assert.match(readme, /the merge gate is enforced by a required check on the forge/);
  assert.match(gateRow, /required check on the forge refuses any merge into the default branch/);
  assert.match(gateRow, /fresh for both the head commit and the card's current acceptance/);
});

test("the readers take a verb's description from its own line, whatever that line says", () => {
  // The defect this catches is either reader answering with text of its own, or with another
  // verb's line, which would hold `doctor` to something other than the README's comment on it.
  const readme = readmeListing(['beta', 'alpha']);
  assert.equal(usageComment(readme, '@williacj/rigger', 'alpha'), 'what alpha does');

  const summaries = [['beta', 'what beta does'], ['alpha', 'alpha does something else']];
  assert.equal(helpSummary(help(summaries), 'alpha'), 'alpha does something else');
});

test('every landed verb is one the README lists, and every verb the README lists has landed', () => {
  // The defect this catches is the README's verb list and the CLI's drifting apart: a landed verb
  // the contract does not name, or a listed verb the CLI has nothing to run for.
  //
  // The names are read out of the CLI rather than kept here, and no verb is run, because running
  // one would run it against this checkout: `rigger()` above inherits this process's directory
  // (`R-SAFE-5`).
  const listed = usageVerbs(read('README.md'), manifest.name);
  for (const verb of Object.keys(LANDED)) {
    assert.ok(listed.includes(verb), `\`${verb}\` has landed, and the README's block lists no such verb`);
  }
  const unlanded = listed.filter((verb) => !Object.hasOwn(LANDED, verb));
  assert.deepEqual(unlanded, [], 'the README lists verbs that have not landed');
});

test('an argument that is no verb is refused rather than answered as a future verb', () => {
  // The verbs are the whole surface, so anything else has no milestone to wait for. The defect
  // this catches is a word that is no verb answered as one still to come: a typo told that it is
  // coming in a later milestone is told something untrue.
  const ran = rigger('banana');

  assert.notEqual(ran.code, 0);
  assert.doesNotMatch(ran.err, /not yet implemented/);
  assert.match(ran.err, /banana/);
});

test('the command with no verb at all asks for one, and lists them', () => {
  // The defect this catches is a missing argument read as a word: the branch above names what it
  // was given, and with nothing given it names the absence rather than `undefined`.
  const ran = rigger();

  assert.notEqual(ran.code, 0);
  assert.doesNotMatch(ran.err, /undefined/);
  assert.deepEqual(helpVerbs(ran.err), usageVerbs(read('README.md'), manifest.name));
});

/**
 * A README shaped like Rigger's, listing verbs that are not Rigger's.
 *
 * The verbs here are invented precisely so that this is not a second copy of the real list: what
 * it proves is that the reader reports whatever the document says.
 *
 * Two invocations are named where the contract is not. `loose` sits in another section, as the
 * real README names `setup-board` in Prerequisites and `report` in Status, and `stray` sits in
 * this section but outside the command block. A reader scoped to the document takes the first,
 * and one scoped to the section takes the second, so the fixture holds the scope to the block.
 */
function readmeListing(verbs, comment = (verb) => `what ${verb} does`) {
  return [
    '## Prerequisites',
    '',
    'npx @williacj/rigger loose runs in another section, which is not the contract.',
    '',
    '## Install and usage',
    '',
    '> The commands below are the target interface.',
    '',
    'npx @williacj/rigger stray is named in a note beside the block, not in it.',
    '',
    '```bash',
    ...verbs.map((verb) => `npx @williacj/rigger ${verb}   # ${comment(verb)}`),
    '```',
    '',
    '## Configuration',
    '',
    'One config file names the repository.',
  ].join('\n');
}

test('the verbs are read out of the README, so a README listing others reports those', () => {
  // This is the item that decides the design: the check reads the block rather than holding a
  // copy of what it says. The defects it catches are a reader that answers with a list of its own
  // whatever it is given, and one whose scope is wider than the block, which would make a verb
  // named anywhere in the README part of the contract.
  assert.deepEqual(usageVerbs(readmeListing(['beta', 'alpha']), '@williacj/rigger'), ['beta', 'alpha']);
});

test('an invocation that carries an argument still names its verb', () => {
  // The defect this catches is a reader that takes a verb only when a comment or the line's end
  // follows it: a verb the README shows with a flag would then drop out of the contract, and a CLI
  // missing that verb would pass the verb-list check.
  const readme = readmeListing(['init', 'run --once'], () => 'y');
  assert.deepEqual(usageVerbs(readme, '@williacj/rigger'), ['init', 'run']);
});

test('changing a verb help text moves neither side of the check', () => {
  // The acceptance puts help text outside the match, and both sides carry some: the `#` comment
  // beside each invocation in the README, and the summary beside each verb in `--help`. The
  // defect this catches is either reader matching on the line rather than extracting the verb,
  // which would make a reworded description a build failure.
  const verbs = ['beta', 'alpha'];
  const rewritten = (verb) => `${verb} does something else entirely now`;
  assert.deepEqual(
    usageVerbs(readmeListing(verbs, rewritten), '@williacj/rigger'),
    usageVerbs(readmeListing(verbs), '@williacj/rigger'),
  );

  const summaries = VERBS.map(([verb]) => [verb, rewritten(verb)]);
  assert.deepEqual(helpVerbs(help(summaries)), usageVerbs(read('README.md'), manifest.name));
});

/** Every entry under `directory` by its path: a link as its target, a directory as `dir`, and a file as its bytes. */
function treeOf(directory) {
  return Object.fromEntries(readdirSync(directory, { recursive: true }).sort().map((name) => {
    const path = join(directory, name);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return [name, `link:${readlinkSync(path)}`];
    return [name, stat.isDirectory() ? 'dir' : readFileSync(path, 'base64')];
  }));
}

/**
 * A consumer each verb would act in: a Ready card with its roles' agent files committed, a board
 * lacking every label its config declares, and admission open, or closed by the owner's pause where
 * `paused`. Its `gh` is the fake, and its `claude` the stand-in agent.
 */
function actingWorld({ paused = false } = {}) {
  const consumer = consumerRepository();
  if (paused) seed(join(consumer, '.rigger'), 'owner-a1.json');
  const fake = installFakeGh(temporaryDirectory('rigger-cli-gh-'), { repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] } });
  const agent = standInAgent();
  const board = join(dirname(fake.gh), 'board.json');
  // The directory above the repository holds its origin too, and is where the default root puts workspaces.
  const state = () => ({ files: treeOf(dirname(consumer)), board: JSON.parse(readFileSync(board, 'utf8')), agents: agent.runs() });
  const env = { ...process.env, PATH: agent.first([dirname(fake.gh), process.env.PATH].join(delimiter)) };
  return {
    state,
    // `once` and `run` take v0's inline per-card path, since this world serves no Temporal Service (#2043's grant).
    run: (...args) => spawnSync(process.execPath, [['once', 'run'].includes(args[0]) ? join(root, 'test', 'inline-rigger.mjs') : entryPoint(), ...args], { cwd: consumer, env, encoding: 'utf8', input: '' }),
  };
}

/** The verbs that take no words, and every verb but `init`, as #2002's "Terms" names them. */
const WORDLESS = ['doctor', 'setup-board', 'plan', 'once', 'run', 'pause', 'resume', 'report'];
const EACH = [...WORDLESS, 'setup-gate', 'verdict'];

test('the verbs that write, given no word, each act in the world the tests below hold still', () => {
  // The defect this catches is those tests passing over a world where no verb would have acted.
  for (const verb of ['once', 'run', 'setup-board', 'pause', 'resume']) {
    const world = actingWorld({ paused: verb === 'resume' });
    const { files, board: { writes }, agents } = world.state();
    world.run(verb);
    const after = world.state();
    assert.notDeepEqual({ files: after.files, writes: after.board.writes, agents: after.agents }, { files, writes, agents }, verb);
    if (['once', 'run'].includes(verb)) assert.equal(after.agents.length > 0, true, verb);
    if (verb === 'setup-board') assert.notDeepEqual(after.board.writes, writes);
  }
});

for (const flag of ['--help', '-h']) {
  test(`every verb but init, given ${flag}, prints what --help prints, exits 0 and acts on nothing`, () => {
    // The defect this catches is a verb run for someone who asked what it does: a card claimed, a
    // board written, or admission closed or reopened. Its request to the fake shows as a change too.
    const shown = rigger('--help').out;
    for (const verb of EACH) {
      const world = actingWorld({ paused: verb === 'resume' });
      const before = world.state();
      const ran = world.run(verb, flag);
      assert.deepEqual({ out: ran.stdout, err: ran.stderr, code: ran.status }, { out: shown, err: '', code: 0 }, verb);
      assert.deepEqual(world.state(), before, verb);
    }
  });
}

test('each verb that takes no words, given one or more, names the first, exits non-zero and acts on nothing', () => {
  // The defect this catches is a word dropped in silence: `once --dry-run` claimed a card. A
  // `--help` after another word is no request for help, because the first word is refused.
  const cases = [...WORDLESS.map((verb) => [verb, 'stray']), ...WORDLESS.map((verb) => [verb, '--dry-run', '--help']), ['once', '--dry-run']];
  for (const [verb, ...words] of cases) {
    const what = [verb, ...words].join(' ');
    const world = actingWorld({ paused: verb === 'resume' });
    const before = world.state();
    const ran = world.run(verb, ...words);
    assert.notEqual(ran.status, 0, what);
    assert.ok(ran.stderr.split('\n').some((line) => line.includes(verb) && line.includes(words[0])), `${what}: ${ran.stderr}`);
    assert.equal(ran.stdout, '', what);
    assert.deepEqual(world.state(), before, what);
  }
});

/** An empty repository, what is in it, and the command run there. */
function emptyRepository() {
  const dir = repositoryIn('rigger-cli-init-');
  return {
    state: () => treeOf(dir),
    run: (...args) => {
      const ran = spawnSync(process.execPath, [entryPoint(), ...args], { cwd: dir, encoding: 'utf8' });
      assert.equal(ran.error, undefined);
      return { out: ran.stdout, err: ran.stderr, code: ran.status };
    },
  };
}

test('rigger init --help and rigger init -h each print what rigger --help prints, exit 0 and write nothing', () => {
  // The defect this catches is files written into the repository of someone who asked what init does.
  const shown = rigger('--help').out;
  for (const words of [['--help'], ['-h'], ['--help', '--verbose']]) {
    const empty = emptyRepository();
    const before = empty.state();

    assert.deepEqual(empty.run('init', ...words), { out: shown, err: '', code: 0 }, words.join(' '));
    assert.deepEqual(empty.state(), before, words.join(' '));
  }
});

test('beside --help, a starter argument decides: init writes what the starter alone writes, and refuses one naming none', () => {
  // The defect this catches is the help printed, and nothing written or refused, for a command that
  // names a starter.
  const alone = emptyRepository();
  assert.equal(alone.run('init', '--starter', 'engineering').code, 0);
  const added = (world) => Object.keys(world.state()).filter((path) => !path.startsWith('.git/')).sort();
  assert.ok(added(alone).some((path) => path.endsWith('engineer.md')), added(alone).join('\n'));
  for (const help of ['--help', '-h']) {
    const given = emptyRepository();
    const wrote = given.run('init', help, '--starter', 'engineering');
    assert.equal(wrote.code, 0, wrote.err);
    assert.deepEqual(added(given), added(alone), help);

    const none = emptyRepository();
    const before = none.state();
    const refused = none.run('init', help, '--starter');
    assert.notEqual(refused.code, 0, refused.out);
    assert.match(refused.err, /a starter argument naming no starter.*--starter/);
    assert.deepEqual(none.state(), before, help);
  }
});

test('rigger --help\'s line for init names --starter engineering', () => {
  // The defect this catches is a starter nobody learns of from the command.
  const line = rigger('--help').out.split('\n').find((each) => each.startsWith('  init '));
  assert.ok(line.includes('--starter engineering'), line);
});
