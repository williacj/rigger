// ABOUTME: Card #1501 step: locates each number the class check still finds naming an outside process, printing
// its file, line and the text around it with the number itself written as <N>, never the number.
// SOURCES: src/lib.mjs src/outside.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { PREC, S } from '../src/lib.mjs';
import { outsidePids } from '../src/outside.mjs';

const dest = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer/docs/spikes/macos-whole-tree-as-a-user';
const { outsideAt } = outsidePids(readFileSync(`${S}/record/command-record.md`, 'utf8'), readFileSync(PREC, 'utf8'));
const scan = (dir, timeOf) => { if (!existsSync(dir)) return; for (const f of readdirSync(dir)) readFileSync(`${dir}/${f}`, 'utf8').split('\n').forEach((line, i) => { const t = timeOf(line); if (!Number.isFinite(t)) return; for (const m of line.matchAll(/(?:"([A-Za-z_]+)":|[,[ ])"?(\d{2,7})"?(?![0-9])/g)) if (outsideAt(Number(m[2]), t)) { const s = Math.max(0, m.index - 120); console.log(`${dir.split('/').at(-1)}/${f}:${i + 1}: ${line.slice(s, m.index + 60).replace(m[2], '<N>').replace(/\d{2,7}/g, (d) => (outsideAt(Number(d), t) ? '<N>' : d))}`); } }); };
scan(`${dest}/process-record`, (l) => Date.parse(/"written":"([^"]+)"/.exec(l)?.[1]));
scan(`${dest}/command-record`, (l) => Date.parse(/^\[([0-9T:.\-]+Z)\]/.exec(l)?.[1]));
