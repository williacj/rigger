// ABOUTME: Card #1501 step: across the whole process record, counts every signal Rigger's kill code sent and
// each whose check found a target outside the record, and lists any stop file a run directory holds.
// SOURCES: src/lib.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { PREC, S } from '../src/lib.mjs';

let signals = 0; let probes = 0; let unavailable = 0; const outside = [];
for (const l of readFileSync(PREC, 'utf8').split('\n')) {
  if (!l.includes('"ev":"rigger-signal"')) continue;
  const e = JSON.parse(l); signals++;
  if (e.signal === 0) { probes++; continue; }
  if ((e.check?.outside ?? 0) > 0 || e.check?.inRecord === false || e.target === '<outside>') outside.push({ by: e.pid, written: e.written, signal: e.signal, outside: e.check?.outside });
  // A check that printed nothing usable (its checker killed, for one) shows nothing, and is counted apart.
  else if (e.check?.unparsed || !(e.check && (e.check.members !== undefined || e.check.inRecord === true || e.check.live === false))) unavailable++;
}
console.log(`Rigger signals in the whole record: ${signals}; signal-0 probes: ${probes}; with a target outside the record: ${outside.length}; whose check is unavailable: ${unavailable}`);
for (const o of outside) console.log(JSON.stringify(o));
const dirs = [...readdirSync(`${S}/runs`).map((d) => `${S}/runs/${d}`), ...readdirSync(`${homedir()}/rigger-spike-archive/1501`).filter((d) => d.startsWith('run-')).map((d) => `${homedir()}/rigger-spike-archive/1501/${d}`)];
const stops = dirs.filter((d) => existsSync(`${d}/stop.jsonl`) && readFileSync(`${d}/stop.jsonl`, 'utf8').trim());
console.log(`run directories read: ${dirs.length}; holding a stop file: ${stops.length}`);
for (const d of stops) console.log(d.split('/').at(-1));
