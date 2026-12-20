// ABOUTME: Tests the forge adapter's four runners: what each admits from its own side, what it
// refuses by name, and that a refused request sends nothing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { accessSync, constants, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { delimiter, join, resolve } from 'node:path';
import { closeSync, mkdirSync, openSync, readSync, symlinkSync } from 'node:fs';
import { realpathSync, unlinkSync } from 'node:fs';

import { itemWriteRunner, readRunner, schemaWriteRunner } from '../src/substrate/forge/runners.mjs';
import { repositoryWriteRunner } from '../src/substrate/forge/runners.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { installFakeGh } from './fake-gh.mjs';
import { repositoryWriteSide } from '../src/substrate/forge/repository-write.mjs';
import { itemWriteSide } from '../src/substrate/forge/item-write.mjs';
import { dirname } from 'node:path';
import { repositoryReads } from '../src/substrate/forge/read.mjs';
import { GH_MINIMUM, readGhVersion } from '../src/substrate/forge/read.mjs';
import { ghVersion } from '../src/cli/doctor.mjs';
import { stubGh } from './stub-gh.mjs';
import { UNKILLED } from './process-fixtures.mjs';

/**
 * A stand-in for the one spawn a runner makes, recording every command it is handed and answering
 * `answer` for each. A refusal is shown by what this never received.
 */
function recording(answer = () => ({ status: 0, stdout: '{}', stderr: '' })) {
  const sent = [];
  const send = (command, args) => {
    sent.push([command, ...args]);
    return answer(command, args);
  };
  send.sent = sent;
  return send;
}

test('the repository-write runner appends an issue comment without requiring a pull-request read', async () => {
  const args = ['api', 'repos/williacj/rigger/issues/12/comments', '-X', 'POST', '-f', 'body=Card needs an owner decision'];
  const send = recording((command, request) => request[3] === 'GET'
    ? { status: 1, stdout: '', stderr: 'gh: Not Found (HTTP 404)' }
    : { status: 0, stdout: '{"id":1,"body":"Card needs an owner decision"}', stderr: '' });

  const said = await repositoryWriteRunner(args, { send });

  assert.equal(said.status, 0);
  assert.deepEqual(send.sent, [['gh', ...args]]);
});

test('the repository-write runner admits exactly one issue-label addition by shape, not workflow meaning', async () => {
  for (const label of ['needs-owner', 'customer:publish']) {
    const args = ['api', 'repos/williacj/rigger/issues/214/labels', '-X', 'POST', '-f', `labels[]=${label}`];
    const send = recording();

    assert.equal((await repositoryWriteRunner(args, { send })).status, 0);
    assert.deepEqual(send.sent, [['gh', ...args]]);
  }
});

test('issue comment and label request-shape refusals send no request', async () => {
  for (const endpoint of ['comments', 'labels']) {
    const path = `repos/williacj/rigger/issues/214/${endpoint}`;
    const payload = endpoint === 'comments' ? 'body=Review' : 'labels[]=customer:publish';
    const refused = [
      ...['GET', 'PUT', 'PATCH', 'DELETE'].map((verb) => ['api', path, '-X', verb, '-f', payload]),
      ['api', path, '--method', 'POST', '-f', payload],
      ['api', path, '-X', 'POST', '-F', payload],
      ['api', path, '-X', 'POST', '-f', payload, '-f', 'extra=value'],
      ['api', path, '-X', 'POST', '-f', payload, '-f', payload],
      ['api', `${path}/1`, '-X', 'POST', '-f', payload],
      ['api', `${path}\n`, '-X', 'POST', '-f', payload],
      ['api', path, '-X', 'POST'],
      ...['', '0', '-1', 'text', '1.5', '214/extra'].map((target) =>
        ['api', `repos/williacj/rigger/issues/${target}/${endpoint}`, '-X', 'POST', '-f', payload]),
      ['api', `repos//rigger/issues/214/${endpoint}`, '-X', 'POST', '-f', payload],
      ['api', `repos/williacj//issues/214/${endpoint}`, '-X', 'POST', '-f', payload],
    ];
    if (endpoint === 'labels') refused.push(
      ['api', path, '-X', 'POST', '-f', 'labels[]'],
      ['api', path, '-X', 'POST', '-f', 'labels=customer:publish'],
      ['api', path, '-X', 'POST', '-f', 'labels[]=one', '-f', 'labels[]=two'],
    );
    for (const args of refused) {
      const send = recording();
      await assert.rejects(repositoryWriteRunner(args, { send }), /repository-write/, JSON.stringify(args));
      assert.deepEqual(send.sent, [], JSON.stringify(args));
    }
  }
});

test('the read runner sends `gh auth status`, which its read allowlist names', async () => {
  const send = recording(() => ({ status: 0, stdout: 'Logged in', stderr: '' }));

  const said = await readRunner(['auth', 'status'], { send });

  assert.deepEqual(send.sent, [['gh', 'auth', 'status']]);
  assert.equal(said.stdout, 'Logged in');
});

test('the read runner refuses a subcommand its read allowlist does not name, naming it, and sends nothing', async () => {
  // The defect this catches is a read runner that admits any `gh` subcommand it does not
  // recognise as `api`, which sends `gh issue close` and `gh project item-archive` as reads.
  for (const args of [['issue', 'close', '12'], ['project', 'item-archive', '6'], ['auth', 'status', '--show-token']]) {
    const send = recording();
    await assert.rejects(readRunner(args, { send }), (error) => error.message.includes(args.join(' ')), args.join(' '));
    assert.deepEqual(send.sent, [], args.join(' '));
  }
});

test('the read runner sends `gh api <path>` given an explicit GET and nothing else', async () => {
  for (const args of [['api', 'rate_limit', '-X', 'GET'], ['api', 'rate_limit', '--method', 'GET']]) {
    const send = recording();
    await readRunner(args, { send });
    assert.deepEqual(send.sent, [['gh', ...args]]);
  }
});

test("the read runner sends `gh api <path> -X GET` carrying the header that asks for a pull request's diff", async () => {
  // The one header a read needs: GitHub serves a pull request as its diff under this media type.
  const args = ['api', 'repos/williacj/rigger/pulls/12', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff', '--allow-escape-sequences'];
  const send = recording();

  await readRunner(args, { send });

  assert.deepEqual(send.sent, [['gh', ...args]]);
});

test('the read runner refuses `gh api <path>` carrying any header but the diff media type or the policy API version, or either header anywhere but alone after `-X GET`, and sends nothing', async () => {
  // The defect this catches is a runner admitting any `-H` once it admits one: a header can
  // override the method, ask for another media type than the diff, or another policy API version.
  const refused = [
    ['api', 'rate_limit', '-X', 'GET', '--allow-escape-sequences'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10', '--allow-escape-sequences'],
    ['api', 'rate_limit', '-X', 'GET', '--allow-escape-sequences', '-H', 'Accept: application/vnd.github.diff'],
    ['api', 'rate_limit', '--method', 'GET', '-H', 'Accept: application/vnd.github.diff', '--allow-escape-sequences'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'Accept: application/vnd.github.raw'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'accept: application/vnd.github.diff'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff', '-H', 'X-HTTP-Method-Override: DELETE'],
    ['api', 'rate_limit', '--method', 'GET', '-H', 'Accept: application/vnd.github.diff'],
    ['api', 'rate_limit', '-H', 'Accept: application/vnd.github.diff', '-X', 'GET'],
    ['api', 'rate_limit', '-X', 'POST', '-H', 'Accept: application/vnd.github.diff'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2022-11-28'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-11'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10 '],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'x-github-api-version: 2026-03-10'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version:2026-03-10'],
    ['api', 'rate_limit', '--method', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10', '-H', 'Accept: application/vnd.github.diff'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff', '-H', 'X-GitHub-Api-Version: 2026-03-10'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10', '-H', 'X-HTTP-Method-Override: DELETE'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10', '-f', 'a=b'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10', '--paginate'],
    ['api', 'rate_limit', '-H', 'X-GitHub-Api-Version: 2026-03-10', '-X', 'GET'],
    ['api', 'rate_limit', '-X', 'POST', '-H', 'X-GitHub-Api-Version: 2026-03-10'],
  ];
  for (const args of refused) {
    const send = recording();
    await assert.rejects(readRunner(args, { send }), (error) => error.message.includes(args.join(' ')), args.join(' '));
    assert.deepEqual(send.sent, [], args.join(' '));
  }
});

test('the read runner sends `gh api <path> -X GET` carrying the API version the Actions policy endpoints are read at', async () => {
  // GitHub serves the Actions policy endpoints at API version 2026-03-10 (docs.github.com, "REST
  // API endpoints for GitHub Actions policies", read 2026-11-09), so `doctor`'s policy reads send it.
  const args = ['api', 'repos/williacj/rigger/actions/policies?per_page=100&page=1', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10'];
  const send = recording();

  await readRunner(args, { send });

  assert.deepEqual(send.sent, [['gh', ...args]]);
});

/** Forms of `gh api <path>` the read runner refuses: every one but an explicit GET alone. */
const REFUSED_PATH_FORMS = [
  ['api', 'rate_limit'],
  ['api', 'rate_limit', '-f', 'a=b'],
  ['api', 'rate_limit', '-F', 'a=b'],
  ['api', 'rate_limit', '--input', 'body.json'],
  ['api', 'rate_limit', '-X', 'POST'],
  ['api', 'rate_limit', '-X', 'GET', '-f', 'a=b'],
  ['api', 'rate_limit', '-X', 'GET', '-H', 'X-HTTP-Method-Override: DELETE'],
];

/**
 * Forms whose path slot holds a flag, so the flag takes the next word as its value and the
 * `-X GET` after it is not what it looks like. With `--input`, gh reads a file named `-X` and
 * sends `POST /GET` with its content as the body.
 */
const FLAG_IN_PATH_SLOT = [
  ['api', '--input', '-X', 'GET'],
  ['api', '--method', '-X', 'GET'],
  ['api', '--hostname', '-X', 'GET'],
];

/**
 * The installed real `gh`, by its absolute path, passing over the suite's refusing executable
 * and the `installFakeGh` executable. This probe is the suite's one sanctioned exception: its
 * request goes only to its local proxy (the architect's ruling on #276, section 4).
 */
function installedGh() {
  return realGhOnPath();
}

/** Ordered, opt-in observations of the real gh fixture without recording credentials. */
function traceGh(stage, details = {}) {
  if (!process.env.C755_TRACE) return;
  process.stderr.write(`C755_TRACE ${JSON.stringify({ stage, pid: process.pid, ...details })}\n`);
}

/** The exact resolver inputs and the decision each PATH entry permits. */
function traceGhCandidates(stage) {
  if (!process.env.C755_TRACE) return;
  const refusing = resolve(process.env.RIGGER_REFUSING_GH_DIR || '.');
  traceGh(stage, { path: process.env.PATH, refusing });
  for (const entry of process.env.PATH.split(delimiter)) {
    const dir = resolve(entry || '.');
    const file = join(dir, 'gh');
    let executable = false;
    let target = null;
    let fingerprint = null;
    let error = null;
    try {
      accessSync(file, constants.X_OK);
      executable = true;
      target = realpathSync.native(file);
      if (dir !== refusing) fingerprint = installedFake(file);
    } catch (cause) {
      error = `${cause.code || cause.name}: ${cause.message}`;
    }
    traceGh('candidate', { stage, file, dir, target, executable, excluded: dir === refusing, fingerprint, error });
  }
}

/** State of the already selected absolute executable at the spawn boundary. */
function selectedGhState(gh) {
  try {
    accessSync(gh, constants.X_OK);
    return { target: realpathSync.native(gh), executable: true, fingerprint: installedFake(gh) };
  } catch (error) {
    return { target: null, executable: false, error: `${error.code || error.name}: ${error.message}` };
  }
}

/**
 * The `gh` a spawn finds on `path`, by its absolute path, passing over the directory `skipping`,
 * or null where there is none. An empty entry is the working directory to a spawn.
 */
function ghOn(path = '', skipping = null) {
  return executableOnPath('gh', path, (_, dir) => dir !== skipping);
}

test('npm test puts its refusing gh first on the path every test inherits', async () => {
  // #276: a test that fails to pass its stand-in through, in its own process or in a child that
  // inherits its path, reaches the `gh` this path resolves. `npm test` puts one there that refuses
  // and records, and fails the run when it was called. The defect this catches is a suite run
  // with that `gh` gone or behind another one, where such a test reaches the installed `gh`.
  const refusing = process.env.RIGGER_REFUSING_GH_DIR;
  assert.ok(refusing, 'this run put no refusing gh on the path: run the suite with `npm test`, which runs test/suite.sh');
  assert.equal(ghOn(process.env.PATH), resolve(refusing, 'gh'));
});

/**
 * The method and body `gh` really sends for `gh api` given `args`, caught by a proxy on this
 * machine so that nothing leaves it.
 *
 * `github.localhost` is the one host `gh` speaks plain HTTP to, which is what lets a local proxy
 * read the request line; the token is a dummy the proxy never checks. Asked with `execFile`
 * rather than a synchronous spawn, because this process is also the proxy answering it.
 */
async function methodGhSends(gh, args, cwd = process.cwd()) {
  const seen = [];
  const proxy = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      seen.push({ method: request.method, body });
      seen.at(-1).path = request.url;
      traceGh('proxy-request', { method: request.method, body });
      if (process.env.RIGGER_GH_PROBE_FAILURE === 'proxy') {
        traceGh('proxy-response', { status: 503 });
        response.writeHead(503, { 'content-type': 'application/json' });
        response.end('{"message":"local proxy request failed"}');
        return;
      }
      response.setHeader('content-type', 'application/json');
      traceGh('proxy-response', { status: 200 });
      response.end('{}');
    });
  });
  await new Promise((listening) => proxy.listen(0, '127.0.0.1', listening));
  const config = temporaryDirectory('rigger-gh-method-');
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    GH_CONFIG_DIR: config,
    GH_HOST: 'github.localhost',
    GH_ENTERPRISE_TOKEN: 'not-a-token',
    GH_NO_UPDATE_NOTIFIER: '1',
    HTTP_PROXY: `http://127.0.0.1:${proxy.address().port}`,
  };
  const heldPath = process.env.PATH;
  try {
    await new Promise((done, failed) => {
      if (process.env.C755_TRANSITION === 'resolver') {
        process.env.PATH = process.env.RIGGER_REFUSING_GH_DIR;
        traceGh('transition', { kind: 'resolver', selected: process.env.C755_REAL_LINK });
        traceGhCandidates('before-call');
      }
      if (process.env.C755_TRANSITION === 'missing') {
        unlinkSync(gh);
        traceGh('transition', { kind: 'missing', selected: gh });
      }
      if (process.env.C755_TRANSITION === 'fake') {
        unlinkSync(gh);
        symlinkSync(process.env.C755_FAKE_GH, gh);
        traceGh('transition', { kind: 'fake', selected: gh, target: process.env.C755_FAKE_GH });
      }
      if (process.env.C755_TRANSITION === 'refusing') {
        unlinkSync(gh);
        const target = join(process.env.RIGGER_REFUSING_GH_DIR, 'gh');
        symlinkSync(target, gh);
        traceGh('transition', { kind: 'refusing', selected: gh, target });
      }
      const spawnCwd = process.env.RIGGER_GH_PROBE_FAILURE === 'spawn' ? join(config, 'missing') : cwd;
      traceGh('attempt', { gh, args, spawnCwd, state: selectedGhState(gh) });
      execFile(gh, args, { env, cwd: spawnCwd }, (error) => {
        traceGh('spawn-result', { gh, args, code: error?.code ?? 0, message: error?.message ?? null });
        if (error) failed(new Error(`gh ${args.join(' ')}: ${error.message}`, { cause: error }));
        else done();
      });
    });
  } finally {
    process.env.PATH = heldPath;
    proxy.close();
  }
  const named = seen.map(({ method, path }) => `${method} ${path}`).join('\n');
  assert.equal(seen.length, 1, `\`gh ${args.join(' ')}\` sent ${seen.length} requests:\n${named}`);
  return seen[0];
}

// Host reason: wiring; real gh must print the proxy's non-JSON diff through the default read transport.
// Rigger decision: none; this observes the unconditional diff request and gh's printed bytes.
test('real gh refuses an ESC byte diff without the flag and readDiff preserves it byte for byte', { timeout: 60_000 }, async (t) => {
  const gh = installedGh();
  if (!gh) return t.skip('no real gh on PATH; raw diff escape probe not run');
  const served = 'diff --git a/a.txt b/a.txt\n--- a/a.txt\n+++ b/a.txt\n@@ -1 +1 @@\n-old\n+é\x1b[31m "quoted" \\ tail\n';
  const seen = [];
  const proxy = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => {
      seen.push({ method: request.method, body, accept: request.headers.accept, path: request.url });
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      response.end(served);
    });
  });
  const home = temporaryDirectory('rigger-gh-diff-');
  await new Promise((listening) => proxy.listen(0, '127.0.0.1', listening));
  const held = process.env;
  try {
    // An agent marker makes gh probe event subscriptions after a successful pull read.
    // Give both invocations only the environment of this diff probe.
    process.env = {
      PATH: `${dirname(gh)}${delimiter}${held.PATH}`,
      HOME: home, GH_CONFIG_DIR: join(home, 'config'), XDG_CACHE_HOME: join(home, 'cache'),
      GH_HOST: 'github.localhost', GH_ENTERPRISE_TOKEN: 'not-a-token', GH_TOKEN: 'not-a-token',
      GITHUB_TOKEN: 'not-a-token', GITHUB_ENTERPRISE_TOKEN: 'not-a-token', GH_NO_UPDATE_NOTIFIER: '1',
      HTTP_PROXY: `http://127.0.0.1:${proxy.address().port}`, HTTPS_PROXY: `http://127.0.0.1:${proxy.address().port}`, NO_PROXY: '',
    };
    const base = await new Promise((done) => execFile(gh,
      ['api', 'repos/williacj/rigger/pulls/301', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff'],
      { env: { ...process.env } }, (error, stdout, stderr) => done({ exit: error?.code ?? 0, stdout, stderr })));
    assert.equal(typeof base.exit, 'number', 'real gh started and returned an exit code');
    assert.notEqual(base.exit, 0, 'the unflagged raw ESC diff is refused by real gh');
    assert.equal(base.stdout, '');
    assert.match(base.stderr, /terminal escape sequences/);
    assert.equal(seen.length, 1, 'only the unflagged diff request reached the proxy');
    let read;
    await assert.doesNotReject(async () => {
      read = await repositoryReads({ repo: 'williacj/rigger' }, { emitter: UNKILLED }).readDiff(301);
    }, 'the default transport must read the ESC diff through real gh');
    assert.deepEqual(Buffer.from(read), Buffer.from(served), 'real gh preserves every served byte, including ESC');
    const named = seen.map(({ method, path, accept }) => `${method} ${path} accept: ${accept}`).join('\n');
    assert.equal(seen.length, 2, `the proxy should see the base request and the adapter request alone, and saw ${seen.length}:\n${named}`);
    for (const request of seen) {
      assert.deepEqual({ method: request.method, body: request.body, accept: request.accept }, {
        method: 'GET', body: '', accept: 'application/vnd.github.diff',
      });
      assert.ok(request.path.endsWith('/repos/williacj/rigger/pulls/301'), request.path);
    }
  } finally {
    process.env = held;
    await new Promise((closed) => proxy.close(closed));
  }
});

// Host reason: wiring; the version read must reach the host's real gh through the read runner and L0, and read what it prints.
// Rigger decision: test/gh-version.test.mjs — the gh version line reaches the minimum exactly where the version gh reports does, compared by number and never as text.
test("the forge adapter's version read is the release on real gh's own first line, and a gh at the minimum takes the diff read's flag", { timeout: 60_000 }, async (t) => {
  // `D16` rule 2: gh owns which release it is, and the read is a copy of its answer, so the host's
  // gh is asked each run and the relation asserted, never today's number. The defects this catches
  // are a read that takes its version from anywhere but gh's first line, and a minimum below the
  // release that first accepts `--allow-escape-sequences`, which `readDiff` sends.
  const gh = installedGh();
  if (!gh) return t.skip('no real gh on PATH; version read probe not run');
  const environment = { PATH: `${dirname(gh)}${delimiter}${process.env.PATH}`, GH_CONFIG_DIR: temporaryDirectory('rigger-gh-version-'), GH_NO_UPDATE_NOTIFIER: '1' };
  const ask = (args) => new Promise((done) => execFile(gh, args, { env: { ...process.env, ...environment } },
    (error, stdout, stderr) => done({ exit: error ? error.code : 0, stdout, stderr })));
  const own = await ask(['--version']);
  assert.equal(own.exit, 0, own.stderr);
  const printed = own.stdout.split('\n')[0].match(/^gh version (\d+)\.(\d+)\.(\d+)/);
  assert.ok(printed, `real gh's first line names no release: ${own.stdout}`);

  const held = Object.fromEntries(Object.keys(environment).map((name) => [name, process.env[name]]));
  Object.assign(process.env, environment);
  let read;
  try {
    read = await readGhVersion({ emitter: UNKILLED });
  } finally {
    for (const [name, value] of Object.entries(held)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
  assert.equal(read.version, printed.slice(1).join('.'), `the read gave ${read.version} for ${own.stdout}`);

  const [major, minor, patch] = printed.slice(1).map(Number);
  const [wantMajor, wantMinor, wantPatch] = GH_MINIMUM.split('.').map(Number);
  const reaches = major !== wantMajor ? major > wantMajor : minor !== wantMinor ? minor > wantMinor : patch >= wantPatch;
  if (reaches) {
    const help = await ask(['api', '--help']);
    assert.equal(help.exit, 0, help.stderr);
    assert.match(help.stdout + help.stderr, /--allow-escape-sequences/, `gh ${read.version} reaches ${GH_MINIMUM} and its \`gh api --help\` lists no --allow-escape-sequences`);
  }
});

// Host reason: wiring; doctor's version check must reach a gh found on the path through the read runner's real L0 spawn, which a scripted host cannot show.
// Rigger decision: test/gh-version.test.mjs — the version read records one forge read call.end, ok, for the gh it started through L0.
test('the gh version check reaches gh only through the forge read runner, which records the read as a forge call', async () => {
  // This test owns the wiring: the defect it catches is a version check that reaches gh by a
  // route of its own, around the read runner's allowlist, while still reaching the gh on the path
  // and reporting a line. Only the forge adapter's runner records a forge `call.end`
  // (`ARCHITECTURE.md`, "L0's call events"), so a gh reached any other way leaves none. Which side
  // and outcome that record carries is `test/gh-version.test.mjs`'s to prove, and the verdict is
  // that file's too, so neither is asserted here. The gh asked is a stand-in first on the path.
  // `gh --version` as gh 2.103.3 answered it on macOS on 2026-11-21 (#1448, "Measured").
  const gh = stubGh({ status: 0, stdout: 'gh version 2.103.3 (2026-10-26)\nhttps://github.com/cli/cli/releases/tag/v2.103.3\n', stderr: '' });
  const events = [];
  const emitter = { emit: (event, fields) => { events.push({ event, ...fields }); } };
  const held = process.env.PATH;
  process.env.PATH = gh.first();
  let line;
  try {
    line = await ghVersion({ emitter });
  } finally {
    process.env.PATH = held;
  }
  assert.equal(line.name, 'gh version', line.detail);
  assert.deepEqual(gh.calls(), ['--version']);
  assert.equal(events.filter(({ event, system }) => event === 'call.end' && system === 'forge').length, 1, JSON.stringify(events));
});

test('the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body', async (t) => {
  const gh = installedGh();
  traceGh('live-first', { selected: gh });
  if (!gh) return t.skip('no real gh on PATH; real-gh method/body probe not run');
  // `D16` rule 2: `gh` owns which method `gh api` sends, and the runner's rule is a copy of that
  // answer. So `gh` is asked, each run, and the relation asserted: a form the runner admits is one
  // `gh` sends as a GET carrying nothing, and a form `gh` sends any other way is one it refuses.
  // The defect this catches is the day `gh` changes its default, which a pinned table would go on
  // agreeing with.
  // The directory gh runs in holds a file named `-X`, for the form whose path slot is `--input`.
  const inputs = temporaryDirectory('rigger-gh-input-');
  const body = join(inputs, 'body.json');
  writeFileSync(body, '{"a":1}');
  writeFileSync(join(inputs, '-X'), '{"a":1}');
  const forms = [
    ['api', 'rate_limit', '-X', 'GET'],
    ['api', 'rate_limit', '--method', 'GET'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'X-GitHub-Api-Version: 2026-03-10'],
    ['api', 'rate_limit', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff', '--allow-escape-sequences'],
    ...REFUSED_PATH_FORMS.map((form) => form.map((word) => (word === 'body.json' ? body : word))),
    FLAG_IN_PATH_SLOT[0],
  ];
  for (const args of forms) {
    const sent = await methodGhSends(gh, args, inputs);
    let admitted = true;
    try {
      await readRunner(args, { send: recording() });
    } catch {
      admitted = false;
    }
    const aRead = sent.method === 'GET' && sent.body === '';
    if (admitted) assert.ok(aRead, `the runner admits \`gh ${args.join(' ')}\`, which gh sends as ${sent.method}`);
    if (!aRead) assert.equal(admitted, false, `\`gh ${args.join(' ')}\` is sent as ${sent.method}`);
  }
});

const LIVE_GH_PROBE = 'the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body';

test('repository-write comment and one-label forms match installed gh JSON, and an empty label array is refused', async (t) => {
  const gh = installedGh();
  if (!gh) return t.skip('no real gh on PATH; repository-write method/body probe not run');
  const body = 'Owner input\n$(printf remains-data); "quoted"';
  const label = 'customer:publish';
  const forms = [
    { args: ['api', 'repos/williacj/rigger/issues/214/comments', '-X', 'POST', '-f', `body=${body}`], payload: { body } },
    { args: ['api', 'repos/williacj/rigger/issues/214/labels', '-X', 'POST', '-f', `labels[]=${label}`], payload: { labels: [label] } },
  ];
  for (const { args, payload } of forms) {
    const sent = await methodGhSends(gh, args);
    assert.equal(sent.method, 'POST');
    assert.deepEqual(JSON.parse(sent.body), payload);
    const send = recording();
    await repositoryWriteRunner(args, { send });
    assert.deepEqual(send.sent, [['gh', ...args]]);
  }
  const empty = ['api', 'repos/williacj/rigger/issues/214/labels', '-X', 'POST', '-f', 'labels[]'];
  const sent = await methodGhSends(gh, empty);
  assert.deepEqual(JSON.parse(sent.body), { labels: [] }, 'gh changed its empty-array spelling; revisit the runner boundary');
  const send = recording();
  await assert.rejects(repositoryWriteRunner(empty, { send }), /repository-write runner refuses/);
  assert.deepEqual(send.sent, []);
});

test('status-issue request forms match installed gh methods, payloads and encoded label paths', async (t) => {
  const gh = installedGh();
  if (!gh) return t.skip('no real gh on PATH; status-issue method/body probe not run');
  const board = { repo: 'williacj/rigger', project: 6 };
  const title = 'Status\n"quoted" $(printf data)';
  const body = 'Hold\n"quoted" $(printf data)';
  const openingLabel = 'status\n"quoted" $(printf data)';
  const calls = [];
  const send = (command, args) => {
    calls.push(args);
    if (args[1] === 'repos/williacj/rigger/issues' && args[3] === 'POST') return { status: 0, stdout: JSON.stringify({ number: 214, labels: [{ name: openingLabel }] }), stderr: '' };
    if (args[1] === 'repos/williacj/rigger/issues/214' && args[3] === 'GET') return { status: 0, stdout: '{"node_id":"I_issue214"}', stderr: '' };
    if (args.at(-1).startsWith('query=query')) return { status: 0, stdout: '{"data":{"repositoryOwner":{"projectV2":{"id":"PVT_board","field":{"id":"PVTSSF_status","options":[]}}}}}', stderr: '' };
    if (args[1] === 'graphql') return { status: 0, stdout: '{"data":{"addProjectV2ItemById":{"item":{"id":"PVTI_added"}}}}', stderr: '' };
    return { status: 0, stdout: '{}', stderr: '' };
  };
  const repository = repositoryWriteSide(board, { send });
  await repository.openIssue(title, body, openingLabel);
  await repository.closeIssue(214);
  for (const label of ['a/b', 'a?b', 'a#b', 'a b', 'a\nb']) await repository.removeIssueLabel(214, label);
  await itemWriteSide(board, { send }).addIssue(214);

  const open = await methodGhSends(gh, calls[0]);
  assert.equal(open.method, 'POST');
  assert.deepEqual(JSON.parse(open.body), { title, body, labels: [openingLabel] });
  const close = await methodGhSends(gh, calls[1]);
  assert.equal(close.method, 'PATCH');
  assert.deepEqual(JSON.parse(close.body), { state: 'closed' });
  for (const [index, label] of ['a/b', 'a?b', 'a#b', 'a b', 'a\nb'].entries()) {
    const removed = await methodGhSends(gh, calls[index + 2]);
    assert.equal(removed.method, 'DELETE');
    assert.equal(removed.body, '');
    assert.equal(decodeURIComponent(removed.path.split('/').at(-1)), label);
    assert.ok(removed.path.endsWith(encodeURIComponent(label)));
  }
  const add = await methodGhSends(gh, calls.at(-1));
  assert.equal(add.method, 'POST');
  assert.deepEqual(JSON.parse(add.body), { query: calls.at(-1).at(-1).slice('query='.length) });
});

function executableOnPath(name, path = process.env.PATH, accept = () => true) {
  for (const entry of path.split(delimiter)) {
    const dir = resolve(entry || '.');
    const file = join(dir, name);
    try {
      accessSync(file, constants.X_OK);
    } catch {
      continue;
    }
    if (accept(file, dir)) return file;
  }
  return null;
}

function installedFake(gh) {
  let file;
  try {
    file = openSync(gh, 'r');
  } catch {
    return false;
  }
  const bytes = Buffer.alloc(512);
  try {
    const count = readSync(file, bytes, 0, bytes.length, 0);
    return bytes.toString('utf8', 0, count).includes('/test/fake-gh.mjs');
  } finally {
    closeSync(file);
  }
}

function realGhOnPath() {
  const refusing = process.env.RIGGER_REFUSING_GH_DIR;
  traceGhCandidates('lookup');
  return executableOnPath('gh', process.env.PATH, (gh, dir) => dir !== resolve(refusing || '.') && !installedFake(gh));
}

async function runGhCell(t, entries, realGh, failure = null, allTests = false) {
  const root = temporaryDirectory('rigger-gh-cell-', { context: t });
  const tools = join(root, 'tools');
  mkdirSync(tools);
  for (const name of ['node', 'sh', 'git', 'mktemp', 'mkdir', 'chmod', 'rm', 'mkfifo', 'cat', 'ln', 'rmdir', ...(process.platform === 'darwin' ? ['sw_vers'] : []), 'uname']) {
    const executable = name === 'node' ? process.execPath : executableOnPath(name);
    assert.ok(executable, `${name} is needed by npm test`);
    symlinkSync(executable, join(tools, name));
  }
  const fakeDir = join(root, 'fake');
  const realDir = join(root, 'real');
  mkdirSync(fakeDir);
  mkdirSync(realDir);
  const fake = installFakeGh(fakeDir, { repo: 'acme/widgets', project: 3 });
  if (realGh) symlinkSync(realGh, join(realDir, 'gh'));
  const path = [...entries.map((entry) => (entry === 'F' ? fakeDir : realDir)), tools].join(delimiter);
  const env = { ...process.env, PATH: path };
  const transition = process.env.C755_CELL_TRANSITION || (t.name.startsWith('P2-S control') ? process.env.C755_HOOK_CONTROL : null);
  delete env.NODE_TEST_CONTEXT;
  delete env.C755_TRANSITION;
  env.RIGGER_GH_CELL_CHILD = '1';
  traceGh('cell-start', { entries, realGh, transition, path });
  if (failure) env.RIGGER_GH_PROBE_FAILURE = failure;
  if (transition) {
    env.C755_TRANSITION = transition;
    env.C755_REAL_LINK = join(realDir, 'gh');
    env.C755_FAKE_GH = fake.gh;
  }
  if (transition === 'no-inner-real') {
    unlinkSync(join(realDir, 'gh'));
    traceGh('transition', { kind: transition, selected: realGh, removed: join(realDir, 'gh') });
  }
  const selection = allTests ? [] : [`--test-name-pattern=${LIVE_GH_PROBE}`];
  const result = await new Promise((done) => {
    execFile(process.execPath, [process.env.npm_execpath, 'run', 'test:host', '--', '--test-reporter=tap', ...selection, 'test/forge-runners.test.mjs'],
      { env, maxBuffer: 2 * 1024 * 1024 }, (error, stdout, stderr) => done({ error, output: stdout + stderr }));
  });
  if (process.env.C755_TRACE) process.stderr.write(result.output);
  return { ...result, fake };
}

async function successfulGhCell(t, entries) {
  if (process.env.RIGGER_GH_CELL_CHILD === '1') return;
  const realGh = realGhOnPath();
  if (!realGh) return t.skip('no installed real gh available for the cell fixture');
  const { error, output, fake } = await runGhCell(t, entries, realGh);
  assert.equal(error, null, output);
  assert.match(output, /^ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body$/m);
  assert.doesNotMatch(output, /^ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body # SKIP/m, 'the live real-gh probe was skipped');
  assert.deepEqual(fake.sent(), []);
}

async function failedGhCell(t, entries, failure) {
  if (process.env.RIGGER_GH_CELL_CHILD === '1') return;
  const realGh = realGhOnPath();
  if (!realGh) return t.skip('no installed real gh available for the cell fixture');
  const { error, output, fake } = await runGhCell(t, entries, realGh, failure);
  assert.ok(error, output);
  assert.match(output, /not ok \d+ - the read runner admits a `gh api <path>` form/);
  assert.match(output, /api rate_limit -X GET/);
  assert.match(output, failure === 'spawn' ? /ENOENT/ : /local proxy request failed/);
  assert.doesNotMatch(output, /# SKIP no real gh on PATH/);
  assert.deepEqual(fake.sent(), []);
}

async function noRealGhCell(t, entries) {
  if (process.env.RIGGER_GH_CELL_CHILD === '1') return;
  const { error, output, fake } = await runGhCell(t, entries, null, null, true);
  assert.equal(error, null, output);
  assert.match(output, /ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body # SKIP no real gh on PATH; real-gh method\/body probe not run/);
  assert.match(output, /# fail 0/);
  assert.deepEqual(fake.sent(), []);
}

test('P1-S: fake then real gh runs the live method and body probe through real gh', (t) => successfulGhCell(t, ['F', 'R']));
test('P1-X: fake then real gh reports a real spawn failure without probing fake gh', (t) => failedGhCell(t, ['F', 'R'], 'spawn'));
test('P1-Y: fake then real gh reports a failed local proxy request without probing fake gh', (t) => failedGhCell(t, ['F', 'R'], 'proxy'));
test('P2-S control: real then fake gh runs the live method and body probe through real gh', (t) => successfulGhCell(t, ['R', 'F']));
test('P2-X: real then fake gh reports a real spawn failure without probing fake gh', (t) => failedGhCell(t, ['R', 'F'], 'spawn'));
test('P2-Y: real then fake gh reports a failed local proxy request without probing fake gh', (t) => failedGhCell(t, ['R', 'F'], 'proxy'));
test('P3-S control: real gh alone runs the live method and body probe', (t) => successfulGhCell(t, ['R']));
test('P3-X: real gh alone reports a spawn failure', (t) => failedGhCell(t, ['R'], 'spawn'));
test('P3-Y: real gh alone reports a failed local proxy request', (t) => failedGhCell(t, ['R'], 'proxy'));
test('P4-N: fake gh alone leaves the live probe skipped and the file passing', (t) => noRealGhCell(t, ['F']));
test('P5-N: no gh after the refusing gh leaves the live probe skipped and the file passing', (t) => noRealGhCell(t, []));

/** Runs one externally changed fixture without leaking its transition into another cell. */
async function controlledGhCell(t, entries, transition) {
  if (process.env.RIGGER_GH_CELL_CHILD === '1') return null;
  const realGh = realGhOnPath();
  if (!realGh) {
    t.skip('no installed real gh available for the cell fixture');
    return null;
  }
  const held = process.env.C755_CELL_TRANSITION;
  process.env.C755_CELL_TRANSITION = transition;
  try {
    return await runGhCell(t, entries, realGh);
  } finally {
    if (held === undefined) delete process.env.C755_CELL_TRANSITION;
    else process.env.C755_CELL_TRANSITION = held;
  }
}

test('P2-A4r: a resolver change after selection keeps the selected real gh callable', async (t) => {
  const cell = await controlledGhCell(t, ['R', 'F'], 'resolver');
  if (!cell) return;
  const { error, output, fake } = cell;
  assert.equal(error, null, output);
  assert.match(output, /^ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body$/m);
  assert.deepEqual(fake.sent(), []);
});

test('P2-A4m: a selected real gh that disappears fails with its path and spawn error', async (t) => {
  const cell = await controlledGhCell(t, ['R', 'F'], 'missing');
  if (!cell) return;
  const { error, output, fake } = cell;
  assert.ok(error, output);
  assert.match(output, /not ok \d+ - the read runner admits a `gh api <path>` form/);
  assert.match(output, /api rate_limit -X GET/);
  assert.match(output, /ENOENT/);
  assert.match(output, /rigger-gh-cell-[^\s]+\/real\/gh/);
  assert.doesNotMatch(output, /# SKIP no real gh on PATH/);
  assert.deepEqual(fake.sent(), []);
});

test('P2-A5-F: replacing the selected real gh with identifiable fake gh is detected', async (t) => {
  const cell = await controlledGhCell(t, ['R', 'F'], 'fake');
  if (!cell) return;
  const { error, output, fake } = cell;
  assert.ok(error, output);
  assert.match(output, /not ok \d+ - the read runner admits a `gh api <path>` form/);
  assert.doesNotMatch(output, /# SKIP no real gh on PATH/);
  assert.deepEqual(fake.sent(), [['api', 'rate_limit', '-X', 'GET']]);
});

test('P2-A5-refusing: replacing the selected real gh with refusing gh is detected', async (t) => {
  const cell = await controlledGhCell(t, ['R', 'F'], 'refusing');
  if (!cell) return;
  const { error, output, fake } = cell;
  assert.ok(error, output);
  assert.match(output, /gh: refused under npm test/);
  assert.match(output, /api rate_limit -X GET/);
  assert.doesNotMatch(output, /# SKIP no real gh on PATH/);
  assert.deepEqual(fake.sent(), []);
});

test('P2-A3: outer real gh selection gives no live credit when inner selection finds none', async (t) => {
  const cell = await controlledGhCell(t, ['R', 'F'], 'no-inner-real');
  if (!cell) return;
  const { error, output, fake } = cell;
  assert.equal(error, null, output);
  assert.match(output, /ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body # SKIP no real gh on PATH; real-gh method\/body probe not run/);
  assert.doesNotMatch(output, /^ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body$/m);
  assert.deepEqual(fake.sent(), []);
});

for (const [label, entries] of [['P1', ['F', 'R']], ['P3', ['R']]]) {
  test(`${label}-A3: an inner first lookup with no real gh has only the O102 skip`, async (t) => {
    const cell = await controlledGhCell(t, entries, 'no-inner-real');
    if (!cell) return;
    assert.equal(cell.error, null, cell.output);
    assert.match(cell.output, /# SKIP no real gh on PATH; real-gh method\/body probe not run/);
    assert.doesNotMatch(cell.output, /^ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body$/m);
    assert.deepEqual(cell.fake.sent(), []);
  });

  test(`${label}-A4r: resolver state changes but the selected real gh completes every form`, async (t) => {
    const cell = await controlledGhCell(t, entries, 'resolver');
    if (!cell) return;
    assert.equal(cell.error, null, cell.output);
    assert.match(cell.output, /^ok \d+ - the read runner admits a `gh api <path>` form only where gh itself sends it as a GET with no body$/m);
    assert.doesNotMatch(cell.output, /# SKIP no real gh on PATH/);
    assert.deepEqual(cell.fake.sent(), []);
  });

  test(`${label}-A4m: selected real gh loss reports path, form and ENOENT`, async (t) => {
    const cell = await controlledGhCell(t, entries, 'missing');
    if (!cell) return;
    assert.ok(cell.error, cell.output);
    assert.match(cell.output, /not ok \d+ - the read runner admits a `gh api <path>` form/);
    assert.match(cell.output, /api rate_limit -X GET/);
    assert.match(cell.output, /ENOENT/);
    assert.match(cell.output, /rigger-gh-cell-[^\s]+\/real\/gh/);
    assert.doesNotMatch(cell.output, /# SKIP no real gh on PATH/);
    assert.deepEqual(cell.fake.sent(), []);
  });

  test(`${label}-A5-F: identifiable fake replacement fails the live probe`, async (t) => {
    const cell = await controlledGhCell(t, entries, 'fake');
    if (!cell) return;
    assert.ok(cell.error, cell.output);
    assert.match(cell.output, /not ok \d+ - the read runner admits a `gh api <path>` form/);
    assert.doesNotMatch(cell.output, /# SKIP no real gh on PATH/);
    assert.deepEqual(cell.fake.sent(), [['api', 'rate_limit', '-X', 'GET']]);
  });

  test(`${label}-A5-refusing: refusing replacement fails the live probe`, async (t) => {
    const cell = await controlledGhCell(t, entries, 'refusing');
    if (!cell) return;
    assert.ok(cell.error, cell.output);
    assert.match(cell.output, /gh: refused under npm test/);
    assert.match(cell.output, /api rate_limit -X GET/);
    assert.doesNotMatch(cell.output, /# SKIP no real gh on PATH/);
    assert.deepEqual(cell.fake.sent(), []);
  });
}

test('the read runner refuses `gh api <path>` in any other form, naming it, and sends nothing', async () => {
  // The defect this catches is a runner that reads `gh api <path>` as a read because no method
  // was named: `gh` then chooses the method itself, and with a field or an input it chooses POST.
  // `-X GET -f` sends a GET, and is refused anyway, because the card admits no field at all. A
  // flag in the path slot takes the next word as its value, so `-X GET` there sets no method.
  for (const args of [...REFUSED_PATH_FORMS, ...FLAG_IN_PATH_SLOT]) {
    const send = recording();
    await assert.rejects(readRunner(args, { send }), (error) => error.message.includes(args.join(' ')), args.join(' '));
    assert.deepEqual(send.sent, [], args.join(' '));
  }
});

/** A `gh api graphql` request carrying `document`, in the form every side builds its requests. */
const graphql = (document) => ['api', 'graphql', '-f', `query=${document}`];

/**
 * Asserts `runner` refuses `args`, with a message naming each of `names`, and never sends it.
 * `names` is what the refusal has to say for a reader to know what was refused.
 *
 * With no `answer`, nothing at all may be sent. With one, the runner may first read what it needs
 * to judge the request, and `answer` stands in for the forge answering those reads.
 */
async function refuses(runner, args, names, { answer } = {}) {
  const send = recording(answer);
  await assert.rejects(
    runner(args, { send }),
    (error) => names.every((name) => error.message.includes(name)) || assert.fail(`${error.message} does not name ${names.join(', ')}`),
  );
  if (answer === undefined) assert.deepEqual(send.sent, [], 'a refused request sent something');
  assert.ok(!send.sent.some((sent) => JSON.stringify(sent) === JSON.stringify(['gh', ...args])), 'the refused request was sent');
  return send;
}

test('the read runner sends a GraphQL query, whatever its strings and comments say', async () => {
  // The defect this catches is an operation type read off the text rather than the document: a
  // query whose string argument or comment says `mutation` is still a query.
  const documents = [
    'query { viewer { login } }',
    '{ viewer { login } }',
    'query Named($n: Int!) { user(login: "mutation {") { projectV2(number: $n) { id } } } # mutation { deleteProjectV2(input: {}) }',
    'query { node(id: "x") { ...F } } fragment F on ProjectV2 { title }',
  ];
  for (const document of documents) {
    const send = recording();
    await readRunner(graphql(document), { send });
    assert.deepEqual(send.sent, [['gh', ...graphql(document)]], document);
  }
});

test('the read runner sends a GraphQL query with its variables as fields', async () => {
  const args = [...graphql('query($n: Int!) { viewer { projectV2(number: $n) { id } } }'), '-F', 'n=6'];
  const send = recording();
  await readRunner(args, { send });
  assert.deepEqual(send.sent, [['gh', ...args]]);
});

test('the read runner refuses a GraphQL mutation that changes an item\'s title, naming it, and sends nothing', async () => {
  // Review C2's shape: a write that records nothing of itself. Here the read runner is what
  // refuses it, because it is not a query, whatever its caller calls it.
  await refuses(readRunner, graphql('mutation { updateProjectV2DraftIssue(input: {draftIssueId: "DI_1", title: "Renamed"}) { draftIssue { id } } }'), ['mutation', 'updateProjectV2DraftIssue']);
  await refuses(readRunner, graphql('mutation Retitle { updateIssue(input: {id: "I_1", title: "Renamed"}) { issue { id } } }'), ['mutation', 'Retitle']);
  await refuses(readRunner, graphql('subscription { issueUpdated { id } }'), ['subscription']);
});

test('the read runner refuses a GraphQL request carrying more than one operation, naming them, and sends nothing', async () => {
  await refuses(
    readRunner,
    graphql('query Items { viewer { login } } mutation Archive { archiveProjectV2Item(input: {projectId: "P", itemId: "I"}) { item { id } } }'),
    ['Items', 'Archive'],
  );
});

test('the read runner refuses a GraphQL request whose document it cannot see or read, naming it, and sends nothing', async () => {
  // A document read from a file, a second document, or one that does not parse is a request
  // whose operation the runner cannot name, so it cannot know it is a query.
  await refuses(readRunner, ['api', 'graphql', '-F', 'query=@write.graphql'], ['query=@write.graphql']);
  await refuses(readRunner, [...graphql('query { viewer { login } }'), '-f', 'query=mutation { x }'], ['query=']);
  await refuses(readRunner, graphql('query { viewer { login }'), ['query { viewer { login }']);
  await refuses(readRunner, ['api', 'graphql'], ['api graphql']);
  await refuses(readRunner, [...graphql('query { viewer { login } }'), '--input', 'body.json'], ['--input']);
  await refuses(readRunner, [...graphql('query { viewer { login } }'), '-X', 'GET'], ['-X']);
});

/** Creating a single-select field, in the shape the schema-write side sends it. */
const CREATE_FIELD = 'mutation { createProjectV2Field(input: {projectId: "PVT_1", dataType: SINGLE_SELECT, name: "Priority", singleSelectOptions: [{name: "High", color: GRAY, description: ""}]}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }';

/** Creating a label, in the shape the schema-write side sends it. */
const CREATE_LABEL = 'mutation { createLabel(input: {repositoryId: "R_1", name: "type:change", color: "ededed"}) { label { id } } }';

/**
 * Setting a board item's `Priority`, a field-value write naming a board item: review C1's shape,
 * a column-shaped write sent on another field.
 */
const SET_PRIORITY = 'mutation { updateProjectV2ItemFieldValue(input: {projectId: "PVT_1", itemId: "PVTI_1", fieldId: "PVTSSF_priority", value: {singleSelectOptionId: "p0"}}) { projectV2Item { id } } }';

test('the schema-write runner sends creating a field and creating a label, which its allowlist holds', async () => {
  for (const document of [CREATE_FIELD, CREATE_LABEL]) {
    const send = recording();
    await schemaWriteRunner(graphql(document), { send });
    assert.deepEqual(send.sent, [['gh', ...graphql(document)]]);
  }
});

test('the schema-write runner refuses an operation its allowlist does not hold, naming it, and sends nothing', async () => {
  // The allowlist is the two creations and way B's options write. Deleting a field, creating a
  // view and deleting the board are schema writes too, and none of them is admitted.
  await refuses(schemaWriteRunner, graphql('mutation { deleteProjectV2Field(input: {fieldId: "PVTSSF_1"}) { clientMutationId } }'), ['deleteProjectV2Field']);
  await refuses(schemaWriteRunner, graphql('mutation { createProjectV2View(input: {projectId: "PVT_1", name: "Board", layout: BOARD_LAYOUT}) { clientMutationId } }'), ['createProjectV2View']);
  await refuses(schemaWriteRunner, graphql('mutation { deleteProjectV2(input: {projectId: "PVT_1"}) { clientMutationId } }'), ['deleteProjectV2']);
});

test('the schema-write runner refuses a field-value write that names a board item and sets Priority, and sends nothing', async () => {
  // Review C1's shape. It names a board item, so it is not the schema side's however it is sent.
  await refuses(schemaWriteRunner, graphql(SET_PRIORITY), ['updateProjectV2ItemFieldValue', 'itemId']);
});

test('the schema-write runner refuses an allowlisted operation whose arguments name a board item, decided by the name', async () => {
  // The defect this catches is a board item recognised by its ID's prefix: GitHub's ID formats are
  // its own (`D16`), so an argument named for an item is what is read, whatever its value looks
  // like, and a value that looks like an item's ID names nothing when its argument does not.
  const naming = 'mutation { createProjectV2Field(input: {projectId: "PVT_1", itemId: "not-an-item-looking-id", dataType: SINGLE_SELECT, name: "Priority", singleSelectOptions: []}) { clientMutationId } }';
  await refuses(schemaWriteRunner, graphql(naming), ['createProjectV2Field', 'itemId']);
  const looking = CREATE_LABEL.replace('"type:change"', '"PVTI_lADOBzomGc4Bkn7fzgd"');
  const send = recording();
  await schemaWriteRunner(graphql(looking), { send });
  assert.equal(send.sent.length, 1);
});

/** Board 6's field holding the columns, by the ID gh 2.99.0 answered for it on 2026-09-25. */
const STATUS_ID = 'PVTSSF_lAHOBzomGc4BfS2xzhZmv7s';

/**
 * What gh 2.99.0 answered on 2026-09-25 to the schema-write runner's read of that field's options,
 * `node(id:)` on board 6's `Status` field: every option it held, with its ID, colour and description.
 */
const STATUS_READ = {
  data: {
    field: {
      name: 'Status',
      options: [
        { id: '8170fe10', name: 'Backlog', color: 'GRAY', description: '' },
        { id: '4a17efad', name: 'Ready', color: 'BLUE', description: '' },
        { id: 'a8e1b032', name: 'Coding', color: 'YELLOW', description: '' },
        { id: '93d77a26', name: 'Review', color: 'ORANGE', description: '' },
        { id: '107c9c68', name: 'Engine Review', color: 'PINK', description: '' },
        { id: 'c20fd684', name: 'Needs Owner', color: 'RED', description: '' },
        { id: 'd8f7c21d', name: 'Blocked', color: 'PURPLE', description: '' },
        { id: '3ff59cbc', name: 'Done', color: 'GREEN', description: '' },
      ],
    },
  },
};

/** The options STATUS_READ holds, each as the request writes a held option back. */
const HELD = STATUS_READ.data.field.options;

/** The option a request adds: `Owner`, which carries no ID because the field does not hold it. */
const OWNER = { name: 'Owner', color: 'GRAY', description: '' };

/** One option as a `singleSelectOptions` entry writes it, with an `id` only where it has one. */
const optionEntry = ({ id, name, color, description }) =>
  `{${id === undefined ? '' : `id: "${id}", `}name: "${name}", color: ${color}, description: "${description}"}`;

/**
 * An `updateProjectV2Field` on `fieldId` sending `options`, in the shape #212's report gives way B
 * (`docs/spikes/status-option-through-gh.md`, "The ways tried"). `extra` is written into the input
 * after the field ID.
 */
const optionsUpdate = (options, { fieldId = STATUS_ID, extra = '' } = {}) =>
  `mutation { updateProjectV2Field(input: {fieldId: "${fieldId}"${extra}, singleSelectOptions: [${options.map(optionEntry).join(', ')}]}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }`;

/** Way B: every held option with its ID, name, colour and description, and `Owner` with no ID. */
const WAY_B = optionsUpdate([...HELD, OWNER]);

/** Way C: every held option by name, colour and description, but with no ID, and `Owner`. */
const WAY_C = optionsUpdate([...HELD.map(({ id, ...rest }) => rest), OWNER]);

/** The forge answering the schema-write runner's read of a field's options with `read`, and a write with success. */
const holdingOptions = (read = STATUS_READ) => (command, args) => (args.at(-1).startsWith('query=query')
  ? { status: 0, stdout: JSON.stringify(read), stderr: '' }
  : { status: 0, stdout: `{"data":{"updateProjectV2Field":{"projectV2Field":{"id":"${STATUS_ID}"}}}}`, stderr: '' });

test('the schema-write runner sends way B, every held Status option with its id and a new one without, after reading the options', async () => {
  const send = recording(holdingOptions());

  await schemaWriteRunner(graphql(WAY_B), { send });

  // First its read of the options the field holds, through the read runner's own form, then the write.
  assert.equal(send.sent.length, 2, JSON.stringify(send.sent));
  assert.match(send.sent[0].at(-1), /^query=query /);
  assert.ok(send.sent[0].at(-1).includes(`"${STATUS_ID}"`), send.sent[0].at(-1));
  assert.deepEqual(send.sent[1], ['gh', ...graphql(WAY_B)]);
});

test('the schema-write runner refuses way C, every held Status option sent without its id, naming the request and each option, and sends nothing', async () => {
  // Way C cleared every item's column on #212's throwaway board. The defect this catches is an
  // options write admitted by its operation's name alone.
  const send = await refuses(schemaWriteRunner, graphql(WAY_C), ['updateProjectV2Field', STATUS_ID, ...HELD.map(({ name, id }) => `${name} (${id})`)], { answer: holdingOptions() });
  assert.equal(send.sent.length, 1, 'more was sent than the read of the options the field holds');
});

test('the schema-write runner refuses an options write that leaves out one held Status option, naming it, and sends nothing', async () => {
  // `singleSelectOptions` overwrites the options the field holds, so one left out is one removed,
  // with the column of every item in it. Only `Blocked` is left out, so only it may be named.
  const document = optionsUpdate([...HELD.filter(({ name }) => name !== 'Blocked'), OWNER]);
  const send = await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', STATUS_ID, 'Blocked (d8f7c21d)'], { answer: holdingOptions() });
  assert.equal(send.sent.length, 1);
  await assert.rejects(schemaWriteRunner(graphql(document), { send: holdingOptions() }), (error) => !error.message.includes('Done'));
});

test('the schema-write runner refuses a held Status option sent with its id but not its own name, colour and description', async () => {
  // Way B echoes each held option as the field holds it: GitHub requires a colour and a
  // description on every option sent, so one sent otherwise changes the option.
  const changed = [
    ['name', { ...HELD[1], name: 'Queued' }],
    ['color', { ...HELD[1], color: 'GRAY' }],
    ['description', { ...HELD[1], description: 'Waiting' }],
  ];
  for (const [what, option] of changed) {
    const document = optionsUpdate([...HELD.map((held) => (held.id === option.id ? option : held)), OWNER]);
    await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', 'Ready (4a17efad)', what], { answer: holdingOptions() });
  }
  // With no colour or description at all.
  const bare = optionsUpdate([...HELD, OWNER]).replace(', color: BLUE, description: ""', '');
  await refuses(schemaWriteRunner, graphql(bare), ['updateProjectV2Field', 'color, description']);
});

test('the schema-write runner refuses a new option carrying an id the field does not hold, naming it', async () => {
  // A new option carries no id in way B. An id the field does not hold names no option of it.
  const document = optionsUpdate([...HELD, { ...OWNER, id: '0badf00d' }, { ...OWNER, name: 'Parked' }]);
  await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', 'Owner', '0badf00d'], { answer: holdingOptions() });
});

test('the schema-write runner refuses a new option that is not a name, colour and description alone, naming it, and sends nothing', async () => {
  // Way B's new option carries a name, a colour and a description and no id (#212's report, "The
  // ways tried"). Anything short of those, or any of them as the wrong kind of value, is not way B.
  const refused = [
    [WAY_B.replace('{name: "Owner", color: GRAY, description: ""}', '{}'), 'name'],
    [WAY_B.replace('{name: "Owner", color: GRAY, description: ""}', '{name: "Owner"}'), 'color'],
    [WAY_B.replace('{name: "Owner", color: GRAY, description: ""}', '{name: "Owner", color: GRAY}'), 'description'],
    [WAY_B.replace('{name: "Owner", color: GRAY, description: ""}', '{color: GRAY, description: ""}'), 'name'],
    [WAY_B.replace('{name: "Owner", color: GRAY, description: ""}', '{name: "Owner", color: "GRAY", description: ""}'), 'color'],
    [WAY_B.replace('{name: "Owner", color: GRAY, description: ""}', '{name: Owner, color: GRAY, description: ""}'), 'name'],
    [WAY_B.replace('{name: "Owner", color: GRAY, description: ""}', '{name: "Owner", color: GRAY, description: null}'), 'description'],
  ];
  for (const [document, what] of refused) {
    await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', what]);
  }
});

test('the schema-write runner refuses a held option whose id, colour or description is written as the wrong kind of value', async () => {
  // A held option echoed back is way B only as the read gave it: its id and description strings, its colour an enum.
  const ready = '{id: "4a17efad", name: "Ready", color: BLUE, description: ""}';
  const refused = [
    [WAY_B.replace(ready, '{id: "4a17efad", name: "Ready", color: "BLUE", description: ""}'), 'color'],
    [WAY_B.replace(ready, '{id: 4a17efad, name: "Ready", color: BLUE, description: ""}'), 'id'],
    [WAY_B.replace(ready, '{id: "4a17efad", name: "Ready", color: BLUE, description: null}'), 'description'],
  ];
  for (const [document, what] of refused) {
    assert.ok(document !== WAY_B, 'the replacement did not apply');
    await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', what]);
  }
});

/**
 * The values of GitHub's `ProjectV2SingleSelectFieldOptionColor`, the type of `color` on an option
 * a schema write sends, as gh 2.99.0 answered `__type(name: "ProjectV2SingleSelectFieldOptionColor")
 * { enumValues { name } }` on 2026-09-25 (recorded on #234).
 */
const ENUM_COLOURS = ['GRAY', 'BLUE', 'GREEN', 'YELLOW', 'ORANGE', 'RED', 'PINK', 'PURPLE'];

/**
 * Colours outside that enum, each written as the document would carry it: the four the card
 * names, the enum's names as strings and in another case, and a name that is no colour.
 */
const NOT_COLOURS = ['null', '5', 'true', 'NOT_A_COLOUR', '"GRAY"', 'gray', 'Gray', 'GREY', 'BLACK'];

test('the schema-write runner sends a field created with, or a column added in, each colour of the enum', async () => {
  for (const colour of ENUM_COLOURS) {
    const create = CREATE_FIELD.replace('color: GRAY', `color: ${colour}`);
    const sentCreate = recording();
    await schemaWriteRunner(graphql(create), { send: sentCreate });
    assert.deepEqual(sentCreate.sent, [['gh', ...graphql(create)]], colour);

    const add = optionsUpdate([...HELD, { ...OWNER, color: colour }]);
    const sentAdd = recording(holdingOptions());
    await schemaWriteRunner(graphql(add), { send: sentAdd });
    assert.deepEqual(sentAdd.sent.at(-1), ['gh', ...graphql(add)], colour);
  }
});

test('the schema-write runner refuses a field created with an option whose colour is no value of the enum, naming it, and sends nothing', async () => {
  for (const colour of NOT_COLOURS) {
    const document = CREATE_FIELD.replace('color: GRAY', `color: ${colour}`);
    assert.notEqual(document, CREATE_FIELD, 'the replacement did not apply');
    await refuses(schemaWriteRunner, graphql(document), ['createProjectV2Field', 'High', 'color']);
  }
  // An option carrying no colour at all has none of the enum's either.
  await refuses(schemaWriteRunner, graphql(CREATE_FIELD.replace('color: GRAY, ', '')), ['createProjectV2Field', 'High', 'color']);
});

test('the schema-write runner refuses a field created with its options written any way but one list of options each giving each field once, and sends nothing', async () => {
  // Each carries NOT_A_COLOUR somewhere a check reading only the first list, or the first field,
  // would miss. GraphQL coerces a lone object given for a list to a list of one, so the first
  // shape does carry an option.
  const refused = [
    CREATE_FIELD.replace('singleSelectOptions: [{name: "High", color: GRAY, description: ""}]', 'singleSelectOptions: {name: "High", color: NOT_A_COLOUR, description: ""}'),
    CREATE_FIELD.replace('singleSelectOptions: [{name: "High", color: GRAY, description: ""}]', 'singleSelectOptions: [{name: "High", color: GRAY, description: ""}], singleSelectOptions: [{name: "High", color: NOT_A_COLOUR, description: ""}]'),
    CREATE_FIELD.replace('color: GRAY', 'color: GRAY, color: NOT_A_COLOUR'),
  ];
  for (const document of refused) {
    assert.notEqual(document, CREATE_FIELD, 'the replacement did not apply');
    await refuses(schemaWriteRunner, graphql(document), ['createProjectV2Field']);
  }
});

test('the schema-write runner refuses a column added with a colour that is no value of the enum, naming it, and sends nothing', async () => {
  for (const colour of NOT_COLOURS) {
    const document = optionsUpdate([...HELD, { ...OWNER, color: colour }]);
    await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', 'color']);
  }
});

test('the schema-write runner refuses an options write that adds no option, and sends it nothing', async () => {
  // Way B adds an option. One sending back only what the field holds adds none, so it is not way B.
  const send = await refuses(schemaWriteRunner, graphql(optionsUpdate(HELD)), ['updateProjectV2Field', 'adds no option'], { answer: holdingOptions() });
  assert.ok(send.sent.length <= 1);
});

test('the schema-write runner refuses an options write whose input carries more than way B\'s field ID and options, naming what', async () => {
  // Way B's input is the field and its options. A `name` renames the field holding the columns,
  // and an option carrying a field way B does not send is not way B, so each is refused before
  // anything is read.
  const refused = [
    [optionsUpdate([...HELD, OWNER], { extra: ', name: "Stage"' }), 'name'],
    [optionsUpdate([...HELD, OWNER], { extra: ', multiSelectOptions: []' }), 'multiSelectOptions'],
    [optionsUpdate([...HELD, OWNER], { extra: ', fieldId: "PVTSSF_other"' }), 'fieldId'],
    [WAY_B.replace('description: ""}]', 'description: "", nameHTML: "x"}]'), 'nameHTML'],
    [optionsUpdate([...HELD, HELD[0], OWNER]), 'Backlog (8170fe10)'],
    [WAY_B.replace('{fieldId:', '{clientMutationId: "x", fieldId:'), 'clientMutationId'],
  ];
  for (const [document, what] of refused) {
    await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', what]);
  }
});

test('the schema-write runner refuses an options write on any field but the one holding the columns, naming it', async () => {
  // Which field holds the columns is read from the board, because an ID says nothing about it.
  const priority = { data: { field: { name: 'Priority', options: [{ id: 'p1', name: 'High', color: 'RED', description: '' }] } } };
  const document = optionsUpdate([...priority.data.field.options, OWNER], { fieldId: 'PVTSSF_priority' });
  const send = await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', 'Priority', 'PVTSSF_priority'], { answer: holdingOptions(priority) });
  assert.equal(send.sent.length, 1);
  // A field that is not single-select answers as an empty object, as gh answered for a text field.
  await refuses(schemaWriteRunner, graphql(document), ['updateProjectV2Field', 'PVTSSF_priority'], { answer: holdingOptions({ data: { field: {} } }) });
});

test('the schema-write runner sends no options write when it cannot read the options the field holds', async () => {
  // Recorded from gh 2.99.0 on 2026-09-25, answering the options read over an ID that resolves to nothing.
  const failing = () => ({ status: 1, stdout: '{"data":{"field":null},"errors":[]}', stderr: "gh: Could not resolve to a node with the global id of 'PVTSSF_doesnotexist'\n" });
  const send = recording(failing);
  await assert.rejects(schemaWriteRunner(graphql(WAY_B), { send }), /Could not resolve to a node/);
  assert.equal(send.sent.length, 1);
});

/** Moving board item `PVTI_1` to the `Status` option `opt_review`: the column move. */
const MOVE = 'mutation { updateProjectV2ItemFieldValue(input: {projectId: "PVT_1", itemId: "PVTI_1", fieldId: "PVTSSF_status", value: {singleSelectOptionId: "opt_review"}}) { projectV2Item { id } } }';

/**
 * The forge answering the item-write runner's read of which field holds the columns, where that
 * is `PVTSSF_status` and the field the request names is called `target`. The shape is the one
 * GitHub answered on 2026-09-25 for the same query over IDs that resolve to nothing, with `null`s
 * filled in as the query's selections name them.
 */
const holdingColumns = (target) => (command, args) => (args.at(-1).startsWith('query=query')
  ? { status: 0, stdout: JSON.stringify({ data: { project: { field: { id: 'PVTSSF_status' } }, target: { name: target } } }), stderr: '' }
  : { status: 0, stdout: '{"data":{"updateProjectV2ItemFieldValue":{"projectV2Item":{"id":"PVTI_1"}}}}', stderr: '' });

test('the item-write runner sends the column move, a field-value write on the field holding the columns', async () => {
  const send = recording(holdingColumns('Status'));

  await itemWriteRunner(graphql(MOVE), { send });

  // First the read of which field holds the columns, through the read runner's own form, then the
  // write it admitted.
  assert.equal(send.sent.length, 2, JSON.stringify(send.sent));
  assert.match(send.sent[0].at(-1), /^query=query /);
  assert.match(send.sent[0].at(-1), /"PVT_1"/);
  assert.deepEqual(send.sent[1], ['gh', ...graphql(MOVE)]);
});

test('the item-write runner refuses a field-value write on any field but the one holding the columns, naming it', async () => {
  // Review C1's other half: a field-value write is the item side's, and on this side it is the
  // column move and nothing else. Which field holds the columns is read from the board, because
  // an ID says nothing about which field it is.
  const send = await refuses(itemWriteRunner, graphql(SET_PRIORITY), ['Priority', 'PVTSSF_priority'], { answer: holdingColumns('Priority') });
  assert.equal(send.sent.length, 1, 'more was sent than the read of which field holds the columns');
});

test('the item-write runner refuses a request that archives a board item, naming it, and sends nothing', async () => {
  await refuses(itemWriteRunner, graphql('mutation { archiveProjectV2Item(input: {projectId: "PVT_1", itemId: "PVTI_1"}) { item { id } } }'), ['archiveProjectV2Item']);
});

test('the item-write runner refuses deletion, clearing, reordering and schema writes, naming them and sending nothing', async () => {
  // Deleting, clearing and reordering all name a
  // board item, and none is a card's need yet; a schema write is not the item side's at all.
  const refused = [
    ['deleteProjectV2Item', 'mutation { deleteProjectV2Item(input: {projectId: "PVT_1", itemId: "PVTI_1"}) { deletedItemId } }'],
    ['clearProjectV2ItemFieldValue', 'mutation { clearProjectV2ItemFieldValue(input: {projectId: "PVT_1", itemId: "PVTI_1", fieldId: "PVTSSF_status"}) { clientMutationId } }'],
    ['updateProjectV2ItemPosition', 'mutation { updateProjectV2ItemPosition(input: {projectId: "PVT_1", itemId: "PVTI_1", afterId: "PVTI_2"}) { clientMutationId } }'],
    ['createLabel', CREATE_LABEL],
    // Carrying the column move's own input, so the allowlist is the only thing that refuses it.
    ['deleteProjectV2Item', MOVE.replaceAll('updateProjectV2ItemFieldValue', 'deleteProjectV2Item')],
  ];
  for (const [operation, document] of refused) {
    await refuses(itemWriteRunner, graphql(document), [operation], { answer: holdingColumns('Status') });
  }
});

test('the item-write runner refuses a write on the columns field that sets anything but an option, naming it', async () => {
  for (const value of ['{text: "Review"}', '{singleSelectOptionId: "opt_review", text: "x"}']) {
    await refuses(itemWriteRunner, graphql(MOVE.replace('{singleSelectOptionId: "opt_review"}', value)), ['updateProjectV2ItemFieldValue', 'value']);
  }
  await refuses(itemWriteRunner, graphql(MOVE.replace('fieldId: "PVTSSF_status"', 'fieldId: "PVTSSF_status", fieldId: "PVTSSF_priority"')), ['fieldId']);
});

test('the item-write runner sends no write when it cannot read which field holds the columns', async () => {
  // Recorded from gh 2.99.0 on 2026-09-25, answering a query over an ID that resolves to nothing.
  const failing = () => ({ status: 1, stdout: '{"data":{"project":null}}', stderr: "gh: Could not resolve to a node with the global id of 'PVT_1'\n" });
  const send = recording(failing);
  await assert.rejects(itemWriteRunner(graphql(MOVE), { send }), /Could not resolve to a node/);
  assert.equal(send.sent.length, 1);
});

test('a write runner refuses a request carrying more than one operation, naming them, and sends nothing', async () => {
  const two = 'mutation { createLabel(input: {repositoryId: "R_1", name: "a", color: "ededed"}) { label { id } } deleteProjectV2Item(input: {projectId: "PVT_1", itemId: "PVTI_1"}) { deletedItemId } }';
  await refuses(schemaWriteRunner, graphql(two), ['createLabel', 'deleteProjectV2Item']);
  await refuses(itemWriteRunner, graphql(two), ['createLabel', 'deleteProjectV2Item']);
  const documents = `${CREATE_LABEL} ${CREATE_FIELD.replace('mutation {', 'mutation Second {')}`;
  await refuses(schemaWriteRunner, graphql(documents), ['createLabel', 'Second']);
});

test('a write runner refuses a request whose operation it cannot name from the document alone, and sends nothing', async () => {
  // A variable, a fragment at the root or a directive puts what the operation does somewhere the
  // document does not show, so the runner could not name what it would send. Any other form of
  // request is refused for the same reason.
  const refused = [
    [graphql('mutation($input: CreateLabelInput!) { createLabel(input: $input) { label { id } } }'), ['$input']],
    [graphql('mutation { ...Write } fragment Write on Mutation { deleteProjectV2(input: {projectId: "PVT_1"}) { clientMutationId } }'), ['fragment']],
    [graphql('mutation { createLabel(input: {repositoryId: "R_1", name: "a", color: "ededed"}) @skip(if: false) { label { id } } }'), ['@skip']],
    [graphql('query { viewer { login } }'), ['query']],
    [[...graphql(CREATE_LABEL), '-F', 'x=1'], ['-F x=1']],
    [['api', 'graphql', '-F', `query=${CREATE_LABEL}`], ['-F query=']],
    [['label', 'create', 'type:change'], ['label create type:change']],
  ];
  for (const [args, names] of refused) {
    await refuses(schemaWriteRunner, args, names);
    await refuses(itemWriteRunner, args, names);
  }
});

// The installed gh owns whether repeated labels[] fields become one ordered JSON array.
test('a three-label opening through the write side reaches installed gh as one ordered labels array', async (t) => {
  const gh = installedGh();
  if (!gh) return t.skip('no real gh on PATH; three-label opening probe not run');
  const labels = ['type:change', 'tier:high', 'customer:\n"quoted" $(printf data)'];
  const title = 'Clock card\n"quoted"';
  const body = '## Acceptance\n\n- The widget turns blue.\n';
  let observed;
  const send = async (command, args) => {
    observed = await methodGhSends(gh, args);
    // Create-issue's documented answer holds the issue number and label objects.
    return { status: 0, stdout: JSON.stringify({ number: 214, labels: labels.map((name) => ({ name })) }), stderr: '' };
  };
  assert.equal(await repositoryWriteSide({ repo: 'williacj/rigger' }, { send }).openIssue(title, body, ...labels), 214);
  assert.equal(observed.method, 'POST');
  assert.deepEqual(JSON.parse(observed.body), { title, body, labels });
});
