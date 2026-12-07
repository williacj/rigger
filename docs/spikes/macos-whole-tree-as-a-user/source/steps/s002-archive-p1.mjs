// ABOUTME: Card #1501 step s002, under the owner's ruling on the s001 incident: moves the first command record,
// which holds the host's name unmasked, into the archive as P1, shows it gone, and carries s001 forward masked.
// SOURCES: src/lib.mjs
import { existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { S, log, sha } from '../src/lib.mjs';

const archive = `${homedir()}/rigger-spike-archive/1501`;
const old = `${S}/record/commands.md`;
log('archive directory exists before this step:', existsSync(archive));
mkdirSync(archive, { mode: 0o700 });
log('made', archive, 'mode', (statSync(archive).mode & 0o777).toString(8));
const text = readFileSync(old, 'utf8');
log('P1 is the first command record:', text.length, 'bytes, sha256', sha(text));
const dest = `${archive}/P1-command-record-1.md`;
renameSync(old, dest);
log('moved it to', dest, 'mode', (statSync(dest).mode & 0o777).toString(8));
log('gone from spikes/:', !existsSync(old));
const seen = `${S}/record/sources-seen.json`;
if (existsSync(seen)) { renameSync(seen, `${S}/record/sources-seen-record1.json`); log('the first record\'s source index renamed, so this record gives every source again'); }
// The s001 entry, as P1 holds it, with the host's name as <host>.
let carried = readFileSync(dest, 'utf8');
for (const n of [hostname(), hostname().replace(/\.local$/, '')]) carried = carried.split(n).join('<host>');
log(`s001 as P1 holds it, with the host's name written as <host> (the masked text's sha256 ${sha(carried)}):`);
console.log(carried);
