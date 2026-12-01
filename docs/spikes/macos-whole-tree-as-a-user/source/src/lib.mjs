// ABOUTME: Card #1501 helpers for steps: run a command recorded with its UTC time and output, read processes
// through the spike's tool, and keep paths and the run tag in one place.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

export const S = process.env.FX_S;
export const O = process.env.FX_O;
export const PTOOL = process.env.FX_PTOOL;
export const PREC = process.env.FX_PREC;
export const sha = (text) => createHash('sha256').update(text).digest('hex');
export const iso = () => new Date().toISOString();
export const log = (...parts) => console.log(`[${iso()}]`, ...parts);

/**
 * Runs one command, logging its argv and UTC start, then its exit and output. With `quiet`, the output is
 * returned but logged only as its length and sha256, for output a later line summarises.
 */
export function run(cmd, args = [], { cwd, env, input, quiet = false, okCodes = [0] } = {}) {
  return new Promise((resolve) => {
    log('$', JSON.stringify([cmd, ...args]), cwd ? `(cwd ${cwd})` : '');
    const child = spawn(cmd, args, { cwd, env: env ?? process.env, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
    let stdout = ''; let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    if (input !== undefined) child.stdin.end(input);
    child.on('error', (error) => { log('spawn error', error.message); resolve({ code: -1, stdout, stderr: error.message }); });
    child.on('exit', (code, signal) => {
      const all = stdout + (stderr ? `\n[stderr]\n${stderr}` : '');
      if (quiet) log(`exit ${code}${signal ? ` ${signal}` : ''}, pid ${child.pid}, output ${all.length} bytes, sha256 ${sha(all)}`);
      else log(`exit ${code}${signal ? ` ${signal}` : ''}, pid ${child.pid}${all ? `, output:\n${all.replace(/\n$/, '')}` : ', no output'}`);
      if (!okCodes.includes(code)) log(`(exit ${code} is not among ${okCodes.join(',')})`);
      resolve({ code, signal, stdout, stderr, pid: child.pid });
    });
  });
}

/** Parses the JSON lines a ptool command prints. */
export const lines = (text) => text.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
