// ABOUTME: Card #1501 driver: makes each run of a route under an ending, as the card's setup says: the load and
// suite-slot gates, the fixture and the control, the readings, the ending, the clean-up, and one result per run.
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { note, us } from './rec.mjs';
import { jobAct } from './jobact.mjs';
import { loadJob, unloadJob } from './joblaunch.mjs';
import { mask } from './mask.mjs';
import { O, PREC, PTOOL, S, lines, log, run } from './lib.mjs';

const LOCK = `${homedir()}/GitHub/rigger-worktrees/suite-slot/lock`;
const ARCHIVE = `${homedir()}/rigger-spike-archive/1501`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jsonl = (path) => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => { try { return JSON.parse(l); } catch { return {}; } }) : []);

async function load() { const r = await run('/usr/sbin/sysctl', ['-n', 'vm.loadavg']); return Number(/\{\s*([\d.]+)/.exec(r.stdout)?.[1]); }
async function clocks() { const r = await run(PTOOL, ['clocks']); return lines(r.stdout)[0]; }
async function alive(targets) { const r = await run(PTOOL, ['alive', ...targets.map((t) => `${t.pid}:${t.start_us}`)]); return lines(r.stdout); }
async function startOf(pids) { const r = await run(PTOOL, ['start-of', ...pids.map(String)]); return lines(r.stdout); }
async function until(test, bound, step = 20) { const end = Date.now() + bound; for (;;) { const v = test(); if (v) return v; if (Date.now() > end) return undefined; await sleep(step); } }
function spawnRecorded(cmd, args, opts) {
  const child = spawn(cmd, args, opts);
  let out = '';
  child.stdout?.on('data', (d) => { out += d; });
  child.stderr?.on('data', (d) => { out += d; });
  child.done = new Promise((r) => child.on('exit', (code, signal) => r({ code, signal, out })));
  return child;
}

/** The gates before a run: one-minute load at or below 15, and the suite slot free. Waits up to `patience` ms for both. */
async function gate(patience) {
  const end = Date.now() + patience;
  for (;;) {
    const l = await load(); const locked = existsSync(LOCK);
    log(`gate: one-minute load ${l}, suite-slot lock ${locked ? 'held' : 'absent'}`);
    if (l <= 15 && !locked) return { load: l, lockAbsent: true, at: new Date().toISOString() };
    if (Date.now() > end) return undefined;
    await sleep(15000);
  }
}

/**
 * One run of `route` under `ending`. Returns its result; `counted` is false where the run failed, was
 * abandoned or was stopped, with why.
 */
export async function oneRun({ route, ending, tag, previous, patience = 30 * 60_000 }) {
  const rd = `${S}/runs/${tag}`;
  mkdirSync(rd, { recursive: true });
  const res = { tag, route, ending, problems: [] };
  const g = await gate(patience);
  if (!g) return { ...res, counted: false, why: 'no run could start: the gate stayed shut', gateFailed: true };
  res.loadBefore = g.load; res.slotBefore = 'absent';
  // The previous run's every recorded process, shown gone before this run starts.
  if (previous?.length) {
    const a = await alive(previous);
    if (a.some((x) => x.alive)) return { ...res, counted: false, why: 'a process of the previous run was still alive' };
    res.previousGoneAt = a[0]?.at;
  }
  const c0 = await clocks();
  const work = `${O}/d/${tag}/work`; const scratch = `${O}/d/${tag}/scratch`;
  mkdirSync(work, { recursive: true }); mkdirSync(scratch, { recursive: true });
  log('made dispatch directories', work, scratch);
  const env = { ...process.env, FX_WRAPKILL: '1', FX_STOPFILE: `${rd}/stop.jsonl` };
  // The poller is started before the supervisor, so no route keyed on start times reads it as the dispatch's.
  const poller = spawnRecorded(PTOOL, ['route', 'poll', '10', '90', tag], { stdio: ['pipe', 'pipe', 'pipe'] });
  // A launchd route runs the supervisor as a job of its own, so launchd is its parent, not the driver.
  const job = route.split('+').includes('job');
  const supRoute = job ? (route === 'job' ? 'base' : route.replace('job+', '')) : route;
  const supArgs = ['--import', `${S}/src/rec.mjs`, `${S}/src/sup.mjs`, supRoute, ending, rd, tag, work, scratch];
  const disclaim = route.split('+').includes('resp');
  const label = `com.williacj.rigger.spike1501.${tag}`;
  let sup;
  if (job) {
    const keep = ['FX_PREC', 'FX_PTOOL', 'FX_S', 'FX_O', 'TMPDIR', 'FX_TIMEOUT', 'FX_POLL_MS'].filter((k) => env[k] !== undefined).map((k) => `${k}=${env[k]}`);
    // Loaded with KeepAlive false: a job made with launchctl submit was started again by launchd (s094).
    await loadJob(label, ['/usr/bin/perl', `${S}/src/jobwrap.pl`, PREC, '0', tag, '/usr/bin/env', ...keep, 'FX_WRAPKILL=1', `FX_STOPFILE=${rd}/stop.jsonl`, process.execPath, ...supArgs], rd);
    const self = await until(() => jsonl(PREC).find((x) => x.role === 'job' && x.tag === tag), 5000);
    sup = { pid: self?.pid };
    let ended;
    sup.done = new Promise((resolve) => { ended = resolve; });
    // Not the driver's child, so its end is read: every 250 ms once the run reaches its ending.
    sup.watch = async () => { for (;;) { const a = lines((await run(PTOOL, ['start-of', String(sup.pid)])).stdout)[0]; if (!a || a.gone || a.status === 5) return ended({ code: null }); await sleep(250); } };
    res.job = { label, submitted: true };
  } else {
    sup = disclaim
      ? spawnRecorded(PTOOL, ['spawn-disclaimed', process.execPath, ...supArgs], { env, stdio: ['ignore', 'pipe', 'pipe'] })
      : spawnRecorded(process.execPath, supArgs, { env, stdio: ['ignore', 'pipe', 'pipe'] });
  }
  res.supervisor = { pid: sup.pid, disclaimed: disclaim, job };
  const fx = await until(() => { const e = jsonl(`${rd}/fixture.jsonl`); return e.find((x) => x.role === 'M7' && x.ev === 'self') && e.filter((x) => x.ev === 'spawn').length >= 9 ? e : undefined; }, 8000);
  if (!fx) { res.problems.push('the fixture did not record M7 within 8 s'); }
  const control = spawnRecorded('/usr/bin/perl', [`${S}/src/control.pl`, tag, PREC, `${rd}/control.jsonl`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const cx = await until(() => { const e = jsonl(`${rd}/control.jsonl`); return e.find((x) => x.role === 'C' && x.ev === 'self') ? e : undefined; }, 5000);
  const entry = await until(() => (existsSync(`${rd}/entry.json`) ? JSON.parse(readFileSync(`${rd}/entry.json`, 'utf8')) : undefined), 5000);
  const roles = {};
  for (const e of [...(fx ?? []), ...(cx ?? [])]) {
    if (e.ev === 'spawn') roles[e.role] = { ...roles[e.role], pid: e.pid, spawned: [e.t0_us, e.t1_us] };
    if (e.ev === 'self') roles[e.role] = { ...roles[e.role], pid: e.pid, self_wall_us: e.wall_us, self_ppid: e.ppid };
  }
  roles.root = { ...roles.root, pid: entry?.group };
  roles.CI1 = { ...roles.CI1, pid: control.pid };
  const members = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'];
  const longLived = [...members, 'C', 'root'];
  const starts = await startOf([...longLived.map((r) => roles[r]?.pid).filter(Boolean), sup.pid]);
  for (const r of longLived) {
    const s = starts.find((x) => x.pid === roles[r]?.pid);
    if (s && !s.gone) { roles[r].start_us = s.start_us; roles[r].pgid = s.pgid; note(s.pid, s.start_us, { ev: 'start-read', role: r, tag, by: process.pid }); }
  }
  const supStart = starts.find((x) => x.pid === sup.pid);
  if (supStart && !supStart.gone) { res.supervisor.start_us = supStart.start_us; note(sup.pid, supStart.start_us, { ev: 'start-read', role: 'supervisor', tag, by: process.pid }); }
  res.roles = roles;
  const targets = longLived.filter((r) => roles[r]?.start_us).map((r) => ({ role: r, pid: roles[r].pid, start_us: roles[r].start_us }));
  const before = await alive(targets);
  res.beforeEnding = before.map((b) => ({ role: targets.find((t) => t.pid === b.pid)?.role, pid: b.pid, start_us: b.start_us, alive: b.alive, at: b.at }));
  const allBefore = [...members, 'C'].every((r) => res.beforeEnding.find((b) => b.role === r)?.alive);
  if (!allBefore) res.problems.push('not every one of M1 to M7 and C was alive before the ending');
  poller.stdin.end(`${targets.filter((t) => t.role !== 'root').map((t) => `${t.pid}:${t.start_us}`).join('\n')}\ngo\n`);

  let acted;
  const readings = [];
  if (ending === 'x1') {
    if (job && route !== 'job') sup.watch();
    if (route === 'job') {
      // The launchd route acts at the moment the timeout elapses: the job's own containment. In job+coal the
      // job gives the dispatch its coalition, and the coalition route alone acts.
      const due = (await until(() => jsonl(`${rd}/sup.jsonl`).find((x) => x.ev === 'timeout-due'), 5000))?.t_due_us;
      await until(() => us() >= due, 15000, 1);
      res.jobAct = await jobAct(label);
      sup.watch();
    }
    await sup.done;
    const s = jsonl(`${rd}/sup.jsonl`);
    res.endingStart_us = s.find((x) => x.ev === 'timeout-due')?.t_due_us;
    acted = job ? Math.max(res.jobAct?.done_us ?? 0, s.find((x) => x.ev === 'acted')?.t_us ?? 0) || undefined : s.find((x) => x.ev === 'acted')?.t_us;
    res.supervisorOut = s.filter((x) => ['runCommand-returned', 'runCommand-threw', 'route-exit'].includes(x.ev));
  } else {
    const m7 = roles.M7?.self_wall_us ?? us();
    await until(() => us() >= m7 + 2_050_000, 5000, 5);
    const k = await run(PTOOL, ['kill', PREC, '9', String(sup.pid), String(res.supervisor.start_us)]);
    res.kill9 = lines(k.stdout)[0];
    if (job) sup.watch();
    await sup.done;
    readings.push({ when: 'after the kill -9, before the fresh process acts', states: await alive(targets) });
    const fresh = spawnRecorded(process.execPath, ['--import', `${S}/src/rec.mjs`, `${S}/src/fresh.mjs`, supRoute, rd, String(us()), route === 'job' ? label : ''], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    res.fresh = { pid: fresh.pid };
    const fo = await fresh.done;
    // What the fresh process printed (its launchctl commands, for the launchd route) is kept with the run.
    if (fo.out.trim()) writeFileSync(`${rd}/fresh-out.txt`, mask(fo.out).t);
    if (fo.code !== 0) res.problems.push(`the fresh process exited ${fo.code}${fo.signal ? ` on ${fo.signal}` : ''}`);
    const f = jsonl(`${rd}/fresh.jsonl`);
    res.endingStart_us = f.find((x) => x.ev === 'fresh-begin')?.t_us;
    acted = f.find((x) => x.ev === 'acted')?.t_us;
    res.freshOut = f.filter((x) => ['killRecordedGroup-returned', 'killRecordedGroup-threw', 'route-acted'].includes(x.ev));
  }
  res.acted_us = acted;
  if (acted === undefined) res.problems.push('the route did not record that it acted');
  await until(() => us() >= (acted ?? us()) + 10_050_000, 15000, 20);
  readings.push({ when: 'at least 10 s after the route acted', states: await alive(targets) });
  res.readings = readings.map((r) => ({ when: r.when, states: r.states.map((s) => ({ role: targets.find((t) => t.pid === s.pid)?.role, pid: s.pid, alive: s.alive, why: s.why, at: s.at })) }));
  const lastReading = readings.at(-1).states;
  res.loadAfter = await load();
  res.slotAfter = existsSync(LOCK) ? 'held' : 'absent';
  const c1 = await clocks();
  res.span = { wall_ms: (c1.realtime_ns - c0.realtime_ns) / 1e6, uptimeRaw_ms: (c1.uptime_raw_ns - c0.uptime_raw_ns) / 1e6 };
  // Clean-up: each survivor, by recorded pid and start, checked immediately before each signal.
  const survivors = lastReading.filter((s) => s.alive);
  for (const s of survivors) await run(PTOOL, ['kill', PREC, '9', String(s.pid), String(s.start_us)]);
  // The supervisor and the route's watcher have exited by now; shown here by their recorded starts.
  const watcherPid = jsonl(`${rd}/sup.jsonl`).find((x) => x.ev === 'route-start')?.pid;
  const watcherStart = watcherPid ? jsonl(PREC).filter((x) => x.pid === watcherPid && x.start_us).at(-1)?.start_us : undefined;
  if (watcherStart) targets.push({ role: 'watcher', pid: watcherPid, start_us: watcherStart });
  if (res.supervisor.start_us) targets.push({ role: 'supervisor', pid: sup.pid, start_us: res.supervisor.start_us });
  let shown;
  for (let i = 0; i < 100; i++) { const a = await alive(targets); if (!a.some((x) => x.alive)) { shown = a[0]?.at; break; } await sleep(50); }
  res.allGoneAt = shown;
  const pout = await poller.done;
  const polled = lines(pout.out);
  res.poll = { interval_ms: 10, began_us: polled.find((x) => x.poll === 'began')?.at_us, gone: polled.filter((x) => x.gone).map((x) => ({ role: targets.find((t) => t.pid === x.gone)?.role, at_us: x.at_us })) };
  if (job) {
    // The job, removed if the route left it loaded, and shown gone from launchd.
    res.job.removed = await unloadJob(label);
    // launchd starts a job's process once; a second start inside the run fails it (s094).
    res.job.starts = jsonl(PREC).filter((x) => x.role === 'job' && x.tag === tag).length;
    if (res.job.starts !== 1) res.problems.push(`launchd started the job ${res.job.starts} times`);
  }
  rmSync(`${O}/d/${tag}`, { recursive: true, force: true });
  log('removed dispatch directory', `${O}/d/${tag}`, !existsSync(`${O}/d/${tag}`));
  res.routeOut = lines(existsSync(`${rd}/route-out.txt`) ? readFileSync(`${rd}/route-out.txt`, 'utf8') : '');
  res.stop = existsSync(`${rd}/stop.jsonl`) ? jsonl(`${rd}/stop.jsonl`) : [];
  // Counting.
  const why = [];
  if (res.stop.length) why.push('STOPPED: Rigger\'s kill code signalled a pid outside the process record');
  if (!(res.loadAfter <= 15)) why.push(`abandoned: load ${res.loadAfter} after the last reading`);
  if (res.slotAfter === 'held') why.push('abandoned: a suite took the slot during the run');
  if (Math.abs(res.span.wall_ms - res.span.uptimeRaw_ms) > 1000) why.push('abandoned: the wall and sleep-stopping clocks differ by more than 1 s');
  if (res.problems.length) why.push(`failed: ${res.problems.join('; ')}`);
  const m7self = roles.M7?.self_wall_us;
  if (!(res.endingStart_us >= (m7self ?? Infinity) + 2_000_000)) why.push('failed: the ending began less than 2 s after M7\'s self-recorded time');
  const latest = Math.min(...targets.map((t) => t.start_us)) + 300e6;
  if (readings.some((r) => r.states.some((s) => Date.parse(s.at) * 1000 >= latest))) why.push('abandoned: a reading fell after a start plus 300 s');
  res.counted = why.length === 0; res.why = why;
  res.stopped = res.stop.length > 0;
  res.lastReading = Object.fromEntries(lastReading.map((s) => [targets.find((t) => t.pid === s.pid)?.role, s.alive]));
  writeFileSync(`${rd}/result.json`, mask(JSON.stringify(res, null, 1)).t);
  res.recordedLongLived = targets.filter((t) => t.start_us);
  // A run that does not count is a private item: its whole directory goes to the archive.
  if (!res.counted) { const dest = `${ARCHIVE}/run-${tag}`; renameSync(rd, dest); log('moved the uncounted run\'s output to the archive at', dest); res.archived = dest; }
  appendFileSync(`${S}/record/results.jsonl`, `${mask(JSON.stringify({ tag, route, ending, counted: res.counted, why: res.why, archived: res.archived })).t}\n`);
  return res;
}

/** A summary line per run, as the command record shows it. */
export function summary(r) {
  const lr = r.lastReading ?? {};
  return JSON.stringify({ tag: r.tag, counted: r.counted, why: r.why, loadBefore: r.loadBefore, loadAfter: r.loadAfter, slot: [r.slotBefore, r.slotAfter], span: r.span, previousGoneAt: r.previousGoneAt, last: lr, endingAfterM7_ms: r.endingStart_us && r.roles?.M7?.self_wall_us ? (r.endingStart_us - r.roles.M7.self_wall_us) / 1000 : null, stop: r.stopped });
}
