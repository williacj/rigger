ABOUTME: Card #2240's inventory of what the host-bound activities exchange with the engine, classed
against the data rule, with a verdict on what a second host needs. A proposal input; binds nothing.

# What crosses the host boundary

Read at `main` commit `d2efe5bb628eee7fa6ac90ebea6eb30dd4fc123b`. Every `file:line` below is at that
commit, and every statement about the code is from reading it there. Nothing was run against a
Temporal Service.

A path with no directory is under `src/`: `activities.mjs`, `workflows.mjs`, `card-steps.mjs`,
`claims.mjs`, `loop.mjs` and `admission.mjs` in `scheduling/`; `run.mjs`, `role.mjs`, `step.mjs`,
`kept-output.mjs` and `workspace.mjs` in `execution/`; `next-action.mjs`, `judges.mjs`,
`transitions.mjs`, `escalation.mjs` and `marker.mjs` in `workflow/`; `process.mjs`, `worktrees.mjs`,
`temporal.mjs` and `forge/runners.mjs` in `substrate/`.

No production caller builds these activities at the commit (measurement:
`grep -rn "riggerWorkers\|workerActivities\|dispatchActivities(" src` at `d2efe5bb`, whose hits are
in `activities.mjs` and `workers.mjs` alone). So "where a value lives" below follows the contract
each parameter documents.

## How to read the classes

The data rule is the table under boundary rule 2 in `ARCHITECTURE.md`. The rows used are:

- **Row V**, "A workflow's or activity's input and result, heartbeat details, memos": card, pull
  request and issue numbers, SHAs, enums, counts, durations, times, and paths relative to Rigger's
  own roots.
- **Row F**, "Failures Rigger's code emits": a type from a closed set, fixed wording with the run's
  ids, a log id, a mark from a closed set.

| Class | Meaning |
|---|---|
| **A-V**, **A-F** | Admissible under Row V or Row F |
| **R** | Replaceable by an id or digest the data rule admits; the replacement is named |
| **B** | Barred |
| **C** | A call into code that runs in the engine's process today, with its layer and whether it can run on the card's host |

These judgments run through the tables:

- A role, step, provider or tier name, and a boolean, are read as Row V enums. The config closes
  each set, and `ARCHITECTURE.md`, "Activities", already calls a heartbeat's role an enum.
- Row V names no dispatch id, run id or attempt id. They are classed **R**, not admissible, although
  the rule's closing paragraph speaks of naming what stays on the host "by an id".
- A value read from config is judged by what it holds, not by the card host being able to read the
  same config.

## Activities

`dispatchActivities` returns one activity for each key of `DISPATCH_LIMITS` (`activities.mjs:1578`,
`:90-96`), registered under that name:

- `dispatchStep`
- `dispatchRole`
- `prepareWorkspace`
- `removeWorkspace`
- `endGroups`

## Inputs, results and heartbeat details

### Inputs

`card` reaches every input from the run's input: `loop.mjs:1811` passes `card.number`, `claims.mjs:45`
puts it in the workflow's input, and `workflows.mjs:214` (or `:241`'s merge claim) takes it out.

| Activity | Field | Set at | Class |
|---|---|---|---|
| `prepareWorkspace` | `card` | `workflows.mjs:146`, `:200`, `:219` | A-V, card number |
| `prepareWorkspace` | `judge` | `workflows.mjs:146`; value from `decide`'s `judges[].role`, `activities.mjs:887` | A-V, enum |
| `prepareWorkspace` | `escalation` | `workflows.mjs:200` | A-V, boolean |
| `removeWorkspace` | `card` | `workflows.mjs:93`, `:217`, `:241` | A-V |
| `removeWorkspace` | `finished` | `workflows.mjs:93` | A-V, boolean |
| `removeWorkspace` | `judge` | `workflows.mjs:93`, from `:102` (a judge) or `:222` (absent) | A-V, enum |
| `dispatchStep` | `card` | `workflows.mjs:120` | A-V |
| `dispatchStep` | `interval` | `workflows.mjs:120`; value `activities.mjs:877` | A-V, duration |
| `dispatchStep` | `judge` | `workflows.mjs:147` | A-V, enum |
| `dispatchStep` | `step` | `workflows.mjs:147`; value `activities.mjs:887`, chosen at `card-steps.mjs:87` | A-V, enum |
| `dispatchRole` | `card` | `workflows.mjs:120` | A-V |
| `dispatchRole` | `interval` | `workflows.mjs:120`; value `activities.mjs:877`, or `:931` for a routed role | A-V, duration |
| `dispatchRole` | `judge` | `workflows.mjs:148` | A-V, enum |
| `dispatchRole` | `escalation` | `workflows.mjs:201` | A-V, boolean |
| `endGroups` | `card` | `workflows.mjs:124` | A-V |

A maker's step or role is dispatched with `card` and `interval` alone (`workflows.mjs:220`).

### Results

Every result passes `storable` (`activities.mjs:1578`, `:283-302`), which admits `outcome` and
`held` from closed sets.

| Activity | Field | Set at | Class |
|---|---|---|---|
| `prepareWorkspace` | `outcome`: `made`, `unmade` | `activities.mjs:1457`, `:1460`, `:1471`, `:1478`, `:1481` | A-V, enum |
| `prepareWorkspace` | `outcome`: `held`, `escalate`, `withheld` (a judge's directory not made) | `activities.mjs:387`, `:389`, `:391` | A-V, enum |
| `prepareWorkspace` | `held`: `unrecorded` | `activities.mjs:387` | A-V, enum |
| `removeWorkspace` | `outcome`: `removed` | `activities.mjs:1491` | A-V, enum |
| `dispatchStep` | `outcome`: `ran`, `withheld` | `activities.mjs:1505`, `:1511`, `:1513` | A-V, enum |
| `dispatchRole` | `outcome`: `ran` | `activities.mjs:1416`, `:1562`, `:1566` | A-V, enum |
| `dispatchRole` | `outcome`: `escalate`, `withheld` (a judge L2 no longer names) | `activities.mjs:1538` | A-V, enum |
| `dispatchRole` | `outcome`: `again`, `held`, `escalate`, `withheld` (a judge that never started) | `activities.mjs:378`, `:387`, `:389`, `:391` | A-V, enum |
| `dispatchRole` | `held`: `unrecorded` | `activities.mjs:387` | A-V, enum |
| `endGroups` | `outcome`: `ended` | `activities.mjs:1575` | A-V, enum |

No result of these activities says how the command ended. `ran` covers a command that exited zero,
exited non-zero, timed out or never started: L1's outcome stays in `answers`.

### Heartbeat details

| Activity | Field | Set at | Class |
|---|---|---|---|
| `dispatchStep` | `role` | `activities.mjs:1502`: the judge, or `makerOf(held.item)` | A-V, enum |
| `dispatchStep` | `round` | `activities.mjs:1502`, from `held.round`, set by `decide` at `:895` | A-V, count |
| `dispatchRole` | `role` | `activities.mjs:1556`; `:1414` for a routed role | A-V, enum |
| `dispatchRole` | `round` | `activities.mjs:1556` from `held.round`; the literal `1` at `:1414` | A-V, count |

`beating` sends them at `activities.mjs:1304`. `prepareWorkspace`, `removeWorkspace` and `endGroups`
send no heartbeat.

## Failures

`leaving` (`activities.mjs:186-199`) composes every failure:

- **A cancellation**, where the activity's signal is aborted and what was thrown is a cancellation:
  a `CancelledFailure` with the message `activity <name> was cancelled`, and no type or details
  (`:188-189`).
- **Anything else**: an `ApplicationFailure`, not retried (`:195`).
  - Type: `event-refused` where the thrown value or a cause has the code `EVENT_REFUSED` or
    `halt: true`; `activity-ended` for the code `ACTIVITY_ENDED`; `maker-work-unreadable` for
    `makerWork: 'unreadable'`; otherwise `activity-failed` (`:150-158`).
  - Message: `activity <name> failed; the worker's log holds why under log-<uuid>`, and, where the
    error's `column` is a configured column, `; the board took its move to <column key>`.
  - Details: `['hold-saved']` where the error has `holdSaved: true`, otherwise none.

The thrown value goes to the log of the worker that ran the activity (`:192`, `:226-232`). No stack
trace or cause leaves (`:197`). Every part is **A-F**: the types and the mark are closed sets, the
wording is fixed, and the log id is a log id. A column key is a config enum (judgment).

For the listed activities, the column suffix, the `hold-saved` details, `activity-ended` and
`maker-work-unreadable` have no thrower (judgment from reading each activity's calls: none moves a
column, calls `guarded`, sets `holdSaved` or sets `makerWork`).

| Case | `dispatchStep` | `dispatchRole` | `prepareWorkspace` | `removeWorkspace` | `endGroups` |
|---|---|---|---|---|---|
| Cancelled while its signal is aborted (`:1337`) | `CancelledFailure` | `CancelledFailure` | no heartbeat, so no cancel reaches it | same | same |
| The card's group ending fenced it, signal not aborted (`:1338`) | `activity-failed` | `activity-failed` | n/a | n/a | n/a |
| A stop on a standing sign (`SIGN_STOPPED`) | `activity-failed` (`:1335`, `:1340`; `run.mjs:473-476`) | `activity-failed` | `activity-failed` (`:1466`, `:1474`; `run.mjs:792`) | no such check | `activity-failed` (`run.mjs:771`, `:780-781`) |
| An earlier attempt's group not shown ended, with no sign | in L1's outcome, so `ran` unless refused below | same | `activity-failed` (`run.mjs:793`) | n/a | `activity-failed` (`run.mjs:781`) |
| A refused event | `event-refused` (`:1339`, `:1340`, `:1438`) | `event-refused` (`:1339`, `:1438`) | `event-refused` (`:375`, `:385`, `:1350`) | `event-refused` from `removeDirectories`; an emptying logs it and succeeds (`:1488-1489`) | `activity-failed`: `endRecordedGroups` throws an error with no code (`run.mjs:778-781`) |
| No answer of this run's, or an answer that does not name the work (`:322`, `:1251`, `:1256`, `:1453`, `:1473`, `:1498`, `:1527`, `:1530`) | `activity-failed` | `activity-failed` | `activity-failed` | `activity-failed` | n/a |
| Any other throw of a call it makes | `activity-failed` | `activity-failed` | `activity-failed` | `activity-failed` | `activity-failed` |

A refused kill event under `earlierAttemptsEnded` also leaves as `activity-failed`, for the same
reason as `endGroups`'s.

## The parameters of `dispatchActivities`

The signature is `activities.mjs:1239`. A listed activity reaches every parameter.

| Parameter | Lives | Read, written or called | Class |
|---|---|---|---|
| `answers` | engine's process | `get(card)`; the entry's fields, below | per field, below |
| `memory` | engine's process | `memory.actions.add(<card>:<judge identity>)` (`:1552`); the identity is `judges.mjs:83` | C, L3; no: it is the run's memory. The engine can add it from its own answer and the result, except where the Service ended the dispatch |
| `columns` | engine's process, a copy of config | keys read by `storable` (`:290`) and `leaving` (`:193`); names compared by `leaving` | keys: A-V, enum. Names: R, by the key |
| `state` | a path on the host's filesystem | handed to `endEarlier`, `preparationStop`, `role`, `dispatch`, `keepOutput`, `endRecordedGroups` | B, absolute path |
| `sink` | engine's process; its stream on the host's filesystem | `emitter(context).emit(event, fields)`, wrapped by `reporting` (`:1244`) | C, L5 under L3; the code can run on the card's host, but it would write that host's stream, not the engine's record |
| `environment` | engine's process | handed to `role` (`:1376`) and `stepDispatch` (`:1502`) | B: it holds tokens and absolute paths |
| `workspace` | engine's process; makes on the host's filesystem and reads the forge through git | `workspace(card, startsFrom)` (`:1475`) | C, L1; yes, over that host's root, repository and sink |
| `judgeDirectory` | same | `judgeDirectory(card, role, head)` (`:1467`) | C, L1; yes. Its `record` reader reads the event record, so it needs that host's record of its own makes |
| `escalationDirectory` | same | `escalationDirectory(card, role, head)` (`:1454`) | C, L1; yes |
| `removeDirectories` | same | `removeDirectories(card)` (`:1490`) | C, L1; yes, with the same premise about `record` |
| `removeScratch` | same | `removeScratch({ path, card, role, dispatch, escalated, unrecorded, timeLeft, after })` (`loop.mjs:654`, `:1392`); reads `left` and `unrecorded` into the log | C, L1; yes, same premise |
| `emptyDirectory` | same | `emptyDirectory({ card, role, dispatch, escalated, unread, head, provider })` (`:1488`); reads `left` and `unrecorded` into the log | C, L1; yes, same premise |
| `l2` | engine's process; reads the forge | `l2.carriesEscalation(card, dispatch)` (`:1390`), answers a boolean | C, L2; yes, with a forge sign-in and the config on that host. Argument and answer are a number, an id and a boolean |
| `makerOf` | engine's process | `makerOf(held.item)` (`:1502`), answers a role name | C; yes, with the config, if the host has the item's labels |
| `contact` | engine's process; reads the Service | `contact(interval)` (`:1311`), answers a boolean | C, L0; yes, on that host's own worker connection (`temporal.mjs:291`) |
| `host` | engine's process; answers about that host's OS | handed to `earlierEnded`, `preparationStop`, `role`, `dispatch`, `endRecordedGroups` | C, L0; yes, the card's host supplies its own |
| `readTimeout` | engine's process | handed to the same | A-V, duration |
| `dispatch` | engine's process | `dispatch({...})` (`:1379`, `:1502`) | C, L1; yes |
| `role` | engine's process | `role({...})` (`:1376`) | C, L1; yes |
| `endEarlier` | engine's process | `endEarlier({...})` (`:1262`) | C, L1; yes |
| `now` | engine's process | the clock (`:1299`, `:1369`, `:1412`, `:1543`) | C; yes, the card's host's clock |
| `after` | engine's process | the timer (`:1313`, `:1423`, `:1392`) | C, L0; yes |

The handles' sink is whichever their builder gave them (`workers.mjs:18`).

### Values handed to and answered by those calls

| Value | Set at | Class | Host | Readers where not admissible; does each work from the replacement? |
|---|---|---|---|---|
| `card`, `role`, `head` and `dispatch` handed to the makes, the removals and `l2.carriesEscalation` | `activities.mjs:1390`, `:1454`, `:1467`, `:1475`, `:1488`, `:1490` | numbers, enums and SHAs A-V; `dispatch` R, as `makerId` | engine, or the card's host for an id allocated there | `workspace.mjs` `removeScratch` and `emptyDirectory` on the card's host, and `transitions.mjs` `carriesEscalation`: yes, each uses the id as a name |
| `escalated`, `unread` and `provider` handed to the removals | `activities.mjs:1488`; `loop.mjs:654` | A-V | card's host | admissible |
| `removeScratch`'s `path` | `loop.mjs:654` | R, by `card`, role and dispatch | card's host | `workspace.mjs` `removeScratch`, on that host: it keeps the path there |
| `removeScratch`'s and `emptyDirectory`'s `left[]` and `unrecorded[]` | `workspace.mjs:465`, `:509`, `:1685` | `path`: R, by `card` and role, which loses the file within it. `reason`: **B**. `card`, `role`, `event`, `row`: A-V (`row` is a closed set of sentences, judgment) | card's host | `activities.mjs` `roleRun` and `removeWorkspace` write them to that host's log (`:1393-1394`, `:1489`): yes, they stay there |
| `contact`'s `interval` and answer | `activities.mjs:1311` | A-V, duration and boolean | card's host | admissible |
| `state` | the caller's | **B** | each host has its own | `activities.mjs` `earlierEnded`, `roleRun`, `dispatchStep`, `endGroups`; `run.mjs` `dispatch`, `preparationStop`; `role.mjs` `roleDispatch`; `kept-output.mjs` `keepOutput`. No id stands in: the card's host supplies its own |
| `environment` | the caller's | **B** | engine | `activities.mjs` `roleRun`, `role.mjs` `roleDispatch`, `step.mjs` `stepDispatch`, the provider adapter's `invocation` (`substrate/providers/claude.mjs`, `codex.mjs`). No id stands in: the card's host supplies its own |
| `columns`' names | the config | R, by the column key | engine | `activities.mjs` `leaving`: yes, on a host whose config maps the key |
| `memory`'s judge identity | `judges.mjs:83` | R: a digest of it, as it holds a forge comment id | engine | `loop.mjs` `eligible`: yes, it tests membership |

## The held entry of `answers`

`keep` (`activities.mjs:464`) makes each entry; later lines add fields. The map lives in the
engine's process. "Host" below is where the value originates.

### Fields, one row each

| Field | Set at | Used by the listed activities | Class | Host | Readers where not admissible; does each work from the replacement? |
|---|---|---|---|---|---|
| `run` | `:464` | read (`:322`, `:1260`) | R: the Service's run id, which each side reads from `activityInfo()` | engine (the Service's id) | `activities.mjs` `keptIn`, `ours`, `attemptKey`: yes, each compares for equality |
| `item` | `:464`, the board's item | read (`:1262`, `:1474`, `:1502`, `:1251`) | B: title and body are forge text. R for the dispatch path: `card` | engine | `dispatchActivities`' `earlierEnded`, `made`, `judgeOf`, `panelOf` read `number`: yes. `makerOf` reads labels: needs a forge read on the card's host. `activities.mjs` `changeColumn`, `escalate`, `settleRole`, `settleMaker`, `decide` and `composition`, all engine-side: unchanged |
| `answer` | `:464` | read | fields below | engine | below |
| `attempt` | `:464` | read and written | fields below | engine | below |
| `labelReads` | `:464`; `loop.mjs:644`, `:647` | read and written (`:1392`, `:1488`) | `read`, `failed`: A-V, counts. `escalated`: A-V, boolean | card's host | admissible |
| `judged` | `:879`, `:819` | not used | A-V, count | engine | admissible |
| `round` | `:895` | read (`:1502`, `:1556`) | A-V, count | engine | admissible |
| `ask` | `:891`, `:895` | called (`:374`, `:1510`, `:1535`) | C, L2; no: it closes over this run's forge read in the engine's process | engine | `activities.mjs` `unmadeJudge`, `dispatchStep`, `dispatchRole` |
| `settleJudge` | `:893`, `:895` | not called: `concluded` is reached only for a judge that never started (`:1566`), which goes to `unmadeJudge` | C, L2; no | engine | `activities.mjs` `concluding` |
| `closeHold` | `:895` | called (`:383`) | C, L3 admission; no: admission is the engine's state on its host | engine | `activities.mjs` `unmadeJudge` |
| `makerId` | `:868`, kept `:895` | read (`:1530-1531`) | R: the card number and a count of its dispatches | engine | `dispatchRole`, `dispatchedEscalation`, `roleDispatch`, `run.mjs` `dispatch`: they need a string, but `holdsMark` accepts only the `d-<uuid>` form (`run.mjs:810-817`), so the card's host must derive that form from the replacement. Engine-side `activities.mjs` `settleMaker`: yes |
| `panel` | `:895`, `:1268` | read and written | fields below | card's host | below |
| `directories` | `:1470` | read and written (`:1255`) | fields under "Paths" | card's host | below |
| `roleDirectory` | `:1459` | read and written (`:1407`) | fields under "Paths" | card's host | below |
| `escalation` | `:928` | read `.head` (`:1454`) | `head`: A-V, SHA. `reason`: B, text. `line`: R, by `card`. `category`, `item`, `pull`, `destination`: A-V | engine | `reason`, `line`: `transitions.mjs` `roleSettled`, engine-side; `escalation.mjs` `escalationRoleInstruction`, engine-side |
| `role` | `:1415`, `:1456` (`:953` clears) | written | `outcome`: under "L1's outcome". `dispatch`: R, as `makerId`. `started`: A-V, a time | card's host | `dispatch`: `activities.mjs` `settleRole`, `transitions.mjs` `roleSettled`, engine-side: yes, as a name; matching the role's note on the issue needs the same string both sides (`escalation.mjs` `makerNote`) |
| `roleFailure` | `:952` | not used | under "L1's outcome" | card's host | `activities.mjs` `settleRole` |
| `settle` | `:1026` | read `.open[0].head` (`:1488`) | `head`: A-V, SHA | engine | admissible |
| `refused` | `:1155` | not used | B: the forge's words | engine | `activities.mjs` `settleMerge` |
| `merged` | `:1049` | not used | A-V, boolean | engine | admissible |

`started` is stamped with the card's host's clock and compared with the engine's admission records
(`activities.mjs:555`), so the two clocks must agree (judgment).

### `answer`: what `decide` composed

| Value | Set at | Class | Readers; does each work from the replacement? |
|---|---|---|---|
| `action` | `next-action.mjs:200` | A-V, enum | admissible |
| `step.name`, `step.timeout`; each judge's `steps[].name`, `.timeout` | `next-action.mjs` `stepAnswer` (`:503-506`) | A-V | admissible |
| `step.run`, `step.cwd`; each judge's `steps[].run`, `.cwd` | same | R, by the step name (`run` is a shell command from config) | `step.mjs` `stepDispatch`: only if the card's host holds the same config |
| `maker.role`, `.provider`, `.tier`, `.timeout` | `next-action.mjs:708` | A-V | admissible |
| `maker.agent` | `next-action.mjs:708` | R, by the role name | `role.mjs` `roleDispatch`: only with the same config |
| `maker.instruction` | `next-action.mjs:688-703`; `transitions.mjs:817`, `:825` | **B**: a composed prompt, with kept commits' refs and, for an answered card, the owner's words | `escalation.mjs` `dispatchedEscalation`, `role.mjs` `roleDispatch`, the provider adapter's `invocation`: **no**, each needs the text |
| `maker.evidence` | `next-action.mjs:704-707`, `:825` | **B**: the card's title, acceptance and rulings | `roleDispatch`, `invocation`: **no** |
| `maker.digest` | `next-action.mjs:708` | A-V, SHA-256 (judgment that Row V's "SHAs" covers it) | admissible |
| `maker.startBody` | `transitions.mjs:821` | A-V, digest | not used by the listed activities |
| Judge `role`, `provider`, `tier`, `timeout`, `digest` | `judges.mjs:432` | A-V | admissible |
| Judge `agent` | `judges.mjs:432` | R, by the role name | `roleDispatch`: only with the same config |
| Judge `instruction` | `judges.mjs:417-431`; `marker.mjs:200` | **B**: a composed prompt that holds the absolute path of the engine install's `verdict-check.mjs` (`marker.mjs:108`, `:136`) | `judges.mjs` `preparedJudge`, `marker.mjs` `dispatched`, `roleDispatch`, `invocation`: **no** |
| Judge `check` | `judges.mjs:432` | **B**: the same absolute path, which is wrong on another host | `marker.mjs` `dispatched`, `roleDispatch`, `invocation`: **no** |
| Judge `evidence` | `judges.mjs` `evidenceOf` (`:381`) | **B**: the diff and forge text | `preparedJudge`, `roleDispatch`, `invocation`: **no** |
| Judge `facts.card`, `.pull`, `.base`, `.head`, `.revision` | `judges.mjs:242` | A-V: numbers, SHAs, the acceptance digest | admissible |
| Judge `comment` | `judges.mjs:260`, a forge comment id (`marker.mjs:372`) | R: a digest of it | `judges.mjs` `judgeIdentity`: yes, it compares for equality |
| Routed `role.role`, `.provider`, `.tier`, `.timeout`, `.digest` | `transitions.mjs:594` | A-V | admissible |
| Routed `role.agent` | `transitions.mjs:594` | R, by the role name | `roleDispatch`: only with the same config |
| Routed `role.instruction` | `escalation.mjs:149-157` | **B** | `dispatchedEscalation`, `roleDispatch`, `invocation`: **no** |
| Routed `role.facts` (`title`, `acceptance`, `reason`) | `escalation.mjs:147-148` | **B** for those three; the numbers, `category` and `item` A-V | `roleDispatch`, then `run.mjs` `dispatch`, which records them in `dispatch.start`: **no** |

The host of every row is the engine's: `decide`, `escalate` and `ask` compose them there.

### `attempt`, `panel` and the paths

| Value | Set at | Class | Readers; does each work from the replacement? |
|---|---|---|---|
| `attempt.id` | `:474`, on the engine's host, as are `number` and `startsFrom` | R: card, run id and attempt number. The number alone repeats across claims | `activities.mjs` `attemptKey`; `run.mjs` `endRecordedGroups` through `earlierAttemptsEnded`: yes, it compares for equality |
| `attempt.number` | `:474` | A-V, count | admissible |
| `attempt.startsFrom` | `:480`, `:483` | A-V, SHA or absent | admissible |
| `attempt.provider` | `:1561` | A-V, enum | admissible |
| `attempt.workspace` | `:1480` | under "Paths" | below |
| `attempt.unmade` | `:1477`, L1's failure to make a workspace | `status`, `reason.code`: A-V. `reason.path`: R, by `card`. `reason.message`: **B** | card's host. `activities.mjs` `progressOf`, `next-action.mjs` `unmade` and `failedAttempt`, `sameWay`: the codes and an id work for the decision; `attempt.failed`, the escalation reason and a hold's reason quote the message, **no** |
| `attempt.outcomes[]` | `:1504` | under "L1's outcome" | below |
| `attempt.maker` | `:1561` | under "L1's outcome" | below |
| `attempt.settled` | `:480`, `:481`, `:483`, `:997`, `:1021` | A-V, boolean | admissible |
| `attempt`'s other fields (`item`, `line`, `continuing`, `continued`, `startHead`, `rulings`, `startBody`, `firstFailure`, `unstarted`) | `:474-483`, `:894` | not used by the listed activities | engine-side only |
| `panel[role].steps[]` | `:1465`, `:1509` | under "L1's outcome" | `activities.mjs` `dispatchStep` passes them to `ask({ judged })` |
| `panel[role].firstFailure` | `:377` | under "L1's outcome" | `activities.mjs` `unmadeJudge` |
| `panel[role].decision` | `:380`, `:1512`, `:1537` | L2's answer, holding `reason` text: **B** to cross; it never needs to, as L2 composes it on the engine | engine. `activities.mjs` `paneled`, `judges.mjs` `judgeAnswer` |
| `panel[role].concluded` (`dispatch`, `answer`) | `:404` | `dispatch`: R, as `makerId` | `activities.mjs` `concluded`, `removeWorkspace`: yes |
| `panel[role].pending` | `:1547` | holds the judge answer and L1's outcome, classed above and below | `activities.mjs` `settleJudge` |

### Paths

Each handle answers a value made on the card's host. An absolute path is **B** as it stands. One
under the worktree root could cross as a root-relative path (Row V), or be derived from the card
number and role (**R**), which is the class given.

| Value | Set at | Class | Readers; does each work from the replacement? |
|---|---|---|---|
| Workspace `path` | `workspace.mjs:147` | R, by `card` | `activities.mjs` `made`, `dispatchStep`, `dispatchRole`: yes, on the card's host. `settleMaker` hands it to `maker` and `l2.settled`, and `composition` puts it on a refusal: **no** as a path to show the owner; an escalation comment can name the card and host instead |
| Workspace `branch` | `workspace.mjs:147` | R, by `card` (`topicFor`) | no reader |
| Workspace `scratch` | `workspace.mjs:147` | R, by `card` | `dispatchRole`, `roleDispatch`: yes |
| Workspace `repository` | `workspace.mjs:147` | **B**: not under a Rigger root | `dispatchRole`, `roleDispatch`: only from the card's host's own checkout |
| Workspace `kept[].ref` | `worktrees.mjs:441` | R, by its commit SHA and `card` | `transitions.mjs` `composed`, `toldOf`: yes, the ref is the card's prefix and the SHA. `turnOf`'s ref compares: yes |
| Workspace `kept[].builds`, `.ahead`, `.start` | `worktrees.mjs:441`; `workspace.mjs:141` | A-V | admissible |
| Judge or escalation `path`, `main`, `head` | `workspace.mjs:241`, `:192` | R, by `card` and role | `made`, `dispatchStep`, `routedRole`, `dispatchRole`: yes, on the card's host |
| Judge or escalation `scratch` | `workspace.mjs:241` | R, by `card` | `roleDispatch`: yes |
| Judge or escalation `repository` | `workspace.mjs:241` | **B** | `roleDispatch`: only from its own checkout |

Every path originates on the card's host. Today the engine's process holds them between activities,
so on two hosts a card's host either keeps them itself or derives them again.

### L1's outcome of a dispatch

Held at `attempt.maker`, `attempt.outcomes[]`, `panel[role].steps[]`, `role` and `roleFailure`. It
is `Promise.allSettled`'s record of `dispatch` (`run.mjs:124`). It originates on the card's host.

| Value | Set at | Class | Readers; does each work from the replacement? |
|---|---|---|---|
| `status` | `activities.mjs:1371`, `:1326` | A-V, enum | admissible |
| `value.exit`, `.timedOut` | `process.mjs:2104` | A-V: an exit code as an enum of codes (judgment), a boolean | admissible |
| `value.stdout`, `.stderr` | `process.mjs:2104` | **B**: agent output | `kept-output.mjs` `keepOutput` and `run.mjs` `limitedBy`, both on the card's host: they read the bytes there. No engine-side reader |
| `value.provider` | `run.mjs:356`, `:360` | A-V, enum | admissible |
| `value.usageLimit` (`provider`, `resetsAt`) | `run.mjs:360` | A-V: enum, time | admissible |
| `value.judgeLeft` (`path`, `reason`; `card`, `role`) | `run.mjs:338` | `path`: R, by `card` and role, which loses the file within it. `reason`: **B** | no reader: no function reads it from the held outcome |
| `value.signs`, `reason.signs` (`kind`, `pid`, `name`, `cmd`, `path`, `reason`) | `run.mjs:343`, `:342` | `cmd`, `path`, `name`, `reason`: **B**. `kind`, `pid`: A-V | no reader: no function reads it from the held outcome |
| `reason.code` | `run.mjs:127`, `role.mjs:132`, `workspace.mjs:2108` | A-V, enum | admissible |
| `reason.message` | where each error is made | **B**: error text, with paths | `next-action.mjs` `failed`, `within`, `unmade`; `judges.mjs` `judgeFailure`, `unmade`, `judgeAnswer`; `transitions.mjs` `settled`, `roleSettled`; `activities.mjs` `closed`. **No**: each records or posts the text. A log id would do for the decisions, which read the code |
| `reason.path`, `.missing`, `.scratch` | `workspace.mjs:2108`, `role.mjs:79`, `:124` | R, by `card`, role and dispatch | `judges.mjs` `unmade` and `judgeFailure`, `next-action.mjs` `unmade`, engine-side: yes for presence and equality, not for the recorded path. `activities.mjs` `roleRun` reads `scratch` on the card's host: keeps the path there |
| `reason.startCause.kind`, `.provider`, `.variable` | `role.mjs:106`, `:108`, `:116` | A-V, enums (a variable name, judgment) | admissible |
| `reason.startCause.file`, `.path` | `role.mjs:106`; `process.mjs` `startFailure` | R, by a digest | `judges.mjs` `judgeFailure` and `next-action.mjs` `sameWay`: yes, they compare. `attempt.failed` and a hold's reason quote them: **no** |
| `reason.result` | `run.mjs:272`, `:532` | as `value` | `activities.mjs` `remember`, `roleRun`; `transitions.mjs` `usageLimitAnswer`, `limitCleared`, `settled`; `judges.mjs` `settledJudge`: yes, they read `exit`, `timedOut`, `usageLimit` and `provider` |
| `reason.cause` | where each error is made | **B**: another error | `activities.mjs` `typeOf`, on the card's host: keeps it there |
| `reason.unrecorded`, `.recordFailure` | `run.mjs:532`, `:295` | **B**: event fields and error text | no reader of the fields; `activities.mjs` `beating` reads the error's code alone |
| `dispatch` | `:1504`, `:1561`, `:1415`, `:1565` | R, as `makerId` | `activities.mjs` `settleMaker`, `settleRole`, `concluded`: yes |
| `started` | `:1561`, `:1415` | A-V, time | admissible |

## Event types

Each is recorded by code a listed activity reaches. "Sink" says whose: the activity's own (`D`),
a handle's (`H`), or the sink L2 or admission holds in the engine (`E`).

For every row, L3 on the engine's host **cannot** record the event from the activity's result alone:
a result holds only `outcome` and `held`. L3 knows `card`, the layer and the event name; its sink
would stamp its own `ts` and `run`. The last column names what else the event needs.

| Event | Recorded at | Sink | Fields that do not cross |
|---|---|---|---|
| `dispatch` | `activities.mjs:1436` | D | `dispatch`, `tier`, `attempt`, `role` or `step`. The engine holds the role or step and attempt from `decide`, not from this result; a routed or judge dispatch's id is allocated on the card's host |
| `labels.unread` | `loop.mjs:649` | D | `dispatch`, `reason` |
| `dispatch.start` | `run.mjs:135` | D | `dispatch`, `command`, `timeout`, `workspace`, `facts`, `digest` |
| `dispatch.timeout` | `run.mjs:307` (called `:312`) | D | `dispatch`, `timeout`, and that it timed out |
| `dispatch.end` | `run.mjs:260`, `:307` (called `:327`, `:333`) | D | `dispatch`, `exit`, `ms`, `reason`, `folderLeft`, `judgeLeft`, `kept`, `unread` |
| `output.failed` | `kept-output.mjs:15` | D | `dispatch`, `path`, `reason` |
| `workspace.made` | `workspace.mjs:146`, `:240`, `:439` | H, D | `path`, `branch`, `role`, `main`, `head`, `identities`, `device`, `inode`, `dispatch` |
| `workspace.removed` | `workspace.mjs:144`, `:213`, `:571`, `:1822` | H | `path`, `role`, `dispatch` |
| `workspace.making` | `workspace.mjs:220` | H | `role`, `path` |
| `workspace.kept` | `workspace.mjs:140` | H | `ref`, `count`, `start` |
| `workspace.failed` | `workspace.mjs:2111` | H, D | `path`, `reason`, `role`, `dispatch` |
| `workspace.left` | `workspace.mjs:510`, `:1684`, `:1821` | H | `path`, `reason`, `role`, `row`, `dispatch` |
| `workspace.emptied` | `workspace.mjs:1683` | H | `path`, `role`, `dispatch` |
| `call.end` | `worktrees.mjs:165`; `forge/runners.mjs:48` | D, H, E | `system`, `operation` or `side`, `ms`, `outcome`, `dispatch` |
| `fetch.retried` | `worktrees.mjs:209` | H | `ref`, `tries` |
| `timeout.killed`, `survivor.killed`, `recorded.killed` | `process.mjs:1934`; composed `:1488`, `:1864` | D, H | `pid`, `name`, `cmd`, `directory`, `dispatch` |
| `timeout.unended`, `survivor.unended`, `recorded.unended` | `process.mjs:1934`; composed `:1485`, `:1866`, `:2162` | D, H | `pid`, `name`, `cmd`, `reason`, `directory`, `dispatch` |
| `group.killed` | `process.mjs:1934`; composed `:484`, `:1486` | D, H | `group`, `census`, `dispatch` |
| `directory.unread` | `process.mjs:1934`; composed `:1865`, `:1919` | D, H | `directory`, `census`, `killed`, `dispatch` |
| `directory.skipped` | `process.mjs:1934`; composed `:2178` | D | `directory`, `reason`, `dispatch` |
| `descendants.unread` | `process.mjs:1934`; composed `:1884` | D, H | `group`, `census`, `dispatch` |
| `output.held` | `process.mjs:1934`; composed `:2101` | D, H | `group`, `bound`, `dispatch` |
| `judge.withheld` | `judges.mjs:105` (called `:348`, `:355`, `:368`) | E | `role`, `step`, `exit`, `timeout`, `reason`, `scratch`, `directory`, `class` |
| `marker.read` | `judges.mjs:105` (called `:575`), through `ask` | E | none from the card's host: L2 holds every field on the engine |
| `diff.refused` | `judges.mjs:105` (called `:237`) | E | none from the card's host. A judge panel is named only from a served diff, so these activities' `ask` should not reach it (judgment) |
| `attempt.failed` | `next-action.mjs:548`, through `ask` | E | `attempt`, `class`, `judge`, `row`, `reason`, `provider`, `file`, `path`, `variable`, `dispatch` |
| `attempt.decided` | `next-action.mjs:549` | E | `attempt`, `decision`, `failures` |
| `admission.close` | `admission.mjs:306`, through `closeHold` | E | `kind`, `id`, `name`, `reason`, `leftover`; the engine writes it, from a `reason` that quotes the card's host's failures |

For the `E` rows, L2 or L3 runs on the engine and records them itself today. On two hosts they
happen only if the facts they read from the card's host reach the engine: a result alone does not
carry them.

## Verdict

### (a) Can every value the engine's side reads from a host-bound activity reach it under the data rule?

**No.**

- What can cross: results, heartbeat details and failures are admissible as they stand. L1's codes,
  exit, timeout, usage limit, provider and times could cross as Row V values, though no result
  carries them at the named commit.
- What cannot: L1's and L0's failure text (`reason.message`), which L2 records in `attempt.failed`
  and `maker.failed` and quotes in escalation and hold reasons; the free-text and path fields of the
  event record; and the absolute workspace path an escalation shows the owner.
- What needs a replacement: workspace and directory paths, kept commits' refs, dispatch and attempt
  ids.
- The engine also reads a maker's `tip` and `tipFailure` through `activities`' `maker` parameter
  (`activities.mjs:999`), outside these activities. A tip is a SHA; a tip failure's text is barred.

**Channel needed:** from the card's host to the engine, outside what the Service stores, for the
event record and the text the engine quotes. The alternative is that the text stays on the host,
named by a log id, and what the engine records and posts changes to match.

**Does B4 need it?** Yes (judgment): B4 is "the event-record and signs crossing" in the re-plan at
[1456#8267357423](https://github.com/williacj/rigger/issues/1456#issuecomment-8267357423). The
event record cannot be rebuilt on the engine from results, so A1 must either ship events from the
host or move part of the record's writing to the host.

### (b) Can every value and call a host-bound activity takes from the engine's process reach the card's host under the data rule?

**No.**

- The maker's composed instruction and evidence are barred. So are a judge's instruction, evidence
  and check command, and a routed role's instruction and facts.
- `ask` and `closeHold` cannot run on the card's host: they are this run's L2 read and the engine's
  admission. `memory` is the engine's too.
- The L1 and L0 calls can run on the card's host, over that host's config, repository, environment,
  state directory and record of its own makes.

**Channel needed:** from the engine to the card's host, for the composed text. The other way is for
the card's host to compose it from ids, running L2 against the forge there; that moves L2's
composition, the owner's answers and the kept-commit turn, which are A1's to place. `ask`'s and
`closeHold`'s work returns to the engine as typed results instead, under (a).

**Does B4 need it?** No, as B4 is scoped (event record and signs, host to engine). Routing cannot
dispatch a maker without it, so B2 needs it, and the re-plan names no card that builds it
(judgment from reading that comment).

### (c) Can a standing sign on the card's host reach the engine?

**No.**

- A dispatch or preparation stopped on a sign leaves as `activity-failed` with a log id, the same
  as any other failure.
- A sign that arises as a dispatch ends is on L1's outcome, which the activity answers `ran` and no
  code in `activities.mjs` reads.
- The engine learns of signs from the state directory on its own host (`loop.mjs:790`), which holds
  none of the card's host's.

**Channel needed:** from the card's host to the engine, saying that a sign stands, for which host
and card. That fact fits the data rule as a mark or a result enum, so it needs no carrier beyond the
Service; it needs code that sends it. A sign's `name`, `cmd`, `path` and `reason` are barred and
stay on the host under a log id.

**Does B4 need it?** Yes (judgment): signs crossing is in B4's title.
