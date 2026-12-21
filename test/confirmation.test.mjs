// ABOUTME: Tests L0's receiver of the browser's confirmation over the real loopback: the page it
// serves, the requests it takes and refuses, the order two matching requests meet, and its life.

import { test } from 'node:test';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { isDeepStrictEqual } from 'node:util';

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
 * One request from the test's own client, on a connection of its own: its status, media type and
 * body, or the error its connection met. `host` false sends no `Host` header.
 */
function send(port, { method = 'GET', path = '/', host = `127.0.0.1:${port}` } = {}) {
  return new Promise((resolve) => {
    const headers = host === false ? {} : { host };
    const sent = request({ host: '127.0.0.1', port, method, path, headers, agent: false, setHost: false }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, type: response.headers['content-type'], body: Buffer.concat(chunks).toString('utf8') }));
    });
    sent.on('error', (error) => resolve({ error: error.code }));
    sent.end();
  });
}

/** The entity decoding HTML gives an attribute's value, for the five forms a page may write. */
const decoded = (text) => text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** The elements the page check reads: those the receiver's page holds, and a `span` a label may sit in. */
const KNOWN_ELEMENTS = ['html', 'head', 'meta', 'title', 'body', 'form', 'input', 'button', 'span'];

/**
 * The attributes the page check reads on each element it knows: those the receiver's page writes, and
 * those Table W names as a defect, so each such page reaches its own row.
 */
const KNOWN_ATTRIBUTES = {
  html: [], head: [], meta: ['charset'], title: [], body: [], span: [],
  form: ['method', 'action', 'enctype'],
  input: ['type', 'name', 'value', 'form', 'src', 'alt'],
  button: ['type', 'form', 'formaction', 'formmethod', 'formenctype'],
};

/** The input types the page check reads: a hidden field, and the two input submit controls. */
const KNOWN_INPUTS = ['hidden', 'submit', 'image'];

/** The button types the page check reads; an absent type is a submit button's. */
const KNOWN_BUTTONS = ['submit', 'button', 'reset'];

/**
 * The page's tags in document order, each its name, whether it ends an element, and its attributes
 * as HTML reads them: a name, then a value double-quoted, single-quoted, bare or absent, names folded
 * to lower case, the first of two like attributes kept (the HTML standard's "Attributes"). Where the
 * page holds what this reader cannot read with certainty (a `<` opening no tag, a comment among them,
 * an attribute value holding `<` or `>`, or markup that ends inside a tag), `why` says so and no tags
 * are read. It reads each character once, so it ends on every page.
 */
function tagsOf(body) {
  const tags = [];
  let at = 0;
  while ((at = body.indexOf('<', at)) !== -1) {
    if (/^<!doctype\b/i.test(body.slice(at, at + 9))) {
      const end = body.indexOf('>', at);
      if (end === -1) return { why: 'markup that ends inside a tag' };
      at = end + 1;
      continue;
    }
    const opening = /^<(\/?)([A-Za-z][A-Za-z0-9-]*)/.exec(body.slice(at));
    if (opening === null) return { why: 'a < that opens no tag the check reads, as a comment does' };
    const attributes = {};
    let next = at + opening[0].length;
    for (;;) {
      const read = /^\s*(?:(\/?>)|([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?)/.exec(body.slice(next));
      if (read === null || read[0] === '') return { why: `a <${opening[2]}> tag the check cannot read` };
      next += read[0].length;
      if (read[1] !== undefined) break;
      const value = read[3] ?? read[4] ?? read[5] ?? '';
      if (/[<>]/.test(value)) return { why: 'an attribute value holding < or >' };
      attributes[read[2].toLowerCase()] ??= decoded(value);
    }
    tags.push({ end: opening[1] === '/', name: opening[2].toLowerCase(), attributes });
    at = next;
  }
  return { tags };
}

/** That `body` is read with certainty and holds no form: a body the check cannot read may hold one. */
function noForm(body) {
  const { forms, why } = formsOf(body);
  assert.equal(why, undefined, `the answer is read with certainty, not holding ${why}`);
  assert.equal(forms.length, 0, 'the answer holds no form');
}

/** Whether a field or button is a submit control, as Table W defines one. */
const submitting = ({ tag, type }) => (tag === 'button' ? (type ?? 'submit').toLowerCase() === 'submit' : ['submit', 'image'].includes((type ?? '').toLowerCase()));

/**
 * The page's forms, each with the fields and buttons it owns, read in document order: a field or a
 * button between a form's start and end tags is that form's, and one outside every form is in `loose`.
 * `why` says where the page holds what the check cannot read with certainty, as `tagsOf` and Table W
 * give it: an element, an attribute, an input type or a button type it does not know, or more than one form.
 */
function formsOf(body) {
  const forms = [];
  const loose = { inputs: [], buttons: [] };
  const { tags, why } = tagsOf(body);
  if (why !== undefined) return { forms, loose, why };
  let open;
  for (const { end, name, attributes } of tags) {
    if (!KNOWN_ELEMENTS.includes(name)) return { forms, loose, why: `an element the check does not know: <${name}>` };
    const unknown = Object.keys(attributes).filter((attribute) => !KNOWN_ATTRIBUTES[name].includes(attribute));
    if (unknown.length > 0) return { forms, loose, why: `an attribute the check does not know: ${unknown[0]} on <${name}>` };
    if (end) {
      if (name === 'form') open = undefined;
      continue;
    }
    const type = attributes.type?.toLowerCase();
    if (name === 'input' && !KNOWN_INPUTS.includes(type)) return { forms, loose, why: `an input type the check does not know: ${type}` };
    if (name === 'button' && type !== undefined && !KNOWN_BUTTONS.includes(type)) return { forms, loose, why: `a button type the check does not know: ${type}` };
    if (name === 'form' && forms.length > 0) return { forms, loose, why: 'more than one form' };
    if (name === 'form') forms.push((open = { ...attributes, inputs: [], buttons: [] }));
    else if (name === 'input' || name === 'button') (open ?? loose)[`${name}s`].push({ ...attributes, tag: name });
  }
  return { forms, loose };
}

/** The button attributes that would send the form elsewhere or otherwise (Table W, "button overrides"). */
const OVERRIDES = ['form', 'formaction', 'formmethod', 'formenctype'];

/** The manifest an input carries, or undefined where its value is not the JSON of one. */
function carried(input) {
  try {
    return JSON.parse(input.value);
  } catch {
    return undefined;
  }
}

/**
 * The page check: the page served at `/` (its status, media type and body) refuses each row of the
 * card's Table W for a page meant to post `manifest` to `address` with the run's `state`. Each
 * refusal names its row, so a test can tell which defect it caught.
 */
function checkPage({ status, type, body }, { manifest, address, state }) {
  assert.equal(status, 200, 'the page is served');
  assert.match(type ?? '', /^text\/html\s*(?:;|$)/i, `Table W, not HTML: the media type is ${type}`);
  const { forms, why } = formsOf(body);
  assert.equal(why, undefined, `Table W, unreadable: the page holds ${why}`);
  assert.ok(forms.length > 0, 'the page holds a form');
  const controls = (form) => [...form.buttons, ...form.inputs].filter(submitting);
  const form = forms.find((candidate) => controls(candidate).length > 0) ?? forms[0];
  const named = form.inputs.filter(({ name }) => name === 'manifest');
  assert.ok(named.every((input) => !('form' in input)), 'Table W, manifest taken from the form: the manifest input names a form of its own');
  assert.ok(named.some((input) => isDeepStrictEqual(carried(input), manifest)), 'Table W, no manifest: no input of the submitting form carries the given manifest');
  assert.equal((form.method ?? 'get').toLowerCase(), 'post', 'Table W, wrong method: the submitting form does not post');
  assert.equal(form.action, `${address}?state=${state}`, 'Table W, wrong address: the submitting form\'s action is not the given address with the run\'s state');
  assert.equal((form.enctype ?? 'application/x-www-form-urlencoded').toLowerCase(), 'application/x-www-form-urlencoded', 'Table W, wrong encoding: the form does not send its fields url-encoded');
  const buttons = controls(form);
  assert.equal(buttons.length, 1, 'Table W, no single button: the form has no submit control, or more than one');
  assert.deepEqual(OVERRIDES.filter((name) => name in buttons[0]), [], 'Table W, button overrides: the button sends the form elsewhere or otherwise');
}

/** The page with `text` written just after the opening `<tag` of its first such tag; HTML keeps the first of two like attributes. */
function inserted(page, tag, text) {
  const body = page.body.replace(new RegExp(`<${tag}\\b`, 'i'), (opening) => `${opening} ${text}`);
  assert.notEqual(body, page.body, `the page holds a <${tag}> to change`);
  return { ...page, body };
}

/** The page with `pattern` replaced, the replacement shown to have changed it. */
function replaced(page, pattern, text) {
  const body = page.body.replace(pattern, text);
  assert.notEqual(body, page.body, `the page holds ${pattern} to change`);
  return { ...page, body };
}

/** The page's first button element whole, its start tag, whatever markup its label holds, and its end tag. */
const BUTTON = /<button\b[\s\S]*?<\/button>/i;

/** The page with its button's label wrapped in a `span`, a page Table W requires the check to pass. */
const spanned = (page) => replaced(page, /(<button\b[^>]*>)([\s\S]*?)(<\/button>)/i, '$1<span>$2</span>$3');

const portOf = (address) => Number(new URL(address).port);

/** The two destinations "Creating the gate App" names: an owner's own account and an organization. */
const DESTINATIONS = [GITHUB, 'https://github.com/organizations/rigger-org/settings/apps/new'];

/**
 * Table W's rows, each with the defective pages made from the page the receiver serves. `other` is
 * the other destination, and `state` the run's.
 */
const TABLE_W = [
  ['not HTML', (page) => [{ ...page, type: 'text/plain; charset=utf-8' }]],
  ['manifest taken from the form', (page) => [inserted(page, 'input', 'form="missing"')]],
  ['no manifest', (page) => [replaced(page, /<input\b[^>]*>/i, '')]],
  ['wrong method', (page) => [inserted(page, 'form', 'method="get"')]],
  ['wrong address', (page, { other, state }) => [inserted(page, 'form', `action="${other}?state=${state}"`), inserted(page, 'form', `action="${other.replace(/\?.*$/, '')}"`)]],
  ['wrong encoding', (page) => [inserted(page, 'form', 'enctype="multipart/form-data"'), inserted(page, 'form', 'enctype="text/plain"')]],
  ['no single button', (page) => [
    replaced(page, BUTTON, ''),
    inserted(page, 'button', 'type="button"'),
    replaced(page, BUTTON, (button) => `${button}${button}`),
    replaced(page, BUTTON, (button) => `${button}<input type="submit" value="Again">`),
    replaced(page, BUTTON, (button) => `<input type="submit" value="Also submit">${button}`),
    replaced(page, BUTTON, (button) => `${button}<input type="image" src="again.png" alt="Again">`),
  ]],
  ['button overrides', (page) => OVERRIDES.map((name) => inserted(page, 'button', `${name}="x"`))],
];

/**
 * Pages made from the page the receiver serves that the check cannot read with certainty, each of
 * which Table W lets it refuse as unreadable: a quoted `>` before a button override, as round 3's
 * architect found, a comment, a script, an element it does not know, an input type it does not know,
 * a second form start tag, as a form nested in front of the page's own, an attribute it does not
 * know, as an `id` joining a submit control after the form to it, and markup ending inside a tag.
 */
const UNREADABLE = (page) => [
  inserted(page, 'button', 'title="Create > confirm" formmethod="get"'),
  inserted(page, 'button', 'title="a < b"'),
  replaced(page, BUTTON, (button) => `<!-- ${button} -->${button}`),
  replaced(page, BUTTON, (button) => `${button}<script>document.forms[0].method = 'get'</script>`),
  replaced(page, BUTTON, (button) => `<div>${button}</div>`),
  replaced(page, BUTTON, (button) => `${button}<input type="text" name="extra">`),
  replaced(page, /<form\b/i, '<form method="get"><form'),
  replaced(replaced(page, /<form\b/i, '<form id="gate"'), /<\/form>/i, '</form><input type="submit" form="gate">'),
  { ...page, body: '<!DOCTYPE html' },
  { ...page, body: page.body.slice(0, page.body.search(/<form\b/i) + '<form method="po'.length) },
];

/** The bytes a test hands the receiver as its draw, and the state they make. */
const BYTES = Buffer.from(Array.from({ length: 32 }, (_, index) => (index * 37 + 11) % 256));

for (const [index, address] of DESTINATIONS.entries()) {
  test(`the page at / holds the manifest in a form whose one button submits it with the run's state to the address given: ${address}`, async (t) => {
    const { receiver } = await started(t, { form: () => ({ manifest: MANIFEST, address }), draw: () => BYTES });
    const page = await send(portOf(receiver.page));
    const expected = { manifest: MANIFEST, address, state: BYTES.toString('hex') };
    // The served page, and the same page with its label wrapped in other markup, both pass.
    for (const base of [page, spanned(page)]) {
      checkPage(base, expected);
      // An explicit url-encoding is the encoding a form sends by default, so it is no defect.
      checkPage(inserted(base, 'form', 'enctype="application/x-www-form-urlencoded"'), expected);
    }
  });

  test(`Table W: the page check refuses each listed defect of the page, each by its row: ${address}`, async (t) => {
    const { receiver } = await started(t, { form: () => ({ manifest: MANIFEST, address }), draw: () => BYTES });
    const page = await send(portOf(receiver.page));
    const expected = { manifest: MANIFEST, address, state: BYTES.toString('hex') };
    const other = DESTINATIONS[1 - index];
    const refuses = (broken, row, label) => assert.throws(() => checkPage(broken, expected), (error) => {
      assert.ok(error.message.startsWith(`Table W, ${row}:`), `${label}: refused as ${JSON.stringify(error.message.split('\n')[0])}`);
      return true;
    });
    for (const [label, base] of [['the served page', page], ['the page with its label in a span', spanned(page)]]) {
      for (const [row, defective] of TABLE_W) {
        for (const [variant, broken] of defective(base, { other, state: expected.state }).entries()) refuses(broken, row, `${label}, ${row}, page ${variant}`);
      }
      // A page the check cannot read with certainty is refused as unreadable, which Table W counts as refusing it.
      for (const [variant, broken] of UNREADABLE(base).entries()) refuses(broken, 'unreadable', `${label}, unreadable page ${variant}`);
    }
  });
}

test('the no-form check on a success answer fails a body it cannot read, as a comment followed by the whole form', async (t) => {
  const { receiver } = await started(t);
  const { body } = await send(portOf(receiver.page));
  assert.throws(() => noForm(`<!-- the run's confirmation -->\n${body}`), /read with certainty/);
  assert.throws(() => noForm(body), /holds no form/);
  noForm('Rigger has the confirmation. You can close this page.\n');
});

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
    const { receiver, reasons } = await started(t, { draw: () => BYTES });
    const state = BYTES.toString('hex');
    const port = portOf(receiver.page);
    const answer = await send(port, filled(spec, state, port));
    const confirmed = await settled(receiver.confirmed);
    if (outcome === 'page') {
      checkPage(answer, { manifest: MANIFEST, address: GITHUB, state });
    } else if (outcome === 'confirmation') {
      assert.equal(answer.status, 200);
      noForm(answer.body);
      assert.equal(await receiver.confirmed, CODE, 'the verb is handed the code');
    } else {
      assert.ok(answer.status >= 400, `an error, not ${answer.status}`);
      assert.doesNotMatch(answer.body, /<form/, 'no page');
    }
    if (outcome !== 'confirmation') assert.equal(confirmed, false, 'no confirmation');
    assert.equal(reasons.length, outcome === 'refused' ? 1 : 0, `reasons handed to the verb: ${JSON.stringify(reasons)}`);
    if (outcome === 'refused') assert.ok(typeof reasons[0] === 'string' && reasons[0].trim() !== '', `the verb is handed a reason: ${JSON.stringify(reasons[0])}`);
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
    assert.ok(typeof reasons[0] === 'string' && reasons[0].trim() !== '', `${row}: the verb is handed a reason: ${JSON.stringify(reasons[0])}`);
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

/**
 * The port and host a `net.Server` `listen` call asks for, in either form Node's net documentation
 * gives: `listen(port, host, …)`, or `listen(options, …)` with `port` and `host` among the options.
 */
function asked([first, second]) {
  if (typeof first === 'object' && first !== null) return { port: first.port, host: first.host };
  return { port: first, host: typeof second === 'string' ? second : undefined };
}

test('Table L: a started receiver listens at a port the operating system picks, a port of its own for each receiver', async (t) => {
  const held = [kept(), kept()];
  const [first, second] = await Promise.all(held.map(({ serve }) => started(t, { serve })));
  // net.Server's listen takes port 0 as "the operating system assigns an arbitrary unused port"
  // (Node's net documentation); a port the receiver names is one it chose itself.
  for (const { listened } of held) assert.deepEqual(asked(listened), { port: 0, host: '127.0.0.1' }, 'the receiver asks the operating system for its port, on 127.0.0.1');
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
  // The check must not fire within the verb's hour, and 2 ** 31 - 1 ms is the longest delay Node's
  // timers take: Node's timers documentation sets a larger delay to 1, a check every millisecond.
  const interval = held.options.connectionsCheckingInterval;
  assert.ok(interval > 60 * 60 * 1000 && interval <= 2 ** 31 - 1, `the connection check's interval of ${interval} ms is longer than the verb's hour and within Node's timers`);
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
  for (const path of [`/confirmed?state=f00d&code=codeB`, `/confirmed??state=${state}&code=codeC`]) {
    const { status } = await send(port, { path });
    assert.ok(status >= 400 && status < 500, `a refusal, not ${status}`);
  }
  assert.equal(reasons.length, 2);
  for (const reason of reasons) assert.ok(typeof reason === 'string' && reason.trim() !== '', `the verb is handed a reason: ${JSON.stringify(reason)}`);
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
