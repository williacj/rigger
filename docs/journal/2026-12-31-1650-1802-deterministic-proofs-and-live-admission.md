<!-- ABOUTME: Card 1802's journal: the two causes proven on the card workflow in-process, the live tests kept and their D45 rule 3.5 record, the elapsed times, and the receipts. -->

# #1802 — deterministic proofs on the card workflow, and D45's record for the live ones

Route: branch `rigger-1802`, the topic rule `rigger-{number}` in `rigger.config.mjs`; kind `change`;
finished by hand after the third round. The kind's judges are `reviewer` and `architect`, on `codex`.
No source, requirement or authored document changed. The acceptance is the one revised on 2026-12-31,
digest `e18b540b57681bb7445ffb4a80ddbfbf7021b61fb888457f3fbaaa45f43f5032`.

Code commit, `f7810b7b` below: `f7810b7bb14b7533fe9f38ca631c32074014ba9a`. After it come
the journal and one commit that adds two comments, `D29` rule 11's declarations, above host tests of
this branch in `escalation-loop-host.test.mjs` and `escalation-once-host.test.mjs` that lacked them.

## The live tests against D45 rule 3

E9 to E14 at `e1ce31dd` each ran both causes on the dev server. Read against rules 3.1 to 3.4:

| Test at `e1ce31dd` | What failed | Now |
|---|---|---|
| E9, a maker that delivered nothing | 3.2. Its run schedules the activities E1's run does, in the same order, traced from both (below). Only the cause differed. | removed; deterministic |
| E10, a judge that failed twice | none. No other execution in the file reaches a role from a panel. | kept, joined with E11 |
| E11 | 3.3. Its first runs repeated E9's and E10's inputs to the same end. The maker's case also failed 3.2, as E9. | the judge's case kept and E10 observed on it; the maker's case deterministic |
| E12 | 3.3. The same runs as E11's, started by another engine start. What the next start picks is Rigger's decision. | removed; deterministic |
| E13 | 3.4 for its second cause: both waited out the routed role's heartbeat timeout. 3.3 for its last start, whose runs repeated E11's. | the judge's case kept, ending where the stopped run closes; both causes deterministic |
| E14 | 3.1 and 3.2. A refused routing comment, what the record then holds and what the next pull answers are all Rigger's decisions. | removed; deterministic |

The trace came from a disposable copy of `f7810b7b` that printed the scheduled activity types of E1's
run and of the maker's run in `test/card-run-escalation.test.mjs`. Both printed:
`decide changeColumn prepareWorkspace decide dispatchRole settleMaker escalate prepareWorkspace dispatchRole settleRole`.

The removed tests were this branch's own and never on `main`.

## D45 rule 3.5's record

**E10 and E11**, one test and one engine run in `test/card-workflow-host.test.mjs`:

- Layer: integration.
- What no cheaper layer proves: the workflow's code, on a real worker, takes a panel's escalation
  through the role's directory, dispatch and settle in one run. The Service then hands that run's
  result, `retake` included, to an engine a clock trigger keeps up, which starts the card's next run.
- Execution: its own. No other execution in the file has a failing judge's escalation go to a role.
  E10 and E11 share it. The runs before and after the routed one, a judge failing once and the
  escalation to the owner, are steps to and from it, and no other test's.

**E13**, in the same file:

- Layer: resilience.
- What no cheaper layer proves: with the engine killed during a routed role's dispatch, the Service
  ends the dispatch by its heartbeat timeout and does not give it to the restarted worker. The start
  that finds the run open begins no second run, and sees the first close failed.
- Execution: its own. No other execution in the file waits out a routed role's heartbeat timeout;
  the others end a maker's or a judge's dispatch. It cannot share E10's, whose role must end.

**E9, E12 and E14** are no longer live, so rule 3.5 asks nothing of them.

**Elapsed time.** Host tier, on the macOS host (macOS 27.2.1, arm64, Node 26), one run at a time in the
host's one suite slot, base and head alternating, with nothing else of this work running. Command:
`npm run test:host -- test/card-workflow-host.test.mjs`. The figure is the runner's `duration_ms`.

| Ref | First run | Second run | Result |
|---|---|---|---|
| base `d2efe5bb`, `D29` rule 11's | 119.5 s | 121.0 s | exit 0, 83 of 83 pass, both times |
| head `f7810b7b` | 131.5 s | 132.9 s | exit 0, 85 of 85 pass, both times |

The two tests add about 12 s, of which E13's heartbeat timeout is 10 s. In a run of those two alone,
E10 and E11 took 1.7 s and E13 11.0 s.

## The deterministic proofs

`test/card-run-escalation.test.mjs` runs the engine's loop. Its claims double answers each `card-<n>`
run by `cardRun` in `test/card-run.mjs`: L3's real activities, in Temporal's mock activity
environment, in the order the choices in `src/scheduling/card-steps.mjs` give. L1 is doubled at the
handles `workerActivities` takes. `cardRun` copies the wiring of `src/scheduling/workflows.mjs`, so
it does not prove that wiring. E10 ties it: the Service's history and the deterministic run must both
equal `ROUTED_JUDGE_RUN`.

| Test: "on the card workflow, …" | Item | Defect it catches |
|---|---|---|
| each of the two causes dispatches the named role once | 1, 2 | The escalation goes to the owner, or moves or labels the card. |
| the role the `escalate` activity routes a maker … to | 5 | The activity hands L2 the escalation without the workspace, so the role gets no path. |
| one run a clock trigger keeps up | 8 | The run sets the card aside, or sends it to the role again. |
| the next start dispatches | 9 | The next start leaves the card out, or takes it up at other work, another head or acceptance. |
| a stop after the routing comment | 11 | The next start sends the card to the role after all. |
| a refused routing comment | 12 | The next start does not escalate, or changes the category or reason. |
| E10 and E11 (live) | 2, 8 | The workflow does not take a panel's escalation to the role, or loses `retake` on the way to the engine. |
| E13 (live) | 11 | The Service gives a dead engine's routed role to the next worker. |

All but the item 5 test run both causes, and E10, E11 and E13 the judge's. Item 1's unreadable
pull requests stay proven on the older loop, in `test/judge-dispatch.test.mjs`.

## Mutation receipts

Each by `node scripts/mutation-receipt.mjs` at `f7810b7b`, in the tool's own disposable copy. Every
anchor was found once, every restored source's hash equalled the original's, and every failure below
was an assertion. Counts and exits are original, mutant, restored. "Det" is
`test/card-run-escalation.test.mjs`, "Live" `test/card-workflow-host.test.mjs`.

| Id | Source | Anchor → replacement | Test and pattern | Status | Counts | Exits |
|---|---|---|---|---|---|---|
| M1 | `src/scheduling/activities.mjs` | `await l2.routed(item, answer)` → `await l2.routed(item, { ...answer, workspace: undefined })` | Det, `holding the usable path` | killed | 1, 1, 1 | 0, 1, 0 |
| M2 | `src/workflow/escalation.mjs` | `return routedBefore(comments) ? OWNER : configured;` → `return OWNER;` | Det | killed | 16, 16, 16 | 0, 1, 0 |
| M3 | `src/workflow/escalation.mjs` | `(comments) => comments.some(` → `(comments) => !comments && comments.some(` | Det | killed | 16, 16, 16 | 0, 1, 0 |
| M4 | `src/scheduling/activities.mjs` | `, ...(ended?.retake ? { retake: true } : {})` → nothing | Det | killed | 16, 16, 16 | 0, 1, 0 |
| M5 | `src/workflow/escalation.mjs` | `escalation itself, and gives this reason:` → `escalation itself, for this reason:` | Det | survived | 16, 16, 16 | 0, 0, 0 |
| M6 | `src/workflow/escalation.mjs` | `event.event === 'escalation.route-refused') ? { retry } : undefined;` → the same with `? undefined : undefined;` | Det | killed | 16, 16, 16 | 0, 1, 0 |
| M7 | `src/workflow/escalation.mjs` | `'Rigger gave this reason:'` → `'Rigger gave the reason:'` | Det | survived | 16, 16, 16 | 0, 0, 0 |
| L1 | `src/workflow/escalation.mjs` | as M2 | Live, `E10 and E11\|E13` | killed | 2, 2, 2 | 0, 1, 0 |
| L2 | `src/scheduling/activities.mjs` | as M4 | Live, `E10 and E11` | killed | 1, 1, 1 | 0, 1, 0 |
| L3 | `src/scheduling/activities.mjs` | `dispatchRole: Object.freeze({ ...SETTLES, startToCloseTimeout: BEYOND }),` → the same with `retry: { maximumAttempts: 2 }` | Live, `E13` | killed | 1, 1, 1 | 0, 1, 0 |
| L4 | `src/workflow/escalation.mjs` | as M7 | Live, `E10 and E11\|E13` | survived | 2, 2, 2 | 0, 0, 0 |

What each mutant did, and what failed:

- M1 is the reviewer's: the role's instruction loses its Workspace line. `the instruction holds the
  workspace's path`.
- M2 and L1 send both causes to the owner. Every Det test failed, for each cause; L1 failed `E10: the
  role ran` and `the run closed before the role was prepared`.
- M3 forgets the earlier visit. The clock-held, next-start and stop tests failed, for each cause, on
  `the next ambiguity goes to the owner`, `'pm' !== 'owner'`.
- M4 and L2 drop `retake`. The clock-held test failed for each cause on `the same run dispatches the
  … again`; L2 on `E10: the run's result has a clock-held engine take the card again`.
- M6 has the next start ignore the refusal. The refused-comment test failed for each cause on `the
  next ambiguity goes to the owner`.
- L3 has the Service try the dead engine's dispatch again. `the Service ended the role's dispatch by
  its heartbeat timeout`, `undefined !== 4`.
- M5 changes the wording that introduces the reason in the role's instruction, which the item 5 and
  next-start tests read. M7 and L4 change the second line of the routing comment, which the others
  and E13 read from the fake forge. No card, requirement or title fixes either wording. E10 and E11
  read no fact either receipt changes.

## `proof:diff`

Base `d2efe5bb`, head `f7810b7b`. `card-run-escalation.test.mjs` at `--timeout 120`: base exit 1, head exit 0,
16 tests each. The ten subtests and the item 5 test: base `fail`, head `pass`, `proves`. The five
parent rows have no verdict at the base, because their subtests failed there.
`card-workflow-host.test.mjs` at `--timeout 1500`: base exit 1, head exit 0, 85 tests each. E10 and E11,
and E13: base `fail`, head `pass`, `proves`.

## The searches

- The unproven workspace handoff's class, a required case proven on one path only.
  `grep -n "proves R-ESCALATE-3[78]" test/*.test.mjs`, read against the acceptance's preamble. Items 1,
  2, 8, 9, 11 and 12 have the older loop's tests in `judge-dispatch.test.mjs` and the card workflow's
  in the table above. Item 5 has `escalation-once-host.test.mjs` and its deterministic test. No other
  item asks for both paths.
- The live tests' class, one failing a condition of `D45` rule 3.
  `git diff d2efe5bb f7810b7b -- test | grep "^+// Host reason"`. Two hits in the file that reaches the dev
  server, E10 and E11, and E13, both recorded above. The branch's other added host tests, in
  `escalation-loop-host.test.mjs` and `escalation-once-host.test.mjs`, reach no dev server and name no
  real deadline, so rule 3 does not bind them. They held no declaration at `f7810b7b`, and now do.
