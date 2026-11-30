// ABOUTME: Card #1501 step: rewrites the report's layout section and every reference to a run's JSON file for
// the bundled layout s145 published (runs/<group>/part-NNN.txt, one run per line), and the last step's figures.
// SOURCES: src/lib.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { log } from '../src/lib.mjs';

const file = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer/docs/spikes/macos-whole-tree-as-a-user.md';
const P = 'docs/spikes/macos-whole-tree-as-a-user';
let t = readFileSync(file, 'utf8');
const pairs = [
  [`| \`${P}/runs/\` | each counted run's files as one JSON file, \`<tag>.json\`, and the processor-time and probe directories' likewise |`,
    `| \`${P}/runs/\` | each run's files as one JSON document, \`<tag>.json\`, bundled by route and ending: \`runs/<route and ending>/part-NNN.txt\`, for instance \`${P}/runs/M1/\`, with the processor-time runs in \`${P}/runs/cpu/\` and the probes in \`${P}/runs/probes/\`. Each line after a part's header is one document, as \`{file, sha256, content}\` |`],
  ["Each run's JSON file holds its directory's files by name:", "Each run's JSON document holds its directory's files by name:"],
  ['The published set was written by s143', 'The published set was written by s145'],
  ["published command record ends with s143's start, and s143's own output is in the local record. So is\ns144, which only read back the processor-time steps' entries for the report's revision. It replaced\nthe copies written earlier, from s119 to s141.",
    "published command record ends with s145's start, and s145's own output is in the local record. s144,\nwhich only read back the processor-time steps' entries for the report's revision, is in the published\nrecord. s145 replaced the copies written earlier, from s119 to s143. It bundles the run documents by route\nand ending, as the table above says, so the pull request changes fewer than the 300 files the forge will\ndiff; s143's copy held one file per run."],
  ['**Every published file was masked by s143 in two passes.**', '**Every published file was masked by s145 in two passes.**'],
  ['s143 ran three checks:', 's145 ran three checks:'],
  ['found nothing in any of the 728 files the commit adds\n  or changes.', 'found nothing in any of the 216 files the pull request adds\n  or changes.'],
  [`\`${P}/runs/fx1501M1n001.json\`:`, `\`${P}/runs/M1/\`, the line whose \`file\` is fx1501M1n001.json:`],
  [`The first, from the fresh.jsonl in \`${P}/runs/fx1501M2n001.json\`:`, `The first, from the fresh.jsonl in \`${P}/runs/M2/\`, the line whose \`file\` is fx1501M2n001.json:`],
  [`run's result.json, in \`${P}/runs/\`, give`, `run's result.json, in \`${P}/runs/\`, give`],
  [`its first identification in \`${P}/runs/fx1501cpuU.json\`'s`, `its first identification in the route state of fx1501cpuU.json, in \`${P}/runs/cpu/\``],
  [`Its route state (\`${P}/runs/fx1501cpuK.json\`)`, `Its route state (fx1501cpuK.json, in \`${P}/runs/cpu/\`)`],
  ["s143's publish check fails on any occurrence left.", "s145's publish check fails on any occurrence left."],
  ['| command record | 64b4e2666882878634f572f313376fdc153326c2fdd2b616b62e622200b343eb |', '| command record | dc304159e71fb66a18259864c1d342695c255460d4e7903459738955e20be6e1 |'],
  ['| process record | b6ecbd06af13630b9d7c4f5dd58415ba51d314ee865b5cfe50b09bc15f4e0aaa |', '| process record | aa7c03d4468e1417005d803f25b198c51bb6cc266cde735dc4bea5a4cb928e2e |'],
];
let missing = 0;
for (const [a, b] of pairs) { if (!t.includes(a)) { missing++; log('NOT FOUND:', a.slice(0, 90)); continue; } t = t.split(a).join(b); }
writeFileSync(file, t);
log(`replacements: ${pairs.length}, not found: ${missing}`);
