// ABOUTME: Card #1501 step: packs Rigger again from this worktree's commit, as s004 did, unpacks it outside every
// checkout for the runs made after s082 removed the first, and shows its commit descends from v0.1.0.
// SOURCES: src/lib.mjs
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { O, S, log, run } from '../src/lib.mjs';

const W = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer';
const NPM = '/opt/homebrew/lib/node_modules/npm/bin/npm-cli.js';
const env = { ...process.env, NODE_OPTIONS: `--import ${S}/src/rec.mjs`, npm_config_update_notifier: 'false', npm_config_fund: 'false' };
await run('/usr/bin/git', ['-C', W, 'rev-parse', 'HEAD']);
await run('/usr/bin/git', ['-C', W, 'status', '--porcelain=v1', '--untracked-files=no']);
mkdirSync(`${O}/pack`, { recursive: true }); mkdirSync(`${O}/pkg`, { recursive: true }); mkdirSync(`${O}/d`, { recursive: true });
await run(process.execPath, [NPM, 'pack', '--pack-destination', `${O}/pack`, '--loglevel=warn'], { cwd: W, env, quiet: true });
const record = `${W}/src/package-commit.json`;
log('prepack wrote', record, existsSync(record) ? readFileSync(record, 'utf8').trim() : '(none)');
rmSync(record, { force: true });
log('removed it from the worktree:', !existsSync(record));
await run('/usr/bin/tar', ['-xzf', `${O}/pack/williacj-rigger-0.1.0.tgz`, '-C', `${O}/pkg`]);
const packed = JSON.parse(readFileSync(`${O}/pkg/package/src/package-commit.json`, 'utf8'));
log('the unpacked package\'s src/package-commit.json:', JSON.stringify(packed));
await run('/usr/bin/git', ['-C', W, 'merge-base', '--is-ancestor', '1f317541', packed.commit]);
await run('/usr/bin/shasum', ['-a', '256', `${O}/pkg/package/src/substrate/process.mjs`, `${W}/src/substrate/process.mjs`, `${O}/pkg/package/src/execution/run.mjs`, `${W}/src/execution/run.mjs`]);
