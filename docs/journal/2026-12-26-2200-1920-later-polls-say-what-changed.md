ABOUTME: Card 1920: a clock-held run's later polls say what changed. Its route, the rewritten tests and the runs.

# A clock-held run's later polls say what changed

Built on branch `rigger-1920`, which the topic rule `rigger-{number}` in `rigger.config.mjs` names. Route: kind `change`, label
`type:change`, maker `engineer` on `claude` at tier `standard` (no `maker:codex` label), so Codex judges it as reviewer and as architect.
The pull request adds a requirement and changes `ARCHITECTURE.md`, so it also needs the owner's marker.

## What was built

- L3: a pull that claims nothing hands its account of the board out on a poll too. A poll counts the cards the run set aside through a
  second facts call that records nothing.
- Verb presenter: keeps the closers and the board account last said, and says each only where what was read differs.

## Tests rewritten under D33 rule 3

Each passed at the base and failed against the change.

| Test | What it checked, and where that is checked now |
|---|---|
| `test/stranded-cards.test.mjs` N1, N2, N4 | A later poll says nothing of the board. `R-SCHED-158` replaces that behaviour, and the same three tests now prove it. `R-SCHED-151`, the first poll's account, stays declared by the other tests of that file. |
| `test/stranded-cards.test.mjs` N5 | Still declares `R-SCHED-151`. It also reads the next poll's account. |
| `test/stranded-cards.test.mjs`, the firing during the first poll | The next poll said nothing of the board. It now says nothing as the first poll's. |
| `test/loop.test.mjs`, the drain hand-over, the third settle, the hand-over order and the hold-notice row | An idle poll handed nothing over. It now hands over its account of the board. |
| `test/hand-label.test.mjs`, the set-aside row | An idle poll did not read a set-aside card. It now reads it to count it, and claims it no more. |
| `test/set-aside-memory.test.mjs`, rows S2, S3, S6, S6a, S7 and S8a to S8c, through their world | The same skips. The world now hands L3 the call that counts a set-aside card, and its busy periods leave out a poll's account of the board that comes with no drain. No test body changed. |
| `test/drain-push.test.mjs` D10 and D12, through their world | The same drain pushes. The world now hands L3 the call that counts a set-aside card. |
| `test/network-boundary.test.mjs` | The reviewed inventory holds the changed source lines and the one added line that reads `config.provisioning`. |

## Round two: the rulings at head `f655a013`

A clock trigger's report, its failed firing and a failed telemetry push now carry the refused cards' reasons not yet said. The L3,
CLI and config and Package rows rose by 20, 40 and 60: `npm run budget:package` counts `loop.mjs` at 1,262 lines at the merge base and
1,275 now, `once.mjs` at 306 and 341, and the package at 14,332 and 14,380.

`main` moved on to `060e67d6`. This session was refused permission to merge it, so the merge base stays `d35f8e46`.

### Fault classes searched

| Fault | Search of the head | Hits and ruling |
|---|---|---|
| Output printed without the reasons not yet said | `write(` in `src/cli/once.mjs` and `src/observation/push.mjs`, and `handOver(` in `src/scheduling/loop.mjs` and `push.mjs` | The presenter's two `write(` calls, both fixed or already flushing. `loop.mjs`'s `handOver({ failure })`, `({ report })` and `({ settled })`, and `push.mjs`'s `handOver({ failure })`, twice, and `({ push })`, all reach that presenter. `push.mjs`'s `write(failedPushLine(answered))` is the push at a verb's return: no instance, since the verb's answer, holding the reasons, is printed with it. |
| A ratified budget figure not applied | The rows of "Budgets" against `budget:package` | L3, CLI and config, Package. Fixed. |

### The tests this change adds

All in `test/stranded-cards.test.mjs`. N1, N2, N4 and N5 are retitled rewrites, listed because their titles are new.

| Test | Defect it catches |
|---|---|
| N1 | A later poll stays silent of a changed board, or names a new refusal nowhere. |
| N2 | A later poll repeats an unchanged closer, or drops the unreadable path after one poll. |
| N4 | The first poll to find nothing after a refused claim move says no board line. |
| N5 | The pull a freed slot fires speaks of the board, or repeats the card's outcome. |
| Rows B1 to B6, B11 to B13, B16, B17, B20 | The run compares printed words, a file name or a count the line does not give, and so repeats or withholds an account. |
| Row B18 | A failed notice makes the closer or the board be said again. |
| Row B21 | A closer named as a hold closed admission is named again. |
| Row B22 | The account is taken as it is printed rather than as the poll read it. |
| Rows B7 to B10, B19 | A set-aside card is left out of the count, or counting it writes, records or claims. |
| Row B14 | The set-aside card is read with the offered ones, so its failed read stops a claim. |
| Row B15 | A failed read of a set-aside card is swallowed, or a partial account is said. |
| Rows C1 to C3 | The poll after a working run counts only the cards it offered. |
| Row C4 | A first poll that failed leaves the next one silent. |
| A reason first met at a silent poll | An output that is no poll's account drops the reason, or a later one repeats it. |

Two `mutation:receipt` receipts at `4fff5ee69b19360d1823a11e8427fdcc7e72f8b4`, the test file unchanged since, each `survived`. Each ran
42 named tests, every row above among them, in the unmutated, mutant and restored runs, with the anchor found once, the source
restored byte for byte and its status clean. Both ran
`--test test/stranded-cards.test.mjs --test-name-pattern '^(N1:|N2:|N4:|N5:|rows? B|rows? C|a reason first met)' --timeout 1200`
on `--source src/cli/once.mjs --count 1`.

| `--anchor` and `--replacement` | Unfixed fact changed |
|---|---|
| `[line, ...freshRefusals()]` to `[...freshRefusals(), line]`, on the line declaring `beside` | Whether a report, a failed firing or a failed push precedes the reasons carried with it |
| the closed-admission hand-over's closer lines moved after `...onBoard` | Whether a closer's line precedes the board's line in one hand-over |

### Runs

No deterministic baseline was run before the first round's change, so the baseline is unproved.

`npm run proof:diff -- test/stranded-cards.test.mjs --timeout 1800`, head `4fff5ee6`, base `d35f8e46`: 173 tests, all passing at the
head. No dependency changed.

| Status | Tests |
|---|---|
| Proves (fails at the base, passes at the head) | 31: N1, N2's `closed`, N4, N5's three subtests, the B and C rows that changed behaviour, and the three cases of the reason test |
| No verdict at the base, only because subtests failed | 6 parents |
| Passes at the base | 136, among them rows B1, B2, B12 and B13 |

`npm run test:host` over `once-host`, `loop-host`, `loop-pull-host`, `hold-close-verbs`, `printable-closer-verbs` and `run`: 111 passed,
none failed or cancelled, at `4fff5ee6`.

`npm test` at `4fff5ee6` did not exit 0 on the shared, loaded machine (load averages of 16 to 32 by `uptime`):

- The first commit attempt's hook failed. Which test failed was not read.
- A full run failed some 25 tests.
- A second full run passed 9,830 of 9,841, with 9 failures. The one failure read in detail was the process-table read timing out after
  5,000 ms. All 9 failed tests passed on their one rerun, of `attempt` and `environment-retry`: 237 of 237.
- A third full run, at the round-two journal commit, passed 9,835 of 9,841, with 4 failures in `environment-retry`, `lane` and
  `mixed-judges`. The first rerun of those three files exited 1, and its failures were not read. The second passed 314 of 314.
- A fourth passed 9,833 of 9,841, with 6 failures in `attempt` and `environment-retry`. Those read report the same process-table
  timeout.

The load as the cause is a judgment, not a measurement. `main` holds card 2104's change to how a failed process-table read is
settled, which this branch lacks.
