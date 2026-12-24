// ABOUTME: The `setup-gate` verb, given the gate App's id and its key file or given nothing: it refuses a
// run descended from a dispatch, reads what earlier runs kept and the repository's settings, judges
// conflicts and ownership, then writes the gate's settings one at a time through L0's settings-write
// side, keeping the App `gate` holds where it was given nothing.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { validate } from '../config/validate.mjs';
import { descent } from '../execution/run.mjs';
import { readEvents } from '../observation/sink.mjs';
import { repositoryReads } from '../substrate/forge/read.mjs';
import { settingsWriteSide } from '../substrate/forge/settings-write.mjs';
import { printable } from '../substrate/printable.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../substrate/process.mjs';
import { GATE_CONTEXT } from '../workflow/gate.mjs';
import { GATE_ENVIRONMENT, GATE_EVENTS, GATE_WORKFLOW, consumerConfig, covers, lackedEvents, settled } from './doctor.mjs';
import { CONFIG } from './init.mjs';
import { STATE, recording } from './recording.mjs';

/** The names `rigger setup-gate` gives the ruleset and the Actions event policy it creates. */
export const RULESET_NAME = 'rigger gate';
export const POLICY_NAME = 'rigger gate events';

/** The deployment-branch policy mode `gate` holds: selected branches, which its one policy names. */
const SELECTED = { protected_branches: false, custom_branch_policies: true };

/** What the verb prints and exits with: its first line, then each of `lines` indented. */
const said = (first, lines, code) => ({ text: [`rigger setup-gate: ${first}`, ...lines.map((line) => `  ${line}`)].join('\n'), code });

/** The line `R-GATE-55` and `R-GATE-56` have every run given the App id `app` print. */
const ownerSteps = (app) => `left to you: creating the gate App, and installing it on the repository; it cannot tell whether the App ${app} is installed there`;

/** The line `R-GATE-60` has a run that keeps the App `app` print. */
const keepsSteps = (app) => `it keeps the App ${app} that GATE_APP_ID in gate names; it cannot tell whether the App ${app} is installed on the repository`;

/** Why `R-GATE-23` refuses `appId` as an App id, or null where it names an App. */
function appIdRefusal(appId) {
  if (!/^[0-9]+$/.test(appId)) return `the App id ${printable(appId)} is not decimal digits`;
  // The App is its number: `0424242` names the App 424242, and a number past exact integers names none for certain.
  if (!Number.isSafeInteger(Number(appId))) return `the App id ${appId} is larger than any whole number rigger setup-gate can carry exactly`;
  if (Number(appId) === 0) return `the App id ${appId} names no App, as an App's id is at least 1`;
  return null;
}

/** What `failure`, or the first of its causes holding one, carries as `field`. */
function onCauses(failure, field) {
  let held = failure;
  while (held && held[field] === undefined) held = held.cause;
  return held?.[field];
}

/** The first line of what the forge printed for a read whose events went unrecorded. */
function answered(failure) {
  const result = onCauses(failure, 'result');
  if (!result) return 'no answer it observed';
  return result.timedOut ? 'no answer before the run stopped waiting' : String(result.stderr).trim().split('\n')[0] || `status ${result.exit}`;
}

/** Thrown to stop a run unsure (`R-GATE-82`), naming the refused read or the unconfirmed write. */
class Unsure extends Error {}

/** The answer a write observed, as `R-GATE-84` lists it. */
const observed = ({ outcome, status, reason }) => ({
  confirmed: 'confirmed',
  refused: `refused, ${status}: ${printable(reason)}`,
  unconfirmed: status === undefined ? 'no answer before the run stopped waiting' : `answered with status ${status}, which confirms nothing`,
})[outcome];

/** Whether `rules`, a ruleset's, require the gate's context. */
const requiresGate = (rules) => rules.some((rule) => rule.type === 'required_status_checks' && rule.parameters.required_status_checks.some((check) => check.context === GATE_CONTEXT));

/** Whether `policy` holds what the run makes hold: active, surely covering the gate's workflow and allowing the gate's events (`R-GATE-15`). */
const holdsPolicy = (policy) => policy.enforcement === 'active' && covers(policy) === true && policy.events.length > 0 && policy.events.every((events) => lackedEvents(events).length === 0);

/**
 * The body restoring `policy`, the verb's own, keeping each workflow it covers and each event it
 * allows: the gate's workflow added where it is not surely covered, that path taken from its
 * exclusions, and each rule given the gate's events it lacks (`R-GATE-15`).
 */
function widened({ name, workflowPath, events }) {
  const rules = (events.length > 0 ? events : [[]]).map((allowed) => ({ type: 'restrict_action_events', parameters: { allowed_events: [...allowed, ...lackedEvents(allowed)] } }));
  if (workflowPath === null) return { name, enforcement: 'active', rules };
  const exclude = workflowPath.exclude.filter((path) => path !== GATE_WORKFLOW);
  const include = covers({ workflowPath: { include: workflowPath.include, exclude } }) === true ? workflowPath.include : [...workflowPath.include, GATE_WORKFLOW];
  return { name, enforcement: 'active', conditions: { workflow_path: { include, exclude } }, rules };
}

/**
 * What the command prints for a `setup-gate` run, and the status it exits with. Every read and
 * write goes through L0 with an `L0` emitter on the sink `recording` opens.
 */
export const setupGate = (options) => recording((opened) => settingUp(opened, options));

/** `setupGate`'s work, in the order "Before its first write" gives, then its writes. */
async function settingUp(opened, { args = [], target = process.cwd(), send, env = process.env, pid = process.pid, host, readTimeout } = {}) {
  const { named, refusal } = await settled('setup-gate', opened, { target });
  if (refusal) return refusal;
  const { sink } = opened;
  const descended = await descent({ env, pid, repository: named, state: STATE, sink, host, readTimeout });
  if (descended.outcome === 'descends') return said(`refuses, because its process descends from a dispatch (by its ${descended.by}), so it wrote no setting`, [], 1);
  if (descended.outcome === 'unread') return said(`could not read the ${descended.input} to tell whether its process descends from a dispatch: ${printable(descended.reason)}; so it wrote no setting`, [], 1);
  if (args.length === 0) return judgedAndWritten(named, sink, null, send);
  if (args.length !== 2) {
    const extra = args.length > 2 ? `, and was also given ${args.slice(2).map(printable).join(' ')}` : '';
    return said(`takes the gate App's id and the file holding its private key${extra}; so it wrote no setting and read nothing of the forge`, args.length > 0 ? [ownerSteps(printable(args[0]))] : [], 1);
  }
  return judgedAndWritten(named, sink, args, send);
}

/**
 * The run past descent and its arguments: its inputs, its reads and tests, and its writes. `given` is
 * the App id and key file, or null for a run given neither, which keeps the App `gate` holds.
 */
async function judgedAndWritten(named, sink, given, send) {
  const refusals = [];
  let key;
  if (given) {
    const [, keyFile] = given;
    try {
      key = readFileSync(resolve(keyFile), 'utf8');
      if (key === '') refusals.push(`the key file ${printable(keyFile)} is empty`);
    } catch (cause) {
      refusals.push(`the key file ${printable(keyFile)} could not be read: ${printable(cause.message)}`);
    }
  }
  // The App id and what follows from it, once the run has one: given, or read from `gate`.
  let app = NaN;
  let valid = !given;
  let id;
  let owner = [];
  const taken = (appId, steps) => {
    const refused = appIdRefusal(appId);
    if (refused) refusals.unshift(refused);
    valid = /^[0-9]+$/.test(appId) && Number.isSafeInteger(Number(appId));
    app = Number(appId);
    id = valid ? String(app) : printable(appId);
    owner = [steps(id)];
  };
  if (given) taken(given[0], ownerSteps);
  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
  const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
  const kept = { ruleset: [], policy: [] };
  try {
    for (const event of readEvents(join(named, STATE))) if (event.event === 'settings.created' && Array.isArray(kept[event.kind])) kept[event.kind].push(event.id);
  } catch (cause) {
    if (cause.code !== 'ENOENT') refusals.push(`what earlier runs kept could not be read: ${printable(cause.message)}`);
  }
  if (invalid) return said('wrote no setting', [printable(invalid), ...refusals, ...owner], 1);

  const board = { repo: config.repo, ...config.board };
  const emitter = sink.emitter({ layer: 'L0' });
  const reads = repositoryReads(board, { send, emitter });
  let carried = false;
  const sent = [];
  const notes = [];
  const lost = [];
  const read = async (name, ...on) => {
    try {
      return await reads[name](...on);
    } catch (failure) {
      let why = printable(failure.message);
      if (failure?.code === EVENT_REFUSED) {
        const events = [...new Set((onCauses(failure, 'unrecorded') ?? []).map(({ event }) => event))];
        notes.push(`the event sink refused to record ${events.join(', ') || 'an event'} of the read ${name}`);
        why = `${why}; the forge answered: ${printable(answered(failure))}`;
      }
      if (carried) throw new Unsure(`the forge refused a read after its first write: ${why}`);
      refusals.push(`the forge refused a read: ${why}`);
      return undefined;
    }
  };
  const branch = await read('readDefaultBranch');
  const visibility = (await read('readVisibility'))?.visibility;
  // `R-GATE-52`: GATE_APP_ID as decimal digits beside GATE_APP_PRIVATE_KEY, the secret read by name alone.
  const credentials = given ? {} : {
    held: await read('readEnvironmentVariable', GATE_ENVIRONMENT, 'GATE_APP_ID'),
    secret: await read('readEnvironmentSecret', GATE_ENVIRONMENT, 'GATE_APP_PRIVATE_KEY'),
  };
  if (credentials.secret === true && typeof credentials.held === 'string' && /^[0-9]+$/.test(credentials.held)) taken(credentials.held, keepsSteps);
  const workflow = branch && await read('readFileAt', branch.head, GATE_WORKFLOW);
  if (workflow === null) refusals.push(`${GATE_WORKFLOW} is not on the default branch ${printable(branch.name)}, and the gate needs it there`);
  const listed = await read('readRulesetList');
  const rulesets = [];
  for (const id of listed ?? []) {
    const ruleset = await read('readRuleset', id);
    if (ruleset) rulesets.push(ruleset);
  }
  const ruled = branch && await read('readRulesetRules', branch.name);
  const guarded = branch && await read('readProtection', branch.name);
  const rules = [...(ruled ?? []), ...(guarded ?? [])];
  const ids = visibility === 'public' ? await read('readEventPolicyList') : [];
  const policies = [];
  for (const id of ids ?? []) {
    const policy = await read('readEventPolicy', id);
    if (policy) policies.push(policy);
  }
  const gate = await read('readEnvironment', GATE_ENVIRONMENT);
  if (gate?.policies === null) refusals.push(`the forge answered no deployment-branch policy list for the environment ${GATE_ENVIRONMENT}`);

  // What the reads show of each setting the run makes hold, which its writes and a refusal both use.
  const gateHolds = gate?.canAdminsBypass === false && gate.deploymentBranchPolicy?.protectedBranches === false && gate.deploymentBranchPolicy?.customBranchPolicies === true;
  const held = (gate?.deploymentBranchPolicy?.customBranchPolicies === true ? gate.policies : null) ?? [];
  const keep = branch && held.find(({ name, type }) => type === 'branch' && name === branch.name);
  const besides = held.filter((each) => each !== keep);
  const myPolicy = policies.find(({ id }) => kept.policy.includes(id));
  const mine = rulesets.find(({ id }) => kept.ruleset.includes(id));
  // It holds only where every pin the default branch's rules give the gate from it is the App's (`R-GATE-14`).
  const pins = rules.filter((rule) => rule.ruleset === mine?.id).flatMap((rule) => rule.checks.filter(({ context }) => context === GATE_CONTEXT).map(({ integrationId }) => integrationId));
  const holding = mine && pins.length > 0 && pins.every((pin) => pin !== null && Number(pin) === app);
  // Where the rules request was refused, what the ruleset's own detail shows: active, its gate check pinned to the App alone.
  const pinsHeld = (mine?.rules ?? []).filter(({ type }) => type === 'required_status_checks').flatMap((rule) => rule.parameters.required_status_checks.filter(({ context }) => context === GATE_CONTEXT).map(({ integration_id: pin = null }) => pin));
  const detailHolds = mine?.enforcement === 'active' && pinsHeld.length > 0 && pinsHeld.every((pin) => pin !== null && Number(pin) === app);

  const named_ = (ruleset) => `the ruleset "${printable(ruleset.name)}" (${ruleset.id})`;
  const unshown = 'and nothing earlier runs kept shows rigger setup-gate wrote it';
  for (const ruleset of rulesets.filter(({ id }) => !kept.ruleset.includes(id))) {
    const conflicting = rules.some((rule) => rule.ruleset === ruleset.id && rule.checks.some(({ context, integrationId }) => context === GATE_CONTEXT && integrationId !== null && Number(integrationId) !== app));
    if (ruleset.name === RULESET_NAME) refusals.push(`${named_(ruleset)} holds the name rigger setup-gate gives its own, ${unshown}`);
    else if (requiresGate(ruleset.rules) && !conflicting) refusals.push(`${named_(ruleset)} requires ${GATE_CONTEXT}, ${unshown}`);
  }
  if (valid) {
    for (const rule of rules.filter((each) => !(each.source === 'ruleset' && each.sourceType === 'Repository' && kept.ruleset.includes(each.ruleset)))) {
      const where = rule.source === 'protection' ? `classic branch protection on ${printable(branch.name)}`
        : rule.sourceType === 'Repository' ? named_(rulesets.find(({ id }) => id === rule.ruleset) ?? { name: '', id: rule.ruleset }) : `the ${printable(rule.sourceType)} ruleset ${rule.ruleset}`;
      for (const { integrationId } of rule.checks.filter(({ context, integrationId: pin }) => context === GATE_CONTEXT && pin !== null && Number(pin) !== app)) {
        refusals.push(`${where} requires ${GATE_CONTEXT} pinned to integration ${integrationId}, ${id === undefined ? 'not the App this run would create' : `not the App ${id}`}, ${unshown}`);
      }
    }
  }
  for (const policy of policies.filter(({ id }) => !kept.policy.includes(id))) {
    const named = `the Actions event policy "${printable(policy.name)}" (${policy.id})`;
    if (policy.name === POLICY_NAME) refusals.push(`${named} holds the name rigger setup-gate gives its own, ${unshown}`);
    if (policy.enforcement === 'active' && covers(policy) !== false && policy.events.some((events) => lackedEvents(events).length > 0)) {
      refusals.push(`${named} may cover ${GATE_WORKFLOW} and does not allow every one of ${GATE_EVENTS.join(', ')}, ${unshown}`);
    }
  }
  const none = 'nothing earlier runs kept shows rigger setup-gate wrote one';
  const unheld = [
    gate !== undefined && !gateHolds && [`the environment ${GATE_ENVIRONMENT}`, gate === null ? 'it is absent' : 'admins can bypass it, or it admits more than selected branches'],
    gate !== undefined && gate?.policies !== null && branch && !(keep && besides.length === 0) && [`the deployment-branch policy admitting ${printable(branch.name)} in ${GATE_ENVIRONMENT}`,
      gate === null ? `${GATE_ENVIRONMENT} is absent` : keep ? `${GATE_ENVIRONMENT} also admits ${besides.map(({ type, name }) => `the ${printable(type)} ${printable(name)}`).join(', ')}` : `${GATE_ENVIRONMENT} holds no such policy`],
    ...(gate === null ? ['variable GATE_APP_ID', 'secret GATE_APP_PRIVATE_KEY'].map((setting) => [`the ${setting} in ${GATE_ENVIRONMENT}`, `${GATE_ENVIRONMENT} is absent`]) : []),
    // A run given no App id that keeps none names a credential its read showed absent; a refused read shows nothing.
    gate !== null && id === undefined && credentials.secret === false && [`the secret GATE_APP_PRIVATE_KEY in ${GATE_ENVIRONMENT}`, `${GATE_ENVIRONMENT} holds no such secret`],
    visibility === 'public' && ids !== undefined && (myPolicy ? !holdsPolicy(myPolicy) : policies.length === ids.length)
      && [myPolicy ? `the Actions event policy "${printable(myPolicy.name)}" (${myPolicy.id})` : `the Actions event policy "${POLICY_NAME}"`, myPolicy ? 'it is not active, surely covering the gate\'s workflow and allowing the gate\'s events' : none],
    listed !== undefined && branch && (mine ? (ruled !== undefined ? !holding : !detailHolds) : rulesets.length === listed.length)
      && [mine ? named_(mine) : `the ruleset "${RULESET_NAME}"`, mine ? `it does not require ${GATE_CONTEXT} pinned to ${id === undefined ? 'the App this run would create' : `the App ${id}`} alone, active on the default branch` : none],
  ].filter(Boolean).map(([setting, why]) => `it left ${setting} not holding: ${why}`);
  if (refusals.length > 0) return said('wrote no setting', [...refusals, ...unheld, ...notes, ...owner], 1);
  // Until the run can ask the owner and create the App, a run that would ask names the other route.
  if (id === undefined) return said('wrote no setting, because gate holds no App for it to keep and it does not yet create one; the route is the run given an App id and key file', [...notes], 1);

  const side = settingsWriteSide(board, { emitter, send });
  const write = async (what, call, creates) => {
    let reply;
    let failure;
    try {
      reply = await call();
    } catch (thrown) {
      failure = thrown;
      if (failure?.code === NOT_STARTED) reply = { outcome: 'unconfirmed' };
      else if (failure?.made !== undefined) reply = { outcome: 'confirmed', id: failure.made.answer?.id };
      else if (failure?.code === EVENT_REFUSED) reply = failure.answer ?? { outcome: 'unconfirmed' };
      else throw failure;
    }
    sent.push({ what, reply });
    const unrecorded = (failure?.unrecorded ?? []).map(({ event }) => event);
    if (unrecorded.length > 0) notes.push(`the event sink refused to record ${unrecorded.join(', ')} of ${what}`);
    if (creates && reply.outcome === 'confirmed' && (failure?.made !== undefined && (failure.answer === undefined || unrecorded.includes('settings.created')))) {
      const id = Number.isSafeInteger(reply.id) ? ` ${reply.id}` : '';
      lost.push(`the ${creates}${id} it created could not be kept as written by rigger setup-gate, so a later run cannot show rigger setup-gate wrote it`);
    }
    if (reply.outcome === 'unconfirmed') throw new Unsure(`${what} stayed unconfirmed`);
    if (reply.outcome === 'confirmed') carried = true;
    return reply;
  };
  try {
    if (!gateHolds) await write(`the environment ${GATE_ENVIRONMENT}, with can_admins_bypass false and selected branches`, () => side.writeEnvironment(SELECTED));
    if (!keep) await write(`the deployment-branch policy admitting ${printable(branch.name)} in ${GATE_ENVIRONMENT}`, () => side.addBranchPolicy(branch.name));
    for (const policy of besides) {
      await write(`the removal of the deployment-branch policy for the ${printable(policy.type)} ${printable(policy.name)} from ${GATE_ENVIRONMENT}`, () => side.removeBranchPolicy(policy.id));
    }
    const variable = await read('readEnvironmentVariable', GATE_ENVIRONMENT, 'GATE_APP_ID');
    if (variable === undefined) return said('wrote no setting', [...refusals, ...sent.map(({ what, reply }) => `${what}: ${observed(reply)}`), ...unheld, ...notes, ...lost, ...owner], 1);
    if (variable === null) await write(`the variable GATE_APP_ID in ${GATE_ENVIRONMENT}, holding ${id}`, () => side.createVariable(id));
    else if (variable !== id) await write(`the variable GATE_APP_ID in ${GATE_ENVIRONMENT}, holding ${id}`, () => side.updateVariable(id));
    if (given) await write(`the secret GATE_APP_PRIVATE_KEY in ${GATE_ENVIRONMENT}`, () => side.writeKey(key));
    if (visibility === 'public') {
      const body = { name: POLICY_NAME, enforcement: 'active', conditions: { workflow_path: { include: [GATE_WORKFLOW], exclude: [] } }, rules: [{ type: 'restrict_action_events', parameters: { allowed_events: GATE_EVENTS } }] };
      if (!myPolicy) await write(`the Actions event policy "${POLICY_NAME}"`, () => side.createPolicy(body), 'policy');
      else if (!holdsPolicy(myPolicy)) await write(`the Actions event policy "${printable(myPolicy.name)}" (${myPolicy.id})`, () => side.changePolicy(myPolicy.id, widened(myPolicy)));
    }
    if (sent.some(({ reply }) => reply.outcome === 'refused')) {
      return said(`the gate's settings do not all hold on ${config.repo}`, [...sent.map(({ what, reply }) => `${what}: ${observed(reply)}`), `wrote no ruleset requiring ${GATE_CONTEXT}, because the forge refused a write above`, ...notes, ...lost, ...owner], 1);
    }
    // A repair keeps every rule and other required check the ruleset holds, the gate's pinned to the App once.
    const pinned = { context: GATE_CONTEXT, integration_id: app };
    const repinned = (mine?.rules ?? []).map(({ type, parameters }) => {
      if (parameters === null) return { type };
      if (!requiresGate([{ type, parameters }])) return { type, parameters };
      return { type, parameters: { ...parameters, required_status_checks: [pinned, ...parameters.required_status_checks.filter(({ context }) => context !== GATE_CONTEXT)] } };
    });
    // It keeps the branches the ruleset names, adding the default branch only where none of its names covers it.
    const own = `refs/heads/${branch.name}`;
    const { include = [], exclude = [] } = mine?.branches ?? {};
    const reaches = include.some((ref) => ['~DEFAULT_BRANCH', '~ALL', own].includes(ref));
    const body = {
      name: RULESET_NAME, target: 'branch', enforcement: 'active',
      conditions: { ref_name: { include: reaches ? include : [...include, '~DEFAULT_BRANCH'], exclude: exclude.filter((ref) => ref !== '~DEFAULT_BRANCH' && ref !== own) } },
      rules: requiresGate(repinned) ? repinned : [...repinned, { type: 'required_status_checks', parameters: { strict_required_status_checks_policy: false, required_status_checks: [pinned] } }],
    };
    if (!mine) await write(`the ruleset "${RULESET_NAME}" requiring ${GATE_CONTEXT} on the default branch`, () => side.createRuleset(body), 'ruleset');
    else if (!holding) await write(`${named_(mine)}, active and requiring ${GATE_CONTEXT} pinned to ${id}`, () => side.changeRuleset(mine.id, { ...body, name: mine.name }));
  } catch (stop) {
    if (!(stop instanceof Unsure)) throw stop;
    return said(`stopped unsure: ${stop.message}`, ['it cannot tell what state the repository is in', 'the writes it sent, with the answer it observed:', ...sent.map(({ what, reply }) => `  ${what}: ${observed(reply)}`), ...notes, ...lost, ...owner], 1);
  }
  if (sent.some(({ reply }) => reply.outcome === 'refused')) return said(`the gate's settings do not all hold on ${config.repo}`, [...sent.map(({ what, reply }) => `${what}: ${observed(reply)}`), ...notes, ...lost, ...owner], 1);
  const code = notes.length + lost.length > 0 ? 1 : 0;
  return said(`${code === 0 ? 'made' : 'wrote'} the gate's settings ${code === 0 ? 'hold ' : ''}on ${config.repo}`, [...sent.map(({ what }) => `wrote ${what}`), ...notes, ...lost, ...owner], code);
}
