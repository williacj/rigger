// ABOUTME: Card #1501 step: for each counted run whose route counted an identified process outside the record,
// lists the spike's own processes the record names only after they exited (spawnSync) that were running at the act.
// SOURCES: src/lib.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';

const prec = readFileSync(PREC, 'utf8').split('\n').filter((l) => l.includes('"ev":"spawnSync"')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
for (const tag of readdirSync(`${S}/runs`).filter((t) => /^fx1501[A-Z]+[12]n\d{3}$/.test(t)).sort()) {
  const r = JSON.parse(readFileSync(`${S}/runs/${tag}/result.json`, 'utf8'));
  for (const a of (r.routeOut ?? []).filter((o) => o.act && o.outsideRecord > 0)) {
    const running = prec.filter((e) => e.t0_us <= a.began_us && e.t1_us >= a.began_us);
    console.log(JSON.stringify({ tag, outsideRecord: a.outsideRecord, actBegan_us: a.began_us, spawnSyncRunningAtAct: running.map((e) => ({ pid: e.pid, by: e.ppid, cmd: e.cmd.split('/').at(-1), args: e.args.slice(0, 3) })) }));
  }
}
