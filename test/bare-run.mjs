// ABOUTME: The world of a bare run, `node --test <file>` with nothing from test/suite.sh: a recording
// fake `gh` first on the run's PATH, an empty GH_CONFIG_DIR, no token, and a test file the caller
// writes, which loads the guard.

import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

import { scratch } from './process-fixtures.mjs';

/** A module under test/ or src/, as a written test file imports it. */
export const moduleAt = (path) => JSON.stringify(new URL(path, import.meta.url).href);

/**
 * A directory of test `t`'s own, and the environment a run in it is given, which holds nothing of
 * this run's. The recording fake is a `gh` that appends each call's arguments to the record beside
 * it, exits 1 and reaches no network, and `calls()` reads that record. `run`, where `t` calls
 * `write`, is `bare.test.mjs` there: the guard's import, then `lines`.
 */
export function bareWorld(t) {
  const directory = scratch(t);
  const made = (name) => {
    mkdirSync(join(directory, name));
    return join(directory, name);
  };
  const [fake, tools, config] = ['fake', 'tools', 'gh-config'].map(made);
  writeFileSync(join(fake, 'gh'), '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "${0%/*}/calls"\nexit 1\n', { mode: 0o755 });
  // Node's own directory can hold the installed gh, so the run's PATH names node alone.
  symlinkSync(process.execPath, join(tools, 'node'));
  const env = { PATH: [fake, tools, '/usr/bin', '/bin'].join(delimiter), HOME: directory, TMPDIR: directory, GH_CONFIG_DIR: config };
  const record = join(fake, 'calls');
  const file = join(directory, 'bare.test.mjs');
  return {
    directory,
    env,
    file,
    calls: () => (existsSync(record) ? readFileSync(record, 'utf8').split('\n').filter(Boolean) : []),
    write: (...lines) => writeFileSync(file, [`import ${moduleAt('./gh-guard.mjs')};`, ...lines, ''].join('\n')),
  };
}
