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
| `R-SCHED-161` — a paused Schedule; narrows `R-SCHED-31` | — |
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
came due, measured when `rigger run` could first act on it. Lateness is each occurrence's own: one
occurrence acted on late makes no other occurrence missed. Rigger fires the catch-up firing once it
can reach the Service: at the next start under `rigger run`, at the end of the outage, or at the
late moment. Where the owner's pause of the trigger's Schedule stands then, Rigger fires it at the
first occurrence of that trigger it acts on once the pause has lifted.

| The occurrence | Scope |
|---|---|
| came due while `rigger run` was not running, whether stopped, never started or only `rigger once` running | in: missed |
| came due while the host was asleep, or while `rigger run` could act on nothing until it was late, awake and connected included (the owner's ruling at 1638#7990761246) | in: missed |
| came due during an outage, or the Service delivered it after an outage began | in: missed |
| came due while `rigger run` was up and reached the Service, and Rigger could act on it before it was late | out: it fires as R-SCHED-31 has it |
| came due as that, while Rigger acted late on another occurrence before acting on it | out: it fires as R-SCHED-31 has it |
| came due while `rigger run` was down and the Schedule unpaused, with the owner's pause standing at the next start | in: missed, its catch-up firing once the pause has lifted |
| Rigger acted on it in time, while `rigger run` was up, reached the Service, and the owner's pause stood | out: `R-SCHED-161` governs it |
| came due before its trigger was newly declared | out: it never fires, as `R-SCHED-135` has it |
| at or before the trigger's last firing | out: it has fired, or another firing settled it |
```

### `R-SCHED-135`, landing with #1601

```markdown
| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-135 | A clock trigger is newly declared at a start under `rigger run` that reads it under its name and schedule, unless an earlier start under `rigger run` read it under both and every start under `rigger run` since then declared it. It first fires at its first scheduled occurrence after that start, and never for an occurrence before that start. Its states are in `### R-SCHED-135 — When a trigger is newly declared`. Withdraws R-SCHED-36. | the engine | the test suite | D43 |

### R-SCHED-135 — When a trigger is newly declared

| At the start | Scope |
|---|---|
| no earlier start under `rigger run` read the trigger's name | in: newly declared |
| an earlier start read the name under another schedule than this start reads | in: newly declared |
| an earlier start read it under both, and a start under `rigger run` since then did not declare it | in: newly declared |
| an earlier start read it under both, removed and declared again with no start under `rigger run` between | out: as it was declared |
| an earlier start read it under both, with only its card template, internal job or catch-up setting changed since | out: as it was declared, as R-SCHED-37 has it |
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
| R-SCHED-161 | While the owner's pause of a clock trigger's Temporal Schedule stands, Rigger fires no occurrence of that trigger that it acts on in time under R-SCHED-134. It never fires such an occurrence later. A catch-up firing R-SCHED-134 gives the trigger while the pause stands waits until the pause has lifted. A start under `rigger run` while the pause stands leaves it standing. A pause the Service makes under a pause on failure the owner set counts as the owner's. This narrows R-SCHED-31. | the engine | the test suite | D43 |
| R-SCHED-162 | While `rigger run` stays up with a sign standing under R-STATE-40, Rigger fires each clock trigger that comes due, as it does with no sign standing. | the engine | the test suite | |
| R-SCHED-163 | A clock trigger fires at each occurrence its declaration names, whatever the owner deletes or edits of its Temporal Schedule by hand. Each start under `rigger run` creates the trigger's Schedule where it is absent. It also restores the Schedule's spec, action and policies to those the declaration gives. | the engine | the test suite | D43 |
| R-SCHED-164 | A clock trigger fires only at occurrences its declaration names, and at most once at each. A trigger or a backfill by hand of its Temporal Schedule makes no firing of its own. Nor does a run of a Schedule that names no declared trigger, or a run started by hand. | the engine | the test suite | D43 |
| R-SCHED-165 | At each start under `rigger run`, Rigger deletes each Temporal Schedule in its Namespace whose id begins with `trigger-` and names no clock trigger that start declares. It leaves every other Schedule as it is. | the engine | the test suite | D43 |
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
| R-CONFIG-26 | Rigger refuses a configuration that declares a clock trigger whose `anchor` has fractional seconds. The refusal names the trigger's `anchor`. | the config validator | the test suite | D43 |
```

## How each row answers the card

`R-SCHED-5`, `R-SCHED-31`, `R-SCHED-32`, `R-SCHED-33` and `R-SCHED-34` stay as they are. Two rows
narrow `R-SCHED-31`, each naming it, under three rulings:

- `R-SCHED-134`, for an occurrence delivered after an outage began (ruling 6, item 6 at
  1453#7461675490);
- `R-SCHED-134`, for one an awake, connected `rigger run` could act on only late (the owner's
  ruling at 1638#7990761246);
- `R-SCHED-161`, for one Rigger acts on in time while the owner's pause stands.

Neither reaches an occurrence Rigger can still act on in time because another was acted on late,
and neither cancels the catch-up of an occurrence missed while no engine ran.
`R-SCHED-134` also counts as missed an occurrence the host's sleep or a stopped `run` kept Rigger
from acting on, which is `R-SCHED-8`'s "missed while Rigger was down".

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
| admission closed | deterministic | a firing under a closed admission opens its card in Ready, and `report` runs (`R-SCHED-33`, `R-SCHED-34`) |
| `run` down, the Service up, a run from before open | host | a run left open with no worker: the next start terminates it, and the record holds one firing for the newest missed occurrence under `fire`, none under `skip` |
| `run` down, no run open | deterministic | missed occurrences before the start: one firing under `fire`, none under `skip` (`R-SCHED-134`) |
| `run` up, the Service unreachable | deterministic | the boundary opened by a failed call: no firing begins, and at its close one firing under `fire`, none under `skip` |
| host asleep | deterministic | the clocks advanced past several occurrences at once: each met late counts as missed, and one catch-up firing follows under `fire` |
| exactly one missed | deterministic | each of the four cases above with one occurrence: one firing under `fire`, none under `skip` |
| catch-up setting changed while missed | deterministic | missed under `skip`, the next start reading `fire`: one firing; the reverse: none (`R-SCHED-170`) |
| missed span longer than 365 days | deterministic | a span past 365 days: no firing for an occurrence older, and the catch-up rule for the rest |
| firing begun before the boundary opened | deterministic | the boundary opens after a firing's start is recorded: the issue opens once and the outcome is recorded; the catch-up at the close fires nothing for that occurrence (`R-SCHED-166`) |
| delivered after the boundary opened | deterministic | a delivery while the boundary is open answers `missed`, and no forge write follows until the close |
| a start that cannot read the record | deterministic | an unparsable record: no firing, no Schedule call, and the named record and line (`R-SCHED-133`) |
| a sign standing | deterministic | a sign stands while a dispatch runs: an occurrence due then opens its card (`R-SCHED-162`) |
| the board drained | deterministic | a drained board under a declared trigger: the occurrence fires |
| only `once` | host | `rigger once` with a declared trigger: no `rigger-trigger` worker polls and no firing is recorded |
| a late delivery while an on-time occurrence awaits its backstop | deterministic | interval 60 s under `skip`: a firing holds 70 s, so the Service skips the next occurrence; at 5 s after it, a delivery more than 60 s late answers `missed`, and at the backstop the skipped occurrence opens its card (`R-SCHED-31`, `R-SCHED-134`) |
| missed while down, paused before the start, then unpaused | deterministic | missed occurrences before a start that describes the Schedule paused: no firing at the start; at the first meeting with the Schedule described unpaused, one firing for the newest missed under `fire` and none under `skip`, before that occurrence's own (`R-SCHED-134`, `R-SCHED-161`) |
| the owner pauses | host | a Schedule paused on the dev server: no run starts, the backstop answers `paused` and records it, and no firing for those occurrences then, after the unpause, or at the next start (`R-SCHED-161`) |
| the owner deletes | host | the Schedule deleted mid-run: the backstop fires the next occurrence, and the next start creates the Schedule (`R-SCHED-163`) |
| the owner triggers by hand | host | `temporal schedule trigger`: the run answers `not scheduled`, and no firing is recorded (`R-SCHED-164`) |
| the owner backfills | host | `temporal schedule backfill` over a past range: each run answers its occurrence's settled outcome or `missed`, and no firing is recorded (`R-SCHED-164`) |
| the owner edits the spec or action | host | the interval edited by hand: the edited times answer `not scheduled`, the backstop fires the declared occurrences, and the next start restores the spec (`R-SCHED-163`) |
| the Service pauses it itself | deterministic | the reconcile's plan turns pause on failure off and leaves a standing pause; the backstop answers `paused` (`R-SCHED-161`, `R-SCHED-163`) |

**Declaration changes.**

| Change | Tier | What the test observes |
|---|---|---|
| newly declared | deterministic | an arming, a create in the plan, and no firing for an occurrence before the start (`R-SCHED-135`) |
| schedule changed | deterministic | a new arming, an update in the plan, and no firing of an old-schedule occurrence after the start (`R-SCHED-135`, `R-SCHED-37`) |
| template or job changed | deterministic | no arming; the next firing opens from the template the start read (`R-SCHED-170`) |
| catch-up setting changed | deterministic | no arming, and `R-SCHED-170`'s case above |
| renamed | deterministic | a disarming and a delete for the old name, an arming and a create for the new (`R-SCHED-135`, `R-SCHED-165`) |
| removed, then declared again | deterministic | a disarming and a delete; declared again at a later start, an arming and no firing before it (`R-SCHED-135`) |
| a Schedule naming no declared trigger | host | a `trigger-` Schedule left on the dev server is deleted at the start, another is left, and a run of either records no firing (`R-SCHED-164`, `R-SCHED-165`) |
| a change with a run from before open | host | the open run is terminated at the start, and no firing for the old schedule or removed name follows |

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

**Declared schedules.**

| Declared | Tier | What the test observes |
|---|---|---|
| whole seconds | host | a Schedule created from a declaration: its next action times equal the occurrences the parser computes |
| interval under one second | deterministic | the validator's refusal names the `interval` (`R-CONFIG-25`) |
| interval not whole seconds | deterministic | the validator's refusal names the `interval` (`R-CONFIG-25`) |
| fractional anchor | deterministic | the validator's refusal names the `anchor` (`R-CONFIG-26`) |
| anchor in the future | host | the Schedule's first action time is the anchor |
| anchor in the past | host | the first action time is the first occurrence after the start |
| interval above 365 days | deterministic | the validator's refusal names the `interval` (`R-CONFIG-25`) |

**Successors and new rows.** `R-SCHED-133`, `R-SCHED-134` and `R-SCHED-135` are claimed by the
tests named in their cases above. Each of `R-SCHED-160` to `R-SCHED-170` and `R-CONFIG-25` and
`R-CONFIG-26` is claimed by the test its cases name.

## The proposed `README.md` delta

`README.md` is the owner's, and each part lands with #1601. No verb is added.

```markdown
<!-- Lands with #1601. "Configuration", after "Scheduled work is declared the same way: a clock trigger creates a card on your board, and that card goes through the loop like any other." -->
Each clock trigger fires from a Temporal Schedule in your repository's Namespace, named
`trigger-<name>`, which you can watch in Temporal's UI. Pause it there to stop the trigger: an
occurrence due while it is paused and `rigger run` is up never fires. What Rigger missed while it
was not running catches up as the trigger's `catchUp` says, once you lift the pause. Rigger fires
every other occurrence the declaration names, even one the Schedule misses, and puts the Schedule
back as declared at each start.

<!-- Lands with #1601. "Upgrading Rigger", the subsection docs/proposals/temporal-rows.md adds with #1603, a new paragraph; or, where #1601 lands first, a paragraph under "Configuration" -->
A clock trigger's `interval` must now be a whole number of seconds, from 1,000 to 31,536,000,000
milliseconds, and its `anchor` must fall on a whole second. Rigger refuses a configuration that
declares any other, naming the key, and starts nothing until you change it. Round the `interval`
to whole seconds, and drop the `anchor`'s fraction of a second. A trigger whose schedule you change
is newly declared, so it fires first at its next occurrence.
```

## Open question

**Non-blocking, for #1600's author and the owner.** `R-SAFE-12`'s table, as
`docs/proposals/temporal-rows.md` pins it, has no row for a Schedule: its id, its spec and its
policies. What Rigger writes there is a fixed literal and a trigger name, times, durations and
enums, which its rows for ids and for inputs admit elsewhere. #1601 needs a row that admits them
before it lands, so this proposal relays the gap rather than editing a row it does not take.
