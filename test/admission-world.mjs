// ABOUTME: The shared ground of the admission tests: a state directory of the test's own, closers
// seeded into it by hand, a sink that records or refuses, and a byte-for-byte picture of the directory.

import * as fs from 'node:fs';
import { join } from 'node:path';

import { temporaryDirectory } from './temporary-directory.mjs';
import { admission } from '../src/scheduling/admission.mjs';

/** The time every closer here is written at: a fixed epoch-millisecond value, read off no clock. */
export const TIME = 1_760_000_000_123;

/** The run id every module here is made under. */
export const RUN = 'r-admission-test';

/** A state directory, `.rigger`, under the test's own temporary directory, not yet made. */
export const stateOf = () => join(temporaryDirectory('admission-'), '.rigger');

/** The admission directory inside state directory `state`. */
export const admissionOf = (state) => join(state, 'admission');

/** The content a readable closer holds, written by hand rather than by the module. */
export const closerText = ({ reason = 'paused by hand', time = TIME, run = RUN } = {}) => JSON.stringify({ reason, time, run });

/** Writes `content` as entry `name` of the admission directory in `state`, making the directory. */
export function seed(state, name, content = closerText()) {
  fs.mkdirSync(admissionOf(state), { recursive: true });
  fs.writeFileSync(join(admissionOf(state), name), content);
}

/**
 * A sink that records each event it is handed, with the layer its emitter was made for, and
 * calls `onEmit` with each first, which may throw to refuse it.
 */
export function recordingSink(onEmit = () => {}) {
  const events = [];
  const sink = {
    emitter: ({ layer }) => ({
      emit(event, fields) {
        onEmit(event, fields);
        events.push({ layer, event, ...fields });
      },
    }),
  };
  return { sink, events };
}

/** A sink refusing every event, as one whose append fails does. It names no event, so a report that does is Rigger's own. */
export const refusingSink = () => recordingSink(() => {
  throw new Error('EIO');
});

/** An admission module over `state`, its clock at `TIME`, its run `RUN`, and a recording sink unless one is handed. */
export function moduleOver(state, options = {}) {
  const recording = options.sink ? { sink: options.sink, events: undefined } : recordingSink();
  const made = admission({ directory: state, run: RUN, now: () => TIME, ...options, sink: recording.sink });
  return { ...made, events: recording.events };
}

/**
 * Every entry in `directory` by name: a symbolic link as its target, a directory as `dir`, and a
 * file as its bytes, so two pictures are equal only where no entry changed.
 */
export function picture(directory) {
  const entries = {};
  for (const name of fs.readdirSync(directory).sort()) {
    const path = join(directory, name);
    const stat = fs.lstatSync(path);
    if (stat.isSymbolicLink()) entries[name] = `link:${fs.readlinkSync(path)}`;
    else if (stat.isDirectory()) entries[name] = 'dir';
    else entries[name] = fs.readFileSync(path).toString('hex');
  }
  return entries;
}

/** The names in the admission directory of `state`. */
export const namesIn = (state) => fs.readdirSync(admissionOf(state)).sort();

/** Removes every closer in the admission directory of `state`, by hand, as the owner's `resume` would. */
export const removeClosers = (state) => {
  for (const name of fs.readdirSync(admissionOf(state))) fs.rmSync(join(admissionOf(state), name));
};

/** The node:fs calls the module makes, each replaced where `overrides` names it. */
export const fsWith = (overrides) => ({ ...fs, ...overrides });

/** Whether this process runs as root, which reads and writes past every permission bit. */
export const asRoot = typeof process.getuid === 'function' && process.getuid() === 0;

/**
 * The time every pinned entry carries as its access and modification time, in whole seconds: an
 * hour before now, read from the clock at each call. That is far enough back for any later write
 * to move it, and well inside the three days after which macOS's dirhelper sweeps /var/folders/,
 * the default TMPDIR, and could take an entry pinned older mid-test (cards #1845 and #2024).
 */
const PINNED = () => Math.floor(Date.now() / 1000) - 3600;

/**
 * Sets the modification time of the admission directory in `state`, and of every entry in it, to
 * an hour before now, so that any write after this, one of identical bytes included, moves a
 * modification time `stamped` reads. A file system's clock may tick too coarsely to tell two
 * writes made close together apart, but never to tell a write made now from one made an hour ago.
 */
export function pin(state) {
  const directory = admissionOf(state);
  const pinned = PINNED();
  for (const name of fs.readdirSync(directory)) fs.utimesSync(join(directory, name), pinned, pinned);
  fs.utimesSync(directory, pinned, pinned);
}

/**
 * The admission directory in `state` as `picture` has it, with the directory's and each entry's
 * inode, modification time in nanoseconds, mode, link count and owner beside it, so two stamps are
 * equal only where no entry was written, replaced, renamed, linked, or had its permissions or
 * owner changed, nor any name added to or removed from the directory.
 */
export function stamped(state) {
  const directory = admissionOf(state);
  const of = (path) => {
    const { ino, mtimeNs, mode, nlink, uid, gid } = fs.lstatSync(path, { bigint: true });
    return `${ino}:${mtimeNs}:${mode.toString(8)}:${nlink}:${uid}:${gid}`;
  };
  const entries = Object.fromEntries(fs.readdirSync(directory).sort().map((name) => [name, of(join(directory, name))]));
  return { directory: of(directory), entries, bytes: picture(directory) };
}
