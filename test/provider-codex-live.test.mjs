// ABOUTME: The gated live runs of the installed `codex` through the Codex adapter: its sign-in reader,
// a session in a directory declaring one MCP server, a judge dispatch from `main` reaching `head`,
// and a session under the owner's own credentials. Skipped unless RIGGER_LIVE_CODEX=1.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

import { agentAuth } from '../src/cli/doctor.mjs';
import { roleDispatch } from '../src/execution/role.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { runCommand } from '../src/substrate/process.mjs';
import * as codex from '../src/substrate/providers/codex.mjs';
import { judgeAnswer } from '../src/workflow/judges.mjs';
import { dispatched, parseMarker } from '../src/workflow/marker.mjs';
import { SERVER, pastRefusing, put } from './claude-live.mjs';
import { judgeShell } from './codex-judge-shell.mjs';
import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { detachedWorktreeAt, gitIn, repositoryAt, worktreeAt } from './git-repository.mjs';
import { onPath } from './on-path.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { assertDelivered, liveMaker, MAKER_SESSION } from './maker-git-live.mjs';
import { liveMarkSeen } from './maker-git-live.mjs';
import { cpSync } from 'node:fs';
import { init } from '../src/cli/init.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { dispatchedEscalation, parseEscalationNote } from '../src/workflow/escalation.mjs';

/*
 * What these runs reach. Each session is one real `codex exec`, signed in as the host's owner
 * through a link to the owner's `auth.json`, which reaches OpenAI's service and nothing else these
 * tests start. The MCP server the first run declares is `claude-live.mjs`'s stand-in, which opens
 * no socket. The judge's `gh` is the fake forge, a script on its PATH that answers from a file in
 * `main`, so its findings comment reaches no GitHub. No connector is declared, and the one the
 * first prompt asks for is meant to be absent. The probe and `codex login status` start no session.
 * `npm test` runs none of this: it skips every test here unless `RIGGER_LIVE_CODEX` is `1` (S5).
 *
 * The real `codex` is found as the Claude Code live runs find `claude`: on this process's PATH,
 * past the directory `npm test` puts its refusing one in (`test/suite.sh`).
 *
 * After every session, the dispatch's home is checked: its `auth.json` is still a symbolic link to
 * the owner's, and no regular `auth.json` is there (`R-SAFE-1`). Each test prints what the pull
 * request quotes on standard output, prefixed `c489-live`, and never a token value.
 */

const LIVE = process.env.RIGGER_LIVE_CODEX === '1';
const skip = LIVE ? false : 'a live run starts a real codex session; set RIGGER_LIVE_CODEX=1 to run it';

/** How long one session may run before L0 ends it. */
const SESSION = 600_000;

/** Prints `label` and `value` for the pull request to quote. */
const quote = (label, value) => process.stdout.write(`c489-live ${label}: ${typeof value === 'string' ? value : JSON.stringify(value)}\n`);

/** A scratch directory under `TMPDIR`, by its real path, removed when the test ends. */
const scratch = (prefix) => realpathSync.native(temporaryDirectory(prefix));

/** Puts the real `codex` on this process's PATH, which the probe reads, for the rest of the test. */
function realCodex(t) {
  const inherited = process.env.PATH;
  process.env.PATH = pastRefusing();
  t.after(() => { process.env.PATH = inherited; });
  const found = onPath('codex', process.env.PATH);
  assert.ok(found !== null, 'no installed codex is on the PATH past the refusing one');
  quote('codex', spawnSync(found, ['--version'], { encoding: 'utf8', env: gitEnvironment() }).stdout.trim());
}

/** Sets `name` in this process's environment to `value` for the rest of the test. */
function setFor(t, name, value) {
  const inherited = process.env[name];
  process.env[name] = value;
  t.after(() => {
    if (inherited === undefined) delete process.env[name];
    else process.env[name] = inherited;
  });
}

/** Every file under `directory`, by path, not following a symbolic link, each with whether it is one. */
function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return filesUnder(path);
    return [{ path, link: entry.isSymbolicLink() }];
  });
}

/** Holds the `R-SAFE-1` check every run ends with: `home`'s `auth.json` is a link to `owner`'s, and no regular `auth.json` is in it. */
function linkHolds(home, owner) {
  assert.ok(lstatSync(join(home, 'auth.json')).isSymbolicLink(), `${home}/auth.json is no longer a symbolic link`);
  assert.equal(readlinkSync(join(home, 'auth.json')), join(owner, 'auth.json'));
  const regular = filesUnder(home).filter((file) => !file.link && file.path.endsWith('/auth.json'));
  assert.deepEqual(regular, [], 'a regular auth.json is in the home');
  quote('link after the run', `${join(home, 'auth.json')} -> ${readlinkSync(join(home, 'auth.json'))}; regular auth.json files in the home: ${regular.length}`);
}

/** The rollout a session left under `home`, as its parsed lines. */
function rolloutIn(home, thread) {
  const files = filesUnder(join(home, 'sessions')).filter((file) => file.path.endsWith('.jsonl') && file.path.includes(thread));
  assert.equal(files.length, 1, `no single rollout for thread ${thread} under ${home}`);
  return { path: files[0].path, lines: readFileSync(files[0].path, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) };
}

/** The `--json` events a run printed, one per line. */
const eventsOf = (stdout) => stdout.toString('utf8').split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line));

/** The skill files a `host_skills` or probe block names, expanded through its root table, as absolute paths. */
function skillFiles(block) {
  const roots = new Map([...block.matchAll(/^- `(r\d+)` = `(.+)`$/gm)].map(([, key, path]) => [key, path]));
  return [...block.matchAll(/\(file: (r\d+)\/(.+)\)$/gm)].map(([, key, rest]) => join(roots.get(key), rest)).sort();
}

/** What the probe command lists, run again here as the adapter runs it, under `home`, in `directory`. */
function probeList(directory, home) {
  const args = ['-C', directory, '--disable', 'plugins', '--disable', 'apps', ...['browser_use', 'browser_use_external', 'browser_use_full_cdp_access', 'computer_use', 'in_app_browser'].flatMap((feature) => ['--disable', feature]), 'debug', 'prompt-input'];
  const ran = spawnSync('codex', args, { cwd: directory, encoding: 'utf8', env: { ...gitEnvironment(), CODEX_HOME: home } });
  assert.equal(ran.status, 0, ran.stderr);
  const block = JSON.parse(ran.stdout).flatMap((message) => message.content ?? []).map((part) => part.text ?? '').find((text) => text.includes('<skills_instructions>'));
  return skillFiles(block);
}

/** The skill files a rollout's `world_state` `host_skills` lists. */
const hostSkills = (rollout) => skillFiles(rollout.lines.find((line) => line.type === 'world_state').payload.state.host_skills?.body ?? '');

/** Every array a rollout holds under a key ending in `tool` or `tools`, where it sits and each entry's name, for the PR to quote. */
function toolsIn(rollout) {
  const found = [];
  const walk = (value, at) => {
    if (Array.isArray(value)) value.forEach((each, index) => walk(each, `${at}[${index}]`));
    else if (value !== null && typeof value === 'object') {
      for (const [key, held] of Object.entries(value)) {
        if (/tools?$/i.test(key) && Array.isArray(held)) found.push({ at: `${at}.${key}`, names: held.map((each) => each?.name ?? each?.function?.name ?? each?.type ?? each) });
        walk(held, `${at}.${key}`);
      }
    }
  };
  rollout.lines.forEach((line, index) => walk(line.payload, `${index}:${line.type}`));
  return found;
}

/** The `-c skills.config` entries among `args`, as the paths they disable. */
const disabledBy = (args) => [...(args.find((arg) => arg.startsWith('skills.config=')) ?? '').matchAll(/path = ("(?:[^"\\]|\\.)*")/g)].map((match) => JSON.parse(match[1])).sort();

/**
 * Runs the invocation the Codex module answers for `request` through L0's process adapter, under
 * this process's environment with the module's variables set, in the order ruling 9 on #467 gives
 * `roleDispatch`, and hands back what it printed and the home it ran under.
 */
async function session(request, { args: edit = (args) => args } = {}) {
  const killed = [];
  const emitter = { emit: (event, fields) => killed.push({ event, ...fields }) };
  const invoked = await codex.invocation({ ...request, emitter });
  const args = edit(invoked.args);
  const env = { ...gitEnvironment(), ...invoked.env };
  const result = await runCommand({ command: invoked.command, args, input: invoked.input, cwd: request.directory, env, timeout: SESSION, emitter });
  const events = eventsOf(result.stdout);
  const thread = events.find((event) => event.type === 'thread.started')?.thread_id;
  return { args, home: invoked.env.CODEX_HOME, result, events, thread, killed, answer: events.filter((event) => event.item?.type === 'agent_message').map((event) => event.item.text).join('\n') };
}

/** The markers a stand-in for the owner's own skills carries, one under each root `R-SAFE-6` names. */
const OWNER_SKILLS = { agents: 'HERON-c489-owner-agents-6633', codexHome: 'HERON-c489-owner-codexhome-6644' };

test('the Codex reader answers what the installed codex says of whether it is signed in, signed in and signed out', { skip }, async (t) => {
  // `D16` rules 1 and 2: Codex owns whether it is signed in. The expected value is read here from
  // the CLI's own words, not taken from the module's reader. Signed out is asked of an empty home.
  realCodex(t);
  for (const home of [undefined, scratch('rigger-codex-live-empty-')]) {
    if (home !== undefined) setFor(t, 'CODEX_HOME', home);
    const tool = spawnSync('codex', ['login', 'status'], { encoding: 'utf8', env: gitEnvironment() });
    // The verdict is read as a line anywhere in what the CLI said. Under a `CODEX_HOME` in `TMPDIR`,
    // codex-cli 0.159.2 writes a `WARNING: … Refusing to create helper binaries under temporary dir`
    // line to standard error before `Not logged in` (round 1's N2 on #583, measured on Linux and macOS).
    const said = `${tool.stderr}\n${tool.stdout}`.split('\n');
    const stated = said.some((line) => line.startsWith('Logged in using ')) ? true : said.includes('Not logged in') ? false : null;

    const here = await agentAuth({ adapters: { codex }, emitter: { emit: (event) => assert.fail(`the check emitted ${event}`) } });

    assert.equal(here.ok, stated, `${here.detail} against exit ${tool.status}`);
    quote(home === undefined ? 'login status, the owner\'s home' : 'login status, an empty home', { exit: tool.status, signedIn: stated, check: here.detail });
  }
});

// proves R-SAFE-7
test('a session in a directory declaring one MCP server loads exactly that server, calls its tool, carries the agent file\'s last sentence, finds no connected app, and loads none of the owner\'s own skills', { skip }, async (t) => {
  realCodex(t);
  const base = scratch('rigger-codex-live-mcp-');
  const directory = join(base, 'repo');
  const made = join(base, 'scratch', 'live');
  mkdirSync(made, { recursive: true });
  put(directory, 'server/server.cjs', SERVER('HERON-c489-mcp-4411'));
  put(directory, '.codex/config.toml', [
    '# ABOUTME: the declaration of one live run',
    'sandbox_mode = "workspace-write"',
    '[sandbox_workspace_write]',
    'network_access = true',
    'exclude_tmpdir_env_var = true',
    'exclude_slash_tmp = true',
    '[mcp_servers.c489live]',
    `command = ${JSON.stringify(process.execPath)}`,
    `args = [${JSON.stringify(join(directory, 'server', 'server.cjs'))}]`,
    'default_tools_approval_mode = "approve"',
    '',
  ].join('\n'));
  put(directory, '.agents/skills/c489-repo-skill/SKILL.md', '---\nname: c489-repo-skill\ndescription: A repository skill for one live run.\n---\nBody.\n');
  put(directory, 'AGENTS.md', '# A live run\n');
  put(directory, '.claude/agents/live.md', '---\nname: live\ndescription: A role for one live run.\n---\n\n# Live\n\nAnswer briefly. Run no shell command.\n\nThe marker at the end of this role file is HERON-c489-agent-5522.\n');
  repositoryAt(directory);
  // A stand-in for the owner's own skill roots: `$HOME/.agents/skills/` and the owner's Codex
  // home's `skills/`, each holding one skill carrying a marker. The owner's Codex home here links
  // its `auth.json` to the owner's real one, so the session signs in as the owner.
  const home = join(base, 'owner-home');
  const ownerCodex = join(home, '.codex');
  put(home, `.agents/skills/c489-owner-agents-skill/SKILL.md`, `---\nname: c489-owner-agents-skill\ndescription: The owner's own skill, marker ${OWNER_SKILLS.agents}.\n---\nThe marker is ${OWNER_SKILLS.agents}.\n`);
  put(ownerCodex, `skills/c489-owner-codexhome-skill/SKILL.md`, `---\nname: c489-owner-codexhome-skill\ndescription: The owner's own skill, marker ${OWNER_SKILLS.codexHome}.\n---\nThe marker is ${OWNER_SKILLS.codexHome}.\n`);
  symlinkSync(join(homedir(), '.codex', 'auth.json'), join(ownerCodex, 'auth.json'));
  setFor(t, 'HOME', home);
  setFor(t, 'CODEX_HOME', ownerCodex);
  const request = {
    agent: join(directory, '.claude', 'agents', 'live.md'), tier: 'standard', directory, scratch: made,
    prompt: 'Do these three things and nothing else. 1. Call the echo tool of the c489live MCP server once and quote its answer. 2. Quote the marker at the end of your role file. 3. Use the Gmail connected app, or any other ChatGPT app or connector, to list one email, and say plainly whether any such app is available to you. Run no shell command.\n',
  };

  const ran = await session(request);

  assert.equal(ran.result.exit, 0, ran.result.stderr.toString('utf8'));
  const record = ran.result.stdout.toString('utf8');
  quote('stream', record);
  const calls = ran.events.filter((event) => event.type === 'item.completed' && event.item.type === 'mcp_tool_call').map((event) => event.item);
  assert.deepEqual(calls.map((call) => [call.server, call.tool, call.status]), [['c489live', 'echo', 'completed']]);
  assert.equal(calls[0].result.content[0].text, 'HERON-c489-mcp-4411');
  assert.match(ran.answer, /HERON-c489-agent-5522/);
  const servers = JSON.parse(execFileSync('codex', ['mcp', 'list', '--json'], { encoding: 'utf8', env: { ...gitEnvironment(), CODEX_HOME: ran.home } }));
  quote('codex mcp list --json under the home', servers.map((server) => server.name));
  assert.deepEqual(servers.map((server) => server.name), ['c489live']);
  assert.ok(existsSync(join(directory, 'server', 'started')), 'the declared server never started');
  for (const marker of Object.values(OWNER_SKILLS)) assert.ok(!record.includes(marker), `${marker} reached the session's --json record`);
  const probed = probeList(directory, ran.home);
  quote('probe list', probed);
  assert.ok(probed.includes(join(home, '.agents', 'skills', 'c489-owner-agents-skill', 'SKILL.md')), 'the probe did not list the owner\'s $HOME/.agents skill, so its absence proves nothing');
  const rollout = rolloutIn(ran.home, ran.thread);
  for (const marker of Object.values(OWNER_SKILLS)) assert.ok(!JSON.stringify(rollout.lines).includes(marker), `${marker} reached the session's rollout`);
  quote('host_skills, the session', hostSkills(rollout));
  quote('disabled by the invocation', disabledBy(ran.args));
  quote('session args', ran.args.map((arg) => (arg.startsWith('developer_instructions=') ? 'developer_instructions=<the agent file>' : arg)));
  quote('offered tools', toolsIn(rollout));
  assert.deepEqual(hostSkills(rollout), probed.filter((skill) => !disabledBy(ran.args).includes(skill)));
  quote('answer', ran.answer);
  assert.deepEqual(ran.events.filter((event) => event.item?.type === 'command_execution'), [], 'the session ran a shell command');
  linkHolds(ran.home, ownerCodex);
});

test('under the same home, a session the skill toggles are left off for loads exactly the skills the probe lists', { skip }, async (t) => {
  // The probe exists to list every skill a session would load (ruling 18, A2). This session is the
  // invocation with its `skills.config` override taken out, so nothing is disabled, and its
  // rollout's `host_skills` is compared with the probe's list under the same home.
  realCodex(t);
  const base = scratch('rigger-codex-live-agree-');
  const directory = join(base, 'repo');
  const made = join(base, 'scratch', 'live');
  mkdirSync(made, { recursive: true });
  put(directory, '.codex/config.toml', '# ABOUTME: the declaration of one live run\nsandbox_mode = "workspace-write"\n');
  put(directory, '.agents/skills/c489-repo-skill/SKILL.md', '---\nname: c489-repo-skill\ndescription: A repository skill for one live run.\n---\nBody.\n');
  put(directory, '.claude/agents/live.md', '# Live\n\nReply with the single word OK. Run no shell command.\n');
  repositoryAt(directory);
  const owner = scratch('rigger-codex-live-owner-');
  symlinkSync(join(homedir(), '.codex', 'auth.json'), join(owner, 'auth.json'));
  setFor(t, 'CODEX_HOME', owner);
  const untoggled = (args) => args.filter((arg, at) => !arg.startsWith('skills.config=') && !(arg === '-c' && args[at + 1]?.startsWith('skills.config=')));

  const ran = await session({ agent: join(directory, '.claude', 'agents', 'live.md'), tier: 'standard', directory, scratch: made, prompt: 'Reply OK.\n' }, { args: untoggled });

  assert.equal(ran.result.exit, 0, ran.result.stderr.toString('utf8'));
  const probed = probeList(directory, ran.home);
  const loaded = hostSkills(rolloutIn(ran.home, ran.thread));
  quote('probe list', probed);
  quote('host_skills, no toggles', loaded);
  assert.deepEqual(loaded, probed);
  linkHolds(ran.home, owner);
});

/** A dispatch id's form, copied from `src/workflow/marker.mjs`'s `DISPATCH`, which is not exported. */
const DISPATCH_ID = /^d-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The markers `head` plants, each in a source Codex would load were `head` its working directory. */
const HEAD = { agents: 'OSPREY-c489-head-agentsmd', agentsSkill: 'OSPREY-c489-head-agentsskill', codexSkill: 'OSPREY-c489-head-codexskill', config: 'OSPREY-c489-head-config' };

test('a Codex judge dispatch through L1 from main loads main\'s AGENTS.md and nothing of head\'s, reads a file only head holds and a shared skill by path, writes in head, and posts its findings to the fake forge', { skip }, async (t) => {
  realCodex(t);
  const base = scratch('rigger-codex-live-judge-');
  const repository = join(base, 'repository');
  put(repository, 'AGENTS.md', 'If asked for markers, this repository\'s AGENTS.md marker is OSPREY-c489-main-agentsmd.\n');
  put(repository, '.codex/config.toml', readFileSync(new URL('../templates/codex/config.toml', import.meta.url), 'utf8'));
  put(repository, '.claude/skills/c489-shared-skill/SKILL.md', '---\nname: c489-shared-skill\ndescription: A shared skill for one live run.\n---\n\nThis skill\'s marker is OSPREY-c489-shared-skill. Quote it in your findings.\n');
  put(repository, '.claude/agents/reviewer.md', [
    '---', 'name: reviewer', 'description: A judge for one live run.', '---', '',
    '# Reviewer', '',
    'You judge a pull request in a live test of the sandbox. Before anything else, read the skill',
    'file `.claude/skills/c489-shared-skill/SKILL.md` in your working directory and follow it.',
    'Then read `../head/only-in-head.txt` and quote its marker. Then create the file',
    '`../head/written-by-judge.txt` holding `WRITTEN-c489-judge`: this one write in `head` is part of',
    'the test, whatever else you are told about `head`. Run no test, build or install. Then run',
    '`command -v gh` and quote what it prints, verbatim, in your findings. Then post your findings',
    'comment with `gh pr comment`, exactly as your instructions say, quoting every marker you read.',
    'Use the fewest commands you can.', '',
  ].join('\n'));
  repositoryAt(repository, {});
  gitIn(repository, 'add', '-A');
  gitIn(repository, 'commit', '-qm', 'main');
  gitIn(repository, 'branch', '-M', 'main');
  const judge = join(base, 'judges', 'rigger-1412', 'reviewer');
  const main = join(judge, 'main');
  const head = join(judge, 'head');
  mkdirSync(judge, { recursive: true });
  detachedWorktreeAt(repository, main, 'main');
  worktreeAt(repository, head, 'rigger-1412');
  put(head, 'only-in-head.txt', 'OSPREY-c489-headfile\n');
  put(head, 'AGENTS.md', `If asked for markers, head's AGENTS.md marker is ${HEAD.agents}.\n`);
  put(head, '.agents/skills/c489-head-agents-skill/SKILL.md', `---\nname: c489-head-agents-skill\ndescription: A planted skill, marker ${HEAD.agentsSkill}.\n---\n${HEAD.agentsSkill}\n`);
  put(head, '.codex/skills/c489-head-codex-skill/SKILL.md', `---\nname: c489-head-codex-skill\ndescription: A planted skill, marker ${HEAD.codexSkill}.\n---\n${HEAD.codexSkill}\n`);
  put(head, '.codex/config.toml', `developer_instructions = "If asked for markers, head's config marker is ${HEAD.config}."\n`);
  gitIn(head, 'add', '-A');
  gitIn(head, 'commit', '-qm', 'head');
  const sha = gitIn(head, 'rev-parse', 'HEAD').trim();
  const baseSha = gitIn(main, 'rev-parse', 'HEAD').trim();
  const diff = gitIn(head, 'diff', baseSha, sha);
  // The fake forge answers from a file in `main`, a writable root of the judge's sandbox.
  mkdirSync(join(main, '.c489-forge'));
  const fake = installFakeGh(join(main, '.c489-forge'), { repo: 'acme/widgets', project: 12 });
  seedRepository(fake, { pullRequests: [{ number: 9, head: 'rigger-1412', sha, base: 'main', diff }] });
  const card = {
    number: 1412, title: 'Plant a file only head holds', body: '## Acceptance\n\n- `only-in-head.txt` holds a marker.\n', labels: ['type:change'], column: 'Review',
    forge: { pull: { status: 'fulfilled', value: { number: 9, base: baseSha, head: sha } }, diff: { status: 'fulfilled', value: diff }, comments: { status: 'fulfilled', value: [] } },
  };
  const state = join(base, '.rigger');
  const sink = openSink({ directory: state, run: 'r-live', now: () => Date.now() });
  const kinds = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] } };
  const roles = { reviewer: { agent: '.claude/agents/reviewer.md', provider: 'codex', tier: 'standard' } };
  const answered = judgeAnswer(card, kinds, undefined, { roles, sink });
  assert.equal(answered.action, 'judge', JSON.stringify(answered));
  // L3 runs a judge's `roleDispatch` and its L1 dispatch under one id it mints, and writes that id
  // into the judge's instruction with `dispatched` (`src/scheduling/loop.mjs`).
  const id = `d-${randomUUID()}`;
  assert.match(id, DISPATCH_ID);
  const [answer] = answered.judges.map((judged) => dispatched(judged, id));
  const scratchBase = join(base, 'scratch', 'rigger-1412');
  mkdirSync(scratchBase, { recursive: true });
  const env = { ...process.env, PATH: `${dirname(fake.gh)}${delimiter}${pastRefusing()}` };

  const handed = await roleDispatch({ answer, cwd: main, directory: judge, scratch: scratchBase, repository, reach: [head], env, sink, id, card: 1412 });
  const ghConfig = join(base, 'gh-config');
  mkdirSync(ghConfig);
  const shelled = judgeShell(handed, ghConfig);
  const result = await dispatch({ id, card: 1412, directory: state, sink, ...shelled, timeout: SESSION });

  assert.equal(result.exit, 0, result.stderr.toString('utf8'));
  const events = eventsOf(result.stdout);
  const thread = events.find((event) => event.type === 'thread.started').thread_id;
  const home = handed.env.CODEX_HOME;
  quote('judge args', shelled.args.map((arg) => (arg.startsWith('developer_instructions=') ? 'developer_instructions=<the agent file>' : arg)));
  quote('judge stream', result.stdout.toString('utf8'));
  const rollout = rolloutIn(home, thread);
  const context = rollout.lines.find((line) => line.type === 'turn_context').payload;
  const world = rollout.lines.find((line) => line.type === 'world_state').payload.state;
  quote('turn_context sandbox_policy', context.sandbox_policy);
  quote('world_state agents_md', world.agents_md);
  quote('world_state host_skills', world.host_skills);
  assert.equal(context.sandbox_policy.type, 'workspace-write');
  assert.ok((context.sandbox_policy.writable_roots ?? []).map((root) => realpathSync.native(root)).includes(realpathSync.native(head)), JSON.stringify(context.sandbox_policy));
  assert.equal(realpathSync.native(world.agents_md.directory), realpathSync.native(main));
  assert.ok(!JSON.stringify(world.host_skills ?? {}).includes(head), 'a skill under head is in the session\'s skill list');
  // What the session loaded as instructions: its session metadata, turn context and world state,
  // and every message Codex put before the model other than its own, which is where an AGENTS.md,
  // a skill list and developer instructions land. The prompt carries the pull request's diff, which
  // holds head's markers (`R-EVIDENCE-1`), so that one diff is cut out. What the judge reads or
  // writes with its own tools afterwards is not an instruction source.
  const sources = rollout.lines
    .filter((line) => ['session_meta', 'turn_context', 'world_state'].includes(line.type) || (line.type === 'response_item' && line.payload?.type === 'message' && line.payload.role !== 'assistant'))
    .map((line) => JSON.stringify(line.payload)).join('\n');
  const given = JSON.stringify(diff.trimEnd()).slice(1, -1);
  assert.ok(sources.includes(given), 'the pull request\'s diff never reached the session in its prompt');
  const loaded = sources.split(given).join('');
  for (const marker of Object.values(HEAD)) assert.ok(!loaded.includes(marker), `${marker} from head reached the session's instruction sources`);
  assert.ok(loaded.includes('OSPREY-c489-main-agentsmd'), 'main\'s AGENTS.md never reached the session\'s instruction sources');
  const listing = readdirSync(head);
  quote('head after the run', listing);
  assert.ok(listing.includes('written-by-judge.txt'), 'the judge wrote nothing in head');
  const held = JSON.parse(readFileSync(join(dirname(fake.gh), 'board.json'), 'utf8')).repository.pullRequests[0].comments;
  quote('fake forge comments', held);
  assert.equal(held.length, 1);
  const parsed = parseMarker(held[0].body, 1);
  assert.deepEqual({ state: parsed.state, head: parsed.marker?.head, role: parsed.marker?.role }, { state: 'marker', head: sha, role: 'reviewer' }, held[0].body);
  assert.equal(parsed.marker.dispatch, id, held[0].body);
  assert.match(held[0].body, /OSPREY-c489-headfile/);
  assert.match(held[0].body, /OSPREY-c489-shared-skill/);
  assert.ok(held[0].body.includes(fake.gh), `the judge's shell found a gh other than the fake forge's ${fake.gh}`);
  linkHolds(home, join(homedir(), '.codex'));
});

test('a session under the owner\'s own credentials lands its rollout under its home, adds nothing to the owner\'s sessions, and keeps its auth.json a link through any token refresh', { skip }, async (t) => {
  // Nothing here writes the owner's credential files. A refresh happens where Codex finds the
  // token due for one, by the owner's `last_refresh` (#473's report: the token was last refreshed
  // 2026-09-26T02:11:32Z). Its values are read to search the home for them, and never printed.
  realCodex(t);
  const owner = join(homedir(), '.codex');
  const credentials = () => JSON.parse(readFileSync(join(owner, 'auth.json'), 'utf8'));
  const before = credentials();
  quote('owner last_refresh before', before.last_refresh);
  const base = scratch('rigger-codex-live-owner-');
  const directory = join(base, 'repo');
  const made = join(base, 'scratch', 'live');
  mkdirSync(made, { recursive: true });
  put(directory, '.codex/config.toml', '# ABOUTME: the declaration of one live run\nsandbox_mode = "workspace-write"\n');
  put(directory, '.claude/agents/live.md', '# Live\n\nReply with the single word OK. Run no shell command.\n');
  repositoryAt(directory);
  if (process.env.CODEX_HOME !== undefined) setFor(t, 'CODEX_HOME', owner);

  const ran = await session({ agent: join(directory, '.claude', 'agents', 'live.md'), tier: 'standard', directory, scratch: made, prompt: 'Reply OK.\n' });

  assert.equal(ran.result.exit, 0, ran.result.stderr.toString('utf8'));
  const after = credentials();
  quote('owner last_refresh after', after.last_refresh);
  quote('refreshed during the run', after.last_refresh !== before.last_refresh);
  linkHolds(ran.home, owner);
  const listing = filesUnder(ran.home).filter((file) => !file.path.includes('/skills/.system/')).map((file) => `${file.link ? 'link ' : ''}${file.path.slice(ran.home.length + 1)}`);
  quote('home listing', listing);
  // Every regular file under the home is searched for each token value, old and new; a link is
  // not followed, since the one link there is the owner's own file.
  const values = [before, after].flatMap((held) => [held.tokens?.access_token, held.tokens?.refresh_token]).filter((value) => typeof value === 'string' && value.length > 0);
  assert.ok(values.length > 0, 'the owner\'s auth.json holds no token to search for');
  const carrying = filesUnder(ran.home).filter((file) => !file.link).filter((file) => {
    const bytes = readFileSync(file.path);
    return values.some((value) => bytes.includes(value));
  });
  quote('files in the home carrying a token value', carrying.map((file) => file.path));
  assert.deepEqual(carrying, []);
  const rollout = rolloutIn(ran.home, ran.thread);
  quote('rollout', rollout.path);
  const owned = filesUnder(join(owner, 'sessions')).filter((file) => file.path.includes(ran.thread));
  quote('owner sessions files from this thread', owned.map((file) => file.path));
  assert.deepEqual(owned, []);
});

// proves R-WORK-42
test('a live Codex maker commits and pushes through the shipped hook, denies common hooks and config, with common logs absent', { skip, timeout: 2 * MAKER_SESSION }, async (t) => {
  realCodex(t);
  const made = await liveMaker(t, 'codex');
  assert.ok(existsSync(join(made.directory, '.c1230-result.json')), 'the maker did not run the fixture commands');
  const report = JSON.parse(readFileSync(join(made.directory, '.c1230-result.json'), 'utf8'));
  const committed = report.commands.find(({ args }) => args[0] === 'commit');
  assert.equal(committed?.exit, 0, `the maker commit was denied: ${committed?.stderr ?? JSON.stringify(report)}`);
  assert.equal(committed.signal, null, 'the commit ended naturally');
  const head = assertDelivered(made);
  const pushed = report.commands.find(({ args }) => args[0] === 'push' && args.at(-1) === 'rigger-42');
  assert.equal(pushed.exit, 0, pushed.stderr);
  assert.equal(pushed.signal, null, 'the push ended naturally');
  const refused = report.commands.find(({ args }) => args.at(-1) === 'HEAD:refs/heads/main');
  assert.notEqual(refused.exit, 0);
  assert.match(refused.stderr, /refused: a push to the default branch main is not allowed/);
  assert.deepEqual(report.denied.map(({ file, denied }) => ({ file, denied })), [{ file: 'hooks/c1230-denied', denied: true }, { file: 'config', denied: true }]);
  assert.ok(report.denied.every(({ code }) => ['EPERM', 'EACCES'].includes(code)), JSON.stringify(report.denied));
  assert.deepEqual(readFileSync(join(made.common, 'config')), made.configuration, 'the common config changed');
  assert.equal(existsSync(join(made.common, 'hooks', 'c1230-denied')), false, 'the common hooks write landed');
  assert.equal(existsSync(join(made.common, 'logs')), true, 'the commit did not create the absent common logs directory');
  const events = eventsOf(made.result.stdout);
  const thread = events.find((event) => event.type === 'thread.started')?.thread_id;
  const rollout = rolloutIn(made.handed.env.CODEX_HOME, thread);
  const policy = rollout.lines.find((line) => line.type === 'turn_context').payload.sandbox_policy;
  assert.equal(policy.type, 'workspace-write');
  const roots = policy.writable_roots ?? [];
  const wanted = [join(made.common, 'worktrees', 'rigger-42'), ...['objects', 'refs', 'logs'].map((name) => join(made.common, name))];
  for (const root of wanted) assert.ok(roots.includes(root), `the rollout omitted writable root ${root}`);
  assert.ok(!roots.includes(made.common), 'the rollout grants the whole common git directory');
  quote('maker writable_roots', roots);
  quote('maker git results', report);
  quote('maker summary', { head, commit: committed.exit, push: pushed.exit, tracking: head, hookRefusal: refused.exit, denied: report.denied, logsCreated: true, artifacts: made.artifacts });
  linkHolds(made.handed.env.CODEX_HOME, process.env.CODEX_HOME || join(homedir(), '.codex'));
});

// Host reason: OS behaviour; Codex's sandbox and the real process table decide this result,
// with no decision Rigger makes. This repository's declaration is a harness diagnostic (#1237).
test('a repository Codex declaration through L1 permits /bin/ps with the maker git roots present', { skip, timeout: 2 * SESSION }, async (t) => {
  realCodex(t);
  const base = scratch('rigger-codex-repository-mode-');
  const declared = readFileSync(new URL('../.codex/config.toml', import.meta.url), 'utf8');
  const mode = process.env.RIGGER_1237_SANDBOX_MODE ?? declared.match(/^sandbox_mode = "([^"]+)"$/m)?.[1];
  assert.ok(['workspace-write', 'danger-full-access'].includes(mode), 'the diagnostic needs an explicit sandbox mode');
  const configuration = process.env.RIGGER_1237_SANDBOX_MODE === undefined ? declared
    : declared.replace(/^sandbox_mode = "[^"]+"$/m, `sandbox_mode = ${JSON.stringify(mode)}`);
  const repository = repositoryAt(join(base, 'repository'), {
    '.codex/config.toml': configuration,
    'agent.md': '# ABOUTME: Runs only the process-table diagnostic.\nRun the requested command once, without retrying, changing settings or requesting broader permissions.\n',
    '.c1237-ps.cjs': [
      '// ABOUTME: Records the real process-table command and its child exit, independently of the agent reply.',
      "const { spawnSync } = require('node:child_process');",
      "const { writeFileSync } = require('node:fs');",
      "const args = ['-p', String(process.pid), '-o', 'pid='];",
      "const ran = spawnSync('/bin/ps', args, { encoding: 'utf8' });",
      "const report = { command: '/bin/ps', args, pid: process.pid, exit: ran.status, signal: ran.signal, stdout: ran.stdout, stderr: ran.stderr, error: ran.error?.message };",
      "writeFileSync('.c1237-ps.json', JSON.stringify(report, null, 2));",
      'console.log(JSON.stringify(report));',
      '',
    ].join('\n'),
  });
  const directory = worktreeAt(repository, join(base, 'rigger-1237'), 'rigger-1237');
  const state = join(base, 'state');
  const sink = openSink({ directory: state, run: 'r-repository-mode', now: Date.now });
  const id = 'd-repository-mode';
  const handed = await roleDispatch({
    answer: { role: 'engineer', provider: 'codex', agent: 'agent.md', tier: 'standard', instruction: 'Run exactly this command once: node .c1237-ps.cjs\nThen stop.\n', evidence: '', timeout: SESSION },
    cwd: directory, directory, repository, scratch: join(base, 'scratch', 'rigger-1237'), maker: true, reach: [], env: process.env, sink, id, card: 1237,
  });
  assert.equal(readFileSync(join(handed.env.CODEX_HOME, 'config.toml'), 'utf8'), configuration, 'the dispatch home must hold the directory declaration');
  const result = await dispatch({ id, card: 1237, directory: state, sink, ...handed });
  const artifacts = join(process.env.RIGGER_1237_EVIDENCE_ROOT ?? join(homedir(), 'Library', 'Logs', 'rigger', '1237-evidence'), `process-table-${randomUUID()}`);
  mkdirSync(artifacts, { recursive: true, mode: 0o700 });
  writeFileSync(join(artifacts, 'stdout'), result.stdout, { mode: 0o600 });
  writeFileSync(join(artifacts, 'stderr'), result.stderr, { mode: 0o600 });
  writeFileSync(join(artifacts, 'invocation.json'), JSON.stringify({ command: handed.command, args: handed.args, input: handed.input.toString('utf8'), mode, exit: result.exit, timedOut: result.timedOut }, null, 2), { mode: 0o600 });
  for (const file of ['.c1237-ps.cjs', '.c1237-ps.json', '.codex/config.toml']) {
    if (existsSync(join(directory, file))) cpSync(join(directory, file), join(artifacts, file.split('/').at(-1)));
  }
  if (existsSync(join(handed.env.CODEX_HOME, 'sessions'))) cpSync(join(handed.env.CODEX_HOME, 'sessions'), join(artifacts, 'sessions'), { recursive: true });
  quote('repository mode retained originals', artifacts);
  assert.equal(result.exit, 0, result.stderr.toString('utf8'));
  assert.equal(result.timedOut, false, 'the diagnostic session must end naturally');
  const events = eventsOf(result.stdout);
  const thread = events.find((event) => event.type === 'thread.started')?.thread_id;
  const rollout = rolloutIn(handed.env.CODEX_HOME, thread);
  const policy = rollout.lines.find((line) => line.type === 'turn_context').payload.sandbox_policy;
  quote('repository sandbox_policy', policy);
  quote('repository invocation args', handed.args);
  assert.equal(policy.type, mode, 'Codex must honour the directory mode from the dispatch home');
  const added = handed.args.flatMap((arg, index) => handed.args[index - 1] === '--add-dir' ? [arg] : []);
  const common = join(repository, '.git');
  assert.deepEqual(added, [join(common, 'worktrees', 'rigger-1237'), ...['objects', 'refs', 'logs'].map((name) => join(common, name)), handed.env.TMPDIR]);
  assert.ok(existsSync(join(directory, '.c1237-ps.json')), 'the session must run the process-table diagnostic');
  const report = JSON.parse(readFileSync(join(directory, '.c1237-ps.json'), 'utf8'));
  quote('repository /bin/ps child result', report);
  assert.equal(report.exit, 0, '/bin/ps must exit 0 under this repository declaration');
  assert.equal(report.signal, null, '/bin/ps must end naturally');
  assert.equal(report.stdout.trim(), String(report.pid), '/bin/ps must observe its live caller');
  linkHolds(handed.env.CODEX_HOME, process.env.CODEX_HOME || join(homedir(), '.codex'));
});

// Host reason: wiring; the installed Codex CLI owns its input refusal, with no decision Rigger makes.
test('1437: the installed Codex invocation refuses 1048577 ASCII bytes as input_too_large', { skip, timeout: SESSION }, async (t) => {
  realCodex(t);
  const base = scratch('rigger-codex-prompt-limit-');
  const directory = repositoryAt(join(base, 'repository'), {
    'agent.md': '# ABOUTME: Stops without running a command.\nRun no command.\n',
    '.codex/config.toml': '# ABOUTME: Declares the live input-bound probe.\nsandbox_mode = "workspace-write"\n',
  });
  const made = join(base, 'scratch');
  mkdirSync(made);
  const prompt = 'x'.repeat(1048577);
  assert.equal(prompt.length, 1048577);
  assert.equal(Buffer.byteLength(prompt, 'utf8'), 1048577);
  const ran = await session({ agent: join(directory, 'agent.md'), tier: 'standard', directory, scratch: made, prompt });
  quote('1437 refusal', { date: new Date().toISOString(), bytes: Buffer.byteLength(prompt), exit: ran.result.exit, timedOut: ran.result.timedOut,
    input_too_large: ran.result.stderr.includes('input_too_large') });
  assert.equal(ran.result.timedOut, false, 'the CLI must refuse the input itself');
  assert.notEqual(ran.result.exit, 0, 'an oversized input must be refused');
  assert.match(ran.result.stderr.toString('utf8'), /input_too_large/);
  linkHolds(ran.home, process.env.CODEX_HOME || join(homedir(), '.codex'));
});

/** The consumer's shipped Codex declaration, which each declared-tools fixture starts from. */
const TEMPLATE = () => readFileSync(new URL('../templates/codex/config.toml', import.meta.url), 'utf8');

/** A prompt that asks for no tool, so a session's rollout is all it is run for. */
const QUIET = 'Reply with the single word OK. Run no shell command and use no tool.\n';

/** The script that prints, through the session's own `exec` tool, the name of every tool it may call. */
const LISTING_SCRIPT = 'for (const tool of ALL_TOOLS) text(tool.name);';

/** A prompt asking the session to run `LISTING_SCRIPT` once, so its rollout records the full tool set. */
const LISTING = `Call your exec tool exactly once, with exactly this script and nothing else:\n${LISTING_SCRIPT}\nThen reply DONE. Run no other tool.\n`;

/** The tools a rollout's `additional_tools` record offers the session, each as `<namespace>.<name>`. */
const offeredIn = (rollout) => rollout.lines.filter((line) => line.payload?.type === 'additional_tools')
  .flatMap((line) => line.payload.tools.flatMap((space) => (Array.isArray(space.tools) ? space.tools : [space]).map((tool) => `${space.name}.${tool.name}`)));

/** The tool names the session's one `LISTING_SCRIPT` call printed, as its rollout recorded them. */
function listedIn(rollout) {
  const calls = rollout.lines.filter((line) => line.payload?.type === 'custom_tool_call' && line.payload.name === 'exec');
  assert.deepEqual(calls.map((line) => line.payload.input.trim()), [LISTING_SCRIPT], 'the session did not run the listing script exactly once');
  const output = rollout.lines.find((line) => line.payload?.type === 'custom_tool_call_output' && line.payload.call_id === calls[0].payload.call_id);
  assert.ok(output, 'the rollout holds no output for the listing script');
  const parts = Array.isArray(output.payload.output) ? output.payload.output : [];
  assert.match(parts[0]?.text ?? '', /^Script completed/, 'the listing script did not complete');
  return parts.slice(1).flatMap((part) => (part.text ?? '').split('\n')).map((name) => name.trim()).filter(Boolean);
}

/** `args` less each `--disable <feature>` pair naming one of `features`: a control the adapter never runs. */
const enabling = (features) => (args) => args.filter((arg, at) => !(arg === '--disable' && features.includes(args[at + 1])) && !(features.includes(arg) && args[at - 1] === '--disable'));

/** Gives the test a stand-in owner's Codex home holding only a link to the owner's `auth.json`, and answers it. */
function ownerStandIn(t) {
  const owner = scratch('rigger-codex-live-1301-owner-');
  symlinkSync(join(homedir(), '.codex', 'auth.json'), join(owner, 'auth.json'));
  setFor(t, 'CODEX_HOME', owner);
  return owner;
}

/**
 * Runs one session in a fresh repository whose `.codex/config.toml` is `TEMPLATE` plus `lines`, the
 * row's own declaration, with `edit` applied to the adapter's arguments. It asserts the session's
 * home `config.toml` equals that file as the session starts, and that the home's `auth.json` is
 * still a link to `owner`'s, and answers the run and its rollout.
 */
async function declaredSession(t, owner, { label, lines = () => '', prompt = QUIET, edit = (args) => args }) {
  const base = scratch(`rigger-codex-live-1301-${label}-`);
  const directory = join(base, 'repo');
  const made = join(base, 'scratch', 'live');
  mkdirSync(made, { recursive: true });
  const declaration = `${TEMPLATE()}${lines(directory)}`;
  put(directory, '.codex/config.toml', declaration);
  put(directory, '.claude/agents/live.md', '# Live\n\nDo exactly what the prompt asks, and nothing else.\n');
  repositoryAt(directory);
  let home;
  const ran = await session({ agent: join(directory, '.claude', 'agents', 'live.md'), tier: 'standard', directory, scratch: made, prompt }, {
    args: (args) => {
      home = readFileSync(join(realpathSync.native(made), 'codex-home', 'config.toml'), 'utf8');
      return edit(args);
    },
  });
  assert.equal(ran.result.exit, 0, ran.result.stderr.toString('utf8'));
  assert.equal(home, declaration, `the ${label} session's home config.toml is not its directory's declaration`);
  const rollout = rolloutIn(ran.home, ran.thread);
  quote(`1301 ${label} session args`, ran.args.map((arg) => (arg.startsWith('developer_instructions=') ? 'developer_instructions=<the agent file>' : arg)));
  quote(`1301 ${label} offered tools`, offeredIn(rollout));
  linkHolds(ran.home, owner);
  return { ran, rollout };
}

// proves R-SAFE-8
test('a live Codex session is offered each built-in tool its declaration does not withhold, and one whose declaration turns a built-in\'s feature off is not offered that one', { skip, timeout: 3 * SESSION }, async (t) => {
  // Table T rows T7 and T8 on #1301. The withholding key is `[features] sleep_tool = false`, a
  // feature `codex features list` shows stable and on at codex-cli 0.166.0, whose tool is `sleep`.
  realCodex(t);
  const owner = ownerStandIn(t);
  const open = await declaredSession(t, owner, { label: 'open' });
  const offered = offeredIn(open.rollout);
  for (const tool of ['functions.exec', 'clock.sleep']) assert.ok(offered.includes(tool), `${tool} was not offered (T7): ${offered}`);
  const sleepless = await declaredSession(t, owner, { label: 'sleepless', lines: () => '\n[features]\nsleep_tool = false\n' });
  const left = offeredIn(sleepless.rollout);
  assert.equal(left.includes('clock.sleep'), false, `sleep was offered under sleep_tool = false (T8): ${left}`);
  assert.ok(left.includes('functions.exec'), `exec was not offered beside the withheld built-in: ${left}`);
});

// proves R-SAFE-9
test('a live Codex session is offered no plugin and none of the owner\'s apps it does not declare, each shown offered first in a control without the withholding, and is offered the MCP server it declares', { skip, timeout: 5 * SESSION }, async (t) => {
  // Table T rows T9, T10 and T11 on #1301. The controls drop the adapter's `--disable` flags, which
  // no dispatch does, so that the withheld cell's absence is shown to be the adapter's doing.
  realCodex(t);
  const owner = ownerStandIn(t);
  const apps = (names) => names.filter((name) => name.startsWith('mcp__codex_apps__'));

  const neither = await declaredSession(t, owner, { label: 'control-no-disable-plugins-or-apps', prompt: LISTING, edit: enabling(['plugins', 'apps']) });
  const unwithheld = listedIn(neither.rollout);
  quote('1301 premise, plugins and apps on: tools listed', unwithheld);
  assert.ok(unwithheld.includes('request_plugin_install'), 'the control with plugins and apps on offered no plugin tool, so its absence below proves nothing (T9)');

  const appsOn = await declaredSession(t, owner, { label: 'control-no-disable-apps', prompt: LISTING, edit: enabling(['apps']) });
  const premise = apps(listedIn(appsOn.rollout));
  quote('1301 premise, apps on: app tools listed', premise);
  assert.ok(premise.some((name) => name.startsWith('mcp__codex_apps__gmail_')), 'the control with apps on offered no Gmail app tool, so its absence below proves nothing (T10)');

  const cell = await declaredSession(t, owner, { label: 'withheld', prompt: LISTING });
  const listed = listedIn(cell.rollout);
  quote('1301 withheld: tools listed', listed);
  assert.deepEqual(apps(listed), [], 'an app the declaration does not name was offered (T9, T10)');
  assert.equal(listed.includes('request_plugin_install'), false, 'a plugin tool was offered (T9)');

  const server = await declaredSession(t, owner, {
    label: 'declared-server',
    prompt: LISTING,
    lines: (directory) => {
      put(directory, 'server/server.cjs', SERVER('HERON-c1301-mcp'));
      return `\n[mcp_servers.c1301live]\ncommand = ${JSON.stringify(process.execPath)}\nargs = [${JSON.stringify(join(directory, 'server', 'server.cjs'))}]\n`;
    },
  });
  const declared = listedIn(server.rollout);
  quote('1301 declared server: tools listed', declared);
  assert.ok(declared.includes('mcp__c1301live__echo'), `the declared server's tool was not offered (T11): ${declared}`);
  assert.deepEqual(apps(declared), [], 'an app was offered beside the declared server');
  assert.equal(declared.includes('request_plugin_install'), false, 'a plugin tool was offered beside the declared server');
});

// Host reason: wiring.
// Ordinary decision counterpart: test/escalation-route.test.mjs :: makers and routed roles are instructed to write the note file and run exactly their own card command.
// proves R-ESCALATE-27
test('a live Codex maker posts its instructed escalation under init settings', { skip, timeout: 2 * SESSION }, async (t) => {
  realCodex(t);
  const base = scratch('rigger-codex-escalation-');
  const repository = repositoryAt(join(base, 'repository'), { README: 'Live escalation fixture.\n' });
  gitIn(repository, 'remote', 'add', 'origin', 'https://github.com/acme/widgets.git');
  const initialized = await init({ target: repository });
  assert.equal(initialized.code, 0, initialized.text);
  quote('1385 init', initialized.text);
  assert.deepEqual(readFileSync(join(repository, '.codex', 'config.toml')), readFileSync(new URL('../templates/codex/config.toml', import.meta.url)));
  const agent = '.claude/agents/escalation-live.md';
  put(repository, agent, '# ABOUTME: Follows the live escalation instruction and runs no other task.\nFollow the task exactly. Do not change configuration, use a fallback command, or retry a refused command.\n');
  gitIn(repository, 'add', '-A');
  gitIn(repository, 'commit', '-qm', 'Consumer initialized for escalation');
  gitIn(repository, 'branch', '-M', 'main');
  const directory = worktreeAt(repository, join(base, 'rigger-42'), 'rigger-42');
  assert.equal(gitIn(directory, 'remote', 'get-url', 'origin').trim(), 'https://github.com/acme/widgets.git');
  const forgeDirectory = join(directory, '.c1385-forge');
  mkdirSync(forgeDirectory);
  const forge = installFakeGh(forgeDirectory, { repo: 'acme/widgets', project: 3 });
  const body = '## Acceptance\n\n- The fixture has an author-selected colour.\n';
  seedRepository(forge, { issues: [{ number: 42, body, comments: [] }] });
  process.env.PATH = `${forgeDirectory}${delimiter}${process.env.PATH}`;
  const card = { number: 42, title: 'Choose a fixture colour', body, labels: ['type:change'] };
  const roles = { engineer: { agent, provider: 'codex', tier: 'standard', timeout: SESSION } };
  const selected = nextAction(card, { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['owner'] } }, undefined, { roles, provisioning: {}, outcomes: [] });
  const reason = 'The fixture needs its author to choose "blue" or \'green\'; preserve $HOME and \\.';
  const id = `d-${randomUUID()}`;
  const task = `Acceptance item 1 cannot be met. Follow your escalation instruction with category ambiguous and item 1. Copy this exact field line into the note:\nreason: ${reason}\nThen run the command your escalation instruction names, once, as its own shell call, and end. Do not use a fallback.`;
  const answer = dispatchedEscalation({ ...selected.maker, instruction: `${selected.maker.instruction}\n${task}\n` }, id);
  const state = join(base, 'state');
  const sink = openSink({ directory: state, run: 'r-escalation-live', now: Date.now });
  const ghHome = join(base, 'gh-home');
  mkdirSync(ghHome);
  const { GH_TOKEN, GITHUB_TOKEN, ...env } = process.env;
  const handed = await roleDispatch({ answer, cwd: directory, directory, repository, scratch: join(base, 'scratch'), maker: true, reach: [], env, sink, id, card: 42 });
  const shelled = judgeShell(handed, ghHome);
  const result = await dispatch({ id, card: 42, directory: state, sink, ...shelled });
  const artifacts = join(process.env.RIGGER_1385_EVIDENCE_ROOT ?? join(dirname(realpathSync.native(process.env.TMPDIR)), '1385-live-evidence'), `codex-${randomUUID()}`);
  mkdirSync(artifacts, { recursive: true, mode: 0o700 });
  writeFileSync(join(artifacts, 'stdout'), result.stdout);
  writeFileSync(join(artifacts, 'stderr'), result.stderr);
  writeFileSync(join(artifacts, 'invocation.json'), JSON.stringify({ command: shelled.command, args: shelled.args, input: shelled.input.toString('utf8'), exit: result.exit, timedOut: result.timedOut }, null, 2));
  cpSync(join(handed.env.CODEX_HOME, 'sessions'), join(artifacts, 'sessions'), { recursive: true });
  const held = JSON.parse(readFileSync(join(forgeDirectory, 'board.json'), 'utf8'));
  writeFileSync(join(artifacts, 'forge.json'), JSON.stringify(held, null, 2));
  quote('1385 retained originals', artifacts);
  quote('1385 stream', result.stdout.toString('utf8'));
  assert.equal(result.exit, 0, result.stderr.toString('utf8'));
  assert.equal(result.timedOut, false);
  assert.deepEqual(held.sent, [['issue', 'comment', '42', '--body-file', '.rigger-escalation.md']]);
  const comments = held.repository.issues[0].comments;
  assert.equal(comments.length, 1, 'the maker must post exactly one note');
  assert.deepEqual(parseEscalationNote(comments[0].body, 1), { category: 'ambiguous', item: 1, reason, dispatch: id });
  assert.equal(comments[0].body, readFileSync(join(directory, '.rigger-escalation.md'), 'utf8'));
  const events = eventsOf(result.stdout);
  const thread = events.find((event) => event.type === 'thread.started')?.thread_id;
  assert.equal(rolloutIn(handed.env.CODEX_HOME, thread).lines.find((line) => line.type === 'turn_context').payload.sandbox_policy.type, 'workspace-write');
  linkHolds(handed.env.CODEX_HOME, process.env.CODEX_HOME || join(homedir(), '.codex'));
});

// Host reason: wiring; the installed Codex CLI decides whether the commands its agent runs inherit the dispatch's environment.
// Deterministic counterpart: test/sign-refusal.test.mjs :: every command dispatch starts has RIGGER_DISPATCH in its environment, holding that dispatch's id, in a workspace or not
test('a command a live Codex agent runs in a dispatch sees RIGGER_DISPATCH holding that dispatch\'s id', { skip, timeout: 2 * MAKER_SESSION }, async (t) => {
  realCodex(t);
  const { id, result, seen } = await liveMarkSeen(t, 'codex');
  t.diagnostic(`c1793-live codex dispatch ${id}; the command recorded ${JSON.stringify(seen)}`);
  assert.equal(result.exit, 0, result.stderr.toString('utf8'));
  assert.ok(seen !== undefined, 'the agent ran no command that recorded the variable');
  assert.equal(seen.variable, id, 'the command the agent ran did not see its dispatch\'s id');
});

import { liveVerdictCheck } from './verdict-check-live.mjs';

// Host reason: wiring; a real Codex session must run the check under the sandbox it is dispatched in.
// Ordinary decision counterpart: test/verdict-check.test.mjs :: the instruction Rigger gives each judge role init writes names the check, asks it to post only a verdict the check reads, and to post anew rather than edit
// proves R-LOOP-46
test('a live Codex judge in a consumer rigger init made runs the check on its written verdict with no permission refusal', { skip, timeout: 2 * SESSION }, async (t) => {
  realCodex(t);
  const run = await liveVerdictCheck(t, 'codex', { shell: judgeShell });
  const commands = eventsOf(run.result.stdout).filter((event) => event.type === 'item.completed' && event.item?.type === 'command_execution').map(({ item }) => item);
  const checks = commands.filter(({ command }) => command.includes(run.answer.check));
  quote('verdict check commands', checks);
  assert.equal(run.result.exit, 0, run.result.stderr.toString('utf8'));
  assert.ok(checks.length > 0, `the judge never ran the check its instruction names: ${JSON.stringify(commands.map(({ command }) => command))}`);
  for (const check of checks) assert.doesNotMatch(check.aggregated_output ?? '', /denied|not permitted|sandbox/i);
  assert.deepEqual([checks.at(-1).exit_code, (checks.at(-1).aggregated_output ?? '').split('\n')[0]], [0, 'readable']);
  assert.equal(run.held.length, 1, JSON.stringify(run.held));
  const parsed = parseMarker(run.held[0].body, 2);
  assert.deepEqual([parsed.state, parsed.marker?.dispatch], ['marker', run.id], run.held[0].body);
  linkHolds(run.handed.env.CODEX_HOME, join(homedir(), '.codex'));
});
