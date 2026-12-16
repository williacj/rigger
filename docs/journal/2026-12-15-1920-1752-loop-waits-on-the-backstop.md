<!-- ABOUTME: Records card 1752: the loop harness's unbounded waits and the loop tests' own limits given the backstop, the two guards that now wait for their hold, the ordinary guard corrected in round 2, the admitted red baseline, and the loaded and full runs. -->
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

## The ordinary guard, corrected in round 2

At `21536d6b` this entry said an ordinary run started its guard "at once". It did not: the guard started
in a promise callback, which ran only after the first world's synchronous setup, so its window left that
setup out. The
[reviewer's verdict](https://github.com/williacj/rigger/pull/1757#issuecomment-7761277723) shows a read
held after a 400 000 ms setup with no report by 405 999 ms. The
[architect's](https://github.com/williacj/rigger/pull/1757#issuecomment-7759603445) measured the guard
starting 302 ms after entry, just after the first construction ended.

- **The proof** is "the target guard reports a first-world board read still held 8,000 ms after the
  target began, when the world's setup took 7,999 of them". It runs the target on a stepped clock and
  holds the first read. It failed on the guard of `21536d6b`, with "the ordinary guard reported while the
  first read was held", and passes at `80a2cb85`.
- **The receipt:** at `80a2cb85`, `npm run mutation:receipt` with `: startGuard();` replaced by
  `: Promise.resolve().then(startGuard);` in `test/loop.test.mjs` answers `killed`, on that same
  assertion. Load 9.40 at the start and 9.03 at the end.
- **The reviewer's reproduction**, in a disposable copy of the tree `80a2cb85` commits, exits 0 and prints
  `ORDINARY_PROBE 405999 readColumns.start 400000`. Load 82.19 at the start and 81.37 at the end.
- **The class search**, `git grep -nF 'diagnosticGuard(' -- test`, answers the definition at
  `test/loop.test.mjs:2484` and the calls at `:2811` and `:2957`, at `80a2cb85`. The call at `:2811` is
  the one corrected. The one at `:2957` measures a read the test holds, so it starts after the read.

## The guards on a host too slow for their `within`

Each run below is in a disposable copy: before the fix, of `07d7e994`, whose harness and guards were
unedited, and with it, of the tree `80a2cb85` commits. Each copy sets `within` at `:2804` and the lower
bound at `:3111` to 20 ms, and `within` at `:2942` to 0 ms. The host is macOS arm64 27.2.1, Node
26.13.0, 12 CPUs.

| Test | Before the fix | With the fix |
|---|---|---|
| `:3059`, the held second-world read | exit 1 after 406 480 ms, load 9.41 at the start: the guard released a hold not yet made, so the child ran to its backstop | exit 0, 1 test, 1 pass, 0 fail, 3 452 ms, load 71.26 at the start and 74.61 at the end: `RIGGER596_CHILD {"kind":"exited zero","status":0,"errorCode":null,"signal":null,"phase":"Q","guardBeforeInnerBound":"before","incompleteEvidence":"none"}` |
| `:2929`, the held pre-claim read | exit 1, load 39.51 at the start: the guard reported `kill.start` for `readColumns.start` | exit 0, 1 test, 1 pass, 0 fail, 1 256 ms, load 74.61 at the start and 77.68 at the end: `lastBoundary` is `readColumns.start` |

## Runs at the head

The head here is `80a2cb85`, the last commit that changes code. The commit after it changes this entry
alone. Both runs are on macOS arm64 27.2.1 with Node 26.13.0 and 10 CPUs.

- **`npm test`: exit 0.** 6869 tests, 6867 pass, 0 fail, 0 cancelled, 0 skipped, 2 todo,
  567 895 ms. The commit hook ran it on the tree it then committed. Load 2.49 at the start and 2.75 at
  the end. The two todos are the held-start teardown subtests, which are meant to give up.
- **`npm test -- test/loop.test.mjs test/redo-settle.test.mjs test/loop-world.test.mjs` under the load:
  exit 0.** The load is #1721's: 24 `yes > /dev/null` spinners, started at 01:04:59, 65 s before the
  run. Load 20.87 at the start and 28.91 at the end; run 01:06:04 to 01:11:56; 0 spinners alive
  afterwards. 373 tests, 372 pass, 0 fail, 0 cancelled, 0 skipped, 1 todo, 351 032 ms.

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
