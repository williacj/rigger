// ABOUTME: Tests L0's App side and its runner: what the runner admits and refuses, how a curl call's
// result is read, the request that creates the gate App, the read of its installation, the token,
// each call's deadline, the manifest and the pages the run names.

import './gh-guard.mjs';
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

/**
 * What a configuration on standard input sets, as `curl` reads it (curl(1), "-K, --config"): each
 * option, with or without its dashes, apart from its value by `=`, `:` or white space, its value
 * unquoted, or `true` where it has none. Each option holds its values in sorted order, as no option
 * the runner sets depends on where its line falls. A write-out naming `%{response_code}` names the
 * status `%{http_code}` does, its former name (curl(1), "-w, --write-out").
 */
function meaning(input) {
  const options = {};
  for (const line of input.split('\n').map((each) => each.trim()).filter((each) => each !== '' && !each.startsWith('#'))) {
    const [, name, value] = /^(?:--)?([A-Za-z][\w-]*)(?:\s*[=:]\s*|\s+|$)(.*)$/.exec(line) ?? assert.fail(`a line curl cannot read: ${line}`);
    const read = value === '' ? true : value.startsWith('"') ? JSON.parse(value) : value;
    (options[name] ??= []).push(name === 'write-out' ? read.replaceAll('%{response_code}', '%{http_code}') : read);
  }
  for (const values of Object.values(options)) values.sort();
  return options;
}

/** What the runner's configuration sets for a request to `url` by `method` with `headers`: no body, no file, no redirect followed. */
const configured = (url, method, ...headers) => ({
  url: [url], request: [method], header: ['Accept: application/vnd.github+json', ...headers].sort(), silent: [true], 'write-out': ['\n%{http_code}'],
});

/** What it sets for an installation read, whose name may be a dot segment: the path sent as it is, as admitted. */
const read = (url, ...headers) => ({ ...configured(url, 'GET', ...headers), 'path-as-is': [true] });

/** The meaning of a conversion's configuration, which sends its path the same with or without `path-as-is`, as its code holds no dot. */
const asConverted = ({ 'path-as-is': kept, ...rest }) => rest;

/** A token of the form a signed one takes: three base64url parts joined by dots. */
const TOKEN = 'eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOjF9.c2lnbmVk-_x';

// Breaks caught: a request sent as more than one command, with any argument but `-q --config -`,
// or with its address, method or headers anywhere but standard input.
test('the App runner sends each request Table Q admits once, as curl -q --config - with its configuration on standard input', async () => {
  const admitted = [
    ['conversion', { code: 'Ab-9_z' }, configured('https://api.github.com/app-manifests/Ab-9_z/conversions', 'POST')],
    ['installation', { owner: 'acme-co', name: 'wid.get_s-1', token: TOKEN }, read('https://api.github.com/repos/acme-co/wid.get_s-1/installation', `Authorization: Bearer ${TOKEN}`)],
    ['installation', { owner: 'acme-co', name: '..', token: TOKEN }, read('https://api.github.com/repos/acme-co/../installation', `Authorization: Bearer ${TOKEN}`)],
  ];
  for (const [kind, values, input] of admitted) {
    const send = recording();
    await appRunner(kind, values, { send });
    const sense = kind === 'conversion' ? (request) => asConverted(meaning(request.input)) : (request) => meaning(request.input);
    assert.deepEqual(send.sent.map((request) => ({ ...request, input: sense(request) })),
      [{ command: 'curl', args: ['-q', '--config', '-'], input, side: 'app', timeout: 60_000 }], kind);
  }
});

// Breaks caught: a value holding a character that could end a quoted value, or none at all, sent; a
// value the request's kind does not take sent, or its token added as a header; or a refusal naming
// one of the request's values or not its kind.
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
    ['conversion', { code: 'abc', token: TOKEN }],
    ['conversion', { code: 'abc', token: 'two words' }],
    ['conversion', { code: 'abc', owner: 'acme' }],
    ['installation', { owner: 'acme', name: 'widgets', token: TOKEN, code: 'abc' }],
  ];
  for (const [kind, values] of refused) {
    const send = recording();
    await assert.rejects(appRunner(kind, values, { send }), (error) => {
      assert.ok(error.message.includes(kind), `${JSON.stringify(values)}: the refusal names no kind`);
      for (const value of Object.values(values)) if (typeof value === 'string' && value !== '') assert.ok(!error.message.includes(value), `the refusal names ${JSON.stringify(value)}`);
      return true;
    });
    assert.deepEqual(send.sent, [], JSON.stringify(values));
  }
});

// Breaks caught: the runner sending any request but boundary rule 2's two, or refusing one without
// naming its kind, or naming its values.
// proves R-SAFE-11
test('the App runner refuses any other kind of request before anything starts, naming its kind', async () => {
  for (const kind of ['deletion', 'conversions', 'GET', '', '__proto__', 'toString']) {
    const send = recording();
    await assert.rejects(appRunner(kind, { code: 'Code-Never-Issued' }, { send }), (error) => {
      assert.ok(error.message.includes(kind) && !error.message.includes('Code-Never-Issued'), `${kind}: ${error.message}`);
      return true;
    });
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

/**
 * The process adapter's failure for `curl` not on the host, in the shape its spawn gives it
 * (`src/substrate/process.mjs`, `spawnFailure`): code `NOT_STARTED` and the start cause naming the missing command.
 */
const missingCurl = () => Object.assign(new Error('the process adapter did not start curl: spawn curl ENOENT'),
  { code: NOT_STARTED, startCause: { kind: 'command-missing', command: 'curl' } });

/** The App's key, made for the test. */
const KEY = keyFile();

/** What the side hands the verb for a confirmed answer holding the App. */
const HOLDING = { outcome: 'confirmed', app: { id: 6220611, slug: 'rigger-gate', owner: { login: 'acme', kind: 'user' }, key: KEY.text } };

/**
 * What a failure tells, whatever its wording: the kinds of request its message names, the number it
 * gives as curl's exit, the first after `exit`, and as the HTTP status, the first after `status` or
 * `HTTP`, and each property it carries beyond its message and stack.
 */
function told(failure) {
  assert.ok(failure instanceof Error);
  const after = (role) => { const found = new RegExp(`\\b(?:${role})\\D*?(\\d+)`).exec(failure.message); return found ? Number(found[1]) : undefined; };
  return {
    kind: ['conversion', 'installation'].filter((kind) => failure.message.includes(kind)),
    exit: after('exit'),
    status: after('status|HTTP'),
    kept: Reflect.ownKeys(failure).filter((key) => key !== 'message' && key !== 'stack').map(String),
  };
}

/** `answer` with its failure in place of what that failure tells. */
function opened(answer) {
  const { failure, ...rest } = answer;
  return { ...rest, ...(failure !== undefined && { failure: told(failure) }) };
}

/** A failure of a `kind` request telling curl's `exit` and any HTTP `status`, and carrying nothing more. */
const failing = (kind, exit, status) => ({ failure: { kind: [kind], exit, status, kept: [] } });

/** A failure of the conversion never sent, carrying the process adapter's failure as its cause and nothing more. */
const unsent = { failure: { kind: ['conversion'], exit: undefined, status: undefined, kept: ['cause'] } };

/** A getter of an intrinsic prototype, read once here, before any test could replace it. */
const intrinsic = (prototype, name) => Object.getOwnPropertyDescriptor(prototype, name).get;
const TYPED = Object.getPrototypeOf(Uint8Array).prototype;
/** Each byte carrier's kind, with the intrinsic getters whose brand check confirms it and give its range. */
const CARRIERS = [
  { kind: 'buffer', length: intrinsic(ArrayBuffer.prototype, 'byteLength') },
  { kind: 'buffer', length: intrinsic(SharedArrayBuffer.prototype, 'byteLength') },
  { kind: 'typed', length: intrinsic(TYPED, 'byteLength'), buffer: intrinsic(TYPED, 'buffer'), offset: intrinsic(TYPED, 'byteOffset') },
  { kind: 'view', length: intrinsic(DataView.prototype, 'byteLength'), buffer: intrinsic(DataView.prototype, 'buffer'), offset: intrinsic(DataView.prototype, 'byteOffset') },
];

/**
 * What `value` is as a byte carrier, or nothing: its kind and its bytes as text. A carrier's kind is the one whose intrinsic byteLength getter takes it without a throw,
 * never what `instanceof`, its prototype or an own property says; its bytes are the range the intrinsic
 * buffer, byteOffset and byteLength getters give, and none where that length is 0, as it is for a
 * detached buffer and a view over one.
 */
function carrier(value) {
  for (const { kind, length, buffer, offset } of CARRIERS) {
    let size;
    try {
      size = length.call(value);
    } catch {
      continue;
    }
    const bytes = size === 0 ? new Uint8Array() : kind === 'buffer' ? new Uint8Array(value, 0, size) : new Uint8Array(buffer.call(value), offset.call(value), size);
    return { kind, text: Buffer.from(bytes).toString('utf8') };
  }
  return undefined;
}

/**
 * Every value `value` holds, itself included: each own property of each object it reaches, whatever
 * its kind, functions and byte carriers among them, enumerable or not, its key as text beside its value;
 * an error's cause among them; and each byte carrier's bytes as text, as `carrier` reads them, beside
 * its own keys and values: a typed array's index keys are read as keys and its elements as numbers, and
 * a DataView's digit keys as keys. An error's stack, which V8 keeps behind
 * an accessor, is read through it, and is left out unless `stacks`, as it differs between two calls that
 * build the same failure. `skip` names paths of own keys from `value`, each leaving out the key and value
 * at its end on that path alone: the same object reached by any other path is read whole, as an object
 * read with a key left out is never taken as already read. Out of scope: prototypes, and what is
 * reachable only through a Map's or Set's entries, a WeakMap or WeakSet, a Promise, a Proxy's target or a
 * closure.
 */
function reachable(value, { stacks = false, skip = [] } = {}, seen = new Set(), path = []) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return [value];
  if (seen.has(value)) return [];
  const skipped = (key) => skip.some((each) => each.length === path.length + 1 && each.every((name, at) => name === (at < path.length ? path[at] : key)));
  const keys = Reflect.ownKeys(value).filter((key) => stacks || key !== 'stack');
  if (!keys.some(skipped)) seen.add(value);
  const carried = carrier(value);
  return [value, ...(carried ? [carried.text] : []), ...keys.filter((key) => !skipped(key))
    .flatMap((key) => [typeof key === 'symbol' ? key.description : key, ...reachable(ownValue(value, key), { stacks, skip }, seen, [...path, key])])];
}

/** The value of `value`'s own property `key`: its value, or what its getter gives, as V8 gives an error's stack, or nothing where the getter throws. */
function ownValue(value, key) {
  const described = Object.getOwnPropertyDescriptor(value, key);
  if ('value' in described) return described.value;
  try {
    return value[key];
  } catch {
    return undefined;
  }
}

/** Each of `secrets` some text, number or bigint `value` holds anywhere, read as text, its stacks included and `skip`'s paths left out, contains. */
const holding = (value, secrets, skip = []) => {
  const texts = reachable(value, { stacks: true, skip }).filter((each) => ['string', 'number', 'bigint'].includes(typeof each)).map(String);
  return secrets.filter((secret) => texts.some((each) => each.includes(secret)));
};

// Breaks caught: a result read against L0's timeout or the status alone, a status 000 or a missing
// status line taken as an answer, or a cut-short answer read as whole.
test('the side reads each curl result as Table C gives for its controlled rows', async () => {
  const rows = [
    ['handed back at its deadline, exit 0 and a whole 201', said(conversion(), 201), { took: 60_000 },
      { outcome: 'unconfirmed', ...failing('conversion', 0) }],
    ['handed back after its deadline, exit 18 and a 404', said('{"message":"Not Found"}', 404, 18), { took: 70_000 },
      { outcome: 'unconfirmed', ...failing('conversion', 18) }],
    ['status 000, exit 7', said('', '000', 7), {},
      { outcome: 'unconfirmed', ...failing('conversion', 7) }],
    ['a whole 201', said(conversion(), 201), {}, HOLDING],
    ['a whole 302', said('', 302), {}, { outcome: 'unconfirmed', status: 302, ...failing('conversion', 0, 302) }],
    ['a whole 404', said('{"message":"Not Found"}', 404), {}, { outcome: 'refused', status: 404, reason: 'Not Found', ...failing('conversion', 0, 404) }],
    ['a 201 cut short, exit 18, its body as far as it came reading as the App', said(conversion(), 201, 18), {},
      { outcome: 'confirmed', app: {}, ...failing('conversion', 18, 201) }],
    ['output with no status line, exit 0', () => ({ status: 0, timedOut: false, stdout: conversion(), stderr: '' }), {},
      { outcome: 'unconfirmed', ...failing('conversion', 0) }],
    ['output with no status line, exit 56', () => ({ status: 56, timedOut: false, stdout: '{"id":', stderr: '' }), {},
      { outcome: 'unconfirmed', ...failing('conversion', 56) }],
  ];
  for (const [row, answer, timing, expected] of rows) {
    const { side } = sideOf(answer, timing);
    assert.deepEqual(opened(await side.create('Ab-9_z', HOUR)), expected, row);
  }
});

// Breaks caught: a command that never started read as an answer, or passed on as the adapter's failure.
test('the side reads curl not on the host as a request never sent', async () => {
  const absent = missingCurl();
  const { side } = sideOf(() => { throw absent; });
  const answer = await side.create('Ab-9_z', HOUR);
  assert.deepEqual(opened(answer), { outcome: 'unsent', ...unsent });
  assert.equal(answer.failure.cause, absent);
});

// Breaks caught: a kind mapped to the other's term, or a kind outside GitHub's two mapped to either.
test("read.mjs exports the one mapping of GitHub's owner kinds to readVisibility's", () => {
  assert.equal(ownerKind('User'), 'user');
  assert.equal(ownerKind('Organization'), 'organization');
  for (const other of ['Bot', 'user', 'organization', 'Enterprise', '', 'constructor', '__proto__', undefined, null, 7]) assert.equal(ownerKind(other), undefined, String(other));
});

// Breaks caught: a key handed on where it does not load or the answer lacks a field, a field read
// from an answer cut short, an owner of a third kind taken as one, a 3xx or 5xx read as a refusal, or
// the webhook secret, the client secret or the client id held anywhere in what the side hands on.
test('the side hands the verb what Table K gives for each state of the request that creates the App', async () => {
  const created = failing('conversion', 0, 201);
  const read = { id: 6220611, slug: 'rigger-gate', owner: { login: 'acme', kind: 'user' } };
  const without = (field) => Object.fromEntries(Object.entries(read).filter(([name]) => name !== field));
  const states = [
    ['confirmed and holding the App', said(conversion(), 201), HOLDING],
    ['confirmed and holding an App an organization owns', said(conversion({ owner: { login: 'acme-co', type: 'Organization' } }), 201),
      { outcome: 'confirmed', app: { ...HOLDING.app, owner: { login: 'acme-co', kind: 'organization' } } }],
    ['confirmed and not whole', said(conversion(), 201, 18), { outcome: 'confirmed', app: {}, ...failing('conversion', 18, 201) }],
    ['confirmed, whole, lacking the id', said(conversion({ id: undefined }), 201), { outcome: 'confirmed', app: without('id'), ...created }],
    ['confirmed, whole, with an id that is no positive integer', said(conversion({ id: '6220611' }), 201), { outcome: 'confirmed', app: without('id'), ...created }],
    ['confirmed, whole, lacking the slug', said(conversion({ slug: undefined }), 201), { outcome: 'confirmed', app: without('slug'), ...created }],
    ['confirmed, whole, lacking the owner', said(conversion({ owner: undefined }), 201), { outcome: 'confirmed', app: without('owner'), ...created }],
    ['confirmed, whole, with an owner of another kind', said(conversion({ owner: { login: 'acme', type: 'Bot' } }), 201), { outcome: 'confirmed', app: without('owner'), ...created }],
    ['confirmed, whole, with an owner lacking a login', said(conversion({ owner: { type: 'User' } }), 201), { outcome: 'confirmed', app: without('owner'), ...created }],
    ['confirmed, whole, lacking the key', said(conversion({ pem: undefined }), 201), { outcome: 'confirmed', app: read, ...created }],
    ['confirmed, whole, with a body that is not JSON', said('<html>', 201), { outcome: 'confirmed', app: {}, ...created }],
    ['confirmed with a key that does not load', said(conversion({ pem: '-----BEGIN RSA PRIVATE KEY-----\nbm90IGEga2V5\n-----END RSA PRIVATE KEY-----\n' }), 201),
      { outcome: 'confirmed', app: read, ...created }],
    ['refused', said('{"message":"Not Found"}', 404), { outcome: 'refused', status: 404, reason: 'Not Found', ...failing('conversion', 0, 404) }],
    ['unconfirmed with a 3xx', said('', 307), { outcome: 'unconfirmed', status: 307, ...failing('conversion', 0, 307) }],
    ['unconfirmed with a 5xx', said('{"message":"Server Error"}', 502), { outcome: 'unconfirmed', status: 502, ...failing('conversion', 0, 502) }],
    ['unconfirmed with no answer', said('', '000', 28), { outcome: 'unconfirmed', ...failing('conversion', 28) }],
    ['never sent', () => { throw missingCurl(); },
      { outcome: 'unsent', ...unsent }],
  ];
  for (const [state, answer, expected] of states) {
    const { side } = sideOf(answer);
    const handed = await side.create('Ab-9_z', HOUR);
    assert.deepEqual(opened(handed), expected, state);
    assert.deepEqual(holding(handed, ['webhook-secret-value-0123', 'client-secret-value-4567', 'Iv23liClientId']), [], state);
  }
});

// Breaks caught: GitHub's own text handed on, or a reason recognised that is not exactly one the side holds.
test("the side hands on a refusal's reason as Table F gives", async () => {
  const withheld = (status, exit = 0) => ({ outcome: 'refused', status, withheld: true, ...failing('conversion', exit, status) });
  const rows = [
    ['whole, its message exactly Not Found', said('{"message":"Not Found","documentation_url":"https://docs.github.com/rest"}', 404),
      { outcome: 'refused', status: 404, reason: 'Not Found', ...failing('conversion', 0, 404) }],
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
  const refused = (...numbers) => ({ outcome: 'refused', ...failing('installation', ...numbers) });
  const rows = [
    ['a whole 200 whose app_id is the App', said('{"id":77,"app_id":6220611}', 200), {}, { outcome: 'installed' }],
    ['a whole 404', said('{"message":"Not Found"}', 404), {}, { outcome: 'none' }],
    ['a 404 not whole', said('{"mess', 404, 18), {}, { outcome: 'none' }],
    ['a whole 401', said('{"message":"Bad credentials"}', 401), {}, refused(0, 401)],
    ['a 403 not whole', said('{"mess', 403, 18), {}, refused(18, 403)],
    ['a whole 503', said('', 503), {}, refused(0, 503)],
    ['a 500 not whole', said('{', 500, 18), {}, refused(18, 500)],
    ['no answer, status 000', said('', '000', 7), {}, refused(7)],
    ['no answer, output with no status line', () => ({ status: 0, timedOut: false, stdout: '{"app_id":6220611}', stderr: '' }), {}, refused(0)],
    ['no answer by its deadline', said('{"id":77,"app_id":6220611}', 200), { took: 60_000 }, refused(0)],
    ['a redirect', said('', 302), {}, { outcome: 'none' }],
    ['a 200 not whole', said('{"id":77,"app_id":6220611}', 200, 18), {}, { outcome: 'none' }],
    ['a whole 200 naming another App', said('{"id":77,"app_id":6220612}', 200), {}, { outcome: 'none' }],
    ['a whole 200 naming the App as text', said('{"id":77,"app_id":"6220611"}', 200), {}, { outcome: 'none' }],
    ['a whole 200 with no app_id', said('{"id":77}', 200), {}, { outcome: 'none' }],
    ['a whole 200 whose body is not JSON', said('{"id":77,"app_id":6220611', 200), {}, { outcome: 'none' }],
    ['a whole 200 whose body is an HTML page', said('<html>6220611</html>', 200), {}, { outcome: 'none' }],
  ];
  for (const [row, answer, timing, expected] of rows) {
    const { side } = sideOf(answer, timing);
    assert.deepEqual(opened(await side.installed(READ, HOUR)), expected, row);
  }
});

/** The token a recorded read carried, from its configuration on standard input. */
const carried = ({ input }) => meaning(input).header.find((header) => header.startsWith('Authorization: Bearer ')).slice('Authorization: Bearer '.length);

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
  assert.deepEqual(opened(await side.create('Ab-9_z', HOUR)), { outcome: 'unconfirmed', ...failing('conversion', 0) });
  const late = sideOf(said('{"id":77,"app_id":6220611}', 200), { took: 61_000 });
  assert.equal((await late.side.installed(READ, HOUR)).outcome, 'refused');
});

/** The error the sink throws where it refuses a call's `call.end`. */
const SINK = new Error('fixture: append refused');

/**
 * The failure `throughL0` rejects with where the sink refuses a call's `call.end`, in the shape
 * `src/substrate/forge/runners.mjs` gives it (`ARCHITECTURE.md`, "L0's call events"): code
 * `EVENT_REFUSED`; as its cause, the sink's error for a command that ran, or the process adapter's
 * `NOT_STARTED` failure for one that never started; the adapter's raw result, its output as bytes,
 * where the command ran; and the unrecorded event.
 */
function refusedEnd(answer) {
  let ran, never;
  try { ran = answer(); } catch (failure) { never = failure; }
  const fields = { system: 'forge', side: 'app', ms: 3, outcome: ran?.status === 0 ? 'ok' : 'failed' };
  const result = ran && { exit: ran.status, timedOut: false, stdout: Buffer.from(ran.stdout), stderr: Buffer.from(ran.stderr) };
  return Object.assign(new Error(`the sink refused L0's call.end ${JSON.stringify(fields)}, so it went unrecorded: ${SINK.message}`, { cause: never ?? SINK }), {
    code: EVENT_REFUSED, result, unrecorded: [{ event: 'call.end', ...fields, cause: SINK }],
  });
}

// Breaks caught: a refused call.end turning the call's answer into a failure, a refused record of a
// command that ran read as one never started, or one that never started read otherwise; the
// unrecorded event dropped, altered or emptied; or the refusal or the call's result held anywhere in
// what the side hands on, its raw output or a Table T string planted in it held in any text there,
// a stack, a cause or an own property's key included, or in any byte array, beyond the four Table K
// values the test names on a confirmed creation; or text the same answer recorded does not hold.
test("where the sink refuses a call's call.end, the side hands the verb the same answer with the unrecorded event beside it", async () => {
  const whole = planting();
  const pem = whole.secrets.filter((each) => KEY.text.includes(each));
  const app = [String(whole.app.id), whole.app.slug, whole.app.login, ...pem];
  const confirmed = (extra) => {
    const answer = { outcome: 'confirmed', app: { id: whole.app.id, slug: whole.app.slug, owner: { login: whole.app.login, kind: 'User' }, key: whole.app.key },
      unrecorded: [{ event: 'call.end', system: 'forge', side: 'app', ms: 3, outcome: 'ok', cause: SINK }] };
    extra(answer);
    return answer;
  };
  const hidden = (on, value) => Object.defineProperty(on, 'diagnostic', { value });
  const cases = [
    ['the App alone', confirmed(() => {}), []],
    ["the App's key on the unrecorded event, not enumerable", confirmed((answer) => hidden(answer.unrecorded[0], whole.app.key)), pem],
    ["the App's slug beside the App, not enumerable", confirmed((answer) => hidden(answer, whole.app.slug)), [whole.app.slug]],
    ["the App's id at the slug's field", confirmed((answer) => { answer.app.slug = String(whole.app.id); }), [String(whole.app.id)]],
    ['the App itself on the unrecorded event, not enumerable', confirmed((answer) => hidden(answer.unrecorded[0], answer.app)), ['a second path to the App: unrecorded.0.diagnostic', ...app]],
    ["the App's owner itself on the unrecorded event, not enumerable", confirmed((answer) => hidden(answer.unrecorded[0], answer.app.owner)), ['a second path to the owner: unrecorded.0.diagnostic', whole.app.login]],
    ['the App itself again beside the App, not enumerable', confirmed((answer) => hidden(answer, answer.app)), ['a second path to the App: diagnostic', ...app]],
    ['the answer itself on the unrecorded event, not enumerable', confirmed((answer) => hidden(answer.unrecorded[0], answer)), ['a second path to the answer: unrecorded.0.diagnostic']],
    ['the answer itself on the App, enumerable', confirmed((answer) => { answer.app.back = answer; }), ['a second path to the answer: app.back']],
    ["the App's owner itself on the App, enumerable", confirmed((answer) => { answer.app.also = answer.app.owner; }), ['a second path to the owner: app.also', whole.app.login]],
    ["the answer itself under its own key '', not enumerable", confirmed((answer) => Object.defineProperty(answer, '', { value: answer })), ['a second path to the answer: ""']],
    ['the answer itself under Symbol(), not enumerable', confirmed((answer) => Object.defineProperty(answer, Symbol(), { value: answer })), ['a second path to the answer: [Symbol()]']],
    ["the answer itself under Symbol(''), not enumerable", confirmed((answer) => Object.defineProperty(answer, Symbol(''), { value: answer })), ['a second path to the answer: [Symbol()]']],
    ["the App's owner itself under the answer's key 'app.owner', not enumerable", confirmed((answer) => Object.defineProperty(answer, 'app.owner', { value: answer.app.owner })),
      ['a second path to the owner: "app.owner"', whole.app.login]],
    ["the App's owner itself under the App's key Symbol('owner'), not enumerable", confirmed((answer) => Object.defineProperty(answer.app, Symbol('owner'), { value: answer.app.owner })),
      ['a second path to the owner: app.[Symbol(owner)]', whole.app.login]],
  ];
  for (const [named, answer, held] of cases) assert.deepEqual(beyondApp(answer, whole, true), held, `the exemption, for ${named}`);
  const read = planting({ app_id: READ.id });
  const requests = [
    ['create', (side) => side.create('Ab-9_z', HOUR), said(whole.body, 201), false, 'ok', 'confirmed', whole],
    ['create, refused', (side) => side.create('Ab-9_z', HOUR), said(whole.body, 404), true, 'ok', 'refused', whole],
    ['create, cut short', (side) => side.create('Ab-9_z', HOUR), said(whole.body, 201, 18), true, 'failed', 'confirmed', whole],
    ['installed', (side) => side.installed(READ, HOUR), said(read.body, 200), false, 'ok', 'installed', read],
    ['installed, refused', (side) => side.installed(READ, HOUR), said(whole.body, 401), true, 'ok', 'refused', whole],
    ['create, never started', (side) => side.create('Ab-9_z', HOUR), () => { throw missingCurl(); }, true, 'failed', 'unsent', whole],
  ];
  for (const [named, ask, answer, fails, outcome, handed, planted] of requests) {
    const accepted = await ask(sideOf(answer).side);
    let refusal;
    const refused = await ask(sideOf(() => { refusal = refusedEnd(answer); throw refusal; }).side);
    const { unrecorded, ...rest } = refused;
    assert.deepEqual(unrecorded, [{ event: 'call.end', system: 'forge', side: 'app', ms: 3, outcome, cause: new Error('fixture: append refused') }], `${named}: the unrecorded event`);
    assert.equal(refused.outcome, handed, `${named}: the outcome`);
    assert.equal(refused.failure !== undefined, fails, `${named}: a failure`);
    assert.deepEqual(opened(rest), opened(accepted), named);
    const kept = reachable(refused, { stacks: true });
    const raw = refusal.result && String(refusal.result.stdout);
    assert.deepEqual(kept.filter((each) => each === refusal || (each !== undefined && each === refusal.result) || carrier(each) !== undefined), [],
      `${named}: the side handed on the refusal, the call's result or bytes`);
    assert.deepEqual(raw ? kept.filter((each) => typeof each === 'string' && each.includes(raw)) : [], [], `${named}: a text holding the call's raw output`);
    assert.deepEqual(beyondApp(refused, planted, named === 'create'), [], `${named}: a planted string beyond the App handed on`);
    const recorded = new Set(reachable(accepted).filter((each) => typeof each === 'string'));
    assert.deepEqual(reachable(rest).filter((each) => typeof each === 'string' && !recorded.has(each)), [], `${named}: text the answer recorded does not hold`);
  }
});

/**
 * An answer's body planting Table T's strings, with `changes` made to its fields: the App's id, slug,
 * name, owner login and html_url, its client_id, client_secret, webhook_secret and pem, and a marker in
 * a field outside those. `strings` are the ones this body planted, each as text, its pem by each of its
 * lines; `secrets` are those no answer the side hands on holds at all; `app` holds the four values Table K
 * has the side hand the verb on a confirmed creation: the App's id, slug, owner login and key.
 */
function planting(changes = {}) {
  const marker = 'planted-marker-outside-t10';
  const fields = {
    id: 7340119, slug: 'planted-slug-t2', name: 'planted name t3', owner: { login: 'planted-login-t4', type: 'User' },
    html_url: 'https://github.com/apps/planted-url-t5', client_id: 'Iv23liPlantedT6', client_secret: 'planted-client-secret-t7',
    webhook_secret: 'planted-webhook-secret-t8', pem: KEY.text, ...changes,
  };
  const pem = fields.pem.split('\n').filter((line) => line !== '');
  const secrets = [fields.client_secret, fields.webhook_secret, ...pem, marker];
  return {
    body: conversion({ ...fields, description: marker, message: `Not Found ${marker}` }),
    strings: [fields.id, fields.slug, fields.name, fields.owner.login, fields.html_url, fields.client_id].filter((each) => each !== undefined).map(String).concat(secrets),
    secrets,
    app: { id: fields.id, slug: fields.slug, login: fields.owner.login, key: fields.pem },
  };
}

/** Whether `value` is an object or a function, which a reference can reach. */
const referable = (value) => value !== null && (typeof value === 'object' || typeof value === 'function');

/**
 * Each path from `answer`, through own properties, enumerable or not, at which `answer`, its App or the
 * App's owner is reached other than by its one path: the answer as the root, the App as `app` and the
 * owner as `app.owner`. A path is told from another key by key, each compared by identity, never by
 * its name. Each is named as "a second path to the answer", "the App" or "the owner", then its keys
 * joined by dots: a key of letters, digits, `_` and `$` as itself, any other string key quoted as JSON,
 * and a Symbol key as `[Symbol(description)]`. Other objects are read once each, so cycles among them end.
 */
function secondPaths(answer) {
  const app = Object.hasOwn(answer, 'app') ? ownValue(answer, 'app') : undefined;
  const owner = referable(app) && Object.hasOwn(app, 'owner') ? ownValue(app, 'owner') : undefined;
  const ones = new Map([[owner, ['the owner', ['app', 'owner']]], [app, ['the App', ['app']]], [answer, ['the answer', []]]].filter(([each]) => referable(each)));
  const same = (one, other) => one.length === other.length && one.every((key, at) => key === other[at]);
  const name = (key) => (typeof key === 'symbol' ? `[${String(key)}]` : /^[\w$]+$/.test(key) ? key : JSON.stringify(key));
  const found = [];
  const seen = new Set();
  const walk = (value, path) => {
    if (!referable(value)) return;
    if (ones.has(value) && !same(ones.get(value)[1], path)) {
      found.push(`a second path to ${ones.get(value)[0]}: ${path.map(name).join('.')}`);
      return;
    }
    if (seen.has(value)) return;
    seen.add(value);
    for (const key of Reflect.ownKeys(value)) walk(ownValue(value, key), [...path, key]);
  };
  walk(answer, []);
  return found;
}

/**
 * Each of `planted`'s strings `answer` holds beyond the App a confirmed creation hands the verb. Where
 * `confirmed`, each second path to the answer, the App or its owner comes first, as `secondPaths` names
 * it; and the exemption is the four Table K values, each only on its own path from `answer`, and only
 * where that path holds it: the id at `app.id`, the slug at `app.slug`, the owner's login at
 * `app.owner.login` and the key at `app.key`. Everything else, the unrecorded event and every property
 * that is not enumerable among it, is scanned with no exemption.
 */
function beyondApp(answer, planted, confirmed) {
  const at = (path) => path.reduce((object, name) => (referable(object) && Object.hasOwn(object, name) ? ownValue(object, name) : undefined), answer);
  const fields = [[['app', 'id'], planted.app.id], [['app', 'slug'], planted.app.slug], [['app', 'owner', 'login'], planted.app.login], [['app', 'key'], planted.app.key]];
  const skip = confirmed ? fields.filter(([path, held]) => at(path) === held).map(([path]) => path) : [];
  return [...(confirmed ? secondPaths(answer) : []), ...holding(answer, planted.strings, skip)];
}

// Breaks caught: a failure holding any of Table T's strings, or the request's code, in its message,
// its stack, its cause, or any own property's key or value at any depth, byte arrays included, for
// each answer the side builds a failure from, late and without a status line among them; a failure
// naming another kind, or giving curl's exit and GitHub's status swapped or either wrong; or no
// failure where the answer is not the App whole or the installation read.
test("each failure the side builds holds only the kind of request, curl's exit and GitHub's status, for answers holding each of the App's secrets", async () => {
  const carried = 'carried-secret-q4';
  const filled = (kind) => {
    const buffer = new kind(carried.length);
    new Uint8Array(buffer).set(Buffer.from(carried));
    return buffer;
  };
  const detached = () => {
    const buffer = filled(ArrayBuffer);
    buffer.transfer();
    return buffer;
  };
  const detachedView = () => {
    const view = new Uint8Array(filled(ArrayBuffer));
    view.buffer.transfer();
    return view;
  };
  const carriers = [
    ["a typed array's own key that is no index", Object.assign(new Uint8Array(2), { '01': carried })],
    ["a DataView's own digit key", Object.assign(new DataView(new ArrayBuffer(2)), { 5: carried })],
    ["an ArrayBuffer's bytes", { buf: filled(ArrayBuffer) }],
    ["a SharedArrayBuffer's bytes", { sab: filled(SharedArrayBuffer) }],
    ["a typed array's bytes behind an own byteLength of 0", Object.defineProperty(Uint8Array.from(Buffer.from(carried)), 'byteLength', { value: 0 })],
    ["a typed array's bytes behind an own empty buffer", Object.defineProperty(Uint8Array.from(Buffer.from(carried)), 'buffer', { value: new ArrayBuffer(0) })],
    ["a typed array's bytes with no prototype", Object.setPrototypeOf(Uint8Array.from(Buffer.from(carried)), null)],
    ["a DataView's bytes with no prototype", Object.setPrototypeOf(new DataView(filled(ArrayBuffer)), null)],
    ["an ArrayBuffer's bytes with no prototype", { buf: Object.setPrototypeOf(filled(ArrayBuffer), null) }],
    ["a SharedArrayBuffer's bytes with no prototype", { sab: Object.setPrototypeOf(filled(SharedArrayBuffer), null) }],
    ['a detached ArrayBuffer, read as no bytes, and its own key', Object.assign(detached(), { held: carried })],
    ['a typed array over a detached ArrayBuffer, read as no bytes, and its own key', Object.assign(detachedView(), { held: carried })],
    ["a Uint32Array's element, read as a number", new Uint32Array([7340119]), '7340119'],
    ["a BigInt64Array's element, read as a number", new BigInt64Array([7340119n]), '7340119'],
    ["a typed array's index key, read as a key", new Uint8Array(1235), '1234'],
  ];
  for (const [named, carrier, secret = carried] of carriers) assert.deepEqual(holding(carrier, [secret]), [secret], `the scan reads ${named}`);
  const whole = planting();
  const answers = [[whole, 201, 18, false], [whole, 404, 0, false], [whole, 422, 0, true], [whole, 302, 0, false], [whole, 502, 0, true], [whole, '000', 7, true],
    [planting({ pem: 'not a key' }), 201, 0, false], [planting({ id: undefined }), 201, 0, false],
    [whole, 'late', 0, true], [whole, 'no status line', 0, true]];
  for (const [planted, status, exit, readFails] of answers) {
    const answered = status === 'no status line' ? () => ({ status: exit, timedOut: false, stdout: planted.body, stderr: '' }) : said(planted.body, status === 'late' ? 201 : status, exit);
    const given = typeof status === 'number' ? status : undefined;
    for (const [kind, ask, fails] of [['conversion', (side) => side.create('Ab-9_z', HOUR), true], ['installation', (side) => side.installed(READ, HOUR), readFails]]) {
      const answer = await ask(sideOf(answered, { took: status === 'late' ? 60_000 : 1_000 }).side);
      assert.equal(answer.failure !== undefined, fails, `${kind}, ${status}, exit ${exit}: a failure`);
      if (!fails) continue;
      assert.deepEqual(told(answer.failure), failing(kind, exit, given).failure, `${kind}, ${status}, exit ${exit}`);
      assert.deepEqual(holding(answer.failure, [...planted.strings, 'Ab-9_z']), [], `${kind}, ${status}, exit ${exit}: the failure holds`);
      assert.deepEqual(holding(answer, planted.secrets), [], `${kind}, ${status}, exit ${exit}: the answer holds`);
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
