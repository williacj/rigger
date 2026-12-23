ABOUTME: Records card 1815: a pull holds back a Ready card while a "blocked by" issue holds it, the
live reads behind it, and the runs and receipts that show it.

# A blocked Ready card is never pulled

L0's read side reads one card's "blocked by" relationship, every page, and answers each blocker's
number, repository, state, close reason and close time (`readBlockers` in
`src/substrate/forge/read.mjs`, P1). Only a pull's facts call reads it, for each card in Ready,
and a failed read becomes that card's fact, `blockersUnread`, never a failure of the call
(`factsCall`'s `readsBlockers` in `src/workflow/facts.mjs`, P2). `once`, `run` and `plan` make
pulls' facts calls; the Temporal activities and every claim's own facts do not (P4).

`nextAction` wraps its answer in `gated`: a Ready card whose pull facts hold a blocker that is open,
or closed for any reason but completed, or whose blockers read failed, is answered
`{ action: 'blocked' }`, carrying `blockedBy` or `blockersUnread`, unless another row of
`R-SCHED-145` governs. An ignore, and an answer carrying the escalated status, stand alone. A
card whose read failed is never claimed or escalated at that pull, whatever else applies. For a
blocked card, a refusal or an escalation stands and carries the blockers beside it, naming every
reason that reaches the card ("Round 2"). A claim asks with its pull's facts, in which
no blocker held the card, so a claim is never answered `blocked`. The two new reason codes are
`BLOCKED_CODES`, kept out of `CODES`, since the Service never stores one. `pullOrder` passes over a
blocked answer, so the next card is pulled (P3), and answers `blocked` beside `refusals`. `plan`
prints one `blocked` line per card in every admission state, and for a card whose line of work the
forge holds, a refusal line naming it too. `src/scheduling/loop.mjs` is unchanged (P5).

## Live reads

Run read-only at the head, through `readBlockers` and `nextAction` over each issue as a Ready card
no other row reaches (`1815-engineer-live.mjs`, not committed), on 2026-12-22. Every state matches
the card's measurement table, so each proves the cell that table names.

    #1759
      raw (gh exit 0): {"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"MQ"},"nodes":[{"number":1766,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-12-17T14:49:42Z","repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}
      parsed: [{"number":1766,"repository":"williacj/rigger","state":"closed","reason":"COMPLETED","closedAt":"2026-12-17T14:49:42Z"}]
      pull outcome: dispatch
    #1802
      raw (gh exit 0): {"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"MQ"},"nodes":[{"number":1799,"state":"OPEN","stateReason":null,"closedAt":null,"repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}
      parsed: [{"number":1799,"repository":"williacj/rigger","state":"open","reason":null,"closedAt":null}]
      pull outcome: blocked (held by #1799)
    #22
      raw (gh exit 0): {"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"MQ"},"nodes":[{"number":21,"state":"CLOSED","stateReason":"NOT_PLANNED","closedAt":"2026-12-01T15:33:20Z","repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}
      parsed: [{"number":21,"repository":"williacj/rigger","state":"closed","reason":"NOT_PLANNED","closedAt":"2026-12-01T15:33:20Z"}]
      pull outcome: blocked (held by #21)
    #1533
      raw (gh exit 0): {"data":{"repository":{"issue":{"blockedBy":{"pageInfo":{"hasNextPage":false,"endCursor":"Mw"},"nodes":[{"number":1540,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-11-30T22:36:14Z","repository":{"nameWithOwner":"williacj/rigger"}},{"number":1539,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-11-30T22:25:16Z","repository":{"nameWithOwner":"williacj/rigger"}},{"number":1532,"state":"CLOSED","stateReason":"COMPLETED","closedAt":"2026-11-30T03:59:27Z","repository":{"nameWithOwner":"williacj/rigger"}}]}}}}}
      parsed: [{"number":1540,"repository":"williacj/rigger","state":"closed","reason":"COMPLETED","closedAt":"2026-11-30T22:36:14Z"},{"number":1539,"repository":"williacj/rigger","state":"closed","reason":"COMPLETED","closedAt":"2026-11-30T22:25:16Z"},{"number":1532,"repository":"williacj/rigger","state":"closed","reason":"COMPLETED","closedAt":"2026-11-30T03:59:27Z"}]
      pull outcome: dispatch

The live contract case, `RIGGER_LIVE_GH_DIR=<gh's directory> node --test --test-name-pattern="blockers" test/gh-contract-host.test.mjs`, exit 0:

    ✔ gh contract against real gh: an issue's blockers, a page and the page after it (894.244834ms)
    ℹ tests 1
    ℹ pass 1
    ℹ fail 0
    ℹ cancelled 0

## Red, then green

`npm run proof:diff` for each file holding a new test, at `22575b15` against the merge base
`ec127e0d`; every new test passes at the head, and its outcome at the base:

- `blocked-cards` at `22575b15` against base `ec127e0d`: {"proves":11,"passes at the base: proves nothing new":3}
  - a Ready card is held only by an issue recorded as "blocked by" on it, never by the same open issue recorded as its sub-issue, parent, body prose, label or an issue it blocks: base fail, head pass
  - a Ready card with one blocker is pulled only where that blocker closed as completed, whatever other close reason or reopening the forge shows: base fail, head pass
  - a Ready card whose blocker closed as not planned, reopened, then closed as completed is held at the first two reads and pulled at the third: base fail, head pass
  - a Ready card whose only blocker is in another repository is held while it is open and pulled once it closed as completed: base fail, head pass
  - a Ready card whose relationship is removed while its blocker is still open is pulled at the next pull: base fail, head pass
  - a card with several blockers is pulled only where every one, on every page, closed as completed: base fail, head pass
  - two Ready cards each recorded as blocking the other, and a Ready card recorded as blocking itself, are none of them pulled: base fail, head pass
  - with one slot free, a pull passes over a blocked card ranked above it and claims the card no blocker holds: base fail, head pass
  - where one Ready card's blockers read is refused, fails, times out or is refused for its shape, that card is not pulled and another Ready card no blocker holds is: base fail, head pass
  - a failed blockers read records no escalation and leaves admission as it was: base pass, head pass
  - after a failed blockers read, the next pull whose read answers decides the card from its blockers: base fail, head pass
  - across three pulls a blocked Ready card gets no escalation, label, comment or column change: base fail, head pass
  - a claim runs on to its merge where a blocker is added after the claim, before the card's first move and after it: base pass, head pass
  - a card outside Ready that no claim holds, with a blocker holding it, is answered as any card in its column: base pass, head pass
- `blocked-clock` at `22575b15` against base `ec127e0d`: {"proves":4,"passes at the base: proves nothing new":1}
  - a clock-held run pulls a card no later than the bound after its last blocker closed as completed, at the close time the forge shows: base fail, head pass
  - a clock-held run pulls a card no later than the bound after the first read that finds its last blocker's relationship gone: base fail, head pass
  - where a poll's read of a released card's blockers fails, the bound runs from the next poll whose reads succeed: base fail, head pass
  - a released card whose start under R-SCHED-29 falls after its release is pulled within the bound of that start: base pass, head pass
  - each out-of-scope row of R-SCHED-147's table leaves a released card unpulled within the bound: base fail, head pass
- `blocked-plan` at `22575b15` against base `ec127e0d`: {"proves":6,"no verdict at the base":1}
  - plan names each blocker holding a Ready card as #n in the card's repository or owner/repo#n in another, and a closed one's close reason in plain words: base fail, head pass
  - plan names a Ready card whose blockers read is refused, fails, times out or is refused for its shape, and says they could not be read: base fail, head pass
  - plan reports as blocked each of two Ready cards blocking each other and a Ready card blocking itself: base fail, head pass
  - plan reports a blocked Ready card no other row reaches as blocked, naming its blocker, and never as refused: base fail, head pass
  - plan reports each blocked card another row of R-SCHED-145 also reaches as that row and its ordered steps state: base fail, head pass
  - plan reports a blocked card as blocked in every state of admission, and a hand-labelled one as refused and blocked beside a closed admission: base fail, head pass
  - the pull acts on each blocked card another row of R-SCHED-145 also reaches as the governing row or rows state: base no verdict (testCodeFailure: TypeError : Cannot read properties of undefined (reading 'map')), head pass
- `forge-blockers` at `22575b15` against base `ec127e0d`: {"no verdict at the base":4}
  - the blockers read answers each issue the "blocked by" relationship names, with its repository, state, close reason and close time, as gh answered them: base no verdict (testCodeFailure: TypeError : reads.readBlockers is not a function), head pass
  - the blockers read follows every page gh answers, asking each after the cursor the last one gave: base no verdict (testCodeFailure: TypeError : repositoryReads(...).readBlockers is not a function), head pass
  - each failure of the blockers read rejects naming the card whose blockers it read: base no verdict (testCodeFailure: TypeError : repositoryReads(...).readBlockers is not a function), head pass
  - the blockers read refuses each node shape a blocker cannot have: base no verdict (testCodeFailure: TypeError : repositoryReads(...).readBlockers is not a function), head pass
- `once` at `22575b15` against base `ec127e0d`: {"passes at the base: proves nothing new":152,"proves":2}
  - rigger once over a Ready column holding only blocked cards exits 0, claims nothing and records the drain once, as over an empty board: base fail, head pass
  - rigger run over a Ready column holding only blocked cards exits 0, claims nothing and records the drain once, as over an empty board: base fail, head pass

Four tests pass at the base as well as the head. Each guards a behaviour the gate must not break,
and each has a killed receipt below: the failed read recording no escalation (K17), a claim running
on past a later blocker and a card outside Ready answered as its column says (K5), and a released
card pulled within the bound of entering Ready (K18).

## Mutation receipts

`npm run mutation:receipt`, each through the suite slot. A killed receipt shows the tests it names
discriminate the mutation; a survived receipt replaces a fact no requirement or title fixes, and
every new test in its file read it and still passed.

- K2: only an open blocker holds. K3: the gate removed. K4: a failed read counts as no blocker.
  K5: the gate applies outside Ready. K6: a claim's own decide gated. K10: a refusal answered
  blocked alone. K11: the escalated status no longer exempt. K12: no close reason printed. K13: the
  read asks `trackedInIssues`. K14: the read keeps the first page. K15: the failure names no
  blockers read. K16: a close reason of another type accepted. K17: a failed read escalates.
  K18: a blocker closed as completed still holds.
- S1: the blocked reason's words changed (no test reads them). S2: the parsed blocker's fields
  built in another order (nothing fixes their order).

- `k10-plan` at `22575b15`: killed; unmutated 7 ran, mutant exit 1 with 7 ran and 3 failing, restored 7 ran.
  - plan reports each blocked card another row of R-SCHED-145 also reaches as that row and its ordered steps state
  - plan reports a blocked card as blocked in every state of admission, and a hand-labelled one as refused and blocked beside a closed admission
  - the pull acts on each blocked card another row of R-SCHED-145 also reaches as the governing row or rows state
- `k11-plan` at `22575b15`: survived; unmutated 7 ran, mutant exit 0 with 7 ran and 0 failing, restored 7 ran.
- `k12-plan` at `22575b15`: killed; unmutated 7 ran, mutant exit 1 with 7 ran and 1 failing, restored 7 ran.
  - plan names each blocker holding a Ready card as #n in the card's repository or owner/repo#n in another, and a closed one's close reason in plain words
- `k13-blockers` at `22575b15`: killed; unmutated 4 ran, mutant exit 1 with 4 ran and 1 failing, restored 4 ran.
  - the blockers read answers each issue the "blocked by" relationship names, with its repository, state, close reason and close time, as gh answered them
- `k14-blockers` at `22575b15`: killed; unmutated 4 ran, mutant exit 1 with 4 ran and 1 failing, restored 4 ran.
  - the blockers read follows every page gh answers, asking each after the cursor the last one gave
- `k15-blockers` at `22575b15`: killed; unmutated 4 ran, mutant exit 1 with 4 ran and 1 failing, restored 4 ran.
  - each failure of the blockers read rejects naming the card whose blockers it read
- `k16-blockers` at `22575b15`: killed; unmutated 4 ran, mutant exit 1 with 4 ran and 1 failing, restored 4 ran.
  - the blockers read refuses each node shape a blocker cannot have
- `k17-cards` at `22575b15`: killed; unmutated 14 ran, mutant exit 1 with 14 ran and 3 failing, restored 14 ran.
  - where one Ready card's blockers read is refused, fails, times out or is refused for its shape, that card is not pulled and another Ready card no blocker holds is
  - a failed blockers read records no escalation and leaves admission as it was
  - after a failed blockers read, the next pull whose read answers decides the card from its blockers
- `k18-cards` at `e4658679`: killed; unmutated 14 ran, mutant exit 1 with 14 ran and 5 failing, restored 14 ran.
  - a Ready card with one blocker is pulled only where that blocker closed as completed, whatever other close reason or reopening the forge shows
  - a Ready card whose blocker closed as not planned, reopened, then closed as completed is held at the first two reads and pulled at the third
  - a Ready card whose only blocker is in another repository is held while it is open and pulled once it closed as completed
  - a card with several blockers is pulled only where every one, on every page, closed as completed
  - after a failed blockers read, the next pull whose read answers decides the card from its blockers
- `k18-clock` at `e4658679`: killed; unmutated 5 ran, mutant exit 1 with 5 ran and 3 failing, restored 5 ran.
  - a clock-held run pulls a card no later than the bound after its last blocker closed as completed, at the close time the forge shows
  - where a poll's read of a released card's blockers fails, the bound runs from the next poll whose reads succeed
  - a released card whose start under R-SCHED-29 falls after its release is pulled within the bound of that start
- `k2-cards` at `e0929868`: killed; unmutated 14 ran, mutant exit 1 with 14 ran and 2 failing, restored 14 ran.
  - a Ready card with one blocker is pulled only where that blocker closed as completed, whatever other close reason or reopening the forge shows
  - a Ready card whose blocker closed as not planned, reopened, then closed as completed is held at the first two reads and pulled at the third
- `k2-plan` at `e0929868`: killed; unmutated 7 ran, mutant exit 1 with 7 ran and 1 failing, restored 7 ran.
  - plan names each blocker holding a Ready card as #n in the card's repository or owner/repo#n in another, and a closed one's close reason in plain words
- `k3-cards` at `e0929868`: killed; unmutated 14 ran, mutant exit 1 with 14 ran and 11 failing, restored 14 ran.
  - a Ready card is held only by an issue recorded as "blocked by" on it, never by the same open issue recorded as its sub-issue, parent, body prose, label or an issue it blocks
  - a Ready card with one blocker is pulled only where that blocker closed as completed, whatever other close reason or reopening the forge shows
  - a Ready card whose blocker closed as not planned, reopened, then closed as completed is held at the first two reads and pulled at the third
  - a Ready card whose only blocker is in another repository is held while it is open and pulled once it closed as completed
  - a Ready card whose relationship is removed while its blocker is still open is pulled at the next pull
  - a card with several blockers is pulled only where every one, on every page, closed as completed
  - two Ready cards each recorded as blocking the other, and a Ready card recorded as blocking itself, are none of them pulled
  - with one slot free, a pull passes over a blocked card ranked above it and claims the card no blocker holds
  - where one Ready card's blockers read is refused, fails, times out or is refused for its shape, that card is not pulled and another Ready card no blocker holds is
  - after a failed blockers read, the next pull whose read answers decides the card from its blockers
  - across three pulls a blocked Ready card gets no escalation, label, comment or column change
- `k3-clock` at `e0929868`: no verdict; unmutated 5 ran, mutant exit 137 with 0 ran and 0 failing, restored 5 ran.
- `k3-once` at `e0929868`: killed; unmutated 2 ran, mutant exit 1 with 2 ran and 2 failing, restored 2 ran.
  - rigger once over a Ready column holding only blocked cards exits 0, claims nothing and records the drain once, as over an empty board
  - rigger run over a Ready column holding only blocked cards exits 0, claims nothing and records the drain once, as over an empty board
- `k3-plan` at `e0929868`: killed; unmutated 7 ran, mutant exit 1 with 7 ran and 7 failing, restored 7 ran.
  - plan names each blocker holding a Ready card as #n in the card's repository or owner/repo#n in another, and a closed one's close reason in plain words
  - plan names a Ready card whose blockers read is refused, fails, times out or is refused for its shape, and says they could not be read
  - plan reports as blocked each of two Ready cards blocking each other and a Ready card blocking itself
  - plan reports a blocked Ready card no other row reaches as blocked, naming its blocker, and never as refused
  - plan reports each blocked card another row of R-SCHED-145 also reaches as that row and its ordered steps state
  - plan reports a blocked card as blocked in every state of admission, and a hand-labelled one as refused and blocked beside a closed admission
  - the pull acts on each blocked card another row of R-SCHED-145 also reaches as the governing row or rows state
- `k3b-clock` at `e4658679`: killed; unmutated 5 ran, mutant exit 1 with 5 ran and 4 failing, restored 5 ran.
  - a clock-held run pulls a card no later than the bound after its last blocker closed as completed, at the close time the forge shows
  - a clock-held run pulls a card no later than the bound after the first read that finds its last blocker's relationship gone
  - where a poll's read of a released card's blockers fails, the bound runs from the next poll whose reads succeed
  - each out-of-scope row of R-SCHED-147's table leaves a released card unpulled within the bound
- `k4-cards` at `e0929868`: killed; unmutated 14 ran, mutant exit 1 with 14 ran and 2 failing, restored 14 ran.
  - where one Ready card's blockers read is refused, fails, times out or is refused for its shape, that card is not pulled and another Ready card no blocker holds is
  - after a failed blockers read, the next pull whose read answers decides the card from its blockers
- `k4-clock` at `22575b15`: killed; unmutated 5 ran, mutant exit 1 with 5 ran and 1 failing, restored 5 ran.
  - where a poll's read of a released card's blockers fails, the bound runs from the next poll whose reads succeed
- `k4-plan` at `22575b15`: killed; unmutated 7 ran, mutant exit 1 with 7 ran and 1 failing, restored 7 ran.
  - plan names a Ready card whose blockers read is refused, fails, times out or is refused for its shape, and says they could not be read
- `k5-cards` at `22575b15`: killed; unmutated 14 ran, mutant exit 1 with 14 ran and 2 failing, restored 14 ran.
  - a claim runs on to its merge where a blocker is added after the claim, before the card's first move and after it
  - a card outside Ready that no claim holds, with a blocker holding it, is answered as any card in its column
- `k6-cards` at `22575b15`: survived; unmutated 14 ran, mutant exit 0 with 14 ran and 0 failing, restored 14 ran.
- `s1-cards` at `22575b15`: survived; unmutated 14 ran, mutant exit 0 with 14 ran and 0 failing, restored 14 ran.
- `s1-clock` at `22575b15`: survived; unmutated 5 ran, mutant exit 0 with 5 ran and 0 failing, restored 5 ran.
- `s1-once` at `22575b15`: survived; unmutated 2 ran, mutant exit 0 with 2 ran and 0 failing, restored 2 ran.
- `s1-plan` at `22575b15`: survived; unmutated 7 ran, mutant exit 0 with 7 ran and 0 failing, restored 7 ran.
- `s2-blockers` at `22575b15`: survived; unmutated 4 ran, mutant exit 0 with 4 ran and 0 failing, restored 4 ran.

`k3-clock` at `e0929868` reached no verdict: the mutant pulled card 5 at the start, the run never
drained, and the first wait ran to the receipt's timeout. The wait now ends at that pull too
(`22575b15`), and `k3b-clock` is the receipt that counts. K6 and K11 survived, and `e4658679`
deleted both branches as unreachable. K11's was wrong to delete: the round-1 judges showed that a
merged pull request reaches it, and round 2 restores it ("Round 2").

## Deterministic runs

The commit and merge hooks ran the tests each change reaches:

- `c5b93a91`, the L0 read: `ℹ tests 5853`, `ℹ pass 5851`, `ℹ fail 0`, `ℹ cancelled 0`.
- `b8346943`, the gate: `ℹ tests 5264`, `ℹ pass 5262`, `ℹ fail 0`, `ℹ cancelled 0`.
- `e0929868`, merging `main` at `ec127e0d`, the whole tier: `ℹ tests 7487`, `ℹ pass 7485`,
  `ℹ fail 0`, `ℹ cancelled 0`.
- `e4658679`, first try: `ℹ tests 5263`, `ℹ pass 5258`, `ℹ fail 1`, `ℹ cancelled 2`, the failure
  `test/verb-facts.test.mjs:221`, "run names every refused escalation write at an attempt or the
  judges and pulls the card once", `test timed out after 60000ms`. That file then ran three times
  alone, `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0` each, and the same commit retried unchanged passed:
  `ℹ tests 5263`, `ℹ pass 5261`, `ℹ fail 0`, `ℹ cancelled 0`. Card 1816's journal records the same
  timeout on the same test.

`npm run preflight -- 1815` at `22575b15`: clean, lands-in, retired ids, matrix, spec-style, paths
and added-timer all passed.

## Tests that had to change

- `test/in-process-fixtures.test.mjs`'s "forge cases cover every answered command" and
  `test/gh-contract.test.mjs` fail at this head unless the fake's two new `blockedBy` command
  shapes have a forge case and a contract case, so `D33` rule 3.3 reaches them and the helper
  files they load: `test/in-process-fixtures.mjs` (issue 12 now holds two blockers, cases F1-68
  and F1-69), `test/gh-contract-cases.mjs`, `test/fake-gh.mjs` and `test/fake-repository.mjs`.
- `test/network-boundary.test.mjs`'s Table P fails at this head unless it lists the new `reading`
  line in `read.mjs` and the moved signature, now `answerFor`'s, in `next-action.mjs`.
- `test/forge-read.test.mjs`'s table of repository reads fails unless it lists `readBlockers`.
- `test/loop.test.mjs`'s "a no-clock run presents a maker reaching Review before its later
  pending-check merge refusal" answers each gh request from a captured list, which lacked the
  blockers read a pull now makes, so the card was held as unread and the run exited 0. It gains one
  reply, real gh's answer for an issue holding no blocker, captured on 2026-12-22.
- `test/loop-world.mjs` and `test/in-process-entry.mjs` are loaded by the new tests the acceptance
  names (rule 3.1). `world`'s facts call now reads blockers as a pull's does, and `planWorld` takes
  `through`, a way to fail one gh request. No existing test's world holds a blocker, so neither
  change alters what any existing test reads.

## Observed, then fixed

Round 1 left a card selected by two kinds, with no acceptance, refused for the kinds alone, because
`kindOf` returns at the first refusal. The judges held that the blocked case is inside
`R-SCHED-145`'s step 3. Round 2 names every reason for a blocked card, and leaves unblocked cards
as they were.

## Round 2

Both judges ruled round 1 needs revision (architect findings B1 to B7, reviewer findings 1 to 5).
`e4bc700f` answers them by invariant. Every run below is at `e4bc700f`.

### What changed

- **A failed blocker read never claims or escalates (B1).** `gated` now answers any card whose
  read failed `{ action: 'blocked', blockersUnread }`, whatever L2 would answer for it otherwise,
  so a line of work the forge holds no longer turns it into an escalating pull. Only an ignore,
  and an answer carrying the escalated status, stand before it.
- **R-SCHED-145's precedence holds for every blocked card (B2, reviewer 1).** An answer carrying
  the escalated status, a merged pull request's refusal of an escalated card among them, governs
  alone: it carries no blockers, so `plan` prints only `escalated #n`. `e4658679` removed this
  branch, called K11, as unreachable; the judges showed a merged pull request reaches it, and it
  is back. For a blocked card, step 3 now names every reason: the two-kinds refusal names what the
  forge holds and the acceptance's form beside the kinds (`everyReason`), and a held line names the
  missing acceptance beside it. Unblocked cards keep their first reason, as at the base.
- **Real cells for the last two rows (B3, reviewer 2).** `test/blocked-overlap.test.mjs`: a
  clock-held run sets card 5 aside in Ready, then a blocker holds it through two polls, alone and
  with a hand label, with no claim and no board or repository write; once the blocker releases it,
  the skip still keeps it. Closed and unreadable admission, with card 1 blocked and card 2 blocked
  and hand-labelled: no claim, work or write, and once card 1's blocker releases it, admission
  alone still holds it. Each cell also runs `plan` over the same board. The out-of-scope release
  test no longer claims `R-SCHED-145`.
- **R-SCHED-16 outside Ready (B5, reviewer 3).** The claim test adds the blocker as L3's pull
  event is accepted, before the first move is asked for, and checks the blocker is there when the
  move is asked for (`world`'s new `appended` hook). The outside-Ready test first runs under closed
  admission: no claim, work or write for the Owner and Coding cards. It then opens admission, and
  the Owner card merges and the Coding card is pulled and dispatched.
- **Every repository write call is recorded (B6, reviewer 4).** The fake repository's `writes()`
  records each `postComment`, `postIssueComment`, `addIssueLabel` and `mergePullRequest` call,
  including a label the issue already carries. The three-pull test asserts none.
- **Structure, not spelling (B4, B7, reviewer 5).** Blocker requests are read with L0's own
  `parseDocument` (`issueRequest` in `test/blockers-world.mjs`). Tests match the operation, the
  repository and issue arguments, the selected relationship and its `first`/`after` arguments.
  `plan`'s lines are read apart from their padding (`entriesOf`). The drain tests drop optional
  `blocked #31`/`#32` lines before comparing with the empty board.

### Mutation receipts

`npm run mutation:receipt` through the suite slot, at `e4bc700f`. Killed means a named test failed
on the mutant. Survived, for the spelling rows, is the point: an equivalent request or line
leaves the tests green.

| Receipt | Mutation | Test | Result |
|---|---|---|---|
| f1-unread | a failed read beside an escalation escalates again | C, "neither pulled nor escalated nor written to" | killed |
| f2-escalated | the escalated status no longer governs alone | P, both R-SCHED-145 table tests | killed (2 of 2) |
| f2-held | a held line drops the acceptance reason for blocked cards | P, R-SCHED-145 table | killed (row 87) |
| f2-kinds | two kinds drop the other reasons for blocked cards | P, R-SCHED-145 table | killed (row 86) |
| f3-gate | the gate removed | overlap, both tests | killed (2 of 2) |
| f3-closed | the closed-admission stop removed | overlap, admission test | killed |
| f3-unreadable | the unreadable-admission stop removed | overlap, admission test | killed |
| f3-skipread5 | the skip lifted at the first read after the release | overlap, set-aside test | killed: "the skip keeps it once the blocker releases it" |
| f3-skipread4 | the skip lifted at a read while the blocker holds | overlap, set-aside test | killed: "no claim while the skip and the blocker hold it"; card 5's held line escalates it as without the blocker, so the skip is what keeps it |
| f4-premove | a fresh veto after the claim, before the first move | C, "a claim runs on" | killed |
| f4-admit | closed admission bypassed for redos | C, "outside Ready" | killed |
| f5-write | an idempotent label write on every blockers read | C, "across three pulls" | killed |
| f6-rel-forge, f6-rel-cards | the read asks `blocking` | F; C, "never by the same open issue" | killed |
| f6-page-forge, f6-page-cards | the read keeps the first page | F; C, "several blockers" | killed |
| f6-space-forge | `blockedBy( first: 100 )` | F | survived |
| f6-number-cards, f6-number-plan | `issue(number:  N)` | C; P | survived |
| f6-compact-cards, f6-compact-forge | `issue(number:N)` | C; F | survived |
| f6-column | `blocked  #n` padded | P | survived |
| f6-say | `once` prints `blocked #n` for each blocked card | D, both drain tests | survived |

Two attempts reached no verdict and are kept for the record. `f3-skip` (the skip removed for card
5) and `f3-skip4` (the skip lifted from the fourth read on) both exited 137 at the receipt's
timeout. Once the skip is gone, each claim of card 5 sets it aside again and the next read
reclaims it at once, so the run never yields to the test's waits. `f3-skipread5` and
`f3-skipread4` lift the skip at one read, which the test can observe.

### Red, then green

`npm run proof:diff` at `e4bc700f` against the merge base `ec127e0d`, for each file holding a new
or changed test: every test passes at the head. "A Ready card whose blockers read fails is neither
pulled nor escalated nor written to" and both overlap tests fail at the base. Three tests pass at
the base too and guard behaviour the gate must keep, each with a killed receipt above: the failed
read recording no escalation, the claim running on (f4-premove) and the card outside Ready
(f4-admit).

### Judges' probes

Each judge's probes, appended in a scratch clone at `e4bc700f` and run with
`npm test -- --test-name-pattern='probe|reviewer overlap' test/blocked-plan.test.mjs`:

- merged escalation: `plan` prints only `escalated #72  the forge holds pull request #172, merged
  from its line of work rigger-72`; passes.
- kinds and acceptance: `refuse  #77  selected by more than one kind: change, spec; and missing
  acceptance` and `blocked #77  #900`; passes.
- failed blockers with a held line: `pulls [ 2, 2 ] escalations []`; passes.
- the four L0 failures beside `rigger-1`: each `[]`; all pass.
- journal replay: 1759 dispatch, 1802 blocked, 22 blocked, 1533 dispatch; passes.
- reviewer overlap: `#72` only `escalated`; `#74` refused naming kinds and acceptance and blocked;
  `#76` pulled to escalate, refused naming the line and acceptance, and blocked; passes. The probe's
  exact-line check was relaxed to the line's first two words, as the reviewer allowed ("regardless
  of the wording after escalated").

### Searches

- `rg -n 'readBlockers|blockedBy|R-SCHED-14[2-8]|blocked\.out|empty\.out' test -g '*.mjs'`
  (architect). The literal request matches it found are now structural: C's two `send`s, P's
  `through`, F's three checks, and the `blockedBy(` route in `test/forge-read.test.mjs`. Not
  instances: `test/in-process-fixtures.mjs` F1-68/69 and the `test/loop.test.mjs` captured reply
  record the exact requests production sends, for replay; `test/gh-contract-cases.mjs` builds the
  live contract's own query.
- `git grep -nE 'blocked\.out|blockedOf\(|blocked #|blockedBy\\\(first' HEAD -- 'test/*.test.mjs'`
  (reviewer): `blockedOf` now answers the parsed text after the card number, and the drain test's
  only hit is the filter that drops optional lines.
- `git grep -nE 'proves .*R-SCHED-145|by-hand|R-SCHED-63' HEAD -- 'test/blocked-*.test.mjs'`: the
  claims are in P (three tests) and the overlap file (two); `blocked-clock` claims only
  `R-SCHED-147`.
- `git grep -nE 'proves .*R-SCHED-16(,|$)' HEAD -- test`: only C's outside-Ready test pairs it
  with a blocker, and it now covers closed admission.
- `git grep -n 'proves .*R-SCHED-146' HEAD -- test`: C's three-pull test, now over the write log.

One outside instance, not this card's: the shared fake `gh` (`test/fake-gh.mjs`, `shapeOf`) keys
requests by shape after collapsing whitespace, so a compact `issue(number:N)` misses its entry.
No compact-spelling receipt was run on P for that reason. Every test routed through the fake
has the same limit.

### Helpers and existing tests touched

- `test/loop-world.mjs` (loaded by C, rule 3.1): `world` takes `appended`, called with each append
  the sink accepted. It defaults to doing nothing, so no existing test changes.
- `test/fake-repository.mjs` (loaded by C): `writes()` records every write call. It records and
  changes nothing else.
- `test/blockers-world.mjs`: `issueRequest`, over L0's `parseDocument`, and `entriesOf`, shared by
  P and the overlap file.
- `test/forge-read.test.mjs`: its fake's blockers route, which this card added, matches by
  `issueRequest`.

### Runs

The commit hook at `e4bc700f` ran the tests the change reaches: `ℹ tests 5771`, `ℹ pass 5769`,
`ℹ fail 0`, `ℹ cancelled 0`.
