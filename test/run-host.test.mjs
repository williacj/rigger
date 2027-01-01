// ABOUTME: Exercises the host handed to run through provisioning, role invocation and workspace git.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { realHost } from '../src/substrate/host.mjs';
import { run } from '../src/cli/run.mjs';
import { fakeHost } from './fake-host.mjs';
import { seedRepositoryAt } from './fake-gh.mjs';
import { forgeStore } from './in-process-fixtures.mjs';
import { openFor, PULLING, PULLING_HELD } from './in-process-entry.mjs';
import { gitIn, repositoryAt, withOrigin, worktreeList } from './git-repository.mjs';
import { layout } from './provider-codex-fixtures.mjs';
import { isCodexProbe } from './stub-claude.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { card, COLUMNS, consumerConfig, FIELDS, PROJECT, REPO } from './verb-consumer.mjs';

// A lost host either bypasses a scripted child or arms a real git deadline under the suite guard.
test('run starts provisioning, the Codex probe and the maker on its supplied host', async (t) => {
  const { root, directory } = layout(t, () => temporaryDirectory('run-host-'));
  const config = consumerConfig(1);
  config.roles = Object.fromEntries(Object.entries(config.roles).map(([name, role]) => [name, { ...role, provider: 'codex' }]));
  config.provisioning = { setup: { run: 'true', required: true } };
  config.kinds = { ...config.kinds, change: { ...config.kinds.change, provisioning: ['setup'] } };
  const target = repositoryAt(directory, { 'rigger.config.mjs': `export default ${JSON.stringify(config)};\n` });
  gitIn(target, 'branch', '-M', 'main');
  withOrigin(target, join(root, 'origin.git'));

  // The merged pull exercises removal. The open pull reaches detached workspace creation.
  const path = join(root, 'board.json');
  const model = { columns: COLUMNS, fields: FIELDS, items: [...PULLING.items, card(33, 'Review')] };
  writeFileSync(path, JSON.stringify({ repo: REPO, project: PROJECT, model, writes: [], sent: [] }));
  seedRepositoryAt(path, { branches: ['rigger-33'], pullRequests: [...PULLING_HELD.pullRequests, openFor(33)] });
  const store = forgeStore(path);
  const send = (command, args) => {
    assert.equal(command, 'gh');
    return store.answer(args);
  };
  const ask = (command, args) => {
    assert.equal(command, 'git');
    const [option, directory, ...query] = args;
    assert.equal(option, '-C');
    if (query[0] === 'rev-parse') {
      assert.deepEqual(query, ['rev-parse', '--show-toplevel']);
      return { status: 0, timedOut: false, stdout: gitIn(directory, 'rev-parse', '--show-toplevel'), stderr: '' };
    }
    assert.deepEqual(query, ['worktree', 'list', '--porcelain', '-z']);
    return { status: 0, timedOut: false, stdout: worktreeList(directory, true), stderr: '' };
  };

  const table = [];
  const { host, exit, close } = fakeHost({ table, starts: [{ pid: 81 }, { pid: 82 }, { pid: 83 }] });
  // Census identities come from the same real worktrees as L1's dispatch record.
  host.stat = realHost.stat;
  host.realpath = realHost.realpath;
  host.access = realHost.access;
  const started = [];
  const spawn = host.spawn;
  host.spawn = (command, args, options) => {
    const child = spawn(command, args, options);
    if (command !== 'git') {
      // fakeHost's ps contract exposes the group leader until exit.
      table.push({ pid: child.pid, group: child.pid, state: 'S', started: 'Thu Oct 29 12:00:00 2026' });
      const probe = isCodexProbe(args);
      started.push(probe ? 'probe' : command);
      queueMicrotask(() => {
        // Captured codex debug prompt-input response, including the bundled skills.
        if (probe) child.stdout.write(readFileSync(new URL('./fixtures/codex-prompt-input-0.159.2.json', import.meta.url)));
        table.pop();
        exit(child, 0);
        close(child);
      });
    }
    return child;
  };
  const result = await run({ target, host, send, ask, clock: host.clock, write() {}, inline: true });
  assert.deepEqual(started, ['/bin/sh', 'probe', 'codex'], result.text);
});
