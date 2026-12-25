// ABOUTME: Exercises L0's forge and git call events at the process and event-sink boundaries, and
// the host tests of the browser opener and the confirmation receiver.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRunner, schemaWriteRunner, itemWriteRunner, repositoryWriteRunner } from '../src/substrate/forge/runners.mjs';
import { fixture, holding, withFirstOnPath } from './process-fixtures.mjs';
import { OUTLIVED } from './process-fixtures.mjs';
import { NOT_STARTED } from '../src/substrate/process.mjs';
import { EVENT_REFUSED } from '../src/substrate/process.mjs';
import { leave, TAIL } from './process-fixtures.mjs';
import { workspaces } from '../src/substrate/worktrees.mjs';
import { repositoryAt } from './git-repository.mjs';
import { join } from 'node:path';
import { clonedFromOrigin, gitIn } from './git-repository.mjs';
import { gitRacing, read } from './process-fixtures.mjs';
import { dirname } from 'node:path';
import { FETCH_TRIES } from '../src/substrate/worktrees.mjs';
import { openSink, readEvents } from '../src/observation/sink.mjs';
import { existsSync } from 'node:fs';
import { asked, ghAuth } from '../src/cli/doctor.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { loadedJob } from '../src/substrate/launchd.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { until, ended, gone } from './process-fixtures.mjs';
import { spawnSync } from 'node:child_process';
import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { markerComment } from './fake-repository.mjs';
import rigger from '../rigger.config.mjs';
import { openBrowser } from '../src/substrate/browser.mjs';
import { receiveConfirmation } from '../src/substrate/confirmation.mjs';
import { networkInterfaces } from 'node:os';
import { settingsWriteRunner } from '../src/substrate/forge/runners.mjs';
import { settingsWriteSide } from '../src/substrate/forge/settings-write.mjs';
import { keyFile } from './settings-key.mjs';
import { readFileSync } from 'node:fs';
import { appSide } from '../src/substrate/forge/app.mjs';
import { keeping } from './provider-codex-fixtures.mjs';

const moduleAt = (path) => JSON.stringify(new URL(path, import.meta.url).href);

/** A caller in its own process, whose output is retained and whose recorded child is ended on teardown. */
function caller(t, directory, code) {
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], {
    cwd: directory, env: { ...gitEnvironment(), PATH: `${directory}:${process.env.PATH}` }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => ended(child));
  let stdout = '', stderr = '';
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  const ran = new Promise((resolve) => child.once('close', (status, signal) => resolve({ status, signal, stdout, stderr })));
  return { child, ran };
}

/** The field set and wall-time bound in ARCHITECTURE.md's "L0's call events" table. */
function callEnd(event, expected, elapsed) {
  assert.ok(event, 'the call recorded no call.end');
  const { ms, ...fields } = event;
  assert.deepEqual(fields, { event: 'call.end', ...expected });
  assert.equal(typeof ms, 'number');
  assert.ok(ms >= 0 && ms <= elapsed, `call.end.ms ${ms} is outside the measured call duration ${elapsed}`);
}

// A missing event, wrong runner side, extra envelope field or altered result breaks this boundary.
test('each forge runner records one call end with its side and returns the command result', async (t) => {
  const directory = holding(t);
  fixture(directory, 'gh', "printf 'answer\\n'; printf 'diagnostic\\n' >&2");
  const requests = [
    ['read', readRunner, ['auth', 'status']],
    ['schema-write', schemaWriteRunner, ['api', 'graphql', '-f', 'query=mutation { createLabel(input: {repositoryId: "R_1", name: "a", color: "ededed"}) { label { id } } }']],
    ['item-write', itemWriteRunner, ['api', 'graphql', '-f', 'query=mutation { addProjectV2ItemById(input: {projectId: "PVT_1", contentId: "I_1"}) { item { id } } }']],
    ['repository-write', repositoryWriteRunner, ['api', 'repos/acme/widgets/issues/12/comments', '-X', 'POST', '-f', 'body=hello\n"quoted"']],
  ];
  for (const [side, run, args] of requests) {
    const emitter = keeping();
    const began = performance.now();
    const result = await withFirstOnPath(directory, () => run(args, { emitter }));
    const elapsed = performance.now() - began;
    assert.deepEqual(result, { status: 0, timedOut: false, timeout: 60_000, stdout: 'answer\n', stderr: 'diagnostic\n' });
    assert.equal(emitter.events.length, 1, `${side}: expected exactly one event`);
    callEnd(emitter.events[0], { system: 'forge', side, outcome: 'ok' }, elapsed);
  }
});

test('an unnamed sink flushes held forge and git call ends to stderr on normal return', async (t) => {
  const directory = holding(t);
  fixture(directory, 'gh', 'echo answer');
  const git = fixture(directory, 'git', 'echo rigger-1');
  const ran = await caller(t, directory, `
    import { openSink } from ${moduleAt('../src/observation/sink.mjs')};
    import { readRunner } from ${moduleAt('../src/substrate/forge/runners.mjs')};
    import { workspaces } from ${moduleAt('../src/substrate/worktrees.mjs')};
    const sink = openSink({ run: 'r-unnamed', now: () => 0 });
    const emitter = sink.emitter({ layer: 'L0' });
    await readRunner(['auth', 'status'], { emitter });
    await workspaces({ repository: ${JSON.stringify(directory)}, git: ${JSON.stringify(git)}, emitter }).acceptsBranch('rigger-1');
    console.log('answers kept');
    sink.end();
  `).ran;
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(ran.stdout, 'answers kept\n');
  const events = ran.stderr.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
  assert.deepEqual(events.map(({ event, system, outcome }) => [event, system, outcome]), [
    ['call.end', 'forge', 'ok'], ['call.end', 'git', 'ok'],
  ]);
  assert.equal(existsSync(join(directory, '.rigger')), false);
});

test('the gate keeps its fixture ruling on stdout and flushes held forge call ends to stderr', async (t) => {
  const directory = holding(t);
  const origin = repositoryAt(join(directory, 'origin'), { 'rigger.config.mjs': `export default ${JSON.stringify(rigger)};\n` });
  gitIn(origin, 'branch', '-M', 'main');
  const body = '## Acceptance\n\n- The widget prints its help.\n';
  const head = 'c'.repeat(40);
  const fake = installFakeGh(directory, { repo: 'williacj/rigger', project: 6, origin });
  seedRepository(fake, {
    issues: [{ number: 7, title: 'Fixture card', body, labels: ['type:change', 'maker:codex'] }],
    pullRequests: [{ number: 12, head: 'rigger-7', sha: head, base: 'main', comments: ['reviewer', 'architect'].map((role) => ({
      ...markerComment({ card: 7, pull: 12, head, body, role, provider: 'codex' }), author: { login: 'judge' },
    })) }],
  });
  const ran = spawnSync(process.execPath, [new URL('../scripts/gate-check.mjs', import.meta.url).pathname, 'rule', '12'], {
    cwd: directory, encoding: 'utf8', env: { ...gitEnvironment(), PATH: `${directory}:${process.env.PATH}`, GITHUB_REPOSITORY: 'williacj/rigger' },
  });
  if (process.env.RIGGER_1047_GATE_OUTPUT) writeFileSync(process.env.RIGGER_1047_GATE_OUTPUT, JSON.stringify({ status: ran.status, stdout: ran.stdout, stderr: ran.stderr }));
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  assert.equal(ran.stdout, [
    '# rigger/gate on pull request #12', '', `head: ${head}`, 'base: main',
    `config: \`rigger.config.mjs\` on the default branch, main at ${gitIn(origin, 'rev-parse', 'HEAD').trim()}`,
    'card: #7', 'judges: reviewer on codex, architect on codex', 'permission: judge write', 'admitted', '',
  ].join('\n'));
  const events = ran.stderr.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
  assert.ok(events.length > 0, 'gate recorded no call.end');
  // The fake gh keeps each request in the order it was sent, and with one comment author the gate
  // sends one at a time, so the two lists pair. The fixture's main holds no `rigger.pin.json`, and gh
  // exits 1 on a path a commit holds nothing at (the real-gh case "a file at a commit, and a path the
  // commit holds nothing at" in test/gh-contract-cases.mjs), so the call reading it ends `failed`
  // (ARCHITECTURE.md, the `call.end` table). Every other ends `ok`.
  const pinReads = fake.sent().map((args) => args.join(' ').includes('rigger.pin.json'));
  assert.equal(events.length, pinReads.length, 'the gate recorded another number of calls than gh was sent');
  assert.ok(pinReads.includes(true), 'the gate did not read the pin');
  events.forEach((event, index) => {
    assert.equal(event.event, 'call.end');
    assert.equal(event.system, 'forge');
    assert.equal(event.side, 'read');
    assert.equal(event.outcome, pinReads[index] ? 'failed' : 'ok', `call.end ${index}`);
  });
});

test('exit cleanup omits an ending call but records failed after sink end when a listener continues', { timeout: 30_000 }, async (t) => {
  for (const system of ['forge', 'git']) for (const named of [false, true]) for (const keep of [false, true]) {
    const directory = holding(t);
    const command = fixture(directory, system === 'forge' ? 'gh' : 'git', 'echo $$ > "$here/leader"; : > "$here/ready"; exec /usr/bin/tail -f "$here/hold"');
    const code = `
      import assert from 'node:assert/strict';
      import { existsSync, writeFileSync } from 'node:fs';
      import { openSink } from ${moduleAt('../src/observation/sink.mjs')};
      import { atExit } from ${moduleAt('../src/substrate/process.mjs')};
      import { readRunner } from ${moduleAt('../src/substrate/forge/runners.mjs')};
      import { workspaces } from ${moduleAt('../src/substrate/worktrees.mjs')};
      const sink = openSink({ ${named ? `directory: ${JSON.stringify(join(directory, 'state'))},` : ''} run: 'r-cleanup', now: () => 0 });
      atExit(() => { sink.end(); writeFileSync(${JSON.stringify(join(directory, 'sink-ended'))}, 'ended'); });
      ${keep ? "process.on('SIGTERM', () => {});" : ''}
      const inner = sink.emitter({ layer: 'L0' });
      const emitter = { emit: (event, fields) => {
        if (event === 'call.end') assert.ok(existsSync(${JSON.stringify(join(directory, 'sink-ended'))}), 'call.end precedes sink end');
        inner.emit(event, fields);
      } };
      const result = await ${system === 'forge' ? "readRunner(['auth', 'status'], { emitter })" : `workspaces({ repository: ${JSON.stringify(directory)}, git: ${JSON.stringify(command)}, emitter }).acceptsBranch('rigger-1')`};
      console.log(JSON.stringify(result));
      process.exit(0);
    `;
    const began = performance.now();
    const running = caller(t, directory, code);
    let closed = false;
    running.ran.then(() => { closed = true; });
    await until(() => closed || existsSync(join(directory, 'ready')), t);
    assert.equal(closed, false, 'caller ended before its command was ready');
    running.child.kill('SIGTERM');
    const ran = await running.ran;
    assert.equal(ran.signal, keep ? null : 'SIGTERM', ran.stderr);
    if (keep) assert.equal(ran.status, 0, ran.stderr);
    assert.equal(await gone(Number(read(directory, 'leader'))), true);
    assert.equal(existsSync(join(directory, 'sink-ended')), true);
    const stream = named ? readEvents(join(directory, 'state')) : ran.stderr.split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
    const ends = stream.filter(({ event }) => event === 'call.end');
    assert.equal(ends.length, Number(keep), JSON.stringify(ran));
    if (keep) {
      const { ts, run, layer, ...event } = ends[0];
      callEnd(event, { system, ...(system === 'forge' ? { side: 'read' } : { operation: 'check-ref-format' }), outcome: 'failed' }, performance.now() - began);
      const result = JSON.parse(ran.stdout);
      if (system === 'forge') { assert.notEqual(result.status, 0); assert.equal(result.timedOut, false); }
      else assert.equal(result.accepted, false);
    }
  }
});

test('doctor forge checks record calls while guard git dispatches steps probes and launchctl do not', async (t) => {
  const directory = holding(t);
  fixture(directory, 'gh', 'echo authenticated');
  const sink = openSink({ directory: join(directory, 'state'), run: 'r-exclusions', now: () => 0 });
  const emitter = sink.emitter({ layer: 'L0' });
  const auth = await withFirstOnPath(directory, () => ghAuth({ emitter }));
  assert.equal(auth.ok, true);
  const git = fixture(directory, 'git', 'echo rigger-1');
  assert.equal((await workspaces({ repository: directory, git, emitter }).acceptsBranch('rigger-1')).accepted, true);
  assert.equal((await asked('git', ['--version'], { emitter, timeout: OUTLIVED })).status, 0);
  for (const id of ['d-role', 'd-step']) {
    assert.equal((await dispatch({ id, card: 12, command: '/usr/bin/true', args: [], cwd: directory, env: gitEnvironment(), timeout: OUTLIVED, directory: join(directory, 'state'), sink })).exit, 0);
  }
  const probe = fixture(directory, 'agent-probe', 'exit 0');
  assert.equal((await runCommand({ command: probe, args: [], cwd: directory, env: gitEnvironment(), timeout: OUTLIVED, emitter })).exit, 0);
  const launchctl = fixture(directory, 'launchctl', "printf '\\tprogram = /installed/rigger\\n\\texit timeout = 30\\n'");
  assert.deepEqual(await loadedJob('fixture', { emitter, run: (options) => runCommand({ ...options, command: launchctl }) }), { program: '/installed/rigger', exitTimeout: 30 });
  sink.end();
  const events = readEvents(join(directory, 'state'));
  assert.deepEqual(events.filter(({ event }) => event === 'call.end').map(({ system, side, operation }) => [system, side, operation]), [
    ['forge', 'read', undefined], ['git', undefined, 'check-ref-format'],
  ]);
  assert.equal(events.filter(({ event }) => event === 'dispatch.end').length, 2);
});

test('missing emitters and invalid deadlines retain adapter refusals without call ends', async (t) => {
  const directory = holding(t);
  fixture(directory, 'gh', 'exit 0');
  const git = fixture(directory, 'git', 'echo rigger-1');
  const emitter = keeping();
  await withFirstOnPath(directory, async () => {
    await readRunner(['auth', 'status'], { emitter });
    await workspaces({ repository: directory, git, emitter }).acceptsBranch('rigger-1');
    assert.equal(emitter.events.length, 2, 'the positive controls must record both emitting paths');
    for (const missing of [undefined, {}]) {
      const adapterRefusal = await runCommand({ command: 'gh', args: [], cwd: directory, env: gitEnvironment(), timeout: OUTLIVED, emitter: missing }).catch((error) => error);
      assert.match(adapterRefusal.message, /no L0 emitter/);
      const noEmitter = (error) => error.code === adapterRefusal.code && /no L0 emitter/.test(error.message);
      await assert.rejects(readRunner(['auth', 'status'], { emitter: missing }), noEmitter);
      await assert.rejects(workspaces({ repository: directory, git, emitter: missing }).acceptsBranch('rigger-1'), noEmitter);
    }
    await assert.rejects(readRunner(['auth', 'status'], { emitter, timeout: 0 }), /not a positive finite number/);
    await assert.rejects(workspaces({ repository: directory, git, emitter, timeout: 0 }).acceptsBranch('rigger-1'), /not a positive finite number/);
    assert.equal(emitter.events.length, 2, 'caller defects contribute no call.end');
  });
});

// The real sink rejects layer-supplied envelope fields and must stamp held events when emitted.
test('a held stream writes each system and outcome once when its state directory is named', async (t) => {
  const directory = holding(t);
  const state = process.env.RIGGER_1047_STREAM ?? join(directory, 'state');
  assert.equal(existsSync(state), false, 'the stream fixture must start absent');
  const sink = openSink({ run: 'r-call-events', now: () => 0 });
  const emitter = sink.emitter({ layer: 'L0', card: 12, dispatch: 'd-call' });
  const began = performance.now();
  for (const system of ['forge', 'git']) for (const outcome of ['ok', 'failed', 'timed-out']) {
    const command = fixture(directory, system === 'forge' ? 'gh' : 'git', outcome === 'timed-out'
      ? 'echo ready; exec /usr/bin/tail -f "$here/hold"' : `printf 'rigger-1\\n'; exit ${outcome === 'failed' ? 7 : 0}`);
    if (system === 'forge') {
      const result = await withFirstOnPath(directory, () => readRunner(['auth', 'status'], { emitter, timeout: OUTLIVED }));
      assert.equal(result.timedOut, outcome === 'timed-out');
    } else {
      const pending = workspaces({ repository: directory, git: command, emitter, timeout: OUTLIVED }).acceptsBranch('rigger-1');
      if (outcome === 'timed-out') await assert.rejects(pending, /timeout/);
      else assert.equal((await pending).accepted, outcome === 'ok');
    }
    assert.equal(existsSync(state), false, 'holding the event must not create the directory');
  }
  sink.name(state);
  sink.end();
  const ends = readEvents(state).filter(({ event }) => event === 'call.end');
  assert.deepEqual(ends.map(({ system, outcome }) => [system, outcome]), [
    ['forge', 'ok'], ['forge', 'failed'], ['forge', 'timed-out'],
    ['git', 'ok'], ['git', 'failed'], ['git', 'timed-out'],
  ]);
  for (const { ts, run, layer, card, dispatch, ...event } of ends) {
    assert.deepEqual({ ts, run, layer, card, dispatch }, { ts: '1970-01-01T00:00:00.000Z', run: 'r-call-events', layer: 'L0', card: 12, dispatch: 'd-call' });
    callEnd(event, { system: event.system, ...(event.system === 'forge' ? { side: 'read' } : { operation: 'check-ref-format' }), outcome: event.outcome }, performance.now() - began);
  }
});

test('a refused fetch call end stops retries before any fetch retried event', async (t) => {
  const { repository } = clonedFromOrigin(holding(t));
  const git = gitRacing(holding(t), 2);
  const emitter = keeping();
  const emit = emitter.emit;
  const attempts = [];
  emitter.emit = (event, fields) => {
    attempts.push({ event, ...fields });
    if (event === 'call.end' && fields.operation === 'fetch') throw new Error('fixture refuses fetch call end');
    emit(event, fields);
  };
  const failure = await workspaces({ repository, git, emitter }).fetchMainLine().catch((error) => error);
  assert.equal(failure.code, EVENT_REFUSED);
  assert.deepEqual(failure.unrecorded.map(({ event }) => event), ['call.end']);
  assert.equal(failure.result.exit, 1);
  assert.equal(read(dirname(git), 'raced'), '1');
  assert.deepEqual(attempts.map(({ event, operation, outcome }) => [event, operation, outcome]), [
    ['call.end', 'ls-remote', 'ok'], ['call.end', 'fetch', 'failed'],
  ]);
  assert.equal(emitter.events.length, 1);
});

test('a refused fetch retry event retains the failed call end and stops further tries', async (t) => {
  const { repository } = clonedFromOrigin(holding(t));
  const git = gitRacing(holding(t), 2);
  const emitter = keeping();
  const emit = emitter.emit;
  emitter.emit = (event, fields) => {
    if (event === 'fetch.retried') throw new Error('fixture refuses retry');
    emit(event, fields);
  };
  const failure = await workspaces({ repository, git, emitter }).fetchMainLine().catch((error) => error);
  assert.equal(failure.code, EVENT_REFUSED);
  assert.deepEqual(failure.unrecorded.map(({ event }) => event), ['fetch.retried']);
  assert.equal(read(dirname(git), 'raced'), '1');
  assert.deepEqual(emitter.events.map(({ event, operation, outcome }) => [event, operation, outcome]), [
    ['call.end', 'ls-remote', 'ok'], ['call.end', 'fetch', 'failed'],
  ]);
});

test('the final lost fetch try records failed and rejects without a further retry event', async (t) => {
  const { repository } = clonedFromOrigin(holding(t));
  const git = gitRacing(holding(t), FETCH_TRIES + 1);
  const emitter = keeping();
  await assert.rejects(workspaces({ repository, git, emitter }).fetchMainLine(), new RegExp(`refs/remotes/origin/main.*all ${FETCH_TRIES} tries`));
  assert.equal(Number(read(dirname(git), 'raced')), FETCH_TRIES);
  assert.deepEqual(emitter.events.map(({ event, operation, outcome, tries }) =>
    event === 'call.end' ? [event, operation, outcome] : [event, tries]), [
    ['call.end', 'ls-remote', 'ok'], ['call.end', 'fetch', 'failed'], ['fetch.retried', 1],
    ['call.end', 'fetch', 'failed'], ['fetch.retried', 2], ['call.end', 'fetch', 'failed'],
  ]);
});

// Each try is a call, and its end must be recorded before the decision to retry it.
test('a raced fetch records its failed call before fetch retried and the successful next try once', async (t) => {
  const { repository } = clonedFromOrigin(holding(t));
  const git = gitRacing(holding(t), 1);
  const emitter = keeping();
  const began = performance.now();
  const result = await workspaces({ repository, git, emitter }).fetchMainLine();
  assert.deepEqual(result, { branch: 'main', commit: gitIn(repository, 'rev-parse', 'HEAD').trim() });
  assert.equal(read(dirname(git), 'raced'), '1');
  assert.deepEqual(emitter.events.map(({ event, operation, outcome, ref, tries }) =>
    event === 'call.end' ? [event, operation, outcome] : [event, ref, tries]), [
    ['call.end', 'ls-remote', 'ok'], ['call.end', 'fetch', 'failed'],
    ['fetch.retried', 'refs/remotes/origin/main', 1], ['call.end', 'fetch', 'ok'],
  ]);
  for (const event of emitter.events.filter(({ event }) => event === 'call.end')) {
    callEnd(event, { system: 'git', operation: event.operation, outcome: event.operation === 'fetch' && event.outcome === 'failed' ? 'failed' : 'ok' }, performance.now() - began);
  }
});

test('a refused git kill still records its call end and retains every refused event', async (t) => {
  for (const timed of [false, true]) for (const refuseEnd of [false, true]) {
    const repository = holding(t);
    const git = fixture(repository, 'git', timed ? 'echo ready; exec /usr/bin/tail -f "$here/hold"' : `${leave(TAIL, 'child-$$')}\nprintf 'answer\\n'`);
    const attempted = [];
    const accepted = [];
    const emitter = { emit: (event, fields) => {
      attempted.push({ event, ...fields });
      if (event !== 'call.end' || refuseEnd) throw new Error(`fixture refuses ${event}`);
      accepted.push({ event, ...fields });
    } };
    const began = performance.now();
    const failure = await workspaces({ repository, git, emitter, timeout: OUTLIVED }).acceptsBranch('rigger-1').catch((error) => error);
    assert.equal(failure.code, EVENT_REFUSED);
    assert.ok(failure.unrecorded.some(({ event }) => event === (timed ? 'timeout.killed' : 'survivor.killed')));
    assert.equal(failure.result.timedOut, timed);
    assert.equal(failure.result.stdout.toString(), timed ? 'ready\n' : 'answer\n');
    assert.equal(failure.unrecorded.filter(({ event }) => event === 'call.end').length, Number(refuseEnd));
    assert.equal(accepted.length, Number(!refuseEnd));
    assert.equal(attempted.filter(({ event }) => event === 'call.end').length, 1);
    callEnd(attempted.at(-1), { system: 'git', operation: 'check-ref-format', outcome: timed ? 'timed-out' : 'ok' }, performance.now() - began);
    if (refuseEnd) assert.match(failure.message, /call\.end/);
  }
});

test('a refused git call end names the event and carries the raw process result or startup cause', async (t) => {
  for (const mode of ['ok', 'failed', 'timed-out', 'not-started']) {
    const repository = holding(t);
    const present = fixture(repository, 'git', mode === 'timed-out'
      ? 'echo ready; exec /usr/bin/tail -f "$here/hold"' : `printf 'answer\\n'; printf 'diagnostic\\n' >&2; exit ${mode === 'failed' ? 7 : 0}`);
    const git = mode === 'not-started' ? join(repository, 'absent-git') : present;
    const refusal = new Error('fixture: append refused');
    const attempted = [];
    const emitter = { emit: (event, fields) => {
      if (event === 'call.end') { attempted.push({ event, ...fields }); throw refusal; }
    } };
    const began = performance.now();
    const failure = await workspaces({ repository, git, emitter, timeout: OUTLIVED }).acceptsBranch('rigger-1').catch((error) => error);
    assert.equal(failure.code, EVENT_REFUSED, `${mode}: ${failure.stack}`);
    assert.match(failure.message, /call\.end/);
    assert.match(failure.message, /went unrecorded/);
    assert.equal(failure.unrecorded.length, 1);
    assert.equal(failure.unrecorded[0].cause, refusal);
    assert.equal(attempted.length, 1);
    callEnd(attempted[0], { system: 'git', operation: 'check-ref-format', outcome: mode === 'not-started' ? 'failed' : mode }, performance.now() - began);
    if (mode === 'not-started') {
      assert.equal(failure.cause.code, NOT_STARTED);
      assert.equal(failure.result, undefined);
    } else {
      assert.deepEqual(Object.keys(failure.result).sort(), ['exit', 'stderr', 'stdout', 'timedOut']);
      assert.ok(Buffer.isBuffer(failure.result.stdout));
      assert.ok(Buffer.isBuffer(failure.result.stderr));
      assert.equal(failure.result.timedOut, mode === 'timed-out');
      assert.equal(failure.result.stdout.toString(), mode === 'timed-out' ? 'ready\n' : 'answer\n');
      if (mode !== 'timed-out') assert.equal(failure.result.exit, mode === 'failed' ? 7 : 0);
    }
  }
});

test('a git command that never starts records failed and retains NOT_STARTED', async (t) => {
  const repository = holding(t);
  const emitter = keeping();
  const began = performance.now();
  await assert.rejects(workspaces({ repository, emitter, git: join(repository, 'absent-git') }).acceptsBranch('rigger-1'), { code: NOT_STARTED });
  assert.equal(emitter.events.length, 1);
  callEnd(emitter.events[0], { system: 'git', operation: 'check-ref-format', outcome: 'failed' }, performance.now() - began);
});

// A git exit used as an answer still counts as failed; timeout is a distinct outcome.
test('git calls distinguish a failed answer from a timeout and preserve the caller outcome', async (t) => {
  for (const timed of [false, true]) {
    const repository = holding(t);
    const git = fixture(repository, 'git', timed ? 'echo ready; exec /usr/bin/tail -f "$here/hold"' : "printf 'diagnostic\\n' >&2; exit 7");
    const emitter = keeping();
    const began = performance.now();
    const result = workspaces({ repository, git, emitter, timeout: OUTLIVED }).acceptsBranch('rigger-1');
    if (timed) await assert.rejects(result, /timeout of 1000 ms/);
    else assert.deepEqual(await result, { accepted: false, why: 'diagnostic' });
    const ends = emitter.events.filter(({ event }) => event === 'call.end');
    assert.equal(ends.length, 1);
    callEnd(ends[0], { system: 'git', operation: 'check-ref-format', outcome: timed ? 'timed-out' : 'failed' }, performance.now() - began);
  }
});

// answer must not emit again, and -C's path must never be mistaken for the operation.
test('git answer and direct calls each record once using the subcommand after C and its path', async (t) => {
  const repository = repositoryAt(join(holding(t), 'repository'), { README: 'fixture\n' });
  const emitter = keeping();
  const adapter = workspaces({ repository, emitter });
  const began = performance.now();
  assert.equal(await adapter.topLevel(), repository);
  assert.equal(await adapter.isWorktree(repository), false);
  assert.equal(emitter.events.length, 3, 'one top-level question and two worktree questions');
  for (const event of emitter.events) callEnd(event, { system: 'git', operation: 'rev-parse', outcome: 'ok' }, performance.now() - began);
});

// The runner that actually sends a prerequisite read is read, even inside a write runner.
test('write prerequisites record read before write and refused forge requests record nothing', async (t) => {
  const directory = holding(t);
  // These are the selections heldOptions and columnsField ask GitHub to return.
  fixture(directory, 'gh', `case "$*" in
    *'field: node'*) printf '%s' '{"data":{"field":{"name":"Status","options":[]}}}' ;;
    *'project: node'*) printf '%s' '{"data":{"project":{"field":{"id":"PVTSSF_status"}},"target":{"name":"Status"}}}' ;;
    *) printf '{}' ;;
  esac`);
  const emitter = keeping();
  const began = performance.now();
  await withFirstOnPath(directory, async () => {
    await schemaWriteRunner(['api', 'graphql', '-f', 'query=mutation { updateProjectV2Field(input: {fieldId: "PVTSSF_status", singleSelectOptions: [{name: "Owner", color: GRAY, description: ""}]}) { projectV2Field { id } } }'], { emitter });
    await itemWriteRunner(['api', 'graphql', '-f', 'query=mutation { updateProjectV2ItemFieldValue(input: {projectId: "PVT_1", itemId: "PVTI_1", fieldId: "PVTSSF_status", value: {singleSelectOptionId: "opt_review"}}) { projectV2Item { id } } }'], { emitter });
    await assert.rejects(readRunner(['issue', 'close', '12'], { emitter }), /refuses/);
  });
  assert.equal(emitter.events.length, 4, 'each pre-read and write records once; an unsent request records none');
  for (const [index, side] of ['read', 'schema-write', 'read', 'item-write'].entries()) {
    callEnd(emitter.events[index], { system: 'forge', side, outcome: 'ok' }, performance.now() - began);
  }
});

// Refusing a kill never suppresses call.end; refusing both must preserve both unrecorded events.
test('a refused forge kill still records its call end and retains every refused event', async (t) => {
  for (const timed of [false, true]) for (const refuseEnd of [false, true]) {
    const directory = holding(t);
    fixture(directory, 'gh', timed ? 'echo ready; exec /usr/bin/tail -f "$here/hold"' : `${leave(TAIL, 'child-$$')}\nprintf 'answer\\n'`);
    const accepted = [];
    const attempted = [];
    const emitter = { emit: (event, fields) => {
      attempted.push({ event, ...fields });
      if (event !== 'call.end' || refuseEnd) throw new Error(`fixture refuses ${event}`);
      accepted.push({ event, ...fields });
    } };
    const began = performance.now();
    const failure = await withFirstOnPath(directory, () => readRunner(['auth', 'status'], { emitter, timeout: OUTLIVED })).catch((error) => error);
    assert.equal(failure.code, EVENT_REFUSED);
    assert.ok(failure.unrecorded.some(({ event }) => event === (timed ? 'timeout.killed' : 'survivor.killed')));
    assert.equal(failure.result.timedOut, timed);
    assert.equal(failure.result.stdout.toString(), timed ? 'ready\n' : 'answer\n');
    assert.equal(failure.unrecorded.filter(({ event }) => event === 'call.end').length, Number(refuseEnd));
    assert.equal(accepted.length, Number(!refuseEnd));
    assert.equal(attempted.filter(({ event }) => event === 'call.end').length, 1);
    callEnd(attempted.at(-1), { system: 'forge', side: 'read', outcome: timed ? 'timed-out' : 'ok' }, performance.now() - began);
    if (refuseEnd) assert.match(failure.message, /call\.end/);
  }
});

// A refused call.end must not erase a command result, a NOT_STARTED cause, or its own identity.
test('a refused forge call end names the event and carries the raw process result or startup cause', async (t) => {
  for (const mode of ['ok', 'failed', 'timed-out', 'not-started']) {
    const directory = holding(t);
    fixture(directory, mode === 'not-started' ? 'warming-only' : 'gh', mode === 'timed-out'
      ? 'echo ready; exec /usr/bin/tail -f "$here/hold"' : `printf 'answer\\n'; printf 'diagnostic\\n' >&2; exit ${mode === 'failed' ? 7 : 0}`);
    const refusal = new Error('fixture: append refused');
    const accepted = [];
    const emitter = { emit: (event, fields) => {
      if (event === 'call.end') throw refusal;
      accepted.push({ event, ...fields });
    } };
    const held = process.env.PATH;
    const began = performance.now();
    let failure;
    try {
      process.env.PATH = mode === 'not-started' ? directory : `${directory}:${held}`;
      failure = await readRunner(['auth', 'status'], { emitter, timeout: OUTLIVED }).catch((error) => error);
    } finally {
      process.env.PATH = held;
    }
    assert.equal(failure.code, EVENT_REFUSED, `${mode}: ${failure.stack}`);
    assert.match(failure.message, /call\.end/);
    assert.match(failure.message, /went unrecorded/);
    assert.equal(failure.unrecorded.length, 1);
    const { cause, ...event } = failure.unrecorded[0];
    assert.equal(cause, refusal);
    callEnd(event, { system: 'forge', side: 'read', outcome: mode === 'not-started' ? 'failed' : mode }, performance.now() - began);
    if (mode === 'not-started') {
      assert.equal(failure.cause.code, NOT_STARTED);
      assert.equal(failure.result, undefined);
    } else {
      assert.deepEqual(Object.keys(failure.result).sort(), ['exit', 'stderr', 'stdout', 'timedOut']);
      assert.ok(Buffer.isBuffer(failure.result.stdout));
      assert.ok(Buffer.isBuffer(failure.result.stderr));
      assert.equal(failure.result.timedOut, mode === 'timed-out');
      assert.equal(failure.result.stdout.toString(), mode === 'timed-out' ? 'ready\n' : 'answer\n');
      if (mode !== 'timed-out') assert.equal(failure.result.exit, mode === 'failed' ? 7 : 0);
    }
    assert.equal(accepted.some(({ event }) => event === 'call.end'), false);
  }
});

// A rejected spawn still contributes to the fault rate and preserves the adapter's refusal.
test('a forge command that never starts records failed and retains NOT_STARTED', async (t) => {
  const directory = holding(t);
  fixture(directory, 'warming-only', 'exit 0');
  const emitter = keeping();
  const held = process.env.PATH;
  const began = performance.now();
  try {
    process.env.PATH = directory;
    await assert.rejects(readRunner(['auth', 'status'], { emitter }), { code: NOT_STARTED });
  } finally {
    process.env.PATH = held;
  }
  assert.equal(emitter.events.length, 1);
  callEnd(emitter.events[0], { system: 'forge', side: 'read', outcome: 'failed' }, performance.now() - began);
});

// A nonzero exit is a fault even when a caller reads it as an answer; timeout wins over exit.
test('forge calls distinguish a failed exit from a timeout without changing their results', async (t) => {
  for (const [body, outcome] of [["printf 'failure\\n' >&2; exit 7", 'failed'], ['echo ready; exec /usr/bin/tail -f "$here/hold"', 'timed-out']]) {
    const directory = holding(t);
    fixture(directory, 'gh', body);
    const emitter = keeping();
    const began = performance.now();
    const result = await withFirstOnPath(directory, () => readRunner(['auth', 'status'], { emitter, timeout: OUTLIVED }));
    const elapsed = performance.now() - began;
    assert.equal(result.timedOut, outcome === 'timed-out');
    assert.equal(result.timeout, OUTLIVED);
    if (outcome === 'failed') assert.deepEqual(result, { status: 7, timedOut: false, timeout: OUTLIVED, stdout: '', stderr: 'failure\n' });
    else {
      assert.ok(Number.isInteger(result.status) && result.status !== 0);
      assert.equal(result.stdout, 'ready\n', 'the command must start before its deadline');
    }
    const ends = emitter.events.filter(({ event }) => event === 'call.end');
    assert.equal(ends.length, 1);
    callEnd(ends[0], { system: 'forge', side: 'read', outcome }, elapsed);
  }
});

// Host reason: OS behaviour; macOS's `/usr/bin/open` exits non-zero for an address no application opens.
// Ordinary decision counterpart: test/browser.test.mjs :: Table B: on macOS, /usr/bin/open exiting non-zero answers that it could not
test('the real /usr/bin/open, given an address no application opens, leads the opener to answer that it could not, recording no call.end', { skip: process.platform === 'darwin' ? false : 'the opener runs /usr/bin/open on macOS alone' }, async () => {
  // No application claims this scheme, so `open` starts nothing and no page opens (#1763's journal measured exit 1).
  const emitter = keeping();
  const answer = await openBrowser('rigger-no-such-scheme-1796://confirmation', { emitter });
  assert.equal(answer.opened, false, 'the opener answers that it could not');
  assert.ok(typeof answer.why === 'string' && answer.why.trim() !== '', `the opener says why: ${JSON.stringify(answer.why)}`);
  assert.ok(answer.why.includes('/usr/bin/open'), `the reason names the command: ${JSON.stringify(answer.why)}`);
  assert.deepEqual(emitter.events.filter(({ event }) => event === 'call.end'), []);
});

/**
 * The probe the receiver's address test runs in a child Node, given the receiver's port and the
 * addresses on its input. For each address it binds a port of its own there and frees it, so the port
 * is closed, then connects to it; an address refusing that connection is connected to again at the
 * receiver's port. Each connect is bounded, so an address that drops it answers `dropped` without
 * holding the test, and the child's exit ends every connect still pending. It writes outcomes by
 * place in the list, never an address.
 */
const ADDRESS_PROBE = `
import { connect, createServer } from 'node:net';
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const { port, addresses, bound } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
const attempt = (host, at) => new Promise((resolve) => {
  const socket = connect({ host, port: at });
  const timer = setTimeout(() => { socket.destroy(); resolve('dropped'); }, bound);
  socket.once('connect', () => { clearTimeout(timer); socket.destroy(); resolve('answered'); });
  socket.once('error', (error) => { clearTimeout(timer); resolve(error.code); });
});
const closedPort = (host) => new Promise((resolve) => {
  const server = createServer();
  server.once('error', (error) => resolve({ why: error.code }));
  server.listen(0, host, () => { const { port: at } = server.address(); server.close(() => resolve({ at })); });
});
const outcomes = await Promise.all(addresses.map(async (host) => {
  const { at, why } = await closedPort(host);
  if (why !== undefined) return { closed: why };
  const closed = await attempt(host, at);
  return closed === 'ECONNREFUSED' ? { closed, receiver: await attempt(host, port) } : { closed };
}));
process.stdout.write(JSON.stringify({ loopback: await attempt('127.0.0.1', port), outcomes }));
process.exit(0);
`;

/** Every address of the host's interfaces but the loopback's, a scoped IPv6 address with its zone. */
const nonLoopback = () => Object.entries(networkInterfaces()).flatMap(([name, entries]) => entries
  .filter(({ internal }) => !internal)
  .map(({ address, family, scopeid }) => (family === 'IPv6' && scopeid ? `${address}%${name}` : address)));

// Host reason: OS behaviour and real deadlines; which of the host's addresses refuse a closed port is
// the OS's, and an address that drops a connection is told apart only by a real bound.
// Ordinary decision counterpart: test/confirmation.test.mjs :: the listener's own address is 127.0.0.1 alone
test('the receiver answers no request sent to ::1 or to any of the host\'s non-loopback addresses that refuses a connection to a closed port', { timeout: 60_000 }, async (t) => {
  const receiver = await receiveConfirmation({ form: () => ({ manifest: {}, address: 'https://github.com/settings/apps/new' }), refused: () => {} });
  t.after(() => receiver.stop());
  const port = Number(new URL(receiver.page).port);
  const addresses = ['::1', ...nonLoopback()];
  const child = spawn(process.execPath, ['--input-type=module', '-e', ADDRESS_PROBE], { stdio: ['pipe', 'pipe', 'inherit'] });
  const chunks = [];
  child.stdout.on('data', (chunk) => chunks.push(chunk));
  const exit = new Promise((resolve) => child.once('close', resolve));
  child.stdin.end(JSON.stringify({ port, addresses, bound: 2_000 }));
  assert.equal(await exit, 0, 'the probe ran to its end');
  const { loopback, outcomes } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  assert.equal(loopback, 'answered', 'the probe reaches the receiver on 127.0.0.1, so its refusals are the addresses\'');
  const interfaces = Object.values(networkInterfaces()).flat().filter(({ internal }) => !internal).length;
  assert.deepEqual([addresses.length, outcomes.length], [1 + interfaces, 1 + interfaces], 'every non-loopback address of both families is probed');
  assert.equal(outcomes[0].closed, 'ECONNREFUSED', '::1 refuses a connection to a closed port');
  // Each address is named by its place in the list, so no address of the host reaches the output.
  outcomes.forEach(({ closed, receiver: reached }, index) => {
    if (closed === 'ECONNREFUSED') assert.notEqual(reached, 'answered', `address ${index} of ${addresses.length} refuses a closed port, yet the receiver answered on it`);
  });
});

// Host reason: wiring.
// Ordinary decision counterpart: test/settings-write.test.mjs :: the settings-write side writes GATE_APP_PRIVATE_KEY through gh secret set, with the key on standard input alone.
// Breaks caught: throughL0 dropping a call's standard input, or giving a call that has none a stream to read.
test('throughL0 hands a call its standard input, and a call given none reads none, as before', async (t) => {
  const directory = holding(t);
  fixture(directory, 'gh', '/bin/cat; printf "|%s" "$#"');
  const args = ['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', 'acme/widgets'];
  const given = await withFirstOnPath(directory, () => settingsWriteRunner(args, { repo: 'acme/widgets', input: 'line one\nline two\n', emitter: keeping() }));
  assert.equal(given.stdout, 'line one\nline two\n|7');
  const none = await withFirstOnPath(directory, () => readRunner(['auth', 'status'], { emitter: keeping() }));
  assert.deepEqual(none, { status: 0, timedOut: false, timeout: 60_000, stdout: '|2', stderr: '' });
});

// Host reason: wiring.
// Ordinary decision counterpart: test/settings-write.test.mjs :: the settings-write side writes GATE_APP_PRIVATE_KEY through gh secret set, with the key on standard input alone.
// Breaks caught: a settings-write call recording no call.end or another side, or the key reaching
// an argument, a variable or an event of the call.
test('each settings-write call records one call.end with side settings-write, and the key reaches gh on standard input alone', async (t) => {
  const { text, lines } = keyFile();
  const directory = holding(t);
  fixture(directory, 'gh', '/bin/cat > "$here/input"; printf "%s\\n" "$@" > "$here/args"; /usr/bin/env > "$here/variables"; printf \'{"id":7}\\n\'');
  const emitter = keeping();
  const side = settingsWriteSide({ repo: 'acme/widgets' }, { emitter });
  const writes = [
    () => side.writeEnvironment({ protected_branches: false, custom_branch_policies: true }), () => side.addBranchPolicy('main'),
    () => side.removeBranchPolicy(31), () => side.createVariable('101'), () => side.updateVariable('101'), () => side.writeKey(text),
    () => side.createRuleset({ name: 'rigger gate' }), () => side.changeRuleset(7, { name: 'rigger gate' }),
    () => side.createPolicy({ name: 'rigger gate events' }), () => side.changePolicy(7, { enforcement: 'active' }),
  ];
  for (const [index, write] of writes.entries()) {
    const before = emitter.events.filter(({ event }) => event === 'call.end').length;
    const began = performance.now();
    assert.equal((await withFirstOnPath(directory, write)).outcome, 'confirmed', `write ${index}`);
    const ends = emitter.events.filter(({ event }) => event === 'call.end');
    assert.equal(ends.length, before + 1, `write ${index}`);
    callEnd(ends.at(-1), { system: 'forge', side: 'settings-write', outcome: 'ok' }, performance.now() - began);
    if (write === writes[5]) {
      assert.equal(readFileSync(join(directory, 'input'), 'utf8'), text);
      const held = `${readFileSync(join(directory, 'args'), 'utf8')}${readFileSync(join(directory, 'variables'), 'utf8')}`;
      assert.deepEqual(lines.filter((line) => held.includes(line)), [], 'no argument or variable of the command holds a line of the key');
    }
  }
  assert.deepEqual(emitter.events.filter(({ event }) => event === 'settings.created'), [{ event: 'settings.created', kind: 'ruleset', id: 7 }, { event: 'settings.created', kind: 'policy', id: 7 }]);
  const recorded = JSON.stringify(emitter.events);
  assert.deepEqual(lines.filter((line) => recorded.includes(line)), [], 'no event of a call holds a line of the key');
});

// Host reason: wiring.
// Ordinary decision counterpart: test/forge-app.test.mjs :: the App runner sends each request Table Q admits once, as curl -q --config - with its configuration on standard input.
// Breaks caught: an App side call recording no call.end, another side, or an outcome other than
// curl's exit gives; or the code or the token reaching an argument, a variable or an event of the call.
test("each App side call records one call.end with side app and the outcome curl's exit gives, and the code and token reach curl on standard input alone", async (t) => {
  const { text } = keyFile();
  const code = 'Code-Never-Issued_0123';
  // Each exit and output pair is curl 8.7.1's on macOS, as #1763 measured it with `curl -q --config -`
  // (docs/journal/2026-12-16-1839-1763-creating-the-gate-app.md, "What was measured for it"): a 404
  // exits 0, a 201 cut short prints its status and exits 18, and a refused connection prints 000 and exits 7.
  const cases = [
    ['a whole 404', `printf '{"message":"Not Found"}\\n404'`, 'ok'],
    ['a 201 cut short', `printf '{"id":\\n201'; exit 18`, 'failed'],
    ['a refused connection', `printf '\\n000'; exit 7`, 'failed'],
    ['killed at its timeout', 'echo ready; exec /usr/bin/tail -f "$here/hold"', 'timed-out'],
  ];
  for (const [named, answer, outcome] of cases) {
    const directory = holding(t);
    fixture(directory, 'curl', `/bin/cat > "$here/input"; printf "%s\\n" "$@" > "$here/args"; /usr/bin/env > "$here/variables"; ${answer}`);
    const emitter = keeping();
    const side = appSide({ clock: { now: () => Date.now() }, emitter });
    for (const ask of [(until) => side.create(code, until), (until) => side.installed({ id: 6220611, key: text, owner: 'acme', name: 'widgets' }, until)]) {
      const ends = () => emitter.events.filter(({ event }) => event === 'call.end');
      const before = ends().length;
      const began = performance.now();
      await withFirstOnPath(directory, () => ask(Date.now() + (outcome === 'timed-out' ? OUTLIVED : 60_000)));
      assert.equal(ends().length, before + 1, `${named}: one call.end`);
      callEnd(ends().at(-1), { system: 'forge', side: 'app', outcome }, performance.now() - began);
      const input = readFileSync(join(directory, 'input'), 'utf8');
      const secret = /app-manifests\/([^/]+)\/conversions/.exec(input)?.[1] ?? /Authorization: Bearer ([^"]+)/.exec(input)[1];
      assert.ok(secret === code || secret.split('.').length === 3, `${named}: the code or a token reached curl's standard input`);
      assert.equal(readFileSync(join(directory, 'args'), 'utf8'), '-q\n--config\n-\n');
      assert.ok(!readFileSync(join(directory, 'variables'), 'utf8').includes(secret), `${named}: a variable holds the code or the token`);
      assert.ok(!JSON.stringify(emitter.events).includes(secret), `${named}: an event holds the code or the token`);
    }
  }
});
