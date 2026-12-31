// ABOUTME: Tie the five provider cases to independently opted-in installed CLIs.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';

import { ADAPTERS } from '../src/substrate/providers/adapters.mjs';
import { ownerClaudeEnvironment } from './claude-live.mjs';
import { checkAuthentication, checkSession } from './fake-agent.mjs';
import { onPath } from './on-path.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const claude = process.env.RIGGER_LIVE_CLAUDE === '1' ? false : 'set RIGGER_LIVE_CLAUDE=1';
const codex = process.env.RIGGER_LIVE_CODEX === '1' ? false : 'set RIGGER_LIVE_CODEX=1';

// Resolve just the opted-in program. Child PATH still refuses both agents and gh.
// Start with a minimal environment so no forge token reaches a provider.
function installed(name) {
  const { HOME, TMPDIR, PATH, CODEX_HOME, CLAUDE_CONFIG_DIR, RIGGER_REFUSING_AGENT_DIR: refusing } = process.env;
  assert.ok(refusing);
  for (const cli of ['claude', 'codex']) assert.equal(onPath(cli, PATH), join(refusing, cli));
  assert.equal(onPath('gh', PATH), join(process.env.RIGGER_REFUSING_GH_DIR, 'gh'));
  const command = onPath(name, PATH, refusing);
  assert.ok(command, 'missing installed ' + name);
  const env = { HOME, TMPDIR, PATH, USER: process.env.USER, GH_CONFIG_DIR: temporaryDirectory('rigger-empty-gh-') };
  if (name === 'claude') ownerClaudeEnvironment(Object.assign(env, { CLAUDE_CONFIG_DIR }));
  else if (CODEX_HOME) env.CODEX_HOME = CODEX_HOME;
  return { command, env };
}

// Host reason: wiring. Only the installed CLI can answer for these two configuration homes.
// Ordinary decision counterpart: test/provider-claude.test.mjs :: the Claude reader classifies only a boolean loggedIn field
test('C1 installed Claude auth boolean and exit', { skip: claude }, () =>
  checkAuthentication(ADAPTERS.claude, installed('claude')));

// Host reason: wiring. A real session emits the installed stream format.
// Ordinary decision counterpart: test/provider-claude.test.mjs :: the invocation hands the prompt over as standard input, as its bytes, and no argument holds it
test('C2 installed Claude initialization and terminal result', { skip: claude }, () =>
  checkSession(ADAPTERS.claude, { live: installed('claude') }));

// Host reason: wiring. Only the installed CLI can report account status for these homes.
// Ordinary decision counterpart: test/provider-codex.test.mjs :: the Codex reader answers true, false or unknown from what `codex login status` said, as recorded with codex-cli 0.159.2
test('X1 installed Codex login words and exits', { skip: codex }, () =>
  checkAuthentication(ADAPTERS.codex, installed('codex')));

// Host reason: wiring. A real session emits the installed JSONL format.
// Ordinary decision counterpart: test/provider-codex.test.mjs :: the skill probe runs `codex -C <directory> debug prompt-input` in the directory, under the session's CODEX_HOME, with --disable plugins and --disable apps, and the two skills it lists outside the directory arrive disabled
test('X2 installed Codex thread and agent message', { skip: codex }, () =>
  checkSession(ADAPTERS.codex, { live: installed('codex') }));

// Host reason: wiring. Only the installed probe reports the actual skills visible to Codex.
// Ordinary decision counterpart: test/provider-codex.test.mjs :: the skill probe runs `codex -C <directory> debug prompt-input` in the directory, under the session's CODEX_HOME, with --disable plugins and --disable apps, and the two skills it lists outside the directory arrive disabled
test('X3 installed Codex skill probe and session flags', { skip: codex }, () =>
  checkSession(ADAPTERS.codex, { live: installed('codex'), probeOnly: true }));
