<!-- ABOUTME: Records card 1752: the loop harness's unbounded waits and the loop tests' own limits given the backstop, the two guards that now wait for their hold, the admitted red baseline, and the loaded and full runs. -->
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
  read has begun. At `:2786` only the run that holds the second world waits for it. An ordinary run
  starts its guard at once, so one that hangs still reports where after 8 000 ms. A held run whose
  second world never begins its read reports no guard, and ends at its own backstop.

## The guards on a host too slow for their `within`

Each run below is in a disposable copy: before the fix of `07d7e994`, whose harness and guards were
unedited, and with the fix of the tree `8fa85d2f` commits. Each copy sets `within` at `:2804` and the lower bound at
`:3111` to 20 ms, and `within` at `:2942` to 0 ms. The host is macOS arm64 27.2.1, Node 26.13.0, 12 CPUs.

| Test | Before the fix | With the fix |
|---|---|---|
| `:3059`, the held second-world read | exit 1 after 406 480 ms, load 9.41 at the start: the guard released a hold not yet made, so the child ran to its backstop | exit 0, 1 test, 1 pass, 0 fail, 2 897 ms, load 125.40 at the start: `RIGGER596_CHILD {"kind":"exited zero","status":0,"errorCode":null,"signal":null,"phase":"Q","guardBeforeInnerBound":"before","incompleteEvidence":"none"}` |
| `:2929`, the held pre-claim read | exit 1, load 39.51 at the start: the guard reported `kill.start` for `readColumns.start` | exit 0, 1 test, 1 pass, 0 fail, 1 122 ms, load 121.36 at the start and at the end: `lastBoundary` is `readColumns.start` |

## Runs at the head

The head here is `8fa85d2f`, the last commit that changes code. The commits after it change this entry
alone. Both runs are on macOS arm64 27.2.1 with Node 26.13.0 and 10 CPUs.

- **`npm test`: exit 0.** 6868 tests, 6866 pass, 0 fail, 0 cancelled, 0 skipped, 2 todo,
  787 469 ms. The commit hook ran it on the tree it then committed. Load 12.86 at the start and 4.04 at
  the end. The two todos are the held-start teardown subtests, which are meant to give up.
- **`npm test -- test/loop.test.mjs test/redo-settle.test.mjs test/loop-world.test.mjs` under the load:
  exit 0.** The load is #1721's: 24 `yes > /dev/null` spinners, started at 19:09:43, 65 s before the
  run. Load 21.27 at the start and 35.13 at the end; run 19:10:48 to 19:16:58; 0 spinners alive
  afterwards. 372 tests, 371 pass, 0 fail, 0 cancelled, 0 skipped, 1 todo, 369 021 ms.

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
