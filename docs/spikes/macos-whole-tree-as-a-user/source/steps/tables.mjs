// ABOUTME: Card #1501 step: computes, from every counted run's files and the process record, each figure the
// card asks per route and ending, and writes the per-run table to the published set's draft.
// SOURCES: src/lib.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';

const runs = readdirSync(`${S}/runs`).filter((t) => /^fx1501[A-Z]+[12]n\d{3}$/.test(t)).sort();
const jl = (p) => (existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return {}; } }) : []);
const prec = jl(PREC);
const signals = new Map();
for (const e of prec) if (e.ev === 'rigger-signal') { if (!signals.has(e.pid)) signals.set(e.pid, []); signals.get(e.pid).push(e); }
const members = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'];
const groups = new Map();
// The run before each run, in time, counted or not (an uncounted run's result is the spike's own capture in the
// archive, read back here), and when its every recorded process was shown gone.
const archive = `${process.env.HOME}/rigger-spike-archive/1501`;
const every = [...runs.map((t) => `${S}/runs/${t}/result.json`), ...readdirSync(archive).filter((d) => /^run-fx1501[A-Z]+[12]n\d{3}$/.test(d)).map((d) => `${archive}/${d}/result.json`)]
  .filter((p) => existsSync(p)).map((p) => JSON.parse(readFileSync(p, 'utf8'))).filter((r) => r.supervisor?.start_us)
  .sort((a, b) => a.supervisor.start_us - b.supervisor.start_us);
const before = new Map(every.map((r, i) => [r.tag, i > 0 ? every[i - 1] : undefined]));
const rows = [];
for (const tag of runs) {
  const r = JSON.parse(readFileSync(`${S}/runs/${tag}/result.json`, 'utf8'));
  if (!r.counted) continue;
  const key = `${r.route} ${r.ending}`;
  const last = r.readings.at(-1);
  const at = (role, rd) => rd.states.find((s) => s.role === role)?.alive;
  const lastAt = Date.parse(last.states[0].at) * 1000;
  // Ending to last member gone: from the poller's 10 ms reads, counting only a member gone before the last reading.
  const gone = Object.fromEntries((r.poll?.gone ?? []).filter((g) => g.at_us <= lastAt).map((g) => [g.role, g.at_us]));
  const allGone = members.every((m) => gone[m] !== undefined);
  const lastGone = allGone ? Math.max(...members.map((m) => gone[m])) : undefined;
  // Rigger's signals in this run's interval, by outcome. A check that could not be read (the checker was killed,
  // or printed nothing usable) is counted as unavailable, never as clean.
  const from = r.supervisor.start_us; const to = r.allGoneAt ? Date.parse(r.allGoneAt) * 1000 : Infinity;
  const sig = [...(signals.get(r.supervisor?.pid) ?? []), ...(signals.get(r.fresh?.pid) ?? [])].filter((s) => s.t_us >= from && s.t_us <= to);
  const nonzero = sig.filter((s) => s.signal !== 0);
  const riggerOutside = nonzero.filter((s) => (s.check?.outside ?? 0) > 0 || s.check?.inRecord === false || s.check?.target === '<outside>').length;
  const unavailable = nonzero.filter((s) => s.check?.unparsed || !(s.check && (s.check.members !== undefined || s.check.inRecord === true || s.check.live === false))).length - riggerOutside;
  const unavailableGroup = nonzero.filter((s) => s.check?.unparsed && Number(s.target) === -r.roles.root?.pid).length;
  const riggerClean = nonzero.length - riggerOutside - unavailable;
  const routeOutside = (r.routeOut ?? []).filter((o) => o.act).reduce((n, o) => n + (o.outsideRecord ?? 0), 0);
  const hasEvents = existsSync(`${S}/runs/${tag}/events.jsonl`);
  const eventsOutside = jl(`${S}/runs/${tag}/events.jsonl`).filter((e) => e.fields?.outsideRecord).length;
  const m7 = r.roles.M7;
  let ident;
  const tracked = jl(`${S}/runs/${tag}/tracked.jsonl`).flatMap((t) => t.added.map((a) => ({ pid: a.pid, at: t.t_us })));
  const tm = tracked.find((t) => t.pid === m7.pid); if (tm) ident = tm.at;
  const st = existsSync(`${S}/runs/${tag}/route-state.txt`) ? readFileSync(`${S}/runs/${tag}/route-state.txt`, 'utf8').split('\n').filter((l) => l.startsWith('id ')).map((l) => l.split(' ')) : [];
  const sm = st.find((s) => Number(s[1]) === m7.pid); if (sm && (ident === undefined || Number(sm[3]) < ident)) ident = Number(sm[3]);
  const am = (r.routeOut ?? []).find((o) => o.sent && o.pid === m7.pid); if (am && ident === undefined) ident = am.seen_us;
  const row = {
    tag, key, loadBefore: r.loadBefore, loadAfter: r.loadAfter, slot: `${r.slotBefore}/${r.slotAfter}`,
    wall_ms: r.span.wall_ms.toFixed(1), sleepStopping_ms: r.span.uptimeRaw_ms.toFixed(1), previousGoneAt: r.previousGoneAt ?? (before.get(tag) ? `${before.get(tag).allGoneAt} (${before.get(tag).tag}'s own clean-up)` : '(the first run)'),
    previousBeforeStart: (() => { const p = r.previousGoneAt ?? before.get(tag)?.allGoneAt; return p ? Date.parse(p) * 1000 < r.supervisor.start_us : true; })(),
    beforeAllAlive: [...members, 'C'].every((m) => r.beforeEnding.find((b) => b.role === m)?.alive),
    endingAfterM7_ms: ((r.endingStart_us - m7.self_wall_us) / 1000).toFixed(1),
    readings: r.readings.map((rd) => [...members, 'C'].map((m) => (at(m, rd) ? 'A' : '-')).join('')),
    m7Ended: !at('M7', last), allEnded: members.every((m) => !at(m, last)), cAlive: !!at('C', last),
    lastGone_ms: lastGone ? ((lastGone - r.endingStart_us) / 1000).toFixed(1) : null, bound_ms: ((lastAt - r.endingStart_us) / 1000).toFixed(0),
    m7Ident_ms: ident !== undefined ? ((ident - m7.self_wall_us) / 1000).toFixed(2) : null,
    outside: riggerOutside + routeOutside + eventsOutside, riggerOutside, routeOutside, riggerSignals: sig.length,
    signal0: sig.length - nonzero.length, riggerClean, unavailable, unavailableGroup, hasEvents, eventsOutside,
  };
  rows.push(row);
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(row);
}
for (const [key, g] of [...groups].sort()) {
  const times = g.filter((x) => x.lastGone_ms !== null).map((x) => Number(x.lastGone_ms));
  const ids = g.filter((x) => x.m7Ident_ms !== null).map((x) => Number(x.m7Ident_ms));
  console.log(JSON.stringify({
    key, counted: g.length, m7Ended: g.filter((x) => x.m7Ended).length, allEnded: g.filter((x) => x.allEnded).length, cAliveAtLast: g.filter((x) => x.cAlive).length,
    beforeAllAlive: g.filter((x) => x.beforeAllAlive).length, previousGoneBeforeStart: g.filter((x) => x.previousBeforeStart).length, endingAfterM7MinMs: Math.min(...g.map((x) => Number(x.endingAfterM7_ms))),
    lastGoneMaxMs: times.length ? Math.max(...times) : null, lastGoneRuns: times.length, boundMinMs: Math.min(...g.map((x) => Number(x.bound_ms))),
    m7IdentMaxMs: ids.length ? Math.max(...ids) : null, m7IdentRuns: ids.length,
    outsideTotal: g.reduce((n, x) => n + x.outside, 0), riggerOutside: g.reduce((n, x) => n + x.riggerOutside, 0), riggerSignals: g.reduce((n, x) => n + x.riggerSignals, 0),
    signal0: g.reduce((n, x) => n + x.signal0, 0), riggerClean: g.reduce((n, x) => n + x.riggerClean, 0), unavailable: g.reduce((n, x) => n + x.unavailable, 0), unavailableGroup: g.reduce((n, x) => n + x.unavailableGroup, 0), runsWithUnavailable: g.filter((x) => x.unavailable > 0).length, runsWithEvents: g.filter((x) => x.hasEvents).length,
    loadMax: Math.max(...g.flatMap((x) => [x.loadBefore, x.loadAfter])), spanDiffMaxMs: Math.max(...g.map((x) => Math.abs(x.wall_ms - x.sleepStopping_ms))).toFixed(3),
  }));
}
mkdirSync(`${S}/publish-draft`, { recursive: true });
const head = '| Run | Route, ending | Load before / after | Slot before / after | Wall / sleep-stopping span (ms) | Previous run shown gone | M1–M7, C alive before | Ending after M7 (ms) | Readings, M1–M7 then C | M7 ended | C alive at last | Ending to last member gone (ms), else bound | M7 identified after (ms) | Rigger\'s signals: attempted; signal 0; checked, none outside; checked, outside; check unavailable (of which to the run\'s own group) | Route\'s identified targets outside the record | L0 kill events: outside the record, or no events file |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
writeFileSync(`${S}/publish-draft/runs.md`, `ABOUTME: Card #1501 per-run table: every counted run's figures, computed by step tables.mjs from the run's files and the process record.\n\n# Every counted run\n\nA reading lists M1 to M7 and then C, \`A\` alive and \`-\` gone.\n\n${head}${rows.map((x) => `| ${x.tag} | ${x.key} | ${x.loadBefore} / ${x.loadAfter} | ${x.slot} | ${x.wall_ms} / ${x.sleepStopping_ms} | ${x.previousGoneAt} | ${x.beforeAllAlive ? 'yes' : 'no'} | ${x.endingAfterM7_ms} | ${x.readings.join(', ')} | ${x.m7Ended ? 'yes' : 'no'} | ${x.cAlive ? 'yes' : 'no'} | ${x.lastGone_ms ?? `not within ${x.bound_ms}`} | ${x.m7Ident_ms ?? 'not identified'} | ${x.riggerSignals}; ${x.signal0}; ${x.riggerClean}; ${x.riggerOutside}; ${x.unavailable} (${x.unavailableGroup}) | ${x.routeOutside} | ${x.hasEvents ? x.eventsOutside : 'no events file'} |`).join('\n')}\n`);
console.log(`rows: ${rows.length}`);
