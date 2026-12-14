<!-- ABOUTME: Records how card 1717 made L2's facts call refuse a hand-labelled Ready card before any maker selection, and the evidence for each acceptance item. -->
# The hand refusal comes before any selection step for a Ready card

Card #1717 is the follow-up to #1655. L2's facts call decided whether to read a card's issue
timeline from `answerReading`, which ran `nextAction` on the card without its hand labels. For
an ordinary hand-labelled Ready card, that settled the kind, judged what the forge holds, checked
the acceptance, resolved the maker's tier and provider, and read the timeline. All of this
happened before the card was refused.

- **The fix.** For a Ready card carrying a hand label, `factsCall` in `src/workflow/facts.mjs`
  no longer calls `answerReading` at all, so `answerOf` never runs for it either. The fact needed
  is in `handed`, which the facts call also uses to hand `decide` the hand labels.
  - Such a card is always answered by an ignore or a hand refusal, which uses no answer
    (`next-action.mjs:112`–`119`). So no answer read for it could ever count.
  - `nextAction` already answered the hand refusal before steps L1 to L5, so it is unchanged.
  - Round 1 instead handed the hand labels to `answerReading`. That still ran `answerReading`
    itself, which is step L6.
- **The search for other instances.** The fault class is "a decision on the verb path made from a
  next action computed without the card's hand labels". The searches, at `448d1b61`, were:
  - `grep -rn "nextAction(" src`. It found `plan.mjs:86` and `once.mjs:273`. Both are the
    `decide` a facts call wraps with `answering`, so they always see `hand`. Its other hits are
    `facts.mjs:139`, inside `answerReading`, which a Ready hand-labelled card no longer reaches,
    and `next-action.mjs:107` and `:121`, the definition and its own recursion.
  - `grep -rn "readIssueTimeline\|timelineOf(" src`. Its hits are `transitions.mjs:561` and
    `:580`, which run only after a maker's dispatch, which a hand-labelled card never reaches.
    `status-issue.mjs:148` reads the status issue's timeline, not a card's. `facts.mjs:176` is
    inside `answerOf`, which only `answerReading`'s answer reaches. `escalation.mjs:221`–`223` is
    `timelineOf` itself, and `read.mjs:792`–`800` is the read side.

  No other instance was found.
- **The test fault classes named by the acceptance and the round-1 findings.** These searches ran
  on `test/` at `448d1b61`. Every instance found is in `test/hand-label.test.mjs`, which this card
  fixes:
  - **An order proof through an isolated `nextAction` call already carrying `hand`.** The search
    `grep -rnE "[^a-zA-Z]hand\s*:" test/` finds no such call: its hits are prose ("by hand").
  - **A plan merge line matched loosely enough to admit another pull request number.** The search
    `grep -rn "merge pull request" test/` has four hits:
    - `hand-label.test.mjs` is this card's exact line.
    - `once.test.mjs:1197` and `loop.test.mjs:1919` are refusal texts.
    - `run.test.mjs:1147` checks that a merge is offered for a separate rules test. It is not an
      absent-configuration parity proof.
  - **A Ready-row `run` proof that reads an earlier verb's completion flag.** The search
    `grep -rn "settled() ||" test/hand-label.test.mjs` found it in `onePull`. That helper no
    longer reads the flag. It watches its own run's promise, and asserts that its own run
    completed a board read and read card 10's line of work. The clock-held row also asserts that
    the same run completed a pull after the labelling.
  - **An exclusive-refusal oracle built on a blacklist.** The search
    `grep -rn "refusedFor(" test/hand-label.test.mjs` finds the table's `planned` rows. The table
    test now compares, for every in-scope row, the card's only `rigger plan` line with the whole
    line `R-SCHED-46` describes.
  - **An order proof that sees a selection step only when its result changes the answer.** The
    order test now records each step wherever it runs, as below.

## How the order test observes each step

The test hands `factsCall` an ordinary hand-labelled Ready card, card 10, beside card 11, which
has no acceptance. Each step leaves a mark in a trace when it runs, whether its result is used or
not, through something only that step reads:

| Step | What marks it |
|---|---|
| L1, `kindOf` | Another read of a kind's `select`, beyond the one read the hand refusal makes to ask whether any kind selects the card |
| L2, `fromTheForge` | Any read of the `open`, `merged` or `closed` lists the forge answered for the card's line of work |
| L3, `checkAcceptanceForm` | The card's body read as text: `body` is a `String` object whose `Symbol.toPrimitive` records |
| L4 and L5, `tierOf` and `providerOf` | Any read of `roles`, or of a kind's `maker` |
| L6, `answerReading` | The facts call reading its own config's `kinds`, `roles`, `epicLabel` or `provisioning` |
| L7, `answerOf` | A read of the card's issue timeline |

The trace must be exactly `whether a kind selects the card`, `answered #10`, `whether a kind
selects the card`, `answered #11`. The card lets the hand refusal ask that one question first.

## Evidence

Every run below is at `448d1b61`, over merge base `d7cce1d3`, unless it says otherwise. Mutation
receipts, proof:diff and the host tier ran on macOS arm64 27.2.1, Node v26.13.0, through that
host's suite slot.

- **Baseline.** `npm test` at `d7cce1d3` passed: `tests 6813`, `pass 6811`, `fail 0`, exit 0.
- **The order test, red first.** It failed with `facts.mjs` from `d7cce1d3` and from round 1's
  `058a9fe7`. On `058a9fe7` it failed on `no selection step ran for either card, before or after
  its hand refusal, beside the one question whether a kind selects it`: the trace added
  `whether to read the owner's answers` six times.
- **The table test, red first.** With `d7cce1d3`'s `facts.mjs`, H1, H5 (line), H5 (merged), H6,
  H7 and H10 failed on `…: plan: no read of the card's issue timeline`.
- **One receipt per selection step, each killed.** Each mutant runs its step before the hand
  refusal on the shared facts path and discards the result.
  - In every receipt the anchor was expected once and found once, and the file was restored to its
    preimage hash.
  - Every unmutated run passed with count 1, every mutated run exited 1 with count 1, and every
    restored run passed with count 1.
  - The single failure is the order test's assertion `no selection step ran for either card,
    before or after its hand refusal, beside the one question whether a kind selects it`.

  | Step | `--source` | Inserted before the hand refusal | Marks added to the trace for each card |
  |---|---|---|---|
  | L1 | `src/workflow/next-action.mjs` | `if (given.hand?.length > 0) kindOf(card, kinds, epicLabel);` | a second `whether a kind selects the card` |
  | L2 | `src/workflow/next-action.mjs` | `if (given.hand?.length > 0 && card.forge !== undefined) fromTheForge(card);` | three `what the forge holds of its line of work` |
  | L3 | `src/workflow/next-action.mjs` | `if (given.hand?.length > 0) checkAcceptanceForm(card);` | `the acceptance form check` |
  | L4 | `src/workflow/next-action.mjs` | `if (given.hand?.length > 0 && roles !== undefined) tierOf(card, 'engineer', roles.engineer);` | `the maker's tier or provider` |
  | L5 | `src/workflow/next-action.mjs` | `if (given.hand?.length > 0 && roles !== undefined) providerOf(card, 'engineer', roles.engineer);` | `the maker's tier or provider` |
  | L6 | `src/workflow/facts.mjs` | `answerReading({ ...card, forge: held.get(card.number) }, config);` | `whether to read the owner's answers`, three times, with the forge and form marks of the `nextAction` it runs |
  | L7 | `src/workflow/facts.mjs` | `await answerOf({ ...card, forge: held.get(card.number) }, { sink: UNRECORDED, ...answers }, 'other');` | `the owner's answers` |

- **Receipt for the wrong pull request number** (`--source src/cli/plan.mjs`). The anchor
  `merge pull request #${pull} at` becomes `merge pull request #${pull + 10} at`, and was found
  once.
  - Unmutated and restored runs passed 5 of 5. The mutated run exited 1 with count 5, `killed`.
  - The Owner case failed on `plan prints the card's merge of #101 alone`, because the line printed
    `merge pull request #111`.
- **Receipt for an extra refusal reason** (`--source src/cli/plan.mjs`). `refusalLine` is mutated
  to append `. It is also blocked by policy.` to a hand refusal. The text is one the round-1
  blacklist would have admitted.
  - The anchor was found once, and the file was restored to its preimage hash.
  - Unmutated and restored runs passed 18 of 18. The mutated run exited 1 with count 18, `killed`.
  - All 12 in-scope rows failed on `…: plan reports the card as refused for its hand labels and
    nothing else`. Their actual line was `  refuse  #10  it carries the hand labels \`hand-work\`,
    \`Needs-Person\`, which mark work a person does. It is also blocked by policy.`
  - A first try appended `; and it is also blocked by policy`. It was killed by the older
    blacklist check on `; and `, so it says nothing about the new check, and is not counted.
- **proof:diff over `test/hand-label.test.mjs`.** It exited 0: the head passed, and the base
  failed with the head's tests.
  - The order test went `fail -> pass`, and so did H1, H5 (both), H6, H7 and H10.
  - The Owner case passed at both sides. So at `d7cce1d3`, `rigger plan` prints the same line,
    `  pull    #10  merge pull request #101 at <head>  (redo)`, apart from the fixture's head hash.
- **Host tier.** `npm run test:host`: `tests 3101`, `pass 2996`, `fail 0`, `skipped 105`, exit 0.
- **`npm test` at `448d1b61`.** The commit hook ran it on the tree it committed as `448d1b61`:
  `tests 6813`, `pass 6811`, `fail 0`, exit 0. `npm test` over the same tree on the second host
  gave the same counts, exit 0. From `448d1b61` to the head, `git diff` changes only this file,
  under `docs/journal/`.
- **Flakes seen.** Hook runs on the laptop failed six times, each on one timing-bound test in a
  file of the family #1317 converts (F4). `uptime` read just after four of these runs gave 5- and
  15-minute load averages of 21 and 28, 45 and 62, 24 and 33, and 33 and 39. Each tree then
  passed on a later run. The tests were:
  - `test/redo-settle.test.mjs:132`, a 5000 ms wait, twice;
  - `test/loop.test.mjs:1023`, a 5000 ms wait, once;
  - `test/loop.test.mjs:903` and `:935`, 5000 ms waits, together in one run, and `:903` again in
    the first hook run of this entry's own commit;
  - `test/loop.test.mjs:3059`, whose target guard reported an inner target timeout, in its second
    hook run.

## Acceptance

| Item | Where it is met |
|---|---|
| 1. No timeline read, each in-scope row and verb | `unworked` after `plan`, `once` and `run`. Each run cell is a run that completed its own pull, read card 10's line of work and stopped. H10's run is the clock-held run past the labelling, whose post-label pull the arrangement asserts |
| 2. Plan reports refused, naming each hand label, and for H2 to H5 nothing else | The card's only `rigger plan` line equals `  refuse  #10  it carries the hand labels \`hand-work\`, \`Needs-Person\`, which mark work a person does` for every in-scope row; the extra-reason receipt |
| 3. `R-SCHED-45`, from the event record | `unworked`: no `dispatch` or `dispatch.start` event for card 10, after `once` and after the run's completed pull |
| 4. `R-SCHED-47`, no move, label or comment request | `unworked`: no forge write after `once` and in the run's own window |
| 5. `R-SCHED-47`, no escalation | `unworked`: no event for card 10 whose name holds `escalat` |
| 6. No selection step before the hand refusal | The order test's trace, as above |
| 7. One killed receipt per step | L1 to L7 above |
| 8. The order test runs through `factsCall` | `test/hand-label.test.mjs:66` |
| 9. Owner line names `#101`, byte-identical at the merge base | The Owner case's exact line; proof:diff |
| 10. The Owner test fails on another number | The wrong-number receipt |
| 11. `// proves` names only driven, asserted ids | The order test names `R-SCHED-44`, and the Owner case's test names `R-SCHED-51`. The table test's declaration is unchanged, because its line is outside G1 |
| 12. No existing `test/` line outside G1 changes | `git diff -U0 d7cce1d3 -- test/` removes lines only in the order test, the table test and the Owner case. The import lines, the helpers and the lines in `setAsideThenLabelled` are added lines |
| 13. `npm test` exit 0 at a named commit; only journal after it | `448d1b61`, above |
| 14. One journal entry, named as `AGENTS.md` says | This file |
