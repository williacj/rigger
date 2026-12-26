<!-- ABOUTME: Card 1664, finished by hand: a label L2 reads from the timeline answers as the same label on the board. The invariant, what
it showed, the read a kind's provisioning steps hid, the merge of #1919, what the retry skipped, the receipts and the runs. -->

# #1664: a label on the timeline answers as on the board

Built by hand on branch `rigger-1664`, from `a663c8c8`, against acceptance digest `0f9adae9`, 11 items. The maker ran on Claude, so
`rigger.config.mjs` routes both judges, `reviewer` and `architect`, to Codex. The first three attempts are in
`2026-12-26-0029-1664-an-unfinished-escalation-is-escalated-again.md`. This entry answers the `architect`'s finding at `a663c8c8`, and its
receipts and runs replace those of that entry. `main` was merged at `dc868158`, `11edcc54`, `72950104` and `f526c90e`. Only the generated test matrix
conflicted, once, and it was regenerated each time. #1919 was merged at its judged head, `39a10a4a`, as "The merge of #1919" says.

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

Its kinds are this repository's own, with the provisioning steps they declare.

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

`npm run mutation:receipt`, each with `--count 1 --timeout 900`, at `99f63cf1`, whose `src/` and `test/` trees are the head's. All were run again there. Each anchor was found once, and each file was
restored. The figures are exit status and tests, as committed, mutated and reverted. "Invariant" is the new test. The sources are under
`src/workflow/`, and the tests are in `test/judge-dispatch.test.mjs` unless named.

| Receipt | Source | Change | Test | Result |
|---|---|---|---|---|
| merged-ignored | `next-action.mjs` | a label only the timeline shows is ignored even for a merged card: the finding | invariant | `killed`, 0/9, 1/9, 0/9: ready, merged; coding, merged; owner, merged |
| owner-timeline | `next-action.mjs` | the timeline an Owner card's facts hold is not asked for the label | invariant | `killed`, 0/9, 1/9, 0/9: owner, not merged; owner, merged |
| answers-label | `facts.mjs` | `return { labelUnshown: true };` answers nothing | invariant | `killed`, 0/9, 1/9, 0/9: ready, not merged; ready, merged; coding, not merged; coding, merged; review, not merged; owner, not merged |
| events-label | `next-action.mjs` | the timeline a card's facts hold is never asked for the label | invariant | `killed`, 0/9, 1/9, 0/9: owner, not merged; owner, merged |
| lag-answers | `facts.mjs` | as answers-label | `does not show yet is dispatched nothing` | `killed`, 0/6, 1/6, 0/6: a label added by hand, in Review, nothing escalated before; a refused question labelled by hand, in Coding |
| lag-events | `next-action.mjs` | as events-label | `does not show yet is dispatched nothing` | `killed`, 0/6, 1/6, 0/6: a judge failure, in Review; a maker's question, in Coding; a maker's question, in Owner with no pull request |
| S-invariant | `next-action.mjs` | the merged refusal's wording, neutral | invariant | `survived`, 0/9, 0/9, 0/9 |
| C | `judges.mjs` | the Owner card's retry answers nothing | `1664 row C:` | `killed`, 0/1, 1/1, 0/1 |
| S-rows | `next-action.mjs` | a refusal's wording, neutral | every `1664` test and `label-row probe` | `survived`, 0/81, 0/81, 0/81 |
| Q | `escalation.mjs` | a maker dispatched since does not end the retry | `1664 row Q` | `killed`, 0/1, 1/1, 0/1 |
| R | `escalation.mjs` | an escalation sent to a role is always retried | `1664 row R` | `killed`, 0/3, 1/3, 0/3: one open pull request; none, the maker dispatched next opening one |
| M | `next-action.mjs` | a merged card is retried | `1664 row M` | `killed`, 0/1, 1/1, 0/1 |
| answered | `next-action.mjs` | an answered escalation is repeated | rows E, F, G2, E2, N2 | `killed`, 0/5, 1/5, 0/5: row E; row F; row G2; row E2; row N2 |
| host-D | `next-action.mjs` | as answered | `1663 row D`, in `test/card-workflow-host.test.mjs` | `killed`, 0/1, 1/1, 0/1 |
| steps-invariant | `facts.mjs` | `answerReading` asks without `provisioning` | invariant | `killed`, 0/9, 1/9, 0/9: review, not merged |
| steps-kinds | `facts.mjs` | as steps-invariant | `of any kind this repository declares` | `killed`, 0/7, 1/7, 0/7: change; spec; structure; intake; spike |
| steps-critical | `facts.mjs` | as steps-invariant | `a judge of a kind with a provisioning step` | `killed`, 0/1, 1/1, 0/1 |
| S-steps | `next-action.mjs` | the merged refusal's wording, neutral | the two tests above | `survived`, 0/8, 0/8, 0/8 |
| unread | `next-action.mjs` | an unfinished escalation is retried where the owner's answer could not be read | `E15 again`, in `test/answered-skip.test.mjs` | `killed`, 0/3, 1/3, 0/3: its label history shows an older answer; its label history cannot be read either |
| first-removal | `next-action.mjs` | the retry is not carried through the removal: the finding | `only after what the ordinary answer does first`, in `test/next-action.test.mjs` | `killed`, 0/1, 1/1, 0/1 |
| loop-removal | `next-action.mjs` | as first-removal | `has its directories removed before` | `killed`, 0/5, 1/5, 0/5: Owner, the removal succeeds; Owner, the removal fails; Review, the removal succeeds; Review, the removal fails |
| first-inert | `next-action.mjs` | the refusal for a failed timeline read is carried through the removal too | as first-removal | `killed`, 0/1, 1/1, 0/1 |
| first-kind | `next-action.mjs` | the retry is made for a card no one kind selects | as first-removal | `killed`, 0/1, 1/1, 0/1 |
| first-merged | `next-action.mjs` | a merged card is retried | as first-removal | `killed`, 0/1, 1/1, 0/1 |
| S-first | `next-action.mjs` | a refusal's wording, neutral | as first-removal | `survived`, 0/1, 0/1, 0/1 |
| S-closed | `next-action.mjs` | a refusal's wording, neutral | as loop-removal | `survived`, 0/5, 0/5, 0/5 |
| F-second | `next-action.mjs` | no judge is dispatched after a failure that follows the answer: the reviewer's mutation | `1664 row F:` | `killed`, 0/1, 1/1, 0/1 |
| N2 | `next-action.mjs` | as answered | `1664 row N2:` | `killed`, 0/1, 1/1, 0/1 |
| critical-comment | `transitions.mjs` | a critical escalation posts no comment | `a judge of a kind with a provisioning step` | `killed`, 0/1, 1/1, 0/1 |
| P9 | `next-action.mjs` | as events-label | `row P9`, in `test/coding-line-held.test.mjs` | `survived`, 0/1, 0/1, 0/1 |

The label invariant catches a board behind its issue changing a card's answer. The test of every kind catches a read skipped for a kind that declares steps. The test of the critical
ruling catches that ruling taken as answered and given to a maker.

"row P9" is `main`'s test, not this card's. It passes with its change made, because
the read for the owner's answers finds the label too, so nothing is claimed of it.

The test of what the ordinary answer does first catches a retry made ahead of one of those steps. The test through the loop catches directories left behind by the label a
retry adds.

#1919's own receipts, the 37 its journal names, were run again at `6da9242b`: 30 `killed`, 6 neutral ones `survived`, and
`open-run-generations` with no verdict, each as its journal gives it. They were not repeated at `99f63cf1`, where `unread` covers the one line of theirs that moved.

## The read a kind's provisioning steps hid

An earlier form of this entry left this defect alone. The architect ruled that it belongs to this card, and it is fixed.

`answerReading` and `codeOf` in `src/workflow/facts.mjs` asked `nextAction` without the config's `provisioning`. For a card owed a judge whose kind declares
steps, `selectedSteps` threw a `TypeError`, which `answerReading` took for an action that needs no read. So before a dispatch of judges L2 read
neither the label nor the owner's answer, for every kind of this repository that has an agent judge. Both calls now take
`provisioning: config.provisioning ?? {}`, as `rigger plan` and the pull do.

The invariant: for every kind the config declares, L2 reads the timeline before a dispatch of judges whether or not the kind declares
provisioning steps, and the two answers are the same. Three tests in `test/judge-dispatch.test.mjs` fail without the fix, each on an assertion:

- The label invariant above. Its kinds were stripped of their steps, and no longer are. "review, not merged" fails: the timeline is not read.
- "1664: a Review card of any kind this repository declares". It asks each kind as declared, declaring every step, and declaring none, with the label standing and with it
  answered. The five kinds with an agent judge fail. `promotion`, which only the owner judges, passes either way.
- "1664: a judge of a kind with a provisioning step", for `R-ESCALATE-6`. The owner answers, the judge is dispatched through the loop, and it rules a fault that must not
  merge. Without the fix nothing is escalated, `[]` for `[['critical', 'owner']]`, because the answer is first read after the judge started and so seems to cover its ruling.
  The escalation answered there is one this event record does not hold, as another Rigger's would be. For one it holds, this card already reads the timeline by its events.

`codeOf` was changed with it so that the two do not differ. No test shows an effect of that call alone, and none is claimed.

Search: `git grep -n 'nextAction(' -- src` finds these callers beside the two. `src/cli/once.mjs` and `src/cli/plan.mjs` pass `provisioning`, and
`nextAction` calls itself with the options it was given. None is an instance. `heldWhateverAnswered`
asks `reviewAnswer` without it, for a card in Coding alone, where one owed a judge is answered before the steps are read, so it is not one either.

The two new lines name `provisioning`, which `test/network-boundary.test.mjs` holds to a reviewed list, so that list gains two entries. No line of it was changed for them.

## The merge of #1919

#1919 at `39a10a4a` was merged at `df83af60`, before it reached `main`, so that both are proved together. `ARCHITECTURE.md` merged without a conflict, and both texts stand side
by side. Two files conflicted: the generated test matrix, and `src/workflow/facts.mjs`:

- **The imports.** Both sides', less `holds`, which only the blockers record #1919 deletes used.
- **What the pull hands L2.** #1919's `factsOf` replaces this card's `handedAt`, with its blockers record gone. It hands `history` for each card whose escalation may be
  unfinished, this card's `doubted`, and not for Review cards alone. The pull, `answerReading` and `codeOf` all take it, the last two with `provisioning`.

The code disagreed in one place no conflict showed. This card tries again an escalation whose comment or move was refused before L2 looks at a failed read of the owner's
answers. #1919 requires that failed read to refuse the card and escalate nothing (`R-ESCALATE-33`). With the conflicts alone resolved, both subtests of its test
"E15 again" failed, on `the run claimed 10, 11, 12`. `nextAction` now asks `unfinishedAnswer` only after it has refused a card whose `card.answered?.failed` is set, and all 51
tests of `test/answered-skip.test.mjs` pass. The receipt `unread` lets the retry past that refusal again.

## What the retry skipped

At `e49d9ad4` the `architect` ruled the work sound, and the `reviewer` asked for a revision, item 5 unmet, with two findings.

**A closed pull request bypassed cleanup.** `nextAction` returned the retry of an unfinished escalation before `removing`, so a card whose pull request closed
unmerged was escalated with its directories in place, and the label then kept every later pull from removing them (`R-WORK-56`, `R-WORK-37` to `R-WORK-40`).

The fault class: the early retry skips something the ordinary answer does first. The invariant: a card with an unfinished escalation gets the answer it would get
without one, but that the escalation takes the place of the action that answer comes to. The test
"1664: an unfinished escalation is tried again only after what the ordinary answer does first", beside the closed-removal invariant in `test/next-action.test.mjs`, asks L2 for
the card with and without the escalation. It crosses Coding, Review and Owner; no open pull request, one and two; merged or not; none closed, one and two; the line of
work on the forge or not; five ways of being selected; an acceptance or none; and the escalation unlabelled, uncommented, answered or unread. L2 is handed no events of a Ready card, so none is retried there.

Each step the ordinary answer takes, in `answerFor`'s order, against the retry as it was:

| Step | The retry at `e49d9ad4` |
|---|---|
| the status label, the escalation label, the hand labels | came after them |
| a failed read of the owner's answer | not made there (`R-ESCALATE-33`) |
| the kind that selects the card | **skipped.** A card relabelled as an epic, or that no kind selects, was escalated where it is otherwise left alone, and one two kinds select was escalated where it is otherwise refused |
| the removal of a closed card's directories | **skipped**: the finding |
| a merged pull request | not retried (`R-WORK-35`) |
| a tier or provider conflict, the forge's hold, the acceptance's form | came before them, and still does. Each is a reason to refuse the work the retry is made instead of, and an Owner card with one open pull request is escalated before them too |
| the blockers | asked of Ready cards alone |

Both skipped steps now come first. For the kind this is also what an Owner card with one open pull request already got. Its escalation is tried again once one kind selects the card. The refusal for a failed read of the timeline
is not carried through the removal, so that card stays untouched.

`git grep -nE 'unfinishedAnswer\(|standingAnswer\(|pendingEscalation\(' -- src` finds each place a retry is decided. `answerFor`'s call of `unfinishedAnswer` was the instance.
`reviewAnswer`'s call of `standingAnswer` is not one: the kind is settled before it, and its card has an open pull request, so it is owed no removal. `factsCall`'s
call of `pendingEscalation` decides a read and no action.

"1664: a card whose pull request closed unmerged has its directories removed" runs the finding through the loop, from Owner and from Review, with the removal succeeding and failing. The
removal comes first, the original escalation follows either way, and the next invocation does nothing.

**Row F checked one invocation of two.** It now checks the dispatch of the second as well. The judge the first dispatched ended with no verdict, so it is owed again.
`rg -n '1664 row|escalatedThenQuiet|escalatesNothing|rejudged|await invocation' test/judge-dispatch.test.mjs` lists the rows and their helpers. The helpers `escalatedThenQuiet` and `rejudged` each make two
invocations. Every row that uses neither makes its second invocation itself. F was the only one that did not.

**Two remarks of the architect.** The test of the critical ruling now checks the comment on the issue too. N2 now checks that the `sound` transition
took its card to Owner with the label off, so an escalation there no longer passes for its setup.

## What was run

- The new test with the source as it was at `a663c8c8`: four of its eight subtests red, each on an assertion. With the change: all pass.
- The commit hook, over the deterministic files each commit reaches: at `07072bc7`, 6914 tests, 6912 pass, 0 fail, 2 todo; at `c76675b1`, 7723 tests, 7721
  pass, 0 fail, 2 todo; at `8e6b8a2b`, 5285 tests, 5283 pass, 0 fail, 2 todo; at `bc4ae7d4`, 5557 tests, 5555 pass, 0 fail, 2 todo; at the merge of #1919,
  `df83af60`, 6978 tests, 6976 pass, 0 fail, 2 todo; at `6da9242b`, 531 tests, 531 pass, 0 fail.
- The hook refused the merge of #1919 once. Four tests of `test/network-boundary.test.mjs` named the two new lines above, which `bc4ae7d4` had left out of its list.
- The whole deterministic tier by hand before the matrix was regenerated: 9217 tests, 9214 pass, 2 todo, and 1 fail, the test that the committed matrix is current.
- A first host run at `c76675b1` was stopped part way for other work. It had found row D above, and 15 files did not finish, so it proves nothing else.
- `npm run test:host` over 25 files at `99f63cf1`: exit 0, 489 tests, 485 pass, 0 fail, 0 cancelled, 4 skipped, the four that load a real launchd job. The files are every host file that reaches the code changed:

  ```text
  escalation-directory-host  escalation-loop-host  escalation-once-host  hold-close-verbs  in-process-fixtures-host
  judge-dispatch-host  judge-leftovers  launchd-host  loop-host  loop-pull-host  loop-world-host  maker-dispatch
  once-host  package  printable-closer-verbs  restart-concurrency  restart-kill  run  step-restart-kill
  verb-forge-kill  demo  activities-host  card-workflow-host  dispatch-activities-host  merge-activity-host
  ```

- `npm run proof:diff` was tried on `test/judge-dispatch.test.mjs` and answered no verdict for the file, so none is attached. The receipts and the red run stand in its place.
- The two tests added for the retry, with the source as it was at `e49d9ad4`: both red, on an assertion, the loop's lacking `['remove', 7]` in all four subtests. With the change: pass.
- The commit hook at `99f63cf1`: 6985 tests, 6983 pass, 0 fail, 2 todo.
- The whole deterministic tier at `e49d9ad4`, by the push hook: 9289 tests, 9287 pass, 0 fail, 2 todo. The push of this head ran it again, and is refused on a failure.
- `npm run matrix:check` exits 0.
- `npm run preflight -- 1664`: every check passes but `lands-in`, which names twelve test files. `D33` rule 3 reaches eleven. Ten are explained in the earlier entry:
  `claim-world`, `environment-retry`, `home-path-cases`, `judge-directory`, `judge-world`, `network-boundary`, `once`, `run-decisions`, `run` and
  `verbs-provision`. The eleventh, `card-workflow-host`, is explained above.
  The twelfth, `next-action`, gains one new test, and no line of it was changed.
- The last merge, of `main` at `f526c90e`, brought #1919 as merged here already, and beyond it only #2081's move of the package version to 0.3.0.
  `main` has since gained #1912, which changes no file under `src/` and none this card's code or tests are in, so it is not merged here.
