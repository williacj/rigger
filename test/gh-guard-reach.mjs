// ABOUTME: Names the test files whose imports do not reach test/gh-guard.mjs, directly or through
// other files, by a static import, a re-export or a literal import().

import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { parse } from 'acorn';

/** The specifier of every import `node` or anything under it makes that names its module in text. */
function* specifiersIn(node) {
  if (Array.isArray(node)) {
    for (const each of node) yield* specifiersIn(each);
    return;
  }
  if (typeof node?.type !== 'string') return;
  const imports = ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type);
  if (imports && typeof node.source?.value === 'string') yield node.source.value;
  for (const child of Object.values(node)) yield* specifiersIn(child);
}

/** The modules `file` imports by a relative path. A package or a built-in loads nothing under test/. */
function importedBy(file) {
  const program = parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: file.endsWith('.cjs') ? 'script' : 'module', allowHashBang: true });
  return [...specifiersIn(program)].filter((specifier) => specifier.startsWith('.'))
    .map((specifier) => fileURLToPath(new URL(specifier, pathToFileURL(file))))
    .filter((path) => /\.[cm]?js$/.test(path));
}

/** The `test/*.test.mjs` files of the tree at `root` whose imports do not reach its guard. */
export function unreaching(root) {
  const tests = join(realpathSync.native(root), 'test');
  const guard = join(tests, 'gh-guard.mjs');
  const imports = new Map();
  const reaches = (start) => {
    const seen = new Set([start]);
    // A set's iteration reaches the members added during it.
    for (const file of seen) {
      if (file === guard) return true;
      if (!imports.has(file)) imports.set(file, importedBy(file));
      for (const next of imports.get(file)) seen.add(next);
    }
    return false;
  };
  return readdirSync(tests).filter((name) => name.endsWith('.test.mjs')).sort()
    .filter((name) => !reaches(join(tests, name)))
    .map((name) => relative(join(tests, '..'), join(tests, name)));
}
