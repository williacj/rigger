// ABOUTME: Card #1501 step: installs the repository's locked development dependencies into this worktree with
// npm ci, npm's cache in the spike's own directory, so the commit hook's suite can load.
// SOURCES: src/lib.mjs
import { S, run } from '../src/lib.mjs';

const W = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer';
const NPM = '/opt/homebrew/lib/node_modules/npm/bin/npm-cli.js';
const env = { ...process.env, NODE_OPTIONS: `--import ${S}/src/rec.mjs`, npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false' };
await run(process.execPath, [NPM, 'ci', '--loglevel=warn'], { cwd: W, env, quiet: true });
await run('/usr/bin/git', ['-C', W, 'check-ignore', 'node_modules']);
await run('/bin/ls', [`${W}/node_modules/acorn/package.json`]);
