// ABOUTME: Card #1501: the pids of processes the spike did not start that its records name: each go's parent (the
// harness's shell) and every process s032's walk read past go, with the span in which each was that process.
/** From the local command record and process record, the outside pids and when each named an outside process. */
export function outsidePids(commandRecord, processRecord) {
  const entries = processRecord.split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const goPids = new Set(entries.filter((e) => e.prog === 'go' && e.ev === 'self').map((e) => e.pid));
  const harness = new Set(entries.filter((e) => e.prog === 'go' && e.ev === 'self').map((e) => e.ppid));
  // When each harness pid was a harness shell: while a step it started ran, from its orch's first entry to its
  // orch's exit. A pid is given out again only once its process is gone, so each step's span is exact for it.
  const spans = new Map();
  const span = (pid, a, b) => { if (!Number.isFinite(a) || !Number.isFinite(b)) return; if (!spans.has(pid)) spans.set(pid, []); spans.get(pid).push([a, b]); };
  const orchStart = new Map();
  for (const e of entries) {
    if (e.ev === 'self' && Array.isArray(e.argv) && e.argv.some((a) => String(a).endsWith('/src/orch.mjs'))) orchStart.set(e.pid, { parent: e.ppid, at: Date.parse(e.written) });
    else if (e.ev === 'exit' && orchStart.has(e.pid)) { const o = orchStart.get(e.pid); span(o.parent, o.at, Date.parse(e.written)); orchStart.delete(e.pid); }
  }
  // A step whose orch wrote no exit (s025, whose chain the task stop orphaned, ended by s032) is held until the
  // next step's orch began plus that step's run, which ended it: 60 s past the next orch's first entry.
  const starts = entries.filter((e) => e.ev === 'self' && Array.isArray(e.argv) && e.argv.some((a) => String(a).endsWith('/src/orch.mjs'))).map((e) => Date.parse(e.written)).sort((a, b) => a - b);
  for (const o of orchStart.values()) { const next = starts.find((t) => t > o.at); span(o.parent, o.at, next === undefined ? Infinity : next + 60_000); }
  // s032's walk: its own ancestors, read one start-of at a time from the step's pid up, during s032.
  const at = commandRecord.indexOf('\n### step s032\n');
  const end = commandRecord.indexOf('\n### step ', at + 5);
  const entry = at >= 0 ? commandRecord.slice(at, end) : '';
  const orch = Number(/- orch pid (\d+), parent (\d+)/.exec(entry)?.[1]);
  const s032 = [Date.parse(/- start: (\S+)/.exec(entry)?.[1]), Date.parse(/- end: ([^,\s]+)/.exec(entry)?.[1])];
  const read = [...entry.matchAll(/^\{"pid":(\d+),"ppid":(\d+),"pgid":(\d+)/gm)].map((m) => m.slice(1).map(Number));
  const walk = new Set();
  let past = false;
  for (const [pid, ppid, pgid] of read) {
    if (pid === orch) { past = true; walk.add(ppid); walk.add(pgid); continue; }
    if (past) { walk.add(pid); walk.add(ppid); walk.add(pgid); }
  }
  walk.delete(0); walk.delete(1); walk.delete(orch);
  for (const p of walk) span(p, s032[0], s032[1]);
  /** Whether pid named an outside process at time t (ms): a harness or walk pid, inside one of its spans, with 1 s slack. */
  const outsideAt = (pid, t) => (harness.has(pid) || walk.has(pid)) && (spans.get(pid) ?? []).some(([a, b]) => t >= a - 1000 && t <= b + 1000);
  return { harness, walk, goPids, outsideAt };
}
