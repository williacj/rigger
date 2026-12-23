// ABOUTME: Tests `rigger setup-gate <app-id> <key-file>` in process over the fake gh as a stand-in for
// the forge: the states R-GATE-106 tabulates, conflicts, descent, its arguments, and its writes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// R-GATE-106 has the verb fix the names it gives what it creates, and fixes no value for either.
import { POLICY_NAME, RULESET_NAME, setupGate } from '../src/cli/setup-gate.mjs';
import { gateCheck } from '../src/cli/doctor.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../src/substrate/process.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { answerFakeGh, seedRepositoryAt } from './fake-gh.mjs';
import { bareCloneInto, gitIn, repositoryAt } from './git-repository.mjs';
import { minimalConfig } from './optional-config.mjs';
import { controlGitHost, trackerWorld } from './process-fixtures.mjs';
import { manualClock } from './clock-report-world.mjs';
import { keyFile } from './settings-key.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { createServer, get as httpGet } from 'node:http';
import { appSide } from '../src/substrate/forge/app.mjs';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { settingsWriteSide } from '../src/substrate/forge/settings-write.mjs';
import { receiveConfirmation } from '../src/substrate/confirmation.mjs';
import { openBrowser } from '../src/substrate/browser.mjs';
import { recording } from '../src/cli/recording.mjs';

/** The App id each run here is given, unless a test says otherwise, and another App's. */
const APP = '424242';
const OTHER_APP = 777;

/** The repository the config names, and the fake gh answers for. */
const REPO = minimalConfig().repo;

/** The gate workflow as `rigger init` forks it, at the path it forks it to. */
const WORKFLOW = '.github/workflows/rigger-gate.yml';
const WORKFLOW_TEXT = readFileSync(new URL('../templates/github/workflows/rigger-gate.yml', import.meta.url), 'utf8');

/** The header the Actions policy endpoints are sent with (`API_VERSION_HEADER`). */
const POLICY_VERSION = ['-H', 'X-GitHub-Api-Version: 2026-03-10'];


// What gh prints for an HTTP failure, as test/fake-gh.mjs's `GhPrinted` prints one and gh 2.105.0
// does: exit 1, `gh: <message> (HTTP nnn)` on stderr and the body on stdout. A call L0's timeout
// ended is a non-zero status with `timedOut` true and nothing printed, as `throughL0` hands it back.
const printed = (status, message) => ({ status: 1, timedOut: false, stdout: JSON.stringify({ message, status: String(status) }), stderr: `gh: ${message} (HTTP ${status})\n` });
const TIMED_OUT = { status: 143, timedOut: true, stdout: '', stderr: '' };

/**
 * What `gh secret set` prints where GitHub refuses the secret, as gh 2.105.0 returns `failed to set
 * secret %q: %w` around go-gh v2.17.0's `HTTP %d: %s (%s)`, and exits 1, as
 * test/settings-write.test.mjs draws it from those sources.
 */
const secretRefused = (status, message) => ({ status: 1, timedOut: false, stdout: '', stderr: `failed to set secret "GATE_APP_PRIVATE_KEY": HTTP ${status}: ${message} (https://api.github.com/repos/${REPO}/environments/gate/secrets/GATE_APP_PRIVATE_KEY)\n` });

/** A refusal with `status` and `message` as gh prints it for `request`: `gh secret set`'s form for the key, `gh api`'s for any other. */
const refusal = (status, message) => (request) => (request.args[0] === 'secret' ? secretRefused(status, message) : printed(status, message));

/** The process adapter's failure for a command that never started, as `runCommand` rejects with it. */
const notStarted = () => Object.assign(new Error('gh never started: spawn gh ENOENT'), { code: NOT_STARTED });

/**
 * The process adapter's failure where the sink refused `call.end` of a call that ran, carrying its
 * result as `runCommand` hands it (`ARCHITECTURE.md`, "L0's call events").
 */
const callEndRefused = ({ status, stdout = '', stderr = '' }) => Object.assign(new Error('the sink refused L0\'s call.end, so it went unrecorded: EIO'), {
  code: EVENT_REFUSED, result: { exit: status, timedOut: false, stdout: Buffer.from(stdout), stderr: Buffer.from(stderr) }, unrecorded: [{ event: 'call.end', cause: new Error('EIO') }],
});

/** One hour, `R-GATE-49`'s wait for the confirmation, in milliseconds. */
const HOUR = 3_600_000;

/** The receiver's `serve`, through the real `createServer` with no repeating connection check, as test/confirmation.test.mjs serves it (`D29` rule 3.5). */
const tierServe = (options, handler) => createServer({ ...options, connectionsCheckingInterval: 0 }, handler);

/** What `url` answers to a GET over the loopback, as `{ status, body }`. */
const fetched = (url, headers = {}) => new Promise((resolve, reject) => {
  httpGet(url, { headers }, (response) => {
    let body = '';
    response.setEncoding('utf8');
    response.on('data', (chunk) => { body += chunk; });
    response.on('end', () => resolve({ status: response.statusCode, body }));
  }).on('error', reject);
});

/** The manifest and the `state` the receiver's page holds, read as a browser reads its form. */
function formOf(page) {
  const action = /<form method="post" action="([^"]+)">/.exec(page)[1].replaceAll('&amp;', '&');
  const value = /name="manifest" value="([^"]*)"/.exec(page)[1].replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  return { action, state: new URL(action).searchParams.get('state'), manifest: JSON.parse(value) };
}

/**
 * GitHub's answer to a conversion, as `curl` hands it the App side: the body, then the status on a
 * line of its own (`src/substrate/forge/runners.mjs`). The body's fields are those GitHub's REST
 * documentation, "Create a GitHub App from a manifest", gives the 201: `id`, `slug`, `owner` with its
 * `login` and `type`, the secrets and `pem`.
 */
const conversion = ({ id, slug, login, type, pem }, status = 201) => ({
  status: 0, timedOut: false, stderr: '',
  stdout: `${JSON.stringify({ id, slug, node_id: `A_${id}`, name: `rigger gate ${slug}`, owner: { login, type }, client_id: `Iv1.${id}`, client_secret: 'fixture-client-secret', webhook_secret: null, pem })}\n${status}`,
});

/**
 * The stand-in for GitHub, the browser and the output beside the fake gh of `gateWorld`: the doubles
 * the verb takes, each over the world's `send`, and one `log` holding, in order, each forge request,
 * each `curl` request and its answer, the receiver's start, the opener's call and each line the verb
 * says. `browser` is what the owner's browser does with the page the opener is handed: by default it
 * reads the page, posts its form to the address in its `action`, and brings back a confirmation for
 * its `state` with a code GitHub issued, as GitHub's redirect does. Each action posted is in `actions`,
 * each code issued in `issued` and each code a conversion carried in `converted`. `github` answers
 * each conversion: by default GitHub creates an App owned by the account whose page the form posted
 * to, as `ARCHITECTURE.md`'s "What the browser asks GitHub for" gives those pages, and answers the 201.
 * A code GitHub did not issue gets GitHub's 404, an answer that documentation lists for that request. Each App created is in `apps`. Its slug holds no
 * account's login, so a test can look for the owner apart from the App. `opener` answers the opener's call.
 */
function standIn({ send, statePath }) {
  const stand = { log: [], said: [], apps: [], manifests: [], pages: [], codes: 0, pending: 0, overlaps: [], opened: [], waiting: [], actions: [], issued: [], converted: [] };
  /** Settles once the opener has been called `count` times in all. */
  stand.untilOpened = (count = 1) => new Promise((resolve) => {
    const check = () => (stand.opened.length >= count ? resolve() : stand.waiting.push(check));
    check();
  });
  const counted = async (entry, call) => {
    if (stand.pending > 0) stand.overlaps.push(entry);
    stand.log.push(entry);
    stand.pending += 1;
    try { return await call(); } finally { stand.pending -= 1; }
  };
  const logged = (command, args, options) => counted(`forge ${spelled({ args })}`, () => send(command, args, options));
  stand.create = () => {
    // The account whose page the form last posted to; with no form posted, the repository's owner.
    const action = stand.actions.at(-1);
    const posted = action === undefined ? null : new URL(action);
    const page = posted && `${posted.origin}${posted.pathname}`;
    const organization = page && /^https:\/\/github\.com\/organizations\/([^/]+)\/settings\/apps\/new$/.exec(page)?.[1];
    const owner = page === null ? { login: REPO.split('/')[0], type: JSON.parse(readFileSync(statePath, 'utf8')).repository.owner ?? 'User' }
      : page === 'https://github.com/settings/apps/new' ? { login: REPO.split('/')[0], type: 'User' }
        : organization ? { login: organization, type: 'Organization' } : { login: `no-account-at-${page}`, type: 'Unknown' };
    const app = { id: 5_000_001 + stand.apps.length, slug: `gate-app-${stand.apps.length + 1}`, ...owner, pem: keyFile().text };
    stand.apps.push(app);
    return app;
  };
  stand.github = ({ code }) => (stand.issued.length > 0 && !stand.issued.includes(code)
    ? { status: 0, timedOut: false, stderr: '', stdout: `${JSON.stringify({ message: 'Not Found' })}\n404` }
    : conversion(stand.create()));
  const curl = async (command, args, options) => {
    const code = /app-manifests\/([^/]+)\/conversions/.exec(options.input)?.[1];
    if (code !== undefined) stand.converted.push(code);
    const answer = await counted(`curl ${code === undefined ? 'installation' : 'conversion'}`, () => stand.github({ command, args, options, code }));
    stand.log.push('curl answered');
    return answer;
  };
  stand.browser = async (page) => {
    const { body } = await fetched(page);
    const form = formOf(body);
    stand.manifests.push(form.manifest);
    stand.actions.push(form.action);
    stand.codes += 1;
    stand.issued.push(`fixture-code-${stand.codes}`);
    return fetched(`${form.manifest.redirect_url}?code=fixture-code-${stand.codes}&state=${form.state}`);
  };
  stand.opener = () => ({ opened: true });
  stand.sides = {
    reads: (board, options) => repositoryReads(board, { ...options, send: logged }),
    writes: (board, options) => settingsWriteSide(board, { ...options, send: logged }),
    app: (options) => appSide({ ...options, send: curl }),
    receive: async (options) => {
      stand.log.push('receiver started');
      const receiver = await (stand.receive ?? receiveConfirmation)({ ...options, serve: tierServe });
      if (receiver.page) stand.pages.push(receiver);
      return receiver;
    },
    open: async (address, options) => {
      stand.log.push(`open ${address}`);
      stand.opened.push(address);
      for (const check of stand.waiting.splice(0)) check();
      if (stand.browser) stand.browsing = stand.browser(address);
      return stand.opener(address, options);
    },
    say: (line) => { stand.said.push(line); stand.log.push(`said ${line}`); },
  };
  return stand;
}

/** Everything a run printed: the lines it said as it went, then its last text. */
const printedBy = (world, { text }) => [...world.run.stand.said, text].join('\n');

/**
 * A repository and a stand-in forge for one `rigger setup-gate` run or more: the fake gh's state,
 * seeded with `seed` over a repository whose default branch is `main` and holds the gate workflow
 * unless `workflow` is false, and a `send` that records each request with its standard input in
 * order, hands it to the fake gh in process, and answers instead with what `script` returns for it.
 * L1's descent reads a controlled process table where process 700 descends from nothing, and git is
 * the real one, under a manual clock.
 */
function gateWorld(t, { seed = {}, workflow = true, script = () => undefined } = {}) {
  const root = realpathSync.native(temporaryDirectory('rigger-setup-gate-', { context: t }));
  const source = repositoryAt(join(root, 'source'), workflow ? { [WORKFLOW]: WORKFLOW_TEXT } : { README: 'No gate here.\n' });
  gitIn(source, 'branch', '-M', 'main');
  const origin = bareCloneInto(source, join(root, 'origin.git'));
  const statePath = join(root, 'forge.json');
  writeFileSync(statePath, JSON.stringify({ repo: REPO, project: minimalConfig().board.project, model: {}, origin, writes: [], sent: [] }));
  seedRepositoryAt(statePath, { environments: {}, rulesets: [], policies: [], rules: {}, ...seed });
  const main = repositoryAt(join(root, 'main'), { 'rigger.config.mjs': `export default ${JSON.stringify(minimalConfig())};\n` });
  const key = keyFile();
  const keyPath = join(root, 'gate-app.pem');
  writeFileSync(keyPath, key.text);

  const clock = manualClock(0);
  const world = trackerWorld(clock, 900_050_000);
  world.table.clear();
  world.table.set(700, { pid: 700, parent: 1, group: 700, started: 'Thu Oct 29 12:00:00 2026', state: 'S' });
  const originals = controlGitHost(realHost, clock);
  t.after(() => { for (const [name, descriptor] of originals) Object.defineProperty(realHost, name, descriptor); });

  const requests = [];
  let pending = 0;
  const overlaps = [];
  const send = async (command, args, options = {}) => {
    const request = { args, input: options.input, side: options.side };
    if (pending > 0) overlaps.push(args);
    requests.push(request);
    pending += 1;
    try {
      const scripted = await script(request, world);
      if (scripted !== undefined) return { timeout: 60_000, ...scripted };
      return { timedOut: false, timeout: 60_000, ...(await answerFakeGh(statePath, args, { input: () => options.input ?? '', now: () => '2026-12-21T00:00:00Z' })) };
    } finally {
      pending -= 1;
    }
  };
  const forge = () => JSON.parse(readFileSync(statePath, 'utf8')).repository;
  const stand = standIn({ send, statePath });
  // A receiver a failed test left listening is stopped, so the file still reaches its verdict.
  t.after(() => Promise.all(stand.pages.map((receiver) => receiver.stop())));
  const run = (args = [APP, keyPath], { env = {} } = {}) => setupGate({ args, target: main, ...stand.sides, env, pid: 700, host: world.host });
  run.stand = stand;
  return { root, main, keyPath, key, requests, overlaps, forge, run, world, statePath, send };
}

/** The first field a repository query selects. */
const SELECTED_FIELD = /repository\(owner: "[^"]+", name: "[^"]+"\) \{ (\w+)/;

/** Each request the stand-in recorded as `METHOD path` or the gh command, the repository written as `R`. */
const spelled = ({ args }) => (args[0] === 'api' && args[1] !== 'graphql'
  ? `${args[args.indexOf('-X') + 1]} ${args[1].replace(`repos/${REPO}/`, '')}`
  : args[0] === 'api' ? `graphql ${SELECTED_FIELD.exec(args[3])?.[1] ?? args[3]}` : args.slice(0, 3).join(' '));

/** The writes among `requests`, each spelled. */
const writesOf = (requests) => requests.filter(({ args }) => !(args[0] === 'api' && (args[1] === 'graphql' || args.includes('GET')))).map(spelled);

/** The settings R-GATE-106 names, as the stand-in holds them after a run that made them hold. */
const HELD_ENVIRONMENT = { can_admins_bypass: false, deployment_branch_policy: { protected_branches: false, custom_branch_policies: true } };

/** The gate's events as R-GATE-15 names them, written out rather than imported. */
const EVENTS = ['pull_request_target', 'issue_comment', 'issues'];

/**
 * Asserts the stand-in holds every setting R-GATE-106 names for a run given `APP` and the world's
 * key file: `gate` and its one policy, the variable, the secret sent the key file's bytes, one
 * ruleset of the repository's own pinning the gate to the App, and, where `open`, the event policy.
 */
function assertHolds(world, { open = true } = {}) {
  const held = world.forge();
  const gate = held.environments.gate;
  assert.deepEqual({ can_admins_bypass: gate.can_admins_bypass, deployment_branch_policy: gate.deployment_branch_policy }, HELD_ENVIRONMENT);
  assert.deepEqual(gate.branch_policies.map(({ name, type }) => ({ name, type })), [{ name: 'main', type: 'branch' }]);
  assert.deepEqual(gate.variables, { GATE_APP_ID: APP });
  assert.deepEqual(gate.secrets, ['GATE_APP_PRIVATE_KEY']);
  const keys = world.requests.filter(({ args }) => args[0] === 'secret');
  assert.equal(keys.at(-1)?.input, world.key.text, 'the secret was not sent the key file\'s bytes');
  const own = held.rulesets.filter(({ source_type: source }) => source === 'Repository' && source !== undefined);
  assert.deepEqual(own.map(({ name, enforcement, conditions, rules }) => ({ name, enforcement, branches: conditions.ref_name, checks: rules.flatMap((rule) => rule.parameters?.required_status_checks ?? []) })),
    [{ name: RULESET_NAME, enforcement: 'active', branches: { include: ['~DEFAULT_BRANCH'], exclude: [] }, checks: [{ context: 'rigger/gate', integration_id: Number(APP) }] }]);
  if (!open) return;
  const policies = (held.policies ?? []).filter(({ name }) => name === POLICY_NAME);
  assert.deepEqual(policies.map(({ enforcement, conditions, rules }) => ({ enforcement, paths: conditions.workflow_path, rules: rules.map(({ type, parameters }) => ({ type, events: sameEvents(parameters.allowed_events) })) })),
    [{ enforcement: 'active', paths: { include: [WORKFLOW], exclude: [] }, rules: [{ type: 'restrict_action_events', events: true }] }]);
}

/** Whether `allowed` holds each of the gate's events and no other, in whatever order. */
const sameEvents = (allowed) => allowed.length === EVENTS.length && EVENTS.every((event) => allowed.includes(event));

/** The run's line saying it left `setting` not holding, and why. */
const leftUnheld = (setting, why) => `\n  it left ${setting} not holding: ${why}`;

/** The lines R-GATE-55 and R-GATE-56 have every run given `app` print. */
const OWNER_STEPS = /left to you: creating the gate App, and installing it on the repository/;
const cannotTell = (app = APP) => new RegExp(`it cannot tell whether the App ${app} is installed there`);

// proves R-GATE-106, R-GATE-11, R-GATE-37, R-GATE-12, R-GATE-13, R-GATE-14, R-GATE-15, R-GATE-24, R-GATE-25
test('every setting absent, the workflow on the default branch: the run makes its settings hold, names each, and exits 0', async (t) => {
  const world = gateWorld(t);
  const { text, code } = await world.run();
  assert.equal(code, 0, text);
  assertHolds(world);
  assert.equal(world.forge().rulesets.length, 1);
  assert.equal(world.forge().policies.length, 1);
  for (const named of ['environment gate', 'deployment-branch policy admitting main', 'variable GATE_APP_ID', 'secret GATE_APP_PRIVATE_KEY', `Actions event policy "${POLICY_NAME}"`, `ruleset "${RULESET_NAME}"`]) {
    assert.match(text, new RegExp(named.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `the output does not name ${named}`);
  }
});


// The seeds below are shaped as test/settings-reads.test.mjs shapes them: rulesets and rules as gh
// 2.105.0 printed this repository's on 2026-12-18, and Actions policies as
// test/fixtures/rigger-actions-policy-2026-11-09.json holds one, with ids, names and pins replaced.

/** A required check on `context`, pinned to `pin`, or to no integration where `pin` is null. */
const check = (pin, context = 'rigger/gate') => (pin === null ? { context } : { context, integration_id: pin });

/** A ruleset of the repository's own, requiring `checks` on the branches `include` names and `exclude` does not. */
const ownRuleset = (id, { name = `ruleset ${id}`, enforcement = 'active', checks = [check(Number(APP))], include = ['~DEFAULT_BRANCH'], exclude = [] } = {}) => ({
  id, name, target: 'branch', source_type: 'Repository', source: REPO, enforcement, node_id: `RRS_${id}`,
  conditions: { ref_name: { exclude, include } }, bypass_actors: [], current_user_can_bypass: 'never',
  rules: [{ type: 'required_status_checks', parameters: { strict_required_status_checks_policy: false, do_not_enforce_on_create: false, required_status_checks: checks } }],
});

/** The rule the branch `main` answers for ruleset `id`, of `source`, requiring `checks`. */
const branchRule = (id, checks, source = 'Repository', enforcement = 'active') => ({
  type: 'required_status_checks', ruleset_source_type: source, ruleset_source: source === 'Repository' ? REPO : 'acme', ruleset_id: id, enforcement,
  parameters: { strict_required_status_checks_policy: false, do_not_enforce_on_create: false, required_status_checks: checks },
});

/** Ruleset `id` of the repository's own, and the rule `main` answers for it where it applies there. */
const rulesetSeed = (id, options = {}) => {
  const ruleset = ownRuleset(id, options);
  const { include, exclude } = ruleset.conditions.ref_name;
  const names = (refs) => refs.some((ref) => ['~DEFAULT_BRANCH', '~ALL', 'refs/heads/main'].includes(ref));
  const applies = ruleset.enforcement === 'active' && names(include) && !exclude.some((ref) => ['~DEFAULT_BRANCH', 'refs/heads/main'].includes(ref));
  return { rulesets: [ruleset], rules: { main: applies ? [branchRule(id, ruleset.rules[0].parameters.required_status_checks)] : [] } };
};

/** Classic branch protection on `main`, requiring each of `checks` by its App pin. */
const protection = (checks) => ({ protections: { main: { required_status_checks: { strict: false, contexts: checks.map(({ context }) => context), checks: checks.map(({ context, integration_id: pin }) => ({ context, app_id: pin ?? null })) } } } });

/** An Actions policy, its `workflow_path` condition absent where `include` is null. */
const policy = (id, { name = `policy ${id}`, enforcement = 'active', include = [WORKFLOW], exclude = [], events = [['pull_request_target', 'issues', 'issue_comment']], source_type = 'Repository' } = {}) => ({
  id, name, target: 'actions', source_type, source: REPO, enforcement,
  conditions: include === null ? {} : { workflow_path: { exclude, include } },
  rules: events.map((allowed) => ({ type: 'restrict_action_events', parameters: { allowed_events: allowed } })),
});

/** A `gate` holding every setting the run makes hold, with `fields` over it. */
const heldGate = (fields = {}) => ({ environments: { gate: { ...HELD_ENVIRONMENT, branch_policies: [{ id: 5, name: 'main', type: 'branch' }], variables: { GATE_APP_ID: APP }, secrets: ['GATE_APP_PRIVATE_KEY'], ...fields } } });

/** Records, as an earlier run's L0 records it, that `rigger setup-gate` created the `kind` `id`, in `repository`'s stream. */
async function keptIn(repository, kind, id) {
  const { openSink } = await import('../src/observation/sink.mjs');
  const sink = openSink({ directory: join(repository, '.rigger'), run: randomUUID(), now: () => 0 });
  sink.emitter({ layer: 'L0' }).emit('settings.created', { kind, id });
  sink.end();
}

/** Whether `request` is the one spelled `spelledAs`. */
const is = (spelledAs) => (request) => spelled(request) === spelledAs;

/** A script answering each request `matches` with `answer`, and the stand-in's own answer to every other. */
const answering = (matches, answer) => (request) => (matches(request) ? (typeof answer === 'function' ? answer(request) : answer) : undefined);

/** Asserts a run wrote no setting: the stand-in's record holds no write. */
const wroteNothing = (world, what) => assert.deepEqual(writesOf(world.requests), [], `${what}: a write was sent`);

// proves R-GATE-19, R-GATE-79
test('the gate workflow not on the default branch: the run writes no setting, names why, and exits non-zero', async (t) => {
  const world = gateWorld(t, { workflow: false });
  const { text, code } = await world.run();
  assert.notEqual(code, 0);
  wroteNothing(world, 'no workflow');
  assert.match(text, /\.github\/workflows\/rigger-gate\.yml is not on the default branch main/);
  for (const line of [
    leftUnheld('the environment gate', 'it is absent'),
    leftUnheld('the deployment-branch policy admitting main in gate', 'gate is absent'),
    leftUnheld('the variable GATE_APP_ID in gate', 'gate is absent'),
    leftUnheld('the secret GATE_APP_PRIVATE_KEY in gate', 'gate is absent'),
    leftUnheld(`the Actions event policy "${POLICY_NAME}"`, UNSHOWN),
    leftUnheld(`the ruleset "${RULESET_NAME}"`, UNSHOWN),
  ]) assert.ok(text.includes(line), `${line}\n---\n${text}`);
});

/** Why a run names a ruleset or policy as not holding where nothing earlier runs kept names one: ownership it cannot show, never absence. */
const UNSHOWN = 'nothing earlier runs kept shows rigger setup-gate wrote one';

// proves R-GATE-81
test('a run refused before its first write names only the settings its reads show not holding, and why each was left so', async (t) => {
  await t.test('the environment and its policy holding, a kept ruleset unpinned, the workflow absent', async (t) => {
    const world = await keptWorld(t, { workflow: false, seed: { ...heldGate(), ...rulesetSeed(21, { checks: [check(null)] }), policies: [policy(41)] } }, [['ruleset', 21], ['policy', 41]]);
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'no workflow');
    assert.ok(text.includes(leftUnheld('the ruleset "ruleset 21" (21)', 'it does not require rigger/gate pinned to the App 424242 alone, active on the default branch')), text);
    assert.doesNotMatch(text, /it left the (environment|deployment-branch|variable|secret|Actions)/);
  });
  await t.test('the environment read refused', async (t) => {
    const world = gateWorld(t, { workflow: false, script: answering(READS['a setting the verb writes'][0], printed(403, 'Forbidden')) });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'the environment read refused');
    assert.doesNotMatch(text, /it left the (environment|deployment-branch|variable|secret)/);
    assert.ok(text.includes(leftUnheld(`the ruleset "${RULESET_NAME}"`, UNSHOWN)), text);
  });
  await t.test('gate admitting the default branch and another, the workflow absent', async (t) => {
    const world = gateWorld(t, { workflow: false, seed: heldGate({ branch_policies: [{ id: 5, name: 'main', type: 'branch' }, { id: 6, name: 'release', type: 'branch' }, { id: 7, name: 'v1', type: 'tag' }] }) });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'another branch admitted');
    assert.ok(text.includes(leftUnheld('the deployment-branch policy admitting main in gate', 'gate also admits the branch release, the tag v1')), text);
    assert.doesNotMatch(text, /it left the environment gate/);
  });
  await t.test('the variable read refused before any write, gate and its policy holding', async (t) => {
    const world = gateWorld(t, { seed: heldGate(), script: answering(is('GET environments/gate/variables/GATE_APP_ID'), printed(403, 'Forbidden')) });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'the variable read refused');
    assert.match(text, /the forge refused a read: readEnvironmentVariable on board 3 failed: .*HTTP 403/);
    for (const line of [leftUnheld(`the Actions event policy "${POLICY_NAME}"`, UNSHOWN), leftUnheld(`the ruleset "${RULESET_NAME}"`, UNSHOWN)]) assert.ok(text.includes(line), `${line}\n---\n${text}`);
    assert.doesNotMatch(text, /it left the (environment|deployment-branch)/);
  });
});

// proves R-GATE-81
test('a read of steps 4 to 7 the forge refuses after an earlier one answered: the refused read named, each setting the earlier reads showed not holding named with why, no setting written, non-zero', async (t) => {
  const unpinned = leftUnheld('the ruleset "ruleset 21" (21)', 'it does not require rigger/gate pinned to the App 424242 alone, active on the default branch');
  const noRuleset = leftUnheld(`the ruleset "${RULESET_NAME}"`, UNSHOWN);
  const rows = [
    ['the visibility, after the default branch', READS['the visibility']],
    ['the workflow, after the visibility', READS['the workflow']],
    ['the rulesets, after the workflow', READS['a ruleset']],
    ['a ruleset\'s detail, after the list and a kept ruleset\'s detail read disabled', [is('GET rulesets/22'), 'readRuleset'], { rulesets: [ownRuleset(21, { enforcement: 'disabled' }), ownRuleset(22)] }, [['ruleset', 21]], [unpinned]],
    ['the branch rules, after an empty ruleset list', READS['branch rules'], {}, [], [noRuleset]],
    ['the branch rules, after a kept ruleset pinned to another App', READS['branch rules'], rulesetSeed(21, { checks: [check(999)] }), [['ruleset', 21]], [unpinned]],
    ['the branch rules, after a kept ruleset unpinned', READS['branch rules'], rulesetSeed(21, { checks: [check(null)] }), [['ruleset', 21]], [unpinned]],
    ['branch protection, after an empty ruleset list', READS['branch protection'], {}, [], [noRuleset]],
    ['branch protection, after a kept ruleset read disabled', READS['branch protection'], rulesetSeed(21, { enforcement: 'disabled' }), [['ruleset', 21]], [unpinned]],
    ['branch protection, after a kept ruleset on release alone', READS['branch protection'], rulesetSeed(21, { include: ['refs/heads/release'] }), [['ruleset', 21]], [unpinned]],
    ['branch protection, after a kept ruleset on the default branch pinned to another App', READS['branch protection'], rulesetSeed(21, { checks: [check(999)] }), [['ruleset', 21]], [unpinned]],
    ['the event policy list, after no ruleset', READS['an Actions event policy'], {}, [], [noRuleset]],
    ['policy 42, after a kept policy 41 read disabled', [is('GET actions/policies/42'), 'readEventPolicy'], { policies: [policy(41, { enforcement: 'disabled' }), policy(42)] }, [['policy', 41]],
      [noRuleset, leftUnheld('the Actions event policy "policy 41" (41)', 'it is not active, surely covering the gate\'s workflow and allowing the gate\'s events')]],
  ];
  // What each refused request's line names it by, which no other request of steps 4 to 7 shares.
  const described = {
    readVisibility: 'the visibility', readFileAt: `${WORKFLOW} at`, readRulesetList: 'the rulesets', readRuleset: 'the ruleset 22',
    readRulesetRules: 'the ruleset rules for branch main', readProtection: 'the classic protection of branch main',
    readEventPolicyList: 'the Actions event policies', readEventPolicy: 'the Actions event policy 42',
  };
  const refusedLines = new Map();
  for (const [name, [matches, operation], seed = {}, created = [], unheld = []] of rows) {
    await t.test(name, async (t) => {
      const world = await keptWorld(t, { seed, script: answering(matches, printed(403, 'Forbidden')) }, created);
      const { text, code } = await world.run();
      assert.notEqual(code, 0);
      wroteNothing(world, name);
      const [refused] = text.split('\n').filter((line) => line.includes('the forge refused a read'));
      assert.ok(refused?.includes(`the forge refused a read: ${operation} on board 3 failed: reading ${described[operation]}`) && refused.includes('(HTTP 403)'), text);
      for (const [other, line] of refusedLines) if (other !== operation) assert.notEqual(refused, line, `${operation} and ${other} are refused alike`);
      refusedLines.set(operation, refused);
      for (const line of unheld) assert.ok(text.includes(line), `${line}\n---\n${text}`);
    });
  }
});

/** Each read the first table names, by what the run sends for it. */
const READS = {
  'the default branch': [is('graphql defaultBranchRef'), 'readDefaultBranch'],
  'the visibility': [is('graphql visibility'), 'readVisibility'],
  'the workflow': [is('graphql object'), 'readFileAt'],
  'a ruleset': [is('GET rulesets?includes_parents=false&per_page=100&page=1'), 'readRulesetList'],
  'branch rules': [is('GET rules/branches/main?per_page=100&page=1'), 'readRulesetRules'],
  'branch protection': [is('GET branches/main/protection'), 'readProtection'],
  'an Actions event policy': [is('GET actions/policies?per_page=100&page=1'), 'readEventPolicyList'],
  'a setting the verb writes': [is('GET environments/gate'), 'readEnvironment'],
};

// proves R-GATE-79
test('a read the forge refuses before the first write, of each kind the first table names, with 403, a 5xx or no answer: no setting written, the read named, non-zero', async (t) => {
  for (const [kind, [matches, operation]] of Object.entries(READS)) {
    for (const [answer, shown] of [[printed(403, 'Resource not accessible by integration'), /HTTP 403/], [printed(502, 'Bad Gateway'), /HTTP 502/], [TIMED_OUT, /refused a read/]]) {
      await t.test(`${kind}, ${shown.source}`, async (t) => {
        const world = gateWorld(t, { script: answering(matches, answer) });
        const { text, code } = await world.run();
        assert.notEqual(code, 0);
        wroteNothing(world, kind);
        const [refused] = text.split('\n').filter((line) => line.includes('the forge refused a read'));
        assert.ok(refused?.includes(`the forge refused a read: ${operation} on board 3 failed`), text);
        assert.match(refused, shown);
        assert.match(text, OWNER_STEPS);
      });
    }
  }
});

// proves R-GATE-79
test('a private repository on a plan without rulesets or environments, the forge refusing a read with 403, and a token whose reads are all refused: no setting written, the read named', async (t) => {
  await t.test('the plan', async (t) => {
    const world = gateWorld(t, { seed: { visibility: 'PRIVATE' }, script: answering(READS['a ruleset'][0], printed(403, 'Upgrade to GitHub Pro or make this repository public to enable this feature.')) });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'the plan');
    assert.match(text, /readRulesetList on board 3 failed: .*Upgrade to GitHub Pro.*HTTP 403/);
  });
  await t.test('the token', async (t) => {
    const world = gateWorld(t, { script: () => printed(403, 'Resource not accessible by personal access token') });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'the token');
    assert.match(text, /readDefaultBranch on board 3 failed: .*Resource not accessible by personal access token/);
  });
});

// proves R-GATE-87, R-GATE-84, R-GATE-82, R-GATE-91, R-GATE-55, R-GATE-56
test('a run given an App id whose read after its first write is refused stops unsure, naming that read, and sends nothing after it', async (t) => {
  const refused = printed(503, 'Service Unavailable');
  const killRefused = () => Object.assign(callEndRefused(refused), { message: 'the sink refused 1 L0 event(s), so they went unrecorded:\nsurvivor.killed {}: EIO', unrecorded: [{ event: 'survivor.killed', cause: new Error('EIO') }] });
  for (const [name, answer, unrecorded] of [
    ['the read answered', () => refused, null],
    ['the read\'s call.end refused besides', () => { throw callEndRefused(refused); }, 'call.end'],
    ['the read\'s survivor.killed refused besides, and no other event', () => { throw killRefused(); }, 'survivor.killed'],
  ]) {
    await t.test(name, async (t) => {
      const world = gateWorld(t, { script: answering(is('GET environments/gate/variables/GATE_APP_ID'), answer) });
      const { text, code } = await world.run();
      assert.notEqual(code, 0);
      assert.match(text, /^rigger setup-gate: stopped unsure: the forge refused a read after its first write: readEnvironmentVariable on board 3 failed: .*HTTP 503/);
      assert.match(text, /it cannot tell what state the repository is in/);
      assert.equal(spelled(world.requests.at(-1)), 'GET environments/gate/variables/GATE_APP_ID', 'a request followed the refused read');
      assert.match(text, /the environment gate, with can_admins_bypass false and selected branches: confirmed/);
      assert.match(text, /the deployment-branch policy admitting main in gate: confirmed/);
      assert.match(text, OWNER_STEPS);
      assert.match(text, cannotTell());
      if (unrecorded) assert.ok(text.includes(`\n  the event sink refused to record ${unrecorded} of the read readEnvironmentVariable`), text);
      if (unrecorded === 'survivor.killed') assert.doesNotMatch(text, /call\.end/);
      else if (unrecorded === null) assert.doesNotMatch(text, /the event sink refused/);
    });
  }
});

// proves R-GATE-88, R-GATE-84, R-GATE-82, R-GATE-91
test('a write that stays unconfirmed, with a status that confirms nothing and with no answer, stops the run unsure, listing each write with its answer, and sends nothing after it', async (t) => {
  for (const [answer, shown] of [[printed(502, 'Bad Gateway'), 'answered with status 502, which confirms nothing'], [TIMED_OUT, 'no answer before the run stopped waiting']]) {
    await t.test(shown, async (t) => {
      const world = gateWorld(t, {
        script: (request) => (is('POST environments/gate/deployment-branch-policies')(request) ? printed(422, 'Validation Failed') : is('POST environments/gate/variables')(request) ? answer : undefined),
      });
      const { text, code } = await world.run();
      assert.notEqual(code, 0);
      assert.match(text, /^rigger setup-gate: stopped unsure: the variable GATE_APP_ID in gate, holding 424242 stayed unconfirmed/);
      assert.match(text, /it cannot tell what state the repository is in/);
      assert.match(text, /the environment gate, with can_admins_bypass false and selected branches: confirmed/);
      assert.match(text, /the deployment-branch policy admitting main in gate: refused, 422: gh: Validation Failed \(HTTP 422\)/);
      assert.ok(text.includes(`the variable GATE_APP_ID in gate, holding 424242: ${shown}`), text);
      assert.equal(spelled(world.requests.at(-1)), 'POST environments/gate/variables', 'a request followed the unconfirmed write');
      assert.doesNotMatch(text, /made the gate's settings hold/);
    });
  }
});

// proves R-GATE-83
test('while a write awaits its answer, the stand-in holds no other request the run sent and the forge has not answered', async (t) => {
  const later = (request) => (writesOf([request]).length > 0 ? new Promise((resolve) => setImmediate(() => resolve(undefined))) : undefined);
  const world = gateWorld(t, { script: later });
  const { code, text } = await world.run();
  assert.equal(code, 0, text);
  assert.ok(writesOf(world.requests).length >= 6, 'the premise: the run sent its writes');
  assert.deepEqual(world.overlaps, [], 'a request was sent while another awaited its answer');
});

// proves R-GATE-12, R-GATE-14, R-GATE-29
test('an App id given with leading zeros names the same App: its pin is no conflict, and the variable and ruleset hold the App by its number', async (t) => {
  const world = gateWorld(t, { seed: protection([check(Number(APP))]) });
  const { text, code } = await world.run([`0${APP}`, world.keyPath]);
  assert.equal(code, 0, text);
  assertHolds(world);
  assert.match(text, cannotTell());
});

// proves R-GATE-106
test('a setting other than a ruleset or policy already holding what the run makes hold is left holding it, unwritten', async (t) => {
  const world = gateWorld(t, { seed: heldGate() });
  const { text, code } = await world.run();
  assert.equal(code, 0, text);
  const writes = writesOf(world.requests);
  for (const unsent of ['PUT environments/gate', 'POST environments/gate/deployment-branch-policies', 'POST environments/gate/variables', 'PATCH environments/gate/variables/GATE_APP_ID']) {
    assert.ok(!writes.includes(unsent), `${unsent} was sent`);
  }
  assert.deepEqual(world.forge().environments.gate.branch_policies, [{ id: 5, name: 'main', type: 'branch' }]);
});

// proves R-GATE-11, R-GATE-37, R-GATE-12, R-GATE-13
test('gate letting admins bypass it, a deployment-branch policy of any other kind, another App id and a present key: each left as its row names it', async (t) => {
  const cases = {
    'admins bypass': [{ can_admins_bypass: true }],
    'protected branches': [{ deployment_branch_policy: { protected_branches: true, custom_branch_policies: false }, branch_policies: [] }],
    'every branch': [{ deployment_branch_policy: null, branch_policies: [] }],
    'another branch': [{ branch_policies: [{ id: 6, name: 'release', type: 'branch' }] }],
    'a tag': [{ branch_policies: [{ id: 7, name: 'main', type: 'tag' }] }],
    'more than one branch': [{ branch_policies: [{ id: 5, name: 'main', type: 'branch' }, { id: 6, name: 'release', type: 'branch' }] }],
    'another App id': [{ variables: { GATE_APP_ID: '1' } }],
    'the key present': [{}],
  };
  for (const [name, [fields]] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed: heldGate(fields) });
    const { text, code } = await world.run();
    assert.equal(code, 0, text);
    const gate = world.forge().environments.gate;
    assert.equal(gate.can_admins_bypass, false);
    assert.deepEqual(gate.deployment_branch_policy, HELD_ENVIRONMENT.deployment_branch_policy);
    assert.deepEqual(gate.branch_policies.map(({ name: branch, type }) => ({ name: branch, type })), [{ name: 'main', type: 'branch' }]);
    assert.deepEqual(gate.variables, { GATE_APP_ID: APP });
    const secret = world.requests.filter(({ args }) => args[0] === 'secret');
    assert.deepEqual(secret.map(({ args, input }) => [args[2], input]), [['GATE_APP_PRIVATE_KEY', world.key.text]]);
  });
});

// proves R-GATE-28, R-GATE-29, R-GATE-34, R-GATE-35
test('a ruleset, branch protection or Actions event policy the run did not write, holding a conflict: no setting written, it left unchanged and named, non-zero', async (t) => {
  const cases = {
    'a ruleset of its own': [rulesetSeed(21, { checks: [check(OTHER_APP)] }), /the ruleset "ruleset 21" \(21\) requires rigger\/gate pinned to integration 777/],
    'an inherited ruleset': [{ rules: { main: [branchRule(31, [check(OTHER_APP)], 'Organization')] } }, /the Organization ruleset 31 requires rigger\/gate pinned to integration 777/],
    'classic branch protection': [protection([check(OTHER_APP)]), /classic branch protection on main requires rigger\/gate pinned to integration 777/],
    'an Actions event policy': [{ policies: [policy(41, { events: [['pull_request_target']] })] }, /the Actions event policy "policy 41" \(41\) may cover/],
  };
  for (const [name, [seed, named]] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const before = world.forge();
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, name);
    assert.match(text, named);
    assert.deepEqual(world.forge(), before, 'the forge changed');
  });
});

// proves R-GATE-106, R-GATE-28
test('an Actions event policy the run did not write, holding no conflict, is left unchanged while its settings are made to hold', async (t) => {
  const theirs = policy(41, { include: ['.github/workflows/other.yml'], events: [['push']] });
  const world = gateWorld(t, { seed: { policies: [theirs] } });
  const { text, code } = await world.run();
  assert.equal(code, 0, text);
  assert.deepEqual(world.forge().policies.find(({ id }) => id === 41), theirs);
  assert.ok(!writesOf(world.requests).includes('PUT actions/policies/41'));
  assertHolds(world);
});

// proves R-GATE-20, R-GATE-24, R-GATE-25, R-GATE-81
test('a plan or token refusing a write with 403: each accepted setting written, each refused one named with the forge\'s reason, no ruleset, non-zero', async (t) => {
  const reason = 'Upgrade to GitHub Pro or make this repository public to enable this feature.';
  const api = `refused, 403: gh: ${reason} (HTTP 403)`;
  const secret = `refused, 403: failed to set secret "GATE_APP_PRIVATE_KEY": HTTP 403: ${reason} (https://api.github.com/repos/${REPO}/environments/gate/secrets/GATE_APP_PRIVATE_KEY)`;
  const environment = 'the environment gate, with can_admins_bypass false and selected branches';
  const branchPolicy = 'the deployment-branch policy admitting main in gate';
  const variable = 'the variable GATE_APP_ID in gate, holding 424242';
  const key = 'the secret GATE_APP_PRIVATE_KEY in gate';
  const eventPolicy = `the Actions event policy "${POLICY_NAME}"`;
  const cases = {
    'a private repository on a plan without environments': [{ visibility: 'PRIVATE' }, (request) => (request.args[0] === 'secret' || spelled(request).includes('environments/gate')) && writesOf([request]).length > 0,
      [`${environment}: ${api}`, `${branchPolicy}: ${api}`, `${variable}: ${api}`, `${key}: ${secret}`]],
    'a token that can read and not write': [{}, (request) => writesOf([request]).length > 0,
      [`${environment}: ${api}`, `${branchPolicy}: ${api}`, `${variable}: ${api}`, `${key}: ${secret}`, `${eventPolicy}: ${api}`]],
    'a key the forge refuses, every other write accepted': [{}, (request) => request.args[0] === 'secret',
      [`${environment}: confirmed`, `${branchPolicy}: confirmed`, `${variable}: confirmed`, `${key}: ${secret}`, `${eventPolicy}: confirmed`]],
  };
  for (const [name, [seed, refused, lines]] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed, script: answering(refused, refusal(403, reason)) });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    assert.ok(!writesOf(world.requests).includes('POST rulesets'), 'a ruleset was written');
    assert.deepEqual(world.forge().rulesets, []);
    for (const line of lines) assert.ok(text.includes(`\n  ${line}`), `${line}\n---\n${text}`);
    assert.match(text, OWNER_STEPS);
    assert.match(text, /wrote no ruleset requiring rigger\/gate, because the forge refused a write above/);
    if (lines.some((line) => line.endsWith('confirmed'))) {
      assert.deepEqual(world.forge().environments.gate.variables, { GATE_APP_ID: APP });
      assert.deepEqual(world.forge().policies.map(({ name: held }) => held), [POLICY_NAME]);
    }
  });
});

// proves R-GATE-15, R-GATE-24, R-GATE-35
test('a private repository: no Actions event policy read, written or changed, none found in conflict, and exit 0 where its other settings hold', async (t) => {
  const world = gateWorld(t, { seed: { visibility: 'PRIVATE', policies: [policy(41, { name: POLICY_NAME, events: [['push']] })] } });
  const { text, code } = await world.run();
  assert.equal(code, 0, text);
  assert.ok(!world.requests.some(({ args }) => args[1]?.includes('actions/policies')), 'an Actions policy was read or written');
  assertHolds(world, { open: false });
  assert.deepEqual(world.forge().policies, [policy(41, { name: POLICY_NAME, events: [['push']] })]);
});

// proves R-GATE-15
test('a public repository owned by an organization whose own policy covers the gate\'s workflow: the run writes the repository\'s own policy all the same', async (t) => {
  const world = gateWorld(t, { seed: { owner: 'Organization', policies: [policy(51, { source_type: 'Organization' })] } });
  const { text, code } = await world.run();
  assert.equal(code, 0, text);
  assertHolds(world);
  assert.deepEqual(world.forge().policies.filter(({ source_type: source }) => source === 'Repository').map(({ name }) => name), [POLICY_NAME]);
  assert.deepEqual(world.forge().policies.find(({ id }) => id === 51), policy(51, { source_type: 'Organization' }));
});

// proves R-GATE-23
test('a config absent, unreadable or refused, a key file absent or unreadable, and an App id not decimal digits: refused, naming the input and why, no setting written', async (t) => {
  const cases = {
    'the config absent': [(world) => rmSync(join(world.main, 'rigger.config.mjs')), undefined, /`rigger\.config\.mjs` is not in/],
    'the config unreadable': [(world) => writeFileSync(join(world.main, 'rigger.config.mjs'), 'export default {;\n'), undefined, /`rigger\.config\.mjs` could not be read/],
    'the config refused': [(world) => writeFileSync(join(world.main, 'rigger.config.mjs'), `export default ${JSON.stringify({ ...minimalConfig(), concurrency: 0 })};\n`), undefined, /`rigger\.config\.mjs` earns refusals/],
    'the key file absent': [() => {}, (world) => [APP, join(world.root, 'absent.pem')], /the key file .*absent\.pem could not be read: ENOENT/],
    'the key file unreadable': [(world) => mkdirSync(join(world.root, 'a-directory.pem')), (world) => [APP, join(world.root, 'a-directory.pem')], /the key file .*a-directory\.pem could not be read: EISDIR/],
    'the App id not decimal digits': [() => {}, (world) => ['42a', world.keyPath], /the App id 42a is not decimal digits/],
    'the key file empty': [(world) => writeFileSync(world.keyPath, ''), undefined, /the key file .*gate-app\.pem is empty/],
    'the App id past the integers a number holds exactly': [() => {}, (world) => ['9007199254740993', world.keyPath], /the App id 9007199254740993 is larger than any whole number rigger setup-gate can carry exactly/],
    'the App id zero': [() => {}, (world) => ['0', world.keyPath], /the App id 0 names no App, as an App's id is at least 1/],
    'the App id zero, padded': [() => {}, (world) => ['000', world.keyPath], /the App id 000 names no App, as an App's id is at least 1/],
  };
  for (const [name, [arrange, args, named]] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t);
    arrange(world);
    const { text, code } = await world.run(args?.(world));
    assert.notEqual(code, 0);
    wroteNothing(world, name);
    assert.match(text, named);
    assert.match(text, OWNER_STEPS);
    if (name.startsWith('the config')) assert.deepEqual(world.requests, [], 'a refused config still let the run read the repository');
  });
});

// proves R-GATE-81, R-GATE-74
test('a run that ended partway through a refused write: a later run does what the rows give for what the repository then holds, and writes no second policy', async (t) => {
  let refuse = true;
  const world = gateWorld(t, { script: (request) => (refuse && is('POST rulesets')(request) ? printed(422, 'Validation Failed') : undefined) });
  const first = await world.run();
  assert.notEqual(first.code, 0);
  assert.ok(first.text.includes(`\n  the ruleset "${RULESET_NAME}" requiring rigger/gate on the default branch: refused, 422: gh: Validation Failed (HTTP 422)`), first.text);
  assert.equal(world.forge().policies.length, 1, 'the premise: the first run created its policy');
  refuse = false;
  world.requests.length = 0;
  const second = await world.run();
  assert.equal(second.code, 0, second.text);
  assert.deepEqual(writesOf(world.requests), ['secret set GATE_APP_PRIVATE_KEY', 'POST rulesets']);
  assert.equal(world.forge().policies.length, 1);
  assert.equal(world.forge().rulesets.length, 1);
  assertHolds(world);
  const [recovered] = world.forge().rulesets;
  assert.deepEqual(world.forge().rules.main.filter((rule) => rule.ruleset_id === recovered.id).flatMap((rule) => rule.parameters.required_status_checks), [check(Number(APP))], 'the default branch does not require the gate pinned to the App');
});

// proves R-GATE-106, R-GATE-24
test('a checkout holding nothing earlier runs kept finds no kept fact, which is no refusal, and treats each ruleset and policy it finds as one it cannot show it wrote', async (t) => {
  await t.test('nothing of the gate on the forge', async (t) => {
    const world = gateWorld(t);
    assert.throws(() => statSync(streamPath(join(world.main, '.rigger'))), { code: 'ENOENT' });
    const { text, code } = await world.run();
    assert.equal(code, 0, text);
    assertHolds(world);
  });
  await t.test('an earlier checkout\'s ruleset and policy on the forge', async (t) => {
    const world = gateWorld(t, { seed: { ...rulesetSeed(21, { name: RULESET_NAME }), policies: [policy(41, { name: POLICY_NAME })] } });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'fresh checkout');
    assert.ok(text.includes(`the ruleset "${RULESET_NAME}" (21) holds the name rigger setup-gate gives its own, and nothing earlier runs kept shows rigger setup-gate wrote it`), text);
    assert.ok(text.includes(`the Actions event policy "${POLICY_NAME}" (41) holds the name rigger setup-gate gives its own`), text);
    for (const line of [leftUnheld(`the Actions event policy "${POLICY_NAME}"`, UNSHOWN), leftUnheld(`the ruleset "${RULESET_NAME}"`, UNSHOWN)]) assert.ok(text.includes(line), `${line}\n---\n${text}`);
    assert.doesNotMatch(text, /holds none|created none|did not (write|create)|never (wrote|created)/);
  });
  await t.test('an earlier checkout\'s ruleset pinned to another App and policy lacking an event', async (t) => {
    const world = gateWorld(t, { seed: { ...rulesetSeed(21, { name: RULESET_NAME, checks: [check(OTHER_APP)] }), policies: [policy(41, { name: POLICY_NAME, events: [['push']] })] } });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, 'fresh checkout, conflicts');
    for (const line of [
      `the ruleset "${RULESET_NAME}" (21) requires rigger/gate pinned to integration ${OTHER_APP}, not the App ${APP}, and nothing earlier runs kept shows rigger setup-gate wrote it`,
      `the Actions event policy "${POLICY_NAME}" (41) may cover ${WORKFLOW} and does not allow every one of ${EVENTS.join(', ')}, and nothing earlier runs kept shows rigger setup-gate wrote it`,
    ]) assert.ok(text.includes(line), `${line}\n---\n${text}`);
    assert.doesNotMatch(text, /holds none|created none|did not (write|create)|never (wrote|created)/);
  });
  await t.test('a second checkout, after a first one made the settings hold', async (t) => {
    const world = gateWorld(t);
    const first = await world.run();
    assert.equal(first.code, 0, first.text);
    const fresh = repositoryAt(join(world.root, 'fresh'), { 'rigger.config.mjs': `export default ${JSON.stringify(minimalConfig())};\n` });
    const start = world.requests.length;
    const { text, code } = await setupGate({ args: [APP, world.keyPath], target: fresh, ...world.run.stand.sides, env: {}, pid: 700, host: world.world.host });
    assert.notEqual(code, 0);
    assert.deepEqual(writesOf(world.requests.slice(start)), [], 'the second checkout wrote');
    assertHolds(world);
    assert.ok(text.includes(leftUnheld(`the ruleset "${RULESET_NAME}"`, UNSHOWN)), text);
    assert.doesNotMatch(text, /holds none|created none|did not (write|create)|never (wrote|created)/);
  });
});

// proves R-GATE-71
test('what earlier runs kept, existing and unreadable: no setting written, what it cannot read named with why, non-zero', async (t) => {
  const world = gateWorld(t);
  mkdirSync(join(world.main, '.rigger'));
  writeFileSync(streamPath(join(world.main, '.rigger')), 'not an event\n');
  const { text, code } = await world.run();
  assert.notEqual(code, 0);
  wroteNothing(world, 'unreadable stream');
  assert.match(text, /what earlier runs kept could not be read: .*line 1 is not a recorded event/);
});

/** The stream at `repository` replaced by a directory of its name, which no append can open. */
const refuseStream = (repository) => {
  const stream = streamPath(join(repository, '.rigger'));
  rmSync(stream, { force: true });
  mkdirSync(stream, { recursive: true });
};

/** The warning R-GATE-92 has a run give for the `kind` `id` it created and could not keep. */
const lostFact = (kind, id) => `the ${kind}${id === undefined ? '' : ` ${id}`} it created could not be kept as written by rigger setup-gate, so a later run cannot show rigger setup-gate wrote it`;

// proves R-GATE-92, R-GATE-96, R-GATE-97, R-GATE-98
test('a confirmed creation whose settings.created the sink refuses: the run names that ruleset or policy, says it could not keep the fact and a later run cannot show it wrote it, and exits non-zero', async (t) => {
  for (const [created, request, held] of [['ruleset', 'POST rulesets', 'rulesets'], ['policy', 'POST actions/policies', 'policies']]) {
    await t.test(created, async (t) => {
      let world;
      let id;
      world = gateWorld(t, {
        script: async (sent) => {
          if (!is(request)(sent)) return undefined;
          const answer = await answerFakeGh(world.statePath, sent.args, { input: () => sent.input });
          id = JSON.parse(answer.stdout).id;
          refuseStream(world.main);
          return { timedOut: false, ...answer };
        },
      });
      const { text, code } = await world.run();
      assert.notEqual(code, 0);
      assert.ok(text.includes(`\n  ${lostFact(created, id)}`), text);
      assert.match(text, /the event sink refused to record settings\.created of/);
      assert.equal(writesOf(world.requests).filter((each) => each === request).length, 1, 'the creation was sent again');
      assert.equal(world.forge()[held].length, 1);
    });
  }
  for (const [name, answer] of [['refused', printed(422, 'Validation Failed')], ['unconfirmed', TIMED_OUT]]) {
    await t.test(`a creation the forge ${name}, the stream refusing every event`, async (t) => {
      let world;
      world = gateWorld(t, { script: (sent) => { if (is('POST rulesets')(sent)) { refuseStream(world.main); return answer; } } });
      const { text, code } = await world.run();
      assert.notEqual(code, 0);
      assert.doesNotMatch(text, /could not be kept/);
    });
  }
});

// proves R-GATE-74
test('across five runs on one repository, one from a checkout holding nothing kept and one after a person renames the ruleset, the repository holds at most one ruleset and one policy the verb wrote', async (t) => {
  const world = gateWorld(t);
  const results = [];
  results.push(await world.run());
  results.push(await world.run());
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  state.repository.rulesets[0].name = 'renamed by a person';
  writeFileSync(world.statePath, JSON.stringify(state));
  results.push(await world.run());
  const fresh = repositoryAt(join(world.root, 'fresh'), { 'rigger.config.mjs': `export default ${JSON.stringify(minimalConfig())};\n` });
  results.push(await setupGate({ args: [APP, world.keyPath], target: fresh, ...world.run.stand.sides, env: {}, pid: 700, host: world.world.host }));
  results.push(await world.run());
  assert.deepEqual(results.map(({ code }) => code), [0, 0, 0, 1, 0], results.map(({ text }) => text).join('\n---\n'));
  const writes = writesOf(world.requests);
  assert.equal(writes.filter((each) => each === 'POST rulesets').length, 1);
  assert.equal(writes.filter((each) => each === 'POST actions/policies').length, 1);
  assert.equal(world.forge().rulesets.length, 1);
  assert.equal(world.forge().policies.length, 1);
});

// proves R-GATE-18, R-GATE-30, R-GATE-31, R-GATE-32, R-GATE-33
test('a run ending with every setting holding, the workflow present and the App installed on the stand-in, leaves doctor\'s gate line passing', async (t) => {
  const world = gateWorld(t, { seed: { installations: [Number(APP)] } });
  const { code, text } = await world.run();
  assert.equal(code, 0, text);
  assertHolds(world);
  const line = await gateCheck({ target: world.main, ask: world.send });
  assert.equal(line.ok, true, line.detail);
});

/** Every file under `directory`, recursively. */
const filesUnder = (directory) => readdirSync(directory, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));

// proves R-GATE-21
test('no line of the key\'s base64 body appears in the output or any file under the repository or the state directory, and the key reaches the forge only as GATE_APP_PRIVATE_KEY', async (t) => {
  const world = gateWorld(t, { script: answering(is('POST rulesets'), printed(422, 'Validation Failed')) });
  const refused = await world.run();
  const passing = gateWorld(t);
  const done = await passing.run();
  for (const [each, { text }] of [[world, refused], [passing, done]]) {
    for (const line of each.key.lines) {
      assert.ok(!text.includes(line), 'the output holds a line of the key');
      for (const file of filesUnder(each.main)) assert.ok(!readFileSync(file, 'utf8').includes(line), `${file} holds a line of the key`);
      assert.ok(!each.requests.some(({ args }) => args.some((arg) => arg.includes(line))), 'an argument holds a line of the key');
    }
    const carrying = each.requests.filter(({ input }) => typeof input === 'string' && each.key.lines.some((line) => input.includes(line)));
    assert.deepEqual(carrying.map(({ args }) => args), [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', REPO]]);
  }
});

// proves R-GATE-55, R-GATE-56, R-GATE-106, R-GATE-24
test('each run given an App id names the two steps it leaves to the owner and says it cannot tell whether the App is installed', async (t) => {
  const runs = {
    'one that makes its settings hold': {},
    'one refused for a conflict': { seed: protection([check(OTHER_APP)]) },
    'one that stops unsure': { script: answering(is('PUT environments/gate'), TIMED_OUT) },
    'one given the App id alone': { args: () => [APP] },
    'one given three arguments': { args: (world) => [APP, world.keyPath, 'extra'] },
  };
  for (const [name, { args = () => undefined, seed = {}, ...options }] of Object.entries(runs)) await t.test(name, async (t) => {
    const texts = [];
    for (const installations of [[Number(APP)], []]) {
      const world = gateWorld(t, { ...options, seed: { ...seed, installations } });
      const { text, code } = await world.run(args(world));
      if (name === 'one that makes its settings hold') {
        assert.equal(code, 0, text);
        assert.ok(text.startsWith(`rigger setup-gate: made the gate's settings hold on ${REPO}\n`), text);
        assertHolds(world);
      } else assert.notEqual(code, 0, text);
      if (name === 'one refused for a conflict') wroteNothing(world, name);
      if (name.startsWith('one given')) assert.deepEqual(world.requests, [], `${name}: a request reached the forge`);
      assert.match(text, OWNER_STEPS);
      assert.match(text, cannotTell());
      assert.ok(!world.requests.some(({ args: sent }) => sent.some((arg) => arg.includes('installation'))), 'the run asked whether the App is installed');
      texts.push(text.replaceAll(world.root, '<root>'));
    }
    assert.equal(texts[0], texts[1], 'the run told an installed App from one not installed');
  });
});

/** A run's world whose stream records, as an earlier run's would, that the verb created each of `created`. */
async function keptWorld(t, options, created) {
  const world = gateWorld(t, options);
  for (const [kind, id] of created) await keptIn(world.main, kind, id);
  return world;
}

// proves R-GATE-14, R-GATE-15, R-GATE-74
test('second table: a ruleset and a policy the run can show it wrote, holding what it makes hold, are left so, and no second is written', async (t) => {
  const world = await keptWorld(t, { seed: { ...heldGate(), ...rulesetSeed(21, { name: 'renamed' }), policies: [policy(41, { name: 'renamed too' })] } }, [['ruleset', 21], ['policy', 41]]);
  const { text, code } = await world.run();
  assert.equal(code, 0, text);
  assert.deepEqual(writesOf(world.requests), ['secret set GATE_APP_PRIVATE_KEY']);
});

// proves R-GATE-14, R-GATE-15, R-GATE-74
test('second table: a ruleset the run can show it wrote, not active, unpinned, pinned to another App or not on the default branch, and such a policy no longer holding what it makes hold, are restored by their ids, each other check, branch, workflow and event they held kept, and no second is written', async (t) => {
  const gate = check(Number(APP));
  const other = '.github/workflows/self-hosting.yml';
  const onlyDefault = { include: ['~DEFAULT_BRANCH'], exclude: [] };
  const ruleset = (options, checks = [gate], branches = onlyDefault) => ({ seed: rulesetSeed(21, options), change: 'PUT rulesets/21', checks, branches });
  const eventPolicy = (options, paths, events) => ({ seed: { policies: [policy(41, options)] }, change: 'PUT actions/policies/41', paths, events });
  const cases = {
    'a ruleset not active': ruleset({ enforcement: 'disabled' }),
    'a ruleset pinned to another App': ruleset({ checks: [check(OTHER_APP)] }),
    'a ruleset requiring rigger/gate unpinned': ruleset({ checks: [check(null)] }),
    'a ruleset pinned to the App and to another App besides': ruleset({ checks: [check(Number(APP)), check(OTHER_APP)] }),
    'a ruleset pinned to another App, requiring checks of other contexts besides': ruleset({ checks: [check(OTHER_APP), check(77, 'ci'), check(null, 'build')] }, [gate, check(77, 'ci'), check(null, 'build')]),
    'a ruleset excluding the default branch': ruleset({ exclude: ['~DEFAULT_BRANCH'] }),
    'a ruleset excluding the default branch by its ref and another branch besides': ruleset({ exclude: ['refs/heads/main', 'refs/heads/old'] }, [gate], { include: ['~DEFAULT_BRANCH'], exclude: ['refs/heads/old'] }),
    'a ruleset on the default branch and another, pinned to another App, requiring another check besides': ruleset({ include: ['~DEFAULT_BRANCH', 'refs/heads/release'], checks: [check(OTHER_APP), check(77, 'ci')] }, [gate, check(77, 'ci')], { include: ['~DEFAULT_BRANCH', 'refs/heads/release'], exclude: [] }),
    'a ruleset on another branch alone': ruleset({ include: ['refs/heads/release'] }, [gate], { include: ['refs/heads/release', '~DEFAULT_BRANCH'], exclude: [] }),
    'a ruleset on every branch but the default one': ruleset({ include: ['~ALL'], exclude: ['refs/heads/main'] }, [gate], { include: ['~ALL'], exclude: [] }),
    'a policy no longer allowing the gate\'s events': eventPolicy({ events: [['push']] }, { include: [WORKFLOW], exclude: [] }, [['push', ...EVENTS]]),
    'a policy no longer covering the gate\'s workflow': eventPolicy({ include: [other] }, { include: [other, WORKFLOW], exclude: [] }, [EVENTS]),
    'a policy covering the gate\'s workflow and another, lacking an event in one rule of two': eventPolicy({ include: [WORKFLOW, other], events: [['issues', 'push'], EVENTS] }, { include: [WORKFLOW, other], exclude: [] }, [['issues', 'push', ...EVENTS], EVENTS]),
    'a policy on every workflow but the gate\'s and another': eventPolicy({ include: ['~ALL'], exclude: [WORKFLOW, other] }, { include: ['~ALL'], exclude: [other] }, [EVENTS]),
    'a policy with no workflow condition, lacking an event': eventPolicy({ include: null, events: [['push']] }, null, [['push', ...EVENTS]]),
    'a policy with no rule': eventPolicy({ events: [] }, { include: [WORKFLOW], exclude: [] }, [EVENTS]),
  };
  const byContext = (checks) => [...checks].sort((one, another) => one.context.localeCompare(another.context));
  const asSet = (events) => [...new Set(events)].sort();
  for (const [name, { seed, change, checks, branches, paths, events }] of Object.entries(cases)) await t.test(name, async (t) => {
    const kind = change.includes('rulesets') ? 'ruleset' : 'policy';
    const world = await keptWorld(t, { seed: { ...heldGate(), ...seed } }, [[kind, kind === 'ruleset' ? 21 : 41]]);
    const { text, code } = await world.run();
    assert.equal(code, 0, text);
    const writes = writesOf(world.requests);
    assert.ok(writes.includes(change), `${change} not sent`);
    assert.ok(!writes.includes(kind === 'ruleset' ? 'POST rulesets' : 'POST actions/policies'), 'a second was written');
    if (kind === 'ruleset') {
      const [held] = world.forge().rulesets;
      assert.equal(held.enforcement, 'active');
      assert.deepEqual(held.conditions.ref_name, branches);
      assert.deepEqual(byContext(held.rules.flatMap((rule) => rule.parameters?.required_status_checks ?? [])), byContext(checks));
      assert.deepEqual(byContext(world.forge().rules.main.filter((rule) => rule.ruleset_id === 21).flatMap((rule) => rule.parameters.required_status_checks)), byContext(checks), 'the default branch does not require what the ruleset holds');
    } else {
      const [held] = world.forge().policies;
      assert.equal(held.enforcement, 'active');
      assert.deepEqual(held.conditions.workflow_path ?? null, paths, JSON.stringify(held.conditions));
      assert.deepEqual(held.rules.map(({ type, parameters }) => [type, asSet(parameters.allowed_events)]), events.map((allowed) => ['restrict_action_events', asSet(allowed)]));
    }
    const line = await gateCheck({ target: world.main, ask: world.send });
    assert.equal(line.ok, true, line.detail);
  });
});

// proves R-GATE-28, R-GATE-71, R-GATE-74
test('second table: a ruleset of its own the run cannot show it wrote, holding the name or requiring rigger/gate with no conflict, whatever its enforcement and branches: no setting written, it named with why', async (t) => {
  const cases = {
    'holding the name, active': [rulesetSeed(21, { name: RULESET_NAME }), `the ruleset "${RULESET_NAME}" (21) holds the name rigger setup-gate gives its own, and nothing earlier runs kept shows`],
    'holding the name, pinned to another App, a conflict besides': [rulesetSeed(21, { name: RULESET_NAME, checks: [check(OTHER_APP)] }), /holds the name rigger setup-gate gives its own[^]*requires rigger\/gate pinned to integration 777/],
    'requiring rigger/gate pinned to the App': [rulesetSeed(21), /the ruleset "ruleset 21" \(21\) requires rigger\/gate, and nothing earlier runs kept shows/],
    'requiring rigger/gate unpinned': [rulesetSeed(21, { checks: [check(null)] }), /the ruleset "ruleset 21" \(21\) requires rigger\/gate, and nothing/],
    'requiring rigger/gate, disabled, pinned to another App': [rulesetSeed(21, { enforcement: 'disabled', checks: [check(OTHER_APP)] }), /the ruleset "ruleset 21" \(21\) requires rigger\/gate, and nothing/],
    'requiring rigger/gate in evaluate mode': [rulesetSeed(21, { enforcement: 'evaluate' }), /the ruleset "ruleset 21" \(21\) requires rigger\/gate, and nothing/],
    'requiring rigger/gate on another branch': [rulesetSeed(21, { include: ['refs/heads/release'] }), /the ruleset "ruleset 21" \(21\) requires rigger\/gate, and nothing/],
  };
  for (const [name, [seed, named]] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    wroteNothing(world, name);
    if (typeof named === 'string') assert.ok(text.includes(named), text);
    else assert.match(text, named);
  });
});

// proves R-GATE-28, R-GATE-34
test('second table, the column "Holds a conflict": an active ruleset of its own requiring rigger/gate pinned to another App is a conflict, and the same ruleset inactive is refused for ownership instead', async (t) => {
  const activeWorld = gateWorld(t, { seed: rulesetSeed(21, { checks: [check(OTHER_APP)] }) });
  const before = activeWorld.forge();
  const active = await activeWorld.run();
  wroteNothing(activeWorld, 'active');
  assert.deepEqual(activeWorld.forge(), before);
  assert.match(active.text, /the ruleset "ruleset 21" \(21\) requires rigger\/gate pinned to integration 777, not the App 424242, and nothing earlier runs kept shows rigger setup-gate wrote it/);
  assert.doesNotMatch(active.text, /requires rigger\/gate, and nothing earlier runs kept/);
  const inactiveWorld = gateWorld(t, { seed: rulesetSeed(21, { enforcement: 'disabled', checks: [check(OTHER_APP)] }) });
  const inactive = await inactiveWorld.run();
  wroteNothing(inactiveWorld, 'inactive');
  assert.doesNotMatch(inactive.text, /pinned to integration 777/);
  assert.match(inactive.text, /requires rigger\/gate, and nothing earlier runs kept/);
  assert.deepEqual([active.code === 0, inactive.code === 0], [false, false]);
});

// proves R-GATE-106, R-GATE-28
test('second table: an inherited ruleset, whatever its name, requiring rigger/gate with no conflict, and classic protection requiring it with no conflict, are left unchanged while the settings are made to hold', async (t) => {
  const cases = {
    'an inherited ruleset requiring another check': { rules: { main: [branchRule(31, [check(null, 'ci')], 'Organization')] } },
    'an inherited ruleset requiring rigger/gate pinned to the App': { rules: { main: [branchRule(31, [check(Number(APP))], 'Enterprise')] } },
    'an inherited ruleset requiring rigger/gate unpinned': { rules: { main: [branchRule(31, [check(null)], 'Organization')] } },
    'an inherited ruleset holding the name rigger setup-gate gives its own': {
      rulesets: [{ ...ownRuleset(31, { name: RULESET_NAME, checks: [check(null)] }), source_type: 'Organization', source: 'acme' }],
      rules: { main: [branchRule(31, [check(null)], 'Organization')] },
    },
    'classic protection requiring rigger/gate pinned to the App': protection([check(Number(APP))]),
    'classic protection requiring rigger/gate unpinned': protection([check(null)]),
  };
  for (const [name, seed] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const { text, code } = await world.run();
    assert.equal(code, 0, text);
    assertHolds(world);
    assert.ok(!writesOf(world.requests).some((each) => each.endsWith('rulesets/31') || each.includes('protection')), 'the inherited ruleset or protection was written');
    if (seed.protections) assert.deepEqual(world.forge().protections, seed.protections);
    for (const rule of seed.rules?.main ?? []) assert.ok(world.forge().rules.main.some((held) => held.ruleset_id === rule.ruleset_id && held.ruleset_source_type === rule.ruleset_source_type), 'the inherited rule is gone');
    for (const inherited of seed.rulesets ?? []) assert.deepEqual(world.forge().rulesets.find(({ id }) => id === inherited.id), inherited);
  });
});

// proves R-GATE-28, R-GATE-71, R-GATE-74, R-GATE-15, R-GATE-24
test('second table: a public policy of its own the run cannot show it wrote, holding the name, is refused; a private one is left and no policy is written', async (t) => {
  const named = policy(41, { name: POLICY_NAME });
  const publicRun = gateWorld(t, { seed: { policies: [named] } });
  const refused = await publicRun.run();
  assert.notEqual(refused.code, 0);
  wroteNothing(publicRun, 'public');
  assert.ok(refused.text.includes(`the Actions event policy "${POLICY_NAME}" (41) holds the name rigger setup-gate gives its own, and nothing earlier runs kept shows`), refused.text);
  const privateRun = gateWorld(t, { seed: { visibility: 'PRIVATE', policies: [named] } });
  const left = await privateRun.run();
  assert.equal(left.code, 0, left.text);
  assert.deepEqual(privateRun.forge().policies, [named]);
  assertHolds(privateRun, { open: false });
});

// proves R-GATE-29, R-GATE-34, R-GATE-35
test('each cell of the conflicts table: a run given that source finds a conflict, or finds none, as the cell gives', async (t) => {
  const conflict = /pinned to integration \d+, not the App|may cover \S+ and does not allow every one of/;
  const cells = {
    'an active ruleset of its own pinned to another App': [rulesetSeed(21, { checks: [check(OTHER_APP)] }), true],
    'an active ruleset of its own pinned to the App': [rulesetSeed(21), false],
    'an active ruleset of its own pinned to no integration': [rulesetSeed(21, { checks: [check(null)] }), false],
    'an active inherited ruleset pinned to another App': [{ rules: { main: [branchRule(31, [check(OTHER_APP)], 'Organization')] } }, true],
    'an active inherited ruleset pinned to the App or none': [{ rules: { main: [branchRule(31, [check(Number(APP)), check(null)], 'Enterprise')] } }, false],
    'an inactive ruleset of its own pinned to another App': [rulesetSeed(21, { enforcement: 'disabled', checks: [check(OTHER_APP)] }), false],
    'an inactive inherited ruleset pinned to another App': [{ rules: { main: [branchRule(31, [check(OTHER_APP)], 'Organization', 'disabled')] } }, false],
    'classic protection pinned to another App': [protection([check(OTHER_APP)]), true],
    'classic protection pinned to the App or none': [protection([check(Number(APP)), check(null, 'lint')]), false],
    'classic protection pinned to the App, the App id given with a leading zero': [protection([check(Number(APP))]), false, (world) => [`0${APP}`, world.keyPath]],
    'an active inherited ruleset pinned to the App, the App id given with a leading zero': [{ rules: { main: [branchRule(31, [check(Number(APP))], 'Organization')] } }, false, (world) => [`00${APP}`, world.keyPath]],
    'an active public policy that may cover the workflow and lacks an event': [{ policies: [policy(41, { include: ['.github/workflows/*.yml'], events: [['pull_request_target', 'issues']] })] }, true],
    'an active public policy that cannot cover the workflow': [{ policies: [policy(41, { include: ['.github/workflows/other.yml'], events: [['push']] })] }, false],
    'an active public policy lacking none of the gate\'s events': [{ policies: [policy(41, { include: null, events: [['pull_request_target', 'issue_comment', 'issues', 'push']] })] }, false],
    'an inactive public policy that covers and lacks an event': [{ policies: [policy(41, { enforcement: 'disabled', events: [['push']] })] }, false],
    'a private repository\'s policy that covers and lacks an event': [{ visibility: 'PRIVATE', policies: [policy(41, { events: [['push']] })] }, false],
  };
  for (const [name, [seed, found, args = () => undefined]] of Object.entries(cells)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const before = world.forge();
    const { text, code } = await world.run(args(world));
    if (found) {
      assert.match(text, conflict);
      assert.notEqual(code, 0);
      wroteNothing(world, name);
      assert.deepEqual(world.forge(), before, 'the forge changed');
    } else assert.doesNotMatch(text, conflict);
    if (args(world)) {
      assert.equal(code, 0, text);
      assertHolds(world);
    }
  });
});

// proves R-GATE-15
test('each term of the event-policy table: a policy that has it and one that does not, with a pattern that is not plain among them', async (t) => {
  const conflict = /may cover \.github\/workflows\/rigger-gate\.yml/;
  /** Whether the verb's own policy `held` is left as it is (true) or changed (false). */
  const leftAsItIs = async (t, held) => {
    const world = await keptWorld(t, { seed: { ...heldGate(), ...rulesetSeed(21), policies: [held] } }, [['ruleset', 21], ['policy', held.id]]);
    const { code, text } = await world.run();
    assert.equal(code, 0, text);
    return !writesOf(world.requests).includes(`PUT actions/policies/${held.id}`);
  };
  /** Whether an active policy the run cannot show it wrote, `theirs`, is found in conflict. */
  const inConflict = async (t, theirs) => {
    const world = gateWorld(t, { seed: { policies: [theirs] } });
    const { text } = await world.run();
    if (!conflict.test(text)) return false;
    wroteNothing(world, 'a policy in conflict');
    assert.deepEqual(world.forge().policies, [theirs]);
    return true;
  };
  const terms = {
    'surely covers the gate\'s workflow': [
      [(t) => leftAsItIs(t, policy(41, { include: null })), true],
      [(t) => leftAsItIs(t, policy(41, { include: ['~ALL'] })), true],
      [(t) => leftAsItIs(t, policy(41, { include: [WORKFLOW], exclude: ['.github/workflows/other.yml'] })), true],
      [(t) => leftAsItIs(t, policy(41, { include: ['.github/workflows/*.yml'] })), false],
      [(t) => leftAsItIs(t, policy(41, { include: [WORKFLOW], exclude: ['.github/workflows/[a-z]*.yml'] })), false],
      [(t) => leftAsItIs(t, policy(41, { include: [WORKFLOW], exclude: [WORKFLOW] })), false],
    ],
    'may cover the gate\'s workflow': [
      [(t) => inConflict(t, policy(42, { include: ['.github/workflows/*.yml'], events: [['issues']] })), true],
      [(t) => inConflict(t, policy(42, { include: [], events: [['issues']] })), true],
      [(t) => inConflict(t, policy(42, { include: ['.github/workflows/other.yml'], events: [['issues']] })), false],
      [(t) => inConflict(t, policy(42, { include: ['~ALL'], exclude: [WORKFLOW], events: [['issues']] })), false],
    ],
    'allows the gate\'s events': [
      [(t) => leftAsItIs(t, policy(41, { events: [['issues', 'issue_comment', 'pull_request_target']] })), true],
      [(t) => leftAsItIs(t, policy(41, { events: [] })), false],
      [(t) => leftAsItIs(t, policy(41, { events: [['issues', 'issue_comment', 'pull_request_target'], ['issues']] })), false],
    ],
    'lacks one of the gate\'s events': [
      [(t) => inConflict(t, policy(42, { include: ['.github/workflows/rigger-*.yml'], events: [['issues', 'issue_comment', 'pull_request_target'], ['push']] })), true],
      [(t) => inConflict(t, policy(42, { include: ['.github/workflows/rigger-*.yml'], events: [['issues', 'issue_comment', 'pull_request_target']] })), false],
      [(t) => inConflict(t, policy(42, { include: ['.github/workflows/rigger-*.yml'], events: [] })), false],
    ],
  };
  for (const [term, cases] of Object.entries(terms)) {
    for (const [index, [ask, holds]] of cases.entries()) await t.test(`${term}, case ${index + 1}`, async (t) => assert.equal(await ask(t), holds));
  }
});

/** The rows `R-GATE-76` marks in scope, each as the environment and record of process 700. */
const DESCENDING = {
  'its own dispatch\'s mark': { env: () => ({ RIGGER_DISPATCH: `d-${randomUUID()}` }) },
  'another dispatch\'s mark': { env: () => ({ RIGGER_DISPATCH: `d-${randomUUID().toUpperCase()}` }) },
  'a replaced environment, a local record placing a live ancestor': {
    env: () => ({ RIGGER_DISPATCH: '' }),
    arrange: (world) => {
      // trackerWorld's rows print `Thu Oct 29 12:00:00 2026`, which a record holds in seconds since
      // the epoch, as test/sign-refusal.test.mjs's descent tests record them.
      const started = Date.UTC(2026, 9, 29, 12, 0, 0) / 1000;
      for (const [pid, parent, group] of [[600, 1, 600], [610, 600, 600]]) world.world.table.set(pid, { pid, parent, group, started: 'Thu Oct 29 12:00:00 2026', state: 'S' });
      world.world.table.set(700, { pid: 700, parent: 610, group: 700, started: 'Thu Oct 29 12:00:00 2026', state: 'S' });
      mkdirSync(join(world.main, '.rigger'), { recursive: true });
      writeFileSync(join(world.main, '.rigger', 'groups.json'), JSON.stringify([{ group: 600, started, dispatch: `d-${randomUUID()}`, card: 1794 }]));
    },
  },
};

// proves R-GATE-76
test('each process R-GATE-76 marks in scope: the run says it refuses because its process descends from a dispatch, writes no setting, asks nothing of the forge, and exits non-zero', async (t) => {
  for (const [name, { env, arrange = () => {} }] of Object.entries(DESCENDING)) await t.test(name, async (t) => {
    const world = gateWorld(t);
    arrange(world);
    const { text, code } = await world.run(undefined, { env: env() });
    assert.notEqual(code, 0);
    assert.match(text, /^rigger setup-gate: refuses, because its process descends from a dispatch/);
    assert.deepEqual(world.requests, [], 'a request reached the forge');
  });
});

// proves R-GATE-79
test('the reads of steps 4 to 7 of "Before its first write" are in the stand-in\'s record before the run\'s first write, in that order', async (t) => {
  const world = gateWorld(t, { seed: { policies: [policy(41, { include: ['.github/workflows/other.yml'], events: [['push']] })] } });
  const { code, text } = await world.run();
  assert.equal(code, 0, text);
  const order = world.requests.map(spelled);
  const steps = [
    ['graphql defaultBranchRef', 'graphql visibility'],
    ['graphql object'],
    ['GET rulesets?includes_parents=false&per_page=100&page=1', 'GET rules/branches/main?per_page=100&page=1', 'GET branches/main/protection'],
    ['GET actions/policies?per_page=100&page=1', 'GET actions/policies/41'],
  ];
  const at = steps.map((reads) => reads.map((read) => order.indexOf(read)));
  assert.ok(at.flat().every((index) => index >= 0), `a read of some step is missing: ${order.join(', ')}`);
  for (let step = 1; step < at.length; step += 1) assert.ok(Math.min(...at[step]) > Math.max(...at[step - 1]), `step ${step + 4} came before step ${step + 3}`);
  const first = order.indexOf(writesOf(world.requests)[0]);
  assert.ok(Math.max(...at.flat()) < first, 'a read of steps 4 to 7 came after the first write');
});

// Table V's row for one argument. The break: a run given an App id alone reading the forge.
test('Table V: given only the App id, the run writes no setting, reads nothing of the forge, names the App id and key file it needs, and exits non-zero', async (t) => {
  for (const args of [[APP]]) {
    const world = gateWorld(t);
    const { text, code } = await world.run(args);
    assert.notEqual(code, 0);
    assert.deepEqual(world.requests, [], `${args.length} argument(s): a request reached the forge`);
    assert.match(text, /takes the gate App's id and the file holding its private key/);
    if (args.length > 0) {
      assert.match(text, OWNER_STEPS);
      assert.match(text, cannotTell());
    }
  }
});

// Table V's row for three or more arguments. The break: the third argument ignored.
test('Table V: given three or more arguments, the run writes no setting, reads nothing of the forge, and names the extra arguments', async (t) => {
  for (const extra of [['extra-one'], ['extra-one', 'extra-two']]) {
    const world = gateWorld(t);
    const { text, code } = await world.run([APP, world.keyPath, ...extra]);
    assert.notEqual(code, 0);
    assert.deepEqual(world.requests, [], `${2 + extra.length} arguments: a request reached the forge`);
    assert.ok(text.includes(`takes the gate App's id and the file holding its private key, and was also given ${extra.join(' ')};`), text);
    assert.match(text, OWNER_STEPS);
  }
});

// Table X's rows for an unread descent. The break: `unread` handled as `unplaced`.
test('Table X: L1 answering unread on descent, alone and beside arguments Table V refuses: the run names the input it could not read, writes nothing, reads nothing of the forge', async (t) => {
  for (const args of [undefined, [APP]]) {
    const world = gateWorld(t);
    world.world.inject((tool, argv) => (tool === world.world.host.ps && argv.includes('-A') ? { status: 1, stdout: '', stderr: 'ps: controlled failure\n' } : undefined));
    const { text, code } = await world.run(args);
    assert.notEqual(code, 0);
    assert.deepEqual(world.requests, []);
    assert.match(text, /^rigger setup-gate: could not read the process table to tell whether its process descends from a dispatch/);
    assert.doesNotMatch(text, /takes the gate App's id/);
  }
});

// proves R-GATE-76
test('Table X: a process R-GATE-76 covers, given arguments Table V refuses, gets that refusal alone', async (t) => {
  const world = gateWorld(t);
  const { text, code } = await world.run([APP], { env: { RIGGER_DISPATCH: `d-${randomUUID()}` } });
  assert.notEqual(code, 0);
  assert.deepEqual(world.requests, []);
  assert.equal(text, 'rigger setup-gate: refuses, because its process descends from a dispatch (by its mark), so it wrote no setting');
});

// proves R-GATE-88, R-GATE-84
test('Table X: a write whose command never started is unconfirmed with no answer, and the run stops unsure', async (t) => {
  const world = gateWorld(t, { script: (request) => { if (is('PUT environments/gate')(request)) throw notStarted(); } });
  const { text, code } = await world.run();
  assert.notEqual(code, 0);
  assert.match(text, /^rigger setup-gate: stopped unsure: the environment gate, with can_admins_bypass false and selected branches stayed unconfirmed/);
  assert.match(text, /selected branches: no answer before the run stopped waiting/);
  assert.equal(spelled(world.requests.at(-1)), 'PUT environments/gate');
});

// proves R-GATE-25
test('Table X: the sink refusing an event of a write other than a creation: the run sorts it by its answer, names the unrecorded event, and goes on as for that answer', async (t) => {
  for (const [name, refused, sorted] of [['confirmed', false, /wrote the environment gate/], ['refused', true, /selected branches: refused, 422/]]) {
    await t.test(name, async (t) => {
      let world;
      world = gateWorld(t, {
        script: async (request) => {
          if (!is('PUT environments/gate')(request)) return undefined;
          throw callEndRefused(refused ? printed(422, 'Validation Failed') : await answerFakeGh(world.statePath, request.args, { input: () => request.input }));
        },
      });
      const { text, code } = await world.run();
      assert.notEqual(code, 0);
      assert.match(text, /the event sink refused to record call\.end of the environment gate/);
      assert.match(text, sorted);
      assert.ok(writesOf(world.requests).includes('secret set GATE_APP_PRIVATE_KEY'), 'the run did not go on');
    });
  }
  await t.test('refused, then a refused write and a refused read', async (t) => {
    const world = gateWorld(t, {
      script: (request) => {
        if (is('PUT environments/gate')(request)) throw callEndRefused(printed(403, 'Forbidden'));
        if (is('POST environments/gate/deployment-branch-policies')(request)) return printed(404, 'Not Found');
        if (is('GET environments/gate/variables/GATE_APP_ID')(request)) return printed(403, 'Forbidden');
      },
    });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    assert.match(text, /^rigger setup-gate: wrote no setting/);
    for (const line of [
      'the environment gate, with can_admins_bypass false and selected branches: refused, 403: gh: Forbidden (HTTP 403)',
      'the deployment-branch policy admitting main in gate: refused, 404: gh: Not Found (HTTP 404)',
      'the event sink refused to record call.end of the environment gate, with can_admins_bypass false and selected branches',
    ]) assert.ok(text.includes(`\n  ${line}`), `${line}\n---\n${text}`);
    assert.match(text, /the forge refused a read: readEnvironmentVariable on board 3 failed: .*HTTP 403/);
    assert.match(text, OWNER_STEPS);
    assert.equal(spelled(world.requests.at(-1)), 'GET environments/gate/variables/GATE_APP_ID');
  });
});

// proves R-GATE-92, R-GATE-96, R-GATE-98
test('Table X: a confirmed creation answered with no JSON or no id: the run names it, says it could not keep the fact and a later run cannot show it wrote it, and exits non-zero', async (t) => {
  for (const [name, stdout, request] of [['a ruleset, no JSON', 'Created', 'POST rulesets'], ['a ruleset, no id', JSON.stringify({ name: RULESET_NAME }), 'POST rulesets'], ['a policy, no id', '{}', 'POST actions/policies']]) {
    await t.test(name, async (t) => {
      const world = gateWorld(t, { script: answering(is(request), { status: 0, timedOut: false, stdout, stderr: '' }) });
      const { text, code } = await world.run();
      assert.notEqual(code, 0);
      const kind = request.includes('rulesets') ? 'ruleset' : 'policy';
      assert.ok(text.includes(`\n  ${lostFact(kind)}`), text);
    });
  }
});

// proves R-GATE-25
test('Table X: a confirmed write other than a creation whose answer is not JSON is confirmed, and the run goes on', async (t) => {
  let world;
  world = gateWorld(t, {
    script: async (request) => {
      if (!is('PUT environments/gate')(request)) return undefined;
      const answer = await answerFakeGh(world.statePath, request.args, { input: () => request.input });
      return { ...answer, timedOut: false, stdout: 'OK' };
    },
  });
  const { text, code } = await world.run();
  assert.equal(code, 0, text);
  assert.match(text, /wrote the environment gate/);
  assert.ok(writesOf(world.requests).includes('POST rulesets'));
});

// proves R-GATE-92, R-GATE-96, R-GATE-98
test('Table X: the sink refusing call.end of a confirmed creation: the run names the event, goes on as for a creation where settings.created was recorded, and otherwise reports the lost fact', async (t) => {
  await t.test('settings.created recorded', async (t) => {
    let world;
    world = gateWorld(t, {
      script: async (request) => {
        if (!is('POST actions/policies')(request)) return undefined;
        const answer = await answerFakeGh(world.statePath, request.args, { input: () => request.input });
        throw callEndRefused(answer);
      },
    });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    assert.match(text, /the event sink refused to record call\.end of the Actions event policy/);
    assert.doesNotMatch(text, /could not be kept/);
    assert.ok(readEvents(join(world.main, '.rigger')).some(({ event, kind }) => event === 'settings.created' && kind === 'policy'));
    assert.ok(writesOf(world.requests).includes('POST rulesets'), 'the run did not go on');
  });
  await t.test('settings.created unrecorded', async (t) => {
    let world;
    let id;
    world = gateWorld(t, {
      script: async (request) => {
        if (!is('POST rulesets')(request)) return undefined;
        const answer = await answerFakeGh(world.statePath, request.args, { input: () => request.input });
        id = JSON.parse(answer.stdout).id;
        refuseStream(world.main);
        throw callEndRefused(answer);
      },
    });
    const { text, code } = await world.run();
    assert.notEqual(code, 0);
    assert.match(text, /the event sink refused to record call\.end, settings\.created of the ruleset/);
    assert.ok(text.includes(`\n  ${lostFact('ruleset', id)}`), text);
  });
});

// proves R-GATE-106, R-GATE-76
test('order rule 1: a process R-GATE-76 covers, whose config is refused and whose forge would refuse every read, gets that refusal alone', async (t) => {
  const world = gateWorld(t, { script: () => printed(403, 'Forbidden') });
  rmSync(join(world.main, 'rigger.config.mjs'));
  const { text, code } = await world.run(undefined, { env: { RIGGER_DISPATCH: `d-${randomUUID()}` } });
  assert.notEqual(code, 0);
  assert.equal(text, 'rigger setup-gate: refuses, because its process descends from a dispatch (by its mark), so it wrote no setting');
  assert.deepEqual(world.requests, [], 'a request reached the forge');
});

// proves R-GATE-106, R-GATE-84, R-GATE-91
test('order rule 2: a run that stops unsure after a refused write does what R-GATE-84 and R-GATE-91 give, and still says what the refused write\'s row has it say', async (t) => {
  const world = gateWorld(t, { script: (request) => (request.args[0] === 'secret' ? secretRefused(403, 'Forbidden') : is('POST actions/policies')(request) ? TIMED_OUT : undefined) });
  const { text, code } = await world.run();
  assert.notEqual(code, 0);
  assert.ok(text.startsWith(`rigger setup-gate: stopped unsure: the Actions event policy "${POLICY_NAME}" stayed unconfirmed`), text);
  assert.match(text, /it cannot tell what state the repository is in/);
  assert.match(text, /the secret GATE_APP_PRIVATE_KEY in gate: refused, 403: failed to set secret/);
  assert.doesNotMatch(text, /made the gate's settings hold/);
  assert.equal(spelled(world.requests.at(-1)), 'POST actions/policies', 'a request followed the unconfirmed write');
});

// proves R-GATE-106, R-GATE-23, R-GATE-29
test('order rule 3: a run meeting two rows that write no setting, a refused key file and a conflicting policy, writes none and names both', async (t) => {
  const world = gateWorld(t, { seed: { policies: [policy(41, { events: [['issues']] })] } });
  const { text, code } = await world.run([APP, join(world.root, 'absent.pem')]);
  assert.notEqual(code, 0);
  wroteNothing(world, 'two refusing rows');
  assert.match(text, /the key file .*absent\.pem could not be read/);
  assert.match(text, /the Actions event policy "policy 41" \(41\) may cover/);
});

// proves R-GATE-106, R-GATE-20, R-GATE-24
test('order rule 4: rows differing over the exit status and over writing the ruleset: the run exits non-zero and writes no ruleset, while doing what each row gives', async (t) => {
  const world = gateWorld(t, { seed: heldGate({ variables: { GATE_APP_ID: '1' } }), script: (request) => (request.args[0] === 'secret' ? secretRefused(403, 'Forbidden') : undefined) });
  const { text, code } = await world.run();
  assert.notEqual(code, 0);
  assert.deepEqual(writesOf(world.requests), ['PATCH environments/gate/variables/GATE_APP_ID', 'secret set GATE_APP_PRIVATE_KEY', 'POST actions/policies']);
  assert.deepEqual(world.forge().environments.gate.variables, { GATE_APP_ID: APP });
  assert.match(text, /wrote no ruleset requiring rigger\/gate/);
});

// proves R-GATE-79
test('gate selecting branches while the forge answers no list of its deployment-branch policies: no setting written, that read named, non-zero', async (t) => {
  const world = gateWorld(t, { seed: heldGate(), script: answering(is('GET environments/gate/deployment-branch-policies?per_page=100&page=1'), printed(404, 'Not Found')) });
  const { text, code } = await world.run();
  assert.notEqual(code, 0);
  wroteNothing(world, 'no policy list');
  assert.ok(text.includes('\n  the forge answered no deployment-branch policy list for the environment gate'), text);
  assert.doesNotMatch(text, /it left the deployment-branch policy/);
});

// proves R-GATE-81, R-GATE-14
test('an App id of 0, refused, beside a kept ruleset requiring rigger/gate unpinned: the run names that ruleset as not holding, an absent pin being no App\'s', async (t) => {
  const world = await keptWorld(t, { seed: { ...heldGate(), ...rulesetSeed(21, { checks: [check(null)] }), policies: [policy(41)] } }, [['ruleset', 21], ['policy', 41]]);
  const { text, code } = await world.run(['0', world.keyPath]);
  assert.notEqual(code, 0);
  wroteNothing(world, 'App id 0');
  assert.match(text, /the App id 0 names no App/);
  assert.ok(text.includes(leftUnheld('the ruleset "ruleset 21" (21)', 'it does not require rigger/gate pinned to the App 0 alone, active on the default branch')), text);
});

/** A `gate` holding both credentials, `GATE_APP_ID` as `app`, and nothing else the run makes hold. */
const credentialsOnly = (app = APP) => ({ environments: { gate: { can_admins_bypass: true, deployment_branch_policy: null, branch_policies: [], variables: { GATE_APP_ID: app }, secrets: ['GATE_APP_PRIVATE_KEY'] } } });

/** The states of #1911's "The run that keeps an App": the seed, what earlier runs kept, and what `GATE_APP_ID` holds. */
const KEEPING = {
  'a public repository whose gate holds both credentials and nothing else': { seed: credentialsOnly() },
  'every setting already holding': { seed: { ...heldGate(), ...rulesetSeed(21), policies: [policy(41)] }, created: [['ruleset', 21], ['policy', 41]] },
  'a ruleset it did not write requiring rigger/gate pinned to another integration': { seed: { ...credentialsOnly(), ...rulesetSeed(21, { checks: [check(OTHER_APP)] }) } },
  'GATE_APP_ID 0': { seed: credentialsOnly('0'), app: '0' },
  'GATE_APP_ID past Number.MAX_SAFE_INTEGER': { seed: credentialsOnly('9007199254740993'), app: '9007199254740993' },
};

/**
 * Whether `text` says what R-GATE-60 has a run that keeps the App `APP` say: it names that App id,
 * and says it cannot tell whether that App, named again or referred back to, is installed on the
 * repository.
 */
const saysKept = (text) => new RegExp(`\\bApp ${APP}\\b`).test(text) && new RegExp(`cannot tell whether (?:the|this|that) App(?: ${APP})? is installed on the repository`).test(text);

/** Whether `text` asks the owner to confirm anything, which R-GATE-52 has a run holding both credentials never do. */
const asksToConfirm = (text) => /\bconfirm|\[y\/n\]|\?/i.test(text);

/**
 * Whether `text` asks for a file holding the App's key or names one (R-GATE-43). The interim route's
 * description of the other run, "the run given an App id and key file", is neither.
 */
const asksForKeyFile = (text, root) => {
  const said = text.replaceAll('the run given an App id and key file', '');
  return /key[ -]?file|file holding its private key|\.(?:pem|key)\b/i.test(said) || (root !== undefined && said.includes(root));
};

/** The writes among `requests`, each as its arguments and standard input. */
const writeRequests = (requests) => requests.filter((request) => writesOf([request]).length > 0).map(({ args, input }) => ({ args, input }));

// proves R-GATE-60, R-GATE-52, R-GATE-58, R-GATE-59, R-GATE-119
test('given no App id, gate holding both credentials: the run keeps that App, sending the writes and exiting with the status a run given that App id and a key file does, less the key\'s write', async (t) => {
  for (const [name, { seed, created = [], app = APP }] of Object.entries(KEEPING)) await t.test(name, async (t) => {
    const kept = await keptWorld(t, { seed }, created);
    const given = await keptWorld(t, { seed }, created);
    const keeps = await kept.run([]);
    const takes = await given.run([app, given.keyPath]);
    assert.ok(given.requests.some(({ args }) => args[0] === 'secret') || takes.code !== 0, `the premise: a run given ${app} that goes on writes the key`);
    assert.deepEqual(writeRequests(kept.requests), writeRequests(given.requests).filter(({ args }) => args[0] !== 'secret'), `${keeps.text}\n---\n${takes.text}`);
    assert.equal(keeps.code, takes.code, `${keeps.text}\n---\n${takes.text}`);
    assert.ok(!asksToConfirm(keeps.text), keeps.text);
    // A round-2 judges' probe: the same output with a confirmation question added is refused.
    assert.ok(asksToConfirm(`${keeps.text}\n  Confirm creation of a gate App? [y/N]`), 'the oracle passed a confirmation question');
  });
});

// proves R-GATE-60, R-GATE-119
test('a run that keeps an App names the App id GATE_APP_ID holds and says it cannot tell whether that App is installed on the repository', async (t) => {
  for (const [name, { seed, created = [] }] of Object.entries(KEEPING).slice(0, 3)) await t.test(name, async (t) => {
    const world = await keptWorld(t, { seed }, created);
    const { text } = await world.run([]);
    assert.ok(saysKept(text), text);
    // Round-2 judges' probes on this output: a reference back to the App named still says both facts; the caveat dropped does not.
    assert.ok(saysKept(text.replace(`whether the App ${APP} is installed`, 'whether this App is installed')), 'the oracle refused a reference back to the App');
    assert.ok(!saysKept(text.replace(/; it cannot tell whether [^\n]*/, '')), 'the oracle passed the caveat dropped');
  });
});

// proves R-GATE-60, R-GATE-23
test('a run that keeps an App whose GATE_APP_ID is decimal digits naming no App, 0 or past Number.MAX_SAFE_INTEGER: the App id named as refused, no setting written, non-zero', async (t) => {
  for (const [app, named] of [['0', /the App id 0 names no App, as an App's id is at least 1/], ['9007199254740993', /the App id 9007199254740993 is larger than any whole number rigger setup-gate can carry exactly/]]) {
    await t.test(app, async (t) => {
      const world = gateWorld(t, { seed: credentialsOnly(app) });
      const { text, code } = await world.run([]);
      assert.notEqual(code, 0);
      wroteNothing(world, app);
      assert.match(text, named);
    });
  }
});

/** The request the run sends for its read of `GATE_APP_ID`. */
const VARIABLE_READ = 'GET environments/gate/variables/GATE_APP_ID';

// proves R-GATE-60, R-GATE-87, R-GATE-84, R-GATE-91
test('a run that keeps an App, the forge refusing its later read of GATE_APP_ID after its first write, stops unsure and sends nothing after it', async (t) => {
  let sent = 0;
  const world = gateWorld(t, { seed: credentialsOnly(), script: (request) => (is(VARIABLE_READ)(request) && (sent += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
  const { text, code } = await world.run([]);
  assert.notEqual(code, 0);
  assert.equal(sent, 2, 'the premise: the run read GATE_APP_ID twice');
  assert.match(text, /^rigger setup-gate: stopped unsure: the forge refused a read after its first write: readEnvironmentVariable on board 3 failed: .*HTTP 503/);
  assert.match(text, /it cannot tell what state the repository is in/);
  assert.match(text, /the environment gate, with can_admins_bypass false and selected branches: confirmed/);
  assert.match(text, /the deployment-branch policy admitting main in gate: confirmed/);
  assert.equal(spelled(world.requests.at(-1)), VARIABLE_READ, 'a request followed the refused read');
});

// proves R-GATE-60
test('a run that keeps an App sends the later read of GATE_APP_ID after its first write, as a run given that App id does', async (t) => {
  for (const given of [false, true]) {
    const world = gateWorld(t, { seed: credentialsOnly() });
    const args = given ? [APP, world.keyPath] : [];
    const { text, code } = await world.run(args);
    assert.equal(code, 0, text);
    const order = world.requests.map(spelled);
    const first = order.indexOf(writesOf(world.requests)[0]);
    assert.ok(first >= 0, 'the premise: the run wrote');
    assert.ok(order.slice(first).includes(VARIABLE_READ), `${args.length} argument(s): no read of GATE_APP_ID after the first write: ${order.join(', ')}`);
  }
});

/** The states of `gate` in #1911's "The run that would ask", none of which a refusal meets. */
const WOULD_ASK = {
  'gate absent': {},
  'GATE_APP_ID alone': heldGate({ secrets: [] }),
  'GATE_APP_PRIVATE_KEY alone': heldGate({ variables: {} }),
  'GATE_APP_PRIVATE_KEY beside a GATE_APP_ID not decimal digits': heldGate({ variables: { GATE_APP_ID: 'my-gate-app' } }),
};

/** The route "Until C6b lands" has a run that would ask name. */
const ROUTE = /the route is the run given an App id and key file/;

// proves R-GATE-119, R-GATE-68
test('first table: gate holding neither credential, one of them alone, or GATE_APP_ID not as decimal digits: the run asks, creates an App as where gate holds neither, and makes its settings hold for it', async (t) => {
  for (const [name, seed] of Object.entries(WOULD_ASK)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const done = await world.run([]);
    const text = printedBy(world, done);
    assert.equal(world.run.stand.opened.length, 1, `the run did not ask\n${text}`);
    assert.equal(questions(text, world).length, 1, `the run did not ask exactly once\n${text}`);
    assert.equal(world.run.stand.apps.length, 1, text);
    const [app] = world.run.stand.apps;
    assertHoldsFor(world, app);
    assert.doesNotMatch(text, ROUTE);
    // A user's repository, so the fourth table's row for a creating run: until C7, the install page, unchecked, non-zero.
    assert.ok(namesInstall(text, app.slug), text);
    assert.ok(saysUnchecked(text), text);
    assert.notEqual(done.code, 0, text);
  });
});

/** Each forge request "Before the run asks" names, as the stand-in spells it, for a public repository whose default branch is `main`. */
const BEFORE_ASKING = [
  'graphql visibility', `GET environments/gate/variables/GATE_APP_ID`, 'GET environments/gate/secrets/GATE_APP_PRIVATE_KEY',
  'graphql defaultBranchRef', 'graphql object',
  'GET rulesets?includes_parents=false&per_page=100&page=1', 'GET rules/branches/main?per_page=100&page=1', 'GET branches/main/protection', 'GET actions/policies?per_page=100&page=1',
  'GET environments/gate',
];

// proves R-GATE-119, R-GATE-60
test('a run that keeps an App, and a run that would ask, send each read "Before the run asks" names before their first write', async (t) => {
  for (const [name, seed] of [['keeps an App', credentialsOnly()], ...Object.entries(WOULD_ASK).map(([state, held]) => [`would ask, ${state}`, held])]) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const { text } = await world.run([]);
    const order = world.requests.map(spelled);
    const writes = writesOf(world.requests);
    if (name === 'keeps an App') assert.ok(writes.length > 0, `the premise: a run that keeps an App here writes\n${text}`);
    const before = writes.length > 0 ? order.slice(0, order.indexOf(writes[0])) : order;
    for (const read of BEFORE_ASKING) assert.ok(before.includes(read), `${read} is not in the record before the first write: ${order.join(', ')}`);
  });
});

// proves R-GATE-43
test('a run given no App id, keeping an App, would ask, or refused before asking, neither asks for a key file nor names a file', async (t) => {
  for (const [name, seed, workflow] of [['keeps an App', credentialsOnly(), true], ['would ask', {}, true], ['refused before asking', {}, false]]) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed, workflow });
    const { text } = await world.run([]);
    if (name === 'keeps an App') assert.ok(saysKept(text), `the premise\n${text}`);
    if (name === 'refused before asking') assert.match(text, /is not on the default branch/, 'the premise');
    assert.ok(!asksForKeyFile(text, world.root), text);
    // Round-1 and round-2 judges' probes: this output with each request or file name added is refused.
    for (const probe of ['Give a key file for this App', 'Please supply a key file named gate.key', 'Supply gate.pem']) assert.ok(asksForKeyFile(`${text}\n  ${probe}`, world.root), probe);
  });
});

/** The process table answering `ps -A` with a failure, so L1 answers "unread" on descent. */
const psRefused = (world) => world.world.inject((tool, argv) => (tool === world.world.host.ps && argv.includes('-A') ? { status: 1, stdout: '', stderr: 'ps: controlled failure\n' } : undefined));

/** A read the stand-in refuses with 403, by what the run sends for it, and what the run's line names it by. */
const refusedRead = (spelledAs, operation) => ({ script: answering(is(spelledAs), printed(403, 'Forbidden')), named: new RegExp(`the forge refused a read: ${operation} on board 3 failed: .*HTTP 403`) });

/**
 * #1911's "Refused before asking": each row's state, for a run given no arguments with `gate` holding
 * no pair `R-GATE-52` names unless the refused read is one of that pair's, and what its output names.
 */
const REFUSED_BEFORE_ASKING = {
  'the gate\'s workflow not on the default branch': { workflow: false, named: /\.github\/workflows\/rigger-gate\.yml is not on the default branch main, and the gate needs it there/ },
  'the gate\'s workflow not on the default branch, gate holding GATE_APP_ID alone': {
    workflow: false, seed: heldGate({ secrets: [] }),
    named: /is not on the default branch main, and the gate needs it there[\s\S]*\n {2}it left the secret GATE_APP_PRIVATE_KEY in gate not holding: gate holds no such secret/,
  },
  'rigger.config.mjs absent': { arrange: (world) => rmSync(join(world.main, 'rigger.config.mjs')), named: /`rigger\.config\.mjs` is not in/ },
  'a ruleset it did not write requiring rigger/gate pinned to an integration': { seed: rulesetSeed(21, { checks: [check(Number(APP))] }), named: /the ruleset "ruleset 21" \(21\) requires rigger\/gate pinned to integration 424242, not the App this run would create/ },
  'an Actions event policy it did not write holding a conflict': { seed: { policies: [policy(41, { events: [['pull_request_target']] })] }, named: /the Actions event policy "policy 41" \(41\) may cover \.github\/workflows\/rigger-gate\.yml and does not allow every one of/ },
  'what earlier runs kept, existing and unreadable': {
    arrange: (world) => { mkdirSync(join(world.main, '.rigger')); writeFileSync(streamPath(join(world.main, '.rigger')), 'not an event\n'); },
    named: /what earlier runs kept could not be read: .*line 1 is not a recorded event/,
  },
  'a run R-GATE-76 covers': { env: () => ({ RIGGER_DISPATCH: `d-${randomUUID()}` }), named: /^rigger setup-gate: refuses, because its process descends from a dispatch/ },
  'a private repository on a plan without rulesets or environments': {
    seed: { visibility: 'PRIVATE' }, script: answering(READS['a ruleset'][0], printed(403, 'Upgrade to GitHub Pro or make this repository public to enable this feature.')),
    named: /the forge refused a read: readRulesetList on board 3 failed: .*Upgrade to GitHub Pro.*HTTP 403/,
  },
  'a ruleset of its own it cannot show it wrote, holding the name': { seed: rulesetSeed(21, { name: RULESET_NAME, checks: [check(null, 'ci/build')] }), named: /the ruleset "rigger gate" \(21\) holds the name rigger setup-gate gives its own, and nothing earlier runs kept shows rigger setup-gate wrote it/ },
  'a ruleset of its own it cannot show it wrote, requiring rigger/gate with no conflict': { seed: rulesetSeed(21, { checks: [check(null)] }), named: /the ruleset "ruleset 21" \(21\) requires rigger\/gate, and nothing earlier runs kept shows rigger setup-gate wrote it/ },
  'a public repository\'s Actions event policy it cannot show it wrote, holding the name': { seed: { policies: [policy(41, { name: POLICY_NAME })] }, named: /the Actions event policy "rigger gate events" \(41\) holds the name rigger setup-gate gives its own/ },
  'L1 answering unread on descent': { arrange: psRefused, named: /^rigger setup-gate: could not read the process table to tell whether its process descends from a dispatch/ },
  'rigger.config.mjs present and unreadable': { arrange: (world) => writeFileSync(join(world.main, 'rigger.config.mjs'), 'export default {;\n'), named: /`rigger\.config\.mjs` could not be read/ },
  'the visibility refused': refusedRead('graphql visibility', 'readVisibility'),
  'GATE_APP_ID refused': { seed: heldGate(), ...refusedRead(VARIABLE_READ, 'readEnvironmentVariable') },
  'GATE_APP_PRIVATE_KEY refused, by name': { seed: heldGate(), ...refusedRead('GET environments/gate/secrets/GATE_APP_PRIVATE_KEY', 'readEnvironmentSecret') },
  'the default branch refused': refusedRead('graphql defaultBranchRef', 'readDefaultBranch'),
  'the ruleset list refused': refusedRead('GET rulesets?includes_parents=false&per_page=100&page=1', 'readRulesetList'),
  'the rules on the default branch refused': refusedRead('GET rules/branches/main?per_page=100&page=1', 'readRulesetRules'),
  'the environment gate refused': refusedRead('GET environments/gate', 'readEnvironment'),
};

// proves R-GATE-119, R-GATE-23, R-GATE-29, R-GATE-71, R-GATE-76, R-GATE-79, R-GATE-80
test('each state refused before asking: a run given no App id writes no setting, exits non-zero, and names what that state\'s row gives', async (t) => {
  for (const [name, { seed = {}, workflow = true, script, arrange = () => {}, env = () => ({}), named }] of Object.entries(REFUSED_BEFORE_ASKING)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed, workflow, script });
    arrange(world);
    const { text, code } = await world.run([], { env: env() });
    wroteNothing(world, name);
    assert.notEqual(code, 0, text);
    assert.match(text, named);
    assert.doesNotMatch(text, ROUTE);
    // The recording doubles for the receiver, the opener and the App side: none was started, called or sent to (R-GATE-80).
    assert.deepEqual(world.run.stand.log.filter((entry) => entry === 'receiver started' || entry.startsWith('open ') || entry.startsWith('curl ')), [], `${name}: it began to ask`);
  });
});

// proves R-GATE-119, R-GATE-76
test('order rule 1: a run given no App id that R-GATE-76 covers, whose workflow is not on the default branch, gets the descent refusal alone', async (t) => {
  const world = gateWorld(t, { workflow: false });
  const { text, code } = await world.run([], { env: { RIGGER_DISPATCH: `d-${randomUUID()}` } });
  assert.notEqual(code, 0);
  assert.equal(text, 'rigger setup-gate: refuses, because its process descends from a dispatch (by its mark), so it wrote no setting');
  assert.deepEqual(world.requests, [], 'a request reached the forge');
});

// proves R-GATE-119, R-GATE-29
test('order rule 3: gate absent beside a ruleset conflict: the run writes no setting, names the conflict, and does not name the route', async (t) => {
  const world = gateWorld(t, { seed: rulesetSeed(21, { checks: [check(OTHER_APP)] }) });
  const { text, code } = await world.run([]);
  assert.notEqual(code, 0);
  wroteNothing(world, 'gate absent and a conflict');
  assert.match(text, /the ruleset "ruleset 21" \(21\) requires rigger\/gate pinned to integration 777/);
  assert.doesNotMatch(text, ROUTE);
});

// proves R-GATE-119
test('third table: with a kept fact in the checkout and no interrupted or unsure request, a run that keeps an App and a run refused for its workflow do not say that earlier Apps may exist', async (t) => {
  for (const [name, options, premise] of [['keeps an App', { seed: credentialsOnly() }, { test: saysKept }], ['exits without asking', { workflow: false }, /is not on the default branch/]]) await t.test(name, async (t) => {
    const world = await keptWorld(t, options, [['ruleset', 99]]);
    assert.ok(readEvents(join(world.main, '.rigger')).some(({ event }) => event === 'settings.created'), 'the premise: a kept fact');
    const { text } = await world.run([]);
    assert.ok(premise.test(text), `the premise\n${text}`);
    assert.doesNotMatch(text, /earlier Apps? may exist/i);
  });
});

/** What a refused request's line names it by, among the requests of steps 4 to 7, as C3's N3(c) has each named apart. */
const REQUEST_NAMED = {
  readVisibility: 'the visibility', readFileAt: `${WORKFLOW} at`, readRulesetList: 'the rulesets', readRuleset: 'the ruleset 22',
  readRulesetRules: 'the ruleset rules for branch main', readProtection: 'the classic protection of branch main',
  readEventPolicyList: 'the Actions event policies', readEventPolicy: 'the Actions event policy 42',
};

// proves R-GATE-119, R-GATE-81
test('C3\'s N3(b) and N3(c) rows, run given no App id with gate holding no pair: the refused request named apart, each setting earlier reads showed not holding named with why, no setting written', async (t) => {
  // The pin's words are the card's exception; the reason that it is not active on the default branch is not.
  const kept21 = /\n {2}it left the ruleset "ruleset 21" \(21\) not holding: it does not require rigger\/gate pinned to [^\n]* alone, active on the default branch(\n|$)/;
  const noSecret = leftUnheld('the secret GATE_APP_PRIVATE_KEY in gate', 'gate holds no such secret').trim();
  const noRuleset = leftUnheld(`the ruleset "${RULESET_NAME}"`, UNSHOWN).trim();
  const rows = [
    ['the visibility, after the default branch', READS['the visibility']],
    ['the workflow, after the visibility', READS['the workflow']],
    ['the rulesets, after the workflow', READS['a ruleset']],
    ['a ruleset\'s detail, after the list and a kept ruleset\'s detail read disabled', [is('GET rulesets/22'), 'readRuleset'], { rulesets: [ownRuleset(21, { enforcement: 'disabled' }), ownRuleset(22)] }, [['ruleset', 21]], [kept21]],
    ['the branch rules, after an empty ruleset list', READS['branch rules'], {}, [], [noRuleset]],
    ['the branch rules, after an empty ruleset list, gate holding GATE_APP_ID alone', READS['branch rules'], heldGate({ secrets: [] }), [], [noRuleset, noSecret]],
    ['the branch rules, after a kept ruleset pinned to another App', READS['branch rules'], rulesetSeed(21, { checks: [check(999)] }), [['ruleset', 21]], [kept21]],
    ['the branch rules, after a kept ruleset unpinned', READS['branch rules'], rulesetSeed(21, { checks: [check(null)] }), [['ruleset', 21]], [kept21]],
    ['branch protection, after an empty ruleset list', READS['branch protection'], {}, [], [noRuleset]],
    ['branch protection, after a kept ruleset read disabled', READS['branch protection'], rulesetSeed(21, { enforcement: 'disabled' }), [['ruleset', 21]], [kept21]],
    ['branch protection, after a kept ruleset on release alone', READS['branch protection'], rulesetSeed(21, { include: ['refs/heads/release'] }), [['ruleset', 21]], [kept21]],
    ['branch protection, after a kept ruleset on the default branch pinned to another App', READS['branch protection'], rulesetSeed(21, { checks: [check(999)] }), [['ruleset', 21]], [kept21]],
    ['the event policy list, after no ruleset', READS['an Actions event policy'], {}, [], [noRuleset]],
    ['policy 42, after a kept policy 41 read disabled', [is('GET actions/policies/42'), 'readEventPolicy'], { policies: [policy(41, { enforcement: 'disabled' }), policy(42)] }, [['policy', 41]],
      [noRuleset, leftUnheld('the Actions event policy "policy 41" (41)', 'it is not active, surely covering the gate\'s workflow and allowing the gate\'s events').trim()]],
  ];
  const refusedLines = new Map();
  for (const [name, [matches, operation], seed = {}, created = [], unheld = []] of rows) {
    await t.test(name, async (t) => {
      const world = await keptWorld(t, { seed, script: answering(matches, printed(403, 'Forbidden')) }, created);
      const { text, code } = await world.run([]);
      assert.notEqual(code, 0);
      wroteNothing(world, name);
      const gate = world.forge().environments.gate;
      assert.ok(!(gate?.secrets?.includes('GATE_APP_PRIVATE_KEY') && /^[0-9]+$/.test(gate?.variables?.GATE_APP_ID ?? '')), 'the premise: gate holds no pair');
      const [refused] = text.split('\n').filter((line) => line.includes('the forge refused a read'));
      assert.ok(refused?.includes(`the forge refused a read: ${operation} on board 3 failed: reading ${REQUEST_NAMED[operation]}`) && refused.includes('(HTTP 403)'), text);
      for (const [other, line] of refusedLines) if (other !== operation) assert.notEqual(refused, line, `${operation} and ${other} are refused alike`);
      refusedLines.set(operation, refused);
      for (const line of unheld) assert.ok(line instanceof RegExp ? line.test(text) : text.includes(`\n  ${line}`), `${line}\n---\n${text}`);
    });
  }
});

/**
 * Asserts the stand-in holds every setting R-GATE-106 names, made to hold for the App `app` the run
 * created: `gate` and its one policy, `GATE_APP_ID` holding that App's id, `GATE_APP_PRIVATE_KEY`
 * sent the key GitHub's answer carried, and one ruleset pinning the gate to that App.
 */
function assertHoldsFor(world, app, { open = true } = {}) {
  const held = world.forge();
  const gate = held.environments.gate;
  assert.deepEqual({ can_admins_bypass: gate.can_admins_bypass, deployment_branch_policy: gate.deployment_branch_policy }, HELD_ENVIRONMENT);
  assert.deepEqual(gate.branch_policies.map(({ name, type }) => ({ name, type })), [{ name: 'main', type: 'branch' }]);
  assert.deepEqual(gate.variables, { GATE_APP_ID: String(app.id) });
  assert.deepEqual(gate.secrets, ['GATE_APP_PRIVATE_KEY']);
  assert.equal(world.requests.filter(({ args }) => args[0] === 'secret').at(-1)?.input, app.pem, 'GATE_APP_PRIVATE_KEY was not sent the key GitHub\'s answer carried');
  const own = held.rulesets.filter(({ source_type: source }) => source === 'Repository');
  assert.deepEqual(own.map(({ name, enforcement, rules }) => ({ name, enforcement, checks: rules.flatMap((rule) => rule.parameters?.required_status_checks ?? []) })),
    [{ name: RULESET_NAME, enforcement: 'active', checks: [{ context: 'rigger/gate', integration_id: app.id }] }]);
  if (open) assert.equal((held.policies ?? []).filter(({ name }) => name === POLICY_NAME).length, 1);
}

/** The page where the owner installs the App `slug`, and where a user deletes it, as `ARCHITECTURE.md`'s "The pages the run names" gives them. */
const installPage = (slug) => `https://github.com/apps/${slug}/installations/new`;
const userRemovePage = (slug) => `https://github.com/settings/apps/${slug}/advanced`;
const USER_APPS = 'https://github.com/settings/apps';
const ORG_APPS = 'https://github.com/organizations/acme/settings/apps';

/** Whether `text` names where to install the App `slug` and tells the owner to install it on the configured repository alone (R-GATE-85). */
const namesInstall = (text, slug) => text.includes(installPage(slug)) && new RegExp(`${REPO.replace('/', '\\/')} alone`).test(text);

/** The address a form posts to, less its query: where the browser asks GitHub for the App. */
const postedTo = (action) => `${new URL(action).origin}${new URL(action).pathname}`;

/** The lines of `text` that ask the owner to confirm at the receiver's page, in a run whose browser opened. */
const questions = (text, world) => text.split('\n').filter((line) => asksAt(line, world) && asksToConfirm(line));

/** Whether `text` says the run did not check whether the App is installed (R-GATE-118), and claims no installation. */
const saysUnchecked = (text) => /did not check whether the App is installed/.test(text) && !/\bsaw the App installed\b/.test(text);

// proves R-GATE-119, R-GATE-65, R-GATE-69, R-GATE-90, R-GATE-85, R-GATE-89, R-GATE-93, R-GATE-94, R-GATE-95, R-GATE-118, R-GATE-66, R-GATE-68, R-GATE-99
test('first table: a repository a user owns, and one an organization owns, confirming in the browser: the run creates the App under that owner, makes its settings hold for it, and names where to install it on that repository alone; the organization\'s run exits 0', async (t) => {
  // Where the form posts, for each owner: `ARCHITECTURE.md`, "What the browser asks GitHub for".
  for (const [name, owner, page] of [['a user', 'User', 'https://github.com/settings/apps/new'], ['an organization', 'Organization', 'https://github.com/organizations/acme/settings/apps/new']]) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed: { owner } });
    const done = await world.run([]);
    const text = printedBy(world, done);
    const [app] = world.run.stand.apps;
    assert.equal(world.run.stand.apps.length, 1, text);
    assert.deepEqual(world.run.stand.actions.map(postedTo), [page], 'the form did not post to the owner\'s page');
    assert.equal(app.type, owner);
    assert.deepEqual(world.run.stand.converted, world.run.stand.issued, 'the conversion did not carry the code GitHub issued');
    assert.equal(questions(text, world).length, 1, `the run did not ask exactly once\n${text}`);
    assertHoldsFor(world, app);
    assert.ok(namesInstall(text, app.slug), text);
    assert.ok(saysUnchecked(text), text);
    // The user's run would wait under R-GATE-108, which C7 builds; "Until C7 lands" has its own test below.
    if (owner === 'Organization') assert.equal(done.code, 0, text);
  });
});

/**
 * Whether `text` tells the owner of earlier Apps as R-GATE-101 and R-GATE-102 have it: that earlier
 * Apps may exist on GitHub, what they are (Apps created under the user from earlier requests for the
 * repository), that it cannot tell whether any does, and the page listing the user's Apps, where to
 * look for them. The meaning comes before the page: the user and the repository are named ahead of it.
 */
// The Apps page itself, not an App's page beneath it, on the line telling of earlier Apps.
const tellsEarlier = (text) => text.split('\n').some((line) => {
  const [ahead, ...after] = line.split(USER_APPS);
  return /earlier (GitHub )?Apps?\b[^\n]*\bmay exist/i.test(line) && /cannot tell whether any/i.test(line) && /\blook\b/i.test(line)
    && after.some((rest) => !/^[/\w]/.test(rest)) && /\bcreated\b/i.test(ahead) && ahead.includes(REPO) && /\bacme\b/.test(ahead.replaceAll(REPO, ''));
});

/** Whether `text` asks for a confirmation: names the page on the loopback where the owner confirms. */
const asksAt = (text, world) => world.run.stand.pages.length > 0 && text.includes(world.run.stand.pages.at(-1).page);

/** Whether the run of `world` named the App `app` and where its owner deletes it before its first write of a setting (R-GATE-46). */
function namedBeforeWrites(world, app) {
  const { log } = world.run.stand;
  const named = log.findIndex((e) => e.startsWith('said ') && e.includes(String(app.id)) && e.includes(userRemovePage(app.slug)));
  const firstWrite = log.findIndex((e) => e.startsWith('forge ') && !/^forge (GET |graphql )/.test(e));
  return named >= 0 && (firstWrite < 0 || named < firstWrite);
}

/** The conversion requests the stand-in received. */
const conversions = (world) => world.run.stand.log.filter((entry) => entry === 'curl conversion').length;

/** What `gate` holds of the two credentials, by name and value, the secret by the value last sent for it. */
function credentialsHeld(world) {
  const gate = world.forge().environments.gate;
  const secret = gate?.secrets?.includes('GATE_APP_PRIVATE_KEY') ?? false;
  // A write the forge answered is the last one sent before the run's next request; a fault at a write itself never reached it.
  const landed = world.requests.filter((request, at) => request.args[0] === 'secret' && at < world.requests.length - 1);
  return { id: gate?.variables?.GATE_APP_ID, secret, sent: secret ? landed.at(-1)?.input : undefined };
}

/**
 * Whether `gate` holds a pair of credentials naming two Apps, given the Apps the run created and the
 * key `gate` held before it: a `GATE_APP_ID` of digits beside a secret that is not that App's key.
 */
function namesTwoApps(world) {
  const { id, secret, sent } = credentialsHeld(world);
  if (!secret || !/^[0-9]+$/.test(id ?? '')) return false;
  const app = world.run.stand.apps.find((each) => String(each.id) === id);
  return app === undefined ? sent !== undefined : sent !== app.pem;
}

/** A fault that ends the run, as a signal or a crash would: the stand-in's request throws it. */
const fault = () => new Error('fixture fault ending the run');

// proves R-GATE-90, R-GATE-46, R-GATE-86, R-GATE-119
test('first table: GitHub creating the App under an account other than the one owning the repository: the App and its delete page named, both accounts named, no setting written, the App said to remain and not kept by a later run, no installation page, non-zero', async (t) => {
  const world = gateWorld(t);
  world.run.stand.github = () => {
    const app = { ...world.run.stand.create(), login: 'someone-else' };
    world.run.stand.apps[world.run.stand.apps.length - 1] = app;
    return conversion(app);
  };
  const done = await world.run([]);
  const text = printedBy(world, done);
  const [app] = world.run.stand.apps;
  assert.notEqual(done.code, 0, text);
  wroteNothing(world, 'another account');
  assert.ok(text.includes(String(app.id)) && text.includes(userRemovePage(app.slug)), text);
  // In the run's report, apart from the earlier-Apps line, which names the user before asking.
  assert.ok(done.text.includes('someone-else') && /\bacme\b/.test(done.text.replaceAll(REPO, '')), `both accounts\n${text}`);
  assert.match(text, /remains on GitHub/);
  assert.match(text, /later run given no App id does not keep it/);
  assert.ok(!text.includes(installPage(app.slug)), text);
});

/** Settles once the verb has armed its hour on the manual `clock`: the premise of advancing it, checked each turn of the event loop. */
async function untilArmed(clock) {
  for (let turn = 0; clock.pending() === 0; turn += 1) {
    if (turn > 10_000) throw new Error('the verb never armed its hour');
    await new Promise((resolve) => setImmediate(resolve));
  }
}

// proves R-GATE-49, R-GATE-119
test('first table: no confirmation returned within the hour: the run waits until one hour from asking and no longer, then writes no setting, says no confirmation arrived, creates no App, and takes none that comes later', async (t) => {
  await t.test('a confirmation at the hour\'s last millisecond is taken', async (t) => {
    const world = gateWorld(t);
    world.run.stand.browser = null;
    const clock = world.world.host.clock;
    const running = world.run([]);
    await world.run.stand.untilOpened();
    await untilArmed(clock);
    const asked = clock.now();
    await clock.advance(asked + HOUR - 1);
    const { body } = await fetched(world.run.stand.pages[0].page);
    const form = formOf(body);
    const answered = await fetched(`${form.manifest.redirect_url}?code=late-but-in-time&state=${form.state}`);
    assert.equal(answered.status, 200, answered.body);
    const done = await running;
    assert.equal(world.run.stand.apps.length, 1, printedBy(world, done));
  });
  await t.test('the hour passing', async (t) => {
    const world = gateWorld(t, { seed: heldGate({ secrets: [] }) });
    const before = world.forge().environments;
    world.run.stand.browser = null;
    const clock = world.world.host.clock;
    const running = world.run([]);
    await world.run.stand.untilOpened();
    await untilArmed(clock);
    const { body } = await fetched(world.run.stand.pages[0].page);
    const form = formOf(body);
    await clock.advance(clock.now() + HOUR);
    assert.equal(clock.pending(), 0, 'the hour from asking passed and the run still waits');
    const done = await running;
    const text = printedBy(world, done);
    assert.notEqual(done.code, 0, text);
    assert.match(text, /no confirmation arrived/);
    wroteNothing(world, 'the hour passed');
    assert.deepEqual(world.forge().environments, before);
    await assert.rejects(fetched(`${form.manifest.redirect_url}?code=too-late&state=${form.state}`), 'the receiver still answered after the hour');
    assert.equal(conversions(world), 0, 'a request to create the App was sent');
    assert.deepEqual(world.run.stand.apps, []);
  });
});

// proves R-GATE-49, R-GATE-119, R-GATE-44
test('first table: GitHub refusing to create the App: no further request, no setting written, the status named with a recognised reason or the reason said to be withheld, non-zero', async (t) => {
  for (const [name, status, body, reason] of [['Not Found', 404, { message: 'Not Found' }, /GitHub's reason: Not Found/], ['a reason Rigger does not recognise', 422, { message: 'code fixture-code-1 is spent', documentation_url: 'https://docs.github.com' }, /withholds GitHub's reason[^\n]*secret/]]) {
    await t.test(name, async (t) => {
      const world = gateWorld(t);
      world.run.stand.github = () => ({ status: 0, timedOut: false, stderr: '', stdout: `${JSON.stringify(body)}\n${status}` });
      const done = await world.run([]);
      const text = printedBy(world, done);
      assert.notEqual(done.code, 0, text);
      wroteNothing(world, name);
      assert.equal(world.run.stand.log.at(-1), 'curl answered', 'a request followed the refusal');
      assert.match(text, new RegExp(`\\b${status}\\b`));
      assert.match(text, reason);
      assert.ok(!text.includes('fixture-code-1'), 'the output holds the confirmation\'s code');
    });
  }
});

// proves R-GATE-50, R-GATE-49, R-GATE-119
test('first table: a confirmation that does not answer this run\'s request is named as refused, creates nothing, and the run goes on waiting for its own within the same hour; where the hour then passes, gate is as the run found it', async (t) => {
  for (const ownComes of [true, false]) await t.test(ownComes ? 'its own confirmation then arrives' : 'the hour then passes', async (t) => {
    const world = gateWorld(t);
    const before = world.forge().environments;
    world.run.stand.browser = null;
    const clock = world.world.host.clock;
    const running = world.run([]);
    await world.run.stand.untilOpened();
    await untilArmed(clock);
    const asked = clock.now();
    const { body } = await fetched(world.run.stand.pages[0].page);
    const form = formOf(body);
    const refused = await fetched(`${form.manifest.redirect_url}?code=other-run&state=${'0'.repeat(64)}`);
    assert.equal(refused.status, 400);
    assert.ok(world.run.stand.said.some((line) => /refused a confirmation/.test(line) && /not this run's/.test(line)), world.run.stand.said.join('\n'));
    assert.equal(conversions(world), 0);
    assert.deepEqual(world.run.stand.converted, []);
    await clock.advance(asked + HOUR - 1);
    if (ownComes) await fetched(`${form.manifest.redirect_url}?code=own&state=${form.state}`);
    else await clock.advance(asked + HOUR);
    const done = await running;
    const text = printedBy(world, done);
    if (ownComes) {
      assertHoldsFor(world, world.run.stand.apps[0]);
      assert.deepEqual(world.run.stand.converted, ['own'], 'the conversion did not carry the accepted confirmation\'s code alone');
    } else {
      assert.notEqual(done.code, 0, text);
      wroteNothing(world, 'refused then the hour');
      assert.deepEqual(world.forge().environments, before);
    }
  });
});

// proves R-GATE-119, R-GATE-46
test('first table: the run ending after the owner confirms and before it requests the App\'s creation: no App on GitHub, gate as the run found it, and a later run asks for a new confirmation before it creates one', async (t) => {
  const world = gateWorld(t, { seed: heldGate({ secrets: [] }) });
  const before = world.forge().environments;
  const creating = world.run.stand.sides.app;
  world.run.stand.sides.app = () => ({ create: async () => { throw fault(); } });
  await assert.rejects(world.run([]), /fixture fault/);
  assert.equal(world.run.stand.codes, 1, 'the premise: the owner confirmed');
  assert.deepEqual(world.run.stand.apps, []);
  assert.equal(conversions(world), 0);
  assert.deepEqual(world.forge().environments, before);
  world.run.stand.sides.app = creating;
  const from = world.run.stand.log.length;
  const done = await world.run([]);
  assert.equal(world.run.stand.codes, 2, 'the later run asked for no new confirmation');
  assert.equal(world.run.stand.apps.length, 1, printedBy(world, done));
  // The later run names the App it created and where its owner deletes it before its first write.
  const later = { run: { stand: { log: world.run.stand.log.slice(from) } } };
  assert.ok(namedBeforeWrites(later, world.run.stand.apps[0]), later.run.stand.log.join('\n'));
});

/** A script that lets the request `matches` names through, then ends the run with a fault at the next request. */
function endingAfter(matches) {
  let ending = false;
  return (request) => {
    if (ending) throw fault();
    if (matches(request)) ending = true;
    return undefined;
  };
}

const VARIABLE_WRITES = (request) => ['POST environments/gate/variables', 'PATCH environments/gate/variables/GATE_APP_ID'].includes(spelled(request));
const KEY_WRITE = (request) => request.args[0] === 'secret';

// proves R-GATE-53, R-GATE-46, R-GATE-52, R-GATE-60, R-GATE-119
test('a run ending after each write of a credential leaves gate holding no pair naming two Apps; a later run creates another App where both did not yet name it, and keeps it where both did', async (t) => {
  const states = {
    'gate absent': {},
    'gate holding GATE_APP_ID alone': heldGate({ secrets: [] }),
    'gate holding GATE_APP_PRIVATE_KEY alone': heldGate({ variables: {} }),
    'gate holding GATE_APP_PRIVATE_KEY beside a GATE_APP_ID not decimal digits': heldGate({ variables: { GATE_APP_ID: 'my-gate-app' } }),
  };
  for (const [name, seed] of Object.entries(states)) {
    const keyFirst = seed.environments?.gate?.secrets?.length > 0;
    for (const [after, matches, both] of [['the first credential', keyFirst ? KEY_WRITE : VARIABLE_WRITES, false], ['the second credential', keyFirst ? VARIABLE_WRITES : KEY_WRITE, true]]) {
      await t.test(`${name}, ending after ${after}`, async (t) => {
        const world = gateWorld(t, { seed, script: endingAfter(matches) });
        await assert.rejects(world.run([]), /fixture fault/);
        const [app] = world.run.stand.apps;
        assert.ok(world.run.stand.said.some((line) => line.includes(String(app.id)) && line.includes(userRemovePage(app.slug))), 'the App and its delete page were not named before the run ended');
        assert.ok(!namesTwoApps(world), JSON.stringify(credentialsHeld(world)));
        const pair = credentialsHeld(world);
        assert.equal(pair.id === String(app.id) && pair.sent === app.pem, both, `the premise: both credentials name the App only after the second: ${JSON.stringify({ ...pair, sent: pair.sent === app.pem })}`);
        const later = gateWorld(t, { seed: { ...world.forge(), installations: [] } });
        later.requests.push(...world.requests.filter(({ args }) => args[0] === 'secret'));
        later.run.stand.apps.push(app);
        const done = await later.run([]);
        const text = printedBy(later, done);
        if (both) {
          assert.equal(conversions(later), 0, text);
          assert.ok(new RegExp(`\\bApp ${app.id}\\b`).test(text) && /keeps|keep/.test(text), text);
          // It keeps that App: GATE_APP_ID unchanged, no write of the secret, and its other settings held for that App.
          assert.equal(later.requests.filter(KEY_WRITE).length, world.requests.filter(KEY_WRITE).length, 'the later run wrote the secret');
          assertHoldsFor(later, app);
        } else {
          assert.equal(conversions(later), 1, text);
          assert.equal(later.run.stand.apps.length, 2);
          assert.notEqual(later.run.stand.apps[1].id, app.id);
          assertHoldsFor(later, later.run.stand.apps[1]);
        }
      });
    }
  }
});

// proves R-GATE-88, R-GATE-84, R-GATE-82, R-GATE-91, R-GATE-119
test('first table: the run\'s request to create the App unconfirmed, by a status that confirms nothing or no answer: it stops unsure, sends nothing further, lists that request with the answer it observed, names the page listing the account\'s Apps, and writes no setting', async (t) => {
  for (const [name, answer, observedAs] of [
    ['a 502', { status: 0, timedOut: false, stderr: '', stdout: 'Bad Gateway\n502' }, /answered with status 502, which confirms nothing/],
    ['no answer', { status: 28, timedOut: false, stderr: '', stdout: '\n000' }, /no answer before the run stopped waiting/],
  ]) await t.test(name, async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => answer;
    const done = await world.run([]);
    const text = printedBy(world, done);
    assert.notEqual(done.code, 0, text);
    assert.match(done.text, /^rigger setup-gate: stopped unsure: the request to create the gate App/);
    assert.match(done.text, /cannot tell what state the repository and any App[^\n]* are in/);
    assert.ok(done.text.split('\n').some((line) => /request to create the gate App/.test(line) && observedAs.test(line)), done.text);
    assert.ok(done.text.includes(USER_APPS), done.text);
    assert.equal(world.run.stand.log.at(-1), 'curl answered', 'a request followed the unconfirmed one');
    wroteNothing(world, name);
  });
});

// proves R-GATE-87, R-GATE-84, R-GATE-82, R-GATE-91, R-GATE-46, R-GATE-119
test('first table: the forge refusing the later read of GATE_APP_ID after GitHub\'s answer names the App: the run stops unsure, lists its request and writes with their answers, and has named the App and where its owner deletes it', async (t) => {
  await t.test('with no write sent before that read', async (t) => {
    let reads = 0;
    const world = gateWorld(t, { seed: heldGate({ variables: {}, secrets: [] }), script: (request) => (is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
    const done = await world.run([]);
    assert.deepEqual(writesOf(world.requests), [], 'the premise: no write before the refused read');
    assert.notEqual(done.code, 0, done.text);
    assert.match(done.text, /^rigger setup-gate: stopped unsure: [^\n]*readEnvironmentVariable[^\n]*HTTP 503/);
    assert.match(done.text, /the request to create the gate App: confirmed/);
  });
  let reads = 0;
  const world = gateWorld(t, { script: (request) => (is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
  const done = await world.run([]);
  const text = printedBy(world, done);
  const [app] = world.run.stand.apps;
  assert.notEqual(done.code, 0, text);
  assert.match(done.text, /^rigger setup-gate: stopped unsure: the forge refused a read after [^\n]*HTTP 503/);
  assert.match(done.text, /the request to create the gate App: confirmed/);
  assert.match(done.text, /the environment gate, with can_admins_bypass false and selected branches: confirmed/);
  assert.match(done.text, /cannot tell what state the repository and the App it created are in/);
  assert.ok(text.includes(String(app.id)) && text.includes(userRemovePage(app.slug)), text);
  assert.ok(!text.includes(installPage(app.slug)), text);
  assert.equal(spelled(world.requests.at(-1)), VARIABLE_READ, 'a request followed the refused read');
});

// proves R-GATE-81, R-GATE-86, R-GATE-53, R-GATE-119
test('first table: the forge refusing the write of GATE_APP_ID or GATE_APP_PRIVATE_KEY for the App the run created: no pair naming two Apps, the refused setting and the forge\'s reason named, the App said to remain and not kept by a later run, no installation page, non-zero', async (t) => {
  for (const [name, seed, refused, named, other] of [
    ['GATE_APP_ID refused, gate absent', {}, VARIABLE_WRITES, /the variable GATE_APP_ID in gate, holding \d+: refused, 403: [^\n]*Forbidden/, ['GATE_APP_PRIVATE_KEY', 'GATE_APP_ID']],
    ['GATE_APP_PRIVATE_KEY refused, gate holding it', heldGate({ variables: {} }), KEY_WRITE, /the secret GATE_APP_PRIVATE_KEY in gate: refused, 403: [^\n]*Forbidden/, ['GATE_APP_ID', 'GATE_APP_PRIVATE_KEY']],
  ]) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed, script: answering(refused, refusal(403, 'Forbidden')) });
    const done = await world.run([]);
    const text = printedBy(world, done);
    const [app] = world.run.stand.apps;
    assert.notEqual(done.code, 0, text);
    assert.ok(!namesTwoApps(world), JSON.stringify(credentialsHeld(world)));
    assert.equal(world.requests.filter((request) => VARIABLE_WRITES(request) || KEY_WRITE(request)).length, 1, 'the second credential was sent after the first was refused');
    assert.match(text, named);
    // The credential it did not send is named as not holding, with why: the refusal of the first.
    const [unsent, first] = other;
    assert.ok(done.text.split('\n').some((line) => line.includes(unsent) && /not holding/.test(line) && line.includes(first) && /refused/.test(line) && !/: refused, 403/.test(line)), `the credential it did not send is not named, with why\n${done.text}`);
    assert.match(text, /remains on GitHub/);
    assert.match(text, /later run given no App id does not keep it/);
    assert.ok(!text.includes(installPage(app.slug)), text);
  });
});

// proves R-GATE-81, R-GATE-86, R-GATE-85, R-GATE-119
test('first table: both credentials naming the created App and a later write refused: the refused setting and the forge\'s reason named, where to install the App named, the App said to remain and kept by a later run, non-zero', async (t) => {
  const world = gateWorld(t, { seed: { owner: 'Organization' }, script: answering(is('POST rulesets'), printed(422, 'Validation Failed')) });
  const done = await world.run([]);
  const text = printedBy(world, done);
  const [app] = world.run.stand.apps;
  assert.notEqual(done.code, 0, text);
  assert.equal(credentialsHeld(world).id, String(app.id));
  assert.match(text, /the ruleset "rigger gate" requiring rigger\/gate on the default branch: refused, 422: [^\n]*Validation Failed/);
  assert.ok(namesInstall(text, app.slug), text);
  assert.match(text, /remains on GitHub/);
  assert.match(text, /later run given no App id keeps it/);
});

// proves R-GATE-57, R-GATE-49, R-GATE-43
test('first table: no browser can be opened on the host: the run says so, names the address where the owner confirms and the run given an App id and key file as the other route, and goes on waiting', async (t) => {
  const world = gateWorld(t);
  world.run.stand.opener = (address, options) => openBrowser(address, { ...options, platform: 'linux' });
  const done = await world.run([]);
  const text = printedBy(world, done);
  const line = world.run.stand.said.find((each) => /could not open a browser/.test(each));
  assert.ok(line, text);
  assert.ok(line.includes(world.run.stand.pages[0].page), line);
  assert.match(line, /the run given an App id and key file/);
  assert.ok(!asksForKeyFile(text, world.root), text);
  assert.equal(world.run.stand.apps.length, 1, 'the run did not go on waiting for the confirmation');
});

/** A conversion whose answer is `body` text, `curl` exiting `exit`, as the runner hands it. */
const answeredWith = (body, status = 201, exit = 0) => () => ({ status: exit, timedOut: false, stderr: '', stdout: `${body}\n${status}` });

/** The process adapter's failure where the sink refused `event` of a call that ran, carrying its result. */
const refusedEvent = (event, { exit, stdout = '' }) => Object.assign(new Error(`the sink refused ${event}, so it went unrecorded: EIO`), {
  code: EVENT_REFUSED, result: { exit, timedOut: false, stdout: Buffer.from(stdout), stderr: Buffer.from('') }, unrecorded: [{ event, cause: new Error('EIO') }],
});

// proves R-GATE-46, R-GATE-86, R-GATE-90, R-GATE-119
test('the states ARCHITECTURE.md places and no live row names: each gives its required outcome', async (t) => {
  const createdNoSetting = (world, done, { names = [], page }) => {
    const text = printedBy(world, done);
    assert.notEqual(done.code, 0, text);
    wroteNothing(world, 'created, not whole');
    assert.match(text, /GitHub created an App/);
    // The earlier-Apps line names the Apps page before the run asks, so the page is looked for in what follows the App's creation.
    const report = text.slice(text.indexOf('GitHub created an App'));
    for (const each of names) assert.ok(report.includes(each), `${each}\n${text}`);
    assert.ok(report.includes(page), `${page}\n${text}`);
    assert.match(text, /remains on GitHub/);
    assert.match(text, /later run given no App id does not keep it/);
  };
  await t.test('the receiver cannot listen', async (t) => {
    const world = gateWorld(t);
    world.run.stand.receive = ({ form, refused }) => receiveConfirmation({ form, refused, serve: (options, handler) => {
      const server = tierServe(options, handler);
      server.listen = () => { process.nextTick(() => server.emit('error', new Error('listen EADDRINUSE: fixture'))); return server; };
      return server;
    } });
    const done = await world.run([]);
    const text = printedBy(world, done);
    assert.notEqual(done.code, 0, text);
    wroteNothing(world, 'no listener');
    assert.match(text, /could not listen on 127\.0\.0\.1: listen EADDRINUSE: fixture/);
    assert.deepEqual(world.run.stand.opened, []);
    assert.ok(!/earlier (GitHub )?Apps?\b[^\n]*may exist/i.test(text) && !/confirm/i.test(text), text);
    assert.equal(conversions(world), 0);
  });
  await t.test('the request never sent, curl not on the host', async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => { throw Object.assign(new Error('curl never started: spawn curl ENOENT'), { code: NOT_STARTED }); };
    const done = await world.run([]);
    const text = printedBy(world, done);
    assert.notEqual(done.code, 0, text);
    wroteNothing(world, 'curl absent');
    assert.match(done.text, /created no App[^\n]*never sent, as curl did not start/);
    assert.deepEqual(world.run.stand.apps, []);
  });
  await t.test('a confirmed answer not whole', async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => { const app = world.run.stand.create(); return { ...conversion(app), status: 18, stdout: `${conversion(app).stdout.slice(0, 40)}\n201` }; };
    createdNoSetting(world, await world.run([]), { page: USER_APPS });
  });
  for (const lacking of ['id', 'slug', 'owner', 'pem']) await t.test(`a whole answer lacking its ${lacking === 'pem' ? 'key' : lacking}`, async (t) => {
    const world = gateWorld(t);
    let app;
    world.run.stand.github = () => {
      app = world.run.stand.create();
      const answer = JSON.parse(conversion(app).stdout.split('\n')[0]);
      delete answer[lacking];
      return answeredWith(JSON.stringify(answer))();
    };
    const done = await world.run([]);
    const names = [lacking !== 'id' && String(app.id), lacking !== 'slug' && app.slug, lacking !== 'owner' && app.login].filter(Boolean);
    createdNoSetting(world, done, { names, page: lacking === 'slug' || lacking === 'owner' ? USER_APPS : userRemovePage(app.slug) });
  });
  await t.test('a whole answer holding a key that does not load', async (t) => {
    const world = gateWorld(t);
    let app;
    world.run.stand.github = () => { app = { ...world.run.stand.create(), pem: '-----BEGIN RSA PRIVATE KEY-----\nnot a key\n-----END RSA PRIVATE KEY-----\n' }; return conversion(app); };
    const done = await world.run([]);
    createdNoSetting(world, done, { names: [String(app.id), app.slug, app.login], page: userRemovePage(app.slug) });
  });
  for (const [name, answer, holds] of [['confirmed and whole', (app) => conversion(app).stdout, true], ['refused', () => `${JSON.stringify({ message: 'Not Found' })}\n404`, false]]) {
    await t.test(`the sink refusing call.end of the request to create the App, its answer ${name}`, async (t) => {
      const world = gateWorld(t, { seed: { owner: 'Organization' } });
      world.run.stand.github = () => { throw refusedEvent('call.end', { exit: 0, stdout: answer(holds ? world.run.stand.create() : null) }); };
      const done = await world.run([]);
      const text = printedBy(world, done);
      assert.notEqual(done.code, 0, text);
      assert.match(text, /the event sink refused to record call\.end of the request to create the gate App/);
      if (holds) assertHoldsFor(world, world.run.stand.apps[0]);
      else { wroteNothing(world, 'refused'); assert.match(text, /GitHub's reason: Not Found/); }
    });
  }
  for (const [name, exit] of [['that it opened the address', 0], ['that it could not', 1]]) {
    await t.test(`the sink refusing an event of the opener's command, the opener answering ${name}`, async (t) => {
      const world = gateWorld(t, { seed: { owner: 'Organization' } });
      world.run.stand.opener = (address, options) => openBrowser(address, { ...options, platform: 'darwin', run: async () => { throw refusedEvent('command.end', { exit }); } });
      const done = await world.run([]);
      const text = printedBy(world, done);
      assert.notEqual(done.code, 0, text);
      assert.match(text, /the event sink refused to record command\.end of the opener's command/);
      assert.equal(exit !== 0, world.run.stand.said.some((line) => /could not open a browser/.test(line)), text);
      assertHoldsFor(world, world.run.stand.apps[0]);
    });
  }
  await t.test('GitHub\'s answer naming the owner by a login differing only in case', async (t) => {
    const world = gateWorld(t, { seed: { owner: 'Organization' } });
    world.run.stand.github = () => conversion({ ...world.run.stand.create(), login: 'ACME' });
    const done = await world.run([]);
    assert.equal(done.code, 0, printedBy(world, done));
    assertHoldsFor(world, world.run.stand.apps[0]);
  });
});

/**
 * Asserts a later run on `world`, a user's repository, says earlier Apps may exist and names the page
 * listing the user's Apps before it names where the owner confirms, asks, sends a new request to
 * create the App, and names the App it created and where its owner deletes it before its first write.
 */
async function laterRunAsks(world) {
  const before = conversions(world);
  const asked = world.run.stand.opened.length;
  const start = world.run.stand.said.length;
  const from = world.run.stand.log.length;
  const done = await world.run([]);
  const said = world.run.stand.said.slice(start);
  const later = { run: { stand: { log: world.run.stand.log.slice(from) } } };
  assert.ok(namedBeforeWrites(later, world.run.stand.apps.at(-1)), `the later run did not name its App before its first write\n${later.run.stand.log.join('\n')}`);
  const telling = said.findIndex(tellsEarlier);
  const asking = said.findIndex((line) => line.includes(world.run.stand.pages.at(-1).page));
  assert.ok(telling >= 0 && asking > telling, `earlier Apps not told before asking\n${said.join('\n')}\n${done.text}`);
  assert.equal(world.run.stand.opened.length, asked + 1, 'the later run did not ask');
  assert.equal(conversions(world), before + 1, 'the later run sent no new request to create the App');
}

// proves R-GATE-119, R-GATE-101, R-GATE-102, R-GATE-103, R-GATE-104, R-GATE-105, R-GATE-46, R-GATE-53
test('second table: a run ending after its request to create the App, GitHub creating none, or creating one after or before the run stopped: gate as the run found it, and a later run says earlier Apps may exist, names the user\'s Apps page, asks and sends a new request', async (t) => {
  const rows = {
    'never: the request never reaches GitHub': () => { throw fault(); },
    'never: GitHub refuses it, the run ending before its answer arrives': () => { throw fault(); },
    'after the run has stopped': (stand) => { queueMicrotask(() => stand.create()); throw fault(); },
    'before the run has stopped': (stand) => { stand.create(); throw fault(); },
  };
  for (const [name, ending] of Object.entries(rows)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed: heldGate({ secrets: [] }) });
    const before = world.forge().environments;
    const answer = world.run.stand.github;
    world.run.stand.github = () => ending(world.run.stand);
    await assert.rejects(world.run([]), /fixture fault/);
    assert.equal(conversions(world), 1, 'the premise: the run requested the App');
    assert.deepEqual(world.forge().environments, before);
    assert.ok(!world.run.stand.apps.some(({ id }) => world.run.stand.said.some((line) => line.includes(String(id)))), 'the output named an App');
    world.run.stand.github = answer;
    await laterRunAsks(world);
    if (name.startsWith('after') || name.startsWith('before')) assert.notEqual(world.run.stand.apps.at(-1).id, world.run.stand.apps[0].id, 'the later run\'s App is not another');
  });
});

// proves R-GATE-101, R-GATE-102, R-GATE-103, R-GATE-104, R-GATE-105, R-GATE-119
test('third table: a run that asks says earlier Apps may exist and names the user\'s Apps page, whatever earlier runs left interrupted or unsure and whatever its checkout holds', async (t) => {
  const interrupt = async (world) => {
    const answer = world.run.stand.github;
    world.run.stand.github = () => { throw fault(); };
    await assert.rejects(world.run([]), /fixture fault/);
    world.run.stand.github = answer;
  };
  const unsure = async (world) => {
    const answer = world.run.stand.github;
    world.run.stand.github = () => ({ status: 0, timedOut: false, stderr: '', stdout: 'Bad Gateway\n502' });
    assert.match((await world.run([])).text, /stopped unsure/);
    world.run.stand.github = answer;
  };
  const rows = {
    'no request left interrupted, a kept fact in the checkout': { earlier: [] },
    'one request left interrupted': { earlier: [interrupt] },
    'two requests left interrupted': { earlier: [interrupt, interrupt] },
    'one unsure request': { earlier: [unsure] },
    'nothing kept in the checkout, as in a fresh clone': { earlier: [], fresh: true },
  };
  for (const [name, { earlier, fresh }] of Object.entries(rows)) await t.test(name, async (t) => {
    const world = fresh ? gateWorld(t) : await keptWorld(t, {}, [['ruleset', 99]]);
    for (const run of earlier) await run(world);
    if (fresh) assert.throws(() => statSync(streamPath(join(world.main, '.rigger'))), { code: 'ENOENT' });
    await laterRunAsks(world);
  });
});

// proves R-GATE-119, R-GATE-83, R-GATE-46, R-GATE-53, R-GATE-101
test('the run\'s order: each step "Before the run asks", "Opening the browser" and "From the answer to the first setting" give, in the stand-in\'s record and the output', async (t) => {
  const firstAt = (log, matches) => log.findIndex(matches);
  await t.test('1: the receiver, the opener and the question come after the last read "Before the run asks"', async (t) => {
    const world = gateWorld(t);
    await world.run([]);
    const { log } = world.run.stand;
    const lastRead = Math.max(...BEFORE_ASKING.map((read) => log.indexOf(`forge ${read}`)));
    assert.ok(BEFORE_ASKING.every((read) => log.includes(`forge ${read}`)), log.join('\n'));
    for (const step of [(e) => e === 'receiver started', (e) => e.startsWith('open '), (e) => e.startsWith('said ') && /confirm/.test(e)]) assert.ok(firstAt(log, step) > lastRead, log.join('\n'));
  });
  await t.test('2: a user\'s run says what R-GATE-101 has it say, naming the user\'s Apps page, before it names the confirmation address', async (t) => {
    const world = gateWorld(t);
    await world.run([]);
    const { said, pages } = world.run.stand;
    const telling = said.findIndex(tellsEarlier);
    assert.ok(telling >= 0 && telling < said.findIndex((line) => line.includes(pages[0].page)), said.join('\n'));
  });
  await t.test('3: the confirmation address is named before the opener starts', async (t) => {
    const world = gateWorld(t);
    await world.run([]);
    const { log, pages } = world.run.stand;
    const named = firstAt(log, (e) => e.startsWith('said ') && e.includes(pages[0].page));
    assert.ok(named >= 0 && named < firstAt(log, (e) => e.startsWith('open ')), log.join('\n'));
  });
  await t.test('4: no read of the forge comes between asking and the request to create the App', async (t) => {
    const world = gateWorld(t);
    await world.run([]);
    const { log, pages } = world.run.stand;
    const asked = firstAt(log, (e) => e.startsWith('said ') && e.includes(pages[0].page));
    assert.deepEqual(log.slice(asked, log.indexOf('curl conversion')).filter((e) => e.startsWith('forge ')), []);
  });
  await t.test('5: no other request comes between the request to create the App and its answer', async (t) => {
    const world = gateWorld(t);
    await world.run([]);
    const { log, overlaps } = world.run.stand;
    assert.equal(log[log.indexOf('curl conversion') + 1], 'curl answered', log.join('\n'));
    assert.deepEqual(overlaps, []);
  });
  await t.test('6: the App and where its owner deletes it are named before the first write of a setting', async (t) => {
    const world = gateWorld(t);
    await world.run([]);
    const { log, apps: [app] } = world.run.stand;
    assert.ok(log.some((e) => e.startsWith('forge ') && !/^forge (GET |graphql )/.test(e)), 'the premise: the run wrote a setting');
    assert.ok(namedBeforeWrites(world, app), log.join('\n'));
  });
  await t.test('7: the key first where gate holds GATE_APP_PRIVATE_KEY, the App id first where it does not, and the second only once the first is confirmed', async (t) => {
    for (const [seed, first] of [[heldGate({ variables: {} }), 'secret set GATE_APP_PRIVATE_KEY'], [heldGate({ secrets: [] }), 'PATCH environments/gate/variables/GATE_APP_ID'], [{}, 'POST environments/gate/variables']]) {
      const world = gateWorld(t, { seed });
      await world.run([]);
      const credentials = writesOf(world.requests).filter((each) => /GATE_APP/.test(each) || each === 'POST environments/gate/variables');
      assert.equal(credentials[0], first, credentials.join(', '));
      assert.equal(credentials.length, 2, credentials.join(', '));
      const refused = gateWorld(t, { seed, script: answering((request) => spelled(request) === first, refusal(403, 'Forbidden')) });
      await refused.run([]);
      assert.deepEqual(writesOf(refused.requests).filter((each) => /GATE_APP/.test(each) || each === 'POST environments/gate/variables'), [first], 'the second credential was sent after the first was refused');
    }
  });
});

// proves R-GATE-119, R-GATE-82, R-GATE-84, R-GATE-81
test('order rules 2 and 4: where two rows of the App table apply, a run that stops unsure does what that row gives, and any other run does what each row gives', async (t) => {
  // Rule 2, with a row creating an App: gate holding GATE_APP_ID alone ("creates an App as where gate holds neither"), and the forge refusing the later read after GitHub's answer names the App.
  await t.test('rule 2: one credential held alone, and a read refused after the answer names the App', async (t) => {
    let reads = 0;
    const world = gateWorld(t, { seed: heldGate({ secrets: [] }), script: (request) => (is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
    const done = await world.run([]);
    const text = printedBy(world, done);
    const [app] = world.run.stand.apps;
    assert.equal(world.run.stand.apps.length, 1, `the premise: the row for one credential alone created an App\n${text}`);
    assert.notEqual(done.code, 0, text);
    assert.match(done.text, /^rigger setup-gate: stopped unsure: the forge refused a read after [^\n]*HTTP 503/);
    assert.match(done.text, /cannot tell what state the repository and the App it created are in/);
    assert.match(done.text, /the request to create the gate App: confirmed/);
    assert.ok(namedBeforeWrites(world, app), text);
    assert.ok(!text.includes(installPage(app.slug)), text);
    wroteNothing(world, 'unsure over one credential alone');
    assert.equal(world.forge().environments.gate.variables.GATE_APP_ID, APP, 'GATE_APP_ID changed');
    assert.equal(spelled(world.requests.at(-1)), VARIABLE_READ, 'a request followed the refused read');
  });
  // Rule 4, with a row creating an App: gate holding GATE_APP_PRIVATE_KEY alone, and the forge refusing the write of the first credential.
  await t.test('rule 4: one credential held alone, and the first credential\'s write refused', async (t) => {
    const world = gateWorld(t, { seed: heldGate({ variables: {} }), script: answering(KEY_WRITE, refusal(403, 'Forbidden')) });
    const done = await world.run([]);
    const text = printedBy(world, done);
    const [app] = world.run.stand.apps;
    assert.equal(world.run.stand.apps.length, 1, `the premise: the row for one credential alone created an App\n${text}`);
    assert.ok(namedBeforeWrites(world, app), text);
    assert.notEqual(done.code, 0, text);
    assert.match(done.text, /the secret GATE_APP_PRIVATE_KEY in gate: refused, 403: [^\n]*Forbidden/);
    assert.ok(done.text.split('\n').some((line) => line.includes('GATE_APP_ID') && /not holding/.test(line)), done.text);
    assert.ok(!namesTwoApps(world), JSON.stringify(credentialsHeld(world)));
    assert.match(text, /later run given no App id does not keep it/);
    assert.ok(!text.includes(installPage(app.slug)), text);
  });
  // Rule 4, with two rows that create no setting between them: no browser can be opened, and GitHub creating the App under another account.
  await t.test('rule 4: no browser, and the App created under another account', async (t) => {
    const world = gateWorld(t);
    world.run.stand.opener = () => ({ opened: false, why: 'no display on this host' });
    world.run.stand.github = () => {
      const app = { ...world.run.stand.create(), login: 'someone-else' };
      world.run.stand.apps[world.run.stand.apps.length - 1] = app;
      return conversion(app);
    };
    const done = await world.run([]);
    const text = printedBy(world, done);
    const [app] = world.run.stand.apps;
    assert.match(text, /could not open a browser: no display on this host/);
    assert.ok(text.split('\n').some((line) => asksAt(line, world) && /the run given an App id and key file/.test(line)), text);
    assert.notEqual(done.code, 0, text);
    wroteNothing(world, 'no browser, another account');
    assert.ok(text.includes(String(app.id)) && text.includes(userRemovePage(app.slug)), text);
    assert.ok(done.text.includes('someone-else') && /\bacme\b/.test(done.text.replaceAll(REPO, '')), `both accounts\n${text}`);
    assert.match(text, /later run given no App id does not keep it/);
    assert.ok(!text.includes(installPage(app.slug)), text);
  });
  // The rows for a refused event, kept beside the rules: the states ARCHITECTURE.md places and no live row names.
  await t.test('a refused write, then a read refused after it', async (t) => {
    let reads = 0;
    const world = gateWorld(t, { script: (request) => (is('POST environments/gate/deployment-branch-policies')(request) ? printed(403, 'Forbidden') : is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
    const done = await world.run([]);
    assert.notEqual(done.code, 0);
    assert.match(done.text, /^rigger setup-gate: stopped unsure: the forge refused a read after [^\n]*HTTP 503/);
    assert.match(done.text, /the deployment-branch policy admitting main in gate: refused, 403/);
    assert.match(done.text, /the request to create the gate App: confirmed/);
    assert.doesNotMatch(done.text, /do not all hold/);
    assert.equal(spelled(world.requests.at(-1)), VARIABLE_READ);
  });
  await t.test('the sink refusing call.end of the confirmed request, an organization\'s run whose settings hold', async (t) => {
    const world = gateWorld(t, { seed: { owner: 'Organization' } });
    world.run.stand.github = () => { throw refusedEvent('call.end', { exit: 0, stdout: conversion(world.run.stand.create()).stdout }); };
    const done = await world.run([]);
    const text = printedBy(world, done);
    const [app] = world.run.stand.apps;
    assert.notEqual(done.code, 0, text);
    assertHoldsFor(world, app);
    assert.ok(namesInstall(text, app.slug) && saysUnchecked(text), text);
    assert.match(text, /the event sink refused to record call\.end of the request to create the gate App/);
  });
});

// proves R-GATE-40, R-GATE-41, R-GATE-42
test('the manifest on the page the receiver serves holds Commit statuses write and Metadata read and no other permission, public false, and no active webhook', async (t) => {
  const world = gateWorld(t);
  await world.run([]);
  const [held] = world.run.stand.manifests;
  assert.deepEqual(held.default_permissions, { statuses: 'write', metadata: 'read' });
  assert.equal(held.public, false);
  assert.equal(held.hook_attributes?.active, false);
  assert.deepEqual(held.default_events ?? [], []);
});

// proves R-GATE-43
test('a creating run neither asks for a key file nor names one', async (t) => {
  for (const [name, opener] of [['a browser opened', undefined], ['no browser', (address, options) => openBrowser(address, { ...options, platform: 'linux' })]]) await t.test(name, async (t) => {
    const world = gateWorld(t);
    if (opener) world.run.stand.opener = opener;
    const done = await world.run([]);
    const text = printedBy(world, done);
    assert.equal(world.run.stand.apps.length, 1, `the premise\n${text}`);
    assert.ok(!asksForKeyFile(text, world.root), text);
    for (const probe of ['Give a key file for this App', 'Supply gate.pem']) assert.ok(asksForKeyFile(`${text}\n  ${probe}`, world.root), probe);
  });
});

// The outcome "Until C7 lands" gives a run that would wait under R-GATE-108; C7 rewrites this test under D33 rule 3.
// The break: a user's creating run whose settings hold exiting 0 without seeing the installation.
test('until C7: a creating run on a user\'s repository whose settings hold names where to install the App, says it did not check whether it is installed, and exits non-zero', async (t) => {
  const world = gateWorld(t);
  const done = await world.run([]);
  const text = printedBy(world, done);
  const [app] = world.run.stand.apps;
  assertHoldsFor(world, app);
  assert.ok(namesInstall(text, app.slug) && saysUnchecked(text), text);
  assert.notEqual(done.code, 0, text);
});

// proves R-GATE-54, R-GATE-61, R-GATE-62, R-GATE-63, R-GATE-64
test('a creating run on an organization\'s repository that exits 0, followed by the App\'s installation in the stand-in, leaves doctor\'s gate line passing', async (t) => {
  const world = gateWorld(t, { seed: { owner: 'Organization' } });
  const done = await world.run([]);
  assert.equal(done.code, 0, printedBy(world, done));
  // The App's installation in the stand-in, as C3's doctor test seeds it.
  const state = JSON.parse(readFileSync(world.statePath, 'utf8'));
  state.repository.installations = [world.run.stand.apps[0].id];
  writeFileSync(world.statePath, JSON.stringify(state));
  const line = await gateCheck({ target: world.main, ask: world.send });
  assert.equal(line.ok, true, line.detail);
});

/** `value` as text a search can read: every string it holds, reached through objects, arrays and buffers, functions and cycles left out. */
function textOf(value, seen = new Set()) {
  if (typeof value === 'string') return value;
  if (Buffer.isBuffer(value)) return value.toString('utf8');
  if (value === null || typeof value !== 'object' || seen.has(value)) return '';
  seen.add(value);
  return Object.values(value).map((each) => textOf(each, seen)).join('\n');
}

// proves R-GATE-69
test('the canary key of the creation answer reaches the settings-write side\'s writeKey once, whole, and no other dependency the verb takes; a clock given apart from the host is not used', async (t) => {
  const world = gateWorld(t, { seed: { owner: 'Organization' } });
  const canary = keyFile();
  world.run.stand.github = () => conversion({ ...world.run.stand.create(), pem: canary.text });
  const handed = new Map();
  /** Records each argument `name` is handed, then hands it on. */
  const recorded = (name, call) => (...args) => {
    (handed.get(name) ?? handed.set(name, []).get(name)).push(args);
    return call(...args);
  };
  /** An object whose every method records what it is handed under `name`. */
  const methodsOf = (name, target) => new Proxy(target, { get: (held, key) => (typeof held[key] === 'function' ? recorded(`${name}.${String(key)}`, held[key].bind(held)) : held[key]) });
  const { sides } = world.run.stand;
  const host = new Proxy(world.world.host, { get: (held, key) => (key === 'clock' ? methodsOf('host.clock', held.clock) : typeof held[key] === 'function' ? recorded(`host.${String(key)}`, held[key].bind(held)) : held[key]) });
  const doubles = {
    reads: recorded('reads', (...args) => methodsOf('reads', sides.reads(...args))),
    writes: recorded('writes', (...args) => methodsOf('writes', sides.writes(...args))),
    app: recorded('app', (...args) => methodsOf('app', sides.app(...args))),
    receive: recorded('receive', sides.receive),
    open: recorded('open', sides.open),
    kept: recorded('kept', readEvents),
    say: recorded('say', sides.say),
    record: recorded('record', (work) => recording((opened) => work({ ...opened, sink: new Proxy(opened.sink, {
      get: (sink, key) => (key === 'emitter' ? recorded('sink.emitter', (...args) => methodsOf('emitter', sink.emitter(...args))) : typeof sink[key] === 'function' ? sink[key].bind(sink) : sink[key]),
    }) }))),
  };
  // A clock beside the host, outside the dependencies the verb takes: the verb times its hour by the host's alone.
  const apart = methodsOf('clock', { now: () => 0, schedule: () => 0, cancel: () => undefined });
  const done = await setupGate({ args: [], target: world.main, env: {}, pid: 700, host, ...doubles, clock: apart });
  assert.equal(done.code, 0, printedBy(world, done));
  assert.equal(world.run.stand.apps.length, 1, 'the premise: the run created the App');
  assert.deepEqual([...handed.keys()].filter((name) => name.startsWith('clock.')), [], 'the verb used a clock given apart from the host');
  const reaching = [...handed].flatMap(([name, calls]) => calls.filter((args) => canary.lines.some((line) => textOf(args).includes(line))).map(() => name));
  assert.deepEqual(reaching, ['writes.writeKey']);
  assert.deepEqual(handed.get('writes.writeKey'), [[canary.text]], 'writeKey was not handed the whole key of the answer, once');
  assert.ok(!canary.lines.some((line) => done.text.includes(line)), 'the returned output holds the key');
  for (const name of ['reads', 'writes', 'app', 'receive', 'open', 'kept', 'say', 'record', 'sink.emitter', 'emitter.emit', 'host.clock.now']) assert.ok(handed.has(name), `the premise: the ${name} double was used`);
});
