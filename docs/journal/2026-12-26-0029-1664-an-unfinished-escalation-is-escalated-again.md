<!-- ABOUTME: Records the change that escalates again an escalation the forge left partly written, with the runs, receipts and test changes its judges read. -->

# #1664 — An unfinished escalation is escalated again

Branch `rigger-1664`, which the topic rule `rigger-{number}` gives. Route, from the kind, the card's
one label `type:change` and `rigger.config.mjs`: maker `engineer` on Claude; judges `reviewer` and
`architect`, both on Codex. Dispatched by Rigger.

## What changed

`pendingEscalation` in `src/workflow/escalation.mjs` reads the card's events and answers the
escalation that may be unfinished, in the four steps of `ARCHITECTURE.md`, "An unfinished
escalation". `unfinishedAnswer` in `src/workflow/next-action.mjs` turns it into the card's answer
before any dispatch, move or merge. `facts.mjs` hands L2 the events, and reads the timeline where
only the label is in doubt. It puts that answer's ordinal in the call's `ordinals`.
`unfinishedEscalation` in `judges.mjs`, which #1663 built for Review alone, is gone: its rule is now
one branch of step 3.

No new L0 fact was needed. The event record and `readIssueTimeline` are reads L0 already makes, and
L3 already hands the record to L2. What changed is which cards get them.

## Host evidence

The card names the timeline of https://github.com/williacj/rigger/issues/1876. I read its comments:
Rigger's escalation comment, `issuecomment-8043540054`, was created at 2026-12-24T19:07:48Z, and the
issue carries `rigger:escalated`. I could not read the label event's own time, because this session
was refused both the timeline API and the page. That the label was listed at 19:07:51Z, after the
comment, is the card's record of that timeline, not my read.

## Failing at the merge base

`npm run proof:diff -- test/judge-dispatch.test.mjs --timeout 900`, at head `0f2bc279` against base
`14ecf576`. The report gives the file no verdict on either side, `skipped or todo named test`,
because the file holds one `todo` diagnostic that predates this change. Each test's outcome and
assertion are still in its `runs.base`, and these are quoted from there. 137 verdicts ran at the
base.

| Row | Subtest | Assertion at the base |
|---|---|---|
| H1, H2 | `the comment refused, exit 0`, `the comment refused, exit 7`, `the move refused, exit 0`, `the move refused, exit 7` | each: `Expected values to be strictly deep-equal: + actual - expected + [] - [ { category: 'ambiguous', reason: 'Which colour?' } ]` |
| H3 | `the comment refused`, `the move refused` | each: `+ reason: 'the forge holds its line of work, rigger-7, so its work would not start from the beginning' - reason: 'Which colour?'` |
| H4 | `the comment refused`, `the move refused` | each: `+ [] - [ { category: 'ambiguous', reason: "card #7's maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-7" } ]` |
| H5 | `the comment refused`, `the move refused` | each: `no agent was dispatched 2 !== 1` |
| H6 | `one open pull request` | `+ reason: 'the forge holds its line of work, rigger-7, so its work would not start from the beginning' - reason: 'role pm exited 7'` |
| H6 | `none` | `+ [] - [ { category: 'ambiguous', reason: 'role pm exited 7' } ]` |
| H7 | `one open pull request` | `+ reason: 'the forge holds its line of work, rigger-7, so its work would not start from the beginning' - reason: 'Which colour?'` |
| H7 | `none` | `+ [] - [ { category: 'ambiguous', reason: 'Which colour?' } ]` |
| B2 | `B2, none` | `+ reason: 'the forge holds no pull request from its line of work rigger-7, open or merged' - reason: 'Which colour?'` |
| B2 | `B2, two` | `+ reason: 'the forge holds more than one open pull request from its line of work rigger-7: #1007, #1008' - reason: 'Which colour?'` |
| D4 (test titled `row D-4`) | `the judge owed`, `every judge sound` | each: `+ [] - [ { category: 'ambiguous', reason: 'Judge reviewer failed twice at head 4444…, acceptance e832…: dispatches …` |

Row T's `row D-4` subtest also fails there, on `+ [ 'reviewer' ] - []`.

## Verification

- `npm test` at `0f2bc279`: 9202 tests, 9200 pass, 0 fail, 2 todo. This entry's commit changes
  neither `src/` nor `test/`.
- `npm run test:host` at `e1b2cf02`: 3226 pass, 2 fail. One was the replay test below, changed in
  `baf7d3c6`. The other was `suite-slot.test.sh passes every check it holds`.
- `npm run test:host -- test/run.test.mjs test/coordinator-suite-slot.test.mjs` with `baf7d3c6`'s
  test change in place: 35 pass, 1 fail, `suite-slot` again.
- `npm run budget:package`: 13982 production lines against 14740.

`suite-slot` is unproved here. It tests `tools/coordinator/`, which this change does not touch. It
failed on different checks in the two runs: `records: cleanup ends a process known only from
child.pid` in the first, and the `absent-ignore` and `absent-signal` ten-second grace and worker
exit checks in the second. That reads as a flake, which is a judgment. It was not run at the base.
`D33` rule 5 asks for a card. This session was refused the issue search, so none is filed from here,
to avoid a duplicate.

## Preflight

`npm run preflight -- 1664` passes `matrix`, `spec-style`, `paths` and `added-timer`. It reported:

- `retired ids`: test titles reading `row D4` as the retired decision. They now read `row D-4`, the
  card's row D4.
- `lands-in`: `test/claim-world.mjs`, `test/network-boundary.test.mjs`,
  `test/run-decisions.test.mjs`, `test/run.test.mjs` and `test/verbs-provision.test.mjs`. These are
  the changes under `D33` rule 3 below, which the acceptance item on existing test lines admits.
- `clean`: the untracked `.claude-tmp/` directory, this session's sandbox scratch. It is in no
  commit.

## Test changes

Four tests seeded a second invocation with a first one whose maker exited 0 and delivered nothing,
over a forge holding no issue for the card. The escalation comment is refused there, so the card is
left with an unfinished escalation, and the second invocation now retries it (row H4) where it
claimed the card again. Each failed at the head unchanged. They were not run separately at the base.
Under `D33` rule 3 each first maker now exits 7, which leaves no escalation. No assertion changed and
none declares a requirement.

| Test | What it checks, still |
|---|---|
| `run-decisions`: a second run claims the cards the first left in the coding column | the redo claim |
| `run-decisions`: a second run writes no L2 transition event for those cards | no transition on a redo |
| `verbs-provision`: a card in the coding column with no pull request gets a fresh workspace | the fresh workspace |
| `run` (host): the executable reports both replay claims on stderr | the claims on stderr and the preserved transitions |

`claimBoard` in `test/claim-world.mjs` takes a `plan` for the stand-in agent. In
`test/network-boundary.test.mjs`, the two inventory entries for the removed `judges.mjs` lines are
replaced by entries for the four lines in `escalation.mjs` that carry a protected name.

`addIssueLabel` in `test/fake-repository.mjs` records its label event in the issue's timeline, under
the card's grant class.

## What each added test catches

All are in `test/judge-dispatch.test.mjs`. Rows that pass at the base hold behaviour #1663 or #1925
already gives, or a control the new rules must not break.

| Test | Defect it catches |
|---|---|
| label-row probe | a refused label on a Review card read as answered |
| rows H1 and H2 | a maker's refused comment or move in Coding forgotten when no pull request is open |
| row H3 | the maker's category and reason replaced by the forge's hold on the line of work |
| row H4 | the loop's delivered-nothing escalation forgotten |
| row H5 | a continuing maker dispatched again over its refused escalation |
| row H6 | a failed role's escalation forgotten |
| row H7 | a refused routing comment never reaching the owner |
| row R | an escalation a role handled sent to the owner as well |
| row Q | an escalation the maker has gone past retried |
| row A | a refused judge-failure label dispatching the judge |
| row A2 | the same, dispatching the second, sound judge |
| rows B1 and B2 | a refused label retried only where exactly one pull request is open |
| row T | a failed timeline read taken as answered, or as a reason to dispatch |
| row C | a retry refused again not retried a second time |
| rows D1 to D3 | a changed head, acceptance or verdict cancelling the retry |
| row D-4 | a card moved to Review by hand judged or merged over the escalation |
| row M | a merged card escalated instead of moved to Done |
| row L | a label added by hand not ending the retry |
| rows K and K2 | an untried label write read as landed |
| rows E, F, G2, E2 | an answered escalation escalated again |
| row N | a card never escalated escalated |
| row N2 | a card awaiting a verdict escalated for an old, answered escalation |

## The second attempt, after the rulings at `231fbcb5`

Both judges returned `needs revision`. The tables and runs above are from the first attempt and
name its heads. This section is current, and supersedes "Verification" above.

### Findings and their fault classes

**The missing architecture bullet.** Class: a passage of the card's prescribed text missing from the
diff. Search: a script that applied each hunk of the card's `diff` block to
`git show 14ecf576:ARCHITECTURE.md`, whitespace collapsed, and compared the result with the head.
The `readIssueTimeline` bullet was missing. After the fix the script printed `equal`.

**A label the board does not show yet.** Class: L2 answers a dispatch or a new escalation for a card
after its facts call read a timeline showing the escalation label. Search:
`grep -rn 'readIssueTimeline|timelineOf|standingEscalation|answeredEscalations|readAnswers' src --include=*.mjs`
(with the alternatives escaped for `grep`), leaving imports, comments, definitions and the L0 read:

| Hit | Ruling |
|---|---|
| `judges.mjs` `standingAnswer` | already withheld |
| `next-action.mjs` `unfinishedAnswer` | instance, fixed |
| `facts.mjs` `answerOf` | instance, older than this card, fixed: it answers `labelUnshown` |
| `facts.mjs` `answersTo` | not one: it reads a skipped card's ordinal and answers no action |
| `facts.mjs` `answersShown` | not one: it records answers; the card's answer comes from the hits above |
| `transitions.mjs`, the two composition reads | left: see below |
| `status-issue.mjs` | not one: Rigger's own status issue, not a card |

The two composition reads in `transitions.mjs` run after L3 has claimed the card and L2 has decided
the dispatch. A label shows there only if it is added during the invocation. Withholding there would
end a claimed attempt, which this card's acceptance does not reach, so it is named here for its own
card.

**Home-directory paths.** Class, as the reviewer named it: assertions that search an escalation
comment for an absolute temporary path without allowing for `~`. The reviewer's search,
`rg -n '\.body\.includes\([^)]*[Pp]ath' test`, finds the two in `once.test.mjs`. It misses a path
held inside a reason, so I also ran `npm test` with `HOME=/private/var`, which puts the suite's
temporary directory under the home directory. It found `environment-retry.test.mjs` too: its
assertions on `reason`, `refused.message`, and the two on `outcome.reason.message`.
`judge-directory.test.mjs` held the one the architect saw. All are fixed. The product is unchanged.

### Test changes since `231fbcb5`

The old fakes recorded no timeline event when a test took the escalation label off a card, so an
answered card looked the same as a board behind its issue.

| File | Change | What it still checks |
|---|---|---|
| `judge-world.mjs`, `fake-repository.mjs` | a label taken off the board is taken off the issue, and its timeline lists it | `1437 B8` and `1663` rows D and I pass with no line of them changed |
| `once.test.mjs`, `setEscalationLabel` | records the removal where the timeline lists the addition | as before |
| `once.test.mjs`, "once and run report the ordinary Owner result…" | both verbs still report the Owner result and both paths, each over its own world; after the label is removed the card is now worked again (`R-WORK-57`) and held on the locked workspace, not escalated again | `R-WORK-56`, `R-WORK-38` |
| `once.test.mjs`, `judge-directory.test.mjs`, `environment-retry.test.mjs` | the expected path or reason is written from `~` | the comment names the path or reason |

`removeLabelByHand` in the fake repository is a `D33` rule 3 change to a fixture, not part of the
card's grant class. No declared requirement was removed.

The added test "1664: a card whose issue carries the escalation label the board does not show yet…"
declares `R-ESCALATE-9` and `R-ESCALATE-10`. All five of its subtests fail at the merge base on an
unwanted dispatch or escalation.

| Source, at `a4bae12b` | Anchor → replacement | Result, `--test-name-pattern 'does not show yet is dispatched nothing'` |
|---|---|---|
| `next-action.mjs` | `return labelUnshown(card);` under `standing.labelled` → `return undefined;` | `killed` |
| `facts.mjs` | `return { labelUnshown: true };` → `return undefined;` | `killed` |

`npm run proof:diff -- test/judge-dispatch.test.mjs` at `a4bae12b` again gives the file no verdict,
for the same `todo` diagnostic. Its base run still fails rows B1 and B2, D-4 and H1 to H7 with the
assertions quoted above.

### Verification

- `npm test` at `a4bae12b`: 9208 tests, 9206 pass, 0 fail, 2 todo. This entry's commit changes
  neither `src/` nor `test/`.
- The same with `HOME=/private/var` at `5a994053`: 9206 pass, 0 fail.
- `npm run test:host -- test/run.test.mjs test/escalation-loop-host.test.mjs test/escalation-once-host.test.mjs test/judge-dispatch-host.test.mjs test/once-host.test.mjs test/loop-host.test.mjs`
  at `5a994053`: 87 pass, 0 fail.
- `npm run budget:package`: 13986 production lines against 14740.
- `npm run preflight -- 1664`: `lands-in` names the test files under `D33` rule 3 above and in "Test
  changes"; `clean` named only this session's untracked scratch.
- `suite-slot` was not rerun and stays as recorded above.

## Mutation receipts

`npm run mutation:receipt` with `--test test/judge-dispatch.test.mjs --timeout 900`, each at head
`0f2bc279`. Each anchor was found once, and the file was restored.

| Source | Anchor → replacement | `--test-name-pattern` | Result |
|---|---|---|---|
| `next-action.mjs` | `is not merged, moved or worked until` → `is neither merged, moved nor worked until` | `1664 row\|label-row probe` | `survived`; 53 verdicts, as unmutated |
| `escalation.mjs` | `if (since.some(makerDispatched)) return undefined;` → `if (false) return undefined;` | `1664 row Q` | `killed`: row Q, `no escalation 2 !== 1` |
| `escalation.mjs` | step 2's `return since.some(…'escalation.route-refused') ? { retry } : undefined;` → `return { retry };` | `1664 row R` | `killed`: both subtests of row R, `no escalation 2 !== 1` |
| `next-action.mjs` | `if (history === undefined \|\| forge.merged.length > 0) return undefined;` → `if (history === undefined) return undefined;` | `1664 row M` | `killed`: row M, `'Owner' !== 'Done'` |
| `next-action.mjs` | `if (standing === undefined \|\| standing.labelled) return undefined;` → `if (standing?.labelled) return undefined;` | `1664 row (E\|F\|G2\|E2\|N2)` | `killed`: rows E, F, G2 and E2, `no escalation 2 !== 1`; row N2 passed |

The first receipt is the `survived` one the `tdd` skill asks of each added test. The one unfixed fact
it changes is the wording of the failed-read refusal, which row T reads: the card fixes that it names
the card and the read, not these words. The other added tests read no unfixed fact: each reads the
recorded category and reason, the column, the label, the comments' category and reason, and the roles
dispatched, all of which the card's table fixes.

## The third attempt, after the ruling at `cfb73f5a`

The `architect` returned `needs revision` and the `reviewer` `sound`. This section holds the current
test change, runs and receipts. The route is unchanged.

### The finding and its fault class

With the Owner card's retry removed, row C threw a `TypeError` while formatting the failure it
expected. So it never reached an assertion about the behaviour it declares. Class, as the
`architect` named it: formatting an absent escalation outcome before an assertion establishes its
presence.

The `architect`'s search, `rg -n 'messagesOf\(' test/judge-dispatch.test.mjs`, at `cfb73f5a`:

| Hit | Ruling |
|---|---|
| 855, the helper's definition | not one: it formats what its caller hands it |
| 882, `commentRefused` | instance, fixed: an added line asserts the failure is there first |
| 1028 | not one: `assert.ok(retried)` precedes it |
| 1166 | not one: `assert.ok(next !== undefined)` precedes it |
| 1398 | not one: it formats only where `failure` is set |
| 1614, row C | instance, fixed |

Across the whole of `test/`,
`git grep -nE 'messagesOf\(|messagesIn\(|\.errors \?\? |\.error\.errors|failure\.errors\.flatMap' -- test`
and
`git grep -nE '(messages|reasonsOf|said|relayMessages|leavesOf|leaves|messagesOf)\(.*escalat|escalat.*(messages|reasonsOf|said|relayMessages|leavesOf|leaves|messagesOf)\(' -- test`
find no other instance on an escalation's outcome:

| Hits | Ruling |
|---|---|
| `judge-dispatch.test.mjs` 812 and 822 | not one: `assert.ok` precedes each |
| `judge-dispatch.test.mjs` 467 to 520, `mixed-judges.test.mjs` | not one: each failure comes from a rejection that fails the test where there is none, and none is an escalation's |
| `loop.test.mjs` 4222 and 6034 | not one: each runs inside `assert.rejects` |
| `returned-acceptance.test.mjs` 259 | not one: its `said` reads the forge's writes, not a failure |
| `hold-notice-loop.test.mjs`, `hold-close-verbs.test.mjs` `relayMessages`, `loop-world.test.mjs` `reasonsOf` | not one: each helper answers an empty list for an absent failure, and none is an escalation's |
| the other hits of the first search | not one: none formats an escalation's outcome |

Row C now asserts the second recorded `review.escalate` before it reads the failure. No line present
at the merge base changed.

### The other class search

`git grep -nE '\.body\.includes\([^)]*[Pp]ath' -- test` finds `once.test.mjs` 1741 and 1787. Both
expect the path from `~`, so neither is an instance.

### Receipts

`npm run mutation:receipt` with `--test test/judge-dispatch.test.mjs --timeout 900`, each at
`f55fdb18`. Each replaced one occurrence of its anchor, and the original run passed. The source is
under `src/workflow/`.

| Source | Anchor → replacement | `--test-name-pattern` | Result |
|---|---|---|---|
| `judges.mjs` | `return coded('escalated', { action: 'escalate', raiser: 'loop', ...standing, …});` → `return undefined;` | `1664 row C:` | `killed`, an assertion: `the card was not escalated again` |
| `next-action.mjs` | `is not merged, moved or worked until` → `is neither merged, moved nor worked until` | `1664\|label-row probe` | `survived`, 59 verdicts in each run |
| `escalation.mjs` | `if (since.some(makerDispatched)) return undefined;` → `if (false) return undefined;` | `1664 row Q` | `killed`: `no escalation 2 !== 1` |
| `escalation.mjs` | step 2's `return since.some(…'escalation.route-refused') ? { retry } : undefined;` → `return { retry };` | `1664 row R` | `killed`: both subtests, `no escalation 2 !== 1` |
| `next-action.mjs` | `if (history === undefined \|\| forge.merged.length > 0) return undefined;` → `if (history === undefined) return undefined;` | `1664 row M` | `killed`: `'Owner' !== 'Done'` |
| `next-action.mjs` | `if (standing === undefined) return undefined;` → the same guard returning an `escalated` answer with reason `repeated an answered escalation` | `1664 row (E\|F\|G2\|E2\|N2)` | `killed`: rows E, F, G2 and E2, `no escalation 2 !== 1` |
| `next-action.mjs` | `if (standing.labelled) return labelUnshown(card);` → `if (standing.labelled) return undefined;` | `does not show yet is dispatched nothing` | `killed`, on an unwanted dispatch or escalation |
| `facts.mjs` | `return { labelUnshown: true };` → `return undefined;` | `does not show yet is dispatched nothing` | `killed`, on an unwanted dispatch or escalation |

The `survived` receipt's changed fact and the reading of the other added tests are as "Mutation
receipts" says.

`npm run proof:diff -- test/judge-dispatch.test.mjs` at `f55fdb18` again gives the file no verdict,
for the same `todo` diagnostic. Its base run fails rows B2, D-4 and H1 to H7 on the assertions
quoted under "Failing at the merge base".

### Verification

- `npm test` at `f55fdb18`: 9208 tests, 9206 pass, 0 fail, 2 todo. This entry's commit changes
  neither `src/` nor `test/`.
- `npm run test:host -- test/run.test.mjs test/escalation-loop-host.test.mjs test/escalation-once-host.test.mjs test/judge-dispatch-host.test.mjs test/once-host.test.mjs test/loop-host.test.mjs`
  at `f55fdb18`: 87 pass, 0 fail.
- `npm run budget:package`: 13986 production lines against 14740.
- `npm run preflight -- 1664` at `2fd17568`: `matrix`, `spec-style`, `retired ids`, `paths` and
  `added-timer` pass. `clean` names only this session's untracked `.claude-tmp/`. `lands-in` names
  these test files, each changed under `D33` rule 3 as "Test changes" and "Test changes since
  `231fbcb5`" say: `claim-world.mjs`, `environment-retry.test.mjs`, `home-path-cases.mjs`,
  `judge-directory.test.mjs`, `judge-world.mjs`, `network-boundary.test.mjs`, `once.test.mjs`,
  `run-decisions.test.mjs`, `run.test.mjs` and `verbs-provision.test.mjs`. `home-path-cases.mjs`
  gains `textFromHome`, a helper for the path assertions that expect `~`.
