// ABOUTME: L0's opener of the owner's browser: on macOS it runs `/usr/bin/open` with an address
// through the process adapter, and on any other host it opens nothing.

import { gitEnvironment } from './git-environment.mjs';
import { EVENT_REFUSED, NOT_STARTED, runCommand } from './process.mjs';

/** How long the opener lets `/usr/bin/open` run (`ARCHITECTURE.md`, "Opening the browser"). */
export const OPEN_TIMEOUT = 10_000;

/** What a result of the process adapter answers: that `open` took the address, or why it could not. */
function answered({ exit, timedOut }) {
  if (timedOut) return { opened: false, why: `/usr/bin/open reached its timeout of ${OPEN_TIMEOUT} ms` };
  return exit === 0 ? { opened: true } : { opened: false, why: `/usr/bin/open exited ${exit}` };
}

/**
 * Opens the owner's browser at `address` (`ARCHITECTURE.md`, "Opening the browser"). On macOS it
 * runs `/usr/bin/open` with the address through L0's process adapter, for at most
 * `OPEN_TIMEOUT`, and answers `opened` true where it exited 0. An exit of 0 shows that macOS took
 * the address, not that a page showed. On any other host it runs nothing.
 *
 * Where `open` did not start, exited non-zero or reached its bound, it answers `opened` false and
 * `why`. Where the sink refused one of the adapter's own events, it answers as the result that
 * failure carries, with the `unrecorded` events beside it. It records no `call.end`: the command is
 * no forge or git call (`ARCHITECTURE.md`, "L0's call events"). `run` is the adapter's
 * `runCommand`, which a test may replace.
 */
export async function openBrowser(address, { emitter, platform = process.platform, run = runCommand } = {}) {
  if (platform !== 'darwin') return { opened: false, why: `Rigger opens a browser on macOS alone, and this host is ${platform}` };
  try {
    return answered(await run({ command: '/usr/bin/open', args: [address], cwd: process.cwd(), env: gitEnvironment(), timeout: OPEN_TIMEOUT, emitter }));
  } catch (failure) {
    if (failure?.code === NOT_STARTED) return { opened: false, why: `/usr/bin/open did not start: ${failure.message}` };
    if (failure?.code !== EVENT_REFUSED || failure.result === undefined) throw failure;
    return { ...answered(failure.result), unrecorded: failure.unrecorded };
  }
}
