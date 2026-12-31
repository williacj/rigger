// ABOUTME: The provider answers shared by executable and logical agent fixtures.

import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { realHost } from '../src/substrate/host.mjs';
import { repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { basename, dirname, join } from 'node:path';
import { EXIT_IF_WARMING, warmed } from './process-fixtures.mjs';
import { stubGh } from './stub-gh.mjs';

// Explicit answers can model missing or malformed replies unavailable from a healthy CLI.
/**
 * A directory holding an executable named `claude` that records every call it receives and
 * answers `answer`, as `stubGh` builds one named `gh`: `first(path)` puts it ahead of `path`,
 * and `calls()` lists what it was asked.
 *
 * It is `stubGh`'s stand-in under the other name, because the stand-in reads its record and its
 * answer beside its own path, whatever it is called. Unlike `gh`, it is given a prompt on its
 * standard input, so it reads that to its end: a writer to a stand-in that ended first can fail.
 */
export function stubClaude(answer) {
  const stub = stubGh({ ...answer, readsInput: true });
  renameSync(join(stub.dir, 'gh'), join(stub.dir, 'claude'));
  return stub;
}

/**
 * A directory holding an executable named `codex` that records every call it receives and answers
 * `answer`, as `stubClaude` builds one named `claude`.
 */
export function stubCodex(answer) {
  const stub = stubGh({ ...answer, readsInput: true });
  renameSync(join(stub.dir, 'gh'), join(stub.dir, 'codex'));
  return stub;
}

/** `word` quoted for a shell, so it reaches the command as one argument whatever it holds. */
const quoted = (word) => `'${String(word).replaceAll("'", "'\\''")}'`;

export function installClaude(dir, plan, entry) {
  writeFileSync(join(dir, 'claude'), `#!${process.execPath}\n${entry}`);
  // A plan to exec a command under every card installs a shell in its place, which `exec`s the
  // command: the shell path works when a test removes `process.execve` from the stand-in.
  const exec = Object.values(plan['*'] ?? {}).find((act) => act.exec !== undefined)?.exec;
  if (exec !== undefined) writeFileSync(join(dir, 'claude'), `#!/bin/sh\n${EXIT_IF_WARMING}\nexec ${exec.map(quoted).join(' ')}\n`);
  chmodSync(join(dir, 'claude'), 0o755);
  warmed(join(dir, 'claude'));
}

export function installCodex(dir, entry) {
  writeFileSync(join(dir, 'codex'), `#!${process.execPath}\n${entry}`);
  chmodSync(join(dir, 'codex'), 0o755);
}

// Scripted per-role output, exits and indefinite waits let tests control the process boundary.
/** The existing per-card/per-role lookup; an absent act is the existing empty act. */
export const standInAct = (plan, { card, role }) => plan[card]?.[role] ?? {};

/** Existing print/exit decisions, invoked at their original positions through explicit ports. */
export function standInReply(act, { output, exit, keepAlive, registerCleanup }) {
  return {
    print: () => { if (act.print !== undefined) output(act.print); },
    finish: () => {
      if (!act.forever) return exit(act.exit ?? 0);
      const resource = keepAlive();
      if (registerCleanup !== undefined) registerCleanup(resource);
      return resource;
    },
  };
}

/**
 * The skill list `skills`, each an absolute `SKILL.md` path, as `codex debug prompt-input` prints
 * one: a JSON array of model-visible messages whose first, a developer message, holds the
 * `<skills_instructions>` block, with each skill root numbered `rN` in a table and each skill's
 * file written under its root's number. The shape is copied from codex-cli 0.159.2's own answer,
 * recorded at `test/fixtures/codex-prompt-input-0.159.2.json`; a skill's root is the directory two
 * above its `SKILL.md`, as Codex reports `<root>/<name>/SKILL.md`.
 */
export function codexSkillAnswer(skills) {
  const roots = [...new Set(skills.map((path) => dirname(dirname(path))))];
  const text = [
    '<skills_instructions>',
    '## Skills',
    'A skill is a set of local instructions to follow that is stored in a `SKILL.md` file.',
    '### Skill roots',
    ...roots.map((root, at) => `- \`r${at}\` = \`${root}\``),
    '### Available skills',
    ...skills.map((path) => `- ${basename(dirname(path))}: A skill the test names. (file: r${roots.indexOf(dirname(dirname(path)))}/${basename(dirname(path))}/SKILL.md)`),
    '</skills_instructions>',
  ].join('\n');
  return `${JSON.stringify([{ type: 'message', role: 'developer', content: [{ type: 'input_text', text }] }], null, 2)}\n`;
}
// A scripted probe may return invalid JSON, fail or hang. A normal session records input and stays silent.
export const codexProbed = ({ skills = [], answer, exit = 0, hang = false } = {}) => ({ text: answer ?? codexSkillAnswer(skills), exit, hang });

/** Whether `args` are a skill probe: `debug` and `prompt-input` both among them, anywhere. */
export const isCodexProbe = (args) => args.includes('debug') && args.includes('prompt-input');

/** The reply act of a probe answering `probed`: a hang keeps running and prints nothing. */
export const codexProbeAct = ({ text, exit, hang }) => (hang ? { forever: true } : { print: text, exit });

/** What a probe records. */
export const codexProbeRecord = ({ args, cwd, home, pid }) => ({ name: 'codex', probe: true, args, cwd, home, pid });

/** What a session records. */
export const codexSessionRecord = ({ args, cwd, input, home, pid }) => ({ name: 'codex', args, cwd, input, home, pid });

// Only the contract cases request framed sessions. Existing scripted sessions
// still print exactly their plan, including no output for a default Codex run.
function contractAnswer(name, signedIn) {
  if (signedIn !== undefined) {
    if (name === 'claude') return signedIn
      ? { stdout: '{"loggedIn":true}' }
      : { stdout: '{"loggedIn":false}', status: 1 };
    return signedIn
      ? { stderr: 'Logged in using ChatGPT\n' }
      : { stderr: 'Not logged in\n', status: 1 };
  }
  const rows = name === 'claude'
    ? [{ type: 'system', subtype: 'init' }, { type: 'result', result: 'OK' }]
    : [{ type: 'thread.started', thread_id: 'thread-1' },
      { type: 'item.completed', item: { type: 'agent_message', text: 'OK' } }];
  return { stdout: rows.map((row) => JSON.stringify(row)).join('\n') + '\n' };
}

const scratch = () => realpathSync.native(temporaryDirectory('rigger-agent-contract-'));

/** The stand-in agent the contract cases run in place of an installed `name`, by its path. */
export function contractStandIn(name, signedIn) {
  const install = name === 'claude' ? stubClaude : stubCodex;
  return join(install(contractAnswer(name, signedIn)).dir, name);
}

function execute(name, args, cwd, env, input, live, signedIn) {
  const command = live?.command ?? contractStandIn(name, signedIn);
  const request = { args: [...args], input: Buffer.from(input) };
  const result = spawnSync(command, request.args, {
    cwd, env, input: request.input, encoding: 'utf8', timeout: 300_000, maxBuffer: 16 * 1024 * 1024,
  });
  assert.equal(result.error?.code, undefined);
  assert.equal(result.signal, null);
  return { request, result };
}

// Parse privately. A malformed real response may contain account information.
function json(text) {
  try { return JSON.parse(text); } catch { assert.fail('expected a JSON provider response'); }
}

export function checkAuthentication(adapter, live) {
  const claude = adapter.name === 'claude';
  const [name, ...args] = adapter.auth;
  assert.deepEqual(adapter.auth, claude ? ['claude', 'auth', 'status', '--json'] : ['codex', 'login', 'status']);
  const cwd = scratch();
  for (const signedIn of [true, false]) {
    const env = { ...live?.env, PATH: process.env.PATH };
    if (!signedIn) {
      delete env.USER;
      env.HOME = scratch();
      env[claude ? 'CLAUDE_CONFIG_DIR' : 'CODEX_HOME'] = scratch();
    }
    const { result, request } = execute(name, args, cwd, env, '', live, signedIn);
    assert.equal(result.status, signedIn ? 0 : 1);
    assert.deepEqual(request.args, args);
    assert.equal(request.input.length, 0);
    if (claude) {
      const value = json(result.stdout).loggedIn;
      assert.equal(typeof value, 'boolean');
      assert.equal(value, signedIn, 'C1 loggedIn');
    } else {
      // Codex can warn about helper binaries in the temporary home before its status line.
      const lines = result.stderr.trimEnd().split('\n').filter((line) => !line.startsWith('WARNING:'));
      assert.equal(lines.length, 1);
      const [line] = lines;
      if (signedIn) assert.ok(line.startsWith('Logged in using '), 'X1 signed-in answer');
      else assert.ok(line === 'Not logged in', 'X1 signed-out answer');
    }
    assert.equal(adapter.signedIn(result), signedIn);
  }
}

const disabled = ['plugins', 'apps', 'browser_use', 'browser_use_external', 'browser_use_full_cdp_access',
  'computer_use', 'in_app_browser'].flatMap((feature) => ['--disable', feature]);

function skill(root, name) {
  const dir = join(root, '.agents', 'skills', name);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 'SKILL.md');
  writeFileSync(path, '---\nname: ' + name + '\ndescription: A local contract fixture.\n---\nReply OK.\n');
  return path;
}

// Observe the adapter's actual probe before its directory filter. Restrict
// the child's HOME to the fixture even when using the installed executable.
function probeHost(live, home, skills, probe, controlled) {
  const host = live ? realHost : controlled.host;
  if (!live) controlled.onPath({ skills });
  return {
    ...host,
    spawn(program, args, options) {
      if (program !== 'codex') return host.spawn(program, args, options);
      probe.args = [...args];
      probe.home = options.env.CODEX_HOME;
      const env = { ...live?.env, HOME: home, CODEX_HOME: probe.home, PATH: process.env.PATH };
      const child = host.spawn(live?.command ?? program, args, { ...options, env });
      child.stdout.on('data', (chunk) => probe.chunks.push(chunk));
      child.once('exit', (code) => { probe.exit = code; });
      return child;
    },
  };
}

function checkSkills(probe, session, directory, inside, outside) {
  assert.equal(probe.exit, 0);
  assert.deepEqual(probe.args, ['-C', directory, ...disabled, 'debug', 'prompt-input']);
  assert.equal(probe.home, session.env.CODEX_HOME);
  const messages = json(Buffer.concat(probe.chunks).toString());
  const block = messages.flatMap((message) => message.content ?? [])
    .find((part) => part.text?.includes('<skills_instructions>'))?.text;
  assert.ok(block, 'X3 skills block');
  const roots = new Map([...block.matchAll(/^- `(r\d+)` = `(.+)`$/gm)].map(([, id, root]) => [id, root]));
  const paths = [...block.matchAll(/\(file: (r\d+)\/(.+)\)$/gm)].map(([, id, file]) => join(roots.get(id), file));
  assert.ok(paths.includes(inside), 'X3 repository skill advertised');
  assert.ok(paths.includes(outside), 'X3 external skill advertised');
  const entries = session.args.filter((arg) => arg.startsWith('skills.config='));
  assert.equal(entries.length, 1);
  assert.ok(entries[0].includes('{path = ' + JSON.stringify(outside) + ', enabled = false}'), 'X3 external skill disabled');
  assert.ok(!entries[0].includes(JSON.stringify(inside)), 'X3 repository skill retained');
}

export async function checkSession(adapter, { live, controlled, probeOnly = false } = {}) {
  const prompt = 'Reply only OK. Do not use tools or access files.\n';
  const directory = repositoryAt(join(scratch(), 'repo'), { 'agent.md': 'Reply OK without tools.\n' });
  const env = { ...live?.env, PATH: process.env.PATH };
  const codex = adapter.name === 'codex';
  const probe = { chunks: [] };
  if (codex) env.HOME = scratch();
  const skills = codex && probeOnly ? [skill(directory, 'local-contract'), skill(env.HOME, 'external-contract')] : [];
  const session = await adapter.invocation({
    agent: 'agent.md', tier: 'standard', prompt, directory, scratch: scratch(), environment: env,
    emitter: { emit() {} }, host: codex ? probeHost(live, env.HOME, skills, probe, controlled) : undefined,
  });
  assert.equal(session.command, adapter.name);
  assert.deepEqual(session.input, Buffer.from(prompt));
  if (codex) {
    assert.deepEqual(session.args.slice(0, 4), ['exec', '--json', '-C', directory]);
    const at = session.args.indexOf('--disable');
    assert.deepEqual(session.args.slice(at, at + disabled.length), disabled);
    if (probeOnly) return checkSkills(probe, session, directory, ...skills);
  } else {
    assert.deepEqual(session.args.slice(0, 5), ['-p', '--output-format', 'stream-json', '--verbose', '--include-hook-events']);
    assert.ok(session.args.includes('--no-session-persistence'));
  }
  for (const key of session.unset) delete env[key];
  const { request, result } = execute(session.command, session.args, directory,
    { ...env, ...session.env }, session.input, live);
  assert.deepEqual(request.args, session.args);
  assert.deepEqual(request.input, Buffer.from(prompt));
  assert.equal(result.status, 0);
  const events = result.stdout.trim().split('\n').map(json);
  if (codex) {
    assert.ok(events.some((e) => e.type === 'thread.started' && typeof e.thread_id === 'string' && e.thread_id.length > 0));
    assert.ok(events.some((e) => e.item?.type === 'agent_message' && typeof e.item.text === 'string' && e.item.text.length > 0));
  } else {
    assert.ok(events.some((e) => e.type === 'system' && e.subtype === 'init'));
    assert.ok(events.at(-1)?.type === 'result' && typeof events.at(-1).result === 'string');
  }
}
