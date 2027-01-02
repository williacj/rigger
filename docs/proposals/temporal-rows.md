ABOUTME: The PM's proposal for Temporal phase 1 (card #1597, PR #1605): the pinned requirement rows, their withdrawals and successors, the decision check, and the README.md delta.

# Temporal phase 1: the proposed rows and the README delta

**This file is the PM's proposal, and binds nothing.** The PM proposes the rows and the `README.md` delta below (`D18` rules 3 and 7). The owner ratifies them with the owner's marker on #1605 (`D37` rules 4 and 7). No row here is in `docs/spec/requirements.md`; each lands there with the card that claims it with a test (`D17` rule 6.1), as "Which card lands each row" gives. The fences opened with `markdown` hold the text each card lands, word for word.

The decision check below is the architect's, carried here so that every part of #1605's proposal can be read at its head.

## Ratified decisions the delta contradicts

| Decision | Contradicted? | Entry |
|---|---|---|
| `D1` redo over resume | No. Every activity has one attempt; the redo stays L2's, from the board | none |
| `D10` v0 builds no resume | Yes. A claim's run continues across a restart of `run`, which rule 1 forbade | superseded by `D51` rule 8, which keeps its deferral |
| `D11` one engine against one repository | No. Phase 1 keeps one engine and builds no lease. A workflow id conflict is how one engine claims, not a lease between engines | none; `D51` defers multi-host under `D11`'s rule |
| `D28` the LaunchAgent | No. Its rules govern `run`'s job and are unchanged. The local Service's job is a phase 1 boundary, so it is `D51` rule 9, in the entry whose lifespan it shares | none |
| `D29` test tiers | No. "Testing Temporal components" places each kind under it | none |
| `D13`, `D36`, `D38` | Checked, not contradicted: one Mac; promotion is unchanged and the release check runs after it; a re-read reads the config in force, the pinned one where a pin is present | none |

## The pinned requirement rows

**The PM proposes every row below** (`D18` rules 3 and 7). The architect drafted them, and the PM has adopted or revised each one; "What the PM changed" names each change and why. The owner's rulings of 2026-12-06 at [1453#7464000783](https://github.com/williacj/rigger/issues/1453#issuecomment-7464000783) are folded in: item 1, the connection, gives `R-CONFIG-16` to `R-CONFIG-24`, and item 8, a local Service only, revises `R-SAFE-12`'s table and the `README.md` delta.

Each row is pinned here and lands with the card whose test claims it (`D17` rule 6.1). A row that changes what an existing row requires takes a new id and names the id it withdraws. Only the owner withdraws a row, so each withdrawal below is proposed to the owner. The landing card moves a withdrawn row to `docs/spec/requirements-retired.md` once the owner has ratified it here.

**Ids.** No id this file pins appears in `docs/spec/requirements.md` or `docs/spec/requirements-retired.md` at `origin/main` `29b50486`. Main holds `R-SCHED-120` to `R-SCHED-131` for the systemd unit rows of `rigger doctor`, so this file's `R-SCHED` rows start at `R-SCHED-132` (#1687). Its `R-STATE` rows start at `R-STATE-50` and its `R-WORK` rows at `R-WORK-68`, above every id of those groups that open pull request #1558 names. The preamble asks only that an id be new in its group and never reused, so a gap is allowed.

### Which card lands each row

| Row | Withdraws | Lands with, claimed by a test there |
|---|---|---|
| `R-WORK-68` — one Namespace per repository, and Rigger works only in it | — | #1602 (card 5) |
| `R-WORK-69` — a configuration naming no Namespace is refused | — | #1602 (card 5) |
| `R-SAFE-11` — network calls go to the configured Service and the owner's tools | `R-SAFE-2` | #1598 (card 2) |
| `R-CONFIG-16` — a `temporal` key without `address`, `namespace` or `tls` is refused | — | #1598 (card 2) |
| `R-CONFIG-17` — how Rigger connects under each form of `temporal.tls` | — | #1598 (card 2) |
| `R-CONFIG-18` — `certFile` without `keyFile`, or the reverse, is refused | — | #1598 (card 2) |
| `R-CONFIG-19` — `apiKeyEnv` with TLS off is refused | — | #1598 (card 2) |
| `R-CONFIG-20` — an unset key variable refuses a start | — | #1598 (card 2) |
| `R-CONFIG-23` — an empty key variable refuses a start | — | #1598 (card 2) |
| `R-CONFIG-24` — an unreadable file `temporal.tls` names refuses a start | — | #1598 (card 2) |
| `R-CONFIG-22` — an IP address with TLS on is refused unless `tls` names `serverName` | — | #1598 (card 2) |
| `R-CONFIG-21` — `doctor` reports the Service, the Namespace and `RiggerStep` | — | #1617 (card 2b) |
| `R-STATE-50` — a cancelled or terminated claim ends its groups, through an outage too | — | #1599 (card 3) |
| `R-STATE-51` — before each attempt at a card, Rigger ends what an earlier attempt at it left | — | #1599 (card 3) |
| `R-CONFIG-10`, `R-CONFIG-11`, `R-CONFIG-12` — the heartbeat live settings | — | #1599 (card 3) |
| `R-SAFE-12` — the data rule | — | #1600 (card 4) |
| `R-STATE-52` — the board stays the truth | `R-STATE-1` | #1602 (card 5) |
| `R-STATE-53` — what Rigger persists, beside the Service's runs | `R-STATE-4` | #1602 (card 5) |
| `R-STATE-54` — a restart takes up a claim still open, and does again only what the board still owes | `R-STATE-2` | #1602 (card 5) |
| `R-STATE-55` — no new claim of a card until every mutating activity of its ended claim, workspace preparation and removal among them, can write no more to the board, the forge or the workspace | — | #1602 (card 5) |
| `R-CONFIG-13` — the poll interval is live, and its range | — | #1602 (card 5) |
| `R-CONFIG-14`, `R-CONFIG-15` — a re-read invalid, or changing a setting that is not live | — | #1602 (card 5) |
| `R-SCHED-132` — `run` and `once` while the Service is unreachable | `R-SCHED-39` | #1602 (card 5) |
| `R-SCHED-136` — the pull bound of a clock-held run, through an outage and a live poll | `R-SCHED-29` | #1602 (card 5) |
| `R-SCHED-137` — the merge bound, through an outage and a live poll | `R-SCHED-62` | #1602 (card 5) |
| `R-SCHED-138` — a no-clock run held up by a waiting card, through an outage | `R-SCHED-57` | #1602 (card 5) |
| `R-SCHED-139` — no bound on Rigger's action runs through an outage of the Service | — | #1602 (card 5) |
| `R-SCHED-140` — acting on the owner's answer, except as `R-SCHED-139` gives | `R-SCHED-64` | #1602 (card 5) |

**Citations each landing card moves, which change nothing that must be true:**

- #1602 re-cites `R-SCHED-65`'s "as `R-SCHED-64` defines acting on it" to `R-SCHED-140`, whose definition of acting is `R-SCHED-64`'s, unchanged. It moves both citations of `R-SCHED-29` in the row of `### R-SCHED-44 — A card in Ready carrying a hand label` for a card a pull would not claim to `R-SCHED-136`.
- #1602 re-cites the two rows of `### R-ESCALATE-28 — A card waiting on its checks` that merge "under `R-SCHED-62`" to `R-SCHED-137`.
- #1602 keeps `R-SCHED-58` to `R-SCHED-61` as the continuation rows of `R-SCHED-138`, in place of `R-SCHED-57`, and `R-SCHED-66` to `R-SCHED-68` as those of `R-SCHED-140`, in place of `R-SCHED-64`. Their text is unchanged.

`R-SCHED-65` needs no change: it acts at a pull, and `R-SCHED-132` has a run read nothing from the board while the Service is unreachable, so it begins no pull then.

### Card 2 (#1598)

```markdown
| R-SAFE-11 | Rigger makes no network call except through the tools the owner has already given it, and to the Temporal Service its configuration names. Withdraws R-SAFE-2. | the engine | the test suite | D40 |
```

```markdown
| R-CONFIG-16 | Rigger refuses a configuration whose `temporal` key gives no `address`, no `namespace` or no `tls`, and the refusal names each key missing. None has a default. `address` is the Temporal Service's host and port. | the config validator | the test suite | D40 |
| R-CONFIG-17 | Rigger connects to the Temporal Service as `temporal.tls` says: without TLS where it is `false`, and with TLS where it is `true` or an object. An object's keys are `caFile`, `certFile`, `keyFile` and `serverName`, each optional. What each form does is in `### R-CONFIG-17 — How Rigger connects under temporal.tls`. | the engine | the test suite | D40 |
| R-CONFIG-18 | Rigger refuses a `temporal.tls` object that gives one of `certFile` and `keyFile` without the other, and the refusal names both keys. | the config validator | the test suite | D40 |
| R-CONFIG-19 | Rigger refuses a configuration that gives `temporal.apiKeyEnv` while `temporal.tls` is `false`, and the refusal names both keys. Where TLS is on, `apiKeyEnv` is optional, and Rigger authenticates to the Service with the key held in the variable it names. | the config validator, and the engine | the test suite | D40 |
| R-CONFIG-20 | `rigger run` and `rigger once` refuse to start, and exit non-zero, where `temporal.apiKeyEnv` names a variable that is unset. The refusal names `temporal.apiKeyEnv` and the variable. | the engine | the test suite | D40 |
| R-CONFIG-23 | `rigger run` and `rigger once` refuse to start, and exit non-zero, where `temporal.apiKeyEnv` names a variable that is set but empty. The refusal names `temporal.apiKeyEnv` and the variable. | the engine | the test suite | D40 |
| R-CONFIG-24 | `rigger run` and `rigger once` refuse to start, and exit non-zero, where a file `temporal.tls` names cannot be read. The refusal names the key and the file, and never shows the file's contents. A relative path in `temporal.tls` is taken from the top level of the consumer's repository. | the engine | the test suite | D40 |
| R-CONFIG-22 | Rigger refuses a configuration whose `temporal.address` names its host by an IP address while TLS is on, unless `temporal.tls` is an object that gives `serverName`. TLS is on where `temporal.tls` is `true` or an object, whatever else the object gives. The refusal names `temporal.address` and `temporal.tls.serverName`. | the config validator | the test suite | D40 |

### R-CONFIG-17 — How Rigger connects under temporal.tls

A host "by name" is any host in `address` other than an IP address.

| `temporal.tls` | `address`'s host | How Rigger connects | Scope |
|---|---|---|---|
| `false` | by name or an IP address | without TLS | in |
| `true` | by name | with TLS, verifying the Service's certificate against the public certificate authorities Rigger's runtime trusts by default | in |
| an object without `caFile` | by name, or an IP address where the object gives `serverName` | with TLS, verifying the Service's certificate as for `true` | in |
| an object with `caFile` | by name, or an IP address where the object gives `serverName` | with TLS, accepting the Service's certificate only where the authority in `caFile` issued it | in |
| an object with `certFile` and `keyFile` | by name, or an IP address where the object gives `serverName` | with TLS, presenting the client certificate in `certFile`, with its private key in `keyFile` | in |
| an object with `serverName` | by name or an IP address | with TLS, checking the Service's certificate against `serverName` in place of the host in `address` | in |
| `true` or an object, beside a `temporal.apiKeyEnv` | by name, or an IP address where the object gives `serverName` | as the rows above give for that form and host, and authenticating with the key as well | in |
| `true` | an IP address | — | out: `R-CONFIG-22` refuses it, with or without `apiKeyEnv` |
| an object without `serverName` | an IP address | — | out: `R-CONFIG-22` refuses it, whatever else the object gives, `certFile` and `keyFile` among them, and with or without `apiKeyEnv` |
| an object with one of `certFile` and `keyFile` alone | any | — | out: `R-CONFIG-18` refuses it |
| any other value, or an object with a key this table does not name | any | — | out: `R-SCHED-10` refuses it, naming the key |
| `false`, beside a `temporal.apiKeyEnv` | any | — | out: `R-CONFIG-19` refuses it |
```

### Card 2b (#1617)

```markdown
| R-CONFIG-21 | `rigger doctor` reports whether it reaches the Temporal Service its configuration names, whether that Service holds the configured Namespace, and whether the Namespace registers the search attribute `RiggerStep`. A failure of any of the three fails `doctor`'s exit status and names which failed. Where the Service refuses to list search attributes, `doctor` prints the third check as unknown, and that check leaves its exit status as it is. A start that `R-CONFIG-20`, `R-CONFIG-23` or `R-CONFIG-24` would refuse is reported as the first check's failure, with the refusal's reason. | the engine | the test suite | D40 |
```

#1617 was split from #1598: it takes the local Service's LaunchAgent and `doctor`'s Service checks, and #1598 keeps the connection.

### Card 3 (#1599)

```markdown
| R-STATE-50 | Where the owner cancels or terminates a claim's run on the Temporal Service, Rigger ends every process group that claim started. It does so within the bound `### R-STATE-50 — How soon a cancelled claim's groups end` gives. A cancelled run ends only once those groups have ended. `R-STATE-12`, `R-STATE-13` and `R-STATE-19` apply to each process this row obliges Rigger to end as to one `R-STATE-17` obliges it to end. Where Rigger is killed outright meanwhile, `R-STATE-10` governs instead. | the engine | the test suite | D40 |
| R-STATE-51 | Before Rigger starts an attempt at a card, it ends every process in a process group it created for an earlier attempt at that card. It also ends every process of its own user working in a directory it made for that earlier attempt's dispatch, and every process descended from that dispatch, except as `### R-STATE-29 — A dispatch's descendants` allows. A process works in a directory, and descends from a dispatch, as `R-STATE-17` and `R-STATE-29` define each. `R-STATE-12`, `R-STATE-13` and `R-STATE-19` apply to each process this row obliges Rigger to end as to one `R-STATE-17` obliges it to end. | the engine | the test suite | D40 |
| R-CONFIG-10 | `temporal.heartbeat.timeout` is how long the Temporal Service lets a dispatch's heartbeat lapse before it counts the dispatch dead. It is a whole number of milliseconds from 10,000 to 86,400,000, and 60,000 where the configuration gives none. Rigger refuses a value outside that range, naming the key. | the config validator | the test suite | D40 |
| R-CONFIG-11 | `temporal.heartbeat.interval` is the time between two heartbeats of a dispatch, as the Temporal Service observes them within the tolerance `D40` rule 6 states. It is a whole number of milliseconds from 1,000, and four fifths of the timeout, rounded down, where the configuration gives none. Rigger refuses a value below 1,000, naming the key. It refuses an interval at or above the timeout, naming both keys. | the engine, and the config validator | the test suite | D40 |
| R-CONFIG-12 | Both heartbeat settings are live. Rigger reads them again as it decides each dispatch, so a change saved while `rigger run` runs applies without a restart. A change saved before that read applies to the dispatch, and one saved after it applies from the next dispatch Rigger decides. A dispatch keeps both values read for it, even where a worker starts it after a later change. | the engine | the test suite | D40 |

### R-STATE-50 — How soon a cancelled claim's groups end

The bound is the later of the times in the rows that apply. Each time counts only while the consumer's machine is awake. A dispatch's last confirmed contact with the Service is the last time its worker is shown to have reached the Service while the dispatch ran.

| Where the worker running the claim's dispatch is | The groups have ended no later than | Scope |
|---|---|---|
| able or unable to reach the Temporal Service | the heartbeat interval in force for the dispatch, plus 60 seconds, after the cancel or terminate | in |
| unable to reach the Temporal Service | the heartbeat timeout plus the heartbeat interval in force for the dispatch, plus 60 seconds, after the dispatch's last confirmed contact with the Service | in |
| in a Rigger killed outright | — | out: `R-STATE-10` governs it |
| on a machine asleep | — | out of each bound: no process of Rigger's runs while the machine sleeps, so time asleep counts toward neither bound |
```

`R-STATE-51` is a row of its own, and `R-STATE-17` is unchanged: its list of when Rigger ends a group keeps the three conditions it has. `R-STATE-51` adds a fourth moment, the start of a later attempt at the same card, and states for it the definitions and exceptions `R-STATE-17`'s conditions have. The 60 seconds in `R-STATE-50` is a judgment, from launchd's exit cap; #1599's host test measures it.

### Card 4 (#1600)

```markdown
| R-SAFE-12 | Rigger writes into what the Temporal Service stores only what `### R-SAFE-12 — What may enter the Temporal Service` admits. What the connection itself carries is outside this row. Content stays on the consumer's machine, named by an id. | the engine | the test suite | D41 |

### R-SAFE-12 — What may enter the Temporal Service

| Where in the Service | What may go there | Scope |
|---|---|---|
| a workflow's or activity's input and result, heartbeat details, memos | card, pull request and issue numbers, SHAs, enums, counts, durations, times, and paths relative to Rigger's own roots | in |
| workflow ids, types, task queues, identities | fixed literals, card numbers, trigger names from the configuration, Rigger's package version, and the hash of its bundled workflow code | in |
| search attributes | one, `RiggerStep`, holding an enum with a round number | in |
| an activity's scheduling fields: its id, its type name, its timeouts and its retry policy | The activity's id, made only of fixed literals, card numbers and counts. Its type name, from the closed set of Rigger's activities. Any of its timeouts, as durations. Its retry policy: its count of attempts, and the intervals and backoff coefficient Temporal's SDK or Service sets by default, and no other retry field. Each value is a duration, count, coefficient or name, fixed by Rigger's code, read from Rigger's configuration or set by Temporal by default. No consumer content goes there | in |
| failures Rigger's code emits | a type from a closed set, fixed wording with the run's ids, a log id, or more than one of these, with no stack trace and no cause | in |
| a workflow task failure the Temporal SDK's core composes, such as non-determinism | its cause from the Service's closed set, and the core's own wording over activity types, ids and history event ids, and nothing else | in |
| a cancel or terminate reason Rigger gives | a string Rigger composes only from fixed wording, its package version, a failure type from a closed set, and ids | in |
| anything else the Service stores, wherever it runs | forge text, diffs, prompts, transcripts, agent output, another tool's error text, absolute paths, host names, user names or tokens | out: never admitted |
| what the connection itself carries: the Service's address, the TLS server name, the SDK's own protocol metadata, the Namespace and the credentials | — | out of this row: none of it carries the owner's work, and `R-CONFIG-16` to `R-CONFIG-24` govern it |
| the worker's log on the consumer's machine | — | out: it stays on the machine |
```

### Card 5 (#1602)

```markdown
| R-WORK-68 | Each repository Rigger works has a Temporal Namespace of its own, which its configuration names. Two engines never share one Namespace, whether or not they work the same board. Rigger starts and reads each claim's run in that Namespace, and in no other. It keeps each clock trigger's Temporal Schedule, `trigger-<name>`, and each run a Schedule starts, in that Namespace too. | the consumer's configuration, and the engine | the test suite | D40 |
| R-WORK-69 | Rigger refuses a configuration that names no Temporal Namespace, and the refusal names the missing key. No default Namespace applies. | the config validator | the test suite | D40 |
| R-STATE-52 | The board is the truth for a card's workflow state. A record of a claim held outside the board, such as a run's history on the Temporal Service, decides nothing on its own: each step Rigger takes on a card follows what it read from the board for that step. Withdraws R-STATE-1. | the engine | the test suite | D1, D41 |
| R-STATE-53 | Except as `R-RECORD-19` gives, Rigger persists only what it cannot rebuild from the board: whether admission is open and why it closed, the processes it must still clean up, and the record. Beside them, the Temporal Service holds each claim's run, which `R-STATE-52` lets decide nothing. Each survives a restart. Withdraws R-STATE-4. | the engine | the test suite | D1, D41 |
| R-STATE-54 | A restart loses no card and completes no partial one. Where a restart interrupts a card's work, and the card's claim is still open on the Temporal Service when Rigger starts again, Rigger takes up that claim rather than starting another. However that claim then goes on or ends, Rigger's next step on the card follows what it reads from the board then. Rigger does again only what the board still owes, and no step the board shows done. A dispatch whose result the board already shows, such as a judge's sound marker at the pull request's current head and the card's current acceptance digest, is not done again. Where the card's claim is no longer open when Rigger starts again, Rigger reads the board again and works the card under a new claim only where the board still owes it work. That start is subject to `R-WORK-55`, which may refuse to start that card's work again. Withdraws R-STATE-2. | the engine | the test suite | D1, D41 |
| R-STATE-55 | However a claim ends, Rigger releases no claim, and starts no new claim of that card, until every mutating activity the claim started has settled or can make no further write to the board, the forge or the card's workspace. That holds where the owner cancels or terminates the claim's run on the Temporal Service, as where it ends in any other way. The mutating activities are its board and forge writes, its merge, its dispatches, and the preparation and removal of its workspace. `R-STATE-12`, `R-STATE-13` and `R-STATE-19` apply to each process this row obliges Rigger to end as to one `R-STATE-17` obliges it to end. A process this row obliges Rigger to end, and that Rigger records as not ended under `R-STATE-19`, stands as a sign under `R-STATE-30` until Rigger shows it gone, as `R-STATE-31` has it for a dispatch's process. `R-STATE-36` governs the run meanwhile. Where Rigger is killed outright meanwhile, `R-STATE-10` governs instead. | the engine | the test suite | D40 |
| R-CONFIG-13 | `clock.poll` is live. Rigger reads it again as it sets the time of each poll, so a change made while `rigger run` runs sets the time of each poll after it, without a restart. A poll whose time is already set keeps it. `clock.poll` is a whole number of milliseconds from 1 to 86,400,000, and Rigger refuses a value outside that range, naming the key. The poll interval in force is the value of `clock.poll` that Rigger last read from a valid configuration. Its absence stays as `R-SCHED-30` and `R-SCHED-137` give. `R-SCHED-136` and `R-SCHED-137` bound a pull and a merge across a change. | the engine | the test suite | D40 |
| R-CONFIG-14 | Where Rigger reads the configuration again for a live setting, it judges the configuration in effect: each live setting as read, and each setting that is not live as `R-CONFIG-15` keeps it. Where that configuration is invalid, Rigger keeps the last valid value of each live setting and keeps running. It records the refusal, naming the key, once for each distinct refusal, until a read finds the configuration valid. So a read that finds `clock` removed, while `R-CONFIG-15` keeps a declared trigger, is refused, naming `clock.poll`, and the poll keeps its last valid interval. | the engine | the test suite | D40 |
| R-CONFIG-15 | Where Rigger reads the configuration again for a live setting and finds a setting that is not live changed, it keeps the value it started with until the next start of `rigger run`. The `temporal` key's connection settings, `address`, `namespace`, `tls` and `apiKeyEnv`, are among them. It records the change once, naming the key. | the engine | the test suite | D40 |
| R-SCHED-132 | While `rigger run` cannot reach the Temporal Service its configuration names, at its start or later, it stays up. Meanwhile it claims no card, merges none and reads nothing from the board. An outage runs from a try that fails to reach the Service to the next try that reaches it. Rigger records each outage once, naming the Service's address. It tries the Service again at each of the run's intervals, as `R-SCHED-137` defines them, and pulls again from the first try that reaches it. Where a sign under `R-STATE-30` stands, `R-STATE-36` and `R-STATE-37` govern the run instead, outage or not. A claim Rigger already holds when an outage begins, and a configuration Rigger refuses, are outside this row. `rigger once` that cannot reach the Service claims no card, and exits non-zero naming the address. Withdraws R-SCHED-39. | the engine | the test suite | D41 |
| R-SCHED-136 | While a declared clock trigger keeps `rigger run` up and that run holds no claim, Rigger pulls a card in Ready no later than the bound after the card's start. A card's start is the later of when it enters Ready and when `R-SCHED-63` last ended a skip of it. The bound is the poll interval in force, plus one pull's reads of the board. A poll whose reads fail claims nothing, and the bound then runs from the next poll whose reads succeed. `R-SCHED-139` gives the bound through an outage of the Temporal Service. Where the poll interval in force changes after a card's start and before its bound has passed, the bound takes the larger of the two intervals. The cards it binds are in `### R-SCHED-136 — The Ready cards a clock-held run pulls`. Withdraws R-SCHED-29. | the engine | the test suite | D40, D41 |
| R-SCHED-137 | Where the checks of a card waiting on them all pass while `rigger run` is up, Rigger merges the card no later than the bound after they passed. The bound is the run's interval plus one pull's reads of the board. A run's interval is the poll interval in force, or 60 seconds where the configuration declares none. Where the run's interval changes after the checks pass and before the bound has passed, the bound takes the larger of the two intervals. Its states are in `### R-SCHED-137 — How soon a card whose checks pass merges`. Withdraws R-SCHED-62. | the engine | the test suite | D40, D41 |
| R-SCHED-138 | A run with no clock trigger declared does not end when the board drains while a card waits on its checks and all of these hold for it. The run ends at the first drain at which no such card remains. Withdraws R-SCHED-57. Its states are in `### R-SCHED-138 — A no-clock run held up by a card waiting on its checks`: | the engine | the test suite | D41 |
| R-SCHED-139 | While `rigger run` is in an outage of the Temporal Service, as `R-SCHED-132` defines one, no bound runs within which another row requires Rigger to act. That holds for each bound measured from a change to a card, its issue or its pull request, or from an action there. Each such bound starts again, in full, from the first try that reaches the Service. A bound on a card Rigger held a claim on when the outage began is outside this row. So is a wait a row compares with a threshold at a read, such as `R-ESCALATE-29`'s. | the engine | the test suite | D41 |
| R-SCHED-140 | Except as `R-SCHED-139` gives, while a declared clock trigger keeps `rigger run` up, Rigger acts on the owner's answer to an escalation of a card no later than `R-SCHED-136`'s bound, counted from the owner's removal of the label. Acting on it is answering the card as Rigger answers any card in its column. Withdraws R-SCHED-64. The bound runs only while all of these hold: | the engine | the test suite | D41 |

### R-SCHED-136 — The Ready cards a clock-held run pulls

Each row of this table is one state of the card and of the run. A card is in scope only where its
state matches the in-scope row at every moment from its start under `R-SCHED-136` until its bound
ends. A state matching an out-of-scope row at any moment in that span takes the card out of scope.

| A pull would claim the card | `R-SCHED-63` keeps the card skipped | Admission | A slot | Scope |
|---|---|---|---|---|
| yes | no | open | free | in |
| no | any | any | any | out: `R-CARD-7`, `R-SCHED-11`, `R-SCHED-12` and `R-SCHED-27` govern it |
| yes | yes | any | any | out: `R-SCHED-63` governs it |
| yes | no | closed | any | out: `R-SCHED-3` governs it |
| yes | no | open | none free | out |

### R-SCHED-137 — How soon a card whose checks pass merges

The bound runs from the moment the card's checks have all passed, except where a row below moves its start.

| When the checks all pass | Where the bound runs from | Scope |
|---|---|---|
| the run holds no claim, and no row below applies | the checks passing | in |
| the run holds a claim | the end of the first of its claims to end after the checks pass | in |
| a read of the board fails | the next read of the board that succeeds | in |
| the run cannot reach the Temporal Service, then or later before the merge | as `R-SCHED-139` gives | in |
| the card carries the escalation label | the owner's removal of the label (`R-ESCALATE-11`) | in |
| the forge reads the pull request's mergeability as unknown | — | out: `R-SCHED-26` governs it |
| the forge reads the pull request as conflicting | — | out: `R-CONFLICT-1` governs it |
| admission is closed | — | out: `R-SCHED-3` governs it |
| a clock-held run keeps the card skipped | — | out: `R-SCHED-63` governs it |
| a run with no clock trigger declared set the card aside, the card carried the escalation label then or after, whoever added it, and the owner then removed the label | the run's first pull begun after the removal with admission open and a slot free | in |
| a run with no clock trigger declared set the card aside, and the card has carried no escalation label since | — | out: the card stays skipped for that run's life, and a later invocation reads it again |
| no run is up | — | out: nothing reads the board until the next invocation starts |
| the head or the acceptance changes after the checks pass | — | out: the verdicts are stale (`R-GATE-7`) |
| the forge refuses the merge | — | out: `R-RECORD-10` names why |
| a person merges the pull request | — | out: `R-WORK-35` governs it |

### R-SCHED-138 — A no-clock run held up by a card waiting on its checks

In this table, "the card" is a card waiting on its checks for which `R-SCHED-58` to `R-SCHED-61` hold.

| At a drain of a run with no clock trigger declared | What follows | Scope |
|---|---|---|
| no card waits on its checks | the run ends | in |
| the card | the run stays up, and while it reaches the Temporal Service, reads the board again within its interval (`R-SCHED-137`) | in |
| the card, whose checks then all pass | Rigger merges it under `R-SCHED-137`, and the run ends at the first drain at which no such card remains | in |
| the card, one of whose checks then fails | Rigger escalates it under `R-ESCALATE-28`, and it holds the run up no longer | in |
| the card, whose wait then reaches the bound | Rigger escalates it under `R-ESCALATE-29`, and it holds the run up no longer | in |
| the card, whose head or acceptance then changes | it waits on its checks no longer, and Rigger answers it as any card whose verdicts are stale | in |
| the card, whose escalation the forge then refuses | the run sets it aside, and it holds the run up no longer | in |
| the card, while a read of the board fails | the run stays up until the card's wait, as Rigger last read it, reaches the bound | in |
| the card, while the run cannot reach the Temporal Service | the run stays up, tries the Service at each interval, and reads the board again at the first try that reaches it (`R-SCHED-132`) | in |
| a card waiting on its checks that carries the escalation label, or that the run set aside and that has carried no escalation label since, or any card while admission is closed | it holds the run up not at all | in |
| a card the run set aside that carried the escalation label then or after, whoever added it, once a read of the board finds the label gone | it waits on its checks as any card does, and holds the run up while `R-SCHED-58` to `R-SCHED-61` hold for it | in |
| the card, and a pull while the run stays up finds a card in Ready and a slot free | Rigger claims the Ready card under `R-SCHED-6` | in |
| a signal, or the owner unloading the launchd job | — | out: the signal ends the run, whatever holds it up |
| `rigger once` | — | out: `once` ends after its one card |
| a clock trigger declared | — | out: `R-SCHED-28` keeps the run up |
```

`R-SCHED-136`'s table is `R-SCHED-29`'s, moved under the new heading with no cell changed. The outage sits in the bound's text beside the failed read it parallels. `R-SCHED-137`'s and `R-SCHED-138`'s tables are `R-SCHED-62`'s and `R-SCHED-57`'s, each with the one row for the Service unreachable added and the citations of `R-SCHED-62` moved to `R-SCHED-137`.

### Card 6 (#1601)

No row here lands with #1601. The trigger rows `R-SCHED-133`, `R-SCHED-134` and `R-SCHED-135`, their withdrawals of `R-SCHED-38`, `R-SCHED-8` and `R-SCHED-36`, and how a trigger crosses the switch-over (`D41` rule 6, which `D51` rule 6 supersedes) move to #1638, which settles the clock-trigger mechanism before #1601 builds it.

### What the PM changed, and why

**F1: the bounds an outage and a live poll change.** `R-SCHED-132` has a run claim nothing while the Service is unreachable, and `R-CONFIG-13` makes the poll interval live. Read against the dimension tables at the head, four existing rows break:

| Row | What breaks | Answer |
|---|---|---|
| `R-SCHED-29` | Its table puts in scope a Ready card whose board reads succeed while admission is open and a slot free, whatever the Service's state. Its bound is "the poll interval the consumer declares", one fixed value | Successor `R-SCHED-136`: a poll while the Service is unreachable claims nothing, as a failed read does, and the bound takes the larger interval across a change. The table is unchanged |
| `R-SCHED-62` | Its table has no row for an unreachable Service, so a card whose checks pass during an outage is in scope from the checks passing. Its interval is fixed in the same way | Successor `R-SCHED-137`: a table row moving the bound's start to the first try that reaches the Service, and the larger interval across a change |
| `R-SCHED-57` | Its table's row "the card" requires a no-clock run to read the board again within its interval, and `R-SCHED-132` has the run read nothing while the Service is unreachable | Successor `R-SCHED-138`: one table row for the outage. Its lead text is unchanged |
| `R-SCHED-39` | Already withdrawn by `R-SCHED-132`, as the owner accepted at 1453#7464000783 item 4 | — |

`R-CONFIG-13` no longer states the bounds from outside the rows it changes: the larger-interval rule now lives in `R-SCHED-136` and `R-SCHED-137`, as the judge's F1 asked. The architect's draft took the larger of the intervals for a card "whose start falls before the first poll armed after a change". That left a gap: a change made long after the bound had already passed would excuse a late pull retroactively. The successors take the larger interval only for a change made before the bound has passed. `R-CONFIG-13` also said `clock.poll` has no default, which holds only where a clock trigger is declared. `R-SCHED-137` gives 60 seconds for a run with none, so the row now cites both.

`R-SCHED-132` now says what a run does while unreachable in terms the other rows can be read against. It reads nothing from the board and merges no card, beside claiming none. Reading nothing is what keeps `R-ESCALATE-28`, `R-ESCALATE-29` and `R-SCHED-65` unchanged: each acts at a read or a pull, and none happens during an outage. The other way, reading the board without answering it, would have broken `R-ESCALATE-28` and `R-ESCALATE-29` instead, which escalate at the first read that finds a failed check or an expired wait. `R-SCHED-132` also defines an outage, and puts a held claim and a refused configuration outside it.

**Round 2: the outage clash as a class (R2-F1).** Patching one row at a time missed `R-SCHED-64`, so this proposal now pins one general row, `R-SCHED-139`. While the Service is unreachable, no bound runs within which another row requires Rigger to act after a change to a card, its issue or its pull request. Each such bound starts again, in full, from the first try that reaches the Service. `R-SCHED-64` also takes a successor, `R-SCHED-140`, which opens "Except as `R-SCHED-139` gives". That is the `R-WORK-19`→`R-WORK-55` pattern the round-1 verdict cited.

The sweep read every row and dimension table of `docs/spec/requirements.md` at `fdd8d343`. It searched for a time bound or a deadline: "no later than", "within", "bound", "interval", a count of seconds, minutes or hours, "first read", "next read", "later pull" and "first pull". It then sorted each hit:

| Row | What its bound runs from | Under an outage |
|---|---|---|
| `R-SCHED-29` | a card entering Ready, or a skip ending | withdrawn by `R-SCHED-136`, which cites `R-SCHED-139` |
| `R-SCHED-62` | a waiting card's checks passing | withdrawn by `R-SCHED-137`, whose outage row cites `R-SCHED-139` |
| `R-SCHED-57` | a drain, which its table has re-read within the run's interval | withdrawn by `R-SCHED-138`, whose outage row cites `R-SCHED-139` |
| `R-SCHED-64` | the owner's removal of the escalation label | withdrawn by `R-SCHED-140`, which opens "Except as `R-SCHED-139` gives". Its conditions `R-SCHED-66` to `R-SCHED-68` stay |
| `R-SCHED-65` | no clock: it acts at the first pull where its conditions hold | covered: no deadline, and `R-SCHED-132` has no pull begin during an outage |
| `R-SCHED-63` | a skip ends at a read that finds the card moved | covered: acts at a read, and none happens during an outage |
| `R-SCHED-26` | 60 seconds from the first read of unknown mergeability | outside: a merge in flight is a held claim, which `R-SCHED-132` and `R-SCHED-139` exclude |
| `R-WORK-58` | 60 seconds from the first read of the head after a maker exits | outside: a held claim |
| `R-LOOP-15` | a dispatch's start | outside: a held claim, and not measured from a board change |
| `R-ESCALATE-28` | acts at the first read that finds a check failed | covered: acts at a read |
| `R-ESCALATE-29`, with `R-SCHED-61` | a waiting card's wait, compared with a threshold at a read | outside by `R-SCHED-139`'s last sentence: it is a threshold, not a deadline on Rigger |
| `R-ESCALATE-33` | reads again at a later pull | covered: acts at a pull |
| the rows of the `R-WORK-35` and `R-WORK-56` tables that remove "at a later pull" or "at the first pull"; the `R-WORK-57` table, which reads again at a later pull | a merge, a close or a failed read, acted on at a pull | covered: acts at a pull |
| `R-RECORD-12`, `R-RECORD-16` | a record of reads made, and the next push of the record | outside: neither is a bound on acting on a card |
| `R-GATE`, `R-VERDICT`, `R-EVIDENCE`, `R-STATE`, `R-IMPROVE`, `R-PROV`, `R-CONFLICT`, `R-SAFE`, `R-INIT`, `R-CONFIG`, `R-OPTION`, `R-CARD` | — | no hit. The gate runs on the forge and has no bound measured from the engine |

**Keep or simplify the clauses in `R-SCHED-136` to `R-SCHED-138`: simplified.** Round 1 gave each its own outage wording, and the wordings differed: "the next poll that reaches the Service", "the first try after the outage". Two statements of one rule can drift. So each successor now points at `R-SCHED-139` and states nothing of its own about an outage. `R-SCHED-137`'s and `R-SCHED-138`'s outage rows stay in their tables, citing `R-SCHED-139`, so each table still marks the cell. `R-SCHED-136`, `R-SCHED-137` and `R-SCHED-138` remain successors under new ids, for the live poll and those table rows.

**The poll's range (R2-F2).** `R-CONFIG-13` now states `clock.poll` as a whole number of milliseconds from 1 to 86,400,000, refused outside that range, naming the key. The floor is 1, not `R-CONFIG-11`'s 1,000. The heartbeat floor follows `D40` rule 6's tolerance of the larger of 1 second and a tenth of the interval, below which a cadence on the Service cannot be told apart. The poll has no cadence the Service observes. The validator at `fdd8d343` accepts any positive whole number (`src/config/validate.mjs`, `milliseconds`), and host tests run at 100 ms (`test/loop-host.test.mjs`, `test/failed-maker.test.mjs`). A 1,000 floor would refuse configs that work today for no requirement's sake. The ceiling, one day, is the heartbeat timeout's ceiling in `R-CONFIG-10`; today's validator has none, so a config above a day is refused from #1602. That ceiling is a judgment.

**`doctor`'s "unknown".** `R-CONFIG-21` now says a Service that refuses to list search attributes makes `doctor` print the `RiggerStep` check as unknown, and that check leaves the exit status as it is, as `R-SCHED-17` does for a closed admission.

Rows checked against `R-SCHED-132` and the live poll and found unchanged: `R-SCHED-63`, `R-SCHED-65`, which re-cites, `R-ESCALATE-28`, `R-ESCALATE-29` and `R-ESCALATE-33`.

**Ruling 1: the connection.** `R-CONFIG-16` to `R-CONFIG-24` are new. They pin the explicit `tls` field and its three forms, the two refusals the owner named, the refusals at a start for an unset key variable or an unreadable file, and `doctor`'s report. `R-CONFIG-15` now names the connection settings among those that are not live, so a change waits for the next start, as the owner ruled. `R-SAFE-1` is checked and not contradicted: Rigger stores neither the key nor the certificate, and reads each from where the owner put it.

**Ruling 8: a local Service only.** `R-SAFE-12`'s table had "the Service's own log … stays on the machine", which holds only for a Service on the consumer's machine. That row now names the worker's log alone; what Rigger sends to the Service, wherever it runs, stays bound by the rows above it. No other row names the LaunchAgent. The `README.md` delta now installs the Service's job only for a local Service.

**Each other row changed:**

- `R-WORK-67`, `R-WORK-68`, `R-STATE-40` to `R-STATE-43` become `R-WORK-68`, `R-WORK-69` and `R-STATE-50` to `R-STATE-53`, so that they never collide with #1558. Their citations of each other move with them.
- `R-WORK-68` and `R-WORK-69` land with #1602, not #1598. #1598 leaves the `temporal` key optional, so that v0's configurations stay valid until #1602 makes the engine need it. `R-WORK-69` refuses any configuration naming no Namespace, so at #1598 it would refuse every configuration without the key. `R-WORK-68`'s runs first exist from #1602. `R-CONFIG-16` now names `namespace` beside `address` and `tls`, so #1598 still refuses a `temporal` key without one.
- `R-WORK-68` (the architect's `R-WORK-67`) gains its last sentence, naming what Rigger itself does: it starts and reads runs only in the configured Namespace. The architect's draft was made true by the configuration alone and checked by nothing yet, so no test on #1598 could claim it, as `D17` rule 6.1 needs. `made true by` and `checked by` change to match.
- `R-STATE-51` (the architect's `R-STATE-41`, #1599) names the group and the directory together. The draft named only "the card the group's dispatch worked on", which reads badly for a process found by its directory, as the judge observed.
- `R-STATE-51` is no longer a continuation row of `R-STATE-17`'s list (R7, Codex F6). As one, it added a condition to `R-STATE-17`'s list, which changes what `R-STATE-17` requires, so `R-STATE-17` would take a new id. Every claim of `R-STATE-17` under `test/` would move with it. As a row of its own, `R-STATE-51` adds its requirement and leaves `R-STATE-17` and its claims as they are.
- `R-STATE-54` is new, and withdraws `R-STATE-2` (R7, Codex F6). `R-STATE-2` has a card interrupted mid-flight done again from the beginning. `D41` rule 8 has a claim's run carry on across a restart of `run`, and an interrupted dispatch done again. `R-STATE-54` keeps `R-STATE-2`'s first sentence and its `R-WORK-55` exception. Where the claim is still open, it narrows the redo to the dispatch a restart interrupted. Round 7's Claude judge (R7-F3) narrowed it to a restart that interrupts a dispatch. `decide`, a write and the merge each have one attempt, so an interrupted one fails the claim and the card is pulled again (`ARCHITECTURE.md`, "Redo on Temporal", the `failure` row). The row allows that, and requires no retry within the claim.
- `R-STATE-50` gains its bound through an outage (R7, Codex F4, from the architect's text). A worker that cannot reach the Service cannot learn of a cancel or terminate, so the bound there runs from the dispatch's last confirmed contact with the Service. The two bounds move to a table, so that no sentence carries both. #1599's host test measures the groups gone within the bound, through a refusing and a holding path to the Service.
- `R-STATE-55` is new (R7, from the architect's text for `R-STATE-50`): the claim is released only once every mutating activity of the ended claim has settled or can make no further write to the board, the forge or the card's workspace. It is a row of its own because it lands with #1602, where Rigger first claims through the Service; `R-STATE-50` lands with #1599, before that. #1602's host test shows no new claim of the card before every mutating activity of the ended claim has settled or can write no more.
- `R-STATE-50` and `R-STATE-55` carry `R-STATE-51`'s clause applying `R-STATE-12`, `R-STATE-13` and `R-STATE-19` (R7-F2). Without it, a process Rigger cannot end would break `R-STATE-50`'s bound and bar the card from a new claim for good, with nothing recorded. `R-STATE-55` has a process it obliges Rigger to end, and that Rigger records as not ended, stand as a sign under `R-STATE-30` until Rigger shows it gone, as `R-STATE-31` has it for a dispatch's process. While it stands, `R-STATE-36` has the run claim no card and end once its own dispatches finish. The sign is kept in Rigger's record, so every later start checks it. `R-STATE-50`'s table defines a dispatch's last confirmed contact with the Service, which only `ARCHITECTURE.md` defined before.
- `R-STATE-50`'s bounds count only time the consumer's machine is awake (R8, Codex F3). No process of Rigger's runs while the machine sleeps, so no bound can hold across sleep. The table states that scope edge in a row of its own.
- The clock-trigger rows move to #1638 (R10, the coordinator's split). #1605's judges found the trigger mechanism losing due work in rounds 8 to 10, so #1638 settles it before #1601 builds it. `R-SCHED-133`, `R-SCHED-134` and `R-SCHED-135` go with it, with `R-SCHED-37`'s re-citation and `D41` rule 6. `R-WORK-68` drops "and each Schedule", because no Schedule exists until #1638's mechanism lands; #1638 may add it back.
- `R-SAFE-12` covers what Rigger writes into what the Service stores, not what the connection carries (R11 and R12, Claude R11-F2 and Codex r12 F3, on the coordinator's ruling). Round 11's "every field of every request" swept in the Service's address, the TLS server name and the SDK's own protocol metadata, which no row could admit. The table now names those, with the Namespace and the credentials, as outside the row, and `R-CONFIG-16` to `R-CONFIG-24` govern them. It admits a cancel or terminate reason composed only from fixed wording, the package version, a failure type and ids, as the release check's termination needs. The `README.md` Security bullet says what Rigger stores there.
- `R-CONFIG-12` reads the heartbeat settings once for each dispatch, as Rigger decides it (R13 and R14, Codex F2 and F1, on the coordinator's rulings). Round 13's "as it schedules" left a change saved between the decision and the scheduling with two answers. The decision is the one read, so a dispatch keeps the values read for it, even where a worker starts it after a later change (`D40` rule 5). `R-CONFIG-13`, `R-SCHED-136` and `R-SCHED-137` were checked; none ties a live value to a dispatch's start.
- `R-CONFIG-22` is new (R16, on the coordinator's ruling from #1598's pull request #1632). The SDK's TLS library sends an IP address in `address` as the TLS server name, which the runtime refuses, and every route through the SDK sends some name. Rigger invents no server name, so it refuses an IP address over TLS unless `serverName` gives the name to check. `R-CONFIG-17`'s table marks that shape out of its scope, and the `README.md` delta says so.
- This file's `R-SCHED` rows are renumbered (R16 and R17, on the coordinator's rulings). `origin/main` at `2f8e22ea` holds `R-SCHED-72` to `R-SCHED-96`, and #1651 at `0d1d935e` proposes `R-SCHED-97` to `R-SCHED-121`. No other open pull request's diff names an id above `R-SCHED-96`. `R-SCHED-72` to `R-SCHED-80` become `R-SCHED-122` to `R-SCHED-130`, in order, and every citation of them here moves with them. No row's text changes otherwise.
- Round 17 (Codex F1 to F4, on the coordinator's rulings):
  - `R-CONFIG-22` refuses an IP address with TLS on in every shape, `true`, a client certificate and an API key among them, unless `temporal.tls` is an object giving `serverName`. `R-CONFIG-17`'s table gains a column for the host, so each declared shape has one answer, and states the client-certificate and API-key cells for an IP address.
  - `R-CONFIG-20` keeps the unset key variable alone. `R-CONFIG-23` takes the empty variable and `R-CONFIG-24` the unreadable file, one refusal to a row. Both ids are free at `origin/main` and in every open pull request's diff.
  - `R-STATE-54` no longer does an interrupted dispatch again unconditionally. After a restart the claim's next step follows the board, so a dispatch whose result the board already shows is not done again, and one the board still owes is.
  - `R-CONFIG-14` judges a re-read configuration as the one in effect, the live settings as read beside the non-live settings `R-CONFIG-15` keeps. Removing `clock` while a declared trigger is kept is therefore refused, naming `clock.poll`, and the poll keeps its last valid interval.
  - An abbreviated citation, "`-77` and `-78`", now names `R-SCHED-137` and `R-SCHED-138`.
- Round 18 (Codex F1, on the coordinator's ruling): the Service's job listens on `127.0.0.1` alone. The `README.md` recipe tells the consumer to set `temporal.address` to `127.0.0.1:7233` with `tls: false`, and says an `address` naming `localhost` or `[::1]` does not reach the job. `D41` rule 9 counts a Service local only where that host is `127.0.0.1`, and supervises none for any other host. No pinned row named the hosts the job serves, so no row changes and no id is new.
- Round 18 (Claude R17-F1 and Codex F2): `R-STATE-54`'s example names the card's current acceptance digest beside the pull request's current head, and its landing-table summary says "only where the board still owes it".
- Round 19 (Codex F1, on the coordinator's ruling): the `README.md` recipe and the note after it no longer say `localhost` does not reach the job, since it may resolve to `127.0.0.1`. They say Rigger treats the job as the supervised Service only where `temporal.address` names `127.0.0.1` itself, that `localhost` may reach the same listener without being treated as it, and that `[::1]` does not reach the job.
- Round 21 (Codex F2): the `README.md` delta replaces Telemetry's "Rigger makes no network calls except through `gh`, `git` and your agent CLI.", which excluded the Temporal Service, with a sentence adding the Service the configuration names. It lands with card 2 (#1598), which lands `R-SAFE-11`.
- Round 26 (Claude N25-1 and Codex r26, on the coordinator's ruling): round 25 had `R-STATE-54` carry a still-open claim on through whatever step was interrupted, which conflicted with the merge target, dispatch timeouts, redo causes and the bound on open claims. The row now states outcomes alone. Rigger takes up a still-open claim rather than starting another, and however that claim goes on or ends, it does again only what the board still owes. A claim no longer open is worked again under a new claim, subject to `R-WORK-55`. The architecture's existing redo paths say how. #1602's two deferred restart cases stay outside the row, as the landing table and the architecture say.
- Round 27 (Codex r27 F2, and the Claude judge's N26-1): in `### R-SCHED-138`'s table, the waiting run reads the board again within its interval only while it reaches the Service. During an outage it tries the Service at each interval and reads the board at the first try that reaches it, citing `R-SCHED-132` in place of `R-SCHED-139`, whose reset covers only bounds counted from a change on a card, issue or pull request. `R-STATE-54` drops its sentence naming #1602, since no requirement row cites a card.
- Round 29 (Claude R28-F1 and Codex r29 F2): `R-SAFE-12`'s failures row now covers the failures Rigger's code emits, with no stack trace and no cause. A new row admits a workflow task failure the Temporal SDK's core composes, such as non-determinism: its cause from the Service's closed set, and the core's wording over activity types, ids and history event ids, and nothing else. The row for anything else the Service stores is unchanged.
- Round 30 (Codex r30 F1 and F2, on the coordinator's rulings): `R-STATE-55` holds a new claim until every mutating activity of the ended claim, its writes, merge and dispatches, has settled or can make no further forge write, however the claim ended, a terminate on the Service among the ways. Before, it waited on process groups alone, so a terminate during a pending issue comment released the claim while that write could still land, against `R-WORK-2`. A process recorded as not ended under `R-STATE-19` now keeps holding the card, and that record tells the owner. #1602's test of the row includes a terminate while a Writes call is pending and no group exists. The `README.md` Security bullet now names the fixed wording from Rigger and from the Temporal SDK that `R-SAFE-12` admits.
- Round 31 (Claude R30-F1 and N30-1, Codex r31 F1, on the coordinator's rulings): `R-STATE-55`'s hold on a process recorded as not ended never ended, since `R-STATE-19` has Rigger wait on that process no further. Round 31 made an exception to `R-STATE-19` with a check at each poll, which round 32 replaced with v0's signs. The release condition now covers writes to the card's workspace beside the board and the forge, as `R-WORK-2`'s single writer requires, and counts the workspace's preparation among the mutating activities. The landing table and the R7 note state the full condition.
- Round 32 (Codex r32 F1 and F2, and the Claude judge's N31-1 to N31-3, on the coordinator's rulings): round 31's poll conflicted with v0's signs, which already stop every dispatch while a process recorded as not ended stands (`R-STATE-30`, `R-STATE-31`), and end the run (`R-STATE-36`), so no run was left to poll. `R-STATE-55` now drops the poll and the exception, and has such a process stand as a sign under `R-STATE-30` until Rigger shows it gone. No existing row changes meaning. The sign is kept in Rigger's record, so every start checks it. The mutating activities now include the removal of the card's workspace, which L1 does under the claim, and the landing table says so. The R7 note no longer ends on the groups alone.
- Round 36 (Codex r36 F2): the `README.md` delta's "Upgrading Rigger" no longer promises a new pull for every card whose run the release check terminated. A merge terminated after its move to Done owes no work, and `D41` rule 8 and `R-STATE-54` have the board decide. The next pull reads the board again and claims such a card only where the board still owes it work.
- Round 37 (both judges): `R-STATE-54`'s branch for a claim no longer open, and the `README.md` delta's "Watching and steering", no longer promise a new claim unconditionally. Rigger reads the board again and claims the card only where the board still owes it work, as round 36 gave "Upgrading Rigger". The start stays subject to `R-WORK-55`.
- Round 38 (Codex r38 F1, on the coordinator's ruling): `R-SCHED-132` kept a run up through an outage, while a sign standing under `R-STATE-30`, which `R-STATE-55` can raise, has `R-STATE-36` and `R-STATE-37` end it. The sign takes precedence: where one stands, those rows govern the run instead, outage or not.
- Round 39 (Codex engineer r39 F1, on the coordinator's ruling): `R-SAFE-12`'s table gains a row for an activity's scheduling fields, which the Service stores apart from its input when it schedules the activity: its id, its type name from the closed set of Rigger's activities, its timeouts and its retry policy. Round 40 widened the wording of what each may hold. #1599 chooses the values, and #1600 proves the stored boundary.
- Round 40 (Claude R39-F1 and N39-2, Codex reviewer, engineer and architect F1, Codex reviewer F1 on item 10, on the coordinator's rulings):
  - `R-SAFE-12`'s scheduling-fields row admits any of an activity's timeouts, and a retry policy holding the intervals and backoff coefficient Temporal's SDK or Service sets by default beside the count of attempts. The SDK sends an initial interval even where Rigger sets only the attempts, and the Service fills in the rest (`docs/spikes/temporal-outage-on-the-laptop/bundles/run-c13.txt`). Each value is fixed by Rigger's code, read from its configuration or set by Temporal by default. No consumer content and no other retry field is admitted.
  - The activity id is bounded as the workflow-id row bounds ids: fixed literals, card numbers and counts.
  - `R-STATE-55` now holds the release of the claim itself, beside a new claim of the card, until every mutating activity has settled or can write no more, as `ARCHITECTURE.md`'s "Releasing a claim" orders it. `R-STATE-50`'s "A cancelled run ends only once those groups have ended" is consistent with it and unchanged.
  - The `README.md` Security bullet is split into two sentences.
- Renumbering after #1605 merged (#1687): main holds `R-SCHED-120` to `R-SCHED-131` for the systemd unit rows of `rigger doctor`, so this file's `R-SCHED` ids move up by ten, in order: `R-SCHED-122` to `R-SCHED-132`, `R-SCHED-123` to `R-SCHED-133`, `R-SCHED-124` to `R-SCHED-134`, `R-SCHED-125` to `R-SCHED-135`, `R-SCHED-126` to `R-SCHED-136`, `R-SCHED-127` to `R-SCHED-137`, `R-SCHED-128` to `R-SCHED-138`, `R-SCHED-129` to `R-SCHED-139` and `R-SCHED-130` to `R-SCHED-140`. Every citation here moves with them, except the earlier renumbering's entry, which records that renumbering as it happened.
- `R-CONFIG-11` gains its lower refusal, "a value below 1,000", which its range implied and no sentence said.

**Adopted as the architect drafted them:** `R-SAFE-11`, `R-WORK-69`, `R-STATE-50`, `R-STATE-52`, `R-STATE-53`, `R-CONFIG-10`, `R-CONFIG-12` and `R-CONFIG-14`. The PM read each for the choices the judge named under F3. It keeps each of them. The 60 seconds in `R-STATE-50` is a judgment that #1599 measures. The heartbeat range and default follow `D40` rule 6's tolerance. "Once for each distinct refusal" in `R-CONFIG-14` records each new refusal without repeating one at every re-read.

## The proposed `README.md` delta

**The PM proposes this delta.** The architect drafted it, and the PM revised it for rulings 1 and 8 and added the Security bullet and the Telemetry sentence. `README.md` is the owner's, and each part lands with the card named. No verb is added: the release check runs at each start.

```markdown
<!-- Prerequisites, a new bullet: card 2 (#1598) -->
- A Temporal Service for Rigger to connect to: one on your Mac, Temporal Cloud, or one you host.
  A Service on your Mac also needs the [`temporal`](https://docs.temporal.io/cli) CLI, which runs it.

<!-- Security, "What Rigger does on its own", a new bullet: card 4 (#1600) -->
- connects to the Temporal Service your configuration names, with the Namespace and credentials it
  gives. It stores there only ids, numbers, states, versions, times, paths relative to Rigger's own
  roots, and fixed wording from Rigger and from the Temporal SDK, never your code, prompts or forge
  text;

<!-- Telemetry, replacing its last sentence: card 2 (#1598) -->
Rigger makes no network calls except through `gh`, `git` and your agent CLI, and to the Temporal
Service your configuration names.

<!-- Install and usage, a new subsection after "Installing the launchd job": card 2b (#1617) -->
### Installing the Temporal Service job

Skip this where Rigger connects to Temporal Cloud or to a Service you host, which need nothing
installed on your Mac. Where the Service runs on your Mac, a second per-user LaunchAgent keeps it
up. It runs `temporal server start-dev` on `127.0.0.1`, with one Namespace for each repository
Rigger works. It listens on `127.0.0.1`. Rigger treats it as the supervised Service only where
`temporal.address` names `127.0.0.1` itself, so to use it, set `temporal.address` to
`127.0.0.1:7233` and `tls` to `false`. An `address` naming `localhost` may resolve to the same
listener, but Rigger does not treat it as the supervised Service. An `address` naming `[::1]` does
not reach this job.

1. Copy `templates/launchd/com.williacj.rigger.temporal.plist` from the installed package to
   `~/Library/LaunchAgents/`.
2. Replace each placeholder: the `temporal` executable's absolute path, the database file's path
   outside every checkout, and each repository's Namespace.
3. Install it with `launchctl bootout`, then `launchctl bootstrap`, as for `run`'s job.

The Service's Web UI is then at `http://127.0.0.1:8233`.

<!-- Configuration, a new paragraph: card 2 (#1598), its sentence on `doctor` card 2b (#1617), live settings cards 3 (#1599) and 5 (#1602) -->
The `temporal` key says which Temporal Service Rigger connects to, and how:

- `address`, the Service's host and port. It is required.
- `namespace`, your repository's own Namespace. It is required, and has no default.
- `tls`, required: `false` for no TLS, `true` for TLS, or an object of the optional keys `caFile`,
  `certFile`, `keyFile` and `serverName`. Give `certFile` and `keyFile` together or not at all.
  Where `address` names its host by an IP address, TLS also needs `serverName`.
- `apiKeyEnv`, optional: the environment variable holding an API key. Rigger refuses it while `tls`
  is `false`.

A change to any of these takes effect at the next start of `rigger run`. `rigger doctor` reports
whether it reaches the Service and the Namespace, and whether `RiggerStep` is registered. Three
settings are live: `temporal.heartbeat.timeout`, `temporal.heartbeat.interval` and `clock.poll`.
Change one while `rigger run` runs and it takes effect without a restart. A change to any other
setting waits for the next start.

<!-- Install and usage, a new subsection: card 5 (#1602) -->
### Watching and steering

Each card Rigger works shows in the Service's Web UI as a workflow `card-<n>`, with its step in the
`RiggerStep` column. Cancel or terminate a run there to end its claim. Rigger then reads the board
again, and claims the card again only where the board still owes it work, so to keep a card from
being pulled, move or label it on the board. Never reset a run: a reset redoes every write made
after its point.

<!-- Install and usage, a new subsection: card 7 (#1603) -->
### Upgrading Rigger

Run `launchctl bootout` for `run`'s job, install the new package, then `launchctl bootstrap` the
job again. Each start of `run` or `once` replays the open workflows against its own code, and
terminates each one that fails with a reason naming the release. Rigger's next pull then reads
the board again, and claims a card whose run it terminated only where the board still owes that
card work. Run one engine per repository at a time, so that no older one is still polling.
```

`doctor`'s line in the verb list gains "Temporal Service" with card 2b (#1617). The delta cites no decision for the Service's job; `D51` rule 9 records it. A Service is local where the host in `temporal.address` is `127.0.0.1` written as such, and the job listens on `127.0.0.1`. Rigger supervises no Service for any other host. `localhost` may resolve to the job's listener, but Rigger does not treat it as the supervised Service, and `[::1]` does not reach the job.

**Changed from the architect's draft, and why:**

- **Prerequisites** names the three kinds of Service, and asks for the `temporal` CLI only for a Service on the Mac (rulings 1 and 8).
- **"Installing the Temporal Service job"** opens by saying a Cloud or hosted Service installs nothing extra (ruling 8).
- **Configuration** lists the `temporal` key's four connection settings, with the explicit `tls` and its two refusals, and says a connection change waits for the next start (ruling 1). `doctor`'s Temporal report moves here from the job's subsection, because it holds for every kind of Service.
- **Security** gains a bullet. `R-SAFE-11` and `R-SAFE-12` change where Rigger sends data, and that section lists what Rigger does on its own.
