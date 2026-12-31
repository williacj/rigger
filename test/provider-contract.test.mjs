// ABOUTME: Holds every module in L0's adapter map to the provider adapter interface, so that a
// second agent CLI's adapter answers what L1 and the verbs read from the first.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { writeFileSync } from 'node:fs';
import { standInCodex } from './stub-claude.mjs';

/** The tiers Rigger fixes (`O4` on #467), which every adapter maps to a model of its own. */
const TIERS = ['standard', 'high'];

/** An emitter that fails on any event, for an adapter that is handed one and runs nothing. */
const silent = { emit: (event) => assert.fail(`the adapter emitted ${event} while answering its invocation`) };

/**
 * Every way the module `adapter`, found in the map under `key`, answers otherwise than ruling 1 Q1
 * and ruling 5 on #467 have it, each naming the module, for an invocation in `directory`.
 */
async function departures(key, adapter, directory) {
  const found = [];
  const says = (what) => found.push(`the ${key} adapter ${what}`);
  if (adapter.name !== key) says(`names itself ${JSON.stringify(adapter.name)}, not ${JSON.stringify(key)}`);
  if (!Array.isArray(adapter.auth) || adapter.auth.length === 0 || !adapter.auth.every((arg) => typeof arg === 'string')) says('exports no argv as `auth`');
  if (typeof adapter.assets !== 'string' || adapter.assets === '') says('exports no directory as `assets`');
  for (const tier of TIERS) if (typeof adapter.tiers?.[tier] !== 'string') says(`maps no model to the tier \`${tier}\``);
  if (adapter.invocation?.constructor?.name !== 'AsyncFunction') says('does not declare `invocation` async');
  if (found.length > 0) return found;
  const made = join(directory, '.scratch');
  mkdirSync(made);
  writeFileSync(join(directory, 'agent.md'), '# The agent file\n');
  const answer = adapter.invocation({ agent: join(directory, 'agent.md'), tier: 'standard', prompt: 'the prompt', directory, scratch: made, emitter: silent });
  if (!(answer instanceof Promise)) return [...found, 'answers its invocation with no promise'];
  const { command, args, input, unset, env } = await answer;
  if (typeof command !== 'string' || command.includes('/')) says(`answers the command ${JSON.stringify(command)}, which is no command name`);
  if (!Array.isArray(args) || !args.every((arg) => typeof arg === 'string')) says('answers `args` that are not all strings');
  if (!Buffer.from(input ?? '').equals(Buffer.from('the prompt'))) says('answers an `input` that is not the prompt\'s bytes');
  if (!Array.isArray(unset) || !unset.every((variable) => typeof variable === 'string')) says('answers no list of variables as `unset`');
  if (env === null || typeof env !== 'object' || Array.isArray(env) || !Object.values(env).every((value) => typeof value === 'string')) says('answers no object of variables to set as `env`');
  return found;
}

/** A scratch directory under `TMPDIR`, by its real path, removed when the test ends. */
function scratch() {
  const directory = realpathSync.native(temporaryDirectory('rigger-provider-contract-'));
  return directory;
}

test('every module in the adapter map answers the provider adapter interface', async (t) => {
  // Ruling 5 on #467: one declared contract, so that one test holds the Claude Code module now and
  // the Codex module once #489 adds it. The defect this catches is an adapter L1 cannot await, or
  // one that answers no `unset` for L1 to drop or no `env` for it to set (ruling 9 on #467).
  const directory = scratch();
  // A module whose invocation runs its CLI, as the Codex module's skill probe does, finds the
  // stand-in agent first on the PATH it reads, so no installed CLI runs (O82).
  const inherited = process.env.PATH;
  process.env.PATH = standInCodex().first();
  t.after(() => { process.env.PATH = inherited; });
  for (const [key, adapter] of Object.entries(ADAPTERS)) {
    const repo = join(directory, key);
    mkdirSync(repo);
    assert.deepEqual(await departures(key, adapter, repo), []);
  }
});

// proves R-WORK-31
test('each provider answer names its CLI folder, or explicitly names none', async (t) => {
  const directory = scratch();
  const real = join(directory, 'repo');
  mkdirSync(real);
  mkdirSync(join(real, '.scratch'));
  writeFileSync(join(real, 'agent.md'), '# Agent\n');
  const inherited = process.env.PATH;
  process.env.PATH = standInCodex().first();
  t.after(() => { process.env.PATH = inherited; });
  const claude = await ADAPTERS.claude.invocation({ agent: join(real, 'agent.md'), tier: 'standard', prompt: '', directory: real, environment: { HOME: directory }, emitter: silent });
  assert.deepEqual(claude.folder, { home: join(directory, '.claude'), name: realpathSync.native(real).replace(/[^A-Za-z0-9]/g, '-') });
  const codex = await ADAPTERS.codex.invocation({ agent: join(real, 'agent.md'), tier: 'standard', prompt: '', directory: real, scratch: join(real, '.scratch'), emitter: silent });
  assert.equal(Object.hasOwn(codex, 'folder'), true);
  assert.equal(codex.folder, undefined);
});

test('the contract names the module that answers otherwise, and how', async (t) => {
  const directory = scratch();
  const plain = {
    name: 'other', auth: ['other', 'whoami'], assets: '.other', tiers: { standard: 'small' },
    invocation: () => ({ command: '/usr/bin/other', args: [], input: 'the prompt', unset: [] }),
  };
  const found = await departures('other', plain, directory);
  assert.ok(found.includes('the other adapter maps no model to the tier `high`'), found.join('\n'));
  assert.ok(found.includes('the other adapter does not declare `invocation` async'), found.join('\n'));

  const misnamed = { ...plain, tiers: { standard: 's', high: 'h' }, invocation: async () => ({ command: '/usr/bin/other', args: [], input: 'x', unset: 'HOME', env: ['TMPDIR'] }) };
  const answered = await departures('other', misnamed, directory);
  assert.deepEqual(answered, [
    'the other adapter answers the command "/usr/bin/other", which is no command name',
    'the other adapter answers an `input` that is not the prompt\'s bytes',
    'the other adapter answers no list of variables as `unset`',
    'the other adapter answers no object of variables to set as `env`',
  ]);
});

// A missing or shared limit would route the same evidence incorrectly for one of the providers.
// proves R-EVIDENCE-7
test('1437: each provider declares its prompt limit in bytes or explicitly declares none', () => {
  assert.equal(ADAPTERS.codex.promptLimit, 1048576, 'Codex declares the measured byte bound');
  assert.equal(Object.hasOwn(ADAPTERS.claude, 'promptLimit'), true, 'Claude explicitly declares no measured bound');
  assert.equal(ADAPTERS.claude.promptLimit, undefined);
});

import { parse } from 'acorn';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gitIn } from './git-repository.mjs';

// Each exception names one constructor in one file. Count occurrences so a second
// installation in that constructor also needs classification.
const specialized = [
  ['coordinator-fixtures.mjs', 'world', 'executable', 'codex'],
  ['environment-retry.test.mjs', 'a maker command that never starts records two L1 ends and a clean second workspace', 'writeFileSync', 'claude'],
  ['escalation-once-host.test.mjs', 'world', 'writeFileSync', 'claude'],
  ['guard-probe-kill.test.mjs', 'claude', 'fixture', 'claude'],
  ['guard-probe-kill.test.mjs', 'claudeHanging', 'fixture', 'claude'],
  ['judge-start-verb.mjs', 'judgeVerbWorld', 'fixture', 'codex'],
  ['loop-world-host.test.mjs', 'a no-clock maker whose adapter wraps a refused probe kill as NOT_STARTED defers without charging a host attempt', 'fs.writeFileSync', 'codex'],
  ['judge-head-cleanup.test.mjs', 'failedSession', 'writeFileSync', 'claude'],
  ['maker-dispatch.test.mjs', 'accountAgent', 'writeFileSync', 'claude,codex'],
  ['provider-claude-live.test.mjs', 'claudeAfterPush', 'writeFileSync', 'claude'],
  ['provider-codex-host.test.mjs', 'given a Codex role dispatch through L1, a file the session writes under its TMPDIR lands in the role\'s temporary directory (O93)', 'writeFileSync', 'codex'],
  ['once-host.test.mjs', 'installAgentCli', 'writeFileSync', 'claude'],
  ['run.test.mjs', 'installAgentCli', 'writeFileSync', 'claude'],
  ['run.test.mjs', 'afterAgentRun', 'writeFileSync', 'claude'],
  ['run.test.mjs', 'afterRole', 'writeFileSync', 'claude'],
  ['verb-forge-kill.test.mjs', 'hanging', 'fixture', 'claude'],
  ['worktree-root-inside.test.mjs', 'installAgentCli', 'writeFileSync', 'claude'],
];

function installers(path, text) {
  const remaining = new Set(specialized.filter(([file]) => path === 'test/' + file));
  const unknown = [];
  const literal = (node) => ['claude', 'codex'].includes(node?.value) && node.value;
  function shadow(pattern, bindings) {
    if (!pattern) return;
    switch (pattern.type) {
      case 'Identifier': bindings.delete(pattern.name); break;
      case 'AssignmentPattern': shadow(pattern.left, bindings); break;
      case 'RestElement': shadow(pattern.argument, bindings); break;
      case 'ArrayPattern':
        for (const element of pattern.elements) shadow(element, bindings);
        break;
      case 'ObjectPattern':
        for (const property of pattern.properties) shadow(property.value ?? property, bindings);
        break;
    }
  }
  function visit(node, owner, bindings) {
    if (!node?.type) return;
    if (node.params || node.param) {
      bindings = new Map(bindings);
      for (const param of node.params ?? [node.param]) shadow(param, bindings);
    }
    if (node.type === 'FunctionDeclaration') owner = node.id?.name;
    if (node.type === 'VariableDeclarator' && node.init?.type === 'ArrowFunctionExpression') owner = node.id.name;
    if (node.type === 'ForOfStatement' || node.type === 'ForInStatement') {
      const variable = node.left.declarations?.[0].id ?? node.left;
      const finite = node.type === 'ForOfStatement' && node.right.type === 'ArrayExpression'
        && node.right.elements.map(literal).join(',') === 'claude,codex';
      bindings = new Map(bindings);
      shadow(variable, bindings);
      if (finite && variable.type === 'Identifier') bindings.set(variable.name, { basename: 'claude,codex' });
    }
    const joined = (value) => {
      if (value?.type !== 'CallExpression' || value.callee.name !== 'join') return;
      const last = value.arguments.at(-1);
      return literal(last) || (last?.type === 'Identifier' && bindings.get(last.name)?.basename);
    };
    // An earlier function declaration can close over a later local const.
    let statements;
    if (['Program', 'BlockStatement', 'StaticBlock'].includes(node.type)) statements = node.body;
    if (node.type === 'ForStatement' && node.init) statements = [node.init];
    if (node.type === 'SwitchStatement') {
      // The discriminant runs outside the shared lexical scope of the cases.
      visit(node.discriminant, owner, bindings);
      statements = node.cases.flatMap((branch) => branch.consequent);
    }
    if (statements) {
      bindings = new Map(bindings);
      for (const statement of statements) {
        const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
        if (declaration?.type !== 'VariableDeclaration') continue;
        for (const { id, init } of declaration.declarations) {
          shadow(id, bindings);
          if (id.type === 'Identifier' && declaration.kind === 'const') {
            bindings.set(id.name, { destination: joined(init) });
          }
        }
      }
    }
    if (node.type === 'CallExpression') {
      const [first, second] = node.arguments;
      const call = node.callee;
      const method = call.object?.name === 'fs' && call.property?.name === 'writeFileSync' ? 'fs.writeFileSync' : call.name;
      if (method === 'test') owner = first?.value;
      const destination = (arg) => joined(arg) || (arg?.type === 'Identifier' && bindings.get(arg.name)?.destination);
      let name;
      if (method === 'fixture') name = literal(second);
      if (method === 'renameSync') name = literal(second) || destination(second);
      if (['executable', 'writeFileSync', 'fs.writeFileSync'].includes(method)) name = destination(first);
      if (name && path !== 'test/fake-agent.mjs') {
        const match = [...remaining].find(([, site, sink, agent]) =>
          owner === site && method === sink && name === agent);
        if (!remaining.delete(match)) unknown.push(path + ':' + node.loc.start.line);
      }
    }
    const children = node.type === 'SwitchStatement' ? node.cases : Object.values(node);
    for (const child of children) {
      if (Array.isArray(child)) {
        for (const item of child) visit(item, owner, bindings);
      } else if (child?.type) visit(child, owner, bindings);
    }
  }
  visit(parse(text, { ecmaVersion: 'latest', sourceType: path.endsWith('.cjs') ? 'script' : 'module', locations: true }), '', new Map());
  return unknown;
}

test('agent installers distinguish unknown destinations from the named constructors', () => {
  const path = 'test/unknown.mjs';
  const literal = "\nwriteFileSync(join(bin, 'claude'), body);";
  assert.deepEqual(installers(path, literal), ['test/unknown.mjs:2']);
  assert.deepEqual(installers(path, `for (const name of ['claude', 'codex']) {
    const destination = join(bin, name);
    fs.writeFileSync(destination, body);
  }`), ['test/unknown.mjs:3']);
  assert.deepEqual(installers('test/fake-agent.mjs', literal), []);
  const specialized = "function world() { executable(join(bin, 'codex'), CODEX); }";
  assert.deepEqual(installers('test/coordinator-fixtures.mjs', specialized), []);
  assert.deepEqual(installers(path, specialized), ['test/unknown.mjs:1']);
  assert.deepEqual(installers('test/coordinator-fixtures.mjs', specialized.replace('world', 'other')), ['test/coordinator-fixtures.mjs:1']);
  assert.deepEqual(installers(path, `fixture(dir, 'claude', script);
    renameSync(from, 'codex');
    const target = join(dir, 'codex');
    renameSync(from, target);
    executable(join(dir, 'gh'), code);`), [1, 2, 4].map((line) => path + ':' + line));
});

test('agent installers resolve local bindings before use and respect parameter shadowing', () => {
  const path = 'test/closures.mjs';
  assert.deepEqual(installers(path, `function install() { writeFileSync(target, body); }
    const target = join(dir, 'claude');
    install();`), ['test/closures.mjs:1']);
  assert.deepEqual(installers(path, `const target = join(dir, 'claude');
    function other(target) { writeFileSync(target, body); }
    const put = (target) => executable(target, body);`), []);
});

test('agent installers resolve loop and switch destinations only inside their scopes', () => {
  const path = 'test/scopes.mjs';
  assert.deepEqual(installers(path, `for (const target = join(dir, 'claude'); ready;) {
    writeFileSync(target, body);
    break;
  }
  executable(target, body);
  switch (kind) {
    case 1:
      const dst = join(bin, 'codex');
      executable(dst, body);
  }
  executable(dst, body);`), ['test/scopes.mjs:2', 'test/scopes.mjs:9']);
});

test('finite provider loops retain outer names and respect local shadowing', () => {
  const path = 'test/nested.mjs';
  assert.deepEqual(installers(path, `for (const outer of ['claude', 'codex']) {
    for (const inner of ['claude', 'codex']) {
      writeFileSync(join(dir, outer), body);
      const dst = join(dir, inner);
      executable(dst, body);
    }
    { const outer = 'gh'; executable(join(dir, outer), body); }
    for (const outer of ['gh']) executable(join(dir, outer), body);
    function other(outer) { executable(join(dir, outer), body); }
    try {} catch (outer) { executable(join(dir, outer), body); }
    executable(join(dir, outer), body);
    function defaulted(outer = 'gh') { executable(join(dir, outer), body); }
    { const { name: outer } = other; executable(join(dir, outer), body); }
    { const [outer] = other; executable(join(dir, outer), body); }
  }`), [3, 5, 11].map((line) => path + ':' + line));
});

test('tracked agent installers belong to the shared fake or a named specialized constructor', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const paths = gitIn(root, 'ls-files', '-z', '--', 'test').split('\0')
    .filter((path) => !path.startsWith('test/fixtures/') && /\.[cm]?js$/.test(path));
  assert.ok(paths.includes('test/stub-claude.mjs'));
  assert.deepEqual(paths.flatMap((path) => installers(path, readFileSync(join(root, path), 'utf8'))), []);
});

import { controlledLayout, refuseNativeSpawns } from './provider-codex-fixtures.mjs';
import { spawnSync } from 'node:child_process';
import { checkAuthentication, checkSession, contractStandIn } from './fake-agent.mjs';

test('C1 Claude auth reports the signed-in and signed-out boolean and exit', () =>
  checkAuthentication(ADAPTERS.claude));

test('C2 Claude streams initialization and a terminal result', () =>
  checkSession(ADAPTERS.claude));

test('each contract stand-in reads all of its input, so none fails its writer', () => {
  // A stand-in that ends with input unread can fail the write with EPIPE, whatever it answered.
  // The input is larger than a pipe holds, so the write cannot finish unless the stand-in reads it.
  const input = Buffer.alloc(4 * 1024 * 1024);
  const ran = ['claude', 'codex'].map((name) => {
    const { error, status } = spawnSync(contractStandIn(name), [], { env: { PATH: process.env.PATH }, input });
    return { name, error: error?.code, status };
  });
  assert.deepEqual(ran, [
    { name: 'claude', error: undefined, status: 0 },
    { name: 'codex', error: undefined, status: 0 },
  ]);
});

test('X1 Codex login reports signed-in and signed-out words and exits', () =>
  checkAuthentication(ADAPTERS.codex));

function controlledSession(t, probeOnly) {
  refuseNativeSpawns(t);
  return checkSession(ADAPTERS.codex, { controlled: controlledLayout(t), probeOnly });
}

test('X2 Codex emits a thread and an agent message', (t) => controlledSession(t, false));

test('X3 Codex advertises both skills and disables only the external fixture', (t) => controlledSession(t, true));
