// ABOUTME: Card #1501 fresh process for X2: after the supervisor's kill -9, calls killRecordedGroup from the
// unpacked package as L1's fresh start would, and the candidate route's own act beside it.
// Usage: node --import rec.mjs fresh.mjs <route> <run-dir> <kill-time-us>
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { us } from './rec.mjs';
import { emitterTo } from './emit.mjs';
import { jobAct } from './jobact.mjs';

const [route, runDir, killUs, jobLabel] = process.argv.slice(2);
const { FX_O: O, FX_PREC: PREC, FX_PTOOL: PTOOL } = process.env;
const { killRecordedGroup } = await import(`${O}/pkg/package/src/substrate/process.mjs`);
const say = (o) => appendFileSync(`${runDir}/fresh.jsonl`, `${JSON.stringify({ at: new Date().toISOString(), t_us: us(), ...o })}\n`);
const [base, candidate] = route.split('+').length === 2 ? route.split('+') : (['base', 'main'].includes(route) ? [route, undefined] : ['base', route]);

say({ ev: 'fresh-begin' });
const entry = JSON.parse(readFileSync(`${runDir}/entry.json`, 'utf8'));
const emitter = emitterTo(`${runDir}/events.jsonl`);
let args;
if (base === 'main') {
  // The tracked list: every process onTracked reported in an entry written before the kill -9.
  const tracked = existsSync(`${runDir}/tracked.jsonl`)
    ? readFileSync(`${runDir}/tracked.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.t_us < Number(killUs)).flatMap((r) => r.added)
    : [];
  // As src/execution/run.mjs's killEntries passes an entry's fields; this entry has no settled, unended or
  // unread field, as one onGroup and onTracked wrote has none, and its caller gave no host or readTimeout.
  args = { group: entry.group, started: entry.started, tracked, settled: entry.settled, unended: entry.unended, unread: entry.unread, onSigns: (_group, signs) => say({ ev: 'onSigns', signs }), directory: entry.workspace, identity: { device: entry.device, inode: entry.inode }, scratch: entry.scratch, host: undefined, readTimeout: undefined, emitter };
} else {
  args = { group: entry.group, started: entry.started, emitter };
}
say({ ev: 'killRecordedGroup', args: Object.fromEntries(Object.entries(args).map(([k, v]) => [k, typeof v === 'function' ? `<function ${k}>` : k === 'emitter' ? '<emitter>' : v === undefined ? '<undefined>' : v])) });

const candidateAct = candidate === undefined ? Promise.resolve() : new Promise((resolve) => {
  const child = spawn(PTOOL, ['route', candidate, 'act', String(entry.group), `${runDir}/route-state.txt`, PREC], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('exit', (code) => { appendFileSync(`${runDir}/route-out.txt`, out); say({ ev: 'route-acted', code }); resolve(); });
});
// The launchd route's act, beside the group kill: the job's own containment.
const jobDone = jobLabel ? jobAct(jobLabel).then((r) => say({ ev: 'job-acted', ...r })) : Promise.resolve();
try {
  await killRecordedGroup(args);
  say({ ev: 'killRecordedGroup-returned' });
} catch (error) {
  say({ ev: 'killRecordedGroup-threw', message: String(error.message).slice(0, 2000) });
}
await candidateAct;
await jobDone;
say({ ev: 'acted' });
