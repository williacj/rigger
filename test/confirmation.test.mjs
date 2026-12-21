// ABOUTME: Tests L0's receiver of the browser's confirmation over the real loopback: the page it
// serves, the requests it takes and refuses, the order two matching requests meet, and its life.

import { test } from 'node:test';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';

import { receiveConfirmation } from '../src/substrate/confirmation.mjs';

const MANIFEST = { name: 'rigger gate', url: 'https://github.com/owner/name', public: false, note: 'a "quoted" <tag> & more' };
const GITHUB = 'https://github.com/settings/apps/new';

/**
 * node:http arms its connection check, `setInterval(check, connectionsCheckingInterval)`, on every
 * listen (Node v26.13.0's `setupConnectionsTracking`). The deterministic tier refuses a delay above
 * zero (`D29` rule 3.5), so a receiver a test starts serves through the real `createServer` with that
 * one option at 0. The interval the receiver asks for is its own test's claim.
 */
const tierServe = (options, handler) => createServer({ ...options, connectionsCheckingInterval: 0 }, handler);

/** A receiver for one test, stopped when the test ends; refused confirmations' reasons gather in `reasons`. */
async function started(t, options = {}) {
  const reasons = [];
  const receiver = await receiveConfirmation({ form: () => ({ manifest: MANIFEST, address: GITHUB }), refused: (reason) => reasons.push(reason), serve: tierServe, ...options });
  if (receiver.stop) t.after(() => receiver.stop());
  return { receiver, reasons };
}

/**
 * One request from the test's own client, on a connection of its own: its status and body, or the
 * error its connection met. `host` false sends no `Host` header.
 */
function send(port, { method = 'GET', path = '/', host = `127.0.0.1:${port}` } = {}) {
  return new Promise((resolve) => {
    const headers = host === false ? {} : { host };
    const sent = request({ host: '127.0.0.1', port, method, path, headers, agent: false, setHost: false }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    sent.on('error', (error) => resolve({ error: error.code }));
    sent.end();
  });
}

/** The entity decoding HTML gives an attribute's value, for the five forms a page may write. */
const decoded = (text) => text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/**
 * A tag's attributes as HTML reads them: a name, then a value double-quoted, single-quoted, bare or
 * absent, names folded to lower case (the HTML standard's "Attributes" in its syntax section).
 */
function attributesOf(text) {
  const attributes = {};
  for (const [, name, double, single, bare] of text.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    attributes[name.toLowerCase()] ??= decoded(double ?? single ?? bare ?? '');
  }
  return attributes;
}

/**
 * The page's forms, each with the fields and buttons it owns, read in document order: a field or a
 * button between a form's start and end tags is that form's, and one outside every form is in `loose`.
 */
function formsOf(body) {
  const forms = [];
  const loose = { inputs: [], buttons: [] };
  let open;
  for (const [, end, tag, text] of body.matchAll(/<(\/?)(form|input|button)\b([^>]*)>/gi)) {
    const name = tag.toLowerCase();
    if (name === 'form') {
      if (end) open = undefined;
      else forms.push((open = { ...attributesOf(text), inputs: [], buttons: [] }));
    } else if (!end) (open ?? loose)[`${name}s`].push(attributesOf(text));
  }
  return { forms, loose };
}

/**
 * Whether a button submits the form that owns it, with that form's own method and action: the HTML
 * standard makes a button a submit button unless its type is button or reset, and its form, formaction,
 * formmethod, formenctype and disabled attributes would send elsewhere, otherwise or not at all.
 */
const submits = (button) => !['button', 'reset'].includes((button.type ?? 'submit').toLowerCase())
  && ['form', 'formaction', 'formmethod', 'formenctype', 'disabled'].every((name) => !(name in button));

const portOf = (address) => Number(new URL(address).port);

/** The two destinations "Creating the gate App" names: an owner's own account and an organization. */
const DESTINATIONS = [GITHUB, 'https://github.com/organizations/rigger-org/settings/apps/new'];

for (const address of DESTINATIONS) {
  test(`the page at / holds the manifest in a form whose one button submits it with the run's state to the address given: ${address}`, async (t) => {
    const { receiver } = await started(t, { form: () => ({ manifest: MANIFEST, address }) });
    const answer = await send(portOf(receiver.page));
    assert.equal(answer.status, 200);
    const { forms, loose } = formsOf(answer.body);
    assert.deepEqual([forms.length, loose.inputs.length, loose.buttons.length], [1, 0, 0], 'one form, and no field or button outside it');
    const [form] = forms;
    assert.equal((form.method ?? '').toLowerCase(), 'post', 'the form posts');
    assert.equal(form.enctype, undefined, 'the form sends its fields url-encoded, the way the manifest flow reads them');
    const action = new URL(form.action);
    assert.equal(`${action.origin}${action.pathname}`, address, 'the form posts to the address given');
    assert.deepEqual([...action.searchParams.keys()], ['state'], 'the state is the one parameter the address gains');
    assert.match(action.searchParams.get('state'), /^[0-9a-f]{64}$/);
    assert.deepEqual(form.inputs.map(({ type, name }) => ({ type, name })), [{ type: 'hidden', name: 'manifest' }]);
    assert.ok(!('disabled' in form.inputs[0]), 'a disabled field is not sent');
    assert.deepEqual(JSON.parse(form.inputs[0].value), MANIFEST, 'the form carries the manifest given, whole');
    assert.equal(form.buttons.length, 1, 'one button');
    assert.ok(submits(form.buttons[0]), `the button submits its form: ${JSON.stringify(form.buttons[0])}`);
  });
}

/** The run's state, as the page's form carries it to GitHub. */
async function stateOf(receiver) {
  const { forms } = formsOf((await send(portOf(receiver.page))).body);
  return new URL(forms[0].action).searchParams.get('state');
}

test('the run\'s state is the 32 bytes node:crypto draws for it, and two receivers draw two', async (t) => {
  const asked = [];
  // node:crypto's randomBytes(size) answers a Buffer of `size` bytes; these are fixed so the page can be read against them.
  const bytes = Buffer.from(Array.from({ length: 32 }, (_, index) => (index * 37 + 11) % 256));
  const { receiver } = await started(t, { draw: (size) => { asked.push(size); return bytes; } });
  assert.deepEqual(asked, [32], 'the receiver draws 32 bytes once');
  assert.equal(await stateOf(receiver), bytes.toString('hex'));
  const [first, second] = await Promise.all([started(t), started(t)]);
  const states = [await stateOf(first.receiver), await stateOf(second.receiver)];
  for (const state of states) assert.equal(Buffer.from(state, 'hex').length, 32);
  assert.notEqual(states[0], states[1], 'two receivers in one process draw two states');
});

test('on its default path the receiver\'s state is the hex of the 32 bytes node:crypto\'s randomBytes answered it', async (t) => {
  // Node's documentation of syncBuiltinESMExports: it carries a change to a built-in's exports
  // object into that built-in's named ES module exports, so the receiver's import of randomBytes
  // reaches this observer, which passes each call to node:crypto's own and keeps what it answered.
  const original = crypto.randomBytes;
  const drawn = [];
  crypto.randomBytes = (...args) => {
    const bytes = original(...args);
    drawn.push({ args, bytes: Buffer.from(bytes) });
    return bytes;
  };
  syncBuiltinESMExports();
  let receiver;
  try {
    ({ receiver } = await started(t));
  } finally {
    crypto.randomBytes = original;
    syncBuiltinESMExports();
  }
  assert.deepEqual(drawn.map(({ args }) => args), [[32]], 'the receiver asks node:crypto for 32 bytes once');
  assert.equal(await stateOf(receiver), drawn[0].bytes.toString('hex'), 'the state is the bytes node:crypto drew');
});

test('the confirmation address is the run\'s port\'s /confirmed on 127.0.0.1, handed to the verb and to the form', async (t) => {
  const handed = [];
  const { receiver } = await started(t, { form: (confirmation) => { handed.push(confirmation); return { manifest: MANIFEST, address: GITHUB }; } });
  const page = new URL(receiver.page);
  assert.deepEqual([page.protocol, page.hostname, page.pathname], ['http:', '127.0.0.1', '/']);
  assert.equal((await send(portOf(receiver.page))).status, 200, 'the page\'s port is the one the receiver answers on');
  assert.equal(receiver.confirmation, `http://127.0.0.1:${page.port}/confirmed`);
  assert.deepEqual(handed, [receiver.confirmation]);
});

/** Whether `promise` has settled by the time the turns already queued have run. */
async function settled(promise) {
  let done = false;
  promise.then(() => { done = true; }, () => { done = true; });
  await new Promise((resolve) => setImmediate(resolve));
  return done;
}

const CODE = 'a1-B2_c3';
const query = (pairs) => pairs.map(([name, value]) => `${name}=${value}`).join('&');

/**
 * Table H's rows, each a request the row's state describes. `S` stands for the run's state and `P`
 * for the run's port. A request meets the first row that matches it, so each sends values every
 * later row would admit.
 */
const TABLE_H = [
  ['Host absent', 'error', { host: false, path: `/confirmed?${query([['state', 'S'], ['code', CODE]])}` }],
  ['Host localhost at the run\'s port', 'error', { host: 'localhost:P', path: `/confirmed?${query([['state', 'S'], ['code', CODE]])}` }],
  ['Host 127.0.0.1 at another port', 'error', { host: '127.0.0.1:OTHER', path: `/confirmed?${query([['state', 'S'], ['code', CODE]])}` }],
  ['Host localhost at the run\'s port, for the page', 'error', { host: 'localhost:P', path: '/' }],
  ['an absolute-form target', 'error', { path: `http://127.0.0.1:P/confirmed?${query([['state', 'S'], ['code', CODE]])}` }],
  ['a path neither / nor /confirmed', 'error', { path: `/other?${query([['state', 'S'], ['code', CODE]])}` }],
  ['/confirmed/ with a trailing slash', 'error', { path: `/confirmed/?${query([['state', 'S'], ['code', CODE]])}` }],
  ['GET /', 'page', { path: '/' }],
  ['POST /', 'error', { method: 'POST', path: '/' }],
  ['HEAD /', 'error', { method: 'HEAD', path: '/' }],
  ['GET /confirmed with one state, the run\'s, and one code of the admitted characters', 'confirmation', { path: `/confirmed?${query([['state', 'S'], ['code', CODE]])}` }],
  ['POST /confirmed', 'refused', { method: 'POST', path: `/confirmed?${query([['state', 'S'], ['code', CODE]])}` }],
  ['HEAD /confirmed', 'refused', { method: 'HEAD', path: `/confirmed?${query([['state', 'S'], ['code', CODE]])}` }],
  ['no state', 'refused', { path: `/confirmed?${query([['code', CODE]])}` }],
  ['two states, the run\'s twice', 'refused', { path: `/confirmed?${query([['state', 'S'], ['state', 'S'], ['code', CODE]])}` }],
  ['two states, the run\'s first', 'refused', { path: `/confirmed?${query([['state', 'S'], ['state', 'f00d'], ['code', CODE]])}` }],
  ['one state, not the run\'s', 'refused', { path: `/confirmed?${query([['state', 'f00d'], ['code', CODE]])}` }],
  ['no code', 'refused', { path: `/confirmed?${query([['state', 'S']])}` }],
  ['a doubled ? before the state, so the key is ?state', 'refused', { path: `/confirmed??${query([['state', 'S'], ['code', CODE]])}` }],
  ['a doubled ? before the code, so the key is ?code', 'refused', { path: `/confirmed??${query([['code', CODE], ['state', 'S']])}` }],
  ['an empty code', 'refused', { path: `/confirmed?${query([['state', 'S'], ['code', '']])}` }],
  ['two codes', 'refused', { path: `/confirmed?${query([['state', 'S'], ['code', CODE], ['code', CODE]])}` }],
  ['a code holding a .', 'refused', { path: `/confirmed?${query([['state', 'S'], ['code', 'a1.b2']])}` }],
  ['a code holding an encoded space', 'refused', { path: `/confirmed?${query([['state', 'S'], ['code', 'a1%20b2']])}` }],
  ['a code holding a non-ASCII letter', 'refused', { path: `/confirmed?${query([['state', 'S'], ['code', 'a1%C3%A9']])}` }],
];

/** `spec` with the run's state and port, and another port, in place of their stand-ins. */
function filled(spec, state, port) {
  const fill = (text) => text.replace(/\bS\b/g, state).replace(/:P\b/g, `:${port}`).replace(/:OTHER\b/g, `:${port === 65535 ? port - 1 : port + 1}`);
  return { ...spec, path: fill(spec.path), ...(typeof spec.host === 'string' ? { host: fill(spec.host) } : {}) };
}

for (const [row, outcome, spec] of TABLE_H) {
  test(`Table H: ${row} gets ${outcome === 'page' ? 'the page' : outcome === 'confirmation' ? 'the run\'s confirmation' : outcome === 'refused' ? 'an error and a refused confirmation' : 'an error, no page and no confirmation'}`, async (t) => {
    const { receiver, reasons } = await started(t);
    const state = await stateOf(receiver);
    const port = portOf(receiver.page);
    const answer = await send(port, filled(spec, state, port));
    const confirmed = await settled(receiver.confirmed);
    if (outcome === 'page') {
      assert.equal(answer.status, 200);
      assert.equal(formsOf(answer.body).forms.length, 1);
    } else if (outcome === 'confirmation') {
      assert.equal(answer.status, 200);
      assert.equal(formsOf(answer.body).forms.length, 0, 'the confirmation\'s answer is no page holding the form');
      assert.equal(await receiver.confirmed, CODE, 'the verb is handed the code');
    } else {
      assert.ok(answer.status >= 400, `an error, not ${answer.status}`);
      assert.doesNotMatch(answer.body, /<form/, 'no page');
    }
    if (outcome !== 'confirmation') assert.equal(confirmed, false, 'no confirmation');
    assert.equal(reasons.length, outcome === 'refused' ? 1 : 0, `reasons handed to the verb: ${JSON.stringify(reasons)}`);
  });
}

test('a refused confirmation\'s reason holds neither the code nor the state its request carried', async (t) => {
  const refusedRows = TABLE_H.filter(([, outcome]) => outcome === 'refused');
  assert.ok(refusedRows.length > 0);
  for (const [row, , spec] of refusedRows) {
    const { receiver, reasons } = await started(t);
    const state = await stateOf(receiver);
    const port = portOf(receiver.page);
    const sent = filled(spec, state, port);
    await send(port, sent);
    const carried = new URLSearchParams(sent.path.slice(sent.path.indexOf('?') + 1));
    const values = [...carried.getAll('state'), ...carried.getAll('code')].filter((value) => value !== '');
    assert.ok(values.length > 0, `${row} carries a value to look for`);
    assert.equal(reasons.length, 1, row);
    for (const value of values) assert.ok(!reasons[0].includes(value), `${row}: the reason ${JSON.stringify(reasons[0])} holds a value the request carried`);
  }
});

/** A connection to the receiver that sends nothing, held open, and a promise of its close. */
async function idle(port) {
  const socket = connect({ host: '127.0.0.1', port });
  await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  const closed = new Promise((resolve) => socket.once('close', resolve));
  socket.on('error', () => {});
  return { socket, closed };
}

test('Table L: a started receiver listens at a port the operating system picks, a port of its own for each receiver', async (t) => {
  const held = [kept(), kept()];
  const [first, second] = await Promise.all(held.map(({ serve }) => started(t, { serve })));
  // net.Server's listen takes port 0 as "the operating system assigns an arbitrary unused port"
  // (Node's net documentation); a port the receiver names is one it chose itself.
  for (const { listened } of held) assert.deepEqual(listened.slice(0, 2), [0, '127.0.0.1'], 'the receiver asks the operating system for its port');
  const ports = [portOf(first.receiver.page), portOf(second.receiver.page)];
  assert.notEqual(ports[0], ports[1]);
  for (const [index, port] of ports.entries()) {
    assert.equal(held[index].server.address().port, port, 'the page names the port the operating system assigned');
    assert.equal((await send(port)).status, 200);
  }
});

test('Table L: a receiver that cannot listen hands the verb that, and why', async () => {
  // net.Server's listen emits 'error' where the address cannot be bound (Node's net documentation,
  // "server.listen()": "the 'error' event will be emitted"); EADDRNOTAVAIL is the code an address
  // the host does not hold gets.
  const serve = (options, handler) => {
    const server = createServer(options, handler);
    server.listen = () => {
      queueMicrotask(() => server.emit('error', Object.assign(new Error('listen EADDRNOTAVAIL: address not available 127.0.0.1'), { code: 'EADDRNOTAVAIL' })));
      return server;
    };
    return server;
  };
  const forms = [];
  const answer = await receiveConfirmation({ form: (confirmation) => { forms.push(confirmation); return { manifest: MANIFEST, address: GITHUB }; }, refused: () => {}, serve });
  assert.equal(answer.page, undefined, 'no page');
  assert.equal(answer.confirmation, undefined, 'no confirmation address');
  assert.match(answer.why, /EADDRNOTAVAIL/);
  assert.deepEqual(forms, [], 'no form is composed');
});

test('Table L: once the run\'s confirmation is taken and answered, the receiver stops, closing every connection', async (t) => {
  const { receiver } = await started(t);
  const state = await stateOf(receiver);
  const port = portOf(receiver.page);
  const held = await idle(port);
  const answer = await send(port, { path: `/confirmed?state=${state}&code=${CODE}` });
  assert.equal(answer.status, 200);
  await held.closed;
  assert.ok((await send(port)).error, 'the receiver takes no further connection');
});

test('Table L: the verb stopping the receiver closes every connection it holds', async (t) => {
  const { receiver } = await started(t);
  const port = portOf(receiver.page);
  const held = await idle(port);
  await receiver.stop();
  await held.closed;
  assert.ok((await send(port)).error, 'the receiver takes no further connection');
  assert.equal(await settled(receiver.confirmed), false, 'no confirmation');
});

/** A `serve` for the receiver that builds the real server and keeps it, and its request listener, for the test. */
function kept() {
  const held = {};
  held.serve = (options, handler) => {
    held.options = options;
    held.handler = handler;
    held.server = tierServe(options, handler);
    const listen = held.server.listen.bind(held.server);
    held.server.listen = (...args) => {
      held.listened = args;
      return listen(...args);
    };
    return held.server;
  };
  return held;
}

test('the receiver asks node:http for a connection check no longer than Node\'s timers allow, so it never fires in the receiver\'s life', async (t) => {
  const held = kept();
  await started(t, { serve: held.serve });
  // 2 ** 31 - 1 ms is the longest delay Node's timers take (Node's timers documentation: a larger
  // delay is set to 1), about 24.8 days against the verb's hour.
  assert.equal(held.options.connectionsCheckingInterval, 2 ** 31 - 1);
});

test('the listener\'s own address is 127.0.0.1 alone', async (t) => {
  const held = kept();
  const { receiver } = await started(t, { serve: held.serve });
  const { address, family, port } = held.server.address();
  assert.deepEqual({ address, family }, { address: '127.0.0.1', family: 'IPv4' });
  assert.equal(port, portOf(receiver.page));
});

/**
 * A request as node:http hands the receiver's request listener one, and the response it answers on,
 * placed by the test at a moment no real connection can be timed to. Node's documentation gives
 * their members: `http.IncomingMessage` has `method`, `url` and `headers`, the header names lower
 * case; `http.ServerResponse` has `writeHead(status, headers)` and `end(data)`, and emits `'close'`
 * once the response is done or its connection ends. This response emits `'close'` only when the
 * test does, so the receiver is "answering" it until then.
 */
function exchange(port, path, method = 'GET') {
  const request = { method, url: path, headers: { host: `127.0.0.1:${port}` } };
  const response = new EventEmitter();
  response.writeHead = (status) => { response.status = status; return response; };
  response.end = (body = '') => { response.body = String(body); return response; };
  return { request, response };
}

/** A receiver whose request listener the test also holds, with the run's state and port. */
async function heldReceiver(t) {
  const held = kept();
  const { receiver, reasons } = await started(t, { serve: held.serve });
  const port = portOf(receiver.page);
  const state = await stateOf(receiver);
  const arrive = (code, method = 'GET') => {
    const { request, response } = exchange(port, `/confirmed?state=${state}&code=${code}`, method);
    held.handler(request, response);
    return response;
  };
  return { receiver, reasons, port, state, arrive, server: held.server };
}

test('Table O: B arriving after A is taken and answered gets an error, and its code reaches no module', async (t) => {
  const { receiver, reasons } = await started(t);
  const port = portOf(receiver.page);
  const state = await stateOf(receiver);
  assert.equal((await send(port, { path: `/confirmed?state=${state}&code=codeA` })).status, 200);
  const late = await send(port, { path: `/confirmed?state=${state}&code=codeB` });
  assert.ok(late.error || late.status >= 400, `B got ${JSON.stringify(late)}`);
  assert.equal(await receiver.confirmed, 'codeA');
  assert.deepEqual(reasons, []);
});

test('Table O: B arriving while A is being taken gets an error, and the verb is handed one code', async (t) => {
  const { receiver, reasons, arrive } = await heldReceiver(t);
  const first = arrive('codeA');
  const second = arrive('codeB');
  assert.equal(first.status, 200);
  assert.ok(second.status >= 400, `B got ${second.status}`);
  assert.equal(await receiver.confirmed, 'codeA');
  assert.deepEqual(reasons, []);
});

test('Table O, on the real loopback: two matching requests sent at once, one is the confirmation, the other an error, and the verb is handed one code', async (t) => {
  const { receiver, reasons } = await started(t);
  const port = portOf(receiver.page);
  const state = await stateOf(receiver);
  const answers = await Promise.all(['codeA', 'codeB'].map((code) => send(port, { path: `/confirmed?state=${state}&code=${code}` })));
  const taken = answers.flatMap((answer, index) => (answer.status === 200 ? [['codeA', 'codeB'][index]] : []));
  assert.equal(taken.length, 1, `answers: ${JSON.stringify(answers.map(({ status, error }) => status ?? error))}`);
  const other = answers.find((answer) => answer.status !== 200);
  assert.ok(other.error || other.status >= 400);
  assert.equal(await receiver.confirmed, taken[0]);
  assert.deepEqual(reasons, []);
});

test('Table O: B arriving while the receiver answers A gets an error, and its code reaches no module', async (t) => {
  const { receiver, reasons, arrive, server } = await heldReceiver(t);
  const first = arrive('codeA');
  assert.equal(await receiver.confirmed, 'codeA');
  assert.equal(server.listening, true, 'A is still being answered');
  const second = arrive('codeB');
  assert.ok(second.status >= 400, `B got ${second.status}`);
  assert.deepEqual(reasons, []);
  first.emit('close');
  await new Promise((resolve) => server.once('close', resolve));
});

test('Table O: B arriving while the receiver shuts down gets an error, and its code reaches no module', async (t) => {
  for (const shutdown of ['after answering A', 'as the verb stops it']) {
    const { receiver, reasons, arrive, server } = await heldReceiver(t);
    if (shutdown === 'after answering A') arrive('codeA').emit('close');
    else receiver.stop();
    const late = arrive('codeB');
    assert.ok(late.status >= 400, `${shutdown}: B got ${late.status}`);
    assert.deepEqual(reasons, [], shutdown);
    if (shutdown === 'as the verb stops it') assert.equal(await settled(receiver.confirmed), false, `${shutdown}: no confirmation`);
    else assert.equal(await receiver.confirmed, 'codeA');
    await new Promise((resolve) => (server.listening ? server.once('close', resolve) : resolve()));
  }
});

test('Table O: a refused confirmation, then A: A is the run\'s confirmation', async (t) => {
  const { receiver, reasons } = await started(t);
  const port = portOf(receiver.page);
  const state = await stateOf(receiver);
  assert.equal((await send(port, { path: `/confirmed?state=f00d&code=codeB` })).status, 400);
  assert.equal((await send(port, { path: `/confirmed??state=${state}&code=codeC` })).status, 400);
  assert.equal(reasons.length, 2);
  assert.equal((await send(port, { path: `/confirmed?state=${state}&code=codeA` })).status, 200);
  assert.equal(await receiver.confirmed, 'codeA');
});

test('Table O: A taken, then a request Table H refuses as a confirmation gets an error, and no reason reaches the verb', async (t) => {
  const { receiver, reasons, arrive } = await heldReceiver(t);
  arrive('codeA');
  for (const late of [arrive('codeB', 'POST'), arrive('a.b')]) assert.ok(late.status >= 400, `the late request got ${late.status}`);
  assert.equal(await receiver.confirmed, 'codeA');
  assert.deepEqual(reasons, []);
});
