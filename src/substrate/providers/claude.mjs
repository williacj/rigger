// ABOUTME: L0's provider adapter for Claude Code: every fact Rigger holds about the `claude` CLI,
// and the command line and standard input that run one role's agent file in one directory.

import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { startFailure } from '../process.mjs';
import { atStart } from '../process.mjs';

/** No Claude Code prompt limit has been measured. */
export const promptLimit = undefined;

/*
 * Every flag and setting here is grounded in #473's report, `docs/spikes/what-headless-sessions-
 * load.md`, measured with Claude Code 2.1.286, and cited below by its run labels. Where `claude`'s
 * answer can differ from what this module expects (`D16` rule 3), measured on this host with
 * Claude Code 2.1.287 by #480's gated live runs (`test/provider-claude-live.test.mjs`):
 *
 * - `--append-system-prompt-file` is absent from `claude --help`'s list of options, which names
 *   it only inside the text for `--bare`. The live runs carried the agent file's last sentence
 *   through it, as #473's c30 did. What a version that drops it does with it is not measured.
 * - `--strict-mcp-config` drops the directory's own `.mcp.json` with every other MCP source, so
 *   the file is named again with `--mcp-config` (c2, c6). A version in which the strict flag
 *   stops dropping the claude.ai connectors would let them back in; the live run reads that from
 *   the session's own `init` record.
 * - `claudeMdExcludes` is matched against absolute paths as globs. The live run measured that an
 *   absolute path, with no glob character in it, withheld a parent's `CLAUDE.md`, which reaches a
 *   session without it (c10).
 * - An MCP tool the directory's own settings allow is called; one they do not is refused with
 *   "Claude requested permissions to use mcp__…, but you haven't granted it yet", and the session
 *   still exits 0. A version that honours an untrusted directory's own `permissions.allow` makes
 *   `rulesOf` redundant, never wrong.
 * - The tools a session is offered, and which act through the owner's account, are `OWNERS`'s
 *   measurement on 2.1.287, and the built-in plugins `BUILTINS`'s. Each moves on a patch release.
 *
 * How a judge reaches its `head` (`reach`): route B of #519's report, `docs/spikes/how-a-judge-
 * reaches-head.md`, measured with Claude Code 2.1.287. No `--add-dir`, which lists the reached
 * directory's agents even with slash commands disabled and the agent tool withheld (route A, c2,
 * c12), and no `permissions.additionalDirectories`; only path-scoped `Read` and `Edit` rules in
 * `--settings`, so nothing of `head`'s loads (c6 to c8, c13 to c19). The fallback is route C,
 * `permissions.additionalDirectories: [<head>]` in the same `--settings` JSON, which the report
 * found passing too, loading nothing from `head` and running `npm test` there with no reset of the
 * shell's directory (c9 to c11). It is used only where a live run shows route B failing. Route B
 * stops passing in a version that loads `head`'s `CLAUDE.md` or `.claude/` once a session reads
 * there or enters it with `cd`, or in one where the `//` rules stop admitting the read, the write or
 * the `cd` (report, "What would reverse the recommendation"); the gated live run
 * `test/provider-claude-reach-live.test.mjs` reads both.
 *
 * One source the reports found is not withheld here: the owner's account email, which #473's
 * report found in every session's context (c47), and for which it found no withholder.
 */

/** The provider name a role's `provider` key names this adapter by. */
export const name = 'claude';

/**
 * How Claude Code is asked whether it is signed in. `D16` rule 1: Claude Code owns that fact, and
 * `claude auth status --json` states it as `loggedIn`, which `signedIn` reads for `doctor`.
 */
export const auth = ['claude', 'auth', 'status', '--json'];

/**
 * Whether `said`, what `claude auth status --json` answered, says Claude Code is signed in: the
 * `loggedIn` its standard output states, read rather than its exit status, because the statement
 * is the fact and the status a second telling of it that could drift from the first. Undefined
 * where it states no boolean `loggedIn` this can read, which is not a measured answer but the shape
 * a later version could take, and reading a missing key as `false` would tell a signed-in consumer
 * they are signed out on a day the CLI merely reworded itself.
 *
 * Where its answer can differ (`D16` rule 3), measured with Claude Code 2.1.281 on this host:
 * signed in it states `loggedIn: true` and exits 0; pointed at an empty `CLAUDE_CONFIG_DIR` it
 * states `loggedIn: false` and exits 1. `--json` is the default the command documents, and it is
 * passed anyway, because a default is the one part of a tool's answer that changes without notice.
 */
export function signedIn(said) {
  try {
    const { loggedIn } = JSON.parse(said.stdout);
    return typeof loggedIn === 'boolean' ? loggedIn : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Whether `stdout`, the bytes a session's `stream-json` output holds, reports that a usage limit
 * refused it: undefined where it does not, and otherwise `{ resetsAt }`, the time the limit resets
 * as ISO 8601 in UTC, or `{}` where the CLI gave none this can read.
 *
 * Card #2005 records the shape, run on Claude Code 2.1.358: a line whose `type` is
 * `rate_limit_event` holds `rate_limit_info`, whose `status` is `rejected` where the limit refused
 * the session, with `resetsAt` in Unix seconds where it gives one. An ordinary session prints the
 * same event with `allowed`, so the event alone means nothing, and the last status governs. Only
 * such a line is read: what an agent wrote is a string inside an event of another type. A version
 * that renames the event or the status answers nothing here, and its dispatch is then answered as
 * any other non-zero exit.
 */
export function usageLimit(stdout) {
  let last;
  for (const line of stdout.toString('utf8').split('\n')) {
    if (!line.includes('rate_limit_event')) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event?.type === 'rate_limit_event' && typeof event.rate_limit_info?.status === 'string') last = event.rate_limit_info;
  }
  if (last?.status !== 'rejected') return undefined;
  const resets = typeof last.resetsAt === 'number' && last.resetsAt > 0 ? new Date(last.resetsAt * 1000) : undefined;
  return resets === undefined || Number.isNaN(resets.getTime()) ? {} : { resetsAt: resets.toISOString() };
}

/** What `R-LOOP-53` calls a plain word and a plain tool name, the only names that leave this adapter. */
const GIVEN = { commands: /^[a-z][a-z0-9._-]{0,19}$/, tools: /^[A-Za-z]{1,32}$/ };

/**
 * The calls `stdout`, a session's `stream-json` output, reports it refused. Where it holds no report
 * this can read, it answers undefined or throws. Each `result` line lists them as
 * `permission_denials`, each `{ tool_name, tool_use_id, tool_input }` (card #2238, Claude Code
 * 2.1.358). A session with a background task writes two such lines, so a refusal counts once for each
 * id. Only such a line is read: what an agent or a provider's reason wrote is a string inside a line
 * of another type.
 *
 * It answers a count for each plain tool name other than the shell's, as `tools`, and for each plain
 * first word of a shell command, as `commands`, each `[name, count]` in the order first refused, with
 * one count for each kind's other names as `otherTools` and `otherCommands`. Nothing else of a
 * refused call leaves this function (`R-LOOP-53`).
 */
export function refusals(stdout) {
  const lines = stdout.toString('utf8').split('\n').filter((line) => line.includes('"permission_denials"') || line.startsWith('{"type":"result"'));
  const lists = lines.map((line) => JSON.parse(line)).filter((event) => event?.type === 'result').map((event) => event.permission_denials);
  if (lists.length === 0 || !lists.every(Array.isArray)) return undefined;
  const answer = { commands: new Map(), tools: new Map(), otherCommands: 0, otherTools: 0 };
  const calls = new Map(lists.flat().map((call) => [call.tool_use_id || call, call]));
  for (const { tool_name: called, tool_input: input } of calls.values()) {
    if (typeof called !== 'string') return undefined;
    const bash = called === 'Bash';
    const kind = bash ? 'commands' : 'tools';
    const name = !bash ? called : typeof input?.command === 'string' ? input.command.split(/[ \t\r\n]/, 1)[0] : '';
    if (GIVEN[kind].test(name)) answer[kind].set(name, (answer[kind].get(name) ?? 0) + 1);
    else answer[bash ? 'otherCommands' : 'otherTools'] += 1;
  }
  return { ...answer, commands: [...answer.commands], tools: [...answer.tools] };
}

/** The directory, under a consumer's repository, Claude Code reads its assets from. */
export const assets = '.claude';

/**
 * The model each tier Rigger fixes selects (`O4`), as #473's report recommends (item 7): `sonnet`
 * resolved to `claude-sonnet-5-5` and `opus` to `claude-opus-5-5` (c32).
 */
export const tiers = { standard: 'sonnet', high: 'opus' };

/**
 * The variables `claude` must not inherit from the engine's environment (ruling 3 AQ5 on #467).
 * Empty, as measured: #473's report removed the eleven `CLAUDE*` variables a calling Claude Code
 * session carries and found no difference in the `init` record, the transcript, the debug log or
 * the request sent (c1, c2, c23 to c26). None of them carries the owner's authentication, since
 * every run without them signed in ("Inherited environment variables").
 */
const UNSET = [];

/**
 * The variable that keeps background-task output under the session's directory, and the fixed,
 * dot-named directory under it that the invocation sets it to (ruling 9 on #467). #473's report
 * found that output written under `/tmp/claude-<uid>/<encoded working directory>/<session>/tasks/`,
 * outside the directory, whatever `TMPDIR` said (c33, c34), and moved under the directory by
 * `CLAUDE_CODE_TMPDIR` (c35). #480's live run measured it on Claude Code 2.1.287: a background
 * task's output landed under `<directory>/.claude-tmp/`. For a maker those files lie in its
 * worktree, untracked, under the one name.
 */
const TMPDIR_KEY = 'CLAUDE_CODE_TMPDIR';
export const TMPDIR_NAME = '.claude-tmp';

/**
 * The one folder Claude Code keeps for `directory` outside the dispatch. #629 measured on Claude
 * Code 2.1.303, 2.1.304 and 2.1.306 that every character outside ASCII letters and digits becomes `-`. A name longer
 * than 200 characters keeps its first 200, then `-` and the absolute value of the real path's
 * signed 32-bit Java string hash in base 36. The live relation test measured this with `_`, a
 * space and a real path longer than 200 characters. A later version may name them differently.
 * The home is the one the session's environment selects (U8.2), left as given so L1
 * can refuse an invalid value without choosing another home.
 */
export function cliFolder(directory, environment) {
  const home = Object.hasOwn(environment, 'CLAUDE_CONFIG_DIR')
    ? environment.CLAUDE_CONFIG_DIR
    : (typeof environment.HOME === 'string' ? join(environment.HOME, '.claude') : undefined);
  const plain = directory.replace(/[^A-Za-z0-9]/g, '-');
  if (plain.length <= 200) return { home, name: plain };
  let hash = 0;
  for (let index = 0; index < directory.length; index += 1) hash = ((hash << 5) - hash + directory.charCodeAt(index)) | 0;
  return { home, name: `${plain.slice(0, 200)}-${Math.abs(hash).toString(36)}` };
}

/**
 * The worktree tools, which #473's report found offered under both flags and withheld by
 * `--disallowedTools` (c36). They are withheld from every session.
 */
const WORKTREE = ['EnterWorktree', 'ExitWorktree'];

/**
 * Every tool Claude Code offers a session that acts through the owner's own sessions or login,
 * which `R-SAFE-9` withholds unless the repository declares it. Measured on Claude Code 2.1.287,
 * by the definitions a session's request carried and the tools its `init` record listed:
 *
 * - `ListAgents` lists "other local Claude sessions on this machine" and the account's cloud
 *   sessions; #519's report found it listing four of the owner's interactive sessions;
 * - `SendMessage` sends a message to any session `ListAgents` names;
 * - `PushNotification` "sends a desktop notification in the user's terminal", and to their phone;
 * - `RemoteTrigger` creates and manages "routines: cloud agents on a schedule" on the account;
 * - `DesignSync` reads and updates claude.ai designs "through their claude.ai login".
 *
 * `SavePlugin` is offered by a later version than that measurement's, and its own definition says it
 * saves to the person's account. `PublishPlugin` is withheld beside it (#2002).
 *
 * The agent tool, `Task` (sent as `Agent`), also acts through the account in one form: its
 * `isolation: "remote"` "launches the agent in a remote cloud environment". The CLI runs it so only
 * where the owner is signed in to claude.ai, the directory has a git remote, `~/.claude.json` holds
 * `hasUsedRemoteSession` and `hasRemoteEnvironment`, and the flag `tengu_neapolitan` is on (its
 * gate, read from the 2.1.287 binary). No flag, setting or path the invocation may pass withholds
 * that form alone, so the whole tool is withheld, and a dispatched agent gets no subagents (O45).
 * A rule may name it `Task` or `Agent` (#519's report, c2, c3), so either declares it.
 *
 * `Workflow`, whose definition reads "Execute a workflow script that orchestrates multiple
 * subagents", is withheld for the agent tool's reason: no flag limits what a workflow's agents may
 * do, so a session offered it would have subagents after all (O52).
 *
 * Every other tool in that record acts within the session or on its host as the session's own
 * user. `Monitor`, `TaskStop`, `CronCreate`, `CronDelete`, `CronList` and `ScheduleWakeup` act
 * within the session; `Bash`, `Read`, `Edit`, `Write` and `NotebookEdit` on the host;
 * `ToolSearch` loads a deferred tool's definition; `ReportFindings` renders findings in the host's
 * own interface; `WebFetch` and `WebSearch` reach the public web.
 * Claude in Chrome, which drives the owner's browser, is kept out by `--no-chrome`. A version adding
 * a tool that acts through the account offers it until this list names it.
 *
 * A repository declares one by naming it in its own `permissions.allow`.
 */
const OWNERS = ['Task', 'Workflow', 'ListAgents', 'SendMessage', 'PushNotification', 'RemoteTrigger', 'DesignSync', 'SavePlugin', 'PublishPlugin'];

/** The other names a rule may give a tool in `OWNERS`, each of which declares it. */
const ALIASES = { Task: ['Agent'] };

/**
 * The built-in plugins Claude Code loads under `--setting-sources project`, each withheld by
 * `enabledPlugins` unless the directory's own settings enable it. The first two are #473's (c36);
 * the third is the one #519's report found under 2.1.287.
 */
const BUILTINS = ['cc-plugin-agents-md@builtin', 'cc-plugin-telemetry@builtin', 'cc-plugin-plugin-authoring@builtin'];

/** The permission lists carried across from the directory's own settings, and nothing else. */
const RULES = ['allow', 'deny', 'ask'];

/** What a `claudeMdExcludes` glob reads as other than itself. */
const GLOB = /[*?[\]{}\\]|[!@+]\(/;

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
 * What `directory`'s own `.claude/settings.json` declares, as a JSON object, or an empty one where
 * there is no such file. A file that is no JSON object is refused, because the CLI would ignore it
 * in silence and its hooks with it.
 */
function declaredIn(directory) {
  const file = join(directory, '.claude', 'settings.json');
  if (!existsSync(file)) return {};
  let declared;
  try {
    declared = JSON.parse(readFileSync(file, 'utf8'));
  } catch (failure) {
    throw startFailure(new Error(`${file} is no JSON the Claude Code adapter can read, so it started nothing: ${failure.message}`), 'claude-settings-unreadable');
  }
  if (declared === null || typeof declared !== 'object' || Array.isArray(declared)) {
    throw startFailure(new Error(`${file} holds no JSON object, so the Claude Code adapter started nothing`), 'claude-settings-unreadable');
  }
  return declared;
}

/**
 * The permission rules `declared` holds, as `{ allow, deny, ask }` holding each it declares, or
 * undefined where it declares none.
 *
 * A `-p` session ignores an untrusted directory's own `permissions.allow` and honours the same
 * rule passed in `--settings` (#473's report, "A command the directory's settings do not allow";
 * c38, c42). So the consumer's own rules decide, as ruling 1 Q1 has them decide, only once they are
 * carried across. A mode or a directory in the same block is not, since either would skip or
 * widen the checks.
 */
function rulesOf(declared) {
  const rules = Object.fromEntries(RULES.filter((list) => Array.isArray(declared.permissions?.[list])).map((list) => [list, declared.permissions[list]]));
  return Object.keys(rules).length === 0 ? undefined : rules;
}

/**
 * What makes a Bash rule name a compound command line rather than one command: any shell list or
 * pipeline operator, `;`, `&`, `&&`, `|`, `||` or a line break. It is read as characters, so a rule
 * holding one only inside quotes, such as `Bash(grep -E 'a|b' x)`, is refused too.
 */
const COMPOUND = /[;&|\n\r]/;

/**
 * The characters an anchored directory's real path may hold, so that no rule reads part of the path
 * as a separator, a glob or `:*`: a glob character would let `Read(/<head>/**)` and
 * `Edit(/<head>/**)` match directories beside it. A space is admitted (ruling 12 on #520), since the
 * default worktree root sits beside the consumer's checkout, under a home that may hold one; #531's
 * live run read, wrote and ran a command in a `head` whose path held one, with no denial. Should
 * Claude Code stop matching `Read(//<path with a space>/**)`, refusing the space is the fallback,
 * and that carries a README line, which is the owner's.
 */
const PLAIN = /^[A-Za-z0-9/._+ -]+$/;

/**
 * `rules` with the grant on each directory `reach` names, by route B of #519's report
 * ("Recommendation"): a `Read` and an `Edit` rule on the directory's real path, which begins with
 * `/`, so each rule begins `//`, Claude Code's form for an absolute path. Without them a session can
 * neither read, write nor `cd` there (c14, c18).
 *
 * No `cd` rule is written (ruling 12 on #520). #531 measured on Claude Code 2.1.287 that with the
 * two path rules and no `Bash(cd <head>)`, `cd <head> && npm test` ran with no permission denied. A
 * version that denies a `cd` into `head` with no rule brings the rule back, written only for a path
 * whose characters a Bash rule takes plainly.
 *
 * The commands a role runs in `head` are those the directory's own settings allow, each already a
 * rule of its own. Claude Code matches a Bash rule against each part of a compound command, so
 * `cd <head> && npm test` runs under `Bash(npm test)`, and a rule naming a compound line admits
 * nothing, not even that line (c16, c17, c19). Such a declared rule is refused, naming it, rather
 * than handed on as a grant it is not. A reached directory whose real path cannot be read is
 * refused, since a rule on a path it does not resolve to was not measured to match; so is one whose
 * real path holds a character outside `PLAIN`.
 *
 * Each relative Read or Edit allow and deny rule is anchored at `real`, the dispatch directory's
 * real path, so it still holds after the session changes directory (M8-29). Each relative deny
 * rule is also copied to each reached directory (O61 on #520; ruling 12).
 */
function granting(rules, reach, real) {
  const copied = (list, at) => atStart('claude-rule-unreadable', () => (rules?.[list] ?? []).map((rule) => anchoredAt(rule, at)).filter((copy) => copy !== undefined));
  // Reached-path refusals must name the reached directory before dispatch copies are checked.
  if (reach.length > 0) {
    const compound = atStart('claude-rule-unreadable', () => Object.values(rules ?? {}).flat().find((rule) => /^Bash\(/.test(rule) && COMPOUND.test(rule)));
    if (compound !== undefined) {
      throw startFailure(new Error(`the directory's settings declare ${compound}, a rule for a compound command line, which admits nothing (#519's report, c17), so the Claude Code adapter started nothing`), 'claude-compound-rule');
    }
  }
  const heads = reach.map((each) => atStart('directory-unusable', () => realpathSync.native(each)));
  const unplain = heads.find((head) => !PLAIN.test(head));
  if (unplain !== undefined) {
    throw startFailure(new Error(`the reached directory ${unplain} holds a character outside letters, digits, a space and \`/._+-\`, which its rules would read as more than a path, so the Claude Code adapter started nothing`), 'claude-reached-path', { path: unplain });
  }
  let permissions = rules;
  for (const list of ['allow', 'deny']) {
    const copies = copied(list, real);
    if (copies.length === 0) continue;
    if (!PLAIN.test(real)) {
      throw startFailure(new Error(`the dispatch directory ${real} holds a character outside letters, digits, a space and \`/._+-\`, which its rules would read as more than a path, so the Claude Code adapter started nothing`), 'claude-dispatch-path', { path: real });
    }
    permissions = { ...permissions, [list]: [...rules[list], ...copies] };
  }
  if (reach.length === 0) return permissions;
  const grants = heads.flatMap((head) => [`Read(/${head}/**)`, `Edit(/${head}/**)`]);
  const copies = heads.flatMap((head) => copied('deny', head));
  return { ...permissions, allow: [...(permissions?.allow ?? []), ...grants], ...(copies.length > 0 ? { deny: [...(permissions?.deny ?? []), ...copies] } : {}) };
}

/** A Read or Edit rule naming a path, as its tool and its path. */
const PATH_RULE = /^(Read|Edit)\((.+)\)$/s;

/**
 * The path rule `rule` anchored at the directory `at`, or undefined where it is not copied there.
 * Claude Code reads a Read or Edit path as a gitignore pattern ("Read and Edit",
 * code.claude.com/docs/en/permissions), and the copy matches under `at` what the rule matches under the
 * working directory, depth for depth:
 *
 * - `path` and `./path` alike: one segment, alone or before `/**` or a trailing `/`, at any depth, as
 *   `**\/path`; more than one segment, at its own place under the current directory only.
 *   Measured, each rule in a working directory's own settings: `Read(./.env)` denied `.env` and
 *   `sub/.env` (Claude Code 2.1.287, #531's engineer judge; 2.1.288, the maker's probe);
 *   `Read(secrets/**)`, `Read(secrets/)` and `Read(./secrets/**)` each denied `secrets/token` and
 *   `sub/secrets/token`, and `Read(./a/b.txt)` and `Read(a/b.txt)` denied `a/b.txt` and not
 *   `x/a/b.txt` (2.1.288, the maker's probes). The dispatch and reached directories use that same
 *   mapping. A version that reads `./` as the top only, as the docs' "relative to current
 *   directory" suggests, would require changing this mapping to retain the declared root behavior.
 * - `/path` is "relative to the settings source", which for the consumer's project settings is the
 *   repository's root. Passed inline in `--settings` it does not hold there: #531 measured on Claude
 *   Code 2.1.287 that `Read(/secret.txt)` passed inline let a session read the working directory's
 *   `secret.txt`, while the same rule in the project's own `.claude/settings.json` denied it. Where
 *   the inline rule does resolve was not measured. So it is copied to each reached directory and,
 *   to the working directory too (ruling 12 on #520).
 * - `//path` and `~/path` name one place already and are not copied.
 * - A `!` pattern is read relative to the current directory and cannot carve anything out of an
 *   anchored rule, so it is not copied, and a reached directory's copies may block what the working
 *   directory spares. That errs toward the consumer's deny intent and never widens (ruling 12). A
 *   judge measured unable to do its card's work for a negation its copies could not carry reverses
 *   it, as a placement question for the architect.
 */
function anchoredAt(rule, at) {
  const match = PATH_RULE.exec(rule);
  if (match === null) return undefined;
  const [, tool, path] = match;
  if (path.startsWith('//') || path.startsWith('~/') || path.startsWith('!')) return undefined;
  if (path.startsWith('/')) return `${tool}(/${at}${path})`;
  const bare = path.startsWith('./') ? path.slice(2) : path;
  const relative = bare === '**' || bare.replace(/\/(\*\*)?$/, '').includes('/') ? bare : `**/${bare}`;
  return `${tool}(/${at}/${relative})`;
}

/** Every `CLAUDE.md` above `directory`, up to the root, as absolute paths. */
function above(directory) {
  const files = [];
  for (let at = dirname(directory); ; at = dirname(at)) {
    files.push(join(at, 'CLAUDE.md'));
    if (dirname(at) === at) return files;
  }
}

/**
 * The command line that runs the agent file `agent`, at `tier`, on `prompt`, in `directory`: the
 * CLI by its command name, its arguments, the prompt's bytes for its standard input, the variables
 * it must not inherit, and the variables it sets, each a path under `directory` (ruling 9 on
 * #467). Each directory `reach` names is granted by `granting`, and each of `commands`, an exact
 * command line a role's instruction names, is granted as exactly that line; the prompt is handed over as given,
 * so whoever composes it names the directory there. It runs nothing, so it leaves `emitter` unused
 * (ruling 5 on #467).
 *
 * Refused, each naming what it refused: a tier Rigger does not fix; an agent file whose real path is not under `directory`
 * (`R-SAFE-6`), or that cannot be read, since the CLI would start and exit 1 with the reason only in
 * its own output; a directory under a path holding a
 * glob character, which its `CLAUDE.md` exclusions would read as a pattern; a settings file in
 * `directory` that is no JSON object; a dispatch real path outside `PLAIN` needing an anchored
 * rule; and, given `reach`, a reached directory with no real path, one
 * whose real path holds a character outside `PLAIN`, or a declared Bash rule for a compound line.
 */
export async function invocation({ agent, tier, prompt, directory, card, commands = [], reach = [], emitter, environment = process.env }) {
  if (!Object.hasOwn(tiers, tier)) {
    throw new Error(`the Claude Code adapter maps no model to the tier \`${tier}\`, only to \`standard\` and \`high\``);
  }
  const real = atStart('directory-unusable', () => realpathSync.native(directory));
  const file = resolve(directory, agent);
  const fileReal = atStart('agent-unresolved', () => realOf(file), { file: agent });
  if (!under(fileReal, real)) {
    throw startFailure(new Error(`the agent file ${agent} lies at ${fileReal}, outside the consumer's repository ${real}, so the Claude Code adapter refused it (R-SAFE-6)`), 'agent-outside', { file: agent });
  }
  const excludes = [...new Set([...above(resolve(directory)), ...above(real)])];
  const globbed = excludes.find((each) => GLOB.test(each));
  if (globbed !== undefined) {
    const path = atStart('directory-unusable', () => realpathSync.native(dirname(globbed)));
    throw startFailure(new Error(`the directory ${directory} lies under a path holding a glob character, as ${globbed} does, so its \`claudeMdExcludes\` entries would match other files`), 'claude-exclusion-path', { path });
  }
  const mcp = join(directory, '.mcp.json');
  const declared = declaredIn(directory);
  const allowed = rulesOf(declared)?.allow ?? [];
  const declares = (tool) => [tool, ...(ALIASES[tool] ?? [])].some((each) => allowed.includes(each));
  const withheld = [...WORKTREE, ...OWNERS.filter((tool) => !declares(tool))];
  const enabledPlugins = Object.fromEntries(BUILTINS.filter((id) => declared.enabledPlugins?.[id] !== true).map((id) => [id, false]));
  let permissions = granting(rulesOf(declared), reach, real);
  if (card !== undefined) permissions = { ...permissions, allow: [...(permissions?.allow ?? []), `Bash(gh issue comment ${card} --body-file .rigger-escalation.md)`] };
  if (commands.length > 0) permissions = { ...permissions, allow: [...(permissions?.allow ?? []), ...commands.map((line) => `Bash(${line})`)] };
  // Read last, so a refusal of the directory or its settings is named first. The CLI is handed the path.
  atStart('agent-unreadable', () => readFileSync(file), { file: agent });
  const settings = { autoMemoryEnabled: false, claudeMdExcludes: excludes, enabledPlugins, permissions };
  return {
    command: 'claude',
    args: [
      '-p', '--output-format', 'stream-json', '--verbose', '--include-hook-events',
      '--model', tiers[tier],
      '--strict-mcp-config', ...(existsSync(mcp) ? ['--mcp-config', mcp] : []),
      '--setting-sources', 'project',
      '--settings', JSON.stringify(settings),
      '--disallowedTools', withheld.join(','),
      '--no-session-persistence',
      '--disable-slash-commands',
      '--no-chrome',
      '--append-system-prompt-file', file,
    ],
    input: Buffer.from(prompt, 'utf8'),
    unset: [...UNSET],
    env: { [TMPDIR_KEY]: join(real, TMPDIR_NAME) },
    folder: cliFolder(real, environment),
  };
}
