ABOUTME: Card 2129: on the card workflow, `decide` has L2 compose the maker, so an owner's answers reach it
and a line of work moved or gone starts no maker. Route, placement, limits, tests and their evidence.

# 2129: the owner's answers reach the maker on the card workflow

- **Branch:** `rigger-2129`, from `origin/main` at `0cfdc43bee14473df0b08ee75017c8b880897ca2`. It matches `rigger.config.mjs`'s topic rule,
  `rigger-{number}`.
- **Work commits:** `22792cb2c00a4b875c8c0a1533c08cd86c3e3ce1`, then round 1's `55d4e177` (below). Only this entry follows them.
- **Route:** kind `change`, label `type:change`, no `maker:codex` label. So the maker is `engineer` on
  Claude, and the judges are `reviewer` and `architect`, each on Codex, as `rigger.config.mjs`'s
  `change` kind maps a Claude maker. Hand work in the coordinator's session; the pull request needs the
  owner's marker for `ARCHITECTURE.md` (`D48` rule 7, which superseded `D37`).

## What changed

`decide` allocates the maker's dispatch id whenever its answer dispatches the maker. Where the attempt's
workspace is already made, it hands L2's `composed` that id, the head the maker starts from (the
continuing answer's, or else the head the attempt's first answer named, as v0's loop keeps its card),
the open pull request a continuing maker works on, and the commits L1 kept. It keeps the composed maker,
the id and the description digest `composed` gives (`startBody`, #2114) in the run's kept answer.
`decide`'s stored result is unchanged.

Where `composed` rejects with `LINE_MOVED` or `LINE_DELETED`, `decide` hands L2 the refusal as the
attempt's workspace, with its path, as v0's `askAttempt` does, and answers L2's attempt decision through
`answeredHolding`, as every other answer.

`dispatchRole` dispatches the maker under the id `decide` kept, and allocates one only for a judge. A
maker answer with no id kept fails rather than dispatches uncomposed. `settleMaker` hands L2's `settled`
the digest for a continuing maker, as v0's loop hands it.

`decide` allocates the id also for the claim's answer, whose workspace is still to be made, and composes
nothing then. The card workflow always decides again after `prepareWorkspace`, so that id is never
dispatched there; it lets the existing deterministic tests that run `decide`, `prepareWorkspace` and
`dispatchRole` alone keep running unchanged.

`ARCHITECTURE.md`'s Decide row takes the pinned text of the card, word for word.

## `decide`'s limits

`DECIDE`'s start-to-close of 600 seconds is sized in `activities.mjs` for about ten forge calls one after
another, at the minute each call is bounded to. A judgment, on this measurement:

- Measured with the activities world at the work commit's tree, one card whose two answered escalations
  hold comments by three commenters, its line held on an origin: the `decide` that composed the maker made
  8 forge calls; with composition stubbed out, the same `decide` made 3. Composition added the timeline
  read and one permission read per commenter.
- A composition whose attempt began from a head adds the branch-head read, and a continuing maker's
  adds the description read. Counted onto the measured 8, not measured, that is 10 calls.

So, as a judgment on that count, the 600 seconds hold the timeline read and the branch-head read
`composed` adds, each at its minute bound, for answers by three commenters or fewer. Each further
commenter adds one permission read, as it does to the facts call's own read of the answers. Past ten
calls, the "about ten" sizing holds only while forge calls answer well within their bound.

## Tests

Every test is deterministic: `test/card-compose.test.mjs` runs the activities under Temporal's mock
activity environment over one answers map, with the card workflow's choices taken by `dispatchingNext`
in `card-steps.mjs`. The workflow, `card-steps.mjs` and `workers.mjs` do not change, so no live test is
admissible (`D45` rule 3.2), and none is added.

| Test | Defect it catches |
|---|---|
| a maker dispatched after the owner answered … with a comment | the maker dispatched without the escalation's category, reason or answer |
| … by removing the label alone | a label-only answer not told to the maker |
| … two escalations … oldest first | answers dropped or given out of order |
| `decide` records `escalation.answers` naming the dispatch id … | the maker dispatched under an id other than the one its answers were recorded under, or recorded after its start |
| a maker redone after … a heartbeat timeout | a redo dispatched under the ended dispatch's id, or with no answers recorded for its own |
| a maker … with no answered escalation is given what L2 answered, unchanged | composition altering a maker with no answers |
| for a line of work moved or gone … each attempt decision (8 cases) | a maker dispatched over a moved or deleted line, or L2's `again`, `hold`, `stop` or `escalate` not followed |
| a line of work moved since the head the maker starts from … fresh … continuing | the line checked against the wrong head for either start |
| where the event sink refuses `escalation.answers` … | a refused record dispatching the maker anyway |
| a timeline read that fails at the maker's composition … | a failed read dispatching the maker, or a failure the log does not name |
| the digest `composed` gives … reaches that maker's settle, and the settle's post is kept … (2 cases) | the settle handed no digest, so a description-only answer reads as nothing done; or a read failing after the set-aside post losing that post, so the maker's own comment reads as an earlier maker's |

`D33` rule 3: no existing line under `test/` changes.

## Round 1: the set-aside post kept across settle reads

The reviewer's B1 (PR #2184, round 1): with the digest reaching L2's settle, a read that waits after
the set-aside comment was posted lost what the last read said of that post. The next read compared the
description again, found the dispatch's own comment, took it for an earlier maker's (`R-LOOP-40`), and
escalated the card as `ambiguous` instead of returning it to Review (`R-LOOP-33`).

`settleMaker` now hands each read `setAsidePosted` from the last, as v0's loop does
(`src/scheduling/loop.mjs`, the continuing maker's settle). L2's rules do not change. The digest test
gained the reviewer's recovery case first, and it failed at `fdb4fdbb` with
`{"outcome":"escalate","category":"ambiguous"}`.

Fault class: a settle read loop on the card workflow that drops what v0 carries from one read to the
next. Searched over `src/scheduling/` at `55d4e177`:

```text
$ grep -n "for (let reads\|pause(" src/scheduling/activities.mjs
579:        await pause(HEARD);
898:        for (let reads = 1; ; reads += 1) {
903:          await pause(5_000);
1026:        await pause(delay);
1040:          await pause(delay);
```

Line 898 is `settleMaker`'s loop, now carrying both `forgeHead` and `setAsidePosted`, the two values
v0's loop carries. Line 579 is the merge's heartbeat confirmation, and lines 1026 and 1040 the merge's
re-reads of mergeability; each reads the forge afresh by design and carries no answer of L2's between
reads, so none is an instance.

The reviewer's non-blocking note on the two-escalation test is taken: it now checks that the first
answer falls between the two escalations' reasons.

## Mutation receipts

Each ran `npm run mutation:receipt -- --source src/scheduling/activities.mjs --test test/card-compose.test.mjs`
at the work commit, with the anchor and replacement below, each found once. Every receipt reported the
mutation applied (`mutated: true`), its readback and diff, and the original restored.

| Receipt | Replacement | Status | Tests failed on it |
|---|---|---|---|
| m1 | `decide` composes nothing: `? { maker: next.maker } : {}` | killed | all 21 but the unchanged-maker test |
| m2 | `dispatchRole` allocates the maker's own id | killed | the `escalation.answers` order test; the redo test |
| m3 | a redo reuses the ended dispatch's id (`own?.makerId ??`) | killed | the redo test |
| m4 | a line refusal thrown, not handed to L2 | killed | all 8 decision cases; fresh and continuing |
| m5 | the refusal not handed to L2 (`workspace: undefined`) | killed | all 8 decision cases; fresh and continuing |
| m6 | no head to check against (`undefined` for the expected head) | killed | all 8 decision cases; fresh and continuing |
| m7 | the attempt's first head dropped (`true ? item :`) | killed | all 8 decision cases; fresh; continuing survives, as its head is the continuing answer's |
| m8 | the settle handed no digest | killed | the digest test |
| m9 | the composed maker's instruction altered | killed | the unchanged-maker test |
| s1 | the maker's id form `d-m…` | killed | the digest test: a marker's dispatch id has the form `d-<uuid>`, so the form is a contract, not a free fact |
| s2 | the maker's id value, first character fixed (`replace(/^./, 'f')`) | survived | none: all 21 passed |

s2 keeps every behaviour the card, a requirement or a test title names, and changes a fact every test
here reads that none fixes: the value of the maker's dispatch id. It ran the whole file.

Round 1, at `55d4e177`, the same command:

| Receipt | Replacement | Status | Tests failed on it |
|---|---|---|---|
| b1 | the settle's reads not handed `setAsidePosted` | killed | the digest test's failing-read case: `{"outcome":"escalate","category":"ambiguous"}` instead of Review |
| n1 | the answers dropped where two escalations are answered | killed | the two-escalation test: "the first answer follows its own escalation, before the second" |
| s3 | the maker's id value, first character fixed, as s2 | survived | none: all 23 passed |

s3 replaces s2 for the test file at this head.

