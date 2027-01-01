// ABOUTME: The `init` verb: what Rigger forks into a consumer's repository, read from the
// templates the package ships, what a second run leaves alone, and the source tree it refuses.

import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PIN as CONFIG_PIN } from '../config/pin.mjs';
import { PLACEHOLDER, validate } from '../config/validate.mjs';
import { EVENT_REFUSED } from '../substrate/process.mjs';
import { assets as forgeAssets } from '../substrate/forge/assets.mjs';
import { ADAPTERS } from '../substrate/providers/adapters.mjs';
import { withoutUserinfo } from '../substrate/userinfo.mjs';
import { GATE_WORKFLOW, PACKAGE, consumerConfig, gitAnswer, real, repoRoot, sameTree, sourceTreeRefusal } from './doctor.mjs';
import { recording } from './recording.mjs';

/** The file a consumer's repository declares Rigger in. */
export const CONFIG = 'rigger.config.mjs';

/**
 * Where each provider reads its assets from, which is the whole of what decides a fork's
 * destination, as each provider's adapter names it in `assets` (ruling 1 Q1 on #467).
 *
 * `ARCHITECTURE.md`'s "Where provider assets live" row: a role names its agent file by path, so
 * the directory is whatever the provider reads — Claude Code reads `.claude/`, and a second
 * adapter reads its own — and `init` forks each template where its provider looks for it. A
 * provider's templates therefore ship under `templates/<provider>/`, mirroring the tree that
 * lands in the directory named here.
 */
export const PROVIDER_ASSETS = Object.fromEntries(Object.entries(ADAPTERS).map(([provider, adapter]) => [provider, adapter.assets]));

/**
 * The git hook destination belongs to `init`; providers own only their own asset destinations, and
 * the forge adapter its own (`src/substrate/forge/assets.mjs`), where the gate workflow lands.
 */
export const ASSET_DESTINATIONS = { ...PROVIDER_ASSETS, githooks: '.githooks', github: forgeAssets };

/** The gate workflow's template, which every entry below names and a plan with no commit leaves out. */
const GATE_TEMPLATE = 'github/workflows/rigger-gate.yml';

/** What the core and every starter fork, but for their agent files, as paths under `templates/`. */
const SHARED = [
  'claude/hooks/refuse-reserved-git-commands.mjs', 'claude/settings.json', 'codex/config.toml', 'githooks/pre-push', GATE_TEMPLATE,
];

/** Each agent file named, as a path under `templates/`. */
const agents = (...names) => names.map((name) => `claude/agents/${name}.md`);

/**
 * What `init` forks where it is given no starter, and what each starter it offers forks: the starter
 * config it writes, and each template file or directory, a directory forking the whole tree under it
 * (`ARCHITECTURE.md`, "The starters `init` writes"). A template none names is never forked, the
 * host's own among them, and the core answers to no starter's name.
 */
const CORE = { config: 'core.config.mjs', forks: [...agents('judge', 'maker'), ...SHARED] };
const STARTERS = {
  engineering: { config: CONFIG, forks: [...agents('architect', 'engineer', 'pm', 'reviewer', 'spike-engineer'), 'claude/skills', ...SHARED] },
};

/** What the gate workflow's template holds where the forked workflow pins Rigger's commit. */
export const PIN = 'PINNED_COMMIT';

/**
 * Where a package records the commit it was packed from, as `scripts/record-commit.mjs` writes it
 * (`{ "commit": "<full SHA>" }`), relative to the package's root.
 */
export const COMMIT_RECORD = 'src/package-commit.json';

/**
 * The commit the package at `packageRoot` records, as `{ commit }`, or `{ why }` saying in one
 * line why it records none: no record, one that is not JSON, or one naming no full SHA.
 */
export function recordedCommit(packageRoot) {
  let text;
  try {
    text = readFileSync(join(packageRoot, COMMIT_RECORD), 'utf8');
  } catch (failure) {
    return { why: failure.code === 'ENOENT' ? `it holds no \`${COMMIT_RECORD}\`` : `\`${COMMIT_RECORD}\` could not be read: ${failure.code}` };
  }
  let commit;
  try {
    commit = JSON.parse(text)?.commit;
  } catch {
    return { why: `\`${COMMIT_RECORD}\` is not JSON` };
  }
  return typeof commit === 'string' && /^[0-9a-f]{40}$/.test(commit) ? { commit } : { why: `\`${COMMIT_RECORD}\` names no commit's full SHA` };
}

/**
 * The templates this package ships. Everything `init` writes is read from here and from nowhere
 * else (`R-SAFE-6`): the assets in this repository's own `.claude/` are what `init` produced for
 * it, so reading them back would make the source and the copy one circle.
 */
export const TEMPLATES = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'templates');

/**
 * Where a remote names its host, and any userinfo with it: a URL's scheme and authority, or the
 * `user@host:` a scp-style remote opens with, up to the last colon ahead of the first slash, so a
 * colon inside the userinfo is not taken for the one that ends the host. It is dropped before the
 * owner and name are read, so that neither the host nor a credential can be read as either.
 */
const HOST = /^(?:[a-z][a-z0-9+.-]*:\/\/[^/]*|[^/]*:)/i;

/** The owner and name at the end of a remote's path. */
const SLUG = /(?:^|\/)([^/]+)\/([^/]+?)(?:\.git)?\/?$/;

/**
 * The `owner/name` git says this repository's `origin` remote points at, as `{ repo }`, or
 * `{ repo: null, why }` where git answers with nothing, `why` saying in one line what it answered
 * instead.
 *
 * Git owns what `origin` is, so it is asked rather than guessed from a directory name (`D16`
 * rule 1). Where its answer can differ from what is read here (`D16` rule 3), each measured by
 * asking it rather than reasoned about:
 *
 * - a directory that is no repository answers 128; a repository with no `origin` answers 2, which
 *   is what any absent remote name answers. Both write to stderr and leave stdout empty, so both
 *   yield null here, and nothing reads the two apart. Whoever needs to tell them apart asks git
 *   for the status rather than taking either number from this list, because a number in a
 *   comment is only as good as the run behind it — these are from git 2.55.0;
 * - a host with no git to run never starts it, and a git its timeout ended answers nothing that
 *   can be read, so both yield null here, `why` saying which;
 * - a directory inside another repository answers with that outer repository's remote, because
 *   `git -C` walks up as every git command does, so `init` in a subdirectory names the repository
 *   above it;
 * - a remote carrying more path segments than GitHub uses — `host/group/sub/widgets.git` —
 *   yields the last two, which is not what a forge with a nested namespace would want read;
 * - a remote with one segment after its host — `https://host/widgets` — yields null, because the
 *   host is never read as an owner, so a credential in front of it never reaches the config.
 *
 * Git is asked through L0 (`gitAnswer`), with `emitter` for L0's kills and `timeout` for the call.
 * A kill the sink refused rejects, as the adapter rejects.
 */
export async function repoSlug(dir, options) {
  const { stdout, why } = await gitAnswer(['-C', dir, 'remote', 'get-url', 'origin'], options);
  if (why !== undefined) return { repo: null, why };
  const found = stdout.trim().replace(HOST, '').match(SLUG);
  // The remote is never quoted: a URL can carry a credential, and this line is printed.
  if (!found) return { repo: null, why: 'the remote it named ends in no owner and name; `git remote get-url origin` shows it' };
  return { repo: `${found[1]}/${found[2]}` };
}

/**
 * Every file the template at `path` becomes, itself or each file under it, as paths relative to the
 * consumer's repository.
 *
 * A path under `templates/` opens with the provider whose tree it mirrors, so the rest of it is
 * carried across unchanged and only that root moves, to where `ASSET_DESTINATIONS` says it lands.
 */
function forks(templates, path) {
  const from = join(templates, path);
  if (statSync(from).isDirectory()) return readdirSync(from).sort().flatMap((name) => forks(templates, `${path}/${name}`));
  const [provider, ...within] = path.split('/');
  return [{ path: [ASSET_DESTINATIONS[provider], ...within].join('/'), content: readFileSync(from, 'utf8') }];
}

/**
 * The starter config with each value the caller knows written in, and each it does not left
 * holding the name the template ships.
 *
 * The placeholder is replaced with its quotes, and the value written back as the literal it is,
 * so a board number lands as `project: 6` rather than `project: '6'`. The template has to carry
 * it quoted either way: an unquoted name is no valid module, and a consumer's first `doctor` on a
 * config that throws on import is a crash where a refusal naming the field belongs.
 */
const fill = (starter, values) =>
  Object.entries(values).reduce(
    (text, [key, value]) => (value === undefined || value === null
      ? text
      : text.replace(`'${PLACEHOLDER[key]}'`, typeof value === 'number' ? String(value) : `'${value}'`)),
    starter,
  );

/**
 * Every file `init` would write given `starter`, or the core's given none, as a path relative to the
 * consumer's repository, each with the content it would be written with.
 *
 * The config comes first because it is what names the rest: the roles it declares name their
 * agent files by path, and those paths are the assets forked below it.
 *
 * `repo` is what git says `origin` points at, and `project` is the board number, which no caller
 * inside `init` can know: nothing it reads names a board, so it passes none and the consumer
 * answers it in the file.
 *
 * `commit` is the commit the gate workflow pins Rigger to, the one the package records. With none,
 * the gate workflow is left out, since a workflow pinned to nothing runs no known gate.
 */
export function plan({ templates = TEMPLATES, starter, repo, project, commit } = {}) {
  const entry = starter === undefined ? CORE : STARTERS[starter];
  return [
    { path: CONFIG, content: fill(readFileSync(join(templates, entry.config), 'utf8'), { repo, project }) },
    ...entry.forks.filter((path) => path !== GATE_TEMPLATE || commit !== undefined)
      .flatMap((path) => forks(templates, path))
      .map((file) => (file.path === GATE_WORKFLOW ? { ...file, content: file.content.replaceAll(PIN, commit) } : file)),
  ];
}

/** A heading and the paths under it, or nothing at all where there are no paths. */
const listing = (heading, paths) => (paths.length === 0 ? [] : [heading, ...paths.map((path) => `  ${path}`), '']);

/** Whether `argument`, one of `init`'s, is a starter argument (`R-INIT-25`). */
export const isStarterArgument = (argument) => argument === '--starter' || argument.startsWith('--starter=');

/**
 * The starter `args` give `init`, as `{ starter }`, `{}` where they hold no starter argument, or
 * `{ refusal }`, naming why they give none and each starter argument with the word after it
 * (`R-INIT-14`, `R-INIT-17`, `R-INIT-25`).
 */
function starterIn(args) {
  const given = args.flatMap((argument, at) => (isStarterArgument(argument) ? [argument === '--starter' ? args.slice(at, at + 2) : [argument]] : []));
  if (given.length === 0) return {};
  const [[first, next]] = given;
  const starter = first === '--starter' ? next : first.slice('--starter='.length) || undefined;
  let why;
  if (given.length > 1) why = 'more than one starter argument';
  else if (starter === undefined || (first === '--starter' && starter.startsWith('-'))) why = 'a starter argument naming no starter';
  else if (Object.hasOwn(STARTERS, starter)) return { starter };
  else why = 'a starter it does not offer';
  const named = given.map((words) => JSON.stringify(words.join(' '))).join(', ');
  return { refusal: { text: `rigger init: it was given ${why}, so it wrote nothing: ${named}. It offers: ${Object.keys(STARTERS).join(', ')}.`, code: 1 } };
}

/**
 * Forks the templates into a target, writing nothing over a file that is already there.
 *
 * A file that exists is left exactly as it is and named in the report. That is what makes a
 * second run safe: the assets are the consumer's from the moment they land (`R-SAFE-6`), so an
 * edited role prompt is the one thing `init` must never quietly replace, and it cannot tell an
 * edit from an original without keeping a copy of what it wrote — which is state, and state a
 * restart would have to rebuild (`D1`).
 *
 * `init` refuses a target that is the running package's source tree, lies within it, or holds it,
 * as `sameTree` answers against `packageRoot`, before it spawns or writes anything (`R-SAFE-5`).
 * So the check asks no `git`: git would name the repository above a subdirectory, and `init`
 * writes into `target` whatever git names. For the same reason it names `<target>/.rigger` as its
 * state directory before its one spawn (the architect's ruling 3, §5, on #332), which the sink
 * creates only at its first write, so a run that kills nothing creates none. A kill the sink
 * refused stops `init` before it writes anything, and it exits non-zero naming the kill.
 */
export const init = (options) => recording((opened) => forking(opened, options));

/**
 * What the `engineering` starter's run says of the config in force in `target`, which already held
 * one, as the `lines` it prints and the `code` it exits with (`R-INIT-20`, `R-INIT-21`).
 *
 * The validator alone rules on the config, so whether it refuses it for nothing but placeholders is
 * asked of it: each placeholder is answered in the copy `consumerConfig` gives, and it rules again.
 * The starter's own roles are read from its template, whose name is `CONFIG`, by the same reader.
 */
async function ruledInForce(target, templates, { ask, emitter, timeout }) {
  const { config, problem, commit } = await consumerConfig(target, { ask, emitter, timeout, judge: false });
  if (problem) return { code: 1, lines: [`the configuration in force was not read: ${problem}.`] };
  const named = commit === undefined ? `\`${CONFIG}\`` : `\`${CONFIG}\` at ${commit}, which \`${CONFIG_PIN}\` names,`;
  if (config === undefined) return { code: 1, lines: [`${named} was not read: its default export is absent.`] };
  const refusals = validate(config);
  if (config?.repo === PLACEHOLDER.repo) config.repo = 'owner/repository';
  if (config?.board?.project === PLACEHOLDER.project) config.board.project = 1;
  if (config?.temporal?.namespace === PLACEHOLDER.namespace) config.temporal.namespace = 'repository';
  if (validate(config).length > 0) return { code: 1, lines: listing(`${named} is refused:`, refusals) };
  const { config: own } = await consumerConfig(templates, { ask, emitter, timeout });
  const lacks = Object.keys(own.roles).filter((role) => !Object.hasOwn(config.roles, role)).map((role) => `\`${role}\``);
  return { code: 0, lines: lacks.length === 0 ? [] : [`${named} does not declare these roles of the starter: ${lacks.join(', ')}.`] };
}

/** What `init` answers where `failure` is the sink's refusal of a kill. Any other failure is thrown. */
function killRefused(failure) {
  if (failure.code !== EVENT_REFUSED) throw failure;
  return { text: `rigger init: ${failure.message}`, code: 1 };
}

/** An entry that exists or cannot be inspected; uncertainty must not authorize a fork. */
function mayHold(path) {
  try {
    lstatSync(path);
    return true;
  } catch (failure) {
    return failure.code !== 'ENOENT';
  }
}

/**
 * Evidence against treating Git's exit 128 as proof that a target is outside a repository.
 *
 * Git owns repository discovery (D16). This scan only vetoes a fork after Git could not name a
 * worktree. The real-Git tests measure three ways exit 128 differs from "not a repository": an
 * unsafe repository and an invalid gitfile have a `.git` entry, while a bare repository has its
 * administrative files at its root. A nonrepository with these same entries is also refused;
 * this guard does not claim that their presence establishes a usable repository.
 */
function gitMetadataAbove(dir) {
  for (let here = resolve(dir); ; here = dirname(here)) {
    if (mayHold(join(here, '.git'))) return true;
    if (['HEAD', 'config', 'objects', 'refs'].every((entry) => mayHold(join(here, entry)))) return true;
    if (dirname(here) === here) return false;
  }
}

/** `init`'s work, recording through the sink `opened` holds. */
async function forking({ sink, name }, {
  target = process.cwd(), templates = TEMPLATES, packageRoot = PACKAGE, timeout, ask, args = [],
} = {}) {
  const { starter, refusal } = starterIn(args);
  if (refusal) return refusal;
  if (sameTree(target, packageRoot)) return sourceTreeRefusal('init', real(target));
  const hooksEntry = lstatSync(join(target, '.githooks'), { throwIfNoEntry: false });
  if (hooksEntry?.isSymbolicLink()) {
    return { text: 'rigger init: .githooks is a symlink; refusing to write hooks.', code: 1 };
  }
  if (hooksEntry?.isFile()) {
    return { text: 'rigger init: .githooks is a regular file; refusing to write hooks.', code: 1 };
  }
  name(target);
  let read;
  try {
    read = await repoSlug(target, { ask, emitter: sink.emitter({ layer: 'L0' }), timeout });
  } catch (failure) {
    return killRefused(failure);
  }
  const { repo, why } = read;
  const git = { ask, emitter: sink.emitter({ layer: 'L0' }), timeout };
  let probe = target;
  while (!existsSync(probe) && dirname(probe) !== probe) probe = dirname(probe);
  const found = await repoRoot(probe, git);
  const targetPath = real(target);
  if (found.root === null && (found.status !== 128 || gitMetadataAbove(probe))) {
    return { text: `rigger init: cannot inspect the repository: ${found.why}`, code: 1 };
  }
  if (found.root !== null && found.root !== targetPath) {
    return { text: `rigger init: ${targetPath} is inside the repository at ${found.root}; refusing to install hooks below its top level.`, code: 1 };
  }
  let setHooks = false;
  if (found.root === targetPath) {
    const current = await gitAnswer(['-C', target, 'config', '--show-scope', '--get', 'core.hooksPath'], git);
    if (current.why === undefined) {
      const [scope, value] = current.stdout.trim().split('\t', 2);
      let pointsHere = value === '.githooks';
      if (isAbsolute(value)) {
        try {
          pointsHere = basename(value) === '.githooks' && realpathSync.native(dirname(value)) === targetPath;
        } catch {
          pointsHere = false;
        }
      }
      if (!['local', 'worktree'].includes(scope) || !pointsHere) {
        return { text: `rigger init: core.hooksPath is set in ${scope} to ${value}; refusing to change it.`, code: 1 };
      }
    } else if (current.status === 1) {
      setHooks = true;
    } else {
      return { text: `rigger init: cannot inspect core.hooksPath: ${current.why}`, code: 1 };
    }
    if (setHooks) {
      const gitHooks = await gitAnswer(['-C', target, 'rev-parse', '--git-path', 'hooks'], git);
      if (gitHooks.why !== undefined) return { text: `rigger init: ${gitHooks.why}`, code: 1 };
      if (gitHooks.stdout.trim() === '') return { text: 'rigger init: git named no hooks directory.', code: 1 };
      const hooks = resolve(target, gitHooks.stdout.trim());
      let entries;
      try {
        entries = readdirSync(hooks);
      } catch (failure) {
        if (failure.code !== 'ENOENT') return { text: `rigger init: cannot read git hooks: ${failure.message}`, code: 1 };
        entries = [];
      }
      const existing = entries.filter((entry) => {
        if (entry.endsWith('.sample')) return false;
        try {
          const file = statSync(join(hooks, entry));
          return file.isFile() && Boolean(file.mode & 0o111);
        } catch {
          return false;
        }
      });
      if (existing.length > 0) {
        return { text: `rigger init: executable hooks in Git's hooks directory would be disabled by core.hooksPath: ${existing.join(', ')}`, code: 1 };
      }
    }
  }
  let inForce = { code: 0, lines: [] };
  try {
    if (starter !== undefined && existsSync(join(target, CONFIG))) inForce = await ruledInForce(target, templates, git);
  } catch (failure) {
    return killRefused(failure);
  }
  const pinned = recordedCommit(packageRoot);
  const files = plan({ templates, starter, repo, commit: pinned.commit });
  const wrote = [];
  const skipped = [];
  for (const file of files) {
    const path = join(target, file.path);
    if (file.path === '.githooks/pre-push'
      ? lstatSync(path, { throwIfNoEntry: false })
      : existsSync(path)) {
      skipped.push(file.path);
      continue;
    }
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, file.content, { mode: file.path === '.githooks/pre-push' ? 0o755 : 0o666 });
    wrote.push(file.path);
  }
  if (setHooks) {
    const configured = await gitAnswer(['-C', target, 'config', '--local', 'core.hooksPath', '.githooks'], git);
    if (configured.why !== undefined) return { text: `rigger init: ${configured.why}`, code: 1 };
  }
  const skippedHook = skipped.includes('.githooks/pre-push');
  const hook = join(target, '.githooks/pre-push');
  const hookStats = skippedHook ? statSync(hook, { throwIfNoEntry: false }) : null;
  const matchesHook = hookStats?.isFile() && readFileSync(hook, 'utf8')
    === files.find((file) => file.path === '.githooks/pre-push').content;
  const executableHook = hookStats?.isFile() && Boolean(hookStats.mode & 0o111);
  return {
    text: [
      `rigger init: wrote ${wrote.length} of ${files.length} files into ${target}`,
      ...wrote.map((path) => `  ${path}`),
      ...listing(`left these ${skipped.length} alone, because they are already there:`, skipped),
      ...(skippedHook ? [`\`.githooks/pre-push\` ${matchesHook ? 'matches Rigger\'s hook' : 'is not Rigger\'s hook'}; it was left in place.`] : []),
      ...(skippedHook && !executableHook
        ? ['`.githooks/pre-push` is not executable; git will not run it.'] : []),
      ...(found.root === null ? [`did not set core.hooksPath because ${found.why}.`] : []),
      // Pinned to no commit, the workflow would run whatever Rigger is newest, so it is not forked.
      ...(pinned.commit === undefined
        ? [`did not fork \`${GATE_WORKFLOW}\`, because the Rigger package records no commit to pin it to: ${pinned.why}.`] : []),
      ...(repo ? [] : [`\`${CONFIG}\` names \`${PLACEHOLDER.repo}\`, because git named no \`origin\` remote to read it from: ${withoutUserinfo(why)}.`]),
      // Said only where the config was written, because a run that skipped it would be claiming
      // something about a file that is the consumer's by then and that `init` never read.
      ...(wrote.includes(CONFIG)
        ? [`\`${CONFIG}\` names \`${PLACEHOLDER.project}\` as its board, because a board number is `
          + `GitHub's and nothing here names it. Set \`board.project\` to the number your board's `
          + 'URL ends in: Rigger refuses this config until you do.']
        : []),
      ...inForce.lines,
    ].join('\n'),
    code: inForce.code,
  };
}
