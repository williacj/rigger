// ABOUTME: Card #1501 step: rule 3's leftover check after the last run and the clean-up: a count of processes
// whose argv carries the spike's run tag, and each recorded process's pid, start and exit, written to the draft.
// SOURCES: src/lib.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PREC, PTOOL, S, lines, log, run } from '../src/lib.mjs';

// pgrep prints only the pids whose argv matches; the count is all this step keeps of it.
for (const pattern of ['fx1501', 'spike1501']) {
  const r = await run('/usr/bin/pgrep', ['-f', pattern], { quiet: true, okCodes: [0, 1] });
  log(`processes whose argv carries ${pattern}: ${r.stdout.split('\n').filter(Boolean).length} (pgrep exit ${r.code})`);
}
const entries = readFileSync(PREC, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
// One process per pid and start: a kernel start where one was read, else the starter's window.
const procs = new Map(); const byPid = new Map();
for (const e of entries) {
  if (!e.pid) continue;
  const near = byPid.get(e.pid) ?? [];
  let p = e.start_us ? near.find((q) => q.start_us === e.start_us) ?? near.find((q) => !q.start_us && q.t0_us && e.start_us + 1000 >= q.t0_us && e.start_us <= q.t1_us + 1000) : near.at(-1);
  if (!p || (e.ev === 'spawn' || e.ev === 'execFile' || e.ev === 'spawnSync' || e.ev === 'fork') && p.closed) { p = { pid: e.pid, key: `${e.pid}@${procs.size}` }; procs.set(p.key, p); near.push(p); byPid.set(e.pid, near); }
  if (e.start_us && !p.start_us) p.start_us = e.start_us;
  if (e.t0_us && !p.t0_us) { p.t0_us = e.t0_us; p.t1_us = e.t1_us; }
  p.role ??= e.role ?? e.sub ?? e.prog ?? (e.cmd ? e.cmd.split('/').at(-1) : undefined);
  if (e.ev === 'exit') { p.exit = e.signal ? `signal ${e.signal}` : `code ${e.code}`; p.closed = true; }
  if (e.ev === 'spawnSync') { p.exit = e.signal ? `signal ${e.signal}` : `code ${e.status}`; p.closed = true; }
}
// This step's own chain (go, orch, this process) is alive by necessity and is left out of the check.
const own = new Set([process.pid, process.ppid]);
for (const p of [...procs.values()].filter((q) => own.has(q.pid))) p.own = true;
const withStart = [...procs.values()].filter((p) => p.start_us && !p.own);
let aliveNow = 0;
for (let i = 0; i < withStart.length; i += 300) {
  for (const a of lines((await run(PTOOL, ['alive', ...withStart.slice(i, i + 300).map((p) => `${p.pid}:${p.start_us}`)], { quiet: true })).stdout)) if (a.alive) { aliveNow++; log('ALIVE', JSON.stringify(a)); }
}
log(`recorded processes: ${procs.size}; with a kernel start: ${withStart.length}; of those alive now: ${aliveNow}`);
mkdirSync(`${S}/publish-draft`, { recursive: true });
const rows = [...procs.values()].map((p) => `| ${p.pid} | ${p.start_us ?? (p.t0_us ? `between ${p.t0_us} and ${p.t1_us} (starter's window)` : 'not read: it recorded itself with bash or perl builtins')}${p.own ? ' (this check\'s own chain)' : ''} | ${p.role ?? ''} | ${p.exit ?? (p.start_us ? 'no exit recorded: not the recorder\'s child; not alive at this check' : 'no exit recorded: not the recorder\'s child')} |`);
writeFileSync(`${S}/publish-draft/leftover-check.md`, `ABOUTME: Card #1501 rule 3 leftover check: each process the spike recorded at its start, with its pid, start and exit, written by step leftover.mjs.\n\n# Every recorded process at the leftover check\n\nStarts are kernel starts in microseconds since the epoch, or the window the starter measured around its fork. ${aliveNow} of the ${withStart.length} with a kernel start were alive at the check.\n\n| Pid | Start (µs) | Role or program | Exit |\n|---|---|---|---|\n${rows.join('\n')}\n`);
log('wrote', `${S}/publish-draft/leftover-check.md`, rows.length, 'rows');
