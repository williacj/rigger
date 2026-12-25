// ABOUTME: Tests the guide's setup commit against what `rigger init` writes: the paths its `git add`
// names, and that Rigger's state directory is ignored before it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { plan } from '../src/cli/init.mjs';
import { gitIn, repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/**
 * Files of the consumer's own that no `git add` in the guide may take: Markdown at each depth under
 * `.claude/`, files beside the ones `init` writes, local settings and Rigger's state.
 */
const THEIRS = [
  'unrelated.txt', '.claude/settings.local.json', '.claude/CLAUDE.md', '.claude/plans/personal.md', '.claude/commands/local.md',
  '.claude/agents/mine.md', '.claude/agents/team/mine.md', '.claude/skills/mine/SKILL.md', '.claude/skills/tdd/notes.md',
  '.claude/hooks/mine.mjs', '.codex/mine.toml', '.githooks/pre-commit', '.github/workflows/mine.yml', '.rigger/events.jsonl',
];

test('the guide\'s setup ignores .rigger/ and then adds, for each choice of starter, the files rigger init writes and no other', () => {
  // The defects this catches are an owner who follows the guide and commits no agent file, so each
  // workspace holds none, and one who publishes a file of their own or Rigger's record. The paths
  // are init's own, so a file init gains moves this test.
  const guide = readFileSync(new URL('../docs/guide.md', import.meta.url), 'utf8');
  const step = guide.split('\n### Provisioning the gate\n')[1].split('\n1. ')[1].split('\n2. ')[0];
  const commands = step.split('```sh\n').slice(1).flatMap((block) => block.split('```')[0].split('\n')).map((line) => line.trim());
  const ignored = commands.findIndex((line) => line.includes('.rigger/') && line.endsWith('>> .gitignore'));
  const added = commands.findIndex((line) => line.startsWith('git add '));
  assert.ok(ignored !== -1 && ignored < added, commands.join('\n'));
  const adds = commands.filter((line) => line.startsWith('git add ')).map((line) => line.split(' ').slice(2));

  const core = { starters: [undefined], run: [adds[0]] };
  const engineering = { starters: ['engineering'], run: [adds.at(-1)] };
  const both = { starters: [undefined, 'engineering'], run: adds };
  for (const { starters, run } of [core, engineering, both]) {
    const written = [...new Set(starters.flatMap((starter) => plan({ starter, commit: 'a'.repeat(40) }).map(({ path }) => path)))];
    const repository = repositoryAt(join(temporaryDirectory('rigger-guide-setup-'), 'consumer'));
    for (const path of [...written, ...THEIRS]) {
      mkdirSync(dirname(join(repository, path)), { recursive: true });
      writeFileSync(join(repository, path), 'held\n');
    }
    writeFileSync(join(repository, '.gitignore'), '.rigger/\n');
    for (const paths of run) gitIn(repository, 'add', ...paths);
    assert.deepEqual(gitIn(repository, 'diff', '--cached', '--name-only').trim().split('\n').sort(), [...written, '.gitignore'].sort());
  }
});
