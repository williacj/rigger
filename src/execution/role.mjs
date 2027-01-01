// ABOUTME: L1 asks a role's provider adapter for its CLI invocation and session folder, then
// hands the command and folder to L1's dispatching function.

import { lstatSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';

import { within } from './run.mjs';
import { SCRATCH_REFUSED, WORKSPACE_NOT_MADE, makeScratch } from './workspace.mjs';
import { gitEnvironment } from '../substrate/git-environment.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../substrate/process.mjs';
import { startFailure } from '../substrate/process.mjs';
import { ADAPTERS } from '../substrate/providers/adapters.mjs';
import { workspaces } from '../substrate/worktrees.mjs';

/**
 * What L1's `dispatch` is handed to run `answer`, L2's role answer (the architect's ruling 1, Q1
 * and Q4, on #467): the command, arguments and standard input the provider adapter answers, `cwd`
 * as the agent CLI's working directory, `directory` as the dispatch's directory, which `dispatch`
 * takes as its `workspace`, the environment, and the answer's `timeout`. It also answers the
 * answer's `facts` and the `digest` of its evidence L2 handed beside it, which `dispatch.start`
 * records: L1 records the digest it is handed and computes none (the architect's r2 ruling 6 on
 * #642). The caller adds
 * the dispatch's id, card, state directory and sink, and runs it once this has answered (ruling 5).
 *
 * L3 hands the directories beside L2's answer, which names none (ruling 3, P8): for a judge, `cwd`
 * is `main` and `directory` the judge's directory, and they differ. `reach` goes to the adapter
 * unchanged. The adapter is the module `adapters`, L0's map unless a test gives one, holds under
 * the answer's `provider`. It is handed the agent file joined under `cwd` as an absolute path, the
 * answer's `tier`, the prompt as `instruction` then `evidence`, and an L0 emitter under dispatch
 * `id` and `card`, through `sink`, for any process it runs (ruling 5). Where the answer carries
 * `check`, the command a judge's instruction names to check its verdict, it is handed that command
 * in `commands`, for the adapter to grant.
 * Only a dispatch L3 marks `maker` supplies a lazy `gitDirectories` reader through L0's workspace
 * adapter. An adapter that does not need git metadata never calls it.
 *
 * The environment is built in four steps (ruling 9): `env`, as L3 hands it; less every variable
 * that redirects git (`gitEnvironment`); less the variables the adapter's `unset` names; and then
 * the adapter's `env`, set over what is left. The evidence itself reaches no event.
 * The adapter also answers `folder`, or none, from the role's working directory and this
 * environment. L1 hands it to `dispatch` beside the role's scratch directory. For a dispatch L3
 * marks `judge`, it also answers the role as `judge`, so `dispatch` removes the judge's leftovers.
 * It answers the adapter's own `usageLimit` and `refusals`, where it has them, for `dispatch` to read
 * the output with.
 *
 * `scratch` is the card's scratch base, and `repository` the repository L1 made from, each of which
 * L3 hands unread from L1's make (the architect's rulings 19 and 21 on #467). Once the provider is
 * found, and before the adapter is asked for the invocation, L1 makes the dispatch's own scratch
 * directory under it (`makeScratch`, which reads L1's record in the state directory `state`), hands
 * the adapter its absolute path as `scratch`, and answers
 * it as `scratch` for `dispatch`, whose census sweeps it and whose record names it (ruling 20). A
 * rejection once that directory exists carries its path as `scratch` too, so L3 has L1 remove it
 * whether or not the dispatch starts (`ARCHITECTURE.md`, "A dispatch's scratch directory").
 *
 * `stopping`, the stop L1 makes for the dispatch's preparation (`preparationStop`), goes to the
 * scratch make's git reads, to the maker's git directory read and to the adapter, so a stopped
 * dispatch starts no process in its preparation, and one running is recorded as the dispatch's
 * group and ended as the stop arrives (`runUntilStopped`).
 *
 * A dispatch that cannot start rejects with `NOT_STARTED`, before `dispatch` runs, so L1 records no
 * `dispatch.start` for it: a provider the map does not hold; a `scratch` or `repository` that is
 * no absolute path; an unanswered scratch check or make; an `invocation` that rejects; or a
 * variable the adapter may not set (`unsettable`). Each names its reason. An answered scratch
 * refusal rejects with `SCRATCH_REFUSED`, for a maker or a judge. A scratch directory not made, because the file system or git gave
 * no answer, none in time, or an error, rejects with `NOT_STARTED` naming that directory as
 * `missing`, which no other dispatch that never started names, so L2 can withhold a judge for it
 * ("Failure model", step 4). A sink that refused one of L1's scratch events rejects as the
 * refused event it is (`EVENT_REFUSED`).
 */
export async function roleDispatch({ host, state, answer, cwd, directory, scratch, repository, reach, maker = false, judge = false, env, sink, id, card, stopping, adapters = ADAPTERS }) {
  const { provider } = answer;
  if (!Object.hasOwn(adapters, provider)) throw unstarted(`L0 holds no provider adapter named ${JSON.stringify(provider)}, which role ${answer.role} names`);
  if (typeof scratch !== 'string' || !isAbsolute(scratch)) throw startFailure(unstarted(`L3 handed it the scratch base ${JSON.stringify(scratch)} as scratch, which is no absolute path`), 'dispatch-location');
  if (typeof repository !== 'string' || !isAbsolute(repository)) throw startFailure(unstarted(`L3 handed it ${JSON.stringify(repository)} as repository, which is no absolute path`), 'dispatch-location');
  let made;
  try {
    made = await makeScratch({ host, state, base: scratch, role: answer.role, card, dispatch: id, repository, sink, stopping });
  } catch (cause) {
    if (cause.code === EVENT_REFUSED) throw cause;
    if (cause.code === SCRATCH_REFUSED) throw cause;
    if (cause.code === WORKSPACE_NOT_MADE) throw Object.assign(unstarted(cause.message, cause), { missing: cause.path, ...(cause.scratch === undefined ? {} : { scratch: cause.scratch }) });
    throw unstarted(cause.message, cause);
  }
  try {
    const environment = gitEnvironment(env);
    let invoked;
    try {
      if (typeof answer.agent !== 'string') throw startFailure(new TypeError('the configured agent file is no string'), 'agent-name-invalid');
      invoked = await adapters[provider].invocation({
        host,
        agent: resolve(join(cwd, answer.agent)),
        tier: answer.tier,
        prompt: `${answer.instruction}${answer.evidence}`,
        directory: cwd,
        card,
        commands: answer.check === undefined ? [] : [answer.check],
        scratch: made,
        reach,
        ...(maker ? { gitDirectories: () => workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card, dispatch: id }), stopping }).gitDirectories(cwd) } : {}),
        environment,
        emitter: sink.emitter({ layer: 'L0', card, dispatch: id }),
        stopping,
      });
    } catch (cause) {
      const failure = unstarted(`the ${provider} adapter answered no invocation for role ${answer.role}: ${cause.message}`, cause);
      if (cause.startCause !== undefined) {
        const { command, file, ...detail } = cause.startCause;
        failure.startCause = { ...detail, ...(command === undefined ? {} : { provider }), ...(file === undefined ? {} : { file: answer.agent }) };
      }
      if (cause.code === EVENT_REFUSED) failure.startCause = { kind: 'event-unrecorded' };
      throw failure;
    }
    const { command, args, input, unset, env: set, folder } = invoked;
    for (const [key, value] of Object.entries(set)) {
      const why = unsettable(key, value, unset, [directory, made]);
      if (why !== undefined) {
        const { reason, ...startCause } = why;
        throw Object.assign(unstarted(`the ${provider} adapter sets ${key}, which ${reason}`), { startCause });
      }
    }
    for (const name of unset) delete environment[name];
    Object.assign(environment, set);
    const { usageLimit, refusals } = adapters[provider];
    return { provider, command, args, input, cwd, workspace: directory, scratch: made, env: environment, folder, ...(usageLimit === undefined ? {} : { usageLimit }), ...(refusals === undefined ? {} : { refusals }), ...(judge ? { judge: answer.role } : {}), timeout: answer.timeout, facts: answer.facts, digest: answer.digest };
  } catch (failure) {
    throw Object.assign(failure, { scratch: made });
  }
}

/**
 * The failure of a role's dispatch that never started, which L3 hands L2 as the environment's
 * failure (the architect's ruling 5 on #467). L1 recorded no `dispatch.start` for it.
 */
const unstarted = (reason, cause) => Object.assign(new Error(`the role's dispatch did not start: ${reason}`, { cause }), { code: NOT_STARTED });

/**
 * Why an adapter may not set `key` to `value` for a dispatch whose directories are `directories`,
 * its own and its scratch directory, or nothing where it may (the architect's ruling 9 on #467, as
 * ruling 18 widens its limit 3). A key L1 removes would undo the removal:
 * one `gitEnvironment` removes, for #151, or one the adapter's own `unset` names, for the
 * measurement behind it. A value must be an absolute path whose real path is one of `directories`
 * or lies under one, compared as `escapes` in L1's dispatching function compares a step's working
 * directory, so whatever the agent writes there stays within the census's reach. A path
 * that does not exist yet resolves through its nearest existing parent (`realOnDisk`). A path that
 * cannot be resolved is refused. The reason never holds the value, which an adapter that set a
 * credential by mistake would carry to whoever records the failure.
 */
function unsettable(key, value, unset, directories) {
  const disallowed = (reason) => ({ reason, kind: 'adapter-variable', variable: key });
  if (Object.keys(gitEnvironment({ [key]: '' })).length === 0) return disallowed('is a variable that redirects git, which L1 removes');
  if (unset.includes(key)) return disallowed('is a variable the same adapter says its CLI must not inherit');
  if (typeof value !== 'string' || !isAbsolute(value)) return disallowed('is set to no absolute path');
  let real;
  let roots;
  try {
    real = realOnDisk(value);
    roots = directories.map((directory) => realpathSync.native(directory));
  } catch (cause) {
    return { reason: `is set to a path that cannot be resolved (${cause.code ?? 'unreadable'})`, kind: 'directory-unusable' };
  }
  return roots.some((root) => within(real, root)) ? undefined : disallowed(`is set to a path whose real path lies outside both the dispatch's directory ${roots[0]} and its scratch directory ${roots[1]}`);
}

/**
 * The real path of the absolute path `path`, which need not exist, read one segment at a time
 * from the root as the file system reads it. A segment that exists is resolved, a symbolic link
 * included, before the next is read; one that does not is taken as written, and so is everything
 * under it. `..` goes up from the real path reached so far, never from the path as written, so
 * `missing/../link` resolves `link`, and `link/..` is the parent of where `link` points. Anything
 * but an absent segment, such as a link that cannot be resolved, throws, so it is refused rather
 * than taken for absent.
 */
function realOnDisk(path) {
  let real = sep;
  for (const segment of path.split(sep)) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      real = dirname(real);
      continue;
    }
    const next = join(real, segment);
    try {
      lstatSync(next);
    } catch (failure) {
      if (failure.code !== 'ENOENT') throw failure;
      real = next;
      continue;
    }
    real = realpathSync.native(next);
  }
  return real;
}
