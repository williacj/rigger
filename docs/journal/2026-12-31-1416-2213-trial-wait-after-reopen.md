<!-- ABOUTME: Card 2213's journal: the hour after the owner reopens admission during a trial, a later-given reset time on the status issue, the -beside- name, its rows and its evidence. -->

# #2213 — After the owner reopens admission during a trial, the next undated limit waits an hour

Route: branch `rigger-2213`, by the topic rule `rigger-{number}` in `rigger.config.mjs`. The kind is
`change` (label `type:change`). The maker is `engineer` (claude), by hand in the coordinator's
session, and the judges are `reviewer` and `architect` (codex), as the `change` kind routes a claude
maker. The change to `ARCHITECTURE.md` needs the owner's marker at merge (`D37` rule 7). The merge
base is `d2efe5bb`, the merge of #2218's pull request.

## What changed

- **Which closers double the wait** (Delta 1, `admission.mjs`). `doubles` counts a closer only where
  it is a trial's refusal with no reset time after an earlier closer of its provider with none. The
  earliest of a provider's undated closers never doubles. So once the owner's close removed the
  closers before a trial's refusal, that refusal's limit waits an hour. `waited` computes the wait
  from `doubles`, and `limitsAt` uses it.
- **Which refusals are quiet** (Delta 1). `refusedAgain` holds only where the refusal doubles and an
  earlier closer doubled too. A refusal with a reset time is never quiet, and neither is the first
  trial refused after the owner's reopening.
- **When the trial card comes** (`R-SCHED-177`, row 6). `trialAt` gives, for a trial's refusal with
  a reset time that leaves an undated limit holding admission, the latest of every reset time and
  each provider's wait. `status-issue.mjs` says "Rigger admits one trial card at <time>, and admits
  cards again once that card's dispatch on <provider> meets no usage limit" where it is given, in
  the comment and in a new issue's body. `loop.mjs`'s `noticed` and `activities.mjs`'s `quietly`
  hand it.
- **The `-beside-` name** (Delta 2, as the architect's third ruling amends it). `admission.mjs`
  reads and makes `hold-<id>-issue-<n>-beside-<h>.json`. In step 4, a trial's refusal reads the
  picked issue's timeline first. Where it owes no comment, L2 finds the hold `<h>` whose notice is
  the latest on the issue, the opening or a comment, by `latestNotice`. Where no labelled close
  follows that notice, L3 renames the closer `-issue-<n>-beside-<h>` and L2 writes nothing;
  otherwise it is renamed `-issue-<n>` and comments. Following, only a `-beside-` closer borrows a
  notice, `<h>`'s alone, read from the issue, so which closers the directory lists changes nothing
  (rows 9f, 9g, 9h). A refusal whose owed comment failed is `-issue-<n>`: it is followed as its own
  notice, commented at the next trigger, and lifted only by a close after that comment (rows 9 to
  9d). L3 no longer hands L2 `beside`.
- **A trial's wording once the owner's close has lifted the limit** (row 6g). A trial's refusal with
  a reset time follows the status issues before its own notice, in `loop.mjs`'s settle and in
  `activities.mjs`'s hold notice, so the holds a close of the owner's followed are gone before
  `trialAt` counts them. A trigger follows a limit's closer with a reset time last, and each call
  counts the closers left as it starts.
- **A later limit after the announced time** (row 6d, the other order). `trialAt` also gives the time
  for a closer after a trial's refusal with a reset time, so that closer's notice says the later
  time it moves the trial to.
- **One clock reading in `follow`** (round 3's first finding). The closers `follow` notifies and
  those it resets are decided from one reading of the clock, so none crosses its reset time during
  the forge reads and is removed without its notice.
- **Where L3 hands `quiet`.** `loop.mjs` hands `quiet` only for a closer that names no issue; L2
  reads the rest from the closer's name, as "Lands in" says.
- **`ARCHITECTURE.md`**: the pinned blocks, in the third ruling's text, and "Budgets".

## The rows

`npm run budget:package`, summed by directory as #2218's journal sums it, at `031d52a3`, the head this
journal is committed with, after round 4's fixes. Under the owner's ruling at 2213#8263127714 the
gate's row gives 5 lines to L1's; under 2213#8255246183, ratified again for round 4 at
2213#8266647218, the L2 and L3 rows rise to their counts rounded up to the next five:

| Row | Merge base `d2efe5bb` | Measured at the head | Row at the base | Row at the head |
|---|---|---|---|---|
| L0, `src/substrate/` | 4,217 | 4,217 | 4,220 | 4,220 |
| L1, `src/execution/` | 2,121 | 2,121 | 2,120 | 2,125 |
| L2, `src/workflow/` without `gate.mjs` | 2,392 | 2,397 | 2,395 | 2,400 |
| The gate, `gate.mjs` | 43 | 43 | 50 | 45 |
| L3, `src/scheduling/` | 3,271 | 3,290 | 3,280 | 3,290 |
| L5, `src/observation/` | 529 | 529 | 530 | 530 |
| L6 | 0 | 0 | 0 | 0 |
| CLI and config | 3,189 | 3,189 | 3,190 | 3,190 |
| Package | 15,762 | 15,786 | 15,785 | 15,800 |

The rows sum to 15,800. L2's row rises by 5 against its cap of 30, L3's by 10 against its cap of
20, and the package row, the sum of the others, by 15 against its cap of 50. One dated paragraph
under "Budgets" cites the rulings and gives the counts. L3 measured 3,281 at `20a37f4a`, 3,283 at
`e58b1315`, 3,282 at `2d893297` and 3,291 at `03a94f27`; L2 2,395 at `2d893297` and 2,385 at
`920944cc`.

## Test lines changed

Each line below is an existing line this card changes outside the tests it adds. Each is in "Lands
in", and each is reached by `D33` rule 3: the test is one the acceptance names, or it passes at the
merge base and fails at the head unless changed.

- `test/network-boundary.test.mjs`: its inventory follows the `status-issue.mjs` and `loop.mjs`
  lines this card changes:
  - `holdBody`'s signature, `followed`'s comment, the timeline read, `written`'s comment and
    `openIssue` take the head's text;
  - `followed`'s permission read keeps its text at its new line, and the opener's permission read
    and the picked issue's read in `written` are added;
  - the entries for `noticed`'s `const listed = issueState?.listed ?? closers;` and for `follow`'s
    notice call handing `listed` are removed, as those lines no longer hand the trigger's listing.

  The test asserts the same property: every protected mention sits on a reviewed line.
- `test/loop-admission-observer.mjs` line 18 re-exports `trialAt`, which `loop.mjs` now imports from
  `admission.mjs`. Without it, every test that loads `loop.mjs` through the observer fails to load.
- `test/activities-world.mjs` line 11 also imports `trialAt`, for the added `sharedQueue` helper.
- `test/usage-limit.test.mjs`, the test beginning "a trial's dispatch that meets a limit with a reset
  time is governed by that time": its callback takes `t`, so that it can hold the subtest "probe
  dated second refusal" the acceptance names. Its assertions are unchanged.

No assertion that runs Rigger changes, and no test is deleted. Row 4c's allowance, to reverse
#2133's assertion that such a refusal is quiet, was not used: no existing test that passes at the
merge base fails at the head, as "`npm run proof:diff`" shows.

## The added tests, and the defect each catches

`test/usage-limit.test.mjs` runs v0's loop with the injected clock. Each test claims the
requirements the acceptance gives its row.

| Test | Defect it catches |
|---|---|
| "rows 1a to 4b…", subtests 1a, 1b, 2, 3, 4a, and 4b at 3,599,999 and 3,600,000 ms | the trial mark of a refusal after the owner's reopening doubles the wait, so no trial comes at the hour |
| "row 4c…" | the first refusal after the reopening never doubles, so the next waits an hour, not two; or that next refusal stays quiet |
| "row 4d…" | a second provider's limit is left out of the wait |
| "row 5…" (guard) | a run of refusals with no reopening stops doubling |
| "row 6…", "row 6b…", "row 6c…" | a reset time a trial's refusal first gives is never named on the status issue, or the text does not say one trial card comes then |
| "row 6d…" | the issue names the reset time while another limit's wait ends later |
| "row 6e…" (guard) | the refusal after the reset time comments, or the wait after it is not 4 hours |
| "row 6f…" | a refused comment naming the time is not made again at the next trigger |
| "row 8…" (guard) | the second undated refusal comments |
| "row 8, two providers…" | another provider's refused trial makes the first trial refused on Claude quiet, attached `-beside-` with no comment |
| "row 6d…", subtest "the other limit met after the refusal's comment named the reset time" | a limit met after the refusal's notice moves the trial later, and the issue still names the earlier time |
| "row 6f…", subtests "the next trigger 0 ms / 1000 ms before the reset time, which passes while it reads the issue's state" | the reset time passes during `follow`'s forge read, and the reset removes an unattached refusal without its notice |
| "row 6g…", subtests "as row 1a", "as row 1b", "as row 9", and "as row 9, the owner closing and reopening the issue after the refusal" | the trial wording counts the limit the owner's close lifted, so the issue says a trial card comes at the reset time, though admission reopens then |
| "rows 1a to 4b and 9g…", subtest "row 9g…" | another provider's comment after the owner's close and reopen lets a later refusal lean on notices from before the close, and be lifted by it |
| "row 9f…", one subtest for each route | the `-beside-` closer's borrowed notice is lost once the closers before it are gone, by a failed read, a restart or a clearance |
| "row 9h…" | step 4 reads only comments, not the opening, for the latest notice |
| "row 9…" | a refusal whose owed comment failed borrows the earlier holds' notices, so the owner's earlier close lifts it |
| "rows 9b, 9c and 9d…", subtests 9b, 9c and 9d | a second comment after a restart; a close after the comment that does not lift the hold; an older close that does |
| "row 9e…" (guard) | the owner's close after a quiet refusal lifts only one hold |
| "probe owner 0 prior, comment failed false", "probe owner 1 prior, comment failed false", "probe owner 1 prior, comment failed true" | the round-3 reviewer's timelines on PR #2210: the hour after the owner's reopening, and a failed comment's hold |
| "probe dated second refusal" | the round-3 reviewer's timeline: the reset time on the issue |

`test/dispatch-activities.test.mjs` and `test/activities.test.mjs` run the settle activities under
Temporal's mock activity environment, over one admission handle shared with the engine. Each runs
for a maker and a judge, and for a routed role:

| Test | Defect it catches |
|---|---|
| "row 1a: a maker's and a judge's settle…" | the settle's refusal stays quiet after the reopening, or its limit waits two hours |
| "rows 6 and 6b: a maker's and a judge's settle…" | the settle's notice leaves out the reset time and the trial card |
| "row 6f: a maker's and a judge's settle…" | the engine's follow does not make the refused comment again |
| "row 8: a maker's and a judge's settle…" | the settle attaches a second undated refusal as `-issue-`, or comments |
| "rows 9 and 9c: a maker's and a judge's settle…" | the settle's refusal after the owner's close borrows the earlier notices, or a close after the comment does not lift it |
| "row 6g, as rows 1a and 9: a maker's and a judge's settle…" | the settle's notice counts the limits the owner's close lifted, made at once or retried |
| "row 9g: a maker's and a judge's settle…" | a later refusal leans on notices from before the owner's close |
| "rows 1a, 6, 6b, 6f, 6g, 8, 9 and 9c: a routed role's settle…" | a routed role's settle answers otherwise than a maker's |

## Readings

- "Earlier", in `doubles` and `refusedAgain`, is `time <=` with a different id. Existing tests link
  closers saved at the same instant, and they keep passing only with `<=`.
- `trialAt` is undefined where no undated limit is left, or where a closer that is not a limit's
  stands. With no undated limit, the reset time alone governs, which the existing text says; with a
  hold after failures, admission waits on the owner, and no trial card comes.
- Row 4b's check one millisecond before the hour runs in its own world, because a trigger then would
  be row 4a's.
- The activity tests stand in for the engine's follow through `sharedQueue` in
  `test/activities-world.mjs`. Row 1a's wait is checked with `limitsAt`, after the earlier closers
  are removed on the shared handle as the owner's close does.

## Evidence

The heads: `6679ec15` holds the code and tests; `b64bc44a` the names block as the card now pins it.
`ecd0a888` rewraps that block within 100 columns. It also names `beside` in `statusNotice`'s
comment on the renames it yields and in `rename`'s error text, which no test reads beyond its first
words. The last commit adds this journal alone.

### Mutation receipts

`npm run mutation:receipt` at `6679ec15`. Each mutant was killed, and each test passed unmutated.

1. **The earliest undated closer never doubles.** In `waited`, `its.filter((closer) => doubles(closer,
   its))` became `its.filter(({ limit }) => limit.trial)`. Against `test/usage-limit.test.mjs`,
   "^rows 1a to 4b": killed. Rows 1a, 1b, 2, 4a and 4b at the hour failed, as "one trial at 1 h, 2
   !== 3".
2. **Quiet only where the refusal doubles and is undated.** `refusedAgain`'s first term,
   `doubles(closer, closers)`, became `closer.limit?.trial === true`. Against "^row (4c|6|8)":
   killed. Rows 6, 6b, 6d and 6f failed, their issue text lacking "one trial card at <time>".
   - Its second term, `doubles(other, closers)`, became `other.limit?.trial`. Against "^row 4c":
     killed, as "the refusal comments on the status issue".
3. **Only a `-beside-` closer borrows the other holds' notices.** In `followed`, `own.reached ||
   !closer.beside ? own` became `own.reached || false ? own`. Against "^(row 9|rows 9b)": killed.
   Row 9 and row 9c failed as "no trial at the next trigger, 4 !== 3", and row 9d as "the hold stands,
   'open' !== 'closed'".
4. **Step 4 names a trial's refusal that owes no comment `-beside-<n>`.** In `written`,
   `renamed(silent ? 'beside' : 'issue', number)` became `renamed('issue', number)`. Against
   `test/dispatch-activities.test.mjs`, "^row 8": killed, for a maker and for a judge, the closer
   named `hold-<id>-issue-30.json` where `hold-<id>-beside-30.json` was expected.

5. **Quiet only after a doubling refusal of its own provider.** Added after the pre-round-1
   attacker's finding on PR #2236. At `0ae808a1`, `refusedAgain`'s check `other.limit?.provider ===
   closer.limit.provider` was removed. Against "^row 8": killed. "row 8, two providers…" failed, as
   "Claude's first refused trial comments on the status issue".

6. **An owed notice reaches the issue at the trigger that resets its closer** (round 1, B). At
   `e58b1315`, `follow`'s loop over the closers became `of resets ? [] : listed.closers`, so a
   trigger at a reset time follows no notice, as the reset-first order did. Against "^row 6f":
   killed. Its subtest "the next trigger at the reset time…" failed: the issue lacked "one trial
   card at 2026-12-25T22:00:00.000Z".

Receipts 7 to 11 ran at `e58b1315`, against the settle tests on one handle (round 1, C) and row 4a's
one invocation (round 1, A). "D" is `test/dispatch-activities.test.mjs`, "^rows 6 and 6b" or "^rows 9
and 9c", for a maker and a judge; "R" is `test/activities.test.mjs`, "^rows 1a, 6", the routed role.

7. **A changed reset time is said after an earlier one was announced.** The architect's mutant:
   `const silent` also held where `trialAt` is given and the timeline holds a comment with "one
   trial card at ". D: killed, maker and judge, "row 6b". R: killed, "row 6b".
8. **The close check in step 4.** `const silent = quiet && !closedSince(status, timeline)` became
   `const silent = quiet`. D: killed, maker and judge, the refusal named `-beside-30` where
   `-issue-30` was expected. R: killed, the same.
9. **The earliest undated closer never doubles.** In `waited`, the filter by `doubles` became the
   filter by the trial mark. D: killed, maker and judge, "row 9: a trial at the hour, with no close
   after the comment". R: killed, rows 1a and 9.
10. **Only a `-beside-` closer borrows.** `own.reached || !closer.beside ? own` became `own.reached ?
    own`. D: killed, maker and judge, "row 9: the follow comments, 0 !== 1": the refusal borrowed
    the earlier holds' notices, which the owner's close followed, and was lifted. R: killed, the
    same.
11. **Row 4a's trial is the refusing invocation's.** `if (answers) held = undefined;` became
    `if (answers) held = { card: -1, providers: [] };`, a trial slot left held. Against
    `test/usage-limit.test.mjs`, "^rows 1a to 4b": killed, "row 4a…", "one trial at the hour,
    2 !== 3".

12. **An unnamed hold that resets has its notice made first** (round 2, A). At `85f82e78`,
    `follow`'s skip became `if (kind !== 'hold' || issue === undefined) continue;` again, so a
    closer naming no issue is left to the reset. Against "^row 6f": killed. The subtest with
    `readIssueTimeline` refused failed: the issue lacked "one trial card at
    2026-12-25T22:00:00.000Z".

Receipts 14 to 16 and 18 to 20 ran at `03a94f27`, and 13, 17 and 21 at `031d52a3`, on round 4's fixes. "U" is
`test/usage-limit.test.mjs`, "D" `test/dispatch-activities.test.mjs`, "R" `test/activities.test.mjs`.

13. **One clock reading in `follow`** (round 3's first finding). The reset's
    `limitsAt(listed.closers, at)` became `limitsAt(listed.closers, now())`. U, "^row 6f": killed,
    "the next trigger 1000 ms before the reset time…", "the reset removed the closer without its
    notice".
14. **A `-beside-` closer borrows `<h>`'s notice.** `followed`'s borrow became `const { closed,
    reached } = own;`. U, "^row 9[efh]": killed, row 9e and each route of row 9f, "'closed' !==
    'open'".
15. **No close after the notice leaned on.** `latestNotice`'s line `if (entry.kind === 'closed' &&
    labelled) latest = null;` was removed. U, "^rows 1a to 4b and 9g": killed, "row 2", "the
    refusal's notice is made".
16. **The opening counts as a notice.** `let latest = opened;` became `let latest = null;`. U, "^row
    9h": killed, "the second refusal adds no comment".
17. **The settle follows the issues first, in the loop.** `? await follow() : {};` became `? {} :
    {};`. U, "^row 6g": killed, as rows 1a and 1b, "no trial card is said to come at the reset
    time". As row 9, the comment retried at the next trigger is right without it.
18. **The settle follows the issues first, in the activity.** `following`'s condition became
    `false`. D, "^row 6g": killed, maker and judge, at once and retried. R, the routed rows test:
    killed, both 6g subtests.
19. **A later closer says the later time.** `trialAt`'s check `refused.some(({ time }) => time <=
    closer.time)` became `refused.some(({ id }) => id === closer.id)`, the refusal's own notice
    alone. U, "^row 6d": killed, "the status issue says the later time".
20. **The name records `<h>`.** `rename`'s suffix became empty. D, "^row 8": killed, maker and
    judge, the closer named `-issue-30.json` where `-issue-30-beside-abc123.json` was expected.
21. **A dated limit's closer is followed last.** `follow`'s sort was reversed, so such a closer is
    followed first. U, "^row 6g": killed, "as row 9, the owner closing and reopening the issue after the
    refusal", "no trial card is said to come at the reset time". Removing the sort leaves the order to the directory
    listing, which a test cannot fix, so the reversed order is the mutant.

### `npm run proof:diff`

`npm run proof:diff -- <file> --timeout 1800` ran once per test file, at head `b64bc44a` against
merge base `d2efe5bb`, through the coordinator's suite slot: the deterministic files four at a
time, then the host files one at a time.

**Which files.** Every test file that reaches one of the four changed modules through what it
loads, followed to the end: `loop.mjs`, `activities.mjs` and `admission.mjs` in `src/scheduling/`,
and `status-issue.mjs` in `src/workflow/`. "What it loads" covers static and dynamic imports, `new
URL(…)` paths, and quoted `src/`, `test/` or `scripts/` module paths, as #2218's journal counts
them. That gives 322 files: 250 deterministic, and 72 host, which `test/suite.sh` lists in its
host tier.

**The tool's answer.** Across all 322 files, no test that passes at the merge base fails or is
missing at the head.

| Tier | Files | Tests at the head | Passing at the base, failing or missing at the head | Tests the tool says prove |
|---|---|---|---|---|
| Deterministic | 250 | 11,347 | 0 | 24 |
| Host | 72 | 3,145 | 0 | 0 |

The 24 that prove are 19 in `usage-limit`, 4 in `network-boundary` and 1 in `build-test-matrix`.

**Where a base run fails or gives no verdict**, it is only because the head's test files cannot run
against the base's source:

- Each file that loads `test/activities-world.mjs` or `test/loop-admission-observer.mjs` fails to
  load at the base. At the head both helpers import `trialAt`, which the base's `admission.mjs`
  does not export. The tool's reason for each is `SyntaxError: The requested module
  '../src/scheduling/admission.mjs' does not provide an export named 'trialAt'`. These are
  `activities`, `card-compose`, `card-decide`, `dispatch-activities`, `finished-directory`,
  `merge-activity`, `refused-merge`, `scratch-ends` and `scratch-removal` among the deterministic
  files. Among the host files they are `activities-host`, `card-workflow-host`,
  `dispatch-activities-host` and `merge-activity-host`. In `hold-notice-loop` and
  `hold-close-verbs`, only the tests that load `loop.mjs` through the observer fail.
- `network-boundary`: four tests fail at the base because the head's inventory names the head's
  source lines. All four pass at the head.
- `build-test-matrix`: "this repository holds a matrix that is current" fails at the base, whose
  `docs/derived/test-matrix.md` does not list the head's tests.
- `usage-limit`: 23 tests fail at the base, each one this card adds or one holding a subtest it
  adds. They are the four probes, rows 1a, 1b, 2, 4a, 4b at the hour, 4c, 4d, 6, 6b, 6c, 6d, 6f, 9,
  9c and 9d, and the four tests holding failing subtests. The tool gives those four tests no verdict
  at the base, for "subtests failed". The rows that pass at the base are the guards the card names,
  3, 5, 8 and 9e, and 6e, 9b and 4b one millisecond before the hour, where the base's longer wait
  admits no trial either.

**Where the tool gives no verdict on either side**, the file holds a skipped or todo test, with the
same outcomes at the base and at the head. These are `judge-dispatch`, `loop-world` and
`verdict-world` among the deterministic files, and the live and contract files among the host
files, which skip on this host.

The tables give each file's run status and outcomes on both sides. `<tree>` stands for the tool's
temporary worktree.

#### Deterministic files

| File | Base run | Head run | Base outcomes | Head outcomes | Passing at the base, failing or missing at the head | Proves | Base no-verdict reason |
|---|---|---|---|---|---|---|---|
| `test/acceptance-first.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/acceptance-history.test.mjs` | pass | pass | 11 pass | 11 pass | 0 | 0 |  |
| `test/acceptance-merge.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/activities.test.mjs` | no verdict | pass | 0 | 56 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/admission-events.test.mjs` | pass | pass | 12 pass | 12 pass | 0 | 0 |  |
| `test/admission-read.test.mjs` | pass | pass | 20 pass | 20 pass | 0 | 0 |  |
| `test/admission-rename.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/admission-write.test.mjs` | pass | pass | 35 pass | 35 pass | 0 | 0 |  |
| `test/answered-escalation.test.mjs` | pass | pass | 132 pass | 132 pass | 0 | 0 |  |
| `test/answered-skip.test.mjs` | pass | pass | 51 pass | 51 pass | 0 | 0 |  |
| `test/attempt-decided-context.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/attempt.test.mjs` | pass | pass | 33 pass | 33 pass | 0 | 0 |  |
| `test/bare-mkdtemp-check.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/blocked-cards.test.mjs` | pass | pass | 16 pass | 16 pass | 0 | 0 |  |
| `test/blocked-clock.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/blocked-overlap.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/blocked-plan.test.mjs` | pass | pass | 10 pass | 10 pass | 0 | 0 |  |
| `test/browser.test.mjs` | pass | pass | 8 pass | 8 pass | 0 | 0 |  |
| `test/build-test-matrix.test.mjs` | fail | pass | 61 pass, 1 fail | 62 pass | 0 | 1 |  |
| `test/card-check.test.mjs` | pass | pass | 55 pass | 55 pass | 0 | 0 |  |
| `test/card-compose.test.mjs` | no verdict | pass | 0 | 23 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/card-decide.test.mjs` | no verdict | pass | 0 | 1 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/card-local-answer.test.mjs` | pass | pass | 32 pass | 32 pass | 0 | 0 |  |
| `test/card-steps.test.mjs` | pass | pass | 36 pass | 36 pass | 0 | 0 |  |
| `test/census-retention.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/check-host-declarations.test.mjs` | pass | pass | 34 pass | 34 pass | 0 | 0 |  |
| `test/ci-host-record.test.mjs` | pass | pass | 46 pass | 46 pass | 0 | 0 |  |
| `test/ci-host-report.test.mjs` | pass | pass | 50 pass | 50 pass | 0 | 0 |  |
| `test/ci-policy-fixtures.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/ci-proof-source.test.mjs` | pass | pass | 103 pass | 103 pass | 0 | 0 |  |
| `test/ci-run-cancellation.test.mjs` | pass | pass | 50 pass | 50 pass | 0 | 0 |  |
| `test/ci-source-pins.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/claims.test.mjs` | pass | pass | 38 pass | 38 pass | 0 | 0 |  |
| `test/claude-sweep-home.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/cli.test.mjs` | pass | pass | 19 pass | 19 pass | 0 | 0 |  |
| `test/clock-arming.test.mjs` | pass | pass | 68 pass | 68 pass | 0 | 0 |  |
| `test/clock-card-forge.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/clock-card.test.mjs` | pass | pass | 13 pass | 13 pass | 0 | 0 |  |
| `test/clock-config.test.mjs` | pass | pass | 26 pass | 26 pass | 0 | 0 |  |
| `test/clock-firing.test.mjs` | pass | pass | 144 pass | 144 pass | 0 | 0 |  |
| `test/clock-shutdown-probes.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/closed-before-refill.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/closed-card-directories.test.mjs` | pass | pass | 74 pass | 74 pass | 0 | 0 |  |
| `test/coding-line-held.test.mjs` | pass | pass | 136 pass | 136 pass | 0 | 0 |  |
| `test/command-gate.test.mjs` | pass | pass | 76 pass | 76 pass | 0 | 0 |  |
| `test/config-absent.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/config-maker.test.mjs` | pass | pass | 14 pass | 14 pass | 0 | 0 |  |
| `test/config-pin.test.mjs` | pass | pass | 19 pass | 19 pass | 0 | 0 |  |
| `test/config-read-once.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/config-unrenderable.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/config.test.mjs` | pass | pass | 134 pass | 134 pass | 0 | 0 |  |
| `test/confirmation.test.mjs` | pass | pass | 47 pass | 47 pass | 0 | 0 |  |
| `test/contain-now.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/coordinator-fixtures.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/coordinator-sweep-decisions.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/data-ref.test.mjs` | pass | pass | 40 pass | 40 pass | 0 | 0 |  |
| `test/descendant-tracker.test.mjs` | pass | pass | 116 pass | 116 pass | 0 | 0 |  |
| `test/description-answer.test.mjs` | pass | pass | 936 pass | 936 pass | 0 | 0 |  |
| `test/dispatch-activities.test.mjs` | no verdict | pass | 0 | 123 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/dispatch-stop.test.mjs` | pass | pass | 11 pass | 11 pass | 0 | 0 |  |
| `test/doc-reference-check.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/doctor-temporal.test.mjs` | pass | pass | 11 pass | 11 pass | 0 | 0 |  |
| `test/doctor.test.mjs` | pass | pass | 141 pass | 141 pass | 0 | 0 |  |
| `test/document-checks.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/drain-push.test.mjs` | pass | pass | 20 pass | 20 pass | 0 | 0 |  |
| `test/emptying.test.mjs` | pass | pass | 163 pass | 163 pass | 0 | 0 |  |
| `test/environment-retry.test.mjs` | pass | pass | 203 pass | 203 pass | 0 | 0 |  |
| `test/escalation-causes.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/escalation-note.test.mjs` | pass | pass | 25 pass | 25 pass | 0 | 0 |  |
| `test/escalation-role.test.mjs` | pass | pass | 28 pass | 28 pass | 0 | 0 |  |
| `test/escalation-route.test.mjs` | pass | pass | 16 pass | 16 pass | 0 | 0 |  |
| `test/event-envelope.test.mjs` | pass | pass | 26 pass | 26 pass | 0 | 0 |  |
| `test/exit-budget.test.mjs` | pass | pass | 36 pass | 36 pass | 0 | 0 |  |
| `test/exit-read-bound.test.mjs` | pass | pass | 10 pass | 10 pass | 0 | 0 |  |
| `test/facts-pull.test.mjs` | pass | pass | 26 pass | 26 pass | 0 | 0 |  |
| `test/failed-maker.test.mjs` | pass | pass | 62 pass | 62 pass | 0 | 0 |  |
| `test/failures.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/fake-board.test.mjs` | pass | pass | 17 pass | 17 pass | 0 | 0 |  |
| `test/fake-gh.test.mjs` | pass | pass | 54 pass | 54 pass | 0 | 0 |  |
| `test/fake-host.test.mjs` | pass | pass | 27 pass | 27 pass | 0 | 0 |  |
| `test/finished-directory.test.mjs` | no verdict | pass | 0 | 117 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/fixture-lifetime.test.mjs` | pass | pass | 16 pass | 16 pass | 0 | 0 |  |
| `test/foreground-suite-settle.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/forge-adapter.test.mjs` | pass | pass | 20 pass | 20 pass | 0 | 0 |  |
| `test/forge-app.test.mjs` | pass | pass | 19 pass | 19 pass | 0 | 0 |  |
| `test/forge-blockers.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/forge-board-owner.test.mjs` | pass | pass | 10 pass | 10 pass | 0 | 0 |  |
| `test/forge-board-sharing.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/forge-contract.test.mjs` | pass | pass | 116 pass | 116 pass | 0 | 0 |  |
| `test/forge-facts.test.mjs` | pass | pass | 31 pass | 31 pass | 0 | 0 |  |
| `test/forge-issue-state.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/forge-priority.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/forge-read.test.mjs` | pass | pass | 108 pass | 108 pass | 0 | 0 |  |
| `test/forge-status-issue-writes.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/forge-status-reads.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/forge-timeline.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/forked-repository-paths.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/gate-check.test.mjs` | pass | pass | 43 pass | 43 pass | 0 | 0 |  |
| `test/gate-closure.test.mjs` | pass | pass | 29 pass | 29 pass | 0 | 0 |  |
| `test/gate-event-pairs.test.mjs` | pass | pass | 11 pass | 11 pass | 0 | 0 |  |
| `test/gate.test.mjs` | pass | pass | 40 pass | 40 pass | 0 | 0 |  |
| `test/gh-contract.test.mjs` | pass | pass | 74 pass | 74 pass | 0 | 0 |  |
| `test/gh-version.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/git-environment.test.mjs` | pass | pass | 19 pass | 19 pass | 0 | 0 |  |
| `test/gone-backstop.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/guide-setup.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/hand-label.test.mjs` | pass | pass | 48 pass | 48 pass | 0 | 0 |  |
| `test/hold-answer.test.mjs` | pass | pass | 69 pass | 69 pass | 0 | 0 |  |
| `test/hold-close.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/hold-dispatch-ids.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/hold-notice-loop.test.mjs` | fail | pass | 72 pass, 13 fail | 85 pass | 0 | 0 |  |
| `test/hold-notice-verb.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/hold-notice.test.mjs` | pass | pass | 35 pass | 35 pass | 0 | 0 |  |
| `test/home-path.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/in-process-entry.test.mjs` | pass | pass | 10 pass | 10 pass | 0 | 0 |  |
| `test/in-process-fixtures.test.mjs` | pass | pass | 251 pass | 251 pass | 0 | 0 |  |
| `test/init-starters.test.mjs` | pass | pass | 14 pass | 14 pass | 0 | 0 |  |
| `test/issue-opening-callers.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/issue-opening-clock.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/issue-opening-made.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/issue-opening-other-writes.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/judge-answer.test.mjs` | pass | pass | 162 pass | 162 pass | 0 | 0 |  |
| `test/judge-directory.test.mjs` | pass | pass | 154 pass | 154 pass | 0 | 0 |  |
| `test/judge-dispatch.test.mjs` | no verdict | no verdict | 172 pass, 1 fail | 172 pass, 1 fail | 0 | 0 | skipped or todo named test |
| `test/judge-head-cleanup.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/judge-leftovers-sweep.test.mjs` | pass | pass | 45 pass | 45 pass | 0 | 0 |  |
| `test/judge-made-trees.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/judge-start-answer.test.mjs` | pass | pass | 51 pass | 51 pass | 0 | 0 |  |
| `test/judge-start-oracle.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/judge-start-source.test.mjs` | pass | pass | 46 pass | 46 pass | 0 | 0 |  |
| `test/kept-commits.test.mjs` | pass | pass | 38 pass | 38 pass | 0 | 0 |  |
| `test/kept-output.test.mjs` | pass | pass | 26 pass | 26 pass | 0 | 0 |  |
| `test/lane.test.mjs` | pass | pass | 108 pass | 108 pass | 0 | 0 |  |
| `test/launchd-template.test.mjs` | pass | pass | 14 pass | 14 pass | 0 | 0 |  |
| `test/launchd-temporal.test.mjs` | pass | pass | 8 pass | 8 pass | 0 | 0 |  |
| `test/launchd.test.mjs` | pass | pass | 26 pass | 26 pass | 0 | 0 |  |
| `test/layer-boundaries.test.mjs` | pass | pass | 114 pass | 114 pass | 0 | 0 |  |
| `test/live-settings.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/loop-world.test.mjs` | no verdict | no verdict | 18 pass, 1 fail | 18 pass, 1 fail | 0 | 0 | skipped or todo named test |
| `test/loop.test.mjs` | pass | pass | 338 pass | 338 pass | 0 | 0 |  |
| `test/macos-runner.test.mjs` | pass | pass | 12 pass | 12 pass | 0 | 0 |  |
| `test/maker-acceptance.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/maker-decisions.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/maker-event-context.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/maker-git.test.mjs` | pass | pass | 34 pass | 34 pass | 0 | 0 |  |
| `test/maker-no-pull-request.test.mjs` | pass | pass | 98 pass | 98 pass | 0 | 0 |  |
| `test/maker-read-deadline.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/merge-activity.test.mjs` | no verdict | pass | 0 | 11 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/merge-decided.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/mixed-judges.test.mjs` | pass | pass | 27 pass | 27 pass | 0 | 0 |  |
| `test/network-boundary.test.mjs` | fail | pass | 11 pass, 4 fail | 15 pass | 0 | 4 |  |
| `test/never-stop-containment.test.mjs` | pass | pass | 342 pass | 342 pass | 0 | 0 |  |
| `test/never-stop-controls.test.mjs` | pass | pass | 129 pass | 129 pass | 0 | 0 |  |
| `test/never-stop-nested-ownership-decisions.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/next-action.test.mjs` | pass | pass | 81 pass | 81 pass | 0 | 0 |  |
| `test/node-floor.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/notice-placement.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/once.test.mjs` | pass | pass | 193 pass | 193 pass | 0 | 0 |  |
| `test/own-stream-report.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/owner-stop.test.mjs` | pass | pass | 12 pass | 12 pass | 0 | 0 |  |
| `test/owner-turn.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/package-budget-inputs.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/package-budget.test.mjs` | pass | pass | 27 pass | 27 pass | 0 | 0 |  |
| `test/partly-busy.test.mjs` | pass | pass | 11 pass | 11 pass | 0 | 0 |  |
| `test/pause-resume.test.mjs` | pass | pass | 31 pass | 31 pass | 0 | 0 |  |
| `test/plan.test.mjs` | pass | pass | 27 pass | 27 pass | 0 | 0 |  |
| `test/preflight.test.mjs` | pass | pass | 49 pass | 49 pass | 0 | 0 |  |
| `test/printable-closer.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/private-free-policy.test.mjs` | pass | pass | 14 pass | 14 pass | 0 | 0 |  |
| `test/process-census.test.mjs` | pass | pass | 63 pass | 63 pass | 0 | 0 |  |
| `test/process-deadlines.test.mjs` | pass | pass | 30 pass | 30 pass | 0 | 0 |  |
| `test/process-host.test.mjs` | pass | pass | 8 pass | 8 pass | 0 | 0 |  |
| `test/process-proof-fixture.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/provider-claude.test.mjs` | pass | pass | 52 pass | 52 pass | 0 | 0 |  |
| `test/provider-codex.test.mjs` | pass | pass | 161 pass | 161 pass | 0 | 0 |  |
| `test/provider-contract.test.mjs` | pass | pass | 15 pass | 15 pass | 0 | 0 |  |
| `test/pull-order.test.mjs` | pass | pass | 17 pass | 17 pass | 0 | 0 |  |
| `test/pull-outcomes.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/pull-turns.test.mjs` | pass | pass | 33 pass | 33 pass | 0 | 0 |  |
| `test/receipt-events.test.mjs` | pass | pass | 41 pass | 41 pass | 0 | 0 |  |
| `test/record-integrity.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/redo-settle.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/refused-merge.test.mjs` | no verdict | pass | 0 | 20 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/release-workflow-file.test.mjs` | pass | pass | 10 pass | 10 pass | 0 | 0 |  |
| `test/report-acceptance-changes.test.mjs` | pass | pass | 53 pass | 53 pass | 0 | 0 |  |
| `test/report-escalation-rounds.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/report-item-four.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/report-printable.test.mjs` | pass | pass | 34 pass | 34 pass | 0 | 0 |  |
| `test/report-queue.test.mjs` | pass | pass | 11 pass | 11 pass | 0 | 0 |  |
| `test/report.test.mjs` | pass | pass | 83 pass | 83 pass | 0 | 0 |  |
| `test/restart.test.mjs` | pass | pass | 12 pass | 12 pass | 0 | 0 |  |
| `test/resume-close.test.mjs` | pass | pass | 38 pass | 38 pass | 0 | 0 |  |
| `test/resume-printable.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/resume-removed-printable.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/retry.test.mjs` | pass | pass | 37 pass | 37 pass | 0 | 0 |  |
| `test/returned-acceptance.test.mjs` | pass | pass | 81 pass | 81 pass | 0 | 0 |  |
| `test/role-answer.test.mjs` | pass | pass | 14 pass | 14 pass | 0 | 0 |  |
| `test/role-asset-claims.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/role-dispatch.test.mjs` | pass | pass | 102 pass | 102 pass | 0 | 0 |  |
| `test/run-decisions.test.mjs` | pass | pass | 76 pass | 76 pass | 0 | 0 |  |
| `test/run-host.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/scratch-directory.test.mjs` | pass | pass | 33 pass | 33 pass | 0 | 0 |  |
| `test/scratch-ends.test.mjs` | no verdict | pass | 0 | 19 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/scratch-removal.test.mjs` | no verdict | pass | 0 | 11 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/scratch-teardown.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/self-hosting-check.test.mjs` | pass | pass | 163 pass | 163 pass | 0 | 0 |  |
| `test/set-aside-memory.test.mjs` | pass | pass | 181 pass | 181 pass | 0 | 0 |  |
| `test/settings-reads.test.mjs` | pass | pass | 14 pass | 14 pass | 0 | 0 |  |
| `test/settings-write.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/settle.test.mjs` | pass | pass | 18 pass | 18 pass | 0 | 0 |  |
| `test/setup-board.test.mjs` | pass | pass | 37 pass | 37 pass | 0 | 0 |  |
| `test/setup-gate.test.mjs` | pass | pass | 531 pass | 531 pass | 0 | 0 |  |
| `test/sign-refusal.test.mjs` | pass | pass | 175 pass | 175 pass | 0 | 0 |  |
| `test/spec-style-lint.test.mjs` | pass | pass | 50 pass | 50 pass | 0 | 0 |  |
| `test/stand-in-warming.test.mjs` | pass | pass | 10 pass | 10 pass | 0 | 0 |  |
| `test/status-issue.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/step-run.test.mjs` | pass | pass | 19 pass | 19 pass | 0 | 0 |  |
| `test/step-selection.test.mjs` | pass | pass | 18 pass | 18 pass | 0 | 0 |  |
| `test/stranded-cards.test.mjs` | pass | pass | 174 pass | 174 pass | 0 | 0 |  |
| `test/suite-reaper-decisions.test.mjs` | pass | pass | 48 pass | 48 pass | 0 | 0 |  |
| `test/suite-reaper-probe.test.mjs` | pass | pass | 10 pass | 10 pass | 0 | 0 |  |
| `test/telemetry-push.test.mjs` | pass | pass | 23 pass | 23 pass | 0 | 0 |  |
| `test/temporal-adapter.test.mjs` | pass | pass | 8 pass | 8 pass | 0 | 0 |  |
| `test/temporal-config.test.mjs` | pass | pass | 11 pass | 11 pass | 0 | 0 |  |
| `test/temporal-start.test.mjs` | pass | pass | 19 pass | 19 pass | 0 | 0 |  |
| `test/temporary-directory.test.mjs` | pass | pass | 5 pass | 5 pass | 0 | 0 |  |
| `test/test-list-growth.test.mjs` | pass | pass | 22 pass | 22 pass | 0 | 0 |  |
| `test/torn-tail.test.mjs` | pass | pass | 18 pass | 18 pass | 0 | 0 |  |
| `test/transitions.test.mjs` | pass | pass | 32 pass | 32 pass | 0 | 0 |  |
| `test/unread-answer-refusal.test.mjs` | pass | pass | 29 pass | 29 pass | 0 | 0 |  |
| `test/usage-limit.test.mjs` | fail | pass | 214 pass, 23 fail | 237 pass | 0 | 19 |  |
| `test/userinfo.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/verb-facts.test.mjs` | pass | pass | 16 pass | 16 pass | 0 | 0 |  |
| `test/verbs-judges.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/verbs-provision.test.mjs` | pass | pass | 47 pass | 47 pass | 0 | 0 |  |
| `test/verdict-check.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/verdict-forge.test.mjs` | pass | pass | 31 pass | 31 pass | 0 | 0 |  |
| `test/verdict-input.test.mjs` | pass | pass | 38 pass | 38 pass | 0 | 0 |  |
| `test/verdict-surface.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/verdict-terminal.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/verdict-world.test.mjs` | no verdict | no verdict | 13 pass | 13 pass | 0 | 0 | skipped or todo named test |
| `test/verdict.test.mjs` | pass | pass | 27 pass | 27 pass | 0 | 0 |  |
| `test/whole-table-settlement.test.mjs` | pass | pass | 59 pass | 59 pass | 0 | 0 |  |
| `test/workspace.test.mjs` | pass | pass | 337 pass | 337 pass | 0 | 0 |  |
| `test/worktree-answers.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/worktree-root-inside.test.mjs` | pass | pass | 28 pass | 28 pass | 0 | 0 |  |
| `test/write-access.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/write-made-callers.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/write-made.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/write-sides-made.test.mjs` | pass | pass | 12 pass | 12 pass | 0 | 0 |  |

#### Host files

| File | Base run | Head run | Base outcomes | Head outcomes | Passing at the base, failing or missing at the head | Proves | Base no-verdict reason |
|---|---|---|---|---|---|---|---|
| `test/activities-host.test.mjs` | no verdict | pass | 0 | 4 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/build-test-matrix-host.test.mjs` | pass | pass | 19 pass | 19 pass | 0 | 0 |  |
| `test/call-events.test.mjs` | pass | pass | 26 pass | 26 pass | 0 | 0 |  |
| `test/card-workflow-host.test.mjs` | no verdict | pass | 0 | 83 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/claude-folder-live.test.mjs` | no verdict | no verdict | 6 pass | 6 pass | 0 | 0 | skipped or todo named test |
| `test/config-pin-readers.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/coordinator-launchers.test.mjs` | pass | pass | 162 pass | 162 pass | 0 | 0 |  |
| `test/coordinator-suite-slot.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/coordinator-sweep.test.mjs` | pass | pass | 32 pass | 32 pass | 0 | 0 |  |
| `test/demo.test.mjs` | pass | pass | 8 pass | 8 pass | 0 | 0 |  |
| `test/directory-census.test.mjs` | pass | pass | 35 pass | 35 pass | 0 | 0 |  |
| `test/dispatch-activities-host.test.mjs` | no verdict | pass | 0 | 17 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/dispatch.test.mjs` | pass | pass | 51 pass | 51 pass | 0 | 0 |  |
| `test/doctor-claude-live.test.mjs` | no verdict | no verdict | 1 pass | 1 pass | 0 | 0 | skipped or todo named test |
| `test/doctor-temporal-host.test.mjs` | pass | pass | 8 pass | 8 pass | 0 | 0 |  |
| `test/escalation-directory-host.test.mjs` | pass | pass | 15 pass | 15 pass | 0 | 0 |  |
| `test/escalation-loop-host.test.mjs` | pass | pass | 35 pass | 35 pass | 0 | 0 |  |
| `test/escalation-once-host.test.mjs` | pass | pass | 4 pass | 4 pass | 0 | 0 |  |
| `test/event-sink.test.mjs` | pass | pass | 42 pass | 42 pass | 0 | 0 |  |
| `test/exit-cleanup.test.mjs` | pass | pass | 116 pass | 116 pass | 0 | 0 |  |
| `test/forge-runners.test.mjs` | pass | pass | 76 pass | 76 pass | 0 | 0 |  |
| `test/forge-spawn.test.mjs` | pass | pass | 22 pass | 22 pass | 0 | 0 |  |
| `test/gh-contract-host.test.mjs` | no verdict | no verdict | 67 pass | 67 pass | 0 | 0 | skipped or todo named test |
| `test/guard-probe-kill.test.mjs` | pass | pass | 20 pass | 20 pass | 0 | 0 |  |
| `test/hold-close-verbs.test.mjs` | fail | pass | 32 pass, 12 fail | 44 pass | 0 | 0 |  |
| `test/host-contract.test.mjs` | pass | pass | 13 pass | 13 pass | 0 | 0 |  |
| `test/in-process-fixtures-host.test.mjs` | pass | pass | 23 pass | 23 pass | 0 | 0 |  |
| `test/init.test.mjs` | pass | pass | 134 pass | 134 pass | 0 | 0 |  |
| `test/judge-dispatch-host.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/judge-head-live.test.mjs` | no verdict | no verdict | 1 pass | 1 pass | 0 | 0 | skipped or todo named test |
| `test/judge-leftovers.test.mjs` | pass | pass | 61 pass | 61 pass | 0 | 0 |  |
| `test/kill-recorded.test.mjs` | pass | pass | 80 pass | 80 pass | 0 | 0 |  |
| `test/launchd-host.test.mjs` | no verdict | no verdict | 6 pass | 6 pass | 0 | 0 | skipped or todo named test |
| `test/listing-stand-in.test.mjs` | pass | pass | 2 pass | 2 pass | 0 | 0 |  |
| `test/loop-host.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/loop-pull-host.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/loop-world-host.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/maker-dispatch.test.mjs` | pass | pass | 13 pass | 13 pass | 0 | 0 |  |
| `test/merge-activity-host.test.mjs` | no verdict | pass | 0 | 6 pass | 0 | 0 | file verdict; no named tests reached a verdict |
| `test/mutation-receipt.test.mjs` | pass | pass | 42 pass | 42 pass | 0 | 0 |  |
| `test/never-stop.test.mjs` | pass | pass | 498 pass | 498 pass | 0 | 0 |  |
| `test/once-host.test.mjs` | pass | pass | 9 pass | 9 pass | 0 | 0 |  |
| `test/package.test.mjs` | pass | pass | 26 pass | 26 pass | 0 | 0 |  |
| `test/path-spelling.test.mjs` | no verdict | no verdict | 4 pass | 4 pass | 0 | 0 | skipped or todo named test |
| `test/printable-closer-verbs.test.mjs` | pass | pass | 18 pass | 18 pass | 0 | 0 |  |
| `test/process-adapter.test.mjs` | pass | pass | 107 pass | 107 pass | 0 | 0 |  |
| `test/process-fixtures.test.mjs` | pass | pass | 17 pass | 17 pass | 0 | 0 |  |
| `test/process-table.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/proof-diff.test.mjs` | pass | pass | 25 pass | 25 pass | 0 | 0 |  |
| `test/provider-claude-installed-live.test.mjs` | no verdict | no verdict | 1 pass | 1 pass | 0 | 0 | skipped or todo named test |
| `test/provider-claude-live.test.mjs` | no verdict | no verdict | 21 pass | 21 pass | 0 | 0 | skipped or todo named test |
| `test/provider-claude-reach-live.test.mjs` | no verdict | no verdict | 6 pass | 6 pass | 0 | 0 | skipped or todo named test |
| `test/provider-codex-host.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/provider-codex-live.test.mjs` | no verdict | no verdict | 13 pass | 13 pass | 0 | 0 | skipped or todo named test |
| `test/provider-contract-live.test.mjs` | no verdict | no verdict | 5 pass | 5 pass | 0 | 0 | skipped or todo named test |
| `test/read-deadline.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/record-commit.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/release-workflow.test.mjs` | pass | pass | 44 pass | 44 pass | 0 | 0 |  |
| `test/restart-concurrency.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/restart-kill.test.mjs` | pass | pass | 23 pass | 23 pass | 0 | 0 |  |
| `test/run.test.mjs` | pass | pass | 27 pass | 27 pass | 0 | 0 |  |
| `test/stand-in-agent.test.mjs` | pass | pass | 23 pass | 23 pass | 0 | 0 |  |
| `test/step-restart-kill.test.mjs` | pass | pass | 1 pass | 1 pass | 0 | 0 |  |
| `test/suite-reaper.test.mjs` | pass | pass | 134 pass | 134 pass | 0 | 0 |  |
| `test/suite-test-bound.test.mjs` | pass | pass | 7 pass | 7 pass | 0 | 0 |  |
| `test/suite-tiers.test.mjs` | pass | pass | 575 pass | 575 pass | 0 | 0 |  |
| `test/temporal-connection-host.test.mjs` | pass | pass | 8 pass | 8 pass | 0 | 0 |  |
| `test/temporal-dev-server-host.test.mjs` | pass | pass | 6 pass | 6 pass | 0 | 0 |  |
| `test/test-list-growth-host.test.mjs` | pass | pass | 3 pass | 3 pass | 0 | 0 |  |
| `test/verb-forge-kill.test.mjs` | pass | pass | 21 pass | 21 pass | 0 | 0 |  |
| `test/workflow-files.test.mjs` | pass | pass | 93 pass | 93 pass | 0 | 0 |  |
| `test/worktrees.test.mjs` | pass | pass | 68 pass | 68 pass | 0 | 0 |  |

### Searches

Every caller of the functions this card changes, `git grep -n -E
"holdBody\(|holdComment\(|refusedAgain\(|trialAt\(" -- src`, at the head:

- `src/scheduling/activities.mjs` 747: `quietly` hands `quiet` and `trialAt`;
- `src/scheduling/admission.mjs` 96: `trialAt`'s definition;
- `src/scheduling/loop.mjs` 1126: `noticed` hands `trialAt`, and `quiet` where no issue is named;
- `src/workflow/status-issue.mjs` 37, 222, 281 and 284: `holdBody`, `followed`'s comment, `written`'s
  comment and `openIssue`. Each passes `trialAt`.

Every other reader of a hold closer's name, `git grep -n -E "issue-|-after-|hold-\\$|'issue'" -- src
scripts`, outside `admission.mjs`:

- `src/scheduling/loop.mjs` 1114 matches `hold-<id>` as a prefix, which a `-beside-` name keeps;
- `src/workflow/status-issue.mjs` 149, 231, 280 and 285 are the renames L2 yields. Line 149, the
  comment listing their forms, lacked `beside`, and now names it;
- the rest, in `scripts/preflight.mjs` and `src/substrate/forge/`, are the forge's word "issue", not
  closer names.

Round 4's fault classes, searched at `031d52a3`:

- **A closer removed on a clock reading other than the one that chose its notice** (round 3's
  first finding). `git grep -n "now()" -- src/scheduling/loop.mjs` hits lines 214 (a comment), 337,
  790, 899, 1191, 1404, 1409, 2068 and 2092. Only 1191, `follow`'s one reading, decides a removal.
  Line 337, `take`'s `limitsAt`, decides whether a trial is due and removes nothing; a closer that
  crosses its reset there keeps its notice to the trigger's retry of unnamed holds, as the round-4
  attacker's report also reads it. The rest time runs, not closers.
- **A silent closer's borrowed notice rebuilt from the closers listed** (round 3's second finding,
  F3). `git grep -n -E "\.beside|beside:" -- src` hits `admission.mjs` 49, the name's parse, and
  `status-issue.mjs` 225, `followed`'s borrow of `closer.beside`, the id the name records; the other
  hits, in `src/substrate/forge/app.mjs`, are an unrelated function named `beside`. No hit computes
  a borrowed set from the directory.
- **A trial's wording counting closers the owner's close followed** (F1). `git grep -n -E
  "trialAt\(|refusedAgain\(" -- src` hits `activities.mjs` 747, `quietly`, which reads the closers
  after `following` has followed the issues; `admission.mjs` 99, the definition; and `loop.mjs`
  1126, `noticed`, which counts the closers as the call starts. That last was an instance: a
  trigger handed each call the closers as the trigger listed them, so a refusal's comment retried
  at the trigger that lifted the limit before it still named a trial. It is fixed at `031d52a3`,
  with the subtest "as row 9, the owner closing and reopening the issue after the refusal", red
  before the fix. `git grep -n -E "issueState\?\.listed|listed: listed" -- src` now hits only
  `src/substrate/process.mjs`, an unrelated `listed`.

### Checks

- **Round 4**, on both judges' round-3 verdicts at `2d893297`, the round-4 attacker's F1 and F2, and
  the architect's third ruling for F3, ratified at 2213#8266647218:
  - **Round 3's first finding**, a reset during `follow`'s state read: the architect's probe is two
    subtests of row 6f. The 1000 ms one failed at `2d893297` ("the reset removed the closer without
    its notice"); the 0 ms one passed there. Fixed at `a6ff9c1b`.
  - **Round 3's second finding**, row 9g: red at `a6ff9c1b` ("the refusal's own notice is made",
    which the third ruling then replaced by the refusal leaning on Codex's later notice). Fixed
    first at `920944cc`, then by F3's design at `03a94f27`.
  - **F1**, row 6g: red at `920944cc` in the loop and the settle tests; fixed at `5d246eaf`, and the
    retried-comment instance at `031d52a3`.
  - **F2**, row 6d's other order: red at `920944cc`; fixed at `5d246eaf`.
  - **F3**, rows 9f and 9h: row 9f red at `5d246eaf` on all three routes ("'closed' !== 'open'"); row
    9h passed there, and receipt 16 shows it discriminates. Fixed at `03a94f27`.
  - The commit hooks ran the deterministic suite: 7,141 tests at `a6ff9c1b`, 7,334 at `920944cc`,
    8,128 at `5d246eaf`, 8,136 at `03a94f27` and 7,164 at `031d52a3`, each with 0 fail and 2 todo.
    The first try at `5d246eaf` failed only on the test matrix, regenerated before the retry.
  - `npm run budget:package` at `031d52a3`: 15,786 against 15,800. `npm run lint:spec-style`: 0
    findings.
  - `npm run proof:diff` above ran at `b64bc44a` and was not run again.

- **Round 2**, on both judges' verdicts at `75c43398`:
  - **A refused timeline read before the reset** (architect A). A trial's refusal reads the issue's
    timeline before it is attached. Where that read is refused, the dated closer names no issue, so
    `follow` skipped it, the reset removed it, and the trigger's retry of unnamed holds never saw
    it. `follow` now hands L2 a hold's closer naming no issue that resets at this trigger as its own
    call before the reset, as that retry would. The reset-boundary subtest of row 6f runs with the
    comment refused and with the timeline read refused. The second variant failed at `75c43398`:
    the issue lacked "one trial card at 2026-12-25T22:00:00.000Z".
  - `test/network-boundary.test.mjs`'s inventory entry for `follow`'s notice call takes the head's
    text of that line.
  - The commit hook at `85f82e78` ran the deterministic suite: 7,139 tests, 7,137 pass, 0 fail,
    2 todo.
  - **The measured counts** (architect B, reviewer B1). The dated paragraph under "Budgets" and
    the tables above give the head's counts.
- **Round 1** at `e58b1315`, on both judges' verdicts at `20a37f4a`:
  - **Row 6f at the reset time** (B, B1). `follow` in `loop.mjs` follows the notices of the closers
    naming an issue first, then removes each limit's closer that has reset. It lists admission again
    before the reset, and only where one is due, since following may rename or remove a closer. The
    row 6f test gains the subtest "the next trigger at the reset time…", red at `20a37f4a`.
  - **Row 4a** (A, B2). `reopenedDuringTrial` keeps the loop whose pull ran the refused trial and
    answers it as `invocation`, and row 4a's triggers before the hour and at it are that loop's.
    Row 4b stays a later invocation's.
  - **The settle tests** (C, B3, B4).
    - `trialScene` in `test/dispatch-activities.test.mjs` takes `notices` as a function of its handle,
      and answers `clock(at)`; `sharedTrial` builds `sharedQueue` over that one handle. `D33` rule 3
      reaches this helper: the settle tests the acceptance names load it.
    - `sharedQueue`'s follow makes one call for each closer naming the issue, as `follow` in
      `loop.mjs` does.
    - Row 6b, for each role: after row 6, the clock passes the first reset time, its closer is reset,
      and the next trial on the same issue is refused with the later time. The routed role's next
      trial is a later routed run over the same handle and issue.
    - Rows 9 and 9c, for each role: the earlier holds are attached to the issue, which holds their
      notices before the owner's close and reopen. The refusal is `-issue-30`, its comment tried and
      refused, and the follow comments. The owner's close lifts the earlier holds alone, and with no
      later close there is no trial an hour less one millisecond after it, and one at the hour. The
      close after the comment still lifts it.
  - The commit hook ran the deterministic suite: 7,123 tests, 7,121 pass, 0 fail, 2 todo.
  - `npm run budget:package`: 15,777 against 15,790. L3 measures 3,283 against 3,285, and L2 2,395
    against 2,395. The L1 budget finding is the coordinator's to settle; this card does not touch
    `src/execution/` or the L1 row.
- **The provider fix** at `0ae808a1`. The pre-round-1 attacker found that `refusedAgain` took an
  earlier doubling refusal of any provider. "row 8, two providers…" failed at `c2e74e91`, and
  `refusedAgain` again requires that refusal to be of the closer's own provider. `doubles` already
  compares only closers of its provider. The commit hook ran the deterministic suite: 8,007 tests,
  8,005 pass, 0 fail, 2 todo. `npm run budget:package` gives 15,775 against 15,790, and L3 3,281
  against 3,285. `npm run proof:diff` above ran at `b64bc44a`, before this fix.
- **The commit hook** at `ecd0a888`, through the coordinator's suite slot: the deterministic
  suite, 8,111 tests, 8,109 pass, 0 fail, 2 todo.
- **`npm run preflight -- 2213`** at `ecd0a888`: lands-in, retired ids, matrix, spec-style, paths
  and added-timer passed. Clean failed only on this journal, then uncommitted.
- **`npm run lint:spec-style`**: 0 findings.
- **`npm run budget:package`**: 15,775 production lines against a budget of 15,790.
- **The pinned text**: each of the five blocks "The pinned text" gives is in `ARCHITECTURE.md`,
  word for word with whitespace collapsed. `git diff d2efe5bb -- ARCHITECTURE.md` changes no other
  line, except "Budgets".
- **Host files**: no host test file changes. The host files that reach the changed modules ran in
  `npm run proof:diff` above, with none passing at the base and failing at the head.
