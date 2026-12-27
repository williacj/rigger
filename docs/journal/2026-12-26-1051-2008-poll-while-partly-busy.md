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
- `test/lane.test.mjs` adds tests, their helpers and two imports.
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
| after a merge refused, each kind of refusal by each board | a refusal that is no conflict leaves its card available, or a conflict does not |

## Mutation receipts

`npm run mutation:receipt`, each with `--count 1`. `M1` to `M5`, `M10` and `M12` run
`test/partly-busy.test.mjs` at `da4dca89721d38ed79e703220551e3b73222a83a`. That file has not changed
since, and `loop.mjs` has changed only as "The merges of `main`" says, on none of the lines those
receipts replace. `M6` to `M9`, `M11` and `M13` run `test/lane.test.mjs` at
`430bb1a11bad09663a89ea0cd6f073a814d96065`, after the fix that section records. `M6` to `M9` and
`M11` were first taken at `546ebd4e` with the same results.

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
| M13 | any column L2 answers after a refusal is a conflict | killed | escalates the card, reading an out-of-date board |

`M11` survives because two layers each stop a second start at an unchanged head: the action
memory, and the run's set-aside of a `continue` that did not settle. One replacement cannot drop
both, so no receipt here shows that test failing for the memory alone.

Every replacement above changes behaviour the card names, so none is the `survived` receipt that
"A test a change adds" asks for. That section's other record applies to each added test in both
tables: it reads no fact that nothing fixes. The card numbers, claim counts, injected clock times
and printed messages it reads are set by its own fixture or by the card's acceptance.

## Proof at the merge base

`npm run proof:diff` against the merge base, at `da4dca89` for `test/partly-busy.test.mjs` and at
`546ebd4e` for `test/lane.test.mjs`. Both files fail at the base and pass at the head.

- `test/partly-busy.test.mjs`: seven tests report "proves", the two that claim `R-SCHED-6` and the
  one that claims `R-SCHED-3` among them. Four report "passes at the base: proves nothing new":
  every slot full, waits its turn, no `clock.poll`, and ends without waiting for the next poll.
  They hold behaviour the change must not take away. The `R-OPTION-1` test is one of them: an
  unconfigured poll is what the base already does, and `M3` shows the test fails once a run polls
  without one.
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
| with no `clock.poll` | judged here as no occasion of `R-SCHED-6`; `R-OPTION-1` was missed, as the next section records |
| the last card ending while a poll reads; ends without waiting for the next poll | no requirement I found says when a run with no clock trigger ends after its last card |
| two read failures that differ | no requirement I found says a repeated failure prints once |
| finds nothing to pull, admission open, or closed and opened again | they assert printed lines, not that closing admission stops a claim (`R-SCHED-3`) |
| the `lane` template: after each of seven ends, the next pull does not claim the card | the set-aside is `ARCHITECTURE.md`'s "Failure model"; `R-SCHED-63` binds only a clock-held run |

## The reviewer's finding at `b8f00131`

`reviewer` found that the test of a run with no `clock.poll` declared no requirement, though it
checks the absence `R-OPTION-1` requires to be tested. It now declares `R-OPTION-1`, and the matrix
is regenerated. The `architect` ruled that head sound.

Fault class: the same as above, an added test proves a product requirement and declares none. The
search above asked only about requirements on the card's own subject, so this time each undeclared
hit was compared with the register, searched with:

- `grep -h -i -E "^\| R-.*(poll|slot|concurren|unconfigured|configures|set aside|no work|closer|drain|prints)" docs/spec/requirements/*.md`
- `grep -h -i -E "^\| R-.*(refus.*merge|merge.*refus|merge call|not claim|claims? no|again|repeat|admission)" docs/spec/requirements/*.md`

Test hits, rerun at `da4dca89` with `rg -n -B1 "^\s*test\(" test/partly-busy.test.mjs`:
`R-SCHED-6` at lines 48 and 71, `R-OPTION-1` at 137, `R-SCHED-3` at 194, and no declaration at 96,
112, 155, 181, 233 and 260. `test/lane.test.mjs` is unchanged since the search above.

Rows that came closest to an undeclared hit, and why none is an instance:

| Row | Hit | Why it is not proved there |
|---|---|---|
| `R-OPTION-1` | every other added test | each runs with no clock trigger, but none asserts what that absence leaves working; the two no-`clock.poll` assertions are in the one test now declaring it |
| `R-SCHED-2` | every slot is full; waits its turn | they count board reads and triggers, never cards running at once |
| `R-SCHED-28`, `R-SCHED-57`, `R-SCHED-148` | the two last-card tests | they bind a clock-held run, a card waiting on checks and a blocked card, none of which these tests hold |
| `R-SCHED-151` | finds nothing to pull | it binds `once` and a clock-held run's first poll |
| `R-SCHED-63`, `R-LOOP-19` | the `lane` template | they bind a clock-held run's skip, and a maker that exited non-zero leaving the forge nothing |

## Deterministic tier

At `da4dca89`, `npm test` exited 0: 9689 tests, 9687 passed, 0 failed, 2 todo. The runs below are
from the earlier head.

The pre-push hook refused the first push of `8793de8d`, which adds only journal lines to
`da4dca89`. Its output was cut short, so the failing test is not known and the failure is
unresolved. The next push of the same commit passed the hook: 9687 passed, 0 failed, 2 todo.

The hook also refused the first push of `e4c8d322`: 9689 tests, 9684 passed, 1 failed, 2 cancelled,
2 todo, with one-minute load averages near 30. The failed test, in
`test/verbs-provision.test.mjs`, met "the process-table read timed out after 5000 ms", and the two
cancelled ones, `O11` and `O12` in `test/once.test.mjs`, timed out at 60 s. Those two files run by
themselves then exited 0, 239 of 239. Load is my inference for the cause; it was not isolated, and
the failure is unresolved. No card was filed, for the reason given under "Host tier".

It then refused the first push of `a62b3e4c`: 9689 tests, 9686 passed, 1 failed, 2 todo. The failed
test, at `test/workspace.test.mjs:1237`, found a live `git worktree add` process, pid 22092, and so
left the workspace lock in place. That file run by itself then exited 0. That the process belonged
to other work on the shared machine is my inference; it was not identified. The failure is
unresolved, no card was filed for it either, and this card changes neither that test nor
`src/execution/workspace.mjs`.

It also refused the first push of `cb676c49`: 9690 tests, 9656 passed, 27 failed, 5 cancelled,
2 todo, with one-minute load averages above 20 and other suite runs active on the machine. The
failures read from its output were in `environment-retry`, `once`, `usage-limit` and
`verbs-provision`, under `test/`, with timeouts and process-table read timeouts among them. Not
every failure's cause was read. Those four files run by themselves then exited 0, 588 of 588.
Load is my inference for the cause; it was not isolated, and the failure is unresolved. No card was
filed for it. `cb676c49` differs from `8793de8d`, which passed the hook, in this entry alone.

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

At `da4dca89`, on this Mac, `npm run test:host` over these files exited 1, with 307 of 309 passing:
`loop-pull-host`, `loop-host`, `once-host`, `escalation-once-host`, `escalation-loop-host`,
`loop-world-host`, `printable-closer-verbs`, `hold-close-verbs`, `card-workflow-host`, `run`,
`restart-concurrency`, `restart-kill`, `verb-forge-kill` and `step-restart-kill`. The two failures
were one test and its parent, in `test/card-workflow-host.test.mjs`: "E5: a cancel while a dispatch
is cut off past its heartbeat timeout", on "E5: closed cancelled". That file run alone then exited
0, 100 of 100. `maker-dispatch`, `judge-leftovers` and `worktrees` exited 0, 139 of 139.

The `E5` failure is unresolved. It reads as a flake: the same file at the same commit passed. Its
cause was not isolated, and it was not compared with the merge base. It drives a Temporal workflow
cancel, and this card changes no workflow or dispatch code. No card was filed: this unattended
session could not list the open issues to check for one (`D33` rule 5).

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

At `d7d32dd9` it gave the same result: `clean` failed on untracked `.claude-tmp/` files, this
session's receipt outputs among them, and `lands-in`, `retired ids`, `matrix`, `spec-style`,
`paths` and `added-timer` passed.

## Found outside this card

`judgeSwept` in `src/execution/workspace.mjs` calls `worktrees({ repository, emitter })` with no
`host`, so a judge dispatch's sweep arms a real timer even in a world given a fake host, which the
deterministic tier refuses. The new tests avoid dispatching a judge. It is not in this card and
needs its own.

## The merges of `main`, and the fix they needed

By hand, in a worktree of its own, on 2026-12-26. A person's commits, made by an engineer a person's
session dispatched, now follow the maker's from `2c240af8` on.

- **Merged:** `d35f8e46` at `2c240af8`, and `33b5b272` at `87704508`. The merge base is now `33b5b272`.
- **What conflicted:** `docs/derived/test-matrix.md` alone, on the row of `R-CONFLICT-1`, which this
  card and #2071 each gave tests. It is generated, and was regenerated. The lines this card changes
  in `ARCHITECTURE.md` and `test/network-boundary.test.mjs` are the same as before the merge.
- **What broke:** acceptance item 5, for a merge refused for a cause only a person may clear. This
  card took any column L2 answers after a refused merge for a conflict, which was true. #2071 has L2
  escalate such a merge to the owner and answer Owner's column. So the run did not set the card
  aside, and a poll that read an out-of-date board claimed it again. Both cards' tests passed.
- **The fix, at `430bb1a1`:** `merged` in `loop.mjs` takes a refusal for a conflict only where L2
  answers Coding, and the comment above that line says so.

After a refused merge, `mergeEnded` in `src/workflow/transitions.mjs` answers one of three things, read
from its code:

| It answers | Where |
|---|---|
| Coding | the pull request reads as conflicting, for a card in Review or in Owner |
| Owner | the cause needs a person, and L2 still answers that merge at that head |
| no column | every other refusal |

So Coding means a conflict and nothing else. The new test in `test/lane.test.mjs` runs seven kinds of
refusal, each with a current board and with an out-of-date one: a conflict; a cause only a person may
clear, where the pull request then conflicts, where the card escalates, and where the head has
changed; a head that moved; mergeability still unknown after a minute; and the gate's own check
refusing sixteen times. Before the fix, one of the fourteen failed: the escalated card with an
out-of-date board, claimed 2 times where 1 was expected.

`npm run proof:diff` at `430bb1a1` against `33b5b272`: all 108 tests of the file pass at the head. At
the base the fourteen fail, as do this card's ten earlier conflict and set-aside tests, because no
poll runs there. `M13` shows the escalated row catches the fault itself.

None of the fourteen declares a requirement, and I judge none is an instance of the judges' finding.
Each counts claims and reads one column. `R-CONFLICT-1` is declared by the three tests above that show
the maker started. `R-SCHED-173`, `R-SCHED-171` and `R-SCHED-26` ask for the forge's words quoted, and
for how often and when a merge is asked for or read again, and these tests assert none of that.
`R-SCHED-63` binds a run a clock trigger keeps up. Their titles are generated, and the matrix takes a
declaration only above a plain title.

The commit hook at `2c240af8` ran 9830 tests: 9828 passed, 0 failed, 2 todo. At `430bb1a1` it ran 5371:
5369 passed, 0 failed, 2 todo. `lane`, `partly-busy`, `network-boundary`, `refused-merge` and `claims`
together gave 186 of 186.

### Checks at `06586f05b46eda6602d63d5f1db1336b703ac797`

This entry's last commit follows that head and changes this journal alone.

- The push hook ran 9844 tests: 9842 passed, 0 failed, 2 todo.
- `npm run preflight -- 2008` passed every check, `clean` among them.
- The host command below passed 329 of 329, with none skipped, on a second Mac, on 2026-12-26. These
  are the 15 affected host files. "Host tier" above is from before the merge.

```
npm run test:host -- test/loop-pull-host.test.mjs test/loop-host.test.mjs test/once-host.test.mjs \
  test/escalation-once-host.test.mjs test/escalation-loop-host.test.mjs test/loop-world-host.test.mjs \
  test/printable-closer-verbs.test.mjs test/hold-close-verbs.test.mjs test/card-workflow-host.test.mjs \
  test/merge-activity-host.test.mjs test/run.test.mjs test/restart-concurrency.test.mjs \
  test/verb-forge-kill.test.mjs test/step-restart-kill.test.mjs test/restart-kill.test.mjs
```

Three files "Host tier" lists did not run again after the merge: `maker-dispatch`, `judge-leftovers`
and `worktrees`. The fix changes one condition, read only once a merge in the lane has ended refused.
None of the three gets that far, as read from their source:

- `maker-dispatch` pulls cards for their makers and holds no merge.
- `judge-leftovers` runs judges, and in `once` and `run` its stand-in judges leave no verdict, so L2
  never answers `merge`. Its one test through the loop itself makes a single pull, which judges.
- `worktrees` never loads the loop.
