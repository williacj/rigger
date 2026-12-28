<!-- ABOUTME: Journal for card #2122, D45 card C2: the audit of test/card-workflow-host.test.mjs under D45 rule 3, one row per base test, with its receipts and timings. -->

# #2122: test/card-workflow-host.test.mjs under D45 rule 3

## Branch and route

- Branch `rigger-2122`, which `rigger.config.mjs`'s topic rule `rigger-{number}` names.
- Kind `change` (label `type:change`), no `maker:codex` label: the maker is `engineer` on `claude`,
  by hand in the coordinator's session, so the change kind's judges are `reviewer` and `architect`,
  each on `codex` (`rigger.config.mjs`, `kinds.change`).
- The audit's base is card A's head d3a0b4b9 (`rigger-2119`), which holds #2116's merge 725faadd.
  The branch has card B (`rigger-2120`, c354e15a) and card A's later head (62d95791) merged in,
  because three removals rest on card B's step functions. Cards A and B then merged to `main`, and
  `main` at 3c22e539, with #2117, is merged in; it is the pull request's base.

## How each test was placed

ARCHITECTURE.md, "Testing Temporal components", says a workflow test proves wiring and needs one
execution for each sequence of activities, not one for each combination of a choice's inputs.

To find which executions were the same, a scratch copy of the base file, never committed, read
from the Service after the run each workflow execution's activities in order: each one's type and
whether it completed, failed, timed out or was cancelled, and how the run closed. Two executions
with the same list and the same close are "the same end" below.

A row was removed only where both of these held:

1. A kept execution reaches the same end, or the row waits out the same deadline on the same path.
2. What set the row apart is a choice a deterministic test holds, shown by a `killed` receipt.

A row whose end no other execution reaches stayed. So did a row whose distinguishing claim no
deterministic test was shown to hold: its receipt `survived`, and the row is kept live.
The `lineStop` value had no deterministic test at the base, so one is added
(`test/activities.test.mjs`).

The folded test starts no execution of its own. It reads the planted card's runs, which #2116's
test carries. `plant` is memoised so whichever of the two runs first carries the runs, under its
own `t`, and the other observes them. It reads the history again through the `temporal` CLI, its
own process, so the host tier's process-start guard (`test/suite-guard.cjs`) holds for it.

## One row per base test

Layers are those of ARCHITECTURE.md's "Testing Temporal components" table at the head. Line
numbers are the base's; rows 41 and 42 came with `main` (3c22e539). Receipt ids are in "Receipts".

The removals drop #2117's emptying assertions from rows 18, 21 and 36, under the owner's standing
`D33` rule 3 grant (1453#8105003036). The host rows kept still check, through the Service, the
removals the workflow schedules for a finished directory: row 1's whole path, the timeout
test's no-verdict and start-to-close rows (row 36), row 21's kept row, and rows 41 and 42.

| # | Base line | Test (base title, shortened) | Layer | Disposition | Claim held at the head, or what proves the removed claim |
|---|---|---|---|---|---|
| 1 | 303 | a card goes from Ready to merged … | integration | kept | A card's whole path through real activities, dispatches and runs: a second claim starting a second run, and live heartbeat settings read mid-run. No other execution reaches merged from Ready. |
| 2 | 348 | a worker killed during a maker's dispatch … | resilience | folded into the planted execution #2116's test carries | The planted card's second run kills a maker mid-dispatch. The folded test reads that run's history and asserts two maker dispatches, the first ended by `TIMEOUT_TYPE_HEARTBEAT`. The redo is P3, R01. |
| 3 | 365 | E1, E1b, E2, E5 and E6 … | resilience | kept; subtest "E6, its `decide` answering what the claim does not act on" removed | Each kept row is its own end: cancel or terminate during a dispatch, during a panel, past a heartbeat timeout, or during `decide`. The removed row ends as E6 does (`decide` cancelled); P1, R02. |
| 4 | 472 | E3 and E4 … | integration | kept | The Service's cancel meeting a forge call no heartbeat carries; each row is its own end. |
| 5 | 502 | a merge claim whose merge ends on its sixteenth refusal … | integration | kept as "a merge claim whose merge is refused for a conflict moves its card to Coding"; the gate row removed | The conflict row ends as the gate row did (`merge`, `settleMerge`). The gate's mark reaching the settle is S5, R40. The sixteen calls and the settle writing no column are `test/merge-activity.test.mjs`, which declares R-SCHED-171, as `test/lane.test.mjs` and `test/refused-merge.test.mjs` do, so this test now declares R-CONFLICT-1 alone. |
| 6 | 522 | F1, F2 and F3 … | integration | kept as "F1 and F3 …"; F2 removed | F1 and F3 are each their own failed close. F2's refused `decide` ends as row 8's run does (`decide` failed); its typed failure is P1, R03. |
| 7 | 572 | J1 and J2 … | integration | kept | The escalation answer reaching the forge through the panel, beside the other judges' real dispatches. |
| 8 | 658 | one card run's history holds … a non-determinism failure … | integration | kept | A non-determinism failure the SDK's core composes, which only a real worker and Service make. |
| 9 | 943 | the Service stores no planted marker … across a worker death | resilience | kept, its lines unchanged (#2116) | A real worker death and restart; the execution row 2 now shares. |
| 10 | 1024 | a start, a cancel request and a termination … carrying the identity … | integration | kept | The Service storing the identity each client call carries. |
| 11 | 1045 | every identity in the full history … | integration | kept | As row 10, on every event of a run's history, the worker's included. |
| 12 | 1058 | a run started through a client the SDK constructs with no identity … | integration | kept | The SDK's default identity as the Service stores it. |
| 13 | 1070 | every history this file made … replays … | replay | kept | Determinism of every history this file made, against its bundle. |
| 14 | 1151 | over the production claims, the engine counts a card claimed only where its run is open … | integration | kept | The engine's describe and start meeting runs in each state the Service holds. |
| 15 | 1182 | … already open starts no second run … | integration | kept | The Service's refusal of a second start. |
| 16 | 1201 | given concurrency 1 … | integration | kept | N against a run the Service holds open. |
| 17 | 1225 | a card-<n> run the production claims start carries the identity … | integration | kept | The claims' identity in the history, and the run's result reaching the engine. |
| 18 | 1283 | a card-<n> run's result names the column it left the card in … | integration | removed | Scripted activities, one run for each combination of answers. The column each names is S4 (`placedOf` and `dispatchingNext`), R42. The Service handing back the run's result is row 17's, and the line-stop rows' `result.value`. It declared no requirement (`D33` rule 3.2). #2117 added to it, on `main`, that only a maker's settle answering `review` has the workspace emptied; that is S3 in `test/card-steps.test.mjs` (`settledNext` answering `empty`), R44. |
| 19 | 1313 | a card-<n> run that closes failed … | integration | kept | The claims reading a failed run's own history. |
| 20 | 1354 | one process hosting the workers … | integration | kept | Both workers in one process over one set of activities. |
| 21 | 1410 | R-LOOP-50: … | integration | kept as one row, retitled; three rows removed and the peer row folded into row 30 | Kept: the exit code L1 recorded reaching `judge.failed`. "Exits 0" and "garbled" end as it does, and so does "runs past its time": L2's reading of each is `test/judge-answer.test.mjs`, R12 and R13. The peer row had P1's inputs; its assertions now stand in P1 (R06). #2117 added to each removed row, on `main`, that a judge whose settle read no verdict keeps its directory. That is `test/card-steps.test.mjs`'s "a judge's directory is finished with where its settle says so…" (`judgeFinished`), R45, and `test/finished-directory.test.mjs`'s "a judge's directory is kept … where its settle read no verdict of it or failed" (L2's split), R47. The kept row keeps #2117's check. |
| 22 | 1443 | R-LOOP-26 … | integration | kept | Two failures across two claims escalating once, only after the other judge settled. |
| 23 | 1467 | R-LOOP-27 … | integration | removed | Two claims, each ending as row 21's run. Comparing the heads is 1437 B4 B5, R15. |
| 24 | 1480 | R-LOOP-28 … | integration | removed | The same ends. The reset on a verdict is 1437 B6, R16. |
| 25 | 1497 | R-LOOP-29 and #1663 row I … | integration | removed | The same ends. The reset on an escalation is 1437 B8 and 1663 row I, R17. |
| 26 | 1556 | #1663 rows A, C, E, F and K … | integration | kept as "rows A and C", retitled; E, F and K removed | A and C are each an end no other execution reaches. E and F end as A does: 1663 rows E and F, R18. K ends `decide` failed, row 8's end: 1663 row K, R20. |
| 27 | 1617 | #1663 row B … | integration | removed | A's end. 1663 row B, R18. |
| 28 | 1633 | #1663 row D … | integration | kept | The one execution that dispatches the judge after an answered escalation. |
| 29 | 1654 | #1663 row J … | integration | removed | A's end. 1663 row J, R18. |
| 30 | 1700 | P1 to P3 … | integration | kept as "P1", retitled; P2 and P3 removed | P1: the panel's escalation beside a peer's refused record, now with row 21's peer-row assertions. P2 and P3 end as P1 does, a timeout in place of an exit. Their choices are P3 (R04) and P6 (R06). |
| 31 | 1754 | a merge through the card workflow, made or already made … | integration | kept, retitled; "the merge already made" removed | It ends as "made" does. An already-made merge removing and settling is S5, R41. |
| 32 | 1812 | A1 to A10 … | integration | kept; A3-lost, A5, A8 and A2-before-notice removed | A3-lost ends as A3 does: P5, R11. Its lost completion also had `settleJudge` reach a dispatch `dispatchRole` had already concluded; that L2 decides it once is the added concluded-once test's, R43. A5 ends as A6 does: L2's card-local refusal, R22. A8 ends as J1 does: R23b. A2-before-notice is A2's run; the close at the decision is R24. A9 is kept, and takes the line-stop S5 row's result check, which had A9's inputs. |
| 33 | 1957 | H1 and H2 … | integration | kept whole | Two H2 rows end as the first H2 row does. R25 and R26 `survived`: no deterministic test was shown to tell which refused record fails the run, or that a refused `admission.close` keeps the hold saved. The rows stay live. |
| 34 | 2039 | E1 to E8 routed … | integration | kept; E5 removed | E5 ends as E4 does. The role's non-zero exit is `test/escalation-role.test.mjs`, R27. |
| 35 | 2116 | R1 … | integration | kept; "its admission.close record and its notice refused" removed | That row ends as "its notice refused" does. The order of kept failures is P8, R29. "A status issue already open" is kept, because R28 `survived`. |
| 36 | 2234 | a judge's dispatch the Service ends by a timeout … | resilience | kept with three rows, retitled | Three real deadlines, each on its own path: a judge's heartbeat timeout with no verdict, a start-to-close timeout with a verdict, and the engine dying. Removed rows: a heartbeat timeout with a verdict (P3, R04); start-to-close tried again (P6, R05; L2 deciding the unstarted dispatch once as both `dispatchRole` and `settleJudge` reach it is the added concluded-once test's, R43); beside a refused peer (P6, R06); the two unstarted rows (R07); completion lost (R08). #2117 added to the removed verdict row, on `main`, that the judge's directory is emptied. That is `judgeFinished`'s test, R46, and `test/finished-directory.test.mjs`'s "a judge's directory is emptied once its settle read its verdict…", R48. The kept no-verdict and start-to-close rows keep #2117's checks. |
| 37 | 2375 | a card-<n> run whose claim ends at a line stop … | integration | kept as S6 with its line moved, retitled | S1/S2 and S3 had the same inputs as each other. S4 and the deleted rows end as S1 or S6 does. S5 had A9's inputs and joins row 32. `decide`'s `lineStop` for each code is the added test, R30, R31 and R33. |
| 38 | 2392 | a no-clock run over the production claims claims a card again … | integration | kept for a line moved, retitled | The deleted row was the same execution with the other code. The count is `test/claims.test.mjs`, R32; the value is the added test, R30. |
| 39 | 2447 | a no-clock run … its one memory … | integration | kept | One memory shared by the loop and both activity factories on a real worker. |
| 40 | 2470 | a no-clock run … leaves out the reviewer it ran … | integration | kept | The memory read across runs on the Service. |
| 41 | main | a card-<n> run whose emptying of the workspace fails, and whose emptying of a judge's directory times out … | integration | kept, outside this audit | #2117's, added on `main` after this audit's base. It overlaps no removed or folded test. |
| 42 | main | a card-<n> run cancelled during an emptying ends cancelled … | resilience | kept, outside this audit | #2117's, as row 41. |

Counts over the audit's 40 rows: 33 kept, 1 folded (row 2), 6 removed whole (rows 18, 23, 24, 25,
27 and 29). The kept tests also lost subtests, listed in their rows. Rows 41 and 42, `main`'s, are
kept.

## Tests this change adds

By file and title, against the base:

- Each retitled host test: rows 5, 6, 21, 26, 30, 31, 36, 37 and 38.
- Row 2's test, which moved below row 9's but kept its title.
- In `test/activities.test.mjs`, "`decide`'s stop for a workspace refused because its line of work
  moved or was deleted names that code as `lineStop`, and a stop for a branch refused names none".
- In `test/dispatch-activities.test.mjs`, "a judge's dispatch that never started is concluded once:
  a settle of it after `dispatchRole` concluded it answers the same and has L2 decide nothing
  more".

Each retitled host test keeps its `D29` rule 11 declaration. Its claim is the one its row above
names.

| Test | Defect it catches | Discrimination |
|---|---|---|
| The `lineStop` test | `decide` stores the wrong `lineStop`: none for a line deleted, or one for a branch refused. The engine would then claim a card again that it should set aside, or set aside one it should claim. | R30, R31 and R33 are each `killed`. It reads only `decide`'s stored answer, and each field of that answer is fixed by R-FAIL-8's stop and its code. |
| The concluded-once test | `concluded` concludes a judge's unstarted dispatch again when `settleJudge` reaches it after `dispatchRole` did. L2 then counts one failure twice and holds a card it should try once more. Rows 32 and 36 removed the only tests of this. | R43, `killed`: the settle answers `held` where `again` was concluded. It drives the activities over the worlds the file already uses, and its expected `again` follows from `R-FAIL-2`'s one more try. |
| Row 2's folded test | The maker's redo after a heartbeat timeout missing from a real run. | R01, `killed`, on P3. |

Each other added title's assertions were the base's, or were moved from a removed row with the
same inputs: row 21's peer row into P1, and S5's result into A9. Their receipts are the rows'
above.

## Receipts

Each was taken by `npm run mutation:receipt`, one at a time, at a80a15d9, the merge of `main`
3c22e539, whose source and test files equal the head's; the tool's base was 3c22e539, the merge
base with `main`. Every anchor was found once, every mutant ran its target tests, and every
restored run exited 0. "Failed" names the last two tests the mutant failed. R44 to R48 are the
emptying claims #2117 added to rows 18, 21 and 36.

| Id | Source | Mutation | Test | Status |
|---|---|---|---|---|
| R01-killed | `src/scheduling/card-steps.mjs` | `` if (type === 'HEARTBEAT' && input.judge === undefined && input.escalation === undefined… `` → `` (removed) `` | `test/card-steps.test.mjs` ``^P3:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: P3: a dispatch that failed passes a failure on with no timeout, end… |
| R02-e6 | `src/scheduling/card-steps.mjs` | `` if (cancelled) return { step: 'throw', failure: new CancelledFailure(`${run} was cancel… `` → `` (removed) `` | `test/card-steps.test.mjs` ``^P1:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: P1: an activity's failure caused by an application failure leaves u… |
| R03-f2 | `src/scheduling/card-steps.mjs` | `` failure instanceof ActivityFailure && failure.cause instanceof ApplicationFailure ? fai… `` → `` failure `` | `test/card-steps.test.mjs` ``^P1:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: P1: an activity's failure caused by an application failure leaves u… |
| R04-settle-judge | `src/scheduling/card-steps.mjs` | `` if (name === 'dispatchRole' && input.judge !== undefined) return { step: 'settle-judge'… `` → `` (removed) `` | `test/card-steps.test.mjs` ``^P3:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: P3: a dispatch that failed passes a failure on with no timeout, end… |
| R05-stc-again | `src/scheduling/card-steps.mjs` | `` if (tries.some((each) => each.value?.ended === 'START_TO_CLOSE')) return { step: 'throw… `` → `` (removed) `` | `test/card-steps.test.mjs` ``^P6:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: P6: a panel asks `decide` unless a judge failed in a cancelled run,… |
| R06-peer | `src/scheduling/card-steps.mjs` | `` const kept = [...judged, ...done.filter(failed)]; `` → `` const kept = [...done.filter(failed)]; `` | `test/card-steps.test.mjs` ``^P6:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: P6: a panel asks `decide` unless a judge failed in a cancelled run,… |
| R07-unstarted | `src/scheduling/activities.mjs` | `` if (stopping.aborted) throw Object.assign(new Error(`${what} started nothing, because t… `` → `` (removed) `` | `test/dispatch-activities.test.mjs` ``^a dispatch cancelled before it starts`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: a dispatch cancelled before it starts, while L1 ends what an earlie… |
| R08-lost | `src/scheduling/activities.mjs` | `` if (ran?.pending === undefined) return { outcome: 'left' }; `` → `` return { outcome: 'left' }; `` | `test/scratch-ends.test.mjs` ``^a settle of a judge`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: a settle of a judge's dispatch that waits for its outcome acts on i… |
| R11-a3-lost | `src/scheduling/card-steps.mjs` | `` first.value.outcome === 'again' `` → `` false `` | `test/card-steps.test.mjs` ``^P5:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: P5: where no first try failed or escalated, each judge whose first … |
| R12-unreadable | `src/workflow/judges.mjs` | `` (result.timedOut \|\| (!readable && result.usageLimit === undefined)) `` → `` (result.timedOut \|\| false) `` | `test/judge-answer.test.mjs` ``^1437 A`` | killed, anchor 1/1, mutant ran 15, restored run exit 0; failed: 1437 A3 A4 A8 A10 A11: each remaining settled outcome records only …; 1437 A1 result: a completed nonzero judge still fails when L1 also … |
| R13-past-time | `src/workflow/judges.mjs` | `` (result.timedOut \|\| (!readable `` → `` ((!readable `` | `test/judge-answer.test.mjs` ``^1437 A`` | killed, anchor 1/1, mutant ran 15, restored run exit 0; failed: 1437 A5: timeout with a readable verdict records the failure before… |
| R15-loop27 | `src/workflow/judges.mjs` | `` event.event === 'judge.failed' && event.role === role && event.head === head && event.d… `` → `` event.event === 'judge.failed' && event.role === role && … `` | `test/judge-dispatch.test.mjs` ``^1437 B4`` | killed, anchor 1/1, mutant ran 3, restored run exit 0; failed: head; 1437 B4 B5: fresh invocations at a changed head or acceptance do no… |
| R16-loop28 | `src/workflow/judges.mjs` | `` event.event === 'review.escalate' \|\| (event.event === 'marker.read' `` → `` event.event === 'review.escalate' \|\| (false `` | `test/judge-dispatch.test.mjs` ``^1437 B6`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: 1437 B6: a readable verdict between two fresh failure invocations r… |
| R17-loop29 | `src/workflow/judges.mjs` | `` findLastIndex((event) => event.event === 'review.escalate' \|\| `` → `` findLastIndex((event) => `` | `test/judge-dispatch.test.mjs` ``^1437 B8`` | killed, anchor 1/1, mutant ran 3, restored run exit 0; failed: maker; 1437 B8: a recorded loop or maker escalation separates fresh judge … |
| R17-row-i | `src/workflow/judges.mjs` | `` findLastIndex((event) => event.event === 'review.escalate' \|\| `` → `` findLastIndex((event) => `` | `test/judge-dispatch.test.mjs` ``^1663 row I`` | killed, anchor 1/1, mutant ran 5, restored run exit 0; failed: raised by a maker quoting an earlier judge-failure escalation's rea…; 1663 row I: a refused escalation of another kind between two judge … |
| R18-row-b | `src/workflow/escalation.mjs` | `` if (stage === 'review') return judgeFailure(escalation, events.slice(0, at)) ? { retry,… `` → `` if (stage === 'review') return undefined; `` | `test/judge-dispatch.test.mjs` ``^1663 row B`` | killed, anchor 1/1, mutant ran 3, restored run exit 0; failed: the comment made, but reported refused; 1663 row B: an escalation whose comment was made but whose move was… |
| R18-row-e | `src/workflow/escalation.mjs` | `` if (stage === 'review') return judgeFailure(escalation, events.slice(0, at)) ? { retry,… `` → `` if (stage === 'review') return undefined; `` | `test/judge-dispatch.test.mjs` ``^1663 row E`` | killed, anchor 1/1, mutant ran 3, restored run exit 0; failed: acceptance; 1663 row E: a refused escalation is escalated again after the head … |
| R18-row-f | `src/workflow/escalation.mjs` | `` if (stage === 'review') return judgeFailure(escalation, events.slice(0, at)) ? { retry,… `` → `` if (stage === 'review') return undefined; `` | `test/judge-dispatch.test.mjs` ``^1663 row F`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: 1663 row F: a refused escalation is escalated again after a verdict… |
| R18-row-j | `src/workflow/escalation.mjs` | `` if (stage === 'review') return judgeFailure(escalation, events.slice(0, at)) ? { retry,… `` → `` if (stage === 'review') return undefined; `` | `test/judge-dispatch.test.mjs` ``^1663 row J`` | killed, anchor 1/1, mutant ran 3, restored run exit 0; failed: after the comment and before the move; 1663 row J: an engine stopped mid-escalation leaves a card the next… |
| R20-row-k | `src/workflow/facts.mjs` | `` throw new Error(`L2 could not read the event record ${record.stream ?? ''} for card ${n… `` → `` return []; `` | `test/judge-dispatch.test.mjs` ``^1663 row K`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: 1663 row K: a refused escalation with the event record unreadable i… |
| R22-a5 | `src/workflow/next-action.mjs` | `` const cardLocal = [WORKSPACE_REFUSED, BRANCH_ELSEWHERE, SCRATCH_REFUSED].includes(what.… `` → `` const cardLocal = [BRANCH_ELSEWHERE, SCRATCH_REFUSED].inc… `` | `test/activities.test.mjs` ``^each reason code`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: each reason code the Service may store is one L2 answers, every act… |
| R24-a2-waiting | `src/scheduling/activities.mjs` | `` if (hold !== undefined) {       try {         await closed(card, hold); `` → `` if (false) {       try {         await closed(card, hold); `` | `test/activities.test.mjs` | killed, anchor 1/1, mutant ran 27, restored run exit 0; failed: the hold L2 answers for two attempts that failed the same way leave…; a decision whose record the sink refuses leaves, once through Rigge… |
| R27-e5 | `src/workflow/transitions.mjs` | `` if (outcome.value.exit !== 0) return ownerEscalation(current, { category: 'ambiguous', … `` → `` (removed) `` | `test/escalation-role.test.mjs` ``^a role exiting non-zero`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: a role exiting non-zero goes to the owner as a loop ambiguity witho… |
| R29-r1-both | `src/scheduling/card-steps.mjs` | `` const kept = [...unheld, ...[owner, noticed].filter((each) => each !== undefined && fai… `` → `` const kept = [...[owner, noticed].filter((each) => each !… `` | `test/card-steps.test.mjs` ``^P8:`` | killed, anchor 1/1, mutant ran 2, restored run exit 0; failed: P8: a hold not whole is reported ahead of a failed escalation to th… |
| R30-line-deleted | `src/scheduling/activities.mjs` | `` lineStop: next.action === 'stop' && [LINE_MOVED, LINE_DELETED].includes(next.failure?.c… `` → `` lineStop: next.action === 'stop' && [LINE_MOVED].includes… `` | `test/activities.test.mjs` ``names that code as`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: `decide`'s stop for a workspace refused because its line of work mo… |
| R31-branch-refused | `src/scheduling/activities.mjs` | `` lineStop: next.action === 'stop' && [LINE_MOVED, LINE_DELETED].includes(next.failure?.c… `` → `` lineStop: next.action === 'stop' ? next.failure?.code : u… `` | `test/activities.test.mjs` ``names that code as`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: `decide`'s stop for a workspace refused because its line of work mo… |
| R32-line-count | `src/scheduling/loop.mjs` | `` return count > 1; `` → `` return false; `` | `test/claims.test.mjs` ``first stop for its line of work`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: a card-<n> run's first stop for its line of work moved or deleted i… |
| R33-line-schema | `src/scheduling/activities.mjs` | `` lineStop: among([LINE_MOVED, LINE_DELETED]), `` → `` lineStop: among([LINE_MOVED]), `` | `test/activities.test.mjs` ``names that code as`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: `decide`'s stop for a workspace refused because its line of work mo… |
| R23b-a8 | `src/workflow/judges.mjs` | `` if (directory?.status === 'rejected' && [WORKSPACE_REFUSED, SCRATCH_REFUSED].includes(d… `` → `` if (directory?.status === 'rejected' && [WORKSPACE_REFUSE… `` | `test/environment-retry.test.mjs` ``^a judge scratch refusal remains|^a judge's scratch directory refused under R-WORK-26|^two real judge scratch refusals`` | killed, anchor 1/1, mutant ran 3, restored run exit 0; failed: a judge scratch refusal remains SCRATCH_REFUSED and escalates its c…; a judge's scratch directory refused under R-WORK-26 is not withheld… |
| R40-gate | `src/scheduling/card-steps.mjs` | `` , ...(merged.gateBehind ? { gateBehind: true } : {}) `` → `` (removed) `` | `test/card-steps.test.mjs` ``^S5:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: S5: a merge claim settles only a merge merged, already merged or re… |
| R41-already | `src/scheduling/card-steps.mjs` | `` if (last.step === 'merge' && merged.outcome !== 'refused') return { step: 'remove' }; `` → `` if (last.step === 'merge' && merged.outcome === 'merged')… `` | `test/card-steps.test.mjs` ``^S5:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: S5: a merge claim settles only a merge merged, already merged or re… |
| R42-placed | `src/scheduling/card-steps.mjs` | `` else if (each.step === 'settle' && each.value.outcome === 'review') at = 'review'; `` → `` (removed) `` | `test/card-steps.test.mjs` ``^S4:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: S4: the result names as `to` the column the last of the claim's cha… |
| R43-concluded | `src/scheduling/activities.mjs` | `` if (ran.concluded?.dispatch !== outcome.dispatch) ran.concluded = `` → `` ran.concluded = `` | `test/dispatch-activities.test.mjs` ``concluded once`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: a judge's dispatch that never started is concluded once: a settle o… |
| R44-review-empty | `src/scheduling/card-steps.mjs` | `` if (outcome === 'review') return 'empty'; `` → `` (removed) `` | `test/card-steps.test.mjs` ``^S3:`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: S3: the maker's settle answering `review` has the finished director… |
| R45-finished-always | `src/scheduling/card-steps.mjs` | `` export const judgeFinished = (settled) => settled.finished === true; `` → `` export const judgeFinished = () => true; `` | `test/card-steps.test.mjs` ``is finished with where its settle says so`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: a judge's directory is finished with where its settle says so, what… |
| R46-finished-never | `src/scheduling/card-steps.mjs` | `` export const judgeFinished = (settled) => settled.finished === true; `` → `` export const judgeFinished = () => false; `` | `test/card-steps.test.mjs` ``is finished with where its settle says so`` | killed, anchor 1/1, mutant ran 1, restored run exit 0; failed: a judge's directory is finished with where its settle says so, what… |
| R47-kept-split | `src/workflow/judges.mjs` | `` ...(readable ? { finished: true } : {}) `` → `` finished: true `` | `test/finished-directory.test.mjs` ``kept, with nothing printed or recorded of it, where its settle read no verdict`` | killed, anchor 1/1, mutant ran 11, restored run exit 0; failed: a verdict for another acceptance; a judge's directory is kept, with nothing printed or recorded of it… |
| R48-emptied-split | `src/workflow/judges.mjs` | `` ...(readable ? { finished: true } : {}) `` → `` ...({}) `` | `test/finished-directory.test.mjs` ``emptied once its settle read its verdict`` | killed, anchor 1/1, mutant ran 8, restored run exit 0; failed: the verdict escalates the card; a judge's directory is emptied once its settle read its verdict, ho… |

R25, R26 and R28 `survived` at 5e06292f. Their rows were restored, as row 33 and row 35 say, and
are not in the table. So was R21, the first anchor tried for A9: it was not on A9's path, and A9 is
kept. R23, the first anchor tried for A8, also `survived`; R23b took its place.

## Requirements

Every requirement a base test declared is still declared at the head. The file no longer declares
R-LOOP-27, R-LOOP-28 or R-LOOP-29, and row 5's test no longer declares R-SCHED-171. Each is
declared by a test in `test/judge-dispatch.test.mjs` or `test/merge-activity.test.mjs` that passes
at the head, and each of those is named with its receipt above (`D33` rule 3.3.1). The added tests
declare R-FAIL-8 and R-FAIL-2. The regenerated `docs/derived/test-matrix.md` shows each of these.

## #2116's lines

`git blame` at the base, over every line this branch's diff of the file removes or changes, names
no line from #2116's commit e709fe63. The planted-run helper was renamed `carryPlanted` and a
memoising `plant` added beside it. #2116's call `const exported = await plant(t);` is unchanged.

## Timing

Measured on one host, a laptop: Apple M4 Pro, macOS 27.2.1, Node 26.13.0, npm 11.20.0. Each run
used the same command through the coordinator's suite slot, and the figure is the runner's own
`duration_ms`. The slot's wait is not counted.

| Ref | Command | Tests (top-level / all) | `duration_ms` |
|---|---|---|---|
| d3a0b4b9 (base) | `npm test -- --host test/card-workflow-host.test.mjs` | 40 / 129 | 305801 |
| b2c953d3 (head's source and tests) | `npm test -- --host test/card-workflow-host.test.mjs` | 34 / 82 | 131616 |
| 3c22e539 (`main`, the pull request's base) | `npm test -- --host test/card-workflow-host.test.mjs` | 42 / 131 | 304596 |
| a80a15d9 (head's source and tests, `main` merged) | `npm test -- --host test/card-workflow-host.test.mjs` | 36 / 84 | 135935 |

That is a measurement, on a laptop, of one run at each ref. The cut is about 57 per cent at the
audit's base (305.8 s to 131.6 s), and about 55 per cent against `main` (304.6 s to 135.9 s). The
heaviest kept tests each hold one real deadline on their own path: row 36 (about 30 s), row 3's E5
(about 18 s of row 3's 22 s), row 9 (about 12 s) and row 8 (about 11 s).

## Searches

The acceptance names no test fault class. The attacker's blocking finding names one: a once-only
guard in `src/scheduling/activities.mjs` whose only test was a removed live row. The search, at
8d25a620, was
`grep -nE "\?\?=|\.dispatch !==|\.dispatch ===|already|once" src/scheduling/activities.mjs`,
leaving out comments and messages. It has three guard hits:

- Line 384, `concluded`'s `ran.concluded?.dispatch !== outcome.dispatch`: the finding. The added
  test now covers it, R43.
- Line 640, `hold.notice ??=`, the hold's notice made once: not an instance. Its mutant is `killed`
  by the head's host file in row 35's R1 test, among them its kept rows "a status issue already
  open" and "its notice refused".
- Line 1123, `held.panel[role] ??=`, a judge's panel entry kept across its dispatches: not an
  instance. Its mutant, applied by hand, fails a judge-directory test in
  `test/judge-dispatch.test.mjs`.

The other searches above are evidence only:

- One activity-sequence dump of the base.
- A count of each helper's uses after the edits.
- The blame over removed lines.

## Orphaned helper code deleted

The card's revised "Lands in" admits deletions from `test/workers-process.mjs` of what this card's
removals orphan, and nothing else. Each deletion below is code no test at the head calls, with the
removed test that last called it:

| Deleted from `test/workers-process.mjs` | Last called by |
|---|---|
| `UNMADE['line deleted']`, and its `LINE_DELETED` import | Row 37's S1/S2, S3 and S6 rows for a line deleted, and row 38's deleted row |
| `UNMADE['branch refused']`, and its `BRANCH_REFUSED` import | Row 37's S4 row |
| The `scratch` option, its refusal under `R-WORK-26`, and the `SCRATCH_REFUSED` import | Row 32's A8 |
| The `mergedFirst` option and the forge read that merged the pull request | Row 31's "the merge already made" |
| The `<role>.stopped` file a held role wrote once its dispatch was stopped | Row 36's two rows for a timeout before the judge's process started |

`UNMADE['escalation not made']` has no caller at the base either, so it is not this card's
orphan and stays.
