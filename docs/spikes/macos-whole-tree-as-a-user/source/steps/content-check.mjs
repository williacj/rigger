// ABOUTME: Card #1501 step: runs the repository's content check rows C1 to C3 (.githooks/refuse-private-content.mjs,
// rowsIn, with no private-list entries) over every line of every file the commit adds, and C4's size limit,
// printing each finding as its file, line and row only, never the line.
// SOURCES: src/lib.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { log } from '../src/lib.mjs';

const W = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer';
const { rowsIn } = await import(`${W}/.githooks/refuse-private-content.mjs`);
const files = ['doc-references.json', 'docs/spikes/macos-whole-tree-as-a-user.md', 'docs/journal/2026-11-30-0600-1501-macos-whole-tree-as-a-user.md'];
const walk = (d) => { for (const f of readdirSync(`${W}/${d}`)) { const p = `${d}/${f}`; if (statSync(`${W}/${p}`).isDirectory()) walk(p); else files.push(p); } };
walk('docs/spikes/macos-whole-tree-as-a-user');
let findings = 0; let big = 0;
for (const f of files) {
  if (statSync(`${W}/${f}`).size > 500_000) { big++; log('C4 over the limit:', f); }
  readFileSync(`${W}/${f}`, 'utf8').split(/\r\n|\n|\r/).forEach((line, i) => { const rows = rowsIn(line, []); if (rows.length) { findings++; log(`${f}:${i + 1} ${rows.join(',')}`); } });
}
log(`files read: ${files.length}; C1-C3 findings: ${findings}; over 500,000 bytes: ${big}`);
