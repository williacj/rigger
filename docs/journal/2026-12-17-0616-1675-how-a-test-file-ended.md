ABOUTME: Journal for #1675: npm test now names how a failed test file's process ended and which traced test was
running; the evidence for each acceptance item, and what the runs and the code say of the CI failures.

# #1675 — How a test file's process ended

Every run below names the commit it ran at. The branch's history, in order:

- `e893bdf2` is the first code commit, on the merge base of that time, `042a4209`. The sections up to "After merging
  main" ran at `e893bdf2` or `042a4209`.
- `091de27c` merges main at `d05176a1`, which includes #1772. It brought in main's changes to the suite
  (`test/suite.sh`, `test/suite-guard.cjs`), to `src/substrate/process.mjs` and to the dependencies. So the head differs
  from `e893bdf2` by much more than this entry. The merge base was then `d05176a1`.
- `64769ef8`, after `cc899c98`, changes the reporter's tests (see "Round 2").
- `e2fd6b8c` merges main at `4988a8b8` (#1834 and #1767 among it). The merge base was then `4988a8b8`.
- `6e8eb52d` merges main at `e0ddcc0d` (#1859 among it). The merge base was then `e0ddcc0d`.
- `2acc73fd` merges main at `5d9c626f` (#1864 and #1868 among it). The merge base is now `5d9c626f`, and the base runs
  for items 7 and 8 at it are the last section of "Round 3".

All local runs were on macOS (Darwin 27.2.0, arm64) with Node v26.13.0, unless a row names the second Mac.

## What changed

- `test/file-end-report.mjs` is a `node --test` reporter. It reads each file's `test:stdout` for the
  `RIGGER_TEST_START` and `RIGGER_TEST_FINISH` lines `test/file-trace.mjs` writes. For a file Node fails as a whole
  whose error carries an exit code other than 0 or a signal, it prints one line to stderr:
  `npm test: <file>: its process ended <with exit code N | by signal S>; <state>`, where the state is
  `test "T" started and not finished`, or `the last test to finish was "T", and no test was running`, or
  `it wrote no test trace`. It writes no per-test start or finish line of its own.
- `test/suite.sh` adds `--test-reporter=spec --test-reporter-destination=stdout` and this reporter on stderr, unless the
  caller names a reporter of its own (Node refuses reporters and destinations that do not pair). It finds the reporter
  beside the real path of `test/suite-guard.cjs`, so the many fixture trees in `test/suite-tiers.test.mjs` that link
  `suite-guard.cjs` into a temporary tree still find it. Its `host_tests` list gains `test/file-end-report-host.test.mjs`.
- `test/judge-dispatch.test.mjs` loads the trace, in the three lines `test/loop.test.mjs` already uses. Its tests move down
  three lines: the card's `:191`, `:207` and `:229` are `:194`, `:210` and `:232` at the head.
- `.github/workflows/ci.yml` re-pins `test/suite.sh` in `projectSources`, its one changed line.
- `test/suite-tiers.test.mjs` gains one line, `expectedLists.host.push('test/file-end-report-host.test.mjs');`. Its
  `suite --list host` test passes at the base and fails at the head without it (`D33` rule 3.3); it is outside "Lands in".

## The reporter's premise, checked

On the first Mac, outside the repository, with Node v26.13.0, a throwaway reporter printing each event's type and data ran over a
file of three tests whose second wrote a line and then sent itself `SIGKILL`. The parent's reporter received the file's
raw lines as `test:stdout` naming the file as given, the second test's line included; `test:fail` for the file at
nesting 0, named by its path, with `details.error` holding `failureType: 'testCodeFailure'`, `exitCode: null` and
`signal: 'SIGKILL'`; and no `test:start` for the killed test. That is the shape the coordinator's re-check reported,
and the shape `test/file-end-report.test.mjs` feeds the reporter.

## Process-end cases E1 to E6 (items 1 to 6 and 9)

Each case is a mutant applied in a clean detached worktree, run with `npm test -- <file>`, then reverted
(`git status` clean after each). E1, E2, E4 and E5 add one statement as the first line of the named test's body. E3 and
E6 add, just above the file's `traceFile(...)` call, a `beforeEach` registered ahead of the trace's own, which kills the
process when the named test is about to start: after the trace's finish line for the test before it, and before the
named test's start line.

```diff
# E1 (E2 is the same line with process.kill(process.pid, 'SIGKILL'); E4 and E5 put them in the :3549 test)
 test('for each judge, L3 hands roleDispatch the card\'s scratch base from the judge directory make, ...', SETTLES_WITHIN, async () => {
+  process.exit(1); // #1675 case E1
# E3 (E6 is the same in test/loop.test.mjs, naming the :3549 test)
 import { traceFile } from './file-trace.mjs';
+import { beforeEach as case1675 } from 'node:test';
+case1675((t) => { if (t.name.startsWith("for each judge, L3 hands roleDispatch the card's scratch base")) process.kill(process.pid, 'SIGKILL'); }); // #1675 case E3
 traceFile('test/judge-dispatch.test.mjs');
```

At `e893bdf2`, each run exited 1 and printed, on stderr (titles shortened here with `...`; the runs print them whole):

| Case | Summary | The line |
|---|---|---|
| E1 | `ℹ tests 11`, `ℹ pass 10`, `ℹ fail 1`; `✖ test/judge-dispatch.test.mjs` | `npm test: test/judge-dispatch.test.mjs: its process ended with exit code 1; test "for each judge, L3 hands roleDispatch the card's scratch base ..." started and not finished` |
| E2 | the same counts | `npm test: test/judge-dispatch.test.mjs: its process ended by signal SIGKILL; test "for each judge, L3 hands roleDispatch the card's scratch base ..." started and not finished` |
| E3 | the same counts | `npm test: test/judge-dispatch.test.mjs: its process ended by signal SIGKILL; the last test to finish was "for each judge, L3 has L1 make the judge's directory before any of that judge's dispatches start", and no test was running` |
| E4 | `ℹ tests 178`, `ℹ pass 177`, `ℹ fail 1`; `✖ test/loop.test.mjs` | `npm test: test/loop.test.mjs: its process ended with exit code 1; test "given a dispatch already running when the sink starts refusing appends, the loop still hands that dispatch's outcome to L2" started and not finished` |
| E5 | the same counts | `npm test: test/loop.test.mjs: its process ended by signal SIGKILL; test "given a dispatch already running when the sink starts refusing appends, the loop still hands that dispatch's outcome to L2" started and not finished` |
| E6 | the same counts | `npm test: test/loop.test.mjs: its process ended by signal SIGKILL; the last test to finish was "given a sink that refuses every append, the loop with an injected dispatch never calls that dispatch, from a run or from a pull", and no test was running` |

In E3 and E6 the run's last two trace lines are the start and the finish of the test before the named one, so the kill
fell where the card places it.

## The same mutants at the merge base (items 7 and 8)

The runs at the current merge base, `5d9c626f`, are at the end of "Round 3" below. Those at `e0ddcc0d` are in
"Round 3" and those at `d05176a1` in "Round 2". The
first runs were at the merge base of that time. At `042a4209`, E1 and E2 (the same lines, in the test at `:207`) and E5 each exited 1. The whole of what the output says
of the failure, for E1 and for E2:

```
✖ test/judge-dispatch.test.mjs (12725.404333ms)      [E2: 12197.838291ms]
ℹ tests 11
ℹ pass 10
ℹ fail 1
✖ failing tests:
test at test/judge-dispatch.test.mjs:1:1
✖ test/judge-dispatch.test.mjs (12725.404333ms)
  'test failed'
```

No test of the file is named as failing. For E5 the output ends with the start line of the `:3549` test, then
`✖ test/loop.test.mjs (113359.689542ms)`, `ℹ tests 178`, `ℹ pass 177`, `ℹ fail 1`, and `test at test/loop.test.mjs:1:1`,
`'test failed'`. `grep -c` over each of the three outputs finds 0 lines holding `SIGKILL`, 0 holding `RIGGER_TEST_EXIT`
and 0 holding `exit code` or `exitCode`: the base names neither an exit code nor a signal.

## The trace at the head (items 10, 11 and 12)

- **One source of per-test lines (item 10).** Both files load `test/file-trace.mjs` at the head. The search
  `git grep -n "RIGGER_TEST_" e893bdf2 -- test/` has these hits, besides three tests' unrelated environment variables
  (`RIGGER_TEST_VALUE` in `test/dispatch.test.mjs`, `RIGGER_TEST_DISAPPEAR` in `test/judge-leftovers.test.mjs`,
  `RIGGER_TEST_ESCALATE` in `test/once.test.mjs`):
  - `test/file-trace.mjs:22`, `const line = 'RIGGER_TEST_' + kind + ...`: the one writer.
  - `test/file-end-report.mjs:6`, the pattern the reporter reads lines by.
  - `test/file-end-report.test.mjs:18-19`, the lines the reporter's tests feed it as input; no output.
  - `test/file-trace.test.mjs:34` and `test/build-test-matrix-host.test.mjs:103-109`, which read lines.
- **Lines a passing run adds (item 12).** At `e893bdf2`, `npm test -- --test-reporter=<a throwaway counting reporter>
  --test-reporter-destination=stdout test/loop.test.mjs test/judge-dispatch.test.mjs` exited 0. The reporter counted, per
  file, the top-level tests Node reported at nesting 0 and the trace lines in the file's `test:stdout`:

  | File | Top-level tests | `RIGGER_TEST_START` | `RIGGER_TEST_FINISH` | `RIGGER_TEST_EXIT` |
  |---|---|---|---|---|
  | `test/judge-dispatch.test.mjs` | 46 | 46 | 46 | 1 |
  | `test/loop.test.mjs` | 237 | 237 | 237 | 1 |

  That is two lines per top-level test and one summary line. The file-end reporter adds no line for a file that passes:
  the commit hook's full `npm test` at `e893bdf2` (6883 tests, 0 failed) printed no `its process ended` line, nor did
  any run in the table below.
- **The CI log (item 11).** The pull request cites the `fast` job of its head; that job's log holds both files' traces.

## The tests this card adds (item 23)

None declares `// proves`. Each checks how this repository's own suite reports a failed test file, which is test
infrastructure: `docs/spec/requirements.md` states what must be true of Rigger, and none of its requirements speaks of
the output of `npm test`. Each was shown to discriminate by a mutation run with `npm run mutation:receipt` at `e893bdf2`
(anchor found once, mutant applied, unmutated exit 0, mutant exit 1, restored exit 0, status `killed`), except M7.

| Test | Behaviour it checks | Mutation, and the assertion that failed |
|---|---|---|
| `test/file-end-report.test.mjs`: a file killed while a traced test runs is named with that test and its signal | a killed file's line names its signal and the test started and not finished, its title escaped | Escape, the running test's title quoted without escaping its own quotes; only this test catches it (see "Round 2"). M3, every file's trace read under one key, fails it too, as it does two other tests |
| …: a file that exits nonzero between tests is named with the last finished test and no running test | an exit code is named as one, and a death between tests names the last finished test | M1, `trace.finished = name;` removed: the line said `the last test to finish was null` |
| …: each file keeps its own trace, read across messages that split a line | a trace line split over two messages is read whole, and each file's lines stay its own | M2, the unfinished part of a message dropped: the line said `it wrote no test trace` |
| …: a file with no trace is named with its ending and that it wrote no trace | a file that loads no trace still gets its ending named | M5, `!trace?.traced` read as `!trace`: the line said `the last test to finish was null` |
| …: a failed test inside a file and a file that passes add nothing | only a whole file's failure carrying a process ending gets a line | M4, the name-equals-file check removed: a line `npm test: first: its process ended with exit code 1` appeared |
| `test/file-end-report-host.test.mjs`: npm test names a killed file with its signal and the test it was running | `test/suite.sh` runs the reporter over a real killed process | M6, the reporter dropped from `test/suite.sh`: the stderr assertion failed, the output holding only the trace lines |
| …: npm test leaves reporters the caller names to the caller | the suite adds no reporter beside one the caller names | M7, the caller's-reporter case never matching. `mutation:receipt` gave `no verdict`, because its own run names a reporter and the mutant then made Node refuse the pairing. So M7 was applied by hand in a clean worktree at `e893bdf2` (anchor found once, diff read back, reverted with `git status` clean): `node --test test/file-end-report-host.test.mjs` reported 2 tests, 1 passed, 1 failed, the failure at `:37` on the TAP assertion, its output Node's `ERR_INVALID_ARG_VALUE: The argument '--test-reporter' must match the number of specified '--test-reporter-destination'` |

The host tests' `D29` rule 11 declarations: the first names `test/file-end-report.test.mjs`'s killed-file test for the
decision it depends on; the second claims no Rigger decision, since what it shows is Node's pairing rule.

## Did any run reproduce the CI failures? (items 13, 14 and 17)

No run reproduced either failure. No run in the table below failed a test file, and none printed `its process ended`.

Twenty full `npm test` runs at `e893bdf2`, each through the host's suite slot, each opening with a header line its
wrapper printed before `npm test` started (`uname`, `node -v`, `sysctl -n hw.ncpu`, the first field of
`sysctl -n vm.loadavg`). Every one exited 0, with the summary `ℹ tests 6883`, `ℹ pass 6881`, `ℹ fail 0` (the other two
are the two `todo` tests), and printed no `its process ended` line. Every one-minute load was below twice the CPU count.

| # | Host | OS | Node | CPUs | Load (1 min) at start | Started (UTC) | Summary | Exit |
|---|---|---|---|---|---|---|---|---|
| 1 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 1.53 | 2026-12-17T05:59:29Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 2 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 4.16 | 2026-12-17T06:09:18Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 3 | second Mac | Darwin 27.2.0 arm64 | v26.13.0 | 10 | 2.64 | 2026-12-17T06:19:21Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 4 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 2.59 | 2026-12-17T07:09:19Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 5 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 3.12 | 2026-12-17T07:18:34Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 6 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 4.53 | 2026-12-17T07:28:05Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 7 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 3.61 | 2026-12-17T07:37:29Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 8 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 2.63 | 2026-12-17T07:46:49Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 9 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 2.63 | 2026-12-17T07:56:10Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 10 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 2.73 | 2026-12-17T08:05:31Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 11 | second Mac | Darwin 27.2.0 arm64 | v26.13.0 | 10 | 2.29 | 2026-12-17T08:20:01Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 12 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 3.57 | 2026-12-17T08:23:50Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 13 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 2.62 | 2026-12-17T08:33:12Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 14 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 2.24 | 2026-12-17T08:42:43Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 15 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 3.29 | 2026-12-17T08:52:08Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 16 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 2.65 | 2026-12-17T09:01:32Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 17 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 4.30 | 2026-12-17T09:10:56Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 18 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 4.28 | 2026-12-17T09:20:25Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 19 | second Mac | Darwin 27.2.0 arm64 | v26.13.0 | 10 | 13.40 | 2026-12-17T09:24:40Z | 6883 tests, 6881 passed, 0 failed | 0 |
| 20 | first Mac | Darwin 27.2.0 arm64 | v26.13.0 | 12 | 3.29 | 2026-12-17T09:29:44Z | 6883 tests, 6881 passed, 0 failed | 0 |

All twenty ran on macOS. The CI failures were on `ubuntu-latest`, which no local host runs, so these runs say nothing
about a cause particular to Linux.

## The cause, argued (items 15, 16, 18, 19 and 20)

No run reproduced a failure, so items 15 and 16 do not apply. What follows is argument from code and logs, not a
reproduction, and each claim says which it is.

**What the CI logs show.** On 2026-12-17 the four `fast` jobs' logs were read whole (`gh api
repos/williacj/rigger/actions/jobs/<id>/logs`). Measured:

- No log holds `FATAL ERROR`, `Debugger listening`, `heap limit`, `Allocation failed`, `Aborted`, `core dumped`,
  `Killed` or `exceeded the per-test bound`, by `grep`, and no `RIGGER_TEST_EXIT` line for the dying file. Node's V8 fatal errors and aborts print to stderr, which the spec reporter prints as
  the file's output, so the process died silently.
- The loop tests that died passed in the logs where they ran to the end in 0.9 to 1.2 s: "given concurrency 2 and cards A, B and C …" in
  1 125.7, 1 090.8 and 1 035.6 ms; "a no-clock mixed judge answer …" in 1 111.1 and 1 191.0 ms; "given a dispatch
  already running when the sink starts refusing appends …" in 896.0 ms. The judge-dispatch `:191` test passed in 731.7 to
  783.1 ms in all four logs, and `:207` in 713.1 to 792.6 ms in the three where it ran.

So each loop death came 2.5 to 2.9 s after its test started, two to three times the test's longest passing run. That
measures how long the test had been running. It does not show what the test was doing when the process ended: a test
that has finished its awaits and assertions but not yet returned is still "started and not finished" in the trace.

**Why the exit line is missing.** `test/file-trace.mjs` writes it from a `process.once('exit')` listener. At the head,
E4 shows that a `process.exit(1)` inside a test does write it (`"exitCode":1`), and E5 and E6 that a `SIGKILL` writes
nothing. A process ended by any signal's default action runs no `exit` listener. That includes a signal L0's own
handler re-raises: once a worker has started an L0 command, `src/substrate/process.mjs:353-361` (`install`) puts
`onSignal` ahead of every listener on each signal in `HANDLED`, and `onSignal` (`:383-387`) runs the exit cleanup and
then raises the signal on its own pid. So the missing line fits a signal, catchable or not, or an abort, and does not
fit `process.exit`, unless it was called before the first trace line, which three different tests rule out.

**What the cited tests reach, read at `042a4209`.** The judge-dispatch `:207` test holds a stand-in reviewer
(`built.agent.plan(7, 'reviewer', { hold: true })`), waits up to 20 000 ms for it to hold (`:213`), reads the judge
groups, releases it by `SIGUSR1` to the pid it wrote (`test/stub-claude.mjs:147`, refusing any pid at or below 1,
`:183-187`), and awaits the pull. The `:229` test runs two provisioning steps, `pwd -P > first.out` and
`test -e first.out && pwd -P > second.out`, as real shell commands through L1 before the judges. The loop `:151` test
holds two stand-in makers and releases them; `:1707` runs five stand-in judges through L1 under a manual host; `:3549`
holds one maker, refuses the sink's appends, and releases it. All five start real stand-in processes through L1. Every
signal they or their helpers send, as read:

- `sweep` (`test/process-fixtures.mjs:84-94`) runs `pkill -KILL -f` with one temporary directory's path, escaped; on
  Linux with `-A`, so no ancestor of `pkill`, the worker included, is matched. A worker's command line holds
  `<suite TMPDIR>/runner.cjs` and its test file, never a `rigger-stand-in-XXXXXX` directory.
- L0's group kills (`src/substrate/process.mjs:443`, `:584`, `:654`, `:1324`, `:1387`) signal `-group` for a child
  spawned `detached: true` (`:1983`), a group the worker is never in.
- L0's directory census (`:1697-1782`) stops and kills processes working in the dispatch's directories, read by `lsof`,
  and leaves out its own pid (`workingIn`, `:1542-1557`). A worker works in the repository root, never under a temporary
  directory.
- `release` sends `SIGUSR1`; a Node process that receives it starts its inspector and prints `Debugger listening`,
  which no log holds.

None of these reaches the worker that died, or a sibling worker. That is a reading of the code, not a run.

**The most likely cause, for each file, as a hypothesis.** For `test/loop.test.mjs` (P1 to P3) and for
`test/judge-dispatch.test.mjs` (job 148865021572), the hypothesis is the same: something outside the code these tests
reach ended the worker by a signal. This is a judgment from the evidence above, and two parts of it are not established.
The sender is unknown. The candidates are the runner host killing the process, or the kernel's out-of-memory killer,
though a measured peak resident size of 331 776 000 bytes for a whole `npm test -- test/loop.test.mjs` run at
`e893bdf2` (`/usr/bin/time -l`, macOS) makes this file an unlikely target on its own. Nor is it known whether the
running test was still waiting on a stand-in when the worker died. For job 148865021572 the log cannot even say whether
`:207` was running or had just passed, since Node can drop the report of a test that passed just before its process
died. The file ran 9.9 s; at the head, E2 reached the same test in 8.8 s on the first Mac.

**What the line establishes, and what it cannot.** The line this card adds is made from two things the parent sees:
how the worker's process ended, and the last state of the worker's trace.

- It establishes whether the process ended by a signal, and which, or by an exit code, and which. An exit code rejects
  signal termination outright.
- It establishes the last trace state: which top-level test had started and not finished, or which test finished last
  with none running. With the trace's timestamps in the job log, it also gives how long that test had been running.
- It cannot show who sent a signal. The parent sees only the signal's name.
- It cannot show whether a wait was outstanding. A test that has completed every await and assertion but not returned
  still reads as started and not finished.

Both judges showed the last two limits on #1773 by forcing endings at `cc899c98`. Each ran the whole body of the
judge-dispatch `:210` test (the card's `:207`), or of the loop `:3549` test, to completion, several times over, and then
had the worker send itself `SIGKILL` inside the same test. Each run printed the same line as the immediate kill (E2,
E5): `by signal SIGKILL`, that test started and not finished, past the test's usual duration, with no exit line. So
that line fits a worker killing itself after its waits had ended. It is not evidence of an outside sender or of an
outstanding wait.

**What would corroborate or falsify each part of the hypothesis.**

| Claim | What would corroborate it | What would falsify it |
|---|---|---|
| The signal came from outside the code the tests reach | A host record naming a kill of that worker's pid at that time, such as a kernel out-of-memory entry or the runner agent's log of ending a process | An exit code in the line instead of a signal. Or a record from inside the worker of a kill sent to its own pid or group: from L0's kill paths, `sweep`, or a test helper. Or a catchable signal that L0's handler caught and re-raised, with its send recorded inside the worker |
| A wait on a stand-in was outstanding when the worker died | A dispatch timeline for the running test: L1's dispatch records, or the stand-ins' own records, showing an operation it started had not finished by the time of death, such as a stand-in still holding | A timeline showing every dispatch the test started had finished and its awaits had returned before the death, as in the judges' forced late kills. Or a running test that starts no stand-in |

Neither record exists for the four CI failures, so both claims stay open. A future failure that this card's line
reports, together with such a record, could settle them.

- A catchable signal (`SIGTERM`, `SIGHUP`, `SIGINT` and the others in L0's `HANDLED`) points at L0's re-raise, and so
  at a sender that is not the kernel. `SIGSEGV`, or `SIGABRT` with a native stack on stderr, points at a fault in Node
  itself.
- `with exit code N` and no exit line points at an exit called before the trace wrote. With an exit line, it points at
  a `process.exit` call.

**One cause or two (item 20).** The evidence settles neither. Both files die silently, by what looks like a signal,
during a test that runs stand-ins through L1, and that is consistent with one cause. But the tests differ, nothing was
reproduced, and the judge-dispatch log cannot place the death inside a test, so it does not rule out two.

## `npm test` at the head (item 24)

The commit hook's run at `e893bdf2`: `ℹ tests 6883`, `ℹ pass 6881`, `ℹ fail 0`, `ℹ todo 2`, exit 0. Every run in the
table above is a further `npm test` at `e893bdf2` exiting 0. The host tier, `npm run test:host` at `e893bdf2` on
`macos-27.2.1-arm64-node26`: `ℹ tests 3124`, `ℹ pass 3020`, `ℹ fail 0`, `ℹ skipped 104`, exit 0. The deterministic
baseline at the merge base `042a4209`: `ℹ tests 6876`, `ℹ pass 6874`, `ℹ fail 0`, exit 0.

## After merging main at `d05176a1` (#1772 among it)

`091de27c` merges `d05176a1` into the branch. Two files conflicted:

- `test/suite-tiers.test.mjs`: both host pushes are kept, this card's `file-end-report-host` line and main's
  `activities-host` line, before `expectedLists.host.sort();`.
- `.github/workflows/ci.yml`: the `projectSources` pins. The pin for `test/suite.sh` is now
  `5575ece548f17109cc4084d6619f9126353cbaeb400469b2122128d3c7481e4f`, the merged file's SHA-256 by `shasum -a 256`.
  `test/suite-guard.cjs` keeps main's pin, `b0dc77406a515521d11ec805a30bf2e2fb6323a495d794302229fa0109309169`,
  because this branch does not change that file.

`test/suite.sh` merged without conflict. #1762 added a check that names a file whose process exited 0 before all its
tests had reported. This card's reporter names a file whose process ended with a failing exit code or a signal. The
two do not overlap. `npm run matrix` left the matrix unchanged.

Evidence re-run at `091de27c`:

- The E cases, each in a clean detached worktree with `npm test -- <file>` and reverted after (`git status` clean).
  Every run exited 1 and printed the line this card asks for:

  | Case | Summary | The line |
  |---|---|---|
  | E1 | `ℹ tests 11`, `ℹ pass 10`, `ℹ fail 1` | `npm test: test/judge-dispatch.test.mjs: its process ended with exit code 1; test "for each judge, L3 hands roleDispatch the card's scratch base ..." started and not finished` |
  | E2 | the same counts | `... ended by signal SIGKILL; test "for each judge, L3 hands roleDispatch the card's scratch base ..." started and not finished` |
  | E3 | the same counts | `... ended by signal SIGKILL; the last test to finish was "for each judge, L3 has L1 make the judge's directory before any of that judge's dispatches start", and no test was running` |
  | E4 | `ℹ tests 178`, `ℹ pass 177`, `ℹ fail 1` | `npm test: test/loop.test.mjs: its process ended with exit code 1; test "given a dispatch already running when the sink starts refusing appends, the loop still hands that dispatch's outcome to L2" started and not finished` |
  | E5 | the same counts | `... ended by signal SIGKILL; test "given a dispatch already running ..." started and not finished` |
  | E6 | the same counts | `... ended by signal SIGKILL; the last test to finish was "given a sink that refuses every append, the loop with an injected dispatch never calls that dispatch, from a run or from a pull", and no test was running` |

- `npm run test:host -- test/suite-tiers.test.mjs test/file-end-report-host.test.mjs` on the merged tree, before the
  merge commit was made and with the same content: `ℹ tests 572`, `ℹ pass 572`, `ℹ fail 0`, exit 0.
  An earlier run of the same files failed one test (`the deterministic runner exits a host file before its test
  loads`), naming `test/activities.test.mjs: its process ended with exit code 7; it wrote no test trace`. The tree's
  installed packages were still those of `042a4209`, without the `@temporalio` packages main added. After `npm ci`, the
  same files passed.
- `npm test -- test/ci-source-pins.test.mjs test/file-end-report.test.mjs test/judge-dispatch.test.mjs
  test/loop.test.mjs` on the merged tree, run before that `npm ci`: `ℹ tests 410`, `ℹ pass 409`, `ℹ fail 0`, `ℹ todo 1`,
  exit 0. None of these four files names a `@temporalio` package (`git grep`).
- The commit hook's `npm test` for `091de27c`: `ℹ tests 7171`, `ℹ pass 7169`, `ℹ fail 0`, `ℹ todo 2`, exit 0, with no
  `its process ended` line.
- Item 10's search, `git grep -l "RIGGER_TEST_" -- . ':!docs'` at `091de27c`, has the same eight hits as before. Its
  only writer is still `test/file-trace.mjs`.

Under owner ruling PV-U81, no further full `npm test` runs were made as evidence. The full deterministic run for the
pushed head is CI's `fast` job.

## Round 2

The judges' round 1 on #1773 at `cc899c98` found four things to fix. This section records the fixes. The runs that
prove them are added in a later commit, each naming the commit it ran at.

- **Items 7 and 8, the merge base.** The opening above names `d05176a1`, the merge base at round 2, and says how the head
  differs from `e893bdf2`. E1, E2 and E5 were re-run at `d05176a1`. A later merge moved the base again ("Round 3").
- **Items 18 and 19, the inference.** "The cause, argued" now separates what the ending line establishes from what it
  cannot show, and says what would corroborate or falsify each part of the hypothesis.
- **The separator.** The reporter's tests compared whole lines, so changing only the `; ` between the process ending
  and the trace state failed four deterministic equalities and the host inclusion check, though every fact was kept.
  This was a test fault in lines this branch added (`R-CARD-42`). `test/file-end-line.mjs` now finds the one line that
  names a file's process ending, and checks that it holds each required fact. The deterministic tests also check how
  many lines the reporter wrote. Search: `git grep -nE 'its process ended (by signal|with exit code).*;' -- test/`.
  At `cc899c98` its hits were `test/file-end-report.test.mjs:39,48,63,64,71` and `test/file-end-report-host.test.mjs:31`.
  After the change it has no hits.
- **The duplicate proof.** The journal recorded M3, every file's trace read under one key, as the defect the killed-file
  test catches, but two other tests catch M3 too. The defect only the killed-file test catches is a running test's
  title written without escaping its own quotes: its title is `second "quoted"`, and the line must hold
  `test "second \"quoted\"" started and not finished`. The test is kept for that defect, and the host test's `D29`
  rule 11 declaration still names it.

### E1, E2 and E5 at `d05176a1`, the merge base at round 2

The base worktree was at `d05176a1` with its own `npm ci`, and the same edits were applied there (`git diff` names one
added line each: `process.exit(1)` for E1 and `process.kill(process.pid, 'SIGKILL')` for E2, both in the test at
`test/judge-dispatch.test.mjs:207`, and `process.kill(process.pid, 'SIGKILL')` for E5 in the test at
`test/loop.test.mjs:3549`). Each ran as `npm test -- <file>` through the suite slot on 2026-12-21, and each exited 1.
For E1 and E2 the whole of what the output says of the failure is:

```
ℹ tests 11
ℹ pass 10
ℹ fail 1
✖ failing tests:
test at test/judge-dispatch.test.mjs:1:1
✖ test/judge-dispatch.test.mjs (10728.987041ms)      [E2: 10003.632292ms]
  'test failed'
```

For E5 the output ends with the start trace of the `:3549` test, then `✖ test/loop.test.mjs (112318.53075ms)`,
`ℹ tests 178`, `ℹ pass 177`, `ℹ fail 1`, `test at test/loop.test.mjs:1:1` and `'test failed'`. No test of either file is
named as failing. `grep -c` over each of the three outputs finds 0 lines holding `SIGKILL`, 0 holding `RIGGER_TEST_EXIT`
and 0 matching `exit code|exitCode`: at `d05176a1` the output still names neither an exit code nor a
signal.

### Receipts at `64769ef8`

Each row is a `npm run -s mutation:receipt` run in a separate worktree at `64769ef8`, run through the suite slot on
2026-12-21. The column "failed" is the receipt's `failures`, by test name. `R` is `test/file-end-report.mjs`.

| Mutant | Edit | Test file | Status | Failed |
|---|---|---|---|---|
| M1 | `R`: drop `trace.finished = name;` | `file-end-report.test.mjs` | killed | the exits-nonzero-between-tests test |
| M2 | `R`: discard a split line's remainder | same | killed | the each-file-keeps-its-own-trace test |
| M3 | `R`: read every file's trace under one key | same | killed | the killed-file, exits-nonzero and own-trace tests |
| M4 | `R`: drop the file-level check on `data.name` | same | killed | the failed-test-and-passing-file test |
| M5 | `R`: `!trace` for `!trace?.traced` | same | killed | the no-trace test |
| Escape | `R`: quote a running test's title without `JSON.stringify` | same | killed | the killed-file test only |
| SeparatorD | `R`: `, ` for `; ` between ending and trace state | same | survived | none |
| DropStateD | `R`: drop the trace state from the line | same | killed | the four tests that expect an ending line |
| DropHowD | `R`: drop the signal or exit code from the line | same | killed | the same four |
| M6 | `test/suite.sh`: `spec` for the file-end reporter | `file-end-report-host.test.mjs` | killed | its one test |
| SeparatorW | as SeparatorD | same | survived | none |
| DropStateW | as DropStateD | same | killed | its one test |

So each deterministic test now has a defect that only it catches: Escape for the killed-file test, M1, M2, M4 and M5
for the other four. The separator mutants survive and dropping either fact dies, in both files. In the same run,
`npm run -s test:host -- test/file-end-report-host.test.mjs` at `64769ef8` passed: 2 tests, 2 pass, 0 fail.

## Twenty full runs at `e2fd6b8c` (item 17)

The owner ruled that item 17 needs 20 fresh full-run summaries at the judged tree. Each run below is `npm test` in a
separate worktree at `e2fd6b8c` after its own `npm ci`, queued alone through the suite slot and requeued after each
run, so other jobs ran between them. Each row's header was printed before the run: `uname`, `node -v`, `hw.ncpu`, and
the one-minute load from `vm.loadavg`. "Ending lines" counts lines holding `its process ended`.

| Run | Start (UTC) | OS | Node | CPUs | Load at start | tests / pass / fail | Ending lines | Exit |
|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-21T08:19:59Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 10.29 | 7227 / 7225 / 0 | 0 | 0 |
| 2 | 2026-12-21T09:21:25Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 9.60 | 7227 / 7225 / 0 | 0 | 0 |
| 3 | 2026-12-21T09:45:51Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 6.45 | 7227 / 7225 / 0 | 0 | 0 |
| 4 | 2026-12-21T10:30:54Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 8.27 | 7227 / 7225 / 0 | 0 | 0 |
| 5 | 2026-12-21T11:05:31Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 6.11 | 7227 / 7225 / 0 | 0 | 0 |
| 6 | 2026-12-21T11:28:24Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 9.78 | 7227 / 7225 / 0 | 0 | 0 |
| 7 | 2026-12-21T11:51:07Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 12.35 | 7227 / 7225 / 0 | 0 | 0 |
| 8 | 2026-12-21T12:27:11Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 10.78 | 7227 / 7225 / 0 | 0 | 0 |
| 9 | 2026-12-21T13:00:48Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 9.68 | 7227 / 7225 / 0 | 0 | 0 |
| 10 | 2026-12-21T13:34:39Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 9.92 | 7227 / 7225 / 0 | 0 | 0 |
| 11 | 2026-12-21T14:18:59Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 8.04 | 7227 / 7225 / 0 | 0 | 0 |
| 12 | 2026-12-21T14:42:58Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 8.69 | 7227 / 7225 / 0 | 0 | 0 |
| 13 | 2026-12-21T15:05:32Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 9.07 | 7227 / 7225 / 0 | 0 | 0 |
| 14 | 2026-12-21T15:31:49Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 13.19 | 7227 / 7225 / 0 | 0 | 0 |
| 15 | 2026-12-21T16:22:58Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 5.85 | 7227 / 7225 / 0 | 0 | 0 |
| 16 | 2026-12-21T17:54:01Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 8.01 | 7227 / 7225 / 0 | 0 | 0 |
| 17 | 2026-12-21T19:32:34Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 22.68 | 7227 / 7225 / 0 | 0 | 0 |
| 18 | 2026-12-21T20:28:57Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 7.89 | 7227 / 7225 / 0 | 0 | 0 |
| 19 | 2026-12-21T21:28:41Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 10.63 | 7227 / 7225 / 0 | 0 | 0 |
| 20 | 2026-12-21T22:18:21Z | Darwin-27.2.0-arm64 | v26.13.0 | 12 | 21.91 | 7227 / 7222 / 1 | 0 | 1 |

Nineteen runs exited 0. Run 20 exited 1, at a load of 21.91, but it did not show the crash this card is about. Its
failure names a test: V220, `test/verb-facts.test.mjs:221`, "run names every refused escalation write at an attempt or
the judges and pulls the card once", gave `'test timed out after 60000ms'`, and two of its subtests (`judges / move`,
`judges / label`) were cancelled with it (`ℹ cancelled 2`). No line holds `its process ended`, and the run names no
file-level failure. So item 17's reproduction branch does not apply. The open card #1561 covers this failure family:
V220 waiting on real processes against a 60-second wall clock under load. Run 20 also printed the suite's
`these tests called an agent CLI with no stand-in of their own, and the suite refused each` block, with one `claude -p`
call. The output does not name the test that made the call, and I don't know which test it was.

## Round 3

The judges' round 2 at `0c8b7ba4` found two things to fix.

- **Items 7 and 8.** `e2fd6b8c` had moved the merge base to `4988a8b8`, so the round-2 base runs no longer ran at it.
  `6e8eb52d` then merged main again, at `e0ddcc0d`, because main had changed `test/suite.sh` once more; `ci.yml`'s pin
  for it now holds the merged file's sha256. E1, E2 and E5 were re-run at `e0ddcc0d`, below. While those receipts ran,
  main changed `test/suite.sh` again, so `2acc73fd` merges main at `5d9c626f` and re-pins it once more. E1, E2 and E5
  are re-run at `5d9c626f`, in this section's last part.
- **The runner's prefix.** `test/file-end-line.mjs`, as round 2 left it, kept a line only if it started with
  `npm test: `, so a change to the runner's prefix alone failed four deterministic tests and the host test. This is the
  second finding of one class, punctuation the tests fix around the facts, so the helper now checks no characters at
  all outside the facts. It takes the one line that names the file and holds any of the required facts, requires it
  to be the only such line, and requires every fact on it. Searches at the round-3 head:
  `git grep -nF "startsWith('npm test" -- test/` and `git grep -nE "its process ended (by signal|with exit code).*;" -- test/`
  have no hits. `git grep -nF 'assertEnding(' -- test/` hits the helper's definition at `test/file-end-line.mjs:11` and its callers:
  `test/file-end-report.test.mjs:44,54,69,70,77` and `test/file-end-report-host.test.mjs:32`.

### E1, E2 and E5 at `e0ddcc0d`, the merge base before `2acc73fd`

The base worktree was at `e0ddcc0d` with its own `npm ci`, on the laptop, as before. The same edits were applied by
test title: `process.exit(1)` for E1 and `process.kill(process.pid, 'SIGKILL')` for E2 in the test at
`test/judge-dispatch.test.mjs:207`, and `process.kill(process.pid, 'SIGKILL')` for E5 in the same loop test, which is
now at `test/loop.test.mjs:2942`. Each ran as `npm test -- <file>` through the suite slot on 2026-12-22, at a one-minute
load near 19, and each exited 1. For E1 and E2 the whole of what the output says of the failure is:

```
ℹ tests 11
ℹ pass 10
ℹ fail 1
✖ failing tests:
test at test/judge-dispatch.test.mjs:1:1
✖ test/judge-dispatch.test.mjs (9547.293291ms)      [E2: 8709.997583ms]
  'test failed'
```

For E5 the output ends with the start trace of that loop test, then `✖ test/loop.test.mjs (7754.465333ms)`,
`ℹ tests 170`, `ℹ pass 169`, `ℹ fail 1`, `test at test/loop.test.mjs:1:1` and `'test failed'`. No test of either file is
named as failing. `grep -c` over each of the three outputs finds 0 lines holding `SIGKILL`, 0 holding `RIGGER_TEST_EXIT`
and 0 matching `exit code|exitCode`. At `e0ddcc0d`, the output names neither an exit code nor a
signal.

### Receipts at `42ce0fb5`

These are the same receipts as "Receipts at `64769ef8`", plus one prefix mutant in each tier, each a
`npm run -s mutation:receipt` run in a separate worktree at `42ce0fb5`, through the suite slot on 2026-12-22.

| Mutant | Edit | Test file | Status | Failed |
|---|---|---|---|---|
| M1 | `R`: drop `trace.finished = name;` | `file-end-report.test.mjs` | killed | the exits-nonzero-between-tests test |
| M2 | `R`: discard a split line's remainder | same | killed | the each-file-keeps-its-own-trace test |
| M3 | `R`: read every file's trace under one key | same | killed | the killed-file, exits-nonzero and own-trace tests |
| M4 | `R`: drop the file-level check on `data.name` | same | killed | the failed-test-and-passing-file test |
| M5 | `R`: `!trace` for `!trace?.traced` | same | killed | the no-trace test |
| Escape | `R`: quote a running test's title without `JSON.stringify` | same | killed | the killed-file test only |
| SeparatorD | `R`: `, ` for `; ` between ending and trace state | same | survived | none |
| PrefixD | `R`: `npm test - ` for `npm test: ` before the file | same | survived | none |
| DropStateD | `R`: drop the trace state from the line | same | killed | the four tests that expect an ending line |
| DropHowD | `R`: drop the signal or exit code from the line | same | killed | the same four |
| M6 | `test/suite.sh`: `spec` for the file-end reporter | `file-end-report-host.test.mjs` | killed | its one test |
| SeparatorW | as SeparatorD | same | survived | none |
| PrefixW | as PrefixD | same | survived | none |
| DropStateW | as DropStateD | same | killed | its one test |

Both punctuation kinds survive in both tiers, and every fact mutant is still killed. In the same run,
`npm run -s test:host -- test/file-end-report-host.test.mjs` at `42ce0fb5` passed: 2 tests, 2 pass, 0 fail.

### E1, E2 and E5 at the merge base `5d9c626f`

The base worktree was at `5d9c626f`, on the laptop as before, with the same `package-lock.json` as `e0ddcc0d`, whose
`npm ci` it kept. The same edits were applied by test title: E1 and E2 in the test at `test/judge-dispatch.test.mjs:207`,
E5 in the loop test at `test/loop.test.mjs:2942`. Each ran as `npm test -- <file>` through the suite slot on
2026-12-22, at a one-minute load near 8, and each exited 1. For E1 and E2 the whole of what the output says of the
failure is:

```
ℹ tests 11
ℹ pass 10
ℹ fail 1
✖ failing tests:
test at test/judge-dispatch.test.mjs:1:1
✖ test/judge-dispatch.test.mjs (9432.659791ms)      [E2: 9274.306042ms]
  'test failed'
```

For E5 the output ends with the start trace of that loop test, then `✖ test/loop.test.mjs (8760.982375ms)`,
`ℹ tests 170`, `ℹ pass 169`, `ℹ fail 1`, `test at test/loop.test.mjs:1:1` and `'test failed'`. No test of either file is
named as failing. `grep -c` over each of the three outputs finds 0 lines holding `SIGKILL`, 0 holding `RIGGER_TEST_EXIT`
and 0 matching `exit code|exitCode`. At the merge base of this head, the output names neither an exit code nor a
signal.

The receipts at `42ce0fb5` stand for this head. `2acc73fd` changes only files from main and `ci.yml`'s pin for
`test/suite.sh`, and none of the reporter, its tests or the helper.

## Round 4

The architect's round 3 at `f796b342` found the punctuation class a third time. Round 3 had moved the fixed
punctuation out of `test/file-end-line.mjs`, but the callers still passed phrases that joined a label to its value:
`by signal SIGKILL`, `with exit code 1`, `test "second" started and not finished`, `the last test to finish was "`. So
a colon after any label failed the tests, though every fact was kept. This was a test fault in lines this branch added
(`R-CARD-42`).

At `96e56c6c`, each fact a caller passes is one value, and none carries a label:

- the ending: the signal name (`SIGKILL`) or the exit code number (`1`, `7`);
- the test title, as the reporter escapes it inside its quotes (`second \"quoted\"`, `second`, `long running`);
- the state's words (`started` and `not finished`, `last test to finish` and `no test was running`, `no test trace`).

The helper takes the one line that names the file and holds any of the facts, requires it to be the only such line,
and requires every fact on it. It matches each fact only where it is not part of a longer word, so `1` does not match
inside `10`. The deterministic tests still check how many lines the reporter wrote. The reporter is unchanged.

The architect's searches, rerun at `96e56c6c`:

- `git grep -nE 'test ".*" started and not finished|the last test to finish was "|by signal SIGKILL|with exit code [17]' HEAD -- test/`:
  no hits. At `f796b342` it hit `test/file-end-report.test.mjs:44,54,69,70,77` and `test/file-end-report-host.test.mjs:32`.
- `git grep -nF "startsWith('npm test" HEAD -- test/` and
  `git grep -nE "its process ended (by signal|with exit code).*;" HEAD -- test/`: no hits.
- `git grep -nF 'assertEnding(' HEAD -- test/`: the definition at `test/file-end-line.mjs:16` and the six callers,
  `test/file-end-report.test.mjs:44,54,69,70,77` and `test/file-end-report-host.test.mjs:32`.
- `git grep -nE 'trace read under one key|file killed while a traced test' HEAD -- test/ <this entry>`: the killed-file
  test's title at `test/file-end-report.test.mjs:38`, the host test's decision line at
  `test/file-end-report-host.test.mjs:28`, and this entry's item-23 row and round-2 note. Escape, below, fails the
  killed-file test alone.

### Receipts at `96e56c6c`

Each row is a `npm run -s mutation:receipt` run in a separate worktree at `96e56c6c`, through the suite slot on
2026-12-22. `R` is `test/file-end-report.mjs`; D is `test/file-end-report.test.mjs` and W is
`test/file-end-report-host.test.mjs`.

| Mutant | Edit in `R` (M6: in `test/suite.sh`) | D | W |
|---|---|---|---|
| M1 | drop `trace.finished = name;` | killed (exits-nonzero test) | – |
| M2 | discard a split line's remainder | killed (own-trace test) | – |
| M3 | read every file's trace under one key | killed (killed-file, exits-nonzero, own-trace tests) | – |
| M4 | drop the file-level check on `data.name` | killed (failed-test-and-passing-file test) | – |
| M5 | `!trace` for `!trace?.traced` | killed (no-trace test) | – |
| Escape | quote a running title without `JSON.stringify` | killed (killed-file test only) | – |
| DropState | drop the trace state from the line | killed (four tests) | killed |
| DropHow | drop the signal or exit code from the line | killed (four tests) | killed |
| M6 | `spec` for the file-end reporter | – | killed |
| Separator | `, ` for `; ` between ending and state | survived | survived |
| Prefix | `npm test - ` for `npm test: ` | survived | survived |
| Title | `}: started and not finished` for `} started and not finished` | survived | survived |
| Signal | `by signal: ${signal}` | survived | survived |
| Code | `with exit code: ${exitCode}` | survived | – |
| Last | `the last test to finish was: ${…}` | survived | – |
| TestsLabel | `'test' : 'tests'}: ${…}`, a colon after `test` | survived | survived |
| RunningAnd | `started, and not finished` | survived | survived |
| LastAnd | `; and no test was running` for `, and no test was running` | survived | – |
| NoTrace | `it wrote: no test trace` | survived | – |

Every punctuation mutant survives, in each tier whose tests reach that phrase. Every fact mutant is still killed:
losing the ending or the state, an unescaped embedded quote, and mixing files. The host file at `96e56c6c` passed in
the commit's run: 2 tests, 2 pass, 0 fail. The merge base is still `5d9c626f`, because main had not changed
`test/suite.sh`, `ci.yml` or `package-lock.json` since it, so the base runs in "Round 3" stand.
