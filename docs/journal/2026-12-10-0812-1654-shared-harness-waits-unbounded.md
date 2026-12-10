<!-- ABOUTME: Records how card 1654 took the shared test harness's own waits off the real clock under PV-U31, and which line at the head replaced each site. -->
# Shared harness waits no longer give up on the real clock

Under PV-U31, #1654 changed five waits that the shared harness modules make inside their own
functions. No test file chooses their bound, so the conversion cards A1 to A4 could not change
them. None of the five now gives up while its condition is still false. A wait that never ends is
left for the test's own bound to report (#1615).

The change passes `Infinity` as the bound. `waitFor` and `gone` already compare the elapsed time
against their bound, and no elapsed time reaches `Infinity`. So `waitFor`, `positive`, `settling`
and `turnWait` keep every existing line, and each condition expression stays byte-identical.

`drive` and `stoppedRun` pass `Infinity` only when their caller passes no `now`. A caller that
passes `now` still gets `waitFor`'s default 5 000 ms on that clock. The two tests in
`test/loop-world.test.mjs` that prove those waits expire depend on that.

`gone`'s default `within` is now `Infinity` instead of 10 000. A call that passes `within` keeps
its bound. That includes the `0` and `3_000` calls in `test/guard-probe-kill.test.mjs`,
`test/init.test.mjs` and `test/never-stop.test.mjs`.

| Site | At the merge base `59590888` | At the head |
|---|---|---|
| H1 | `test/loop-world.mjs:351` | `test/loop-world.mjs:353`, `await waitFor(() => inFlight() === 0, Infinity);` |
| H2 | `test/judge-world.mjs:65` to `:66` | `test/judge-world.mjs:67` to `:68`; `:68` ends `.length, Infinity);` |
| H3 | `test/loop-world.mjs:697` | `test/loop-world.mjs:700`, `settling`'s bound is `now === undefined ? Infinity : undefined` |
| H4 | `test/loop-world.mjs:717` | `test/loop-world.mjs:721`, `positive`'s bound is `now === undefined ? Infinity : undefined` |
| H5 | `test/process-fixtures.mjs:311` to `:313` | `test/process-fixtures.mjs:311`, `within = Infinity`; the merge base's `:312` to `:313` stand unchanged at `:313` to `:314` |

The line numbers come from `grep -n Infinity` on the three files at the head, and from
`git show 59590888:<file>` for the merge base.
