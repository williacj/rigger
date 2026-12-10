<!-- ABOUTME: Records how card 1654 took the shared test harness's own waits off the real clock under PV-U31, which line at the head replaced each site, and what its two added tests cover. -->
# Shared harness waits no longer give up on the real clock

Under PV-U31, #1654 changed five waits that the shared harness modules make inside their own
functions. No test file chooses their bound, so the conversion cards A1 to A4 could not change
them.

H1 to H4 now pass `Infinity` as their bound, so none of them gives up while its condition is
still false. A wait that never ends is left for the test's own bound to report (#1615). `waitFor`
compares the elapsed time against its bound, and no elapsed time reaches `Infinity`. So `waitFor`,
`positive`, `settling` and `turnWait` keep every existing line. `drive` and `stoppedRun` pass
`Infinity` only when their caller passes no `now`. A caller that passes `now` still gets
`waitFor`'s default 5 000 ms on that clock, which the two tests in `test/loop-world.test.mjs` that
prove those waits expire depend on.

H2 also stopped counting an L1 `dispatch.start` that `judgeWorld()`'s sink refused. Such a start
runs nothing and never gets a `dispatch.end`. With an unbounded wait, counting it held the
teardown open for good. The sink now marks each attempt it accepts, and H2 counts only accepted
starts, as `world()`'s `inFlight` already did.

H5, `gone`, keeps a finite default rather than `Infinity`. Every file that calls it is host-tier,
where no per-test bound runs, so an unbounded `gone` would hang a host test whose process
survived instead of failing it. Its default is now `GONE_BACKSTOP`, 406 000 ms, the value of
`suite_test_bound` in `test/suite.sh`, under PV-K26 item 3. A call that passes `within` keeps its
bound.

| Site | At the merge base `59590888` | At the head |
|---|---|---|
| H1 | `test/loop-world.mjs:351` | `test/loop-world.mjs:353`, `await waitFor(() => inFlight() === 0, Infinity);` |
| H2 | `test/judge-world.mjs:65` to `:66` | `test/judge-world.mjs:68` to `:69`, counting only starts with `each.accepted`, bound `Infinity`; `:98` marks an accepted attempt |
| H3 | `test/loop-world.mjs:697` | `test/loop-world.mjs:700`, `settling`'s bound is `now === undefined ? Infinity : undefined` |
| H4 | `test/loop-world.mjs:717` | `test/loop-world.mjs:721`, `positive`'s bound is `now === undefined ? Infinity : undefined` |
| H5 | `test/process-fixtures.mjs:311` to `:313` | `test/process-fixtures.mjs:319`, `within = GONE_BACKSTOP` (`:316`); the merge base's `:312` to `:313` stand unchanged at `:321` to `:322` |

The line numbers come from `grep -n` on the three files at the head, and from
`git show 59590888:<file>` for the merge base.

## The tests this card adds

Both are harness diagnostics. They prove how the test harness waits, and no product behaviour.
`docs/spec/requirements.md` states what must be true of Rigger, and none of its requirements
describes a test fixture's teardown or its process-liveness helper. So neither test carries a
`// proves` declaration.

- `test/judge-dispatch.test.mjs`, "judgeWorld's teardown settles when the only L1 dispatch.start
  with no L1 dispatch.end is one its refuse refused". It covers H2's count. L1's own `dispatch`,
  handed the world's sink, has its start refused, which leaves one refused start and no end. The
  test asserts that the world's `after` hook settles within a fixed count of event-loop turns
  once its body ends. It catches a teardown that counts a refused start as in flight, which waits
  forever. It calls `dispatch` directly rather than running a pull. Run through a pull, the test
  reached code under `src/` that armed real timers, and `D30` rule 6 bars an added test in a
  conversion-list file from arming any. Preflight's added-timer step at `ad780b63` reported two.
- `test/gone-backstop.test.mjs`, "gone, given no within for a process that stays alive, …". It
  covers `gone`'s backstop. On a clock the test holds, for a pid whose signal 0 the test answers
  as alive, `gone` is still looking 1 ms before the backstop and answers `false` at it. The test
  reads the backstop from `test/suite.sh`. It catches a default that gives up early, as the merge
  base's 10 000 ms did, and one that never gives up, as `Infinity` did.
