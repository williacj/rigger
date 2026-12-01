// ABOUTME: Card #1501 step: counts the steps whose orch process has the pid go recorded for itself, which shows
// whether caffeinate ran its utility in its own process rather than as a child. It prints counts only.
// SOURCES: src/lib.mjs
import { readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';

const entries = readFileSync(PREC, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const goPids = new Set(entries.filter((e) => e.prog === 'go' && e.ev === 'self').map((e) => e.pid));
const orch = [...readFileSync(`${S}/record/command-record.md`, 'utf8').matchAll(/- orch pid (\d+), parent \d+/g)].map((m) => Number(m[1]));
console.log(`steps: ${orch.length}; whose orch pid is the pid go recorded: ${orch.filter((p) => goPids.has(p)).length}`);
