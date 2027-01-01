// ABOUTME: L0's workspace adapter: makes a branch worktree from main or a verified card head, or
// a detached worktree, removes one, and answers git questions about paths, branches and commits.
// Every git call it makes runs one at a time.

import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import { gitEnvironment } from './git-environment.mjs';
import { commandLines, commandName, EVENT_REFUSED, NOT_STARTED, runUntilStopped } from './process.mjs';
import { withoutUserinfo } from './userinfo.mjs';

/**
 * How long L0 lets one git call run before it kills the call's group, where the caller passes no
 * other value. A judgment, not a measurement. Its premise is #426 (M3-S1)'s report, which timed a
 * worktree's making at 57 ms and its removal at 51 ms on a clone of this repository, and a fetch
 * against a held commit at 57 ms (`docs/spikes/git-operations-at-once.md`). A fetch across a
 * network and a checkout of a large repository are unmeasured, so five minutes leaves them room,
 * while a git that hangs holds an attempt back by no more than five minutes.
 */
export const GIT_TIMEOUT = 300_000;

/**
 * How many times L0 tries a fetch that another process's fetch beats to the remote-tracking ref,
 * before it gives up (architect ruling 7, section 5). A judgment, not a measurement. Its premise is
 * #426 (M3-S1)'s report: in every round of fetches at once, at least one succeeded, and the loser
 * failed because the winner had already moved the ref, so a second try finds nothing left to race
 * unless a third fetch starts meanwhile. Three tries allow for that third.
 */
export const FETCH_TRIES = 3;

/** Causes L0 can distinguish while verifying a continuing line of work. */
export const LINE_MOVED = 'FORGE_LINE_MOVED';
export const LINE_DELETED = 'FORGE_LINE_DELETED';
export const FETCH_FAILED = 'FORGE_FETCH_FAILED';

/**
 * Git's words for a fetch another process's fetch beat to a remote-tracking ref, and the ref.
 *
 * A copy of git's answer (`D16` rule 2), tied to git by `test/worktrees.test.mjs`, which has the
 * real git print the refusal. Measured with git 2.54.0 and the `files` ref backend: a fetch that
 * lost the race exits 1 with `error: cannot lock ref 'refs/remotes/origin/main': is at <sha> but
 * expected <sha>` (#426 (M3-S1)'s report, "Failures, quoted"), and `git update-ref` moving a ref
 * from a value it does not hold prints the same clause after `fatal: update_ref failed for ref
 * '<ref>': `. Where git words it otherwise, such as under the `reftable` backend, which was not
 * measured, the race is not retried and the fetch rejects with git's own words.
 */
const RACED = /cannot lock ref '(refs\/remotes\/[^']+)': is at \S+ but expected \S+/;

/**
 * The lock reason `git worktree add` writes while it makes a worktree, and takes away once it has.
 *
 * A copy of git's answer (`D16` rule 2), tied to git by `test/worktrees.test.mjs`, which has git
 * list a worktree while `git worktree add` is making it. Measured with git 2.54.0 (Apple Git-157)
 * on 2026-09-30, by a smudge filter reading the worktree's administrative files mid-add: the file
 * `.git/worktrees/<name>/locked` held the 13 bytes `initializing\n`, under `LANG` `en_US.UTF-8` and
 * again under `de_DE.UTF-8`, and `git worktree list --porcelain` printed `locked initializing`. That
 * build printed its own messages in English under `de_DE.UTF-8` too, so whether a git that
 * translates its messages writes other words is unmeasured. Where it does, the lock reads as a
 * person's, and the attempt fails naming it rather than unlocking it.
 */
export const ADDING = 'initializing';

/**
 * A command line that is surely git's own `git worktree add`: it begins with git, spelled by its name
 * or by a path that holds no space, then any options of git's own, then `worktree add`. `ps` joins
 * arguments by spaces, so where an option's value ends is not known, and another git command given an
 * option can match too. Such a match only leaves a lock in place.
 */
export const WORKTREE_ADD = /^(?:[^ ]*\/)?git(?: -.*)? worktree add(?: |$)/is;

/** The same, where text holding a space comes before `/git`: git at such a path, or another program whose arguments speak of one. */
const PERHAPS_WORKTREE_ADD = /^.*\/git(?: -.*)? worktree add(?: |$)/is;

/** A name of printable ASCII alone, which is all `ps` is relied on to print as it is. */
const PLAIN = /^[ -~]+$/;

/**
 * The pid of a live process of the user's that could be the `git worktree add` making the worktree
 * that each of `paths` names, or nothing. It is one that runs git's own `git worktree add` and holds
 * the last name of one of them, in any case, since a volume may fold it. The whole path is not
 * compared, because the add may name it through a symbolic link, or by where it runs. `ps` may print
 * a name that is not `PLAIN` another way, so where either is not, any `git worktree add` could be the one.
 *
 * Where the command line does not settle whether the process is git, its own command name does, and
 * one that cannot be read counts as git.
 */
async function addAtWork(paths, host) {
  const names = paths.map((path) => basename(path));
  const named = (line) => names.some((name) => !PLAIN.test(name) || line.toLowerCase().includes(name.toLowerCase()));
  for (const { pid, line } of await commandLines(host)) {
    if (!named(line)) continue;
    if (WORKTREE_ADD.test(line)) return pid;
    if (!PERHAPS_WORKTREE_ADD.test(line)) continue;
    const name = await commandName(pid, host).catch(() => '');
    if (name === '' || /git[^/]*$/i.test(name)) return pid;
  }
  return undefined;
}

/** The remote whose default branch is the main line. */
const ORIGIN = 'origin';

/**
 * The tail of the one queue every git call this module makes waits in, whatever repository it is
 * on. A call waits for the one before it to settle, however it settled.
 *
 * One queue for the process, rather than one per repository, because a repository has as many
 * paths as it has working trees, and asking git which repository a path belongs to, by its common
 * directory, is itself a git call no queue would yet hold. One engine runs per repository (`D11`),
 * so the one queue holds that repository's calls alone. It reverses on a process serving several
 * repositories, whose calls would then wait on one another's.
 */
let tail = Promise.resolve();

/** Runs `step` once every call queued before it has settled, and settles as it does. */
function queued(step) {
  const ran = tail.then(step);
  tail = ran.then(() => {}, () => {});
  return ran;
}

/**
 * `env` with one more setting for git, after any `GIT_CONFIG_COUNT` already counts, since git takes
 * the last value it reads. It names `/dev/null`, which holds no file, as the hook directory, so git
 * runs no hook from `core.hooksPath` or `.git/hooks`. It writes no configuration file.
 */
function hookDirectoryOff(env) {
  const count = Number(env.GIT_CONFIG_COUNT ?? 0);
  return { ...env, GIT_CONFIG_COUNT: String(count + 1), [`GIT_CONFIG_KEY_${count}`]: 'core.hooksPath', [`GIT_CONFIG_VALUE_${count}`]: '/dev/null' };
}

/**
 * What every ref Rigger keeps for `branch` starts with, the tip's commit id following it (`R-WORK-82`). It is
 * composed, since git on macOS lists a decomposed name composed.
 */
const keptUnder = (branch) => `refs/rigger/kept/${branch.normalize('NFC')}/`;

/**
 * The adapter over the repository whose working tree is at `repository`. Every git call it makes
 * runs through L0's process adapter under `hookDirectoryOff(gitEnvironment())`, in `repository`,
 * as `git`, for at most `timeout` milliseconds, with its kills recorded through `emitter`, and
 * under a dispatch's preparation stop `stopping` where it is given (`runUntilStopped`).
 * Removal sets `rejectFailedChecks`: a check that gives no answer then rejects, while a missing
 * .git entry or administrative directory still reads as no linked worktree. An emptying's checks set
 * `rejectWarnings`: every call then rejects where git exits 0 and warned, since git reports a
 * directory it could not open there alone. `spared` answers whether no prune may run while git lists
 * an unlocked worktree at a path (`pruned`).
 */
export function workspaces({ host, repository, emitter, git = 'git', timeout = GIT_TIMEOUT, rejectFailedChecks = false, rejectWarnings = false, stopping, spared = () => false }) {
  /** Runs git one call at a time, records its end, and hands back its result or recording refusal. */
  const call = (args) => queued(async () => {
    const began = performance.now();
    let result, failure;
    try {
      result = await runUntilStopped(stopping, { host, command: git, args, cwd: repository, env: hookDirectoryOff(gitEnvironment()), timeout, emitter });
    } catch (error) {
      if (![NOT_STARTED, EVENT_REFUSED].includes(error.code) || typeof emitter?.emit !== 'function' || error.startCause?.kind === 'dispatch-timeout') throw error;
      failure = error;
      result = error.result;
    }
    const { exit, timedOut, stdout, stderr } = result ?? {};
    const operation = args.find((each, index) => !each.startsWith('-') && !['-C', '-c'].includes(args[index - 1]));
    const fields = { system: 'git', operation, ms: performance.now() - began, outcome: timedOut ? 'timed-out' : exit === 0 ? 'ok' : 'failed' };
    try {
      emitter.emit('call.end', fields);
    } catch (cause) {
      if (failure?.code === EVENT_REFUSED) {
        failure.unrecorded.push({ event: 'call.end', ...fields, cause });
        failure.message += `\ncall.end ${JSON.stringify(fields)} went unrecorded: ${cause.message}`;
        throw failure;
      }
      throw Object.assign(new Error(`the sink refused L0's call.end ${JSON.stringify(fields)}, so it went unrecorded: ${cause.message}`, { cause: failure ?? cause }), {
        code: EVENT_REFUSED, result, unrecorded: [{ event: 'call.end', ...fields, cause }],
      });
    }
    if (failure) throw failure;
    if (rejectWarnings && exit === 0 && stderr.length > 0) throw new Error(`\`${[git, ...args].join(' ')}\` warned: ${firstLine(withoutUserinfo(stderr.toString('utf8')))}`);
    return { args, exit, timedOut, stdout: stdout.toString('utf8'), stderr: stderr.toString('utf8') };
  });

  /** Runs git with `args` and hands back what it printed, rejecting where it did not exit 0. */
  const answer = async (args) => {
    const result = await call(args);
    if (result.exit !== 0) throw failed(git, result, timeout);
    return result.stdout;
  };

  /**
   * Fetches `branch` from `origin`, trying again, up to `FETCH_TRIES` tries in all, where another
   * process's fetch beat this one to the remote-tracking ref, and recording each retry. A sink that
   * refuses that record rejects the call with an `EVENT_REFUSED` failure naming it as unrecorded,
   * and the fetch is not tried again.
   *
   * Naming the branch still updates its remote-tracking ref where the remote's fetch refspec
   * covers it, measured with git 2.54.0, so an agent's own fetch in its worktree races this one on
   * that ref, which no queue here can hold. `--no-write-fetch-head` leaves `FETCH_HEAD` alone.
   */
  const fetched = async (branch) => {
    const args = ['fetch', '--no-write-fetch-head', ORIGIN, `refs/heads/${branch}`];
    for (let tries = 1; ; tries += 1) {
      const result = await call(args);
      if (result.exit === 0 && !result.timedOut) return;
      const ref = result.timedOut ? undefined : RACED.exec(result.stderr)?.[1];
      if (ref === undefined) throw failed(git, result, timeout);
      if (tries === FETCH_TRIES) {
        throw new Error(`\`${[git, ...args].join(' ')}\` lost the race for ${ref} to another process's fetch on all ${FETCH_TRIES} tries: ${firstLine(result.stderr)}`);
      }
      try {
        emitter.emit('fetch.retried', { ref, tries });
      } catch (cause) {
        const failure = new Error(`the sink refused L0's fetch.retried ${JSON.stringify({ ref, tries })}, so it went unrecorded, and L0 tried the fetch no more: ${cause.message}`, { cause });
        throw Object.assign(failure, { code: EVENT_REFUSED, unrecorded: [{ event: 'fetch.retried', ref, tries, cause }] });
      }
    }
  };

  /**
   * The main line: the branch `origin`'s `HEAD` names as the call begins, and the commit it holds,
   * fetched into this repository.
   *
   * Asked of `origin` rather than read off `refs/remotes/origin/HEAD`, which a clone writes once
   * and never moves, and which a repository need not hold at all.
   *
   * Measured with git 2.54.0: `git ls-remote --symref origin HEAD` prints `ref: refs/heads/<branch>`
   * and `<sha>`, each followed by a tab and `HEAD`, and where `origin`'s `HEAD` is detached it
   * prints the second line alone, which this rejects as naming no main line. The commit is the one
   * `origin` answered with, which the fetch after it brings.
   */
  /**
   * Each worktree `git worktree list --porcelain -z` lists: its path, `at`, as git holds it, the
   * branch it has checked out, whether its `HEAD` is detached, and the reason it is locked, an
   * empty one for a lock given none, or nothing where it is not locked. Measured with git 2.54.0:
   * each worktree is a run of NUL-ended fields, `worktree <path>`, `HEAD <sha>`, then `branch
   * refs/heads/<name>` or `detached`, then `locked` or `locked <reason>` where it is locked and
   * `prunable <reason>` where its directory is gone, the run ended by a second NUL.
   */
  const listed = async () => {
    const records = [];
    for (const record of (await answer(['worktree', 'list', '--porcelain', '-z'])).split('\0\0')) {
      const fields = record.split('\0').filter((field) => field !== '');
      const at = fields.find((field) => field.startsWith('worktree '))?.slice('worktree '.length);
      if (at === undefined) continue;
      const branch = fields.find((field) => field.startsWith('branch refs/heads/'))?.slice('branch refs/heads/'.length);
      const lock = fields.find((field) => field === 'locked' || field.startsWith('locked '));
      records.push({ at, branch, detached: fields.includes('detached'), locked: lock === undefined ? undefined : lock.slice('locked '.length) });
    }
    return records;
  };

  const fetchMainLine = async () => {
    const printed = await answer(['ls-remote', '--symref', ORIGIN, 'HEAD']);
    const named = /(?<![^\n])ref: refs\/heads\/([^\t\r\n]+)\tHEAD(?![^\n])/.exec(printed);
    const held = /(?<![^\n])([0-9a-f]+)\tHEAD(?![^\n])/.exec(printed);
    if (!named || !held) throw new Error(`\`${git} ls-remote --symref ${ORIGIN} HEAD\` named no branch for ${ORIGIN}'s HEAD, so there is no main line: ${JSON.stringify(withoutUserinfo(printed))}`);
    const branch = named[1];
    await fetched(branch);
    return { branch, commit: held[1] };
  };

  /** The commit the forge holds for `branch`, or a refusal naming a deleted branch. */
  const lineHead = async (branch) => {
    const ref = `refs/heads/${branch}`;
    const result = await call(['ls-remote', '--exit-code', ORIGIN, ref]);
    if (result.exit === 2 && !result.timedOut) throw Object.assign(new Error(`${ORIGIN}'s ${ref} was deleted`), { code: LINE_DELETED });
    if (result.exit !== 0 || result.timedOut) throw Object.assign(failed(git, result, timeout), { code: FETCH_FAILED });
    const line = result.stdout.split('\n').find((each) => each.endsWith(`\t${ref}`));
    if (line === undefined) throw Object.assign(new Error(`${ORIGIN} named no head for ${ref}: ${JSON.stringify(withoutUserinfo(result.stdout))}`), { code: FETCH_FAILED });
    return line.split('\t')[0];
  };

  /**
   * Has git forget each registration whose directory is gone. Git's prune also forgets an unlocked
   * worktree it cannot read, whose detached commits nothing then reaches (measured with git
   * 2.54.0), so L0 skips the prune while git lists one the caller has `spared`. Until that one is
   * gone, a registration whose directory was deleted, or whose add was interrupted before it made
   * one, stays, and git refuses an add at its path or on its branch.
   */
  const pruned = async () => {
    if ((await listed()).some(({ at, locked }) => locked === undefined && spared(at))) return;
    await answer(['worktree', 'prune']);
  };

  /**
   * Adds a worktree on `branch` at `commit`, resetting a local branch left by an attempt. A
   * registration whose directory was deleted must be pruned first. `-B` resets the branch where
   * it exists, and `--no-track` leaves the repository's shared config untouched. An add that
   * fails may already have moved the branch, and is not retried (#426, M3-S1).
   */
  const addAt = async (path, branch, commit) => {
    await pruned();
    await answer(['worktree', 'add', '--quiet', '--no-track', '-B', branch, path, commit]);
  };

  /** The record `listed` gives of the worktree at `path`, by its path as git holds it or by real path, or nothing. */
  const recordAt = async (path) => {
    const records = await listed();
    const wanted = realOrLeft(path);
    return records.find(({ at }) => at === path) ?? records.find(({ at }) => realOrLeft(at) === wanted);
  };

  return {
    fetchMainLine,

    /**
     * A linked maker's own git directory and common objects, refs and logs, by real path.
     * An absent common logs directory is named under its real parent without being made.
     * An unresolved existing path or a main working tree is refused, never granted.
     */
    async gitDirectories(path) {
      const [own, common] = (await answer(['-C', path, 'rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'])).replace(/\n$/, '').split('\n');
      if (realpathSync.native(own) === realpathSync.native(common)) throw new Error(`${path} is no linked worktree, so its common git directory cannot be granted`);
      const directories = [own, ...['objects', 'refs'].map((name) => join(common, name))].map((directory) => realpathSync.native(directory));
      const logs = join(realpathSync.native(common), 'logs');
      try {
        lstatSync(logs);
      } catch (failure) {
        if (failure.code !== 'ENOENT') throw failure;
        return [...directories, logs];
      }
      return [...directories, realpathSync.native(logs)];
    },

    /** The common git directory of the repository this adapter is over, by real path, as git answers. */
    async commonDirectory() {
      return realpathSync.native((await answer(['rev-parse', '--path-format=absolute', '--git-common-dir'])).replace(/\n$/, ''));
    },

    /**
     * The git directory, `own`, and the common directory, `common`, of the checkout or git directory
     * at `path`, by real path, as git answers. It is told that the git directory is the `.git` there,
     * or `path` itself where it holds none, so it never looks above, and that the working tree is
     * `path`, so no `core.worktree` plays a part (measured with git 2.54.0). Rejects where git finds
     * no repository there, or a path holds a newline.
     */
    async gitPlaces(path) {
      const named = lstatSync(join(path, '.git'), { throwIfNoEntry: false }) ? '.git' : '.';
      const lines = (await answer(['-C', path, `--git-dir=${named}`, '--work-tree=.', 'rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'])).split('\n');
      if (lines.length !== 3) throw new Error(`git's answer in ${path} is not two lines: ${JSON.stringify(lines)}`);
      const [own, common] = lines.slice(0, 2).map((each) => realpathSync.native(each));
      return { own, common };
    },

    /** Reads the checked-out `branch`'s commit at the tip of its own linked workspace `path`. */
    async tip(path, branch) {
      if (!(await this.isWorktree(path))) throw new Error(`${path} is not a linked worktree of this repository`);
      const checkedOut = (await answer(['-C', path, 'symbolic-ref', '--quiet', '--short', 'HEAD'])).trim();
      if (checkedOut !== branch) throw new Error(`${path} holds branch ${checkedOut}, not ${branch}`);
      return (await answer(['-C', path, 'rev-parse', '--verify', 'HEAD^{commit}'])).trim();
    },

    /** The path of each submodule the index of the worktree at `path` records, relative to it. This read starts no git command in one. */
    async submodules(path) {
      return (await answer(['--no-optional-locks', '-C', path, '-c', 'core.fsmonitor=false', 'ls-files', '--stage', '-z'])).split('\0').filter((line) => line.startsWith('160000 ')).map((line) => line.slice(line.indexOf('\t') + 1));
    },

    /**
     * What the workspace `path` on `branch` holds: the `tip` of the branch, or none where no `branch` is
     * given, as for a detached `HEAD`, the tracked files git's
     * status lists as `changed`, and the `untracked` files, each path relative to the workspace. It is
     * asked only of one whose `submodules` are none, since git's status starts a command in each.
     *
     * The settings given hold whatever the repository's or the person's say. Status lists a submodule
     * removed from the index, which it leaves out where told to ignore submodules. `--exclude-per-directory`
     * alone has git leave out only what the `.gitignore` files match, never what `info/exclude` or a
     * person's own rules do. Measured with git 2.54.0.
     */
    async workspaceContents(path, branch) {
      const settings = ['core.fsmonitor=false', 'core.fileMode=true', 'core.trustctime=true', 'core.checkStat=default', 'status.showUntrackedFiles=normal'];
      const pathsNamed = async (args) => (await answer(['--no-optional-locks', '-C', path, ...settings.flatMap((each) => ['-c', each]), ...args])).split('\0').filter((line) => line !== '');
      return {
        tip: branch === undefined ? undefined : await this.tip(path, branch),
        changed: (await pathsNamed(['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=no', '--ignore-submodules=none'])).map((line) => line.slice(3)),
        untracked: await pathsNamed(['ls-files', '--others', '--exclude-per-directory=.gitignore', '-z']),
      };
    },

    /** Makes a workspace at `path` with `branch` checked out at the main line's commit. */
    async make(path, branch) {
      const { commit } = await fetchMainLine();
      await addAt(path, branch, commit);
    },

    /** Fetches the card's forge line only while its head is the one L2 read. */
    async fetchLineAt(branch, expected) {
      const compare = async () => {
        const actual = await lineHead(branch);
        if (actual !== expected) throw Object.assign(new Error(`${ORIGIN}'s ${branch} moved from ${expected} to ${actual}`), { code: LINE_MOVED });
      };
      await compare();
      try {
        await fetched(branch);
      } catch (cause) {
        if (cause.code === EVENT_REFUSED) throw cause;
        throw Object.assign(cause, { code: FETCH_FAILED });
      }
      await compare();
      let kind;
      try {
        kind = (await answer(['cat-file', '-t', expected])).trim();
      } catch (cause) {
        if (cause.code === EVENT_REFUSED) throw cause;
        throw Object.assign(cause, { code: FETCH_FAILED });
      }
      if (kind !== 'commit') throw Object.assign(new Error(`${ORIGIN}'s ${branch} at ${expected} names a ${kind}, not a commit`), { code: FETCH_FAILED });
    },

    /**
     * How many commits the local `branch` holds that neither `start` nor any remote-tracking ref
     * holds, as `count`, with its `tip`. It is none where there is no such branch. It changes nothing.
     */
    async unpushed(branch, start) {
      // `show-ref --verify` looks up this one name, where `rev-parse` alone would also try it inside other refs' names.
      const held = await call(['show-ref', '--verify', '--quiet', `refs/heads/${branch}`]);
      if (held.exit === 1) return { count: 0 };
      if (held.exit !== 0) throw failed(git, held, timeout);
      const tip = (await answer(['rev-parse', '--verify', `refs/heads/${branch}`])).trim();
      return { tip, count: Number(await answer(['rev-list', '--count', tip, '--not', start, '--remotes'])) };
    },

    /**
     * Gives the commits on the local `branch` that neither `start` nor any remote-tracking ref holds a
     * ref of their own, and answers it as `ref` with how many there are as `count`, or answers nothing
     * where there are none (`R-WORK-82`). It changes no other ref. `written` is handed that answer once
     * git has answered, by exiting 0, that it wrote the ref, even where the sink refused a record of that
     * call, which then rejects. Any other end of it is no answer, whatever it wrote, and keeps nothing.
     */
    async keepUnpushed(branch, start, written) {
      const { tip, count } = await this.unpushed(branch, start);
      if (count === 0) return undefined;
      const set = { ref: `${keptUnder(branch)}${tip}`, count };
      await answer(['update-ref', '--no-deref', set.ref, tip]).catch((failure) => {
        if (failure.result?.exit === 0) written(set);
        throw failure;
      });
      written(set);
      return set;
    },

    /**
     * Each ref `keepUnpushed` has given `branch`, by what follows the whole branch name being one full commit
     * id, with whether it `builds` on `start` and whether it holds commits `start` lacks, `ahead`.
     */
    async unpushedKept(branch, start) {
      const listed = async (...only) => (await answer(['for-each-ref', '--format=%(refname)', ...only, keptUnder(branch)])).split('\n')
        .filter((ref) => /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(ref.slice(keptUnder(branch).length)));
      const refs = await listed();
      if (refs.length === 0) return [];
      const [building, ahead] = [await listed(`--contains=${start}`), await listed(`--no-merged=${start}`)];
      return refs.map((ref) => ({ ref, builds: building.includes(ref), ahead: ahead.includes(ref) }));
    },

    /** Makes the card's worktree at the already fetched commit `commit`, main's or its forge line's. */
    async makeAt(path, branch, commit) {
      await addAt(path, branch, commit);
    },

    /**
     * Makes a worktree at `path` with its `HEAD` detached at `commit`, making no branch.
     *
     * Measured with git 2.54.0 (Apple Git-157) on 2026-10-01, where git's answer can differ from
     * what L1 expects (`D16` rule 3). `--detach` makes no branch, and neither does a commit named by
     * its object name, so `git for-each-ref refs/heads` prints the same before and after. Git makes
     * every missing directory leading to `path`. Onto a directory that is there and not empty, it
     * exits 128 with `fatal: '<path>' already exists`; with a commit the repository does not hold,
     * it exits 128 with `fatal: invalid reference: <commit>` and makes no directory, not even the
     * leading ones. It names the worktree's administrative directory after `path`'s last name,
     * adding a number where one of that name is already registered, so two judges' `main` trees
     * never share one. Like `make`, it prunes first, since a registration whose directory was
     * deleted without git refuses an add at its path, exiting 128 with `fatal: '<path>' is a missing
     * but already registered worktree`. A registration locked with `initializing`, as a killed `git
     * worktree add` leaves it, is not pruned, and the add exits 128 with `fatal: '<path>' is a
     * missing but locked worktree`.
     */
    async makeDetached(path, commit) {
      await pruned();
      await answer(['worktree', 'add', '--quiet', '--detach', path, commit]);
    },

    /**
     * Whether the repository holds `commit` as a commit once it has fetched it from `origin`, and
     * where it does not, why. Git decides what names a commit (`D16` rule 1): `commit` is taken
     * only where git, asked to verify it, prints it back unchanged, so it is a full object name and
     * never a branch, an abbreviation or a refspec that a fetch could write a ref from.
     *
     * Measured with git 2.54.0 on 2026-10-01: `git rev-parse --verify` prints back any full-length
     * hexadecimal name in lower case whether or not the object is there, prints a branch's commit for
     * its name, and exits 1 for an abbreviation and for `main:refs/heads/x`. A fetch of a commit the
     * repository already holds exits 0 without asking `origin`; one `origin` holds, reachable from
     * any of its branches, is fetched under protocol version 2; one it does not hold exits 128 with
     * `fatal: remote error: upload-pack: not our ref <commit>`. A fetch that fails is read through
     * the check after it, so a commit held already is held whatever the fetch answered. That check is
     * `git cat-file -t`, which prints `commit` for a commit, `tag` for an annotated tag's own object,
     * which a peeling check such as `<name>^{commit}` would take for the commit it tags, and exits
     * 128 with `fatal: git cat-file: could not get object info` for an object the repository does not
     * hold. A timeout rejects.
     */
    async holdsAfterFetch(commit) {
      const named = await call(['rev-parse', '--verify', '--quiet', '--end-of-options', commit]);
      if (named.timedOut) throw failed(git, named, timeout);
      if (named.exit !== 0 || named.stdout.trim() !== commit) return { held: false, why: `git does not read ${commit} as a full object name` };
      const fetch = await call(['fetch', '--no-write-fetch-head', '--end-of-options', ORIGIN, commit]);
      if (fetch.timedOut) throw failed(git, fetch, timeout);
      const held = await call(['cat-file', '-t', '--end-of-options', commit]);
      if (held.timedOut) throw failed(git, held, timeout);
      if (held.exit === 0 && held.stdout.trim() === 'commit') return { held: true };
      if (held.exit === 0) return { held: false, why: `${commit} names a ${held.stdout.trim()}, not a commit` };
      return { held: false, why: fetch.exit === 0 ? `the repository does not hold ${commit}` : firstLine(fetch.stderr) };
    },

    /**
     * Removes the workspace at `path`, its directory and its registration, whatever an attempt
     * left in it. `--force` removes a worktree holding changes or untracked files, which git
     * otherwise refuses. Git itself refuses the repository's main working tree, exiting 128 with
     * `fatal: '<path>' is a main working tree`, and forgets a registered worktree whose directory
     * is already gone, exiting 0.
     */
    async remove(path) {
      await answer(['worktree', 'remove', '--force', path]);
    },

    /**
     * Whether `path` is a linked worktree of this repository: whether git, asked in `path`, finds
     * `path` the top of a working tree whose common directory is this repository's, and whose own
     * git directory is not that common directory, which is how the main working tree answers.
     *
     * Asked of what is at the path now, never read off `git worktree list`: git keeps listing a
     * worktree whose directory was deleted, and a locked one is never marked `prunable`, so a
     * plain directory, or another repository's worktree, made at a listed path would read as one.
     *
     * Measured with git 2.54.0, `git rev-parse --path-format=absolute --show-toplevel --git-dir
     * --git-common-dir` prints the three paths a line each. In the main working tree the git
     * directory and the common directory are one; in a linked worktree the git directory is
     * `<common>/worktrees/<name>`; in a directory below either, the top level is the worktree's,
     * not the directory's. Non-zero exits read as no unless `rejectFailedChecks` is set, when a
     * git or filesystem check giving no answer rejects. A missing .git entry still answers no.
     * After a non-zero exit, only ENOENT from lstat of the `gitdir:` target in the .git file
     * answers no: an existing but unreadable administrative directory must leave the check failed.
     * This distinguishes a dropped registration without interpreting git's diagnostic text.
     * Only a regular file is opened, because a read of a FIFO there would hold the engine.
     * A timeout rejects in either mode. A path holding a newline would split the answer, and so
     * is read as no.
     */
    async isWorktree(path) {
      const real = realOrNothing(path, rejectFailedChecks);
      if (real === undefined || !statSync(real).isDirectory()) return false;
      if (rejectFailedChecks) {
        // A linked worktree has its .git entry at its root. Absence proves this path is not one;
        // an unreadable entry or a failed git question proves nothing and must reject.
        try {
          lstatSync(join(real, '.git'));
        } catch (error) {
          if (error.code === 'ENOENT') return false;
          throw error;
        }
      }
      const own = (await answer(['rev-parse', '--path-format=absolute', '--git-common-dir'])).trim();
      const there = await call(['-C', real, 'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir']);
      if (there.timedOut) throw failed(git, there, timeout);
      if (there.exit !== 0) {
        if (rejectFailedChecks) {
          const target = statSync(join(real, '.git')).isFile() ? /^gitdir: ([^\r]+)$/.exec(readFileSync(join(real, '.git'), 'utf8').split('\n')[0])?.[1] : undefined;
          if (target !== undefined) {
            try {
              lstatSync(resolve(real, target));
            } catch (error) {
              if (error.code === 'ENOENT') return false;
              throw error;
            }
          }
          throw failed(git, there, timeout);
        }
        return false;
      }
      const [top, gitDirectory, common] = there.stdout.split('\n').map((each) => realOrNothing(each, rejectFailedChecks));
      return top === real && common === realOrNothing(own, rejectFailedChecks) && common !== undefined && gitDirectory !== common;
    },

    /**
     * What git lists for the worktree registered at `path`, compared by real path, or nothing
     * where it lists none: the branch it has checked out, whether its `HEAD` is detached, and the
     * reason it is locked, an empty one for a lock given none, or nothing where it is not locked.
     *
     * Read from `git worktree list --porcelain -z`, as `listed` says, which git lists whether or
     * not the directory is still there. The path is git's absolute one, which a registration whose
     * directory is gone keeps, so both are compared by the real path of what is left of them.
     */
    async registration(path) {
      const held = await recordAt(path);
      return held === undefined ? undefined : { branch: held.branch, detached: held.detached, locked: held.locked };
    },

    /**
     * Every worktree of the repository git lists, its main worktree included, as `listed` reads
     * them: its path `at` as git holds it, its branch, whether its `HEAD` is detached, and the
     * reason it is locked.
     */
    async listing() {
      return listed();
    },

    /**
     * The path of every worktree of the repository git lists, its main worktree included, as git
     * lists it, whether or not its directory is still there. Read as `registration` reads them.
     */
    async registered() {
      return (await listed()).map(({ at }) => at);
    },

    /** Forgets registrations whose directories are gone, as `pruned` says, leaving person-locked registrations intact. */
    async prune() {
      await pruned();
    },

    /**
     * Takes away the lock an interrupted `git worktree add` left on the worktree registered at
     * `path`, whether or not its directory is there. This is the only place Rigger removes a lock,
     * and it does so only once the add that took it cannot be at work, since an add outlives the
     * engine that started it, and a lock removed under it costs the workspace.
     *
     * `taken` is the caller's word that the worktree was in a scratch directory L1 took as an ended
     * dispatch's. A lock of any reason, or of none, is then that dispatch's own, and goes where nothing
     * is at the worktree's path any more.
     *
     * In order: the lock's reason must be `ADDING`, as any other but a `taken` one's is a person's; no live process of
     * the user's may be a `git worktree add` that could be making this directory, by the last name
     * of `path` or of the path git lists, which differ where `path` is a symbolic link; and the
     * lock must then still be there with that reason. A lock gone by then, or gone as git is asked to remove
     * it, went with the add that took it, so there is nothing to remove. A process table that
     * cannot be read rejects, and leaves the lock.
     *
     * The reads wait in the one git queue, so no `git worktree add` of this module's own is live
     * while they run, and one for another card is never taken for the add that left the lock.
     */
    async unlock(path, { taken = false } = {}) {
      const lockAt = async () => {
        const held = await recordAt(path);
        if (held?.locked === undefined) return undefined;
        if (held.locked !== ADDING && !(taken && lstatSync(held.at, { throwIfNoEntry: false }) === undefined)) throw new Error(`${path} is locked with the reason ${JSON.stringify(held.locked)}, so L0 leaves its lock in place`);
        return held;
      };
      const held = await lockAt();
      if (held === undefined) return;
      let adding;
      try {
        adding = await queued(() => addAtWork([path, held.at], host));
      } catch (cause) {
        throw new Error(`${path} is locked by \`git worktree add\`, and L0 could not read whether one is still at work, so it leaves the lock in place: ${cause.message}`, { cause });
      }
      if (adding !== undefined) throw new Error(`${path} is locked by \`git worktree add\`, and process ${adding} is a live one that may be making it, so L0 leaves the lock in place`);
      if (await lockAt() === undefined) return;
      const result = await call(['worktree', 'unlock', held.at]);
      if (result.exit !== 0 && await lockAt() !== undefined) throw failed(git, result, timeout);
    },

    /**
     * The real path, by `realpath(3)`, of the top of the working tree git finds for the path this
     * adapter was handed, which, for a directory below a worktree, is the worktree's, not the
     * directory's.
     */
    async topLevel() {
      return realpathSync.native((await answer(['rev-parse', '--path-format=absolute', '--show-toplevel'])).replace(/\n$/, ''));
    },

    /**
     * Whether git accepts `name` as a literal branch name, and where it does not, why (`D16` rule
     * 1: git owns what a valid branch name is). A literal name is one git accepts and prints back
     * unchanged: this compares git's printed name with the name asked, and copies no rule of git's
     * (the architect's ruling 9 on #423).
     *
     * Measured with git 2.54.0, run in the repository: `rigger-1` exits 0 printing `rigger-1`, and
     * `rigger-1.lock` exits 128 with `fatal: 'rigger-1.lock' is not a valid branch name`. Git's
     * answer differs from the name asked where it expands previous-checkout syntax: `@{-1}`, with
     * `owner-feature` the previous checkout, exits 0 printing `owner-feature`, and `@{-3}`, with
     * fewer previous checkouts, exits 128. `@` exits 0 printing `@`, so it is a literal name there,
     * which `git worktree add -B @` makes as `refs/heads/@`. Any non-zero exit is read as a refusal,
     * so a git that fails for another reason answers no with its own words; one the timeout ended
     * rejects.
     */
    async acceptsBranch(name) {
      const result = await call(['check-ref-format', '--branch', name]);
      if (result.timedOut) throw failed(git, result, timeout);
      if (result.exit !== 0) return { accepted: false, why: firstLine(result.stderr) };
      const printed = result.stdout.replace(/\n$/, '');
      if (printed !== name) return { accepted: false, why: `git expands ${name} to ${printed}, so it is not a literal branch name` };
      return { accepted: true };
    },
  };
}

/**
 * `path`'s real path, or nothing where no file is there to resolve. The real path is the file
 * system's own, `realpath(3)`, in the case the disk holds: git prints paths in that case, while
 * Node's JavaScript `realpathSync` keeps the case it was handed, so on a volume that folds case
 * two spellings of one directory would compare as two.
 */
function realOrNothing(path, rejectFailed = false) {
  try {
    return realpathSync.native(path);
  } catch (error) {
    if (rejectFailed && error.code !== 'ENOENT') throw error;
    return undefined;
  }
}

/**
 * `path`'s real path, or, where nothing is there, the real path of its parent joined to its name,
 * or `path` itself where neither resolves: so a path whose directory is gone still compares by the
 * real path of what is left of it.
 */
function realOrLeft(path) {
  return realOrNothing(path) ?? (realOrNothing(dirname(path)) === undefined ? path : join(realOrNothing(dirname(path)), basename(path)));
}

/**
 * The failure for a git call that exited non-zero or that its timeout ended, its message and its
 * `stderr` in git's words with no address's user information.
 */
function failed(git, { args, exit, timedOut, stderr: printed }, timeout) {
  const stderr = withoutUserinfo(printed);
  const command = `\`${[git, ...args].join(' ')}\``;
  if (timedOut) return Object.assign(new Error(`${command} ran past its timeout of ${timeout} ms, and L0 ended it`), { exit, stderr });
  return Object.assign(new Error(`${command} exited ${exit}: ${firstLine(stderr)}`), { exit, stderr });
}

/** The first line of `text`, git's words, holding anything but blanks, with no address's user information. */
const firstLine = (text) => withoutUserinfo(text).split('\n').find((line) => line.trim() !== '') ?? '';
