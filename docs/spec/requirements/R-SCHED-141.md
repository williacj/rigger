ABOUTME: Requirement R-SCHED-141 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-141 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold, and names that the unit's program lies in no installed Rigger package. The program's path here is its real path, every symbolic link resolved. The arguments the unit's `ExecStart` passes the program do not change whether this fault holds. Its cases are in `### R-SCHED-141 — A unit's program in no installed Rigger package`: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-123 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-124 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-125 | — the program's real path resolves; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-126 | — where a directory above that real path is the nearest one `R-SCHED-105` names, that directory's `package.json` is read and parses to a value other than `null`; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-127 | — the program lies inside no installed Rigger package, as `R-SCHED-105` defines one. | the engine | the test suite | D39, R-SAFE-5 |

### R-SCHED-141 — A unit's program in no installed Rigger package

The rows below are an ordered list. A program meets the first row whose condition it satisfies, and takes that row's outcome; no later row is read. The last row meets every program the rows above it leave, so every program meets exactly one row.

Each row has `rigger.service` loaded. `R-SCHED-84`, `R-SCHED-85` and `R-SCHED-93` govern the line where the unit is not loaded or no systemd user manager runs. They also govern it where the unit's load state is not known, or the platform is not Linux, and `R-SCHED-141` names no fault there.

"Holds" means `R-SCHED-141`'s fault holds, and the line fails. "Does not hold" means `R-SCHED-141` names no fault, and the line takes the outcome the other rows give it. The program is the loaded unit's program, and its path is its real path, every symbolic link resolved. The arguments the unit's `ExecStart` passes the program do not change which row it meets.

"The candidate" is the nearest directory above the program's real path whose last three path segments are `node_modules`, `@williacj` and `rigger`. Only the candidate decides; a farther directory with those segments is never consulted. Whether the candidate is an installed Rigger package is as `R-SCHED-105` defines it.

An example under a row is a program that satisfies no condition above that row. A like program that satisfies an earlier condition meets that earlier row.

| Order | Condition | Outcome | Examples |
|---|---|---|---|
| 1 | the unit's program cannot be read | in: does not hold; `R-SCHED-81` or `R-SCHED-83` governs the line | — |
| 2 | its real path cannot be resolved | in: does not hold; the line fails as `R-SCHED-99` gives | the `rigger` a `yarn dlx` run executed, its path read outside that run's process, in the layout #1700's report measured |
| 3 | there is a candidate, and its `package.json` cannot be read or parsed | in: does not hold; the line fails as `R-SCHED-109` gives | the same where the candidate's path has an `_npx` segment |
| 4 | there is a candidate, and its `package.json` parses to `null` | in: does not hold; the line fails as `R-SCHED-110` gives | the same where the candidate's path has an `_npx` segment |
| 5 | there is a candidate, and a segment of its path is `_npx` | in: holds | npm's one-off run cache; a checkout whose nearest candidate's path has an `_npx` segment, its `package.json` naming `"@williacj/rigger"`; a valid outer package behind an `_npx` candidate whose `package.json` parses to a value other than `null` |
| 6 | there is a candidate, and its `package.json` parses to anything but an object whose `name` is exactly the string `"@williacj/rigger"` | in: holds | an array, a string, a number or a boolean; an object with no `name`, or a `name` that is not a string; a `name` differing only in case |
| 7 | there is a candidate | in: does not hold | a project's `<project>/node_modules/@williacj/rigger`; a global install's `<prefix>/lib/node_modules/@williacj/rigger`; pnpm's `node_modules/.pnpm/<entry>/node_modules/@williacj/rigger`; `<prefix>/bin/rigger` linking into one of those. Also a git checkout cloned to `<dir>/node_modules/@williacj/rigger`, that candidate's path having no `_npx` segment. Also the `rigger` a `pnpm dlx` or `bunx` run executed, in the layouts #1700's report measured |
| 8 | every program the rows above leave: its real path resolves and there is no candidate | in: holds | a git checkout; a link `npm link` or `npm install <folder>` left, resolving into a checkout; a launcher or interpreter, such as `/usr/bin/env` in `ExecStart=/usr/bin/env rigger run`, or `node`; any other program, such as `/usr/bin/sleep`. Also a runner's own command, `pnpm`, `yarn` or `bunx`, and the shim a `pnpm dlx` run wrote, in the layouts #1700's report measured. Also the shim a `yarn dlx` run wrote, read during that run, as that report measured it |

The target changes no row's outcome. Beside the order, the line's faults combine as these two rules give:

- Where row 5, 6 or 8 holds and the program lies inside the target, the line fails and names `R-SCHED-97`'s fault and `R-SCHED-141`'s fault, each once.
- Where row 5, 6 or 8 holds and the program does not lie inside the target, `R-SCHED-97` names no fault, wherever the target lies.

Row 7's outcome rests on the candidate's path and `package.json` alone, and `_npx` is the only cache segment the rows name. Each layout #1700's report measured meets the first row whose condition it satisfies, as every program does. That report is `docs/spikes/one-off-runner-layouts.md`. Whether a one-off runner's cache that report did not measure needs an outcome other than the one the rows give it is out of scope here. Such caches include those of another runner, of another major version of a measured runner, of a measured runner configured to another path, and of any runner on a host other than WSL2. Rows 5 and 8 still decide npm's one-off run cache and a git checkout.
