// ABOUTME: Card #1501 step: rebuilds ptool, then submits one probe launchd job that reports how its coalitions
// and responsible process relate to this step's, reads the job with launchctl print, and removes it.
// SOURCES: src/lib.mjs src/ptool.c src/ptool.h src/route.c src/jobwrap.pl
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { PREC, PTOOL, S, log, run, lines, sha } from '../src/lib.mjs';

const CLANG = '/Library/Developer/CommandLineTools/usr/bin/clang';
const LD = '/Library/Developer/CommandLineTools/usr/bin/ld';
const SDK = '/Library/Developer/CommandLineTools/SDKs/MacOSX27.2.sdk';
for (const name of ['ptool', 'route']) await run(CLANG, ['-c', '-isysroot', SDK, '-O1', '-Wall', '-Wno-deprecated-declarations', '-o', `${S}/bin/${name}.o`, `${S}/src/${name}.c`]);
await run(LD, ['-demangle', '-lto_library', '/Library/Developer/CommandLineTools/usr/lib/libLTO.dylib', '-no_deduplicate', '-dynamic', '-arch', 'arm64', '-platform_version', 'macos', '27.2.0', '27.2', '-syslibroot', SDK, '-O1', '-mllvm', '-enable-linkonceodr-outlining', '-o', PTOOL, `${S}/bin/ptool.o`, `${S}/bin/route.o`, '-lSystem', '/Library/Developer/CommandLineTools/usr/lib/clang/21/lib/darwin/libclang_rt.osx.a']);
log('bin/ptool sha256', sha(readFileSync(PTOOL)));

const rd = `${S}/runs/job-probe`; mkdirSync(rd, { recursive: true });
const label = 'com.williacj.rigger.spike1501.fx1501jobprobe';
// Files outside: the spike's own entries in ~/Library/LaunchAgents, counted by a filtered command.
await run('/usr/bin/find', [`${process.env.HOME}/Library/LaunchAgents`, '-name', '*spike1501*']);
// The job waits 2 s first, so launchctl print reads it while it runs.
await run('/bin/launchctl', ['submit', '-l', label, '-o', `${rd}/out.txt`, '-e', `${rd}/err.txt`, '--', '/usr/bin/perl', `${S}/src/jobwrap.pl`, PREC, '2', 'fx1501jobprobe', '/usr/bin/env', `FX_PREC=${PREC}`, PTOOL, 'relate', String(process.pid)]);
await new Promise((r) => setTimeout(r, 800));
// launchctl print: only the lines naming the job's state, pid, program and coalitions are kept, each
// coalition number written as a placeholder.
const p = await run('/bin/launchctl', ['print', `gui/${process.getuid()}/${label}`], { quiet: true });
for (const l of p.stdout.split('\n')) if (/^\s*(state|pid|program|type|active count|last exit code)\s*=|coalition/i.test(l)) console.log('launchctl print:', /coalition/i.test(l) ? l.replace(/\d+/g, '<coalition>') : l);
await new Promise((r) => setTimeout(r, 2500));
log('job output:', existsSync(`${rd}/out.txt`) ? readFileSync(`${rd}/out.txt`, 'utf8').trim() : '(none)', existsSync(`${rd}/err.txt`) ? readFileSync(`${rd}/err.txt`, 'utf8').trim() : '');
await run('/bin/launchctl', ['remove', label]);
await run('/bin/launchctl', ['print', `gui/${process.getuid()}/${label}`], { okCodes: [0, 113], quiet: true });
await run('/usr/bin/find', [`${process.env.HOME}/Library/LaunchAgents`, '-name', '*spike1501*']);
void lines;
