// ABOUTME: Card #1501 step: counts, per launchd job tag, how many processes launchd started for the job (each
// records itself through jobwrap.pl), and for each counted run whether a relaunch fell inside the run.
// SOURCES: src/lib.mjs
import { existsSync, readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';

const starts = new Map();
for (const l of readFileSync(PREC, 'utf8').split('\n')) {
  if (!l.includes('"role":"job"')) continue;
  const e = JSON.parse(l);
  if (!starts.has(e.tag)) starts.set(e.tag, []);
  starts.get(e.tag).push(e);
}
const many = [...starts].filter(([, v]) => v.length > 1);
console.log(`job tags: ${starts.size}; with more than one start: ${many.length}`);
for (const [tag, v] of many) {
  const f = `${S}/runs/${tag}/result.json`;
  const r = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined;
  const allGone = r?.allGoneAt ? Date.parse(r.allGoneAt) * 1000 : undefined;
  console.log(JSON.stringify({ tag, counted: r?.counted ?? 'not in runs/', starts: v.map((e) => ({ pid: e.pid, at: e.written })), secondStartBeforeRunEnd: allGone ? v[1].wall_us < allGone : null }));
}
