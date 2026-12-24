// ABOUTME: L2's check of a verdict a dispatched judge has written, before it posts it: the gate's own
// read of that one comment, what in it is at fault where the gate reads no verdict, and each line of
// it that names the home directory.

import { withoutHome } from '../substrate/home-path.mjs';
import { judgeRead } from './gate.mjs';
import { itemsRuled, noMarkerWhy, parseMarker, readMarkers } from './marker.mjs';

/** The fields placing a verdict on its card, pull request, head, acceptance and judge. */
const PLACING = ['card', 'pull', 'head', 'digest', 'role'];

/**
 * The check a judge Rigger dispatched runs on `body`, the verdict it has written, before posting it:
 * the gate's own read of that comment, posted alone by an account with write access, for the judge
 * `role` required to run on `provider`, at the `card`, `pull`, `head`, acceptance `digest` and item
 * `count` its instruction gives. It also refuses a verdict whose `dispatch` or `evidence` is other
 * than the instruction's, or absent, since L2 reads the one to place the verdict's timing, and one
 * that names the home directory the check runs under (`R-LOOP-49`), whatever the gate reads. It answers
 * `{ readable: true }`, or `{ readable: false, faults }`, each fault one line naming what is at fault.
 */
export function checkVerdict(body, given) {
  const { card, pull, head, digest, count, role, provider } = given;
  const comment = { body, createdAt: '1970-01-01T00:00:00Z', id: 'checked', author: role, permission: 'write', edited: false };
  const { governing, markers } = readMarkers([comment], { card, pull, head, digest, count });
  const read = judgeRead(governing, markers, { role, provider }, { head, digest });
  const faults = read.marker === undefined ? [read.reason, ...unreadWhy(body, given, read.reason)] : [];
  for (const key of read.marker === undefined ? [] : ['dispatch', 'evidence']) {
    const held = read.marker[key];
    if (held !== given[key]) faults.push(held === undefined ? `the field ${key} is absent, where the instruction gives ${given[key]}` : `the field ${key} holds ${held}, where the instruction gives ${given[key]}`);
  }
  for (const [at, line] of body.split(/\r?\n/).entries()) {
    if (withoutHome(line) !== line) faults.push(`line ${at + 1} names the home directory; write ~ in its place`);
  }
  return faults.length === 0 ? { readable: true } : { readable: false, faults };
}

/**
 * Why the gate reads no verdict in `body`, beside `reason`, the gate's own: where its block opens,
 * the parse's faults where the gate's reason does not already give them, each placing field other
 * than the instruction's, and an item count other than the acceptance's.
 */
function unreadWhy(body, given, reason) {
  const parsed = parseMarker(body, given.count);
  if (parsed.state === 'none') return [noMarkerWhy(body)];
  const named = parsed.marker ?? parsed.fields;
  const faults = parsed.state === 'unreadable' && reason !== `unreadable: ${parsed.reason}` ? [parsed.reason] : [];
  for (const key of PLACING) {
    if (Object.hasOwn(named, key) && String(named[key]).trim() !== String(given[key])) faults.push(`the block names ${key} ${named[key]}, where the instruction gives ${given[key]}`);
  }
  const ruled = itemsRuled(body);
  if (ruled !== given.count) faults.push(`the block rules ${ruled} item${ruled === 1 ? '' : 's'}, where the acceptance has ${given.count}`);
  return faults;
}
