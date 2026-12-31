// ABOUTME: L2's pure gate rule over verdict markers, configured judges, and required check states.

import { readMarkers } from './marker.mjs';

export const GATE_CONTEXT = 'rigger/gate';

/**
 * The owner's role, as the config validator's `OWNER` spells it, which a test holds equal to
 * this. The rule tells the owner from an agent judge by this name, never by whether a provider is
 * handed (`D24`; the delta's section 3), and imports nothing but the marker reader to know it.
 */
export const OWNER = 'owner';

/** A provider's form, as the marker's `provider` is read: one or more characters and no whitespace. */
const PROVIDER = /^\S+$/;

/**
 * The gate's answer for a card round. `comments` have the forge read's shape; `card`, `pull`,
 * `head`, `digest` and acceptance-item `count` identify the round; `judges` is the kind's ordered
 * panel, as L2's panel function answers it: `{ role: 'owner' }` for the owner, `{ role, provider }`
 * for an agent judge, `provider` the one the config requires of it for the card, or one `{ conflict
 * }` in place of every entry, which refuses the card with its reason and reads no marker. `checks`
 * is the required contexts' state map. A panel naming no owner is refused too by the owner's marker
 * at the round where that is not sound (`R-GATE-134`); it asks for none. Each refusal names a judge or check and its reason. For one
 * judge it is the first that applies: no fresh marker, edited, unreadable, the provider, the
 * verdict, the coverage, then each unmet item. The caller determines the judges and checks before
 * asking this pure rule.
 */
export function gateAnswer({ comments, card, pull, head, digest, count, judges, checks }) {
  const conflict = judges.find((entry) => entry.conflict !== undefined);
  const refusals = conflict === undefined ? judgeRefusals({ comments, card, pull, head, digest, count, judges }) : [{ judge: '(panel)', reason: conflict.conflict }];
  for (const [check, { state }] of Object.entries(checks)) {
    if (state !== 'passed') refusals.push({ check, reason: ['failed', 'pending', 'absent'].includes(state) ? state : `unknown check state: ${state}` });
  }
  return refusals.length === 0 ? { admit: true } : { admit: false, refusals };
}

/** The refusals of each of `judges`, a panel holding no conflict, read from `comments` at the round. */
function judgeRefusals({ comments, card, pull, head, digest, count, judges }) {
  const { governing, markers } = readMarkers(comments, { card, pull, head, digest, count, owner: judges.some(({ role }) => role === OWNER) });
  // A panel naming no owner still reads the owner's governing marker, and asks for none (`R-GATE-134`).
  const unasked = governing.has(OWNER) && !judges.some(({ role }) => role === OWNER) ? [{ role: OWNER }] : [];
  const refusals = [...judges, ...unasked].flatMap(({ role: judge, provider }) => {
    const read = judgeRead(governing, markers, { role: judge, provider }, { head, digest });
    if (read.marker === undefined) return [{ judge, reason: read.reason }];
    if (read.marker.verdict !== 'sound') return [{ judge, reason: `verdict ${read.marker.verdict}` }];
    if (read.marker.coverage === 'insufficient') return [{ judge, reason: `coverage insufficient: ${read.marker.coverageReason}` }];
    return read.marker.items.flatMap((item, index) => item === 'met' ? [] : [{ judge, reason: `item ${index + 1} unmet` }]);
  });
  if (judges.length === 0) refusals.push({ judge: '(none)', reason: 'no judges configured' });
  return refusals;
}

/**
 * The gate's read of judge `judge`, required to run on `provider`, from `governing` and `markers`,
 * as `readMarkers` answers them at `head` and `digest`: `{ marker }`, the verdict it reads as that
 * judge's, or `{ reason }`, why it reads none. For one judge the reason is the first that applies:
 * the panel, no fresh marker, edited, unreadable, then the provider.
 */
export function judgeRead(governing, markers, { role: judge, provider }, { head, digest }) {
  const owner = judge === OWNER;
  if (!owner && !(typeof provider === 'string' && PROVIDER.test(provider))) return { reason: 'no provider is required of it, so the panel is malformed' };
  const held = governing.get(judge);
  if (held === undefined) {
    const olderDigest = markers.filter((each) => each.role === judge && each.head === head && each.digest !== digest).at(-1);
    if (olderDigest) return { reason: `stale digest: ${olderDigest.digest}; current digest: ${digest}` };
    const older = markers.filter((each) => each.role === judge && each.head !== head).at(-1);
    return { reason: older ? `stale head: ${older.head}; current head: ${head}` : 'no marker' };
  }
  if (held.edited) return { reason: 'marker edited' };
  if (held.state === 'unreadable') return { reason: `unreadable: ${held.reason}` };
  const named = held.marker.provider;
  if (owner && named !== undefined) return { reason: `the owner's marker names a provider: ${named}` };
  if (!owner && named === undefined) return { reason: `names no provider; the config requires ${provider}` };
  if (!owner && named !== provider) return { reason: `provider ${named}; the config requires ${provider}` };
  return { marker: held.marker };
}
