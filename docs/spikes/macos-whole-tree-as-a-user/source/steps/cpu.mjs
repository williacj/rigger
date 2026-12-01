// ABOUTME: Card #1501 step: measures, for one route, the processor time of the supervisor and of each process
// the route adds over 60 s while the fixture runs, with the reads or events the route made in that span.
// SOURCES: src/lib.mjs src/sup.mjs src/emit.mjs src/fixture.pl src/rec.mjs
// Usage (as step arguments): <route> — base is the supervisor with no route beside it.
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { O, PREC, PTOOL, S, lines, log, run } from '../src/lib.mjs';
import { us } from '../src/rec.mjs';

const [route] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const code = { base: 'B', main: 'M', kq: 'K', uniq: 'U', resp: 'R', coal: 'C' };
const tag = `fx1501cpu${route.split('+').map((r) => code[r]).join('')}`;
const rd = `${S}/runs/${tag}`; mkdirSync(rd, { recursive: true });
const work = `${O}/d/${tag}/work`; const scratch = `${O}/d/${tag}/scratch`;
mkdirSync(work, { recursive: true }); mkdirSync(scratch, { recursive: true });
log('one-minute load', (await run('/usr/sbin/sysctl', ['-n', 'vm.loadavg'])).stdout.trim(), 'suite-slot lock', existsSync(`${process.env.HOME}/GitHub/rigger-worktrees/suite-slot/lock`) ? 'held' : 'absent');
// /usr/bin/time -l reports the supervisor's rusage at its exit, which includes every child it waited for: the
// reads its route starts.
const env = { ...process.env, FX_WRAPKILL: '1', FX_STOPFILE: `${rd}/stop.jsonl`, FX_TIMEOUT: '75000' };
const args = ['-l', process.execPath, '--import', `${S}/src/rec.mjs`, `${S}/src/sup.mjs`, route, 'x1', rd, tag, work, scratch];
const t = spawn('/usr/bin/time', args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
let err = ''; t.stderr.on('data', (d) => { err += d; });
const done = new Promise((r) => t.on('exit', r));
const entry = await (async () => { for (let i = 0; i < 250; i++) { if (existsSync(`${rd}/entry.json`)) return JSON.parse(readFileSync(`${rd}/entry.json`, 'utf8')); await sleep(20); } })();
const supPid = lines(readFileSync(PREC, 'utf8').split('\n').filter((l) => l.includes(`"prog":"node"`) && l.includes(`${S}/src/sup.mjs`) && l.includes(tag)).join('\n')).at(-1)?.pid;
await sleep(3000);
const watcher = (() => { const s = existsSync(`${rd}/sup.jsonl`) ? lines(readFileSync(`${rd}/sup.jsonl`, 'utf8')) : []; return s.find((x) => x.ev === 'route-start')?.pid; })();
const pids = [supPid, watcher].filter(Boolean).map(String);
const t1 = us(); const a = lines((await run(PTOOL, ['cpu', ...pids])).stdout);
await sleep(60_000);
const t2 = us(); const b = lines((await run(PTOOL, ['cpu', ...pids])).stdout);
const reads = readFileSync(PREC, 'utf8').split('\n').filter((l) => l.includes(`"ppid":${supPid},`) && l.includes('"/bin/ps"') && l.includes('"-A"')).map((l) => JSON.parse(l)).filter((e) => e.t0_us >= t1 && e.t0_us <= t2).length;
for (const p of pids) {
  const x = a.find((o) => String(o.pid) === p); const y = b.find((o) => String(o.pid) === p);
  log(`pid ${p} (${p === String(supPid) ? 'supervisor' : 'route watcher'}): user+system ${(((y.user_ns + y.system_ns) - (x.user_ns + x.system_ns)) / 1e6).toFixed(1)} ms over ${((t2 - t1) / 1e6).toFixed(1)} s`);
}
log(`whole-table ps reads the supervisor started in that span: ${reads}, ${(reads / ((t2 - t1) / 1e6)).toFixed(2)} per second`);
const fin = lines((await run(PTOOL, ['cpu', String(supPid)])).stdout)[0];
await done;
log('the supervisor\'s own user+system just before its timeout:', ((fin.user_ns + fin.system_ns) / 1e6).toFixed(1), 'ms');
log('/usr/bin/time -l, the supervisor and every child it reaped, over its whole life:');
console.log(err.split('\n').filter((l) => /real|user|sys|maximum resident/.test(l)).join('\n'));
const out = existsSync(`${rd}/route-out.txt`) ? readFileSync(`${rd}/route-out.txt`, 'utf8') : '';
log('route output:', out.trim());
// Clean-up: every survivor of the fixture and the control, by recorded pid and start.
const fx = lines(readFileSync(`${rd}/fixture.jsonl`, 'utf8'));
const st = lines((await run(PTOOL, ['start-of', ...fx.filter((e) => e.ev === 'spawn').map((e) => String(e.pid))])).stdout).filter((s) => !s.gone && s.status !== 5);
for (const s of st) await run(PTOOL, ['kill', PREC, '9', String(s.pid), String(s.start_us)]);
const gone = lines((await run(PTOOL, ['alive', ...st.map((s) => `${s.pid}:${s.start_us}`)])).stdout);
log('every survivor gone:', gone.every((g) => !g.alive));
rmSync(`${O}/d/${tag}`, { recursive: true, force: true });
log('removed dispatch directory', `${O}/d/${tag}`, !existsSync(`${O}/d/${tag}`));
void entry;
