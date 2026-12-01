// ABOUTME: Card #1501 step s003: sets P1's mode, builds ptool with each compile and link job run as its own
// recorded process, and probes what macOS offers this user: the candidate interfaces and a double fork.
// SOURCES: src/lib.mjs src/ptool.c src/ptool.h src/route.c
import { chmodSync, existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { S, PTOOL, log, run, lines } from '../src/lib.mjs';

const p1 = `${homedir()}/rigger-spike-archive/1501/P1-command-record-1.md`;
chmodSync(p1, 0o700);
log('P1 mode now', (statSync(p1).mode & 0o777).toString(8));
const CLANG = '/Library/Developer/CommandLineTools/usr/bin/clang';
const LD = '/Library/Developer/CommandLineTools/usr/bin/ld';
const SDK = '/Library/Developer/CommandLineTools/SDKs/MacOSX27.2.sdk';
for (const name of ['ptool', 'route']) await run(CLANG, ['-c', '-isysroot', SDK, '-O1', '-Wall', '-Wno-deprecated-declarations', '-o', `${S}/bin/${name}.o`, `${S}/src/${name}.c`]);
// The link job clang -### printed at s001, with this build's objects.
await run(LD, ['-demangle', '-lto_library', '/Library/Developer/CommandLineTools/usr/lib/libLTO.dylib', '-no_deduplicate', '-dynamic', '-arch', 'arm64', '-platform_version', 'macos', '27.2.0', '27.2', '-syslibroot', SDK, '-O1', '-mllvm', '-enable-linkonceodr-outlining', '-o', `${S}/bin/ptool`, `${S}/bin/ptool.o`, `${S}/bin/route.o`, '-lSystem', '/Library/Developer/CommandLineTools/usr/lib/clang/21/lib/darwin/libclang_rt.osx.a']);
await run(LD, ['-v']);
log('ptool built:', existsSync(PTOOL));
await run('/usr/bin/uname', ['-srvm']);
await run(PTOOL, ['syms']);
// Rule 2: a responsible process, coalition or parent the spike did not start or make is written only as a
// placeholder. This step reads the raw values in its own memory and prints each as itself only where it
// names a process the record holds or a unique id this step printed; coalitions print as relations alone.
const ours = () => new Set(readFileSync(process.env.FX_PREC, 'utf8').split('\n').map((l) => /^\{"pid":(\d+)/.exec(l)?.[1]).filter(Boolean).map(Number));
let refCoal;
function masked(objs) {
  const pids = ours(); const uids = new Set(objs.map((o) => o.uniqueid ?? o.uniq?.uniqueid).filter(Boolean));
  return objs.map((o) => {
    const m = { ...o };
    if (o.uniq) m.uniq = { ...o.uniq, puniqueid: uids.has(o.uniq.puniqueid) ? o.uniq.puniqueid : '<outside>' };
    if ('puniqueid' in o) m.puniqueid = uids.has(o.puniqueid) ? o.puniqueid : '<outside>';
    if ('ppid' in o && !pids.has(o.ppid)) m.ppid = o.ppid === 1 ? 1 : '<outside>';
    if ('responsible' in o) m.responsible = o.responsible === o.pid ? 'itself' : pids.has(o.responsible) ? o.responsible : '<outside>';
    if (o.coalition) { refCoal ??= o.coalition.resource; m.coalition = { n: o.coalition.n, errno: o.coalition.errno, resource: '<coalition>', sameResourceAsFirstRead: o.coalition.resource === refCoal, jetsam: '<coalition>' }; }
    return m;
  });
}
const show = (label, r) => { log(label); for (const o of masked(lines(r.stdout))) console.log(JSON.stringify(o)); if (r.stderr) console.log('[stderr]', r.stderr.trim()); };
show('info for this step, its orch and the orch\'s parent (pid 0 is the tool itself):', await run(PTOOL, ['info', '0', String(process.pid), String(process.ppid)], { quiet: true }));
const df = await run(PTOOL, ['dfork', '3', 'fx1501probe'], { quiet: true });
show('the double fork: each fork as it was before its parent exited, then the tool and the grandchild 200 ms later:', df);
const g = lines(df.stdout).find((o) => o.role === 'dfork-3');
show('the tool replaced by itself through posix_spawn with POSIX_SPAWN_SETEXEC and responsibility disclaimed:', await run(PTOOL, ['spawn-disclaimed', PTOOL, 'info', '0'], { quiet: true, okCodes: [0, 5, 6] }));
// The probe's grandchild sleeps 3 s; wait it out and show it gone.
await new Promise((r) => setTimeout(r, 3500));
const gi = lines(df.stdout).filter((o) => o.pid === g?.pid && o.start_us);
if (g && gi[0]) await run(PTOOL, ['alive', `${g.pid}:${gi[0].start_us}`]);
