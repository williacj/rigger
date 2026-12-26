// ABOUTME: The one reader of the Node floor the package's `engines.node` declares. `rigger` asks it
// before it loads the verbs, and `doctor` for its Node line. It imports only what an older Node has,
// because Node resolves every static import before it runs a line of `rigger.mjs`.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The one form of `engines.node` this reads: a single `>=` comparator over a dotted version.
 *
 * npm owns the range language, and this reads one comparator of it rather than restating the
 * whole. Where npm's answer can differ from this one (`D16` rule 3), measured by writing the
 * range and reading what comes back rather than reasoned about:
 *
 * - every other form npm accepts — `^20`, `20.x`, `>=20 <23`, `^20 || ^22` — is unread here, and
 *   a check that cannot read its floor says so rather than answering for a comparison it never
 *   made. `test/doctor.test.mjs` measures the four above;
 * - npm reads a prerelease as below the release of the same numbers, where the comparison below
 *   drops the tag, so a Node built as `25.0.0-pre` satisfies a `>=25` floor here and would not
 *   under npm. Unmeasured against npm: no command it ships answers this question on its own, and
 *   a guess about how it would answer is what `D16` rule 3 exists to refuse.
 */
const FLOOR = /^>=\s*(\d+(?:\.\d+)*)$/;

/** The `package.json` of the package this code is part of. */
const MANIFEST = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'package.json');

/** Whether a dotted version reaches a floor, each segment the floor names compared in turn. */
export function reaches(running, floor) {
  const has = running.split('-')[0].split('.').map(Number);
  const wants = floor.split('.').map(Number);
  for (const [index, want] of wants.entries()) {
    const got = has[index] ?? 0;
    if (got !== want) return got > want;
  }
  return true;
}

/**
 * The floor a `package.json` declares, as `{ declared, floor }`: `engines.node` as written, and the
 * version it names, `undefined` where it is in a form this does not read. Where the file cannot be
 * read it is `{ threw }`, what reading it threw.
 *
 * This package's own is read by default.
 */
export function readFloor(manifest = MANIFEST) {
  try {
    const declared = JSON.parse(readFileSync(manifest, 'utf8')).engines?.node;
    return { declared, floor: typeof declared === 'string' ? declared.trim().match(FLOOR)?.[1] : undefined };
  } catch (threw) {
    return { threw };
  }
}
