// ABOUTME: What the config-pin tests share: a pin's text, a repository's head and what git holds in it,
// the objects a pin can name, each refusing row of card #1586's "Pin states" table with the pin that
// causes it and the reason every reader names, a config importing a module of the working tree, and
// the git a deterministic test hands a reader in place of L0's.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { gitIn } from './git-repository.mjs';

/**
 * What `consumerConfig` is handed in place of L0's process adapter: it runs the real git it is asked
 * for and answers as `asked` in `src/cli/doctor.mjs` documents, `{ status, timedOut, stdout, stderr }`
 * with the output as text. The deterministic tier admits git, and not L0's timer.
 */
export const ask = async (command, args) => {
  assert.equal(command, 'git');
  const ran = spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
  return { status: ran.status, timedOut: false, stdout: ran.stdout, stderr: ran.stderr };
};

/** The text of a pin naming `commit`. */
export const pinning = (commit) => JSON.stringify({ config: commit });

/** The commit `HEAD` names in `dir`. */
export const headOf = (dir) => gitIn(dir, 'rev-parse', 'HEAD').trim();

/** What git holds in `dir`: every ref and every object file, packed or loose. */
export const stored = (dir) => ({
  refs: gitIn(dir, 'for-each-ref', '--format=%(refname) %(objectname)'),
  objects: readdirSync(join(dir, '.git', 'objects'), { recursive: true }).sort(),
});

/** A commit SHA no fixture repository holds. */
export const ABSENT = 'e'.repeat(40);

/**
 * The objects of the repository at `dir`, whose commit `commit` holds `rigger.config.mjs`, that a pin
 * can name: a commit holding no file, made without touching a branch or the working copy, and that
 * commit's tree, its config's blob and an annotated tag naming it, none of them a commit.
 */
export function namedObjects(dir, commit) {
  const empty = gitIn(dir, 'hash-object', '-t', 'tree', '-w', '/dev/null').trim();
  gitIn(dir, 'tag', '-a', 'pinned-tag', '-m', 'a tag, not a commit', commit);
  return {
    commit,
    empty: gitIn(dir, 'commit-tree', empty, '-m', 'no config here').trim(),
    tree: gitIn(dir, 'rev-parse', `${commit}^{tree}`).trim(),
    blob: gitIn(dir, 'rev-parse', `${commit}:rigger.config.mjs`).trim(),
    tag: gitIn(dir, 'rev-parse', 'pinned-tag').trim(),
  };
}

/**
 * Each refusing row of the "Pin states" table a reader of a whole repository meets, as `pin(objects)`,
 * the pin text, and `reason(objects)`, what the refusal names. The partial clone's row and the
 * relative import's need fixtures of their own, and their tests build them.
 */
export const REFUSED_ROWS = [
  { row: 'a pin that is not JSON', pin: () => 'config: abc', reason: () => /not one JSON object whose only key is `config`/ },
  { row: 'a pin that is an array', pin: ({ commit }) => JSON.stringify([commit]), reason: () => /not one JSON object whose only key is `config`/ },
  { row: 'a pin with an extra key', pin: ({ commit }) => JSON.stringify({ config: commit, other: 1 }), reason: () => /not one JSON object whose only key is `config`/ },
  { row: 'a pin with no `config`', pin: ({ commit }) => JSON.stringify({ other: commit }), reason: () => /not one JSON object whose only key is `config`/ },
  { row: 'a short `config`', pin: ({ commit }) => pinning(commit.slice(1)), reason: ({ commit }) => new RegExp(`"${commit.slice(1)}", not 40 lowercase hexadecimal digits`) },
  { row: 'an uppercase `config`', pin: ({ commit }) => pinning(commit.toUpperCase()), reason: ({ commit }) => new RegExp(`"${commit.toUpperCase()}", not 40 lowercase hexadecimal digits`) },
  { row: 'a non-hex `config`', pin: () => pinning('g'.repeat(40)), reason: () => /"g{40}", not 40 lowercase hexadecimal digits/ },
  { row: 'a commit absent from the repository', pin: () => pinning(ABSENT), reason: () => new RegExp(`names the commit ${ABSENT}, which cannot be read`) },
  { row: 'a tree', pin: ({ tree }) => pinning(tree), reason: ({ tree }) => new RegExp(`names the commit ${tree}, which`) },
  { row: 'a blob', pin: ({ blob }) => pinning(blob), reason: ({ blob }) => new RegExp(`names the commit ${blob}, which`) },
  { row: 'an annotated tag', pin: ({ tag }) => pinning(tag), reason: ({ tag }) => new RegExp(`names the commit ${tag}, which`) },
  { row: 'a commit holding no config', pin: ({ empty }) => pinning(empty), reason: ({ empty }) => new RegExp(`names the commit ${empty}, which holds no \`rigger\\.config\\.mjs\``) },
];

/**
 * The text of a config that writes the file `ran` when its own code runs, and whose content is
 * `sibling.mjs`'s, imported by `specifier`.
 */
export const importing = (specifier, ran) => `import sibling from ${JSON.stringify(specifier)};\nimport { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(ran)}, '');\nexport default sibling;\n`;

/** The text of a module that writes the file `loaded` when it runs, and whose content is `value`. */
export const writing = (loaded, value) => `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(loaded)}, '');\nexport default ${JSON.stringify(value)};\n`;

/**
 * Each specifier by which a config that a reader writes alone into a directory of its own, just below
 * `temporary`, the reader's directory for temporary files, reaches `sibling`, a file of the working
 * tree, with the shape it takes. A module's own URL is its real path, so the parent-relative
 * specifier climbs from there to `sibling`'s real path, which must exist.
 */
export function outsideImports(sibling, temporary = tmpdir()) {
  const climbed = relative(join(realpathSync(temporary), 'reader'), realpathSync(sibling)).split(sep).join('/');
  return [
    { shape: 'beside it', specifier: './sibling.mjs' },
    { shape: 'parent-relative', specifier: climbed },
    { shape: 'absolute', specifier: sibling },
    { shape: 'file: URL', specifier: pathToFileURL(sibling).href },
  ];
}

/**
 * Each base a config may hand `createRequire`, as the source text of an expression in that config:
 * its own URL, another file's URL in its directory, `package.json`'s there, its directory's parent,
 * a path string and a `file:` URL string. Node resolves a require against the base it was made with,
 * so a guard that looks only at the config's own URL misses every base but the first.
 */
export const REQUIRE_BASES = {
  'its own URL': 'import.meta.url',
  'a neighbouring file\'s URL': "new URL('./neighbour.mjs', import.meta.url)",
  'package.json\'s URL': "new URL('./package.json', import.meta.url)",
  'its directory\'s parent': "new URL('../', import.meta.url)",
  'a path string': "fileURLToPath(new URL('./neighbour.mjs', import.meta.url))",
  'a file: URL string': "new URL('./neighbour.mjs', import.meta.url).href",
};

/** A config that writes the file `ran` when its own code runs, then runs `body`, whose `sibling` it exports. */
const running = (ran, body) => `import { writeFileSync } from 'node:fs';\nimport { createRequire } from 'node:module';\nimport { fileURLToPath } from 'node:url';\nwriteFileSync(${JSON.stringify(ran)}, '');\n${body}\nexport default sibling;\n`;

/**
 * Each route by which a config's code reaches another module, as the text of a config that writes
 * the file `ran` when its own code runs and whose content is the module `specifier` names: a static
 * import, which Node resolves before that code runs; an awaited `import()`; a `require` made by
 * `createRequire` with each of `REQUIRE_BASES`, each of which Node resolves only when the code
 * reaches it; an `import()` and a `require` whose failure the config catches, exporting
 * `fallback` instead, so a reader that only watched the import's own failure would go on; and an
 * `import()` and a `require` whose failure the config rethrows as an error of its own, so a reader
 * that only reported the error the load ended with would lose the import's name; and an `import()`
 * and a `require` whose failure the config edits in place and rethrows, so a reader that reported
 * the error it threw would report the config's edit instead.
 */
export const ROUTES = {
  'static import': (specifier, ran) => `import sibling from ${JSON.stringify(specifier)};\nimport { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(ran)}, '');\nexport default sibling;\n`,
  'import()': (specifier, ran) => running(ran, `const sibling = (await import(${JSON.stringify(specifier)})).default;`),
  ...Object.fromEntries(Object.entries(REQUIRE_BASES).map(([base, expression]) => [
    `require() made with ${base}`,
    (specifier, ran) => running(ran, `const sibling = createRequire(${expression})(${JSON.stringify(specifier)}).default;`),
  ])),
  'import(), its failure caught': (specifier, ran, fallback) => running(ran, `let sibling = ${JSON.stringify(fallback)};\ntry { sibling = (await import(${JSON.stringify(specifier)})).default; } catch {}`),
  'require(), its failure caught': (specifier, ran, fallback) => running(ran, `let sibling = ${JSON.stringify(fallback)};\ntry { sibling = createRequire(import.meta.url)(${JSON.stringify(specifier)}).default; } catch {}`),
  'import(), its failure caught and rethrown with context': (specifier, ran) => running(ran, `let sibling;\ntry { sibling = (await import(${JSON.stringify(specifier)})).default; } catch (cause) { throw new Error('settings unavailable', { cause }); }`),
  'require(), its failure caught and rethrown with context': (specifier, ran) => running(ran, `let sibling;\ntry { sibling = createRequire(import.meta.url)(${JSON.stringify(specifier)}).default; } catch (cause) { throw new Error('settings unavailable', { cause }); }`),
  'import(), its failure caught, edited and rethrown': (specifier, ran) => running(ran, `let sibling;\ntry { sibling = (await import(${JSON.stringify(specifier)})).default; } catch (error) { error.message = 'settings unavailable'; throw error; }`),
  'require(), its failure caught, edited and rethrown': (specifier, ran) => running(ran, `let sibling;\ntry { sibling = createRequire(import.meta.url)(${JSON.stringify(specifier)}).default; } catch (error) { error.message = 'settings unavailable'; throw error; }`),
};
