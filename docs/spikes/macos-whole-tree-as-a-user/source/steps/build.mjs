// ABOUTME: Card #1501 step: builds ptool, each compile and the link job run as a recorded process, and logs the
// binary's sha256.
// SOURCES: src/lib.mjs src/ptool.c src/ptool.h src/route.c
import { readFileSync } from 'node:fs';
import { PTOOL, S, log, run, sha } from '../src/lib.mjs';

const CLANG = '/Library/Developer/CommandLineTools/usr/bin/clang';
const LD = '/Library/Developer/CommandLineTools/usr/bin/ld';
const SDK = '/Library/Developer/CommandLineTools/SDKs/MacOSX27.2.sdk';
for (const name of ['ptool', 'route']) await run(CLANG, ['-c', '-isysroot', SDK, '-O1', '-Wall', '-Wno-deprecated-declarations', '-o', `${S}/bin/${name}.o`, `${S}/src/${name}.c`]);
await run(LD, ['-demangle', '-lto_library', '/Library/Developer/CommandLineTools/usr/lib/libLTO.dylib', '-no_deduplicate', '-dynamic', '-arch', 'arm64', '-platform_version', 'macos', '27.2.0', '27.2', '-syslibroot', SDK, '-O1', '-mllvm', '-enable-linkonceodr-outlining', '-o', PTOOL, `${S}/bin/ptool.o`, `${S}/bin/route.o`, '-lSystem', '/Library/Developer/CommandLineTools/usr/lib/clang/21/lib/darwin/libclang_rt.osx.a']);
log('bin/ptool sha256', sha(readFileSync(PTOOL)));
