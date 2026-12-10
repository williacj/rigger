// ABOUTME: Card #1501 step: places the unparsed signal checks outside counted runs, by the step and run whose
// interval holds them, and counts counted runs with no L0 events file by route and ending. Counts and tags only.
// SOURCES: src/lib.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { PREC, S, log } from '../src/lib.mjs';

const jl = (p) => (existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []);
const signals = jl(PREC).filter((e) => e.ev === 'rigger-signal' && e.signal !== 0 && e.check?.unparsed);
const arch = `${homedir()}/rigger-spike-archive/1501`;
const all = [...readdirSync(`${S}/runs`).map((t) => `${S}/runs/${t}/result.json`), ...readdirSync(arch).filter((d) => d.startsWith('run-')).map((d) => `${arch}/${d}/result.json`)].filter(existsSync).map((p) => JSON.parse(readFileSync(p, 'utf8')));
for (const s of signals) {
  const r = all.find((x) => (x.supervisor?.pid === s.pid || x.fresh?.pid === s.pid) && x.supervisor?.start_us <= s.t_us && (!x.allGoneAt || Date.parse(x.allGoneAt) * 1000 >= s.t_us));
  if (r && r.counted) continue;
  console.log(JSON.stringify({ at: s.written, run: r?.tag ?? 'no run result holds it', counted: r?.counted ?? null, targetIsRunGroup: r ? Number(s.target) === -r.roles?.root?.pid : null }));
}
const counted = readdirSync(`${S}/runs`).filter((t) => /^fx1501[A-Z]+[12]n\d{3}$/.test(t)).map((t) => JSON.parse(readFileSync(`${S}/runs/${t}/result.json`, 'utf8'))).filter((r) => r.counted);
const none = {};
for (const r of counted) if (!existsSync(`${S}/runs/${r.tag}/events.jsonl`)) { const k = `${r.route} ${r.ending}`; none[k] = (none[k] ?? 0) + 1; }
log('counted runs with no L0 events file, by route and ending:', JSON.stringify(none));
