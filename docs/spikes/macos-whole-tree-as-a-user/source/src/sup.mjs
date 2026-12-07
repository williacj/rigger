// ABOUTME: Card #1501 supervisor: calls runCommand from the unpacked package on the fixture, as the route
// asks, writes the entry and tracked list L1 would write, and runs a candidate route beside it.
// Usage: node --import rec.mjs sup.mjs <route> <x1|x2> <run-dir> <tag> <work> <scratch>
import { spawn } from 'node:child_process';
import { appendFileSync, realpathSync, writeFileSync } from 'node:fs';
import { emitterTo } from './emit.mjs';
import { note, us } from './rec.mjs';

const [route, ending, runDir, tag, work, scratch] = process.argv.slice(2);
const { FX_O: O, FX_PREC: PREC, FX_PTOOL: PTOOL, FX_S: S } = process.env;
const pkg = `${O}/pkg/package/src/substrate/process.mjs`;
const { runCommand, identityOf } = await import(pkg);
const say = (o) => appendFileSync(`${runDir}/sup.jsonl`, `${JSON.stringify({ at: new Date().toISOString(), t_us: us(), ...o })}\n`);
const [base, candidate] = route.split('+').length === 2 ? route.split('+') : (['base', 'main'].includes(route) ? [route, undefined] : ['base', route]);


// The candidate route's native part, started beside runCommand once the group exists.
let watcher;
function startCandidate(group) {
  if (candidate === undefined) return;
  watcher = spawn(PTOOL, ['route', candidate, 'watch', String(group), `${runDir}/route-state.txt`, PREC], { stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '';
  watcher.stdout.on('data', (d) => { out += d; });
  watcher.stderr.on('data', (d) => { out += d; });
  watcher.on('exit', (code, signal) => { appendFileSync(`${runDir}/route-out.txt`, out); say({ ev: 'route-exit', code, signal }); });
  say({ ev: 'route-start', candidate, pid: watcher.pid });
}
function actCandidate() {
  if (watcher === undefined) return Promise.resolve();
  say({ ev: 'route-act-begin' });
  return new Promise((resolve) => { watcher.once('exit', () => { say({ ev: 'route-acted' }); resolve(); }); watcher.stdin.end('end\n'); });
}

const timeout = ending === 'x1' ? Number(process.env.FX_TIMEOUT ?? 6000) : 240_000;
const real = { work: realpathSync.native(work), scratch: realpathSync.native(scratch) };
const call = {
  command: '/usr/bin/perl',
  args: [`${S}/src/fixture.pl`, tag, PREC, `${runDir}/fixture.jsonl`],
  cwd: work,
  timeout,
  emitter: emitterTo(`${runDir}/events.jsonl`),
  onGroup: (group, started) => {
    const entry = { group, started, workspace: real.work, ...identityOf(real.work), scratch: { path: real.scratch, ...identityOf(real.scratch) } };
    writeFileSync(`${runDir}/entry.json`, JSON.stringify(entry));
    say({ ev: 'group', group, started });
    startCandidate(group);
  },
  ...(base === 'main' ? {
    track: true,
    directory: real.work,
    scratch: real.scratch,
    onTracked: (group, added) => { appendFileSync(`${runDir}/tracked.jsonl`, `${JSON.stringify({ at: new Date().toISOString(), t_us: us(), group, added })}\n`); },
  } : { track: false }),
};
// The call's every argument but the functions and the emitter, as the command record quotes it.
say({ ev: 'runCommand', args: Object.fromEntries(Object.entries(call).map(([k, v]) => [k, typeof v === 'function' ? `<function ${k}>` : k === 'emitter' ? '<emitter>' : v])) });
const t_call = us();
const pending = runCommand(call);
let actCand = Promise.resolve();
if (ending === 'x1' && candidate !== undefined) setTimeout(() => { actCand = actCandidate(); }, timeout);
say({ ev: 'timeout-due', t_due_us: t_call + timeout * 1000 });
try {
  const result = await pending;
  say({ ev: 'runCommand-returned', exit: result.exit, timedOut: result.timedOut });
} catch (error) {
  say({ ev: 'runCommand-threw', message: String(error.message).slice(0, 2000) });
}
await actCand;
say({ ev: 'acted' });
note(process.pid, null, { ev: 'sup-done' });
