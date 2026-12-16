<!-- ABOUTME: Records card 1752: the loop harness's unbounded waits and the loop tests' own limits given the backstop, the two guards that now wait for their hold, the ordinary guard and its test corrected in rounds 2 and 3, CI's two unrelated failures, the admitted red baseline, and the loaded and full runs. -->
# Loop harness waits on the backstop

#1752 takes two mechanisms by which a slow host failed the loop tests, under
[PV-U31](https://github.com/williacj/rigger/issues/1542#issuecomment-7504102857). A line number here
is at the merge base, `07d7e994`, unless it says "at the head". The test files there are the ones the
card read at `40446d5a`. The backstop is `BACKSTOP`, 406 000 ms, in `test/process-fixtures.mjs`.

## The red baseline

`npm test` on unchanged `07d7e994` failed: 6868 tests, 6857 pass, 7 fail, 2 cancelled, 2 todo,
731 700 ms, on macOS arm64 27.2.1 with Node 26.13.0 and 10 CPUs. The load was not recorded at its
start or end. The one-minute, five-minute and fifteen-minute averages some minutes later were 7.46,
11.30 and 17.18. [PV-K69](https://github.com/williacj/rigger/issues/1542#issuecomment-7753024129)
admits that run as this card's baseline, for these nine failures and no other:

- 5 000 ms waits given no bound: `test/loop.test.mjs:519`, `:935` and `:6547`, and
  `test/redo-settle.test.mjs:75`, `:116`, `:124` and `:132`.
- `test timed out after 10000ms`: `test/loop.test.mjs:2586` and `:4129`.

## What changed

- **`waitFor`** given no bound and no clock has the backstop. Given a clock and no bound it keeps
  `WAIT_WITHIN`, 5 000 ms on that clock. `positive`, `settling` and `turnWait` pass their arguments on,
  so they follow it.
- **The default's expiry** was proved at `test/loop-world.test.mjs:35` by waiting 5 000 ms of real time.
  The test that proves it now is "a wait given no bound and no clock, on a condition that never holds,
  is still pending with its clock 405999 ms on and has rejected at 406000 ms, naming the condition and
  its bound", on a clock it steps. Written before the fix, it failed there: the wait had settled at both
  steps, `[true, true]` for `[false, true]`.
- **`test/loop.test.mjs`, `test/loop-world.test.mjs` and `releasingHolds`** give every test, child and
  wait the backstop. The one wait that keeps 5 000 ms is the one at `test/loop.test.mjs:2501`, which
  proves an explicit bound expires. It now asserts only that the wait rejects no earlier.
- **The two guards** started before the hold they report on existed. Each now starts once the held
  read has begun. At `:2786` only the run that holds the second world waits for it. A held run whose
  second world never begins its read reports no guard, and ends at its own backstop.
- **An ordinary run's guard** starts before its first world is built, as at the merge base, so its
  8 000 ms window counts that world's setup. It looks again only when the event loop turns, so it
  reports no earlier than the end of that synchronous setup.

## The ordinary guard, corrected in rounds 2 and 3

At `21536d6b` this entry said an ordinary run started its guard "at once". It did not: the guard started
in a promise callback, which ran only after the first world's synchronous setup, so its window left that
setup out. The
[reviewer's verdict](https://github.com/williacj/rigger/pull/1757#issuecomment-7761277723) shows a read
held after a 400 000 ms setup with no report by 405 999 ms. The
[architect's](https://github.com/williacj/rigger/pull/1757#issuecomment-7759603445) measured the guard
starting 302 ms after entry, just after the first construction ended.

Round 2 moved the start, at `80a2cb85`, and added a test of it. That test moved its stepped clock only
once construction had ended, so it passed with a guard started during construction or just after it, as
the [reviewer's second verdict](https://github.com/williacj/rigger/pull/1757#issuecomment-7765893475)
shows. `9a5416cf` corrects the test.

- **The proof** is "the target guard reports a first-world board read still held 8,000 ms after the
  target began, when the world's construction took 7,999 of them". It runs the target on a stepped clock
  that moves 7 999 ms as construction begins, holds the first read, and moves the clock 1 ms more. It
  asserts that construction took the 7 999 ms, then that the guard reported that read at 8 000 ms.
- **The reviewer's round 1 reproduction**, in a disposable copy of the tree `9a5416cf` commits, exits 0
  and prints `ORDINARY_PROBE 405999 readColumns.start 400000`. Load 51.53 at the start and 49.16 at the
  end.
- **The class search**, `git grep -nF 'diagnosticGuard(' -- test`, answers the definition at
  `test/loop.test.mjs:2484` and the calls at `:2810` and `:2958`, at `9a5416cf`. The call at `:2810` is
  the one corrected. The one at `:2958` measures a read the test holds, so it starts after the read.

**Receipts.** Each row is one `npm run mutation:receipt` run over `test/loop.test.mjs` at `9a5416cf`, which
starts the ordinary guard at the point named and not before the first world. Each answers `killed`, with
exits 0, 1 and 0 unmutated, mutated and restored, no timeout, and the assertion "the ordinary guard
reported while the first read was held". The load is the one-minute average as each ended, and it was
63.55 as the first began.

| The guard starts | Load |
|---|---|
| in a promise callback | 63.96 |
| as `claimOnce` is about to build the first world | 57.03 |
| after the world's first trace line, `warm.start` | 52.24 |
| after its second, `warm.end` | 48.39 |
| just after the construction's end is recorded, the reviewer's mutant | 45.55 |
| as `pull.call` is traced | 38.77 |
| after the pull is called | 34.99 |
| inside the first read, at `readColumns.start` | 31.54 |
| only once the target has finished | 29.85 |

At `0f96fb5f`, round 2's test let the `warm.start` and `warm.end` mutants survive.

## One launcher for the single-pull target

Both round 2 judges found the child launch of the single-pull target written a third time. Three tests
now share `runSinglePullTarget`, at `test/loop.test.mjs:2890` at `9a5416cf`. A search for the launch's
`--test-name-pattern=^after` line finds that one place. The edits to the two older tests come under
`D33` rules 1 and 3, since a blocking finding names the fault. Each is
still the test that checks its behaviour, with its environment, capture and assertions unchanged:

- **The ordinary completion test**, "a completed single-pull target reports bounded results for both
  worlds", at `:2874` and at `:2896` at `9a5416cf`. It proves that an ordinary run of the target exits 0
  and prints exactly one finished result for each of its two worlds, limit 1 and no limit. Each result is
  phase `E`, with last boundary `directory.asserted`, guard `not needed` and incomplete evidence `none`.
  Each holds only the seven bounded fields, with no read operation and an elapsed time from 0 to below the
  backstop.
- **The held second-world test**, "the target guard reports a held second-world board read before its
  shared bound", at `:3059` and at `:3078` at `9a5416cf`. It proves that, with the second world's first
  read held, the guard reports that world in phase `Q` at `readColumns.start`, with no maker reached,
  8 000 ms or more after the start and before the backstop. It also proves that the world's result says the
  same, that the child exits 0, and that every stand-in both worlds recorded is gone. Its `timeout` option
  changed too, from 20 000 ms to the backstop.

## What each changed test proves

`D33` rule 3, condition 2 asks this of a changed test that declares no requirement. The diff against
`07d7e994` touches eleven such tests: the two above, and the nine below. Where a row does
not say otherwise, the test that now checks the behaviour is the same test, with every assertion unchanged.
The first number is the test's line at `07d7e994`, and the second its line at `9a5416cf`.

| Test | What changed | The behaviour, and the test that checks it now |
|---|---|---|
| `test/loop-world.test.mjs:35`, "a wait on a condition that never holds, in a test that takes no bound, rejects once 5,000 ms has passed, naming the condition and its bound" | Replaced | A wait given no bound gives up at its default bound and no earlier, naming its condition and bound. "a wait given no bound and no clock, on a condition that never holds, is still pending with its clock 405999 ms on and has rejected at 406000 ms, naming the condition and its bound", at `:24`, checks it at the new default |
| `test/loop-world.test.mjs:299`, `:297`, "every stand-in a failing test's worlds started is gone once that test has ended" | The child's `timeout`, and its own option | A child test that fails on purpose exits 1 for that failure, and the stand-in it held is gone once its teardown has run. The same test |
| `test/loop.test.mjs:2501`, `:2497`, "a wait on a condition that never holds, in a test bounded at 10,000 ms, rejects once half that bound has passed and before the bound, naming the condition and its bound in milliseconds" | Its title, its bound written as 5 000, and the upper limit on elapsed time removed | A wait given 5 000 ms rejects no earlier than that on the host's clock, naming its condition and bound. The same test, now titled "a wait on a condition that never holds, given a bound of 5,000 ms, rejects no earlier than that on the host's clock, naming the condition and its bound in milliseconds". See below for the upper limit |
| `test/loop.test.mjs:2786`, `:2794`, "after `loop`'s single pull returns, the state directory holds nothing but the event stream" | Its guard's setup | After a single pull, with limit 1 and with no limit, at least one card was claimed, and the state directory holds only `events.jsonl`, `groups.json` and the dispatches' output. The same test |
| `test/loop.test.mjs:2929`, `:2946`, "a held pre-claim read reports the missing Q boundary before the single-pull timeout" | No existing line. It gains a wait for the held read before its guard starts, and `SETTLES_WITHIN` makes the limit on its elapsed time the backstop | With the read before the claim held, the guard reports world 1 in phase `Q` at `readColumns.start`, with no maker reached and no card handed over. The same test |
| `test/loop.test.mjs:5612`, `:5644`, "L7: through the run verb, a clock-held run fires a pull at its slot release" | One wait's bound | A released slot fires a second pull with the clock unmoved, so no poll fired it. The same test |
| `test/loop.test.mjs:5825`, `:5857`, "hand-over ways: ${way}: the verb writes each card that settled, each line beside it, and the status", one test for each row of `HAND_OVER_WAYS` | Its option and two waits' bounds | At a hand-over the verb writes the settled card once, each line its row names, each closer once and each failed notice once, and the row's exit status. An idle poll repeats nothing. The same test |
| `test/loop.test.mjs:5877`, `:5909`, "hand-over ways: a card L2 refuses is written at the drain, and an idle poll that refuses it again hands nothing more over" | Its option and one wait's bound | The drain writes a refused card once, and neither later idle polls nor the stop write it again. The same test |
| `test/loop.test.mjs:5895`, `:5927`, "hand-over ways: a refusal met at each of several pulls before the first hand-over is written once in it" | Its option and one wait's bound | A refusal met at several pulls is written once in the first hand-over, beside the delivered card. The same test |

**The upper limit removed at `:2512`** was that the wait reject within 10 000 ms of the host's clock. That
is a speed the test asked of the host, which PV-U31 rules out, so it no longer exists. That a wait gives up
once its bound has passed, and not later, is still checked on stepped and supplied clocks: by the test at
`test/loop-world.test.mjs:24` for the default, and for a bound the caller gives by "supplied expiry names
its condition and a nondefault 17 ms bound".

Thirteen more changed tests declare a requirement, all in `test/loop.test.mjs`: those at `:4323`, `:4403`,
`:4454`, `:4495`, `:4523`, `:4574`, `:4622`, `:4662`, `:4738`, `:4783`, `:5770`, `:6050` and `:6176`. Only
a `timeout` option changed in each, and at `:5770` one wait's bound too. Every `// proves` line and every
assertion is unchanged.

Every other test that takes `SETTLES_WITHIN`, or that waits through `waitFor` or `releasingHolds`, has no
line of its own changed. It gets the backstop through them, and checks what it checked before. `claimOnce`
loses no line, and the lines it gains act only in the run that holds the first world's read.

## CI at `0f96fb5f`

[Run 49749549840](https://github.com/williacj/rigger/actions/runs/49749549840) failed. `check (26)` failed
because `fast` did, and `fast` failed on two tests that this card changes nothing for:

- **`test/judge-leftovers-sweep.test.mjs:687`**, `ENOENT` on `reviewer/notes.txt`, is the flake #1754
  records. The same test failed in
  [run 49648543025](https://github.com/williacj/rigger/actions/runs/49648543025), on another branch.
- **`test/loop.test.mjs` as a whole file**, with no test named. Its process ended 3 s into "given a
  dispatch already running when the sink starts refusing appends", and the log holds no
  `RIGGER_TEST_EXIT` line for the file, which a process that exits writes. No time limit was reported.
  The same end shows in [run 49693762071](https://github.com/williacj/rigger/actions/runs/49693762071)
  and [run 49576162619](https://github.com/williacj/rigger/actions/runs/49576162619), each in a different
  test, on branches without this card's repair. The cause is unknown.

## The guards on a host too slow for their `within`

Each run below is in a disposable copy: before the fix, of `07d7e994`, whose harness and guards were
unedited, and with it, of the tree `9a5416cf` commits. Each copy sets `within` at `:2804` and the lower
bound at `:3111` to 20 ms, and `within` at `:2942` to 0 ms. The host is macOS arm64 27.2.1, Node
26.13.0, 12 CPUs.

| Test | Before the fix | With the fix |
|---|---|---|
| `:3059`, the held second-world read | exit 1 after 406 480 ms, load 9.41 at the start: the guard released a hold not yet made, so the child ran to its backstop | exit 0, 1 test, 1 pass, 0 fail, 2 952 ms, load 54.04 at the start and 52.27 at the end: `RIGGER596_CHILD {"kind":"exited zero","status":0,"errorCode":null,"signal":null,"phase":"Q","guardBeforeInnerBound":"before","incompleteEvidence":"none"}` |
| `:2929`, the held pre-claim read | exit 1, load 39.51 at the start: the guard reported `kill.start` for `readColumns.start` | exit 0, 1 test, 1 pass, 0 fail, 1 119 ms, load 52.27 at the start and at the end: `lastBoundary` is `readColumns.start` |

## Runs at the head

The head here is `9a5416cf`, the last commit that changes code. The commits after it change this entry
alone. Both runs are on macOS arm64 27.2.1 with Node 26.13.0 and 10 CPUs.

- **`npm test`: exit 0.** 6869 tests, 6867 pass, 0 fail, 0 cancelled, 0 skipped, 2 todo,
  586 038 ms. The commit hook ran it on the tree it then committed. Load 1.89 at the start and 3.81 at
  the end. The two todos are the held-start teardown subtests, which are meant to give up.
- **`npm test -- test/loop.test.mjs test/redo-settle.test.mjs test/loop-world.test.mjs` under the load:
  exit 0.** The load is #1721's: 24 `yes > /dev/null` spinners, started at 08:46:16, 65 s before the
  run. Load 34.28 at the start and 39.00 at the end; run 08:47:21 to 08:53:25; 0 spinners alive
  afterwards. 373 tests, 372 pass, 0 fail, 0 cancelled, 0 skipped, 1 todo, 363 744 ms.

The baseline's repair is the commit `8fa85d2f`, and `npm test` exited 0 there too, before anything else
was committed: 6868 tests, 6866 pass, 0 fail, 2 todo, 787 469 ms, load 12.86 at the start and 4.04 at
the end.

## Waits of the same kind outside the card

A local script read each call under `test/` to the four waits and counted its arguments, at
`07d7e994`. It found 261 calls in nine test files with neither a bound nor a clock, and `turnWait`'s own;
they now have the backstop. The calls below pass a real-clock bound shorter than the
backstop, in files the card excludes, and are left as they are:

- `test/judge-dispatch.test.mjs:213`, `:279`, `:388`, `:390`, `:409`, `:667` and `:791`, 20 000 ms.
- `test/once.test.mjs:2360`, 20 000 ms.
- `test/loop-host.test.mjs:76`, `:149`, `:170`, `:231`, `:292`, `:297`, `:301` and `:308`, 30 000 ms, and
  `:79`, 10 000 ms.

The `timeout` options other files take from `test/settles-within.mjs` also stay.
