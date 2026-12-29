ABOUTME: Card 2109: a judge's or routed role's hold whose admission.close record the sink refuses keeps its
notice and its report. The branch and route, what moved where, the tests, the receipts and the runs.

# 2109: a hold whose admission.close record is refused

- **Branch:** `rigger-2109`, from `origin/main` `0cfdc43b`, the base below. It matches the topic rule
  `rigger-{number}` in `rigger.config.mjs`.
- **Route:** kind `change` (label `type:change`, no `maker:codex`), so the maker is `engineer` on
  `claude`, by the coordinator's dispatch; the judges are `reviewer` and `architect`, each on `codex`
  under the kind's provider map for a `claude` maker.
- **#2128:** not merged at the base or at the head, so this card moves the settle-after-timeout choice
  (structure point 4, row C5), and #2128 adds its usage-limit values to it and to P6.

## What changed

- `src/scheduling/card-steps.mjs`: `endedTry` (row C5) makes the try a judge's settle answers after
  the Service ended its dispatch by a timeout, keeping `outcome` and `held` beside `ended`.
  `panelNext` (row C3) reports one `event-refused` failure, in fixed wording with the run's ids and
  naming `admission.close`, ahead of every failure kept where any try answered `held: 'unrecorded'`;
  a kept cancellation still ends the run.
- `src/scheduling/workflows.mjs`: `dispatched()` calls `endedTry` in place of the literal
  `{ outcome, ended }`. No other line reads a try's hold record.
- `src/scheduling/activities.mjs`: `unmadeJudge` (row A1) answers `{ outcome: 'held', held:
  'unrecorded' }` where the closer was saved and the record refused, writing the refusal to the
  worker's log; `dispatchRole`, `settleJudge` and a judge's `prepareWorkspace` all conclude through it.
  `settleRole` (row A2) fails as `event-refused` where its hold answered `unrecorded` and `roleSettled`
  then throws, its message naming the refused record and carrying the later failure's message.
- Rows C1, C2 and C4 needed no source change: `judgingNext`, `retryNext` and `noticeOwed` already
  answer the new input as the rows require. Their tests and receipts are below.
- `test/activities-world.mjs`: an `admitting` option builds the engine's own admission module over the
  world's state directory and sink, with `fs` calls a test may replace, and `closers()` reads it, since
  only a failure `admission(...)` built carries a saved closer through `closed()` (finding 10).

## Tests and the defect each catches

`test/card-steps.test.mjs`:

| Test | Defect it catches |
|---|---|
| P4 and C1 (P4 extended) | a judge's try drops `held: 'unrecorded'` from its dispatch's answer, or schedules a settle for it |
| P5 and C2 (P5 extended) | a retry held with its record refused stops the retries, so a later `again` judge is never retried (X1) |
| P6 and C3 (P6 rewritten over every panel) | the refused record goes unreported in any panel of one to three judges, as a first try or as a retry after its own `again`, with or without an ordinary peer, its own dispatch ended by the start-to-close timeout or not; is reported behind another kept failure or the start-to-close failure; replaces a kept cancellation; or a held try, its record refused or not, whose dispatch the Service ended owes no notice or loses the typed timeout failure |
| P7 and C4 (P7 extended) | a try held with its record refused owes no notice |
| C5 | a judge's settle after a timeout loses `held` |
| X1 and X2 | either order: the retries stop, a step is lost or repeated, or the notice's failure is reported in place of the refused record |

The P4 to P7 tests are tests this acceptance names (`D33` rule 3.1). None declares a requirement, and
each still checks the behaviour it checked, so no behaviour moved elsewhere (rule 3.2). P4, P5 and P7
kept every value they covered at the base and gained the new input's values. P6 did not keep its
base's shape of inputs: the base crossed zero to three failed judges with one value try, held or not,
ended or not. At the head it builds panels of one to three judges, which leaves out the base's four
tries of three failed judges beside a value try. It covers each kind the base covered: failed and
cancelled judges, a held or ordinary try, the start-to-close timeout, and up to three kept failures.
Round 1's first rewrite lost the timeout on held tries, and round 2 found that, below.

`test/activities.test.mjs`:

| Test | Defect it catches |
|---|---|
| A1 | a judge's hold whose record was refused fails its try, by its dispatch or by its settle; or a close not saved, or not known to be, stops failing |
| X1 and X2 | in either panel order, as `decide` answers it, the reviewer's retry fails rather than answering held with its record refused, the architect's refusal is not escalated, or the panel's decision does not escalate. It counts the closers, but each order asks for only one close, so it does not show a second hold reusing the first close |
| A2 (every hold and read) | the refused record is lost behind a failed read, or another hold's answer changes |
| A2 (the log entry), `R-RECORD-9` | the log entry under the failure's id lacks the refused record or the read's message |
| A2 (once, and the notice), `R-FAIL-9` | the close is made twice, names no provider or reset time, the notice waits for the read, or the notice names a closer other than the saved one |

## Mutation receipts

Each row is one `npm run mutation:receipt` run at the work commit `cb5b8be2`, base `0cfdc43b`, each
`--count 1`, `"mutated": true`, the anchor found once, the mutant run reaching a verdict on one named
test (`"count": 1`), and the restored run green. The full receipts are long and name temporary paths
on the host, so this quotes, from each, the status and the failing assertion's message.

| Row | Source: anchor, then replacement | Test (`--test-name-pattern`) | Status | Failing assertion |
|---|---|---|---|---|
| C1 | `card-steps.mjs` `judgingNext`: `answer: last.value` → `answer: Object.fromEntries(Object.entries(last.value).filter(([key]) => key !== 'held'))` | `P4 and C1` | `killed` | `made true, steps withheld [], dispatch {"outcome":"held","held":"unrecorded"}, ended false: the try's answer` |
| C2 | `retryNext`: `if (last !== undefined && failed(last)) return undefined;` → `... (failed(last) \|\| last.value.held === 'unrecorded') ...` | `P5 and C2` | `killed` | `first tries again,again, retries unrecorded,rejected` |
| C3 | `panelNext`: `const reported = tries.some(...) ? [...] : kept;` → `const reported = kept;` | `P6 and C3` | `killed` | `try held false, judges failed [], records refused at [0] retries [false], decide {"fails":true,...}, ...: one event-refused failure` |
| C4 | `noticeOwed`: `tries.some((each) => each.value?.outcome === 'held')` → `... === 'held' && each.value?.held === undefined)` | `P7 and C4` | `killed` | `decision move, try {"outcome":"held","held":"unrecorded"}, kept 0 with mark false` |
| C5 | `endedTry`: `...(settled.held === undefined ? {} : { held: settled.held }), ended });` → `ended });` | `^C5` | `killed` | `settled {"outcome":"ran","held":"closed"}, ended by HEARTBEAT` |
| C3, the X items | as C3 | `^X1 and X2` (card-steps) | `killed` | `X1: reviewer, architect: not the notice's failure` |
| A1 | `activities.mjs` `unmadeJudge`: `return { outcome: 'held', held: 'unrecorded' };` → `throw failure;` | `^A1` | `killed` | `the close unrecorded, concluded by dispatchRole` |
| A1, the X items | as A1 | `^X1 and X2` (activities) | `killed` | `X1: reviewer, architect: the reviewer's retry held, its record refused` |
| A2 | `settleRole`: `if (limit !== 'unrecorded') throw failure;` → `throw failure;` | `^A2: a routed role's settle whose` | `killed` | `the hold unrecorded, the read refused comments` |
| A2, the log | as A2 | `^A2: where a routed` | `killed` | `comments: naming admission.close` |
| A2, the notice (base code) | `settleRole`: `if (limit === 'closed' \|\| limit === 'unrecorded') await notified(card)` → `if (limit === 'closed') await notified(card)` | `^A2: a routed role's hold whose` | `killed` | `one notice made: ...` |

Rows C1, C2 and C4, and the A2 notice item, mutate code the base already had, as the card says.

### Receipts that survive (`tdd`, "A test a change adds")

- `settleRole`'s wording `its settle then failed: ` → `the settle then failed with: `, under
  `^A2: where a routed`: `survived`. The test reads the refused record's name and the read's message,
  not the sentence around them.
- Every other test this card adds or renames reads no fact the head leaves unfixed: the card-steps tests
  read pure functions' answers over literal inputs, and the activity tests read activities' answers, the
  admission record's closers and the forge calls' arguments, each fixed by a documented contract
  (`admission.mjs`'s `close`, L0's reads). So no other survived receipt applies.

## Round 1

Both judges found three test gaps at `68551cec`, and no production defect:

1. The C3 generator always added an ordinary `ran` or `held` try beside each refused hold, so no
   panel had a lone refused try, only refused tries, or a refused retry after its own `again`. The P6
   and C3 test now builds every panel of one to three judges as the workflow hands its tries over:
   each first try failed, cancelled, `ran`, ended by start-to-close, `held`, held with its record
   refused or `again`, then a retry for each `again` while no first try failed, in the panel's order
   until a retry fails. It crosses each panel with P6's other inputs, and asserts that panels of each
   of those three shapes ran.
2. The X2 activity case used X1's panel, so `decide` still answered reviewer first. It now uses a kind
   naming the judges architect first, and asserts the panel's order as `decide` answers it.
3. The A2 notice was made through a queue handing a fixed closer, `abc123`, unlike the saved one. The
   case now uses `HANDED_CLOSER`, a queue handing the closer admission linked, as the engine's does, and
   asserts that the notice's issue names the saved closer's id.

The P6 and C3 message assertion now asks for the run's ids and `admission.close` in the message, not
one exact sentence.

Receipts at `135d56a0`, each guarded as above:

| Probe | Source: anchor, then replacement | Test | Status | Failing assertion |
|---|---|---|---|---|
| solo, the architect's | `panelNext`: `const reported = tries.some` → `const reported = tries.length > 1 && tries.some` | `P6 and C3\|^X1 and X2\|^P7, as` | `killed` | `tries unrecorded at [null], decide {"fails":true,...}: one event-refused failure` |
| retry, the architect's | as solo → `const reported = !(tries.length === 2 && tries[0].value?.outcome === 'again' && tries[1].at === 0) && tries.some` | as solo | `killed` | `tries again,unrecorded at [null,0], ...: one event-refused failure` |
| all, the reviewer's | as solo → `const reported = !tries.every((each) => each.value?.outcome === 'again' \|\| each.value?.held === 'unrecorded') && tries.some` | as solo | `killed` | `tries unrecorded at [null], ...: one event-refused failure` |
| C3 | `const reported = tries.some(...) ? [...] : kept;` → `const reported = kept;` | `P6 and C3` | `killed` | `tries unrecorded at [null], ...: one event-refused failure` |
| X2's panel (test) | `judges: retries } });` → `judges: ['reviewer', 'architect'] } });` | `^X1 and X2` (activities) | `killed` | `X2: architect, reviewer: the premise: the panel in that order` |
| the notice's closer (test) | `notices: HANDED_CLOSER,` → `notices: QUEUE,` | `^A2: a routed role's hold whose` | `killed` | `the notice names the saved hold's closer, <id>: api repos/.../issues -X POST ...` |
| wording, survives | `a judge of ${run} was held` → `one judge of ${run} was held` | `P6 and C3` | `survived` | none: the test reads the run's ids and the record's name, not the sentence |

## Round 2

Both judges found that round 1's generator made the start-to-close timeout a kind of try of its own,
always `ran`, so no held try, refused or not, was ever also ended. That happens when a judge answers
`again` and its retry's dispatch then times out while its settle answers a hold, which `endedTry`
passes on. Each value a try answers, `ran`, `held`, held with its record refused and `again`, now
comes both with `ended: 'START_TO_CLOSE'` and without, as a first try or as a retry. The test asserts
that panels ran holding a refused retry that ended, an ordinary held retry that ended, and three
refused tries beside an ended one. A1's premise for a close not saved, or not known to be, now reads
the file system calls admission's close had refused and the closers it left, not admission's wording.

Receipts at `f8f39e49`, each guarded as above:

| Probe | Replacement in `card-steps.mjs` | Test | Status | Failing assertion |
|---|---|---|---|---|
| T, the reviewer's | `reported`: no refused record where a held try ended | `^P6 and C3\|^X1 and X2\|^P7, as` | `killed` | `tries unrecorded:ended at [null], decide {"fails":true,...}: one event-refused failure` |
| U, the reviewer's | the typed timeout only where a `ran` try ended | as T | `killed` | `tries held:ended at [null], decide {"action":"escalate"}, ...` (the answer, not the typed failure) |
| the architect's notice | `noticeOwed`: a held try owes it only where not ended | `.` | `killed` | `tries held:ended at [null], ...: the steps` |
| the architect's refusal | `reported`: only a refused try that did not end | `.` | `killed` | `tries unrecorded:ended at [null], ...: one event-refused failure` |
| the architect's three | `reported`: none for three refused tries beside an ended one | `^P6 and C3` | `killed` | `tries unrecorded,unrecorded,unrecorded:ended at [null,null,null], ...: one event-refused failure` |
| round 1's solo, retry and all, again | as in round 1 | `^P6 and C3\|^X1 and X2\|^P7, as` | each `killed` | `tries unrecorded at [null]`, `tries again,unrecorded at [null,0]`, `tries unrecorded at [null]` |
| C3, again | `const reported = kept;` | `P6 and C3` | `killed` | `tries unrecorded at [null], ...: one event-refused failure` |
| A1's wording, survives | `admission.mjs`: `admission cannot close at` → `admission could not close at` | `^A1` | `survived` | none: the premise reads the refused calls and the closers |

## Searches

- Every caller that closes admission for a hold, `grep -n "closeHold\|closed(card\|await closed(" src/scheduling/*.mjs`
  at the head: `activities.mjs` 371 (`unmadeJudge`, this card), 513 (`limitHeld`, already answering
  `unrecorded`), 701 (`decide`, already marking `holdSaved`), 767 (the `closeHold` binding). No other
  instance.
- The literal `{ outcome, ended }` (ruling R2), `grep -n "outcome: settled.outcome" src/scheduling/*.mjs`:
  only `endedTry` in `card-steps.mjs`.

- Round 1's three fault classes, at `135d56a0`:
  - A C3 generator needing an ordinary peer: `git grep -nE 'panelNext\(' -- test` hits
    `card-steps.test.mjs` 313 (P6 and C3, now every panel), 363 (X1 and X2, two judges with an
    escalating peer, as the card's X cases are) and 465 (P7 as the panel acts on it, no refused hold).
    No other instance.
  - An X2 fixture keeping X1's panel: `git grep -nE '\.\.\.PAIRED' -- test/activities.test.mjs` hits
    853 and 860 (memory cases, no order claim) and 959 (A1, one judge driven, no order claim). No
    other instance.
  - A fixed notice closer beside a saved admission closer: `git grep -nE 'notices: QUEUE|admitting:|HANDED_CLOSER' -- 'test/activities*.mjs'`
    hits `QUEUE` at 476, 569 and 599, each over the world's default admission double, whose closer id
    is `QUEUE`'s own `abc123`, and `admitting:` only in `CLOSES`, which the A2 cases now pair with
    `HANDED_CLOSER` (1019). A1 and X1/X2 give no notices queue. No other instance.

## Under `D45`

This card adds no live test and no test to a host file: `test/card-steps.test.mjs` and
`test/activities.test.mjs` are deterministic, and `npm test -- --list host` names neither.

## Runs

- `npm test -- --host test/card-workflow-host.test.mjs` (the same as `npm run test:host -- test/card-workflow-host.test.mjs`)
  at the work commit `cb5b8be2`, on one host: 81 tests, 81 pass, 0 fail, 131 s. Among them `h1`,
  `h1-unrecorded`, `r1-read` and `r1-unrecorded`, and the replay of every history the file made against
  its bundle.
- `npm run budget:package` at the work commit: 15,260 production lines against 15,410 (base 15,249).
  `src/scheduling/` sums 3,057 of its lines against L3's row of 3,060 (base 3,046).
