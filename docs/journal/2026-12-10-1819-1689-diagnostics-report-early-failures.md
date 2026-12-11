<!-- ABOUTME: Records how card 1689 had H3's and H4's stepped-clock diagnostics report a fixture failure before the backstop and leave no wait polling once they end, under PV-U40 and PV-U41. -->
# H3's and H4's diagnostics report early failures and release their polls

Under PV-U40 and PV-U41, #1689 changed the two diagnostics in `test/loop-world.test.mjs` that
step a clock past `drive`'s and `stoppedRun`'s backstop. Before it, a fixture failure reached
them only as the cause of the wait giving up at 406 000 ms, or not at all. A diagnostic that
ended early also left its helper's wait polling the real clock once the test's mock of
`performance.now` was restored. That wait read elapsed time as negative and never gave up, so
the test file's process never exited.

What each diagnostic now does:

- **H3 (`drive`).** A fixture failure is `drive` failing, or the world's supplied workspace
  failing. Each step of the clock checks for one first, and fails naming it instead of
  stepping. The diagnostic looks again once before its first step, so a failure at the wait's
  first poll has landed by then.
- **H4 (`stoppedRun`).** The diagnostic passes `failing`, so it learns of the first run's
  failure as it happens. That failure is an aggregate, and a message can be copied, so H4
  matches its structure, as measured three times: the run's aggregate of five failed pulls, four
  of them the stand-in forge refusing a hold's notice and one the pull's aggregate of exactly two
  holds, card 1's and card 2's. Any other shape fails the diagnostic, naming what the shape does
  not account for, after one more look and again at each step of the clock. An earlier version
  matched each message against a pattern, and a sibling error with a fixture-like message
  passed.
- **Releasing the poll.** Each cleanup lets the helper's wait look once more while the clock is
  still the test's, by awaiting one turn of the event loop and nothing that depends on the
  helper's promise. H3's cleanup also sets `built.released`, so `drive` starts no new round.

Two facts shaped the paths:

- L3 hands a failed workspace to L2 and does not reject the run. A workspace failure therefore
  never reaches `drive`'s rejection, and `world()` now records each failure of a supplied
  workspace in `workspaceFailures`. A `null` workspace is not a supplied one: the world still
  makes its own, which the held-maker test now checks. It runs that world under `node:test`'s
  timer mock, because a real dispatch arms timers and the card's lines may arm none.
- The first run in H4's own fixture fails early, before any step, so `stoppedRun` cannot end
  its wait on any first-run failure without breaking the boundary H4 asserts. The diagnostic
  tells its own failure from a setup failure by the reasons it carries.

`stoppedRun` reads `failing` from its options through `arguments[0]`. The card's grant G1
covers lines inside its body, and its parameter line is outside them.
