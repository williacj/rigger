// ABOUTME: Card #1501 step: makes counted runs of one route under one ending until it has the number asked for,
// repeating a run that does not count, and stopping the route on a stop under the owner's grant.
// SOURCES: src/lib.mjs src/drive.mjs src/sup.mjs src/fresh.mjs src/emit.mjs src/fixture.pl src/control.pl src/jobact.mjs src/jobwrap.pl src/rec.mjs src/joblaunch.mjs
// Usage (as step arguments): <route> <x1|x2> <counted runs wanted> <first run number>
// The native tool it runs is bin/ptool, as the last build step before it linked it; its sha256 is logged first.
import { existsSync, readFileSync } from 'node:fs';
import { PTOOL, S, log, sha } from '../src/lib.mjs';
log('bin/ptool sha256', sha(readFileSync(PTOOL)));
import { oneRun, summary } from '../src/drive.mjs';

const [route, ending, wanted, first] = process.argv.slice(2);
const code = { base: 'B', main: 'M', kq: 'K', uniq: 'U', resp: 'R', coal: 'C', job: 'J' };
const { run } = await import('../src/lib.mjs');
const agents = () => run('/usr/bin/find', [`${process.env.HOME}/Library/LaunchAgents`, '-name', '*spike1501*']);
if (route.includes('job')) await agents();
const rc = route.split('+').map((r) => code[r]).join('');
const stopped = existsSync(`${S}/record/stopped.json`) ? JSON.parse(readFileSync(`${S}/record/stopped.json`, 'utf8')) : [];
if (route.split('+').some((r) => stopped.includes(r)) || stopped.includes(route)) { log(`route ${route} includes a route a stop ended; no run is made`); process.exit(0); }
let counted = 0; let n = Number(first); let previous; let unfinished = 0; let failedInARow = 0;
while (counted < Number(wanted)) {
  const tag = `fx1501${rc}${ending === 'x1' ? 1 : 2}n${String(n).padStart(3, '0')}`;
  log(`run ${tag}: begins`);
  const r = await oneRun({ route, ending, tag, previous });
  console.log(`RUN ${summary(r)}`);
  n++;
  if (r.gateFailed) { log('ESCALATE: the gate stayed shut for 30 minutes'); break; }
  if (r.stopped) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(`${S}/record/stopped.json`, JSON.stringify([...stopped, route]));
    log(`STOP: Rigger's kill code signalled a pid outside the process record in ${tag}; ${route}'s runs end here`);
    break;
  }
  previous = r.recordedLongLived;
  if (r.counted) { counted++; unfinished = 0; failedInARow = 0; } else if (r.why.some((w) => w.includes('300 s'))) { unfinished++; if (unfinished >= 3) { log('three consecutive attempts could not finish inside the 300 s bound; the route\'s runs stop'); break; } }
  // A run that failed, not one the load, slot or sleep rules abandoned, three times in a row stops the step
  // for the maker to find why, rather than repeating it.
  if (!r.counted) { if (r.why.some((w) => w.startsWith('failed'))) failedInARow++; else failedInARow = 0; }
  if (failedInARow >= 3) { log('three consecutive runs failed; the step stops here for the cause to be found'); break; }
}
if (route.includes('job')) await agents();
log(`${route} ${ending}: ${counted} counted runs`);
