// ABOUTME: Tests L0's settings-write side: what its runner admits and refuses, how each write's
// answer is sorted, the settings.created event, and where the gate App's key travels.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { settingsWriteRunner } from '../src/substrate/forge/runners.mjs';
import { settingsWriteSide } from '../src/substrate/forge/settings-write.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../src/substrate/process.mjs';
import { keyFile } from './settings-key.mjs';

/** The repository every side and runner here is built for. */
const REPO = 'acme/widgets';

/** The header the Actions policy endpoints are written at, as they are read (`API_VERSION_HEADER`). */
const POLICY_VERSION = ['-H', 'X-GitHub-Api-Version: 2026-03-10'];

/**
 * A stand-in for the runner's spawn, recording each command and its standard input, and answering
 * `answer`. A refusal shows as what it never received.
 */
function recording(answer = () => ({ status: 0, timedOut: false, stdout: '{}', stderr: '' })) {
  const sent = [];
  const send = (command, args, options) => {
    sent.push({ command, args, input: options.input, side: options.side });
    return answer(command, args, options);
  };
  send.sent = sent;
  return send;
}

/** A JSON body on standard input, as `gh api --input -` reads one. */
const body = (value) => JSON.stringify(value);

/** Each "in" row of Table W, as the request the runner is handed. */
const ADMITTED = {
  'create or update the environment gate': [['api', `repos/${REPO}/environments/gate`, '-X', 'PUT', '--input', '-'], body({ can_admins_bypass: false })],
  "set gate's deployment-branch policy mode": [['api', `repos/${REPO}/environments/gate`, '-X', 'PUT', '--input', '-'], body({ can_admins_bypass: false, deployment_branch_policy: { protected_branches: false, custom_branch_policies: true } })],
  'add a deployment-branch policy to gate': [['api', `repos/${REPO}/environments/gate/deployment-branch-policies`, '-X', 'POST', '--input', '-'], body({ name: 'main', type: 'branch' })],
  'remove a deployment-branch policy from gate': [['api', `repos/${REPO}/environments/gate/deployment-branch-policies/31`, '-X', 'DELETE'], undefined],
  'create the variable GATE_APP_ID in gate': [['api', `repos/${REPO}/environments/gate/variables`, '-X', 'POST', '--input', '-'], body({ name: 'GATE_APP_ID', value: '101' })],
  'update the variable GATE_APP_ID in gate': [['api', `repos/${REPO}/environments/gate/variables/GATE_APP_ID`, '-X', 'PATCH', '--input', '-'], body({ name: 'GATE_APP_ID', value: '101' })],
  'write the secret GATE_APP_PRIVATE_KEY in gate': [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', REPO], 'a key'],
  'create a ruleset': [['api', `repos/${REPO}/rulesets`, '-X', 'POST', '--input', '-'], body({ name: 'rigger gate' })],
  'change a ruleset by its id': [['api', `repos/${REPO}/rulesets/7`, '-X', 'PUT', '--input', '-'], body({ name: 'rigger gate' })],
  'create an Actions event policy': [['api', `repos/${REPO}/actions/policies`, '-X', 'POST', ...POLICY_VERSION, '--input', '-'], body({ name: 'rigger gate events', enforcement: 'active' })],
  'change an Actions event policy by its id': [['api', `repos/${REPO}/actions/policies/9`, '-X', 'PUT', ...POLICY_VERSION, '--input', '-'], body({ enforcement: 'active' })],
};

// Breaks caught: a row of the side's allowlist the runner refuses, or sends as more than one command.
test('the settings-write runner starts one gh command for each request Table W admits', async () => {
  for (const [row, [args, input]] of Object.entries(ADMITTED)) {
    const send = recording();
    await settingsWriteRunner(args, { repo: REPO, input, send });
    assert.deepEqual(send.sent, [{ command: 'gh', args, input, side: 'settings-write' }], row);
  }
});

/** Each "refused" row of Table W, as requests the runner is handed, with the kind its refusal names. */
const REFUSED = {
  'remove a ruleset or an event policy': ['a removal of a ruleset or an event policy', [
    [['api', `repos/${REPO}/rulesets/7`, '-X', 'DELETE']],
    [['api', `repos/${REPO}/actions/policies/9`, '-X', 'DELETE', ...POLICY_VERSION]],
  ]],
  'any write of classic branch protection': ['a write of classic branch protection', [
    [['api', `repos/${REPO}/branches/main/protection`, '-X', 'PUT', '--input', '-'], body({ required_status_checks: null })],
    [['api', `repos/${REPO}/branches/main/protection`, '-X', 'DELETE']],
    [['api', `repos/${REPO}/branches/main/protection/required_status_checks`, '-X', 'PATCH', '--input', '-'], body({ strict: true })],
  ]],
  'a write above to another repository': ['a write to a repository other than acme/widgets', [
    [['api', 'repos/acme/gadgets/environments/gate', '-X', 'PUT', '--input', '-'], body({ can_admins_bypass: false })],
    [['api', 'repos/acme/gadgets/rulesets', '-X', 'POST', '--input', '-'], body({ name: 'rigger gate' })],
    [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', 'acme/gadgets'], 'a key'],
  ]],
  'a variable, secret or environment of another name': ['a variable, secret or environment of another name', [
    [['api', `repos/${REPO}/environments/release`, '-X', 'PUT', '--input', '-'], body({ can_admins_bypass: false })],
    [['api', `repos/${REPO}/environments/gate/variables/RELEASE_APP_ID`, '-X', 'PATCH', '--input', '-'], body({ name: 'RELEASE_APP_ID', value: '1' })],
    [['secret', 'set', 'RELEASE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', REPO], 'a key'],
    [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'release', '--repo', REPO], 'a key'],
  ]],
  'any other request': ['a request outside its side', [
    [['api', `repos/${REPO}/environments/gate`, '-X', 'DELETE']],
    [['api', `repos/${REPO}/issues/1/comments`, '-X', 'POST', '-f', 'body=hi']],
    [['api', `repos/${REPO}/rulesets`, '-X', 'POST', '-f', 'name=rigger gate']],
    [['api', 'graphql', '-f', 'query=mutation { createLabel(input: {repositoryId: "R_1", name: "a", color: "ededed"}) { label { id } } }']],
    [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', REPO, '--body', 'a key']],
    [['variable', 'set', 'GATE_APP_ID', '--env', 'gate', '--repo', REPO], '101'],
  ]],
};

// Breaks caught: a refused row reaching gh, such as a ruleset's removal admitted, or a refusal
// that does not say which kind of request it refused.
test('the settings-write runner starts no command for each request Table W refuses, and names its kind', async () => {
  for (const [row, [kind, requests]] of Object.entries(REFUSED)) {
    for (const [args, input] of requests) {
      const send = recording();
      await assert.rejects(settingsWriteRunner(args, { repo: REPO, input, send }), (error) => {
        assert.ok(error.message.startsWith(`the settings-write runner refuses ${kind}, `), `${row}: ${error.message}`);
        return true;
      });
      assert.deepEqual(send.sent, [], `${row}: ${args.join(' ')}`);
    }
  }
});

/** Records the events L0 hands its emitter, refusing those named in `refuse`. */
function recorder(refuse = []) {
  const events = [];
  return {
    events,
    emit: (event, fields) => {
      if (refuse.includes(event)) throw new Error(`fixture refuses ${event}`);
      events.push({ event, ...fields });
    },
  };
}

/** The side built for `REPO`, sending through `send` and recording through `emitter`. */
const sideWith = (send, emitter = recorder()) => settingsWriteSide({ repo: REPO }, { send, emitter });

// The answers below are drawn from these contracts, never from the side's sort:
// - `gh api`: exit 0 with the forge's body on stdout for a success; for an HTTP failure, exit 1,
//   `gh: <message> (HTTP nnn)` on stderr and the body on stdout, as test/fake-gh.mjs's `GhPrinted`
//   models it.
// - `gh secret set`, gh 2.105.0: a failed read of the public key returns
//   `failed to fetch public key: %w`, and a failed write `failed to set secret %q: %w`
//   (https://github.com/cli/cli/blob/v2.105.0/pkg/cmd/secret/set/set.go), each wrapping go-gh
//   v2.17.0's HTTPError, `HTTP %d: %s (%s)`
//   (https://github.com/cli/go-gh/blob/v2.17.0/pkg/api/errors.go). gh prints the error on stderr and
//   exits 1.
// - a call L0's timeout ended: a non-zero status with `timedOut` true, as `throughL0` hands it back.
const said = (status, stdout = '', stderr = '') => ({ status, timedOut: false, timeout: 60_000, stdout, stderr });
const answered = (value) => said(0, `${JSON.stringify(value)}\n`);
const printed = (status, message) => said(1, JSON.stringify({ message, documentation_url: 'https://docs.github.com/rest', status: String(status) }), `gh: ${message} (HTTP ${status})\n`);
const secretFailed = (line) => said(1, '', `${line}\n`);
const KEY_URL = `https://api.github.com/repos/${REPO}/environments/gate/secrets/public-key`;
const SECRET_URL = `https://api.github.com/repos/${REPO}/environments/gate/secrets/GATE_APP_PRIVATE_KEY`;
const TIMED_OUT = { status: 143, timedOut: true, timeout: 60_000, stdout: '', stderr: '' };
/** `answer`, which gh printed, in a call L0's timeout then ended: what gh printed is kept, as the process adapter keeps a killed group's output. */
const thenTimedOut = (answer) => ({ ...answer, status: 143, timedOut: true });

/** A rejection of the process adapter, as `runCommand` builds one: its `code`, and the raw result where the call ran. */
const adapterFailure = (code, result) => Object.assign(new Error(`fixture: ${code}`), { code, ...(result && { result, unrecorded: [{ event: 'call.end', system: 'forge', side: 'settings-write', ms: 1, outcome: result.exit === 0 ? 'ok' : 'failed', cause: new Error('fixture refuses call.end') }] }) });
const raw = ({ status, timedOut, stdout, stderr }) => ({ exit: status, timedOut, stdout: Buffer.from(stdout), stderr: Buffer.from(stderr) });

// Breaks caught: an environment request that leaves can_admins_bypass out, or sends it true.
test('every environment request the settings-write side sends carries can_admins_bypass false', async () => {
  for (const policy of [undefined, null, { protected_branches: false, custom_branch_policies: true }]) {
    const mode = JSON.stringify(policy) ?? 'no mode';
    const send = recording(() => answered({ name: 'gate' }));
    await sideWith(send).writeEnvironment(policy);
    const environmentRequests = send.sent.filter(({ args }) => /\/environments\/gate$/.test(args[1]));
    assert.equal(environmentRequests.length, 1, mode);
    assert.equal(JSON.parse(environmentRequests[0].input).can_admins_bypass, false, mode);
  }
});

// Breaks caught: the key handed to gh as an argument, or not on its standard input.
test('the settings-write side writes GATE_APP_PRIVATE_KEY through gh secret set, with the key on standard input alone', async () => {
  const { text, lines } = keyFile();
  const send = recording(() => said(0));
  await sideWith(send).writeKey(text);
  assert.deepEqual(send.sent.map(({ args }) => args), [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', REPO]]);
  assert.equal(send.sent[0].input, text);
  assert.deepEqual(lines.filter((line) => send.sent[0].args.some((arg) => arg.includes(line))), []);
});

/** Drives the side's write `call` against a forge answering `answer`, and hands back what it settled on and the events it recorded. */
async function driven(call, answer) {
  const emitter = recorder();
  const send = recording(answer);
  const settled = await call(sideWith(send, emitter)).then((value) => ({ value }), (error) => ({ error }));
  return { ...settled, events: emitter.events, sent: send.sent };
}

const createRuleset = (side) => side.createRuleset({ name: 'rigger gate', enforcement: 'active' });
const createPolicy = (side) => side.createPolicy({ name: 'rigger gate events', enforcement: 'active' });
const writeKey = (side) => side.writeKey('a key');

// Table A, one test per row. Breaks caught: a row's answer sorted as another row's, such as a 5xx
// or a call L0's timeout ended sorted as refused.
test('Table A: a success status is confirmed with the forge\'s answer, which holds the id a creation made', async () => {
  const ruleset = { id: 41, name: 'rigger gate', enforcement: 'active' };
  assert.deepEqual((await driven(createRuleset, () => answered(ruleset))).value, { outcome: 'confirmed', answer: ruleset });
  const policy = { id: 12, name: 'rigger gate events', enforcement: 'active' };
  assert.deepEqual((await driven(createPolicy, () => answered(policy))).value, { outcome: 'confirmed', answer: policy });
  assert.deepEqual((await driven((side) => side.updateVariable('101'), () => said(0))).value, { outcome: 'confirmed', answer: null });
});

// Table A's and Table S's rows for such a success, which one test serves.
test('Table A and Table S: a success to a creation whose answer lacks the id or is not JSON is refused at entry, naming the write, with no settings.created', async () => {
  for (const [call, name, stdout] of [[createRuleset, 'createRuleset', '{"name":"rigger gate"}'], [createPolicy, 'createPolicy', '{"id":"12"}'], [createRuleset, 'createRuleset', 'Created']]) {
    const { error, events } = await driven(call, () => said(0, stdout));
    assert.match(error?.message ?? '', new RegExp(`^${name} on acme/widgets: the forge made the write, and gh answered no`), stdout);
    assert.ok(error.made, `${stdout}: the forge made the write`);
    assert.deepEqual(events, [], stdout);
  }
});

test('Table A: gh secret set exiting 0 is confirmed', async () => {
  assert.deepEqual((await driven(writeKey, () => said(0))).value, { outcome: 'confirmed', answer: null });
});

test('Table A: gh secret set exiting non-zero with HTTP nnn for its write is sorted by that status', async () => {
  const refused = `failed to set secret "GATE_APP_PRIVATE_KEY": HTTP 422: Bad Request (${SECRET_URL})`;
  assert.deepEqual((await driven(writeKey, () => secretFailed(refused))).value, { outcome: 'refused', status: 422, reason: refused });
  const unconfirmed = `failed to set secret "GATE_APP_PRIVATE_KEY": HTTP 502: Bad Gateway (${SECRET_URL})`;
  assert.deepEqual((await driven(writeKey, () => secretFailed(unconfirmed))).value, { outcome: 'unconfirmed', status: 502 });
});

test('Table A: gh secret set whose read of the public key was refused is refused with that status, and unconfirmed where gh does not show which request failed', async () => {
  const keyRead = `failed to fetch public key: HTTP 404: Not Found (${KEY_URL})`;
  assert.deepEqual((await driven(writeKey, () => secretFailed(keyRead))).value, { outcome: 'refused', status: 404, reason: keyRead });
  assert.deepEqual((await driven(writeKey, () => secretFailed(`HTTP 403: Forbidden (${SECRET_URL})`))).value, { outcome: 'unconfirmed' });
});

test('Table A: a 4xx status is refused, with the status and the forge\'s reason', async () => {
  for (const status of [403, 422]) {
    for (const answer of [printed(status, 'Validation Failed'), thenTimedOut(printed(status, 'Validation Failed'))]) {
      const { value } = await driven(createRuleset, () => answer);
      assert.deepEqual(value, { outcome: 'refused', status, reason: `gh: Validation Failed (HTTP ${status})` }, `${status}, timed out: ${answer.timedOut}`);
    }
  }
});

test('Table A: any other status, 3xx and 5xx included, is unconfirmed with that status', async () => {
  for (const status of [304, 500, 502]) {
    for (const answer of [printed(status, 'Server Error'), thenTimedOut(printed(status, 'Server Error'))]) {
      assert.deepEqual((await driven(createPolicy, () => answer)).value, { outcome: 'unconfirmed', status }, `${status}, timed out: ${answer.timedOut}`);
    }
  }
});

test('Table A: no status before L0\'s timeout ended the call is unconfirmed, with no answer', async () => {
  for (const call of [createRuleset, writeKey]) {
    assert.deepEqual((await driven(call, () => TIMED_OUT)).value, { outcome: 'unconfirmed' });
  }
});

test('Table A: a command that ended by itself with no status is unconfirmed, with no answer', async () => {
  for (const call of [createRuleset, writeKey]) {
    assert.deepEqual((await driven(call, () => said(1, '', 'error connecting to api.github.com\n'))).value, { outcome: 'unconfirmed' });
  }
});

test('Table A: a command that never started rejects with the process adapter\'s NOT_STARTED failure', async () => {
  const failure = adapterFailure(NOT_STARTED);
  const { error } = await driven(createRuleset, () => { throw failure; });
  assert.equal(error, failure);
});

// Breaks caught: a sort, a mark or a cause lost where the sink refused an event of the call, for any
// row above, the secret's and a malformed creation's among them.
test('Table A: a row with the sink refusing an event of the call carries its sort on the EVENT_REFUSED failure, marked made where the forge made the write', async () => {
  const keyRead = `failed to fetch public key: HTTP 404: Not Found (${KEY_URL})`;
  const secretRefused = `failed to set secret "GATE_APP_PRIVATE_KEY": HTTP 422: Bad Request (${SECRET_URL})`;
  for (const [row, call, answer, sort, made] of [
    ['a confirmed creation', createRuleset, answered({ id: 41 }), { outcome: 'confirmed', answer: { id: 41 } }, { answer: { id: 41 } }],
    ['a 4xx', createRuleset, printed(422, 'Validation Failed'), { outcome: 'refused', status: 422, reason: 'gh: Validation Failed (HTTP 422)' }, undefined],
    ['a 4xx L0\'s timeout then ended', createRuleset, thenTimedOut(printed(403, 'Forbidden')), { outcome: 'refused', status: 403, reason: 'gh: Forbidden (HTTP 403)' }, undefined],
    ['another status', createRuleset, printed(502, 'Bad Gateway'), { outcome: 'unconfirmed', status: 502 }, undefined],
    ['no status by the timeout', createRuleset, TIMED_OUT, { outcome: 'unconfirmed' }, undefined],
    ['the secret confirmed', writeKey, said(0), { outcome: 'confirmed', answer: null }, { answer: null }],
    ['the secret refused', writeKey, secretFailed(secretRefused), { outcome: 'refused', status: 422, reason: secretRefused }, undefined],
    ['the secret\'s key read refused', writeKey, secretFailed(keyRead), { outcome: 'refused', status: 404, reason: keyRead }, undefined],
    ['the secret ended with no status', writeKey, said(1, '', 'error connecting to api.github.com\n'), { outcome: 'unconfirmed' }, undefined],
  ]) {
    const { error } = await driven(call, () => { throw adapterFailure(EVENT_REFUSED, raw(answer)); });
    assert.equal(error?.code, EVENT_REFUSED, row);
    assert.deepEqual(error.answer, sort, row);
    assert.deepEqual(error.made, made, row);
    assert.ok(error.unrecorded.some(({ event }) => event === 'call.end'), row);
  }
  for (const [stdout, made] of [['{"name":"rigger gate"}', { answer: { name: 'rigger gate' } }], ['Created', { answer: null }]]) {
    const { error, events } = await driven(createRuleset, () => { throw adapterFailure(EVENT_REFUSED, raw(said(0, stdout))); });
    assert.equal(error?.code, EVENT_REFUSED, stdout);
    assert.match(error.message, /^createRuleset on acme\/widgets: the forge made the write, and gh answered no/, stdout);
    assert.deepEqual(error.made, made, stdout);
    assert.deepEqual(events, [], stdout);
  }
  const notStarted = adapterFailure(NOT_STARTED);
  const unstarted = Object.assign(new Error('the sink refused L0\'s call.end', { cause: notStarted }), { code: EVENT_REFUSED, result: undefined, unrecorded: [{ event: 'call.end', cause: new Error('fixture refuses call.end') }] });
  const { error } = await driven(createRuleset, () => { throw unstarted; });
  assert.equal(error, unstarted, 'a command that never started keeps its failure');
  assert.equal(error.cause.code, NOT_STARTED);
  assert.deepEqual([error.answer, error.made], [undefined, undefined]);
});

/** Every write the side sends, each called on a value it writes. */
const WRITES = {
  writeEnvironment: (side) => side.writeEnvironment({ protected_branches: false, custom_branch_policies: true }),
  addBranchPolicy: (side) => side.addBranchPolicy('main'),
  removeBranchPolicy: (side) => side.removeBranchPolicy(31),
  createVariable: (side) => side.createVariable('101'),
  updateVariable: (side) => side.updateVariable('101'),
  writeKey,
  createRuleset,
  changeRuleset: (side) => side.changeRuleset(41, { name: 'rigger gate' }),
  createPolicy,
  changePolicy: (side) => side.changePolicy(12, { enforcement: 'active' }),
};

// Table S, one test per row. Breaks caught: settings.created recorded for a change by id, for a
// write the forge did not confirm, or holding more than kind and id.
test('Table S: a confirmed creation of a ruleset or an event policy records one settings.created holding kind and id alone', async () => {
  for (const [call, kind, id] of [[createRuleset, 'ruleset', 41], [createPolicy, 'policy', 12]]) {
    const { events } = await driven(call, () => answered({ id, name: 'rigger gate', enforcement: 'active', source_type: 'Repository' }));
    assert.deepEqual(events, [{ event: 'settings.created', kind, id }]);
  }
});

test('Table S: a change to a ruleset or policy by its id records no settings.created', async () => {
  for (const name of ['changeRuleset', 'changePolicy']) {
    const { value, events } = await driven(WRITES[name], () => answered({ id: 41, name: 'rigger gate', enforcement: 'active' }));
    assert.equal(value.outcome, 'confirmed', name);
    assert.deepEqual(events, [], name);
  }
});

test('Table S: a refused or unconfirmed creation records no settings.created', async () => {
  for (const call of [createRuleset, createPolicy]) {
    for (const answer of [printed(422, 'Validation Failed'), printed(502, 'Bad Gateway'), TIMED_OUT]) {
      assert.deepEqual((await driven(call, () => answer)).events, []);
    }
  }
});

test('Table S: any other write records no settings.created', async () => {
  for (const [name, call] of Object.entries(WRITES).filter(([name]) => !['createRuleset', 'createPolicy', 'changeRuleset', 'changePolicy'].includes(name))) {
    const { value, events } = await driven(call, () => answered({ id: 5, name: 'gate' }));
    assert.equal(value.outcome, 'confirmed', name);
    assert.deepEqual(events, [], name);
  }
});

test('Table S: a confirmed creation whose settings.created the sink refuses is the side\'s failure, marked made, carrying that event as unrecorded', async () => {
  for (const [call, kind, id] of [[createRuleset, 'ruleset', 41], [createPolicy, 'policy', 12]]) {
    const emitter = recorder(['settings.created']);
    const error = await call(sideWith(recording(() => answered({ id })), emitter)).catch((failure) => failure);
    assert.equal(error.code, EVENT_REFUSED);
    assert.deepEqual(error.made, { answer: { id } });
    assert.deepEqual(error.unrecorded.map(({ cause, ...event }) => event), [{ event: 'settings.created', kind, id }]);
    assert.match(error.message, /settings\.created/);
  }
  const error = await createRuleset(sideWith(recording(() => { throw adapterFailure(EVENT_REFUSED, raw(answered({ id: 41 }))); }), recorder(['settings.created']))).catch((failure) => failure);
  assert.deepEqual(error.unrecorded.map(({ event }) => event), ['call.end', 'settings.created'], 'a refused call.end and settings.created are both carried');
  assert.deepEqual(error.made, { answer: { id: 41 } });
});

// Breaks caught: a failure or answer of the key's write that quotes its input.
test('the side\'s failures and answers for a refused write of GATE_APP_PRIVATE_KEY, and for one the sink\'s refusal ends, hold no line of the key', async () => {
  const { text, lines } = keyFile();
  const leaked = (value) => {
    const shown = `${value?.message ?? ''}${JSON.stringify(value, (key, held) => (held instanceof Error ? held.message : held))}`;
    return lines.filter((line) => shown.includes(line));
  };
  const refused = `failed to set secret "GATE_APP_PRIVATE_KEY": HTTP 422: Bad Request (${SECRET_URL})`;
  const { value } = await driven((side) => side.writeKey(text), () => secretFailed(refused));
  assert.equal(value.outcome, 'refused');
  assert.deepEqual(leaked(value), []);
  for (const answer of [said(0), secretFailed(refused)]) {
    const { error } = await driven((side) => side.writeKey(text), () => { throw adapterFailure(EVENT_REFUSED, raw(answer)); });
    assert.equal(error.code, EVENT_REFUSED);
    assert.deepEqual(leaked(error), []);
  }
  for (const [args, input] of [
    [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'release', '--repo', REPO], text],
    [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', REPO, '--body', text]],
    [['secret', 'set', 'GATE_APP_PRIVATE_KEY', '--env', 'gate', '--repo', REPO, '--body', lines[0]]],
    [['secret', 'set', lines[0], '--env', 'gate', '--repo', REPO], text],
    [['api', `repos/${REPO}/environments/gate/secrets/GATE_APP_PRIVATE_KEY`, '-X', 'PUT', '-f', `encrypted_value=${lines[0]}`]],
  ]) {
    const send = recording();
    const runnerRefusal = await settingsWriteRunner(args, { repo: REPO, input, send }).catch((error) => error);
    assert.match(runnerRefusal.message, /^the settings-write runner refuses /, args[0]);
    assert.deepEqual(leaked(runnerRefusal), [], `${runnerRefusal.message}`.slice(0, 80));
    assert.deepEqual(send.sent, []);
  }
});
