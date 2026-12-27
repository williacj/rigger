<!-- ABOUTME: Journal for card #2119, D45 card A: what moving the card workflow's choices into src/scheduling/card-steps.mjs, and marking a saved hold by type, taught. -->

# #2119: the card workflow's choices move into card-steps.mjs

## Branch and route

- Branch `rigger-2119`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names.
- Kind `change`, no `maker:codex` label: the maker is `engineer` on `claude`, by hand in the
  coordinator's session, so the change kind's judges are `reviewer` and `architect`, each on
  `codex`.
- The card changes `ARCHITECTURE.md`, which needs the owner's marker at merge (`D37` rule 7).

## The choices are step functions the workflow drives

`D45` rule 2 puts each choice over an activity's result or failure in a pure function. Rows P1, P2,
P3, P5, P7 and P9 are single answers: `acted`, `timeoutOf`, `dispatchFailed`, `retryNext`,
`noticeOwed` and `decideNoticeOwed`. Rows P4, P6 and P8 choose a sequence, not one value, so
`judgingNext`, `panelNext` and `escalationNext` each answer the next step from what every step so
far came to. `workflows.mjs` runs that step, records what it came to, and asks again, until the
function answers `return` or `throw`. A test then drives the function with scripted answers and
reads the whole sequence and its end, so every combination of a row's inputs is one cheap case.

The workflow still holds the cancellation scope and `isCancellation`, as structure point 1 has it:
it hands each function the scope's state and each failure's cancellation as booleans. The run's
ids come in as a string, so the failures the functions make carry the same wording as before.

The check before an activity is scheduled reads the run's cancellation too. P1's row lists only the
cancellation after the answer, but the value is the same expression, so `acted` answers that check
as well, with nothing come of the activity yet, rather than leave an `if` over it in the workflow.

## The order of commands is unchanged

The workflow issues the same commands in the same order: each judge's try still starts
synchronously inside `Promise.all`, and each step function's answer is acted on before the next
await. The replay below checks this against the base's own histories.

## The typed mark

`leaving` in `src/scheduling/activities.mjs` sets `details: ['hold-saved']` where the thrown error
says its hold's closer was saved, and no longer appends wording to the message. The converter keeps
the first value of `MARKS` a closed-set failure's details hold, and drops every other detail.
`holdSaved` in `src/scheduling/failures.mjs` reads it. No line of `src/` searches a failure's
message for a saved hold any more.

## Existing test lines this card changes

None is under the grant: no host test is folded or removed. Each is a test `D33` rule 3.3 reaches,
one that passes at the base and fails at the head unless the card changes it:

| File | Lines | Why it fails unchanged | What the change keeps |
|---|---|---|---|
| `test/card-workflow-host.test.mjs` | the imports of `HOLD_SAVED` and `holdSaved`, and H2's premise | `HOLD_SAVED` and `workflows.mjs`'s `holdSaved` no longer exist, so the file does not load | The premise still asserts the workflow's reader reads the activities' mark, now the typed one. H1 and H2's assertions are unchanged |
| `test/layer-boundaries.mjs` | `TEMPORAL_WORKFLOW`'s reviewed import, and `TEMPORAL_L3` | `workflows.mjs`'s import no longer names `ActivityFailure` or `TimeoutFailure`, and `card-steps.mjs` names `@temporalio/common` | `card-steps.mjs` gets its own reviewed import, `TEMPORAL_CARD_STEPS`, held to the same one-line rule |

`test/network-boundary.test.mjs` gains one import line and one reviewed-import row for
`TEMPORAL_CARD_STEPS`, and changes no existing line.

## Searches

The fault class is a saved hold told by searching a failure's message. Each search ran on the
worktree at e26cc3e9:

```text
$ git grep -n "closer was saved" -- src
src/scheduling/activities.mjs:676:   * decision already, so the hold stands (`R-FAIL-8`). Where either failed and the closer was saved,
src/scheduling/activities.mjs:697:    if (failures.length > 0) throw hold !== undefined && await saved(card) ? Object.assign(new Error('the hold\'s closer was saved', { cause: failures[0] }), { holdSaved: true }) : failures[0];
src/scheduling/card-steps.mjs:164: * limit a settle held is the first any settle held; where its closer was saved, recorded or not, it
src/scheduling/loop.mjs:42:const unsavedCloser = (failure) => (admissions(failure) && failure.unknown ? 'whether its closer was saved cannot be told' : 'its closer was not saved');
src/scheduling/workflows.mjs:175: * usage limit the role's settle held, where its closer was saved, has its notice from the settle
$ git grep -nE "message" -- src | grep -E "includes|match\(|startsWith|indexOf|RegExp|\.test\("
src/scheduling/activities.mjs:206:const ended = () => cancellationSignal().aborted && ['TIMED_OUT', 'NOT_FOUND'].includes(reading(() => cancellationSignal().reason?.message, undefined));
src/substrate/forge/read.mjs:567:    if (error.message.startsWith(named)) throw error;
src/substrate/forge/repository-write.mjs:93:  if (readable(message).includes('Required status check "')) return null;
src/substrate/forge/repository-write.mjs:109:  if (named === null && /\brate limit\b/i.test(ownWords(message))) return null;
src/substrate/forge/repository-write.mjs:131:    if (error.message.startsWith(named)) throw error;
src/substrate/providers/codex.mjs:162:      return typeof message === 'string' && message.includes('hit your usage limit');
src/workflow/transitions.mjs:460:      if (outcome.status === 'rejected' && [WORKSPACE_REFUSED, SCRATCH_REFUSED].includes(outcome.reason?.code)) return ownerEscalation(next, { class: 'card-local', category: 'ambiguous',
```

None is an instance. The first search's hits are comments; the error `answeredHolding` throws,
which the wrapper marks by its `holdSaved` field; and `loop.mjs`'s wording of a closer not saved,
which reads `admissions` and `unknown`, not a message. The second search's hits read an abort
reason, the forge's and Codex's own error text, and an error code; none tells a saved hold.
`tookMove` in `src/scheduling/activities.mjs` reads a failure's message for the column the board
took, not for a saved hold, so it is outside this card's class.

## Tests this card adds, and the defect each catches

| Test | Defect it catches |
|---|---|
| `test/card-steps.test.mjs`, P1 | An activity's application failure left wrapped, or an answer in a cancelled run returned |
| P2 | A timeout below the first link of a cause chain missed |
| P3 | A routed role's heartbeat timeout redone, a judge's step settled, or a cancelled run's groups left running |
| P4 | A judge's dispatch the Service ended settled a second time, or a withheld step not stopping the try |
| P5 | Retries going on past a failed retry, or out of the panel's order |
| P6 | `decide` skipped in a cancelled run no judge failed in, a held try's notice not asked after a failed `decide` or an escalation, or the wrong kept failure reported, a failed notice beside a failed `decide` or escalation included |
| P7 | A notice owed by a failure's wording rather than its mark, or none owed for a held try |
| P7, as the panel acts on it | `panelNext` asking `noticeOwed` without the tries or without the kept failures, so a held try or a marked judge's or `decide`'s failure goes without its notice |
| P8, the first test | The last hold kept instead of the first, or a saved hold left without its notice |
| P8, the second test | A hold not whole reported after a later failure, a cancellation not reported first, or a failed notice thrown at once instead of kept behind the hold's failure |
| P9 | A failed `decide`'s notice owed by its wording rather than its mark |
| `test/activities.test.mjs`, the hold-saved mark | The wrapper or the converter dropping the mark of a failure whose hold's closer was saved |
| `test/failures.test.mjs`, no details where no mark | The converter passing a detail other than a mark into the Service (`R-SAFE-14`) |

The P7 and P9 tests, and the activities test, are the acceptance's tests of the mark being read.
Each worded failure is the base's message for a saved hold with no mark, so a reader that searched
the message would owe a notice the tests refuse.

The one fact these tests read that a behaviour-keeping change could move is the mark's value:
renaming it keeps every behaviour. The three survivor receipts below change it, and each survives.
The P1 to P6 and P8 tests read nothing but the functions' answers.

## Mutations

Each is `npm run mutation:receipt` at e26cc3e9, base 060e67d6, run through the suite slot. In
each, the anchor was found once of once; the unmutated, mutant and restored runs exited 0, 1, 0 for
a kill and 0, 0, 0 for a survivor; the source's hash was the same before and after the run; and each
run named its tests rather than the file. Each run takes `--test-name-pattern` for the test it
names, so each counts one test, and two for the P7 and P9 pattern. The full receipts stay in the
maker's scratch records.

| Row | Function | Mutation | Status | The test failing, at its assertion |
|---|---|---|---|---|
| P1 | `acted` | the unwrap of an activity failure's cause to `failure` | killed | P1: "an activity failure caused by an application failure, cancelled false: the failure passed on" |
| P2 | `timeoutOf` | `cause = cause.cause` to `cause = undefined` | killed | P2: "a chain of 2, HEARTBEAT at 1" |
| P3 | `dispatchFailed` | the redo's `input.escalation === undefined` dropped | killed | P3: "a routed role's dispatchRole, timeout HEARTBEAT, cancelled false" |
| P4 | `judgingNext` | the settle's `last.value.ended === undefined` dropped | killed | P4: "made true, steps withheld [], ran true, ended true: the steps" |
| P5 | `retryNext` | the stop after a failed retry to `if (false)` | killed | P5: "first tries again,again, retries rejected [true,false]" |
| P6 | `panelNext` | `judged.length > 0 && cancelled` to `cancelled` | killed | P6: `judges failed [], decide {"fails":true,"cancelling":false}, escalation undefined, notice undefined, cancelled true, ended false: the steps` |
| P7 | `noticeOwed` | `failures.some(holdSaved)` to a search of each message | killed | P7: "decision move, held false, kept 1 with mark false" |
| P8 | `escalationNext` | the first hold's `.find` to the last's, `.findLast` | killed | P8, the first test: `tries 2, made [false,false], holds ["closed","unrecorded"], last escalate, settle to [false,false], owner to false: the answer` |
| P9 | `decideNoticeOwed` | `holdSaved(failure)` to a search of the message | killed | P9: "a failure carrying the mark" |
| the mark, wrapper | `leaving` | `details: held ? [MARKS.holdSaved] : undefined` to `details: undefined` | killed | the activities hold-saved mark test: "a hold decided: the failure's details after the converter" |
| the mark, converter | `errorToFailure` | the kept mark to `details: undefined` | killed | the activities hold-saved mark test: "a hold decided: the failure's details after the converter" |
| the mark, converter | `errorToFailure` | the kept mark to `details: error.details` | killed | the failures no-details test: "event-refused, details with no mark: its details" |
| survivor | `MARKS` | `'hold-saved'` to `'closer-saved'` | survived | `test/card-steps.test.mjs` P7 and P9 |
| survivor | `MARKS` | the same | survived | the activities hold-saved mark test |
| survivor | `MARKS` | the same | survived | the failures no-details test |

The first P1 receipt's anchor left `failure instanceof ActivityFailure &&` in place, so it also
turned a failure that is no activity failure into `false`. It was rerun with the whole expression as
its anchor; the row above is the rerun.

`npm run proof:diff -- test/failures.test.mjs` at e26cc3e9: the new test, which declared
`R-SAFE-12` there and declares `R-SAFE-14` at the head, has no verdict at the base, where the file
cannot import `MARKS` and `holdSaved`, and passes at e26cc3e9.

## Round 1's attack: the panel's notice choice and a kept notice failure

The pre-round-1 attacker found that no test drove `panelNext` with row P7's inputs: handing
`noticeOwed` no kept failures, or no tries, survived. It also found that the second P8 test proved a
kept notice failure only through a cancellation, which is reported first in either order, so
dropping `notice` from `KEPT` survived. The P7 test "as the panel acts on it" drives `panelNext`
over L2's hold or `move`, a held try or none, and the mark on a judge's failure, on `decide`'s, or
on neither. The second P8 test gains an unrecorded hold beside a notice failure that is no
cancellation.

Each is `npm run mutation:receipt` at 20f943d4, through the suite slot, with the anchor found once
of once, exits 0, 1, 0, the source's hash the same before and after, and one test counted:

| Mutation of `card-steps.mjs` | Status | The test failing, at its assertion |
|---|---|---|
| `noticeOwed({ decision, tries, failures: [] })` in `panelNext` | killed | P7 as the panel acts on it: "decide failed, held false, the mark on decide" |
| `noticeOwed({ decision, tries: [], failures: … })` in `panelNext` | killed | P7 as the panel acts on it: "decide move, held true, the mark on none" |
| `KEPT` to `['owner']` | killed | the second P8 test: "a failed notice is kept, and the hold's failure reported ahead of it" |

## Replay of the base's histories

In a scratch worktree at the base, 060e67d6, `test/card-workflow-host.test.mjs` ran through the
suite slot with one scratch line added to its replay test, which wrote the card histories it
replays to a file. It passed 132 of 132 tests, in 345 seconds on the maker's laptop. The head's
bundle, built by `workflowBundle` from the head's `workflows.mjs` and `failures.mjs`, then replayed
those 37 histories through `test/card-replay.mjs`: 37 `replayed` lines, each with `"error":null`,
and the process exited 0. The throwing workflow's histories are not the card workflow's, so they
were not replayed.

## Round 1's verdicts

### The P6 matrix and a notice failure beside another kept failure

Both judges found that the P6 matrix produced a failed notice only after L2 decided a hold. A held
try owes a notice after any decision, a failed `decide` and an escalation included, so a notice
failure can be kept beside a failed `decide` or a failed escalation write. Reversing
`...done.filter(failed)` in `panelNext`, or keeping a notice's failure only where L2 decided a hold,
survived. The P6 matrix now runs every combination over one more input, a try that held or none.
Where a try held, the notice is asked after `decide` whatever it answered, and its outcome ranges
over a failure, a cancellation and success, up to three kept failures in all. Each combination
asserts the steps and the run's end. The judges' probes are rows of it: a held try, L2's escalation,
its write failing and the notice failing, cancelled or not.

Each is `npm run mutation:receipt` at 8a08a9d9 with the anchor found once, through the suite slot:

| Mutation of `card-steps.mjs` | Status | The test failing, at its assertion |
|---|---|---|
| `...done.filter(failed)` to `...done.filter(failed).reverse()` | killed | P6: "try held true, judges failed [], decide {"fails":true,"cancelling":false}, escalation undefined, notice {"fails":true,"cancelling":false}, cancelled false, ended false: the first cancellation kept, else the first failure" |
| `...done.filter(failed)` to keep a notice's failure only where `decision?.action === 'hold'` | killed | P6: "try held true, judges failed [], decide {"fails":true,"cancelling":false}, escalation undefined, notice {"fails":true,"cancelling":true}, cancelled false, ended false: the first cancellation kept, else the first failure" |

The fault class, as the reviewer names it: deterministic panel tests that leave out a notice failure
beside another failure after the judges. `git grep -n 'panelNext(' -- test` at 8a08a9d9 finds two
hits, both in `test/card-steps.test.mjs`. Line 240 is the P6 matrix, now fixed. Line 367 is the P7
test "as the panel acts on it". It asserts only which steps come, not the failure a run ends with, so
it is not an instance. The architect's `git grep -nE 'panelNext|notice of decide' HEAD -- test`
finds those two and the import on line 13, nothing else.

### Replay of the base's histories, the worker scenes included

The 060e67d6 replay above covered only the histories `closed()` collects. The H1 and H2 tests read
theirs through `test/workers-scene.mjs`, which that replay did not see.

Under the PM's revision of 2026-12-27, item 18 excludes a history in which a failed `decide` or
judge carries the base's saved-hold suffix (`HOLD_SAVED`) with no typed mark. `git grep HOLD_SAVED
v0.3.0 -- src`, at the latest tag, finds nothing and exits 1.

I made a scratch worktree at the base, 1e8b532e, and installed its dependencies with `npm ci`. Two
scratch lines appended each history to a file as base64 protobuf: one in `closed()` of
`test/card-workflow-host.test.mjs`, one in `ran` of `test/workers-scene.mjs`. Each line was
tagged with whether the card bundle made it. `npm test -- --host test/card-workflow-host.test.mjs`
ran there through the suite slot and passed 129 of 129. It dumped 138 histories: 25 from
`closed()` and 109 from the worker scenes are the card workflow's, and 4 are the throwing
workflow's, which were not replayed.

The 134 card histories were replayed through `test/card-replay.mjs` twice: against a bundle built
by `workflowBundle` from the head's `workflows.mjs` and `failures.mjs`, and against one built from
the base's. Because the helper exits 0 on replay errors, each history's `replayed` JSON was read
and matched by run id:

| Bundle | Clean | With an error |
|---|---|---|
| The base's | 134 | 0 |
| The head's | 130 | 4 |

Every history outside the exclusion replays clean at the head. The four that do not are each
worker-scene histories inside it. In each, `decide` failed with the base's suffix and no details,
and the base then scheduled the hold's notice:

| Scene | `decide`'s failure, event | Its message | Details | Head's replay error | Base's next activity |
|---|---|---|---|---|---|
| `h1-unrecorded` | 68 | "activity decide failed; the worker's log holds why under log-…; its hold's closer was saved" | none | `[TMPRL1100] Nondeterminism error: Fail workflow machine does not handle this event: HistoryEvent(id: 72, UpsertWorkflowSearchAttributes)` | `holdNotice`, 73 |
| `h2` | 50 | the same, its own log id | none | the same, at `HistoryEvent(id: 54, UpsertWorkflowSearchAttributes)` | `holdNotice`, 55 |
| `h2-close` | 50 | the same, its own log id | none | the same, at event 54 | `holdNotice`, 55 |
| `h2-unrecorded` | 50 | the same, its own log id | none | the same, at event 54 | `holdNotice`, 55 |

In `h1-unrecorded`, a judge's `dispatchRole` also failed, at event 61. Its message carries no suffix.

## Host files at the head

Each ran on the maker's laptop at e26cc3e9 with `npm test -- --host <file>`, through the suite slot.
No host test is added, folded or removed.

| File | Tests | Passed | Seconds |
|---|---|---|---|
| `test/activities-host.test.mjs` | 4 | 4 | 34 |
| `test/card-workflow-host.test.mjs` | 132 | 132 | 346 |
| `test/dispatch-activities-host.test.mjs` | 15 | 15 | 299 |
| `test/doctor-temporal-host.test.mjs` | 8 | 8 | 4 |
| `test/merge-activity-host.test.mjs` | 6 | 6 | 72 |
| `test/temporal-connection-host.test.mjs` | 8 | 8 | 34 |
| `test/temporal-dev-server-host.test.mjs` | 6 | 6 | 4 |

The card workflow's host file replays every history it made at the head against the head's bundle,
and that test passed too.

## The new id, `R-SAFE-14`

`R-SAFE-12`'s own table admitted only "a type from a closed set, fixed wording with the run's ids,
a log id, or more than one of these" in a failure Rigger's code emits, and a requirement wins over
`ARCHITECTURE.md`. The owner ruled at 2119#8122307526 that the amended requirement takes a new id
and `R-SAFE-12` is withdrawn, as `docs/spec/requirements.md`'s preamble has it.

- The branch first merged `origin/main` at b31de87f, where `R-SAFE-13` is the highest requirement
  file and `R-SAFE-2` the highest retired `R-SAFE` row, so `R-SAFE-14` was free.
  `npm run check:ids` reports 0 findings at the head.
- `docs/spec/requirements/R-SAFE-14.md` is `R-SAFE-12.md` at the base with every `R-SAFE-12` read
  as `R-SAFE-14` (its `ABOUTME:` line, its row's id, the row's pointer to its table, and the
  table's heading) and its failures row given the card's pinned text.
- `R-SAFE-12.md` is deleted. Its row, as at the base, from `D41`, withdrawn 2026-12-27 and
  replaced by `R-SAFE-14`, closes the retired register's table, and its dimensions table follows
  the register's last. The date is the day of this commit; where the merge falls on a later day,
  that row's date is to change to it.
- Every `R-SAFE-12` under `src/` and `test/` now reads `R-SAFE-14`: one comment in
  `src/substrate/temporal.mjs`, and under `test/` seven `// proves` lines and five comments, in
  `test/activities-host.test.mjs`, `test/activities.test.mjs`, `test/card-workflow-host.test.mjs`,
  `test/failures.test.mjs` and `test/temporal-adapter.test.mjs`. Only the name changes in each
  line, under the card's "The new id" grant. `ARCHITECTURE.md`, `README.md` and `docs/guide.md`
  named none.
- `git grep -l R-SAFE-12` at the head names only files under `docs/journal/` and
  `docs/proposals/`, and `docs/spec/requirements-retired.md`.

At 19e3b738, the commit carrying the new id on top of the merge of main, each ran on the maker's
laptop through the suite slot:

| Run | Tests | Passed | Seconds |
|---|---|---|---|
| `npm test` | 11085 | 11083, with 2 todo | |
| `test/activities-host.test.mjs` | 4 | 4 | 34 |
| `test/card-workflow-host.test.mjs` | 129 | 129 | 308 |
| `test/dispatch-activities-host.test.mjs` | 15 | 15 | 312 |
| `test/doctor-temporal-host.test.mjs` | 8 | 8 | 4 |
| `test/merge-activity-host.test.mjs` | 6 | 6 | 73 |
| `test/temporal-connection-host.test.mjs` | 8 | 8 | 34 |
| `test/temporal-dev-server-host.test.mjs` | 6 | 6 | 4 |
| `test/temporal-adapter.test.mjs`, whose `// proves` moved | 8 | 8 | 1 |

`test/card-workflow-host.test.mjs` counts 129 here and 132 at e26cc3e9 because main's version of
the file, which the merge brought in, has fewer subtests; the merge changed none of this card's
lines in it. `npm run check:ids`, `check:references`, `lint:spec-style`, `matrix:check` and
`budget:instructions` each exited 0 on the same tree.

The merge's first commit attempt was refused by the commit hook: `test/attempt.test.mjs`'s "the
maker's L3 dispatch event names card 7" failed when the process-table read timed out after
5000 ms under load. It is unrelated to this card, and the second attempt passed the hook.

## The budget

CI's fast job on PR #2144 failed at `npm run budget:package`: 14,936 production lines against
14,900. Under the owner's ruling at 2119#8125380590 the card was revised, and this card raises L3's
row in `ARCHITECTURE.md`'s "Budgets" from 2,810 to 3,010 and the package total from 14,900 to
15,100, with the paragraph the card pins before the one on #2056. The 200 for each is the card's
judgment, not mine. Its premise is a measurement: `npm run budget:package` counts 14,864 lines at
`origin/main` `1e8b532e`, and card A adds 72 net.

After merging `origin/main` at `1e8b532e` (#2145 touched only `test/dispatch-activities-host.test.mjs`),
`npm run budget:package` in this worktree reports "14936 production lines, against a budget of
15100" and exits 0. That is 14,864 plus 72, so the merge added no production lines.
