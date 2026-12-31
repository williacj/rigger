// ABOUTME: The `setup-gate` verb, given the gate App's id and its key file or given nothing: it refuses a
// run descended from a dispatch, reads what earlier runs kept and the repository's settings, judges
// conflicts and ownership, then writes the gate's settings one at a time through L0's settings-write
// side. Given nothing, it keeps the App `gate` holds, or asks the owner to confirm one, creates it, and,
// for a user's repository, waits for the owner to install it before it writes the ruleset.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { validate } from '../config/validate.mjs';
import { descent } from '../execution/run.mjs';
import { readEvents } from '../observation/sink.mjs';
import { receiveConfirmation } from '../substrate/confirmation.mjs';
import { openBrowser } from '../substrate/browser.mjs';
import { appSide, manifest, pages } from '../substrate/forge/app.mjs';
import { repositoryReads } from '../substrate/forge/read.mjs';
import { settingsWriteSide } from '../substrate/forge/settings-write.mjs';
import { realHost } from '../substrate/host.mjs';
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

/** How long a run waits for the owner's confirmation, from asking (`R-GATE-49`), and for the installation (`R-GATE-114`). */
const HOUR = 3_600_000;

/** The pause between one read of the installation and the next, and the end of the hour in which none starts. */
const BETWEEN_READS = 10_000;

/** What the verb prints and exits with: its first line, then each of `lines` indented. */
const said = (first, lines, code) => ({ text: [`rigger setup-gate: ${first}`, ...lines.map((line) => `  ${line}`)].join('\n'), code });

/** The line `R-GATE-55` and `R-GATE-56` have every run given the App id `app` print. */
const ownerSteps = (app) => `left to you: creating the gate App, and installing it on the repository; it cannot tell whether the App ${app} is installed there`;

/** The line `R-GATE-60` has a run that keeps the App `app` print. */
const keepsSteps = (app) => `it keeps the App ${app} that GATE_APP_ID in gate names; it cannot tell whether the App ${app} is installed on the repository`;

/** How each instruction to install the App ends (`R-GATE-128`). */
const AGAIN = 'if it is not installed there, then run rigger setup-gate again in this checkout';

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
 * write goes through L0 with an `L0` emitter on the sink `record` opens. Besides the plain values,
 * each option is a dependency a test may replace: the read, settings-write and App sides, the
 * receiver, the opener, L5's reader `kept` and its writer `record`, the output writer `say`, and
 * `host`, which carries L1's process table and L0's clock, the one the verb times its hour by.
 */
export const setupGate = ({ record = recording, ...options } = {}) => record((opened) => settingUp(opened, options));

/** `setupGate`'s work, in the order "Before its first write" gives, then its writes. */
async function settingUp(opened, { args = [], target = process.cwd(), env = process.env, pid = process.pid, host, readTimeout, ...sides } = {}) {
  const { named, refusal } = await settled('setup-gate', opened, { target });
  if (refusal) return refusal;
  const { sink } = opened;
  const descended = await descent({ env, pid, repository: named, state: STATE, sink, host, readTimeout });
  if (descended.outcome === 'descends') return said(`refuses, because its process descends from a dispatch (by its ${descended.by}), so it wrote no setting`, [], 1);
  if (descended.outcome === 'unread') return said(`could not read the ${descended.input} to tell whether its process descends from a dispatch: ${printable(descended.reason)}; so it wrote no setting`, [], 1);
  const with_ = { reads: repositoryReads, writes: settingsWriteSide, app: appSide, receive: receiveConfirmation, open: openBrowser, kept: readEvents, say: (line) => process.stdout.write(`${line}\n`), ...sides, clock: (host ?? realHost).clock };
  if (args.length === 0) return judgedAndWritten(named, sink, null, with_);
  if (args.length !== 2) {
    const extra = args.length > 2 ? `, and was also given ${args.slice(2).map(printable).join(' ')}` : '';
    return said(`takes the gate App's id and the file holding its private key${extra}; so it wrote no setting and read nothing of the forge`, args.length > 0 ? [ownerSteps(printable(args[0]))] : [], 1);
  }
  return judgedAndWritten(named, sink, args, with_);
}

/**
 * The run past descent and its arguments: its inputs, its reads and tests, and its writes. `given` is
 * the App id and key file, or null for a run given neither, which keeps the App `gate` holds.
 */
async function judgedAndWritten(named, sink, given, sides) {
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
    for (const event of sides.kept(join(named, STATE))) if (event.event === 'settings.created' && Array.isArray(kept[event.kind])) kept[event.kind].push(event.id);
  } catch (cause) {
    if (cause.code !== 'ENOENT') refusals.push(`what earlier runs kept could not be read: ${printable(cause.message)}`);
  }
  if (invalid) return said('wrote no setting', [printable(invalid), ...refusals, ...owner], 1);

  const board = { repo: config.repo, ...config.board };
  const emitter = sink.emitter({ layer: 'L0' });
  const reads = sides.reads(board, { emitter });
  let carried = false;
  let made;
  const sent = [];
  const notes = [];
  const lost = [];
  // Whether a waiting run saw the App installed, and undefined in a run that is not one.
  let installed;
  const sight = () => (installed === undefined ? [] : [installed ? `it saw the App ${made.slug} installed on ${config.repo}` : `it saw no installation of the App ${made.slug} on ${config.repo}`]);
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
      if (carried || made) throw new Unsure(`the forge refused a read after ${made ? 'GitHub created the App' : 'its first write'}: ${why}`);
      refusals.push(`the forge refused a read: ${why}`);
      return undefined;
    }
  };
  // Each detail the list `ids` names, read one at a time in its order; a refused read keeps none.
  const each = async (ids, name) => {
    const found = [];
    for (const id of ids ?? []) found.push(await read(name, id));
    return found.filter(Boolean);
  };
  const branch = await read('readDefaultBranch');
  const seen = await read('readVisibility');
  const visibility = seen?.visibility;
  // `R-GATE-52`: GATE_APP_ID as decimal digits beside GATE_APP_PRIVATE_KEY, the secret read by name alone.
  const credentials = given ? {} : {
    held: await read('readEnvironmentVariable', GATE_ENVIRONMENT, 'GATE_APP_ID'),
    secret: await read('readEnvironmentSecret', GATE_ENVIRONMENT, 'GATE_APP_PRIVATE_KEY'),
  };
  if (credentials.secret === true && typeof credentials.held === 'string' && /^[0-9]+$/.test(credentials.held)) taken(credentials.held, keepsSteps);
  const workflow = branch && await read('readFileAt', branch.head, GATE_WORKFLOW);
  if (workflow === null) refusals.push(`${GATE_WORKFLOW} is not on the default branch ${printable(branch.name)}, and the gate needs it there`);
  const listed = await read('readRulesetList');
  const rulesets = await each(listed, 'readRuleset');
  const ruled = branch && await read('readRulesetRules', branch.name);
  const guarded = branch && await read('readProtection', branch.name);
  const rules = [...(ruled ?? []), ...(guarded ?? [])];
  const ids = visibility === 'public' ? await read('readEventPolicyList') : [];
  const policies = await each(ids, 'readEventPolicy');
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
  const requested = [];
  if (id === undefined) {
    const asked = await asking(config.repo, seen.owner, emitter, sides, notes, requested);
    if (asked.text) return asked;
    ({ made } = asked);
    app = made.id;
    id = String(app);
    key = made.key;
  }

  const install = made && `install the App ${made.slug} on ${config.repo} alone, at ${pages.install(made.slug)}`;
  // A ruleset an earlier run wrote that still blocks merges, since the App it requires no longer posts.
  const blocking = pins.some((pin) => pin !== null && Number(pin) !== app) ? [`${named_(mine)} still requires ${GATE_CONTEXT} from another App, so merges stay blocked until a later run changes it`] : [];
  const side = sides.writes(board, { emitter });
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
    const holding_ = `the variable GATE_APP_ID in ${GATE_ENVIRONMENT}, holding ${id}`;
    const idWrite = () => (variable === null ? write(holding_, () => side.createVariable(id)) : variable !== id ? write(holding_, () => side.updateVariable(id)) : { outcome: 'confirmed' });
    const secret = `the secret GATE_APP_PRIVATE_KEY in ${GATE_ENVIRONMENT}`;
    const keyWrite = () => write(secret, () => side.writeKey(key));
    // A creating run writes first the credential `gate` already holds, and the second only once the first is confirmed (`R-GATE-53`).
    const keyFirst = made && credentials.secret === true;
    const [first, second] = keyFirst ? [keyWrite, idWrite] : [idWrite, given || made ? keyWrite : null];
    const firstReply = await first();
    const skipped = made && firstReply.outcome !== 'confirmed' ? [`it left ${keyFirst ? `the variable GATE_APP_ID in ${GATE_ENVIRONMENT}` : secret} not holding: it sent no write of it, because the forge refused ${keyFirst ? secret : holding_}`] : [];
    const paired = firstReply.outcome === 'confirmed' && (given || made) && (await second()).outcome === 'confirmed';
    if (given && firstReply.outcome !== 'confirmed') await second();
    key = undefined;
    const keeps = 'the App remains on GitHub, and a later run given no App id keeps it';
    if (made) owner = paired ? [`${install}; it did not check whether the App is installed`, keeps]
      : ['the App remains on GitHub, and a later run given no App id does not keep it'];
    if (visibility === 'public') {
      const body = { name: POLICY_NAME, enforcement: 'active', conditions: { workflow_path: { include: [GATE_WORKFLOW], exclude: [] } }, rules: [{ type: 'restrict_action_events', parameters: { allowed_events: GATE_EVENTS } }] };
      if (!myPolicy) await write(`the Actions event policy "${POLICY_NAME}"`, () => side.createPolicy(body), 'policy');
      else if (!holdsPolicy(myPolicy)) await write(`the Actions event policy "${printable(myPolicy.name)}" (${myPolicy.id})`, () => side.changePolicy(myPolicy.id, widened(myPolicy)));
    }
    if (sent.some(({ reply }) => reply.outcome === 'refused')) {
      return said(`the gate's settings do not all hold on ${config.repo}`, [...sent.map(({ what, reply }) => `${what}: ${observed(reply)}`), ...skipped, `wrote no ruleset requiring ${GATE_CONTEXT}, because the forge refused a write above`, ...notes, ...lost, ...owner], 1);
    }
    // A waiting run (`R-GATE-108`) writes the ruleset only once it sees the App installed, as GitHub can refuse one pinned to an App that is not.
    if (made && seen.owner === 'user') {
      sides.say(`rigger setup-gate: it has not yet written the ruleset requiring ${GATE_CONTEXT}, and writes it once it sees the App installed; if this run stops before then, install the App, then run rigger setup-gate again in this checkout`);
      sides.say(`rigger setup-gate: ${install}; it waits for that until one hour from now`);
      owner = [keeps];
      installed = false;
      installed = await installation(sides.app({ clock: sides.clock, emitter }), made, config.repo, sides.clock, notes);
      made.key = undefined;
      if (!installed) return said(`the gate's settings do not all hold on ${config.repo}`, [...sent.map(({ what, reply }) => `${what}: ${observed(reply)}`), `${sight()[0]}, so it wrote no ruleset requiring ${GATE_CONTEXT}`, `${install}, ${AGAIN}`, ...blocking, ...notes, ...lost, ...owner], 1);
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
    return said(`stopped unsure: ${stop.message}`, [`it cannot tell what state the repository${made ? ' and the App it created are' : ' is'} in`, 'the writes it sent, with the answer it observed:', ...[...requested, ...sent].map(({ what, reply }) => `  ${what}: ${observed(reply)}`), ...notes, ...lost, ...sight(), ...(installed === false ? [`wrote no ruleset requiring ${GATE_CONTEXT}`, `${install}, ${AGAIN}`, ...blocking] : []), ...(made ? [] : owner)], 1);
  }
  // Every other refusal returned above, so one here is of the ruleset, the last write.
  if (sent.some(({ reply }) => reply.outcome === 'refused')) {
    const account = { login: config.repo.split('/')[0], kind: seen.owner };
    const finish = sent.at(-1).reply.status !== 422 ? [] : [`GitHub can refuse this ruleset where the App ${id} is not installed on ${config.repo}: install the App there, ${AGAIN}`,
      ...blocking, ...(made ? [] : [`GitHub lists the Apps ${account.login} owns at ${pages.list(account)}`])];
    return said(`the gate's settings do not all hold on ${config.repo}`, [...sent.map(({ what, reply }) => `${what}: ${observed(reply)}`), ...finish, ...notes, ...lost, ...sight(), ...owner], 1);
  }
  const holds = notes.length + lost.length === 0;
  return said(`${holds ? 'made' : 'wrote'} the gate's settings ${holds ? 'hold ' : ''}on ${config.repo}`, [...sent.map(({ what }) => `wrote ${what}`), ...notes, ...lost, ...sight(), ...owner], holds ? 0 : 1);
}

/**
 * Waits up to an hour from now for the owner to install the App `id` on `repo`, reading through the App
 * side ("Waiting for the installation"). It answers whether a read showed it there, and throws `Unsure`
 * on a refused read. The hour ends once the time of day or the elapsed time shows it passed, each read
 * afresh after every read and pause: a host asleep lengthens a pause, and the clock can be set.
 */
async function installation(side, { id, key }, repo, clock, notes) {
  const [owner, name] = repo.split('/');
  const [from, began] = [clock.now(), clock.elapsed()];
  const left = () => HOUR - Math.max(clock.now() - from, clock.elapsed() - began);
  for (let rest = HOUR; rest > 0; rest = left()) {
    if (rest >= BETWEEN_READS) {
      const answer = await side.installed({ id, key, owner, name }, clock.now() + rest);
      notes.push(...unrecordedOf(answer, 'the read of the App\'s installation').filter((note) => !notes.includes(note)));
      if (answer.outcome === 'refused' || left() <= 0) throw new Unsure(`the read of the App's installation on ${repo} failed: ${answer.failure?.message ?? 'it had no answer as the hour passed'}`);
      if (answer.outcome === 'installed') return true;
    }
    await clock.pause(Math.max(0, Math.min(BETWEEN_READS, left())));
  }
  return false;
}

/** The page where an App's owner deletes it, as the App side composes it. */
const deletion = pages.remove;

/** The events the sink refused of `what`, named, where `answer` carries any. */
const unrecordedOf = (answer, what) => (answer.unrecorded?.length > 0 ? [`the event sink refused to record ${[...new Set(answer.unrecorded.map(({ event }) => event))].join(', ')} of ${what}`] : []);

/**
 * The run given no App id that keeps none, from its question to the App GitHub created: it starts the
 * receiver, tells a user of earlier Apps, names the page where the owner confirms, opens the browser,
 * waits for the confirmation until the hour from asking, then asks GitHub to create the App
 * ("Creating the gate App"). It answers `{ made }`, the App and its key, or what the run prints and
 * exits with where it goes no further.
 */
async function asking(repo, kind, emitter, { app, receive, open, say, clock }, notes, requested) {
  const account = { login: repo.split('/')[0], kind };
  const listed = `GitHub lists the Apps of ${account.login} at ${pages.list(account)}`;
  const receiver = await receive({
    form: (confirmation) => ({ manifest: manifest({ page: `https://github.com/${repo}`, receiver: confirmation, name: `rigger gate ${repo}` }), address: pages.form(account) }),
    refused: (why) => say(`rigger setup-gate: refused a confirmation, and goes on waiting for its own: ${why}`),
  });
  if (receiver.why) return said(`asked for nothing and wrote no setting: ${printable(receiver.why)}`, notes, 1);
  if (kind === 'user') say(`rigger setup-gate: earlier Apps may exist on GitHub: Apps GitHub created under ${account.login} from an earlier run's request for ${repo}. It cannot tell whether any does; look for them where ${listed}`);
  const asked = clock.now();
  say(`rigger setup-gate: confirm the gate App's creation in the browser, at ${receiver.page}; it waits for that confirmation until one hour from now`);
  const opened = await open(receiver.page, { emitter });
  notes.push(...unrecordedOf(opened, 'the opener\'s command'));
  if (!opened.opened) say(`rigger setup-gate: could not open a browser: ${printable(opened.why)}; confirm at ${receiver.page}, or take the other route, the run given an App id and key file`);
  let timer;
  const code = await Promise.race([receiver.confirmed, new Promise((resolve) => { timer = clock.schedule(() => resolve(undefined), asked + HOUR - clock.now()); })]);
  clock.cancel(timer);
  if (code === undefined) {
    await receiver.stop();
    return said('wrote no setting and created no App, because no confirmation arrived within one hour of asking', notes, 1);
  }
  const answer = await app({ clock, emitter }).create(code, asked + HOUR);
  const request = 'the request to create the gate App';
  notes.push(...unrecordedOf(answer, request));
  // The outcome alone, as the answer holds the App's key, which the verb drops when the wait ends.
  requested.push({ what: request, reply: { outcome: answer.outcome } });
  const remains = 'the App remains on GitHub, and a later run given no App id does not keep it';
  if (answer.outcome === 'unsent') return said(`created no App and wrote no setting: ${answer.failure.message}`, notes, 1);
  if (answer.outcome === 'refused') return said(`created no App and wrote no setting: GitHub refused ${request}, with status ${answer.status}`, [answer.reason ? `GitHub's reason: ${answer.reason}` : 'it withholds GitHub\'s reason, as it could carry part of a secret', ...notes], 1);
  if (answer.outcome === 'unconfirmed') return said(`stopped unsure: ${request} stayed unconfirmed`, ['it cannot tell what state the repository and any App the request created are in', 'the requests it sent, with the answer it observed:', `  ${request}: ${observed(answer)}`, `${listed}, where you find and delete any App the request created`, ...notes], 1);
  const { id, slug, owner, key } = answer.app;
  if (!key) {
    const handed = [id && `the id ${id}`, slug && `the slug ${printable(slug)}`, owner && `the owner ${printable(owner.login)}`].filter(Boolean);
    const where = slug && owner ? `its owner deletes it at ${deletion(slug, owner)}` : listed;
    return said(`GitHub created an App, and it wrote no setting: GitHub's answer ${handed.length > 0 ? `named ${handed.join(', ')}, and ` : ''}was not whole, lacked a field or held a key that does not load`, [where, remains, ...notes], 1);
  }
  say(`rigger setup-gate: GitHub created the gate App ${slug} (${id}), owned by ${owner.login}; its owner deletes it at ${deletion(slug, owner)}`);
  if (owner.login.toLowerCase() !== account.login.toLowerCase() || owner.kind !== kind) return said(`wrote no setting, because GitHub created the App under the ${owner.kind} ${printable(owner.login)}, not the ${kind} ${account.login} that owns ${repo}`, [remains, ...notes], 1);
  return { made: { id, slug, key } };
}
