// ABOUTME: Card #1501 step: prints the output and end lines of the command record's entries for the steps
// named, so the maker can read why a step ended.
// Usage (as step arguments): <step id> [step id ...]
import { readFileSync } from 'node:fs';
import { S } from '../src/lib.mjs';

const text = readFileSync(`${S}/record/command-record.md`, 'utf8');
for (const id of process.argv.slice(2)) {
  const at = text.indexOf(`\n### step ${id}\n`);
  if (at < 0) { console.log(`no entry for ${id}`); continue; }
  const next = text.indexOf('\n### step ', at + 5);
  const entry = text.slice(at, next < 0 ? undefined : next);
  const out = entry.indexOf('- output');
  console.log(`== ${id}\n${entry.slice(out >= 0 ? out : 0).slice(0, 3000)}`);
}
