// ABOUTME: Card #1501 step: voids runs a defect in the spike's own code invalidated, moving each run's output
// to the archive as a private item and recording why in the results.
// Usage (as step arguments): <why> <tag> [tag ...]
import { appendFileSync, existsSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { S, log } from '../src/lib.mjs';

const [why, ...tags] = process.argv.slice(2);
for (const tag of tags) {
  const from = `${S}/runs/${tag}`; const to = `${homedir()}/rigger-spike-archive/1501/run-${tag}`;
  if (!existsSync(from)) { log('no such run directory', from); continue; }
  renameSync(from, to);
  log('voided', tag, '- moved to', to, '- gone from runs/:', !existsSync(from));
  appendFileSync(`${S}/record/results.jsonl`, `${JSON.stringify({ tag, counted: false, voided: true, why: [why], archived: to })}\n`);
}
