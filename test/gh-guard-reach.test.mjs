// ABOUTME: Holds every test file under test/ to the guard: a file whose imports do not reach
// test/gh-guard.mjs could reach the real gh when run without test/suite.sh.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { unreaching } from './gh-guard-reach.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** A tree of its own holding a guard and `files`, each a module under its test/ by name. */
function tree(t, files) {
  const root = temporaryDirectory('rigger-guard-reach-', { context: t });
  mkdirSync(join(root, 'test'));
  for (const [name, source] of Object.entries({ 'gh-guard.mjs': '', ...files })) writeFileSync(join(root, 'test', name), source);
  return root;
}

test('a test file whose imports do not reach the guard is named, and passes once it reaches it only through another file', (t) => {
  const root = tree(t, { 'alone.test.mjs': "import './helper.mjs';\n", 'helper.mjs': 'export const value = 1;\n' });
  assert.deepEqual(unreaching(root), ['test/alone.test.mjs']);

  writeFileSync(join(root, 'test', 'helper.mjs'), "import './gh-guard.mjs';\nexport const value = 1;\n");
  assert.deepEqual(unreaching(root), []);
});

test('a re-export and a literal import() reach the guard, and a comment, a string and a computed import() do not', (t) => {
  const root = tree(t, {
    'reexported.test.mjs': "export * from './through.mjs';\n",
    'through.mjs': "export { value } from './gh-guard.mjs';\n",
    'loaded.test.mjs': "const load = async () => { await import('./late.mjs'); };\n",
    'late.mjs': "await import('./gh-guard.mjs');\n",
    'named.test.mjs': [
      "// import './gh-guard.mjs';",
      "const text = \"import './gh-guard.mjs';\";",
      "const name = './gh-guard.mjs';",
      'await import(name);',
      '',
    ].join('\n'),
  });

  assert.deepEqual(unreaching(root), ['test/named.test.mjs']);
});

test('every test/*.test.mjs file\'s imports reach the guard', () => {
  const files = unreaching(fileURLToPath(new URL('..', import.meta.url)));

  assert.deepEqual(files, [], `no import in these files reaches test/gh-guard.mjs, so each can reach the real gh when run alone:\n${files.join('\n')}`);
});
