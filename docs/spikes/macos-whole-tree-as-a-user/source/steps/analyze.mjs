// ABOUTME: Card #1501 step: reads every run's result and the process record, and prints per run what the card
// counts: readings, what the route identified and signalled, Rigger's signals and any outside the record.
// Usage (as step arguments): [tag prefix ...] — only runs whose tag starts with one of them; all when none.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';

const prefixes = process.argv.slice(2);
const prec = readFileSync(PREC, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return {}; } });
const signalsBy = new Map();
for (const e of prec) if (e.ev === 'rigger-signal') { if (!signalsBy.has(e.pid)) signalsBy.set(e.pid, []); signalsBy.get(e.pid).push(e); }
const jl = (p) => (existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)) : []);
const map = (states) => Object.fromEntries(states.map((s) => [s.role, s.alive ? 'A' : '-']));
for (const tag of readdirSync(`${S}/runs`).filter((t) => t.startsWith('fx1501') && (!prefixes.length || prefixes.some((p) => t.startsWith(p)))).sort()) {
  const f = `${S}/runs/${tag}/result.json`; if (!existsSync(f)) continue;
  const r = JSON.parse(readFileSync(f, 'utf8'));
  const sig = [...(signalsBy.get(r.supervisor?.pid) ?? []), ...(signalsBy.get(r.fresh?.pid) ?? [])];
  const outside = sig.filter((s) => s.check?.outside > 0 || s.check?.target === '<outside>' || s.check?.inRecord === false);
  const tracked = jl(`${S}/runs/${tag}/tracked.jsonl`).flatMap((t) => t.added.map((a) => ({ pid: a.pid, at: t.t_us })));
  const m7 = r.roles?.M7;
  const m7tracked = tracked.find((t) => t.pid === m7?.pid);
  const state = existsSync(`${S}/runs/${tag}/route-state.txt`) ? readFileSync(`${S}/runs/${tag}/route-state.txt`, 'utf8').split('\n').filter((l) => l.startsWith('id ')).map((l) => l.split(' ')) : [];
  const m7seen = state.find((s) => Number(s[1]) === m7?.pid)?.[3] ?? r.routeOut?.find((o) => o.pid === m7?.pid)?.seen_us;
  const acts = r.routeOut?.filter((o) => o.act || o.watch) ?? [];
  const events = jl(`${S}/runs/${tag}/events.jsonl`);
  console.log(JSON.stringify({
    tag, counted: r.counted, why: r.why,
    before: Object.values(map(r.beforeEnding ?? [])).join(''),
    readings: r.readings?.map((x) => map(x.states)),
    route: acts.map((a) => ({ act: a.act, watch: a.watch, stopped: a.stopped, observed: a.observed, signalled: a.signalled, outsideRecord: a.outsideRecord, events: a.events, reads: a.reads })),
    riggerSignals: sig.length, riggerOutside: outside.length,
    eventsOutside: events.filter((e) => e.fields?.outsideRecord).length,
    killedByL0: events.filter((e) => /killed$/.test(e.event)).map((e) => `${e.event}:${Object.entries(r.roles).find(([, v]) => v.pid === e.fields.pid)?.[0] ?? e.fields.pid}`),
    m7TrackedAfter_ms: m7tracked && m7 ? (m7tracked.at - m7.self_wall_us) / 1000 : null,
    m7SeenAfter_ms: m7seen && m7 ? (Number(m7seen) - m7.self_wall_us) / 1000 : null,
  }));
}
