ABOUTME: Journal for #2239: #1461's same-host conditions S1 to S11, mapped as M1 to M32 to the
requirement rows and tests on `main`, with what is owed where no test holds a row.

# #2239: #1461's same-host conditions on `main`

**Commit read:** `main` at `d2efe5bb628eee7fa6ac90ebea6eb30dd4fc123b`. Every quotation of repository
text below is of that commit. This entry records a mapping and proposes nothing.

**Host:** macOS 27.2.1, arm64, Node v26.15.1.

**Branch and route:** `rigger-2239`, by the topic rule `rigger-{number}`. The card's one label is
`type:change`, so the maker is `engineer` on `claude`, and the judges are `reviewer` and `architect`,
both on `codex` (`rigger.config.mjs`, `kinds.change`).

## Result

| Disposition | Rows | Count |
|---|---|---|
| held | none | 0 |
| cross-host | M12 | 1 |
| does not arise | M8, M18, M19, M22, M23 | 5 |
| gap | M1 to M7, M9 to M11, M13 to M17, M20, M21, M24 to M32 | 26 |

Section 5a of [1456#8267357423](https://github.com/williacj/rigger/issues/1456#issuecomment-8267357423):

| #1461 row | Rows here | Verdict | Why |
|---|---|---|---|
| S1 | M1 to M6 | **refuted** | every row is a gap |
| S2 | M7, M8 | **refuted** | M7 is a gap |
| S3 | M9 | **refuted** | gap |
| S4 | M10, M11 | **refuted** | both gaps |
| S5 | M12 | **confirmed** | cross-host |
| S6 | M13 | **refuted** | gap |
| S7 | M14, M15 | **refuted** | both gaps |
| S8 | M16 to M21 | **refuted** | M16, M17, M20 and M21 are gaps |
| S9 | M22, M23 | **refuted** | neither is held: both do not arise, and the card confirms S9 only where every row is held |
| S10 | M24 to M31 | **refuted** | every row is a gap |
| S11 | M32 | **refuted** | gap |

No row is held, so this entry has no held-row quotations or call chains.

## How a test was counted

`src/cli/once.mjs` hands `loop()` no claims dependency, so `rigger run` takes v0's path on this commit
(`ARCHITECTURE.md`, "Running on Temporal": "Until #1603's switch-over, the v0 engine the rest of this
document describes still runs."). A test counts only for the path "The path it maps against" names.

Two searches bound what the tests on that path cover:

- `grep -rlE "claims-double|scheduling/claims\.mjs" test/*.test.mjs` hits `test/claims.test.mjs`,
  `test/card-workflow-host.test.mjs` and `test/layer-boundaries.test.mjs`. The third is the import
  boundary test and drives no engine.
- `grep -nE "SIGN_STOPPED|signFailure|sign\.stopped|killRecordedGroups" test/claims.test.mjs test/card-workflow-host.test.mjs test/dispatch-activities.test.mjs test/dispatch-activities-host.test.mjs test/activities.test.mjs test/activities-host.test.mjs test/merge-activity.test.mjs`
  hits nothing.

So, by those searches, no test on the Temporal path drives a sign's refusal or the reap at a start.
The tests that do drive them call L1 directly or run v0's loop. `loop.mjs` reaches L1's `dispatch`
and the start's kill on v0's path too, and those tests hand it no claims dependency.

## The 32 rows

| Id | #1461 row | Disposition |
|---|---|---|
| M1 | S1 | gap |
| M2 | S1 | gap |
| M3 | S1 | gap |
| M4 | S1 | gap |
| M5 | S1 | gap |
| M6 | S1 | gap |
| M7 | S2 | gap |
| M8 | S2 | does not arise |
| M9 | S3 | gap |
| M10 | S4 | gap |
| M11 | S4 | gap |
| M12 | S5 | cross-host |
| M13 | S6 | gap |
| M14 | S7 | gap |
| M15 | S7 | gap |
| M16 | S8 | gap |
| M17 | S8 | gap |
| M18 | S8 | does not arise |
| M19 | S8 | does not arise |
| M20 | S8 | gap |
| M21 | S8 | gap |
| M22 | S9 | does not arise |
| M23 | S9 | does not arise |
| M24 | S10 | gap |
| M25 | S10 | gap |
| M26 | S10 | gap |
| M27 | S10 | gap |
| M28 | S10 | gap |
| M29 | S10 | gap |
| M30 | S10 | gap |
| M31 | S10 | gap |
| M32 | S11 | gap |

What stands behind each disposition follows, by #1461 row.

### S1: M1 to M6

Each is mapped apart: no text read on `main` makes a host case and its supervisor case one.

| Id | Requirement rows that require O1 | Owed |
|---|---|---|
| M1 | `R-STATE-51`, `R-STATE-57` | a test declaring `R-STATE-51`: the host sleeps during attempt 1's dispatch past its heartbeat timeout, attempt 2 is dispatched, attempt 1's worker resumes; attempt 2 starts only once attempt 1's tree is shown gone |
| M2 | `R-STATE-51`, `R-STATE-57` | a test declaring `R-STATE-51`: as M1, attempt 1's worker process sleeping |
| M3 | `R-STATE-51`, `R-STATE-57` | a test declaring `R-STATE-51`: as M1, the host stalling |
| M4 | `R-STATE-51`, `R-STATE-57` | a test declaring `R-STATE-51`: attempt 1's worker stopped (`SIGSTOP`), attempt 2 dispatched, attempt 1's worker continued |
| M5 | `R-STATE-51`, `R-STATE-57` | a test declaring `R-STATE-51`: the host's path to the Service cut, attempt 2 dispatched while attempt 1's tree may be alive |
| M6 | `R-STATE-51`, `R-STATE-57` | a test declaring `R-STATE-51`: as M5, attempt 1's worker alone cut off |

The two nearest tests are in `test/dispatch-activities-host.test.mjs`, and neither drives these cases:

- "a card's second attempt starts no process until the first attempt's process in its group, the one
  outside it working in its directory, and the one descended from it outside both, have all ended"
  declares `R-STATE-51`. Its first attempt's worker is killed with `SIGKILL`, so no earlier supervisor
  sleeps, stalls, is cut off or resumes.
- "E7, E8 and a killed worker: the Service ends the dispatch by its heartbeat timeout no later than
  that timeout, the interval and 60 seconds after its last contact, and the worker that comes back
  leaves no process of its groups within its bound" cuts off (E7) and stops (E8) a worker and resumes
  it, but schedules no second attempt, and declares no requirement.

### S2: M7 and M8

**M7: gap.** `R-STATE-57`'s table has "a record removed by anyone but Rigger | out: Rigger cannot
tell it from no record". That row scopes the case out and does not make it unreachable. Owed: a
requirement, since no row on `main` requires O1 where the record was cleared while its tree is alive.

**M8: does not arise.** The step made unreachable is "a lock the earlier supervisor holds on the host
is released or cleared": the supervisor holds no lock on the host for a card's attempt.

- `D41` rule 7: "A claim is the start of a workflow on the Service, and Rigger keeps no other way to
  claim."
- Source, `src/scheduling/claims.mjs:45`: `start: async (card, target = {}) => { await runStarted(client, { workflowId: workflowOf(card), workflowType: 'card', taskQueue: 'rigger', input: { card, limits: ALL_LIMITS, ...target } }); },`
- One lock on the host is near this case and is not it. `git worktree add` holds a lock while it makes
  a worktree. `src/substrate/worktrees.mjs:608-610`: "This is the only place Rigger removes a lock, /
  and it does so only once the add that took it cannot be at work, since an add outlives the /
  engine that started it, and a lock removed under it costs the workspace."

That the supervisor takes no other lock is a reading of `src/`, not a sentence any document states.

### S3: M9

**M9: gap.** `R-STATE-51` ends groups an earlier attempt already has: "Before Rigger starts an attempt
at a card, it ends every process in a process group it created for an earlier attempt at that card."
`R-WORK-2` reaches only mutation: "At most one actor mutates a card's board state or its workspace at
any moment." Owed: a requirement that an earlier attempt starts no process for the card once a later
attempt has made its check, since no row on `main` requires that.

### S4: M10 and M11

**M10: gap.** Owed: a requirement that an attempt's check ends no process of a later attempt's tree,
since no row on `main` requires it, and a test claiming it. The source appears to do the opposite (see
"Read, not run").

**M11: gap.** `R-WORK-2`, quoted under M9, does not reach a process that mutates neither. Owed: a
requirement that an earlier attempt starts no process for the card while a later attempt's tree is
alive, and a test claiming it.

### S5: M12

**M12: cross-host.** The step on a second host is "attempt 2 on another host". `R-STATE-57`'s table
has "a dispatch on another host | out: `D11` keeps one engine per repository, and `D13` makes macOS
v0's only host".

### S6 and S7: M13 to M15

No text on `main` holds a host to one worker or one engine in a way that makes the step unreachable.

- `R-WORK-4` says "One engine at a time has sole control of a repository's board and its workspaces.
  Two engines never work one repository." Its row is made true by "the consumer's configuration" and
  checked by "nothing yet". It binds the consumer and prevents no start.
- `D41` rule 5: "`run` and `once` do not refuse to start while another identity polls the repository's
  task queues. `R-WORK-4` stays made true by the consumer's configuration, as in v0."
- `ARCHITECTURE.md`, "The workers": "`rigger run` and `rigger once` each start the first two workers
  in their own process". So a second start on the host is a second set of workers.
- `ARCHITECTURE.md`, "At a start", step 3: "For each entry not marked `settled`, L0 acts as above,
  whether or not it holds a sign: it kills the confirmed group". A running dispatch's entry is not
  marked `settled`.

So a `rigger once` started beside a `rigger run` of the same repository reaches the step in each row.
That is read from the text above and not run.

| Id | Owed |
|---|---|
| M13 | a requirement that a start ends no process of a dispatch another live engine or worker is running, since no row on `main` requires it, and a test claiming it |
| M14 | a test declaring `R-STATE-51`: a reap killed partway over a recorded unit while a later attempt checks it; the later attempt starts only once the tree is shown gone |
| M15 | the requirement M13 names, and a test claiming it with a reap acting beside a later attempt's check |

A judge who reads `R-WORK-4` as holding a host to one engine would mark these three "does not arise".
This entry does not, because the row states what the consumer must configure and nothing refuses a
second start.

### S8: M16 to M21

| Id | Requirement text | Owed |
|---|---|---|
| M16 | `R-STATE-29`'s table: "out: the next start ends nothing at that pid, and records the process as not ended" | a test declaring `R-STATE-29` over the Dispatch activities: a recorded pid now holding another process is not ended by a later attempt's check |
| M17 | `R-STATE-57`'s table: "a later read lists no process at its pid, or one that is not the one Rigger recorded" is "out: shown gone, so no sign" | a test declaring `R-STATE-38` over the Dispatch activities: that reused pid keeps no later dispatch from starting |
| M20 | none covers a group known not to be the recorded one: `R-STATE-11` speaks of a start that "cannot tell" | a requirement that a unit whose identity does not match is not ended, deciding the leaderless case, and a test claiming it |
| M21 | `R-STATE-57`'s table: "a group recorded in place of the processes Rigger could not read, whose id a later read shows is now another group's" is "out: no longer the one recorded, so no sign" | a test declaring `R-STATE-58` over the Dispatch activities: a reused group id keeps no later dispatch from starting |

The tests on `main` that drive reuse call L1 directly, so they do not count on this path. They are in
`test/kill-recorded.test.mjs`: "given a recorded group id whose live leader's start time differs from
the entry's, the call leaves every process of that group alive", "S4-S6: a later start works after an
exited or reused unended pid, including a prior recorded.unended" and "C1: a later start goes ahead
past a dispatch read sign whose tracked pid now holds another process, leaving that process alive".

**M18 and M19: does not arise.** The step made unreachable is "a lock holder's pid is then reused":
Rigger records no lock holder.

- `D41` rule 7, and `src/scheduling/claims.mjs:45`, both quoted under M8.
- `src/execution/groups.mjs:58-63`, the comment on what an entry of L1's record holds: "Whether
  `entry` names a group a dispatch can hold, the start of its leader, the dispatch's / directory by an
  absolute path where it has one, with its device and inode as decimal strings / where it has them,
  its scratch directory as `scratch`, an absolute `path` with its device and / inode likewise, where it
  has one, its tracked processes as `tracked` where it has any, the / attempt at its card it was made
  for as `attemptId`, a string, where its caller named one, and a / dispatch the record can hold." No
  lock holder is among them.

### S9: M22 and M23

**M22: does not arise.** The step made unreachable is "its last handle closing": nothing on `main`
ties a tree's life to a handle its supervisor holds.

- `D13` rule 1: "v0 runs the engine on macOS, and writes no Windows-specific code before the WSL2 spike
  reports."
- Source, `src/substrate/process.mjs:2033`: `const child = spawned(command, () => host.spawn(command, args, { cwd, env, detached: true, stdio: [stdin, 'pipe', 'pipe'] }), cwd, host);`

**M23: does not arise.** The step made unreachable is "a start gate's process exiting": there is no
start gate, and L0 spawns the command itself, at `process.mjs:2033` above.

- `src/execution/run.mjs:211-212`: "The window is left open, not closed by holding the spawn until the
  write (the owner, / round 4, and the architect's ruling 3, §6, on #332)."

### S10: M24 to M31

A settle and a reap write leftovers to one record, so one test per row would count for both:

- the settle, `src/execution/run.mjs:291`: `settleGroup(directory, recorded, joinedSigns(containmentSigns, stopEnding.kept));`
- the reap, `src/execution/run.mjs:748`: `writeGroups(directory, kept);`

| Id | Requirement rows | Owed |
|---|---|---|
| M24 | `R-STATE-57`, `R-STATE-31` | a test declaring `R-STATE-57`: a process recorded as not ended keeps the next attempt's dispatch from starting over the Dispatch activities, with no restart |
| M25 | `R-STATE-35` | a test declaring `R-STATE-35`: the same after a restart, through `loop()` with the claims dependency |
| M26 | `R-STATE-57`, `R-STATE-58` | a test declaring `R-STATE-58`: a failed read recorded in a process's place keeps the next attempt's dispatch from starting, with no restart |
| M27 | `R-STATE-35`, `R-STATE-58` | a test declaring `R-STATE-58`: the same after a restart, through `loop()` with the claims dependency |
| M28 | `R-STATE-11` | a test declaring `R-STATE-11`: after a reap declines a group, no claim's dispatch starts in that process, a claim's run already open on the Service included |
| M29 | `R-STATE-11` | a test declaring `R-STATE-11`: after a restart, through `loop()` with the claims dependency, a group still unconfirmed starts no work |
| M30 | `R-STATE-34`, `R-STATE-57` | a test declaring `R-STATE-34`: a refused record write, and a refused event for an unended process, keep the next dispatch from starting over the Dispatch activities |
| M31 | `R-STATE-34`, `R-STATE-57` | a test declaring `R-STATE-34`: after a restart, through `loop()` with the claims dependency, an unfinished write the start can read is a sign |

**M28 is not marked "does not arise".** `loop.mjs` says of the start's kill that "a kill that failed /
stops the start, and nothing on this handle then records or reads." That stops the loop's claims. No
composition on `main` runs the reap ahead of the workers' polling, and L1's refusal at a dispatch reads
signs, which an unconfirmed group is not.

**The signs, for M28 to M31.**

- **M28 and M29:** no row on `main` names a sign for a declined unit. `R-STATE-57`'s table says of "a
  recorded group Rigger cannot confirm is the one it recorded": "out of `R-STATE-57`: `R-STATE-11`
  governs alone, and has the start start no work". `R-STATE-11` names the group and calls it no sign.
- **M30:** two rows name a sign. `R-STATE-34`: "— a write of that record that failed or did not
  complete, and left it without a process the write would have named, until Rigger shows that process
  gone." `R-STATE-57`'s table, for "a process of a dispatch that Rigger could not end, where the sink
  refused the event recording it": "in: a sign, as any process Rigger could not end".
- **M31:** `R-STATE-57`'s table: "at a start, a write of the record that did not complete, where Rigger
  can read what that write would have named" is "in: a sign, until each process it named and the record
  does not is shown gone". Where it cannot read that, it is "in: a record Rigger cannot read". It
  scopes out "a write of the record that failed outright, after which Rigger was killed outright".

On v0's path, `test/sign-refusal.test.mjs` drives the settle's side: "S1: an unended dispatch process
stays named and prevents the next dispatch command", "S3: a later start retries an unended process and
refuses work while it remains" and "S14a: take refuses an omitted live process and waits for the
running dispatch, naming the failed write". `test/restart-kill.test.mjs` drives the declined group
through `rigger once`: "given a recorded group whose start-time read never answers, rigger once exits
non-zero naming that entry, and the forge stand-in receives no call" and "given a recorded group whose
start-time read never answered on one start and answers on the next, confirming the group is the one
recorded, the next rigger once ends every process in it".

### S11: M32

**M32: gap.** The residual is named. `R-STATE-57`'s table has "a process no read showed, where no read
failed; an immediate double fork's grandchild is the known case" as "out: a known escape, which
`### R-STATE-29 — A dispatch's descendants` names". No test on the Temporal path starts a later attempt
with such a process alive. Owed: a test declaring `R-STATE-57` over the Dispatch activities: an
immediate double fork's grandchild is left alive, and the later attempt starts.

## Read, not run

These came out of the reading. None was reproduced, and none is changed by this card.

1. **A check ends any other attempt's groups, later ones included.** `src/execution/run.mjs:790`
   chooses `entry.card === card && entry.attemptId !== attemptId`, which orders no attempts. In
   `roleRun`, `await earlierEnded(held, { id }, through);` (`activities.mjs:1372`) comes before
   `await unstopped(stopping, ...)` (`activities.mjs:1373`). An earlier attempt's activity that reached
   that call after a later attempt recorded its group would end it. This bears on M10.
2. **The leaderless rule ends a reused group.** Where the recorded leader is dead and every live member
   started no earlier than it, the group is taken as the recorded one. The test "the wrong kill the
   leaderless rule admits: given a fabricated entry naming a leaderless group the test started outside
   Rigger, whose members started after the entry's start, the call kills those members"
   (`test/kill-recorded.test.mjs`) asserts that kill. After a reboot, this bears on M20.
3. **A second engine's reap would end the first's running dispatch** (M13 to M15).

## The tests named, as run

Each file was run at the commit above on the host above. The lines are the `spec` reporter's.

| Tier and command | File result |
|---|---|
| `npm run test:host -- test/dispatch-activities-host.test.mjs` | 17 tests, 17 pass, 0 fail |
| `npm test -- test/sign-refusal.test.mjs` | 175 tests, 175 pass, 0 fail |
| `npm run test:host -- test/kill-recorded.test.mjs` | 80 tests, 80 pass, 0 fail |
| `npm run test:host -- test/restart-kill.test.mjs` | 23 tests, 23 pass, 0 fail |

`npm run test:host -- test/dispatch-activities-host.test.mjs`:

```
✔ E7, E8 and a killed worker: the Service ends the dispatch by its heartbeat timeout no later than that timeout, the interval and 60 seconds after its last contact, and the worker that comes back leaves no process of its groups within its bound (23342.104209ms)
✔ a card's second attempt starts no process until the first attempt's process in its group, the one outside it working in its directory, and the one descended from it outside both, have all ended (14852.575291ms)
```

`npm test -- test/sign-refusal.test.mjs`:

```
✔ S1: an unended dispatch process stays named and prevents the next dispatch command (2.060333ms)
✔ S3: a later start retries an unended process and refuses work while it remains (2.7805ms)
✔ S14a: take refuses an omitted live process and waits for the running dispatch, naming the failed write (64.925583ms)
```

`npm run test:host -- test/kill-recorded.test.mjs`:

```
✔ given a recorded group id whose live leader's start time differs from the entry's, the call leaves every process of that group alive (137.0725ms)
✔ the wrong kill the leaderless rule admits: given a fabricated entry naming a leaderless group the test started outside Rigger, whose members started after the entry's start, the call kills those members (108.431125ms)
✔ S4-S6: a later start works after an exited or reused unended pid, including a prior recorded.unended (445.128667ms)
✔ C1: a later start goes ahead past a dispatch read sign whose tracked pid now holds another process, leaving that process alive (169.983292ms)
```

`npm run test:host -- test/restart-kill.test.mjs`:

```
✔ given a recorded group whose start-time read never answers, rigger once exits non-zero naming that entry, and the forge stand-in receives no call (897.725ms)
✔ given a recorded group whose start-time read never answered on one start and answers on the next, confirming the group is the one recorded, the next rigger once ends every process in it (1920.615583ms)
```
