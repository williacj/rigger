<!-- ABOUTME: Card 1664, finished by hand: a label L2 reads from the timeline answers as the same label on the board. The invariant, what
it showed, the receipts, the runs, the one defect left alone and how this meets #1919. -->

# #1664: a label on the timeline answers as on the board

Built by hand on branch `rigger-1664`, from `a663c8c8`, against acceptance digest `0f9adae9`, 11 items. The maker ran on Claude, so
`rigger.config.mjs` routes both judges, `reviewer` and `architect`, to Codex. The first three attempts are in
`2026-12-26-0029-1664-an-unfinished-escalation-is-escalated-again.md`. This entry answers the `architect`'s finding at `a663c8c8`, and its
receipts and runs replace those of that entry. `main` was merged twice, at `dc868158` and at `11edcc54`. Only the generated test matrix
conflicted, the first time, and it was regenerated both times.

## The invariant

An escalation label L2 reads from an issue's timeline gives the card the answer the same label on the board gives it.

Three places each answered an unshown label for themselves: `standingAnswer`, `unfinishedAnswer` and the check of `answered.labelUnshown`.
Rounds one and two came from such guards. They are gone. `boardBehind` in `src/workflow/next-action.mjs` now asks once, before L2 decides
anything, whether the timeline shows a label the board does not. Where it does, L2 decides the card with that label among its labels. An
unmerged card's reason still says the board does not show the label yet.

The test "1664: a card whose escalation label L2 reads from its issue's timeline is answered as one whose board shows it" is in
`test/judge-dispatch.test.mjs`. It asks L2 twice for one card, once with the label on the board and once with it on the timeline alone, and
compares the answers and their codes. It crosses:

- the four stages, merged and not merged;
- no open pull request, one and two; a closed one or none; the line of work on the forge or not;
- a card one kind selects, two kinds select or none does, an epic, and a card with a hand label;
- a label a person added, and one Rigger added to a recorded escalation.

Where L2 reads no timeline it learns no label, and there is nothing to compare. The test pins where that is for a card one kind selects: a
merged card in Review, and one in Owner without exactly one open pull request. Both go to Done on the merge alone.

## What it showed at `a663c8c8`

Four of the eight subtests fail with the source as it was:

| Card | With the label on the board | With it on the timeline alone |
|---|---|---|
| Ready or Coding, merged | refused, naming the merged pull request | ignored: the finding |
| Owner, one open pull request, not merged, selected by two kinds | ignored as escalated | refused for its two kinds |
| Owner, one open pull request, not merged, an epic or selected by no kind | ignored as escalated | ignored, not named as escalated |
| Owner, one open pull request beside a merged one | its ordinary answer, named as escalated | the same answer, not named as escalated |

The last three come from `standingAnswer`, which was asked only after the card's merge and its kinds. They predate this card. The one guard
settles all four.

## Searches

`git grep -nE 'labelUnshown|standingEscalation|\.labelled' -- src` at `a663c8c8`, leaving out imports, definitions and comments:

| Hit | Ruling |
|---|---|
| `facts.mjs`, `answerOf` | tells L2 of the label, and is kept. `boardBehind` answers it |
| `judges.mjs`, `standingAnswer`'s `labelled` branch | instance, removed |
| `next-action.mjs`, `unfinishedAnswer`'s `labelled` branch | instance, removed. It could not be reached for a merged card |
| `next-action.mjs`, `card.answered?.labelUnshown` | instance, the finding, removed |

## One existing host test changed

"#1663 row D through the card workflow", in `test/card-workflow-host.test.mjs`, came with #1602. It passes on `main` and failed here at the merge
`c76675b1`, on `the judge dispatched`, `0 !== 1`, so `D33` rule 3.3 reaches it. It took the escalation label off the issue without the event the
forge records for that. This card's read of the timeline then found the label still standing, and rightly dispatched nothing. The test now
records the removal through `recordEvent`, as the fake's own removal does. No assertion changed. It declares no requirement. It checks, as before, that an
answered judge-failure escalation is not raised again and that its earlier failures no longer count. `host-D` below shows it still does.

## Receipts

`npm run mutation:receipt`, each with `--count 1 --timeout 900`, at the merge `8e6b8a2b`. Each anchor was found once, and each file was
restored. The figures are exit status and tests, as committed, mutated and reverted. "Invariant" is the new test. The sources are under
`src/workflow/`, and the tests are in `test/judge-dispatch.test.mjs` unless named.

| Receipt | Source | Change | Test | Result |
|---|---|---|---|---|
| merged-ignored | `next-action.mjs` | a label only the timeline shows is ignored even for a merged card: the finding | invariant | `killed`, 0/9, 1/9, 0/9: ready, merged; coding, merged; owner, merged |
| owner-timeline | `next-action.mjs` | the timeline an Owner card's facts hold is not asked for the label | invariant | `killed`, 0/9, 1/9, 0/9: owner, not merged; owner, merged |
| answers-label | `facts.mjs` | `return { labelUnshown: true };` answers nothing | invariant | `killed`, 0/9, 1/9, 0/9: ready, not merged; ready, merged; coding, not merged; coding, merged; review, not merged; owner, not merged |
| events-label | `next-action.mjs` | the timeline a card's facts hold is never asked for the label | invariant | `killed`, 0/9, 1/9, 0/9: coding, not merged; review, not merged; owner, not merged; owner, merged |
| lag-answers | `facts.mjs` | as answers-label | `does not show yet is dispatched nothing` | `killed`, 0/6, 1/6, 0/6: a label added by hand, in Review, nothing escalated before; a refused question labelled by hand, in Coding |
| lag-events | `next-action.mjs` | as events-label | `does not show yet is dispatched nothing` | `killed`, 0/6, 1/6, 0/6: a judge failure, in Review; a maker's question, in Coding; a maker's question, in Owner with no pull request |
| S-invariant | `next-action.mjs` | the merged refusal's wording, neutral | invariant | `survived`, 0/9, 0/9, 0/9 |
| C | `judges.mjs` | the Owner card's retry answers nothing | `1664 row C:` | `killed`, 0/1, 1/1, 0/1 |
| S-rows | `next-action.mjs` | a refusal's wording, neutral | every `1664` test and `label-row probe` | `survived`, 0/68, 0/68, 0/68 |
| Q | `escalation.mjs` | a maker dispatched since does not end the retry | `1664 row Q` | `killed`, 0/1, 1/1, 0/1 |
| R | `escalation.mjs` | an escalation sent to a role is always retried | `1664 row R` | `killed`, 0/3, 1/3, 0/3: one open pull request; none, the maker dispatched next opening one |
| M | `next-action.mjs` | a merged card is retried | `1664 row M` | `killed`, 0/1, 1/1, 0/1 |
| answered | `next-action.mjs` | an answered escalation is repeated | rows E, F, G2, E2, N2 | `killed`, 0/5, 1/5, 0/5: row E; row F; row G2; row E2 |
| host-D | `next-action.mjs` | as answered | `1663 row D`, in `test/card-workflow-host.test.mjs` | `killed`, 0/1, 1/1, 0/1 |
| P9 | `next-action.mjs` | as events-label | `row P9`, in `test/coding-line-held.test.mjs` | `survived`, 0/1, 0/1, 0/1 |

The new test catches a board behind its issue changing a card's answer. "row P9" is `main`'s test, not this card's. It passes with its change made, because
the read for the owner's answers finds the label too, so nothing is claimed of it.

## A defect left alone

Before a dispatch of judges, L2 reads no timeline where the card's kind declares provisioning steps, as this repository's config does.
`answerReading` in `src/workflow/facts.mjs` asks `nextAction` without the config's `provisioning`. For a card owed a judge, `selectedSteps` then
throws a `TypeError`, which `answerReading` takes for an action that needs no read. A probe with this repository's `rigger.config.mjs` and a Review
card owed a judge read no timeline and answered `judge`, though the issue carried the label. With the kinds' `provisioning` removed, it read the
timeline. `main` at `dc868158` does the same, so this card did not bring it, and it is outside the card and the finding. The new test's kinds
declare no provisioning, or it could not reach that read. An escalation the event record holds is not affected, because `history` decides its read.

## Beside #1919

PR #2091 changes the same section of `ARCHITECTURE.md`. The two texts merge without a conflict. The code does not agree yet. An escalation whose comment or
move was refused is tried again by `unfinishedAnswer` before L2 looks at a failed read of the owner's answers. #1919 requires that failed read to
refuse the card and escalate nothing (`R-ESCALATE-33`). In a throwaway merge of `c76675b1` with #1919 at `17f0542c`, #1919's test "E15 again" failed for this in both
its subtests. Asking `unfinishedAnswer` only where `card.answered?.failed` is undefined made it pass, with every test of this card in the eight files run: 815 tests,
814 pass, 0 fail, 1 todo. On this branch alone L2 makes no such read for that card, so the line is not here. Whichever lands second takes it.

## What was run

- The new test with the source as it was at `a663c8c8`: four of its eight subtests red, each on an assertion. With the change: all pass.
- The commit hook, over the deterministic files each commit reaches: at `07072bc7`, 6914 tests, 6912 pass, 0 fail, 2 todo; at `c76675b1`, 7723 tests, 7721
  pass, 0 fail, 2 todo; at `8e6b8a2b`, 5285 tests, 5283 pass, 0 fail, 2 todo.
- The whole deterministic tier by hand before the matrix was regenerated: 9217 tests, 9214 pass, 2 todo, and 1 fail, the test that the committed matrix is current.
- A first host run at `c76675b1` was stopped part way for other work. It had found row D above, and 15 files did not finish, so it proves nothing else.
- `npm run test:host` over 25 files at `8e6b8a2b`: exit 0, 489 tests, 485 pass, 0 fail, 0 cancelled, 4 skipped, the four that load a real launchd job. The files are every host file that reaches the code changed:

  ```text
  escalation-directory-host  escalation-loop-host  escalation-once-host  hold-close-verbs  in-process-fixtures-host
  judge-dispatch-host  judge-leftovers  launchd-host  loop-host  loop-pull-host  loop-world-host  maker-dispatch
  once-host  package  printable-closer-verbs  restart-concurrency  restart-kill  run  step-restart-kill
  verb-forge-kill  demo  activities-host  card-workflow-host  dispatch-activities-host  merge-activity-host
  ```

- `npm run proof:diff` was tried on `test/judge-dispatch.test.mjs` and answered no verdict for the file, so none is attached. The receipts and the red run stand in its place.
- `npm run matrix:check` exits 0.
- `npm run preflight -- 1664`: every check passes but `lands-in`, which names test files `D33` rule 3 reaches. Ten are explained in the earlier entry:
  `claim-world`, `environment-retry`, `home-path-cases`, `judge-directory`, `judge-world`, `network-boundary`, `once`, `run-decisions`, `run` and
  `verbs-provision`. The eleventh, `card-workflow-host`, is explained above.
