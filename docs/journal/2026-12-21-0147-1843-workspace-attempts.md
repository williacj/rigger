ABOUTME: Card #1843 shares each workspace attempt between independent observations.

## What each attempt checks

The line numbers below identify tests in `test/workspace.test.mjs` at
`0ed55fbee0a93aa6b4774e8f1501150d3f798f7b`. Each row keeps the first title and
the same declarations. Each starts fresh because the handoff, obstacle or action
differs. Named subtests let a failed refusal leave the preservation checks runnable.

| Original lines | Distinct setup and surviving checks, in original order |
| --- | --- |
| 920 / 926 | Hand Git's owner-work tree itself to L1 at rigger-42. Check refusal, then files, registration list and exact uncommitted text. |
| 943 / 949 | Hand L1 the below directory of rigger-42 on its own branch. Check refusal, then files, registration list and exact uncommitted text. |
| 975 / 981 / 990 | Hand L1 the main tree with owner-7 at rigger-7. Check refusal, then files, owner ref, registrations, mode and literal text, then the read-only mode independently. |
| 1009 / 1015 | Detached rigger-42. Check refusal, then HEAD, its symbolic resolution and files. |
| 1033 / 1039 | Link rigger-42 to card 43. Check refusal, then card 43's branch and literal uncommitted text. |
| 1093 / 1099 | Separate clone at rigger-7. Check refusal, then both files, mode and porcelain status. |
| 1130 / 1136 | Missing directory with a personal lock on rigger-44. These unclaimed checks require the prior lock reason, default error code, path and reason, then the identical listing record. |
| 1347 / 1353 / 1362 | Nested owner at rigger-42/owner. Check refusal, then owner files, registration list and literal text, then the read-only mode and all workspace modes. |
| 1403 / 1410 | Replace rigger-42 containing a link to an external owner. Check replacement branch and link removal, then the previously unclaimed owner branch, literal text and real-path registration. |

The refusal rows through 1099 and the nested owner use `refusedNaming` with
`WORKSPACE_REFUSED`, the workspace path and both requirement message checks.
All snapshots precede the shared attempt.

## Measurements

On 2026-12-21, an isolated Node probe ran the file's own `world` once per side.
Git Trace2 start events for the clone showed email and name writes twice each
at base and once each with the two redundant calls removed. The two-write
assertion failed at base and passed after removal. On both sides real
`git config --local --get-all` returned one line per key, `fixture` for
`user.name` and `fixture@example.invalid` for `user.email`.

The coordinator's local-trials.py ran `npm test -- test/workspace.test.mjs`.
account-cpu.py measured monotonic elapsed and RUSAGE_CHILDREN user plus system
seconds inside the suite slot. measure.py sampled no concurrent CI runner in
the successful runs. The candidate is staged tree
`8ef5614dd82c903308b4d4e09e7bc5c055bc8a05` before adding this journal.

| Run | Base elapsed | Base CPU | Candidate elapsed | Candidate CPU |
| --- | ---: | ---: | ---: | ---: |
| 1 | 114.429820 | 87.415796 | 106.918044 | 81.842145 |
| 2 | 112.968725 | 86.944988 | 107.068495 | 82.075963 |
| 3 | 113.048842 | 86.995071 | 106.862520 | 82.120379 |
| Median | 113.048842 | 86.995071 | 106.918044 | 82.075963 |

Discarded tree `ddd20b0353722328c955cbea60f3ce13ca71212f` exited 1 before
running tests (0.633684 elapsed, 0.628222 CPU). Its nested owner snapshots
reused a variable name. The candidate distinguishes the mode snapshot.
