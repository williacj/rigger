ABOUTME: Records card 1597's proposals for the Temporal re-platform, phase 1: the ARCHITECTURE.md delta, D40, D41, the loop.mjs inventory, and the PM's rows file it commits.

# Temporal re-platform proposals

Card 1597 states done as its acceptance items. The architect made the card: the `ARCHITECTURE.md`
delta, the decisions and the pinned rows in the pull request's body. A subagent listed
`loop.mjs`'s functions and the tests that import the scheduler, and the architect checked its fates
against the delta.

The delta keeps the eight layers. The card and trigger workflows and the activities are L3's,
because carrying out L2's next actions for one claim is what `loop.mjs` does today, so no boundary
rule changes its vocabulary. L0 gains one adapter for the Service, and boundary rule 2 gains the
data rule as a table.

Three placements were the architect's own call, and each carries what would reverse it:

- The release check runs at every start of `run` and `once`, not as a command. A release already
  redoes each dispatch in flight, so a replay that passes costs nothing, and the owner's release
  keeps its three launchd steps.
- A dispatch heartbeats on its own timer, with the worker's throttle at the smallest admitted
  interval, so a live interval change needs no worker restart.
- The redo causes are `heartbeat`, `failure`, `release` and `cancel`. A killed `run` and a host
  asleep both show as `heartbeat`, because both reach the Service as a lapsed heartbeat.

Reading the requirements against the delta found three rows the card's table does not list:
`R-SAFE-2`, which allows no network call but through the owner's tools; `R-STATE-4`, whose list of
what Rigger persists leaves out a claim's history; and `R-SCHED-37`, which cites `R-SCHED-36`. The
pull request pins a successor or an edit for each, for the owner to take or leave.

`D10` is superseded by `D41` rule 8, because a claim's run continues across a restart of `run`,
which `D10`'s first rule forbade. `R-STATE-2` still cites `D10`, and the retired heading keeps that
citation resolving until #1602 edits the row's `from` column.

## The first round's revision

The judge returned the pull request with three findings, and the owner ruled on the proposals at
1453#7464000783. The architect's part of the revision:

- The Service's LaunchAgent left `D28`, which is permanent, for `D41` rule 9, which expires with
  phase 1. `D28` is back as it was at the base.
- The connection is now explicit, by the owner's ruling 1. `temporal` gains `tls`, which is `false`,
  `true` or an object naming certificate files, and an API key with TLS off is refused. `D40` rule 8
  records it, and the config section gives a table of the four kinds of Service it reaches.
- The Service's job and `doctor`'s check of it apply only to a local Service, by the owner's ruling
  8. A Service is local where its address's host is a loopback one, because the address is the one
  fact the config states about where the Service runs.
- The release check adds what describe shows to the list, because the list lags behind starts.

A PM owns the requirement rows and the `README.md` delta from this round, as `D18` gives them.

## The rows on the branch

The pinned rows, their withdrawals and successors, the decision check and the `README.md` delta are
the PM's, in `docs/proposals/temporal-rows.md`. It is committed verbatim from the PM's hand-off, so
a judge reads them at the head rather than only in the pull request's body. The architect edits
none of it.

## The reviewer's sixth round

- The worker identity `rigger-<version>-<hash>` carries the package version and the hash of the
  bundled workflow code. Both are build metadata and no content, so boundary rule 2's table now
  admits them for identities, rather than the identity changing.
- `rigger once` starts the `rigger` and `rigger-merge` workers and never `rigger-clock`, so clock
  firing stays under `run` alone, as the trigger section says.
- The Schedule reconcile lists its three recreation causes one to an entry.

## The seventh round

- `doctor`'s check of the Service reaches L0's Temporal adapter as `doctor` already reaches the
  forge's read side and launchd, so boundary rule 2 names it beside L3, and the check hands the
  Service only the Namespace's name. The Service's job and that check land with #1617, split from
  #1598.
- A worker cut off from the Service learns of a cancel or terminate only when the path returns on
  a refused path, and from the SDK's own timer on a held one (the outage spike's Q1). So a dispatch
  now confirms contact each interval and ends its group itself once the heartbeat timeout passes
  without one. The engine releases a claim only after L1 has ended every group recorded for it,
  which keeps cleanup before release when a terminate closes the run first. `R-STATE-50`'s bound
  could not hold through an outage as first pinned, so the architect sent the PM a wording. The PM
  now pins the outage bound in `R-STATE-50` and release after cleanup as `R-STATE-55`.
- The release check and the restart describe `card-<n>` for every card outside Done, not only in
  an in-progress column, because a claim starts the workflow before the card leaves Ready.
- The inventory gives a fate to the six parameter defaults the first count missed.

## The eighth round

- `ARCHITECTURE.md` cites no pinned id before its row lands. It names the card that lands the
  requirement, as the rest of the delta does.
- A merge can move a card to Done before its claim's run closes, so the release check and the
  restart also describe `card-<n>` for each card whose latest claim the event record shows begun
  and not ended. The release check's choice of runs is a function of plain inputs, tested
  deterministically, and the dev server proves the Service side, as the testing section's rule on
  doubles requires.
- A dispatch measures lost contact on the wall clock, so on waking from sleep it ends its group at
  its first check, and the time asleep counts toward no cleanup bound.
- `fireTrigger` decides a missed occurrence from its delivery lag alone, so an occurrence in an
  outage that arrives within a `poll` fires. The test covers lags just under, at and just over a
  `poll`.

## The ninth round

- The eighth round's last commit gave each host-tier test file its own dev server. That departed
  from the owner's testing ruling, item 3 at 1453#7461934114, which gives one per run, so this
  round reverses it. Node's `--test-global-setup` lets one server outlive the per-file processes
  `node --test` runs, and `test/suite.sh --host` passes it.
- `fireTrigger` decides "missed" from the delivery lag alone, through a restart as within a run, so
  v0's catch-up against the start goes at #1601's merge. A firing whose activity the trigger run's
  history shows started before an outage may finish, because its writes go to the forge, though
  its start-to-close can still fail it. `trigger.outcome` stays, with the
  lag added, as the record's evidence of firings.
- A heartbeat carries `{ role, round }` alone, since a process group's id is no value the data rule
  admits, and L1 keeps the group on the host.
- "Extension points" says `poll` is live, and boundary rule 4 places the check of the API-key
  variable and the TLS files in L0's Temporal adapter.

## The split of the trigger mechanism

The design of clock triggers on Schedules drew blocking findings in rounds 8, 9 and 10. The
findings covered skipped occurrences under the overlap policy, the outage boundary for a firing, a
stranded marked card's recovery, and Schedule intervals in whole seconds against v0's fractional
milliseconds. That is past the round cap and inside one subsystem, while the rest of the
re-platform's design was close to sound. The coordinator therefore moved the mechanism to #1638,
which settles it before #1601.

`ARCHITECTURE.md` now states only the owner's ruling, that clock triggers move to Schedules, and
leaves v0's trigger design standing until #1638 merges. The `rigger-clock` worker, the trigger
activity class, the Schedule reconcile and the trigger workflows in the release check went with
the mechanism, because none stands without it. `D41` rule 6 states the ruling and defers the
mechanism and the switch-over to #1638. The inventory gives each piece of the trigger path the
fate "settled by #1638". The rows only the mechanism needs move to #1638's own rows file.

## The eleventh round

This round narrows rather than designs, being past the round cap.

- Two restart cases go to #1602, which settles each with its restart proof. One is open claims
  beyond the new invocation's concurrency, or beyond `once`'s one card. The other is a side effect
  the card workflow scheduled but no worker started before the restart, which must be checked
  against the board. `D41`'s deferred table names both, and until #1602 merges `R-SCHED-2`,
  `R-STATE-1` and `once`'s contract bind them.
- An outage restarts the bounds on cards Rigger holds no claim on. A claim already held keeps its
  own deadlines, such as the merge's wait on unknown mergeability, as the pinned outage row scopes
  it.
- The credential check's three refusals are a list in boundary rule 4. The local Service's three
  loopback hosts are a list in `D41` rule 9, which `ARCHITECTURE.md` refers to.
- Boundary rule 2's table gains the PM's row for a request's Namespace and what authenticates it,
  so `doctor`'s check, which sends the Namespace's name and the credentials, stays within the data
  rule. The rule now covers every field of every request, as the pinned row does.

## The twelfth round

- "Redo on Temporal" in the failure model now states the two restart cases #1602 settles, and what
  binds until then, rather than leaving them to "The card workflow" alone.
- An outage stops reads, claims and merges only for cards Rigger held no claim on when it began. A
  claim held then keeps its activities in flight, the merge's reads of mergeability among them,
  under that row's own deadlines, and only what its workflow would schedule next waits.
- The data rule covers what Rigger writes into the Service's stored surfaces, the reasons for a
  cancel or a terminate among them. The connection's address, server name, protocol metadata,
  Namespace and credentials are outside it, as the PM's row now scopes it. The release check's
  terminate reason is composed of admitted values alone.

## The thirteenth round

- One dev server per host-tier run now holds with no exception. The run's own global setup and
  teardown prove the helper's start, readiness and stop, and only a failure that starts no server,
  such as a missing CLI, is tested apart.
- The heartbeat pair is fixed when the card workflow schedules the dispatch, so one scheduled but
  not yet started keeps the pair in force then. `D40` rule 5 says the same.
- N bounds the dispatching claims, a maker's or a judge's. A merge claim takes no slot and counts
  toward no N, as in v0, and the restart case #1602 settles counts dispatching claims.

## The fourteenth round

- The heartbeat pair has one sampling point: `decide`'s read for that dispatch. A change saved
  before that read applies to the dispatch, and one saved after it applies from the next dispatch
  `decide` answers. A dispatch keeps the pair read for it. `D40` rule 5 and its notes say the same,
  and the PM's row now says it in the same terms.
- A merge claim holds no slot, so where its fresh `decide` answers anything but its merge, it ends
  `not merged` with no dispatch, as v0's lane does. The workflow carries whether its claim is a
  merge claim into `decide`, which answers `not merged`. The inventory keeps the lane test's cases
  for a changed mergeability and a moved head as workflow tests.

The class sweep checked each of these across the whole delta.

Two candidate sampling points for a live setting or a board fact:

- The heartbeat timeout and interval: fixed above, and the outage, liveness and activity-table
  passages now name the values `decide` read rather than the ones "in force".
- `clock.poll`: read once for each poll, as the poll is armed.
- The connection, N and every setting that is not live: read once at the start of `run`.
- The release check: the board and the event record are each read once, at step 1.
- The outage's claim set: no claim can start while the Service is unreachable, so the claims held
  when the outage began are those held at `run`'s first failed call. The text now says so.
- A board fact `decide` reads and an activity acts on later: the same read-then-act gap v0 has
  between L2's answer and L3's write, with the write's own checks unchanged. Nothing new.

A fresh `decide` answer whose action needs a resource the claim does not hold:

- A merge claim answered a dispatch: fixed above.
- A dispatching claim answered the merge: the merge needs no slot, and waits for the
  `rigger-merge` worker's one slot on its task queue, so no held resource is assumed.
- A claim the engine awaits after a restart: whether it holds a slot beyond the new concurrency is
  one of the two restart cases #1602 settles.
- A cancelled claim: it writes nothing more and dispatches nothing, so no answer is acted on.
- No held lock is assumed by any activity, so no answer needs one.

## The fifteenth round

- A merge claim now carries its target, the pull request number and head SHA the admitting
  decision answered, in place of a flag. `decide` compares its fresh answer with that target, as
  v0's lane compares `next` with the re-read, and proceeds only on a merge of the same pull request
  at the same head. Any other answer, a mergeable merge of another pull request or head among them,
  ends the claim `not merged` with no merge call and no dispatch.
- Both ids are kinds the data rule's input row already admits, pull request numbers and SHAs, and
  the row lists no workflow input by name, so no row changes.
- `D41`'s note to rule 8 and the inventory rows naming `decide`'s inputs, `eligible`, `ask`,
  `repeat` and `merged`, now name the target. The lane test's row keeps three target cases as
  workflow proof: the unchanged target, another head on the same pull request, and another pull
  request at the same head.

## The sixteenth round

- A merge claim's fresh read now runs in v0's order, inside the merge activity, where the
  inventory already puts the lane's re-reads and the waits between them. While the answer says
  mergeability is unknown, the activity waits and reads again under `R-SCHED-26`'s bound, and
  never compares that answer with the target. Only a known answer is compared, and the target is
  checked before every merge call.
- The merge claim's workflow therefore runs no `decide` before the merge activity, and hands the
  target to the activity instead. `D41`'s note to rule 8 says so, and the inventory's `decide`
  input rows are back to the card number and a redo's cause.
- The lane test's row keeps a fourth target case: a first read after admission that is unknown,
  then the required wait, after which the original target merges.
- The PM's rows add a refusal of TLS over an address naming its host by an IP address without
  `serverName`, from the coordinator's ruling for #1598. The `temporal` declaration's list of
  refusals in `ARCHITECTURE.md` and `D40` rule 8 now carry it, naming the landing card rather than
  the pinned id.

## Renumbering after merging main

The PM renumbered this file's `R-SCHED` rows, on the coordinator's rulings. `origin/main` at
`2f8e22ea` holds `R-SCHED-72` to `R-SCHED-96`, and #1651 at `0d1d935e` proposes `R-SCHED-97` to
`R-SCHED-121`. This proposal's `R-SCHED-72` to `R-SCHED-80` therefore become `R-SCHED-122` to
`R-SCHED-130`, in order. A first renumbering to `R-SCHED-109` to `R-SCHED-117` read #1651 as
proposing only `R-SCHED-97` to `R-SCHED-108`, which was wrong. The rounds above keep the ids they
used at the time.

Merging main also brought in a citation of the withdrawn `R-GATE-16`, in "What the owner
provisions". Acceptance item 15 covers the whole of `ARCHITECTURE.md`, so this delta corrects it to
`R-GATE-55`, the successor the retired register names, on the coordinator's ruling. The sentence
still fits: `R-GATE-55` names the same two steps `setup-gate` leaves to the owner.

## The seventeenth round

- An address naming its host by an IP address with TLS on is refused in every shape unless `tls` is
  an object giving `serverName`: `true`, client certificates and an API key among them. The
  connection table gains a row saying how each of its declarations is written for such an address,
  so the client-certificate example no longer has two answers. The three refusals at a start, an
  unset variable, an empty one and an unreadable file, stay separate bullets, as the PM's rows now
  split them.
- After a restart, a claim's workflow runs `decide` on the board and dispatches again only where the
  board still owes the dispatch. A dispatch whose result the board already shows, such as a sound
  marker at the current head and digest, is not done again. The failure model's restart paragraph,
  the redo table's `heartbeat` row, the sleep paragraph, `D41` rule 8 and `D40` rule 7 say the same.
  The two cases #1602 settles are unchanged.
- A re-read of the configuration is judged as the configuration in effect: the live settings as
  read, beside the settings that are not live as the start read them. A re-read that fails is
  refused whole, naming the key, and each live setting keeps its last valid value. So removing
  `clock` while a trigger read at the start is kept is refused, naming `clock.poll`.
- The PM's rows file, committed verbatim, carries these and corrects the abbreviated successor
  citations.

## The eighteenth round

- The local Service's job serves `127.0.0.1` alone, so a Service is local only where the host
  part of `temporal.address` is `127.0.0.1`. For any other host, `localhost` and `::1` among them,
  Rigger supervises no Service. `D41` rule 9 drops its list of loopback hosts, which governed
  nothing but supervision; no requirement ties a connection without TLS to a loopback host. The
  job binds no `::1`, and its address is not derived from the configuration.
- `R-STATE-54`'s example in the PM's rows now names the current head and the card's current
  acceptance digest.

## The nineteenth round

- `localhost` may resolve to `127.0.0.1` and reach the job's listener, as the judge's probe showed.
  Rule 9 is unchanged: Rigger treats the job as the supervised Service only where
  `temporal.address` names `127.0.0.1` itself. `D41`'s note now describes name resolution that way,
  and its reversal names a Service on this Mac reached by another address.
- A sleeping host can pass both of a dispatch's deadlines. The first to pass decides the cause: a
  heartbeat timeout gives a `heartbeat` redo, and a start-to-close timeout gives a `failure`, which
  ends the claim for the engine to pull again. `D40` rule 7, its note, the redo table and the sleep
  paragraph say so, and a redo still dispatches only where the board owes it.
- A hold closes admission at the decision. `decide` runs in the engine's own process, so where L2
  answers a hold it has the engine close admission and make the closer before it returns, as v0's
  `heldJudge` does. The workflow acts only after `decide` returns, so the closer exists before an
  outstanding judge is released. The inventory's `holding` and `heldJudge` rows and the
  `test/hold-close.test.mjs` row say so, and that test keeps its ordering cases.
- Neither F2 nor F3 changes a pinned row: no row names a sleep's cause, and `R-FAIL-8` already
  closes admission when the failure is classified.

## The twentieth round

- The second round to find gaps in the deadline rule, so it is narrowed rather than given more
  cases. A dispatch the Service ends by a timeout takes its cause from the timeout type the Service
  records for it, and no text compares deadline times. Temporal's `TimeoutFailureInfo` holds a single
  `timeout_type` (temporalio/api, `temporal/api/failure/v1/message.proto`, and the enum in
  `temporal/api/enums/v1/workflow.proto`), so one ended attempt has one cause, and coincident
  deadlines need no rule. A worker's exit or a host's sleep is only a reason a timeout passes.
- A heartbeat timeout is a `heartbeat` redo: the board is read first, the dispatch is done again
  only where the board still owes it, and no judge failure is counted.
- A start-to-close timeout is a `failure`. A judge's dispatch so ended reaches L2's settle, which
  the card workflow runs as a Writes activity before the claim ends, so L2 records `judge.failed` at
  the head and digest it dispatched and `R-LOOP-26` to `R-LOOP-29` count it. The engine then pulls
  the card under the cause `failure`, as before.
- "Supervising `run`" no longer gives every dispatch in flight at an exit a `heartbeat` redo. Each
  takes the cause of the timeout the Service records.
- A hold: `decide` closes admission and links the closer before it returns, and sends no status
  notice. The notice runs afterwards as a Writes activity, whose calls still queue through the
  engine one at a time. The inventory's `holding`, `closing` and `notify` rows say so, and the
  closer still exists before an outstanding judge is released.
- No pinned row changes.

## The twenty-first round

- A judge's dispatch the Service ends by a heartbeat or a start-to-close timeout now takes one path,
  correcting round 20's heartbeat row: it reaches L2's settle and is recorded as `judge.failed`. The
  one exception is `R-LOOP-25`'s last row, a process a dead engine left that a later start ended.
  The redo cause is still the recorded timeout type, and other dispatches are unchanged.
- L3 hands the settle the Service's timeout in place of L1's report, as a dispatch that timed out
  with no exit code, and the settle reads the judge's marker itself, as v0's `settledJudge` does.
- The workflow acts on the settle's answer before the claim ends and before any further judge
  dispatch. An escalation is written to the board as a Writes activity, as v0's loop does, and
  nothing is dispatched again. Otherwise the recorded cause's path follows, reading the board
  first. The inventory carries the judge-pair escalation proof, `1437 B2`, over to that path.
- `ARCHITECTURE.md` no longer asserts measured line counts. At `9e973055`,
  `node scripts/package-budget.mjs` measured L0 at 3,243 production lines, L3 at 1,570, and no
  `src/improvement/`. The budget moves and their sizes stay in the architecture as judgments.
- The Writes bound's arithmetic still counts the maker's settle alone. A hold's notice waiting in
  the engine's queue behind other notices has no cheap bound, so that refinement is left out.
- The PM's rows file, committed verbatim, pins one `README.md` Telemetry sentence for #1598.

## The twenty-second round

- The settle now classifies a timed-out judge dispatch by `R-LOOP-25`'s own rows, and the
  Service's timeout type tells it only whether the judge ran past its time. A dispatch whose
  process never started, under either type, is the never-started row: no `judge.failed` and no
  escalation. L1's record of whether the process started travels with the timeout. A started
  dispatch ended by start-to-close has failed, whatever it left. One ended by heartbeat that left a
  readable verdict is read as any other, and one that left none has failed. The dead-engine row
  stays the exception. `D40` rule 7 says the settle classifies by those rows.
- The Writes class names the settle of a judge's dispatch ended by either timeout type.
- An escalation the settle answers is written to the board and returned as the claim's result, so
  the engine's `remember` sets the card aside, whichever type ended the dispatch.
- The inventory names three cases #1602 lands for the judge-pair proof: a second failure by
  heartbeat and by start-to-close each escalate with no further dispatch, and a timeout before the
  process started records no `judge.failed` and no escalation.
- A known change from v0, on the coordinator's ruling: a graceful exit of `run` ends a judge's
  group, so that dispatch, where it left no readable verdict, now counts as `judge.failed` under
  `R-LOOP-25` as written, and two such
  stops at one head and acceptance escalate the card. In v0 neither counted. No row changes.

## The twenty-third round

- Each round that restated `R-LOOP-25` in a table of its own found another missing cell, so the
  restatement is gone. The Service's timeout type names only the redo cause, `heartbeat` or
  `failure`, and never decides whether a judge failed. Whether the judge started, how it exited and
  whether it ran past its time come from L1's record on the host, as in v0, so a start-to-close
  timeout no longer implies the judge ran over.
- One Writes activity in the engine's process settles a judge's dispatch ended by either timeout.
  It runs v0's L2 settle and escalation path unchanged, `settledJudge`, then `remember`, then the
  escalation's write, given L1's record. Every `R-LOOP-25` row is classified as v0 classifies it,
  the dead-engine row and a refused forge read among them.
- The activity returns only a typed result from a closed set, which the data rule's input and
  result row already admits as an enum. The escalation's reason and the dispatch ids stay on the
  host.
- Because `remember` runs before the write, a refused escalation write leaves the card set aside
  for the invocation, and a later invocation retries it (`R-ESCALATE-9`). The claim does not end in
  a way that pulls the card again.
- `judge.failed`'s outcome comes from L1's record. Where L1 ended the group itself and observed no
  exit, it carries no exit code. Whether v0 records a reaped group the same way was not checked
  against code; the text states the choice.
- The inventory names the #1602 cases as v0's settle tests carried over: the `1437 B2` pair,
  `1437 A7`, an on-time readable verdict that start-to-close then ends, a pre-start timeout, a dead
  engine's reaped group, and a refused escalation write that still sets the card aside.

## The twenty-fourth round

- Split at the round cap. Every round on the timed-out judge path found another cell, so its
  mechanism leaves this proposal for #1602, whose acceptance the PM extends. What stays is one rule,
  stated once in "Redo on Temporal" and referred to elsewhere: a judge's dispatch the Service ends
  by either timeout is settled exactly as v0 settles a judge's dispatch, through v0's whole
  judge-panel path. The Service's timeout type names only the redo cause.
- The proposal makes no promise beyond v0. The wording that a later invocation retries a refused
  escalation write is gone. What v0 does when it retries one is a gap that predates this proposal,
  and the PM files it as its own card, #1663.
- The inventory names only the test files that carry over with #1602, `test/judge-dispatch.test.mjs`
  and `test/judge-answer.test.mjs`.

## The twenty-fifth round

- One rule for every interruption. Where a restart finds a claim still open on the Service, the
  claim carries on whatever step was interrupted, a dispatch, `decide`, a write or the merge. Its
  workflow runs `decide` on the board and does only what the board still owes. A write or merge
  the board shows made is not done again, and one it does not show is done again in the same
  claim. A claim no longer open, such as one the release check terminated, starts again from the
  beginning under a new claim, subject to `R-WORK-55`. Round 24 had ended the claim on an
  interrupted `decide`, write or merge instead.
- The workflow tells an interrupted step from a refused one by how its activity ended. One the
  Service ended by its timeout, because its worker went away, is decided again within the claim.
  One that returned a typed failure of its own, such as a write the forge refused, ends the claim
  as before. A second timeout of the same step in a row ends the claim with a typed failure, so a
  step hanging on a live worker cannot hold it for ever. That bound is a choice, the smallest that
  keeps the loop finite.
- The restart paragraph, the activity notes, the Writes figure's overrun, the redo table's
  `failure` row, `D40`'s note on rule 2 and `D41` rule 8 say the same. #1602's two deferred restart
  cases are unchanged.
- The PM's rows file, committed verbatim, narrows `R-STATE-54` to match.

## The twenty-sixth round

- Round 25's in-claim redo is reverted, on the coordinator's ruling. Its bound of two timeouts
  ended claims that were still open, its merge path and a dispatch's start-to-close disagreed with
  carrying on, and a step redone within the claim left no event and no cause.
- Round 24's mechanism is back. An interrupted `decide`, write or merge has its one attempt time
  out, the claim ends with a typed failure, and the engine pulls the card again. The re-pull keeps
  the merge target's check and `R-SCHED-26`'s re-read, and records the existing `pull` event with
  the cause `failure`.
- The restart paragraph now states outcomes only. The engine takes up each claim still open as its
  claim, and from then on the claim goes on or ends by the ordinary rules, so a restart adds no
  path of its own. However it goes on or ends, its next step follows the board and does again only
  what the board still owes. A claim no longer open is worked again under a new claim, subject to
  `R-WORK-55`. `D41` rule 8 says the same. The activity notes, the Writes overrun, the redo table's
  `failure` row and `D40`'s note on rule 2 are back to round 24's text.

## The twenty-seventh round

- Codex r27 F1: the Merge deadline of 5 min could end a merge before `R-SCHED-26`'s last re-read
  and the merge of the original target finished. Codex's probe merged at 361.5 s with each forge
  read just under `FORGE_TIMEOUT`. `R-SCHED-26` bounds the re-reads, so the deadline is now derived
  the way the Writes figure is: a 60 s window, a 5 s wait, a last read of five chained forge calls
  at 60 s each and the merge call at 60 s, 425 s in all. The Merge row is 10 min, which leaves 175 s.
  The merge paragraph points at the figure. No heartbeat was needed, since the re-reads are finite.
- The PM's rows file, committed verbatim, scopes the waiting run's board read to a reachable Service
  and has an outage read the board at the first try that reaches it. The Failure model's outage
  paragraph now says the same. `R-STATE-54` dropped its sentence on #1602's limits, so the restart
  paragraph drops the matching phrase; the two deferred restart cases stay in their own paragraph.

## The twenty-eighth round

- Both judges found the Merge figure undercounted v0's chain: a permission read per distinct
  comment author, check runs then statuses, and a head check before the merge call. Paging makes the
  chain open-ended, so no fixed start-to-close can be sized for it. The Merge activity now
  heartbeats with no details on its own 30 s timer, with a 2 min heartbeat timeout, and keeps a 1 h
  start-to-close as a backstop. The 425 s table is gone.
- The coordinator suggested a heartbeat after each forge call. A timer was chosen instead: the calls
  live in L2 and L0's runners, so a per-call beat would thread a hook through both, while each call
  is already bounded by `FORGE_TIMEOUT` and the beat need only prove the worker alive. A dispatch
  heartbeats on its own timer already, so this extends that. A chain that hangs between calls
  without a forge call is what would reverse it; the backstop bounds that meanwhile.
- `D40` rule 6 holds for the merge activity: a throttle under 2 min still delivers a beat before
  the timeout, and no cadence is measured for it. `D40`'s note says so. A Merge heartbeat timeout
  ends the claim with a typed failure, and the card is pulled again, as any interrupted merge.
- Codex F2: a worker-emitted failure could store a generated message and a stack trace with
  absolute paths. The SDK's source at 6f38a51a passes what workflow code throws through the
  configured failure converter (`vm-shared.ts`, `worker.ts`), so Rigger loads one converter, in
  `src/scheduling/failures.mjs`, that drops every stack trace and cause. `encodeCommonAttributes`
  alone would not do: its documentation leaves encryption to a codec, and with none the encoded
  payload is plain text. A failure the core composes, such as non-determinism, never reaches the
  converter; it gets its own row, on the premise that its wording quotes only activity types and
  ids, which #1600's history proof tests. `D41` rule 3 and its codec reversal say the same. The
  release check takes the failure type from the replay's error class and the cause enum, never a
  message.
- N27-1 and N27-2: the outage paragraph says "each of the run's intervals", and the restart
  paragraph is rewrapped.

## The twenty-ninth round

- At the round cap, the activities' mechanics moved to #1599, on the coordinator's ruling. Each
  round had found another case in the numeric limits and the SDK's cancellation types: the Writes
  figure, the Merge figure, then the Merge heartbeat's backstop (Codex r29 F1) and try-to-cancel
  returning before a write settled (Codex r29 F3). Those are mechanism, and #1599 builds the
  activities.
- The activities table keeps each class's activities and its worker. Its start-to-close, heartbeat
  and cancellation type are set by #1599, under two rules the section states once. A merge
  `R-SCHED-26` admits keeps that row whole while its worker is alive and reaches the Service. A
  claim's workflow returns, and its claim is released, only once every mutating activity it
  started has settled or can make no further forge write, on a cancel too. #1599 lands the limits
  with the proof that they meet both.
- The Writes arithmetic, the Merge reasoning, the heartbeat-range sentence and `D40`'s note on the
  merge heartbeat are gone. `D40` rule 6's throttle rule stays: it cites no activity figure.
- The restart text says an interrupted `decide`, write or merge "ends without settling", with the
  same outcome: the claim ends and the card is pulled again. The workflow's cancel bullet points at
  the second rule.
- The data rule's two failure rows now match the PM's `R-SAFE-12` rows word for word (Claude
  R28-F1, Codex r29 F2), and the list of what never enters names the core's admitted wording as the
  one exception to "another tool's error text". The PM's rows file is committed verbatim.
- Liveness is claimed only "while its worker is alive and reaches the Service" (N28-1). N28-2 went
  with the figures.
- The release check's reading of the failure type, from the error class and the cause enum, is
  proved by #1603, which builds the release check. The converter and the history proof stay with
  #1600.

## The thirtieth round

- Codex r30 F1: "Releasing a claim" released a claim once its groups ended, which left a terminate
  with a Writes call pending and no group, and it let a process L1 could not end stop holding the
  claim. It now states outcomes only, matching Activities rule 2 and the PM's rewritten
  `R-STATE-55`. A claim is released once its run has closed and every mutating activity it started
  has settled or can make no further forge write, however the claim ends, a terminate included. A
  process recorded as not ended keeps the claim held, and its `R-STATE-19` record tells the owner.
  The mechanism sentences went to #1599 and #1602, and #1602's test bullet names both of its cases.
- Rule 2 now covers every end, a cancel or a terminate included.
- The restart paragraph is rewrapped (Claude N29-4). The PM's rows file is committed verbatim.

## The thirty-first round

- Both judges found the release condition too narrow at "no further forge write". Activities rule 2
  and "Releasing a claim" now match the PM's rewritten `R-STATE-55`: every mutating activity has
  settled or can make no further write to the board, the forge or the card's workspace. Workspace
  preparation joins the mutating activities. It belongs to the Dispatch class, as the inventory's
  `made` row places it, so the Activities table names it there and the inventory says "workspace
  preparation" in place of "workspace make".
- A process recorded as not ended keeps the claim held until a poll finds it ended, and the engine
  releases the claim at the first check after it has. That is the one exception to `R-STATE-19`, and
  nothing else waits on that process.
- #1602's test bullet names its four cases: a group alive, a Writes call pending with no group,
  workspace preparation holding a change with no group, and a process recorded as not ended. No
  other text used the "forge write" release wording. The PM's rows file is committed verbatim.

## The thirty-second round

- Codex r32: the poll and the exception to `R-STATE-19` for a process recorded as not ended are
  gone, following the PM's rewritten `R-STATE-55`. Such a process now stands as a sign until L1
  shows it gone, and "Releasing a claim" points at "Signs of an earlier dispatch's process" for the
  run's stop rather than restating it.
- Workspace removal joins the mutating activities beside preparation. The inventory placed the
  removal L1 does under the claim nowhere but in `work`'s card-workflow action, so it goes with
  preparation in the Dispatch class. The Activities table and the inventory's `work` row both name
  it "workspace removal".
- #1602's test bullet names its five cases. The inventory's sign rows (`observeSigns`, `stopped`,
  `reap`, `hasSigns`, `halted`) keep the sign stop in the engine, reading each sign from L1's record
  on the host, which agrees with the new text. The PM's rows file is committed verbatim.

## The thirty-third round

- Codex r33 F1: the merge claim returned the merge activity's result and left the cleanup after a
  merge without a fate. v0's lane records `merge.end`, then, only once it is accepted, removes the
  card's directories for a merge that ended merged or already merged, then runs L2's settle. The
  card workflow now keeps that order: the merge activity records `merge.end` before it returns, and
  the claim runs workspace removal (Dispatch class) and then the merge's settle (Writes class)
  before its workflow returns. Rule 2's release condition covers both.
- Where the sink refuses `merge.end`, the claim removes and moves nothing, and a later pull that
  reads the merge does the cleanup under `R-WORK-35`. #1602 carries v0's order and refusal tests
  forward.
- The inventory's `merged` row and its `value` row (`laneL2.mergeEnded`) give the same fates. The
  `value` row was "deleted" before; the settle now runs as a Writes activity. The target
  definitions for the Writes and Dispatch activities name a merge's settle and the removal.

## The thirty-fourth round

- Codex r34 F1 and Claude N33-1: round 33 ran removal and the settle for any merge whose `merge.end`
  was accepted. v0 runs them only where L2's merge call itself answered: merged, already merged or
  refused. A merge whose call rejected with its write marked made records `merge.end` with the
  forge's result and SHA, ends its claim with the reporting failure (`R-RECORD-9`), and removes and
  settles nothing, even where `merge.end` was accepted; a later pull cleans up. A merge with no call,
  and a merge whose call failed, settle nothing either. "The card workflow" and the inventory's
  `merged` row say so, and #1602 carries the made-merge case of `test/write-made-callers.test.mjs`
  forward.
- Claude N33-2: the workers paragraph says a merge claim "dispatches no role". N33-3: the long line
  in the merge bullets went with the rewrite.

## The thirty-fifth round

- Codex r35 F1: the release check's fallback described every card whose latest `pull` had no
  `slot.release` after it. A merge claim holds no slot and records none, so every completed merge
  was described again at every start, and the set only grew. The engine now records the release of
  every claim. A dispatching claim keeps `slot.release`; a merge claim records a new L3 event,
  `merge.release`, as the engine releases it. The fallback stops at either.
- `slot.release` was not reused because throughput and utilization count it as a slot's release,
  and a merge claim holds no slot. `merge.end` cannot show closure, since the removal and the settle
  follow it under the claim. A refused `merge.release` keeps that one card described until its next
  `pull`, a residual `R-RECORD-9` already reports. #1603 proves an ordinary start describes no
  completed merge claim, and the inventory's `release` row records both events.
- Claude N34-1 and N34-2: the telemetry line says a merge claim "dispatches no role", and the
  workers paragraph says it once.

## The thirty-sixth round

- Codex r36 F1 found the release check's selector still unsound: retained v0 history entered its
  event arm, and its board arm described a completed merge left in Review. At the round cap, step 1
  now states outcomes only, on the coordinator's ruling. It describes every workflow that may still
  be open, a Ready card's and a merge still open after its Done move. It describes none whose
  release was recorded and none known only from retained v0 history, so its reads stay bounded by
  the claims that may still be open. It may describe a claim whose release went unrecorded only
  until the card's next `pull`. #1603 owns the selector, how a Temporal claim is told apart from v0
  history, and the proof. `merge.release`, which #1602 records, stays, because the outcome needs a
  recorded release.
- Codex r36 F2: a run the release check terminated, or the owner cancelled or terminated, no longer
  promises a new claim. The engine reads the board again and claims the card only where the board
  still owes it work (`D41` rule 8), so a merge terminated after its Done move is not claimed
  again. The restart paragraph, the release check, the redo table's `release` and `cancel` rows
  and "Steering" say so, and #1603's after-Done case proves it. The PM's rows file, whose upgrade
  lines say the same, is committed verbatim.

## The thirty-seventh round

- Both judges' findings this round were in the PM's rows file, whose fixed `R-STATE-54`
  closed-claim branch and README steering lines are committed verbatim.
- Claude N36-1: the restart paragraph, the activity notes and the redo table's `failure` row no
  longer say "the engine pulls the card again" after a typed failure. Each says, as the `release`
  and `cancel` rows do, that the engine reads the board again and claims the card only where the
  board still owes it work.
- Claude N36-2: the over-length prose lines from "Live settings" to "Testing Temporal components"
  are rewrapped, and none there passes 100 characters.

## The thirty-eighth round

- Codex r38 F1: the outage passage kept `run` up through an outage even with a sign standing. A
  standing sign now comes first, and `R-STATE-36` and `R-STATE-37` govern the run, outage or not, as
  the PM's `R-SCHED-122`, committed verbatim, now says.
- Codex r38 F2: `D41` rule 3 said what Rigger hands the Service is kept to ids, narrower than the
  data rule, which admits durations among others. It now refers to the data rule in boundary rule 2
  instead of restating it.
- Claude N37-1: the restart paragraph's two board re-reads are one sentence, covering a claim ended
  by a typed failure and one no longer open.

## The thirty-ninth round

- The Codex engineer marker's F1: boundary rule 2's table had no row for an activity's scheduling
  fields, which the Service stores. It now admits them as the PM's new `R-SAFE-12` row does,
  committed verbatim: the activity's id, its type name from the closed set, its start-to-close and
  heartbeat timeouts as durations, and its retry policy as a count of attempts, each a duration,
  count or name Rigger's code fixes, and nothing else.
- The Codex architect marker's B1: "The release check" and `D41`'s note on rule 4 said a release
  redoes each dispatch in flight whatever else it does, against `D41` rule 8 and the redo table. Both
  now say the old process groups end at shutdown, and what runs next, a second dispatch among it,
  follows what the board still owes, so a judge whose sound marker is already posted at the current
  head and acceptance is not dispatched again. The check still runs at every start, before any
  worker polls.
- The scheduling-fields row first said each field is one "Rigger's code fixes", which a dispatch's
  heartbeat timeout, read from the live configuration, is not. The PM's row and boundary rule 2 now
  say "fixed by Rigger's code or read from Rigger's configuration".

## The fortieth round

- Boundary rule 2's scheduling-fields row now matches the PM's widened `R-SAFE-12` row. It admits
  any of an activity's timeouts, among them the schedule-to-close and schedule-to-start the Service
  normalizes, and a retry policy holding the intervals and backoff coefficient Temporal sets by
  default beside the count of attempts. The activity id is bounded to fixed literals, card numbers
  and counts, as workflow ids are (N39-2). No consumer content goes there. The rule's prose list of
  stored surfaces names the scheduling fields (N39-1).
- Codex architect F2: "Supervising `run`"'s Exit bullet said every dispatch in flight ends by its
  recorded timeout. One the release check terminates first takes the cause `release`, as the redo
  table has it; only the others end by their recorded timeout and take its cause.
- Codex reviewer F1: the PM's `R-STATE-55` now holds the claim's own release until every mutating
  activity has settled or can write no more. "Releasing a claim" and the release check already read
  that way, so neither changed. The PM's rows file is committed verbatim.

## The forty-first round

- All three Codex roles: the Exit bullet in "Supervising `run`" named a recorded timeout as how a
  dispatch in flight ends, where the owner can cancel or terminate the run first, and its judge
  sentence reached past the scope "Redo on Temporal" gives that rule. It now says each dispatch in
  flight ends however the Service records it ending, with the cause the redo table gives, names
  the owner's cancel or terminate, a recorded timeout and the release check's terminate as
  instances, and settles a judge's dispatch within that rule's scope.
- Codex reviewer F2 and engineer F2: the inventory's `release` row released at the close of
  `card-<n>`. It now releases once the condition "Releasing a claim" gives holds, and names #1602
  as owning the mechanism.
- Codex architect B2: `D40` rule 8's TLS conditions are list entries, one to a condition: the
  trust roots without and with a private certificate authority, and the two refusals. The
  outcomes are unchanged.
- Claude N40-1: the two long lines are rewrapped.
