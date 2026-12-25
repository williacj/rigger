<!-- ABOUTME: Journal for card #1925: the escalation of a Coding card refused with one open pull request, the Owner card with no owner judge, the tests each defect is caught by, and the receipts. -->

# #1925: a held Coding card with one open pull request is escalated

## Branch and route

`rigger-1925`, which is `rigger-{number}`, the topic rule in `rigger.config.mjs`. The card carries
`type:change` alone. Maker: `engineer` on `claude`. Judges: `reviewer` and `architect`, each on
`codex` by the kind's provider map.

## The change

- `src/workflow/judges.mjs`: a Coding card with a governing critical marker now reaches the
  critical escalation, answered or not. The answered-card ordering above it still reads a ruling
  made before the answer as needing revision. An Owner card with sound agent judges, no owner
  marker and no owner judge in its panel goes to the merge decision.
- `src/workflow/next-action.mjs`: `escalatedHold` is the one escalation for the forge's hold,
  used by the refusals that already escalated and now by the review loop's Coding refusal. A
  hand-labelled Coding card's escalation for that hold is turned back into the refusal.
- `src/workflow/facts.mjs`: a doc comment only. An escalation was already a reason to read the
  owner's answer, so no code there had to change.

The row C3 comment adds "unless an owner's verdict at that head rules otherwise". A card whose
owner asked for revision and whose maker stopped in Coding has that verdict at its head, and
removing the label continues it rather than merging it.

The acceptance names no test fault class, so no class search applies.

## Existing tests changed (`D33` rule 3.3)

Each passed at the base and failed at the head unless changed. All are on the card's list but the
last.

| Test or helper | What it checked | What checks it now |
|---|---|---|
| `judge-answer`, the Coding row table | refusal naming the line, `R-WORK-55` | the same test, expecting escalation; `R-WORK-55` still declared |
| `judge-answer`, wrong provider | refusal, and only two markers read | the same test, expecting escalation |
| `facts-pull`, the Coding row table and `refusedOnTheBoard` | refusal with no forge change | the same test and helper, expecting escalation; no workspace, no line of work changed |
| `facts-pull`, the Coding digest test | an older digest is not continued | the same test, expecting escalation |
| `answered-escalation`, the Coding refusal | the answer is read first | the same test, expecting escalation |
| `set-aside-memory`, `LINE_CLAIMS` and `judgedPull` | a claim from Owner is re-read once and gets no claim | the same cell, its pull request's mergeability now unknown, so the re-read still gets no claim |
| `network-boundary`, two `REVIEWED_SITES` entries | two reviewed source lines | the same two entries, repointed at the lines that now hold those names |

## Added tests and the defect each catches

In `test/coding-line-held.test.mjs`, in the file's order:

| Test | Defect |
|---|---|
| rows C1 to C3 | the refusal stays silent |
| row C4 | a critical ruling is refused, continued for another judge's revision, or escalated as ambiguous |
| row C4a | a ruling made before the answer escalates again, or one after it does not |
| rows C5 to C7 | a card that can continue or wait is escalated |
| hand-labelled, held | a hand-labelled Coding card is escalated for the hold |
| hand-labelled, critical | the hand label suppresses a critical escalation |
| hand-labelled, revision | a maker is dispatched for a hand-labelled card |
| hand-labelled, Review and Owner | the exemption reaches another column |
| rows D1 and D3 | a sound card with no owner judge waits for an owner's marker |
| row D2 | the same wait for a conflicting one |
| the fourth Owner row | the merge route skips the owner's critical marker |
| row D5 | a kind naming the owner merges without the marker |
| row D6 | an edited, unreadable or provider-named owner marker is merged over |
| row D7 | unknown mergeability or a running check is merged, or names no one to wait on |
| row C3, the comment | the comment omits what removing the label does, or removal does not merge |
| owner's needs revision | the new merge route merges over an owner's revision ruling |
| the failed read | the card stays in Coding, or is not freed by removing the label |

## Receipts

All at head `86320d2a`, base `b87311d9`, Node v26.15.1. Each receipt found its anchor exactly once,
ran unmutated, mutated and restored, and recorded equal hashes before and after. The JSON reports
stay outside the tree.

`npm run mutation:receipt`, the behaviour-keeping replacement. In `src/workflow/next-action.mjs`,
`--anchor 'so its work would not start from the beginning`'`, `--count 1`, `--replacement` `'so its
work would not begin again`'`. It changes the wording of the reason, which the card does not fix.

| `--test` | `--test-name-pattern` | Status | Tests in each of the three runs |
|---|---|---|---|
| `test/coding-line-held.test.mjs` | none | `survived` | 52 pass |
| `test/judge-answer.test.mjs` | `escalates it as ambiguous\|wrong provider is escalated` | `survived` | 2 pass |
| `test/facts-pull.test.mjs` | `L2 escalates it\|at an older digest only it is escalated` | `survived` | 8 pass |
| `test/answered-escalation.test.mjs` | `before that refusal is escalated` | `survived` | 1 pass |

The owner's-column tests (D1 to D7 and the needs-revision test) read no fact this replacement
changes. They read the board, the forge and the dispatches, which the card fixes.

Two behaviour-changing replacements, over `test/coding-line-held.test.mjs`:

| Source | Anchor, replaced by | Pattern | Result |
|---|---|---|---|
| `next-action.mjs` | `ready === 'coding' && answer.action === 'escalate'` by `answer.action === 'escalate'` | `never escalated, is escalated as ambiguous` | `killed`: all 5 fail, restored run 5 pass |
| `judges.mjs` | `if (owner === undefined && !namesOwner(panel))` by `if (owner === undefined)` | `waits for the owner` | `survived`: 1 pass |

The second survives because the gate also refuses a merge with no owner verdict where the kind
names the owner, so row D5 holds twice. The D5 test proves the row's outcome and not that branch.

## `proof:diff`

`npm run proof:diff -- <file>` for each of the four files, at the same head and base. Every head run
passed: 52, 158, 26 and 124 tests.

- New tests that fail at the base and pass at the head, so `proves`: the C1 to C3 subtests, the C4
  subtests, the hand-labelled subtests for no pull request, two open and one merged, the
  hand-labelled critical test, both D1 and D3 subtests, row D2, D7's "waits on the forge", the row
  C3 comment test and the failed-read test. A parent test whose only result is its subtests'
  reports `no verdict at the base`.
- New tests that pass at the base, because the card requires no change in their rows: C4a, C5 to
  C7, the hand-labelled rows for one open pull request, hand-labelled revision, hand-labelled
  Review and Owner (`R-ESCALATE-36`, discriminated by the `killed` receipt above), the fourth Owner
  row, D5 (`R-LOOP-11`), D6, D7's two `once` runs and the needs-revision test.
- The five renamed tests in the other three files: `proves`.

## Suites

- `npm test` at `bf8ec9ff`'s content: 8616 pass, 0 fail. Later commits changed one cited id and test
  assertions, and the commit hook ran the touched deterministic files.
- Host: `npm run test:host -- <files>` over the thirteen host-list files that load the changed code
  (the three `escalation-*-host`, `once-host`, `loop-host`, `loop-pull-host`, `loop-world-host`,
  `judge-dispatch-host`, `judge-leftovers`, `merge-activity-host`, `maker-dispatch`,
  `hold-close-verbs`, `in-process-fixtures-host`): 232 pass, 0 fail.
- The whole host tier is unproved here. One run passed the 30-minute foreground bound and was
  stopped with no failure reported before the stop. CI supplies it.
- `npm run preflight -- 1925` at `bf8ec9ff`: `lands-in` passed. `clean` failed on the untracked
  `.claude-tmp/`, which was in the worktree when the session started. `retired ids` failed on an
  `R-WORK-19` and two `D4` labels in lines this card added, fixed in `6572eecb`.

## Declarations (reviewer's ruling at `825c4df6`)

The reviewer found four new product tests with no `// proves` line. Fault class: a test this change
adds, or retitles, that proves a product requirement and declares none. Searches:

- `git show 825c4df6:test/coding-line-held.test.mjs | grep -c '^test('`: 17 tests. Those at lines 142,
  160, 204, 212, 242, 255, 264, 283, 306, 336 and 353 had no declaration.
- `git diff origin/main...HEAD -- <the five other test files> | grep -cE "^\+test\("`: 5 retitled
  tests. Four were declared. `facts-pull`, "at an older digest only it is escalated", was not.

| Test | Declares | `killed` receipt, by its mutation |
|---|---|---|
| row C4a | `R-ESCALATE-34`, `R-ESCALATE-6` | m1, no pre-answer reclassification; m2, every ruling counted as before the answer |
| rows C5 to C7 | `R-CONFLICT-1` (C6) | m5, no Coding conflict continuation |
| hand-labelled, critical | `R-ESCALATE-6`, `R-ESCALATE-36` | m3, the exemption reaches every escalation |
| hand-labelled, revision | `R-SCHED-48` | m13, no hand label recognized |
| row D2 | `R-CONFLICT-1`, `R-ESCALATE-31` | m6, no Owner conflict continuation; m7, no answers given to the maker |
| fourth Owner row | `R-ESCALATE-6` | m8, the owner's critical marker not escalated |
| row D6 | `R-GATE-9` (the provider case) | m9, a named provider accepted |
| row D7 | `R-SCHED-56` (the running check) | m10, checks dropped from the gate |
| `facts-pull`, older digest | `R-ESCALATE-12` | m14, the Coding line refusal not escalated |

Three tests stay undeclared, because I found no requirement row that states what they assert:

- rows D1 and D3: a merge where the kind names no owner judge. `R-LOOP-11` speaks of an owner who
  is named.
- row C3, the comment: the advice in the comment. A declaration of `R-ESCALATE-11` was tried and
  removed: m11, which keeps an answered card escalated, `survived`.
- the owner's needs-revision ruling: no row says that such a ruling continues the maker.

Two other mutations for the hand-labelled revision test `survived` and earn no credit: m4 and m12,
each changing only L2's refusal condition at the pull.

m1 to m13 ran at `d9ff6926`, and m14 at `169ed89b`, base `b87311d9`, each with `--count 1` under
`scripts/mutation-receipt.mjs`. The behaviour-keeping replacement above was rerun: `survived` over
`coding-line-held` at `d9ff6926` and over `facts-pull`'s two patterns at `169ed89b`.

`proof:diff` rerun: `coding-line-held` at `d9ff6926` gives 19 `proves`, 5 parents `no verdict at the
base` and 28 passing at the base, the same rows as above. `facts-pull` at `169ed89b` gives `proves`
for the older-digest test.

The host run above was repeated at `d9ff6926`: the same thirteen files, 232 pass, 0 fail. Later
commits add one comment line to a deterministic test, the matrix and this journal. The whole host
tier stays unproved here.

## Merge of `main` at `dc940671`

Merge commit `d81e3f0b`. `docs/derived/test-matrix.md` conflicted and was regenerated by
`npm run matrix`; Git merged every other file. The receipts and `proof:diff` results above keep
the heads and base they name, and were not rerun.

- `test/network-boundary.test.mjs`: both repointed entries still hold the exact text of
  `src/workflow/next-action.mjs` lines 66 and 255, and the file passes.
- `npm test`, by the commit hook on the merge: 8641 pass, 0 fail.
- Host: the same thirteen files, 232 pass, 0 fail. The three that cover the activities and card
  workflow `main` brought (`activities-host`, `dispatch-activities-host`, `card-workflow-host`):
  36 pass, 0 fail. The whole host tier stays unproved here.

## The pull request and head in the comment (architect's ruling at `dd0266dc`)

The finding: `escalatedHold` passed on the line of work and dropped the open pull request and its
head, so the owner's comment named neither (`ARCHITECTURE.md`, "Escalation"). `main` at
`5a47eb63` was merged first, as `36376d0a`.

Rule: an escalation through `escalatedHold` names the pull request and head this pull read where
exactly one is open, and otherwise neither. The fix is one line there. Search:
`grep -n "escalatedHold(" src/workflow/next-action.mjs`, two callers.

| Caller | What the forge shows | Named |
|---|---|---|
| the review loop's Coding refusal | always one open | yes |
| `removing`, a Ready card | one open, alone or beside a merged one | yes |
| `removing`, any column | none open, or several | no |

Tests, in `test/coding-line-held.test.mjs`, reading the `Pull request:` and `Head:` lines of the
posted comment against the fixture's values:

- C1 to C3 now run under a panel of the reviewer, and of the reviewer and the owner.
- The hand-labelled Review and Owner test now also expects neither line.
- Added: "a Ready card escalated for its line of work names its pull request and head where exactly
  one is open, and none otherwise". Defect: only the Coding caller names them, or one of several
  is named.

Before the fix all twelve C1 to C3 cells and the two Ready cells with one open failed for the
missing lines.

No existing test's expected evidence or comment changed. In `test/network-boundary.test.mjs` the
card's two entries keep their text and reason, with line numbers 67 and 257, and one entry is added
for the new source line, which holds the name `pull`.

At head `6e538cdb`, base `5a47eb63`:

| `mutation:receipt` in `next-action.mjs`, `--count 1` | Result |
|---|---|
| `card.forge.open.length === 1 ?` by `false ?` | `killed`: the twelve C cells and the two Ready cells with one open |
| the same anchor by `card.forge.open.length > 0 ?` | `killed`: the Ready, Review and Owner cells with two open |
| the reason's wording, as in "Receipts" | `survived`: 64 pass in each run |

- `proof:diff`: the twelve C cells and the two Ready cells with one open are `proves`. The other
  Ready cells and the hand-labelled Review and Owner cells pass at the base, where nothing is named.
- The 75 deterministic test files that mention an escalation: 4,156 pass, and 4 fail in
  `network-boundary` for the missing entry. With the entry added, `network-boundary` and
  `coding-line-held` pass, 79 tests.
- Host: the same thirteen files, 232 pass, 0 fail. The whole host tier stays unproved here.

## An escalation whose label never landed (round four's ruling, rows P1 to P10)

Both judges found that C3 could merge after the forge refused the escalation label, since nothing
on the board then says the owner is still to answer. The card's acceptance was revised for it.
`main` at `6aec84cd` was merged first, as `661e72ca`.

- `src/workflow/facts.mjs` reads the issue's timeline once for an Owner card with one open pull
  request and no escalation label, and hands the same outcome to the read of the owner's answer.
- `src/workflow/escalation.mjs`: `standingEscalation` says what that timeline shows.
- `src/workflow/judges.mjs`: `standingAnswer` comes before every other answer for such a card.
- `ARCHITECTURE.md`: the card's three edits, applied as the card gives them.

The retry records no `class`. The comment does not hold the class of the escalation it repeats, and
naming one would be a guess for a critical ruling or a maker's own escalation.

Fault class: an answer for an unlabelled Owner card with one open pull request that is given before
the timeline is asked. Search: `grep -n "reviewAnswer(" src/workflow/*.mjs`. It has two
callers, `answerFor` and `heldWhateverAnswered`, and it asks `standingAnswer` before it answers either.

Existing tests changed (`D33` rule 3.3), each on the card's list:

| Test or helper | Change |
|---|---|
| `facts-pull`, the Owner digest test's helper | its fake forge gains the issue |
| `merge-decided`, the owner-admitted merge's world | its fake forge gains the issue |
| `loop`, L16 | its fake forge gains the issues; the count is 19, one timeline read for each Owner card; the judged figure gains *o* |
| `network-boundary` | one entry added, for the retry's source line |

Tests added to `test/coding-line-held.test.mjs`, each through `once`, and the defect each catches:

| Test | Defect |
|---|---|
| rows P1 to P6 | an escalation the forge took in part is merged, moved or dropped, or repeated after its label landed |
| the label refused twice | the retry happens once only |
| row P7 | a maker's escalation is lost, or repeated without its acceptance item |
| the label removed after a retry | the retry never ends |
| row P8 | a failed timeline read is taken as no escalation |
| row P9 | a label the board does not show yet is ignored |
| row P10 | a label added before the comment is not taken as answered by its removal |

Before the change, 29 of the file's 118 tests failed: P4 and P5 for C1 to C3, the second refusal, P7,
the removal, P8 but for D2, and P9.

`mutation:receipt` over that file at `8256c294`, base `6aec84cd`, `--count 1`:

| Replacement | Result |
|---|---|
| `standingEscalation`: a change of the label no longer clears the comment | `killed`: D1 answered, D2, the removal, P8's answered cells, P10 |
| `standingEscalation`: `return unfinished;` alone | `killed`: P9 |
| `standingEscalation`: the item left out | `killed`: P7's five cells |
| `standingAnswer`: a failed read answered as nothing | `killed`: P8 but for D2 |
| `reviewAnswer`: `standingAnswer` never asked | `killed`: P4 and P5 for C1 to C3, the second refusal, P7, the removal, P8 but for D2, P9 |
| `standingAnswer`: "is not merged, moved or worked until" by "waits until", which the card does not fix | `survived` over the P tests, the two beside them and D7 |

D2 in P8 is refused without this change too, because its maker's dispatch already waited for the
read. C4 in P4 and P5 is escalated afresh without it, from the ruling that still stands.

`proof:diff` at the same head and base, with `--timeout 300` because the file outlasts the default 60
seconds: 76 `proves`, 9 parents `no verdict at the base`, and 33 passing at the base, among them P9
and P5 for an answered C4, where the base escalates or does nothing.

Suites:

- The commit hook at `ece92052`, over the files the change touches: 6,431 pass, 0 fail, 2 todo.
  `loop` was rerun after the last edit to it and passes.
- Host: the thirteen files above and the three for activities and the card workflow, 268 pass, 0
  fail. The whole host tier stays unproved here.

## An answer the Owner read shows is recorded first (round five, ruled at `4bdd4bdb`)

Both judges found one fault. The timeline read of an Owner card saw the owner's removal of the label,
but `answerOf` recorded it only where the next action was a maker, a judge or an escalation. After a
move, a merge, a return or a wait the answer went unrecorded. Where the next read then failed, the
answer's first record came after the judge's `dispatch.start`, so a new critical ruling counted as
older than the answer and a maker ran.

`factsCall` now records each unrecorded answer as soon as that read succeeds, before L2 decides the
card. The decision uses the same outcome. `readAnswers` skips an ordinal the record already names, so
`answerOf` records none twice. A failed read still refuses the card (row P8). `ARCHITECTURE.md`, "An
answered escalation", already asks for the record "whatever its next action", so no text changed.

Fault class: a successful timeline read that shows an answer and lets the card be acted on before the
answer is recorded. Search: `grep -rnE "readIssueTimeline|timelineOf|readAnswers" src`. Beside the
definitions, comments and imports, it finds these reads:

| Read | What comes first |
|---|---|
| `facts.mjs`, `factsCall`, an unlabelled Owner card with one open pull request | the record, on the next statement. This was the fault |
| `facts.mjs`, `answerOf`, any other card whose next action needs the answer | the record: `readAnswers` follows the read, and `decide` runs after the facts call |
| `transitions.mjs`, the settle after a maker, before its judges | the record: `readAnswers` follows the read, and the judges are dispatched after the settle |
| `transitions.mjs`, `composed`, before a maker's dispatch | the record: `readAnswers` follows the read, and the maker starts after it |
| `status-issue.mjs`, the notice's issue | not an instance: it reads a hold's notice, never a card's answer |

The lane's reread before a merge, the activity's reread and `once` all go through the one facts call
`once.mjs` builds. `plan` hands no sink and records nothing.

| Test added | Defect it catches |
|---|---|
| `answered-escalation`, "a critical ruling escalates a card whose answer the pull that moved it out…" | the judges' sequence: the move, the failed read, the critical ruling, then a maker |
| `coding-line-held`, "an owner's card whose timeline shows an answer has it recorded once…" | an action that leaves the answer unrecorded, or records it late or twice |
| `coding-line-held`, "a facts call handed no sink…" | `plan` fails on an answered Owner card |

The second runs sixteen rows: a sound judge (D1, D2 and D7), a judge owed, a revision ruling and
insufficient coverage, each mergeable, conflicting and unknown; then an absent owner's marker, a
critical ruling before the answer, a hand label, and a later escalation whose label never landed. It
reads the record when the first write or second timeline read is asked. Before the change, 13 rows
failed. A sound conflicting card, the older critical ruling and the later escalation passed, because
their next actions already recorded it. In the first test the case with the failed read failed, with
one maker where none may run.

The C3 advice test no longer pins one phrasing. It checks that one sentence names each fact: the sound
judges, the label's removal and the merge, and the `needs-revision` command and the maker.

`mutation:receipt` at `cd779b4f`, base `1ae84cf1`, `--count 1`:

| Replacement | Test | Result |
|---|---|---|
| `factsCall`: the record's condition by `false` | sixteen rows | `killed`: the same 13 rows |
| the same | the critical ruling | `killed`: the case whose read fails |
| `readAnswers`: every ordinal recorded each time | sixteen rows | `killed`: all sixteen |
| `factsCall`: `answers.sink` with no fallback | no sink | `killed` |
| C3's advice: the sentence on the label's removal left out | C3's advice | `killed` |
| C3's advice: "All agent judges are sound…", "Once the owner removes the escalation label, Rigger merges…" | C3's advice | `survived` |

No rewording receipt exists for the three added tests. They read the event's name and ordinals, the
card's column, label, category line and makers, and the action's name and pull request, all fixed by
`ARCHITECTURE.md` or the requirements.

`proof:diff` at the same head and base, `--timeout 300`:

| File | Proves | Pass at the base | No verdict at the base |
|---|---|---|---|
| `coding-line-held` | 91 | 34 | 11 |
| `answered-escalation` | 2 | 124 | 1 |

The base there is `main`, which has no timeline read of an Owner card. At `main` the first test's case
with every read succeeding passes.

Suites:

- The commit hook at `bb036fef`: 5,175 pass, 0 fail, 2 todo. With `main` merged at `1ae84cf1`,
  `b660bab2`: 7,583 pass, 0 fail, 2 todo.
- Host at `cd779b4f`: the sixteen files above, 268 pass, 0 fail. The whole host tier stays unproved here.
- `npm run budget:package`: 13,676 production lines of 13,980.
- `test/answered-escalation.test.mjs` at `eb277d77`: 127 pass, 0 fail.

A side effect: an answered, unlabelled Owner card with one open pull request now makes L2 read the
event record, whatever the card's next action. A record that cannot be read, such as one holding a
damaged line, then stops the whole pull, and `rigger plan`. The merge base does not stop there. A
Review card with one open pull request already stops both the same way. A temporary probe through
`once`, over a record with a line that is not JSON, stopped with exit 1 for each card, naming the
line, and did not merge. For `plan` this comes from reading `src/cli/plan.mjs`, which reports the
same failure.
