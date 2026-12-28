// ABOUTME: Prove that coordinator Git seeds give every world private writable storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { forgeFromSeed, seedCopies, world } from './coordinator-fixtures.mjs';
import { gitIn, repositoryAt } from './git-repository.mjs';

const forge = forgeFromSeed();

test('coordinator forges keep private seed files, refs, configuration and object storage', () => {
  let preparations = 0;
  const copy = seedCopies(path => {
    preparations++;
    return repositoryAt(path, { README: 'seed\n' });
  });
  const root = world('coord-copies-').base;
  const a = copy(join(root, 'one'));
  writeFileSync(join(a, 'README'), 'changed');
  const b = copy(join(root, 'two'));
  assert.equal(readFileSync(join(b, 'README'), 'utf8'), 'seed\n');
  assert.equal(preparations, 1);

  function prepare() {
    const w = world('coord-private-');
    const { bare } = forge(w);
    const seed = gitIn(bare, 'config', '--get', 'remote.origin.url').trim();
    assert.ok(realpathSync.native(seed).startsWith(realpathSync.native(w.base) + sep), 'the seed belongs to its private world');
    gitIn(seed, 'cat-file', '-e', 'main^{commit}');
    const directory = join(seed, '.git', 'objects');
    const objects = new Set();
    for (const name of readdirSync(directory, { recursive: true })) {
      const file = statSync(join(directory, name), { bigint: true });
      if (file.isFile()) objects.add(String(file.dev) + ':' + file.ino);
    }
    assert.ok(objects.size > 0);
    assert.equal(readFileSync(join(seed, 'README'), 'utf8'), 'seed\n');
    assert.equal(gitIn(seed, 'branch', '--list').trim(), '* main');
    for (const [key, expected] of Object.entries({
      'user.name': 'fixture', 'user.email': 'fixture@example.invalid', 'maintenance.auto': 'false', 'gc.auto': '0',
    })) assert.equal(gitIn(seed, 'config', '--local', key).trim(), expected);
    return { seed, objects, base: w.base };
  }

  const first = prepare();
  writeFileSync(join(first.seed, 'README'), 'private');
  gitIn(first.seed, 'branch', 'private');
  gitIn(first.seed, 'config', 'user.name', 'private');
  const second = prepare();
  assert.ok(second.objects.isDisjointFrom(first.objects));
  rmSync(first.base, { recursive: true });
  const third = prepare();
  assert.ok(third.objects.isDisjointFrom(second.objects));
  assert.equal(gitIn(second.seed, 'status', '--porcelain'), '');
});
