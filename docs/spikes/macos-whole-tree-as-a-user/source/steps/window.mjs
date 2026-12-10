// ABOUTME: Card #1501 step: prints the process record's entries written inside a UTC window, for diagnosing a
// run that failed. Every entry names only the spike's own processes.
// Usage (as step arguments): <from ISO> <to ISO>
import { readFileSync } from 'node:fs';
import { PREC } from '../src/lib.mjs';

const [from, to] = process.argv.slice(2).map((t) => Date.parse(t));
for (const l of readFileSync(PREC, 'utf8').split('\n')) {
  const w = /"written":"([^"]+)"/.exec(l)?.[1];
  if (w && Date.parse(w) >= from && Date.parse(w) <= to) console.log(l.length > 400 ? `${l.slice(0, 400)}…` : l);
}
