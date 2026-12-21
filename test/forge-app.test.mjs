// ABOUTME: Tests L0's App side and its runner: what the runner admits and refuses, how a curl call's
// result is read, the request that creates the gate App, the read of its installation, the token,
// each call's deadline, the manifest and the pages the run names.

import { test } from 'node:test';
import { createPublicKey, verify } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'acorn';
import assert from 'node:assert/strict';

import { appSide, manifest, pages } from '../src/substrate/forge/app.mjs';
import { ownerKind } from '../src/substrate/forge/read.mjs';
import { appRunner } from '../src/substrate/forge/runners.mjs';
import { EVENT_REFUSED, NOT_STARTED } from '../src/substrate/process.mjs';
import { keyFile } from './settings-key.mjs';

/**
 * A stand-in for the runner's spawn, `throughL0`, recording each command with its arguments, its
 * standard input, its side and its timeout, and answering `answer`. Its answer has the form
 * `throughL0` resolves with (`src/substrate/forge/runners.mjs`): `curl`'s exit as `status`, its
 * output as text. A refusal shows as what it never received.
 */
function recording(answer = () => ({ status: 0, timedOut: false, stdout: '{}\n200', stderr: '' })) {
  const sent = [];
  const send = (command, args, options) => {
    sent.push({ command, args, input: options.input, side: options.side, timeout: options.timeout });
    return answer(command, args, options);
  };
  send.sent = sent;
  return send;
}

/** The configuration a request is sent with, as `curl` reads it on standard input (curl(1), "-K, --config"). */
const configured = (url, method, ...headers) => [
  `url = "${url}"`, `request = "${method}"`, 'header = "Accept: application/vnd.github+json"',
  ...headers.map((header) => `header = "${header}"`), 'silent', 'write-out = "\\n%{http_code}"', '',
].join('\n');

/** A token of the form a signed one takes: three base64url parts joined by dots. */
const TOKEN = 'eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOjF9.c2lnbmVk-_x';

// Breaks caught: a request sent as more than one command, with any argument but `-q --config -`,
// or with its address, method or headers anywhere but standard input.
test('the App runner sends each request Table Q admits once, as curl -q --config - with its configuration on standard input', async () => {
  const admitted = [
    ['conversion', { code: 'Ab-9_z' }, configured('https://api.github.com/app-manifests/Ab-9_z/conversions', 'POST')],
    ['installation', { owner: 'acme-co', name: 'wid.get_s-1', token: TOKEN },
      configured('https://api.github.com/repos/acme-co/wid.get_s-1/installation', 'GET', `Authorization: Bearer ${TOKEN}`)],
  ];
  for (const [kind, values, input] of admitted) {
    const send = recording();
    await appRunner(kind, values, { send });
    assert.deepEqual(send.sent, [{ command: 'curl', args: ['-q', '--config', '-'], input, side: 'app', timeout: 60_000 }], kind);
  }
});

// Breaks caught: a value holding a character that could end a quoted value, or none at all, sent;
// or a refusal naming one of the request's values.
test('the App runner refuses a request with a value outside its set, or empty, before anything starts, naming its kind and no value', async () => {
  const refused = [
    ['conversion', { code: 'abc\nurl = "https://elsewhere.invalid/"' }],
    ...['', 'a"b', 'a b', 'a/b', 'a.b', 'a\\b', 'é', 'abc\n'].map((code) => ['conversion', { code }]),
    ['conversion', {}],
    ['conversion', { code: 7 }],
    ...['', 'a_b', 'a.b', 'a"b', 'a\nb'].map((owner) => ['installation', { owner, name: 'widgets', token: TOKEN }]),
    ...['', 'a/b', 'a"b', 'a b', 'a\nb'].map((name) => ['installation', { owner: 'acme', name, token: TOKEN }]),
    ...['', 'a"b', 'a b', 'a+b', 'a=b', 'a\nb'].map((token) => ['installation', { owner: 'acme', name: 'widgets', token }]),
    ['installation', { owner: 'acme', name: 'widgets' }],
  ];
  for (const [kind, values] of refused) {
    const send = recording();
    await assert.rejects(appRunner(kind, values, { send }), (error) => {
      assert.match(error.message, new RegExp(`^the app runner refuses a ${kind} request\\b.*, and did not send it$`), JSON.stringify(values));
      for (const value of Object.values(values)) if (typeof value === 'string' && value !== '') assert.ok(!error.message.includes(value), `the refusal names ${JSON.stringify(value)}`);
      return true;
    });
    assert.deepEqual(send.sent, [], JSON.stringify(values));
  }
});

// Breaks caught: the runner sending any request but boundary rule 2's two.
// proves R-SAFE-11
test('the App runner refuses any other kind of request before anything starts, naming its kind', async () => {
  for (const kind of ['deletion', 'conversions', 'GET', '', '__proto__', 'toString']) {
    const send = recording();
    await assert.rejects(appRunner(kind, { code: 'abc' }, { send }), { message: `the app runner refuses a request of kind ${kind}, and did not send it` });
    assert.deepEqual(send.sent, [], kind);
  }
});

/** The end of the verb's hour every call here is made inside, on the test's clock, far from any call's start. */
const HOUR = 10_000_000;

/**
 * An App side on a clock the test moves, whose spawn answers each request as `answer` gives and
 * hands the result back `took` milliseconds after the call's start. `sent` records each request.
 */
function sideOf(answer, { took = 1_000, start = 1_000_000 } = {}) {
  const clock = { at: start, now: () => clock.at };
  const send = recording((command, args, options) => {
    clock.at += took;
    return answer(command, args, options);
  });
  return { side: appSide({ clock, send, emitter: { emit: () => {} } }), clock, sent: send.sent };
}

/** `curl`'s result, as `throughL0` resolves with it, for `body` and the status `curl` wrote after it, exiting `exit`. */
const said = (body, status, exit = 0) => () => ({ status: exit, timedOut: false, stdout: `${body}\n${status}`, stderr: '' });

/**
 * A whole answer to the conversion, with the fields the second spike recorded of one
 * (`docs/spikes/app-owner-and-installation-read.md`, "U1"), and the secret fields it removed given
 * values here. `changes` replaces or removes fields.
 */
function conversion(changes = {}) {
  const fields = {
    id: 6220611, client_id: 'Iv23liClientId', slug: 'rigger-gate', node_id: 'A_kwDOBzomGc4AXutD',
    owner: { login: 'acme', id: 101, type: 'User', site_admin: false }, name: 'rigger gate',
    webhook_secret: 'webhook-secret-value-0123', pem: KEY.text, client_secret: 'client-secret-value-4567',
    permissions: { statuses: 'write', metadata: 'read' }, events: [], ...changes,
  };
  return JSON.stringify(Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)));
}

/** The App's key, made for the test. */
const KEY = keyFile();

/** What the side hands the verb for a confirmed answer holding the App. */
const HOLDING = { outcome: 'confirmed', app: { id: 6220611, slug: 'rigger-gate', owner: { login: 'acme', kind: 'user' }, key: KEY.text } };

/** `answer` with its failure taken out, and the failure's message beside it. */
function opened(answer) {
  const { failure, ...rest } = answer;
  if (failure !== undefined) assert.ok(failure instanceof Error);
  return { ...rest, ...(failure && { message: failure.message }) };
}

// Breaks caught: a result read against L0's timeout or the status alone, a status 000 or a missing
// status line taken as an answer, or a cut-short answer read as whole.
test('the side reads each curl result as Table C gives for its controlled rows', async () => {
  const rows = [
    ['handed back at its deadline, exit 0 and a whole 201', said(conversion(), 201), { took: 60_000 },
      { outcome: 'unconfirmed', message: "the conversion request ended with curl's exit 0 and no answer by its deadline" }],
    ['handed back after its deadline, exit 18 and a 404', said('{"message":"Not Found"}', 404, 18), { took: 70_000 },
      { outcome: 'unconfirmed', message: "the conversion request ended with curl's exit 18 and no answer by its deadline" }],
    ['status 000, exit 7', said('', '000', 7), {},
      { outcome: 'unconfirmed', message: "the conversion request ended with curl's exit 7 and no HTTP status" }],
    ['a whole 201', said(conversion(), 201), {}, HOLDING],
    ['a whole 302', said('', 302), {}, { outcome: 'unconfirmed', status: 302, message: "the conversion request ended with curl's exit 0 and HTTP status 302" }],
    ['a whole 404', said('{"message":"Not Found"}', 404), {}, { outcome: 'refused', status: 404, reason: 'Not Found', message: "the conversion request ended with curl's exit 0 and HTTP status 404" }],
    ['a 201 cut short, exit 18, its body as far as it came reading as the App', said(conversion(), 201, 18), {},
      { outcome: 'confirmed', app: {}, message: "the conversion request ended with curl's exit 18 and HTTP status 201" }],
    ['output with no status line, exit 0', () => ({ status: 0, timedOut: false, stdout: conversion(), stderr: '' }), {},
      { outcome: 'unconfirmed', message: "the conversion request ended with curl's exit 0 and no HTTP status" }],
    ['output with no status line, exit 56', () => ({ status: 56, timedOut: false, stdout: '{"id":', stderr: '' }), {},
      { outcome: 'unconfirmed', message: "the conversion request ended with curl's exit 56 and no HTTP status" }],
  ];
  for (const [row, answer, timing, expected] of rows) {
    const { side } = sideOf(answer, timing);
    assert.deepEqual(opened(await side.create('Ab-9_z', HOUR)), expected, row);
  }
});

// Breaks caught: a command that never started read as an answer, or passed on as the adapter's failure.
test('the side reads curl not on the host as a request never sent', async () => {
  const absent = Object.assign(new Error('the process adapter did not start curl: spawn curl ENOENT'), { code: NOT_STARTED });
  const { side } = sideOf(() => { throw absent; });
  const answer = await side.create('Ab-9_z', HOUR);
  assert.deepEqual(opened(answer), { outcome: 'unsent', message: 'the conversion request was never sent, as curl did not start' });
  assert.equal(answer.failure.cause, absent);
});

// Breaks caught: a kind mapped to the other's term, or a kind outside GitHub's two mapped to either.
test("read.mjs exports the one mapping of GitHub's owner kinds to readVisibility's", () => {
  assert.equal(ownerKind('User'), 'user');
  assert.equal(ownerKind('Organization'), 'organization');
  for (const other of ['Bot', 'user', 'organization', 'Enterprise', '', 'constructor', '__proto__', undefined, null, 7]) assert.equal(ownerKind(other), undefined, String(other));
});

// Breaks caught: a key handed on where it does not load or the answer lacks a field, a field read
// from an answer cut short, an owner of a third kind taken as one, or a 3xx or 5xx read as a refusal.
test('the side hands the verb what Table K gives for each state of the request that creates the App', async () => {
  const created = "the conversion request ended with curl's exit 0 and HTTP status 201";
  const read = { id: 6220611, slug: 'rigger-gate', owner: { login: 'acme', kind: 'user' } };
  const without = (field) => Object.fromEntries(Object.entries(read).filter(([name]) => name !== field));
  const states = [
    ['confirmed and holding the App', said(conversion(), 201), HOLDING],
    ['confirmed and holding an App an organization owns', said(conversion({ owner: { login: 'acme-co', type: 'Organization' } }), 201),
      { outcome: 'confirmed', app: { ...HOLDING.app, owner: { login: 'acme-co', kind: 'organization' } } }],
    ['confirmed and not whole', said(conversion(), 201, 18), { outcome: 'confirmed', app: {}, message: "the conversion request ended with curl's exit 18 and HTTP status 201" }],
    ['confirmed, whole, lacking the id', said(conversion({ id: undefined }), 201), { outcome: 'confirmed', app: without('id'), message: created }],
    ['confirmed, whole, with an id that is no positive integer', said(conversion({ id: '6220611' }), 201), { outcome: 'confirmed', app: without('id'), message: created }],
    ['confirmed, whole, lacking the slug', said(conversion({ slug: undefined }), 201), { outcome: 'confirmed', app: without('slug'), message: created }],
    ['confirmed, whole, lacking the owner', said(conversion({ owner: undefined }), 201), { outcome: 'confirmed', app: without('owner'), message: created }],
    ['confirmed, whole, with an owner of another kind', said(conversion({ owner: { login: 'acme', type: 'Bot' } }), 201), { outcome: 'confirmed', app: without('owner'), message: created }],
    ['confirmed, whole, with an owner lacking a login', said(conversion({ owner: { type: 'User' } }), 201), { outcome: 'confirmed', app: without('owner'), message: created }],
    ['confirmed, whole, lacking the key', said(conversion({ pem: undefined }), 201), { outcome: 'confirmed', app: read, message: created }],
    ['confirmed, whole, with a body that is not JSON', said('<html>', 201), { outcome: 'confirmed', app: {}, message: created }],
    ['confirmed with a key that does not load', said(conversion({ pem: '-----BEGIN RSA PRIVATE KEY-----\nbm90IGEga2V5\n-----END RSA PRIVATE KEY-----\n' }), 201),
      { outcome: 'confirmed', app: read, message: created }],
    ['refused', said('{"message":"Not Found"}', 404), { outcome: 'refused', status: 404, reason: 'Not Found', message: "the conversion request ended with curl's exit 0 and HTTP status 404" }],
    ['unconfirmed with a 3xx', said('', 307), { outcome: 'unconfirmed', status: 307, message: "the conversion request ended with curl's exit 0 and HTTP status 307" }],
    ['unconfirmed with a 5xx', said('{"message":"Server Error"}', 502), { outcome: 'unconfirmed', status: 502, message: "the conversion request ended with curl's exit 0 and HTTP status 502" }],
    ['unconfirmed with no answer', said('', '000', 28), { outcome: 'unconfirmed', message: "the conversion request ended with curl's exit 28 and no HTTP status" }],
    ['never sent', () => { throw Object.assign(new Error('the process adapter did not start curl: spawn curl ENOENT'), { code: NOT_STARTED }); },
      { outcome: 'unsent', message: 'the conversion request was never sent, as curl did not start' }],
  ];
  for (const [state, answer, expected] of states) {
    const { side } = sideOf(answer);
    assert.deepEqual(opened(await side.create('Ab-9_z', HOUR)), expected, state);
  }
});

// Breaks caught: GitHub's own text handed on, or a reason recognised that is not exactly one the side holds.
test("the side hands on a refusal's reason as Table F gives", async () => {
  const withheld = (status, exit = 0) => ({ outcome: 'refused', status, withheld: true, message: `the conversion request ended with curl's exit ${exit} and HTTP status ${status}` });
  const rows = [
    ['whole, its message exactly Not Found', said('{"message":"Not Found","documentation_url":"https://docs.github.com/rest"}', 404),
      { outcome: 'refused', status: 404, reason: 'Not Found', message: "the conversion request ended with curl's exit 0 and HTTP status 404" }],
    ['whole, its message beginning with Not Found', said('{"message":"Not Found: client-secret-value-4567"}', 404), withheld(404)],
    ['whole, its message Not Found in another case', said('{"message":"not found"}', 404), withheld(404)],
    ['whole, its message any other text', said('{"message":"Validation Failed"}', 422), withheld(422)],
    ['whole, with no message', said('{"errors":[]}', 422), withheld(422)],
    ['whole, with a message that is not text', said('{"message":["Not Found"]}', 404), withheld(404)],
    ['whole, with a body that is not JSON', said('Not Found', 404), withheld(404)],
    ['not whole', said('{"message":"Not Found"}', 404, 18), withheld(404, 18)],
  ];
  for (const [row, answer, expected] of rows) {
    const { side } = sideOf(answer);
    assert.deepEqual(opened(await side.create('Ab-9_z', HOUR)), expected, row);
  }
});

/** The App a read is for, as the verb hands it: the id and key the creation answered, and the configured repository. */
const READ = { id: 6220611, key: KEY.text, owner: 'acme', name: 'widgets' };

// Breaks caught: an answer that is not whole, a redirect, or a 200 naming another App or none read
// as installed; a 404 read as a refusal; or a refusal or no answer read as no installation.
test('the side hands the verb installed, none or refused for each row of Table I', async () => {
  const refused = (exit, answered) => ({ outcome: 'refused', message: `the installation request ended with curl's exit ${exit} and ${answered}` });
  const rows = [
    ['a whole 200 whose app_id is the App', said('{"id":77,"app_id":6220611}', 200), {}, { outcome: 'installed' }],
    ['a whole 404', said('{"message":"Not Found"}', 404), {}, { outcome: 'none' }],
    ['a 404 not whole', said('{"mess', 404, 18), {}, { outcome: 'none' }],
    ['a whole 401', said('{"message":"Bad credentials"}', 401), {}, refused(0, 'HTTP status 401')],
    ['a 403 not whole', said('{"mess', 403, 18), {}, refused(18, 'HTTP status 403')],
    ['a whole 503', said('', 503), {}, refused(0, 'HTTP status 503')],
    ['a 500 not whole', said('{', 500, 18), {}, refused(18, 'HTTP status 500')],
    ['no answer, status 000', said('', '000', 7), {}, refused(7, 'no HTTP status')],
    ['no answer, output with no status line', () => ({ status: 0, timedOut: false, stdout: '{"app_id":6220611}', stderr: '' }), {}, refused(0, 'no HTTP status')],
    ['no answer by its deadline', said('{"id":77,"app_id":6220611}', 200), { took: 60_000 }, refused(0, 'no answer by its deadline')],
    ['a redirect', said('', 302), {}, { outcome: 'none' }],
    ['a 200 not whole', said('{"id":77,"app_id":6220611}', 200, 18), {}, { outcome: 'none' }],
    ['a whole 200 naming another App', said('{"id":77,"app_id":6220612}', 200), {}, { outcome: 'none' }],
    ['a whole 200 naming the App as text', said('{"id":77,"app_id":"6220611"}', 200), {}, { outcome: 'none' }],
    ['a whole 200 with no app_id', said('{"id":77}', 200), {}, { outcome: 'none' }],
    ['a 200 whose body is not JSON', said('6220611', 200), {}, { outcome: 'none' }],
  ];
  for (const [row, answer, timing, expected] of rows) {
    const { side } = sideOf(answer, timing);
    assert.deepEqual(opened(await side.installed(READ, HOUR)), expected, row);
  }
});

/** The token a recorded read carried, from its configuration on standard input. */
const carried = ({ input }) => /^header = "Authorization: Bearer ([^"]+)"$/m.exec(input)[1];

/** The parts of a signed token, its header and claims decoded, and whether its signature verifies with `key`. */
function decoded(token, key) {
  const [header, claims, signature] = token.split('.');
  const json = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  return { header: json(header), claims: json(claims), verifies: verify('sha256', Buffer.from(`${header}.${claims}`), createPublicKey(key), Buffer.from(signature, 'base64url')) };
}

// Breaks caught: a token signed with another key or another algorithm, naming another issuer, issued
// at the moment of signing, or expiring at any time but 540 seconds after it.
test("the signed token verifies with the App's key, names the App id as its issuer, and is issued 60 seconds before signing and expires 540 after", async () => {
  const signing = 1_766_000_000_000;
  const { side, sent } = sideOf(said('{"app_id":6220611}', 200), { start: signing });
  await side.installed(READ, signing + 3_600_000);
  const { header, claims, verifies } = decoded(carried(sent[0]), KEY.text);
  assert.equal(verifies, true);
  assert.equal(decoded(carried(sent[0]), keyFile().text).verifies, false, 'the token verifies with a key not the App\'s');
  assert.deepEqual(header, { alg: 'RS256', typ: 'JWT' });
  assert.deepEqual(claims, { iat: 1_766_000_000 - 60, exp: 1_766_000_000 + 540, iss: 6220611 });
});

// Breaks caught: one token kept and sent again for a later read.
test('the side signs a new token for each read', async () => {
  const { side, sent, clock } = sideOf(said('{"app_id":6220611}', 200), { start: 1_766_000_000_000 });
  await side.installed(READ, HOUR * 1_000_000);
  clock.at += 10_000;
  await side.installed(READ, HOUR * 1_000_000);
  const [first, second] = sent.map((request) => decoded(carried(request), KEY.text));
  assert.deepEqual([first.claims.iat, second.claims.iat], [1_766_000_000 - 60, 1_766_000_011 - 60]);
  assert.ok(first.verifies && second.verifies);
});

// Breaks caught: a deadline later than 60 seconds after the call's start, or later than the hour's end.
test("a call's deadline falls 60 seconds after its start, or at the end of the verb's hour where that is sooner", async () => {
  const start = 1_000_000;
  const cases = [
    ['the hour ending long after', start + 3_600_000, 60_000],
    ['the hour ending 25 seconds after the start', start + 25_000, 25_000],
    ['the hour ending 60 seconds after the start', start + 60_000, 60_000],
  ];
  for (const [named, until, deadline] of cases) {
    for (const [took, answered] of [[deadline - 1, true], [deadline, false]]) {
      const { side } = sideOf(said('{"message":"Not Found"}', 404), { start, took });
      const answer = await side.create('Ab-9_z', until);
      assert.equal(answer.outcome === 'refused', answered, `${named}: a result handed back ${took} ms after the start`);
    }
  }
});

// Breaks caught: L0 given a timeout other than the time left to the call's deadline.
test("the side passes L0 the time left to the call's deadline as the call's timeout", async () => {
  const start = 1_000_000;
  for (const [until, timeout] of [[start + 3_600_000, 60_000], [start + 25_000, 25_000], [start + 1, 1]]) {
    const { side, sent } = sideOf(said('{"app_id":6220611}', 200), { start, took: 0 });
    await side.create('Ab-9_z', until);
    await side.installed(READ, until);
    assert.deepEqual(sent.map((request) => request.timeout), [timeout, timeout], `the hour ending ${until - start} ms after the start`);
  }
});

// Breaks caught: the side reading L0's timedOut, which stays false where the command exits on its own, in place of its own deadline.
test('a call whose command exits on its own after its deadline, with timedOut false and a status, is read as no answer', async () => {
  const { side } = sideOf(said(conversion(), 201), { took: 61_000 });
  assert.deepEqual(opened(await side.create('Ab-9_z', HOUR)), { outcome: 'unconfirmed', message: "the conversion request ended with curl's exit 0 and no answer by its deadline" });
  const late = sideOf(said('{"id":77,"app_id":6220611}', 200), { took: 61_000 });
  assert.equal((await late.side.installed(READ, HOUR)).outcome, 'refused');
});

/**
 * The failure `throughL0` rejects with where the sink refuses a call's `call.end`
 * (`src/substrate/forge/runners.mjs`; `ARCHITECTURE.md`, "L0's call events"): code `EVENT_REFUSED`,
 * the process adapter's raw result, its output as bytes, and the unrecorded event.
 */
function refusedEnd({ status: exit, stdout }) {
  const unrecorded = [{ event: 'call.end', system: 'forge', side: 'app', ms: 3, outcome: exit === 0 ? 'ok' : 'failed', cause: new Error('fixture: append refused') }];
  return Object.assign(new Error('the sink refused L0\'s call.end {"system":"forge","side":"app"}, so it went unrecorded: fixture: append refused'), {
    code: EVENT_REFUSED, result: { exit, timedOut: false, stdout: Buffer.from(stdout), stderr: Buffer.from('') }, unrecorded,
  });
}

// Breaks caught: a refused call.end turning the call's answer into a failure, or that failure, which
// carries the call's result and so the App's secrets, handed on.
test("where the sink refuses a call's call.end, the side hands the verb the same answer with the unrecorded event beside it", async () => {
  const requests = [
    ['create', (side) => side.create('Ab-9_z', HOUR), said(conversion(), 201)],
    ['create, refused', (side) => side.create('Ab-9_z', HOUR), said('{"message":"Not Found"}', 404)],
    ['create, cut short', (side) => side.create('Ab-9_z', HOUR), said(conversion(), 201, 18)],
    ['installed', (side) => side.installed(READ, HOUR), said('{"app_id":6220611}', 200)],
    ['installed, refused', (side) => side.installed(READ, HOUR), said('{"message":"Bad credentials"}', 401)],
  ];
  for (const [named, ask, answer] of requests) {
    const accepted = await ask(sideOf(answer).side);
    let refusal;
    const refused = await ask(sideOf((...args) => { refusal = refusedEnd(answer(...args)); throw refusal; }).side);
    const { unrecorded, ...rest } = refused;
    assert.deepEqual(opened(rest), opened(accepted), named);
    assert.equal(unrecorded, refusal.unrecorded, named);
    assert.ok(!Object.values(refused).includes(refusal), `${named}: the side handed on the failure carrying the call's result`);
    assert.ok(refused.failure === undefined || refused.failure.cause === undefined, `${named}: the side's own failure carries another`);
  }
});

// Breaks caught: the webhook secret or the client secret handed on beside the App.
test('the side hands on neither the webhook secret nor the client secret from a confirmed answer', async () => {
  const { side } = sideOf(said(conversion(), 201));
  const answer = await side.create('Ab-9_z', HOUR);
  assert.deepEqual(answer, HOLDING);
  const handed = JSON.stringify(answer);
  for (const secret of ['webhook-secret-value-0123', 'client-secret-value-4567', 'Iv23liClientId']) assert.ok(!handed.includes(secret), secret);
});

// Breaks caught: a failure quoting any part of GitHub's answer, curl's output, or the request's code or token.
test("each failure the side builds holds only the kind of request, curl's exit and GitHub's status, for answers holding each of the App's secrets", async () => {
  const secrets = ['webhook-secret-value-0123', 'client-secret-value-4567', ...KEY.lines, 'Ab-9_z'];
  const body = conversion({ message: `Not Found ${secrets.join(' ')}` });
  const answers = [[body, 201, 18], [body, 404], [body, 422], [body, 302], [body, 502], [body, '000', 7], [conversion({ pem: 'not a key' }), 201], [conversion({ id: undefined }), 201]];
  for (const [text, status, exit = 0] of answers) {
    for (const ask of [(side) => side.create('Ab-9_z', HOUR), (side) => side.installed(READ, HOUR)]) {
      const answer = await ask(sideOf(said(text, status, exit)).side);
      if (!answer.failure) continue;
      assert.match(answer.failure.message, new RegExp(`^the (conversion|installation) request ended with curl's exit ${exit} and (HTTP status ${status}|no HTTP status)$`));
      const told = `${answer.failure.message}${answer.failure.stack}${JSON.stringify(answer)}`;
      assert.deepEqual(secrets.filter((secret) => told.includes(secret)), [], `${status}, exit ${exit}`);
    }
  }
});

// Breaks caught: a permission, event, webhook or visibility other than R-GATE-40 to R-GATE-42 give,
// a field the list does not name, or the receiver's address or the repository's page misplaced.
test('the manifest holds each field "What the browser asks GitHub for" lists, with its values, and no other', () => {
  const given = { page: 'https://github.com/acme/widgets', receiver: 'http://127.0.0.1:47641/confirmed', name: 'rigger gate for acme/widgets' };
  const held = manifest(given);
  assert.deepEqual(held, {
    name: 'rigger gate for acme/widgets', url: 'https://github.com/acme/widgets',
    default_permissions: { statuses: 'write', metadata: 'read' }, public: false,
    hook_attributes: { url: held.hook_attributes.url, active: false }, redirect_url: 'http://127.0.0.1:47641/confirmed',
  });
  assert.equal(new URL(held.hook_attributes.url).hostname.split('.').at(-1), 'invalid');
});

// Breaks caught: an organization's page composed as a user's, or either composed from the wrong owner or slug.
test('the side composes each page of Table U, for a user and for an organization, as "The pages the run names" gives it', () => {
  const user = { login: 'acme', kind: 'user' };
  const organization = { login: 'acme-co', kind: 'organization' };
  assert.equal(pages.form(user), 'https://github.com/settings/apps/new');
  assert.equal(pages.form(organization), 'https://github.com/organizations/acme-co/settings/apps/new');
  assert.equal(pages.install('rigger-gate'), 'https://github.com/apps/rigger-gate/installations/new');
  assert.equal(pages.remove('rigger-gate', user), 'https://github.com/settings/apps/rigger-gate/advanced');
  assert.equal(pages.remove('rigger-gate', organization), 'https://github.com/organizations/acme-co/settings/apps/rigger-gate/advanced');
  assert.equal(pages.list(user), 'https://github.com/settings/apps');
  assert.equal(pages.list(organization), 'https://github.com/organizations/acme-co/settings/apps');
});

/** The repository's root, which every path below is relative to. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Every module under `directory`, relative to the root. */
const modulesUnder = (directory) => readdirSync(join(ROOT, directory), { recursive: true }).filter((name) => name.endsWith('.mjs')).map((name) => join(directory, name));

/** The modules `file` names in an import, a re-export or an import() of a fixed specifier, each relative to the root. */
function named(file) {
  const found = [];
  const add = (node) => { if (typeof node.source?.value === 'string' && node.source.value.startsWith('.')) found.push(relative(ROOT, resolve(ROOT, dirname(file), node.source.value))); };
  const walk = (node) => {
    if (node === null || typeof node !== 'object') return;
    if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type)) add(node);
    for (const value of Object.values(node)) walk(value);
  };
  walk(parse(readFileSync(join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }));
  return found;
}

// Breaks caught: a layer or a side outside the CLI reaching the App side, whose two requests only the verb sends.
test('no module under src/ outside src/cli/ imports src/substrate/forge/app.mjs', () => {
  const importers = modulesUnder('src').filter((file) => !file.startsWith('src/cli/') && named(file).includes('src/substrate/forge/app.mjs'));
  assert.deepEqual(importers, []);
  assert.ok(named('src/substrate/forge/settings-write.mjs').includes('src/substrate/forge/runners.mjs'), 'the scan finds a module\'s imports');
});
