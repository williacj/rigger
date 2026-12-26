ABOUTME: #2104 lets a later or repeated whole-table read settle a failed one, and records the receipts, host runs, kill timings and the Linux run's commands.

One failed read of the process table marked every running dispatch for
good, so a busy host's one slow read stopped the run. The card's four
parts change that. Route: by hand, branch `rigger-2104`, kind `change`.
The first base is b6c66d50, and the merge of `main` at e560b632 moved it
there; neither `src/substrate/` nor `src/execution/` differs between the
two. "The second merge" covers d35f8e46. 7596cf43 holds the code as it stands. 8875391d
holds the tests but one, which df727915 adds. Round
one judged f67b4d4e; "Round one" says what it found.

## How it is built

- **Parts A and C.** `tracking` keeps one mark for each dispatch,
  `readFailure`. A read that succeeds clears it while the command runs,
  as the child's exit code and signal say when the read succeeds. After
  the return it becomes `answered`, a sign only where the ending leaves
  another. L0 decides that from its own events. Where it has no other
  sign it hands the failure to L1 apart, as `answered`, and
  `settleGroup` keeps it only beside a sign that stands once L1 has
  joined those of the stop's sweep and of the entry itself.
- **Part B.** An ending whose last read failed waits on the next
  whole-table read to end. Reads run one at a time, so that one began
  after the ending did. One is taken for it alone only where none is
  queued. A queued periodic read with no dispatch left to serve reads
  nothing, so it does not count and is not made for the one waiting.
- **Exit.** The cleanup marks every call it will take before its first
  read, because that read also serves the calls it has not reached. A
  marked call settles nothing and makes no second read. Where L0 handed
  a failure over apart and Rigger exits before L1 has settled the
  dispatch, `onExit` keeps it as a sign.
- **Part D.** `process-table.sh` reads the name first and asks afterwards
  whether the process has gone.
- **The event stays.** `descendants.unread` is recorded as before.

## Two readings, which the architect accepted

- Where Rigger's exit begins after a last read at the time limit has
  succeeded, no sign is left. The command still ran, so part A settled
  the failure before the exit began.
- A whole-table read that exits 1 and prints nothing lists no process,
  though the table always holds `ps` itself. It settles nothing. It is
  not counted as a failed read either, so it adds no sign, as today.
  Counting it as one broke an existing exit-budget test outside the
  card's forced changes.

## When a group's kill begins

The card's case is three dispatches ending together while every read
hangs. On the injected clock, in milliseconds after the ending, three
runs each of the test's own steps gave the same figures:

| Commands | Base | Head |
|---|---|---|
| returned | 5001, 10015, 15029 | 10001, 15015, 20029 |
| stopped at the time limit | 5001, 10028, 15055 | 10001, 15028, 20055 |

Each is 5000 later. The test holds each to 5000 past its measured base.
A change to L0's pauses moves these figures, so it fails the test too.

A throwaway probe compared the base with the head's source before the
commit, over 11 patterns of read answers by time, 12 spacings of
endings, and with or without another running dispatch. It compared 583
kills. None began more than 5.02 s later at the head. Another 33 could
not be compared, because the fixture's pause waits on a periodic read
that hangs, at the base as well.

One case outside that grid is later than 5 s. X's last read fails fast,
its second then hangs, and Y ends just after that second read began. Y
cannot borrow a read that began before its own ending. It waits for
that read, then its own last read, then one more. Y's kill can so come
about 10 s later than today, by arithmetic. The probe measured 15.0 s
against 10.6 s, but its clock moved Y's ending by 0.6 s at the base.
The architect accepted this as a limit.

## Red, green and the deterministic tier

`npm run proof:diff` ran `test/whole-table-settlement.test.mjs` at
e560b632 and 8875391d: 58 of 58 pass at the head. At the base these
fail: the run-level test, the three dispatches served by one read, the
case table (all but "no read failed" and the C2 cases whose first last
read succeeds), both borrowed-read tests, the straddling read's C1 and
twice-failed cases, the stop's two clean sweeps, and the four cases of a
refused group. The rest pass at the base, because they hold what must
not change. Mutations below show that each discriminates.

It ran `test/process-table.test.mjs` at b6c66d50 and 29debc50, and
neither that file nor the script has changed since. The script's first
and last cases fail at the base, and every case passes at the head.

The commit hook at 7596cf43 ran 8154 tests: 8152 passed, 0 failed, 2
existing TODOs. The hook at the merge of `main`, e6e3ad2e, ran 9831:
9829 passed, 0 failed, 2 TODOs.

## Mutation receipts

Each is `npm run mutation:receipt` at 8875391d, with the anchor found
once, exits 0, 1, 0 for a kill, and the original restored. Each ran all
58 tests and subtests of `test/whole-table-settlement.test.mjs`. "The
sweeps" is the test of a sweep beside the ending.

| Mutation of `process.mjs` | What it does | Fails |
|---|---|---|
| `undefined : 'answered'` to `'failed' : 'answered'` | a read as the command runs settles nothing | the three dispatches; A1 with another sign; two time-limit cases |
| the same to `undefined : undefined` | a read after the return settles outright | each C2 case; the straddling C2; X2 at each step; the sweeps that leave a sign |
| `call.readFailure =` also clears `trackerUnread` | the event goes with the sign | A1; the three dispatches; C2; two time-limit cases; the sweeps that leave a sign |
| only the first recipient settled | one read settles one dispatch | the three dispatches; both borrowed-read tests |
| a timed-out failure never settled | one way of failing differs | the run-level test, "passes its deadline" |
| the wait on a second read removed | one last read | A2, B1, B2, C1 and C2 by the second; both borrowed-read tests; the refused group |
| `nextScan(call)` to `scan(call.host, [call])` | each ending queues its own | the kill bound (first kill at 20.0 s); both borrowed-read tests |
| `await nextScan(call)` followed by a 10 ms pause | each kill 10 ms late or more | the kill bound, both cases |
| the growth of L0's pauses, `2 * wait` to `3 * wait` | other kill times | the kill bound, both cases |
| `unended.length` removed from `handSigns` | a process that would not end is no other sign | the refused group with that process |
| `unread.length` removed from it | a directory not read is no other sign | the refused group with that directory |
| the failure not handed over apart | L1 never hears of it | the sweeps that leave a directory; the exit as the ending settles |
| the `signalCode` check removed from `tracking` | a command a signal ended still runs | that C2 case; two sweeps over before the ending |
| the empty periodic read made for a waiter | an extra read | the queued periodic read |
| the empty-table return removed | an empty answer settles | last reads that list no process |
| `!call.exiting` removed from `tracking` | an exit's read settles | X1 |
| only the first call marked at an exit | the exit's read settles its peer | X1 |
| `!call.exiting` removed from `handSigns` | an ending the exit takes over settles | what an exit hands L1 |
| `!call.exiting` removed before the second read | a second read after an exit | the exit's last read, both cases |

The same tests over L1's two files, at the same commit:

| Mutation | What it does | Fails |
|---|---|---|
| `settleGroup` keeps an answered failure always | C1 leaves a sign | B1, C1, both borrowed-read tests, the stop's two clean sweeps |
| it keeps one never | C2 loses the sign | the sweeps that leave a directory |
| it asks only of the signs handed in, not the entry's | the card's group ending is not seen | the card's group ending that leaves a directory |
| it asks only of `unread`, not `unended` (at df727915, 59 tests) | a process only a sweep saw is no other sign | the answered read beside a process that would not end |
| `joinedSigns` without `answered` | L1 drops it at the join | the sweeps that leave a directory |
| `onExit` without `exitSigns` | an exit settles it | the exit as the ending settles |
| `onSigns` writes an entry for `answered` alone | an entry with no sign | the refused group, the second read succeeding |

One receipt survived, on a fact nothing fixes: the wording of a failed
read's message (`the process-table read failed`), which is in the record
these tests read.

Four more ran the 7 tests and subtests of `test/process-table.test.mjs`
at 29debc50, over `process-table.sh`:

| Mutation | Fails |
|---|---|
| the reader's errors not discarded | the process that goes, and the pid with no directory |
| the check that the directory remains removed | the same two |
| that check made to answer "gone" always | the name that cannot be read |
| the wording of the failure's message, which nothing fixes | none: it survived |

## What each new test catches

| Test | Defect |
|---|---|
| run claims the next card after a failed read and a later good one | the run ends on a settled failure, or one way of failing is treated apart |
| one later read settles a failed one for three dispatches | it settles the failure for one of those it served |
| each case of a failed whole-table read | a sign, event, leftover or number of last reads that differs from the card's table |
| three dispatches ending together as every read hangs | each ending queues a second read of its own |
| a last read that failed takes another ending's as its second | a needless read, or a borrowed one that adds no descendant |
| waits past a queued periodic read with none to serve | a read that never ran is taken as the second |
| a read that began as the command ran and succeeds after it returned | the read is judged by when it began, or taken as the second |
| an earlier failure keeps its sign where Rigger exits | an exit settles a failure |
| a last read that fails as Rigger exits | the exit reads again |
| a sweep beside the ending that leaves a sign | L0 settles a failure before L1 has joined the sweep's sign, in either order |
| an exit as the ending settles | the exit drops a failure L0 handed over apart, or records it twice |
| what an exit hands L1 | L0 hands over as settled what an exit must keep |
| an answered read beside a process that would not end | L1 counts a process only a sweep saw as no other sign |
| a dispatch that returned as its group was refused | an entry with no sign, or one short of a sign |
| the Linux script's four cases | a process that goes reads as a failure, or an unreadable name as gone |

None declares a requirement. Each says it is part of `R-STATE-44`.

## Existing tests changed

- `test/descendant-tracker.test.mjs`, T11: one count. Three subtests
  named "final; …; failure" expected no read after the failed last one:
  B admitted before, during and after, with A ending after and the
  release before the deadline. They passed at the base and failed at
  the head, so `D33` rule 3.3 permits the change.
- `test/network-boundary.test.mjs`: the copy of `process-table.sh`, the
  lines of `process.mjs` that changed, the place of `runCommand`, and the
  text of `dispatch` in `run.mjs`.

## Round one

- **The kill bound was loose.** It allowed 100 ms over a rounded base,
  so a kill 10 ms late passed. It now holds each to its measured base.
  The search `rg -n 'kill <= base\[at\]|5 s later than|groupKills\.get'
  test` finds that one test and no other.
- **A stop's sign could stand without the dispatch's.** `handSigns`
  dropped an answered failure before L1 joined the signs of the stop's
  own sweep, so the record named only the directory. The reviewer's test
  failed at f67b4d4e and passed with the base's `process.mjs`. The
  architect ruled that L1 decides after the join, and gave the cases.
  The search `rg -n 'joinedSigns\(|settleGroup\(|onSigns: ' src` finds
  each place signs meet. The dispatch's settling and its exit are fixed.
  A preparation's command has no tracked read, and `killRecordedGroup`
  hands on no mark, so neither can lose one.

An independent attacker then tried f46b8c8e with 2,500 random orders of
endings, sweeps, reads and exits, and reported no wrong behaviour. One of
its mutations survived, and df727915 adds the test that catches it.

The card leaves out a group ending that finishes after the dispatch has
settled. Two of the architect's cases were read or probed and have no
test here: an exit later in the stop's sweep, and a stop that gives up.
In both the entry stays unmarked and the next start cleans up all of it.

## macOS host runs

At 7596cf43, `npm run test:host -- test/exit-cleanup.test.mjs
test/restart-kill.test.mjs` ended with exit 0:

```text
ℹ tests 139
ℹ pass 139
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

At the same commit `process-table`, `read-deadline`, `process-adapter`,
`directory-census`, `kill-recorded`, `dispatch` and `judge-leftovers`
together gave 345 tests, 345 passed, exit 0.

## The second merge

153e915f merges `main` at d35f8e46, with no conflict. The merge changes
none of the files this card changes under `src/`. The card's lines of
`ARCHITECTURE.md` still equal the card's text. `onSigns` has no reader
outside `run.mjs`, so no caller there, #2097's among them, meets a
failure L0 hands over apart. The receipts above were taken before it.

| Run at 153e915f | Tests | Passed | Failed |
|---|---|---|---|
| the commit hook, with 2 existing TODOs | 5783 | 5781 | 0 |
| `whole-table-settlement`, `network-boundary` and `descendant-tracker` | 189 | 189 | 0 |
| host: `exit-cleanup` and `restart-kill` | 139 | 139 | 0 |
| host: the seven other files above | 345 | 345 | 0 |
| host: `card-workflow-host` | 114 | 114 | 0 |

`npm run matrix:check` and preflight exited 0.

## The Linux run

One hand run on 2026-12-26 at 20:14 UTC, on an Ubuntu 24.04.5 cloud
machine, from the root of a fresh checkout of 503bd29a. No later commit
changes `src/substrate/process-table.sh`. The run printed the checkout's
commit, the system, the versions of bash and `ps` and the script's
SHA-256, which equals that of the file at 503bd29a. Then it ran:

```sh
bash -c '
cat > /tmp/table.sh
sleep 60 & live=$!; sleep 1
bash /tmp/table.sh -p "$live" -o ucomm= 2>/tmp/err; echo "live: exit $?, $(wc -c < /tmp/err) bytes on standard error"
true & gone=$!; wait "$gone"
bash /tmp/table.sh -p "$gone" -o ucomm= 2>/tmp/err; echo "gone: exit $?, $(wc -c < /tmp/err) bytes on standard error"
' < src/substrate/process-table.sh
```

`wait` reaps the second process before the script asks for it. All of
the output:

```text
503bd29a8e24b9f58707c86a6848af1477a08d71
Linux 6.18.44-fc-v5705 x86_64
Ubuntu 24.04.5 LTS
GNU bash, version 5.2.21(1)-release (x86_64-pc-linux-gnu)
ps from procps-ng 4.0.4
58c30bb07885bdaba2d637c6b8234a574f931c131a61b433141b4b634af84a61  src/substrate/process-table.sh
sleep
live: exit 0, 0 bytes on standard error
gone: exit 1, 0 bytes on standard error
```

The live process gives its name and exit 0. The one that exited and was
reaped gives exit 1 and nothing on standard error. This shows the real
`/proc` behaves as the test's stand-in does. It does not prove the race.
