// ABOUTME: Reads the actual CI host step and observes its default or declared inline shell through injected runner primitives.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import { dirname, isAbsolute, join } from 'node:path';
import { parseWorkflow, githubAdmits, githubInterpolate, needsStatus } from './ci-policy-fixtures.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { cloneInto, gitIn, repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

export const ci = parseWorkflow(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));

// Independent literal outer invocation expected by the reporter-isolation contract.
export const hostInvocationCommand = "npm run test:host -- --test-reporter=spec --test-reporter=junit --test-reporter-destination=stdout --test-reporter-destination=\"$RUNNER_TEMP/$CI_HOST_REPORT_NAME\"";
export const hostInvocationArgv = ['npm', 'run', 'test:host', '--', '--test-reporter=spec', '--test-reporter=junit', '--test-reporter-destination=stdout', '--test-reporter-destination=/runner-temp/host-tests.junit.xml'];

async function loadHostModule(source) {
  assert.equal(process.env.CI_HOST_ACTION, undefined, 'fixture imports must not run the CLI action');
  return import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
}

/** Actions' command exit is the default shell outcome; a custom shell executes its actual inline module. */
export async function observeHostStep({ execute, read, append, runnerEnvironment, startup, publish = false, save }) {
  const step = ci.jobs.full_host.steps.find(entry => entry.id === 'host_tests');
  assert.ok(step, 'actual full_host host invocation must remain present');
  const env = { ...(ci.env ?? {}), ...(ci.jobs.full_host.env ?? {}), ...(step.env ?? {}), ...runnerEnvironment };
  const command = { run: step.run, env };
  if (step.shell === undefined) {
    const child = await execute(command);
    return { host: { started: true, exitCode: child.exitCode, outcome: child.exitCode === 0 ? 'success' : 'failure' },
      stepOutcome: child.exitCode === 0 ? 'success' : 'failure' };
  }
  assert.equal(step.shell, "node --input-type=module -e \"await import('data:text/javascript;base64,' + Buffer.from(process.env.CI_HOST).toString('base64'))\" {0}", 'unknown host shell is setup failure');
  assert.equal(typeof env.CI_HOST, 'string', 'declared host module is setup, never the red assertion');
  const actual = await loadHostModule(env.CI_HOST);
  assert.equal(typeof actual.invokeHost, 'function', 'missing callable is setup failure, never claimed red');
  return (publish && actual.runHost ? actual.runHost : actual.invokeHost)({ execute: () => execute(command), read, append, env, startup, save });
}

/** The qualified command/stdout contract and async file outcomes are injected without interpreting report bytes. */
export async function reportInvocation(report, { exitCode = 0, stdout = 'linux-6.18.54.1-microsoft-standard-WSL2-x86_64-node26\n', startup, child, publish = false, envOverrides = {} } = {}) {
  const commands = [], reads = [], writes = [], originals = [];
  const observed = await observeHostStep({
    startup, publish, save: async (path, bytes) => { originals.push([path, Buffer.from(bytes)]); },
    runnerEnvironment: { RUNNER_TEMP: '/runner-temp', GITHUB_OUTPUT: '/step-output', GITHUB_STEP_SUMMARY: '/step-summary', ...envOverrides },
    execute: async command => {
      commands.push(command.run);
      return child ?? { exitCode, stdout: Buffer.from(stdout), stderr: Buffer.alloc(0) };
    },
    read: async path => {
      assert.equal(path, '/runner-temp/host-tests.junit.xml', 'read the configured invocation report');
      reads.push(path);
      if (report === undefined) throw Object.assign(new Error('controlled missing report'), { code: 'ENOENT' });
      return report;
    },
    append: async (path, bytes) => {
      assert.ok(path === '/step-output' || path === '/step-summary', 'write only the runner output or summary channel');
      writes.push([path, bytes]);
    },
  });
  return { observed, commands, reads, writes, originals, outputWrites: writes.filter(([path]) => path === '/step-output'), summaryWrites: writes.filter(([path]) => path === '/step-summary') };
}

/** The actual collector accepts only the documented child and output-sink collaborator contracts. */
export async function observeHostCapture(collaborators) {
  const actual = await loadHostModule(ci.env.CI_HOST);
  assert.equal(typeof actual.executeScript, 'function', 'missing collector export is setup failure');
  return actual.executeScript(collaborators);
}

/** Holds a genuine Writable callback and records its native writes; each test owns completion and lifecycle. */
export function heldWriteDestination({ highWaterMark, autoDestroy, emitClose }) {
  const received = [], writeCalls = [], writeReturns = [];
  let writeCallback, forwarded;
  const firstForward = new Promise(resolve => { forwarded = resolve; });
  const sink = new Writable({ highWaterMark, autoDestroy, emitClose,
    write(bytes, encoding, callback) { received.push(Buffer.from(bytes)); writeCallback = callback; },
  });
  const actualWrite = sink.write;
  sink.write = function (...args) {
    writeCalls.push(Buffer.from(args[0]));
    const accepted = Reflect.apply(actualWrite, this, args);
    writeReturns.push(accepted); forwarded(accepted); return accepted;
  };
  return { sink, received, writeCalls, writeReturns, firstForward,
    get callback() { return writeCallback; },
    takeCallback() { const callback = writeCallback; writeCallback = undefined; return callback; },
  };
}

/** Drives the actual collector with documented child/stream events and records its unchanged byte forwarding. */
export async function captureHostScenario({ stdout, stderr, produce, inspection, stdoutSink, stderrSink, onStart, childPid }) {
  const child = new EventEmitter();
  child.stdout = stdout; child.stderr = stderr;
  if (childPid !== undefined) child.pid = childPid;
  const commands = [], forwardedStdout = [], forwardedStderr = [], ownedSinks = [];
  const recordingSink = received => {
    const sink = new Writable({
      write(bytes, encoding, callback) { received.push(Buffer.from(bytes)); callback(); },
    });
    ownedSinks.push(sink); return sink;
  };
  let result;
  try {
    result = await observeHostCapture({
    inspection, onStart,
    spawnChild: (command, args, options) => {
      commands.push([command, args, options]);
      queueMicrotask(() => produce(child));
      return child;
    },
    stdoutSink: stdoutSink ?? recordingSink(forwardedStdout),
    stderrSink: stderrSink ?? recordingSink(forwardedStderr),
    });
  } finally {
    await Promise.all(ownedSinks.map(sink => new Promise(resolve => {
      sink.once('close', resolve); sink.end();
    })));
  }
  return { result, child, commands, forwardedStdout, forwardedStderr };
}

/** Supplies the independently retained current npm/source/config facts without making the qualification decision. */
export function startupInspectionFixture() {
  const cwd = process.cwd(), scriptPath = process.argv[1], execPath = process.execPath;
  const prefix = dirname(dirname(execPath)), npmRoot = join(prefix, 'lib/node_modules/npm');
  const npmCli = join(npmRoot, 'bin/npm-cli.js');
  const fingerprints = new Map([
    ...Object.entries(JSON.parse(ci.env.CI_HOST.match(/const projectSources = (\{[^}]*\});/)[1])).map(([path, pin]) => [join(cwd, path), pin]),
    [join(npmRoot, 'bin/npm-cli.js'), '8e5f6f3429f8cdbe693cdc29904e9d5a7b127a494bd15c804bd54c7403bfcbe7'],
    [join(npmRoot, 'lib/commands/run.js'), 'b7acdea61c0886f048d2b8c5ecbce1599416eec6ba5553ee21d77687f50ccf8c'],
    [join(npmRoot, 'node_modules/@npmcli/run-script/lib/run-script-pkg.js'), '1142ab865b1180409f0f3a93eb3bc01f9ca36fa9ead1c938b254eb6923de7886'],
    [join(npmRoot, 'lib/utils/display.js'), 'c6268a43166143f3a833b95be55080dfa44e370ae7bab39dbf943816d3a11450'],
    [join(npmRoot, 'node_modules/@npmcli/run-script/lib/make-spawn-args.js'), '51ef6919950dc6e87dfa1b0824fe2f1dcd423f2e3a5b2632b8a076120b8bd7b4'],
    [join(npmRoot, 'node_modules/@npmcli/config/lib/index.js'), '14e19ddd8378da6554aa6c84e420e14547db217f4d9759b4149b77f5dafa778a'],
    [join(npmRoot, 'node_modules/@npmcli/config/lib/definitions/definitions.js'), 'b352635a4b9ac0575a76e66dae679b16c67762030b1847564ea4b59e572f8372'],
  ]);
  const readPaths = [], fingerprintPaths = [], realPaths = [], executablePaths = [];
  const absent = new Set([join(npmRoot, 'npmrc'), '/selected/home/.npmrc', join(prefix, 'etc/npmrc')]);
  const inspection = {
    cwd, scriptPath, execPath,
    env: { PATH: '/selected/bin:/usr/bin:/bin', HOME: '/selected/home', RUNNER_TEMP: '/runner-temp', CI_HOST_REPORT_NAME: 'host-tests.junit.xml',
    },
    read: async path => {
      readPaths.push(path);
      if (path === scriptPath) return Buffer.from(hostInvocationCommand, 'utf8');
      if (path === join(cwd, 'package.json')) return readFileSync(new URL('../package.json', import.meta.url));
      if (path === join(npmRoot, 'package.json')) return Buffer.from('{"name":"npm","version":"12.2.2","bin":{"npm":"bin/npm-cli.js","npx":"bin/npx-cli.js"}}', 'utf8');
      if (absent.has(path)) throw Object.assign(new Error('controlled absent npm config'), { code: 'ENOENT' });
      assert.fail('unexpected inspector read: ' + path);
    },
    realpath: async path => {
      realPaths.push(path);
      if (path === '/selected/bin/npm') return npmCli;
      if (path === '/selected/bin/node' || path === execPath) return execPath;
      assert.fail('unexpected inspector realpath: ' + path);
    },
    access: async (path, mode) => {
      executablePaths.push(path); assert.equal(mode, 1, 'PATH selection uses filesystem X_OK');
      if (path === '/selected/bin/npm' || path === '/selected/bin/node') return;
      throw Object.assign(new Error('controlled absent executable'), { code: 'ENOENT' });
    },
    fingerprint: async path => {
      fingerprintPaths.push(path); assert.equal(fingerprints.has(path), true, 'fingerprint only an inspected source');
      return fingerprints.get(path);
    },
  };
  return { inspection, cwd, scriptPath, npmRoot, fingerprints, absent, readPaths, fingerprintPaths, realPaths, executablePaths };
}

/** Invoke the actual declared writer; an absent job has no issue-writing behavior. */
export async function observeHostRecord(input, request) {
  const job = ci.jobs['host-record'];
  if (!job) return { state: 'unavailable' };
  const module = await loadHostModule(ci.env.CI_RECORD);
  assert.equal(typeof module.recordHostFailure, 'function', 'declared writer must be callable');
  return module.recordHostFailure({ input, request });
}

/** Literal scheduled source/host identity; fields come from the card's transport contract. */
export function hostRecordInput() {
  return {
    event: 'schedule', ref: 'refs/heads/main', repository: 'williacj/rigger',
    runId: 123, runAttempt: 1, job: 'nightly',
    host_outcome: 'failure', host_exit_code: '1', host_invoked: 'true',
    host_key: '"t4-fixture-macos-arm64-node26"', report_state: 'valid', names_state: 'available',
    failed_names: '["A & B","line\\nvalue","A & B"]',
    source: '{"event":"schedule","ref":"refs/heads/main","sha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","tree":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","parents":["cccccccccccccccccccccccccccccccccccccccc"],"head":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","base":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","baseRef":"main"}',
    invocation: '{"repository":"williacj/rigger","runId":123,"runAttempt":1,"job":"nightly"}',
    eligible: 'true',
  };
}

/** The writer's real HTTP boundary, with documented fetch collaborators supplied by the test. */
export async function observeIssueTransport(path, options) {
  const module = await loadHostModule(ci.env.CI_RECORD);
  if (!module.issueRequest) return { state: 'unavailable' };
  return module.issueRequest(path, options);
}

/** Literal current-qualified startup and already-verified source transport; no route/key algorithm is copied. */
export function publicationInvocation(report, options = {}) {
  const input = hostRecordInput();
  return reportInvocation(report, {
    stdout: 't4-fixture-macos-arm64-node26\n',
    startup: { argv: ['npm', 'run', 'test:host'], npmVersion: '12.2.2', stdoutPrefix: '', capture: { state: 'complete' } },
    ...options, publish: true,
    envOverrides: {
      GITHUB_EVENT_NAME: 'schedule', GITHUB_REF: 'refs/heads/main', GITHUB_REPOSITORY: 'williacj/rigger',
      GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '1', GITHUB_JOB: 'nightly',
      CI_HOST_SOURCE: input.source, CI_HOST_ELIGIBLE: 'true', ...(options.envOverrides ?? {}),
    },
  });
}

/** Executes the actual existing policy module's worker-result transport formatter. */
export async function observeWorkerTransport(result, worker) {
  const module = await loadHostModule(ci.env.CI_POLICY);
  return module.workerHostOutputs(result, worker);
}

/** The Issues-only entrypoint consumes outputs with current workflow context, never another source verifier. */
export async function observeRuntimeRecordInput(env) {
  const module = await loadHostModule(ci.env.CI_RECORD);
  return module.runtimeRecordInput(env);
}

/** One open Issues store, following the documented raw-body, list, create and comment response contracts. */
export function hostIssueStore(initialIssue) {
  const root = '/repos/williacj/rigger';
  const store = { issue: initialIssue, comments: [], requests: [] };
  store.request = async (path, options = {}) => {
    store.requests.push([path, options]);
    if (!options.method) {
      if (path === root + '/issues?state=open&labels=host-tier&per_page=100') return { status: 200, body: store.issue ? [store.issue] : [], link: null };
      assert.ok(store.issue, 'read fixture requires an existing issue');
      if (path === root + '/issues/71/comments?per_page=100') return { status: 200, body: store.comments, link: null };
      assert.equal(path, root + '/issues/71'); return { status: 200, body: store.issue };
    }
    assert.equal(options.method, 'POST');
    if (path === root + '/issues') {
      assert.equal(store.issue, undefined, 'fixture refuses a duplicate creation');
      store.issue = { number: 71, title: options.body.title, labels: options.body.labels.map(name => ({ name })), state: 'open', body: options.body.body, comments: 0 };
      return { status: 201, body: { number: 71, html_url: 'https://github.com/williacj/rigger/issues/71' } };
    }
    assert.equal(path, root + '/issues/71/comments'); assert.ok(store.issue);
    const comment = { id: 901 + store.comments.length, body: options.body.body, html_url: 'https://github.com/williacj/rigger/issues/71#issuecomment-' + (901 + store.comments.length) };
    store.comments.push(comment); store.issue.comments = store.comments.length;
    return { status: 201, body: comment };
  };
  return store;
}

/** Decode controlled GITHUB_OUTPUT records while preserving each value. */
export function hostOutputFields(writes) {
  return Object.fromEntries(writes.flatMap(([, bytes]) => bytes.trimEnd().split('\n').map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)])));
}

/** npm11.20 facts from retained source snapshots and the real isolated reporter producer probe. */
export function npm11StartupInspectionFixture() {
  const fixture = startupInspectionFixture();
  const read = fixture.inspection.read;
  fixture.inspection.read = async path => path === join(fixture.npmRoot, 'package.json')
    ? Buffer.from('{"name":"npm","version":"11.20.0","bin":{"npm":"bin/npm-cli.js","npx":"bin/npx-cli.js"}}', 'utf8')
    : read(path);
  fixture.fingerprints.set(join(fixture.npmRoot, "bin/npm-cli.js"), "8e5f6f3429f8cdbe693cdc29904e9d5a7b127a494bd15c804bd54c7403bfcbe7");
  fixture.fingerprints.set(join(fixture.npmRoot, "lib/commands/run.js"), "86080ad381490dd347b5cde5071a8d2444c1f471e795f4a88957e4726fca20ab");
  fixture.fingerprints.set(join(fixture.npmRoot, "node_modules/@npmcli/run-script/lib/run-script-pkg.js"), "94dea9ff50028869f4f88c4ec5e520d56fa7c2f6cc03422a9f06c44d291a0c34");
  fixture.fingerprints.set(join(fixture.npmRoot, "lib/utils/display.js"), "ec7af29eebcb43c362818ad2386518758a31692155f6363d8285182320972d8c");
  fixture.fingerprints.set(join(fixture.npmRoot, "node_modules/@npmcli/run-script/lib/make-spawn-args.js"), "d1647624f0ce227e5cff1c4570f3e754e0eaaf08041db354102ec2bdbbd721df");
  fixture.fingerprints.set(join(fixture.npmRoot, "node_modules/@npmcli/config/lib/index.js"), "938b85a17fde9f2355497fd4befc9bac45d406fb4afacd8af63322796697ff06");
  fixture.fingerprints.set(join(fixture.npmRoot, "node_modules/@npmcli/config/lib/definitions/definitions.js"), "701d85fcce4a266cc60e7273ac2d1ee7a3feec56b16f5e4705aad9f00844f58f");
  return fixture;
}

/** The account the workflow token writes as: `gh api repos/williacj/rigger/issues/1543 --jq .user` on 2026-12-10, an issue the nightly's host-record step opened, answered login `github-actions[bot]`, type `Bot`. */
export const ACTIONS_BOT = { login: 'github-actions[bot]', type: 'Bot' };
const OWNER = { login: 'williacj', type: 'User' };

/**
 * A forge's issues for the main-run writer, following GitHub's documented Issues contracts
 * (https://docs.github.com/en/rest/issues/issues and https://docs.github.com/en/rest/issues/comments):
 * the list answers open issues carrying the label, pull requests among them marked `pull_request`;
 * an issue read answers its `state`, `user` and `comments` count; lists page by `per_page` and
 * `page`, and a page with rows after it carries a `Link` header with `rel="next"`, as
 * https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api describes;
 * create answers 201 with the number, comment answers 201 with the id, and a commit status
 * (https://docs.github.com/en/rest/commits/statuses#create-a-commit-status) answers 201. What the writer posts is
 * authored by the workflow token's account; issues and comments the test seeds are the owner's
 * unless they name a `user`. `hooks.before(path, options)` runs before each answer, so a test can
 * refuse a call or change the store between calls.
 */
export function mainRunIssueStore(issues = [], hooks = {}) {
  const root = '/repos/williacj/rigger';
  const store = { issues: issues.map(issue => ({ labels: [{ name: 'main-run' }], state: 'open', body: '', title: 'Main run failed', user: OWNER, ...issue,
    comments: (issue.comments ?? []).map(comment => ({ user: OWNER, ...comment })) })), requests: [], writes: [], statuses: [] };
  const view = issue => ({ number: issue.number, title: issue.title, state: issue.state, labels: issue.labels, body: issue.body, user: issue.user, comments: issue.comments.length, ...(issue.pull_request ? { pull_request: {} } : {}) });
  const find = number => store.issues.find(issue => issue.number === number) ?? assert.fail('no issue #' + number);
  const page = (rows, number, url) => {
    const after = rows.length > number * 100;
    return { status: 200, link: after ? '<https://api.github.com/repositories/1/' + url + '&page=' + (number + 1) + '>; rel="next"' : null, body: rows.slice((number - 1) * 100, number * 100) };
  };
  store.request = async (path, options = {}) => {
    store.requests.push([options.method ?? 'GET', path]);
    const early = await hooks.before?.(path, options, store);
    if (early) return early;
    if (!options.method) {
      const list = /^\/repos\/williacj\/rigger\/issues\?state=open&labels=main-run&per_page=100&page=([0-9]+)$/.exec(path);
      if (list) return page(store.issues.filter(issue => issue.state === 'open' && issue.labels.some(label => label.name === 'main-run')).map(view), Number(list[1]), 'issues?state=open&labels=main-run&per_page=100');
      const comments = /^\/repos\/williacj\/rigger\/issues\/([0-9]+)\/comments\?per_page=100&page=([0-9]+)$/.exec(path);
      if (comments) return page(find(Number(comments[1])).comments, Number(comments[2]), 'issues/' + comments[1] + '/comments?per_page=100');
      const one = /^\/repos\/williacj\/rigger\/issues\/([0-9]+)$/.exec(path);
      assert.ok(one, 'unexpected read ' + path);
      return { status: 200, link: null, body: view(find(Number(one[1]))) };
    }
    assert.equal(options.method, 'POST');
    store.writes.push([path, options.body]);
    if (path === root + '/issues') {
      const number = 100 + store.issues.length;
      store.issues.push({ number, title: options.body.title, labels: options.body.labels.map(name => ({ name })), state: 'open', body: options.body.body, user: ACTIONS_BOT, comments: [] });
      return { status: 201, body: { number, html_url: 'https://github.com/williacj/rigger/issues/' + number } };
    }
    const status = /^\/repos\/williacj\/rigger\/statuses\/([a-f0-9]{40})$/.exec(path);
    if (status) {
      store.statuses.push({ sha: status[1], ...options.body });
      return { status: 201, body: { id: store.statuses.length, state: options.body.state, context: options.body.context } };
    }
    const target = /^\/repos\/williacj\/rigger\/issues\/([0-9]+)\/comments$/.exec(path);
    assert.ok(target, 'unexpected write ' + path);
    const issue = find(Number(target[1]));
    const id = 5000 + store.writes.length;
    issue.comments.push({ id, body: options.body.body, user: ACTIONS_BOT });
    return { status: 201, body: { id, html_url: 'https://github.com/williacj/rigger/issues/' + issue.number + '#issuecomment-' + id } };
  };
  return store;
}

let recordStepImports = 0;

/**
 * Runs the recording step as the workflow does: the actual `CI_RECORD` module imported with its
 * step environment, `CI_RECORD_ACTION=run`, against a supplied `fetch`. Returns the exit code the
 * module set and what it logged. `AbortSignal.timeout` is replaced for the import by a signal that
 * never aborts, so no real deadline is armed.
 */
export async function observeRecordStep(env, send) {
  const saved = { env: { ...process.env }, fetch: globalThis.fetch, exitCode: process.exitCode, log: console.log, error: console.error, timeout: AbortSignal.timeout };
  const logs = [], errors = [];
  try {
    Object.assign(process.env, { CI_RECORD_ACTION: 'run', ...env });
    globalThis.fetch = send;
    AbortSignal.timeout = () => new AbortController().signal;
    console.log = (...values) => logs.push(values.join(' '));
    console.error = (...values) => errors.push(values.join(' '));
    process.exitCode = undefined;
    recordStepImports += 1;
    await import('data:text/javascript;base64,' + Buffer.from(ci.env.CI_RECORD + '\n// step ' + recordStepImports + '\n').toString('base64'));
    return { exitCode: process.exitCode, logs, errors };
  } finally {
    for (const name of Object.keys(process.env)) if (!Object.hasOwn(saved.env, name)) delete process.env[name];
    Object.assign(process.env, saved.env);
    Object.assign(globalThis, { fetch: saved.fetch });
    AbortSignal.timeout = saved.timeout;
    console.log = saved.log; console.error = saved.error;
    process.exitCode = saved.exitCode;
  }
}

/** The commit a main run's plan selected, its event commit. */
export const MAIN_RUN_COMMIT = 'a'.repeat(40);

/** The `needs` a main run's later jobs read: a plan that selected `selected`, and each slow job's result as given. */
export function mainRunNeeds(results = {}, { selected = MAIN_RUN_COMMIT, plan = 'success', nightly = 'skipped' } = {}) {
  return { plan: { result: plan, outputs: plan === 'success' ? { mode: 'MAIN_RUN', selected } : {} }, nightly: { result: nightly, outputs: {} },
    full_ordinary: { result: 'success', outputs: {} }, full_host: { result: 'success', outputs: {} }, demo: { result: 'success', outputs: {} },
    ...Object.fromEntries(Object.entries(results).map(([job, result]) => [job, { result, outputs: {} }])) };
}

/** Whether GitHub starts `job` for these `needs`: its `if:` read from ci.yml, with the default `success()` check where it names no status function. */
export function declaredJobStarts(job, needs, github = { event_name: 'schedule' }) {
  return githubAdmits(ci.jobs[job].if, { github, needs }, needsStatus(needs));
}

/** The runner's own variables for a job of main run 4321 (https://docs.github.com/en/actions/reference/workflows-and-actions/variables#default-environment-variables). */
const MAIN_RUN_RUNNER = { GITHUB_EVENT_NAME: 'schedule', GITHUB_REF: 'refs/heads/main', GITHUB_REPOSITORY: 'williacj/rigger', GITHUB_RUN_ID: '4321', GITHUB_RUN_ATTEMPT: '1' };

/**
 * Runs `job`'s CI_RECORD step as ci.yml declares it: the step's `env` block evaluated over these
 * `needs`, with the runner's variables for run `runId`, against a fetch that answers from `store`. `lose(path, init)`
 * drops a response after the store has taken its write. Answers the exit code, the errors logged and
 * the results the step printed.
 */
export async function runDeclaredRecordStep(job, needs, store, { lose = () => false, runId = 4321 } = {}) {
  const steps = ci.jobs[job].steps.filter(step => step.env?.CI_RECORD_ACTION);
  assert.equal(steps.length, 1, job + ' has one CI_RECORD step');
  refuseUnmodelled(job, steps[0]);
  const env = Object.fromEntries(Object.entries(steps[0].env).map(([name, value]) => [name, githubInterpolate(value, { needs, github: { token: 'fixture-token' } })]));
  const step = await observeRecordStep({ ...MAIN_RUN_RUNNER, GITHUB_RUN_ID: String(runId), ...env }, async (url, init) => {
    assert.ok(url.startsWith('https://api.github.com/'), url);
    const path = url.slice('https://api.github.com'.length);
    const answer = await store.request(path, init.method === 'POST' ? { method: 'POST', body: JSON.parse(init.body) } : {});
    if (lose(path, init)) throw new TypeError('fetch failed');
    return new Response(JSON.stringify(answer.body), { status: answer.status, headers: answer.link ? { link: answer.link } : {} });
  });
  const results = step.logs.flatMap(line => { try { const held = JSON.parse(line); return held && typeof held.state === 'string' ? [held] : []; } catch { return []; } });
  return { ...step, results };
}

/**
 * A forge on 127.0.0.1 for a step run in a real shell: each request's method, path and JSON body
 * go to `answer`, whose `{ status, body | raw, link, headers }` is sent back, or whose `destroy`
 * drops the connection unanswered, and every request is kept.
 * The server closes when the test that made it ends.
 */
export async function localForge(t, answer) {
  const requests = [];
  const server = createServer((request, response) => {
    let text = '';
    request.on('data', (bytes) => { text += bytes; });
    request.on('end', async () => {
      const body = text === '' ? undefined : JSON.parse(text);
      requests.push({ method: request.method, path: request.url, body });
      let reply;
      try { reply = await answer(request.method, request.url, body); } catch { reply = { status: 500, body: { message: 'fixture refused' } }; }
      if (reply.destroy) { request.socket.destroy(); return; }
      response.writeHead(reply.status, { 'content-type': 'application/json', ...(reply.link ? { link: reply.link } : {}), ...(reply.headers ?? {}) });
      response.end(reply.raw ?? JSON.stringify(reply.body ?? {}));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { url: 'http://127.0.0.1:' + server.address().port, requests };
}

/** A checkout of main as a main run finds it: its event commit, and a later commit main has moved to. */
export function mainRunRepository(t) {
  const directory = repositoryAt(temporaryDirectory('rigger-main-run-', { context: t }), { 'docs/journal/event.md': 'event\n' });
  gitIn(directory, 'branch', '-M', 'main');
  const event = gitIn(directory, 'rev-parse', 'HEAD').trim();
  writeFileSync(join(directory, 'docs/journal/moved.md'), 'moved\n');
  gitIn(directory, 'add', '-A'); gitIn(directory, 'commit', '-qm', 'moved');
  return { directory, event, moved: gitIn(directory, 'rev-parse', 'HEAD').trim() };
}

/** A workflow value as GitHub hands it on: a `${{ }}` expression evaluated over `contexts`, any other text as written. */
const declared = (value, contexts) => githubInterpolate(value, contexts);

/** The step keys the harness models; any other it refuses rather than run past. */
const MODELLED_STEP_KEYS = new Set(['name', 'id', 'if', 'run', 'env', 'shell', 'continue-on-error', 'uses', 'with']);
/**
 * The shells the harness runs, as GitHub documents each
 * (https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idstepsshell):
 * none declared is `bash -e {0}`, `bash` is `bash --noprofile --norc -eo pipefail {0}`, `sh` is `sh -e {0}`.
 */
const SHELLS = new Map([[undefined, ['bash', '-e', '{0}']], ['bash', ['bash', '--noprofile', '--norc', '-eo', 'pipefail', '{0}']], ['sh', ['sh', '-e', '{0}']]]);

/** Throws on any declared workflow, job or step key or shell the harness does not model, naming it. */
function refuseUnmodelled(job, step) {
  if (ci.defaults !== undefined) throw new Error('the harness does not model workflow-level defaults');
  for (const key of ['defaults', 'continue-on-error', 'container', 'services']) {
    if (ci.jobs[job][key] !== undefined) throw new Error(job + ': the harness does not model the job key ' + key);
  }
  for (const key of Object.keys(step)) if (!MODELLED_STEP_KEYS.has(key)) throw new Error(job + ': the harness does not model the step key ' + key);
  if (!SHELLS.has(step.shell)) throw new Error(job + ': the harness does not model shell ' + JSON.stringify(step.shell));
}

/** The status-check state a step sees from the steps before it: `success()` while each concluded success, `failure()` once one failed. */
const stepStatus = (earlier) => ({ success: !earlier.some(({ conclusion }) => ['failure', 'cancelled'].includes(conclusion)), failure: earlier.some(({ conclusion }) => conclusion === 'failure') });

/**
 * Runs one step of `job` as GitHub Actions does
 * (https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idsteps):
 * - its `if:` with the default `success()` check over the steps before it
 *   (https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#status-check-functions);
 * - its `run:` text, with each `${{ }}` replaced, written to a script and run in its declared
 *   `shell`, as `SHELLS` gives it, in the job's workspace, with the workflow's, the job's and the
 *   step's `env` evaluated over `contexts` and the runner's variables: `GITHUB_API_URL` the local forge, and `GITHUB_OUTPUT`,
 *   `GITHUB_STEP_SUMMARY` and `GITHUB_EVENT_PATH` temporary files;
 * - `actions/checkout`, which clones `repository` into the workspace at its `path` and checks out
 *   its evaluated `ref`, the event commit where it names none,
 *   and `actions/setup-node`, which the host's Node stands for where the majors agree;
 * - each value with its `${{ }}` replaced and every other character kept;
 * - a refusal, by throwing, of any workflow, job or step key or shell it does not model;
 * - its `continue-on-error`, which "Prevents a job from failing when a step fails"
 *   (https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idstepscontinue-on-error),
 *   so its conclusion is success whatever its outcome.
 * Answers `{ outcome, conclusion, status, stdout, stderr, outputs }`, `skipped` where its `if:` refuses.
 */
export async function runWorkflowStep(t, { job, step, contexts, repository, forge, event, earlier = [], runId = 4321, workspace = temporaryDirectory('rigger-workspace-', { context: t }) }) {
  const skipped = { outcome: 'skipped', conclusion: 'skipped', outputs: {}, stdout: '', stderr: '' };
  refuseUnmodelled(job, step);
  if (!githubAdmits(step.if, contexts, stepStatus(earlier))) return skipped;
  if (step.uses === 'actions/checkout@v5') {
    // The inputs https://github.com/actions/checkout/blob/v5/action.yml names that this models:
    // `ref`, the event commit where absent; `path`, "relative to $GITHUB_WORKSPACE"; `fetch-depth`,
    // which a full clone always satisfies. Any other input is refused.
    const inputs = step.with ?? {};
    for (const key of Object.keys(inputs)) if (!['ref', 'path', 'fetch-depth'].includes(key)) throw new Error(job + ': the harness does not model checkout input ' + key);
    const ref = inputs.ref === undefined ? repository.event : declared(inputs.ref, contexts);
    const path = inputs.path === undefined ? '' : String(declared(inputs.path, contexts));
    if (isAbsolute(path) || path.split('/').includes('..')) throw new Error(job + ': the harness does not model checkout path ' + JSON.stringify(path));
    const into = join(workspace, path);
    cloneInto(repository.directory, into);
    gitIn(into, 'checkout', '-q', '--detach', ref === 'refs/heads/main' ? 'origin/main' : ref);
    return { ...skipped, outcome: 'success', conclusion: 'success' };
  }
  if (step.uses === 'actions/setup-node@v5') {
    // The host's Node stands for the one the step installs, so only a version of the host's major is modelled.
    const version = String(declared(step.with?.['node-version'], contexts));
    if (version.split('.')[0] !== process.versions.node.split('.')[0]) throw new Error(job + ': the harness runs Node ' + process.version + ' and does not model node-version ' + JSON.stringify(version));
    return { ...skipped, outcome: 'success', conclusion: 'success' };
  }
  assert.equal(typeof step.run, 'string', job + ': a step this harness cannot run: ' + JSON.stringify(step.uses));
  const runner = temporaryDirectory('rigger-step-', { context: t });
  const files = Object.fromEntries(['script', 'output', 'summary', 'event'].map((name) => [name, join(runner, name)]));
  // GitHub replaces each `${{ }}` in `run:` before the shell sees the script
  // (https://docs.github.com/en/actions/concepts/security/script-injections).
  writeFileSync(files.script, declared(step.run, contexts)); writeFileSync(files.output, ''); writeFileSync(files.summary, '');
  writeFileSync(files.event, JSON.stringify({ repository: { full_name: 'williacj/rigger', id: 44 }, ...event }));
  const env = Object.fromEntries([ci.env, ci.jobs[job].env, step.env].flatMap((block) => Object.entries(block ?? {})).map(([name, value]) => [name, declared(value, contexts)]));
  const { NODE_TEST_CONTEXT, ...inherited } = gitEnvironment();
  const shell = SHELLS.get(step.shell).map((word) => word === '{0}' ? files.script : word);
  const ran = await new Promise((resolve, reject) => {
    const child = spawn(shell[0], shell.slice(1), {
      cwd: workspace, signal: t.signal, stdio: ['ignore', 'pipe', 'pipe'],
      // The runner's GITHUB_ variables come last: a workflow cannot overwrite them
      // (https://docs.github.com/en/actions/reference/workflows-and-actions/variables#default-environment-variables).
      env: { ...inherited, RUNNER_TEMP: runner, ...env, GITHUB_WORKSPACE: workspace, GITHUB_EVENT_NAME: contexts.github.event_name, GITHUB_EVENT_PATH: files.event, GITHUB_REF: 'refs/heads/main', GITHUB_SHA: repository.event,
        GITHUB_REPOSITORY: 'williacj/rigger', GITHUB_REPOSITORY_OWNER: 'williacj', GITHUB_RUN_ID: String(runId), GITHUB_RUN_NUMBER: '9000', GITHUB_RUN_ATTEMPT: '1', GITHUB_JOB: job,
        GITHUB_API_URL: forge.url, GITHUB_OUTPUT: files.output, GITHUB_STEP_SUMMARY: files.summary },
    });
    console.log(JSON.stringify({ workflowStep: child.pid, job }));
    let stdout = '', stderr = '';
    child.stdout.on('data', (bytes) => { stdout += bytes; }); child.stderr.on('data', (bytes) => { stderr += bytes; });
    child.on('error', reject); child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
  const outputs = Object.fromEntries(readFileSync(files.output, 'utf8').split('\n').filter(Boolean).map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  const outcome = ran.status === 0 ? 'success' : 'failure';
  const tolerated = step['continue-on-error'] !== undefined && String(declared(step['continue-on-error'], contexts)) === 'true';
  return { ...ran, outputs, outcome, conclusion: tolerated ? 'success' : outcome };
}

/**
 * Runs `job` as GitHub Actions does: its `if:` with the default `success()` check over the results
 * of the jobs it needs (https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds),
 * then each step in order through `runWorkflowStep`, up to and including the one `through` names
 * where a caller stops at a job's admission step. The job concludes failure where a step concluded
 * failure, and its `outputs` are its declared mappings over its steps' outputs. Answers
 * `{ result, outputs, steps }`, result `skipped` where its `if:` refuses.
 */
export async function runWorkflowJob(t, { job, contexts: given, repository, forge, event, through = () => false, runId }) {
  const declaredJob = ci.jobs[job];
  // A job sees only the jobs it needs (https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#needs-context).
  const needs = Object.fromEntries([declaredJob.needs ?? []].flat().map((need) => [need, given.needs?.[need] ?? { result: 'skipped', outputs: {} }]));
  const contexts = { ...given, needs };
  if (!githubAdmits(declaredJob.if, { ...contexts, github: { ...contexts.github, job } }, needsStatus(needs))) return { result: 'skipped', outputs: {}, steps: [] };
  // Each job starts on a fresh runner with an empty workspace, which only its own checkout fills.
  const workspace = temporaryDirectory('rigger-workspace-', { context: t });
  const steps = [];
  for (const step of declaredJob.steps) {
    steps.push({ id: step.id, ...await runWorkflowStep(t, { job, step, contexts: { ...contexts, github: { ...contexts.github, job } }, repository, forge, event, earlier: steps, runId, workspace }) });
    if (through(step)) break;
  }
  const result = steps.some(({ conclusion }) => conclusion === 'failure') ? 'failure' : 'success';
  const byId = Object.fromEntries(steps.filter(({ id }) => id).map(({ id, outputs, outcome, conclusion }) => [id, { outputs, outcome, conclusion }]));
  const outputs = Object.fromEntries(Object.entries(declaredJob.outputs ?? {}).map(([key, mapping]) => [key, String(declared(mapping, { ...contexts, steps: byId }))]));
  return { result, outputs, steps };
}
