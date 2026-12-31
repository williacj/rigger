ABOUTME: Requirement R-SCHED-98 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-98 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold, and names that the program and the target share a tree. That fault is the one `R-SCHED-97` names, and where both rows hold the line names it once. The program's path here is its real path, every symbolic link resolved. The target's path is its path resolved as far as it exists, with the rest carried across unresolved. Its cases are in `### R-SCHED-98 — A target inside the installed package that holds the unit's program`: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-104 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-105 | — its program lies inside an installed Rigger package. That package is the nearest directory above the program whose last three path segments are `node_modules`, `@williacj` and `rigger`, where two things hold. Its `package.json` parses to an object whose `name` is exactly the string `"@williacj/rigger"`, and no segment of its path is `_npx`; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-106 | — the target is that package's root, or lies beneath it. | the engine | the test suite | D39, R-SAFE-5 |

### R-SCHED-98 — A target inside the installed package that holds the unit's program

Each row has `rigger.service` loaded and its program read; `R-SCHED-81`, `R-SCHED-83`, `R-SCHED-84` and `R-SCHED-93` govern a line where either is not so. The program's path is its real path, every symbolic link resolved. A target whose path cannot be resolved whole adds no fault of its own: each row reads its path resolved as far as it exists, with the rest carried across unresolved.

"The candidate" is the nearest directory above the program's real path whose last three path segments are `node_modules`, `@williacj` and `rigger`. Only the candidate decides; a farther directory with those segments is never consulted. A cell reading "any" does not change the outcome, and "—" is not reached. Each outcome says which of `R-SCHED-98`, `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110` name a fault, and where `R-SCHED-97` names the same shared-tree fault. Elsewhere `R-SCHED-97` holds as its own row gives. A fault another row names is named beside these (`R-SCHED-130`).

| The program's real path | The candidate's `package.json` | A segment of the candidate's path is `_npx` | The target, against the candidate | The program, against the target | Outcome |
|---|---|---|---|---|---|
| cannot be resolved | — | — | — | any | in: `R-SCHED-99`'s fault holds, and the line fails, naming the program as the unit gives it and why its real path could not be resolved |
| resolves | there is no candidate | — | — | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | cannot be read or parsed | any | any | any | in: `R-SCHED-109`'s fault holds, and the line fails, naming why |
| resolves | parses to `null` | any | any | any | in: `R-SCHED-110`'s fault holds, and the line fails, naming why the package's name could not be read |
| resolves | parses to an array, a string, a number or a boolean | any | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object with no `name`, or with a `name` that is not a string | any | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object whose `name` is a string other than exactly `"@williacj/rigger"`, one differing only in case included | any | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | yes | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | is its root | inside it, as it always is here | in: `R-SCHED-98`'s fault holds, and the line fails. `R-SCHED-97`'s holds too, and the line names the one fault once |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | lies strictly beneath its root | not inside it | in: `R-SCHED-98`'s fault holds, and the line fails |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | lies strictly beneath its root | inside it | in: `R-SCHED-98`'s fault holds, and the line fails. `R-SCHED-97`'s holds too, and the line names the one fault once |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | strictly contains its root | inside it, as it always is here | in: `R-SCHED-98` names no fault; `R-SCHED-97`'s holds, and the line fails |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | is not its root, and neither lies beneath it nor contains it | not inside it, as it never is here | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault, and nor does `R-SCHED-97` |

Instances of the rows, which add no condition:

- A project's `<project>/node_modules/@williacj/rigger`, a global install's `<prefix>/lib/node_modules/@williacj/rigger` and pnpm's `node_modules/.pnpm/<entry>/node_modules/@williacj/rigger` are each a candidate.
- A program reached through a link such as `<prefix>/bin/rigger`, and a target reached through a link, take the rows for their real paths.
- A program in a git checkout, or an interpreter such as `node` whatever script its arguments name, has no candidate where no directory above it has those last three path segments.
- An npx cache puts `_npx` in the candidate's path.
