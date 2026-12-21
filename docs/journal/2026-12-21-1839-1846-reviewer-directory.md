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
The staged tree predates only this journal.

| Tree | Trial 1 | Trial 2 | Trial 3 |
| --- | --- | --- | --- |
| f941dcf7aa8df09145196acd61d0452e85a30528 | 67.769834 / 53.418843 | 66.683591 / 53.128031 | 66.210325 / 51.780781 |
| 43202ded22728de687185a85a878cbaeeac87cff | 66.926280 / 51.927925 | 66.762071 / 52.148180 | 67.887287 / 52.207515 |

Discarded the initial baseline attempt (135.926055 / 102.025042) for 126 overlapping
samples. Each retained run passed with zero overlap. Median child CPU fell from
53.128031 to 52.148180, meeting the retention criterion. Median elapsed rose from
66.683591 to 66.926280.
