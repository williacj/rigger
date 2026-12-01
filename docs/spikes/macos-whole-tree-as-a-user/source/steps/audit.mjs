// ABOUTME: Card #1501 step: audits every claim of "none" or zero in the report against missing, unparsed or failed
// observations: Rigger's signals by check outcome, with each unparsed check's target recovered from the run's own
// records where they show it; the readings' completeness; the clocks, loads and poller data; the route acts; and
// the leftover check's batches. It prints counts and run tags only.
// SOURCES: src/lib.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PREC, S, log } from '../src/lib.mjs';

const jl = (p) => (existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : []);
const prec = jl(PREC);
const signals = prec.filter((e) => e.ev === 'rigger-signal');
const runs = readdirSync(`${S}/runs`).filter((t) => /^fx1501[A-Z]+[12]n\d{3}$/.test(t)).map((t) => JSON.parse(readFileSync(`${S}/runs/${t}/result.json`, 'utf8'))).filter((r) => r.counted);
const key = (r) => `${r.route} ${r.ending}`;

// A. Rigger's signals, by run and outcome.
const byRun = new Map();
const unrecovered = [];
const claimed = new Set();
for (const r of runs) {
  const from = r.supervisor.start_us; const to = r.allGoneAt ? Date.parse(r.allGoneAt) * 1000 : Infinity;
  const mine = signals.filter((s) => (s.pid === r.supervisor.pid || s.pid === r.fresh?.pid) && s.t_us >= from && s.t_us <= to);
  const group = r.roles.root?.pid;
  const members = new Map(Object.entries(r.roles).filter(([, v]) => v.pid && v.start_us).map(([k, v]) => [v.pid, { role: k, start_us: v.start_us }]));
  for (const t of jl(`${S}/runs/${r.tag}/tracked.jsonl`)) for (const a of t.added) if (!members.has(a.pid)) members.set(a.pid, { role: 'tracked', start_us: null });
  const gone = new Map((r.poll?.gone ?? []).map((g) => [r.roles[g.role]?.pid, g.at_us]));
  const killedPids = jl(`${S}/runs/${r.tag}/events.jsonl`).filter((e) => /killed$/.test(e.event)).map((e) => e.fields);
  const c = { attempted: 0, signal0: 0, checkedClean: 0, checkedOutside: 0, unparsed: 0, unparsedGroupOfRun: 0, unparsedRecordedPidAlive: 0, unparsedUnrecovered: 0, eventsOutside: killedPids.filter((f) => f.outsideRecord).length };
  for (const s of mine) {
    claimed.add(s);
    c.attempted++;
    if (s.signal === 0) { c.signal0++; continue; }
    if (s.check?.unparsed) {
      c.unparsed++;
      const target = Number(s.target);
      if (target < 0 && -target === group) c.unparsedGroupOfRun++;
      else if (target > 0 && members.has(target) && (gone.get(target) === undefined || s.t_us <= gone.get(target))) c.unparsedRecordedPidAlive++;
      else { c.unparsedUnrecovered++; unrecovered.push({ tag: r.tag, signal: s.signal, targetKind: target < 0 ? 'group' : 'pid', isRunGroup: -target === group, isRunMember: members.has(target), at: s.written }); }
      continue;
    }
    if ((s.check?.outside ?? 0) > 0 || s.check?.inRecord === false || s.check?.target === '<outside>') c.checkedOutside++;
    else if (s.check && (s.check.members !== undefined || s.check.inRecord === true || s.check.live === false)) c.checkedClean++;
    else { c.unparsed++; c.unparsedUnrecovered++; unrecovered.push({ tag: r.tag, signal: s.signal, check: 'no usable fields', at: s.written }); }
  }
  const k = key(r);
  if (!byRun.has(k)) byRun.set(k, { runs: 0 });
  const g = byRun.get(k); g.runs++;
  for (const [f, v] of Object.entries(c)) g[f] = (g[f] ?? 0) + v;
}
const all = { attempted: signals.length, signal0: signals.filter((s) => s.signal === 0).length };
all.nonzero = all.attempted - all.signal0;
all.unparsed = signals.filter((s) => s.signal !== 0 && s.check?.unparsed).length;
all.checkedOutside = signals.filter((s) => s.signal !== 0 && ((s.check?.outside ?? 0) > 0 || s.check?.inRecord === false)).length;
all.outsideCountedRuns = signals.filter((s) => !claimed.has(s)).length;
all.unparsedOutsideCountedRuns = signals.filter((s) => !claimed.has(s) && s.signal !== 0 && s.check?.unparsed).length;
log('A. Rigger signals over the whole record:', JSON.stringify(all));
for (const [k, v] of [...byRun].sort()) log(`A. ${k}:`, JSON.stringify(v));
log('A. unparsed checks not recovered from the run\'s own records:', unrecovered.length);
for (const u of unrecovered) console.log(JSON.stringify(u));
// Why the checker failed: its spawn's exit, by the preload's spawnSync entry just before each unparsed signal.
const checkSpawns = prec.filter((e) => e.ev === 'spawnSync' && Array.isArray(e.args) && e.args[0] === 'check');
const how = {};
for (const s of signals.filter((x) => x.check?.unparsed)) { const sp = checkSpawns.filter((e) => e.ppid === s.pid && e.t1_us <= s.t_us + 1000 && e.t0_us >= s.t_us - 5_000_000).at(-1); const k2 = sp ? `status=${sp.status},signal=${sp.signal}` : 'no spawn entry'; how[k2] = (how[k2] ?? 0) + 1; }
log('A. the checker spawn of each unparsed check, by its exit:', JSON.stringify(how));

// B. Readings complete: every reading of every counted run has a state for each target.
const incomplete = runs.filter((r) => [r.beforeEnding, ...r.readings.map((x) => x.states)].some((st) => !st || st.length < 9 || st.some((s) => s.alive === undefined)));
log('B. counted runs with a reading missing a target or a state:', incomplete.length, incomplete.map((r) => r.tag).join(' '));
// C. Clocks and loads numeric.
const badNum = runs.filter((r) => ![r.span?.wall_ms, r.span?.uptimeRaw_ms, r.loadBefore, r.loadAfter].every(Number.isFinite));
log('C. counted runs with a span or load not a number:', badNum.length);
// D. Each candidate run's route acted and printed its act line with outsideRecord.
const cand = runs.filter((r) => !['base', 'main', 'job'].includes(r.route));
const noAct = cand.filter((r) => !(r.routeOut ?? []).some((o) => o.act && Number.isFinite(o.outsideRecord)));
log('D. counted candidate runs with no act line carrying outsideRecord:', noAct.length, 'of', cand.length, noAct.map((r) => r.tag).join(' '));
// E. Poller: each member a run ended has a gone time; each run's poller began.
const noPoll = runs.filter((r) => !r.poll?.began_us);
const endedNoGone = runs.filter((r) => { const last = r.readings.at(-1).states; return last.filter((s) => !s.alive && s.role !== 'C' && s.role !== 'root').some((s) => !(r.poll?.gone ?? []).some((g) => g.role === s.role)); });
log('E. counted runs whose poller did not begin:', noPoll.length, '; with a member gone at the last reading but no poller gone time:', endedNoGone.length, endedNoGone.map((r) => r.tag).join(' '));
// F. Each run's previous-run check, and its own shown-gone time, read.
log('F. counted runs with no previous-run read time:', runs.filter((r) => !r.previousGoneAt).length, '(the first of each step falls back to the run before it); with no shown-gone time of their own:', runs.filter((r) => !r.allGoneAt).length);
// G. The events files: every counted run has one, and the L0 kills there.
log('G. counted runs with no events file:', runs.filter((r) => !existsSync(`${S}/runs/${r.tag}/events.jsonl`)).length);
// H. The leftover check's alive batches: each exited 0 and printed a line per identity it was given.
const rec = readFileSync(`${S}/record/command-record.md`, 'utf8');
const at = rec.indexOf('\n### step s113\n'); const end = rec.indexOf('\n### step ', at + 5);
const s113 = rec.slice(at, end);
const batches = [...s113.matchAll(/\$ \["[^"]*ptool","alive",([^\]]*)\][^\n]*\n\[[^\]]*\] exit (\S+), pid \d+, output (\d+) bytes/g)].map((m) => ({ ids: m[1].split(',').length, exit: m[2], bytes: Number(m[3]) }));
log('H. s113 alive batches:', batches.length, '; exited non-zero:', batches.filter((b) => b.exit !== '0').length, '; printing under 80 bytes an identity:', batches.filter((b) => b.bytes < 80 * b.ids).length);
writeFileSync(`${S}/audit-unrecovered.json`, JSON.stringify(unrecovered, null, 1));
