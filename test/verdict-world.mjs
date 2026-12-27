// ABOUTME: The world a test of the `verdict` verb runs it in: a fake forge behind a relay `gh` that
// can fail a named read, a consumer repository holding a config, and the verb run as its own
// process, at a pseudo-terminal or with standard input of each other kind. Test-only.

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, closeSync, existsSync, openSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { constants } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import rigger from '../rigger.config.mjs';
import { installFakeGh, seedRepository, WARMING } from './fake-gh.mjs';
import { gitIn, repositoryIn } from './git-repository.mjs';
import { shellQuote, warmed } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The command's own entry point, which every run of the verb here starts. */
export const RIGGER = join(ROOT, 'src', 'cli', 'rigger.mjs');

export const REPO = 'williacj/rigger';
export const CARD = 7;
export const PULL = 12;
export const BRANCH = `rigger-${CARD}`;
export const HEAD = 'c'.repeat(40);

/** The card's four acceptance items, as its body holds them, and that body. */
export const ITEMS = [
  'The verb prints its help.',
  'The verb exits 0 on `--help`.',
  'The help names every verb.',
  'Nothing is written to the board.',
];
export const BODY = `Why.\n\n## Acceptance\n\n${ITEMS.map((item) => `- ${item}`).join('\n')}\n`;

/** This repository's own config, with `change` overridden as given. */
export function configWith(change = {}) {
  const config = structuredClone(rigger);
  config.kinds.change = { ...config.kinds.change, ...change };
  return config;
}

/** A config as the module text a repository holds. */
export const moduleOf = (config) => `export default ${JSON.stringify(config, null, 2)};\n`;

/** An open pull request from the card's branch at `HEAD`, as the fake repository takes one. */
export const pullFrom = (facts = {}) => ({ number: PULL, head: BRANCH, sha: HEAD, base: 'main', ...facts });

/** The card's issue, as the fake repository takes one: a `change` card unless `labels` says otherwise. */
export const cardIssue = (facts = {}) => ({ number: CARD, title: 'Card seven', body: BODY, labels: ['type:change'], ...facts });

/**
 * The relay's answer for `args`: a read the control file names fails, as `gh` fails, without the
 * fake hearing of it; anything else is the fake's answer. A comment the fake created is answered
 * with the `html_url` GitHub answers such a create with (`POST /repos/{owner}/{repo}/issues/{n}/comments`
 * answers the comment's `html_url`, `https://github.com/<owner>/<repo>/pull/<n>#issuecomment-<id>` on a
 * pull request), which the fake does not model. Every command is logged, failed or not.
 */
export function relay(fake, controlPath) {
  const args = process.argv.slice(2);
  const control = JSON.parse(readFileSync(controlPath, 'utf8'));
  control.sent.push(args);
  const said = args.join(' ');
  const failing = control.faults.find((fault) => said.includes(fault.match) && (control.seen[fault.match] = (control.seen[fault.match] ?? 0) + 1) === fault.nth);
  writeFileSync(controlPath, JSON.stringify(control));
  if (failing) {
    process.stderr.write(`gh: the read failed, as the test asked (${failing.match})\n`);
    process.exitCode = 1;
    return;
  }
  const answered = spawnSync(fake, args, { encoding: 'utf8', env: process.env });
  let stdout = answered.stdout;
  const created = /^repos\/([^/]+\/[^/]+)\/issues\/(\d+)\/comments$/.exec(args[1] ?? '');
  if (created && args[3] === 'POST' && answered.status === 0) {
    const comment = JSON.parse(stdout);
    stdout = JSON.stringify({ ...comment, html_url: `https://github.com/${created[1]}/pull/${created[2]}#issuecomment-${comment.id}` });
  }
  process.stdout.write(stdout);
  process.stderr.write(answered.stderr);
  process.exitCode = answered.status ?? 1;
}

/**
 * A world for one test: a fake forge for `repo`, whose default branch `main` holds the config text
 * `main`, `null` for none, seeded with `issues`, `pullRequests` and `commentReplies` as the fake
 * repository takes them; a relay `gh` in front of it, beside an isolated directory of named tools
 * on the PATH the verb is given; and a consumer repository, the directory the verb runs
 * in, holding the config text `consumer`, `null` for none, `main`'s where it is not given.
 */
export function world({ main = moduleOf(configWith()), consumer, repo = REPO, issues = [cardIssue()], pullRequests = [pullFrom()], commentReplies } = {}) {
  const origin = repositoryIn('rigger-verdict-origin-', main === null ? { README: 'no config\n' } : { 'rigger.config.mjs': main });
  gitIn(origin, 'branch', '-M', 'main');
  const fake = installFakeGh(temporaryDirectory('rigger-verdict-fake-'), { repo, project: 6, board: { columns: ['Review'], items: [] }, origin });
  seedRepository(fake, { repo, issues, pullRequests, commentReplies });
  const path = temporaryDirectory('rigger-verdict-path-');
  const controlPath = join(path, 'control.json');
  writeFileSync(controlPath, JSON.stringify({ faults: [], seen: {}, sent: [] }));
  const gh = join(path, 'gh');
  const entry = `(process.argv.length !== 3 || process.argv[2] !== ${JSON.stringify(WARMING)}) && import(${JSON.stringify(import.meta.url)}).then(({ relay }) => relay(${JSON.stringify(fake.gh)}, ${JSON.stringify(controlPath)}));\n`;
  writeFileSync(gh, `#!${process.execPath}\n${entry}`);
  chmodSync(gh, 0o755);
  warmed(gh, [WARMING]);
  const held = consumer === undefined ? main : consumer;
  const cwd = repositoryIn('rigger-verdict-consumer-', held === null ? { README: 'no config\n' } : { 'rigger.config.mjs': held });
  const statePath = join(dirname(fake.gh), 'board.json');
  const control = () => JSON.parse(readFileSync(controlPath, 'utf8'));
  const where = {
    fake,
    cwd,
    path,
    gh,
    env: verbEnvironment(path, temporaryDirectory('rigger-verdict-home-')),
    /** Fails the `nth` command whose words hold `match`, counting from 1. */
    failing: (match, nth = 1) => {
      const held = control();
      held.faults.push({ match, nth });
      writeFileSync(controlPath, JSON.stringify(held));
    },
    /** Every command the relay was run with, oldest first. */
    sent: () => control().sent,
    /** The comments the fake holds on pull request `number`, as it holds them. */
    comments: (number = PULL) => JSON.parse(readFileSync(statePath, 'utf8')).repository.pullRequests.find((pull) => pull.number === number)?.comments ?? [],
    /** Changes what the fake repository holds, through `change`, handed the seed it answers from. */
    change: (change) => {
      const state = JSON.parse(readFileSync(statePath, 'utf8'));
      change(state.repository);
      writeFileSync(statePath, JSON.stringify(state));
    },
  };
  const real = realGhOn(where);
  if (real.length > 0) throw new Error(`a gh other than the relay is on the verb's PATH, in ${real.join(', ')}, so a test could reach the real forge`);
  return where;
}

/**
 * The directories the verb's PATH holds: the relay's first, then executable links for only the
 * tools the fixture needs. No host bin directory is exposed, even one holding Node beside `gh`.
 * `world` still refuses a non-relay `gh` anywhere on the environment's actual PATH.
 */
function verbPath(path) {
  const tools = temporaryDirectory('rigger-verdict-tools-');
  for (const [name, executable] of Object.entries({ node: process.execPath, git: '/usr/bin/git', cat: '/bin/cat', stty: '/bin/stty' })) {
    symlinkSync(executable, join(tools, name));
  }
  return [path, tools];
}

/**
 * The environment the verb is run under: that PATH, the scratch directory, and a home of its own
 * that holds nothing. A shell reads startup files from its home, and a runner's can put the real
 * `gh` ahead of the relay: bash reads `~/.bashrc` even under `-c` where its standard input is a
 * socket, which is what Node gives a child for a pipe (measured with macOS 27.0's /bin/bash,
 * 2026-10-19). An empty home holds no such file, and no `gh` credential either.
 */
const verbEnvironment = (path, home) => ({ PATH: verbPath(path).join(delimiter), HOME: home, TMPDIR: process.env.TMPDIR });

/** Every directory on the actual PATH, except the relay's, that holds a file named `gh`. */
export const realGhOn = (where) => where.env.PATH.split(delimiter).filter((directory) => directory !== where.path && existsSync(join(directory, 'gh')));

/**
 * The verb run as its own process with `args`, its standard input as `stdin` says: `{ text }`, a
 * pipe carrying that text; `{ file }`, that file opened; or `'ignore'`, `/dev/null`. It answers the
 * exit status and what it printed on each stream.
 */
export function run(where, args, { stdin = 'ignore' } = {}) {
  const input = typeof stdin === 'object' && stdin.file !== undefined ? openSync(stdin.file, 'r') : stdin === 'ignore' ? openSync('/dev/null', 'r') : 'pipe';
  try {
    const ran = spawnSync(process.execPath, [RIGGER, 'verdict', ...args], {
      cwd: where.cwd,
      env: where.env,
      encoding: 'utf8',
      input: typeof stdin === 'object' && stdin.text !== undefined ? stdin.text : undefined,
      stdio: [input, 'pipe', 'pipe'],
    });
    return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr };
  } finally {
    if (typeof input === 'number') closeSync(input);
  }
}

/** What the verb's question ends with, which the terminal waits for before it answers. */
export const ASKED = '[y/N] ';

/**
 * Runs `cat` and, once it has ended, writes to the file its first argument names whether a signal
 * or an exit ended it. It gives up its own standard input first, so `cat` alone holds what is typed
 * and a write after `cat` has ended fails at once. A shell cannot do both: `$?` spells a signal as
 * an exit status, and a shell that waits for `cat` keeps its input open.
 */
const CARRIER = 'defined(my $pid = fork) or die "fork: $!"; if (!$pid) { exec "cat"; die "cat: $!" } close STDIN; '
  + 'waitpid($pid, 0) == $pid or die "waitpid: $!"; open(my $to, ">", $ARGV[0]) or die "cat record: $!"; '
  + 'print $to ($? & 127 ? "signal " . ($? & 127) : "status " . ($? >> 8))';

const signalName = (number) => Object.keys(constants.signals).find((name) => constants.signals[name] === number) ?? `signal ${number}`;

/** How `cat` ended, as `CARRIER` recorded it at `record`. */
function catEnd(record) {
  const [, how, number] = /^(signal|status) (\d+)$/.exec(existsSync(record) ? readFileSync(record, 'utf8') : '') ?? [];
  if (how === undefined) return 'how it ended could not be told';
  return how === 'signal' ? `signal ${signalName(Number(number))}` : `status ${number}`;
}

/**
 * The verb run as its own process with `args` at a pseudo-terminal, which `script` opens and gives
 * as its standard input, standard output and standard error. `stty -onlcr` leaves each line ending
 * as the verb wrote it. Once the question has been printed, `atPrompt` runs, and then `answer` is
 * typed, a line and its ending; `null` types nothing and ends the input instead. `command`, the
 * verb's own command line unless given, is what runs at the terminal. Where the verb
 * ends before it asks, nothing is typed. It answers the exit status and everything the terminal
 * showed, the typed answer's echo included. Where a write to the child's input fails, it sends
 * nothing again and, once the child has closed, rejects with a record of the write's error, how the
 * child ended, what the terminal showed, the child's standard error and, on a Mac, how `cat` ended.
 *
 * macOS's BSD `script` needs a pipe rather than Node's socket stdin, so bash's process
 * substitution makes one through `cat`, run by `CARRIER`. The test ends the pipe when `script`'s output ends, so
 * `cat` ends with it. Bash reads no startup file (`--norc`, `--noprofile`), since one could put
 * another `gh` ahead of the relay. Ubuntu's util-linux tool accepts Node's socket directly,
 * takes a shell command with `-c`, and needs `-e` to return its status.
 */
export function atTerminal(where, args, { answer = 'y', atPrompt = () => {}, command = [process.execPath, RIGGER, 'verdict', ...args] } = {}) {
  const raw = join(where.path, 'raw.sh');
  if (!existsSync(raw)) {
    writeFileSync(raw, '#!/bin/sh\nstty -onlcr\nexec "$@"\n');
    chmodSync(raw, 0o755);
  }
  const terminal = process.platform === 'linux'
    ? ['/usr/bin/script', '-q', '-e', '-c', [raw, ...command].map(shellQuote).join(' '), '/dev/null']
    : ['/usr/bin/script', '-q', '/dev/null', raw, ...command];
  const record = join(where.path, 'cat-end');
  rmSync(record, { force: true });
  const throughCat = 'program=$1 record=$2; shift 2; exec "$@" < <(exec /usr/bin/perl -e "$program" "$record")';
  const launch = process.platform === 'linux' ? terminal
    : ['/bin/bash', '--norc', '--noprofile', '-c', throughCat, 'bash', CARRIER, record, ...terminal];
  const child = spawn(launch[0], launch.slice(1), {
    cwd: where.cwd,
    env: where.env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    let shown = '';
    let typed = false;
    let complained = '';
    let unwritten;
    child.on('error', reject);
    child.stdin.on('error', (error) => { unwritten ??= error; });
    child.stderr.on('data', (chunk) => { complained += chunk; });
    child.stdout.on('data', (chunk) => {
      shown += chunk;
      if (typed || !shown.endsWith(ASKED)) return;
      typed = true;
      try {
        atPrompt();
      } catch (error) {
        child.stdin.end();
        reject(error);
        return;
      }
      if (answer === null) child.stdin.end();
      else child.stdin.write(`${answer}\n`);
    });
    child.stdout.on('end', () => child.stdin.end());
    child.on('close', (status, signal) => {
      if (unwritten === undefined) {
        resolve({ status, shown, asked: typed });
        return;
      }
      reject(new Error([
        `atTerminal could not write to the child's input: ${unwritten.message}`,
        `the child: ${signal === null ? `status ${status}` : `signal ${signal}`}`,
        `the terminal showed:\n${shown}`,
        `the child's standard error:\n${complained}`,
        ...process.platform === 'linux' ? [] : [`cat: ${catEnd(record)}`],
      ].join('\n'), { cause: unwritten }));
    });
  });
}

/**
 * Whether the command `args` the relay was sent could change anything on the forge. Only a GraphQL
 * query and a REST request whose method is given as GET read; every other command is counted as a
 * write, whatever it is.
 */
export function isWrite(args) {
  if (args[0] === 'api' && args[1] === 'graphql') return !/^query=\s*(?:query\b|\{)/.test(args.find((word) => word.startsWith('query=')) ?? '');
  if (args[0] === 'api') {
    const at = args.findIndex((word) => word === '-X' || word === '--method');
    return at === -1 || args[at + 1] !== 'GET';
  }
  return true;
}

/**
 * Asserts the only writes the relay was sent are `confirmed` requests, each creating one comment on
 * pull request `pull`, and nothing that edits or deletes one (`R-VERDICT-12`).
 */
export function assertWrites(where, confirmed, pull = PULL) {
  const written = where.sent().filter(isWrite);
  assert.equal(written.length, confirmed, `the forge was sent ${written.length} writes, not ${confirmed}: ${JSON.stringify(written.map((args) => args.slice(0, 4)))}`);
  for (const args of written) {
    assert.deepEqual([...args.slice(0, 5), args[5]?.startsWith('body='), args.length], ['api', `repos/${REPO}/issues/${pull}/comments`, '-X', 'POST', '-f', true, 6]);
  }
}

/** What a run printed: everything a terminal showed, or both streams of a run with none. */
export const printed = (ran) => ran.shown ?? `${ran.stdout}${ran.stderr}`;

/**
 * Asserts `ran` posted nothing for a reason matching `reason`: it exited non-zero, said so naming
 * the reason, wrote nothing, and the comments on the pull request are those held `before` it.
 */
export function assertRefused(where, ran, before, reason) {
  assert.notEqual(ran.status, 0, printed(ran));
  assert.match(printed(ran), reason);
  assert.match(printed(ran), /nothing is posted/);
  assert.deepEqual(where.comments(), before);
  assertWrites(where, 0);
}
