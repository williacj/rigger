ABOUTME: Journal entry for card #1599: the Dispatch activities, how each way a dispatch ends leaves
no process behind, the live heartbeat settings, the measured times of each row, and the departures.

# The Dispatch activities and the live heartbeat settings

**L1 ends the group, not L0.** The card's "Lands in" named `src/substrate/process.mjs` for ending a
running command's group when its caller asks. A change there moves lines the network-boundary
inventory pins whole (`runCommand`), so L1's `dispatch` does it instead: once the `stopping` signal
it is handed is aborted, it ends its own recorded entry as `killRecordedGroups` ends a dead engine's,
with the tracked descendants and the directory sweep, while L0 still awaits the command. L0 then
sees the command exit killed and settles as it would on its own. `process.mjs` is unchanged.

**A dispatch ends its own group when it loses the Service.** Each heartbeat tick also reads the
Service on the worker's connection (`serviceContact`, deadline one interval). Once no read has
reached it for longer than the heartbeat timeout, the activity aborts `stopping`, so the groups end
whether or not the SDK ever hears of the cancel. It throws only once the SDK delivers the end, so the
activity's result never claims an outcome the Service already gave up on. A cancel or a terminate the
SDK delivers aborts `stopping` at once. Either way the activity heartbeats on while L1 ends the
group, which is what lets W1's slow end outlast the heartbeat timeout without the Service timing it
out.

**`round` and the attempt are kept in-process.** The grant forbids adding to `decide`'s result
anything but the two heartbeat values and the timeout, so `round` (the attempt's number for the
maker and its steps, the count of judge answers in the run for a judge) and the attempt's id live in
the answer `decide` keeps. A judge's dispatch names its run as its attempt, so judges of one run share
one, and `R-STATE-51`'s end of an earlier attempt's groups leaves the other judge alone. The entry's
field is `attemptId`, not `attempt`: the network-boundary check treats the bare name `attempt` as a
protected wrapper's (L0's exit cleanup has a function of that name).

**The test-only workflow computes the limits itself.** It is bundled for the workflow sandbox and
cannot import `activities.mjs`, so it schedules a dispatch under `decide`'s heartbeat timeout and its
`timeout` plus `beyond`, which the host tests pass as `DISPATCH_LIMITS`'s own start-to-close. The
deterministic limits test is what proves `dispatchLimits`; the host tests prove the Service and the
workers. After group ending, a cancelled run's workflow throws a cancellation, so the run closes
cancelled rather than failed.

**The relay had to resume a socket it unpiped.** Unpiping leaves a socket explicitly paused, so the
holding relay first counted no bytes until a new connection arrived, ten seconds later. With the
socket resumed, E5 and E6 measure what they describe.

## Measured times

Measured with `node --test --test-concurrency=1 --test-global-setup=test/temporal-dev-server.mjs
test/dispatch-activities-host.test.mjs`, run through the suite slot on macOS on 2026-12-19, at the head after round 1 of review, with
the heartbeat timeout 10,000 ms and the interval 1,000 ms. Linux behaviour rests on CI.

"Took" counts from the row's own start:
- the end request, for E1 to E6;
- the last contact, for E7;
- the continue, for E8;
- the signal, for E9.

Each row's bound counts from the same point.

| Row | Took (ms) | Bound (ms) |
|---|---|---|
| E1 | 1,129 | 61,000 |
| E2 | 1,133 | 61,000 |
| E3 | 9,961 | 70,808 |
| E4 | 9,969 | 70,814 |
| E5 | 9,152 | 69,998 |
| E6 | 9,153 | 69,998 |
| E7 | 20,022 | 71,000 |
| E8 | 145 | 61,000 |
| E9 | 323 | 55,000 |

**The Service's end of the dispatch** is checked against row E7's bound: the heartbeat timeout, plus
the interval, plus 60 s. The bound counts from the dispatch's last contact with the Service that
the worker recorded before the cut, the stop or the kill. In each case the run's history gives the
timeout type as heartbeat.

| Case | End after last contact (ms) | Bound (ms) |
|---|---|---|
| E7, the relay refusing | 10,010 | 71,000 |
| E8, `SIGSTOP` | 10,009 | 71,000 |
| `SIGKILL` | 10,010 | 71,000 |

The item first counted this end from the cut, with the heartbeat timeout as its bound. Under that
count, two runs through the slot measured 9,989 to 9,992 ms. One run outside the slot, on a host
loaded by other work, measured 10,854 ms and failed. That is why the card's author revised the
item.

W1's groups took 13,134 ms to end from the cancel, and W2's took 22,248 ms. Each is past the
10,000 ms heartbeat timeout, and each run closed only after the last process had ended.

The heartbeats' mean gap was:
- 4,000 ms for an interval of 4,000;
- 2,001 ms for 2,000, after the change;
- 4,000 ms for the dispatch queued before the change, whose `decide` read 4,000.

## Departures from the card

- `ARCHITECTURE.md`'s Dispatch row first split the card's replacement text into two sentences,
  because the spec-style lint refuses the one 43-word sentence. The card's author has since revised
  the card's text to those two sentences, so the row now holds the card's words exactly.
- `src/substrate/process.mjs` is not changed (above).
- Under `D33` rule 3.3, three existing tests change because the card's code makes them fail at the
  head otherwise, none weakened:
  - `test/network-boundary.test.mjs` gains reviewed sites for each new line of `src/execution/run.mjs`
    that names a protected wrapper, replaces the two rows whose text changed, adds the programs of
    each new call into L0's cleanup, and pins `dispatch`'s statement anew.
  - `test/verdict-surface.test.mjs` admits `node:worker_threads` in the one module
    `test/layer-boundaries.mjs`'s `rereadImport` admits, by the same check, so the live re-read does
    not count as a possible importer of the verdict verb.
  - `test/layer-boundaries.mjs`'s reviewed activity import line gains `heartbeat`.
- `test/activities-world.mjs`, the world card 3a's tests load, takes a heartbeat read and builds the
  Dispatch activities beside the others (`D33` rule 3, helper); `test/activity-workflow.mjs` is
  extended as the card's "The test-only workflow" asks.

## Round 1 of review

Both judges ruled needs revision at 1ea3dd62. Each finding was wrong behaviour, and each now has a
failing test written first, then its fix.

- **Judges' directories made at once.** Two preparations each copied the directory map before
  awaiting L1, so the last to finish dropped the first. Each now adds its directory to the map as
  the map stands once L1 has made it.
- **The instruction a role is handed.**
  - The maker is now handed L2's instruction with its escalation naming the dispatch id
    (`dispatchedEscalation`).
  - A judge is now handed L2's answer prepared for that id (`preparedJudge`, through the same facts
    read `decide` made), which keeps the prompt-limit decision.
  - An answer that dispatches no such judge, such as the escalation for a prompt still too long,
    starts nothing and is thrown naming L2's answer. What the workflow does with that answer is not
    this card's to decide.
- **Output kept on a cancel.** The streams are now kept inside the dispatch, as soon as L1 settles,
  so a cancelled dispatch keeps them too.
- **What an earlier attempt left (`R-STATE-51`).** The fault class is "a process of a later attempt
  starts before L1 has ended the earlier attempt's".
  - Searching the Dispatch activities for each L1 preparation call found three instances: the
    attempt's workspace, a judge's directory and a role's preparation. Each now waits for L1 to end
    the earlier attempt's groups first, through L1's `earlierAttemptsEnded`, now exported.
  - A worker that ran an earlier run's maker and then a later run's judge gave both one attempt id,
    because the answer map's default carried an earlier run's attempt into a later run. An attempt
    is now carried only within its own run.
- **An answered card's starting head (`R-WORK-66`).** The workspace is now made from
  `startsFrom`: a continuing answer's head, or an answered card's `from`, kept through a retry, as
  v0's loop makes it. `startHead` stays the continuing head alone, which the maker's settle reads,
  as in v0.
- **The live re-read.** The thread now validates the configuration in effect itself. A file with no
  default export is refused as the start's validation refuses it, and the last accepted pair stays.
  Recording the refusal is #1602's.

The host judge test now has an earlier run's maker running on the same worker. It makes the later
run's two judge directories at once, and shows the maker's processes gone before either judge
starts. It also shows the architect running from its own directory. The second-attempt test gains a
role case, whose workspace and role preparation each see none of the first attempt's processes.

`test/network-boundary.test.mjs` changes one more row under `D33` rule 3.3: `earlierAttemptsEnded`'s
declaration, now exported and naming what starts nothing. `test/activities-world.mjs` hands L2 the
options L3 asks it under.

## Round 2 of review

Both judges ruled needs revision at ea46c57a. All three findings were one fault class: L1's stop
path. Each probe was added first as a test case that failed, and then the invariant was fixed as a
whole rather than instance by instance.

- **A stopped dispatch starts nothing new.**
  - L3's `beating` now stops a dispatch whose cancel arrived before the activity ran, which before
    fired no listener.
  - `dispatchRole` checks the signal after each await: after L1 ends what an earlier attempt left,
    and after the role's preparation.
  - L1 checks it once more right before `runCommand`, with no await in between. L0 spawns before its
    own first await, so no later await can start the command.
- **It keeps ending the group it knows.** L1 ends its group from what it holds in memory: the entry
  it wrote and the processes L0 handed it. It no longer reads the record, so a record that cannot
  be read no longer throws out of the abort listener. Where L0 cannot confirm the group, L1 tries
  again each second until `STOP_BOUND`, 30 s after the stop. That figure is a judgment: half of
  `R-STATE-50`'s 60 s, leaving the rest for L0's containment of the killed command.
- **What it cannot end is recorded.** Once `STOP_BOUND` has passed, L1 records the group as unread
  in its entry (`R-STATE-19`) and stops waiting on the command. Kills the sink refused during the
  stop now make the dispatch reject as a refused event. The kept signs join the containment signs
  the entry settles with. Before, `.catch(() => {})` dropped both.
- **The cancellation waits.** `dispatch` awaits the stop's ending before it settles, and the ending
  never rejects.

Measured by the host file at the round-2 fix, macOS, 2026-12-19:
- "E1 with a failed read" took 2,123 ms against a bound of 61,000 ms. The reviewer measured 74 s at
  ea46c57a.
- "E1 with the record unreadable" took 203 ms.
- The other rows are within their bounds as before: E1 1,118 ms; E7 20,027 ms; W2 22,231 ms.

`test/network-boundary.test.mjs` changes under `D33` rule 3.3:
- the rows for the changed stop lines;
- the new wrapper `endedOrUnread`;
- the `runCommand` call, now raced against the stop giving up;
- fixture S26's anchor;
- `dispatch`'s pinned statement.

`realHost` is imported below `dispatch`, so the pin's start does not move.

Guarded receipts at 45327ee2 and 661306ab, run inside the suite slot. Each break of the invariant
is killed by an assertion, with two exceptions:
- Reading the record again in the stop's listener kills its tests only by an uncaught exception,
  which the receipt counts as no verdict. Its assertion-level stand-in, an unreadable record that
  silently stops the ending, is killed, both deterministically and on the host.
- With L3's check after the role's preparation removed, the host W2 case survives, because L1's own
  check before `runCommand` still stops the command. The deterministic L3 test kills it.

Not awaiting the stop survived the refused-kill test, because that kill finished before the command
settled. 661306ab adds a test in which the stop's read answers late while the command exits on its
own, and that test kills it.


## Round 3 of review

The round-2 attack found two faults, and both are fixed.

**B1: a give-up discharged the dispatch's obligation.** Once `STOP_BOUND` had passed, L1 settled
the entry with the group as its only unread sign. L0's `killRecordedGroup` reads a settled entry
as done apart from its unread signs, so a later start ended the group alone and dropped the
entry's tracked processes and its directory census (`R-STATE-10`, `R-STATE-19`). The give-up now
adds the group as an unread sign and leaves the entry unsettled. A later start therefore owes the
whole dispatch. The give-up test now asserts the entry stays unsettled. Its command leaves a
tracked process outside the group, and a next start's `killRecordedGroups` must end that process
and empty the record.

**B2: role preparation was not covered by the stop.** L3 checked the stop before and after
`role`, but `role` itself awaits and starts processes. These are the await points in role
preparation and what now covers each:
- `makeScratch` lists worktrees with git through `workspaces`;
- the Codex adapter's `gitDirectories` reads git directories through `workspaces`;
- the Codex adapter's skill probe runs `codex`;
- the Claude adapter starts no process.

Each of the three process starts now runs through L0's `runUntilStopped`, to which `roleDispatch`
hands the dispatch's stop. Where the stop has already come, it starts nothing and rejects as not
started. Where the stop comes while the command runs, it kills the command's group at once, and
`runCommand` contains what is left as after any exit. With no stop given, it is `runCommand`.
The tests:
- the pre-start-cancel test gains a role that awaits and then starts a process, through a host
  that records the spawns L0 asks of it;
- `provider-codex` H7 stops a dispatch during `gitDirectories` and H8 stops a running probe;
- `role-dispatch` checks the stop reaches the scratch make, the adapter and its git-directory read;
- `worktrees` checks a stopped git call starts nothing and a running one is ended.

`test/network-boundary.test.mjs` changes under `D33` rule 3.3. The rows for the changed lines in
`worktrees.mjs`, `providers/codex.mjs`, `role.mjs` and `workspace.mjs` take the new text. The new
wrapper `runUntilStopped` gets a row for each line that mentions a protected name. Its two
process starts declare `git` and `codex`, the programs its callers run. `roleDispatch`'s pinned
statement is re-pinned. No row is removed and no count lowered.

The first full run also refused lines in files this card did not change, such as
`transitions.mjs` and `once.mjs`. Rows match on text and mention count, and a function is a
wrapper only through a reviewed call. The unreviewed `runUntilStopped` calls had stopped `workspaces` and `probed` being
wrappers, so lines that mention their callers counted fewer mentions than their rows declared.
The check passes on a clean checkout of b459e147, and the rows for this card's lines restore it.

Carried, not fixed here:
- An engine that is SIGKILLed leaves the group of a probe or a role-preparation git call
  unrecorded. `codex.mjs` documented the unrecorded probe before this card.
- `STOP_BOUND` is read from the wall clock.
- A confirmed group can leave a tracked process whose read failed to L0.
- L3 records a dispatch event for a dispatch that was stopped before L1 began.

Measured by the host file at 99a651a2 and again at e137e7c2, the merge of main, macOS,
2026-12-21: 10/10, each row within its bound. At e137e7c2, E1 1,130 ms; E1 with a failed read
2,133 ms; E1 with the record unreadable 180 ms; E7 20,046 ms; W2 23,190 ms.

Guarded receipts at e137e7c2, run inside the suite slot:
- Killed: the give-up writing `settled: true`; the give-up settling the group as before; no
  kill when the stop comes, by H8 and by the `worktrees` test; the probe, the scratch make, the
  git-directory read and the adapter each handed no stop.
- Survived: the start refusal removed, by the `worktrees` test. The kill at the group's start
  still ends git before it writes, so the stop's two guards back each other there.
- Survived, and the tests were then tightened: the start refusal removed, by the role case of the
  pre-start-cancel test, and L3 handing `role` no stop. The deterministic tier starts no native
  process, so the role case's process had never started either way. It now starts through a host
  that records each spawn L0 asks of it, proves L0 asks where nothing stops it, and asserts L0 is
  asked nothing after the cancel.
- No verdict, and the test was then tightened: the start refusal removed, by H7, which waited
  without bound on a probe the controlled host never ends. H7 now bounds its turns, as H8 does.

The receipts run on the tightened tests are in the pull request.

Two receipts at 99a651a2 gave no verdict for reasons of their own. One replacement left the source
unbalanced, and was rerun at e137e7c2 as above. H8 waited without bound on a probe left running,
and now bounds its turns.

## Round 4 of review

Both round-3 judges found that a stop during role preparation ended the preparation's process
with a bare kill. The kill took no census and recorded nothing. Nothing in L1's record named the
group, so the card's group ending could not find it, and a cancelled run cut off from the
Service closed while the preparation's git still ran (W2). The architect also found that a
cancellation dropped L1's refusal to record a kill (`R-RECORD-9`).

**The class fixed at its root.** A preparation command's group is now recorded as a dispatch's
own group is, through the existing record and stop machinery. There is no second kill path.
- L1's `preparationStop` is the stop L3 hands `roleDispatch` in place of the bare signal.
- L0's `runUntilStopped` hands each command to its `recorded`. That starts the command with
  `onGroup` and `onSigns` hooks, which add an entry to the record of process groups under the
  dispatch, its card and its attempt.
- When the stop comes, L1 ends the group with `endedOrUnread`, the function that ends a stopped
  dispatch's group: census first, each kill recorded under the dispatch, the whole group killed
  where its members cannot be read, and the group marked unread once `STOP_BOUND` passes.
- Once the command and the stop's ending have settled, the entry goes, keeping any signs.
- Because the entry is in the record, `endGroups` (`endRecordedGroups`) finds and ends the
  group while the worker is cut off. The W2 run therefore closes only after the preparation's
  git has ended.
- Kills the sink refused reject as `EVENT_REFUSED`.

**A refused record under cancellation.** `beating` still leaves as the cancellation. Where L1's
outcome is one it would otherwise rethrow (`EVENT_REFUSED`, `SIGN_STOPPED`), it first writes that
outcome to the worker's log on the host, through the same `logged` helper the boundary wrapper
uses. The Service gets nothing of it.

**Host declarations.**
- The six stop tests in `dispatch.test.mjs` and the `worktrees` git test now carry a `D29`
  rule 11 declaration.
- Each names, as its deterministic counterpart, a test in the new `test/dispatch-stop.test.mjs`.
  That file proves L1's stop decisions over `trackerWorld`'s controlled process table.
- W1 and W2 name the group-ending case for a preparation command as a second counterpart.
- The H references now carry D:140's full title.

**The sleep is gone.** The settlement test holds the stop's read of the group behind a file. It
releases the read once the host reports the command's exit, and asserts the order `exited`,
`answered`, `settled`.

**Imports.** The four existing import lines are restored byte for byte from the merge base. The
new bindings come in on lines of their own.

**W2 while prepared** follows the reviewer's probe: a real hanging git, a heartbeat of 20 s with
an 18 s interval, git alive after the heartbeat timeout, and git asserted gone when the run
closes. The probe slowed `SIGKILL` by 6,000 ms on a timer. Here the worker's own stop gets a
`SIGKILL` that is held until the run has closed, while the kills of the run's group ending go at
once. That keeps the slow kill as a condition, not a timer the test arms. Its first version
delivered every kill at once, and its receipt survived removing the entry. The SDK delivered the
cancellation to the activity as the relay passed again, and L1's own stop then ended git before
the run closed.

Measured at the round-4 working tree on macOS, 2026-12-21, by `npm run test:host` over
`dispatch.test.mjs`, `worktrees.test.mjs` and `dispatch-activities-host.test.mjs` in the suite
slot: 126/126 passed. E1 1,200 ms; E1 with the record unreadable, its kill refused, 235 ms;
W1 13,255 ms; W2 22,228 ms. The W1 and W2 test, W2 while prepared included, took 66,287 ms.

The settlement test's first form recorded `answered` from its own poll of the host's flag. That
poll can run a turn after the dispatch settles, and it failed once in the host run at 5024d940,
the merge of main. The host's read callback now records `answered` itself, in the turn the read
answers.

Guarded receipts, each an `npm run mutation:receipt` inside the suite slot, at 5024d940 unless
marked:
- Killed:
  - the preparation's entry not added (`dispatch-stop`);
  - the stop's ending of the preparation group removed (`provider-codex` H8);
  - `runUntilStopped` running the command bare, as `runCommand(options)` (`dispatch-stop`);
  - the entry not settled once the command settles (`dispatch-stop`);
  - the preparation's refused kills dropped (`dispatch-stop`);
  - the cancelled dispatch's refusal not written to the worker's log, by `dispatch-activities`
    and by the host E1 and E2 test with the record unreadable;
  - `dispatch` not awaiting its stop's ending (`dispatch-stop`).
- Survived at 5024d940, then the test was tightened:
  - the same `dispatch` break, by the host settlement test, which raced its own poll;
  - the preparation's entry not added, by W1 and W2, whose kills all went at once.
- The reruns of those two at the tightened head are in the pull request.

## Round 5 of review

An independent attack read the following path at 3ce66889 (R-RECORD-9, the same class as the
architect's round-3 finding 2). The dispatch is cancelled while its role is still being prepared,
and the sink refuses `recorded.killed`. The preparation stop rejects with EVENT_REFUSED, and two
layers rewrap it before L3 sees it:
- L1's `notMade` turns it into WORKSPACE_NOT_MADE, because it holds no unrecorded events.
- `roleDispatch` then turns it into NOT_STARTED.

`beating` checked only the outermost code. So it threw the bare cancellation, and the refused kill
reached no log.

A new deterministic test in `dispatch-activities` drives this case through the real
`roleDispatch`. It runs the scratch make's git in a controlled process table, cancels the dispatch
while that git runs, and refuses the kill. It failed at 3ce66889 on the log assertion alone: the
dispatch left as the cancellation, the git was killed, L1 was handed nothing, and the log held no
line naming `recorded.killed`.

The fix is in L3, at the one place a cancelled dispatch decides what goes to the host's log.
`beating` now walks the failure's chain of causes, which every wrapping layer keeps, for
EVENT_REFUSED or SIGN_STOPPED. So a refusal is logged whichever layer wrapped it. The codes the
wrapping layers assign are left as they are, since they report what failed, to callers other than
L3. An uncancelled failure still leaves as before; only a refusal at the outermost code is rethrown
as itself.

The guarded receipt for this fix is an `npm run mutation:receipt` inside the suite slot, at
ce458e12. It replaced the chain walk with the outer-code test it replaced, `reported`. Status:
killed. The unmutated run passed and the mutated run failed, by the new `dispatch-activities` test.
The full deterministic suite at ce458e12 ran 7475 tests: 7473 pass, 0 fail, 2 todo.

## Round 6 of review

Both final-pass judges found the class open on two more paths at 9964bd82 (R-RECORD-9):
- **B1.** A dispatch is cancelled while L1 ends what an earlier attempt left. `endRecordedGroups`
  folds the refused kills into a plain error, and `earlierAttemptsEnded` wraps that as
  NOT_STARTED, or replaces it with a sign failure.
- **B2.** `endGroups` finds the record's rewrite failing. The file error replaces the refused
  kills.

Round 5's search of the cause chain could not see either. The owner chose a fix at the source over
another wrapper.

**The fix.** The refusal is reported where it happens. `dispatchActivities` hands L1 and L0 a sink
whose every emitter writes each event the sink refuses to the worker's log, naming the event and
its fields, and then throws the refusal on unchanged. Every refused record on any dispatch path
crosses that emit, so no later wrapping, substituted sign failure or record-write failure can hide
it. This needs no new seam in L1 or L0, because the sink is already what L3 passes down. The
round-5 `refusalIn` and the cancelled path's own log line became redundant, and are removed.
`leaving` still builds what the Service is handed, so the Service's failure stays sanitized.

**A second fault, hidden by round 5.** The two paths round 5 covered then failed too.
- **Cause.** Their kills are refused inside the stop's abort listeners. Those listeners run in the
  async context of whoever delivers the cancel (the SDK in production, the test's `env.cancel()`
  here), not in the activity's. There `log` has no activity context, so it wrote nothing.
- **Why round 5 missed it.** Round 5 logged later, in the activity's context.
- **Fix.** `beating` now runs the stop as a promise reaction registered in the activity's context,
  so it runs there whoever delivers the cancel.
- **What it keeps.** A cancel delivered before the run still aborts at once, so nothing starts.
- **A first attempt was refused.** It bound the listener with `AsyncResource` from
  `node:async_hooks`. The verdict-surface check counts that builtin as a possible route to the
  verdict verb, and the full suite refused it.

**The test.** One table in `dispatch-activities` covers four paths: the dispatch's own stop through
the real L1 `dispatch`, the role's preparation through the real `roleDispatch`, B1 and B2. It
replaces the round-4 and round-5 cases. Each path runs over a controlled process table whose
group's kill the sink refuses. Each asserts four things: the group was killed, the sink refused,
the worker's log names `recorded.killed`, and the Service's failure (cancelled or failed) does not.
At 9964bd82, B1 and B2 failed on the log assertion and the other two passed.

Guarded receipts, each an `npm run mutation:receipt` inside the suite slot, at 57048b1b, over the
four paths of the table:
- The source report removed (`const sink = reporting(recording);` became `const sink = recording;`):
  killed. The unmutated table passed 4/4, the mutant 0/4, the restored table 4/4.
- The stop run in the delivering context (`const end = () => delivered.resolve();` became
  `const end = () => stopping.abort();`): killed. The unmutated table passed 4/4 and the mutant 2/4,
  with the dispatch's own stop and the role's preparation failing, the two paths whose kills are
  refused inside abort listeners. The restored table passed 4/4.

At 57048b1b, two runs passed:
- The commit hook's full deterministic suite: 7477 tests, 7475 pass, 0 fail, 2 todo.
- `dispatch-activities`, `network-boundary`, `layer-boundaries` and `verdict-surface` together:
  164/164.

## Round 6 attack

An independent attack on round 6 found one defect the change introduced.
- **What broke.** Round 6 runs the stop a microtask after the cancel. `recordUnreadableAtCancel`,
  the host E1/E2 case proving R-STATE-50, restored the record one microtask after cancelling. So
  it restored the record before L1's stop began, and passed without its premise.
- **The fix.** The record now stays unreadable until the condition the premise names: the stop's
  first refused `recorded.killed`, the sign that L1's stop has started and killed the group. At
  that point the sink's refusal hook reads the record, then writes it back.
- **The premise is asserted.** The test asserts that the record still read `{` when the stop
  killed the group.

Two scope notes on round 6:
- **Not every record goes through the wrapped sink.** The comment on the reporting sink now says
  so. The injected `workspace`, `judgeDirectory` and `removeDirectories` record through whatever
  sink their builder gave them. Building them over the wrapped sink is carried to #1602.
- **Removing `refusalIn` drops two host-log lines from round 4.** Round 4's host-log line also
  covered two failures that are not sink refusals: SIGN_STOPPED on a cancelled dispatch, and a
  group-record rewrite failure appended to a refusal. Round 6 logs neither on a cancel. Both are
  still kept in the group record, and R-RECORD-9 covers only unrecorded events.

The receipt for the premise is a guarded `npm run mutation:receipt` on the host tier inside the
suite slot, at 91573f54. It restores the record early: `env.cancel(); // The record stays
unreadable until L1's stop has killed the group.` became `env.cancel(); restore();`.
- **Status: killed.** The E1 and E2 test passed unmutated, failed mutated on "the premise: the
  record was still unreadable when L1's stop killed the group" (false !== true), and passed
  restored.
- **The first try survived.** At 69ea2cdc the test read the record inside the restore, so an early
  restore still read it unreadable. 91573f54 reads it at the refusal, apart from the restore.

Runs at 91573f54:
- **Host tier.** `test/dispatch-activities-host.test.mjs` with `--test-timeout=900000` passed
  10/10.
- **Deterministic suite.** `npm test` ran 7488 tests: 7486 pass, 0 fail, 2 todo.
- **The commit hook.** Since main's #1816 it runs only the touched tests, so `npm test` was run on
  its own.

## Round 7 of review

Both final-pass judges found B1 and B2 fixed, and one more wrong behaviour, B3.
- **The case.** A dispatch is not cancelled, and the sink refuses the kills its earlier-attempt
  cleanup records.
- **What happened.** Group ending folds the refusals into an ordinary error, and
  `earlierAttemptsEnded` wraps that as NOT_STARTED. The role reaches the cleanup before
  preparation, and the step reaches it inside L1's `dispatch`. `beating` rethrew only an outer
  EVENT_REFUSED or SIGN_STOPPED on the uncancelled path. So both activities kept the rejection
  locally and returned `ran`, and the failure never reached `leaving`. Each refusal did reach the
  host's log.

**The fix.**
- **A typed signal from the refusal source.** `beating` hands each dispatch's `run` its own sink,
  `noting(sink, refusals)`. Over the reporting sink, it adds each refused event to the dispatch's
  list as the sink refuses it.
- **The rule.** Where any record was refused and nothing cancelled the dispatch, `beating` fails
  with EVENT_REFUSED, whatever L1 answered and however it wrapped the refusal, keeping L1's
  rejection as its cause. `leaving` then logs it and hands the Service the sanitized `unrecorded`
  failure.
- **What reaches the noting sink.** The role's earlier-attempt cleanup, its preparation, its
  dispatch and its kept output all record through it, and so does the step's dispatch.
- **Unchanged.** A cancelled dispatch still leaves as the cancellation.

**The test.** Two rows join the refusal table: the role and the step, each with an earlier
attempt's group whose kill the sink refuses and nothing cancelled. Each asserts the sanitized
failure, the log entry, and that the dispatch started no command.

**Evidence**, from one suite-slot hold:
- **Red at 63451071.** The two new rows failed with "it leaves as its failure: {"outcome":"ran"}",
  and the other rows passed (17/19).
- **Receipt at 807b489d.** A guarded `mutation:receipt` turned `if (refusals.length > 0) throw`
  into `if (false) throw`. Status: killed. The unmutated table passed 6/6. The mutant passed 4/6,
  with both uncancelled rows failing. The restored table passed 6/6.
- **Runs at 807b489d.**
  - The focused run of `dispatch-activities`, `network-boundary`, `layer-boundaries` and
    `verdict-surface` passed 166/166.
  - `npm test` ran 7490 tests: 7488 pass, 0 fail, 2 todo.
  - `test/dispatch-activities-host.test.mjs` on the host tier, with `--test-timeout=900000`, passed
    10/10.
