// ABOUTME: Card #1501 step: numbers every run that did not count as a private item, from P3 in the order the
// results record them, and writes the report's failed-run table and private-item table to the draft.
// SOURCES: src/lib.mjs src/mask.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { S } from '../src/lib.mjs';
import { mask } from '../src/mask.mjs';

const rows = readFileSync(`${S}/record/results.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => !r.counted);
let n = 3;
const failed = []; const priv = [];
for (const r of rows) {
  const id = `P${n++}`;
  failed.push(`| ${r.tag} | ${mask(r.why.join('; ')).t.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 400)} | ${id} |`);
  priv.push(`| ${id} | 35 |`);
}
writeFileSync(`${S}/failed-table.md`, `| Run | Why it did not count | Private item |\n|---|---|---|\n${failed.join('\n')}\n`);
writeFileSync(`${S}/private-table.md`, `| Id | Supports acceptance item |\n|---|---|\n| P1 | 1, 32, 33 |\n| P2 | 32, 33, 36 |\n${priv.join('\n')}\n`);
console.log(`uncounted runs: ${rows.length}, numbered P3 to P${n - 1}`);
