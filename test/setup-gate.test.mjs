// ABOUTME: Tests `rigger setup-gate <app-id> <key-file>` in process over the fake gh as a stand-in for
// the forge: the states R-GATE-106 tabulates, conflicts, descent, its arguments, and its writes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspect } from 'node:util';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';

// R-GATE-106 has the verb fix the names it gives what it creates, and fixes no value for either.
import { POLICY_NAME, RULESET_NAME, setupGate } from '../src/cli/setup-gate.mjs';
import { gateCheck } from '../src/cli/doctor.mjs';
import { consumerConfig } from '../src/cli/doctor.mjs';
import { PIN } from '../src/config/pin.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../src/substrate/process.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { ABSENT, headOf, pinning } from './config-pin-rows.mjs';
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

/** The real host's own clock, read before a world below puts its own on `realHost`. */
const { clock: REAL_CLOCK } = realHost;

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

/** What GitHub answered a read of an installation, as `curl` hands it on, whose fields that spike's U4 and U3 hold: a 200 naming the App, and a 404. */
const INSTALLED = (id) => ({ status: 0, timedOut: false, stderr: '', stdout: `${JSON.stringify({ id: 192_000_001, app_id: id })}\n200` });
const NOT_INSTALLED = { status: 0, timedOut: false, stderr: '', stdout: `${JSON.stringify({ message: 'Not Found', documentation_url: 'https://docs.github.com/rest/apps/apps#get-a-repository-installation-for-the-authenticated-app', status: '404' })}\n404` };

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
 * Once GitHub has issued a code, any code but the last it issued gets GitHub's 404, an answer that
 * documentation lists for that request: a code is spent or superseded once a later confirmation is
 * issued. Each App created is in `apps`. Its slug holds no account's login, so a test can look for the
 * owner apart from the App. `opener` answers the opener's call. `times` holds the time on `clock` each
 * line was said at, and `answered` each forge request the sides sent, with its standard input, the
 * exit status it was answered with, whether L0's timeout ended it, what it printed on stderr, and the time it was. Each read of the App's installation is in `installationReads`, with the
 * time it started, by the clock and by elapsed time, its timeout and the repository it asks about. `installation` answers each: by default as
 * `docs/spikes/app-owner-and-installation-read.md` measured GitHub (U3 and U4), a 200 naming the App where
 * it is installed on that repository, by its `installedOn`, and a 404 where it is not.
 *
 * An App created here starts out installed nowhere. The owner installs it with `install`: by default
 * `owner` does as the first read of its installation comes, and a test whose run makes no such read has
 * `created` do it. An answer to a read that shows the App installed has it count as installed from then
 * on, by `shown`. Naming the installation page never does. An App created in one run stays as it was in
 * a later one. An App the test seeds counts as installed unless `uninstalled` holds its id.
 */
function standIn({ send, statePath, clock }) {
  const stand = { log: [], said: [], times: [], answered: [], requested: [], apps: [], manifests: [], pages: [], codes: 0, pending: 0, overlaps: [], opened: [], waiting: [], actions: [], issued: [], converted: [] };
  Object.assign(stand, { installationReads: [], uninstalled: [], owner: () => stand.install(), created: () => {} });
  stand.install = (on = [REPO], app = stand.apps.at(-1)) => { app.installedOn = on; };
  /** Whether the App `id` is installed on the configured repository as the stand-in stands. */
  stand.installed = (id) => {
    const app = stand.apps.find((each) => each.id === id);
    return app ? app.shown === true || app.installedOn.includes(REPO) : !stand.uninstalled.includes(id);
  };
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
  const logged = (command, args, options) => counted(`forge ${spelled({ args })}`, async () => {
    const answer = await send(command, args, options);
    stand.answered.push({ args, input: options?.input, status: answer.status, timedOut: answer.timedOut, stderr: answer.stderr, at: clock.now() });
    return answer;
  });
  stand.create = () => {
    // The account whose page the form last posted to; with no form posted, the repository's owner.
    const action = stand.actions.at(-1);
    const posted = action === undefined ? null : new URL(action);
    const page = posted && `${posted.origin}${posted.pathname}`;
    const organization = page && /^https:\/\/github\.com\/organizations\/([^/]+)\/settings\/apps\/new$/.exec(page)?.[1];
    const owner = page === null ? { login: REPO.split('/')[0], type: JSON.parse(readFileSync(statePath, 'utf8')).repository.owner ?? 'User' }
      : page === 'https://github.com/settings/apps/new' ? { login: REPO.split('/')[0], type: 'User' }
        : organization ? { login: organization, type: 'Organization' } : { login: `no-account-at-${page}`, type: 'Unknown' };
    const app = { id: 5_000_001 + stand.apps.length, slug: `gate-app-${stand.apps.length + 1}`, ...owner, pem: keyFile().text, installedOn: [] };
    stand.apps.push(app);
    stand.created(app);
    return app;
  };
  stand.github = ({ code }) => (stand.issued.length > 0 && code !== stand.issued.at(-1)
    ? { status: 0, timedOut: false, stderr: '', stdout: `${JSON.stringify({ message: 'Not Found' })}\n404` }
    : conversion(stand.create()));
  stand.installation = ({ repository }) => {
    const app = stand.apps.at(-1);
    if (!app.asked) stand.owner(app);
    app.asked = true;
    return app.installedOn.includes(repository) ? INSTALLED(app.id) : NOT_INSTALLED;
  };
  /** Marks the App an answer to a read of its installation shows installed. */
  const showing = (stdout) => {
    const [, id] = /"app_id":(\d+)[^]*\n200$/.exec(String(stdout ?? '')) ?? [];
    for (const app of stand.apps) if (String(app.id) === id) app.shown = true;
  };
  const curl = async (command, args, options) => {
    const repository = /repos\/([^/]+\/[^/]+)\/installation"/.exec(options.input)?.[1];
    if (repository !== undefined) {
      const read = { at: clock.now(), elapsed: clock.elapsed(), timeout: options.timeout, repository };
      stand.installationReads.push(read);
      return counted('curl installation', async () => {
        try {
          const answer = await stand.installation(read, stand.installationReads.length);
          showing(answer.stdout);
          return answer;
        } catch (failure) {
          showing(failure.result?.stdout);
          throw failure;
        }
      });
    }
    const code = /app-manifests\/([^/]+)\/conversions/.exec(options.input)?.[1];
    if (code !== undefined) stand.converted.push(code);
    stand.requested.push({ at: clock?.now(), timeout: options.timeout });
    // The answer, or the sink's refusal of an event of the call, ends the call either way.
    try {
      return await counted(`curl ${code === undefined ? 'installation' : 'conversion'}`, () => stand.github({ command, args, options, code }));
    } finally {
      stand.log.push('curl answered');
    }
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
    say: (line) => { stand.said.push(line); stand.times.push(clock.now()); stand.log.push(`said ${line}`); },
  };
  return stand;
}

/** `world`, whose owner installs each App as GitHub creates it, for a run that makes no read of the installation. */
const installingAtOnce = (world) => {
  world.run.stand.created = (app) => world.run.stand.install([REPO], app);
  return world;
};

/** Everything a run printed: the lines it said as it went, then its last text. */
const printedBy = (world, { text }) => [...world.run.stand.said, text].join('\n');

/**
 * GitHub's refusal of a creation or a change of a ruleset holding a required check pinned to an App not
 * installed on the configured repository as the write arrives, or undefined for any other request. The
 * rule is inferred from one session, #1949's first: GitHub refused such a ruleset so, `gh: Validation
 * Failed (HTTP 422)`, 2.6 seconds after the App's creation and before its installation, and accepted one
 * from a later run, once the owner had installed the App.
 */
function uninstalledPin({ args, input }, stand) {
  if (!/^(POST rulesets|PUT rulesets\/\d+)$/.test(spelled({ args }))) return undefined;
  const pins = JSON.parse(input).rules.flatMap(({ parameters }) => (parameters?.required_status_checks ?? []).map(({ integration_id: pin }) => pin)).filter((pin) => pin !== undefined && pin !== null);
  return pins.every((pin) => stand.installed(Number(pin))) ? undefined : printed(422, 'Validation Failed');
}

// The bare clone must name this world's own source. Only copy repositories
// before they have remotes, worktrees or any state belonging to a gate run.
function gateRepositories(seeds, build = repositoryAt) {
  const sources = new Map();
  let config;
  return (root, workflow) => {
    if (!sources.has(workflow)) {
      const repo = build(join(seeds, workflow ? 'with-gate' : 'without-gate'),
        workflow ? { [WORKFLOW]: WORKFLOW_TEXT } : { README: 'No gate here.\n' });
      gitIn(repo, 'branch', '-M', 'main');
      sources.set(workflow, repo);
    }
    config ??= build(join(seeds, 'main'), { 'rigger.config.mjs': `export default ${JSON.stringify(minimalConfig())};\n` });
    const source = join(root, 'source');
    const main = join(root, 'main');
    const options = { recursive: true, verbatimSymlinks: true, force: false, errorOnExist: true };
    cpSync(sources.get(workflow), source, options);
    cpSync(config, main, options);
    return { main, origin: bareCloneInto(source, join(root, 'origin.git')) };
  };
}

const prepareGate = gateRepositories(temporaryDirectory('rigger-gate-seeds-'));

test('gate repositories build each shape once and isolate every checkout and origin', (t) => {
  const root = temporaryDirectory('rigger-gate-copies-', { context: t });
  const builds = [];
  const prepare = gateRepositories(join(root, 'seeds'), (path, files) => {
    builds.push(Object.keys(files));
    return repositoryAt(path, files);
  });
  const checkout = (name, workflow) => {
    const dir = join(root, name);
    const { main, origin } = prepare(dir, workflow);
    assert.equal(main, join(dir, 'main'));
    assert.equal(origin, join(dir, 'origin.git'));
    return [join(dir, 'source'), main, origin];
  };
  const first = checkout('first', true);
  const other = checkout('other', true);
  const changed = [];
  for (const [index, dir] of first.entries()) {
    const git = index === 2 ? dir : join(dir, '.git');
    const head = headOf(dir);
    for (const path of [join(git, 'config'), join(git, 'objects', head.slice(0, 2), head.slice(2))]) {
      assert.equal(statSync(path).nlink, 1, path);
    }
    if (index !== 2) {
      const file = join(dir, index === 0 ? WORKFLOW : 'rigger.config.mjs');
      assert.equal(statSync(file).nlink, 1);
      writeFileSync(file, 'private change');
    }
    gitIn(dir, 'config', '--local', 'fixture.private', 'yes');
    gitIn(dir, 'branch', 'private-copy');
    const object = join(root, 'private-' + index);
    writeFileSync(object, randomUUID());
    changed.push(gitIn(dir, 'hash-object', '-w', object).trim());
  }
  for (const [present, [source, main, origin]] of [
    [true, other], [true, checkout('later', true)],
    [false, checkout('missing', false)], [false, checkout('missing-again', false)],
  ]) {
    const path = present ? WORKFLOW : 'README';
    const content = present ? WORKFLOW_TEXT : 'No gate here.\n';
    assert.equal(readFileSync(join(source, path), 'utf8'), content);
    assert.equal(gitIn(origin, 'show', 'main:' + path), content);
    assert.equal(gitIn(origin, 'ls-tree', '--name-only', 'main', WORKFLOW).trim(), present ? WORKFLOW : '');
    assert.equal(readFileSync(join(main, 'rigger.config.mjs'), 'utf8'), `export default ${JSON.stringify(minimalConfig())};\n`);
    for (const [index, dir] of [source, main, origin].entries()) {
      assert.doesNotMatch(gitIn(dir, 'config', '--local', '--list'), /fixture\.private=/);
      assert.doesNotMatch(gitIn(dir, 'branch', '--list'), /private-copy/);
      const objects = gitIn(dir, 'cat-file', '--batch-all-objects', '--batch-check=%(objectname)').trim().split('\n');
      assert.ok(objects.includes(headOf(dir)));
      assert.ok(!objects.includes(changed[index]));
    }
  }
  assert.deepEqual(builds.flat().sort(), [WORKFLOW, 'README', 'rigger.config.mjs'].sort());
});

/**
 * A repository and a stand-in forge for one `rigger setup-gate` run or more: the fake gh's state,
 * seeded with `seed` over a repository whose default branch is `main` and holds the gate workflow
 * unless `workflow` is false, and a `send` that records each request with its standard input in
 * order, hands it to the fake gh in process, and answers instead with what `script` returns for it,
 * or else with `uninstalledPin`'s refusal of it.
 * L1's descent reads a controlled process table where process 700 descends from nothing, and git is
 * the real one, under a manual clock.
 */
function gateWorld(t, { seed = {}, workflow = true, script = () => undefined } = {}) {
  const root = realpathSync.native(temporaryDirectory('rigger-setup-gate-', { context: t }));
  const { main, origin } = prepareGate(root, workflow);
  const statePath = join(root, 'forge.json');
  writeFileSync(statePath, JSON.stringify({ repo: REPO, project: minimalConfig().board.project, model: {}, origin, writes: [], sent: [] }));
  seedRepositoryAt(statePath, { environments: {}, rulesets: [], policies: [], rules: {}, ...seed });
  const key = keyFile();
  const keyPath = join(root, 'gate-app.pem');
  writeFileSync(keyPath, key.text);

  // The time of day, which `clock.set` moves apart from the elapsed time the clock's timers run on.
  const clock = manualClock(0);
  const elapsed = clock.now;
  let apart = 0;
  Object.assign(clock, { elapsed: () => elapsed(), now: () => elapsed() + apart, set: (by) => { apart += by; } });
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
      const scripted = await script(request, world) ?? uninstalledPin(request, stand);
      if (scripted !== undefined) return { timeout: 60_000, ...scripted };
      return { timedOut: false, timeout: 60_000, ...(await answerFakeGh(statePath, args, { input: () => options.input ?? '', now: () => '2026-12-21T00:00:00Z' })) };
    } finally {
      pending -= 1;
    }
  };
  const forge = () => JSON.parse(readFileSync(statePath, 'utf8')).repository;
  const stand = standIn({ send, statePath, clock });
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

/** Whether an entry of the stand-in's log is a request: to the forge, or to GitHub. */
const REQUEST = (entry) => /^(forge|curl) /.test(entry) && entry !== 'curl answered';

/**
 * Asserts the `nth` time the stand-in on `world` received `request`, spelled as its log spells it, is the
 * last request of any kind it received, an identical one included: as the run returned, and once another
 * hour has passed. The test's own script says which that is: the one it refused, left unanswered or ended.
 */
async function sendsNothingAfter(world, request, nth = 1) {
  const { log } = world.run.stand;
  const ended = log.flatMap((entry, at) => (entry === request ? [at] : []))[nth - 1];
  assert.ok(ended !== undefined, `the premise: the run sent ${request} ${nth} time(s)`);
  const later = () => log.slice(ended + 1).filter(REQUEST);
  assert.deepEqual(later(), [], 'a request followed the one that ended the run');
  const { clock } = world.world.host;
  await clock.advance(clock.elapsed() + HOUR);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(later(), [], 'a request followed the return of the run');
}

/** Asserts the one request of any kind after the `nth` read of the installation on `world` is the creation of the ruleset, as `sendsNothingAfter` reads it. */
async function sendsOnlyRulesetAfter(world, nth) {
  const { log } = world.run.stand;
  const read = log.flatMap((entry, at) => (entry === 'curl installation' ? [at] : []))[nth - 1];
  assert.ok(read !== undefined, `the premise: the run read the installation ${nth} time(s)`);
  assert.deepEqual(log.slice(read + 1).filter(REQUEST), ['forge POST rulesets']);
  await sendsNothingAfter(world, 'forge POST rulesets');
}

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
      await sendsNothingAfter(world, 'forge GET environments/gate/variables/GATE_APP_ID');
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
      await sendsNothingAfter(world, 'forge POST environments/gate/variables');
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
  await sendsNothingAfter(world, 'forge PUT environments/gate');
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
    await sendsNothingAfter(world, 'forge GET environments/gate/variables/GATE_APP_ID');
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
  await sendsNothingAfter(world, 'forge POST actions/policies');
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

// proves R-GATE-60, R-GATE-52, R-GATE-58, R-GATE-59, R-GATE-127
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

// proves R-GATE-60, R-GATE-127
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
  await sendsNothingAfter(world, `forge ${VARIABLE_READ}`, 2);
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

// proves R-GATE-127, R-GATE-131
test('first table: gate holding neither credential, one of them alone, or GATE_APP_ID not as decimal digits: the run asks, creates an App as where gate holds neither, and makes its settings hold for it', async (t) => {
  for (const [name, seed] of Object.entries(WOULD_ASK)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const done = await world.run([]);
    // A user's repository, and the App installed there, so the fourth table's first row: the installation seen, and exit 0.
    holds('first table: gate holding one credential alone, or GATE_APP_ID not as decimal digits', seenOf(world, done));
    assert.doesNotMatch(done.text, ROUTE);
  });
});

/** Each forge request "Before the run asks" names, as the stand-in spells it, for a public repository whose default branch is `main`. */
const BEFORE_ASKING = [
  'graphql visibility', `GET environments/gate/variables/GATE_APP_ID`, 'GET environments/gate/secrets/GATE_APP_PRIVATE_KEY',
  'graphql defaultBranchRef', 'graphql object',
  'GET rulesets?includes_parents=false&per_page=100&page=1', 'GET rules/branches/main?per_page=100&page=1', 'GET branches/main/protection', 'GET actions/policies?per_page=100&page=1',
  'GET environments/gate',
];

// proves R-GATE-127, R-GATE-60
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

// proves R-GATE-127, R-GATE-23, R-GATE-29, R-GATE-71, R-GATE-76, R-GATE-79, R-GATE-80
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

// proves R-GATE-127, R-GATE-76
test('order rule 1: a run given no App id that R-GATE-76 covers, whose workflow is not on the default branch, gets the descent refusal alone', async (t) => {
  const world = gateWorld(t, { workflow: false });
  const { text, code } = await world.run([], { env: { RIGGER_DISPATCH: `d-${randomUUID()}` } });
  assert.notEqual(code, 0);
  assert.equal(text, 'rigger setup-gate: refuses, because its process descends from a dispatch (by its mark), so it wrote no setting');
  assert.deepEqual(world.requests, [], 'a request reached the forge');
});

// proves R-GATE-127, R-GATE-29
test('order rule 3: gate absent beside a ruleset conflict: the run writes no setting, names the conflict, and does not name the route', async (t) => {
  const world = gateWorld(t, { seed: rulesetSeed(21, { checks: [check(OTHER_APP)] }) });
  const { text, code } = await world.run([]);
  assert.notEqual(code, 0);
  wroteNothing(world, 'gate absent and a conflict');
  assert.match(text, /the ruleset "ruleset 21" \(21\) requires rigger\/gate pinned to integration 777/);
  assert.doesNotMatch(text, ROUTE);
});

// proves R-GATE-127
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

// proves R-GATE-127, R-GATE-81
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

/** The repository the live config of a pinned checkout names, which no run there may reach. */
const LIVE_REPO = 'live/elsewhere';

/** Gives the world's checkout a pin naming `commit`, beside a live config naming `LIVE_REPO`. */
function pinTo(world, commit) {
  writeFileSync(join(world.main, 'rigger.config.mjs'), `export default ${JSON.stringify({ ...minimalConfig(), repo: LIVE_REPO })};\n`);
  writeFileSync(join(world.main, PIN), pinning(commit));
}

/** The repository a request's arguments name: in a path, in a GraphQL query's own argument, or after `--repo`. */
function repositoryNamed({ args }) {
  if (args[0] !== 'api') return args[args.indexOf('--repo') + 1];
  const [, owner, name] = (args[1] === 'graphql' ? /repository\(owner: "([^"]+)", name: "([^"]+)"\)/.exec(args[3]) : /^repos\/([^/]+)\/([^/?]+)/.exec(args[1])) ?? [];
  return `${owner}/${name}`;
}

// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test('a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate\'s settings on the repository the pinned config names, and every request names it', async (t) => {
  const world = gateWorld(t);
  pinTo(world, headOf(world.main));

  const { text, code } = await world.run();

  assert.equal(code, 0, text);
  assertHolds(world);
  assert.deepEqual([...new Set(world.requests.map(repositoryNamed))], [REPO]);
});

// proves R-CONFIG-6
test('a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config\'s reader gives', async (t) => {
  const world = gateWorld(t);
  pinTo(world, ABSENT);
  const { problem } = await consumerConfig(world.main, { emitter: { emit() {} } });
  assert.ok(problem.includes(ABSENT), problem);

  const { text, code } = await world.run();

  assert.notEqual(code, 0, text);
  assert.ok(text.includes(problem), text);
  assert.deepEqual(world.requests, []);
});

/** The page where the owner installs the App `slug`, and where a user deletes it, as `ARCHITECTURE.md`'s "The pages the run names" gives them. */
const installPage = (slug) => `https://github.com/apps/${slug}/installations/new`;
const userRemovePage = (slug) => `https://github.com/settings/apps/${slug}/advanced`;
const USER_APPS = 'https://github.com/settings/apps';

/** The page an organization's form posts to, as `ARCHITECTURE.md`'s "What the browser asks GitHub for" gives it. */
const ORG_FORM = 'https://github.com/organizations/acme/settings/apps/new';

/** The page where the owner of `app` deletes it, for a user or an organization, as "The pages the run names" gives them. */
const removePage = (app) => (app.type === 'Organization' ? `https://github.com/organizations/${app.login}/settings/apps/${app.slug}/advanced` : userRemovePage(app.slug));

/**
 * Whether `text` names the page `url` itself, as a whole address: begun at the start of a line, after a
 * space or a parenthesis, and ended at the end of a line, a space, or one of `.`, `,`, `;`, `)` or `:` that
 * a space or the end of a line follows. A longer
 * address holding `url`, such as `…/new` beneath it, `…/confirmed` beside the form page, or one with a
 * query or a fragment, is another destination.
 */
const namesPage = (text, url) => new RegExp(`(?<![^\\s(])${url.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?=$|\\s|[.,;):](?:\\s|$))`, 'm').test(text);

/** Whether `text` names where to install the App `slug` and tells the owner to install it on the configured repository alone, on one line (R-GATE-85). */
const namesInstall = (text, slug) => text.split('\n').some((line) => namesPage(line, installPage(slug)) && line.includes(`${REPO} alone`));

/** The address a form posts to, less its query: where the browser asks GitHub for the App. */
const postedTo = (action) => `${new URL(action).origin}${new URL(action).pathname}`;

/** Whether `text` says the run did not check whether the App is installed (R-GATE-118), and claims no installation. */
const saysUnchecked = (text) => /did not check whether the App is installed/.test(text) && !/\bsaw the App installed\b/.test(text);

/** The lines of `text` saying what a wait saw. */
const sightOf = (text) => text.split('\n').filter((line) => /\bsaw\b/.test(line));

/** Whether `text` says, once, that the run saw `app` installed on the configured repository, and claims nothing of any other (R-GATE-115). */
const saysSaw = (text, app) => sightOf(text).length === 1 && new RegExp(`\\bsaw the App ${app.slug} installed on ${REPO}(?![\\w/-])`).test(text) && !/\b(alone|only|other|another|no installation)\b/.test(sightOf(text)[0]);

/** The phrase each instruction to install the App ends in: a condition, which claims nothing of the App. */
const AGAIN = 'if it is not installed there, then run rigger setup-gate again in this checkout';

/** `text` with that phrase, whole, taken from the end of each line that tells the owner to install the App at its page, and nothing else taken. */
const lessCondition = (text) => text.split('\n').map((line) => (/^\s*install the App \S+ on \S+ alone, at \S+, /.test(line) && line.endsWith(`, ${AGAIN}`) ? line.slice(0, -`, ${AGAIN}`.length) : line)).join('\n');

/** Whether `text` says, once, that the run saw no installation, and nowhere why (R-GATE-116). */
const saysNone = (text) => sightOf(text).length === 1 && /\bsaw no installation\b/.test(sightOf(text)[0]) && !/\b(because|since|owner|may|might|perhaps|uninstalled)\b/.test(sightOf(text)[0]) && !/\b(not|never) (been )?install/.test(lessCondition(text));

/** The records of the stand-in a run adds to, each read from a mark onward. */
const MARKED = ['said', 'times', 'log', 'opened', 'pages', 'converted', 'issued', 'apps', 'actions', 'requested', 'answered'];

/** Where each record of `world` stands now, so a later run's own entries can be read apart. */
const mark = (world) => ({ ...Object.fromEntries(MARKED.map((name) => [name, world.run.stand[name].length])), requests: world.requests.length });

/**
 * What the facts of a scenario read of the run in `world` since the mark `from`: `seen`, each of the
 * stand-in's records from there and the forge requests; `text`, every line it printed; `report`, its
 * last text; `app`, the App GitHub created for it; `left`, the environments the forge holds as it is
 * read; and whatever `given` adds, such as `before`, what they held before the run, or `later`, a
 * later run read the same way.
 */
function seenOf(world, done, { from = {}, ...given } = {}) {
  const seen = { ...Object.fromEntries(MARKED.map((name) => [name, world.run.stand[name].slice(from[name] ?? 0)])), requests: world.requests.slice(from.requests ?? 0) };
  return { world, done, seen, text: [...seen.said, done?.text ?? ''].join('\n'), report: done?.text ?? '', app: seen.apps.at(-1), left: world.forge().environments, ...given };
}

/** The line of `c`'s run that asks the owner to confirm at its own receiver's page, apart from a line saying no browser opened. */
const questionOf = (c) => c.seen.said.findIndex((line) => c.seen.pages.length > 0 && namesPage(line, c.seen.pages.at(-1).page) && asksToConfirm(line) && !/could not open a browser/.test(line));

/** The line telling the owner of earlier Apps (R-GATE-101), and its clause saying what one is: the clause that says GitHub created them. */
const earlierLine = (c) => c.seen.said.find((line) => /earlier (GitHub )?Apps?\b[^\n]*\bmay exist/i.test(line)) ?? '';
const definition = (c) => earlierLine(c).split(/[.:;]\s/).find((clause) => /\bcreated\b/i.test(clause)) ?? '';

/** The line of the report saying GitHub created an App whose answer was not whole or lacked a field. */
const createdLine = (c) => c.report.split('\n').find((line) => /GitHub created an App/.test(line)) ?? '';

/** The line saying no browser opened. */
const noBrowserLine = (c) => c.seen.said.find((line) => /could not open a browser/.test(line)) ?? '';

/**
 * The answer R-GATE-84 names, as R-GATE-106 sorts it, that the stand-in gave a write it recorded in
 * `answered`: exit 0 confirms it; an HTTP status gh printed refuses it where it is a 4xx and confirms
 * nothing otherwise; a call L0's timeout ended has no answer. Read from what the stand-in answered, in
 * the shapes `printed`, `secretRefused` and `TIMED_OUT` above give, never from the run's output.
 */
function answerGiven({ status, timedOut, stderr = '' }) {
  if (status === 0 && !timedOut) return 'confirmed';
  if (timedOut) return 'no answer';
  const http = /\(HTTP (\d{3})\)|HTTP (\d{3}):/.exec(stderr);
  assert.ok(http, `the premise: the stand-in's answer names an HTTP status: ${stderr}`);
  const code = Number(http[1] ?? http[2]);
  return code >= 400 && code < 500 ? `refused ${code}` : `status ${code}`;
}

/** The answer a list line shows, in the form `answerGiven` gives, or undefined where the line shows none. */
function answerShown(line) {
  const shown = /: (?:(confirmed)|refused, (\d{3})\b.*|answered with status (\d{3}), which confirms nothing|(no answer) before the run stopped waiting)$/.exec(line);
  if (!shown) return undefined;
  const [, confirmed, refused, status, none] = shown;
  return { at: shown.index, answer: confirmed ? 'confirmed' : refused ? `refused ${refused}` : status ? `status ${status}` : none };
}

/**
 * Each setting write the stand-in received, as `setting: operation` (the setting alone for the
 * environment, the variable and the secret), from its method, path and JSON body, the variable named
 * by the body's `name`. A removal names the policy `before`, what `gate` held before the run, held
 * under the id its path names.
 */
function settingWritten(request, before) {
  const write = spelled(request);
  const removed = /^DELETE environments\/gate\/deployment-branch-policies\/(\d+)$/.exec(write);
  const changed = /^PUT (rulesets|actions\/policies)\/(\d+)$/.exec(write);
  if (write === 'PUT environments/gate') return 'environment gate';
  if (write === 'POST environments/gate/deployment-branch-policies') {
    const { name, type } = JSON.parse(request.input);
    assert.equal(type, 'branch', `the premise: an addition of a branch's policy: ${request.input}`);
    return `deployment-branch policy for the branch ${name}: addition`;
  }
  if (removed) {
    const policy = (before?.gate?.branch_policies ?? []).find(({ id }) => String(id) === removed[1]);
    assert.ok(policy, `the premise: the removal names a policy gate held before the run: ${write}`);
    return `deployment-branch policy for the ${policy.type} ${policy.name}: removal`;
  }
  if (write === 'POST environments/gate/variables' || write === 'PATCH environments/gate/variables/GATE_APP_ID') {
    // The variable named by the body's `name`, as the forge reads it, and not by the path or this oracle.
    const { name, value } = JSON.parse(request.input);
    return `variable ${name} holding ${value}`;
  }
  if (write === 'secret set GATE_APP_PRIVATE_KEY') return 'secret GATE_APP_PRIVATE_KEY';
  if (write === 'POST rulesets') return 'ruleset: creation';
  if (write === 'POST actions/policies') return 'event policy: creation';
  if (changed) return `${changed[1] === 'rulesets' ? 'ruleset' : 'event policy'} ${changed[2]}: change`;
  assert.fail(`the premise: a setting write this oracle reads: ${write}`);
}

/**
 * The setting write `what`, a line of the run's output less its indent and its answer, names, in the
 * form `settingWritten` gives, or undefined where it is not one of these shapes, whole. Each shape is
 * one the verb prints, its setting named in full, environment included, and its operation read from
 * the words that state it: a removal's "the removal of", an addition's "admitting", a change's id.
 * The description after the environment's name, and a removal's word before `gate`, may read
 * otherwise; any other line, a policy line naming no operation among them, is undefined.
 */
function settingNamed(what) {
  const forms = [
    [/^the environment gate(?:, [^:]+)?$/, () => 'environment gate'],
    [/^the deployment-branch policy admitting (\S+) in gate$/, ([name]) => `deployment-branch policy for the branch ${name}: addition`],
    [/^the removal of the deployment-branch policy for the (branch|tag) (\S+) (?:from|in) gate$/, ([type, name]) => `deployment-branch policy for the ${type} ${name}: removal`],
    [/^the variable (GATE_APP_ID) in gate, holding (\d+)$/, ([name, value]) => `variable ${name} holding ${value}`],
    [/^the secret GATE_APP_PRIVATE_KEY in gate$/, () => 'secret GATE_APP_PRIVATE_KEY'],
    [new RegExp(`^the ruleset "${RULESET_NAME}" requiring rigger/gate on the default branch$`), () => 'ruleset: creation'],
    [/^the ruleset "[^"]*" \((\d+)\), active and requiring rigger\/gate pinned to \d+$/, ([id]) => `ruleset ${id}: change`],
    [new RegExp(`^the Actions event policy "${POLICY_NAME}"$`), () => 'event policy: creation'],
    [/^the Actions event policy "[^"]*" \((\d+)\)$/, ([id]) => `event policy ${id}: change`],
  ];
  for (const [form, named] of forms) {
    const match = form.exec(what);
    if (match) return named(match.slice(1));
  }
  return undefined;
}

/** The shape of the line listing the request to create the App, less its indent: the request, then the answer it observed. */
const CREATE_REQUEST = /^the request to create the gate App: (.+)$/;

/**
 * The lines, less their indent, that an unsure stop's report holds beside its list and that name no
 * write: what it cannot tell, the list's header, where GitHub lists the account's Apps, an event the
 * sink refused, and a created ruleset or policy whose fact could not be kept.
 */
const NAMES_NO_WRITE = [
  /^it cannot tell what state the repository (is|and the App it created are|and any App the request created are) in$/,
  /^the (writes|requests) it sent, with the answer it observed:$/,
  /^GitHub lists the Apps of \S+ at \S+, where you find and delete any App the request created$/,
  /^the event sink refused to record (an event|[\w.]+(, [\w.]+)*) of (the request to create the gate App|the read \w+)$/,
  /^the (ruleset|policy)( \d+)? it created could not be kept as written by rigger setup-gate, so a later run cannot show rigger setup-gate wrote it$/,
];

/** Whether the stand-in's record `answered` is of a setting write it left unconfirmed: answered with a status not a 2xx or 4xx, or not at all. */
const leftUnconfirmed = (answered) => writesOf([answered]).length > 0 && /^(status|no answer)/.test(answerGiven(answered));

/** What `gate` holds, as the stand-in holds it. */
const gateOf = (c) => c.world.forge().environments.gate ?? {};

/**
 * Each fact a scenario's row requires, one checker to a fact. Each reads the run's own output and the
 * stand-in's record of its requests and settings, never how many fixtures a test made. A fact named
 * `later: …` is that fact of `c.later`, a later run.
 */
const FACT = {
  'exits 0': (c) => assert.equal(c.done.code, 0, c.text),
  'exits non-zero': (c) => assert.notEqual(c.done.code, 0, c.text),

  // Asking, and the request to create the App.
  'asks once, at its own receiver\'s address': (c) => {
    assert.ok(c.seen.pages.length > 0, 'the premise: a receiver listened');
    assert.ok(questionOf(c) >= 0, c.text);
    assert.equal(c.seen.said.filter((line) => line.includes(c.seen.pages.at(-1).page) && asksToConfirm(line) && !/could not open a browser/.test(line)).length, 1, c.text);
    assert.ok(namesPage(c.seen.said[questionOf(c)], c.seen.pages.at(-1).page), c.text);
  },
  'opens the browser at that address': (c) => assert.deepEqual(c.seen.opened, [c.seen.pages.at(-1).page]),
  'asks before it requests the App': (c) => {
    const asked = c.seen.log.findIndex((entry) => entry === `said ${c.seen.said[questionOf(c)]}`);
    assert.ok(asked >= 0 && asked < c.seen.log.indexOf('curl conversion'), c.seen.log.join('\n'));
  },
  'asks nothing': (c) => { assert.deepEqual(c.seen.opened, []); assert.ok(!/confirm/i.test(c.text), c.text); },
  'says nothing of earlier Apps': (c) => assert.ok(!/earlier (GitHub )?Apps?\b[^\n]*may exist/i.test(c.text), c.text),
  'posts the form to the owner\'s page': (c) => assert.deepEqual(c.seen.actions.map(postedTo), [c.page], 'the form did not post to the owner\'s page'),
  'requests the App with the code just issued': (c) => {
    assert.ok(c.seen.issued.length > 0, 'the premise: GitHub issued a code');
    assert.deepEqual(c.seen.converted, [c.seen.issued.at(-1)], 'the conversion did not carry the code this run received');
  },
  'requests the App with its own confirmation\'s code alone': (c) => assert.deepEqual(c.seen.converted, [c.own]),
  // "Each call's deadline": the request ends at the earlier of 60 s and the end of the hour from asking.
  'bounds its request to create the App by the end of the hour from asking': (c) => {
    assert.equal(c.seen.requested.length, 1, 'the premise: one request to create the App');
    const [{ at, timeout }] = c.seen.requested;
    assert.equal(timeout, Math.min(60_000, c.asked + HOUR - at), `sent at ${at - c.asked} ms after asking, with ${timeout} ms`);
  },
  'sends no request to create the App': (c) => assert.deepEqual(c.seen.converted, []),
  'creates no App': (c) => assert.deepEqual(c.seen.apps, []),
  // A request of any kind, to the forge or to GitHub, after the decisive answer: another of the same kind included.
  'sends nothing after GitHub\'s answer': (c) => {
    const answered = c.seen.log.indexOf('curl answered');
    assert.ok(answered >= 0, 'the premise: GitHub answered the request to create the App');
    assert.deepEqual(c.seen.log.slice(answered + 1).filter(REQUEST), [], 'a request followed GitHub\'s answer');
  },
  'sends nothing after the refused read': (c) => {
    // The forge's requests, each beside its answer: the read refused is the first of GATE_APP_ID after GitHub's answer the forge did not answer with exit 0.
    const forge = c.seen.log.flatMap((entry, at) => (entry.startsWith('forge ') ? [at] : []));
    assert.equal(forge.length, c.seen.answered.length, 'the premise: each request to the forge answered in turn');
    const answered = c.seen.log.indexOf('curl answered');
    const refused = forge.find((at, k) => at > answered && spelled(c.seen.answered[k]) === VARIABLE_READ && c.seen.answered[k].status !== 0);
    assert.ok(answered >= 0 && refused !== undefined, 'the premise: the forge refused a read of GATE_APP_ID after GitHub\'s answer');
    assert.deepEqual(c.seen.log.slice(refused + 1).filter(REQUEST), [], 'a request followed the refused read');
  },

  // What the hour holds.
  'waits until one hour from asking': (c) => assert.ok(c.waited.lastMs > 0, 'the run stopped waiting before one hour from asking'),
  'waits no longer than one hour from asking': (c) => assert.equal(c.waited.hour, 0, 'the hour from asking passed and the run still waits'),
  'says no confirmation arrived': (c) => assert.match(c.report, /no confirmation arrived/),
  'answers no confirmation after the hour': (c) => assert.equal(c.late, 'refused', 'the receiver still answered after the hour'),
  'names a confirmation not this run\'s as refused': (c) => assert.ok(c.seen.said.some((line) => /refused a confirmation/.test(line) && /not this run's/.test(line)), c.text),
  'sends no request from that confirmation': (c) => assert.deepEqual(c.convertedAtRefusal, []),

  // Its settings, each apart: R-GATE-106 through R-GATE-65, for the App `c.app`.
  'holds gate, admins not bypassing it, admitting selected branches': (c) => assert.deepEqual({ can_admins_bypass: gateOf(c).can_admins_bypass, deployment_branch_policy: gateOf(c).deployment_branch_policy }, HELD_ENVIRONMENT),
  'holds gate\'s one deployment-branch policy, for main': (c) => assert.deepEqual((gateOf(c).branch_policies ?? []).map(({ name, type }) => ({ name, type })), [{ name: 'main', type: 'branch' }]),
  'holds GATE_APP_ID as the App\'s id': (c) => assert.deepEqual(gateOf(c).variables, { GATE_APP_ID: String(c.app.id) }),
  'holds GATE_APP_PRIVATE_KEY as the key GitHub\'s answer carried': (c) => {
    assert.deepEqual(gateOf(c).secrets, ['GATE_APP_PRIVATE_KEY']);
    assert.equal(c.world.requests.filter(({ args }) => args[0] === 'secret').at(-1)?.input, c.app.pem, 'GATE_APP_PRIVATE_KEY was not sent the key GitHub\'s answer carried');
  },
  'holds one own ruleset, active on the default branch, requiring the gate pinned to the App': (c) => {
    const own = c.world.forge().rulesets.filter(({ source_type: source }) => source === 'Repository');
    assert.deepEqual(own.map(({ name, enforcement, conditions, rules }) => ({ name, enforcement, branches: conditions.ref_name, checks: rules.flatMap((rule) => rule.parameters?.required_status_checks ?? []) })),
      [{ name: RULESET_NAME, enforcement: 'active', branches: { include: ['~DEFAULT_BRANCH'], exclude: [] }, checks: [{ context: 'rigger/gate', integration_id: c.app.id }] }]);
  },
  'holds the event policy, active, covering the workflow and allowing the gate\'s events': (c) => {
    const policies = (c.world.forge().policies ?? []).filter(({ name }) => name === POLICY_NAME);
    assert.deepEqual(policies.map(({ enforcement, conditions, rules }) => ({ enforcement, paths: conditions.workflow_path, rules: rules.map(({ type, parameters }) => ({ type, events: sameEvents(parameters.allowed_events) })) })),
      [{ enforcement: 'active', paths: { include: [WORKFLOW], exclude: [] }, rules: [{ type: 'restrict_action_events', events: true }] }]);
  },
  'writes no setting': (c) => assert.deepEqual(writesOf(c.seen.requests), [], 'a write was sent'),
  'leaves gate as it found it': (c) => assert.deepEqual(c.left, c.before),
  'leaves gate holding no pair naming two Apps': (c) => assert.ok(!namesTwoApps(c.world), JSON.stringify(credentialsHeld(c.world))),
  'writes no GATE_APP_PRIVATE_KEY': (c) => assert.deepEqual(c.seen.requests.filter(KEY_WRITE), [], 'the run wrote the secret'),
  'sends no second credential after the first is refused': (c) => assert.equal(c.seen.requests.filter((request) => VARIABLE_WRITES(request) || KEY_WRITE(request)).length, 1, 'the second credential was sent after the first was refused'),

  // The App, its owner and its installation.
  'names the App, by its id and slug': (c) => assert.ok(c.text.includes(String(c.app.id)) && c.text.includes(c.app.slug), c.text),
  'names where its owner deletes the App': (c) => assert.ok(namesPage(c.text, removePage(c.app)), c.text),
  'names the App and where its owner deletes it before its first write': (c) => assert.ok(namedBeforeWrites({ run: { stand: { log: c.seen.log } } }, c.app), c.seen.log.join('\n')),
  'names the App it keeps': (c) => assert.ok(new RegExp(`\\bApp ${c.app.id}\\b`).test(c.text) && /keeps|keep/.test(c.text), c.text),
  'names both accounts': (c) => assert.ok(c.report.includes(c.app.login) && /\bacme\b/.test(c.report.replaceAll(REPO, '')), `both accounts\n${c.text}`),
  'names where to install the App on the repository alone': (c) => assert.ok(namesInstall(c.text, c.app.slug), c.text),
  'says it did not check whether the App is installed': (c) => assert.ok(saysUnchecked(c.text), c.text),
  'says it saw the App installed on the repository': (c) => assert.ok(saysSaw(c.text, c.app), c.text),
  'says it saw no installation, and no cause': (c) => assert.ok(saysNone(c.text), c.text),
  'never says it did not check whether the App is installed': (c) => assert.doesNotMatch(c.text, /did not check/),
  'gives no installation page': (c) => assert.ok(!c.text.includes('/installations/new'), c.text),
  'says the App remains on GitHub': (c) => assert.match(c.report, /\bApp remains on GitHub\b/),
  'says a later run keeps it': (c) => assert.match(c.report, /\blater run given no App id keeps it\b/),
  'says a later run does not keep it': (c) => assert.match(c.report, /\blater run given no App id does not keep it\b/),
  'names that GitHub created an App': (c) => assert.ok(createdLine(c), c.text),
  'names each of the id, slug and owner it was handed': (c) => { for (const each of c.handed) assert.ok(createdLine(c).includes(each), `${each}\n${c.text}`); },
  'names the page listing the account\'s Apps': (c) => assert.ok(namesPage(c.report, USER_APPS), `${USER_APPS}\n${c.report}`),
  'its output names no App': (c) => assert.ok(!c.seen.apps.some(({ id }) => c.text.includes(String(id))), 'the output named an App'),
  'a later run creates another App': (c) => assert.ok(c.later.app !== undefined && !c.seen.apps.some(({ id }) => id === c.later.app.id), 'the later run\'s App is not another'),

  // Refusals, and a run that stops unsure.
  'names GitHub\'s status': (c) => assert.match(c.report, new RegExp(`\\bstatus ${c.status}\\b`)),
  'names GitHub\'s reason, or says it withholds it': (c) => assert.match(c.report, c.reason),
  'keeps the confirmation\'s code out of its output': (c) => assert.ok(!c.text.includes('fixture-code-'), 'the output holds the confirmation\'s code'),
  'names the refused setting with the forge\'s reason': (c) => assert.match(c.report, c.refusedAs),
  'names the credential it did not send, and why': (c) => {
    const [unsent, first] = c.unsent;
    assert.ok(c.report.split('\n').some((line) => line.includes(unsent) && /not holding/.test(line) && line.includes(first) && /refused/.test(line) && !/: refused, 403/.test(line)), `the credential it did not send is not named, with why\n${c.report}`);
  },
  'stops unsure, naming the unconfirmed request': (c) => assert.equal(c.report.split('\n')[0], 'rigger setup-gate: stopped unsure: the request to create the gate App stayed unconfirmed', c.report),
  // The refused read named whole: the read of GATE_APP_ID in gate, in the configured repository, and the forge's 503.
  'stops unsure, naming the refused read': (c) => assert.ok(c.report.split('\n')[0] === `rigger setup-gate: stopped unsure: the forge refused a read after GitHub created the App: readEnvironmentVariable on board 3 failed: reading environment gate's variable GATE_APP_ID in ${REPO}, gh: Service Unavailable (HTTP 503)`, c.report),
  'says it cannot tell what state the repository and the App are in': (c) => assert.match(c.report, /cannot tell what state the repository and (any|the) App[^\n]* are in/),
  'lists the request to create the App with the answer it observed': (c) => {
    // Every line after the headline that names the request, whatever its indent or shape, counts, besides a line NAMES_NO_WRITE knows, such as an event the sink refused for it.
    const listed = c.report.split('\n').slice(1).filter((line) => /request to create the gate App/.test(line) && !NAMES_NO_WRITE.some((form) => form.test(line.replace(/^ +/, ''))));
    assert.equal(c.seen.converted.length, 1, 'the premise: the run sent one request to create the App');
    assert.equal(listed.length, c.seen.converted.length, `each request to create the App it sent, listed once\n${c.report}`);
    for (const line of listed) {
      const [, answer = ''] = CREATE_REQUEST.exec(line.replace(/^ +/, '')) ?? [];
      assert.match(answer, c.observedAs ?? /^confirmed$/, `the request listed as the verb lists it, with the answer it observed\n${c.report}`);
    }
  },
  // R-GATE-84's list, matched one to one with the stand-in's record: each setting write the forge was sent, by its setting and operation, with the answer the stand-in gave it.
  'lists each write it sent with the answer the forge gave': (c) => {
    const answered = c.seen.answered.filter((each) => writesOf([each]).length > 0);
    assert.deepEqual(answered.map(spelled), writesOf(c.seen.requests), 'the premise: the stand-in answered each setting write it received');
    const sent = answered.map((each) => `${settingWritten(each, c.before)}: ${answerGiven(each)}`);
    // Every line of the report after its first, at any indent: one this oracle knows names no write, the request to create the App, or a setting write; any other stays in as itself and fails the match.
    const listed = c.report.split('\n').slice(1).flatMap((line) => {
      const body = line.replace(/^ +/, '');
      const shown = answerShown(body);
      const what = body.slice(0, shown?.at ?? body.length);
      if (shown === undefined && NAMES_NO_WRITE.some((form) => form.test(body))) return [];
      // The request to create the App, whose count and answer "lists the request to create the App with the answer it observed" checks.
      if (CREATE_REQUEST.test(body)) return [];
      return [`${settingNamed(what) ?? `a line naming no setting write this oracle reads: ${line.trim()}`}: ${shown?.answer ?? 'no answer shown'}`];
    });
    assert.deepEqual([...listed].sort(), [...sent].sort(), `the lines naming setting writes, against the writes the stand-in received\n${c.report}`);
  },
  // R-GATE-91's second sentence: an unsure stop's report says of no setting that it holds or does not hold, since what the forge carried out is what it cannot tell.
  // A write's own name, such as "the variable GATE_APP_ID in gate, holding 5000001", says what it sent, and claims nothing.
  'claims of no setting that it holds or does not hold': (c) => assert.doesNotMatch(c.report, /\bholds\b|\bdo(es)? not hold\b|\bnot holding\b|\bmade\b[^\n]*\bhold\b/i, c.report),
  'stops unsure, naming the unconfirmed write': (c) => {
    const unconfirmed = c.seen.answered.filter(leftUnconfirmed);
    assert.equal(unconfirmed.length, 1, 'the premise: the stand-in left one setting write unconfirmed');
    const [, what = ''] = /^rigger setup-gate: stopped unsure: (.*) stayed unconfirmed$/.exec(c.report.split('\n')[0]) ?? [];
    assert.equal(settingNamed(what), settingWritten(unconfirmed[0], c.before), c.report);
  },
  'sends nothing after the unconfirmed write': (c) => {
    const forge = c.seen.log.flatMap((entry, at) => (entry.startsWith('forge ') ? [at] : []));
    assert.equal(forge.length, c.seen.answered.length, 'the premise: each request to the forge answered in turn');
    const unconfirmed = c.seen.answered.findIndex(leftUnconfirmed);
    assert.ok(unconfirmed >= 0, 'the premise: the stand-in left a setting write unconfirmed');
    assert.deepEqual(c.seen.log.slice(forge[unconfirmed] + 1).filter(REQUEST), [], 'a request followed the unconfirmed write');
  },
  'names the unrecorded event': (c) => assert.match(c.text, c.event),
  'says it could not open a browser': (c) => assert.ok(noBrowserLine(c), c.text),
  'names the address where the owner confirms': (c) => assert.ok(namesPage(noBrowserLine(c), c.seen.pages.at(-1).page), c.text),
  'names the run given an App id and key file as the other route': (c) => assert.match(noBrowserLine(c), /the run given an App id and key file/),
  'neither asks for a key file nor names one': (c) => assert.ok(!asksForKeyFile(c.text, c.world.root), c.text),
  'names why': (c) => assert.match(c.text, c.why),

  // What a user's run tells the owner of earlier Apps (R-GATE-101, R-GATE-102), each part apart.
  'says earlier Apps may exist': (c) => assert.ok(earlierLine(c), c.text),
  'says it cannot tell whether any does': (c) => assert.match(earlierLine(c), /cannot tell whether any/i),
  'says an earlier App is one GitHub created under the user': (c) => assert.ok(/\bacme\b/.test(definition(c).replaceAll(REPO, '')), earlierLine(c)),
  'says an earlier App is one from an earlier run\'s request': (c) => assert.ok(/\bearlier\b/i.test(definition(c)) && /\brequests?\b/i.test(definition(c)), earlierLine(c)),
  'says an earlier App is one for this repository': (c) => assert.ok(definition(c).includes(REPO), earlierLine(c)),
  'names the user\'s Apps page, where to look for them': (c) => assert.ok(/\blook\b/i.test(earlierLine(c)) && namesPage(earlierLine(c), USER_APPS), earlierLine(c)),
  'tells of earlier Apps before asking': (c) => {
    const telling = c.seen.said.indexOf(earlierLine(c));
    const named = c.seen.said.findIndex((line) => line.includes(c.seen.pages.at(-1)?.page));
    assert.ok(telling >= 0 && named >= 0 && telling < named, c.seen.said.join('\n'));
    assert.ok(namesPage(c.seen.said[named], c.seen.pages.at(-1).page), c.seen.said.join('\n'));
  },

  // "The run's order", each step apart.
  'starts the receiver, the opener and the question after the last read before asking': (c) => {
    const lastRead = Math.max(...BEFORE_ASKING.map((read) => c.seen.log.indexOf(`forge ${read}`)));
    assert.ok(BEFORE_ASKING.every((read) => c.seen.log.includes(`forge ${read}`)), c.seen.log.join('\n'));
    for (const step of [(e) => e === 'receiver started', (e) => e.startsWith('open '), (e) => e.startsWith('said ') && /confirm/.test(e)]) assert.ok(c.seen.log.findIndex(step) > lastRead, c.seen.log.join('\n'));
  },
  'names the confirmation address before the opener starts': (c) => {
    const named = c.seen.log.findIndex((e) => e.startsWith('said ') && namesPage(e, c.seen.pages[0].page));
    assert.ok(named >= 0 && named < c.seen.log.findIndex((e) => e.startsWith('open ')), c.seen.log.join('\n'));
  },
  'sends no read between asking and the request to create the App': (c) => {
    const asked = c.seen.log.findIndex((e) => e.startsWith('said ') && e.includes(c.seen.pages[0].page));
    assert.ok(asked >= 0 && namesPage(c.seen.log[asked], c.seen.pages[0].page), c.seen.log.join('\n'));
    assert.deepEqual(c.seen.log.slice(asked, c.seen.log.indexOf('curl conversion')).filter((e) => e.startsWith('forge ')), []);
  },
  'sends nothing between the request to create the App and its answer': (c) => {
    assert.equal(c.seen.log[c.seen.log.indexOf('curl conversion') + 1], 'curl answered', c.seen.log.join('\n'));
    assert.deepEqual(c.world.run.stand.overlaps, []);
  },
  'writes first the credential gate holds, and the second only once the first is confirmed': (c) => {
    const credentials = (requests) => writesOf(requests).filter((each) => /GATE_APP/.test(each) || each === 'POST environments/gate/variables');
    assert.deepEqual(credentials(c.seen.requests), [c.first, c.second]);
    assert.deepEqual(credentials(c.refusing.seen.requests), [c.first], 'the second credential was sent after the first was refused');
  },
};

/** The ruleset among them. */
const RULESET_HELD = 'holds one own ruleset, active on the default branch, requiring the gate pinned to the App';

/** The settings R-GATE-106 names for a public repository, each a fact. */
const SETTINGS = [
  'holds gate, admins not bypassing it, admitting selected branches', 'holds gate\'s one deployment-branch policy, for main', 'holds GATE_APP_ID as the App\'s id',
  'holds GATE_APP_PRIVATE_KEY as the key GitHub\'s answer carried', RULESET_HELD,
  'holds the event policy, active, covering the workflow and allowing the gate\'s events',
];

/** What R-GATE-101 and R-GATE-102 have a user's run that asks tell the owner, each part a fact. */
const EARLIER = [
  'says earlier Apps may exist', 'says it cannot tell whether any does', 'says an earlier App is one GitHub created under the user', 'says an earlier App is one from an earlier run\'s request',
  'says an earlier App is one for this repository', 'names the user\'s Apps page, where to look for them', 'tells of earlier Apps before asking',
];

/** A run that asks, seen in its own output and the opener's record. */
const ASKED = ['asks once, at its own receiver\'s address', 'opens the browser at that address'];

/** A run that asks and takes the confirmation it asked for. */
const ASKS = [...ASKED, 'asks before it requests the App', 'requests the App with the code just issued'];

/** A creating run whose settings hold: the first table's first two rows, and R-GATE-46 before its writes. */
const CREATES = [...ASKS, ...SETTINGS, 'names the App and where its owner deletes it before its first write', 'names where to install the App on the repository alone', 'says it did not check whether the App is installed'];

/** A waiting run that sees the installation: a creating run on a user's repository whose settings hold, in place of saying it did not check. */
const WAITS_AND_SEES = [...CREATES.filter((fact) => fact !== 'says it did not check whether the App is installed'), 'says it saw the App installed on the repository', 'never says it did not check whether the App is installed', 'exits 0'];

/** A run that created an App and exits non-zero, not unsure, as R-GATE-86 has it say. */
const REMAINS_KEPT = ['says the App remains on GitHub', 'says a later run keeps it', 'exits non-zero'];
const REMAINS_UNKEPT = ['says the App remains on GitHub', 'says a later run does not keep it', 'exits non-zero'];

/** A later run on a user's repository after a run left its request interrupted, or ended before it: it tells of earlier Apps, asks afresh and creates from its own confirmation. */
/** A later run that asks, seen in its own output and the opener's record, before its request. */
const LATER_ASKED = [...ASKED, 'asks before it requests the App'].map((fact) => `later: ${fact}`);

const LATER_ASKS = [...EARLIER, ...ASKS, 'names the App and where its owner deletes it before its first write'].map((fact) => `later: ${fact}`);

/** A later run keeping the App `c.app`, and making its other settings hold. */
const LATER_KEEPS = ['asks nothing', 'sends no request to create the App', 'writes no GATE_APP_PRIVATE_KEY', 'names the App it keeps', ...SETTINGS].map((fact) => `later: ${fact}`);

/** A run that stops unsure after GitHub's answer named the App, the forge refusing its later read. */
const UNSURE_AFTER_ANSWER = [
  ...ASKED, 'stops unsure, naming the refused read', 'says it cannot tell what state the repository and the App are in', 'lists the request to create the App with the answer it observed',
  'lists each write it sent with the answer the forge gave', 'names the App, by its id and slug', 'names where its owner deletes the App', 'gives no installation page', 'sends nothing after the refused read', 'exits non-zero',
];

/** The same, in a creating run whose report also claims nothing of a setting holding (R-GATE-91). */
const UNSURE_AFTER_ANSWER_CLAIMING_NOTHING = [...UNSURE_AFTER_ANSWER, 'claims of no setting that it holds or does not hold'];

/** A creating run that stops unsure where a setting write after GitHub's answer stays unconfirmed: R-GATE-106's row for it, through rule 2 of R-GATE-127's order. */
const UNSURE_AT_WRITE = [
  ...ASKED, 'stops unsure, naming the unconfirmed write', 'says it cannot tell what state the repository and the App are in', 'lists the request to create the App with the answer it observed',
  'lists each write it sent with the answer the forge gave', 'sends nothing after the unconfirmed write', 'claims of no setting that it holds or does not hold', 'exits non-zero',
];

/** A run whose App GitHub created under another account. */
const ANOTHER_ACCOUNT = ['sends nothing after GitHub\'s answer', 'names the App, by its id and slug', 'names where its owner deletes the App', 'writes no setting', 'names both accounts', ...REMAINS_UNKEPT, 'gives no installation page'];

/** A run no browser opens for. */
const NO_BROWSER = [...ASKED, 'says it could not open a browser', 'names the address where the owner confirms', 'names the run given an App id and key file as the other route'];

/** A run whose answer created an App it does not take. */
const CREATED_UNTAKEN = ['sends nothing after GitHub\'s answer', 'names that GitHub created an App', 'writes no setting', ...REMAINS_UNKEPT];

/** A run the forge refuses a write of a credential for the App it created. */
const CREDENTIAL_REFUSED = [
  ...ASKED, 'leaves gate holding no pair naming two Apps', 'sends no second credential after the first is refused', 'names the refused setting with the forge\'s reason',
  'names the credential it did not send, and why', ...REMAINS_UNKEPT, 'gives no installation page', 'names the App and where its owner deletes it before its first write',
];

/**
 * For every scenario the card's tables, its states `ARCHITECTURE.md` places, order rules 2 and 4 and
 * "The run's order" name, each fact the card requires of its output and its settings. Each scenario's
 * test checks every fact in its row, one at a time, with `holds`.
 */
const ROWS = {
  'first table: a user\'s repository, confirmed in the browser': [...WAITS_AND_SEES, 'posts the form to the owner\'s page'],
  'first table: an organization\'s repository, confirmed in the browser': [...CREATES, 'posts the form to the owner\'s page', 'exits 0'],
  'first table: gate holding one credential alone, or GATE_APP_ID not as decimal digits': WAITS_AND_SEES,
  'first table: the App created under another account': [...ASKS, ...ANOTHER_ACCOUNT],
  'first table: no confirmation returned within the hour': [...ASKED, 'waits until one hour from asking', 'waits no longer than one hour from asking', 'says no confirmation arrived', 'writes no setting', 'leaves gate as it found it', 'sends no request to create the App', 'creates no App', 'answers no confirmation after the hour', 'exits non-zero'],
  'first table: a confirmation at the hour\'s last millisecond': [...ASKED, 'requests the App with its own confirmation\'s code alone', 'bounds its request to create the App by the end of the hour from asking'],
  'first table: GitHub refusing to create the App': [...ASKED, 'sends nothing after GitHub\'s answer', 'writes no setting', 'names GitHub\'s status', 'names GitHub\'s reason, or says it withholds it', 'creates no App', 'keeps the confirmation\'s code out of its output', 'exits non-zero'],
  'first table: a confirmation not this run\'s, then its own': [...ASKED, 'names a confirmation not this run\'s as refused', 'sends no request from that confirmation', 'requests the App with its own confirmation\'s code alone', ...SETTINGS],
  'first table: a confirmation not this run\'s, then the hour passing': [...ASKED, 'names a confirmation not this run\'s as refused', 'sends no request from that confirmation', 'waits until one hour from asking', 'waits no longer than one hour from asking', 'writes no setting', 'leaves gate as it found it', 'exits non-zero'],
  'first table: the run ending after the owner confirms and before it requests the App': [...ASKED, 'sends no request to create the App', 'creates no App', 'leaves gate as it found it', ...LATER_ASKED, 'later: requests the App with the code just issued', 'later: names the App and where its owner deletes it before its first write'],
  'first table: the run ending after it names the App and before both credentials name it': [...ASKED, 'names the App, by its id and slug', 'names where its owner deletes the App', 'leaves gate holding no pair naming two Apps', 'a later run creates another App', ...LATER_ASKED, 'later: requests the App with the code just issued', ...SETTINGS.map((fact) => `later: ${fact}`)],
  'first table: both credentials naming the App, and the run ending before its other settings hold': [...ASKED, 'names the App, by its id and slug', 'names where its owner deletes the App', 'leaves gate holding no pair naming two Apps', ...LATER_KEEPS],
  'first table: the forge refusing a write of a credential for the App the run created': CREDENTIAL_REFUSED,
  'first table: both credentials naming the App, and a later write refused': [...ASKED, 'names the refused setting with the forge\'s reason', 'names where to install the App on the repository alone', 'says it did not check whether the App is installed', ...REMAINS_KEPT, 'holds GATE_APP_ID as the App\'s id', 'holds GATE_APP_PRIVATE_KEY as the key GitHub\'s answer carried', 'names the App and where its owner deletes it before its first write'],
  'first table: the request to create the App unconfirmed': [...ASKED, 'lists each write it sent with the answer the forge gave', 'stops unsure, naming the unconfirmed request', 'says it cannot tell what state the repository and the App are in', 'lists the request to create the App with the answer it observed', 'names the page listing the account\'s Apps', 'sends nothing after GitHub\'s answer', 'writes no setting', 'exits non-zero'],
  'first table: the forge refusing the later read after GitHub\'s answer names the App': UNSURE_AFTER_ANSWER,
  'first table: the forge refusing the later read after GitHub\'s answer names the App, claiming nothing of a setting holding': UNSURE_AFTER_ANSWER_CLAIMING_NOTHING,
  'first table: no browser can be opened': [...NO_BROWSER, 'requests the App with the code just issued', 'neither asks for a key file nor names one'],
  'second table: GitHub creating no App': [...ASKED, 'leaves gate as it found it', 'its output names no App', 'creates no App', ...LATER_ASKS],
  'second table: GitHub creating the App after or before the run stopped': [...ASKED, 'leaves gate as it found it', 'its output names no App', 'a later run creates another App', ...LATER_ASKS],
  'third table: a run that asks': [...EARLIER, 'asks once, at its own receiver\'s address'],
  'order rule 2: one credential held alone, and a read refused after the answer names the App': [...UNSURE_AFTER_ANSWER, 'writes no setting', 'leaves gate as it found it'],
  'order rule 4: one credential held alone, and the first credential\'s write refused': [...ASKS, ...CREDENTIAL_REFUSED],
  'order rule 4: no browser, and the App created under another account': [...NO_BROWSER, ...ANOTHER_ACCOUNT],
  'order rule 2: a refused write, then a read refused after it': [...ASKED, 'stops unsure, naming the refused read', 'lists the request to create the App with the answer it observed', 'lists each write it sent with the answer the forge gave', 'sends nothing after the refused read', 'exits non-zero'],
  'R-GATE-106: a setting write after GitHub\'s answer unconfirmed, in a creating run': UNSURE_AT_WRITE,
  'order rule 2: a refused write, then a later write unconfirmed, in a creating run': UNSURE_AT_WRITE,
  'states: the receiver cannot listen': ['asks nothing', 'says nothing of earlier Apps', 'writes no setting', 'sends no request to create the App', 'names why', 'exits non-zero'],
  'states: the request to create the App never sent': [...ASKED, 'creates no App', 'writes no setting', 'names why', 'exits non-zero'],
  'states: a confirmed answer not whole': [...ASKED, ...CREATED_UNTAKEN, 'names the page listing the account\'s Apps'],
  'states: a whole answer lacking the slug or the owner': [...ASKED, ...CREATED_UNTAKEN, 'names each of the id, slug and owner it was handed', 'names the page listing the account\'s Apps'],
  'states: a whole answer lacking the id or the key, or holding a key that does not load': [...ASKED, ...CREATED_UNTAKEN, 'names each of the id, slug and owner it was handed', 'names where its owner deletes the App'],
  'states: the sink refusing call.end of the request to create the App, its answer confirmed and whole': ['names the unrecorded event', ...CREATES, 'posts the form to the owner\'s page', ...REMAINS_KEPT],
  'states: the sink refusing call.end of the request to create the App, its answer refused': [...ASKED, 'names the unrecorded event', 'sends nothing after GitHub\'s answer', 'writes no setting', 'names GitHub\'s status', 'names GitHub\'s reason, or says it withholds it', 'exits non-zero'],
  'states: the sink refusing an event of the opener\'s command, the opener answering that it opened the address': ['names the unrecorded event', ...CREATES, 'posts the form to the owner\'s page', ...REMAINS_KEPT],
  'states: the sink refusing an event of the opener\'s command, the opener answering that it could not': ['names the unrecorded event', ...NO_BROWSER, ...CREATES, 'posts the form to the owner\'s page', ...REMAINS_KEPT],
  'states: GitHub\'s answer naming the owner by a login differing only in case': [...ASKS, ...SETTINGS, 'names the App and where its owner deletes it before its first write', 'exits 0'],
  'order 1': [...ASKED, 'starts the receiver, the opener and the question after the last read before asking'],
  'order 2': [...ASKED, ...EARLIER],
  'order 3': [...ASKED, 'names the confirmation address before the opener starts'],
  'order 4': [...ASKED, 'sends no read between asking and the request to create the App'],
  'order 5': [...ASKED, 'sends nothing between the request to create the App and its answer'],
  'order 6': [...ASKED, 'names the App and where its owner deletes it before its first write'],
  'order 7': [...ASKED, 'writes first the credential gate holds, and the second only once the first is confirmed'],
};

/**
 * Checks each fact the row `row` requires of `c`, as `seenOf` reads a run, every one apart: where any
 * does not hold it fails naming the row, and each fact that does not hold with why.
 */
function holds(row, c) {
  assert.ok(ROWS[row], `no row ${row}`);
  const failed = ROWS[row].flatMap((fact) => {
    const [, later, name] = /^(later: )?(.*)$/.exec(fact);
    assert.ok(FACT[name], `no fact ${name}`);
    try {
      FACT[name](later ? c.later : c);
      return [];
    } catch (failure) {
      return [`${row}: ${fact}: ${failure.message}`];
    }
  });
  assert.deepEqual(failed, [], failed.join('\n'));
}

/**
 * Asserts the stand-in holds every setting R-GATE-106 names but the ruleset, made to hold for the App `app`
 * the run created, each a fact of `SETTINGS`, and that no ruleset of the repository's own is pinned to
 * that App; `open` false leaves out the event policy.
 */
function assertHoldsAllButRuleset(world, app, { open = true } = {}) {
  for (const fact of SETTINGS.slice(0, open ? SETTINGS.length : -1).filter((fact) => fact !== RULESET_HELD)) FACT[fact]({ world, app });
  assert.ok(!JSON.stringify(world.forge().rulesets).includes(String(app.id)), 'a ruleset is pinned to the App');
}

// proves R-GATE-127, R-GATE-65, R-GATE-69, R-GATE-90, R-GATE-85, R-GATE-89, R-GATE-93, R-GATE-94, R-GATE-95, R-GATE-118, R-GATE-129, R-GATE-131, R-GATE-130
test('first table: a repository a user owns, and one an organization owns, confirming in the browser: the run creates the App under that owner, makes its settings hold for it, and names where to install it on that repository alone; the user\'s run sees the installation, the organization\'s says it did not check, and each exits 0', async (t) => {
  // Where the form posts, for each owner: `ARCHITECTURE.md`, "What the browser asks GitHub for".
  for (const [name, owner, page] of [['a user', 'User', 'https://github.com/settings/apps/new'], ['an organization', 'Organization', 'https://github.com/organizations/acme/settings/apps/new']]) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed: { owner } });
    if (owner === 'Organization') installingAtOnce(world);
    const done = await world.run([]);
    // The user's run waits under R-GATE-108 and sees the App the stand-in shows installed; the organization's does not wait.
    holds(`first table: ${owner === 'User' ? 'a user\'s' : 'an organization\'s'} repository, confirmed in the browser`, seenOf(world, done, { page }));
  });
});

/** Whether `text` asks for a confirmation: names the page on the loopback where the owner confirms. */
const asksAt = (text, world) => world.run.stand.pages.length > 0 && namesPage(text, world.run.stand.pages.at(-1).page);

/** Whether the run of `world` named the App `app` and where its owner deletes it before its first write of a setting (R-GATE-46). */
function namedBeforeWrites(world, app) {
  const { log } = world.run.stand;
  const named = log.findIndex((e) => e.startsWith('said ') && e.includes(String(app.id)) && namesPage(e, removePage(app)));
  const firstWrite = log.findIndex((e) => e.startsWith('forge ') && !/^forge (GET |graphql )/.test(e));
  return named >= 0 && (firstWrite < 0 || named < firstWrite);
}

/** What `gate` holds of the two credentials, by name and value, the secret by the value of the last write of it the forge accepted. */
function credentialsHeld(world) {
  const gate = world.forge().environments.gate;
  const secret = gate?.secrets?.includes('GATE_APP_PRIVATE_KEY') ?? false;
  const landed = world.run.stand.answered.filter(({ args, status }) => args[0] === 'secret' && status === 0);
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

// proves R-GATE-90, R-GATE-46, R-GATE-86, R-GATE-127
test('first table: GitHub creating the App under an account other than the one owning the repository: the App and its delete page named, both accounts named, no setting written, the App said to remain and not kept by a later run, no installation page, non-zero', async (t) => {
  const world = gateWorld(t);
  world.run.stand.github = () => {
    const app = { ...world.run.stand.create(), login: 'someone-else' };
    world.run.stand.apps[world.run.stand.apps.length - 1] = app;
    return conversion(app);
  };
  const done = await world.run([]);
  // Both accounts are looked for in the run's report, apart from the earlier-Apps line, which names the user before asking.
  holds('first table: the App created under another account', seenOf(world, done));
});

/** Settles once the verb has armed its hour on the manual `clock`: the premise of advancing it, checked each turn of the event loop. */
async function untilArmed(clock) {
  for (let turn = 0; clock.pending() === 0; turn += 1) {
    if (turn > 10_000) throw new Error('the verb never armed its hour');
    await new Promise((resolve) => setImmediate(resolve));
  }
}

/**
 * Drives a run on `world` whose browser brings back nothing and whose opener returns a second after the
 * question, so asking and the opener's return fall at different times on the clock. It settles once
 * the run has armed its hour, with `asked`, the time the run asked, and `form`, the page's form.
 */
async function slowAsking(world) {
  world.run.stand.browser = null;
  const clock = world.world.host.clock;
  world.run.stand.opener = async () => { await clock.advance(clock.now() + 1000); return { opened: true }; };
  const running = world.run([]);
  await world.run.stand.untilOpened();
  await untilArmed(clock);
  const { said, times } = world.run.stand;
  const asked = times[said.findIndex((line) => asksAt(line, world) && asksToConfirm(line))];
  assert.equal(clock.now() - asked, 1000, 'the premise: the opener returned a second after the run asked');
  const { body } = await fetched(world.run.stand.pages[0].page);
  return { running, clock, asked, form: formOf(body) };
}

/**
 * Advances `clock` to the hour's last millisecond from `asked`, then to the hour, and answers how many
 * timers each left pending. Where the run still waits at the hour, it advances a further hour, so the
 * run settles and the test reports that fact rather than waiting on it.
 */
async function waitedFrom(clock, asked) {
  await clock.advance(asked + HOUR - 1);
  const lastMs = clock.pending();
  await clock.advance(asked + HOUR);
  const hour = clock.pending();
  if (hour > 0) await clock.advance(asked + 2 * HOUR);
  return { lastMs, hour };
}

// proves R-GATE-49, R-GATE-127
test('first table: no confirmation returned within the hour: the run waits until one hour from asking and no longer, then writes no setting, says no confirmation arrived, creates no App, and takes none that comes later', async (t) => {
  await t.test('a confirmation at the hour\'s last millisecond is taken', async (t) => {
    const world = gateWorld(t);
    const { running, clock, asked, form } = await slowAsking(world);
    await clock.advance(asked + HOUR - 1);
    const answered = await fetched(`${form.manifest.redirect_url}?code=late-but-in-time&state=${form.state}`);
    assert.equal(answered.status, 200, answered.body);
    holds('first table: a confirmation at the hour\'s last millisecond', seenOf(world, await running, { own: 'late-but-in-time', asked }));
  });
  await t.test('the hour passing', async (t) => {
    const world = gateWorld(t, { seed: heldGate({ secrets: [] }) });
    const before = world.forge().environments;
    const { running, clock, asked, form } = await slowAsking(world);
    const waited = await waitedFrom(clock, asked);
    const done = await running;
    const late = await fetched(`${form.manifest.redirect_url}?code=too-late&state=${form.state}`).then(() => 'answered', () => 'refused');
    holds('first table: no confirmation returned within the hour', seenOf(world, done, { before, waited, late }));
  });
});

// proves R-GATE-49, R-GATE-127, R-GATE-44
test('first table: GitHub refusing to create the App: no further request, no setting written, the status named with a recognised reason or the reason said to be withheld, non-zero', async (t) => {
  for (const [name, status, body, reason] of [['Not Found', 404, { message: 'Not Found' }, /GitHub's reason: Not Found/], ['a reason Rigger does not recognise', 422, { message: 'code fixture-code-1 is spent', documentation_url: 'https://docs.github.com' }, /withholds GitHub's reason[^\n]*secret/]]) {
    await t.test(name, async (t) => {
      const world = gateWorld(t);
      world.run.stand.github = () => ({ status: 0, timedOut: false, stderr: '', stdout: `${JSON.stringify(body)}\n${status}` });
      holds('first table: GitHub refusing to create the App', seenOf(world, await world.run([]), { status, reason }));
    });
  }
});

// proves R-GATE-50, R-GATE-49, R-GATE-127
test('first table: a confirmation that does not answer this run\'s request is named as refused, creates nothing, and the run goes on waiting for its own within the same hour; where the hour then passes, gate is as the run found it', async (t) => {
  for (const ownComes of [true, false]) await t.test(ownComes ? 'its own confirmation then arrives' : 'the hour then passes', async (t) => {
    const world = gateWorld(t);
    const before = world.forge().environments;
    const { running, clock, asked, form } = await slowAsking(world);
    // The foreign confirmation comes half an hour after asking, so an hour timed from it outlasts the one from asking.
    await clock.advance(asked + HOUR / 2);
    const refused = await fetched(`${form.manifest.redirect_url}?code=other-run&state=${'0'.repeat(64)}`);
    assert.equal(refused.status, 400);
    const convertedAtRefusal = [...world.run.stand.converted];
    let waited;
    if (ownComes) {
      await clock.advance(asked + HOUR - 1);
      await fetched(`${form.manifest.redirect_url}?code=own&state=${form.state}`);
    } else waited = await waitedFrom(clock, asked);
    const done = await running;
    holds(`first table: a confirmation not this run's, then ${ownComes ? 'its own' : 'the hour passing'}`, seenOf(world, done, { before, convertedAtRefusal, waited, own: 'own' }));
  });
});

// proves R-GATE-127, R-GATE-46
test('first table: the run ending after the owner confirms and before it requests the App\'s creation: no App on GitHub, gate as the run found it, and a later run asks for a new confirmation before it creates one', async (t) => {
  const world = gateWorld(t, { seed: heldGate({ secrets: [] }) });
  const before = world.forge().environments;
  const creating = world.run.stand.sides.app;
  world.run.stand.sides.app = () => ({ create: async () => { throw fault(); } });
  await assert.rejects(world.run([]), /fixture fault/);
  const ended = seenOf(world, undefined, { before });
  assert.equal(ended.seen.issued.length, 1, 'the premise: the owner confirmed');
  world.run.stand.sides.app = creating;
  const from = mark(world);
  const done = await world.run([]);
  // The later run asks with its own question and address, and converts the code it just received, not the earlier one.
  holds('first table: the run ending after the owner confirms and before it requests the App', { ...ended, later: seenOf(world, done, { from }) });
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

// proves R-GATE-53, R-GATE-46, R-GATE-52, R-GATE-60, R-GATE-127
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
        const ended = seenOf(world);
        const { app } = ended;
        const pair = credentialsHeld(world);
        assert.equal(pair.id === String(app.id) && pair.sent === app.pem, both, `the premise: both credentials name the App only after the second: ${JSON.stringify({ ...pair, sent: pair.sent === app.pem })}`);
        // The later run is on another checkout of the same repository: gate as the run left it, and the key it sent.
        const later = gateWorld(t, { seed: { ...world.forge(), installations: [] } });
        later.requests.push(...world.requests.filter(({ args }) => args[0] === 'secret'));
        later.run.stand.apps.push(app);
        // The owner has installed the App by then, where the later run keeps it.
        later.run.stand.install([REPO], app);
        const from = mark(later);
        const done = await later.run([]);
        const row = both ? 'first table: both credentials naming the App, and the run ending before its other settings hold' : 'first table: the run ending after it names the App and before both credentials name it';
        holds(row, { ...ended, later: seenOf(later, done, { from, ...(both ? { app } : {}) }) });
      });
    }
  }
});

// proves R-GATE-88, R-GATE-82, R-GATE-127
test('first table: the run\'s request to create the App unconfirmed, by a status that confirms nothing or no answer: it stops unsure, sends nothing further, lists that request with the answer it observed, names the page listing the account\'s Apps, and writes no setting', async (t) => {
  for (const [name, answer, observedAs] of [
    ['a 502', { status: 0, timedOut: false, stderr: '', stdout: 'Bad Gateway\n502' }, /answered with status 502, which confirms nothing/],
    ['no answer', { status: 28, timedOut: false, stderr: '', stdout: '\n000' }, /no answer before the run stopped waiting/],
  ]) await t.test(name, async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => answer;
    holds('first table: the request to create the App unconfirmed', seenOf(world, await world.run([]), { observedAs }));
  });
});

// proves R-GATE-87, R-GATE-82, R-GATE-46, R-GATE-127
test('first table: the forge refusing the later read of GATE_APP_ID after GitHub\'s answer names the App: the run stops unsure, lists its request and writes with their answers, and has named the App and where its owner deletes it', async (t) => {
  for (const [name, seed] of [['with no write sent before that read', heldGate({ variables: {}, secrets: [] })], ['with gate absent, its environment and policy written first', {}]]) await t.test(name, async (t) => {
    let reads = 0;
    const world = gateWorld(t, { seed, script: (request) => (is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
    const done = await world.run([]);
    assert.deepEqual(writesOf(world.requests), name.startsWith('with no') ? [] : ['PUT environments/gate', 'POST environments/gate/deployment-branch-policies'], 'the premise: the writes before the refused read');
    holds('first table: the forge refusing the later read after GitHub\'s answer names the App', seenOf(world, done));
  });
});

// proves R-GATE-81, R-GATE-86, R-GATE-53, R-GATE-127
test('first table: the forge refusing the write of GATE_APP_ID or GATE_APP_PRIVATE_KEY for the App the run created: no pair naming two Apps, the refused setting and the forge\'s reason named, the App said to remain and not kept by a later run, no installation page, non-zero', async (t) => {
  for (const [name, seed, refused, named, other] of [
    ['GATE_APP_ID refused, gate absent', {}, VARIABLE_WRITES, /the variable GATE_APP_ID in gate, holding \d+: refused, 403: [^\n]*Forbidden/, ['GATE_APP_PRIVATE_KEY', 'GATE_APP_ID']],
    ['GATE_APP_PRIVATE_KEY refused, gate holding it', heldGate({ variables: {} }), KEY_WRITE, /the secret GATE_APP_PRIVATE_KEY in gate: refused, 403: [^\n]*Forbidden/, ['GATE_APP_ID', 'GATE_APP_PRIVATE_KEY']],
  ]) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed, script: answering(refused, refusal(403, 'Forbidden')) });
    // The credential it did not send is named as not holding, with why: the refusal of the first.
    holds('first table: the forge refusing a write of a credential for the App the run created', seenOf(world, await world.run([]), { refusedAs: named, unsent: other }));
  });
});

// proves R-GATE-81, R-GATE-86, R-GATE-85, R-GATE-127
test('first table: both credentials naming the created App and a later write refused: the refused setting and the forge\'s reason named, where to install the App named, the App said to remain and kept by a later run, non-zero', async (t) => {
  const world = gateWorld(t, { seed: { owner: 'Organization' }, script: answering(is('POST rulesets'), printed(422, 'Validation Failed')) });
  const refusedAs = /the ruleset "rigger gate" requiring rigger\/gate on the default branch: refused, 422: [^\n]*Validation Failed/;
  holds('first table: both credentials naming the App, and a later write refused', seenOf(world, await world.run([]), { refusedAs }));
});

// proves R-GATE-57, R-GATE-49, R-GATE-43
test('first table: no browser can be opened on the host: the run says so, names the address where the owner confirms and the run given an App id and key file as the other route, and goes on waiting', async (t) => {
  const world = gateWorld(t);
  world.run.stand.opener = (address, options) => openBrowser(address, { ...options, platform: 'linux' });
  // It goes on waiting: it takes the confirmation the owner then gives at the address.
  holds('first table: no browser can be opened', seenOf(world, await world.run([])));
});

/** A conversion whose answer is `body` text, `curl` exiting `exit`, as the runner hands it. */
const answeredWith = (body, status = 201, exit = 0) => () => ({ status: exit, timedOut: false, stderr: '', stdout: `${body}\n${status}` });

/** The process adapter's failure where the sink refused `event` of a call that ran, carrying its result. */
const refusedEvent = (event, { exit, stdout = '' }) => Object.assign(new Error(`the sink refused ${event}, so it went unrecorded: EIO`), {
  code: EVENT_REFUSED, result: { exit, timedOut: false, stdout: Buffer.from(stdout), stderr: Buffer.from('') }, unrecorded: [{ event, cause: new Error('EIO') }],
});

// proves R-GATE-46, R-GATE-86, R-GATE-90, R-GATE-127
test('the states ARCHITECTURE.md places and no live row names: each gives its required outcome', async (t) => {
  await t.test('the receiver cannot listen', async (t) => {
    const world = gateWorld(t);
    world.run.stand.receive = ({ form, refused }) => receiveConfirmation({ form, refused, serve: (options, handler) => {
      const server = tierServe(options, handler);
      server.listen = () => { process.nextTick(() => server.emit('error', new Error('listen EADDRINUSE: fixture'))); return server; };
      return server;
    } });
    holds('states: the receiver cannot listen', seenOf(world, await world.run([]), { why: /could not listen on 127\.0\.0\.1: listen EADDRINUSE: fixture/ }));
  });
  await t.test('the request never sent, curl not on the host', async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => { throw Object.assign(new Error('curl never started: spawn curl ENOENT'), { code: NOT_STARTED }); };
    holds('states: the request to create the App never sent', seenOf(world, await world.run([]), { why: /created no App[^\n]*never sent, as curl did not start/ }));
  });
  await t.test('a confirmed answer not whole', async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => { const app = world.run.stand.create(); return { ...conversion(app), status: 18, stdout: `${conversion(app).stdout.slice(0, 40)}\n201` }; };
    holds('states: a confirmed answer not whole', seenOf(world, await world.run([])));
  });
  for (const lacking of ['id', 'slug', 'owner', 'pem']) await t.test(`a whole answer lacking its ${lacking === 'pem' ? 'key' : lacking}`, async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => {
      const answer = JSON.parse(conversion(world.run.stand.create()).stdout.split('\n')[0]);
      delete answer[lacking];
      return answeredWith(JSON.stringify(answer))();
    };
    const done = await world.run([]);
    const app = world.run.stand.apps[0];
    const handed = [lacking !== 'id' && String(app.id), lacking !== 'slug' && app.slug, lacking !== 'owner' && app.login].filter(Boolean);
    holds(lacking === 'slug' || lacking === 'owner' ? 'states: a whole answer lacking the slug or the owner' : 'states: a whole answer lacking the id or the key, or holding a key that does not load', seenOf(world, done, { handed }));
  });
  await t.test('a whole answer holding a key that does not load', async (t) => {
    const world = gateWorld(t);
    world.run.stand.github = () => conversion({ ...world.run.stand.create(), pem: '-----BEGIN RSA PRIVATE KEY-----\nnot a key\n-----END RSA PRIVATE KEY-----\n' });
    const done = await world.run([]);
    const app = world.run.stand.apps[0];
    holds('states: a whole answer lacking the id or the key, or holding a key that does not load', seenOf(world, done, { handed: [String(app.id), app.slug, app.login] }));
  });
  const event = /the event sink refused to record call\.end of the request to create the gate App/;
  await t.test('the sink refusing call.end of the request to create the App, its answer confirmed and whole', async (t) => {
    const world = installingAtOnce(gateWorld(t, { seed: { owner: 'Organization' } }));
    world.run.stand.github = () => { throw refusedEvent('call.end', { exit: 0, stdout: conversion(world.run.stand.create()).stdout }); };
    holds('states: the sink refusing call.end of the request to create the App, its answer confirmed and whole', seenOf(world, await world.run([]), { event, page: ORG_FORM }));
  });
  await t.test('the sink refusing call.end of the request to create the App, its answer refused', async (t) => {
    const world = installingAtOnce(gateWorld(t, { seed: { owner: 'Organization' } }));
    world.run.stand.github = () => { throw refusedEvent('call.end', { exit: 0, stdout: `${JSON.stringify({ message: 'Not Found' })}\n404` }); };
    holds('states: the sink refusing call.end of the request to create the App, its answer refused', seenOf(world, await world.run([]), { event, status: 404, reason: /GitHub's reason: Not Found/ }));
  });
  for (const [name, exit] of [['that it opened the address', 0], ['that it could not', 1]]) {
    await t.test(`the sink refusing an event of the opener's command, the opener answering ${name}`, async (t) => {
      const world = installingAtOnce(gateWorld(t, { seed: { owner: 'Organization' } }));
      world.run.stand.opener = (address, options) => openBrowser(address, { ...options, platform: 'darwin', run: async () => { throw refusedEvent('command.end', { exit }); } });
      const done = await world.run([]);
      holds(`states: the sink refusing an event of the opener's command, the opener answering ${name}`, seenOf(world, done, { event: /the event sink refused to record command\.end of the opener's command/, page: ORG_FORM }));
      if (exit === 0) assert.ok(!noBrowserLine(seenOf(world, done)), 'a run whose opener opened the address said it could not');
    });
  }
  await t.test('GitHub\'s answer naming the owner by a login differing only in case', async (t) => {
    const world = installingAtOnce(gateWorld(t, { seed: { owner: 'Organization' } }));
    world.run.stand.github = () => {
      const app = { ...world.run.stand.create(), login: 'ACME' };
      world.run.stand.apps[world.run.stand.apps.length - 1] = app;
      return conversion(app);
    };
    holds('states: GitHub\'s answer naming the owner by a login differing only in case', seenOf(world, await world.run([])));
  });
});

/** A later run on `world`, read apart from the runs before it, as `seenOf` reads one. */
async function laterRun(world) {
  const from = mark(world);
  return seenOf(world, await world.run([]), { from });
}

// proves R-GATE-127, R-GATE-101, R-GATE-102, R-GATE-103, R-GATE-104, R-GATE-105, R-GATE-46, R-GATE-53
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
    await new Promise((resolve) => setImmediate(resolve));
    const ended = seenOf(world, undefined, { before });
    assert.equal(ended.seen.converted.length, 1, 'the premise: the run requested the App');
    world.run.stand.github = answer;
    holds(name.startsWith('never') ? 'second table: GitHub creating no App' : 'second table: GitHub creating the App after or before the run stopped', { ...ended, later: await laterRun(world) });
  });
});

// proves R-GATE-101, R-GATE-102, R-GATE-103, R-GATE-104, R-GATE-105, R-GATE-127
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
    holds('third table: a run that asks', await laterRun(world));
  });
});

// proves R-GATE-127, R-GATE-83, R-GATE-46, R-GATE-53, R-GATE-101
test('the run\'s order: each step "Before the run asks", "Opening the browser" and "From the answer to the first setting" give, in the stand-in\'s record and the output', async (t) => {
  const steps = [
    '1: the receiver, the opener and the question come after the last read "Before the run asks"',
    '2: a user\'s run says what R-GATE-101 has it say, naming the user\'s Apps page, before it names the confirmation address',
    '3: the confirmation address is named before the opener starts',
    '4: no read of the forge comes between asking and the request to create the App',
    '5: no other request comes between the request to create the App and its answer',
    '6: the App and where its owner deletes it are named before the first write of a setting',
  ];
  for (const [at, step] of steps.entries()) await t.test(step, async (t) => {
    const world = gateWorld(t);
    const done = await world.run([]);
    if (at === 5) assert.ok(writesOf(world.requests).length > 0, 'the premise: the run wrote a setting');
    holds(`order ${at + 1}`, seenOf(world, done));
  });
  await t.test('7: the key first where gate holds GATE_APP_PRIVATE_KEY, the App id first where it does not, and the second only once the first is confirmed', async (t) => {
    for (const [seed, first, second] of [
      [heldGate({ variables: {} }), 'secret set GATE_APP_PRIVATE_KEY', 'POST environments/gate/variables'],
      [heldGate({ secrets: [] }), 'PATCH environments/gate/variables/GATE_APP_ID', 'secret set GATE_APP_PRIVATE_KEY'],
      [{}, 'POST environments/gate/variables', 'secret set GATE_APP_PRIVATE_KEY'],
    ]) {
      const world = gateWorld(t, { seed });
      const done = await world.run([]);
      const refused = gateWorld(t, { seed, script: answering((request) => spelled(request) === first, refusal(403, 'Forbidden')) });
      const refusing = seenOf(refused, await refused.run([]));
      holds('order 7', seenOf(world, done, { first, second, refusing }));
    }
  });
});

// proves R-GATE-127, R-GATE-82, R-GATE-81
test('order rules 2 and 4: where two rows of the App table apply, a run that stops unsure does what that row gives, and any other run does what each row gives', async (t) => {
  // Rule 2, with a row creating an App: gate holding GATE_APP_ID alone ("creates an App as where gate holds neither"), and the forge refusing the later read after GitHub's answer names the App.
  await t.test('rule 2: one credential held alone, and a read refused after the answer names the App', async (t) => {
    let reads = 0;
    const world = gateWorld(t, { seed: heldGate({ secrets: [] }), script: (request) => (is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
    const before = world.forge().environments;
    const seen = seenOf(world, await world.run([]), { before });
    assert.equal(seen.seen.apps.length, 1, `the premise: the row for one credential alone created an App\n${seen.text}`);
    holds('order rule 2: one credential held alone, and a read refused after the answer names the App', seen);
  });
  // Rule 4, with a row creating an App: gate holding GATE_APP_PRIVATE_KEY alone, and the forge refusing the write of the first credential.
  await t.test('rule 4: one credential held alone, and the first credential\'s write refused', async (t) => {
    const world = gateWorld(t, { seed: heldGate({ variables: {} }), script: answering(KEY_WRITE, refusal(403, 'Forbidden')) });
    holds('order rule 4: one credential held alone, and the first credential\'s write refused', seenOf(world, await world.run([]), {
      refusedAs: /the secret GATE_APP_PRIVATE_KEY in gate: refused, 403: [^\n]*Forbidden/, unsent: ['GATE_APP_ID', 'GATE_APP_PRIVATE_KEY'],
    }));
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
    holds('order rule 4: no browser, and the App created under another account', seenOf(world, await world.run([])));
  });
  await t.test('rule 2: a refused write, then a read refused after it', async (t) => {
    let reads = 0;
    const world = gateWorld(t, { script: (request) => (is('POST environments/gate/deployment-branch-policies')(request) ? printed(403, 'Forbidden') : is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined) });
    const done = await world.run([]);
    holds('order rule 2: a refused write, then a read refused after it', seenOf(world, done));
    assert.doesNotMatch(done.text, /do not all hold/);
  });
});

/**
 * What `gate` holds before each creating run below, by the deployment-branch policy writes it has the
 * run send: absent, so the run writes the environment and adds the policy for main alone; holding a
 * policy for the branch release, so it adds main's and removes release's; and holding a policy for the
 * tag main, a name equal to the default branch's, so it adds the branch main's and removes the tag's.
 */
const POLICY_WRITES = {
  'an addition alone': { seed: {}, writes: ['PUT environments/gate', 'POST environments/gate/deployment-branch-policies'] },
  'an addition and a removal': {
    seed: heldGate({ branch_policies: [{ id: 7, name: 'release', type: 'branch' }], variables: {}, secrets: [] }),
    writes: ['POST environments/gate/deployment-branch-policies', 'DELETE environments/gate/deployment-branch-policies/7'],
  },
  'the removal of a tag\'s policy named as the default branch': {
    seed: heldGate({ branch_policies: [{ id: 8, name: 'main', type: 'tag' }], variables: {}, secrets: [] }),
    writes: ['POST environments/gate/deployment-branch-policies', 'DELETE environments/gate/deployment-branch-policies/8'],
  },
};

/** A script refusing, with a 503, the second read of GATE_APP_ID: the one after GitHub's answer names the App. */
const refusingLaterRead = () => {
  let reads = 0;
  return (request) => (is(VARIABLE_READ)(request) && (reads += 1) === 2 ? printed(503, 'Service Unavailable') : undefined);
};

// proves R-GATE-84, R-GATE-91
test('first table: a creating run the forge refuses a read after GitHub\'s answer names the App lists each setting write it sent once, with its operation and the answer it observed, and no write it did not send', async (t) => {
  for (const [name, { seed, writes }] of Object.entries(POLICY_WRITES)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed, script: refusingLaterRead() });
    const before = world.forge().environments;
    const done = await world.run([]);
    assert.equal(world.run.stand.apps.length, 1, `the premise: the run created an App\n${done.text}`);
    assert.deepEqual(writesOf(world.requests), writes, 'the premise: the setting writes before the refused read');
    holds('first table: the forge refusing the later read after GitHub\'s answer names the App, claiming nothing of a setting holding', seenOf(world, done, { before }));
  });
});

// proves R-GATE-84, R-GATE-91
test('R-GATE-106: a creating run whose setting write after GitHub\'s answer stays unconfirmed, by a status that confirms nothing or no answer, lists each setting write it sent once, with its operation and the answer it observed', async (t) => {
  const { seed, writes } = POLICY_WRITES['an addition and a removal'];
  for (const [name, answer] of [['a 502', printed(502, 'Bad Gateway')], ['no answer', TIMED_OUT]]) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed, script: answering(is('DELETE environments/gate/deployment-branch-policies/7'), answer) });
    const before = world.forge().environments;
    const done = await world.run([]);
    assert.equal(world.run.stand.apps.length, 1, `the premise: the run created an App\n${done.text}`);
    assert.deepEqual(writesOf(world.requests), writes, 'the premise: the removal the last setting write sent');
    holds('R-GATE-106: a setting write after GitHub\'s answer unconfirmed, in a creating run', seenOf(world, done, { before }));
  });
});

// proves R-GATE-84, R-GATE-91
test('order rule 2: a creating run meeting a refused write and then a later write left unconfirmed lists each setting write it sent once, with its operation and the answer it observed', async (t) => {
  const world = gateWorld(t, {
    seed: POLICY_WRITES['the removal of a tag\'s policy named as the default branch'].seed,
    script: (request) => (is('POST environments/gate/deployment-branch-policies')(request) ? printed(403, 'Forbidden') : is('POST environments/gate/variables')(request) ? TIMED_OUT : undefined),
  });
  const before = world.forge().environments;
  const done = await world.run([]);
  assert.equal(world.run.stand.apps.length, 1, `the premise: the run created an App\n${done.text}`);
  assert.deepEqual(writesOf(world.requests), [...POLICY_WRITES['the removal of a tag\'s policy named as the default branch'].writes, 'POST environments/gate/variables'], 'the premise: the refused addition, then the writes after it');
  holds('order rule 2: a refused write, then a later write unconfirmed, in a creating run', seenOf(world, done, { before }));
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

/** When a wait's clock is moved and read, in milliseconds. */
const SECOND = 1000;
const MINUTE = 60 * SECOND;

/**
 * A run on `world` given `args`, started and left to go as far as it can with the clock still: until it
 * has ended, or holds a timer. A creating run holds one before GitHub converts its confirmation, for the
 * hour that confirmation has, so there only a timer held after it counts. `at` is the clock's time as the
 * run ended, `elapsed` its elapsed time, and `failure` what it threw. The world's own `pause` moves its clock on by itself, so the run
 * is given one that holds a timer until the test moves the clock.
 */
async function started(world, args = []) {
  const { clock } = world.world.host;
  clock.pause = (delay) => (delay <= 0 ? Promise.resolve() : new Promise((resolve) => clock.schedule(resolve, delay)));
  const run = { world, from: mark(world), clock, ended: false };
  const stop = (outcome) => Object.assign(run, outcome, { ended: true, at: run.clock.now(), elapsed: run.clock.elapsed() });
  world.run(args).then((done) => stop({ done }), (failure) => stop({ failure }));
  await still(run);
  return run;
}

/** Settles once `run` has ended or holds a timer, as `started` gives it. */
async function still(run) {
  const { stand } = run.world.run;
  const since = (name) => stand[name].length - run.from[name];
  const waits = () => run.clock.pending() > 0 && (since('converted') > 0 || (since('opened') === 0 && run.world.requests.length > run.from.requests));
  while (!run.ended && !waits()) await new Promise((resolve) => setImmediate(resolve));
}

/** Moves the clock of `run` on until `at` milliseconds have elapsed, stopping at the last millisecond before each second and at each second, until the run ends. */
async function drivenTo(run, at) {
  for (let second = Math.floor(run.clock.elapsed() / SECOND) + 1; !run.ended && second * SECOND <= at; second += 1) {
    for (const to of [second * SECOND - 1, second * SECOND]) {
      if (!run.ended) await run.clock.advance(to);
      await still(run);
    }
  }
}

/** The line in which `run` names where to install its App: its text, the time it was said at, and its place in the stand-in's log. */
function installLine(run) {
  const { stand } = run.world.run;
  const at = stand.said.findIndex((line, k) => k >= run.from.said && namesInstall(line, stand.apps.at(-1).slug));
  assert.ok(at >= 0, `the run named no page to install the App at\n${[...stand.said, run.done?.text ?? ''].join('\n')}`);
  return { at: stand.times[at], logged: stand.log.indexOf(`said ${stand.said[at]}`) };
}

/** `run` as the facts read it, with its reads of the installation, once driven past any hour it holds. */
async function ended(run) {
  await drivenTo(run, run.clock.elapsed() + 2 * HOUR);
  assert.ok(run.ended, 'the premise: the run ended');
  const seen = seenOf(run.world, run.done, { from: run.from });
  if (seen.seen.log.includes('curl installation')) FACT['never says it did not check whether the App is installed'](seen);
  return seen;
}

/** A creating run on `world` driven to its end, whose reads `answer` answers where given, with the start of its wait. */
async function waited(world, answer) {
  if (answer) world.run.stand.installation = answer;
  const run = await started(world);
  const seen = await ended(run);
  return { ...seen, run, start: installLine(run).at, reads: world.run.stand.installationReads };
}

/** Checks each fact `facts` names of `c`, as `FACT` holds it. */
const facts = (c, names) => { for (const name of names) FACT[name](c); };

/** The lines a run gives where the forge answered its write of the ruleset with 422, for the App `id`: that the forge can refuse it, and how to finish. */
const CAN_REFUSE = (id) => `GitHub can refuse this ruleset where the App ${id} is not installed on ${REPO}: install the App there, ${AGAIN}`;
const LISTS_APPS = (page = USER_APPS) => `GitHub lists the Apps acme owns at ${page}`;
/** The line saying a run that ended its wait having seen no installation wrote no ruleset, by how it ended, and the one telling the owner how to finish. */
const WROTE_NONE = { hour: (app) => `it saw no installation of the App ${app.slug} on ${REPO}, so it wrote no ruleset requiring rigger/gate`, unsure: () => 'wrote no ruleset requiring rigger/gate' };
const INSTALL_AGAIN = (app) => `install the App ${app.slug} on ${REPO} alone, at ${installPage(app.slug)}, ${AGAIN}`;
/** The line on ruleset 21, which an earlier run wrote, still requiring rigger/gate from another App. */
const STILL_REQUIRES = 'the ruleset "ruleset 21" (21) still requires rigger/gate from another App, so merges stay blocked until a later run changes it';

/** Asserts `report` holds each of `lines`, whole and once, at whatever indent. */
const holdsLines = (report, lines) => { for (const line of lines) assert.equal(report.split('\n').filter((each) => each.trim() === line).length, 1, `${line}\n---\n${report}`); };

/** Asserts `report` says nothing of a refusal for want of an installation. */
const saysNoCanRefuse = (report) => assert.doesNotMatch(report, /can refuse this ruleset|GitHub lists the Apps/);

/**
 * Later runs given no App id in the checkout of `world`: each keeps the App, sends no request to create one
 * and no read of the installation, and sends one write of the ruleset. While the App is not installed
 * that write is refused, and the run says how to finish and exits non-zero. Once it is, the run exits 0
 * with every setting holding. Each ends with the clock still.
 */
async function keptLater({ world, app }) {
  const { stand } = world.run;
  const before = credentialsHeld(world);
  const later = async (exits) => {
    const run = await started(world);
    assert.ok(run.ended, 'the later run waits');
    const c = seenOf(world, run.done, { from: run.from, app });
    facts(c, ['asks nothing', 'sends no request to create the App', 'writes no GATE_APP_PRIVATE_KEY', 'names the App it keeps', exits]);
    assert.match(c.text, new RegExp(`cannot tell whether the App ${app.id} is installed`));
    assert.ok(!c.seen.log.includes('curl installation'), 'the later run read the installation');
    assert.equal(rulesetWrites(c.seen.requests).length, 1, 'the later run did not write the ruleset once');
    assert.deepEqual(credentialsHeld(world), before);
    return c;
  };
  if (!stand.installed(app.id)) {
    const { report } = await later('exits non-zero');
    holdsLines(report, [CAN_REFUSE(app.id), LISTS_APPS()]);
    stand.install([REPO], app);
  }
  saysNoCanRefuse((await later('exits 0')).report);
  assert.ok(world.forge().rulesets.some(({ enforcement, rules }) => enforcement === 'active' && rules.some(({ parameters }) => parameters?.required_status_checks?.some(({ context, integration_id: pin }) => context === 'rigger/gate' && pin === app.id))), 'no active ruleset requires rigger/gate from the App');
  assert.deepEqual({ id: before.id, sent: before.sent }, { id: String(app.id), sent: app.pem }, 'both credentials do not name the App');
}

/** Answers for a read of the installation: GitHub's statuses, a command L0's timeout ended, and the time a read takes on `world`'s clock. */
const said = (status, message) => ({ status: 0, timedOut: false, stderr: '', stdout: `${JSON.stringify({ message })}\n${status}` });
const taking = (world, ms, answer) => async (...read) => {
  const { clock } = world.world.host;
  await clock.advance(clock.elapsed() + ms);
  return typeof answer === 'function' ? answer(...read) : answer;
};

// proves R-GATE-108, R-GATE-113, R-GATE-115, R-GATE-127
test('a creating run on a user\'s repository whose settings hold, the App shown installed five minutes in: it names where to install the App before its first read, still waits a second after, ends on the first read that shows the App, reads no more, and exits 0', async (t) => {
  const world = gateWorld(t);
  world.run.stand.installation = ({ at }) => (at >= 5 * MINUTE ? INSTALLED(world.run.stand.apps[0].id) : NOT_INSTALLED);
  const run = await started(world);
  const { at: start, logged } = installLine(run);
  assert.ok(logged < world.run.stand.log.indexOf('curl installation'), 'the page was not named before the first read');
  await drivenTo(run, start + SECOND);
  assert.ok(!run.ended, 'the run ended within a second of its settings holding');
  const c = await ended(run);
  facts(c, [...SETTINGS, 'says it saw the App installed on the repository', 'exits 0']);
  assert.equal(run.at, start + 5 * MINUTE);
  // Read 1 as the wait begins and one each 10 seconds: the 31st is five minutes in.
  await sendsOnlyRulesetAfter(world, 31);
});

// proves R-GATE-113, R-GATE-114, R-GATE-116
test('the clock moved five minutes between the last setting\'s answer and the line naming the page: the wait lasts one hour from that line, and no less and no more', async (t) => {
  const world = gateWorld(t);
  const { stand } = world.run;
  const { clock } = world.world.host;
  stand.owner = () => {};
  const { say } = stand.sides;
  stand.sides.say = (line) => {
    if (line.includes('/installations/new')) clock.advance(clock.now() + 5 * MINUTE);
    say(line);
  };
  const run = await started(world);
  const { at: start } = installLine(run);
  // The last setting's answer as the stand-in gave it, whenever the run printed its line.
  const settled = stand.answered.at(-1);
  assert.deepEqual({ last: spelled(settled), status: settled.status }, { last: 'POST actions/policies', status: 0 }, 'the premise: the event policy is the last setting before the wait, confirmed');
  assert.equal(start - settled.at, 5 * MINUTE, 'the page was not named five minutes after the last setting was confirmed');
  assert.equal(stand.installationReads[0].at, start, 'the first read did not start as the wait began');
  await drivenTo(run, start + HOUR - SECOND);
  await run.clock.advance(start + HOUR - 1);
  await still(run);
  assert.ok(!run.ended, 'the wait ended before its hour');
  await run.clock.advance(start + HOUR);
  await still(run);
  assert.ok(run.ended, 'the wait outlasted its hour');
  facts(await ended(run), ['says it saw no installation, and no cause', ...REMAINS_KEPT]);
});

// proves R-GATE-114
test('the schedule of a wait\'s reads: the first as it begins, each later one 10 seconds after the answer before it, one exactly 10 seconds before the hour and none after that, 360 at most, and none after one shows the App installed', async (t) => {
  const every = (gap, count, first = 0) => Array.from({ length: count }, (_, k) => first + k * gap * SECOND);
  const cases = {
    // Each answer at once: 0 to 3,590 seconds, the last exactly 10 seconds before the hour.
    'every answer none, at once': { took: () => 0, starts: every(10, 360), ends: HOUR },
    // Each answer 3 seconds after its read: 13 seconds apart, the last at 3,588.
    'every answer none, after 3 seconds': { took: () => 3 * SECOND, starts: every(13, 277), ends: HOUR },
    // The first answer after 5 seconds: 15, 25, … 3,585, and the next would start at 3,595.
    'the first answer after 5 seconds': { took: (n) => (n === 1 ? 5 * SECOND : 0), starts: [0, ...every(10, 358, 15 * SECOND)], ends: HOUR },
    'the 31st read showing the App': { took: () => 0, seen: 31, starts: every(10, 31), ends: 300 * SECOND },
  };
  for (const [name, { took, seen, starts, ends }] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t);
    const c = await waited(world, async (read, n) => taking(world, took(n), n === seen ? INSTALLED(world.run.stand.apps[0].id) : NOT_INSTALLED)());
    assert.deepEqual(c.reads.map(({ at }) => at - c.start), starts);
    assert.ok(c.reads.length <= 360);
    assert.equal(c.run.at - c.start, ends);
    facts(c, seen ? ['says it saw the App installed on the repository', 'exits 0'] : ['says it saw no installation, and no cause', 'exits non-zero']);
    await (seen ? sendsOnlyRulesetAfter(world, seen) : sendsNothingAfter(world, 'curl installation', starts.length));
  });
});

// proves R-GATE-114, R-GATE-116
test('the clock found past the hour, or in its last 10 seconds, as the 10 seconds between two reads end, as after the host slept: no further read starts, and the run says it saw no installation once the hour has passed', async (t) => {
  for (const [name, wakes, ends] of [['an hour past the hour', 2 * HOUR, 2 * HOUR], ['at the hour', HOUR, HOUR], ['a millisecond into the last 10 seconds', HOUR - 10 * SECOND + 1, HOUR], ['a second before the hour', HOUR - SECOND, HOUR]]) await t.test(name, async (t) => {
    const world = gateWorld(t);
    world.run.stand.installation = () => (world.run.stand.installationReads.length === 1 ? NOT_INSTALLED : INSTALLED(world.run.stand.apps[0].id));
    const run = await started(world);
    const { at: start } = installLine(run);
    await run.clock.advance(start + wakes);
    await still(run);
    assert.equal(run.ended, wakes >= HOUR, 'the run ended before its hour, or went on after it');
    const c = await ended(run);
    assert.equal(run.at, start + ends);
    assert.equal(world.run.stand.installationReads.length, 1, 'a read started once the host woke');
    facts(c, ['says it saw no installation, and no cause', ...REMAINS_KEPT]);
  });
});

/** `answer` to a read that takes `ms`, the clock on `world` set `by` milliseconds halfway through it. */
const settingDuring = async (world, by, ms, answer) => {
  const { clock } = world.world.host;
  await clock.advance(clock.elapsed() + ms / 2);
  clock.set(by);
  return taking(world, ms / 2, answer)();
};

/** A creating run on `world` driven to its end, the clock set `by` milliseconds once `after` have elapsed, between two of its reads, which `answer` answers. */
async function setBetween(world, after, by, answer) {
  world.run.stand.installation = answer;
  const run = await started(world);
  await drivenTo(run, after);
  assert.ok(!run.ended, 'the premise: the run was waiting as the clock was set');
  world.world.host.clock.set(by);
  return { ...await ended(run), run, reads: world.run.stand.installationReads };
}

/** Asserts `c` stopped unsure on its last read, the `nth`, with its first line as `named` gives it, and sent nothing after it. */
async function stoppedAt(c, nth, named) {
  assert.match(c.report.split('\n')[0], /^rigger setup-gate: stopped unsure: [^\n]*\binstallation\b/);
  assert.match(c.report.split('\n')[0], named);
  facts(c, ['says it saw no installation, and no cause', 'exits non-zero']);
  await sendsNothingAfter(c.world, 'curl installation', nth);
}

/** What a read started after the clock was set can meet, and how the run then ends: `ms` after that read started. */
const AFTER_THE_SET = {
  'showing the App': { reply: (world) => INSTALLED(world.run.stand.apps[0].id), ms: 0 },
  'refused': { reply: () => said(403, 'Forbidden'), ms: 0, named: /HTTP status 403/ },
  'unanswered at its 60 seconds': { reply: (world) => taking(world, MINUTE, TIMED_OUT)(), ms: MINUTE, named: /no answer by its deadline/ },
};

// proves R-GATE-114, R-GATE-116
test('the clock set back between two reads: the wait still lasts one hour of elapsed time and 360 reads, none in its last 10 seconds, and a later read counts as its answer has it', async (t) => {
  for (const [name, after, by] of [['10 seconds, in the first pause', 5 * SECOND, -10 * SECOND], ['8 minutes, later', 1005 * SECOND, -8 * MINUTE], ['2 hours, later', 1005 * SECOND, -2 * HOUR]]) {
    await t.test(`${name}, every answer none`, async (t) => {
      const c = await setBetween(gateWorld(t), after, by, () => NOT_INSTALLED);
      assert.deepEqual(c.reads.map(({ elapsed }) => elapsed), Array.from({ length: 360 }, (_, k) => k * 10 * SECOND));
      assert.equal(c.reads.at(-1).timeout, 10 * SECOND, 'the last read was not bounded by the hour of elapsed time');
      assert.equal(c.run.elapsed, HOUR);
      facts(c, ['says it saw no installation, and no cause', ...REMAINS_KEPT]);
      await sendsNothingAfter(c.world, 'curl installation', 360);
    });
    const next = Math.ceil(after / (10 * SECOND)) + 1;
    for (const [met, { reply, ms, named }] of Object.entries(AFTER_THE_SET)) await t.test(`${name}, the next read ${met}`, async (t) => {
      const world = gateWorld(t);
      const c = await setBetween(world, after, by, (read, n) => (n < next ? NOT_INSTALLED : reply(world)));
      assert.equal(c.run.elapsed, (next - 1) * 10 * SECOND + ms);
      if (named) return stoppedAt(c, next, named);
      facts(c, ['says it saw the App installed on the repository', 'exits 0']);
      await sendsOnlyRulesetAfter(world, next);
    });
  }
});

// proves R-GATE-114, R-GATE-115, R-GATE-116
test('the clock set back 2 hours while a read is unanswered: an answer before the hour of elapsed time counts as it stands and the wait still ends by that hour, and one as that hour passes stops the run unsure, whatever it is', async (t) => {
  const during = (t, nth, ms, answer) => {
    const world = gateWorld(t);
    return waited(world, (read, n) => (n === nth ? settingDuring(world, -2 * HOUR, ms, answer(world)) : NOT_INSTALLED));
  };
  const shown = (world) => INSTALLED(world.run.stand.apps[0].id);
  await t.test('before the hour, a 404', async (t) => {
    const c = await during(t, 5, 3 * SECOND, () => NOT_INSTALLED);
    // 0 to 40 seconds, the last answered at 43, then 53, 63, … 3,583.
    assert.deepEqual(c.reads.map(({ elapsed }) => elapsed), [0, 10, 20, 30, 40, ...Array.from({ length: 354 }, (_, k) => 53 + 10 * k)].map((second) => second * SECOND));
    assert.equal(c.run.elapsed, HOUR);
    facts(c, ['says it saw no installation, and no cause', ...REMAINS_KEPT]);
  });
  await t.test('before the hour, a 200 naming the App', async (t) => {
    const c = await during(t, 5, 3 * SECOND, shown);
    assert.equal(c.run.elapsed, 43 * SECOND);
    facts(c, ['says it saw the App installed on the repository', 'exits 0']);
    await sendsOnlyRulesetAfter(c.world, 5);
  });
  await t.test('before the hour, a 403', async (t) => {
    const c = await during(t, 5, 3 * SECOND, () => said(403, 'Forbidden'));
    assert.equal(c.run.elapsed, 43 * SECOND);
    await stoppedAt(c, 5, /HTTP status 403/);
  });
  await t.test('its command ended by its 60 seconds', async (t) => {
    const c = await during(t, 5, MINUTE, () => TIMED_OUT);
    assert.equal(c.run.elapsed, 100 * SECOND);
    await stoppedAt(c, 5, /failed: /);
  });
  for (const [name, answer, named] of [['a 200 naming the App', shown, /no answer as the hour passed/], ['a 404', () => NOT_INSTALLED, /no answer as the hour passed/], ['a 403', () => said(403, 'Forbidden'), /failed: /], ['nothing, its command ended by its timeout', () => TIMED_OUT, /failed: /]]) {
    await t.test(`as the hour passes, ${name}`, async (t) => {
      const c = await during(t, 360, 10 * SECOND, answer);
      assert.equal(c.run.elapsed, HOUR);
      assert.equal(c.reads.at(-1).timeout, 10 * SECOND, 'the last read was not bounded by the hour');
      await stoppedAt(c, 360, named);
    });
  }
});

// proves R-GATE-114, R-GATE-116
test('the clock set forward between two reads: the wait ends early, once the clock shows the hour passed, with no read in the last 10 seconds it shows, and a later read counts as its answer has it', async (t) => {
  for (const [name, after, by, reads, ends] of [
    // The clock then runs 1,200 seconds ahead: its 3,590th second is 2,390 elapsed.
    ['20 minutes', 1005 * SECOND, 20 * MINUTE, 240, 2400 * SECOND],
    ['2 hours', 605 * SECOND, 2 * HOUR, 61, 610 * SECOND],
    // The next read, at 1,010, starts as the clock shows exactly 10 seconds left.
    ['to 10 seconds before the hour as the next read is due', 1005 * SECOND, 2580 * SECOND, 102, 1020 * SECOND],
    ['to a millisecond past that', 1005 * SECOND, 2580 * SECOND + 1, 101, 1020 * SECOND - 1],
  ]) await t.test(`${name}, every answer none`, async (t) => {
    const c = await setBetween(gateWorld(t), after, by, () => NOT_INSTALLED);
    assert.deepEqual(c.reads.map(({ elapsed }) => elapsed), Array.from({ length: reads }, (_, k) => k * 10 * SECOND));
    assert.ok(c.reads.every(({ at }) => at <= HOUR - 10 * SECOND), 'a read started in the last 10 seconds the clock shows');
    assert.equal(c.run.elapsed, ends);
    facts(c, ['says it saw no installation, and no cause', ...REMAINS_KEPT]);
    await sendsNothingAfter(c.world, 'curl installation', reads);
  });
  for (const [met, { reply, ms, named }] of Object.entries(AFTER_THE_SET)) await t.test(`20 minutes, the next read ${met}`, async (t) => {
    const world = gateWorld(t);
    const c = await setBetween(world, 1005 * SECOND, 20 * MINUTE, (read, n) => (n < 102 ? NOT_INSTALLED : reply(world)));
    assert.equal(c.run.elapsed, 1010 * SECOND + ms);
    if (named) return stoppedAt(c, 102, named);
    facts(c, ['says it saw the App installed on the repository', 'exits 0']);
    await sendsOnlyRulesetAfter(world, 102);
  });
});

// proves R-GATE-114, R-GATE-116
test('the clock set forward past a read\'s deadline while that read is unanswered: the run stops unsure and says the read had no answer by its deadline, whatever its command returns', async (t) => {
  const answers = { 'a 200 naming the App': (world) => INSTALLED(world.run.stand.apps[0].id), 'a 404': () => NOT_INSTALLED, 'a 403': () => said(403, 'Forbidden'), 'nothing, ended by its timeout': () => TIMED_OUT };
  for (const [name, by] of [['a minute', MINUTE], ['2 hours', 2 * HOUR]]) for (const [returned, answer] of Object.entries(answers)) await t.test(`${name}, the command then returning ${returned}`, async (t) => {
    const world = gateWorld(t);
    const c = await waited(world, (read, n) => (n === 2 ? settingDuring(world, by, 2 * SECOND, answer(world)) : NOT_INSTALLED));
    assert.equal(c.run.elapsed, 12 * SECOND);
    await stoppedAt(c, 2, /no answer by its deadline/);
  });
});

// proves R-GATE-84, R-GATE-87
test('a read of the installation that fails: the run\'s first line names that read and says how it failed, never that GitHub refused it, and the run exits non-zero', async (t) => {
  const never = () => { throw Object.assign(new Error('curl never started: spawn curl ENOENT'), { code: NOT_STARTED }); };
  for (const [name, answer, says] of [
    ['a 403', () => said(403, 'Forbidden'), /\bHTTP status 403$/],
    ['curl exiting with no HTTP status', () => ({ status: 6, timedOut: false, stderr: '', stdout: '\n000' }), /\bcurl's exit 6 and no HTTP status$/],
    ['no answer by the deadline', (world) => taking(world, MINUTE, TIMED_OUT)(), /\bno answer by its deadline$/],
    ['curl never starting', never, /\bnever sent\b/],
  ]) await t.test(name, async (t) => {
    const world = gateWorld(t);
    const c = await waited(world, () => answer(world));
    const [first] = c.report.split('\n');
    assert.match(first, /^rigger setup-gate: stopped unsure: the read of the App's installation on acme\/widgets failed: /);
    assert.match(first, says);
    assert.doesNotMatch(c.text, /GitHub refused/);
    facts(c, ['exits non-zero']);
  });
});

// proves R-GATE-114
test('the real host\'s elapsed time is in whole milliseconds, and setting its clock does not move it', (t) => {
  let monotonic = 1234.9;
  t.mock.method(performance, 'now', () => monotonic);
  t.mock.method(Date, 'now', () => 9_000_000);
  assert.equal(REAL_CLOCK.elapsed(), 1234);
  Date.now.mock.mockImplementation(() => 0);
  assert.equal(REAL_CLOCK.elapsed(), 1234);
  monotonic = 2234.9;
  assert.equal(REAL_CLOCK.elapsed(), 2234);
});

/**
 * A setting write as the unsure list names it: its setting, and for a policy, a ruleset or an event policy
 * whether it adds, removes, creates or changes one. The variable's line is read against the write sent, by
 * the name and value in its body (`settingWritten`), not against a name this oracle gives.
 */
const LISTED = [
  [/^PUT environments\/gate$/, /^the environment gate\b/],
  [/^POST environments\/gate\/deployment-branch-policies$/, /^the deployment-branch policy admitting main in gate\b/],
  [/^DELETE environments\/gate\/deployment-branch-policies\/6$/, /^the removal of the deployment-branch policy for the tag main from gate\b/],
  [/^POST environments\/gate\/variables$/, (line, request) => settingNamed(line.slice(0, answerShown(line)?.at ?? line.length)) === settingWritten(request)],
  [/^secret set GATE_APP_PRIVATE_KEY$/, /^the secret GATE_APP_PRIVATE_KEY in gate\b/],
  [/^POST actions\/policies$/, /^the Actions event policy "rigger gate events":/],
  [/^PUT actions\/policies\/41$/, /^the Actions event policy "policy 41" \(41\):/],
  [/^POST rulesets$/, /^the ruleset "rigger gate" requiring rigger\/gate on the default branch:/],
  [/^PUT rulesets\/21$/, /^the ruleset "ruleset 21" \(21\), active and requiring rigger\/gate\b/],
];

/** Asserts the unsure list of `c` is its request to create the App and each setting write the stand-in received, each once, in the order sent and confirmed, the last with the answer `last`, and nothing else (R-GATE-84). */
function listsWhatItSent(c, last = 'confirmed') {
  const depth = (line) => /^ */.exec(line)[0].length;
  const lines = c.report.split('\n');
  const header = lines.findIndex((line) => line.endsWith('with the answer it observed:'));
  assert.ok(header >= 0, c.report);
  const listed = lines.filter((line) => depth(line) > depth(lines[header])).map((line) => line.trim());
  const naming = c.seen.requests.filter((request) => writesOf([request]).length > 0).map((request) => {
    const write = spelled(request);
    const named = LISTED.find(([spelledAs]) => spelledAs.test(write))?.[1] ?? assert.fail(`no name for ${write}`);
    return typeof named === 'function' ? { test: (line) => named(line, request), toString: () => settingWritten(request) } : named;
  });
  const expected = [/^the request to create the gate App:/, ...naming];
  assert.equal(listed.length, expected.length, c.report);
  for (const [k, line] of listed.entries()) assert.ok(expected[k].test(line) && line.endsWith(`: ${k === listed.length - 1 ? last : 'confirmed'}`), `${line}\n${expected[k]}`);
}

// proves R-GATE-116, R-GATE-114, R-GATE-127
test('a read of the installation GitHub refuses, or leaves unanswered at its 60 seconds or as the hour passes: the run stops unsure at once, names that read, lists what it sent, says it saw no installation and no cause, reads no more, and exits non-zero', async (t) => {
  const seenLate = (world) => INSTALLED(world.run.stand.apps[0].id);
  const cases = {
    'a 403': { answer: () => said(403, 'Forbidden'), named: /HTTP status 403/, ends: 0 },
    'a 503': { answer: () => said(503, 'Service Unavailable'), named: /HTTP status 503/, ends: 0 },
    'a 403 after a 404': { answer: (world) => (read, n) => (n === 1 ? NOT_INSTALLED : said(403, 'Forbidden')), named: /HTTP status 403/, ends: 10 * SECOND, refused: 2 },
    'a command that printed no status': { answer: () => ({ status: 7, timedOut: false, stderr: '', stdout: '\n000' }), named: /no HTTP status/, ends: 0 },
    'its deadline passing, the command then returning a 200 naming the App': { answer: (world) => taking(world, MINUTE, seenLate(world)), named: /no answer by its deadline/, ends: MINUTE },
    'its deadline passing, the command ended by its timeout': { answer: (world) => taking(world, MINUTE, TIMED_OUT), named: /no answer by its deadline/, ends: MINUTE },
    // The 360th read starts 10 seconds before the hour, and is unanswered as it passes, whatever its command then returns.
    ...Object.fromEntries([['a 200 naming the App', seenLate], ['a 404', () => NOT_INSTALLED], ['nothing, ended by its timeout', () => TIMED_OUT]].map(([name, late]) => [
      `the hour passing, the command then returning ${name}`, { answer: (world) => (read, n) => (n === 360 ? taking(world, 10 * SECOND, late(world))() : NOT_INSTALLED), named: /no answer by its deadline/, ends: HOUR, last: 10 * SECOND, refused: 360 },
    ])),
  };
  for (const [name, { answer, named, ends, last, refused = 1 }] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t);
    world.run.stand.installation = (...read) => { const held = answer(world); return typeof held === 'function' ? held(...read) : held; };
    const c = await waited(world);
    assert.equal(c.run.at - c.start, ends);
    if (last) assert.equal(c.reads.at(-1).timeout, last, 'the last read was not bounded by the hour');
    assert.match(c.report, /^rigger setup-gate: stopped unsure: [^\n]*\binstallation\b/);
    assert.match(c.report.split('\n')[0], named);
    facts(c, ['says it saw no installation, and no cause', 'says it cannot tell what state the repository and the App are in', 'exits non-zero']);
    listsWhatItSent(c);
    await sendsNothingAfter(world, 'curl installation', refused);
  });
  await t.test('after a removal and a change of an event policy, a ruleset left to change', async (t) => {
    const seed = { ...heldGate({ variables: {}, secrets: [], branch_policies: [{ id: 5, name: 'main', type: 'branch' }, { id: 6, name: 'main', type: 'tag' }] }), ...rulesetSeed(21, { checks: [check(OTHER_APP)] }), policies: [policy(41, { enforcement: 'disabled' })] };
    const world = await keptWorld(t, { seed }, [['ruleset', 21], ['policy', 41]]);
    const c = await waited(world, () => said(403, 'Forbidden'));
    assert.deepEqual(writesOf(c.seen.requests), ['DELETE environments/gate/deployment-branch-policies/6', 'POST environments/gate/variables', 'secret set GATE_APP_PRIVATE_KEY', 'PUT actions/policies/41'], 'the premise: a removal and a change, and no change of the ruleset');
    listsWhatItSent(c);
    await sendsNothingAfter(world, 'curl installation');
  });
});

/** Each write of a ruleset among `requests`, and each request the stand-in received after the last read of the installation in `c`. */
const rulesetWrites = (requests) => writesOf(requests).filter((write) => /rulesets/.test(write));
const afterLastRead = ({ seen: { log } }) => log.slice(log.lastIndexOf('curl installation') + 1).filter(REQUEST);

/** What an earlier run left: the ruleset 21, active on `main` and requiring rigger/gate from another App, and the fact that `rigger setup-gate` wrote it. */
const OLDER_RULESET = [rulesetSeed(21, { checks: [check(OTHER_APP)] }), [['ruleset', 21]]];

// proves R-GATE-126, R-GATE-127, R-GATE-20, R-GATE-14, R-GATE-108, R-GATE-115
test('a first run on a user\'s repository, public and private, the first read of the installation answered 404 and a later one showing the App: it writes its ruleset once, after that later read, sends nothing after it, says it saw the App installed, and exits 0', async (t) => {
  const [older, kept] = OLDER_RULESET;
  for (const [visibility, before] of [['PUBLIC', 'POST actions/policies'], ['PRIVATE', 'secret set GATE_APP_PRIVATE_KEY']]) {
    for (const [name, seed, created, write] of [['creating the ruleset', {}, [], 'POST rulesets'], ['changing one an earlier run wrote', older, kept, 'PUT rulesets/21']]) await t.test(`${visibility}, ${name}`, async (t) => {
      const world = await keptWorld(t, { seed: { visibility, ...seed } }, created);
      const c = await waited(world, (read, n) => (n < 3 ? NOT_INSTALLED : INSTALLED(world.run.stand.apps[0].id)));
      assert.equal(c.reads.length, 3, c.text);
      assert.deepEqual(rulesetWrites(c.seen.requests), [write], 'the run did not write its ruleset once');
      assert.deepEqual(afterLastRead(c), [`forge ${write}`], 'the ruleset was not the one request after the read that shows the App');
      assert.equal(writesOf(c.seen.requests).at(-2), before, 'the last write before the wait');
      facts(c, ['says it saw the App installed on the repository', 'exits 0']);
      await sendsNothingAfter(world, `forge ${write}`);
      const [held, ...others] = world.forge().rulesets;
      assert.deepEqual([held.enforcement, held.rules.flatMap((rule) => rule.parameters.required_status_checks), others], ['active', [{ context: 'rigger/gate', integration_id: c.app.id }], []]);
    });
  }
});

test('the check of what a wait saw takes only the condition the instruction ends in for no claim: output that says the App is not installed, or gives a cause, still fails it with that phrase present', () => {
  const app = { slug: 'gate-app-1' };
  const output = [WROTE_NONE.hour(app), INSTALL_AGAIN(app)].join('\n');
  assert.ok(output.includes(AGAIN) && saysNone(output), output);
  for (const claim of ['the App gate-app-1 is not installed there', `the App is not installed; ${AGAIN}`, 'the owner never installed the App']) assert.ok(!saysNone(`${output}\n  ${claim}`), claim);
  assert.ok(!saysNone(output.replace(', so it wrote', ' because the owner declined, so it wrote')), 'a cause');
  assert.ok(!saysNone(output.replace(AGAIN, `as it is not installed, ${AGAIN}`)), 'a claim on the instruction\'s own line');
});

test('the stand-in refuses with 422 a creation and a change of a ruleset pinned to an App the run created, after the run has named the installation page and before a read shows the App installed, and accepts each after one has', async (t) => {
  for (const [name, seed, kept, write] of [['a creation', {}, [], (side, body) => side.createRuleset(body)], ['a change', ...OLDER_RULESET, (side, body) => side.changeRuleset(21, body)]]) await t.test(name, async (t) => {
    const world = await keptWorld(t, { seed }, kept);
    const { stand } = world.run;
    const answers = [];
    // Sent by the test as the run waits, since the verb sends no ruleset then: at the first read, and once the second has shown the App.
    const sent = async () => {
      const [{ id, slug }] = stand.apps;
      const { name: called, target, enforcement, conditions, rules } = ownRuleset(21, { checks: [check(id)] });
      const { outcome, status, reason } = await write(settingsWriteSide({ repo: REPO, ...minimalConfig().board }, { emitter: { emit: () => {} }, send: world.send }), { name: called, target, enforcement, conditions, rules });
      answers.push({ outcome, status, reason, named: stand.said.some((line) => namesInstall(line, slug)) });
    };
    await waited(world, async (read, n) => {
      if (n === 1) await sent();
      return n === 1 ? NOT_INSTALLED : INSTALLED(stand.apps[0].id);
    });
    await sent();
    assert.deepEqual(answers[0], { outcome: 'refused', status: 422, reason: 'gh: Validation Failed (HTTP 422)', named: true });
    assert.equal(answers[1].outcome, 'confirmed');
  });
});

/** How a wait that sees no installation ends, by how the stand-in answers its reads: the lines its run then gives, and the read it ends on. */
const UNSEEN = {
  'the hour passing': { answer: () => () => NOT_INSTALLED, wrote: 'hour', first: /the gate's settings do not all hold/ },
  'a read refused': { answer: () => (read, n) => (n === 1 ? NOT_INSTALLED : said(403, 'Forbidden')), wrote: 'unsure', first: /stopped unsure: [^\n]*HTTP status 403/ },
  'a read unanswered at its deadline': { answer: (world) => taking(world, MINUTE, TIMED_OUT), wrote: 'unsure', first: /stopped unsure: [^\n]*no answer by its deadline/ },
};

// proves R-GATE-126, R-GATE-127, R-GATE-128, R-GATE-116, R-GATE-81, R-GATE-20
test('a wait that ends with no installation seen, by the hour, a refused read or an unanswered one: the run sends no write of a ruleset, says it wrote none and how to finish, names an older ruleset still requiring rigger/gate from another App, and exits non-zero; a later run in the same checkout finishes', async (t) => {
  const [older, kept] = OLDER_RULESET;
  const unpinned = { ...older, ...rulesetSeed(21, { checks: [check(null)] }) };
  const disabled = { ...older, ...rulesetSeed(21, { enforcement: 'disabled', checks: [check(OTHER_APP)] }) };
  const rulesets = { 'no ruleset': [{}, []], 'an older ruleset requiring it from another App': [older, kept, true], 'an older ruleset requiring it from no App': [unpinned, kept], 'an older ruleset not active': [disabled, kept] };
  for (const [ending, { answer, wrote, first }] of Object.entries(UNSEEN)) for (const [name, [seed, created, blocks]] of Object.entries(rulesets)) await t.test(`${ending}, ${name}`, async (t) => {
    const world = await keptWorld(t, { seed }, created);
    const before = world.forge().rulesets;
    const c = await waited(world, answer(world));
    assert.match(c.report.split('\n')[0], first);
    assert.deepEqual(rulesetWrites(c.seen.requests), []);
    assert.deepEqual(world.forge().rulesets, before);
    holdsLines(c.report, [WROTE_NONE[wrote](c.app), INSTALL_AGAIN(c.app), ...(blocks ? [STILL_REQUIRES] : [])]);
    if (!blocks) assert.doesNotMatch(c.report, /still requires/);
    facts(c, ['says it saw no installation, and no cause', 'exits non-zero']);
    await sendsNothingAfter(world, 'curl installation', c.reads.length);
    await keptLater(c);
  });
});

// proves R-GATE-127, R-GATE-128, R-GATE-81, R-GATE-86, R-GATE-115
test('a waiting run whose ruleset GitHub refuses with 422 after a read showed the App installed: it sends that write once, says it saw the App, gives the refusal, how to finish and that a later run keeps the App, and exits non-zero; a later run exits 0', async (t) => {
  for (const [name, [seed, kept], write, refused, older] of [
    ['a creation', [{}, []], 'POST rulesets', 'the ruleset "rigger gate" requiring rigger/gate on the default branch: refused, 422: gh: Validation Failed (HTTP 422)', []],
    ['a change', OLDER_RULESET, 'PUT rulesets/21', null, [STILL_REQUIRES]],
  ]) await t.test(name, async (t) => {
    // The second behaviour of the stand-in, a delay of GitHub's: the App is installed, and the first such write is refused all the same.
    let writes = 0;
    const world = await keptWorld(t, { seed, script: (request) => (is(write)(request) && (writes += 1) === 1 ? printed(422, 'Validation Failed') : undefined) }, kept);
    const c = await waited(world);
    assert.ok(world.run.stand.installed(c.app.id), 'the premise: the App is installed');
    assert.deepEqual(rulesetWrites(c.seen.requests), [write]);
    assert.deepEqual(afterLastRead(c), [`forge ${write}`]);
    holdsLines(c.report, [refused ?? `the ruleset "ruleset 21" (21), active and requiring rigger/gate pinned to ${c.app.id}: refused, 422: gh: Validation Failed (HTTP 422)`, CAN_REFUSE(c.app.id), ...older]);
    assert.doesNotMatch(c.report, /GitHub lists the Apps/);
    facts(c, ['says it saw the App installed on the repository', ...REMAINS_KEPT]);
    await sendsNothingAfter(world, `forge ${write}`);
    await keptLater(c);
  });
});

// proves R-GATE-127, R-GATE-82, R-GATE-84, R-GATE-91, R-GATE-115
test('a waiting run whose ruleset write stays unconfirmed after a read showed the App installed: it stops unsure, lists what it sent, sends nothing further, says it saw the App installed, and exits non-zero', async (t) => {
  for (const [name, answer, shown] of [['a 502', printed(502, 'Bad Gateway'), 'answered with status 502, which confirms nothing'], ['no answer', TIMED_OUT, 'no answer before the run stopped waiting']]) await t.test(name, async (t) => {
    const world = gateWorld(t, { script: answering(is('POST rulesets'), answer) });
    const c = await waited(world);
    facts(c, ['stops unsure, naming the unconfirmed write', 'says it saw the App installed on the repository', 'says it cannot tell what state the repository and the App are in', 'claims of no setting that it holds or does not hold', 'exits non-zero']);
    listsWhatItSent(c, shown);
    assert.doesNotMatch(c.report, /wrote no ruleset|can refuse/);
    await sendsNothingAfter(world, 'forge POST rulesets');
  });
});

/** Collects what nothing holds any longer, once the call under way has returned to the event loop. */
async function collected() {
  setFlagsFromString('--expose_gc');
  await new Promise((resolve) => setImmediate(resolve));
  runInNewContext('gc')();
}

/**
 * Has the App side of the next run on `world` hand the verb the App's key as an object this file holds
 * only weakly, and turns it back into the key wherever the verb hands it on. The answer tells whether
 * anything still holds that object: every reference the verb has is one to it.
 */
function keyHeld({ run: { stand } }) {
  let handed;
  const { app, writes } = stand.sides;
  stand.sides.app = (options) => {
    const side = app(options);
    return {
      create: async (...asked) => {
        const answer = await side.create(...asked);
        const key = Object(answer.app.key);
        handed = new WeakRef(key);
        return { ...answer, app: { ...answer.app, key } };
      },
      installed: ({ key, ...asked }, until) => side.installed({ ...asked, key: String(key) }, until),
    };
  };
  stand.sides.writes = (...args) => { const side = writes(...args); return { ...side, writeKey: (key) => side.writeKey(String(key)) }; };
  return async () => { await collected(); return handed.deref() !== undefined; };
}

// proves R-GATE-44
test('a waiting run holds the App\'s key while it waits, and holds it nowhere as it sends the ruleset, whether that write is then confirmed or not, and prints no part of it', async (t) => {
  for (const [name, [seed, kept], write, answer, code] of [
    ['a creation', [{}, []], 'createRuleset', undefined, 0], ['a change', OLDER_RULESET, 'changeRuleset', undefined, 0],
    ['a creation left unconfirmed', [{}, []], 'createRuleset', TIMED_OUT, 1], ['a change left unconfirmed', OLDER_RULESET, 'changeRuleset', TIMED_OUT, 1],
  ]) await t.test(name, async (t) => {
    const world = await keptWorld(t, { seed, script: (request) => (answer && /^(POST|PUT) rulesets/.test(spelled(request)) ? answer : undefined) }, kept);
    const { stand } = world.run;
    const canary = keyFile();
    stand.github = () => conversion({ ...stand.create(), pem: canary.text });
    const held = keyHeld(world);
    const seen = [];
    const { writes } = stand.sides;
    stand.sides.writes = (...args) => { const side = writes(...args); return { ...side, [write]: async (...sent) => { seen.push(['the ruleset', await held()]); return side[write](...sent); } }; };
    const c = await waited(world, async (read, n) => {
      seen.push([`read ${n}`, await held()]);
      return n < 2 ? NOT_INSTALLED : INSTALLED(stand.apps[0].id);
    });
    assert.equal(c.run.done.code, code, 'how the run ended');
    assert.deepEqual(seen, [['read 1', true], ['read 2', true], ['the ruleset', false]]);
    assert.ok(!holdsKey(canary, [stand.said, c.run.done]), 'the output holds a part of the key');
  });
});

/** Each run that does not wait and whose ruleset does not yet hold: the world it meets, given whether its App is installed, its arguments, the App's id, and the page listing the owner's Apps it names on a refusal, or null where it created the App. */
const UNWAITING = {
  'creating an App for an organization\'s repository': { seed: { owner: 'Organization' }, creates: true, lists: null },
  'given an App id': { args: (world) => [APP, world.keyPath], lists: USER_APPS },
  'given an App id, on an organization\'s repository': { seed: { owner: 'Organization' }, args: (world) => [APP, world.keyPath], lists: 'https://github.com/organizations/acme/settings/apps' },
  'keeping an App': { seed: heldGate(), lists: USER_APPS },
};

/** Drives the run `UNWAITING` names on `world`, its App installed or not, and reads it. */
async function unwaiting(world, { args, creates }, installed) {
  if (installed) installingAtOnce(world);
  else world.run.stand.uninstalled = [Number(APP)];
  const run = await started(world, args?.(world));
  assert.ok(run.ended && run.at === 0, 'the run waited');
  const c = seenOf(world, run.done, { from: run.from });
  assert.deepEqual(world.run.stand.installationReads, [], 'the run read the installation');
  assert.equal(rulesetWrites(c.seen.requests).length, 1);
  return { ...c, id: creates ? c.app.id : Number(APP) };
}

// proves R-GATE-127, R-GATE-128, R-GATE-117, R-GATE-24, R-GATE-81
test('each run that does not wait and whose ruleset does not yet hold, its App not installed: one write of the ruleset, refused with 422, how to finish, no read of the installation, and a non-zero exit; with the App installed, exit 0', async (t) => {
  const [older, kept] = OLDER_RULESET;
  for (const [name, row] of Object.entries(UNWAITING)) {
    await t.test(`${name}, not installed`, async (t) => {
      const c = await unwaiting(gateWorld(t, { seed: row.seed }), row, false);
      holdsLines(c.report, [CAN_REFUSE(c.id), ...(row.lists ? [LISTS_APPS(row.lists)] : [])]);
      assert.match(c.report, /refused, 422: gh: Validation Failed \(HTTP 422\)/);
      assert.doesNotMatch(c.report, /still requires/);
      if (!row.lists) { facts(c, ['names where to install the App on the repository alone', ...REMAINS_KEPT]); assert.doesNotMatch(c.report, /GitHub lists the Apps/); }
      facts(c, ['exits non-zero']);
    });
    await t.test(`${name}, installed`, async (t) => {
      const c = await unwaiting(gateWorld(t, { seed: row.seed }), row, true);
      saysNoCanRefuse(c.report);
      facts(c, ['exits 0']);
    });
  }
  await t.test('keeping an App, not installed, an older ruleset to change', async (t) => {
    const c = await unwaiting(await keptWorld(t, { seed: { ...heldGate(), ...older } }, kept), UNWAITING['keeping an App'], false);
    assert.deepEqual(rulesetWrites(c.seen.requests), ['PUT rulesets/21']);
    holdsLines(c.report, [CAN_REFUSE(c.id), LISTS_APPS(), STILL_REQUIRES]);
    facts(c, ['exits non-zero']);
  });
});

// proves R-GATE-128, R-GATE-81
test('the ruleset\'s own write refused with 403, every earlier write confirmed, in a waiting run that saw the App and in a run given an App id: the refusal and its reason, and nothing of a refusal for want of an installation', async (t) => {
  const script = answering(is('POST rulesets'), printed(403, 'Upgrade to GitHub Pro'));
  const refused = 'the ruleset "rigger gate" requiring rigger/gate on the default branch: refused, 403: gh: Upgrade to GitHub Pro (HTTP 403)';
  for (const [name, reach] of [['a waiting run', waited], ['a run given an App id', (world) => unwaiting(world, UNWAITING['given an App id'], true)]]) await t.test(name, async (t) => {
    const c = await reach(gateWorld(t, { script }));
    assert.deepEqual(c.seen.answered.filter((each) => writesOf([each]).length > 0 && each.status !== 0).map(spelled), ['POST rulesets'], 'the premise: every earlier write confirmed');
    holdsLines(c.report, [refused]);
    saysNoCanRefuse(c.report);
    assert.ok(!c.report.includes(AGAIN), c.report);
    if (name === 'a waiting run') facts(c, ['says it saw the App installed on the repository', ...REMAINS_KEPT]);
    facts(c, ['exits non-zero']);
  });
});

// proves R-GATE-106, R-GATE-115
test('a wait whose first read GitHub answers 404 and whose next shows the App installed: the 404 is no refused read, and the run goes on and exits 0', async (t) => {
  const world = gateWorld(t);
  const c = await waited(world, (read, n) => (n === 1 ? NOT_INSTALLED : INSTALLED(world.run.stand.apps[0].id)));
  assert.deepEqual(c.reads.map(({ at }) => at - c.start), [0, 10 * SECOND]);
  facts(c, ['says it saw the App installed on the repository', 'exits 0']);
});

/** A repository the App can also be installed on. */
const SECOND_REPO = 'acme/gadgets';

// proves R-GATE-115, R-GATE-127
test('fourth table, the installation seen: wherever the App is then installed, the run says the same, that it saw the App installed on the configured repository, claims nothing of another, and exits 0', async (t) => {
  const texts = [];
  for (const [name, on] of [['on the configured repository alone', [REPO]], ['on it and another', [REPO, SECOND_REPO]], ['on another alone', [SECOND_REPO]], ['nowhere', []]]) await t.test(name, async (t) => {
    const world = gateWorld(t);
    // The read shows it installed whatever `installedOn` holds as the wait ends, which is as the row reads it.
    const c = await waited(world, () => { world.run.stand.install(on); return INSTALLED(world.run.stand.apps[0].id); });
    facts(c, ['says it saw the App installed on the repository', 'exits 0']);
    assert.ok(!c.text.includes(SECOND_REPO), c.text);
    texts.push(c.report);
  });
  assert.equal(texts.length, 4);
  assert.equal(new Set(texts).size, 1, 'the output turns on where the App is installed');
});

// proves R-GATE-114, R-GATE-116, R-GATE-127
test('fourth table, the hour passing with no installation seen: wherever the App is installed, the run waits its hour out, says it saw none and no cause, that it wrote no ruleset and how to finish, that the App remains and a later run keeps it, and exits non-zero; a later run keeps it, neither waits nor checks, and writes the ruleset, exiting 0 once the App is installed', async (t) => {
  for (const [name, on, answer] of [
    ['on the configured repository alone', [REPO], () => NOT_INSTALLED], ['on it and another', [REPO, SECOND_REPO], () => NOT_INSTALLED],
    ['on another alone', [SECOND_REPO]], ['nowhere', []],
  ]) await t.test(name, async (t) => {
    const world = gateWorld(t);
    // Installed as GitHub creates it, so a scripted answer to a read cannot keep it from being so.
    Object.assign(world.run.stand, { created: (app) => world.run.stand.install(on, app), owner: () => {} });
    const c = await waited(world, answer);
    assert.deepEqual(c.app.installedOn, on, 'the premise: where the App is installed, whatever the reads answered');
    assert.equal(c.run.at - c.start, HOUR);
    facts(c, ['says it saw no installation, and no cause', ...REMAINS_KEPT]);
    assert.deepEqual(rulesetWrites(c.seen.requests), []);
    assert.match(c.report, /^rigger setup-gate: the gate's settings do not all hold on acme\/widgets\n/);
    holdsLines(c.report, [WROTE_NONE.hour(c.app), INSTALL_AGAIN(c.app)]);
    saysNoCanRefuse(c.report);
    assert.equal(world.run.stand.installed(c.app.id), on.includes(REPO), 'the premise: the path the later runs take');
    await keptLater(c);
  });
});

// proves R-GATE-114, R-GATE-127
test('fourth table, a fault in the wait: the run prints nothing further and reads no more, gate holds both credentials naming the App and every other setting but the ruleset holds, its output before the wait says that and how to finish, and a later run keeps the App, neither waits nor checks, and writes the ruleset, exiting 0 once the App is installed', async (t) => {
  for (const faulty of [1, 3]) await t.test(`at read ${faulty}`, async (t) => {
    const world = gateWorld(t);
    let printed;
    const c = await waited(world, (read, n) => {
      if (n < faulty) return NOT_INSTALLED;
      printed = world.run.stand.said.length;
      throw fault();
    });
    assert.match(c.run.failure?.message ?? 'no fault', /fixture fault/);
    assert.equal(world.run.stand.said.length, printed, 'the run printed something after the fault');
    assertHoldsAllButRuleset(world, c.app);
    // Said as the wait begins, just before the line naming the page, since a run a fault ends prints nothing further.
    assert.deepEqual(c.seen.said.slice(-2), [
      'rigger setup-gate: it has not yet written the ruleset requiring rigger/gate, and writes it once it sees the App installed; if this run stops before then, install the App, then run rigger setup-gate again in this checkout',
      `rigger setup-gate: install the App ${c.app.slug} on ${REPO} alone, at ${installPage(c.app.slug)}; it waits for that until one hour from now`,
    ]);
    await sendsNothingAfter(world, 'curl installation', faulty);
    await keptLater(c);
  });
});

// proves R-GATE-109, R-GATE-110, R-GATE-126, R-GATE-112, R-GATE-117, R-GATE-118, R-GATE-127
test('fourth table, each run that is not a waiting run: it ends with the clock still, reads no installation, and says of the installation and exits as its row gives', async (t) => {
  const UNCHECKED = ['names where to install the App on the repository alone', 'says it did not check whether the App is installed'];
  const ORGANIZATION = { seed: { owner: 'Organization' } };
  const refusing = (matches) => ({ script: answering(matches, refusal(403, 'Forbidden')) });
  const tells = (c, id) => assert.match(c.text, new RegExp(`cannot tell whether the App ${id} is installed`));
  const cases = {
    'given an App id and key file': { args: (world) => [APP, world.keyPath], holds: ['exits 0'], also: (c) => tells(c, APP) },
    'keeping an App': { options: { seed: heldGate() }, holds: ['exits 0'], also: (c) => tells(c, APP) },
    'on an organization\'s repository': { options: ORGANIZATION, holds: [...UNCHECKED, 'exits 0'] },
    'on an organization\'s repository, unable to keep the fact that it created the ruleset': {
      options: { seed: { owner: 'Organization' }, script: answering(is('POST rulesets'), { status: 0, timedOut: false, stdout: '{}', stderr: '' }) }, holds: [...UNCHECKED, 'exits non-zero'], also: (c) => assert.match(c.text, /could not be kept/),
    },
    'on an organization\'s repository, the ruleset\'s creation refused': { options: { ...ORGANIZATION, ...refusing(is('POST rulesets')) }, holds: [...UNCHECKED, 'exits non-zero'] },
    'the event policy\'s creation refused': { options: refusing(is('POST actions/policies')), holds: [...UNCHECKED, 'exits non-zero'] },
    'the write of GATE_APP_ID refused': { options: refusing(VARIABLE_WRITES), holds: ['gives no installation page', 'exits non-zero'] },
    'the App created under another account': { another: true, holds: ['gives no installation page', 'exits non-zero'] },
    'a conflict found before asking': { options: { seed: rulesetSeed(21, { checks: [check(OTHER_APP)] }) }, holds: ['creates no App', 'exits non-zero'] },
    'on an organization\'s repository, the last write carried out and never answered': {
      options: { ...ORGANIZATION, script: async (request, world) => (is('POST rulesets')(request) ? (await answerFakeGh(world.statePath, request.args, { input: () => request.input }), TIMED_OUT) : undefined) },
      holds: ['exits non-zero'], also: async (c) => { assert.match(c.report, /stopped unsure/); await sendsNothingAfter(c.world, 'forge POST rulesets'); },
    },
  };
  for (const [name, { args, options, another, holds: names, also }] of Object.entries(cases)) await t.test(name, async (t) => {
    let world;
    world = gateWorld(t, { ...options, ...(options?.script && { script: (request) => options.script(request, world) }) });
    // No run here reads the installation, so the owner installs a created App before the ruleset's write.
    installingAtOnce(world);
    if (another) world.run.stand.github = () => conversion({ ...world.run.stand.create(), login: 'someone-else' });
    const run = await started(world, args?.(world));
    assert.ok(run.ended && run.at === 0, 'the run waited');
    const c = seenOf(world, run.done, { from: run.from });
    assert.ok(c.seen.log.some((entry) => entry.startsWith('forge ')), 'the premise: the run reached the forge');
    assert.deepEqual(world.run.stand.installationReads, [], 'the run read the installation');
    facts(c, names);
    await also?.(c);
  });
});

// proves R-GATE-108, R-GATE-115, R-GATE-127
test('a waiting run whose sink refuses an event, or that cannot keep the fact that it created the ruleset: it goes on, says what it saw, names what went unrecorded, and exits non-zero', async (t) => {
  const recordedAs = /the event sink refused to record call\.end of the read of the App's installation/;
  const ofReads = (c) => c.text.split('\n').filter((line) => recordedAs.test(line)).length;
  const unrecorded = (answer) => { throw refusedEvent('call.end', { exit: answer.status, stdout: answer.stdout }); };
  await t.test('an event of a read answered 404, twice, then of one showing the App', async (t) => {
    const world = gateWorld(t);
    const c = await waited(world, (read, n) => unrecorded(n < 3 ? NOT_INSTALLED : INSTALLED(world.run.stand.apps[0].id)));
    assert.equal(c.reads.length, 3);
    facts(c, ['says it saw the App installed on the repository', 'exits non-zero']);
    assert.equal(ofReads(c), 1, c.text);
  });
  await t.test('an event of a read answered 404, the hour then passing', async (t) => {
    const c = await waited(gateWorld(t), (read, n) => (n === 1 ? unrecorded(NOT_INSTALLED) : NOT_INSTALLED));
    assert.equal(c.run.at - c.start, HOUR);
    facts(c, ['says it saw no installation, and no cause', ...REMAINS_KEPT]);
    assert.equal(ofReads(c), 1, c.text);
  });
  await t.test('an event of a read answered 403', async (t) => {
    const c = await waited(gateWorld(t), () => unrecorded(said(403, 'Forbidden')));
    assert.match(c.report, /stopped unsure: [^\n]*HTTP status 403/);
    await sendsNothingAfter(c.world, 'curl installation');
    facts(c, ['says it saw no installation, and no cause', 'exits non-zero']);
    assert.equal(ofReads(c), 1, c.text);
  });
  await t.test('an event of an earlier write', async (t) => {
    let world;
    world = gateWorld(t, { script: async (request) => {
      if (is('PUT environments/gate')(request)) throw callEndRefused(await answerFakeGh(world.statePath, request.args, { input: () => request.input }));
    } });
    const c = await waited(world);
    assert.equal(c.reads.length, 1);
    facts(c, ['says it saw the App installed on the repository', 'exits non-zero']);
    assert.match(c.text, /the event sink refused to record call\.end of the environment gate/);
  });
  await t.test('the fact that it created the ruleset not kept', async (t) => {
    const c = await waited(gateWorld(t, { script: answering(is('POST rulesets'), { status: 0, timedOut: false, stdout: '{}', stderr: '' }) }));
    assert.equal(c.reads.length, 1);
    facts(c, ['says it saw the App installed on the repository', 'exits non-zero']);
    assert.ok(c.text.includes(`\n  ${lostFact('ruleset')}`), c.text);
  });
});

// proves R-GATE-106, R-GATE-108, R-GATE-116
test('each states row that exits 0 and a creating run can meet: where no read shows the App installed, the run makes its settings but the ruleset hold, waits its hour out and exits non-zero', async (t) => {
  const cases = {
    'a private repository': { seed: { visibility: 'PRIVATE' }, open: false },
    'an inherited ruleset requiring rigger/gate': { seed: { rules: { main: [branchRule(31, [check(null)], 'Organization')] } } },
    'classic protection requiring rigger/gate': { seed: protection([check(null)]) },
    'a private repository\'s policy holding the verb\'s name': { seed: { visibility: 'PRIVATE', policies: [policy(41, { name: POLICY_NAME })] }, open: false },
    'a fresh checkout, a policy it cannot show it wrote beside it': { seed: { policies: [policy(41)] } },
  };
  for (const [name, { seed, open }] of Object.entries(cases)) await t.test(name, async (t) => {
    const world = gateWorld(t, { seed });
    const c = await waited(world, () => NOT_INSTALLED);
    assertHoldsAllButRuleset(world, c.app, { open });
    assert.equal(c.run.at - c.start, HOUR);
    facts(c, ['says it saw no installation, and no cause', 'exits non-zero']);
  });
});

/** Each dependency `setupGate` lets a test replace, `record`'s sink and that sink's emitters apart, and the host's clock apart from its other answers. */
const DEPENDENCIES = ['reads', 'writes', 'app', 'receive', 'open', 'kept', 'say', 'record', 'sink', 'emitter', 'host', 'host.clock'];

/** `text` with no line break: a raw one and its indent, one written `\n`, and one `inspect` splits a string at. */
const unbroken = (text) => text.replace(/\\[nr]|' \+\n\s*'|\s+/g, '');

/** Each 15 characters in a row of `text`, within one run of base64's characters. */
const fragmentsOf = (text) => (text.match(/[A-Za-z0-9+/=]+/g) ?? []).flatMap((run) => Array.from({ length: Math.max(0, run.length - 14) }, (_, at) => run.slice(at, at + 15)));

/**
 * Whether any 16 characters in a row of `key`'s body are in `value`: in a string or a buffer it reaches, or
 * in an error's message, a cause or a hidden field. Sixteen that hold one of the body's line breaks hold 15
 * others, so both are read without their line breaks, 15 at a time.
 */
const holdsKey = (key, value) => {
  key.fragments ??= new Set(fragmentsOf(key.lines.join('')));
  return [textOf(value), inspect(value, { depth: 10, showHidden: true, maxStringLength: Infinity, maxArrayLength: Infinity })].some((text) => fragmentsOf(unbroken(text)).some((fragment) => key.fragments.has(fragment)));
};

/**
 * Has every dependency of the next run on `world` watched for `key`, read as each call is made: `calls`
 * counts the calls to each, and `holding` those handed any part of the key. What a dependency answers is
 * watched under its name too, so a call of a side's, a receiver's or an emitter's method counts.
 */
function watchingKey(world, key) {
  const calls = Object.fromEntries(DEPENDENCIES.map((name) => [name, 0]));
  const holding = { ...calls };
  const watched = (name, call) => (...args) => {
    calls[name] += 1;
    if (holdsKey(key, args)) holding[name] += 1;
    return call(...args);
  };
  const methods = (name, target, own = {}) => new Proxy(target, {
    get: (held, field) => own[field] ?? (typeof held[field] === 'function' ? watched(name, held[field].bind(held)) : held[field]),
  });
  const { host } = world.world;
  const { sides } = world.run.stand;
  const { receive, open, say } = sides;
  for (const name of ['reads', 'writes', 'app']) {
    const side = sides[name];
    sides[name] = watched(name, (...args) => methods(name, side(...args)));
  }
  Object.assign(sides, {
    receive: watched('receive', async (...args) => methods('receive', await receive(...args))),
    open: watched('open', open), say: watched('say', say), kept: watched('kept', readEvents),
    record: watched('record', (work) => recording((opened) => work({ ...opened, sink: methods('sink', opened.sink, { emitter: watched('sink', (...args) => methods('emitter', opened.sink.emitter(...args))) }) }))),
  });
  world.world.host = methods('host', host, { clock: methods('host.clock', host.clock) });
  return { calls, holding };
}

/** Each way a wait ends, by how the stand-in answers its reads: how many it answers, and what the run's report or its fault then says. */
const ENDINGS = {
  'the installation seen': { answer: (world) => (read, n) => (n < 3 ? NOT_INSTALLED : INSTALLED(world.run.stand.apps[0].id)), reads: 3, says: /\bsaw the App\b/ },
  'the hour passing': { answer: () => () => NOT_INSTALLED, reads: 360, says: /^rigger setup-gate: the gate's settings do not all hold [^]*\bsaw no installation\b/ },
  'a read refused': { answer: () => (read, n) => (n === 1 ? NOT_INSTALLED : said(403, 'Forbidden')), reads: 2, says: /stopped unsure: [^\n]*HTTP status 403[^]*\bsaw no installation\b/ },
  'a read whose command failed, with no status': { answer: () => () => ({ status: 7, timedOut: false, stderr: '', stdout: '\n000' }), reads: 1, says: /stopped unsure: [^\n]*no HTTP status[^]*\bsaw no installation\b/ },
  'a read whose command never started': { answer: () => () => { throw Object.assign(new Error('curl never started: spawn curl ENOENT'), { code: NOT_STARTED }); }, reads: 1, says: /stopped unsure: [^\n]*never sent[^]*\bsaw no installation\b/ },
  'a read unanswered at its deadline': { answer: (world) => taking(world, MINUTE, TIMED_OUT), reads: 1, says: /stopped unsure: [^\n]*no answer by its deadline[^]*\bsaw no installation\b/ },
  'an event of a read unrecorded, the installation then seen': {
    answer: (world) => (read, n) => { if (n === 1) throw refusedEvent('call.end', { exit: 0, stdout: NOT_INSTALLED.stdout }); return INSTALLED(world.run.stand.apps[0].id); }, reads: 2, says: /refused to record call\.end[^]*\bsaw the App\b/,
  },
  'an event of a refused read unrecorded': { answer: () => () => { throw refusedEvent('call.end', { exit: 0, stdout: said(403, 'Forbidden').stdout }); }, reads: 1, says: /stopped unsure: [^\n]*HTTP status 403[^]*refused to record call\.end/ },
  'a read answered as the hour passes, the clock set back during it': { answer: (world) => (read, n) => (n < 360 ? NOT_INSTALLED : settingDuring(world, -2 * HOUR, 10 * SECOND, INSTALLED(world.run.stand.apps[0].id))), reads: 360, says: /stopped unsure: [^\n]*no answer as the hour passed[^]*\bsaw no installation\b/ },
  'a fault': { answer: () => (read, n) => { if (n === 1) return NOT_INSTALLED; throw fault(); }, reads: 2, faults: true },
};

// proves R-GATE-114
test('the key GitHub\'s answer carried, whatever way the wait ends: the verb hands it whole to the App side for each read and to the settings-write side once, no part of it to any other dependency, and none is in the output', async (t) => {
  for (const [ending, { answer, reads, says, faults }] of Object.entries(ENDINGS)) await t.test(ending, async (t) => {
    const world = gateWorld(t);
    const { stand } = world.run;
    const canary = keyFile();
    stand.github = () => conversion({ ...stand.create(), pem: canary.text });
    // The owner confirms once, whatever the opener is called with after that.
    const { browser } = stand;
    stand.browser = (page) => { stand.browser = null; return browser(page); };
    const handed = { key: [], asked: [] };
    const { writes, app } = stand.sides;
    stand.sides.writes = (...args) => { const side = writes(...args); return { ...side, writeKey: (key) => { handed.key.push(key); return side.writeKey(key); } }; };
    stand.sides.app = (...args) => { const side = app(...args); return { ...side, installed: (asked, until) => { handed.asked.push(asked); return side.installed(asked, until); } }; };
    const { calls, holding } = watchingKey(world, canary);
    // The output, first and by a message of its own, so no failure prints the key: each line said, the report and status returned, and what a fault carries to the command that prints it.
    const keepsOut = (name, printed) => assert.ok(!holdsKey(canary, printed), `the ${name} output holds a part of the key`);
    const c = await waited(world, answer(world)).catch((failure) => { keepsOut('failed', [stand.said, failure]); throw failure; });
    for (const [name, printed] of Object.entries({ said: stand.said, answered: c.run.done, thrown: c.run.failure })) keepsOut(name, printed);

    // The premises: the wait ended this way, and the run used every dependency.
    if (faults) assert.match(c.run.failure?.message ?? 'no fault', /fixture fault/);
    else assert.match(c.report, says);
    assert.deepEqual(Object.entries(calls).filter(([, count]) => count === 0), [], 'a dependency the run never used');

    // Every dependency, by how many of its calls held any part of the key.
    assert.deepEqual(holding, { ...Object.fromEntries(DEPENDENCIES.map((name) => [name, 0])), writes: 1, app: reads });
    assert.ok(handed.key.length === 1 && handed.key[0] === canary.text, 'the settings-write side was not handed the whole key, once');
    assert.ok(handed.asked.every(({ key }) => key === canary.text), 'the App side was not handed the whole key');
    assert.deepEqual(handed.asked.map(({ key, ...rest }) => rest), Array(reads).fill({ id: c.app.id, owner: 'acme', name: 'widgets' }));
  });
});

// proves R-GATE-54, R-GATE-61, R-GATE-62, R-GATE-63, R-GATE-64
test('a creating run on an organization\'s repository that exits 0, followed by the App\'s installation in the stand-in, leaves doctor\'s gate line passing', async (t) => {
  const world = installingAtOnce(gateWorld(t, { seed: { owner: 'Organization' } }));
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
  const world = installingAtOnce(gateWorld(t, { seed: { owner: 'Organization' } }));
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
