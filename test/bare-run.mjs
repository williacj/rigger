// ABOUTME: The world of a bare run, `node --test <file>` with nothing from test/suite.sh: a recording
// fake `gh` first on the run's PATH, an empty GH_CONFIG_DIR, no token, and a test file the caller
// writes, which loads the guard.

import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

import { stubGh } from './stub-gh.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** A module under test/ or src/, as a written test file imports it. */
export const moduleAt = (path) => JSON.stringify(new URL(path, import.meta.url).href);

/**
 * A directory of test `t`'s own, and the environment a run in it is given, which holds nothing of
 * this run's. The recording fake is `stubGh`'s, exiting 1, and `calls()` reads its record. `run`,
 * where `t` calls `write`, is `bare.test.mjs` there: the guard's import, then `lines`.
 *
 * Its teardown starts no process, which would take this run's environment rather than the world's.
 * So a test that leaves a process running ends it itself.
 */
export function bareWorld(t) {
  const directory = realpathSync(temporaryDirectory('rigger-bare-', { context: t }));
  const made = (name) => {
    mkdirSync(join(directory, name));
    return join(directory, name);
  };
  const [tools, config] = ['tools', 'gh-config'].map(made);
  const fake = stubGh({ status: 1, warmingEnv: { GH_CONFIG_DIR: config } });
  // Node's own directory can hold the installed gh, so the run's PATH names node alone.
  symlinkSync(process.execPath, join(tools, 'node'));
  const env = { PATH: [fake.dir, tools, '/usr/bin', '/bin'].join(delimiter), HOME: directory, TMPDIR: directory, GH_CONFIG_DIR: config };
  const file = join(directory, 'bare.test.mjs');
  return {
    directory,
    env,
    file,
    calls: fake.calls,
    write: (...lines) => writeFileSync(file, [`import ${moduleAt('./gh-guard.mjs')};`, ...lines, ''].join('\n')),
  };
}
