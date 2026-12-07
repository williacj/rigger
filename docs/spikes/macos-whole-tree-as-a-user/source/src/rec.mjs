// ABOUTME: Card #1501 preload (node --import): records this Node process and every process it starts in the
// process record ($FX_PREC), and, with FX_WRAPKILL=1, every signal it sends, checked against that record first.
import * as cp from 'node:child_process';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { appendFileSync, writeFileSync } from 'node:fs';
import { mask } from './mask.mjs';

const require = createRequire(import.meta.url);
const cjs = require('node:child_process');
const PREC = process.env.FX_PREC;
const PTOOL = process.env.FX_PTOOL;
const original = { spawn: cjs.spawn, spawnSync: cjs.spawnSync, execFile: cjs.execFile, execFileSync: cjs.execFileSync, execSync: cjs.execSync, fork: cjs.fork, kill: process.kill.bind(process) };

/** The wall clock, in microseconds since the epoch. */
export const us = () => Math.round((performance.timeOrigin + performance.now()) * 1000);

/** Writes one entry; pid and start_us lead, so the native tool reads them by position. */
export function note(pid, start, fields) {
  if (!PREC) return;
  const head = `{"pid":${pid},"start_us":${start ?? 'null'}`;
  const rest = JSON.stringify({ ...fields, written: new Date().toISOString() }).slice(1);
  // Masked as it is captured, under the owner's ruling (src/mask.mjs).
  appendFileSync(PREC, `${head},${mask(rest).t}\n`);
}

/** The kernel start, in microseconds, of a live pid, read by the spike's own tool. */
export function startOf(pid) {
  if (!PTOOL || pid === undefined) return null;
  const t0 = us();
  const r = original.spawnSync(PTOOL, ['start-of', String(pid)], { encoding: 'utf8' });
  if (r.pid === undefined || r.pid === 0) return null;
  note(r.pid, null, { ev: 'spawnSync', ppid: process.pid, cmd: PTOOL, args: ['start-of', String(pid)], t0_us: t0, t1_us: us(), status: r.status, signal: r.signal });
  try { const o = JSON.parse(r.stdout); return o.gone ? null : o.start_us; } catch { return null; }
}

const brief = (args) => (Array.isArray(args) ? args.map(String).map((a) => (a.length > 300 ? `${a.slice(0, 300)}…` : a)) : []);

function watched(child, cmd, args, t0, kind) {
  const t1 = us();
  if (child.pid === undefined) { note(0, null, { ev: `${kind}-failed`, ppid: process.pid, cmd, args: brief(args), t0_us: t0, t1_us: t1 }); return child; }
  note(child.pid, null, { ev: kind, ppid: process.pid, cmd, args: brief(args), t0_us: t0, t1_us: t1 });
  const start = startOf(child.pid);
  if (start !== null) note(child.pid, start, { ev: 'start-read', by: process.pid });
  child.once('exit', (code, signal) => note(child.pid, start, { ev: 'exit', code, signal }));
  return child;
}

cjs.spawn = function spawn(cmd, args, opts) { const t0 = us(); return watched(original.spawn.apply(this, arguments), cmd, Array.isArray(args) ? args : [], t0, 'spawn'); };
cjs.execFile = function execFile(cmd, args) { const t0 = us(); return watched(original.execFile.apply(this, arguments), cmd, Array.isArray(args) ? args : [], t0, 'execFile'); };
cjs.fork = function fork(mod, args) { const t0 = us(); return watched(original.fork.apply(this, arguments), process.execPath, [mod, ...(Array.isArray(args) ? args : [])], t0, 'fork'); };
cjs.spawnSync = function spawnSync(cmd, args) {
  const t0 = us();
  const r = original.spawnSync.apply(this, arguments);
  note(r.pid ?? 0, null, { ev: 'spawnSync', ppid: process.pid, cmd, args: brief(Array.isArray(args) ? args : []), t0_us: t0, t1_us: us(), status: r.status, signal: r.signal });
  return r;
};
// execFileSync gives no pid, so it runs here through the recorded spawnSync, with its contract: the
// output on exit 0, else a thrown error carrying the status and output.
cjs.execFileSync = function execFileSync(cmd, args, opts) {
  if (!Array.isArray(args)) { opts = args; args = []; }
  const r = cjs.spawnSync(cmd, args, { stdio: 'pipe', ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) throw Object.assign(new Error(`Command failed: ${cmd} ${args.join(' ')}`), { status: r.status, signal: r.signal, stdout: r.stdout, stderr: r.stderr, output: r.output });
  return r.stdout;
};
cjs.execSync = function () { throw new Error('card #1501 preload: execSync runs a shell this preload cannot record, so it is refused'); };
syncBuiltinESMExports();
void cp;

note(process.pid, startOf(process.pid), { ev: 'self', ppid: process.ppid, prog: 'node', argv: brief(process.argv) });
process.once('exit', (code) => note(process.pid, null, { ev: 'exit', code }));

if (process.env.FX_WRAPKILL === '1') {
  // Rigger's own kill code runs under the owner's grant; each signal it sends is checked against the
  // record immediately before it goes, and one that reaches a process outside it is counted and stops the route.
  process.kill = function kill(target, signal = 'SIGTERM') {
    const t0 = us();
    let check = null;
    if (signal !== 0 && PTOOL) {
      const r = original.spawnSync(PTOOL, ['check', PREC, String(target)], { encoding: 'utf8' });
      note(r.pid, null, { ev: 'spawnSync', ppid: process.pid, cmd: PTOOL, args: ['check', '<record>', String(target)], t0_us: t0, t1_us: us(), status: r.status, signal: r.signal });
      try { check = JSON.parse(r.stdout); } catch { check = { unparsed: true }; }
      if (r.status === 3) {
        writeFileSync(process.env.FX_STOPFILE ?? '/dev/null', JSON.stringify({ at: new Date().toISOString(), target: target > 0 ? '<outside>' : target, signal, check }) + '\n', { flag: 'a' });
      }
    }
    note(process.pid, null, { ev: 'rigger-signal', target: check?.target === '<outside>' ? '<outside>' : target, signal, check, t_us: us() });
    return original.kill(target, signal);
  };
}
