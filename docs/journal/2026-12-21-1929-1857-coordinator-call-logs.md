ABOUTME: Preserve second-host call recording while avoiding repeated mkdir processes.

# Second-host call logs (#1857)

Each Git and npm stand-in started mkdir on every previously allocated call
number. A forwarding mkdir observed attempts on 1, 1, 2, 1, 2, 3 for four
sequential calls per tool. A shell directory check now skips those calls.
Only mkdir can win the reservation. Losing it to a competing caller leaves
its record intact and reserves the next number. The two new host diagnostics
exercise the shell and real directories. Neither observes a product rule.

The first npm diagnostic split its environment on a literal backslash and n.
After correcting that premise, both diagnostics failed on the base helper
with the sequence above. Ignoring a lost reservation dropped the competing
record for each tool. Restoring the helper passed both probes.

## Existing behaviour

For each existing title, including every unclaimed case, the successor is
the identical title in the same file. No existing test body changed.
The direct importers at ce4790f3 found by git grep are as follows.

| Test file | Retained observations |
| --- | --- |
| coordinator-launchers.test.mjs | Launcher arguments and checkout isolation, shell allow-list, mini command results, remote logs, worktree state and slot exclusion |
| coordinator-suite-slot.test.mjs | Slot admission and ownership |
| coordinator-sweep.test.mjs | Sweep effects on clones and branches |
| coordinator-sweep-decisions.test.mjs | Which candidates the sweep keeps |
| provider-contract.test.mjs | Provider command contracts |

Only the launchers use secondHost. Every scenario keeps its own world.

## Measurements

On this Mac on December 22 UTC, npm run test:host -- test/coordinator-launchers.test.mjs
ran three times per tree. Python child resource usage gives user plus
system CPU seconds. Monotonic elapsed seconds exclude suite-slot queue
time measured from queue to start. No timing retries or exclusions.

| Tree | Elapsed | CPU | Queue |
| --- | --- | --- | --- |
| ce4790f3 commit, tree 80faeb51 | 145.123, 143.884, 146.020 | 84.957, 84.645, 84.935 | 10, 30, 30 |
| staged df8b3d6365ccce1071037ffe7a8ec8e6438ed2b3 before journal | 142.045, 143.955, 145.764 | 84.231, 84.733, 85.514 | 131, 838, 247 |

All base runs passed 71 tests and all changed runs passed 73. All six
skipped the same installed gh version check. Median CPU fell from 84.935
to 84.733 seconds and median elapsed from 145.123 to 143.955. The ranges
overlap. These samples establish no reliable whole-suite saving.

The first commit hook cancelled the verb-facts escalation-write matrix
and its last judges / label case at the existing 60-second bound. The V220
trace from the same failure family as #1528 recorded starting load averages
40.38, 29.52 and 17.06 during overlapping CI. The clean ce4790f3 baseline
had 14.55, 11.48 and 8.32 and completed all eight cases. The coordinator
fixture is absent from that test. Keep its deadline and rerun the full hook.
