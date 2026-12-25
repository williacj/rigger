// ABOUTME: The guard a test file loads by its own imports: it puts the refusing `gh` under
// test/refusing-gh/ first on PATH, so a file started without test/suite.sh cannot reach the real gh.
// Under the suite, whose own refusing `gh` records each call and fails the run, it does nothing.

import { accessSync, constants } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const refusing = fileURLToPath(new URL('./refusing-gh', import.meta.url));

const held = (process.env.PATH ?? '').split(delimiter);

/**
 * Whether test/suite.sh started this process. It names its own refusing `gh`'s directory to every
 * process of a run, and puts that directory on the PATH of its test run alone: its reaper, which
 * loads this guard too, has the name and no such entry.
 */
const underSuite = process.env.RIGGER_REFUSING_GH_DIR !== undefined;

// A parent that loaded this guard left its directory on PATH. A test may have put a `gh` of its own
// before it, so it is not put first again.
if (!underSuite && !held.includes(process.env.RIGGER_GUARD_GH_DIR)) {
  // A PATH entry holding the delimiter is no entry, and a `gh` that cannot be run is passed over:
  // either would leave the next `gh` to answer, so the file fails to load instead.
  if (refusing.includes(delimiter)) throw new Error(`test/gh-guard.mjs: PATH cannot name ${refusing}, which holds '${delimiter}'`);
  accessSync(join(refusing, 'gh'), constants.X_OK);
  process.env.RIGGER_GUARD_GH_DIR = refusing;
  process.env.PATH = [refusing, ...held].join(delimiter);
}
