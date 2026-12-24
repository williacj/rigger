// ABOUTME: The config pin, `rigger.pin.json` (`D38`): parses its text into the commit it names, reads a
// file at that commit through a git the caller runs, or says why Rigger refuses it, and guards the
// import of a pinned config against its imports of modules not built in.

import { isBuiltin, registerHooks } from 'node:module';

/** The config pin's name, at the top level of a repository, beside the config. */
export const PIN = 'rigger.pin.json';

const FULL_SHA = /^[0-9a-f]{40}$/;

/**
 * The commit the pin's `text` names, as `{ commit }`, or `{ problem }` saying why Rigger refuses
 * it: the text is not one JSON object whose only key is `config`, or `config` is not 40 lowercase
 * hexadecimal digits (`D38` rules 1 and 3).
 */
export function parsePin(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }
  const isObject = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
  const keys = isObject ? Object.keys(parsed) : [];
  if (keys.length !== 1 || keys[0] !== 'config') return { problem: `\`${PIN}\` is not one JSON object whose only key is \`config\`` };
  const value = parsed.config;
  if (typeof value !== 'string' || !FULL_SHA.test(value)) {
    return { problem: `\`${PIN}\`'s \`config\` is ${JSON.stringify(value)}, not 40 lowercase hexadecimal digits` };
  }
  return { commit: value };
}

/**
 * The text of `path` at the commit `commit`, as `{ text }`, or `{ problem }` saying which row of
 * `D38` rule 3 refuses it. `git(args)` runs git in the repository the pin was read from, with `args`
 * after git's own name, and answers `{ stdout }` where git exited 0 or `{ why }` otherwise. Every
 * call passes `--no-lazy-fetch`, so git reads only objects the repository already holds: a partial
 * clone fetches nothing from its promisor remote, and no read adds a ref or an object (`D38` rule 3).
 * Every call passes `--no-replace-objects` too, so git reads the objects the pin names, never ones a
 * replacement ref puts in their place (`D38` rules 1 and 2). `path` is read from the commit's top-level
 * tree, wherever in the repository git runs (`--full-tree`), because the config a pin names is the
 * repository's own. Each caller runs `git` under `gitEnvironment`, so no inherited variable lends it
 * another repository's objects (`D38` rule 2).
 */
export async function pinnedText(commit, path, git) {
  const reading = (...args) => git(['--no-replace-objects', '--no-lazy-fetch', ...args]);
  const named = `\`${PIN}\` names the commit ${commit}`;
  const kind = await reading('cat-file', '-t', commit);
  if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };
  if (kind.stdout.trim() !== 'commit') return { problem: `${named}, which is a ${kind.stdout.trim()} and not a commit` };
  const listed = await reading('ls-tree', '--full-tree', '-z', commit, '--', path);
  if (listed.why !== undefined) return { problem: `${named}, whose tree cannot be read here: ${listed.why}` };
  if (listed.stdout === '') return { problem: `${named}, which holds no \`${path}\`` };
  const object = listed.stdout.split('\t')[0].split(' ')[2];
  const blob = await reading('cat-file', 'blob', object);
  if (blob.why !== undefined) return { problem: `${named}, whose \`${path}\` cannot be read here: ${blob.why}` };
  return { text: blob.stdout };
}

/**
 * What `load()` answers, while every resolution of a module not built in is refused, with an error
 * naming the import, unless it resolves to the module at `url` itself. `url` is that module's real
 * path as a `file:` URL, because Node resolves a module's URL through its real path. A pinned config
 * is the text of one file at the commit the pin names, so a module reaching past it would read the
 * working tree in the commit's place (`D38` rule 2).
 *
 * An import the module at `url` makes is refused before it resolves. A static one is resolved before
 * the module's own code runs, so a refused one leaves that code unrun and loads no other file. Any
 * other resolution is decided by what it resolves to, not by who asks, because `createRequire` makes
 * a require that names whatever base it was handed as its parent. Nothing but the module at `url` and
 * the built-ins loads while `load()` runs.
 *
 * Once anything has been refused, the answer is the first refusal however `load()` settles: a config
 * that catches the refusal and goes on is still refused, and one that rethrows it as an error of its
 * own, or edits it in place and rethrows it, is refused naming the import, not by what it threw. The
 * answer is made afresh from the refused specifier, which the config never holds, so nothing the
 * config does to an error it caught reaches it. The hook is removed once `load()` settles.
 */
export async function refusingImports(url, load) {
  let refused;
  const refusal = (specifier) => new Error(`the pinned \`rigger.config.mjs\` imports ${JSON.stringify(specifier)}, a module that is not built in, and a pinned config is read alone`);
  const refuse = (specifier) => {
    refused ??= specifier;
    return refusal(specifier);
  };
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (isBuiltin(specifier)) return nextResolve(specifier, context);
      if (context.parentURL === url) throw refuse(specifier);
      let resolved;
      try {
        resolved = nextResolve(specifier, context);
      } catch {
        throw refuse(specifier);
      }
      if (resolved.url !== url) throw refuse(specifier);
      return resolved;
    },
  });
  try {
    let loaded;
    try {
      loaded = await load();
    } catch (failed) {
      if (refused === undefined) throw failed;
    }
    if (refused !== undefined) throw refusal(refused);
    return loaded;
  } finally {
    hooks.deregister();
  }
}
