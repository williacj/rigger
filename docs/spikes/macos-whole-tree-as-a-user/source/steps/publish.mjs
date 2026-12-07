// ABOUTME: Card #1501 step: keeps the unmasked records, and the set published before, in the archive as private
// items; writes the published set with both masking passes; splits each file over the evidence limit into parts
// with a header each; and checks no published file holds a masked value or exceeds the limit.
// SOURCES: src/lib.mjs src/mask.mjs src/mask2.mjs src/outside.mjs
// Usage (as step arguments): <destination directory> <private item id of the unmasked records> <private item id of the earlier publish>
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { S, log, sha } from '../src/lib.mjs';
import { mask } from '../src/mask.mjs';
import { maskerFor } from '../src/mask2.mjs';

const [dest, pid, earlier] = process.argv.slice(2);
const LIMIT = 450_000;
const arch = `${homedir()}/rigger-spike-archive/1501`;
const archive = `${arch}/${pid}-unmasked-records`;
mkdirSync(archive, { recursive: true, mode: 0o700 });
for (const f of ['command-record.md', 'processes.jsonl', 'results.jsonl']) {
  copyFileSync(`${S}/record/${f}`, `${archive}/${f}`);
  log(`kept ${f} unmasked in the archive as part of ${pid}: sha256 ${sha(readFileSync(`${archive}/${f}`))}`);
}
if (earlier && existsSync(dest) && !existsSync(`${arch}/${earlier}-published-before`)) {
  cpSync(dest, `${arch}/${earlier}-published-before`, { recursive: true });
  log(`kept the set published before in the archive as ${earlier}`);
}
const commandRecord = readFileSync(`${S}/record/command-record.md`, 'utf8');
const processRecord = readFileSync(`${S}/record/processes.jsonl`, 'utf8');
const deviceValues = new Set();
for (const run of readdirSync(`${S}/runs`)) {
  const e = `${S}/runs/${run}/entry.json`;
  if (existsSync(e)) { const j = JSON.parse(readFileSync(e, 'utf8')); deviceValues.add(String(j.device)); if (j.scratch?.device) deviceValues.add(String(j.scratch.device)); }
}
log(`device values found: ${deviceValues.size}`);
const m2 = maskerFor({ commandRecord, processRecord, deviceValues });
let host = 0; let uids = 0; let files = 0;
const masked = (text) => { const m = mask(text); host += m.host; uids += m.uids; return m.t; };
const write = (to, text) => { mkdirSync(to.slice(0, to.lastIndexOf('/')), { recursive: true }); writeFileSync(to, text); files++; };
const originals = {};
/** Writes `text` as one file, or, over the limit, as parts in a directory of that name, each opening with a header. */
function writeSplit(base, what, text) {
  originals[base] = sha(text);
  if (Buffer.byteLength(text) <= LIMIT) { write(`${dest}/${base}.txt`, `ABOUTME: Card #1501 ${what}\n${text}`); return; }
  const lines = text.split('\n'); const parts = []; let cur = [];
  let size = 0;
  for (const l of lines) { const n = Buffer.byteLength(l) + 1; if (size + n > LIMIT && cur.length) { parts.push(cur); cur = []; size = 0; } cur.push(l); size += n; }
  if (cur.length) parts.push(cur);
  parts.forEach((p, i) => write(`${dest}/${base}/part-${String(i + 1).padStart(3, '0')}.txt`, `ABOUTME: Card #1501 ${what} Part ${i + 1} of ${parts.length}; the whole, joined in order, has sha256 ${originals[base]}.\n${p.join('\n')}${i < parts.length - 1 ? '\n' : ''}`));
}
if (existsSync(dest)) { rmSync(dest, { recursive: true }); log('removed the earlier publish at', dest); }
writeSplit('command-record', 'command record: every step the spike ran on the laptop, in order of its start, with each source\'s text and each output, masked.', m2.command(masked(commandRecord)));
writeSplit('process-record', 'process record: one JSON entry per line, for every process the spike recorded, masked.', m2.processes(masked(processRecord)));
writeSplit('results', 'results: one JSON line per run, counted or not, with why one did not count.', m2.device(masked(readFileSync(`${S}/record/results.jsonl`, 'utf8'))));
for (const f of readdirSync(`${S}/publish-draft`)) {
  const text = m2.device(masked(readFileSync(`${S}/publish-draft/${f}`, 'utf8'))).replace(/^ABOUTME: [^\n]*\n/, '');
  const what = f === 'runs.md' ? 'per-run table: every counted run\'s figures.' : f === 'calls.md' ? 'quoted calls: each counted run of main\'s route and main+kq, its runCommand call and, at X2, its killRecordedGroup call.' : 'rule 3 leftover check: each process the spike recorded at its start, with its pid, start and exit.';
  writeSplit(f.replace(/\.md$/, ''), what, text);
}
// Each run directory as one JSON document, <run>.json, as before; the documents are then bundled by route and
// ending (a counted run's tag without its run number), the processor-time runs as "cpu" and the probes as
// "probes", one document per line with its name and sha256, in parts under the limit. The forge diffs at most
// 300 files of a pull request, so the bundle keeps the published set's file count under that.
const groups = new Map();
for (const run of readdirSync(`${S}/runs`).sort()) {
  const dir = `${S}/runs/${run}`;
  if (!statSync(dir).isDirectory()) continue;
  const body = {};
  for (const f of readdirSync(dir).sort()) body[f] = m2.runFile(run, f, masked(readFileSync(`${dir}/${f}`, 'utf8')));
  const doc = `${JSON.stringify({ run, files: body }, null, 1)}\n`;
  const group = /^fx1501([A-Z]+[12])n\d{3}$/.exec(run)?.[1] ?? (run.startsWith('fx1501cpu') ? 'cpu' : 'probes');
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push(JSON.stringify({ file: `${run}.json`, sha256: sha(doc), content: doc }));
}
for (const [group, docs] of groups) {
  const parts = []; let cur = []; let size = 0;
  for (const d of docs) { const n = Buffer.byteLength(d) + 1; if (size + n > LIMIT && cur.length) { parts.push(cur); cur = []; size = 0; } cur.push(d); size += n; }
  if (cur.length) parts.push(cur);
  parts.forEach((p, i) => write(`${dest}/runs/${group}/part-${String(i + 1).padStart(3, '0')}.txt`, `ABOUTME: Card #1501 run files for ${group}, part ${i + 1} of ${parts.length}: one JSON line per run after this one, {file, sha256, content}, content being that run's ${'<run>'}.json exactly as published before the bundle.\n${p.join('\n')}\n`));
}
log(`run documents: ${[...groups.values()].reduce((n, d) => n + d.length, 0)} in ${groups.size} groups`);
for (const d of ['src', 'steps']) for (const f of readdirSync(`${S}/${d}`)) write(`${dest}/source/${d}/${f}`, m2.device(masked(readFileSync(`${S}/${d}/${f}`, 'utf8'))));
write(`${dest}/source/go`, masked(readFileSync(`${S}/go`, 'utf8')));
log(`published ${files} files to ${dest}; first pass masked ${host} host-name and ${uids} uid or per-user-path occurrence(s); second pass: ${JSON.stringify(m2.counts)}`);
for (const [k, v] of Object.entries(originals)) log(`original ${k}: sha256 ${v}`);
const names = [hostname(), hostname().replace(/\.local$/, '')];
const check = maskerFor({ commandRecord: '', processRecord: '', deviceValues });
let bad = 0; let big = 0;
const walk = (d) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; const s = statSync(p); if (s.isDirectory()) walk(p); else { if (s.size > 500_000) { big++; log('OVER THE LIMIT:', p.slice(dest.length + 1)); } const t = readFileSync(p, 'utf8'); if (names.some((n) => t.includes(n)) || mask(t).uids > 0 || check.device(t) !== t) { bad++; log('STILL HOLDS a masked value:', p.slice(dest.length + 1)); } } } };
walk(dest);
log(`files still holding a masked value: ${bad}; files over 500,000 bytes: ${big}`);
// The class check: no number in a published record line names a harness shell or a walked ancestor at that
// line's time, in any field or argument. Counted by field, never printed. A "pid:start" argument names the spike's
// own process by its kernel start, whatever else held that pid later, so it is not read as one.
const { outsideAt } = (await import('../src/outside.mjs')).outsidePids(commandRecord, processRecord);
const left = {};
const scan = (dir, timeOf) => { if (!existsSync(dir)) return; for (const f of readdirSync(dir)) for (const line of readFileSync(`${dir}/${f}`, 'utf8').split('\n')) { const t = timeOf(line); if (!Number.isFinite(t)) continue; for (const m of line.matchAll(/(?:"([A-Za-z_]+)":|[,[ ])"?(\d{2,7})(?!:\d{16})"?(?![0-9])/g)) if (outsideAt(Number(m[2]), t)) left[m[1] ?? 'argument'] = (left[m[1] ?? 'argument'] ?? 0) + 1; } };
scan(`${dest}/process-record`, (l) => Date.parse(/"written":"([^"]+)"/.exec(l)?.[1]));
scan(`${dest}/command-record`, (l) => Date.parse(/^\[([0-9T:.\-]+Z)\]/.exec(l)?.[1]));
log(`numbers naming a harness shell or walked ancestor at their line's time, left in the published records: ${JSON.stringify(left)}`);
if (Object.keys(left).length) process.exitCode = 1;
// The repository's content check rows C1 to C3, over every published line and the report, journal and config.
const W = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer';
const { rowsIn } = await import(`${W}/.githooks/refuse-private-content.mjs`);
const all = ['doc-references.json', 'docs/spikes/macos-whole-tree-as-a-user.md', 'docs/journal/2026-11-30-0600-1501-macos-whole-tree-as-a-user.md'].map((f) => `${W}/${f}`);
const collect = (d) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; if (statSync(p).isDirectory()) collect(p); else all.push(p); } };
collect(dest);
let rows = 0;
for (const p of all) readFileSync(p, 'utf8').split(/\r\n|\n|\r/).forEach((line, i) => { const r = rowsIn(line, []); if (r.length) { rows++; log(`content check: ${p.slice(W.length + 1)}:${i + 1} ${r.join(',')}`); } });
log(`content check rows C1 to C3 over ${all.length} files: ${rows} finding(s)`);
if (bad + big + rows > 0) process.exitCode = 1;
