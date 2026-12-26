ABOUTME: The maker's record of card #2008: polling while partly busy, and a conflicted card left
available, with the evidence its judges read.

# A run with no clock trigger polls while partly busy, and keeps a conflicted card (#2008)

Branch `rigger-2008`, merge base `af01990409401372eea9fbea5d1119da9a224e69`. Kind `change`,
label `type:change`: maker `engineer` on `claude` (tier standard), judges `reviewer` and
`architect`, each on `codex`, as `rigger.config.mjs` routes them. The pull request needs the
owner's marker for `ARCHITECTURE.md`.

## What changed

- `src/scheduling/loop.mjs`: with `clock.poll` declared and no clock trigger, `run` starts
  `clockWakes`' polls, and a poll pulls only while a claim is held and a slot is free. The same
  check is asked again as the pull's turn comes, so a poll that waited behind a filling pull reads
  nothing. A merge that conflicted no longer sets its card aside, unless a clock trigger keeps the
  run up.
- `src/cli/once.mjs`: a failure repeated at each poll prints its line once.
- `ARCHITECTURE.md`: the card's delta, parts (a) to (e), and nothing else.
- `docs/derived/test-matrix.md`: regenerated.

## Test changes

- `test/partly-busy.test.mjs` is new.
- `test/lane.test.mjs` adds tests, their helpers and one import.
- `test/network-boundary.test.mjs` changes reviewed source lines in its inventory, under `D33`
  rule 3.3: the inventory pins exact lines of `loop.mjs`, passes at the merge base, and fails at
  this head unless it names the lines the card's change rewrote or added.

A baseline run of `npm test` was not made before the work started.

## The defect each added test catches

`test/partly-busy.test.mjs`, in file order:

| Test | Defect |
|---|---|
| a card that moves to Ready while the other card runs | no poll runs while partly busy, or the run does not wait for a card a poll claimed |
| a card left unclaimed by a read that failed at a slot release | a failed release read leaves no later poll |
| begins no pull while every slot is full | a poll pulls with no slot free |
| waits its turn behind a pull that fills the last slot | a poll due before its turn reads after the slots filled |
| with no `clock.poll` | a run polls on an interval nobody declared |
| the last card ending while a poll reads | the run ends with a poll's read, which claimed nothing, still in flight |
| ends the run without waiting for the next poll | the run leaves its poll timer set when it ends |
| admission closed while a poll reads | a poll reads admission before its board read and claims after it closed |
| two read failures that differ | each poll's repeat of a failure is printed again |
| admission open, prints no line | a poll that finds nothing feeds the run's board report |
| closed and opened again, prints no line | a closed admission a poll read is reported after it reopened |

`test/lane.test.mjs`:

| Test | Defect |
|---|---|
| refuses, pull request then conflicting | a conflict refusal still sets its card aside |
| re-read in the lane answers `continue` | a `continue` from the re-read still sets its card aside |
| leaves the conflicted head unchanged | a continuing maker is started again at the head it left |
| refusal whose pull request does not read as conflicting | every refusal is taken for a conflict |
| merge call that fails | a failed merge call is taken for a conflict |
| re-read that fails | a merge not made is taken for a conflict whatever stopped it |
| re-read answers neither | any answer from the re-read is taken for `continue` |
| move to Coding the board refuses | a conflict frees its card though the card never moved |
| move the sink refuses to record | a conflict frees its card though its end failed |
| `merge.end` the sink refuses | a merge with no recorded end frees its card |
| a run a clock trigger keeps up | the change reaches a clock-held run |

## Mutation receipts

`npm run mutation:receipt`, each with `--count 1`. `M1` to `M5`, `M10` and `M12` run
`test/partly-busy.test.mjs` at `fb842154e4bc9ac183f98201bdf7dcfc29958241`. `M6` to `M9` and `M11`
run `test/lane.test.mjs` at `546ebd4e428413d6d466df992729d3d379b48565`; neither that file nor
`loop.mjs` has changed since.

| Receipt | Replacement in `src/scheduling/loop.mjs` | Result | Test that failed |
|---|---|---|---|
| M1 | drop `take`'s `due` check | killed | waits its turn |
| M2 | `due` ignores `partly()` | killed | every slot is full |
| M3 | poll at 1000 ms where none is declared | killed | with no `clock.poll` |
| M4 | do not await the polls' pulls | killed | moves to Ready |
| M5 | do not stop the wakes | killed | without waiting for the next poll |
| M6 | a clock-held run frees a conflicted card too | killed | clock trigger keeps up |
| M7 | ignore `ended.failure` | killed | move the sink refuses to record |
| M8 | every refusal is a conflict | killed | does not read as conflicting |
| M9 | any re-read action is a conflict | killed | answers neither |
| M10 | a poll sets the run's closed admission | killed | closed and opened again |
| M11 | `eligible` ignores the action memory for a maker | survived | none |
| M12 | drop the closed-admission return | killed | admission closed while a poll reads |

`M11` survives because two layers each stop a second start at an unchanged head: the action
memory, and the run's set-aside of a `continue` that did not settle. One replacement cannot drop
both, so no receipt here shows that test failing for the memory alone.

Every replacement above changes behaviour the card names, so none is the `survived` receipt that
"A test a change adds" asks for. That section's other record applies to each added test in both
tables: it reads no fact that nothing fixes. The card numbers, claim counts, injected clock times
and printed messages it reads are set by its own fixture or by the card's acceptance.

## Proof at the merge base

`npm run proof:diff` against the merge base, at `fb842154` for `test/partly-busy.test.mjs` and at
`546ebd4e` for `test/lane.test.mjs`. Both files fail at the base and pass at the head.

- `test/partly-busy.test.mjs`: seven tests report "proves", the two that claim `R-SCHED-6` among
  them. Four report "passes at the base: proves nothing new": every slot full, waits its turn, no
  `clock.poll`, and ends without waiting for the next poll. They hold behaviour the change must
  not take away.
- `test/lane.test.mjs`: the ten new tests of the conflict and set-aside cases report "proves", the
  `R-CONFLICT-1` three among them. The `R-SCHED-63` clock-held test passes at the base, as a guard
  on behaviour the card leaves alone. Every test the file already held passes at the base.

## The judges' finding at `df503cf9`

`reviewer` and `architect` each found that the test of admission closing during a poll's read
declared no requirement. It now declares `R-SCHED-3`, and the matrix is regenerated.

Fault class: an added test proves a product requirement and declares none. Searched at
`fb842154` over every added test, not only that one:

- `rg -n -B1 '^\s*test\(' test/partly-busy.test.mjs`
- `git diff -U1 af019904 HEAD -- test/lane.test.mjs | rg -B1 '^\+\s*test\('`

Declared hits: in `partly-busy`, the two `R-SCHED-6` tests and the `R-SCHED-3` test; in `lane`,
the three `R-CONFLICT-1` tests and the `R-SCHED-63` test. The other hits have no declaration, and
I judge that none is an instance:

| Hit | Why it declares none |
|---|---|
| begins no pull while every slot is full; waits its turn behind a pull | they assert board reads and `trigger` events, not how many cards run (`R-SCHED-2`) |
| with no `clock.poll` | it asserts a ready card waits for a release, which proves no occasion of `R-SCHED-6` |
| the last card ending while a poll reads; ends without waiting for the next poll | no requirement I found says when a run with no clock trigger ends after its last card |
| two read failures that differ | no requirement I found says a repeated failure prints once |
| finds nothing to pull, admission open, or closed and opened again | they assert printed lines, not that closing admission stops a claim (`R-SCHED-3`) |
| the `lane` template: after each of seven ends, the next pull does not claim the card | the set-aside is `ARCHITECTURE.md`'s "Failure model"; `R-SCHED-63` binds only a clock-held run |

## Deterministic tier

`npm test` at `fb842154` exited 0 on its second run. The commit that adds this line changes this
entry alone.

The first run at that commit exited 1, with one-minute load averages above 11 on a shared machine.
The failures read from its output were four `1437` tests timing out at 60 s, and four tests in
`test/verbs-provision.test.mjs` where `rigger run` exited 1 on "the process-table read timed out
after 5000 ms". Load is my inference for the cause; it was not isolated. The failure is unresolved
and has no card from this session.

The pre-push hook then refused two pushes of the next commit, at load averages near 30. The first
run's output was cut short. The second reported 9689 tests: 9682 passed, 3 failed, 2 cancelled and
2 todo. Its failures were two `1437` tests timing out at 60 s, and three tests in
`test/pull-outcomes.test.mjs` that met the same process-table read timeout or an empty report.
`test/pull-outcomes.test.mjs`, `test/once.test.mjs` and `test/judge-dispatch.test.mjs` run by
themselves then exited 0.

Earlier, the pre-push hook's run at `cce822fb` exited 1 with its failing test not captured, and its
next run at the same commit passed.

## Host tier

At `fb842154`, on this Mac, `npm run test:host` over the host files that drive the loop or a verb
exited 0: `loop-pull-host`, `loop-host`, `once-host`, `escalation-once-host`,
`escalation-loop-host`, `loop-world-host`, `printable-closer-verbs`, `hold-close-verbs`,
`card-workflow-host`, `restart-concurrency`, `restart-kill`, `verb-forge-kill` and
`step-restart-kill`.

The whole host tier is unproved here. A run of it at `546ebd4e` did not finish within 30 minutes
and was stopped, having reported failures in process-containment tests, such as `X1` of the exit
cleanup. This card changes no process code. Those failures were not compared with the merge base,
so no claim is made about their cause. CI supplies the whole tier's evidence.

## Preflight

`npm run preflight -- 2008` at `ee937395` passed `lands-in`, `retired ids`, `matrix`,
`spec-style`, `paths` and `added-timer`. Its `clean` check failed, listing only untracked files
under `.claude-tmp/`: the session's own logs, reports and task outputs. Removing them needs an
approval this unattended session could not get, so they stay in the workspace. None is in the
head.

## Found outside this card

`judgeSwept` in `src/execution/workspace.mjs` calls `worktrees({ repository, emitter })` with no
`host`, so a judge dispatch's sweep arms a real timer even in a world given a fake host, which the
deterministic tier refuses. The new tests avoid dispatching a judge. It is not in this card and
needs its own.
