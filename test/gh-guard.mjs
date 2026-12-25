// ABOUTME: The guard a test file loads by its own imports: it puts the refusing `gh` under
// test/refusing-gh/ first on PATH, so a file started without test/suite.sh cannot reach the real gh.
// Under the suite, whose own refusing `gh` records each call and fails the run, it does nothing.

import { accessSync, constants } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const refusing = fileURLToPath(new URL('./refusing-gh', import.meta.url));

/**
 * Whether PATH already holds a refusing `gh`'s directory: the suite's, or this guard's, put there by
 * this process's parent. A test may have put a `gh` of its own before it, so it is not put first again.
 */
const held = (process.env.PATH ?? '').split(delimiter);
const standing = [process.env.RIGGER_REFUSING_GH_DIR, process.env.RIGGER_GUARD_GH_DIR].some((directory) => directory && held.includes(directory));

if (!standing) {
  // A PATH entry holding the delimiter is no entry, and a `gh` that cannot be run is passed over:
  // either would leave the next `gh` to answer, so the file fails to load instead.
  if (refusing.includes(delimiter)) throw new Error(`test/gh-guard.mjs: PATH cannot name ${refusing}, which holds '${delimiter}'`);
  accessSync(join(refusing, 'gh'), constants.X_OK);
  process.env.RIGGER_GUARD_GH_DIR = refusing;
  process.env.PATH = [refusing, ...held].join(delimiter);
}
