// ABOUTME: Card #1501 step: quotes, for every counted run of main's route and of main+kq, the runCommand call the
// supervisor made and, for X2, the fresh process's killRecordedGroup call, as each run's own files hold them.
// SOURCES: src/lib.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { S } from '../src/lib.mjs';

const out = ['ABOUTME: Card #1501 quoted calls: each counted run of main\'s route and main+kq, its runCommand call and, for X2, its killRecordedGroup call, written by step quotes.mjs.', '', '# The calls main\'s route made', ''];
for (const tag of readdirSync(`${S}/runs`).filter((t) => /^fx1501M(K)?[12]n\d{3}$/.test(t)).sort()) {
  const r = JSON.parse(readFileSync(`${S}/runs/${tag}/result.json`, 'utf8'));
  if (!r.counted) continue;
  const line = (f, ev) => readFileSync(`${S}/runs/${tag}/${f}`, 'utf8').split('\n').find((l) => l.includes(`"ev":"${ev}"`));
  out.push(`## ${tag}`, '', `\`runs/${tag}/sup.jsonl\`:`, '', '```', line('sup.jsonl', 'runCommand'), '```', '');
  if (r.ending === 'x2') out.push(`\`runs/${tag}/fresh.jsonl\`, after the kill -9 at ${r.kill9?.sentAt}:`, '', '```', line('fresh.jsonl', 'killRecordedGroup'), '```', '');
}
writeFileSync(`${S}/publish-draft/calls.md`, `${out.join('\n')}\n`);
console.log(`quoted ${out.filter((l) => l.startsWith('## ')).length} runs`);
