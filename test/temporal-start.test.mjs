// ABOUTME: Tests that `rigger run` and `rigger once` refuse a start whose `temporal` key names an
// API key variable or a TLS file they cannot read, before any forge call, cell by cell of card #1598's Table R.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

import { once as onceVerb } from '../src/cli/once.mjs';
import { run as runVerb } from '../src/cli/run.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { repositoryAt, withOrigin } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { consumerConfig } from './verb-consumer.mjs';

const VERBS = { once: onceVerb, run: runVerb };

/**
 * A consumer's repository whose config declares `temporal`, holding `files` beside the config,
 * each a path from its top level to its text, with a local bare `origin` beside it.
 */
function consumerWith(temporal, files = {}) {
  const directory = temporaryDirectory('rigger-temporal-start-');
  const settings = { ...consumerConfig(1), temporal };
  const consumer = withOrigin(repositoryAt(join(directory, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n` }), join(directory, 'origin.git'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(consumer, name, '..'), { recursive: true });
    writeFileSync(join(consumer, name), text);
  }
  return realpathSync.native(consumer);
}

/**
 * Starts `verb` in-process from `cwd`, with `variables` as the account's environment for the key
 * variable, and a forge that records every call and refuses it. A call recorded is a start that
 * went on to read the board, which every claim needs first. `written` holds what the verb wrote to
 * its output, the channel that is standard output outside a test, beside the text it answers.
 */
async function started(verb, cwd, variables = {}) {
  const forgeCalls = [];
  const written = [];
  const send = async (...call) => {
    forgeCalls.push(call);
    throw new Error('the test refuses every forge call');
  };
  const saved = { ...process.env };
  // A variable given as undefined is unset for the start, whatever the account's environment holds.
  for (const name of Object.keys(variables)) {
    if (variables[name] === undefined) delete process.env[name];
    else process.env[name] = variables[name];
  }
  try {
    // Git alone may be asked, synchronously so that no deadline is armed in this tier, because
    // naming the consumer's tree is the start's own work before it reads the key.
    const ask = (command, args) => {
      if (command === 'git') return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
      throw new Error(`${verb} ran \`${command}\` before refusing`);
    };
    const answer = await VERBS[verb]({ target: cwd, ask, send, write: (text) => { written.push(String(text)); } });
    return { ...answer, forgeCalls, written: written.join('\n') };
  } finally {
    for (const name of Object.keys(variables)) {
      if (Object.hasOwn(saved, name)) process.env[name] = saved[name];
      else delete process.env[name];
    }
  }
}

const CA = 'certs/ca.pem';
const CERT = 'certs/client.pem';
const KEY = 'certs/client.key';
const FILES = { [CA]: 'ca body\n', [CERT]: 'cert body\n', [KEY]: 'key body\n' };
// A host name, since an IP address over TLS without serverName is refused before any file is read (R-CONFIG-22).
const BASE = { address: 'temporal.widgets.test:7233', namespace: 'widgets' };

/**
 * Table R: each cell's `temporal` key, the files the consumer holds, a file made unreadable, the
 * key variable's value, and what the output must name.
 */
const TABLE_R = [
  { cell: 'apiKeyEnv naming an unset variable', temporal: { ...BASE, tls: true, apiKeyEnv: 'WIDGETS_KEY_UNSET' }, variables: { WIDGETS_KEY_UNSET: undefined }, names: ['`temporal.apiKeyEnv`', 'WIDGETS_KEY_UNSET'] },
  { cell: 'apiKeyEnv naming an empty variable', temporal: { ...BASE, tls: true, apiKeyEnv: 'WIDGETS_KEY_EMPTY' }, variables: { WIDGETS_KEY_EMPTY: '' }, names: ['`temporal.apiKeyEnv`', 'WIDGETS_KEY_EMPTY'] },
  { cell: 'caFile naming a path where no file is', temporal: { ...BASE, tls: { caFile: 'certs/absent.pem' } }, names: ['`temporal.tls.caFile`', 'certs/absent.pem'] },
  { cell: 'caFile naming a file that cannot be read', temporal: { ...BASE, tls: { caFile: CA } }, unreadable: CA, names: ['`temporal.tls.caFile`', CA] },
  { cell: 'certFile naming a path where no file is, with a readable keyFile', temporal: { ...BASE, tls: { certFile: 'certs/absent.pem', keyFile: KEY } }, names: ['`temporal.tls.certFile`', 'certs/absent.pem'] },
  { cell: 'certFile naming a file that cannot be read, with a readable keyFile', temporal: { ...BASE, tls: { certFile: CERT, keyFile: KEY } }, unreadable: CERT, names: ['`temporal.tls.certFile`', CERT] },
  { cell: 'keyFile naming a path where no file is, with a readable certFile', temporal: { ...BASE, tls: { certFile: CERT, keyFile: 'certs/absent.key' } }, names: ['`temporal.tls.keyFile`', 'certs/absent.key'] },
  { cell: 'keyFile naming a file that cannot be read, with a readable certFile', temporal: { ...BASE, tls: { certFile: CERT, keyFile: KEY } }, unreadable: KEY, names: ['`temporal.tls.keyFile`', KEY] },
];

// proves R-CONFIG-20, R-CONFIG-23, R-CONFIG-24
test('rigger run and rigger once each refuse a start in every cell of Table R, exiting non-zero before any forge call, and name what they could not read', async (context) => {
  for (const verb of Object.keys(VERBS)) {
    for (const { cell, temporal, variables, unreadable, names } of TABLE_R) {
      await context.test(`rigger ${verb}: ${cell}`, async () => {
        const consumer = consumerWith(temporal, FILES);
        if (unreadable !== undefined) chmodSync(join(consumer, unreadable), 0o000);
        const answer = await started(verb, consumer, variables);
        assert.notEqual(answer.code, 0, answer.text);
        assert.deepEqual(answer.forgeCalls, [], 'the start read the forge, so it went on towards a claim');
        for (const named of names) assert.ok(answer.text.includes(named), `the output names ${named}: ${answer.text}`);
        assert.ok(answer.text.startsWith(`rigger ${verb}: `), answer.text);
      });
    }
  }
});

// proves R-CONFIG-24
test('a refused start shows neither the readable certFile\'s body nor the API key, in the text it answers, what it writes to its output, or its event record', async () => {
  const certificate = '-----BEGIN CERTIFICATE-----\nMIIB-certificate-body-0x5eed\n-----END CERTIFICATE-----\n';
  const key = 'api-key-value-0xfeed';
  for (const verb of Object.keys(VERBS)) {
    const consumer = consumerWith({ ...BASE, tls: { certFile: CERT, keyFile: KEY }, apiKeyEnv: 'WIDGETS_KEY_SET' }, { [CERT]: certificate, [KEY]: 'key body\n' });
    chmodSync(join(consumer, KEY), 0o000);
    const answer = await started(verb, consumer, { WIDGETS_KEY_SET: key });
    assert.notEqual(answer.code, 0, answer.text);
    assert.ok(answer.text.includes('`temporal.tls.keyFile`'), answer.text);
    // Every file in the state directory, the event record among them, wherever the refused start
    // wrote one. A refused start that wrote none shows neither there either.
    const state = join(consumer, '.rigger');
    const record = existsSync(state) ? readdirSync(state, { recursive: true }).map((name) => join(state, name)).filter((path) => statSync(path).isFile()).map((path) => readFileSync(path, 'utf8')).join('\n') : '';
    for (const shown of [answer.text, answer.written, record]) {
      assert.ok(!shown.includes('certificate-body-0x5eed'), `the certFile's body is shown: ${shown}`);
      assert.ok(!shown.includes(key), `the API key is shown: ${shown}`);
    }
  }
});

// proves R-CONFIG-24
test('a relative caFile is read from the consumer\'s top level when rigger runs from a directory below it', async () => {
  for (const verb of Object.keys(VERBS)) {
    // The CA sits only at the top level, and the key variable is unset, so the start is refused for
    // the key alone where the CA was read from the top level, and names the CA as well where not.
    const consumer = consumerWith({ ...BASE, tls: { caFile: CA }, apiKeyEnv: 'WIDGETS_KEY_BELOW' }, { [CA]: 'ca body\n', 'src/deep/.keep': '' });
    const below = join(consumer, 'src', 'deep');
    const answer = await started(verb, below, { WIDGETS_KEY_BELOW: undefined });
    assert.notEqual(answer.code, 0, answer.text);
    assert.ok(answer.text.includes('`temporal.apiKeyEnv`'), answer.text);
    assert.ok(!answer.text.includes('`temporal.tls.caFile`'), `the CA at the top level went unread from below it: ${answer.text}`);

    // The CA sits only below the top level, so a start from there still looks for it at the top.
    const other = consumerWith({ ...BASE, tls: { caFile: 'ca.pem' } }, { 'src/deep/ca.pem': 'ca body\n' });
    const refused = await started(verb, join(other, 'src', 'deep'));
    assert.notEqual(refused.code, 0, refused.text);
    assert.ok(refused.text.includes('`temporal.tls.caFile`') && refused.text.includes(join(other, 'ca.pem')), refused.text);
  }
});

// Proves no landed row: `R-WORK-69`, which owns this refusal, lands with #1603 (#2043's card).
test('rigger run and rigger once each refuse a start whose config has no temporal key, naming temporal.namespace, before any forge call', async () => {
  for (const verb of Object.keys(VERBS)) {
    const answer = await started(verb, consumerWith(undefined));
    assert.notEqual(answer.code, 0, answer.text);
    assert.ok(answer.text.startsWith(`rigger ${verb}: `), answer.text);
    assert.ok(answer.text.includes('`temporal.namespace`'), `the refusal names temporal.namespace: ${answer.text}`);
    assert.deepEqual(answer.forgeCalls, [], 'the start read the forge, so it went on towards a claim');
  }
});
