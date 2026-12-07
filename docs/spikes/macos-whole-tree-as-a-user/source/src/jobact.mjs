// ABOUTME: Card #1501 launchd route's act: reads the job's running process from launchctl print and ends the
// job with launchctl remove, only where a read immediately before shows its process group wholly in the record.
import { PREC, PTOOL, lines, run } from './lib.mjs';
import { us } from './rec.mjs';

export async function jobAct(label) {
  const began_us = us();
  const p = await run('/bin/launchctl', ['print', `gui/${process.getuid()}/${label}`], { quiet: true, okCodes: [0, 113] });
  const pid = /\n\s*pid = (\d+)/.exec(p.stdout)?.[1];
  let check;
  if (pid) {
    // launchd ends a job's process group (docs/spikes/launchd-as-a-supervisor.md, "Q-d"); that group is the set read.
    const s = lines((await run(PTOOL, ['start-of', pid])).stdout)[0];
    const c = await run(PTOOL, ['check', PREC, `-${s?.pgid ?? pid}`]);
    check = { pid: Number(pid), group: s?.pgid, read: lines(c.stdout)[0], allInRecord: c.code === 0 };
    if (c.code !== 0) return { began_us, refused: 'a member of the job\'s process group is not in the process record', check, done_us: us() };
  }
  const r = await run('/bin/launchctl', ['remove', label], { okCodes: [0, 3] });
  return { began_us, loaded: p.code === 0, runningPid: pid ? Number(pid) : null, check, removeExit: r.code, done_us: us() };
}
