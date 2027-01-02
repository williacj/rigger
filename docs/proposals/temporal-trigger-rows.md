ABOUTME: The proposal of card #2256 for clock triggers fired by Temporal Schedules alone: the pinned requirement rows #1601 lands,
the rows they withdraw, the proof #1601 carries for each, and the README.md delta for triggers.

# Clock triggers on Temporal Schedules: the proposed rows

**This file is a proposal, and binds nothing.** Card #2256 re-pins the rows and the `README.md`
delta below, with the `ARCHITECTURE.md` delta, `D50` and `D51` in the same pull request. It replaces
the pin #1638 made. The owner ratifies them with the owner's marker on that pull request (`D48`
rules 4 and 7). No row here is in `docs/spec/requirements/`. Each lands there with #1601, the card
that claims it with a test (`D17` rule 6.1). The fences opened with `markdown` hold the text #1601
lands, word for word.

`ARCHITECTURE.md`, "Clock triggers on Temporal", is the structure these rows rest on. `D50` holds
each choice and what would reverse it, and `D51` holds the switch-over and the release check.
Section 4 of 2241#8272606515 gives each row's change, in its table "For #1601's author", and the
architect's check at 2241#8291783717 keeps `R-SCHED-170` as #1638 pinned it (ruling P7).

## Ids

The rows here use `R-SCHED-134`, `R-SCHED-135`, `R-SCHED-160` to `R-SCHED-170`, `R-CONFIG-25`,
`R-CONFIG-26` and `R-SAFE-15`. #1638 pinned each `R-SCHED` and `R-CONFIG` id here, and none has
landed. A scan at `origin/main` `6a3a4d1e` on 2027-01-01 found each id in no file under
`docs/spec/requirements/` and not in `docs/spec/requirements-retired.md`. It found `R-SAFE-14` the
highest `R-SAFE` id in either, and in any file under `docs/proposals/` or `docs/journal/`. The one
open pull request then, #2212, names no `R-SAFE` id. So the successor to `R-SAFE-14` takes
`R-SAFE-15`, as the preamble of `docs/spec/requirements.md` allocates a new id in its group.

`R-SCHED-133` is not landed, and its id stays unallocated. #1638 pinned it for a start that cannot
read the event record, and no firing reads the record now.

## Which card lands each row

Every row lands with #1601 (card 6).

| Row | Withdraws |
|---|---|
| `R-SCHED-134` — missed occurrences, and catch-up | `R-SCHED-8` |
| `R-SCHED-135` — when a clock trigger is newly declared | `R-SCHED-36` |
| `R-SCHED-37` — re-cited to `R-SCHED-135`, its text otherwise unchanged | — |
| `R-SCHED-160` — several `report` occurrences | — |
| `R-SCHED-161` — a paused Schedule stops its trigger | — |
| `R-SCHED-162` — firing while a sign stands | — |
| `R-SCHED-163` — a Schedule deleted or edited by hand | — |
| `R-SCHED-164` — only declared occurrences fire, one card for each | — |
| `R-SCHED-165` — a Schedule that names no declared trigger | — |
| `R-SCHED-166` — a firing begun before an outage | — |
| `R-SCHED-167` — naming a firing that fails | — |
| `R-SCHED-168` — a card a person placed first | — |
| `R-SCHED-169` — a firing's card reaches Ready | — |
| `R-SCHED-170` — the template or job a firing uses, and a changed catch-up setting | — |
| `R-CONFIG-25` — a trigger's interval | — |
| `R-CONFIG-26` — a trigger's anchor | — |
| `R-SAFE-15` — what may enter the Temporal Service, with a Schedule's execution timeout | `R-SAFE-14` |
| none: `R-SCHED-38` is withdrawn with no successor, since no firing reads the event record | `R-SCHED-38` |

## The rows

### `R-SCHED-134`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-134 | An occurrence of a clock trigger that Rigger could first act on only at or after the time the trigger's next occurrence came due fires nothing, whatever its catch-up setting. One Rigger could first act on more than 60 seconds after it came due, and before the next came due, fires under `fire` and not under `skip`. Rigger never fires once for each missed occurrence. A missed occurrence is outside R-SCHED-31. The occurrences Rigger missed are in `### R-SCHED-134 — Occurrences Rigger missed`. Withdraws R-SCHED-8. | the engine | the test suite | D50 |

### R-SCHED-134 — Occurrences Rigger missed

Rigger first acts on an occurrence when a `rigger run` first takes it up, by the Temporal Service's
clock. A later try at the same occurrence keeps that time. "Late" means more than 60 seconds after
the occurrence came due. Each occurrence is missed or not on its own.

| The occurrence | Scope |
|---|---|
| Rigger first acted on it at or after the time the trigger's next occurrence came due, for any cause: `rigger run` stopped or never started, only `rigger once` running, the host asleep, or an outage. This row governs however soon after its coming due that was, as for a 10-second trigger first acted on 20 seconds late, or a 60-second one exactly 60 seconds late | in: missed, and fires nothing under either setting |
| Rigger first acted on it late, and before the next came due, for any of the causes above | in: missed, and fires under `fire` alone |
| Rigger first acted on it within 60 seconds of its coming due, and before the next came due | out: it fires as R-SCHED-31 has it |
| Rigger first acted on it within 60 seconds and before the next came due, and a try at it failed, so that a later try acts on it late | out: it fires as R-SCHED-31 has it, the first time counting |
| it came due before its trigger was newly declared | out: R-SCHED-135 governs it |
| it came due while its Temporal Schedule was paused | out: R-SCHED-161 governs it |
| its run was started by a trigger, a backfill or an edit of its Temporal Schedule by hand | out: R-SCHED-164 governs it |
| it came due while its Temporal Schedule was deleted or edited by hand | out: R-SCHED-163 governs it |
| it came due more than the trigger's interval plus 15 minutes before Rigger could first act on it | in: missed, since the next occurrence came due first |
```

### `R-SCHED-135`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-135 | A clock trigger is newly declared at a start under `rigger run` where its Temporal Schedule is absent, or holds another schedule than the declaration's. It first fires at its first scheduled occurrence after that start. It never fires for an occurrence before that start, except one whose run the Temporal Service started before it at a time both schedules name. A run started by hand is outside this row, as R-SCHED-164 has it. Its states are in `### R-SCHED-135 — When a trigger is newly declared`. Withdraws R-SCHED-36. | the engine | the test suite | D50 |

### R-SCHED-135 — When a trigger is newly declared

| At the start | Scope |
|---|---|
| no Temporal Schedule of the trigger's name exists, as at its first declaration | in: newly declared |
| the first start of an engine that fires clock triggers by their Schedules, the switch-over from v0 | in: newly declared |
| its Schedule holds another schedule, whether the consumer changed the declaration, changed it back to an earlier one, or the owner edited the Schedule by hand | in: newly declared |
| its Schedule was deleted, by the owner by hand or by an earlier start that did not declare the trigger | in: newly declared |
| its Schedule holds the declaration's schedule | out: as it was declared |
| removed and declared again with no start under `rigger run` between | out: as it was declared, since no start deleted its Schedule |
| only its card template, internal job or catch-up setting changed since the latest start | out: as it was declared, as R-SCHED-37 has it |
| its Schedule paused | out: the pause leaves the schedule as it was, and R-SCHED-161 governs firing |
| its schedule changed, and a run the Service started before the start, at a time both the old and the new schedule name, is still open | in: newly declared, and that run fires as R-SCHED-134 has it, since it carries nothing of the schedule it was started under |
```

### `R-SCHED-37`, re-cited, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-37 | A clock trigger is identified by its name. A trigger whose schedule changes is newly declared under `R-SCHED-135`. A change to its card template, its internal job or its catch-up setting leaves it as it was declared. | the engine | the test suite | |
```

### `R-SCHED-160` to `R-SCHED-170`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-160 | Where several occurrences of a clock trigger whose work is `report` fire, Rigger runs `report` once for each of them, in any order. Where a try at one of them fails, Rigger may run `report` for it again, and a trigger or backfill by hand of its Temporal Schedule may run it again for an occurrence. | the engine | the test suite | D50 |
| R-SCHED-161 | A pause of a clock trigger's Temporal Schedule, whether the owner or the Service made it, stops that trigger. No occurrence that comes due while the pause stands fires, then or later. A run started by hand, a backfill while the pause stands included, is outside this row, as R-SCHED-164 has it. An occurrence that came due before the pause fires as it would unpaused. No start under `rigger run` lifts the pause. | the engine | the test suite | D50 |
| R-SCHED-162 | While `rigger run` stays up with a sign standing under R-STATE-57, Rigger fires each clock trigger that comes due, as it does with no sign standing. | the engine | the test suite | |
| R-SCHED-163 | Each start under `rigger run` creates a clock trigger's Temporal Schedule where it is absent, and restores its spec, action and policies to those the declaration gives. Until that start, an occurrence the declaration names that a Schedule the owner deleted or edited by hand does not start fires nothing, and is outside R-SCHED-31. | the engine | the test suite | D50 |
| R-SCHED-164 | Of the runs its Temporal Schedule starts by the declared spec, a clock trigger fires only at occurrences its declaration names, and Rigger opens at most one card for each. A run of a Schedule that names no declared trigger fires nothing, nor does a workflow run started by hand outside any Schedule. A run that a trigger, a backfill or an edit of the Schedule by hand started is the owner's act. Rigger ends it without failing, and promises nothing more of it: it may fire, before its time included, and open a second card for an occurrence. A host that sleeps between Rigger's look for an occurrence's card and its opening of one, and wakes after Rigger fired that occurrence again, can leave two cards for it, which is outside this row and R-SCHED-32. | the engine | the test suite | D50 |
| R-SCHED-165 | At each start under `rigger run`, Rigger deletes each Temporal Schedule in its Namespace whose id begins with `trigger-` and names no clock trigger that start declares. It leaves every other Schedule as it is. A run such a Schedule started fires nothing. | the engine | the test suite | D50 |
| R-SCHED-166 | A clock trigger's firing that began before an outage of the Temporal Service, as R-SCHED-132 defines one, opens no second issue for that occurrence. Where it had not finished, Rigger finishes it at its first try after the outage ends, where that try begins within the trigger's interval plus 15 minutes of the occurrence's run beginning. A try begins 216 seconds after the try before it failed. Where its work is `report`, R-SCHED-160 governs running it again. | the engine | the test suite | D50 |
| R-SCHED-167 | Where a clock trigger's firing cannot open its card or place it on the board, Rigger names the trigger, the occurrence and any issue it opened, at the first failure. It names them in its output and in one event of its event record for that run. It names them in its output again at each later failed try. Where it first opens or finds the issue at a later failed try in that run, it names the issue in one more event, at that try. Where Rigger stops after that event and before the try ends, its next failed try names the issue in that event again. On the last try before the run's execution timeout, that event is best effort: where Rigger stops before recording it, no event names the issue. "That run" is the occurrence's trigger run, across all its tries and any restart of the worker between them. | the engine | the test suite | |
| R-SCHED-168 | Where a person places a clock trigger's card in a board column before Rigger adds it to the board, Rigger leaves the card in that column. | the engine | the test suite | |
| R-SCHED-169 | A card a clock trigger opened, still open and on no column of the board, reaches Ready at Rigger's first try after the board takes writes, where that try begins within the trigger's interval plus 15 minutes of the Temporal Service starting that occurrence's run. A try begins 216 seconds after the try before it failed. That holds across a refused board add, a refused record of the firing, a restart of Rigger before either, and a change of the trigger's declaration between tries. Rigger tries it until then, and R-SCHED-167 names a card still refused, as far as its last try allows. A card v0 opened for a firing it left pending at the switch-over is outside this row. | the engine | the test suite | D50 |
| R-SCHED-170 | An occurrence's run keeps the work and the catch-up answer of its first answer, whatever the declaration a later try reads. A clock trigger's firing opens its card from the template that the latest start under `rigger run` read. Where that start gives the trigger no card template, a firing whose first answer named a card places a card it finds by its mark, and otherwise records the occurrence unsettled, opening none. Where its catch-up setting changed while occurrences of it were missed, the setting read by the start before each one's first answer governs it. | the engine | the test suite | |
```

### `R-CONFIG-25` and `R-CONFIG-26`, landing with #1601

Each is as #1638 pinned it, with its `from` cell citing `D50`, whose rule 5 carries `D43` rule 5
unchanged.

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-25 | Rigger refuses a configuration that declares a clock trigger whose `interval` is not a whole number of seconds from 1,000 to 31,536,000,000 milliseconds. The refusal names the trigger's `interval`. | the config validator | the test suite | D50 |
| R-CONFIG-26 | Rigger refuses a configuration that declares a clock trigger whose `anchor` has fractional seconds, or falls after `2099-12-31T00:00:00Z`. The refusal names the trigger's `anchor`. | the config validator | the test suite | D50 |
```

### `R-SAFE-15`, landing with #1601

It withdraws `R-SAFE-14`, because admitting a Schedule's execution timeout changes what may enter
the Service (the preamble of `docs/spec/requirements.md`, "Ids and lifespan"). Its other rows are
`R-SAFE-14`'s, as at `origin/main` `6a3a4d1e`. The Schedule's row also admits what the trigger
workflow adds under `D50`: the time a run was first picked up, a try's number, the wait between
tries as a timer's duration, and a pause and note the owner set, which Rigger writes back unchanged
when it updates the Schedule.

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SAFE-15 | Rigger writes into what the Temporal Service stores only what `### R-SAFE-15 — What may enter the Temporal Service` admits. What the connection itself carries is outside this row. Content stays on the consumer's machine, named by an id. Withdraws R-SAFE-14. | the engine | the test suite | D51 |

### R-SAFE-15 — What may enter the Temporal Service

| Where in the Service | What may go there | Scope |
|---|---|---|
| a workflow's or activity's input and result, heartbeat details, memos | card, pull request and issue numbers, SHAs, enums, counts, durations, times, and paths relative to Rigger's own roots | in |
| workflow ids, types, task queues, identities | fixed literals, card numbers, trigger names from the configuration, Rigger's package version, and the hash of its bundled workflow code | in |
| search attributes | one, `RiggerStep`, holding an enum with a round number | in |
| an activity's scheduling fields: its id, its type name, its timeouts and its retry policy | The activity's id, made only of fixed literals, card numbers and counts. Its type name, from the closed set of Rigger's activities. Any of its timeouts, as durations. Its retry policy: its count of attempts, its initial and maximum intervals, as durations, and its backoff coefficient, as a coefficient, and no other retry field. Each value is a duration, count, coefficient or name. No consumer content goes there | in |
| failures Rigger's code emits | a type from a closed set, fixed wording with the run's ids, a log id, a mark from a closed set, or more than one of these, with no stack trace and no cause | in |
| a workflow task failure the Temporal SDK's core composes, such as non-determinism | its cause from the Service's closed set, and the core's own wording over activity types, ids and history event ids, and nothing else | in |
| a cancel or terminate reason Rigger gives | a string Rigger composes only from fixed wording, its package version, a failure type from a closed set, and ids | in |
| a trigger's Schedule, and each run it starts | The Schedule's id, and its action's workflow id, made only of fixed literals and a trigger name from the configuration. Its action's workflow type and task queue, as fixed literals, with no input, and its execution timeout, as a duration. Its spec: an interval, as a duration, and a phase and a start time, as a duration and a time. Its policies: an overlap policy, a catch-up window, pause on failure and jitter, each an enum, a duration or a flag fixed by Rigger's code. Its state: paused or not, with any note Rigger writes on it made only of fixed wording from Rigger or from the Temporal SDK. A pause and a note the owner set stay as the owner set them. Each run's workflow id, made from that workflow id and the occurrence's time. The search attributes the Service sets on each run, naming the Schedule's id and the occurrence. Each run's input and result, and its activity's: times, the occurrence and the time the run was first picked up among them, whether the trigger's own Schedule started the run, the kept first answer and its work, each from a closed set, a try's number, an outcome from a closed set, and an issue number. Each timer a run starts, as a duration. No memo or search attribute of Rigger's, and no consumer content, goes there | in |
| anything else the Service stores, wherever it runs | forge text, diffs, prompts, transcripts, agent output, another tool's error text, absolute paths, host names, user names or tokens | out: never admitted |
| what the connection itself carries: the Service's address, the TLS server name, the SDK's own protocol metadata, the Namespace and the credentials | — | out of this row: none of it carries the owner's work, and `R-CONFIG-16` to `R-CONFIG-24` govern it |
| the worker's log on the consumer's machine | — | out: it stays on the machine |
```

## How each row answers the card

`R-SCHED-5`, `R-SCHED-31`, `R-SCHED-32`, `R-SCHED-33`, `R-SCHED-34`, `R-SCHED-28` and `R-SCHED-35`
stay as they are. Four rows narrow `R-SCHED-31` or `R-SCHED-32`, each naming it:

- `R-SCHED-134`, for an occurrence Rigger could act on only late, under the owner's ruling, item 6
  at 1453#7461675490, and the ruling at 1638#7990761246.
- `R-SCHED-163`, for an occurrence a Schedule deleted or edited by hand did not start, until the next
  start. The design accepts it (section 4 of 2241#8272606515, "What is lost").
- `R-SCHED-164`, for a host that sleeps between a try's look for the card and its write.
- `R-SCHED-164`, for a run a trigger, a backfill or an edit of a Schedule by hand started, which is
  the owner's act under the owner's ruling at 2256#8295177052 (`D50` rule 8). `R-SCHED-134`,
  `R-SCHED-135` and `R-SCHED-161` each point to it.

Four pinned rows keep only what the design can keep without a record of its own:

- `R-SCHED-135` lets a run the Service started before a change of schedule fire, where both
  schedules name its time, since a run carries nothing of the declaration it was started under.
- `R-SCHED-166` and `R-SCHED-169` promise a finish only at a try that begins before the run's
  execution timeout. A try begins 216 seconds after the one before it failed, so a recovery in a
  run's last wait may finish nothing.
- `R-SCHED-167` names the issue again where a worker stops between the event naming it and the try's
  answer, since the workflow learns the issue only from that answer. On the last try before the
  run's execution timeout, the event is best effort, by the owner's ruling at 2256#8295177052.

`R-SCHED-161` reverses #1638's pin: a pause now stops a trigger, as `D50` rule 7 records. It also
narrows `R-SCHED-31`, by the card's exception for the owner's pause. `R-SCHED-38` is withdrawn
because a start that cannot read the event record now fires as any other: no firing reads the
record. `R-SCHED-133`, #1638's successor to it, is therefore not landed.

`R-SCHED-167` takes #1951's amendment, its sentence beginning "Where it first opens or finds the
issue", because #1951 closes under PV-U157 (the check at 2241#8291783717, section 4). Its last
sentence says what "that run" means, as card #2256 asks. #1951's amendment to `R-SCHED-134`, the
5-second window, is dropped, since no engine meets an occurrence.

`R-SCHED-170` adds to #1638's pinned text that a run keeps its first answer, by the owner's ruling
at 2256#8295177052: a change of work between tries finishes the first answer's work, or records the
occurrence unsettled, and strands no open issue. The firing reads the configuration its process's start
read, as `D38` stands, so "the latest start under `rigger run`" is that process's start while one
`run` runs (ruling P7). The decision superseding `D38` rule 2 re-points it.

A Schedule lies in the one Namespace `R-WORK-68` gives a repository, as #1638's pin had it.

## The proof #1601 carries

"Deterministic" tests run the firing table and the reconcile's plan in
`src/scheduling/triggers.mjs`, the firing activity under Temporal's mock activity environment, and
the reconcile over a double of L0's Temporal adapter's Schedule calls ("Testing Temporal
components", "Doubles"). "Host" tests run on the run's one dev server. Each row names what the test
observes.

**The seven steps.**

| Step | Tier | What the test observes |
|---|---|---|
| 1, one run for each occurrence | host | a Schedule of 2 s under `AllowAll` whose firing's forge double holds 5 s: the Service starts a run for each occurrence while the earlier is open, and each opens its own card |
| 1, runs with no worker | host | with no worker polling, a Schedule of 2 s leaves one run open for each occurrence, each named `trigger-<name>-<time>` |
| 2, any `rigger run` takes it | host | a run opened while no worker polled is taken by the `rigger-trigger` worker of the next `rigger run`, with no event record present |
| 3, the time first picked up | deterministic | the firing table, given a pickup time and a later try's time, answers from the pickup time alone |
| 3, the pickup time and the answer kept | host | a run whose first try fails on the dev server: the run's history holds one answer activity, and the second try's firing input holds the first answer and the time of the run's first workflow task, not the time of the retry's task |
| 4, the configuration read | deterministic | a firing after the configuration file changed on disk uses the template its process's start read (`R-SCHED-170`) |
| 5, the look by the mark | deterministic | issues newest first: the look stops at the first issue the forge dates more than 5 minutes before the occurrence came due, and an issue older than that carrying the mark is not read |
| 6, the wait decided | deterministic | the decision after a failed try returns a wait of 216 seconds and the pickup time it was handed |
| 6, a failed try | host | a try whose create the forge double refuses fails on the dev server: the run's history holds a durable timer of 216 seconds started after the failure and fired before the next activity is scheduled, and the next try, first picked up on time and retried late, opens the card |
| 6, a worker killed mid-try | host | the worker killed after the try's look: the Service times the try out, the next worker's try after the wait finds no card and opens one; killed after the create, the next try finds it by its mark: one card |
| 7, the run ends by itself | host | a run with no worker ends at its execution timeout, the trigger's interval plus 15 minutes, with no activity started |
| 7, the window | host | the Schedule's describe shows `AllowAll`, a catch-up window and an execution timeout each of the interval plus 15 minutes, pause on failure off and no jitter |

**The firing table.**

| Answer | Tier | What the test observes |
|---|---|---|
| `not declared` | deterministic | a run naming a trigger the configuration does not declare, and a run with no `TemporalScheduledById`: no forge call, and no clock `trigger` start (`R-SCHED-164`, `R-SCHED-165`) |
| `not scheduled` | deterministic | a run of a declared trigger at a time its declaration does not name: no forge call (`R-SCHED-164`) |
| `missed`, the next came due | deterministic | picked up after the next occurrence came due, under `fire` and under `skip`: no forge call and no `report` (`R-SCHED-134`) |
| `missed`, late under `skip` | deterministic | picked up 61 seconds late, before the next came due, under `skip`: nothing fires (`R-SCHED-134`) |
| fires, late under `fire` | deterministic | picked up 61 seconds late, before the next came due, under `fire`: the card opens (`R-SCHED-134`) |
| fires, on time | deterministic | a 120-second trigger picked up 60 seconds after it came due, under either setting: the card opens, and `report` runs for a `report` trigger (`R-SCHED-31`) |
| on time, the next already due | deterministic | a 10-second trigger picked up 20 seconds after it came due, and a 60-second trigger picked up 60 seconds after: each answers `missed` under either setting, since the next came due first (`R-SCHED-134`) |
| a short stop | deterministic | a 10-second trigger and four runs picked up 40 seconds into a stop: three answer `missed`, the newest fires (`R-SCHED-134`) |

**Each row change.**

| Row | Tier | What the test observes |
|---|---|---|
| `R-SCHED-38` withdrawn | deterministic | a start with an unparsable event record: the reconcile runs, the `rigger-trigger` worker starts, and a run answers from the table |
| `R-SCHED-134` | deterministic | the firing table's `missed` and late rows above, and an occurrence first acted on in time whose try failed fires at a later try after the 60 seconds |
| `R-SCHED-135`, newly declared | deterministic | the plan creates an absent Schedule, and no run for an occurrence before the start exists at the Schedule double (`R-SCHED-135`) |
| `R-SCHED-135`, a changed schedule | host | the start updates the Schedule; no run starts for an occurrence of the new schedule before the update, and a run of the old schedule at a time the new one does not name answers `not scheduled` (`R-SCHED-135`, `R-SCHED-37`) |
| `R-SCHED-135`, a time both schedules name | host | a run due at T left open with no worker, the interval changed from 60 to 120 seconds with the same anchor at a start at T + 10 seconds, the run picked up at T + 20 seconds: it fires, as `R-SCHED-135`'s row for it has it |
| `R-SCHED-135`, read A, B, A and A, B, B | deterministic | three starts each: an update at the second and third start of the first, and none at the third of the second |
| `R-SCHED-135`, the switch-over | deterministic | an event record v0 wrote for the trigger, a firing left pending among it: the first start creates the Schedule and reads no record, and no card is opened for the pending firing (`D51` rule 6) |
| `R-SCHED-37` | deterministic | a changed template, job or catch-up setting: no update in the plan; the next firing opens from the template the start read |
| `R-SCHED-163`, deleted by hand | host | the Schedule deleted mid-run: no run starts for the next occurrence and nothing fires for it; the next start creates the Schedule |
| `R-SCHED-163`, edited by hand | host | the interval, then the action's type and task queue, edited by hand: a run at an edited time ends without a failed workflow task, and the next start's describe shows the declared spec, the type, the id `trigger-<name>`, the queue `rigger-trigger` and the five policies |
| `R-SCHED-164`, runs started by hand | host | a Schedule triggered by hand, backfilled while paused, backfilled over a time before it was created, and backfilled over a time not yet due: each run ends with a result from the closed set, no workflow task fails, and the worker takes the next scheduled run. Nothing else is asserted of them (`D50` rule 8) |
| `R-SCHED-164`, a run started by hand | deterministic | a `trigger` run with no Schedule's search attributes answers `not declared` |
| `R-SCHED-32`, `R-SCHED-164`, a retry finding the card by its mark | deterministic | the forge double opens the issue and answers the create with a failure: the next try finds it by its mark and places it in Ready, and opens none: one issue |
| `R-SCHED-166` | deterministic | the connection double cut after a try's create: the try writes nothing more once its heartbeat timeout passes; after the outage the next try finds the issue by its mark: one issue, and a `report` trigger's next try runs `report` again |
| `R-SCHED-166`, an outage ending in the last wait | deterministic | the decision after a minute trigger's try timed out at second 800: its wait of 216 seconds ends after the run's 960 seconds, so no try begins before the run ends, which step 7's host row observes |
| `R-SCHED-160` | deterministic | three `report` runs: `report` called three times; a try whose `report` throws fails, and the next try calls it again |
| `R-SCHED-161`, a pause stopping firings | host | a Schedule paused on the dev server: no run starts while it stands and nothing fires for those occurrences, then or after the owner lifts it; the next start's describe still shows it paused |
| `R-SCHED-161`, a run open before the pause | host | a run started before the pause is taken up after it and fires |
| `R-SCHED-165`, the reconcile deleting an undeclared Schedule at once | deterministic | a `trigger-` Schedule naming no declared trigger, with a run of it open at the double: the plan deletes it at the start, with no pause before, and leaves a Schedule whose id does not begin with `trigger-` |
| `R-SCHED-165`, its open run | host | the deleted Schedule's run, open before the start, answers `not declared`, and no card opens |
| `R-SCHED-167`, opening refused | deterministic | the forge refuses the create at each try: the first failed try records one `trigger.unsettled` naming the trigger and occurrence; each later try names them in the output alone |
| `R-SCHED-167`, the issue first known at a later try | deterministic | the create refused at the first try and succeeding at a later try, then the board's add refused; and a lost create answer, the issue found by its mark at the next try, then the board's add refused: in each, exactly one more `trigger.unsettled` names the issue, at that try, and none after it while later tries name it in the output |
| `R-SCHED-167`, across a restart of the worker | deterministic | the first failed try's `trigger.unsettled` recorded, then a try on a new worker after a restart fails again: no second event with no new issue |
| `R-SCHED-167`, the issue's event and a lost answer | host | the first try fails with no issue; the second opens the issue and the board refuses it, and its worker is killed once before its `trigger.unsettled` naming the issue is appended and once after, before the try answers. The next try names the issue in one `trigger.unsettled`: the record names the issue once where the kill came before the append, and twice where it came after |
| `R-SCHED-167`, the last try's lost event | host | on the last try before a run's execution timeout, the issue opened, the board's add refused, and the worker killed before the event naming the issue: the run ends at its timeout, no event names the issue, and the next start's worker polls as before |
| `R-SCHED-169`, the board refusing once | deterministic | the board's add refused at the first try: the next try places the card in Ready: one issue |
| `R-SCHED-169`, the outcome's record refused | deterministic | the sink refuses `trigger.outcome`: the next try finds the card by its mark, and records the outcome |
| `R-SCHED-169`, the board refusing until the run times out | deterministic | the board's add refused at every try up to the execution timeout: one issue, in no column, named at each try |
| `R-SCHED-169`, the board recovering in the last wait | deterministic | the decisions over a minute trigger's one-second tries, the board refusing until second 900: tries begin at 1, 218, 435, 652 and 869, and the next wait ends after 960 seconds, so the card stays in no column, and the first failure's `trigger.unsettled` named it |
| `R-SCHED-168` | deterministic | the board double answers the item in a column: no move is recorded and the card stays there |
| `R-SCHED-162` | deterministic | a sign stands while a dispatch runs: a run taken then opens its card |
| `R-SCHED-170` | deterministic | the catch-up setting changed while a run waited, before its first answer: the start's new setting governs its answer; a changed template: a card first opened at the next try opens from the new one |
| `R-SCHED-170`, a change between tries | deterministic | a card's first try opens the issue and the board refuses it; before the next try the declaration changes: its template to `report`, its catch-up setting from `fire` to `skip` on a pickup 61 seconds late, and the trigger removed. At each, the next try finds the issue by its mark and places it in Ready, and runs no `report`. With the create refused at the first try and the template changed to `report`, the next try opens none and records `trigger.unsettled`, and the run ends `unsettled` |
| `R-SAFE-15` | deterministic | the recorded history of a trigger run with a failed try and a retry holds only what the Schedule's row admits: the execution timeout and the timer as durations, the pickup time, the try's number, the outcome and an issue number |
| the release check leaves trigger runs alone | deterministic | a start whose list of open runs holds a trigger run: the release check's choice of runs omits it, and no terminate names it (`D51` rule 4) |
| an older trigger workflow type | deterministic | the reconcile updates a Schedule whose action names an older type to the bundle's type (`D51` rule 10) |
| an action edited to another type | host | a Schedule's action edited by hand to a type the bundle does not register, on `rigger-trigger`: its run fires nothing and ends at its execution timeout. #1601's bundle carries one trigger type, so the first card that renames it proves a run of the retained type fires as its release did (`D51` rule 10, `R-SCHED-163`) |
| the firing's outcome in v0's form | host | #1601's rollback test: the engine of the newest published release before #1601's merge, installed from its tarball, starts over an event record the Schedule-firing engine wrote, holding a card firing's `trigger.outcome` with `outcome: 'card'` and the issue and a `report` firing's with `outcome: 'job'`. It reads the record without refusing it, takes the newest as each trigger's last firing, and fires once for the newest later occurrence under `fire` and none under `skip`. A second record ends with a card firing's clock start, no `after`, and its opened marked issue, with no outcome: under `fire` the old engine records that occurrence abandoned and the forge holds one card for it. A third record holds v0's own pending card start, with its `after`, and after it a Temporal start with no outcome: the old engine's first start records the Temporal start abandoned and opens nothing, and its second start settles v0's pending start, opening its card: one card (`R-SCHED-32`, `D51` rule 6) |

**Declared schedules.**

| Declared | Tier | What the test observes |
|---|---|---|
| whole seconds | host | a Schedule created from a declaration: its next action times equal the occurrences the parser computes |
| interval under one second | deterministic and host | the validator's refusal names the `interval`; at the first start after the upgrade with a configuration v0 accepted, `run` and `once` each exit non-zero naming the key, with no Schedule call at L0's double and no worker started (`R-CONFIG-25`) |
| interval not whole seconds | deterministic and host | as the row above, for an interval of 1,500 ms (`R-CONFIG-25`) |
| fractional anchor | deterministic and host | as the row above, naming the `anchor` (`R-CONFIG-26`) |
| anchor after `2099-12-31T00:00:00Z` | deterministic | the validator's refusal names the `anchor`, and `2099-12-31T00:00:00Z` itself is accepted (`R-CONFIG-26`) |
| anchor in the future | host | the Schedule's first action time is the anchor, for an anchor a minute ahead and for `2099-12-31T00:00:00Z` |
| anchor in the past | host | the first action time is the first occurrence after the start |
| interval above 365 days | deterministic and host | as the first refusal row, for an interval of 365 days and one second (`R-CONFIG-25`) |

**Successors and new rows.** Each row here is claimed by the test its cases name.

## The proposed `README.md` delta

`README.md` is the owner's, and each part lands with #1601. No verb is added.

```markdown
<!-- Lands with #1601. "Configuration", after "Scheduled work is declared the same way: a clock trigger creates a card on your board, and that card goes through the loop like any other." -->
Each clock trigger fires from a Temporal Schedule in your repository's Namespace, named
`trigger-<name>`, which you can watch in Temporal's UI. Each occurrence is one run of that
Schedule, and whichever `rigger run` picks it up fires it. An occurrence picked up late, because no
`rigger run` was up, fires as the trigger's `catchUp` says, and only the newest one can fire. Each
start puts the Schedule's times and policies back as declared. Pausing the Schedule there stops the
trigger: no occurrence due while the pause stands fires, then or later. A run you start there by
hand, by triggering, backfilling or editing the Schedule, is yours: Rigger ends it, promises nothing
more about it, and it may open a second card. To remove a trigger, remove it from your configuration.

<!-- Lands with #1601. "Upgrading Rigger", the subsection docs/proposals/temporal-rows.md adds with #1603, a new paragraph -->
A clock trigger's `interval` must now be a whole number of seconds, from 1,000 to 31,536,000,000
milliseconds, and its `anchor` must fall on a whole second no later than
`2099-12-31T00:00:00Z`. Rigger refuses a configuration that declares any other, naming the key, and
starts nothing until you change it. Round the `interval` to whole seconds, drop the `anchor`'s
fraction of a second, and move a later `anchor` to `2099-12-31T00:00:00Z` or before. Each clock
trigger starts afresh at this upgrade: it first fires at its first occurrence after the upgraded
`rigger run` starts, and nothing due before then fires. A firing still pending before the upgrade is
not finished, so check that no trigger's card was left off your board.
```
