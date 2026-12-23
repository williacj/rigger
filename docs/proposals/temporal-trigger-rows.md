ABOUTME: The proposal of card #1638 for clock triggers on Temporal Schedules: the pinned requirement rows #1601 lands,
the rows they withdraw, the proof #1601 carries for each, and the README.md delta for triggers.

# Clock triggers on Temporal Schedules: the proposed rows

**This file is a proposal, and binds nothing.** Card #1638 proposes the rows and the `README.md`
delta below, with the `ARCHITECTURE.md` delta and `D43` in the same pull request. The owner ratifies
them with the owner's marker on that pull request (`D37` rules 4 and 7). No row here is in
`docs/spec/requirements/`. Each lands there with #1601, the card that claims it with a test (`D17`
rule 6.1). The fences opened with `markdown` hold the text #1601 lands, word for word.

`ARCHITECTURE.md`, "Clock triggers on Temporal", is the structure these rows rest on. `D43` holds
each choice and what would reverse it.

## Ids

The rows here use `R-SCHED-133` to `R-SCHED-135`, which `docs/proposals/temporal-rows.md` leaves to
#1638, then `R-SCHED-160` to `R-SCHED-170`, `R-CONFIG-25` and `R-CONFIG-26`. A scan at `origin/main`
`81709dd8` on 2026-12-23 found each new id in no file under `docs/spec/requirements/` and not in
`docs/spec/requirements-retired.md`. The scan also read the added lines of every open pull request
then. Open pull request #1886 proposes `R-SCHED-149` to `R-SCHED-151`, and none names an id above
`R-SCHED-151` or above `R-CONFIG-24`, so the rows here start at `R-SCHED-160`. The preamble of
`docs/spec/requirements.md` allows the gap.

## Which card lands each row

Every row lands with #1601 (card 6).

| Row | Withdraws |
|---|---|
| `R-SCHED-133` — a start that cannot read the event record | `R-SCHED-38` |
| `R-SCHED-134` — missed occurrences, and catch-up | `R-SCHED-8` |
| `R-SCHED-135` — when a clock trigger is newly declared | `R-SCHED-36` |
| `R-SCHED-37` — re-cited to `R-SCHED-135`, its text otherwise unchanged | — |
| `R-SCHED-160` — several `report` occurrences during one firing | — |
| `R-SCHED-161` — a paused Schedule changes no firing | — |
| `R-SCHED-162` — firing while a sign stands | — |
| `R-SCHED-163` — a Schedule deleted or edited by hand | — |
| `R-SCHED-164` — only declared occurrences fire | — |
| `R-SCHED-165` — a Schedule that names no declared trigger | — |
| `R-SCHED-166` — a firing begun before an outage | — |
| `R-SCHED-167` — naming a firing that stays pending | — |
| `R-SCHED-168` — a card a person placed first | — |
| `R-SCHED-169` — a firing's card reaches Ready | — |
| `R-SCHED-170` — the template or job a firing uses, and a changed catch-up setting | — |
| `R-CONFIG-25` — a trigger's interval | — |
| `R-CONFIG-26` — a trigger's anchor | — |

## The rows

### `R-SCHED-133`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-133 | A start under `rigger run` that cannot read the event record fires no clock trigger for the rest of that run. It creates, changes and deletes no trigger's Temporal Schedule in that run. It names the record it could not read, and says why. Withdraws R-SCHED-38. | the engine | the test suite | D43 |
```

### `R-SCHED-134`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-134 | An occurrence of a clock trigger that Rigger missed fires as the trigger's catch-up setting says. Under `fire`, Rigger fires once, for the newest missed occurrence, unless it came due more than 365 days before. Under `skip`, Rigger fires none of them. It never fires once for each missed occurrence. It begins no firing while `rigger run` cannot reach the Temporal Service. A missed occurrence is outside R-SCHED-31. The occurrences Rigger missed are in `### R-SCHED-134 — Occurrences Rigger missed`. Withdraws R-SCHED-8. | the engine | the test suite | D43 |

### R-SCHED-134 — Occurrences Rigger missed

An outage is as `R-SCHED-132` defines one. "Late" means more than 60 seconds after the occurrence
came due, measured when `rigger run` could first act on it. Each occurrence is missed or not on its
own: acting on one occurrence late, or during an outage, makes no other occurrence missed. Rigger
fires the catch-up firing once it can reach the Service: at the next start under `rigger run`, at
the end of the outage, whether or not the Service delivered any of the outage's occurrences, or at
the late moment.

| The occurrence | Scope |
|---|---|
| came due while `rigger run` was not running, whether stopped, never started or only `rigger once` running | in: missed |
| came due while the host was asleep, and Rigger acted on it late | in: missed |
| came due while `rigger run` could act on nothing until it was late, awake and connected included (the owner's ruling at 1638#7990761246) | in: missed |
| came due during an outage | in: missed |
| came due while `rigger run` was up and reached the Service, and Rigger could act on it before it was late | out: it fires as R-SCHED-31 has it, even where a later occurrence was acted on first, an outage began after it came due, or the Schedule was paused |
| came due while `rigger run` was up and reached the Service, Rigger acted on it in time, and `rigger run` stopped before its firing began | out: it fires once after the next start under `rigger run`, under either catch-up setting |
| came due before its trigger was newly declared | out: it never fires, as `R-SCHED-135` has it |
| Rigger has fired it | out: R-SCHED-32 governs it |
```

### `R-SCHED-135`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-135 | A clock trigger is newly declared at a start under `rigger run` unless the latest earlier such start declared it under the same schedule and every such start since declared it. It first fires at its first scheduled occurrence after that start, and never for an occurrence before that start. Its states are in `### R-SCHED-135 — When a trigger is newly declared`. Withdraws R-SCHED-36. | the engine | the test suite | D43 |

### R-SCHED-135 — When a trigger is newly declared

"The latest start" means the latest earlier start under `rigger run` that declared the trigger's
name, v0's starts included.

| At the start | Scope |
|---|---|
| no earlier start under `rigger run` declared the trigger's name | in: newly declared |
| the latest start read it under another schedule, a schedule changed back to an earlier one included | in: newly declared |
| a start under `rigger run` since the latest start did not declare it | in: newly declared |
| the first start of the Temporal engine, reading another schedule than the latest v0 start read, by the consumer's choice or after a refusal | in: newly declared |
| the latest start read it under the same schedule, and every start under `rigger run` since declared it | out: as it was declared |
| removed and declared again with no start under `rigger run` between | out: as it was declared |
| only its card template, internal job or catch-up setting changed since the latest start | out: as it was declared, as R-SCHED-37 has it |
| a start that cannot read the event record | out: R-SCHED-133 governs it, and nothing fires |
| a start whose record ends before Rigger recorded a start's removal of a trigger | out: a start the record cannot show without the trigger counts as declaring it |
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
| R-SCHED-160 | Where several occurrences of a clock trigger whose work is `report` come due during one firing, Rigger runs `report` once for each of them, one at a time, in the order they came due. | the engine | the test suite | D43 |
| R-SCHED-161 | A pause of a clock trigger's Temporal Schedule, whether the owner or the Service made it, changes no firing. Rigger fires each occurrence of that trigger as it would with the Schedule unpaused. Each start under `rigger run` lifts the pause. | the engine | the test suite | D43 |
| R-SCHED-162 | While `rigger run` stays up with a sign standing under R-STATE-40, Rigger fires each clock trigger that comes due, as it does with no sign standing. | the engine | the test suite | |
| R-SCHED-163 | A clock trigger fires at each occurrence its declaration names, whatever the owner deletes or edits of its Temporal Schedule by hand. Each start under `rigger run` creates the trigger's Schedule where it is absent. It also restores the Schedule's spec, action and policies to those the declaration gives. | the engine | the test suite | D43 |
| R-SCHED-164 | A clock trigger fires only at occurrences its declaration names, and at most once at each. A trigger or a backfill by hand of its Temporal Schedule makes no firing of its own: a time either delivers that the declaration names fires only as that occurrence would. Nor does a run of a Schedule that names no declared trigger, or a run started by hand. | the engine | the test suite | D43 |
| R-SCHED-165 | At each start under `rigger run`, Rigger deletes each Temporal Schedule in its Namespace whose id begins with `trigger-` and names no clock trigger that start declares, once that Schedule names no running run. Until then it keeps the Schedule paused. It leaves every other Schedule as it is. | the engine | the test suite | D43 |
| R-SCHED-166 | A clock trigger's firing that began before an outage of the Temporal Service runs to its end. Rigger opens no second issue for that occurrence, and runs no second `report` for it. | the engine | the test suite | D43 |
| R-SCHED-167 | Where a clock trigger's firing cannot open its card or place it on the board, Rigger names the trigger, the occurrence and any issue it opened, at the first failure. It names them in its output and in one event of its event record for that run. It names them in its output again at each later failed try. | the engine | the test suite | |
| R-SCHED-168 | Where a person places a clock trigger's card in a board column before Rigger adds it to the board, Rigger leaves the card in that column. | the engine | the test suite | |
| R-SCHED-169 | A card a clock trigger opened, still open and on no column of the board, reaches Ready once the board takes writes. That holds across a refused board add, a refused record of the firing, and a restart of Rigger before either. | the engine | the test suite | |
| R-SCHED-170 | A clock trigger's firing uses the card template or internal job that the latest start under `rigger run` read. Where its catch-up setting changed while occurrences of it were missed, the setting that start read governs them. | the engine | the test suite | |
```

### `R-CONFIG-25` and `R-CONFIG-26`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-25 | Rigger refuses a configuration that declares a clock trigger whose `interval` is not a whole number of seconds from 1,000 to 31,536,000,000 milliseconds. The refusal names the trigger's `interval`. | the config validator | the test suite | D43 |
| R-CONFIG-26 | Rigger refuses a configuration that declares a clock trigger whose `anchor` has fractional seconds, or falls after `2099-12-31T00:00:00Z`. The refusal names the trigger's `anchor`. | the config validator | the test suite | D43 |
```

## How each row answers the card

`R-SCHED-5`, `R-SCHED-31`, `R-SCHED-32`, `R-SCHED-33` and `R-SCHED-34` stay as they are. One row
narrows `R-SCHED-31`, naming it: `R-SCHED-134`, under two rulings.

- Ruling 6, item 6 at 1453#7461675490, for an occurrence that came due during an outage. That is
  narrower than the ruling allows: an occurrence that came due before the outage, and that Rigger
  meets within 60 seconds, still fires once the outage ends.
- The owner's ruling at 1638#7990761246, for an occurrence an awake, connected `rigger run` could
  act on only late.

`R-SCHED-134` reaches no occurrence Rigger can still act on in time because another was acted on
late or first. `R-SCHED-161` narrows nothing: a pause changes no firing, so the card's exception for
the owner's pause goes unused. `R-SCHED-134` also counts as missed an occurrence the host's sleep or
a stopped `run` kept Rigger from acting on, which is `R-SCHED-8`'s "missed while Rigger was down".

`R-SCHED-132`'s outage is the boundary `ARCHITECTURE.md` names, unchanged, so no change to it is
pinned here.

A Schedule lies in the one Namespace `R-WORK-68` gives a repository. `docs/proposals/temporal-rows.md`
therefore pins `R-WORK-68` naming each Schedule, and it still lands with #1602.

## The proof #1601 carries

"Deterministic" tests run the engine's decisions in `src/scheduling/triggers.mjs`, or the engine
over them, with injected clocks and doubles at L0's Temporal adapter and at the forge. "Host" tests
run on the run's one dev server ("Testing Temporal components"). Each row names what the test
observes.

**Catch-up cases.**

| Case | Tier | What the test observes |
|---|---|---|
| a firing still running when the next occurrence comes due | host | a Schedule of 2 s whose first firing's forge double holds 5 s: the second occurrence's card opens once the first settles, by the backstop where the Service skipped it |
| several due during one firing, card and `report` | deterministic | three occurrences met during one firing: three cards, one per mark; `report` called three times in order (`R-SCHED-160`) |
| several due, delivered out of order | deterministic | interval 2 s, a firing holding 0 to 5: no delivery of 2 and 4, a delivery of 6 at 6 that settles at 7; cards for 2, 4 and 6 open in that order, and the backstops at 12 and 14 open nothing more (`R-SCHED-31`, `R-SCHED-32`) |
| admission closed | deterministic | a firing under a closed admission opens its card in Ready, and `report` runs (`R-SCHED-33`, `R-SCHED-34`) |
| `run` down, the Service up, a run from before open | host | a run left open with no worker: the next start's release check replays it, the record holds one firing for the newest missed occurrence under `fire` and none under `skip`, and the run's delivery adds none |
| a removed trigger's run, both lists stale | deterministic | a Schedule Rigger created and recorded starts a run; the next start, under `run` and under `once`, reads a declaration without that trigger while the workflow list and the Schedule list both return their state from before the create: the record's id brings its describe, the run is replayed before any worker polls, and terminated where its replay fails (`D41` rule 4) |
| Rigger's own delete, then a second start within the lag | deterministic | start A finds the removed trigger's Schedule naming a running run: it pauses it and records no delete. Start B, under `run` and under `once`, with both lists stale: the record still names the id, its describe names the run, and the run is replayed before any worker polls. Once the run has ended, a later start deletes the Schedule and records `trigger.schedule.deleted` (`R-SCHED-165`, `D41` rule 4) |
| a trigger run the first list omits | deterministic | the list double omits an open trigger run that its Schedule's describe names: under `run` and under `once`, its replay runs before any worker polls; one whose replay fails is terminated, and one that replays stays open (`D41` rule 4) |
| `run` down, no run open | deterministic | missed occurrences before the start: one firing under `fire`, none under `skip` (`R-SCHED-134`) |
| `run` up, the Service unreachable | deterministic | the boundary opened by a failed call: no firing begins, and at its close one firing under `fire`, none under `skip` |
| a short outage over one occurrence | deterministic | the boundary open from 1 s before an occurrence to 2 s after, its delivery at 3 s: at the close one firing under `fire`, none under `skip`, and the delivery answers without a second firing (`R-SCHED-134`) |
| host asleep | deterministic | the clocks advanced past several occurrences at once: each met late counts as missed, and one catch-up firing follows under `fire` |
| exactly one missed | deterministic | each of C4 to C7 with one occurrence: one firing under `fire`, none under `skip` |
| catch-up setting changed while missed | deterministic | missed under `skip`, the next start reading `fire`: one firing; the reverse: none (`R-SCHED-170`) |
| missed span longer than 365 days | deterministic | a span past 365 days: no firing for an occurrence older, and the catch-up rule for the rest |
| firing begun before the boundary opened | deterministic | the boundary opens after a `report` firing's start is recorded and again after a card firing's: one issue opens, `report` is called once, counted at its double, and neither repeats at the close or at a restart that follows (`R-SCHED-166`) |
| an on-time delivery queued, then an outage | deterministic | a card delivery queued behind another trigger's firing, the boundary opening before its turn: no forge write while open; at the close its card opens once, under `skip` as under `fire` (`R-SCHED-31`) |
| delivered after the boundary opened | deterministic | a delivery of an occurrence due during the outage answers `missed`; one due before it and met within 60 s fires at the close; no forge write follows until the close |
| a start that cannot read the record | deterministic | an unparsable record, a declared trigger, and a workflow list that omits its open run: no Schedule create, update, pause or delete, only describes and lists; the run its Schedule's describe names is replayed, and terminated where its replay fails; no `rigger-trigger` worker starts and no firing; the named record and line (`R-SCHED-133`, `D41` rule 4) |
| a sign standing | deterministic | a sign stands while a dispatch runs: an occurrence due then opens its card (`R-SCHED-162`) |
| the board drained | deterministic | a drained board under a declared trigger: the occurrence fires |
| only `once` | host | `rigger once` with a declared trigger: no `rigger-trigger` worker polls and no firing is recorded. The next start under `run` then records one firing for that occurrence under `fire`, and none under `skip` |
| owed occurrences outstanding at a restart | deterministic | interval 20 s, the firing at 0 still running at 51, no delivery of 20 or 40, their backstops at 30 and 50; stop at 51, start unchanged at 52: cards for 20 and 40 open once each, in order, under `skip` and under `fire`, and no catch-up firing follows; the same with a `report` trigger and with admission closed (`R-SCHED-31`, `R-SCHED-33`, `R-SCHED-34`) |
| a catch-up selection and an owed occurrence outstanding at a restart | deterministic | interval 20 s, last firing at 0, another trigger's firing holding the queue from 1 to 51; the boundary open from 19 to 22, the backstop meeting 40 at 50; stop at 51, start unchanged at 52: under `fire` cards for 20 then 40 open once each, and under `skip` only 40's (`R-SCHED-134`, `R-SCHED-31`) |
| a late delivery while an on-time occurrence awaits its backstop | deterministic | interval 60 s under `skip`: a firing holds 70 s, so the Service skips the next occurrence; at 5 s after it, a delivery more than 60 s late answers `missed`, and at the backstop the skipped occurrence opens its card (`R-SCHED-31`, `R-SCHED-134`) |
| the owner pauses | host | a Schedule paused on the dev server: no run starts, the backstop opens each occurrence's card 10 s after it, including one due before the pause, and the next start's describe shows the Schedule unpaused (`R-SCHED-161`) |
| the owner deletes | host | the Schedule deleted mid-run: the backstop fires the next occurrence, and the next start creates the Schedule (`R-SCHED-163`) |
| the owner triggers by hand | host | `temporal schedule trigger` at a time that is no occurrence: the run answers `not scheduled`, and no firing is recorded (`R-SCHED-164`) |
| a time by hand on an occurrence awaiting its backstop | deterministic | a delivery by hand, and one by backfill, of an occurrence whose backstop has not come: its card opens once, and the backstop then opens nothing (`R-SCHED-164`, `R-SCHED-32`) |
| the owner backfills | host | `temporal schedule backfill` over a past range: each run answers its occurrence's settled outcome or `missed`, and no firing is recorded (`R-SCHED-164`) |
| the owner edits the spec or action | host | the interval, then the action's workflow type and task queue, edited by hand: the edited times answer `not scheduled`, the backstop fires the declared occurrences, and the next start's describe shows the declared spec, the type `trigger`, the id `trigger-<name>`, the queue `rigger-trigger` and the four policies (`R-SCHED-163`) |
| the Service pauses it itself | deterministic | the reconcile's plan turns pause on failure off and lifts a standing pause; the backstop meets each occurrence while it stands, and each fires (`R-SCHED-161`, `R-SCHED-163`) |

**Declaration changes.**

| Change | Tier | What the test observes |
|---|---|---|
| newly declared | deterministic | an arming, a create in the plan, and no firing for an occurrence before the start (`R-SCHED-135`) |
| schedule changed | deterministic | a new arming, an update in the plan, and no firing of an old-schedule occurrence after the start (`R-SCHED-135`, `R-SCHED-37`) |
| schedule read A, B, A, and A, B, B | deterministic | three starts each: an arming at the third start of the first, and none at the third start of the second (`R-SCHED-135`) |
| a valid v0 schedule changed by choice at the switch-over | deterministic | a record v0 wrote, arming a 60 s interval, and a first Temporal start reading 120 s: an arming, and no firing for an occurrence before that start (`R-SCHED-135`) |
| template or job changed | deterministic | no arming; the next firing opens from the template the start read (`R-SCHED-170`) |
| catch-up setting changed | deterministic | no arming, and `R-SCHED-170`'s case above |
| renamed | deterministic | a disarming and a delete for the old name, an arming and a create for the new (`R-SCHED-135`, `R-SCHED-165`) |
| removed, then declared again | deterministic | a disarming, a pause, and a delete once the Schedule names no running run; declared again at a later start, an arming and no firing before it (`R-SCHED-135`) |
| a Schedule naming no declared trigger | host | a `trigger-` Schedule left on the dev server is deleted at the start, another is left, and a run of either records no firing (`R-SCHED-164`, `R-SCHED-165`) |
| a change with a run from before open | host | a run left open, then a start with each change in turn: the release check replays the run, its delivery records no firing, and the next firing after a template change opens an issue whose body is the new template's, not the old one's (`R-SCHED-170`) |

**A created issue the board did not take.**

| Case | Tier | What the test observes |
|---|---|---|
| board add refused once | deterministic | one issue; the next trigger's settling places it in Ready (`R-SCHED-169`) |
| board add refused at every try | deterministic | one issue; at the first failure the output and one `trigger.unsettled` name it; each later try names it in the output alone (`R-SCHED-167`) |
| create refused at every try | deterministic | no issue; the first failure names the trigger and occurrence in the output and the event (`R-SCHED-167`) |
| board add refused, then a restart | deterministic | one issue; after the start, the settling places it once the board takes writes (`R-SCHED-169`) |
| the record of the outcome refused | deterministic | one issue; the next settling records it and places it in Ready (`R-SCHED-169`) |
| a person placed it first | deterministic | the board double answers the item in a column: no move is recorded and the card stays there (`R-SCHED-168`) |
| killed after the create | deterministic | a start with a pending firing and the issue carrying its mark: one issue, placed in Ready (`R-SCHED-32`, `R-SCHED-169`) |
| the create's answer lost in a live run | deterministic | the forge double opens the issue and answers the create with a failure; with no restart, the next trigger's settling finds the issue by its mark and places it in Ready: one issue (`R-SCHED-32`, `R-SCHED-169`) |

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

**Successors and new rows.** `R-SCHED-133`, `R-SCHED-134` and `R-SCHED-135` are claimed by the
tests named in their cases above. Each of `R-SCHED-160` to `R-SCHED-170` and `R-CONFIG-25` and
`R-CONFIG-26` is claimed by the test its cases name.

## The proposed `README.md` delta

`README.md` is the owner's, and each part lands with #1601. No verb is added.

```markdown
<!-- Lands with #1601. "Configuration", after "Scheduled work is declared the same way: a clock trigger creates a card on your board, and that card goes through the loop like any other." -->
Each clock trigger fires from a Temporal Schedule in your repository's Namespace, named
`trigger-<name>`, which you can watch in Temporal's UI. Rigger fires each occurrence the
declaration names that it can act on in time, even one the Schedule misses, and catches up the ones
it misses as the trigger's `catchUp` says. It puts the Schedule back as declared at each start. Pausing the Schedule there does not stop the trigger: Rigger still fires it, and lifts the
pause at the next start. To stop a trigger, remove it from your configuration.

<!-- Lands with #1601. "Upgrading Rigger", the subsection docs/proposals/temporal-rows.md adds with #1603, a new paragraph; or, where #1601 lands first, a paragraph under "Configuration" -->
A clock trigger's `interval` must now be a whole number of seconds, from 1,000 to 31,536,000,000
milliseconds, and its `anchor` must fall on a whole second no later than
`2099-12-31T00:00:00Z`. Rigger refuses a configuration that
declares any other, naming the key, and starts nothing until you change it. Round the `interval`
to whole seconds, drop the `anchor`'s fraction of a second, and move a later `anchor` to
`2099-12-31T00:00:00Z` or before. A trigger whose `anchor` moves first fires at the new anchor, or
at its first occurrence after the start. A trigger whose schedule you change
is newly declared, so it fires first at its next occurrence.
```

## Open question

**Non-blocking, for #1600's author and the owner.** `R-SAFE-12`'s table, as
`docs/proposals/temporal-rows.md` pins it, has no row for a Schedule: its id, its spec and its
policies. What Rigger writes there is a fixed literal and a trigger name, times, durations and
enums, which its rows for ids and for inputs admit elsewhere. #1601 needs a row that admits them
before it lands, so this proposal relays the gap rather than editing a row it does not take.
