// ABOUTME: Card #1501 step: after an interrupted step, finds every process the record names by pid and kernel
// start that is still alive, ends each by that pid and start, removes the spike's launchd jobs that are
// still loaded and the dispatch directories left, and shows each gone.
// Usage (as step arguments): <job tag prefix> <first n> <last n>
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { O, PREC, PTOOL, lines, log, run } from '../src/lib.mjs';

const [jobPrefix, first, last] = process.argv.slice(2);
const mine = new Set(); for (let p = process.pid; p > 1;) { mine.add(p); const s = lines((await run(PTOOL, ['start-of', String(p)])).stdout)[0]; if (!s || s.gone) break; p = s.ppid; }
const ids = new Map();
for (const l of readFileSync(PREC, 'utf8').split('\n')) { const m = /^\{"pid":(\d+),"start_us":(\d+)/.exec(l); if (m) ids.set(`${m[1]}:${m[2]}`, true); }
const keys = [...ids.keys()].filter((k) => !mine.has(Number(k.split(':')[0])));
const alive = [];
for (let i = 0; i < keys.length; i += 200) alive.push(...lines((await run(PTOOL, ['alive', ...keys.slice(i, i + 200)], { quiet: true })).stdout).filter((x) => x.alive));
log(`recorded identities read: ${keys.length}; alive outside this step's own chain: ${alive.length}`);
for (const a of alive) console.log(JSON.stringify(a));
for (const a of alive) await run(PTOOL, ['kill', PREC, '9', String(a.pid), String(a.start_us)]);
if (alive.length) log('after the kills:', JSON.stringify(lines((await run(PTOOL, ['alive', ...alive.map((a) => `${a.pid}:${a.start_us}`)])).stdout).map((x) => [x.pid, x.alive])));
for (let n = Number(first); n <= Number(last); n++) {
  const label = `com.williacj.rigger.spike1501.${jobPrefix}${String(n).padStart(3, '0')}`;
  const p = await run('/bin/launchctl', ['print', `gui/${process.getuid()}/${label}`], { quiet: true, okCodes: [0, 113] });
  if (p.code === 0) { await run('/bin/launchctl', ['remove', label]); const q = await run('/bin/launchctl', ['print', `gui/${process.getuid()}/${label}`], { quiet: true, okCodes: [113] }); log(label, 'removed:', q.code === 113); }
}
for (const d of existsSync(`${O}/d`) ? readdirSync(`${O}/d`) : []) { rmSync(`${O}/d/${d}`, { recursive: true, force: true }); log('removed dispatch directory', `${O}/d/${d}`, !existsSync(`${O}/d/${d}`)); }
await run('/usr/bin/find', [`${process.env.HOME}/Library/LaunchAgents`, '-name', '*spike1501*']);
