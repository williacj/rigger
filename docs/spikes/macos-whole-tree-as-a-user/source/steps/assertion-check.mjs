// ABOUTME: Card #1501 step: whether the power assertion caffeinate took survives in the orch process it became,
// read from pmset's assertion list inside this process and filtered to lines naming that pid, so nothing else is kept.
// SOURCES: src/lib.mjs
import { spawnSync } from 'node:child_process';
import { log } from '../src/lib.mjs';

const orch = process.ppid;
const r = spawnSync('/usr/bin/pmset', ['-g', 'assertions'], { encoding: 'utf8' });
const mine = r.stdout.split('\n').filter((l) => new RegExp(`pid ${orch}\\(`).test(l));
log(`pmset exit ${r.status}; lines naming this step's orch, pid ${orch}: ${mine.length}`);
for (const l of mine) console.log(l.trim().replace(/\s+/g, ' '));
