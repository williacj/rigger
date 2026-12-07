// ABOUTME: Card #1501 step: names each run whose route state had an identified target the second masking pass
// wrote as outside, with that line's "how" field, and whether that run's route counted it outside the record.
// SOURCES: src/lib.mjs src/mask2.mjs src/outside.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';
import { maskerFor } from '../src/mask2.mjs';

const m2 = maskerFor({ commandRecord: readFileSync(`${S}/record/command-record.md`, 'utf8'), processRecord: readFileSync(PREC, 'utf8'), deviceValues: new Set() });
for (const run of readdirSync(`${S}/runs`).sort()) {
  const f = `${S}/runs/${run}/route-state.txt`; if (!existsSync(f)) continue;
  const before = m2.counts.routeId;
  const text = readFileSync(f, 'utf8');
  const out = m2.runFile(run, 'route-state.txt', text);
  if (m2.counts.routeId > before) {
    const hows = text.split('\n').filter((l, i) => out.split('\n')[i] === 'id <outside>').map((l) => l.split(' ')[5]);
    const ro = existsSync(`${S}/runs/${run}/route-out.txt`) ? readFileSync(`${S}/runs/${run}/route-out.txt`, 'utf8') : '';
    console.log(JSON.stringify({ run, masked: m2.counts.routeId - before, how: hows, routeOutsideRecord: [...ro.matchAll(/"outsideRecord":(\d+)/g)].map((m) => Number(m[1])) }));
  }
}
