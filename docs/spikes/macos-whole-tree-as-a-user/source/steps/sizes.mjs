// ABOUTME: Card #1501 step: reports the published set's size, its largest files, and its file count.
// SOURCES: src/lib.mjs
import { readdirSync, statSync } from 'node:fs';

const [root] = process.argv.slice(2);
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; const s = statSync(p); if (s.isDirectory()) walk(p); else files.push([p.slice(root.length + 1), s.size]); } };
walk(root);
console.log(`files: ${files.length}; bytes: ${files.reduce((n, [, s]) => n + s, 0)}`);
for (const [p, s] of files.sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(s, p);
