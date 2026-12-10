// ABOUTME: Card #1501 step: removes the unpacked package, the pack and every dispatch directory outside the
// checkout, removes the empty interim private directory, and checks the files-outside paths by filtered commands.
// SOURCES: src/lib.mjs
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { O, S, log, run } from '../src/lib.mjs';

for (const p of [`${O}/pkg`, `${O}/pack`, `${O}/d`]) log(p, 'holds', existsSync(p) ? readdirSync(p).length : 0, 'entries before removal');
for (const p of [`${O}/pkg`, `${O}/pack`, `${O}/d`, O]) { rmSync(p, { recursive: true, force: true }); log('removed', p, '- gone:', !existsSync(p)); }
const priv = `${S}/private`;
if (existsSync(priv)) { log('interim private directory holds', readdirSync(priv).length, 'entries'); rmSync(priv, { recursive: true }); }
log('interim private directory gone from spikes/:', !existsSync(priv));
await run('/usr/bin/find', [`${process.env.HOME}/Library/LaunchAgents`, '-name', '*spike1501*']);
// The default per-user temporary directory, which the spike pointed away from: files the xcrun stub writes there
// (xcrun_db) and npm's or node's, newer than the spike's first record, counted. Its path is per-user, so it is not printed.
const t = await run('/usr/bin/getconf', ['DARWIN_USER_TEMP_DIR'], { quiet: true });
const dir = t.stdout.trim();
const f = await run('/usr/bin/find', [dir, '-maxdepth', '1', '-newer', `${S}/go`, '(', '-name', 'xcrun_db*', '-o', '-name', 'npm-*', '-o', '-name', 'node-*', '-o', '-name', 'clang*', ')'], { quiet: true, okCodes: [0, 1] });
log(`files in the default temporary directory newer than go, named as those tools name theirs: ${f.stdout.split('\n').filter(Boolean).length}; names: ${f.stdout.split('\n').filter(Boolean).map((l) => l.split('/').at(-1).replace(/[0-9a-f]{6,}/gi, '<id>')).join(', ') || 'none'}`);
void statSync;
