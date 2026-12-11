<!-- ABOUTME: Records how card 1659 put four host-tier tests outside the conversion list on the one 406 000 ms backstop under PV-U31, what bound it left outside their files, and why T2's mutation proof changed. -->
# Four host-tier tests carry one bound, the backstop

Under PV-U31, #1659 took four host-tier tests off the real-clock bounds their own files set. A
loaded host could reach those bounds. The four tests live in three files, because T1 and T1b
share one, and none of the three is on the conversion list. Each test now carries one bound,
`BACKSTOP` from `test/process-fixtures.mjs`, which #1654 added. Its value is 406 000 ms,
`suite_test_bound` in `test/suite.sh`. It is a hang backstop under PV-K26 item 3, because the
host tier runs no per-test bound of its own.

- **T1 and T1b** in `test/build-test-matrix-host.test.mjs`, and the subtest they share, take
  `{ timeout: BACKSTOP }` in place of the file's 20 000 ms `SETTLES_WITHIN`. Their waits end on
  the test's signal or on `gone`, which already defaults to the backstop. The file's other tests
  keep `SETTLES_WITHIN`, so the line that defines it is unchanged.
- **T2** in `test/stand-in-agent.test.mjs`, both instances, takes `{ timeout: BACKSTOP }` in place
  of 60 000 ms. Its trace's `ps` and `lsof` reads run only after its signal aborts.
- **T3** in `test/suite-tiers.test.mjs` is synchronous, so its nested `spawnSync`'s `timeout` is
  its one bound. That bound is now `BACKSTOP` in place of 60 000 ms.

Each file imports `BACKSTOP` on a line of its own, and no assertion line changed.

The tests' own waits now give up only at the backstop, but T1b can still fail sooner. The
generator it runs, `scripts/build-test-matrix.mjs`, reads the host list through `readHostList`,
which kills the fixture's shell after 5 000 ms. T1b's fixture holds that shell until the test
releases it. So a release the test worker makes more than 5 000 ms after `readHostList`
launches that shell (`spawn('sh', …)`) fails T1b with `host list timed out after 5000ms`: the
late-release case stops at the generator's deadline, not at the backstop.
Round 1's reviewer showed this by delaying the release.
The deadline is the generator's own and predates this card. The card's author put it out
of scope, in the card's "Not in this card", so whether it changes takes its own card.

T2's first proof could not be met. In `written` in `test/stub-claude.mjs`, the FIFO is made and
opened before the first read. T2's writer therefore always announces into an open FIFO. A first
read that missed the file was rescued by the FIFO, so that mutant survived both instances. The
engineer escalated it as `ambiguous`. The author replaced it with a mutant whose first read, on
finding the file, rejects instead of settling. That proves the first read is what settles T2,
because the rejection comes before the FIFO's `w` is read.
