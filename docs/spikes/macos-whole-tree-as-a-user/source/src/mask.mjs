// ABOUTME: Card #1501 masking, under the owner's rulings on the s001 and uid incidents: the host's name and the
// owner's numeric uid are written as <host> and <uid>. Both are read in this process and never printed.
import { hostname } from 'node:os';

const uid = String(process.getuid());
const names = [hostname(), hostname().replace(/\.local$/, '')].filter((n) => n.length >= 3);
// The uid's contexts: a launchd domain, lsof's -u argument, and uid fields. A bare number elsewhere is left,
// since the same digits appear inside times, pids and the card's own number.
const uidForms = [
  [new RegExp(`gui/${uid}(?![0-9])`, 'g'), 'gui/<uid>'],
  [new RegExp(`"-u","${uid}"`, 'g'), '"-u","<uid>"'],
  [new RegExp(`-u ${uid}(?![0-9])`, 'g'), '-u <uid>'],
  [new RegExp(`(uid[" =:]+)${uid}(?![0-9])`, 'gi'), '$1<uid>'],
];

/** The text with each occurrence masked, and how many of each there were. */
export function mask(text) {
  let t = String(text); let host = 0; let uids = 0;
  for (const n of names) { const parts = t.split(n); host += parts.length - 1; t = parts.join('<host>'); }
  for (const [re, to] of uidForms) t = t.replace(re, (m, p1) => { uids++; return to.startsWith('$1') ? `${p1}<uid>` : to; });
  // The per-user temporary directory's path, under the owner's ruling on the s082 capture (pending: as proposed).
  t = t.replace(/\/var\/folders\/[^/\s"]+\/[^/\s"]+\/T\/?/g, () => { uids++; return '<user-temp>/'; });
  return { t, host, uids };
}
