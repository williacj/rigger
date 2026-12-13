<!-- ABOUTME: Records how card 1717 made L2's facts call refuse a hand-labelled Ready card before any maker selection, and the evidence for each acceptance item. -->
# The hand refusal comes before the facts call reads a card's answers

Card #1717 is the follow-up to #1655. L2's facts call decided whether to read a card's issue
timeline from `answerReading`, which ran `nextAction` on the card without its hand labels. For
an ordinary hand-labelled Ready card, that settled the kind, checked the acceptance, resolved the
maker's tier and provider, and read the timeline before the card was refused.

- **The fix.** `factsCall` in `src/workflow/facts.mjs` now finds a card's hand labels first, in
  `handed`, and hands them to `answerReading` as well as to `decide`. `nextAction` then answers
  the Ready refusal before any maker selection, so `answerReading` answers nothing and no timeline
  is read. `answering` uses the same `handed`, so the labels are computed in one place.
- **The search for other instances.** The fault class is "a decision on the verb path made from a
  next action computed without the card's hand labels". The searches, at `e1750350`, were:
  - `grep -rn "nextAction(" src`. It found `plan.mjs:86` and `once.mjs:273`. Both are the
    `decide` a facts call wraps with `answering`, so they always see `hand`. The other hits are
    `facts.mjs:138`, which is `answerReading` and is fixed, and `next-action.mjs:107` and `:121`,
    the definition and its own recursion.
  - `grep -rn "readIssueTimeline\|timelineOf(" src`. Its hits are `transitions.mjs:561` and
    `:580`, which run only after a maker's dispatch, which a hand-labelled card never reaches.
    `status-issue.mjs:148` reads the status issue's timeline, not a card's. `facts.mjs:175` is
    `answerOf`, which only `answerReading`'s answer reaches.

  No other instance was found.
- **The test fault classes the acceptance names.** These searches ran on `test/` at `e1750350`:
  - **An order proof through an isolated `nextAction` call already carrying `hand`.** The search
    `grep -rnE "[^a-zA-Z]hand\s*:" test/` finds no such call: its hits are prose ("by hand") in
    `provider-codex.test.mjs` and `report.test.mjs`.
  - **A plan merge line matched loosely enough to admit another pull request number.** The search
    `grep -rn "merge pull request" test/` has four hits:
    - `hand-label.test.mjs:369` is this card's exact line.
    - `once.test.mjs:1197` and `loop.test.mjs:1919` are `once` and `run` refusal texts, not
      `rigger plan` lines.
    - `run.test.mjs:1147` matches `/merge pull request #70/`. It is not a parity proof under an
      absent hand-label configuration, so it is not an instance.

## Evidence

Every run below is at `e1750350`, over merge base `d7cce1d3`, unless it says otherwise. Mutation
receipts, proof:diff and the host tier ran on macOS arm64 27.2.1, Node v26.13.0, through that
host's suite slot.

- **Baseline.** `npm test` at `d7cce1d3` passed: `tests 6813`, `pass 6811`, `fail 0`, exit 0.
- **The order test, red first.** It ran at `d7cce1d3` with the new test, and the existing
  `facts.mjs`, and failed on its own assertion: `no issue timeline, role or provisioning step was
  read to answer either`, with `+ [ 'forge.readIssueTimeline' ]`.
- **The table test, red first.** It ran with the new test and `d7cce1d3`'s `facts.mjs`: 7 of 18
  failed. The six rows H1, H5 (line), H5 (merged), H6, H7 and H10 each failed on `…: plan: no read
  of the card's issue timeline`, and the seventh failure is the parent. H2, H3, H4 and H8 passed
  there, because the acceptance, kind or role refusal they carry already stopped `answerReading`
  before a timeline read.
- **Receipt 1, the form check run early** (`--source src/workflow/next-action.mjs`). The mutant
  inserts, before the Ready hand refusal,
  `if (given.hand?.length > 0 && !checkAcceptanceForm(card).admitted) return { action: 'refuse', card: card.number, reason: checkAcceptanceForm(card).reason };`
  - The anchor was expected once and found once, and the file was restored to the same hash.
  - Unmutated, the run passed: count 1, `pass`.
  - Mutated, the run exited 1 with count 1, and `status` was `killed`. The test failed on `each card
    is refused for its hand label alone`, because card 11 was answered `reason: 'missing
    acceptance'`.
  - So the mutant's effect is that a hand-labelled card failing the form check is refused for its
    acceptance and not for its hand label.
- **Receipt 2, the hand labels withheld from `answerReading`** (`--source src/workflow/facts.mjs`).
  The anchor `answerReading({ ...handed(card), forge` becomes `answerReading({ ...card, forge`. It
  was found once, and the file was restored.
  - Against the order test, the run exited 1 with count 1, `killed`. The assertion was `no issue
    timeline, role or provisioning step was read to answer either`, with `+ [
    'forge.readIssueTimeline' ]`.
  - Against the table test, the run exited 1 with count 18, `killed`. H1, H5 (both), H6, H7 and
    H10 failed on `…: plan: no read of the card's issue timeline`. The request each named was
    `issue(number: 10) { timelineItems(`.
- **Receipt 3, the wrong pull request number** (`--source src/cli/plan.mjs`). The anchor
  `merge pull request #${pull} at` becomes `merge pull request #${pull + 10} at`. It was found
  once, and the file was restored.
  - The run exited 1 with count 5, `killed`.
  - The Owner case failed on `plan prints the card's merge of #101 alone`, because the line printed
    `merge pull request #111`.
  - Ready, Coding and Review passed.
- **proof:diff over `test/hand-label.test.mjs`.** It exited 0: the head passed, and the base failed
  with the head's tests.
  - The order test went `fail -> pass`, and so did table rows H1, H5 (both), H6, H7 and H10.
  - The Owner case passed at both sides. So at `d7cce1d3`, `rigger plan` prints the same line,
    `  pull    #10  merge pull request #101 at <head>  (redo)`, apart from the fixture's head hash.
- **Host tier.** `npm run test:host`: `tests 3101`, `pass 2987`, `fail 0`, `skipped 114`, exit 0.
  `facts.mjs` reaches every host file that loads a verb.
- **`npm test` at `e1750350`.** The commit hook ran it on the tree it committed as `e1750350`:
  `tests 6813`, `pass 6811`, `fail 0`, exit 0. From `e1750350` to the head, `git diff` changes
  only this file, under `docs/journal/`.

## Acceptance

| Item | Where it is met |
|---|---|
| No timeline read, each in-scope row and verb | `unworked` in the table test, after `plan`, after `once` and after `run`. H10's window opens where its card gains its labels, so it covers the clock-held run's pulls from then on |
| `rigger plan` reports each row as refused for its hand labels | The rows' existing `planned` oracles, unchanged; `refusedFor` with `alone` covers H2 to H5 |
| `R-SCHED-45`, from the event record | `unworked`: no `dispatch` or `dispatch.start` event for card 10, after `once` and after `run`; `untouched` as before |
| `R-SCHED-47`, no move, label or comment request | `unworked`: no forge write at all since the window opened, after `once` and after `run` |
| `R-SCHED-47`, no escalation | `unworked`: no event for card 10 whose name holds `escalat` |
| The order test fails with the form check early | Receipt 1 |
| The order test runs through `factsCall` | The test at `test/hand-label.test.mjs:66` |
| Owner line names `#101`, byte-identical at the merge base | The Owner case's exact line; proof:diff shows it passing at `d7cce1d3` |
| The Owner test fails on another number | Receipt 3 |
| `// proves` names only driven, asserted ids | The order test names `R-SCHED-44`, and the Owner case's test names `R-SCHED-51`. The table test's declaration is unchanged, because its line is outside G1 |
| No existing `test/` line outside G1 changes | `git diff d7cce1d3 -- test/`: the changed lines are in the order test, in the table test and in the Owner case. The import lines, the helpers and the line in `setAsideThenLabelled` are added lines |
| `npm test` exit 0 at a named commit; only journal after it | `e1750350`, above |
| One journal entry, named as `AGENTS.md` says | This file |

The table test's declaration line is unchanged, so it still names `R-SCHED-44`, `R-SCHED-45`,
`R-SCHED-46`, `R-SCHED-63` and `R-ESCALATE-10`, and not `R-SCHED-47`. The test now asserts
`R-SCHED-47`'s outcome, but the declaration sits on the line above the test, which G1 does not
grant. `R-SCHED-47` stays claimed by the three-pull test.
