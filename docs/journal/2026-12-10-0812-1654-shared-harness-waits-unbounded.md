<!-- ABOUTME: Records how card 1654 put the shared test harness's own waits on one backstop under PV-U31 and PV-K26, which line at the head replaced each site, and what its added tests cover. -->
# Shared harness waits give up only at the backstop

Under PV-U31, #1654 changed five waits that the shared harness modules make inside their own
functions. No test file chooses their bound, so the conversion cards A1 to A4 could not change
them.

On its default path each of the five now waits up to the backstop, `BACKSTOP` in
`test/process-fixtures.mjs`: 406 000 ms, the value of `suite_test_bound` in `test/suite.sh`. The
backstop rests on PV-K26 item 3, in either tier. A wait a slow host stretches still ends once its
condition holds. A wait whose condition never holds still reaches a verdict at the backstop,
instead of hanging a host-tier test that has no per-test bound. A bound the caller passes is
kept:
- `drive` and `stoppedRun` pass the backstop only when their caller passes no `now`. A caller
  passing `now` still gets `waitFor`'s 5 000 ms on that clock, which the two supplied-clock tests
  in `test/loop-world.test.mjs` prove.
- A `gone` call that passes `within` keeps that bound.

`waitFor`, `positive`, `settling` and `turnWait` keep every existing line.

Round 1 used `Infinity` for H1 to H5. Round 2 gave `gone` the backstop, because its callers are
host-tier, where no per-test bound runs. Under PV-K43, round 3 gave the same backstop to H1 to H4,
for the same reason: an unbounded teardown could hang a host test with no verdict.

H2 also stopped counting an L1 `dispatch.start` that `judgeWorld()`'s sink refused. Such a start
runs nothing and never gets a `dispatch.end`, so counting it held the teardown open until the
bound. The sink now marks each attempt it accepts, and H2 counts only accepted starts, as
`world()`'s `inFlight` already did.

| Site | At the merge base `59590888` | At the head |
|---|---|---|
| H1 | `test/loop-world.mjs:351` | `test/loop-world.mjs:431`, `await waitFor(() => inFlight() === 0, BACKSTOP);` |
| H2 | `test/judge-world.mjs:65` to `:66` | `test/judge-world.mjs:69` to `:70`, counting only starts with `each.accepted`, bound `BACKSTOP`; `:99` marks an accepted attempt |
| H3 | `test/loop-world.mjs:697` | `test/loop-world.mjs:778`, `settling`'s bound is `now === undefined ? BACKSTOP : undefined` |
| H4 | `test/loop-world.mjs:717` | `test/loop-world.mjs:803`, `positive`'s bound is `now === undefined ? BACKSTOP : undefined` |
| H5 | `test/process-fixtures.mjs:311` to `:313` | `test/process-fixtures.mjs:319`, `within = BACKSTOP` (`:316`); the merge base's `:312` to `:313` stand unchanged at `:321` to `:322` |

The line numbers come from `grep -n` on the three files at the head, and from
`git show 59590888:<file>` for the merge base.

## The tests this card adds

All six are harness diagnostics. They prove how the test harness waits, and no product
behaviour. `docs/spec/requirements.md` states what must be true of Rigger, and none of its
requirements describes a test fixture's teardown, its drive and stop helpers, or its
process-liveness helper. So none of the six carries a `// proves` declaration.

Each stepped-clock test mocks `performance.now`, or `Date.now` for `gone`, with `steppedClock` in
`test/loop-world.mjs`. A test moves the clock only after the wait has read it twice more, which
`lookedAgain` waits for. So no test counts event-loop turns, and none arms a real timer. Every test
that yields uses `oneTurn`, which `test/loop-world.mjs` defines once and exports.

- **H1:** `test/loop-world.test.mjs`, "world's teardown, over an accepted L1 dispatch.start with
  no end, …". **H2:** `test/judge-dispatch.test.mjs`, "judgeWorld's teardown, over an accepted
  L1 dispatch.start with no end, …". Both use `teardownOverHeldStart`. It builds the world in a
  subtest and records an L1 start that gets no end through the world's sink. It asserts that the
  world's `after` hook is still waiting 405 999 ms on and has given up 406 000 ms on, with no
  end tried. The subtest is `todo`, because the hook's expected failure at the backstop would
  otherwise fail the run. A setup that fails, even after its start was accepted, ends the
  helper's wait for the subtest's body, and the helper rejects naming that failure. It then
  records the held dispatch's end, so a teardown still waiting on it ends whatever its bound.
  The test catches a teardown that gives up before the backstop, or never.
- **H3:** `test/loop-world.test.mjs`, "drive's wait, given no clock, …". **H4:** "stoppedRun's
  wait, given no clock, …". On a run whose claims never reach a stand-in, each wait is still
  pending at 405 999 ms and rejects at 406 000 ms, naming its condition and `406000 ms`. Each
  catches a default-path bound that is not the backstop. A failure before the wait begins is
  reported with its message. Neither test awaits the wait under test in its cleanup:
  - H3's cleanup has the world report itself settled, which ends `drive`'s wait whatever its
    bound.
  - H4's cleanup steps the clock past the backstop.
- **H4's fixture.** Its first run always fails, because it can make no workspace. `stoppedRun`
  used to drop that failure. It now carries it as the cause of the wait's failure. The H4 test
  asserts the cause is that run's own: cards #1 and #2 held before their makers. Any other cause,
  such as a run that fails before it pulls, fails the test naming it.
- **The refused-start test:** `test/judge-dispatch.test.mjs`, "judgeWorld's teardown settles when
  the only L1 dispatch.start with no L1 dispatch.end is one its refuse refused". It covers H2's
  count. L1's own `dispatch`, handed the world's sink, has its start refused, which leaves one
  refused start and no end. The test awaits its subtest, which settles only once the world's
  `after` hook has. It catches a teardown that counts a refused start as in flight. It calls
  `dispatch` directly rather than running a pull. Run through a pull, the test reached code under
  `src/` that armed real timers, and `D30` rule 6 bars an added test in a conversion-list file
  from arming any. Preflight's added-timer step at `ad780b63` reported two.
- **H5:** `test/gone-backstop.test.mjs`, "gone, given no within for a process that stays alive,
  …". For a pid whose signal 0 the test answers as alive, `gone` is still looking 1 ms before the
  backstop and answers `false` at it. The test reads the backstop as the shell evaluated it.
  `test/suite.sh` exports `suite_test_bound` to every deterministic-tier worker as
  `RIGGER_SUITE_TEST_BOUND`, and the test reads that variable. So any quoting, or a trailing
  comment, gives the same value. The deterministic tier lets this file start only `git` and
  `tar`, so it cannot run `sh` itself. It ends a `gone` still looking by answering that the
  process has gone, while its mocks still stand.
