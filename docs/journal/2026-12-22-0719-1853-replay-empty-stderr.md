ABOUTME: Card #1853's record of the replay's second run reading empty standard error in CI fast,
the 20-run trace taken of it, and why its cause is not yet settled.

# The replay's second run read empty standard error

## The occurrence

On 2026-12-21, CI's `fast` job for PR #1839 at head `999d7b70` failed in attempt 1 of
https://github.com/williacj/rigger/actions/runs/50867116895/attempts/1 (job 157004171653).
It reported 7349 tests, 7335 passing and 2 failing, both in `test/run.test.mjs`:

- "given a board with no ready card, a second run claims the cards the first left in the coding column" (line 344, 5139 ms);
- "given a board with no ready card, a second run writes no L2 transition event for the cards the first left in the coding column" (line 352, 0.49 ms, reading the same shared snapshot).

Both failed with `The input did not match the regular expression /claimed #10\b/. Input: ''`.
Attempt 2 of the same run passed, and there the first test took 4343 ms.

The two teardown warning lines beside them in the failure summary were:

- `Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold within 406000 ms`, raised at `test/judge-world.mjs:69`.
  The process of `test/judge-dispatch.test.mjs` printed it, under its test at line 836, "judgeWorld's teardown, over an accepted L1 dispatch.start with no end, is still waiting with its clock 405999 ms on and has given up at 406000 ms".
- `Error: the condition () => inFlight() === 0 did not hold within 406000 ms`, raised at `test/loop-world.mjs:431`.
  The process of `test/loop-world.test.mjs` printed it, under its test at line 214, "world's teardown, over an accepted L1 dispatch.start with no end, is still waiting with its clock 405999 ms on and has given up at 406000 ms".

Neither comes from `test/run.test.mjs`, which imports neither world. Each is the `todo` subtest
`teardownOverHeldStart` makes (`test/loop-world.mjs:110`), which gives up on an injected clock
by design. They took 99 ms and 136 ms. The same two lines are in passing attempt 2's summary
(job 157013002013) and in this card's local green baseline, so they are no part of this failure.

## What empty standard error means, from the code

`src/cli/rigger.mjs` writes the verb's whole text once, at its end: with `console.log` when the
code is 0, and with `console.error` otherwise. `spawnRun` asserted the spawn met no error.
Standard error of exactly `''` therefore means one of two things:

- the run exited 0, and its text went to standard output;
- the run ended before that line, by a signal, without writing anything.

A non-zero exit always writes at least a newline to standard error. An uncaught throw writes its
stack there too.

In `claiming` (`src/cli/once.mjs`), the paths that exit 0 for this board are these:

- no card was pullable;
- admission was closed;
- every worked card was delivered. That cannot happen here, because the fake forge holds no pull request.

The two that can happen here end before any dispatch. The induced receipt below gives one locally: its
admission-closed second run took 1541 ms, where the trace's second runs took 2316 to 11490 ms.

In CI, the failing replay, first and second run together, took 5139 ms. The passing replay in
attempt 2 took 4343 ms. In attempt 1, the single runs over two Ready cards and over two redo cards took 2480 ms and 2149 ms.
That suggests the second run ran about as long as a full run, which points away from an
exit-0 path that ends early. This is a judgment from three durations on a shared runner, not a
measurement of the second run itself.

## The trace

The trace used `test/run.test.mjs` at `4ab277f6`, with `RIGGER_REPLAY_TRACE` naming a file per
run. On every run, passed or failed, it records each `spawnRun` call in the `replay` fixture:
its status, its signal, its duration and its byte lengths. A scratch script ran
`npm test -- test/run.test.mjs` 20 times on this Mac (macOS, not CI's Ubuntu 26.04 runner).
Before each run it waited, polling `sysctl -n vm.loadavg`, until the one-minute load was 24 or
less, and the table gives that reading. Times are UTC on 2026-12-22. Each byte pair is
standard output, then standard error.

| Run | Started | Load | npm test exit | First run: status, signal, ms, bytes | Second run: status, signal, ms, bytes |
| --- | --- | --- | --- | --- | --- |
| 1 | 03:23:02 | 20.18 | 0 | 1, null, 3131, 0/956 | 1, null, 3226, 0/956 |
| 2 | 03:40:28 | 22.80 | 1 | 1, null, 7929, 0/956 | 1, null, 11490, 0/956 |
| 3 | 04:30:33 | 22.35 | 0 | 1, null, 2905, 0/956 | 1, null, 2606, 0/956 |
| 4 | 04:44:47 | 23.34 | 0 | 1, null, 6137, 0/956 | 1, null, 5523, 0/956 |
| 5 | 04:56:04 | 22.89 | 0 | 1, null, 4363, 0/956 | 1, null, 3975, 0/956 |
| 6 | 05:04:42 | 23.75 | 0 | 1, null, 3114, 0/956 | 1, null, 2545, 0/956 |
| 7 | 05:09:36 | 24.00 | 0 | 1, null, 2823, 0/956 | 1, null, 2564, 0/956 |
| 8 | 05:25:10 | 23.74 | 0 | 1, null, 2913, 0/956 | 1, null, 2583, 0/956 |
| 9 | 05:33:57 | 23.74 | 0 | 1, null, 2883, 0/956 | 1, null, 2786, 0/956 |
| 10 | 05:44:05 | 23.01 | 0 | 1, null, 2744, 0/956 | 1, null, 2502, 0/956 |
| 11 | 05:48:26 | 18.78 | 0 | 1, null, 2679, 0/956 | 1, null, 2368, 0/956 |
| 12 | 05:52:42 | 16.37 | 0 | 1, null, 4552, 0/956 | 1, null, 4269, 0/956 |
| 13 | 05:59:48 | 21.22 | 0 | 1, null, 2784, 0/956 | 1, null, 2501, 0/956 |
| 14 | 06:10:58 | 22.06 | 0 | 1, null, 2670, 0/956 | 1, null, 2733, 0/956 |
| 15 | 06:15:10 | 10.27 | 0 | 1, null, 4961, 0/956 | 1, null, 4219, 0/956 |
| 16 | 06:21:36 | 22.79 | 0 | 1, null, 2781, 0/956 | 1, null, 2492, 0/956 |
| 17 | 06:25:47 | 9.03 | 0 | 1, null, 2628, 0/956 | 1, null, 2316, 0/956 |
| 18 | 06:46:49 | 23.39 | 0 | 1, null, 5798, 0/956 | 1, null, 10305, 0/956 |
| 19 | 06:59:54 | 21.61 | 0 | 1, null, 4406, 0/956 | 1, null, 4093, 0/956 |
| 20 | 07:13:55 | 23.04 | 0 | 1, null, 2676, 0/956 | 1, null, 2419, 0/956 |

Both replay tests passed on all 20 runs, and no run reproduced the empty standard error. Every
run exited 1, ended by no signal, and wrote 956 bytes to standard error and none to standard
output.

Run 2's `npm test` exit of 1 came from two other tests in the file, both "a no-clock real-bin
run" tests. They failed on `the process-table read timed out after 5000 ms`, because the load
rose after the run started. That family is open card #1514's ("A process-table read that times
out once does not stop a run, and a sign is named when it arises"). This card changes neither
test.

Before the trace, a scratch probe ran eight replays at once, on this card's code from before
any change, while other work held the Mac's one-minute load near 350. All 16 runs exited 1 by
no signal, with 916 bytes on standard error. That probe is not part of the trace, and its load
is outside the trace's bound.

## The cause

The evidence does not settle it. The code narrows it to one of two causes:

- the second run exited 0, by one of the paths named above;
- a signal ended the second run before it wrote.

The duration argument leans towards the signal, but only as a judgment. The trace did not
reproduce the failure on macOS within the load bound, and CI's runner is Linux.

The measurement that settles it is the next CI occurrence's failure message.
`assertClaimed` now states the second run's status, signal, duration and both streams:

- a status of 0 names the exit-0 path in its standard output;
- a non-null signal names the signal. The next measurement would then be which process sent
  it, by tracing the kills the concurrent test files' teardowns make on that Linux runner.

No cause is named, so this entry names no fault class and no outside card for one.

## The change and its receipts

`spawnRun` now returns the run's signal and duration beside its streams and status. It hands
them to an optional trace before asserting the spawn met no error. The `replay` fixture traces
both its runs where `RIGGER_REPLAY_TRACE` names a file. The two replay tests assert through
`assertClaimed`.

The test "a run whose standard error names no claim of a card fails stating its exit status,
its signal, its duration and its standard output" catches one defect: a failure message that
drops any of those four facts. It is a diagnostic of the file's harness and declares no
requirement. Its red run at the change failed on `/\bstatus 0\b/` against the old message.

Each receipt below is `npm run mutation:receipt` at head `4ab277f6`, merge base `48cb21b1`.
In each, the anchor was found once, the readback and diff show the replacement, and the file's
hash after the run matches its preimage, with `git status` clean.

1. **Induced failure, killed.**
   - Anchor: `  return { ...first.again(), before };` in the replay fixture.
   - Replacement: write an owner closer, `owner-induced.json` with reason `induced closer`, into the first run's `.rigger/admission/`, then run again.
   - Mutant: exit 1, 2 tests reported. Both replay tests failed by assertion with:
     `the run's standard error names no claim of #10: it ended with status 0 and signal null after 1541 ms; standard error: ""; standard output: "rigger run: admission is closed by owner: induced closer; time 1\n"`.
   - This induces the CI symptom, an empty standard error, and shows the message the head now prints for it.
2. **Wording, survived.**
   - Anchor: `the run's standard error names no claim of #`.
   - Replacement: `the run's standard error does not name a claim of #`.
   - The added test still passed, 1 test reported. It reads the four facts, not the sentence around them.
3. **Signal dropped, killed.**
   - Anchor: ` and signal ${ran.signal}`.
   - Replacement: nothing.
   - The added test failed by assertion on `/\bsignal null\b/`, 1 test reported.
