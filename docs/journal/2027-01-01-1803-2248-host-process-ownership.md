ABOUTME: Isolate host test process evidence across interleaved bodies and hooks.

## Ownership

A shared count could let an empty test pass beside a test starting a real child.
An exception thrown by the common hook could also fail both. The runner now
binds each body and its hooks to the Node test context inside its async scope,
tracks launches by identity and fails only the owning test. A child propagates
evidence to its parent at the child's check. A callback after that check cannot
pass new evidence up. The count still observes calls at the same boundary.

The fault search was
`git grep -nE 'registerHostHooks|started no process|starts [+=]' -- test/suite-guard.cjs`.
One host hook registration covers all seven routes. All prior titles, assertions,
files and claims map to themselves. The added suite-tiers diagnostic checks
real runner wiring under D29 rule 11. Neither engine placement (R-SAFE-5)
nor repeated environment failures on a card (R-FAIL-8) governs this wiring.
It claims no product requirement.

## Discrimination

At 40ef0c04 the new case under
`npm run test:host -- '--test-name-pattern=^a concurrent host test' test/suite-tiers.test.mjs`
observed both peers finish but the inner command returned 0 instead of 1.
The first change corrected that result. The initial full comparison on
a6654342 took 2970.972 elapsed and 1876.956 CPU seconds for the control.
Tree e18cdacc took 2968.496 and 1882.898 and failed 20 parents whose
children performed the launches. B0 exit C4 F2z also skipped for missing
the forcing condition. The series stopped. With the owner's nested-work
clarification the extended diagnostic first failed with
`nested parent started no process`. After propagation, it passed together
with the serial process checks and awaiting exemption.

Private probes ran with
`npm run test:host -- --test-reporter=spec <probe.test.mjs>`
and the equivalent tap command. Results below matched between reporters.
Leaf comparisons excluded group headings.

- Mixed controls reported 24 passes, 11 failures, one skip and zero cancellations.
  Both active identities and finish orders, including a launch before the empty
  peer entered, failed only the empty peer. Two empty bodies both failed despite
  setup. The delayed callback did not save the empty peer. Identical titles in
  distinct suites passed and failed respectively. An original assertion survived
  while its active peer passed.
- Both-start controls reported 27 passes, one skip and zero cancellations.
  Per-case setup counted. Direct and awaited spawn, spawnSync, exec, execSync,
  execFile, execFileSync and fork passed. Filtering to `^awaited spawn$`
  reported just that pass.
- Nested controls reported four passes, seven failures including parent
  summaries, one skip and no cancellation. A grandchild launch satisfied
  both ancestors. The five missing-process messages named empty leaf,
  empty sibling, delayed leaf, no launch parent and skipped branch parent.
  A parent launch could not excuse its child. A late callback did not
  rescue the parent after its child finished.

## Whole-host comparison

On the arm64 Mini with Node 26.13.0 and npm 11.20.0 the control was c9408fe7
(tree 06c77eb6) and the staged candidate dad743853386f3527fe270501125c32d96492750.
Only this journal was added after measurement. Each slot ran a complete
`npm run test:host`. Python monotonic time and RUSAGE_CHILDREN include setup
and teardown. CPU sums user and system seconds. RSS is the child high-water
mark in bytes, not aggregate memory. The last column counts process samples
showing other suite or Actions work. A nonzero count excludes the pair.

| Pair attempt | Side | Queue s | Elapsed s | CPU s | RSS | Overlap |
|---|---|---:|---:|---:|---:|---:|
| 0-0 | base | 0.115 | 2822.276 | 1732.507 | 4211146752 | 0 |
| 0-0 | guard | 0.116 | 2826.500 | 1732.454 | 4378165248 | 0 |
| 1-0 | base | 0.115 | 2842.740 | 1734.216 | 3987570688 | 0 |
| 1-0 | guard | 0.117 | 2842.645 | 1737.829 | 4113760256 | 0 |
| 2-1 | base | 0.115 | 2803.035 | 1735.197 | 4412473344 | 0 |
| 2-1 | guard | 0.114 | 2726.392 | 1756.161 | 4543299584 | 721 |
| 2-2 | base | 0.121 | 2773.533 | 1720.122 | 4096409600 | 0 |
| 2-2 | guard | 0.115 | 2789.597 | 1726.169 | 4480516096 | 1 |
| 2-3 | base | 0.115 | 2738.669 | 1728.159 | 4416143360 | 0 |
| 2-3 | guard | 0.115 | 2686.319 | 1715.522 | 4142120960 | 0 |

Control 2-0 queued 0.115 seconds and reached the 3600-second slot limit
during judge-leftovers (#2254). The file passed 61 checks alone. The full
deterministic rerun passed 12240 with one skip and two TODO. The unchanged
host control passed again. Pairs 2-1 and 2-2 were excluded for overlap.

Pairs 0-0, 1-0 and 2-3 matched existing title multiplicities and outcomes.
The controls passed 3179 and the candidates 3180 with the new diagnostic.
Each skipped 123 with no failure or cancellation. Median CPU went from
1732.507 to 1732.454 seconds and median elapsed from 2822.276 to 2826.500.
This meets the CPU condition by a narrow margin. No speedup is claimed.

## Ancestor evidence across a suite

Both first-round judges found that Node does not run a test's afterEach for
an intervening describe suite. The added live suite leaf passed on the first
implementation while its enclosing test failed with
`suite parent started no process`. The same diagnostic now checks the direct
parent and the parent separated by a suite. At the child's boundary the
guard marks each ancestor, leaving siblings and later callbacks out.
The four focused suite-tiers checks passed under spec and TAP. Repeating
the private interleavings returned the same six sets of counts above.

The three pairs above measure the first implementation. A separate correction
comparison at c9408fe7 and staged tree 3108372da7c93dda715c5c0aae46e64b7941c597
used the same Mini, command and units. The candidate includes the original
journal on 928604b6. Only journal evidence changes after measurement.
The first control overlapped another job for one sample. The first attempt
to launch the candidate stopped before acquiring a slot because the harness
expected the base commit instead of 928604b6. The second launch checked
both the actual commit and the staged tree.

| Attempt | Side | Queue s | Elapsed s | CPU s | RSS | Overlap |
|---|---|---:|---:|---:|---:|---:|
| 0-0 | base | 0.115 | 2689.083 | 1717.171 | 4481138688 | 1 |
| 0-1 | base | 0.113 | 2697.232 | 1718.666 | 4417126400 | 0 |
| 0-1 | guard | 0.114 | 2689.707 | 1714.655 | 4480892928 | 0 |

The eligible pair matched all 3302 prior results including 123 skips.
The guard passed the new diagnostic. Neither run failed or cancelled a test.
This pair is a correction check and supports no performance claim.
