// ABOUTME: Card #1501 step runner: appends each step to the command record with its UTC start and end, its
// argv, the text of every source it runs, its output and its exit. Steps are Node modules run under rec.mjs.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mask } from './mask.mjs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const RECORD = join(root, 'record', 'command-record.md');
const SEEN = join(root, 'record', 'sources-seen-record2.json');
// The owner's ruling on the s001 incident: every output is checked for the host's name before it is
// written, and each occurrence is written as <host>. The name is read in this process and never printed.
// The owner's later ruling adds the numeric uid, written as <uid> (src/mask.mjs).
const masked = (text) => { const m = mask(text); return { t: m.t, hits: `${m.host} host name, ${m.uids} uid` }; };
const [id, stepFile, ...stepArgs] = process.argv.slice(2);
if (!id || !stepFile) { console.error('usage: go <step-id> <step.mjs> [args...]'); process.exit(2); }

const seen = existsSync(SEEN) ? JSON.parse(readFileSync(SEEN, 'utf8')) : {};
const sha = (text) => createHash('sha256').update(text).digest('hex');
const fence = (text) => { const n = Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)); return '`'.repeat(n); };

/** The sources a step runs: the step itself, every file its SOURCES header names, and the tools always loaded. */
function sources(file) {
  const text = readFileSync(file, 'utf8');
  const named = (/^\/\/ SOURCES: (.+)$/m.exec(text)?.[1] ?? '').split(/\s+/).filter(Boolean).map((p) => resolve(root, p));
  return [resolve(file), join(here, 'orch.mjs'), join(here, 'rec.mjs'), join(here, 'mask.mjs'), join(root, 'go'), ...named];
}

let out = `\n### step ${id}\n\n- argv: \`${JSON.stringify(['go', id, stepFile, ...stepArgs])}\` (run as \`caffeinate -i node --import src/rec.mjs src/orch.mjs …\` by \`go\`)\n- orch pid ${process.pid}, parent ${process.ppid}\n- start: ${new Date().toISOString()}\n`;
for (const path of sources(stepFile)) {
  const text = readFileSync(path, 'utf8');
  const digest = sha(text);
  const rel = path.startsWith(root) ? path.slice(root.length + 1) : path;
  if (seen[digest]) out += `- source \`${rel}\`, sha256 ${digest}: the text given at step ${seen[digest]}\n`;
  else {
    seen[digest] = id;
    const f = fence(text);
    out += `- source \`${rel}\`, sha256 ${digest}:\n\n${f}\n${text}${text.endsWith('\n') ? '' : '\n'}${f}\n`;
  }
}
writeFileSync(SEEN, JSON.stringify(seen, null, 1));
appendFileSync(RECORD, out);

const child = spawn(process.execPath, ['--import', join(here, 'rec.mjs'), resolve(stepFile), ...stepArgs], { cwd: root, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
let output = '';
child.stdout.on('data', (d) => { output += d; });
child.stderr.on('data', (d) => { output += d; });
child.on('exit', (code, signal) => {
  const { t, hits } = masked(output);
  process.stdout.write(t);
  const f = fence(t);
  appendFileSync(RECORD, `- output (stdout and stderr, as written; checked for the host's name and the uid: ${hits} occurrence(s) masked):\n\n${f}\n${t}${t.endsWith('\n') || t === '' ? '' : '\n'}${f}\n- end: ${new Date().toISOString()}, exit ${code}${signal ? `, signal ${signal}` : ''}\n`);
  process.exitCode = code ?? 1;
});
void basename;
