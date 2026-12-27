// ABOUTME: A recording stand-in for the `gh` executable, for a test that has to put one on a path.

import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, delimiter, join } from 'node:path';
import { temporaryDirectory } from './temporary-directory.mjs';
import { EXIT_IF_WARMING, warmed } from './process-fixtures.mjs';

/** The output and status installed executable and in-process fixed commands share. */
export function fixedAnswer({ status = 0, stdout = '', stderr = '' } = {}) {
  return { status: Number.isInteger(status) ? status : 1, stdout, stderr };
}

/**
 * A directory holding an executable named `gh` that records every call it receives and answers
 * `answer`: its `stdout`, its `stderr` and its exit `status`.
 *
 * Each call is recorded as its arguments joined by spaces, one line per call, so an argument
 * holding a line break would read as two calls. None this repository sends holds one.
 *
 * It answers through `/bin/cat` by its path, because a test can put it on a path too narrow to
 * hold `cat`, as `test/package.test.mjs` does.
 *
 * It is run once before this returns (`warmed`), exiting before it records anything, so the
 * system's hold on its first exec is paid here, outside any bound of the test that runs it. Where
 * the options name `warmingEnv`, that run is given it, with a PATH of the stub's directory alone.
 * Where they set `readsInput`, it reads its standard input to the end before it answers, so its
 * caller has to close that input.
 */
export function stubGh(options) {
  const { status, stdout, stderr } = fixedAnswer(options);
  const dir = temporaryDirectory('rigger-stub-gh-');
  const record = join(dir, 'calls');
  const [out, err] = [join(dir, 'stdout'), join(dir, 'stderr')];
  writeFileSync(out, stdout);
  writeFileSync(err, stderr);
  // Each file is named beside the stub through its own path, `$0`, rather than written into its
  // source, so no character a temporary directory's name can hold breaks its quoting.
  const script = [
    '#!/bin/sh',
    EXIT_IF_WARMING,
    `printf '%s\\n' "$*" >> "\${0%/*}/${basename(record)}"`,
    ...(options?.readsInput ? ['/bin/cat > /dev/null'] : []),
    `/bin/cat "\${0%/*}/${basename(out)}"`,
    `/bin/cat "\${0%/*}/${basename(err)}" >&2`,
    `exit ${status}`,
    '',
  ].join('\n');
  writeFileSync(join(dir, 'gh'), script);
  chmodSync(join(dir, 'gh'), 0o755);
  warmed(join(dir, 'gh'), [], options?.warmingEnv && { ...options.warmingEnv, PATH: dir });
  return {
    dir,
    /**
     * `path` with this stub's directory first on it, ahead of the refusing `gh` `npm test` puts
     * first on the path this suite runs under (`test/suite.sh`).
     */
    first: (path = process.env.PATH) => `${dir}${delimiter}${path}`,
    /** Every call the stub received, oldest first. */
    calls: () => (existsSync(record) ? readFileSync(record, 'utf8').split('\n').filter(Boolean) : []),
  };
}
