<!-- ABOUTME: Preserve eight real process deadlines while sharing their wall time. -->

# Independent native deadline observations

Use one selection with the command below. The former titles label failures.
The sole top-level test owns the real processes for the suite guard.
Each helper constructs its own scratch and signal state and registers its
cleanup on the test. The earlier-answer controls run first with their own
command state and no process-global clock change. The eight calls then start
independently. Each failure is caught at its own boundary before joining.
The test uses the shorter existing 20-second guard throughout.

```sh
npm run test:host -- '--test-name-pattern=^live and recorded processes retain their own kill bounds and read cutoffs$' test/never-stop.test.mjs
```

## Evidence map

The host proves the actual PID is still alive or resumed, native output
is cut, or real elapsed time reaches the kill bound. A scripted clock
cannot prove those observations. Each launch needs its own target because
the prior signal and read history determines the result. No execution
can both receive and refuse a signal, have and lack a completed state
answer, or take the live and recovery paths. Only the waiting overlaps.

The deterministic counterparts in test/never-stop-containment.test.mjs
are identified by their title fragments below. R-STATE-19 covers the
unended observations. R-STATE-10 also applies to the recorded paths.

| Former selection and failure label | Defect caught | Counterpart |
|---|---|---|
| given a member the kill does not end, the call settles once KILL_BOUND has passed since its first kill, and records it as a process it could not end, alive at the bound | A live call settles before its first group kill has aged through the bound or loses its surviving member | Group cleanup distinguishes permission refusals |
| given a recorded group with a member the kill does not end, a start settles once KILL_BOUND has passed since its first kill, and records it as a process it could not end, alive at the bound | Restart loses the recorded group survivor or measures from the wrong kill | Group cleanup distinguishes permission refusals |
| a cut name read while describing a refused directory process does not supply its name | A refused directory target receives a name from incomplete output | call discards partial name output |
| a cut name read while describing a killed unnamed directory process does not supply its name | A killed unnamed target gains a name during fallback | call discards a cut name |
| after an answered directory kill wait, a cut state read at its deadline keeps the earlier live answer | A cut state read erases an earlier completed live answer | Directory cleanup distinguishes answered waits |
| without an answered directory kill wait, a timed-out state read records that the process could not be shown ended | An unanswered state read invents a completed observation | Directory cleanup distinguishes answered waits |
| given a dispatch's directory holding a process the kill does not end, the call's census settles once KILL_BOUND has passed since its kill, records it as a process it could not end, alive at the bound, and leaves it running | A live directory census exits early or strands a stopped survivor | Directory cleanup resumes live members |
| given a recorded dispatch's directory holding a process the kill does not end, a start's sweep settles once KILL_BOUND has passed, records it as a process it could not end, alive at the bound, and leaves it running | A recorded directory sweep loses the surviving target at its own bound | Directory cleanup resumes live members |

## Measurements

Mini, Node 26.13.0, npm 11.20.0. The control at 6084f835 has tree
45e2f2ca. Candidate 9677b8ca changes the file and generated matrix.
Python monotonic elapsed and RUSAGE_CHILDREN user and system seconds
cover npm and descendants including startup. Queue starts before slot
acquisition and is excluded. Each pair ran control then candidate,
with no local Actions worker sampled during a command. The control
selects the exact eight titles above as an anchored alternation in
the same command. Each pass inventory matched exactly with no skips,
failures, cancellations or retries.

| Pair | Version | Elapsed | User | System | Queue |
|---|---|---:|---:|---:|---:|
| 1 | 45e2f2ca | 88.436429 | 4.012275 | 4.960455 | 0.100521 |
| 1 | 9677b8ca | 16.198601 | 2.635192 | 2.966736 | 582.140223 |
| 2 | 45e2f2ca | 88.509398 | 4.279564 | 5.494670 | 0.092981 |
| 2 | 9677b8ca | 16.050396 | 2.653048 | 3.084000 | 0.092191 |
| 3 | 45e2f2ca | 88.067839 | 4.296666 | 5.542296 | 0.092551 |
| 3 | 9677b8ca | 16.162167 | 2.688982 | 3.095115 | 0.091758 |

Median elapsed fell from 88.436 to 16.162 seconds. Median user plus
system fell from 9.774 to 5.737 seconds. A preliminary grouped check
passed in 16.731 seconds using 6.069 CPU seconds outside those pairs.

One complete `npm run test:host -- test/never-stop.test.mjs` on each
tree passed in 507.978 and 437.997 seconds, using 208.584 and 205.291
CPU seconds respectively. These single file runs are outside the paired
series. Node reported 505 and 498 passes, no skips or cancellations.
Comparing title multisets left 497 unchanged, exactly the eight above
only at base and the combined selection only at head. The generated
matrix and matrix:check passed. No whole-tier estimate follows from
the file comparison.

## Failure independence at 58315b132faa810114b419e1372478026d7d1c85

Two private mutation receipts selected only the combined title.
For each, the tool found one anchor, read back the change, checked
the diff and restored the clean checkout. Each phase reported one
named test. Use Bash at this commit to reproduce the two replacements.

```bash
set -e
file=test/never-stop.test.mjs
title='^live and recorded processes retain their own kill bounds and read cutoffs$'
receipt() {
  npm run --silent mutation:receipt -- --source "$1" --anchor "$2" --count 1 \
    --replacement "$3" --test "$file" --test-name-pattern "$title"
}
span=$(sed -n '/^async function liveGroup(t)/,/^async function recordedGroup(t)/p' "$file")
start=$(printf '%s\n' "$span" | sed -n '/^  assert.equal(alive(one), true,/,$p')
end=$(sed -n '/^async function recordedGroup(t)/,/^  assert.equal(alive(started.member), true,/p' "$file" | tail -n +2)
anchor=$(printf '%s\n%s' "$start" "$end")
replacement=$(printf '%s' "$anchor" | sed 's/alive(one), true/alive(one), false/;s/alive(started.member), true/alive(started.member), false/')
receipt "$file" "$anchor" "$replacement"
receipt test/process-fixtures.mjs "'rigger-process-'" "'rigger-process-private-'"
```

The first receipt was killed, exits 0, 1, 0. It changed the expected
liveness in both group checks. The same failing result reported the
first two labels in the table, each followed by the original assertion
message and `true !== false`. The live call and restart both observed
their own surviving member. The aggregate reported both assertions
without a hook error. The scratch teardown in test/process-fixtures.mjs
checks the fixture's own process list until empty and fails on survivors.
The runner reported no process left in the Service group.

The second survived, exits 0, 0, 0. Changing the temporary basename
varies the actual directories, PID record paths and command arguments
the observations read. The paths in the actual records still have to
match the fixture and each scenario keeps its own state.

## Resilience layer and readiness

The combined host test belongs to the D45 resilience layer. Each case
exercises a real deadline or process failure. The original combined
selection could lose multiple failures when one command settled without
ever starting its held read. In the architect's single-member cleanup
fault on aa604318, the reporter showed only `test timed out after 20000ms`.
The three held reads now require the fixture's printed marker on settlement.
The marker is written after printing and persists until cleanup. Waiting
longer would conceal a command that finished without the expected read.
The 20-second guard is unchanged. The unused 60-second binding and its
import and export have been removed.

## Uninterrupted comparison

The earlier series acquired the slot separately per command. It is
excluded from this decision. The same Mini, versions, selections and
accounting above apply to the following comparison of 6084f835 and
tree 07383210. One suite-slot admission covers all six commands,
including gaps. Queue is outside elapsed. One-second process samples
check for local Actions and concurrent suite reapers.

~~~text
queued 2215-07383210-1798643202420271000 1798643202.420274
acquired 1798644042.268181 queue 839.8479070663452
2215-07383210-1798643202420271000-1-base-host 45e2f2ca62fbda22cac9e301d3928fe826e97407 88.178446458 4.049028 5.097642 queue 0 overlap 0
2215-07383210-1798643202420271000-1-head-host 0738321018cea689311e6eac0c672d19212eacd6 15.840601625 2.490984 2.826463 queue 0 overlap 0
2215-07383210-1798643202420271000-2-base-host 45e2f2ca62fbda22cac9e301d3928fe826e97407 88.012117375 4.023062 4.865744 queue 0 overlap 0
2215-07383210-1798643202420271000-2-head-host 0738321018cea689311e6eac0c672d19212eacd6 15.964040333000002 2.497397 2.759664 queue 0 overlap 0
2215-07383210-1798643202420271000-3-base-host 45e2f2ca62fbda22cac9e301d3928fe826e97407 87.759091 3.932817 4.744161 queue 0 overlap 0
2215-07383210-1798643202420271000-3-head-host 0738321018cea689311e6eac0c672d19212eacd6 15.827482709 2.504692 2.7948209999999998 queue 0 overlap 0
~~~

The retained admission had 296 samples and no overlap. Every control passed eight titles and every candidate passed one. No failures, cancellations, skips or todos.
Median elapsed fell from 88.012117 to 15.840602 seconds.
Median user plus system fell from 8.888806 to 5.299513 seconds.

## Verification of the reporting repair

On the tree committed as 71d78054 (6b45188b), `npm run matrix:check`
and `npm test` passed before commit. Node reported 11,626 passes, one
existing skip, two todos and no failures or cancellations. The commit
hook also passed 129 controls. With the changes staged, preflight
reported a dirty checkout. On clean 71d78054, `npm run preflight -- 2215`
passed, and `npm run test:host -- test/never-stop.test.mjs` passed 498
with no failures, skips, todos or cancellations.

Repeat both receipts above at 71d78054. The two inverted liveness
assertions failed together under their own titles and the path change
survived again. With the same Bash function, also run

```bash
receipt src/substrate/process.mjs 'if (left.length === 0) return [];' 'if (left.length <= 1) return [];'
```

This fault made a singleton look reaped. The original, replacement
and restoration exited 0, 1 and 0 with one selection each. The report
included `the command settled without the cut read printing` and all
five titles for the killed unnamed target, answered and unanswered
waits and live and recorded directory cases. The outer test did not
time out. All three receipts restored a clean tree.


## Command-local cutoff clock

At a4e3f48f a private rename broke both deadline premises. Reproduce
with the six replacements of `reading(` by `readProcessTable(` in
`src/substrate/process.mjs`. On that revision both checks reported
a missing cut. The class search below finds the one helper and both
callers at the judged revision.

```sh
git grep -nF -e 'at reading (' -e 'cutAsyncReading(' a4e3f48f -- test
```

Each caller now supplies the real host with its own clock. After the
marked state read has failed or returned a live row and the real retry
pause finishes, that clock advances past the read deadline. No function
name or stack frame participates. The assertions still require the real
signal, earlier answer or failure, no later process-table read and the
specific unread or live reason.

### Timing the final executable code

Mini, Node 26.13.0 and npm 11.20.0 as above. The following log lists
all attempts including any excluded for overlapping work. Only the
last uninterrupted admission enters the three-pair medians. One
queue wait per admission precedes all commands. Times after the tree
are elapsed, user and system seconds. The two median triples contain
selected elapsed, the same elapsed again and user plus system CPU.
Each retained base passed all eight and each candidate the one
selection without skips, cancellations, failures or todos.

~~~text
queued 2215-97c8dfd5-1798652289914769000 1798652289.9147708
acquired 1798652811.077396 queue 521.1626250743866
2215-97c8dfd5-1798652289914769000-1-base-host 45e2f2ca62fbda22cac9e301d3928fe826e97407 88.55977058299999 4.180235 5.146133 queue 0 overlap 54
excluded series due to overlap
queued 2215-97c8dfd5-1798655880251936000 1798655880.2519429
acquired 1798655880.3635452 queue 0.1116023063659668
2215-97c8dfd5-1798655880251936000-1-base-host 45e2f2ca62fbda22cac9e301d3928fe826e97407 88.001022916 3.956241 4.998765 queue 0 overlap 0
2215-97c8dfd5-1798655880251936000-1-head-host 97c8dfd54a162ccb0fbc3e884a1a76d45f06a693 15.86572775 2.460489 2.713284 queue 0 overlap 0
2215-97c8dfd5-1798655880251936000-2-base-host 45e2f2ca62fbda22cac9e301d3928fe826e97407 87.76678420900001 4.13622 5.241035 queue 0 overlap 0
2215-97c8dfd5-1798655880251936000-2-head-host 97c8dfd54a162ccb0fbc3e884a1a76d45f06a693 15.741520666 2.538696 2.92057 queue 0 overlap 0
2215-97c8dfd5-1798655880251936000-3-base-host 45e2f2ca62fbda22cac9e301d3928fe826e97407 87.778847833 4.08314 5.107751 queue 0 overlap 0
2215-97c8dfd5-1798655880251936000-3-head-host 97c8dfd54a162ccb0fbc3e884a1a76d45f06a693 15.848875999999999 2.602649 3.034321 queue 0 overlap 0
host, combined, CPU medians [87.778847833, 87.778847833, 9.190891] [15.848875999999999, 15.848875999999999, 5.4592659999999995]
~~~

For D45 rule 3.5 I measured the complete file with
`npm run test:host -- test/never-stop.test.mjs` on this same Mini,
including npm startup. Tree 97c8dfd5 contains the final clock repair.
Only the unused guard comment and journal differ from the measured
tree. The three observations below are single runs, outside the
selected medians. The first two shared a slot with a 0.128422 second
queue. The final run shared the last selected admission above.

| Revision | Elapsed seconds | User | System | Passes |
|---|---:|---:|---:|---:|
| 6084f835 merge base | 487.378192 | 117.440149 | 86.952682 | 505 |
| a4e3f48f reporting repair | 417.189173 | 115.872631 | 83.358430 | 498 |
| 97c8dfd5 clock repair | 424.335495 | 116.423475 | 83.987400 | 498 |

No failures, cancellations, skips or todos. The title multisets matched
the earlier base and grouped inventories respectively.

### Clock challenges at 18c22540d7039851f7ff223f6b6264f46c37d5ef

On the tree committed as 18c22540, `npm run matrix:check` and
`npm test` passed (11,626 passes, one existing skip, two todos,
no failures or cancellations). The hook passed 129 controls. Clean
`npm run preflight -- 2215` passed. The two-title inversion and
singleton faults above were killed again and the basename variation
survived. All three restored cleanly.

Run the following at this revision to select both callers. Each
receipt checked the expected count, diff, written source and clean
restoration. Each original and restored run passed both tests.

```bash
pattern='^(live and recorded processes retain their own kill bounds and read cutoffs|without a live post-kill answer, an async state read cut before start records the unread reason)$'
clock_receipt() {
  npm run --silent mutation:receipt -- --source src/substrate/process.mjs \
    --anchor "$1" --count "$2" --replacement "$3" \
    --test test/never-stop.test.mjs --test-name-pattern "$pattern"
}
clock_receipt 'reading(' 6 'readProcessTable('
limit='if (remaining <= 0) return reject(late(timeout));'
clock_receipt "$limit" 1 "if (remaining < -1000) remaining = timeout; else $limit"
```

The rename survived with both titles passing. Giving a retry more than
one second overdue a fresh budget failed both by assertion. The answered
case reported `a read ran after LATE` and the failed-read case reported
`a state read started after LATE`. Both saw `true !== false`.

Two exploratory replacements at that same anchor are excluded from
the kill count. Giving every expired read a fresh budget cancelled
the grouped test at its guard, so the receipt returned no verdict.
Using the second command with -10000 instead of -1000 survived.
The clock jumps 20 seconds over a budget that includes the 10-second
kill bound and the 300 ms read allowance, so a threshold of ten
seconds overdue does not reliably exercise this fault.
