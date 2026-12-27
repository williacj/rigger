// ABOUTME: L0's provider adapter for Codex: every fact Rigger holds about the `codex` CLI, the skill
// probe it runs, and the command line, standard input and environment that run one role's agent
// file in one directory under a Codex home of the dispatch's own.

import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { atStart } from '../process.mjs';
import { startFailure } from '../process.mjs';

import { gitEnvironment } from '../git-environment.mjs';
import { runUntilStopped } from '../process.mjs';

// Measured from dispatch d-796876a3's stderr (#1433): max_chars=1048576.
// Codex counts characters; Rigger counts UTF-8 bytes, conservatively for non-ASCII text.
// provider-codex-live.test.mjs proves refusal above this limit only, never acceptance below it.
export const promptLimit = 1048576;

/*
 * Every flag and setting here is grounded in #473's report, `docs/spikes/what-headless-sessions-
 * load.md`, measured with codex-cli 0.159.2 and cited below by its run labels, in #519's report,
 * `docs/spikes/how-a-judge-reaches-head.md`, and in the architect's rulings 4, 5 and 18 on #467.
 * The flags this module passes, read beside `codex exec --help` at codex-cli 0.159.2 (engineer 17):
 * `exec`, `--json`, `-C`, `--add-dir`, `-m`, `-c` and `--disable`. None of them is one of the
 * flags that widen what the directory's own declaration says of the sandbox, approval or network:
 * `-s`, `--approve-for-me`, `--dangerously-bypass-approvals-and-sandbox`,
 * `--dangerously-bypass-hook-trust`, `--enable` and `--ignore-rules`. The `-c` keys it sets are
 * the model's effort, the agent file and the skill toggles, none of them a sandbox, approval or
 * network key. `--add-dir` names a writable root, which only a `workspace-write` sandbox the
 * declaration chose honours (#519's x3 to x5).
 *
 * Where `codex`'s answer can differ from what this module expects (`D16` rule 3), measured with
 * codex-cli 0.159.2 by #473's report and #519's report. The gated live run,
 * `test/provider-codex-live.test.mjs`, re-measures them with the owner's credentials; its run at
 * `c63a27a` on 2026-10-04 is the one cited below (#489).
 *
 * - **The home.** `CODEX_HOME` names the directory Codex reads its `config.toml`, its
 *   credentials and its bundled skills from, and writes its rollouts under (r1-x16). A version
 *   that ignores it reads the owner's own home, plugins and computer-use server included.
 * - **The declaration.** A directory's `.codex/config.toml` is read only where the directory is
 *   trusted, and the trust entry lives in the user's configuration (r1-x5, r1-x13). The home's
 *   `config.toml` is read with no trust (r1-x16), so the declaration is copied there. A version
 *   that stops loading MCP servers or instructions from it breaks the route (ruling 18).
 * - **The credentials.** The home's `auth.json` is a symbolic link to the owner's. Codex's own
 *   credential write went through such a link (r1-login-through-link). The live run at `c63a27a`
 *   kept the link, with no regular `auth.json` and no token value in any file of the home, but no
 *   token refresh happened during it, so whether a refresh writes through the link is still
 *   unobserved. A version whose refresh replaces the link with a file leaves a copy of the
 *   credentials in the scratch directory (`R-SAFE-1`).
 * - **Plugins, apps and the host's browser and desktop.** `--disable plugins` withheld every
 *   plugin, the owner's computer-use server among them (r1-x44); `--disable apps` withheld
 *   `request_plugin_install` (x41). `HOST_FEATURES` is the list of features #473 found reaching the
 *   owner's browser or desktop; disabling them removed nothing measurable (r1-x45, r1-x42), and they
 *   are disabled under `D16` rule 3 so that a version in which one acts alone is held off too.
 * - **The agent file.** `-c developer_instructions=<the file>` carried a 4,057-word file whole,
 *   frontmatter included, as one developer message (r1-x30). The frontmatter never needed
 *   stripping for the end marker to arrive (x28 to x30), so it is not stripped (O16).
 * - **The prompt.** With no prompt argument, `codex exec` reads the prompt from standard input
 *   (x34), and exits 1 on an empty one (r1-x35).
 * - **A maker's git directories.** Exact writable roots for the linked worktree's git directory
 *   and common `objects`, `refs` and `logs` override the git-metadata write refusal without
 *   granting common `hooks` or `config`. The architect measured this with `codex sandbox` and
 *   `writable_roots`, at codex-cli 0.164.0 on the Mini and 0.166.0 on the laptop, on 2026-11-05
 *   (#1230, at `40ecb3f8`). The gated maker run checks the same behaviour through `--add-dir`.
 *   A release dropping that exact-root override reverses the choice to a separate git directory;
 *   a documented Codex setting for git writes replaces these explicit roots.
 * - **The process table and setuid programs.** The sandbox refuses `/bin/ps`, `pgrep`, `sysctl`
 *   and `sudo` to processes inside a session on macOS, measured with codex-cli 0.164.0 on the
 *   Mini and 0.166.0 on the laptop (#1230, row M17, 2026-11-05). A consumer's hook, test or build
 *   needing them cannot pass there; this repository's pre-commit suite meets that limit (M5a).
 *   A release permitting those operations would require re-measuring the limit.
 * - **The tiers.** `-m gpt-6.1-sol` with `model_reasoning_effort` `medium` resolved to that model
 *   and effort in the rollout, and `high` to `high` (r1-x37, r1-x38).
 * - **The bundled `.system` skills.** They are written into every fresh home (ruling 4) and
 *   reported by the probe from outside the directory, so they are withheld with every other such
 *   skill. Withholding them is optional (O18).
 * - **A `skills.config` the declaration holds.** The `-c skills.config` override replaces the
 *   declaration's own list rather than adding to it, so a consumer's own skill toggles do not
 *   reach the session. Not measured; a judgment from how `-c` replaces a key.
 */

/** The provider name a role's `provider` key names this adapter by. */
export const name = 'codex';

/**
 * How Codex is asked whether it is signed in (`D16` rule 1): `codex login status`, whose words
 * `signedIn` reads.
 */
export const auth = ['codex', 'login', 'status'];

/** The directory, under a consumer's repository, Codex reads its project configuration from (#473's report, r1-x10). */
export const assets = '.codex';

/**
 * The model each tier Rigger fixes selects (`O4`), with the effort `EFFORT` gives it, as #473's
 * report recommends (r1-x37, r1-x38).
 */
export const tiers = { standard: 'gpt-6.1-sol', high: 'gpt-6.1-sol' };

/** The `model_reasoning_effort` each tier selects beside its model. */
const EFFORT = { standard: 'medium', high: 'high' };

/**
 * Codex's words for a signed-in and a signed-out account, as `codex login status` writes them to
 * standard error: a copy of that CLI's answer (`D16` rule 2), tied to it by the gated live test
 * `test/provider-codex-live.test.mjs`. Measured with codex-cli 0.159.2 on 2026-10-03: signed in
 * with ChatGPT it wrote `Logged in using ChatGPT` and exited 0, and with an empty `CODEX_HOME`
 * `Not logged in` and exited 1, with nothing on standard output either time. The same binary holds
 * `Logged in using ` before each other way of signing in, an API key among them, whose line carries
 * part of the key, so the line is read and never repeated.
 */
const SIGNED_IN = /^Logged in using /m;
const SIGNED_OUT = /^Not logged in$/m;

/**
 * Whether `said`, what `codex login status` answered, says Codex is signed in: true, false, or
 * undefined where it says neither in words this reads.
 */
export function signedIn(said) {
  const text = `${said.stderr ?? ''}${said.stdout ?? ''}`;
  if (SIGNED_IN.test(text)) return true;
  if (SIGNED_OUT.test(text)) return false;
  return undefined;
}

/**
 * The features `codex features list` showed reaching the owner's browser or desktop, all stable and
 * on at codex-cli 0.159.2 (#473's report, "Apps, .system skills, plugin caches and the browser and
 * computer-use features"), each disabled under `D16` rule 3.
 */
const HOST_FEATURES = ['browser_use', 'browser_use_external', 'browser_use_full_cdp_access', 'computer_use', 'in_app_browser'];

/** The flags both the probe and the session pass, so each reads the same configuration (ruling 18). */
const WITHHELD = ['--disable', 'plugins', '--disable', 'apps', ...HOST_FEATURES.flatMap((feature) => ['--disable', feature])];

/** The name of the Codex home a dispatch's scratch directory holds. */
const HOME = 'codex-home';

/**
 * The name of the temporary directory a dispatch's scratch directory holds, the one directory
 * outside the declaration's roots for temporary files (O93). The declaration leaves `/tmp` and
 * `$TMPDIR` out of the sandbox, so without it a session has nowhere to put a temporary file: zsh
 * writes a here-document under `$TMPPREFIX`, `/tmp/zsh` unless set, and fails (#489).
 */
const TEMPORARY = 'tmp';

/**
 * Whether `stdout`, the bytes `codex exec --json` printed, reports that a usage limit refused the
 * session: undefined where it does not, and otherwise `{}`, since Codex gives no reset field.
 *
 * Card #2005 read the shape in Codex's source at `rust-v0.179.0`, and nobody measured it: a line
 * whose `type` is `turn.failed` holds `error.message`, which usually contains `hit your usage
 * limit`. Codex gives no code, so the words are all there is to read. A version that rewords the
 * message answers nothing here, as its credit and spend-cap messages do, and the dispatch is then
 * answered as any other non-zero exit. No other line is read, so nothing an agent wrote counts.
 */
export function usageLimit(stdout) {
  const refused = stdout.toString('utf8').split('\n').filter((line) => line.includes('turn.failed')).some((line) => {
    try {
      const event = JSON.parse(line);
      const message = event?.type === 'turn.failed' ? event.error?.message : undefined;
      return typeof message === 'string' && message.includes('hit your usage limit');
    } catch {
      return false;
    }
  });
  return refused ? {} : undefined;
}

/**
 * How long L0 lets the skill probe run before it kills the probe's group. A judgment, not a
 * measurement, recorded as `GIT_TIMEOUT` is. Its premise is a measurement: ten runs of the probe
 * as this module runs it, in a probe repository under a fresh home, took 0.45 to 1.07 s each with
 * codex-cli 0.159.2 on 2026-10-03, at a one-minute load near 16. A minute is over fifty times the
 * slowest, room for a loaded host, while a probe that hangs holds a dispatch back by a minute.
 *
 * The probe runs outside any dispatch's record: it is part of answering the invocation, before L1
 * records `dispatch.start`, so no entry names its group. An engine killed outright while it runs
 * leaves it to end by itself, as any `git` or `gh` call under `GIT_TIMEOUT` is left.
 */
export const PROBE_TIMEOUT = 60_000;

/**
 * The real path of `path`, a file that need not exist: the real path of its nearest ancestor that
 * does, with the rest of `path` after it. A link that exists and cannot be resolved throws, so it
 * is refused rather than taken for absent.
 */
function realOf(path) {
  try {
    lstatSync(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(realOf(parent), basename(path));
  }
  return realpathSync.native(path);
}

/** Whether the real path `path` lies under the real path `directory`. */
function under(path, directory) {
  const between = relative(directory, path);
  return between !== '' && !isAbsolute(between) && between.split(sep)[0] !== '..';
}

/**
 * `text` as a TOML basic string, which is how `-c` reads a value: JSON's escapes are TOML's, but
 * for DEL, which TOML admits only escaped.
 */
const toml = (text) => JSON.stringify(text).replaceAll('\u007f', '\\u007f');

/** The line that opens the probe's list of skills. */
const AVAILABLE = '### Available skills';

/** One skill in that list, as codex-cli 0.159.2 printed it, capturing its `SKILL.md` file. Its name, up to the first `: `, may hold no U+2028 or U+2029. */
const SKILL_LINE = /^- (?!(?:(?!: )[^])*[\u2028\u2029])[^\r]*\(file: ([^\r]+)\)$/;

/** Between a line's first `(file: ` and its last: a file that starts as a printed one does, or `- <name>: ` after a `)` and a separator, which begins another skill. */
const ANOTHER = /\(file: (?:r\d+)?\/|\)[\u2028\u2029]+- (?:(?!\(file: )[^\u2028\u2029])+: /;

/**
 * The skill list in `answer`, what `codex debug prompt-input` printed, as absolute `SKILL.md`
 * paths, or a thrown error saying why it holds none this can read.
 *
 * The format, measured with codex-cli 0.159.2 on 2026-10-03 and recorded at
 * `test/fixtures/codex-prompt-input-0.159.2.json` (`D16` rule 3): a JSON array of model-visible
 * messages, one of which holds a `<skills_instructions>` block. In it, a `### Skill roots` table
 * gives each root as a line `` - `rN` = `<absolute path>` ``. A line `### Available skills`
 * follows, and every line after it, up to `</skills_instructions>`, is one skill: a line starting
 * `- ` and ending `(file: rN/<name>/SKILL.md)`. Each `rN` is expanded to its root's path. A file
 * given as an absolute path is taken as it is. A blank line is passed over.
 *
 * Anything else is refused, naming what was refused: no block, no `### Available skills` line, a
 * line after it in any other shape, and a root the table does not hold. A list read short would
 * leave a skill from outside the directory loaded (`R-SAFE-6`), so a line this cannot read is
 * never passed over. An `### Available skills` line with no skill after it is read as no skill.
 * Codex was not measured giving that answer, since every home holds the bundled skills, and it
 * leaves nothing loaded that a refusal would have withheld.
 */
function skillsIn(answer) {
  let messages;
  try {
    messages = JSON.parse(answer);
  } catch (failure) {
    throw new Error(`it printed no JSON: ${failure.message}`);
  }
  const texts = (Array.isArray(messages) ? messages : []).flatMap((message) => (Array.isArray(message?.content) ? message.content : [])).map((part) => part?.text).filter((text) => typeof text === 'string');
  const block = texts.find((text) => text.includes('<skills_instructions>'));
  if (block === undefined) throw new Error('its answer holds no skill list');
  const roots = new Map([...block.matchAll(/(?<![^\n])- `(r\d+)` = `((?:(?!`[\u2028\u2029]+- `r\d+` = `)[^\r\n])+)`(?![^\n])/g)].map(([, key, path]) => [key, path]));
  const lines = block.split('\n');
  const heading = lines.indexOf(AVAILABLE);
  if (heading === -1) throw new Error(`its skill list holds no line \`${AVAILABLE}\``);
  const end = lines.findIndex((line, at) => at > heading && line.startsWith('</skills_instructions>'));
  return lines.slice(heading + 1, end === -1 ? undefined : end).filter((line) => line !== '').map((line) => {
    const file = line.match(SKILL_LINE)?.[1];
    // A line that holds a separator may be two that it joined, or one with other text after it.
    const joined = /[\u2028\u2029]/.test(line) && (!file?.endsWith('/SKILL.md') || ANOTHER.test(line.slice(line.indexOf('(file: '), line.lastIndexOf('(file: '))));
    if (file === undefined || joined) throw new Error(`its skill list holds the line ${JSON.stringify(line)}, which is in no shape this adapter reads`);
    if (isAbsolute(file)) return file;
    const [key, ...rest] = file.split('/');
    if (!roots.has(key) || rest.length === 0) throw new Error(`it names the skill file ${file}, under no root its table holds`);
    return join(roots.get(key), ...rest);
  });
}

/**
 * The skills Codex reports from outside `directory` for a session under `home`, as absolute
 * `SKILL.md` paths: the skill probe (ruling 4 Q2; ruling 5; ruling 18).
 *
 * It asks Codex itself (`D16` rule 1): `codex -C <directory> debug prompt-input`, under the same
 * `CODEX_HOME` and the same withholding flags as the session, since `prompt-input` takes neither
 * `--ignore-user-config` nor `--add-dir` (engineer r3-4). It runs through L0's process adapter, in
 * a process group of its own, in `directory`, under the engine's own environment less git's
 * redirecting variables, for at most `timeout` milliseconds, with every kill recorded through
 * `emitter`.
 *
 * `prompt-input` is an undocumented debugging command. Its list agreed with the `host_skills` a
 * session's rollout recorded under the same home, with skill toggles off, in the live run at
 * `c63a27a` with codex-cli 0.159.2 on 2026-10-04 (#489); the gated live run re-checks it on each
 * run. A Codex release that drops the command or changes its answer, or a documented switch that
 * turns off the user's and the bundled skill roots, replaces the probe.
 */
async function probed({ directory, home, emitter, timeout, host, stopping }) {
  const args = ['-C', directory, ...WITHHELD, 'debug', 'prompt-input'];
  const spelled = `\`codex ${args.join(' ')}\``;
  const { exit, timedOut, stdout, stderr } = await runUntilStopped(stopping, { command: 'codex', args, cwd: directory, env: { ...gitEnvironment(), CODEX_HOME: home }, timeout, emitter, host });
  if (timedOut) throw startFailure(new Error(`the skill probe ${spelled} outlived its bound of ${timeout} ms, and L0 killed it`), 'codex-probe-timeout');
  if (exit !== 0) throw startFailure(new Error(`the skill probe ${spelled} exited ${exit}: ${stderr.toString('utf8').trim().split('\n')[0] || stdout.toString('utf8').trim().split('\n')[0] || 'it said nothing'}`), 'codex-probe-exit');
  let skills;
  try {
    skills = skillsIn(stdout.toString('utf8'));
  } catch (failure) {
    throw startFailure(new Error(`the skill probe ${spelled} answered nothing this adapter can read: ${failure.message}`), 'codex-probe-answer');
  }
  const real = atStart('directory-unusable', () => realpathSync.native(directory));
  return skills.filter((skill) => !under(atStart('codex-skill-unresolved', () => realOf(skill)), real));
}

/**
 * The owner's own Codex home, whose `auth.json` a dispatch's home links to: the `CODEX_HOME` the
 * engine runs under, or `~/.codex`, Codex's default.
 */
const ownerHome = () => process.env.CODEX_HOME || join(homedir(), '.codex');

/**
 * Makes the Codex home for a dispatch in `directory` under its scratch directory `scratch`, and
 * answers its path (ruling 18): `config.toml`, a copy of the directory's own declaration at
 * `.codex/config.toml`, or empty where the directory declares nothing, and `auth.json`, a symbolic
 * link to the owner's, never a copy (`R-SAFE-1`). The link is made whether or not the owner's file
 * exists, so a signed-out owner's session fails as Codex fails it. A home already there is
 * refused, since L1 makes the scratch directory fresh.
 */
function homeFor(directory, scratch) {
  const home = join(atStart('directory-unusable', () => realpathSync.native(scratch)), HOME);
  atStart('codex-directory-unmade', () => mkdirSync(home));
  const declared = join(directory, assets, 'config.toml');
  const content = existsSync(declared) ? atStart('codex-config-unreadable', () => readFileSync(declared)) : '';
  atStart('codex-home-file-unwritten', () => writeFileSync(join(home, 'config.toml'), content));
  const authentication = join(atStart('owner-home-missing', ownerHome), 'auth.json');
  atStart('codex-home-file-unwritten', () => symlinkSync(authentication, join(home, 'auth.json')));
  return home;
}

/**
 * The command line that runs the agent file `agent`, at `tier`, on `prompt`, in `directory`, with
 * each directory `reach` names writable beside it, and the dispatch's temporary directory in
 * `scratch` writable too (O93): the CLI by its command name, its arguments, the prompt's bytes for
 * its standard input, no variable to unset, `CODEX_HOME`, the dispatch's own home in `scratch`
 * (ruling 18), and `TMPDIR` and `TMPPREFIX`, the temporary directory and a prefix inside it. It runs the skill probe first, through `emitter`, bounded by
 * `probeTimeout`, using the optional `host`'s processes and clock, and under the dispatch's
 * preparation stop `stopping` where it is given (`runUntilStopped`). It disables each outside
 * `SKILL.md` path the probe reports, with one `skills.config` entry per skill.
 * A maker's optional `gitDirectories` thunk supplies its git metadata roots, read before the home
 * or probe is made; an unreadable answer refuses the invocation under its own preparation kind.
 *
 * Refused, each naming what it refused: a tier Rigger does not fix, before anything is made or
 * run; an agent file whose real path is not under `directory` (`R-SAFE-6`); an agent file that
 * cannot be read; a home or temporary directory that cannot be made; and a probe that fails,
 * outlives its bound, or answers nothing it can read.
 */
export async function invocation({ agent, tier, prompt, directory, scratch, reach = [], gitDirectories, emitter, host, stopping, probeTimeout = PROBE_TIMEOUT }) {
  if (!Object.hasOwn(tiers, tier)) {
    throw new Error(`the Codex adapter maps no model to the tier \`${tier}\`, only to \`standard\` and \`high\``);
  }
  const real = atStart('directory-unusable', () => realpathSync.native(directory));
  const file = resolve(directory, agent);
  const fileReal = atStart('agent-unresolved', () => realOf(file), { file: agent });
  if (!under(fileReal, real)) {
    throw startFailure(new Error(`the agent file ${agent} lies at ${fileReal}, outside the consumer's repository ${real}, so the Codex adapter refused it (R-SAFE-6)`), 'agent-outside', { file: agent });
  }
  const instructions = atStart('agent-unreadable', () => readFileSync(file, 'utf8'), { file: agent });
  const gitRoots = gitDirectories === undefined ? [] : await atStart('codex-git-directories-unreadable', gitDirectories)
    .catch((failure) => { throw startFailure(failure, 'codex-git-directories-unreadable'); });
  const home = homeFor(directory, scratch);
  const temporary = join(atStart('directory-unusable', () => realpathSync.native(scratch)), TEMPORARY);
  atStart('codex-directory-unmade', () => mkdirSync(temporary));
  const outside = await probed({ directory, home, emitter, timeout: probeTimeout, host, stopping });
  const toggles = `[${outside.map((path) => `{path = ${toml(path)}, enabled = false}`).join(', ')}]`;
  return {
    command: 'codex',
    args: [
      'exec', '--json',
      '-C', directory,
      ...[...reach, ...gitRoots, temporary].flatMap((each) => ['--add-dir', each]),
      '-m', tiers[tier],
      '-c', `model_reasoning_effort=${toml(EFFORT[tier])}`,
      ...WITHHELD,
      '-c', `skills.config=${toggles}`,
      '-c', `developer_instructions=${toml(instructions)}`,
    ],
    input: Buffer.from(prompt, 'utf8'),
    unset: [],
    env: { CODEX_HOME: home, TMPDIR: temporary, TMPPREFIX: join(temporary, 'zsh') },
    folder: undefined,
  };
}
