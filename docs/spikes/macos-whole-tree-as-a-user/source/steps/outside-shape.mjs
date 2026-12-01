// ABOUTME: Card #1501 step: describes, as booleans and counts only, how each step's go, orch and harness pids relate,
// so the masking rule can be exact. It prints no pid.
// SOURCES: src/lib.mjs src/outside.mjs
import { readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';
import { outsidePids } from '../src/outside.mjs';

const rec = readFileSync(`${S}/record/command-record.md`, 'utf8');
const prec = readFileSync(PREC, 'utf8');
const entries = prec.split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const { harness, walk } = outsidePids(rec, prec);
const H = new Set([...harness, ...walk]);
const orchSelf = entries.filter((e) => e.ev === 'self' && e.prog === 'node' && (e.argv ?? []).some((a) => String(a).endsWith('/src/orch.mjs')));
const goSelf = entries.filter((e) => e.ev === 'self' && e.prog === 'go');
const goPids = new Set(goSelf.map((e) => e.pid));
console.log(`orch self entries: ${orchSelf.length}; whose ppid is a go pid: ${orchSelf.filter((e) => goPids.has(e.ppid)).length}; whose ppid is in H: ${orchSelf.filter((e) => H.has(e.ppid)).length}`);
console.log(`go self entries: ${goSelf.length}; whose ppid is in H: ${goSelf.filter((e) => H.has(e.ppid)).length}; whose pid is in H: ${goSelf.filter((e) => H.has(e.pid)).length}`);
// Which processes' entries name an H pid as their ppid, by program.
const by = {};
for (const e of entries) if (e.ppid !== undefined && H.has(e.ppid)) { const k = `${e.ev}:${e.prog ?? e.cmd?.split('/').at(-1) ?? e.role ?? '?'}`; by[k] = (by[k] ?? 0) + 1; }
console.log('process-record entries naming an H pid as ppid, by event and program:', JSON.stringify(by));
const pg = {};
for (const m of rec.matchAll(/^\{"pid":(\d+),"ppid":(\d+),"pgid":(\d+)/gm)) if (H.has(Number(m[3]))) { const k = `ppidInH=${H.has(Number(m[2]))},pidIsGo=${goPids.has(Number(m[1]))}`; pg[k] = (pg[k] ?? 0) + 1; }
console.log('command-record start-of lines whose pgid is in H:', JSON.stringify(pg));
