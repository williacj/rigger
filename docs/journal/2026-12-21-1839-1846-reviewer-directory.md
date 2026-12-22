ABOUTME: Why #1846 shares one fresh reviewer directory and which observations it retains.

One real make supplies the read-only observations in the fresh reviewer scenario.
Only the local branch snapshot precedes it. The stale origin and replacement histories
still have their own setups.

The unclaimed cases in test/judge-directory.test.mjs at 0ed55fbe map as follows.

| Original line | Fresh reviewer subtest |
| --- | --- |
| 63 | Real reviewer directory path |
| 85 | Detached head worktree and supplied commit |
| 93 | Unchanged local branches |
| 395 | Single workspace.made event with role, path and both commits |
| 461 | Scratch path and absent base, plus a separate main path result |
| 517 | Source repository |

local-trials.py measured npm test -- test/judge-directory.test.mjs with account-cpu.py
after slot acquisition. Times in seconds pair elapsed with child user plus system CPU.
The staged tree predates only the final journal update.

| Tree | Trial 1 | Trial 2 | Trial 3 |
| --- | --- | --- | --- |
| f941dcf7aa8df09145196acd61d0452e85a30528 | 67.769834 / 53.418843 | 66.683591 / 53.128031 | 66.210325 / 51.780781 |
| e7691c66199bc7ce335d302cc57bd9c18485db5d | 63.540231 / 50.305481 | 64.830145 / 50.998649 | 64.089781 / 51.198910 |

Discarded the initial baseline attempt (135.926055 / 102.025042) for 126 overlapping
samples. Each retained run passed with zero overlap. Median child CPU fell from
53.128031 to 50.998649, meeting the retention criterion. Median elapsed fell from
66.683591 to 64.089781.

Preflight flagged the replacement title at 060e6c8a for the existing make's real timers.
The original directory test keeps its title, world, make and real path assertion.
Only existing observations moved into it. No new timer or process call was added.
Excluded the superseded title's three runs on 43202ded22728de687185a85a878cbaeeac87cff
(66.926280 / 51.927925, 66.762071 / 52.148180, 67.887287 / 52.207515).
