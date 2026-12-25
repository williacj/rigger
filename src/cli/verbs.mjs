// ABOUTME: The CLI surface: the verbs Rigger accepts, which of them have landed, what `--help`
// lists for them, and how a word that is no verb is refused.

import { pushAtReturn } from '../observation/push.mjs';
import { doctor as doctorOn } from './doctor.mjs';
import { init, isStarterArgument } from './init.mjs';
import { once } from './once.mjs';
import { pause } from './pause.mjs';
import { plan } from './plan.mjs';
import { report } from './report.mjs';
import { resume } from './resume.mjs';
import { run as runVerb } from './run.mjs';
import { setupBoard } from './setup-board.mjs';
import { setupGate } from './setup-gate.mjs';
import { verdict } from './verdict.mjs';
import {
  UNANSWERED_STATUSES, customSearchAttributes, namespaceDescription, readCredentials, statusOf, workerConnection,
} from '../substrate/temporal.mjs';

/**
 * The `doctor` verb, handed what its Temporal checks read through L0's Temporal adapter.
 * `doctor.mjs` cannot import the adapter itself, as `temporalChecks` there says.
 */
const doctor = (options) => doctorOn({
  ...options,
  temporalAdapter: { readCredentials, workerConnection, namespaceDescription, customSearchAttributes, statusOf, UNANSWERED_STATUSES },
});

/**
 * Every verb, in the order the README's "Install and usage" block lists them, each with the help
 * text this command shows for it.
 *
 * The README is the CLI contract (`AGENTS.md`, "What binds"), so it owns which verbs exist and in
 * what order; `test/cli.test.mjs` reads that block and holds this list to it. The help text beside
 * each verb is this command's own, except `doctor`'s, which that test holds to the README's comment
 * beside `doctor`, so that `--help` names every check `doctor` runs.
 */
export const VERBS = [
  ['init', 'write the core: a starter config with one example kind of work, its maker and judge, the agent settings, the hooks and the gate workflow; `init --starter engineering` adds the engineering roles and skills, with a config declaring them in place of the example'],
  [
    'doctor',
    'check Node, gh version, gh auth, agent CLI auth, config, Temporal Service, board reachability, board columns, board priority field, board sharing, gate check required, admission, launchd job',
  ],
  ['setup-board', 'create the board columns, fields, and labels'],
  ['setup-gate', "create the gate App once you confirm it in the browser, or take the one you name; write the gate's environment, variable and secret, and a public repository's event policy; for an App it created under your own account, wait for you to install it on the configured repository and check that it is installed there; and last, write the ruleset"],
  ['plan', 'show what the next run would pull, and what it refuses'],
  ['once', 'claim one card, provision its workspace and dispatch its maker, then exit'],
  ['run', 'claim cards and dispatch their makers until the board drains, or, while a clock trigger is declared, until stopped'],
  ['pause', 'stop admitting new cards; in-flight cards finish'],
  ['resume', 'reopen admission and close the status issue'],
  ['report', 'derive the signals from the event stream'],
  ['verdict', 'post your verdict on a pull request, once you confirm it'],
];

/**
 * The verbs whose milestone has landed, each with what running it does.
 *
 * Every verb the README lists is here. Exported because `test/cli.test.mjs` holds this list to the
 * README's both ways, and a list of landed verbs kept in the test would drift from this one.
 */
export const LANDED = { init, doctor, 'setup-board': setupBoard, 'setup-gate': setupGate, plan, once, run: runVerb, pause, resume, report, verdict };

/** The verbs that dispatch work, and the only ones handed L5's push (`R-RECORD-20`). */
const PUSHING = new Set(['once', 'run']);

/**
 * The verbs that read the words after them. Any other verb refuses a word, so that one it does not
 * read, such as a flag it never had, never runs it. `init` reads its starter arguments alone, and
 * writes the core whatever other word it is given but `--help` or `-h` first (`R-INIT-27`).
 */
const TAKES_WORDS = new Set(['init', 'setup-gate', 'verdict']);

/** What `--help` prints: one line per verb, the verb first. */
export function help(verbs = VERBS) {
  const width = Math.max(...verbs.map(([verb]) => verb.length));
  return [
    'Usage: rigger <verb>',
    '',
    'Verbs:',
    ...verbs.map(([verb, summary]) => `  ${verb.padEnd(width)}  ${summary}`),
    '',
  ].join('\n');
}

/**
 * What the command prints for these arguments, and the status it exits with.
 *
 * Awaited, because a landed verb may have to wait for something: `doctor` imports the consumer's
 * config, which is an ES module and so cannot be read any other way. A verb that answers without
 * waiting is awaited here too and costs nothing.
 */
export async function run(argv) {
  const [first, ...args] = argv;
  if (first === '--help') return { text: help(), code: 0 };
  if (!VERBS.some(([verb]) => verb === first)) {
    const said = first === undefined ? 'rigger: a verb is required' : `rigger ${first}: no such verb`;
    return { text: `${said}\n\n${help()}`, code: 1 };
  }
  // A starter argument decides, whatever stands beside it (`R-INIT-17`, `R-INIT-24`).
  const starting = first === 'init' && args.some(isStarterArgument);
  if (!starting && ['--help', '-h'].includes(args[0])) return { text: help(), code: 0 };
  if (args.length > 0 && !TAKES_WORDS.has(first)) {
    return { text: `rigger ${first}: it takes no words, and was given ${JSON.stringify(args[0])}, so it did nothing`, code: 1 };
  }
  // A verb is handed the words after it. Only `run` and `once` are handed L5's push, which each
  // hands `recording`: no other verb copies the record (`R-RECORD-20`; `ARCHITECTURE.md`, "When L5
  // pushes").
  if (Object.hasOwn(LANDED, first)) return LANDED[first]({ args, ...(PUSHING.has(first) ? { push: pushAtReturn() } : {}) });
}
