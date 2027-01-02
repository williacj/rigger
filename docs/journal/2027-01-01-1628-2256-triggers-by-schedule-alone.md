<!-- ABOUTME: Card #2256's argument: why clock triggers fire from Temporal Schedules alone, what D50 and D51 change, and where each acceptance item is met. -->
# Clock triggers fired by Temporal Schedules alone

Card #2256 (T1 of the Temporal phase 1 epic #1596) is the architect's structure delta and the
re-pinned rows for #1601. It builds nothing. This pull request is a proposal: the owner ratifies it
with the owner's marker (`D48` rules 4 and 7), and nothing in it binds before that merge.

## The problem, and its evidence

`D43`, as merged by #1638, had the engine decide which occurrences fire. It kept a backstop timer,
a firing queue, catch-up moments and owed and armed records, because a Schedule under `Skip` drops
occurrences while a run is open (J6 in `docs/journal/2026-12-22-2330-1638-schedule-measurements.md`).
That design left gaps #1951 was filed to close, and its architect's attack found that no class of
them closes whole (#1951, "What can close, and what only narrows"). Two of them, B3 and B5, needed an
owner ruling on `D41` rule 4, because the Service offers no source that finds every open trigger run.

The peers design, section 4 of 2241#8272606515, replaces the engine's decision with the Schedule
alone. The owner took it in PV-U157 (1542#8272601455 item 2): timed triggers change now, before
#1601 builds them, and #1951 closes. The architect's check at 2241#8291783717 found section 4 sound,
with three consequences: `D41` is superseded, not amended; the firing reads the configuration as
`D38` stands; and the firing activity is a new Activities class (ruling P7). The owner ruled at
2241#8292194015 that #1603 merges before #1601.

## What it rests on

- **`D50`** supersedes `D43`. Its rules 1 to 7 are `D43`'s, each changed as section 4's `D43` table
  gives: rule 1 stays, with the run carrying the firing and the Schedules read from the Service;
  rule 2 goes, and its place holds the rule that no engine decides; rule 3 goes, and once-only
  rests on one run per occurrence and the mark; rule 4 takes `AllowAll`, a window and an execution
  timeout of the interval plus 15 minutes; rule 5 stays; rule 6 is section 4's lateness rule; rule 7
  is reversed. Each rule carries what reverses it.
- **`D51`** supersedes `D41`. Rules 1, 2, 3, 5, 7, 8 and 9 and the deferred table are `D41`'s,
  word for word. Rule 4 replays card workflows alone and leaves trigger runs open and unreplayed,
  with its other two sentences unchanged. Rule 6 is the switch-over with no record. Rule 10 is new:
  a changed trigger workflow takes a new type name, kept in the bundle through the next release.
- The id scan: `D49` was the highest id at `origin/main` `6a3a4d1e` on 2027-01-01, in
  `docs/spec/decisions/` and in `docs/spec/decisions-retired.md`. No open pull request then named
  `D50` or above. So the successors take `D50` and `D51`, as the register's preamble allocates.

## Choices this delta makes, and what reverses them

Each is mine under `D18` rule 2, unratified until the owner's marker.

1. **What a firing records.** Each try records v0's clock start, `trigger` with `trigger: 'clock'`
   and a `try`, and no `after`, before it acts outside Rigger, as the halt asks. A firing that opens
   or finds a card, or runs `report`, then records `trigger.outcome` in v0's form, with outcome
   `card` or `job` alone. I read v0's parser, `unlikeEvent` and `triggerRecord` in
   `src/scheduling/loop.mjs` at `6a3a4d1e`: it ignores a field it does not check, such as `try`,
   reads a start with no outcome as pending, and records a pending start with no `after` abandoned
   in `settleReports`, opening nothing. So a rollback after a try that opened its card and stopped
   before its outcome opens no second card. Round 1 chose this over the earlier `trigger.started`,
   which v0 ignored: its catch-up then opened a second card through `openClockCard`, which scans no
   mark. Reversed by a consumer whose trigger must not lose the occurrences across the switch-over
   (`D51`, rule 6's note).
2. **The Firing class's limits.** `ARCHITECTURE.md`'s "Activities" gains rule 3: a try the Service
   timed out makes no write after the 216-second wait ends. The heartbeat timeout plus one interval
   stays under 216 seconds, the start-to-close timeout under 15 minutes, and the cancellation type
   has the workflow await the try. #1601 sets the values, as every other class's card does.
3. **`R-SAFE-15`.** Admitting the execution timeout changes what may enter the Service, so the
   row takes a new id and withdraws `R-SAFE-14`, under the preamble's test. Its Schedule row also
   admits what the trigger workflow newly writes: the pickup time, a try's number, the wait as a
   timer's duration, and an owner's pause and note written back unchanged by an update. The card's
   item names the execution timeout; the rest I found reading what the workflow stores, and left
   out would make #1601 break the row.
4. **The `from` cells.** `R-CONFIG-25` and `R-CONFIG-26` are as #1638 pinned them, with `from`
   citing `D50` in place of the superseded `D43`. Their rule is `D50` rule 5, which is `D43` rule 5.
5. **Citations elsewhere.** `ARCHITECTURE.md`, `src/cli/doctor.mjs` and
   `test/launchd-temporal.test.mjs` cited `D41` rules that `D51` carries unchanged, so they now cite
   `D51`. Requirement rows whose `from` cites `D41` stay, because this card changes no file under
   `docs/spec/requirements/`, and a retired id still resolves.

## What it changes underneath

- L3: the trigger workflow in `workflows.mjs`, the firing activity in `activities.mjs`, the
  reconcile in `loop.mjs`, and the firing table and plan in `triggers.mjs`.
- L2: the look by the mark and the placing, in `transitions.mjs`.
- L0: the Schedule calls in `temporal.mjs`, with list added.
- `clock.mjs`'s timer wakes L3 for the poll alone from #1601's merge.
- No `README.md` verb is added. The pinned `README.md` delta changes "Configuration" and "Upgrading
  Rigger", which are the owner's.

## Out of scope

- **The peers design's other slices.** `D11`, `D38` rule 2 and `R-WORK-4` change in S0a and later
  slices (2241#8291783717, section 5). `D51` keeps rules 1 and 5 as `D41` had them.
- **The config read at the default branch.** The firing reads the configuration as `D38` stands
  until the decision superseding `D38` rule 2 lands (ruling P7).
- **Measuring on Temporal Cloud.** The spike #2255 measures J6 and J7 there. #1601's host tests run
  on the dev server.
- **Editing `docs/spec/requirements/`.** Every row lands with #1601.

## What it costs

- A Schedule deleted or edited by hand misses occurrences until the next start.
- Firings may overlap or come out of order.
- A card the board refuses until its run times out stays in no column, named.
- A host that sleeps between a try's look and its write can leave two cards for one occurrence.
- The switch-over loses the occurrences between v0's stop and the first start, and any firing v0
  left pending. This repository's `rigger.config.mjs` declares no trigger, so neither reaches it.

## Guarantees narrowed in round 1

The judges at round 1 found five guarantees the design could not keep without a record or a lock of
its own. Each narrowing is cheaper than the machinery that would keep the wider promise:

- `R-SCHED-135`: a run the Service started before a change of schedule fires where both schedules
  name its time. Keeping it out would need the firing to describe its Schedule, or the action to
  carry when the trigger was declared.
- `R-SCHED-161` and `D50` rule 7: an occurrence the owner backfills after lifting a pause fires as
  any backfill does. Round 2 replaced this with the class of runs by hand, below.
- `R-SCHED-166` and `R-SCHED-169`: a finish only at a try that begins before the run's execution
  timeout. A recovery in the run's last wait finishes nothing, and `R-SCHED-167` has named the card.
- `R-SCHED-167`: the issue's event repeats where a worker stops between it and the try's answer. It
  is never lost, since the workflow learns the issue only from that answer.

Three more fixes keep their guarantee. `R-SCHED-134`'s dimensions let the next occurrence's coming
due govern first. `D51` rule 10 and the owner's edit row tell a retained type from a dropped one.
`D50` rule 1 now names a real reversal, a Service that keeps no Schedules for the consumer, and
the weekday case moves to rule 5's. The proof rows for steps 3 and 6 move to the host tier for the
workflow's wiring, with the decision itself kept deterministic.

## The class narrowed in round 2

The round-2 judges found more cases of one class: the firing cannot tell what happened around its
run. The owner ruled at 2256#8295177052 to narrow the class rather than chase its instances:

- **Runs by hand.** A run that a trigger, a backfill or an edit of a Schedule by hand started is the
  owner's act (`D50` rule 8, `R-SCHED-164`). Rigger ends it without failing and promises nothing
  more; it may fire, before its time included, and open a second card. This removes round 1's
  backfill exception from `R-SCHED-161` and `D50` rule 7. `R-SCHED-134`, `R-SCHED-135`, the owner's
  acts table and `README.md`'s pause sentence point to the class. Round 1's `R-SCHED-135` exception
  for a run the Schedule's own spec started before a change stays, since that run is not by hand.
- **A declaration changed between tries.** The workflow keeps its first answer, as it keeps the
  pickup time, so a later try fires that answer's work. The answer now comes from its own activity,
  which writes nothing, so a worker that dies before it returns has done nothing outside Rigger.
  Where the later declaration gives no card template, the try places a card it finds by its mark,
  or records the occurrence unsettled (`D50` rule 3, `R-SCHED-170`). I chose a separate answer
  activity over carrying the answer in a failed try's result, because a try that dies loses that
  result after it may have opened the issue.
- **The last try's notice.** The event naming an issue is best effort on the last try before the
  run's execution timeout (`R-SCHED-167`, `R-SCHED-169`).

Two findings are fixed exactly. A pickup at the time the next occurrence came due is `missed`, in
`D50` rule 6, the firing table, `R-SCHED-134` and the proof. v0 at a rollback takes, at each start,
one start per trigger as pending, the one whose occurrence the record first names last, and leaves
the others for later starts. I ran the judges' probe through v0's loop at `efd2f823`: with v0's
pending card start and, after it, a Temporal start with no outcome, the first start recorded the
Temporal start abandoned and opened nothing, and the second opened v0's card. The probe is not
committed.

## Assumptions, marked where they stand

- That an update of a Schedule's spec starts no run for a time before the update. J14 measured a
  create alone. #1601's host row for a changed schedule measures it.
- That 216 seconds exceeds how long a timed-out try can still write. The Firing class's rule 3 makes
  it hold by construction, and its proof lands with #1601.

## The checks

Run in this worktree before the pull request, each at the head it names in the pull request body:
`npm run lint:spec-style`, `npm run check:references` and `npm run matrix:check`.

## Where each acceptance item is met

| Item | Where |
|---|---|
| `D43` retired, superseded, file gone | `docs/spec/decisions-retired.md`, "D43"; `docs/spec/decisions/D43.md` deleted |
| `D43`'s successor states each change | `docs/spec/decisions/D50.md`, rules 1 to 7 and "Reversed by" |
| `D41` retired; rules other than 4 and 6 unchanged | `docs/spec/decisions-retired.md`, "D41"; `docs/spec/decisions/D51.md`, rules 1, 2, 3, 5, 7, 8, 9 |
| the release check and trigger runs; rule 4's other sentences | `D51` rule 4 |
| how long a trigger workflow type stays | `D51` rule 10 and its note |
| the switch-over with no record; a pending v0 firing | `D51` rule 6 |
| `trigger` and `trigger.outcome`; v0 at a rollback | `D51` rule 6 and its notes |
| steps 1 to 7, config as `D38` stands | `ARCHITECTURE.md`, "What fires an occurrence"; "A start under `run`" for the reconcile |
| the reconcile | `ARCHITECTURE.md`, "A start under `run`" |
| the owner's acts, each case, declaration changes | `ARCHITECTURE.md`, "What the owner does on the Service" and "Each case" |
| no passage of the engine's old decision after #1601 | `ARCHITECTURE.md`; v0's "How a clock trigger fires" binds until #1601's merge alone |
| `run` kept up; the poll-only timer | `ARCHITECTURE.md`, "While a clock trigger keeps `run` up" |
| the Firing class | `ARCHITECTURE.md`, "Activities", its table and rule 3 |
| "Where each part lives" | `ARCHITECTURE.md`, "Where each part lives" |
| the release check, step 1 | `ARCHITECTURE.md`, "The release check", step 1 |
| the Schedule double | `ARCHITECTURE.md`, "Doubles" |
| the rows re-pinned, `R-SCHED-170` and `R-SCHED-167` | `docs/proposals/temporal-trigger-rows.md`, "The rows" |
| `R-SAFE-14`'s change and its id | `docs/proposals/temporal-trigger-rows.md`, "Ids" and "`R-SAFE-15`" |
| the proof rows, with the four named | `docs/proposals/temporal-trigger-rows.md`, "The proof #1601 carries" |
| no proof row of the engine's old decision | the same section |
| the `README.md` delta | `docs/proposals/temporal-trigger-rows.md`, "The proposed `README.md` delta" |
| the card-6 rows of the inventory | `docs/proposals/temporal-loop-inventory.md` |
| no file under `docs/spec/requirements/` changed | the diff |
