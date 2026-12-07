// ABOUTME: Card #1501 step: rewrites the report's references so each backticked path names a file the repository
// holds: the spike's sources under the published set's source/, its records as .txt, and each run as one JSON file.
// SOURCES: src/lib.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { log } from '../src/lib.mjs';

const file = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer/docs/spikes/macos-whole-tree-as-a-user.md';
const P = 'docs/spikes/macos-whole-tree-as-a-user';
let t = readFileSync(file, 'utf8');
const pairs = [
  ['The runner is `go` and `src/orch.mjs`,', `The runner is \`${P}/source/go\` and \`${P}/source/src/orch.mjs\`,`],
  ['`go`\nruns each step', '`go`\nruns each step'],
  ['loaded `src/rec.mjs`, which', `loaded \`${P}/source/src/rec.mjs\`, which`],
  ['by wrapping `child_process` and `process.kill`.', "by wrapping Node's child_process module and process.kill."],
  [`| \`${P}/command-record.md\` |`, `| \`${P}/command-record.txt\` |`],
  [`| \`${P}/process-record.jsonl\` |`, `| \`${P}/process-record.txt\` |`],
  [`| \`${P}/results.jsonl\` |`, `| \`${P}/results.txt\` |`],
  [`| \`${P}/runs.md\` |`, `| \`${P}/runs.txt\` |`],
  [`| \`${P}/calls.md\` |`, `| \`${P}/calls.txt\` |`],
  [`| \`${P}/leftover-check.md\` |`, `| \`${P}/leftover-check.txt\` |`],
  [`| \`${P}/runs/\` | each counted run's files, \`<tag>/\`, and the processor-time and probe directories |`, `| \`${P}/runs/\` | each counted run's files as one JSON file, \`<tag>.json\`, and the processor-time and probe directories' likewise |\n| \`${P}/source/\` | every source the spike ran: \`go\`, \`src/\` and \`steps/\` |`],
  ['Each counted run\'s directory holds:\n\n- `result.json`;\n- the supervisor\'s `sup.jsonl` and the fresh process\'s `fresh.jsonl`;\n- L0\'s `events.jsonl` and `tracked.jsonl`;\n- the route\'s `route-state.txt` and `route-out.txt`;\n- the self-records `fixture.jsonl` and `control.jsonl`.', "Each run's JSON file holds its directory's files by name:\n\n- result.json;\n- the supervisor's sup.jsonl and the fresh process's fresh.jsonl;\n- L0's events.jsonl and tracked.jsonl;\n- the route's route-state.txt and route-out.txt;\n- the self-records fixture.jsonl and control.jsonl."],
  ['(`steps/publish.mjs`)', `(\`${P}/source/steps/publish.mjs\`)`],
  ['`ptool` was built from `src/ptool.c`, `src/ptool.h` and `src/route.c`.', `\`ptool\` was built from \`${P}/source/src/ptool.c\`, \`${P}/source/src/ptool.h\` and \`${P}/source/src/route.c\`.`],
  ['**The fixture.** `src/fixture.pl`', `**The fixture.** \`${P}/source/src/fixture.pl\``],
  ['**The control.** `src/control.pl`', `**The control.** \`${P}/source/src/control.pl\``],
  ["**The run.** `src/drive.mjs`'s", `**The run.** \`${P}/source/src/drive.mjs\`'s`],
  ['(`ptool alive`, `src/ptool.c`)', `(\`ptool alive\`, \`${P}/source/src/ptool.c\`)`],
  ['never signalled (`src/route.c`, lines 73–81).', `never signalled (\`${P}/source/src/route.c\`, lines 73–81).`],
  ['(`src/fresh.mjs`)', `(\`${P}/source/src/fresh.mjs\`)`],
  ['`src/route.c` lines 88–98, 117–118, 139', `\`${P}/source/src/route.c\` lines 88–98, 117–118, 139`],
  ['(`src/ptool.c`, `read_info`), compared at the act (`src/route.c` line 75)', `(\`${P}/source/src/ptool.c\`, \`read_info\`), compared at the act (route.c line 75)`],
  ['`src/route.c` lines 141–155', 'route.c lines 141–155'],
  ['`src/route.c` lines 57–71, 112–115 | the same microsecond start |\n| `coal`', 'route.c lines 57–71, 112–115 | the same microsecond start |\n| `coal`'],
  ['`src/route.c` lines 57–71, 112–115 | the same microsecond start |\n| `job`', 'route.c lines 57–71, 112–115 | the same microsecond start |\n| `job`'],
  ['`src/jobact.mjs` lines 8–15', `\`${P}/source/src/jobact.mjs\` lines 8–15`],
  ['(`src/drive.mjs`, `src/joblaunch.mjs`)', `(drive.mjs, and \`${P}/source/src/joblaunch.mjs\`)`],
  ["`calls.md` holds every counted run's", `\`${P}/calls.txt\` holds every counted run's`],
  ['The first, from\n`runs/fx1501M1n001/sup.jsonl`:', `The first, from the sup.jsonl in\n\`${P}/runs/fx1501M1n001.json\`:`],
  ['which is `realpathSync.native` of the workspace', 'which is realpathSync.native of the workspace'],
  ['which is `realpathSync.native` of the scratch directory', 'which is realpathSync.native of the scratch directory'],
  ['The supervisor (`src/sup.mjs`)', `The supervisor (\`${P}/source/src/sup.mjs\`)`],
  ["`calls.md` also quotes", `\`${P}/calls.txt\` also quotes`],
  ['(`run.mjs` line 451)', '(`src/execution/run.mjs` line 451)'],
  ['every process `tracked.jsonl` holds', 'every process the run\'s tracked.jsonl holds'],
  ['The first, from `runs/fx1501M2n001/fresh.jsonl`:', `The first, from the fresh.jsonl in \`${P}/runs/fx1501M2n001.json\`:`],
  ['public interfaces only (`sys/event.h`, `libproc.h`)', 'public interfaces only (the SDK\'s sys/event.h and libproc.h)'],
  ["The SDK's `sys/event.h` says", "The SDK's sys/event.h says"],
  ["not in the public SDK's `sys/proc_info.h`", "not in the public SDK's sys/proc_info.h"],
  ['These figures are from `runs.md`, which step s114 (`steps/tables.mjs`)', `These figures are from \`${P}/runs.txt\`, which step s114 (\`${P}/source/steps/tables.mjs\`)`],
  ['("alive before" in `runs.md`)', '("alive before" in runs.txt)'],
  ['(`src/route.c`, `poll_gone`)', '(route.c, `poll_gone`)'],
  ['`runs.md` and\n`runs/<tag>/result.json` give', `runs.txt and each\nrun's result.json, in \`${P}/runs/\`, give`],
  ["`runs.md`'s last column gives", "runs.txt's last column gives"],
  ['`steps/cpu.mjs` for the in-process routes, and\n`steps/cpu-job.mjs` for the launchd ones.', `\`${P}/source/steps/cpu.mjs\` for the in-process routes, and\n\`${P}/source/steps/cpu-job.mjs\` for the launchd ones.`],
  ['in place of `child_process.spawn`;', "in place of Node's child_process spawn;"],
  ['`results.jsonl` gives\neach run\'s reason in full.', `\`${P}/results.txt\` gives\neach run's reason in full.`],
  ['This was a defect in `src/route.c`,', 'This was a defect in route.c,'],
  ['failed: `src/drive.mjs` read the', 'failed: drive.mjs read the'],
  ['(`src/mask.mjs`).', `(\`${P}/source/src/mask.mjs\`).`],
  ['a `python3` editing `src/ptool.c`,', 'a `python3` editing ptool.c,'],
  ['From then on `steps/series.mjs` stops', `From then on \`${P}/source/steps/series.mjs\` stops`],
  ['The step ended, as `steps/series.mjs` does.', 'The step ended, as series.mjs does.'],
  ['| `src/package-commit.json` in this worktree |', '| the package-commit record under this worktree\'s src/ |'],
  [`\`${P}/process-record.jsonl\` holds every entry.`, `\`${P}/process-record.txt\` holds every entry.`],
  [`\`${P}/leftover-check.md\` gives`, `\`${P}/leftover-check.txt\` gives`],
];
let missing = 0;
for (const [a, b] of pairs) { if (!t.includes(a)) { missing++; log('NOT FOUND:', a.slice(0, 80)); continue; } t = t.split(a).join(b); }
writeFileSync(file, t);
log(`replacements: ${pairs.length}, not found: ${missing}`);
