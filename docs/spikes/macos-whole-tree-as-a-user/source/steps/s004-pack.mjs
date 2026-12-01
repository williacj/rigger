// ABOUTME: Card #1501 step s004: rebuilds ptool, shows s003's probe grandchildren gone, packs Rigger from this
// worktree's commit with npm, unpacks it outside every checkout, and shows its commit descends from v0.1.0.
// SOURCES: src/lib.mjs src/ptool.c src/ptool.h src/route.c
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { O, S, PTOOL, log, run } from '../src/lib.mjs';

const W = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer';
const CLANG = '/Library/Developer/CommandLineTools/usr/bin/clang';
const LD = '/Library/Developer/CommandLineTools/usr/bin/ld';
const SDK = '/Library/Developer/CommandLineTools/SDKs/MacOSX27.2.sdk';
for (const name of ['ptool', 'route']) await run(CLANG, ['-c', '-isysroot', SDK, '-O1', '-Wall', '-Wno-deprecated-declarations', '-o', `${S}/bin/${name}.o`, `${S}/src/${name}.c`]);
await run(LD, ['-demangle', '-lto_library', '/Library/Developer/CommandLineTools/usr/lib/libLTO.dylib', '-no_deduplicate', '-dynamic', '-arch', 'arm64', '-platform_version', 'macos', '27.2.0', '27.2', '-syslibroot', SDK, '-O1', '-mllvm', '-enable-linkonceodr-outlining', '-o', PTOOL, `${S}/bin/ptool.o`, `${S}/bin/route.o`, '-lSystem', '/Library/Developer/CommandLineTools/usr/lib/clang/21/lib/darwin/libclang_rt.osx.a']);
// s003's two probe grandchildren, by the pid and start s003 printed.
await run(PTOOL, ['alive', '72833:1796004420017352', '72908:1796004420224904']);

const NPM = '/opt/homebrew/lib/node_modules/npm/bin/npm-cli.js';
const env = { ...process.env, NODE_OPTIONS: `--import ${S}/src/rec.mjs`, npm_config_update_notifier: 'false', npm_config_fund: 'false' };
await run(process.execPath, [NPM, '--version'], { env });
await run('/usr/bin/git', ['-C', W, 'status', '--porcelain=v1', '--untracked-files=no']);
await run('/usr/bin/git', ['-C', W, 'rev-parse', 'HEAD']);
mkdirSync(`${O}/pack`, { recursive: true });
await run(process.execPath, [NPM, 'pack', '--pack-destination', `${O}/pack`, '--loglevel=warn'], { cwd: W, env, quiet: true });
const record = `${W}/src/package-commit.json`;
log('prepack wrote', record, existsSync(record) ? readFileSync(record, 'utf8').trim() : '(none)');
rmSync(record, { force: true });
log('removed it from the worktree:', !existsSync(record));
await run('/bin/ls', ['-l', `${O}/pack`]);
mkdirSync(`${O}/pkg`, { recursive: true });
await run('/usr/bin/tar', ['-xzf', `${O}/pack/williacj-rigger-0.1.0.tgz`, '-C', `${O}/pkg`]);
const packed = JSON.parse(readFileSync(`${O}/pkg/package/src/package-commit.json`, 'utf8'));
log('the unpacked package\'s src/package-commit.json:', JSON.stringify(packed));
await run('/usr/bin/git', ['-C', W, 'rev-parse', '1f317541', 'v0.1.0^{commit}']);
await run('/usr/bin/git', ['-C', W, 'merge-base', '--is-ancestor', '1f317541', packed.commit]);
await run('/usr/bin/shasum', ['-a', '256', `${O}/pkg/package/src/substrate/process.mjs`, `${W}/src/substrate/process.mjs`, `${O}/pkg/package/src/execution/run.mjs`, `${W}/src/execution/run.mjs`]);
