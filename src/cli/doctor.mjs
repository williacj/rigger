// ABOUTME: The `doctor` verb: what it asks the tool that owns each fact, what it reports one line
// at a time, and the source tree it refuses to run against.

import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, isAbsolute, join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { types } from 'node:util';

import { gitEnvironment } from '../substrate/git-environment.mjs';
import { GH_MINIMUM, boardOf, readGhVersion, readSide } from '../substrate/forge/read.mjs';
import { COLUMNS, FORGE_TIMEOUT, readRunner } from '../substrate/forge/runners.mjs';
import { EVENT_REFUSED, NOT_STARTED, runCommand } from '../substrate/process.mjs';
import { ADAPTERS } from '../substrate/providers/adapters.mjs';
import { PIN, parsePin, pinnedText, refusingImports } from '../config/pin.mjs';
import { launchdExitTimeout, validate } from '../config/validate.mjs';
import { CONFIG } from './init.mjs';
import { STATE, recording } from './recording.mjs';
import { admission } from '../scheduling/admission.mjs';
import { repositoryReads } from '../substrate/forge/read.mjs';
import { GATE_CONTEXT } from '../workflow/gate.mjs';
import { loadedJob } from '../substrate/launchd.mjs';
import { printable } from '../substrate/printable.mjs';

/**
 * Runs a command through L0's process adapter and hands back what it answered: its exit code as
 * `status`, its output as text, and whether the timeout ended it. This is every authority the
 * guard, `doctor` and `init` ask but the forge, which `ghVersion` and `ghAuth` ask through the
 * forge adapter's read runner. The command runs in a group of its own, ended at `timeout`, and every process it
 * leaves is killed and recorded through `emitter`. A command that never started, and a kill the sink
 * refused, reject as the adapter rejects, each failure's `code` naming which.
 *
 * The environment is the one `gitEnvironment` hands a git child. A `doctor` run from inside a git
 * hook, a `git rebase --exec` or a `git bisect run` inherits variables naming the repository that
 * started it, and git honours those over the directory this verb was pointed at. Every authority
 * here is asked about a named directory, so none may be redirected by the environment.
 */
export async function asked(command, args, { emitter, timeout }) {
  const { exit, timedOut, stdout, stderr } = await runCommand({ command, args, cwd: process.cwd(), env: gitEnvironment(), timeout, emitter });
  return { status: exit, timedOut, stdout: stdout.toString('utf8'), stderr: stderr.toString('utf8') };
}

/**
 * How long the guard's `git`, `init`'s read of `origin`, and each agent CLI probe may run before
 * L0 kills its group. Every call that is not a dispatch passes the one L0 constant the forge
 * adapter states (the architect's ruling 2, (g), on #332), and a test passes a value of its own.
 */
export const CALL_TIMEOUT = FORGE_TIMEOUT;

/**
 * The package this code is part of, which is the source tree `R-SAFE-5` is about.
 *
 * Taken from this module's own location rather than from `process.argv[1]` or the working
 * directory, because neither answers where the running code lives: an installed bin is reached
 * through a symlink in `node_modules/.bin`, and Node resolves that symlink before it sets
 * `import.meta.url` — which is what makes an `npm link`ed engine resolve back to the checkout it
 * was linked from, as `AGENTS.md`'s "Self-hosting" section says it must.
 */
export const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * The same directory, spelled the way the filesystem spells it.
 *
 * Every comparison below is between real paths, because a path is a name and two names for one
 * directory are what a string comparison reads as two directories. Measured rather than reasoned,
 * each on the host it occurs on:
 *
 * - `git rev-parse --show-toplevel` answers `C:/Users/...` on Windows where `process.cwd()`
 *   answers `C:\Users\...`, so the two never compare equal unless both are resolved. Measured
 *   with git 2.55.0 on Windows 11;
 * - `realpathSync.native` answers the canonical casing on Windows, so a `c:\users\...` spelling
 *   of the checkout resolves to the `C:\Users\...` the same directory is listed under. Measured
 *   on the same host, where the lowercased path answered with the canonical one;
 * - on macOS `os.tmpdir()` answers `/var/folders/...` while the same directory resolves to
 *   `/private/var/folders/...`, `/var` being a symlink. Measured by CI on macOS, which redded on
 *   one path resolved and the other not where this host's filesystem had let the pair through.
 *
 * A path that is not there is resolved as far as it can be and the rest carried across. Resolving
 * only what exists whole is the asymmetry that makes two spellings of one tree compare unequal,
 * and on macOS that is the everyday case rather than an edge: `/var/folders/x` and
 * `/private/var/folders/x` are one directory, so a path this could not resolve is a path still
 * spelled the other way. CI found it, on a comparison this host's filesystem let through.
 */
export const real = (dir) => {
  const full = resolve(dir);
  try {
    return realpathSync.native(full);
  } catch {
    const above = dirname(full);
    // A root resolves to itself, which is what stops this where no segment can be read at all.
    return above === full ? full : join(real(above), basename(full));
  }
};

/**
 * Whether one directory is another or sits beneath it.
 *
 * `relative` rather than a prefix comparison, because a prefix reads a sibling whose name starts
 * with the same characters as a child: this repository's worktrees live in `rigger-worktrees/`
 * beside the `rigger/` checkout, and `'rigger-worktrees/card-34'.startsWith('rigger')` is true.
 * A worktree is where a dispatched maker works, so a check that refused one would refuse every
 * card this engine is built by. Only a first step of `..` itself leaves `outer`: a child whose
 * name begins with two dots, such as `..worktrees`, is inside it.
 */
export function within(outer, inner) {
  const step = relative(outer, inner);
  return step === '' || (step !== '..' && !step.startsWith(`..${sep}`) && !isAbsolute(step));
}

/**
 * Whether the tree being checked and the package doing the checking are one tree.
 *
 * Containment either way, because the two arrangements `R-SAFE-5` forbids sit either way about.
 * A run from inside the checkout — its root, or `docs/` beneath it — has the target within the
 * package. An engine installed into the target's own `node_modules` has the package within the
 * target, which is the arrangement where an agent clearing that directory deletes the runtime
 * mid-run. Equal paths are the plain case, and `within` reads them as either.
 */
export function sameTree(target, packageRoot = PACKAGE) {
  const [here, there] = [real(target), real(packageRoot)];
  return within(there, here) || within(here, there);
}

/**
 * The root of the repository a directory sits in, as git names it, as `{ root }`, or `{ root: null,
 * why }` where git names none, `why` saying in one line what git answered instead.
 *
 * Git owns what a repository is, so it is asked (`D16` rule 1). Null rather than the directory
 * handed in, because a fallback is this code answering the same question a weaker way: the whole
 * point of asking is that a run from `<repo>/src` is compared as `<repo>`, and a git that
 * declines must not narrow that back to `<repo>/src`. What to do about a tree git cannot name is
 * the caller's to decide, and `doctor` refuses rather than compares.
 *
 * Where git's answer can differ from the directory handed in, measured by asking rather than
 * reasoned about, with git 2.55.0: it walks up, so a run from `docs/` inside a checkout answers
 * the checkout; and a directory that is no repository answers 128 with nothing on stdout, which
 * is why the status is read before the output. A host with no git at all never starts it, and a
 * git its timeout ended answers nothing that can be read.
 *
 * Git is asked through L0 (`asked`), with `emitter` for L0's kills and `timeout` for the call, and
 * `ask` stands in for that in tests. A kill the sink refused rejects, as the adapter rejects.
 */
export async function repoRoot(dir, options = {}) {
  const { stdout, why, status } = await gitAnswer(['-C', dir, 'rev-parse', '--show-toplevel'], options);
  return why === undefined ? { root: real(stdout.trim()) } : { root: null, why, status };
}

/**
 * What git printed on standard output for `args`, as `{ stdout }`, where it ran and exited 0, or
 * `{ why }`, one line saying what it answered instead: that it could not be run, that its timeout
 * ended it, or the status it exited with and the first line it said.
 *
 * Git is asked through L0 (`asked`), with `emitter` for L0's kills and `timeout` for the call, and
 * `ask` stands in for that in tests. A kill the sink refused rejects, as the adapter rejects.
 */
export async function gitAnswer(args, { ask = asked, emitter, timeout = CALL_TIMEOUT } = {}) {
  const spelled = `\`${['git', ...args].join(' ')}\``;
  let said;
  try {
    said = await ask('git', args, { emitter, timeout });
  } catch (failure) {
    if (failure.code !== NOT_STARTED) throw failure;
    return { why: `${spelled} could not be run here: ${oneLine(failure.message)}` };
  }
  if (said.timedOut) return { why: `the timeout of ${timeout} ms ended ${spelled}` };
  if (said.status !== 0) return { why: `${spelled} exited ${said.status}: ${firstLine(said)}`, status: said.status };
  return { stdout: said.stdout };
}

/**
 * The one form of `engines.node` this reads: a single `>=` comparator over a dotted version.
 *
 * npm owns the range language, and this reads one comparator of it rather than restating the
 * whole. Where npm's answer can differ from this one (`D16` rule 3), measured by writing the
 * range and reading what comes back rather than reasoned about:
 *
 * - every other form npm accepts — `^20`, `20.x`, `>=20 <23`, `^20 || ^22` — is unread here, and
 *   a check that cannot read its floor says so rather than answering for a comparison it never
 *   made. `test/doctor.test.mjs` measures the four above;
 * - npm reads a prerelease as below the release of the same numbers, where the comparison below
 *   drops the tag, so a Node built as `25.0.0-pre` satisfies a `>=25` floor here and would not
 *   under npm. Unmeasured against npm: no command it ships answers this question on its own, and
 *   a guess about how it would answer is what `D16` rule 3 exists to refuse.
 */
const FLOOR = /^>=\s*(\d+(?:\.\d+)*)$/;

/** Whether a dotted version reaches a floor, each segment the floor names compared in turn. */
function reaches(running, floor) {
  const has = running.split('-')[0].split('.').map(Number);
  const wants = floor.split('.').map(Number);
  for (const [index, want] of wants.entries()) {
    const got = has[index] ?? 0;
    if (got !== want) return got > want;
  }
  return true;
}

/**
 * Whether the running Node reaches the floor this package declares.
 *
 * `package.json` owns the floor: it is what npm refuses an install against, so a number typed
 * here would be a second answer to a question already answered (`D16` rule 1). Nothing is copied
 * — the file is read at the moment the check runs — and the line names both numbers compared, so
 * a consumer reads the floor rather than being told a verdict about it.
 */
export function nodeVersion({ packageRoot = PACKAGE, running = process.versions.node } = {}) {
  const name = 'Node version';
  let declared;
  try {
    declared = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')).engines?.node;
  } catch (threw) {
    // A check that throws takes the whole report with it: the three checks below never run, and
    // a consumer setting Rigger up sees a stack trace where a line per check belongs. Every other
    // check here can say it could not look, and this one is no different.
    return { name, ok: null, detail: `the floor could not be read from \`package.json\`: ${wentWrong(threw)}` };
  }
  const floor = typeof declared === 'string' ? declared.trim().match(FLOOR) : null;
  if (!floor) {
    return {
      name,
      ok: null,
      detail: `\`engines.node\` says \`${declared}\`, which is no \`>=\` floor this reads, so `
        + `Node ${running} was compared against nothing`,
    };
  }
  return {
    name,
    ok: reaches(running, floor[1]),
    detail: `Node ${running} against the \`${declared}\` this package declares`,
  };
}

/**
 * The first thing a piece of text says, and nothing after it.
 *
 * Every detail in the report is one line, because the report is a line per check and a detail
 * that brought its own lines would break that shape wherever it landed — gh's account block and
 * a thrown error's stack are both several lines long.
 */
const oneLine = (text) => text.split('\n').map((line) => line.trim()).find(Boolean) ?? '';

/** What a command said, whichever stream it said it on, reduced to its first line. */
const firstLine = (said) => oneLine(`${said.stdout ?? ''}\n${said.stderr ?? ''}`);

/**
 * One line saying what a thrown value was, whatever kind of value it is.
 *
 * `throw` takes any value, and the consumer's config is the one input here that is arbitrary code
 * (`configValidity` below). Reading `.message` off it works only for the half of that input which
 * happens to be an `Error`: it is `undefined` for a thrown string or plain object and unreadable
 * on a thrown `null`, so reading it is a second throw — and that one escapes the check, `doctor`,
 * the surface and the bin, and costs a consumer every line of the report. A check that says it
 * could not look is the whole point of this file, and it cannot say that by throwing.
 *
 * Quoting the value is itself the consumer's code running: `String` calls a `toString` they
 * supplied and `JSON.stringify` a `toJSON`, either of which can throw in its turn. What is left
 * to say then is that it threw, which is still a line.
 */
const wentWrong = (threw) => {
  let said;
  try {
    const held = threw instanceof Error ? threw.message : threw;
    said = oneLine(String((typeof held === 'string' ? held : JSON.stringify(held)) || threw));
  } catch {
    said = '';
  }
  return said || 'a value it could say nothing about';
};

/**
 * Whether `gh` is authenticated, which is `gh auth status`'s answer and not this code's.
 *
 * `D16` rule 1: gh owns the fact. Its exit status is the whole of what is read — measured with
 * gh 2.96.0 as 0 authenticated and 1 not — and the line carries gh's own first line so a
 * consumer reads what to do about it. `--show-token` is never passed: it is the one argument
 * that would put a credential into a report (`AGENTS.md`, never log a secret), and the read
 * runner's allowlist admits the request only without it.
 *
 * It is a forge read, so it goes through the forge adapter's read runner, which names the command
 * (the architect's ruling on #214, R214-B4), with `emitter` for L0's kills. A `gh` L0 could not
 * start is reported as unasked, and every other failure of the call is the call's own to report.
 * `ask` stands in for the runner's spawn in tests.
 */
export async function ghAuth({ ask, emitter } = {}) {
  const name = 'gh authentication';
  let said;
  try {
    said = await readRunner(['auth', 'status'], { send: ask, emitter });
  } catch (failure) {
    if (failure.code !== NOT_STARTED) throw failure;
    return { name, ok: null, detail: `\`gh auth status\` could not be run here: ${oneLine(failure.message)}` };
  }
  return { name, ok: said.status === 0, detail: `\`gh auth status\` exited ${said.status}: ${firstLine(said)}` };
}

/**
 * Whether the installed gh is a release at or above the minimum Rigger requires, which is the
 * forge adapter's reading of `gh --version` reported by `versionLine`.
 *
 * The read goes through the forge adapter's read runner, as `ghAuth`'s does, with `emitter` for
 * L0's kills, and `ask` stands in for the runner's spawn in tests.
 */
export async function ghVersion({ ask, emitter } = {}) {
  try {
    return versionLine(await readGhVersion({ send: ask, emitter }));
  } catch (failure) {
    if (failure.code !== NOT_STARTED) throw failure;
    return versionLine({ unstarted: oneLine(failure.message) });
  }
}

/**
 * The `gh version` line for a version read, `readGhVersion`'s plain data or `{ unstarted }` naming
 * why gh could not be run, its version compared with the minimum number by number. A gh that
 * could not be run, exited non-zero, ran past its timeout, or named no release is reported as
 * unasked: no comparison was made. Every detail is one line.
 */
export function versionLine(read) {
  const line = (ok, detail) => ({ name: 'gh version', ok, detail });
  if (read.unstarted !== undefined) return line(null, `\`gh --version\` could not be run here: ${read.unstarted}`);
  if (read.timedOut) return line(null, `\`gh --version\` ran past its timeout of ${read.timeout} ms, and L0 ended it`);
  if (read.status !== 0) return line(null, `\`gh --version\` exited ${read.status}, so no version was read`);
  if (read.version === null) return line(null, `\`gh --version\` began \`${printable(read.line)}\`, which names no release as \`gh version <major>.<minor>.<patch>\`; Rigger requires gh ${GH_MINIMUM} or later`);
  const ok = reaches(read.version, GH_MINIMUM);
  return line(ok, ok ? `gh ${read.version} against the ${GH_MINIMUM} Rigger requires` : `gh ${read.version} is below the ${GH_MINIMUM} Rigger requires; install gh ${GH_MINIMUM} or later`);
}

/** The verdict a set of them folds to: unknown if any is, failed if any is, passed otherwise. */
const folded = (verdicts) => {
  if (verdicts.length === 0 || verdicts.includes(null)) return null;
  return !verdicts.includes(false);
};

/**
 * The adapters whose CLIs `doctor` asks for the consumer in `target`: those of every provider the
 * config it holds can dispatch, where that config earns no refusals, and every adapter in the map
 * otherwise, as where it is handed no `target` (the architect's ruling 18 on #467). A config can
 * dispatch each role's `provider` and `providerLabels` values, and each judge entry's fixed
 * provider and map values (`D24` rule 1). A consumer that uses no Codex sees no Codex line it
 * cannot act on (`R-OPTION-1`).
 */
async function adaptersAsked(target, options) {
  if (target === undefined) return ADAPTERS;
  const { config } = await consumerConfig(target, options);
  const refusals = config === undefined ? undefined : validate(config);
  if (refusals === undefined || refusals.length > 0) return ADAPTERS;
  const rules = Object.values(config.kinds).flatMap((kind) => kind.judges.flatMap((entry) => {
    if (typeof entry === 'string') return [];
    return typeof entry.provider === 'string' ? [entry.provider] : Object.values(entry.provider);
  }));
  const named = new Set([
    ...Object.values(config.roles).flatMap((role) => [role.provider, ...Object.values(role.providerLabels ?? {})]),
    ...rules,
  ]);
  return Object.fromEntries(Object.entries(ADAPTERS).filter(([provider]) => named.has(provider)));
}

/**
 * Whether each agent CLI is authenticated, which is that CLI's answer and not this code's.
 *
 * `D16` rule 1: each CLI owns whether it is signed in. Each adapter names the question in `auth`
 * and reads the answer with its own `signedIn`, which answers true, false, or unknown (the
 * architect's ruling 18 on #467), so this code holds no reader of any CLI's words. An answer the
 * adapter reads as neither is reported unread, never as a refusal.
 *
 * `adapters` are the adapters asked, where the caller hands them; otherwise those `adaptersAsked`
 * answers for `target`. Each CLI is asked through L0 (`asked`), with `emitter` for L0's kills and
 * `timeout` for the call. A CLI L0 could not start, or whose timeout ended it, is reported unread,
 * and a kill the sink refused rejects, as the adapter rejects. `ask` stands in for that in tests.
 */
export async function agentAuth({ ask = asked, adapters, target, emitter, timeout = CALL_TIMEOUT } = {}) {
  const name = 'agent CLI authentication';
  const verdicts = [];
  const lines = [];
  for (const adapter of Object.values(adapters ?? await adaptersAsked(target, { ask, emitter, timeout }))) {
    const [command, ...args] = adapter.auth;
    const spelled = `\`${[command, ...args].join(' ')}\``;
    let said;
    try {
      said = await ask(command, args, { emitter, timeout });
    } catch (failure) {
      if (failure.code !== NOT_STARTED) throw failure;
      verdicts.push(null);
      lines.push(`${spelled} could not be run here: ${oneLine(failure.message)}`);
      continue;
    }
    const state = said.timedOut ? undefined : adapter.signedIn(said);
    if (said.timedOut) {
      verdicts.push(null);
      lines.push(`the timeout of ${timeout} ms ended ${spelled}, so nothing was read from it`);
    } else if (typeof state !== 'boolean') {
      verdicts.push(null);
      lines.push(`${spelled} exited ${said.status} and said nothing its adapter reads as signed in or out, so nothing was read from it`);
    } else {
      verdicts.push(state);
      lines.push(`${spelled} says it is signed ${state ? 'in' : 'out'}`);
    }
  }
  return { name, ok: folded(verdicts), detail: lines.join('; ') };
}

/** The search attribute Rigger's runs carry their step in, which `doctor` asks the Namespace for (`R-CONFIG-21`). */
const STEP_ATTRIBUTE = 'RiggerStep';

/** The refusals to list search attributes that leave the third check unknown rather than failed (`R-CONFIG-21`). */
const UNLISTED = ['PERMISSION_DENIED', 'UNIMPLEMENTED'];

/**
 * The checks of the Temporal Service the config names, in order: whether `doctor` reaches it,
 * whether it holds the configured Namespace, and whether that Namespace registers `RiggerStep`
 * (`R-CONFIG-21`). Each reads the Service through the one before it, so a failure prints no line
 * for the checks after it. A config that names no `temporal` key, cannot be read or is refused has
 * none of these lines: the config check reports it.
 *
 * A start `R-CONFIG-20`, `R-CONFIG-23` or `R-CONFIG-24` would refuse fails the first check with the
 * refusal. The connection is a worker's, whose failure carries the transport's own reason, where
 * the client's says only that it could not connect before its deadline. `connectTemporal` stands in
 * for the SDK's connection in tests. The API key is never in a line: the refusals name the variable
 * and never what it holds, and each copy of the key in a failure the Service or the SDK reports is
 * replaced by the variable's name.
 *
 * `temporalAdapter` is L0's Temporal adapter, which the `doctor` verb hands in. This module does not
 * import it: `scripts/gate-check.mjs` imports this module, and the self-hosting workflow runs that
 * script from a tree with no dependency installed, where the adapter's Temporal SDK is absent.
 */
export async function temporalChecks({ target = process.cwd(), ask, emitter, temporalAdapter, connectTemporal } = {}) {
  const { config, problem } = await consumerConfig(target, { ask, emitter });
  if (problem || config?.temporal === undefined || validate(config).length > 0) return null;
  const { temporal } = config;
  const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
  const service = (ok, detail) => line('Temporal Service', ok, detail);
  if (temporalAdapter === undefined) return [service(null, 'the Service was not checked, because no Temporal adapter was handed to doctor')];
  const {
    readCredentials, workerConnection, namespaceDescription, customSearchAttributes, statusOf, UNANSWERED_STATUSES,
  } = temporalAdapter;
  const { refusals, credentials } = readCredentials(temporal, { root: target });
  if (refusals.length > 0) return [service(false, `a start would be refused: ${refusals.join('; ')}`)];
  // What a failure from the Service or the SDK says, with each copy of the API key in it replaced
  // by the variable's name: a Service or gateway may repeat a credential it refused, and the SDK
  // carries the Service's message into the error it throws. The key is replaced in the raw text,
  // before `wentWrong` trims it and keeps its first line, and so is its trimmed form and each of
  // its lines, so no part of it survives that formatting.
  const key = credentials.apiKey ?? '';
  const secrets = [...new Set([key, key.trim(), ...key.split(/\r\n|\r|\n/).map((part) => part.trim())])]
    .filter((secret) => secret !== '').sort((one, other) => other.length - one.length);
  const hidden = (text) => secrets.reduce((kept, secret) => kept.split(secret).join(`<the value of ${temporal.apiKeyEnv}>`), text);
  const said = (failure) => {
    if (secrets.length === 0) return wentWrong(failure);
    let raw;
    try {
      const held = failure instanceof Error ? failure.message : failure;
      raw = typeof held === 'string' ? held : JSON.stringify(held);
    } catch {
      raw = undefined;
    }
    return hidden(wentWrong(typeof raw === 'string' ? hidden(raw) : failure));
  };
  let connection;
  try {
    connection = await workerConnection(temporal, credentials, connectTemporal ? { connect: connectTemporal } : {});
  } catch (failure) {
    return [service(false, `${temporal.address} could not be reached: ${said(failure)}`)];
  }
  try {
    const lines = [service(true, `${temporal.address} is reached`)];
    const namespace = (ok, detail) => line('Temporal Namespace', ok, detail);
    try {
      await namespaceDescription(connection, temporal.namespace);
      lines.push(namespace(true, `the Service holds the Namespace ${temporal.namespace}`));
    } catch (failure) {
      lines.push(namespace(false, statusOf(failure) === 'NOT_FOUND' ? `the Service holds no Namespace ${temporal.namespace}`
        : `the Service did not describe the Namespace ${temporal.namespace}: ${said(failure)}`));
      return lines;
    }
    const stepLine = (ok, detail) => line(`Temporal ${STEP_ATTRIBUTE}`, ok, detail);
    try {
      const registered = (await customSearchAttributes(connection, temporal.namespace)).includes(STEP_ATTRIBUTE);
      lines.push(stepLine(registered, `the Namespace ${temporal.namespace} ${registered ? 'registers' : 'does not register'} the search attribute ${STEP_ATTRIBUTE}`));
    } catch (failure) {
      const status = statusOf(failure);
      if (UNLISTED.includes(status)) lines.push(stepLine(UNKNOWN, `the Service refused to list the Namespace's search attributes (${status}): ${said(failure)}`));
      else if (UNANSWERED_STATUSES.includes(status)) lines.push(stepLine(false, `the Service never answered the list of the Namespace's search attributes (${status})`));
      else lines.push(stepLine(false, `the Service did not list the Namespace's search attributes: ${said(failure)}`));
    }
    return lines;
  } finally {
    await connection.close();
  }
}

/**
 * Whether the config the consumer holds is one Rigger accepts, which is the validator's answer.
 *
 * `src/config/validate.mjs` decides what Rigger accepts, and every refusal it gives is carried
 * here word for word: a second reading of the config living in this file would be a second answer
 * to a question already answered, drifting from the first the day the validator gains a rule.
 *
 * The entry point refuses an import failure or a value that is not plain data before validation.
 * What the report carries is the first line of what went wrong, never the error: a
 * stack of Node's own frames tells a consumer nothing about the file they have to fix, and the
 * card asks for a line per check without one.
 */
export async function configValidity({ target = process.cwd(), ask, emitter } = {}) {
  const name = 'config validity';
  const { config, problem, commit } = await consumerConfig(target, { ask, emitter });
  if (problem) return { name, ok: false, detail: problem };
  const refusals = validate(config);
  const validated = commit === undefined ? 'the live config' : `the config at ${commit}, which \`${PIN}\` names`;
  return {
    name,
    ok: refusals.length === 0,
    detail: refusals.length === 0
      ? `\`${CONFIG}\` earns no refusals: validated ${validated}`
      : `\`${CONFIG}\` is refused, validating ${validated}: ${refusals.map(oneLine).join('; ')}`,
  };
}

/** The answer of each config file read in this process, by the real path of its directory. */
const held = new Map();

/**
 * The config in force in `target`, as `{ config }`, or `{ problem }` saying in one line why there is
 * none to read: the pin is refused, the file is not there, importing it threw, or its default export
 * is not plain data. Where `target` holds a config pin, the config is `rigger.config.mjs` at the
 * commit the pin names, read from `target`'s own repository, and the answer carries that `commit`
 * (`D38` rules 1 and 2). Where it holds none, the config is the live file. Every verb that reads the
 * config reads it here, so the one dynamic import of the consumer's code is this one, and it runs
 * once per file, or per pinned commit, and process: each later call answers a fresh copy of the
 * first answer (boundary rule 4). Git is asked through L0 with `emitter` and `timeout`, and `ask`
 * stands in for L0 in tests. A pinned config the validator refuses is a `problem`, except where
 * `judge` is false. Two callers pass that, each ruling on the config itself: the live settings'
 * re-read, because it judges the live settings it finds beside the settings the start read
 * (`ARCHITECTURE.md`, "Live settings"), and `init` given a starter, because a config refused for
 * nothing but placeholders is no failure there (`R-INIT-20`).
 */
export async function consumerConfig(target, options = {}) {
  const path = join(target, CONFIG);
  const file = join(real(target), CONFIG);
  const pin = join(real(target), PIN);
  if (existsSync(pin)) return pinnedConfig(target, pin, options);
  if (!held.has(file)) {
    let read;
    try {
      read = existsSync(path) ? copied((await import(pathToFileURL(path))).default)
        : { problem: `\`${CONFIG}\` is not in ${target}, and \`rigger init\` is what writes it` };
    } catch (threw) {
      read = { problem: `\`${CONFIG}\` could not be read: ${wentWrong(threw)}` };
    }
    held.set(file, read);
  }
  const { config, problem } = held.get(file);
  return problem ? { problem } : copied(config);
}

/**
 * The config the pin at `pin` names, as `consumerConfig` answers it, with the `commit` it names. The
 * commit's text is written alone into a directory of its own and imported there as a live config is,
 * with every import it makes of a module not built in refused, so no file of the working tree is
 * loaded. The validator rules on it here, because the refusal must name the commit, unless `judge` is false.
 */
async function pinnedConfig(target, pin, { judge = true, ...options }) {
  let parsed;
  try {
    parsed = parsePin(readFileSync(pin, 'utf8'));
  } catch (threw) {
    return { problem: `\`${PIN}\` could not be read: ${wentWrong(threw)}` };
  }
  if (parsed.problem) return { problem: parsed.problem };
  const { commit } = parsed;
  const kept = `${pin}@${commit}`;
  if (!held.has(kept)) {
    const read = await pinnedText(commit, CONFIG, (args) => gitAnswer(['-C', target, ...args], options));
    if (read.problem) return { problem: read.problem };
    const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));
    try {
      writeFileSync(join(directory, CONFIG), read.text);
      let loaded;
      try {
        loaded = await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory));
      } catch (threw) {
        loaded = { problem: `\`${CONFIG}\` could not be read: ${wentWrong(threw)}` };
      }
      held.set(kept, loaded);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
  const { config, problem } = held.get(kept);
  if (problem) return { problem: `\`${CONFIG}\` at ${commit}, which \`${PIN}\` names: ${problem}` };
  const refusals = judge ? validate(config) : [];
  if (refusals.length > 0) return { problem: `\`${CONFIG}\` at ${commit}, which \`${PIN}\` names, is refused: ${refusals.join('; ')}` };
  return { ...copied(config), commit };
}

/** How deep a config may nest: far past any extension point, and short of where a stack runs out. */
const DEPTH = 100;

/** `value` as `{ config }`, a plain-data copy, or `{ problem }` naming the part of it refused. */
function copied(value) {
  if (value === undefined) return { config: undefined };
  try {
    return { config: plain(value, 'default', []) };
  } catch (refused) {
    return { problem: refused };
  }
}

/**
 * `value`, found at `path` under the objects `within`, copied as plain data, or a throw of the line
 * naming what is not. Own list indices and enumerable object fields are read only where their
 * descriptors hold values. A Proxy is refused before any read, so no config code runs here.
 */
function plain(value, path, within) {
  const refuse = (what, at = path) => {
    throw `\`${CONFIG}\` holds ${what} at \`${at}\`, which is not plain data`;
  };
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : refuse(String(value));
  if (typeof value !== 'object') return refuse(value === undefined ? 'undefined' : `a ${typeof value}`);
  if (types.isProxy(value)) refuse('a Proxy');
  if (within.includes(value)) refuse('an object that holds itself');
  if (within.length > DEPTH) refuse(`an object or a list more than ${DEPTH} levels below the default export`);
  const list = Array.isArray(value);
  const prototype = Object.getPrototypeOf(value);
  if (list ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) refuse('an object neither plain nor a list');
  if (Object.getOwnPropertySymbols(value).length > 0) refuse('a Symbol key');
  const keys = Object.keys(value);
  const index = (key) => /^(0|[1-9][0-9]*)$/.test(key) && Number(key) < value.length;
  const step = (key) => (list && index(key) ? `[${key}]`
    : `.${/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : printable(JSON.stringify(key))}`);
  const copy = (key) => {
    const at = `${path}${step(key)}`;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === undefined) refuse('a hole', at);
    if (!('value' in descriptor)) refuse('an accessor', at);
    return plain(descriptor.value, at, [...within, value]);
  };
  if (list) {
    for (const key of keys) if (!index(key)) refuse('a property that is not an index', `${path}${step(key)}`);
    const answer = [];
    for (let key = 0; key < value.length; key += 1) answer.push(copy(String(key)));
    return answer;
  }
  const entries = keys.map((key) => [key, copy(key)]);
  return prototype === null ? Object.setPrototypeOf(Object.fromEntries(entries), null) : Object.fromEntries(entries);
}

/**
 * The failed line for the check `name`, whose forge read threw `threw`, carrying the adapter's
 * message. A kill the sink refused is no failed read, and is thrown on, told apart by its kind:
 * it stops `doctor` before its next call (the architect's ruling 3, §4, on #332).
 */
function failedRead(name, threw) {
  if (threw?.code === EVENT_REFUSED) throw threw;
  return { name, ok: false, detail: wentWrong(threw) };
}

/**
 * What the forge adapter's report of other repositories says of the board numbered `project`, or
 * null where the board holds nothing from outside the repository. It names the other repositories
 * and the count of items that cannot be read, and never the repository itself. `setup-board`
 * refuses in the same words.
 */
export function sharedWith(project, { repositories, unreadable }) {
  const said = [];
  if (repositories.length > 0) {
    said.push(`board ${project} holds issues or pull requests of ${repositories.length === 1 ? 'another repository' : 'other repositories'}: ${repositories.join(', ')}`);
  }
  if (unreadable > 0) said.push(`board ${project} holds ${unreadable} ${unreadable === 1 ? 'item it cannot read' : 'items it cannot read'}`);
  return said.length > 0 ? said.join('; ') : null;
}

/**
 * The forge adapter's reads on the board `config` names, or on `board` where it is given, which
 * is that board narrowed to fewer columns, each sent as `via` says: `send`, which stands in for the
 * read runner's spawn in tests, and `emitter`, the `L0` emitter for L0's kills.
 */
const readsOf = (config, via, board = config.board) => readSide({ repo: config.repo, ...board }, via);

/**
 * Whether the board the config names holds anything from outside the repository `repo` names,
 * which is the forge adapter's report and not this code's. An issue or pull request of another
 * repository means two engines share the board, and an item the engine's `gh` cannot read is not
 * the repository's (the architect's ruling on #285, comment 5835129833). A read that fails fails
 * the line, carrying the adapter's message.
 *
 * A config Rigger refuses, cannot read, or throws during validation names no board worth
 * reading, so the check answers null, sends nothing, and `doctor` prints no line for it. `ask`
 * stands in for the read runner's spawn in tests.
 */
export async function boardSharing({ target = process.cwd(), ask, emitter } = {}) {
  const name = 'board sharing';
  const { config, problem } = await consumerConfig(target, { ask, emitter });
  if (problem) return null;
  if (validate(config).length > 0) return null;
  let held;
  try {
    held = await readsOf(config, { send: ask, emitter }).readOtherRepositories();
  } catch (threw) {
    return failedRead(name, threw);
  }
  const shared = sharedWith(config.board.project, held);
  return { name, ok: shared === null, detail: shared ?? `board ${config.board.project} holds nothing from outside ${config.repo}` };
}

/**
 * Whether the board the config names can be read, which is the forge adapter's read side's
 * answer: it finds the board by its owner and number, and a read it cannot make fails the line,
 * carrying the adapter's message, which names the board and the owner the request addressed.
 */
async function reachability(config, via) {
  const name = 'board reachability';
  try {
    await readsOf(config, via).readFieldTypes();
  } catch (threw) {
    return failedRead(name, threw);
  }
  return { name, ok: true, detail: `board ${config.board.project} can be read` };
}

/**
 * A line per column the config declares, each saying whether its display name is an option of
 * the board's field holding the columns. Each is the forge adapter's column read of that one
 * column, so a line that fails carries the adapter's message, which names the column by key and
 * display name.
 */
async function columns(config, via) {
  const lines = [];
  for (const [key, display] of Object.entries(config.board.columns)) {
    const name = `board column ${key}`;
    try {
      await readsOf(config, via, { ...config.board, columns: { [key]: display } }).readColumns();
      lines.push({ name, ok: true, detail: `${display} is an option of board ${config.board.project}'s columns` });
    } catch (threw) {
      lines.push(failedRead(name, threw));
    }
  }
  return lines;
}

/** The type GitHub names a single-select field by, as the read side's field types carry it. */
const SINGLE_SELECT = 'SINGLE_SELECT';

/**
 * Whether the board holds the priority field the config declares: a single-select field of that
 * name, the field holding the columns among them, whose option names are exactly the declared
 * ones. Order is not compared, because the config's order is the ranking of whatever options the
 * board holds, and the board's own order ranks nothing. A config declaring no priority passes,
 * since no field is asked for.
 *
 * Only fields are read, never cards, so a card the read side refuses cannot decide this line.
 * Every field's name and type comes from the read side's typed field listing. A single-select
 * field's options come from its single-select field read, which leaves out the field holding the
 * columns; that field's options come from the board read `setup-board` takes them from.
 */
async function priority(config, via) {
  const name = 'board priority';
  const declared = config.board.priority;
  if (!declared) return { name, ok: true, detail: 'no priority field is declared, so every card ranks alike' };
  const field = `board ${config.board.project}'s field ${declared.field}`;
  const reads = readsOf(config, via);
  let held;
  try {
    const typed = (await reads.readFieldTypes()).find((each) => each.name === declared.field);
    if (!typed) return { name, ok: false, detail: `board ${config.board.project} has no field named ${declared.field}` };
    if (typed.type !== SINGLE_SELECT) {
      return { name, ok: false, detail: `${field} is a ${typed.type} field, not a single-select field` };
    }
    held = declared.field === COLUMNS
      ? (await boardOf('doctor', { repo: config.repo, ...config.board }, via)).columns.options.map((option) => option.name)
      : (await reads.readFields()).find((select) => select.name === declared.field).options;
  } catch (threw) {
    return failedRead(name, threw);
  }
  const unasked = held.filter((option) => !declared.options.includes(option));
  const missing = declared.options.filter((option) => !held.includes(option));
  const said = [];
  if (unasked.length > 0) said.push(`on the board and not in the config: ${unasked.join(', ')}`);
  if (missing.length > 0) said.push(`in the config and not on the board: ${missing.join(', ')}`);
  if (said.length > 0) return { name, ok: false, detail: `${field} holds options ${said.join('; ')}` };
  return { name, ok: true, detail: `${field} holds exactly the declared options` };
}

/**
 * The lines about the board the config names: whether it can be read, whether it holds each
 * declared column, and whether it holds the declared priority field. A config Rigger refuses,
 * cannot read or the validator refuses names no board worth reading, so it earns one line
 * saying the board was not checked, and nothing is sent.
 */
export async function boardChecks({ target = process.cwd(), ask, emitter } = {}) {
  const { config, problem } = await consumerConfig(target, { ask, emitter });
  let why = problem ? 'the config could not be read' : null;
  if (!why && validate(config).length > 0) why = 'the config was refused';
  if (why) return { name: 'board checks', ok: null, detail: `the board was not checked, because ${why}` };
  const via = { send: ask, emitter };
  return [await reachability(config, via), ...await columns(config, via), await priority(config, via)];
}

/**
 * What a check answered, in the words the report writes it with.
 *
 * Four verdicts and not two. A check that could not reach the tool it asks has not passed, and
 * saying so is the whole difference between a report a consumer can act on and one that claims
 * a green nobody measured. A check whose tool refused to answer it is unknown, which
 * `R-CONFIG-21` keeps for the Service's refusal to list search attributes.
 */
const SAYS = { true: 'ok', false: 'failed', null: 'not asked', unknown: 'unknown' };

/** The verdict of a check whose tool refused to answer it, which leaves the exit status as it is (`R-CONFIG-21`). */
const UNKNOWN = 'unknown';

/** The owner-provisioned names the gate workflow declares, guarded against the template in tests. */
export const GATE_ENVIRONMENT = 'gate';
const GATE_APP_ID = 'GATE_APP_ID';
const GATE_APP_PRIVATE_KEY = 'GATE_APP_PRIVATE_KEY';

/** The gate workflow `init` forks, by the path a `workflow_path` condition names it with. */
export const GATE_WORKFLOW = '.github/workflows/rigger-gate.yml';

/**
 * The events the gate workflow declares under `on:`, in its order, guarded against the template in
 * tests: the gate's events, as `setup-gate` and this line both take them.
 */
export const GATE_EVENTS = ['pull_request_target', 'issue_comment', 'issues'];

/** The gate's events that one `restrict_action_events` rule's allowed `events` lacks, in `GATE_EVENTS`' order. */
export const lackedEvents = (events) => GATE_EVENTS.filter((event) => !events.includes(event));

/** Whether a `workflow_path` pattern is one this check does not judge: a glob, or `~ALL`, which only `include` may hold. */
const unjudgedPattern = (pattern) => /[*?[\]{}!]/.test(pattern) || pattern === '~ALL';

/**
 * Whether `policy` covers the gate workflow: true, false, or the patterns coverage turns on that
 * this check does not judge. No `workflow_path` condition targets every workflow, and so does an
 * empty `include` or one holding `~ALL`, less what `exclude` names (GitHub's REST page for Actions
 * policies, read 2026-11-09).
 */
export function covers({ workflowPath }) {
  if (workflowPath === null) return true;
  const { include, exclude } = workflowPath;
  const unjudged = [];
  const every = include.length === 0 || include.includes('~ALL');
  if (!every && !include.includes(GATE_WORKFLOW)) {
    unjudged.push(...include.filter(unjudgedPattern));
    if (unjudged.length === 0) return false;
  }
  if (exclude.includes(GATE_WORKFLOW)) return false;
  unjudged.push(...exclude.filter(unjudgedPattern));
  return unjudged.length === 0 ? true : unjudged;
}

/**
 * The event-policy axis of the gate line (`ARCHITECTURE.md`, "What the owner provisions"), as
 * `{ unjudged, passes }`: what could not be judged, and what the line says where it passes. What
 * fails it is added to `faults`, the line's own. Only the repository's own policies are read. Any
 * covering active event rule that lacks one of the gate's events fails it, whatever another policy
 * allows. `obtain` makes each read, adding a failed one to `faults` and answering undefined.
 */
async function eventPolicyAxis(repo, obtain, faults) {
  const axis = { unjudged: [], passes: null };
  const held = await obtain('readVisibility');
  if (held === undefined) return axis;
  if (held.visibility !== 'public') return { ...axis, passes: `${repo} is ${held.visibility}, so no Actions event policy is required` };
  const policies = await obtain('readEventPolicies');
  if (policies === undefined) return axis;
  if (policies.length === 0) {
    if (held.owner === 'organization') {
      axis.unjudged.push(`${repo} holds no Actions event policy of its own, and only the repository's own policies were read, so one its organization or enterprise holds was not judged`);
    } else {
      faults.push(`${repo} is public and holds no Actions event policy of its own; add one that covers ${GATE_WORKFLOW} and allows its events (ARCHITECTURE.md, "What the owner provisions")`);
    }
    return axis;
  }
  const named = (policy) => `Actions event policy "${printable(policy.name)}"`;
  const judged = policies.map((policy) => ({ policy, covering: covers(policy), active: policy.enforcement === 'active' }));
  const lacking = [];
  for (const { policy, covering, active } of judged) {
    if (covering !== true || !active) continue;
    for (const events of policy.events) {
      if (lackedEvents(events).length > 0) lacking.push(`${named(policy)} covers ${GATE_WORKFLOW} and does not allow ${lackedEvents(events).join(', ')}`);
    }
  }
  if (lacking.length > 0) {
    faults.push(...lacking);
    return axis;
  }
  const notJudged = ({ policy, covering }) => covering.map((pattern) => `${named(policy)} has the workflow_path pattern ${printable(pattern)}, which was not judged against ${GATE_WORKFLOW}`);
  const unknown = judged.filter(({ covering, active }) => Array.isArray(covering) && active);
  const passing = judged.find(({ policy, covering, active }) => covering === true && active && policy.events.some((events) => lackedEvents(events).length === 0));
  if (passing) {
    const doubtful = unknown.filter(({ policy }) => policy.events.some((events) => lackedEvents(events).length > 0));
    if (doubtful.length > 0) axis.unjudged.push(...doubtful.flatMap(notJudged));
    else axis.passes = `${named(passing.policy)} covers ${GATE_WORKFLOW} and allows its events`;
    return axis;
  }
  if (unknown.length > 0) {
    axis.unjudged.push(...unknown.flatMap(notJudged));
    return axis;
  }
  const covering = judged.filter((each) => each.covering === true);
  const enforced = covering.filter((each) => each.active);
  if (enforced.length > 0) faults.push(...enforced.map(({ policy }) => `${named(policy)} covers ${GATE_WORKFLOW} and has no restrict_action_events rule allowing its events`));
  else if (covering.length > 0) faults.push(...covering.map(({ policy }) => `${named(policy)} covers ${GATE_WORKFLOW} but its enforcement is ${printable(policy.enforcement)}`));
  else faults.push(`no active Actions event policy of ${repo}'s own covers ${GATE_WORKFLOW}`);
  return axis;
}

/**
 * The required gate context, its environment, and the repository's own Actions event policy,
 * read only through L0's repository side. The line fails on any fault, is not asked where only
 * the event policy could not be judged, and passes otherwise.
 */
export async function gateCheck({ target = process.cwd(), ask, emitter } = {}) {
  const name = 'gate check required';
  const valid = await configValidity({ target, ask, emitter });
  if (valid.ok !== true) return { name, ok: null, detail: `the gate was not checked, because ${valid.detail}` };
  const { config } = await consumerConfig(target, { ask, emitter });
  const reads = repositoryReads({ repo: config.repo, ...config.board }, { send: ask, emitter });
  const faults = [];
  const obtain = async (read, ...args) => {
    try { return await reads[read](...args); }
    catch (error) { faults.push(failedRead(name, error).detail); }
  };
  const branch = await obtain('readDefaultBranch');
  const rules = branch ? await obtain('readEffectiveRules', branch.name) : undefined;
  const required = rules?.filter((rule) => rule.context === GATE_CONTEXT);
  if (required?.length === 0) faults.push(`${GATE_CONTEXT} is not required on ${branch.name}; add an active required-status-check rule`);
  const environment = await obtain('readEnvironment', GATE_ENVIRONMENT);
  if (environment === null) faults.push(`environment ${GATE_ENVIRONMENT} is absent, or not readable with this token`);
  let app;
  let appKnown = false;
  if (environment !== null) {
    app = await obtain('readEnvironmentVariable', GATE_ENVIRONMENT, GATE_APP_ID);
    const secret = await obtain('readEnvironmentSecret', GATE_ENVIRONMENT, GATE_APP_PRIVATE_KEY);
    if (secret === false) faults.push(`${GATE_APP_PRIVATE_KEY} is absent, or not readable with this token`);
    if (environment && environment.canAdminsBypass !== false) faults.push(`environment ${GATE_ENVIRONMENT} requires can_admins_bypass: false`);
    appKnown = typeof app === 'string' && /^[0-9]+$/.test(app);
    if (!appKnown && app !== undefined) faults.push(`${GATE_APP_ID} ${app === null ? 'is absent, or not readable with this token' : 'must hold decimal digits only'}`);
    const policy = environment?.deploymentBranchPolicy;
    if (environment?.policies === null) faults.push(`environment ${GATE_ENVIRONMENT}'s deployment-branch policy list is absent, or not readable with this token`);
    else if (environment && branch && (policy?.protectedBranches !== false || policy?.customBranchPolicies !== true || environment.policies?.length !== 1
      || environment.policies[0].type !== 'branch' || environment.policies[0].name !== branch.name)) {
      faults.push(`environment ${GATE_ENVIRONMENT}'s deployment-branch policy must admit only branch ${branch.name}`);
    }
  }
  for (const rule of required ?? []) {
    if (rule.integration_id === null) faults.push(`${GATE_CONTEXT} has a missing integration pin`);
    else if (environment !== null && !appKnown) faults.push(`${GATE_CONTEXT}'s integration pin was not judged against ${GATE_APP_ID}`);
    else if (environment !== null && BigInt(rule.integration_id) !== BigInt(app)) faults.push(`${GATE_CONTEXT} is pinned to integration ${rule.integration_id}, rather than the gate App`);
  }
  const { unjudged, passes } = await eventPolicyAxis(config.repo, obtain, faults);
  const said = [...faults, ...unjudged];
  return { name, ok: faults.length > 0 ? false : unjudged.length > 0 ? null : true, detail: said.length ? said.join('; ')
    : `${GATE_CONTEXT} is required on ${branch.name}; environment ${GATE_ENVIRONMENT}, ${GATE_APP_ID} and ${GATE_APP_PRIVATE_KEY} pass; ${passes}` };
}

/**
 * What a run of the checks prints, and the status it exits with.
 *
 * One line per check, the verdict first and then the check's own name, as `init` writes one line
 * per file under a heading that counts them. Zero only where every check passed or is unknown: a
 * check that failed and one that could not be run are both "not passed", and either leaves a
 * consumer with a Rigger that is not ready. An unknown check leaves the status as it is
 * (`R-CONFIG-21`).
 */
export function report(where, results) {
  const passed = results.filter((result) => result.ok === true).length;
  const width = Math.max(...Object.values(SAYS).map((said) => said.length));
  return {
    text: [
      `rigger doctor: ${passed} of ${results.length} checks passed in ${where}`,
      ...results.map((result) => `  ${SAYS[result.ok].padEnd(width)}  ${result.name}: ${result.detail}`),
    ].join('\n'),
    code: results.every((result) => result.ok === true || result.ok === UNKNOWN) ? 0 : 1,
  };
}

/**
 * The words that name one closer of a closed admission: its kind, its reason and its time. `once`,
 * `run`, `plan` and `doctor` each name a closer in them.
 */
export const closedBy = ({ kind, reason, time }) => `admission is closed by ${kind}: ${reason}; time ${time}`;

/** `printable`, as `once`, `run` and `resume` print text from outside the process (U109 rule 4). */
export { printable as outsideText };

/** The words that name one closer in `doctor`'s and `plan`'s output: `closedBy`'s, its reason printable. */
export const closerLine = (closer) => closedBy({ ...closer, reason: printable(closer.reason) });

/** The words that name one closer removed by `resume`, its reason printable. */
export const removedCloserLine = ({ kind, path, reason, time }) => `removed the ${kind} closer ${path}: ${printable(reason)}; time ${time}`;

/** The words that name each entry of an admission that cannot be read, by its path and cause. */
export const unreadableAdmission = (unreadable) => `admission cannot be read: ${unreadable.map(({ path, cause }) => `${printable(path)} (${printable(cause)})`).join(', ')}`;

/**
 * Admission in the repository `named`, as L3's module reads it from the state directory there:
 * open, closed naming each closer, or unreadable naming each entry it could not read. It reads
 * through `sink`, and a read records nothing.
 */
export const admissionIn = (named, sink) => admission({ directory: join(named, STATE), sink }).read();

/**
 * Whether admission is open, closed, or cannot be read (`R-SCHED-17`). It needs only the state
 * directory, so it reports where the config cannot be read. A closed admission passes, so it
 * leaves the exit status as it is; an unreadable one fails.
 */
export function admissionCheck({ target = process.cwd(), sink }) {
  const name = 'admission';
  const read = admissionIn(target, sink);
  if (read.state === 'unreadable') return { name, ok: false, detail: unreadableAdmission(read.unreadable) };
  return { name, ok: true, detail: read.state === 'open' ? 'admission is open' : read.closers.map(closerLine).join('; ') };
}

/** The label whose shipped template is bound to this value in tests. */
const LAUNCHD_LABEL = 'com.williacj.rigger';

/** The installed package containing a real program path, or null for a checkout or npx cache. */
function installedPackage(program) {
  for (let root = dirname(program); root !== dirname(root); root = dirname(root)) {
    if (!root.endsWith(`${sep}${join('node_modules', '@williacj', 'rigger')}`)) continue;
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    return manifest.name === '@williacj/rigger' && !root.split(sep).includes('_npx') ? root : null;
  }
  return null;
}

/** The label of the local Temporal Service's job (`D41` rule 9), whose shipped template is bound to this value in tests. */
const SERVICE_JOB_LABEL = 'com.williacj.rigger.temporal';

/**
 * Whether the local Temporal Service's job is loaded, where the host in `temporal.address` is
 * `127.0.0.1`. The job listens there alone, so no other host, `localhost` and `[::1]` among them,
 * gets this check (`D41` rule 9). A config that names no `temporal` key, cannot be read or is
 * refused has no line: the config check reports it.
 */
async function serviceJobCheck({ target, readLaunchdJob, emitter }) {
  const { config, problem } = await consumerConfig(target, { emitter });
  if (problem || config?.temporal === undefined || validate(config).length > 0) return null;
  if (!/^127\.0\.0\.1(?::\d*)?$/.test(config.temporal.address)) return null;
  const answer = (ok, detail) => ({ name: 'Temporal Service job', ok, detail: printable(detail) });
  try {
    return await readLaunchdJob(SERVICE_JOB_LABEL, { emitter }) !== null ? answer(true, `${SERVICE_JOB_LABEL} is loaded`)
      : answer(false, `${SERVICE_JOB_LABEL} is not loaded; install it as the README's "Installing the Temporal Service job" gives`);
  } catch (error) {
    if (error?.code === EVENT_REFUSED) throw error;
    return answer(null, `could not read whether ${SERVICE_JOB_LABEL} is loaded: ${wentWrong(error)}`);
  }
}

/**
 * The launchd checks, on macOS alone: `run`'s loaded job, and the local Temporal Service's job.
 * `readLaunchdJob` stands in for L0's read of a loaded job in tests.
 */
export async function launchdCheck({ target = process.cwd(), platform = process.platform, readLaunchdJob = loadedJob, emitter } = {}) {
  if (platform !== 'darwin') return null;
  return [await runJobCheck({ target, readLaunchdJob, emitter }), await serviceJobCheck({ target, readLaunchdJob, emitter })];
}

/** `run`'s loaded job's program and timeout, compared with the target's config. */
async function runJobCheck({ target, readLaunchdJob, emitter }) {
  const name = 'launchd job';
  const answer = (ok, detail) => ({ name, ok, detail: printable(detail) });
  let job;
  try {
    job = await readLaunchdJob(LAUNCHD_LABEL, { emitter });
  } catch (error) {
    if (error?.code === EVENT_REFUSED) throw error;
    return answer(null, `could not read the loaded job: ${wentWrong(error)}`);
  }
  if (job === null) return null;
  const faults = [];
  const sharedTree = 'the program and target share a tree (R-SAFE-5)';
  try {
    const program = realpathSync.native(job.program);
    if (!statSync(program).isFile()) faults.push('not a file');
    const inside = sameTree(target, program);
    if (inside) faults.push(sharedTree);
    const root = installedPackage(program);
    if (!inside && root && sameTree(target, root)) faults.push(sharedTree);
    if (!root) faults.push('the package name or layout does not match node_modules/@williacj/rigger outside npx cache');
  } catch (error) {
    faults.push(wentWrong(error));
  }
  const valid = await configValidity({ target, emitter });
  if (valid.ok !== true) return answer(faults.length ? false : null,
    `${job.program}; ${[...faults, `the bound could not be computed: ${valid.detail}`].join('; ')}`);
  const { config } = await consumerConfig(target, { emitter });
  const bound = launchdExitTimeout(config) / 1_000;
  if (job.exitTimeout < bound) faults.push('exit timeout is below the bound');
  return answer(faults.length === 0,
    `${LAUNCHD_LABEL}; ${job.program}; exit timeout ${job.exitTimeout} s; bound ${bound} s${faults.length ? `; ${faults.join('; ')}` : ''}`);
}

/**
 * The checks `doctor` runs: the Node version and the gh version, then gh authentication, agent
 * CLI authentication and config validity, then the board checks, and then board sharing, the required gate, admission and the launchd jobs. The forge
 * checks read only once the config earns no refusals.
 *
 * Each takes the same options and reads the ones it needs, so this list is the whole of what
 * decides which checks there are and what order they are reported in. A check answers one line,
 * a list of lines, or null, which has nothing to report and prints no line.
 */
export const CHECKS = [nodeVersion, ghVersion, ghAuth, agentAuth, configValidity, temporalChecks, boardChecks, boardSharing, gateCheck, admissionCheck, launchdCheck];

/**
 * What a verb named `verb` prints and exits with where `here` and the source tree this Rigger is
 * running from are one tree, as `sameTree` answers it (`R-SAFE-5`).
 */
export const sourceTreeRefusal = (verb, here) => ({
  text: `rigger ${verb}: ${here} is the source tree this Rigger is running from, and Rigger `
    + 'never runs against that (`R-SAFE-5`). Install the package outside this tree and run it '
    + 'from there.',
  code: 1,
});

/**
 * The repository a verb named `verb` was pointed at, as `{ named }`, or `{ refusal }`, what the
 * verb prints and exits with where that is the source tree this Rigger is running from, or a tree
 * git cannot name (`R-SAFE-5`). Nothing but git is asked before this answers, through L0 with
 * `emitter` and `timeout` (`repoRoot`), and a kill the sink refused rejects.
 */
export async function sourceTreeGuard(verb, { target = process.cwd(), packageRoot = PACKAGE, ask, emitter, timeout } = {}) {
  const { root: named, why } = await repoRoot(target, { ask, emitter, timeout });
  // The paths are compared whatever git said, so a tree the comparison can name is named
  // precisely even where git declines — a run from inside the installed package is the case.
  const here = named ?? real(target);
  if (sameTree(here, packageRoot)) return { refusal: sourceTreeRefusal(verb, here) };
  // A tree git cannot name is refused rather than checked, because the comparison above is only
  // as good as the name it was given: asked about `<repo>/src` rather than `<repo>`, it answers
  // that an engine in `<repo>/node_modules` is a different tree, and the run goes ahead with the
  // runtime inside the directory being checked. Refusing one tree too many costs a message;
  // refusing one too few costs the runtime mid-run, which is what `R-SAFE-5` is for.
  if (named === null) {
    return {
      refusal: {
        text: `rigger ${verb}: git names no repository at ${here} (${why}), so Rigger cannot tell it from the `
          + 'source tree this Rigger is running from, and it never runs against that (`R-SAFE-5`). '
          + 'Run it in a git repository, with git on the path.',
        code: 1,
      },
    };
  }
  return { named };
}

/**
 * The repository a verb named `verb` serves, settled for the sink `recording` opened: the guard
 * asks git with an `L0` emitter on `sink`, and where it accepts the target, `name` names the state
 * directory there, which writes every event the sink held. As `{ named }`, or `{ refusal }`, what
 * the verb prints and exits with where the guard refused, or where the state directory refused
 * what the sink held, which names each held event not yet recorded. The sink still holds those,
 * and its next append writes them first (`R-RECORD-9`).
 */
export async function settled(verb, { sink, name }, options = {}) {
  const guarded = await sourceTreeGuard(verb, { ...options, emitter: sink.emitter({ layer: 'L0' }) });
  if (guarded.refusal) return guarded;
  try {
    name(guarded.named);
  } catch (refused) {
    return { refusal: { text: `rigger ${verb}: ${refused.message}`, code: 1 } };
  }
  return guarded;
}

/**
 * What the command prints for a `doctor` run, and the status it exits with. Each check is handed
 * an `L0` emitter on the sink `recording` opens, for L0's kills in the forge calls it makes.
 */
export const doctor = (options) => recording((opened) => checking(opened, options));

/** `doctor`'s work, recording through the sink `opened` holds once `settled` has named its state directory. */
async function checking(opened, {
  target = process.cwd(), packageRoot = PACKAGE, ask, checks = CHECKS, platform = process.platform, readLaunchdJob, temporalAdapter, connectTemporal,
} = {}) {
  const { named, refusal } = await settled('doctor', opened, { target, packageRoot, ask });
  if (refusal) return refusal;
  const emitter = opened.sink.emitter({ layer: 'L0' });
  const results = [];
  for (const check of checks) {
    try {
      results.push(await check({ target: named, packageRoot, ask, emitter, sink: opened.sink, platform, readLaunchdJob, temporalAdapter, connectTemporal }));
    } catch (failure) {
      // A kill the sink refused stops the verb before its next call, and is never a failed check
      // (the architect's ruling 3, §4, on #332): the failure's kind says so, not its message.
      if (failure.code !== EVENT_REFUSED) throw failure;
      return { text: `rigger doctor: ${failure.message}`, code: 1 };
    }
  }
  return report(named, results.flat().filter((result) => result !== null));
}
