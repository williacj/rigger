// ABOUTME: Card #1501 step: finds the pids of processes the spike did not start that its records name as a parent
// or a group (the harness's shells, and s032's walk past go), and prints only counts, never a pid.
// SOURCES: src/lib.mjs src/outside.mjs
import { readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';
import { outsidePids } from '../src/outside.mjs';

const rec = readFileSync(`${S}/record/command-record.md`, 'utf8');
const prec = readFileSync(PREC, 'utf8');
const { harness, walk, goPids } = outsidePids(rec, prec);
const all = new Set([...harness, ...walk]);
const count = (re, text) => { let n = 0; for (const m of text.matchAll(re)) if (all.has(Number(m[1]))) n++; return n; };
console.log(`harness shells (parents of go): ${harness.size}; s032's walk past go: ${walk.size}; go processes: ${goPids.size}`);
console.log(`process record "ppid" fields naming one: ${count(/"ppid":(\d+)/g, prec)}`);
console.log(`command record "ppid" fields naming one: ${count(/"ppid":(\d+)/g, rec)}`);
console.log(`command record "pgid" fields naming one: ${count(/"pgid":(\d+)/g, rec)}`);
console.log(`orch lines whose parent is one: ${count(/- orch pid \d+, parent (\d+)/g, rec)}; whose parent is a go process: ${[...rec.matchAll(/- orch pid \d+, parent (\d+)/g)].filter((m) => goPids.has(Number(m[1]))).length}; orch lines: ${[...rec.matchAll(/- orch pid \d+, parent (\d+)/g)].length}`);
