// ABOUTME: Card #1501 step: the processor-time measurement for the launchd routes: the supervisor runs as its own
// launchd job, and the supervisor and the route's watcher are read over 60 s while the fixture runs.
// SOURCES: src/lib.mjs src/sup.mjs src/emit.mjs src/fixture.pl src/rec.mjs src/jobwrap.pl src/joblaunch.mjs
// Usage (as step arguments): <job|job+coal>
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { O, PREC, PTOOL, S, lines, log, run } from '../src/lib.mjs';
import { us } from '../src/rec.mjs';
import { loadJob, unloadJob } from '../src/joblaunch.mjs';

const [route] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = route === 'job' ? 'fx1501cpuJb' : 'fx1501cpuJCb';
const label = `com.williacj.rigger.spike1501.${tag}`;
const rd = `${S}/runs/${tag}`; mkdirSync(rd, { recursive: true });
const work = `${O}/d/${tag}/work`; const scratch = `${O}/d/${tag}/scratch`;
mkdirSync(work, { recursive: true }); mkdirSync(scratch, { recursive: true });
log('one-minute load', (await run('/usr/sbin/sysctl', ['-n', 'vm.loadavg'])).stdout.trim(), 'suite-slot lock', existsSync(`${process.env.HOME}/GitHub/rigger-worktrees/suite-slot/lock`) ? 'held' : 'absent');
await run('/usr/bin/find', [`${process.env.HOME}/Library/LaunchAgents`, '-name', '*spike1501*']);
const keep = ['FX_PREC', 'FX_PTOOL', 'FX_S', 'FX_O', 'TMPDIR'].map((k) => `${k}=${process.env[k]}`);
await loadJob(label, ['/usr/bin/perl', `${S}/src/jobwrap.pl`, PREC, '0', tag, '/usr/bin/env', ...keep, 'FX_WRAPKILL=1', `FX_STOPFILE=${rd}/stop.jsonl`, 'FX_TIMEOUT=75000', process.execPath, '--import', `${S}/src/rec.mjs`, `${S}/src/sup.mjs`, route === 'job' ? 'base' : 'coal', 'x1', rd, tag, work, scratch], rd);
for (let i = 0; i < 250 && !existsSync(`${rd}/entry.json`); i++) await sleep(20);
const supPid = lines(readFileSync(PREC, 'utf8').split('\n').filter((l) => l.includes('"role":"job"') && l.includes(`"tag":"${tag}"`)).join('\n')).at(-1)?.pid;
await sleep(3000);
const watcher = existsSync(`${rd}/sup.jsonl`) ? lines(readFileSync(`${rd}/sup.jsonl`, 'utf8')).find((x) => x.ev === 'route-start')?.pid : undefined;
const pids = [supPid, watcher].filter(Boolean).map(String);
const t1 = us(); const a = lines((await run(PTOOL, ['cpu', ...pids])).stdout);
await sleep(60_000);
const t2 = us(); const b = lines((await run(PTOOL, ['cpu', ...pids])).stdout);
for (const p of pids) {
  const x = a.find((o) => String(o.pid) === p); const y = b.find((o) => String(o.pid) === p);
  log(`pid ${p} (${p === String(supPid) ? 'supervisor, the job\'s process' : 'route watcher'}): user+system ${(((y.user_ns + y.system_ns) - (x.user_ns + x.system_ns)) / 1e6).toFixed(1)} ms over ${((t2 - t1) / 1e6).toFixed(1)} s`);
}
const added = readFileSync(PREC, 'utf8').split('\n').filter((l) => l.includes(`"ppid":${supPid},`) && /"ev":"(spawn|spawnSync|execFile)"/.test(l)).map((l) => JSON.parse(l)).filter((e) => e.t0_us >= t1 && e.t0_us <= t2 && !String(e.cmd).endsWith('/ptool'));
log(`processes the supervisor started in that span, the spike's own reads apart: ${added.length}`);
for (let i = 0; i < 1000; i++) { const s = lines((await run(PTOOL, ['start-of', String(supPid)], { quiet: true })).stdout)[0]; if (!s || s.gone || s.status === 5) break; await sleep(250); }
log('the supervisor has exited');
log('route output:', existsSync(`${rd}/route-out.txt`) ? readFileSync(`${rd}/route-out.txt`, 'utf8').trim() : '(none)');
log('job removed and shown gone:', await unloadJob(label));
log('times launchd started the job:', readFileSync(PREC, 'utf8').split('\n').filter((l) => l.includes('"role":"job"') && l.includes(`"tag":"${tag}"`)).length);
const fx = lines(readFileSync(`${rd}/fixture.jsonl`, 'utf8'));
const st = lines((await run(PTOOL, ['start-of', ...fx.filter((e) => e.ev === 'spawn').map((e) => String(e.pid))])).stdout).filter((s) => !s.gone && s.status !== 5);
for (const s of st) await run(PTOOL, ['kill', PREC, '9', String(s.pid), String(s.start_us)]);
log('every survivor gone:', lines((await run(PTOOL, ['alive', ...st.map((s) => `${s.pid}:${s.start_us}`)])).stdout).every((g) => !g.alive));
rmSync(`${O}/d/${tag}`, { recursive: true, force: true });
log('removed', `${O}/d/${tag}`, '- gone:', !existsSync(`${O}/d/${tag}`));
await run('/usr/bin/find', [`${process.env.HOME}/Library/LaunchAgents`, '-name', '*spike1501*']);
