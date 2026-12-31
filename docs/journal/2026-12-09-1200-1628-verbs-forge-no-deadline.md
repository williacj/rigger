<!-- ABOUTME: Records what card 1628 removed from the verb and fake-forge test files under PV-U31, the one wait it moved onto a clock the test holds, and what it left. -->
# Verb and fake-forge tests lose their own deadlines

Under PV-U31, #1628 removed every real-time deadline that the seventeen files of its "Files" table
declare themselves, except V220's, which #1561 converts. The removals were these:

- Each `SETTLES_WITHIN` declaration argument went, as did each `{ timeout: … }` declaration
  option in `test/run.test.mjs`, `test/verbs-judges.test.mjs` and `test/report.test.mjs`.
- Each `timeout` option on a `spawnSync` call went from `test/run.test.mjs`,
  `test/verbs-judges.test.mjs` and `test/verbs-provision.test.mjs`.
- Twelve of the seventeen files declared no deadline of their own, so they did not change.

No test was deleted, because none of them asserts only speed. No file left the conversion list,
because each still starts the fake `gh`, the real bin or a stand-in agent (#1308, #1316, #1611).

`test/report.test.mjs`'s three `recordRun` failure tests needed more than a removal. Each one
proves that a failed `positive` wait ends the loop and its makers, and it asserts the wait's
message, "did not hold within 5000 ms". That wait failed only because 5 000 ms of real time
passed. With an unbounded wait the tests would never end, and with the real clock they still
depended on the host's speed. `recordRun` now hands the wait a clock the test holds. The clock
stands still while the loop can still make a start over the cards it was handed, and while
every start the wait expects is held. Once the loop can make no more starts and the wait still
expects one, each read moves the clock past the whole bound. So a wait for a start the loop can
never make fails at that point, with the same message, however fast or loaded the host is.
Before this change, the 5 000 ms only let the stand-ins start in time. Now the clock moves only
after they have.

The first version of the clock moved whenever the loop could make no more starts. Tests failed
with it, among them tests whose waits were bound to hold. A wait reads its condition and
then its clock, and the last start could land between the two reads. The clock then saw "no more
starts" and failed a wait that its next turn would have passed. The clock now moves only while
the wait's own condition still fails, read after the settled check. That is safe because a
settled start stays held until the test releases it. A clock a test holds can still race the
thing it measures when the clock is computed from the same state as the condition.

`test/verbs-provision.test.mjs` keeps its `SETTLES_WITHIN` import and destructuring line. The
value is still the `timeout` field of the controlled `dispatch.start` record that
`nativeCloseWaiter` writes. That line is outside every grant class, and the value bounds nothing.
The comment above the destructuring line now says so. The `spawnSync` calls keep their
`killSignal` option. It still acts without a timeout: when a child's output passes `maxBuffer`,
Node's synchronous runner fails with `ENOBUFS` and kills the child with that signal. No grant
class covers removing it, and it still has that effect.

V220 in `test/verb-facts.test.mjs` keeps its `SETTLES_WITHIN` declaration. Its lines belong to
#1561, which is still open and converts V220 to in-process answers. The card's scope leaves them
to that card.

`test/settles-within.mjs` stays, because other test files still import it, among them
`test/verbs-provision.test.mjs` and `test/verb-facts.test.mjs`.

## Helper modules at the head

These are the `test/` modules that a file in "Files" imports directly. The set is the same at the
merge base and at the head:

`test/acceptance-history-world.mjs`, `test/acceptance-world.mjs`, `test/admission-world.mjs`,
`test/call-event-fixtures.mjs`, `test/clock-report-world.mjs`, `test/fake-board.mjs`,
`test/fake-gh.mjs`, `test/fake-repository.mjs`, `test/gate-event-pairs.mjs`,
`test/git-repository.mjs`, `test/in-process-entry.mjs`, `test/in-process-fixtures.mjs`,
`test/layer-boundaries.mjs`, `test/loop-world.mjs`, `test/optional-config-world.mjs`,
`test/process-fixtures.mjs`, `test/push-fixtures.mjs`, `test/settles-within.mjs`,
`test/stub-claude.mjs`, `test/stub-gh.mjs`, `test/temporary-directory.mjs`,
`test/v220-trace.mjs` and `test/verb-consumer.mjs`.

## Counts

These are measured by the card's commands: `git show <ref>:<file>` piped to `grep -c -E`, one
count per column, at `dec1a544` and at this card's head. Each cell reads base → head. The base
counts match the card's table.

| File | tests | timers | SETTLES_WITHIN | timeout: | bounded waits | clock reads | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| `test/run.test.mjs` | 64 → 64 | 0 → 0 | 26 → 0 | 9 → 0 | 1 → 0 | 0 → 0 | 36 → 0 |
| `test/verbs-provision.test.mjs` | 39 → 39 | 0 → 0 | 4 → 1 | 5 → 2 | 1 → 1 | 1 → 1 | 11 → 5 |
| `test/verbs-judges.test.mjs` | 2 → 2 | 0 → 0 | 3 → 0 | 4 → 0 | 1 → 0 | 0 → 0 | 8 → 0 |
| `test/report.test.mjs` | 81 → 81 | 0 → 0 | 0 → 0 | 6 → 1 | 4 → 6 | 0 → 0 | 10 → 7 |
| `test/verb-facts.test.mjs` | 8 → 8 | 0 → 0 | 1 → 1 | 0 → 0 | 1 → 1 | 0 → 0 | 2 → 2 |
| `test/doctor.test.mjs` | 131 → 131 | 0 → 0 | 0 → 0 | 2 → 2 | 0 → 0 | 0 → 0 | 2 → 2 |
| `test/plan.test.mjs` | 23 → 23 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/setup-board.test.mjs` | 35 → 35 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/worktree-root-inside.test.mjs` | 15 → 15 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/stand-in-warming.test.mjs` | 10 → 10 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/self-hosting-check.test.mjs` | 53 → 53 | 5 → 5 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 1 | 6 → 6 |
| `test/gate-check.test.mjs` | 37 → 37 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/forge-read.test.mjs` | 100 → 100 | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 2 | 0 → 0 | 2 → 2 |
| `test/forge-contract.test.mjs` | 51 → 51 | 0 → 0 | 0 → 0 | 2 → 2 | 0 → 0 | 0 → 0 | 2 → 2 |
| `test/forge-priority.test.mjs` | 4 → 4 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/forge-board-sharing.test.mjs` | 6 → 6 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| `test/fake-gh.test.mjs` | 53 → 53 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |

The text counts still match lines that hold no deadline:

- The "SETTLES_WITHIN" left in `test/verbs-provision.test.mjs` is the fixture record's `timeout`
  field. The one left in `test/verb-facts.test.mjs` is V220's declaration.
- The "timeout:" matches left are fixture or expected values, or a timeout handed to code under
  `src/`. None is a test declaration's option or a `node:child_process` call's option.
- In `test/report.test.mjs`, the six "bounded waits" are these: the two `positive` calls on the
  test's clock, the `WAIT_WITHIN` import line, the clock's own line, a comment naming
  `positive(everyStartMade)`, and the asserted message's "within".
- The "bounded wait" in `test/verbs-provision.test.mjs` and the one in
  `test/verb-facts.test.mjs` are each file's import line, which names `settles-within.mjs`. In
  `test/forge-read.test.mjs`, the two are the word "within" in an expected error message.
- The "timers" and "clock reads" in `test/self-hosting-check.test.mjs` are text in a fixture
  source string.
