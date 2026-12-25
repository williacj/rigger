// ABOUTME: Tests the guide's setup commit against what `rigger init` writes: the paths its `git add`
// names, and that Rigger's state directory is ignored before it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { plan } from '../src/cli/init.mjs';
import { gitIn, repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

test('the guide\'s setup ignores .rigger/ and then adds, by path, every file rigger init writes, with and without the starter', () => {
  // The defect this catches is an owner who follows the guide and commits no agent file, so each
  // workspace holds none, or who commits Rigger's own record. The paths are init's own, so a file
  // init gains moves this test.
  const guide = readFileSync(new URL('../docs/guide.md', import.meta.url), 'utf8');
  const commands = guide.split('\n### Provisioning the gate\n')[1].split('```sh\n')[1].split('```')[0].split('\n').map((line) => line.trim());
  const ignored = commands.findIndex((line) => line.includes('.rigger/') && line.endsWith('>> .gitignore'));
  const added = commands.findIndex((line) => line.startsWith('git add '));
  assert.ok(ignored !== -1 && ignored < added, commands.join('\n'));
  // The quotes around a path are the shell's: it hands git the pattern between them as it stands.
  const paths = commands[added].split(' ').slice(2).map((path) => path.replace(/^'(.*)'$/, '$1'));
  assert.deepEqual(paths.filter((path) => path === '.' || path.startsWith('-')), []);

  for (const starter of [undefined, 'engineering']) {
    const written = plan({ starter, commit: 'a'.repeat(40) }).map(({ path }) => path);
    const repository = repositoryAt(join(temporaryDirectory('rigger-guide-setup-'), 'consumer'));
    for (const path of [...written, '.gitignore', 'unrelated.txt', '.claude/settings.local.json']) {
      mkdirSync(dirname(join(repository, path)), { recursive: true });
      writeFileSync(join(repository, path), 'held\n');
    }
    gitIn(repository, 'add', ...paths);
    assert.deepEqual(gitIn(repository, 'diff', '--cached', '--name-only').trim().split('\n').sort(), [...written, '.gitignore'].sort());
  }
});
