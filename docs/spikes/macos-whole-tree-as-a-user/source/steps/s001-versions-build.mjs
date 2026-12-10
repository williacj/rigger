// ABOUTME: Card #1501 step s001: re-runs the read-only commands run before the record began, prints every
// version the acceptance names, makes the spike's directories, and builds ptool.
// SOURCES: src/lib.mjs src/ptool.c src/route.c
import { mkdirSync } from 'node:fs';
import { O, S, log, run } from '../src/lib.mjs';

for (const dir of [`${S}/tmp`, `${S}/npm-cache`, `${S}/clang-cache`, O, `${O}/d`]) { mkdirSync(dir, { recursive: true }); log('made directory', dir); }
// The commands run before the record began, again.
await run('/usr/sbin/sysctl', ['-n', 'vm.loadavg']);
await run('/usr/bin/sw_vers');
await run('/usr/bin/uname', ['-m']);
await run('/usr/bin/xcode-select', ['-p']);
await run('/bin/ls', ['/Library/Developer/CommandLineTools/SDKs']);
await run('/bin/bash', ['--version']);
await run('/usr/bin/perl', ['-v']);
log('node', process.version, 'at', process.execPath);
// Versions the acceptance names.
await run('/usr/bin/uname', ['-a']);
await run('/bin/ps', ['-p', String(process.pid), '-o', 'pid=']);
log('ps prints no version; the macOS build it came with is the one sw_vers printed above');
await run('/usr/sbin/lsof', ['-v']);
const CLANG = '/Library/Developer/CommandLineTools/usr/bin/clang';
const SDK = '/Library/Developer/CommandLineTools/SDKs/MacOSX27.2.sdk';
await run(CLANG, ['--version']);
await run('/usr/bin/pkgutil', ['--pkg-info=com.apple.pkg.CLTools_Executables']);
await run('/usr/bin/caffeinate', ['-h'], { okCodes: [0, 1] });
await run('/usr/bin/grep', ['-n', '-B1', '-A3', 'UPTIME_RAW', '/usr/share/man/man3/clock_gettime.3']);
mkdirSync(`${S}/bin`, { recursive: true });
// The compiler driver would start the linker as a process this preload cannot see, so the jobs it would run
// are printed (-###), each file is compiled with -c, which clang runs in its own process, and ld is run here.
await run(CLANG, ['-###', '-isysroot', SDK, '-O1', '-Wall', '-o', `${S}/bin/ptool`, `${S}/src/ptool.c`, `${S}/src/route.c`]);
for (const name of ['ptool', 'route']) {
  await run(CLANG, ['-###', '-c', '-isysroot', SDK, '-O1', '-Wall', '-o', `${S}/bin/${name}.o`, `${S}/src/${name}.c`]);
  await run(CLANG, ['-c', '-isysroot', SDK, '-O1', '-Wall', '-o', `${S}/bin/${name}.o`, `${S}/src/${name}.c`]);
}
