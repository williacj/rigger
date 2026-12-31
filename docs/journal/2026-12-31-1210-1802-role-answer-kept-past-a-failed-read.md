<!-- ABOUTME: Card 1802's journal: a role's note or failed exit sent to the owner though the card's pull requests cannot be read, the tests, the receipts, and what the same search left alone. -->

# #1802 — a role's answer is kept when the pull requests cannot be read

Route: branch `rigger-1802`, the topic rule `rigger-{number}` in `rigger.config.mjs`; kind `change`;
finished by hand after the fifth round. The kind's judges are `reviewer` and `architect`, on `codex`.
This answers the architect's finding on item 13 at `9f2951ad`. No requirement or authored document
changed.

## The fault and the fix

L2's `roleSettled` had read the role's note and held its exit, then read the card's pull requests
before acting on either. Where that read failed, the settle failed and the answer was lost. The next
start ran the maker again, or the judge.

The settle now works out the role's answer first. Where the read fails, a note or a non-zero exit goes
to the owner with its own category and reason, naming the pull request the escalation already carried.
The failed read still fails the settle in two cases:

- **The role exited 0 with no note.** There is no answer to keep, so this is as before.
- **The sink refused the read's record.** Rigger starts no further work then (`R-RECORD-9`).

Both of L3's paths call this one function, `src/scheduling/loop.mjs` and `settleRole` in
`src/scheduling/activities.mjs`, so neither changed.

Budget, from `npm run budget:package`: 15,801 lines against 15,825, two more than at `9f2951ad`. Its
per-file lines put L2 at 2,414 against the 2,415 in `ARCHITECTURE.md`, counting `src/workflow/`
without `gate.mjs`. L3 stays at 3,288. No budget rose.

## The tests

| Test | Defect it catches |
|---|---|
| `test/judge-dispatch.test.mjs`, "for each cause the card goes to the owner where the role writes a note, exits non-zero or fails to start twice" | With the pull requests unreadable, the older loop loses a note or a non-zero exit, or its category or reason, or the next start dispatches before the owner answers. |
| `test/card-run-escalation.test.mjs`, "… while its pull requests cannot be read, and the next start dispatches nothing" | The same on the card workflow's activities. |
| `test/escalation-role.test.mjs`, "a pull-request read that fails fails the settle of a role that exited 0 …" | The fix hides a refused record, or answers a role that gave no answer. |
| `test/escalation-role.test.mjs`, "a role exiting non-zero while its card's pull requests cannot be read …" | The escalation drops the pull request and head it already named. |

The first test failed before the fix in its four unreadable cases, and the second in both of its cases.

Two tests of #2109 changed under `D33` rule 3. They pass at `9f2951ad` and fail at the fix, because the
role in them exits 1 and they expected a failed pull-request read to fail its settle.

- "A2: a routed role's settle whose hold's …" now expects that read to leave the escalation, still
  saying what became of the hold. Its comments cases are unchanged.
- "A2: where a routed role's hold's …", on the worker's log, keeps its comments case. Its pull-request
  case has no failure left to log.

`test/network-boundary.test.mjs` lists two changed source lines again.

## Mutation receipts

By `npm run mutation:receipt` on `src/workflow/transitions.mjs`, each anchor found once. R2 and S2 are
at `21fac974`, the rest at `0bd23f89`; the source is the same at both. Every killed receipt failed by
assertion. Counts and exits are original, mutant, restored. "The guard" is
`(ended === undefined || read.reason.cause?.code === EVENT_REFUSED)`.

| Id | Anchor → replacement | Test | Status | Counts | Exits |
|---|---|---|---|---|---|
| R1 | the guard → `true` | `judge-dispatch`, the first test above | killed | 11, 11, 11 | 0, 1, 0 |
| R2 | the guard → `true` | `card-run-escalation`, the second | killed | 3, 3, 3 | 0, 1, 0 |
| R3 | the guard → `true` | `activities`, the first A2 test | killed | 1, 1, 1 | 0, 1, 0 |
| R4 | the guard → `ended === undefined` | `escalation-role`, the third | killed | 1, 1, 1 | 0, 1, 0 |
| R5 | the guard → `read.reason.cause?.code === EVENT_REFUSED` | `escalation-role`, the third | killed | 1, 1, 1 | 0, 1, 0 |
| R6 | `facts === undefined ? next :` → `facts === undefined ? route :` | `escalation-role`, the fourth | killed | 1, 1, 1 | 0, 1, 0 |
| S1 | `did not start twice` → `never started, twice` | as R1 | survived | 11, 11, 11 | 0, 0, 0 |
| S2 | as S1 | as R2 | survived | 3, 3, 3 | 0, 0, 0 |
| S3 | as S1 | as R3 | survived | 1, 1, 1 | 0, 0, 0 |
| S4 | as S1 | as R4 and R6 | survived | 2, 2, 2 | 0, 0, 0 |

R1, R2 and R3 put the fault back. S1 to S4 reword the reason given for a role that never started,
which none of these tests fixes.

## `proof:diff`

Base `d2efe5bb`. `card-run-escalation` at `21fac974`; the others at `0bd23f89`.

- **`card-run-escalation`:** both added subtests `proves`. The parent has no verdict at the base.
- **`activities`:** the first A2 test `proves`. The second passes at the base, since only a case left it.
- **`escalation-role`:** the third test passes at the base, as it guards what must not change; R4 and R5
  show what it catches. The fourth has no verdict at the base, where the settle throws the failed read;
  R6 shows what it catches.
- **`judge-dispatch`:** no verdict for any test, because the file holds a skipped or todo test. R1 and
  the failure seen before the fix stand in its place.

## The search for the same fault

Class: a settle holds an answer already known, and a later forge read that fails loses it.
`git grep -n "pullRequestsFrom(\|readIssueComments(" -- src`, and each hit in a settle read.

- **`roleSettled`'s pull-request read:** the finding, fixed.
- **`roleSettled`'s comments read, after a non-zero exit:** still loses the exit. `R-ESCALATE-25` sends
  such a card to the owner, but an unread comment may hold the role's note, and no rule says what
  category and reason the owner then gets. #2109's A2 tests and the live R1 case fix today's failure. Left
  alone and reported.
- **`settled`, the maker's own settle:** where a maker wrote a note and the pull requests cannot be read,
  the settle fails too. That is a maker's answer and not a role's, so it is outside this card. Reported.
- **`routed`'s comments read and `facts.mjs`:** neither holds a role's outcome.

## D45's record

`test/card-workflow-host.test.mjs` is unchanged since `f7810b7b`, where its times were taken. The fix
adds no read, write or wait where the reads succeed, and no live case refuses the pull-request read
in a role's settle. The record in the entry of 16:50 stands.
