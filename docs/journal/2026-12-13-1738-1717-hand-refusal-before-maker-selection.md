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
  next action computed without the card's hand labels". The searches ran at `448d1b61`, whose
  `src/` is the head's:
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

## The order test is a matrix of selection-step calls

Round 2's order test inferred each step from what it read: a selector read, a role lookup, or a
body coerced from a `String` object. Both round-2 judges found steps that ran without the read
the test looked for:

- a step that returns before it reads anything, such as `answerReading` on an escalated card;
- a step that shares the one read the hand refusal is allowed, such as `kindOf` answering the
  question whether any kind selects the card;
- tier and provider resolution through a role obtained without the lookup the test watched;
- the acceptance form check run on the primitive string body the verbs pass, which the `String`
  object never saw.

So the test now counts calls, not reads.

- **What it counts.** It starts V8's precise coverage with call counts, through a
  `node:inspector` session on the test's own thread. For each step of the card's "Selection
  steps" it counts calls of the function that is the step:
  - L1 `kindOf`, L2 `fromTheForge`, L4 `tierOf` and L5 `providerOf`, in
    `src/workflow/next-action.mjs`;
  - L3 `checkAcceptanceForm`, in `src/workflow/form-check.mjs`;
  - L6 `answerReading` and L7 `answerOf`, in `src/workflow/facts.mjs`.

  A call counts however it ends and whatever is done with its result. The test also counts
  `handRefused`, the hand refusal, and `pullRequestsFrom`, through which the facts call reads the
  card's line of work.
- **Its rows.** Each in-scope row of the card's "Ready rows" is one or two fixtures, 12 in all:
  - H1;
  - H2, as no acceptance and as an acceptance that only restates the title;
  - H3;
  - H4, as different tiers and as different providers;
  - H5, as the line of work and as a merged pull request from it;
  - H6, H7, H8 and H10.

  Every body is the primitive string the verbs' fake forge serves. So the order is proved for the
  non-ordinary cards, H2 among them, as well as for the ordinary one.
- **Its columns.** For each row it runs the verbs themselves over the fake forge: `rigger plan`,
  then `rigger once`, then one pull of `rigger run`, which the table's `onePull` drives and
  checks. `rigger plan` reaches `factsCall` at `src/cli/plan.mjs:93`. `rigger once` and
  `rigger run` reach it at `src/cli/once.mjs:307`.
  - The counts are taken afresh before each verb, so each cell holds only that verb's calls.
  - H10's run is the clock-held run its arrangement set the card aside in. It is counted from the
    moment the card gains its labels.
- **Each cell.** A cell records three things: whether the facts call read the card's line of work,
  the steps called, and whether `handRefused` ran.
  - Every cell must be `{ facts: true, steps: [], refused: true }`.
  - H10's run cell must be `{ facts: false, steps: [], refused: false }`, since that run never
    offers the card again.
  - Because the cell checks `facts` and `refused`, it cannot pass on a verb that never reached the
    card.

## The table's run cell

`onePull` starts `rigger run`, waits until its first pull has read the board and the run waits on
its clock, and stops it. It then asserts that:

- the run had not ended by itself;
- `world.failure()` is undefined;
- the run's own written report holds this whole line:

  ```
    refuse  #10  it carries the hand labels `hand-work`, `Needs-Person`, which mark work a person does
  ```
- the run completed a board read;
- the run requested card 10's line of work.

A run that fails before deciding the card, or decides it some other way, fails the cell.

## Request matchers

The timeline and line-of-work matchers strip all whitespace from each request argument. They then
match `issue(number:10){timelineItems(` and `pullRequests(headRefName:"rigger-10"`.

## Searches for the test fault classes

The round-2 searches ran at `bc84124d`. Each search and its hits are quoted as run.

- **A Ready-row run proof that accepts a pull that failed before the decision** (architect,
  finding 1). `rg -n 'completedReads\(|world\.failure\(\)|handLabelled' test/hand-label.test.mjs`
  hit `:77`, `:252`, `:261`, `:277`, `:313`, `:314`, `:329`, `:377`, `:383`, `:483`, `:491` and
  `:583`.
  - `:377` and `:383` are in `onePull`, which now also requires the run's own refusal line.
  - `:77`, `:252`, `:261`, `:277`, `:313`, `:314` and `:329` are the set-aside row's records and
    the read counter. That row's arrangement asserts that the same run completed a pull after the
    labelling, and stops that run itself.
  - `:483` and `:491` are in the three-pull test. It asserts three completed pulls, no failure and
    exit 0, so it is not an instance.
  - `:583` is in the `R-SCHED-49` test, which proves that a claimed attempt runs. It is not an
    instance.
- **An early selection call inferred only from later reads** (architect, finding 2), and **an order
  assertion that infers selection from selector or role reads** (reviewer, finding 2).
  - `rg -n 'answerReading\(' src/workflow` hit `facts.mjs:111`, the call the Ready guard now
    skips, and `:135`, its definition.
  - `rg -n 'before .*settles a kind|no selection step ran' test --glob '*.mjs'` hit only
    `hand-label.test.mjs:65` and `:90`, the matrix, which counts calls.
  - `rg -n 'factsCall\(' test --glob '*.mjs'` hit 49 lines in 23 files. None is in
    `hand-label.test.mjs`, whose verbs reach `factsCall` themselves. None of them proves the hand
    refusal's order.
- **An order proof that replaces a production string with a coercion observer** (architect,
  finding 3). `rg -n 'observedBody|new String\(' test/hand-label.test.mjs` has no hits.
- **A no-timeline-read assertion keyed to exact whitespace** (reviewer, finding 1).
  `rg -n 'readsTimeline\(|const readsTimeline|no read of the card.s issue timeline' test --glob
  '*.mjs'` hit only `hand-label.test.mjs:347` and `:356`. `:347` is the matcher over `unspaced`.
- **A pull prerequisite keyed to exact whitespace** (reviewer, finding 3).
  `rg -n 'readsLine\(|const readsLine|its pull read the forge facts' test --glob '*.mjs'` hit only
  `hand-label.test.mjs:364` and `:387`. `:364` is the matcher over `unspaced`.

The round-1 class searches ran at `448d1b61`. They looked for four classes:

- an isolated `nextAction` order proof that already carries `hand`;
- a plan merge line matched loosely;
- a run proof that reads an earlier verb's completion flag;
- a blacklist refusal oracle.

They found no instance outside `test/hand-label.test.mjs`, and this card fixed each one inside it.

## Evidence

Every run below is at `bc84124d`, over merge base `d7cce1d3`, unless it says otherwise. The runs at
the final code commit are under "Restricted fix (PV-K66)". The
mutation receipts, proof:diff and the host tier ran on macOS arm64 27.2.1, Node v26.13.0, through
that host's suite slot.

- **Baseline.** `npm test` at `d7cce1d3` passed: `tests 6813`, `pass 6811`, `fail 0`, exit 0.
- **One receipt per selection step, each killed.** Each receipt is
  `npm run mutation:receipt -- --source <file> --anchor <the line> --count 1 --replacement
  <the mutant line> --test test/hand-label.test.mjs --test-name-pattern 'before it settles a kind'`.
  - Each mutant runs its step on the shared facts path before the hand refusal, and discards the
    result. It uses the shape a round-2 judge showed escaping round 2's test, where there was one.
  - L1 to L5 rewrite the Ready hand arm's `return` line in `src/workflow/next-action.mjs`. L1
    replaces its presence check, and L2 to L5 insert a call before it. L6 and L7 insert a call
    before the Ready guard's `continue` in `src/workflow/facts.mjs`.
  - In every receipt the anchor was expected once and found once.
  - The file's hash before and after the run equalled its preimage hash, and `git status` was
    clean.
  - The unmutated run exited 0, 1 of 1 passing. The mutated run exited 1, 1 of 1 failing, so its
    status is `killed`. The restored run exited 0, 1 of 1 passing.
  - The single failure is the matrix's assertion `no selection step ran for a hand-labelled Ready
    card, in any row, on any verb's path`. Its diff added the step's name to `steps` in 35 cells.
    That is every cell but H10's run: 12 rows by `plan`, `once` and `run`, less that one.

  | Step | `--source` | Inserted before the hand refusal | Added to `steps` |
  |---|---|---|---|
  | L1 | `src/workflow/next-action.mjs` | The presence check replaced: `const choice = kindOf(card, kinds, epicLabel); return choice.answer?.action === 'ignore' ? { action: 'ignore' } : handRefused(given);` | `'kindOf'` |
  | L2 | `src/workflow/next-action.mjs` | `if (card.forge !== undefined) fromTheForge(card);` | `'fromTheForge'` |
  | L3 | `src/workflow/next-action.mjs` | `if (typeof card.body === 'string') checkAcceptanceForm(card);`, on the primitive body | `'checkAcceptanceForm'` |
  | L4 | `src/workflow/next-action.mjs` | `const role = Object.getOwnPropertyDescriptor(roles ?? {}, 'engineer')?.value; if (role) tierOf(card, 'engineer', role);` | `'tierOf'` |
  | L5 | `src/workflow/next-action.mjs` | the same, calling `providerOf(card, 'engineer', role)` | `'providerOf'` |
  | L6 | `src/workflow/facts.mjs` | `answerReading({ labels: ['rigger:escalated'] }, config);`, which returns at once, before it reads the config | `'answerReading'` |
  | L7 | `src/workflow/facts.mjs` | `await answerOf(card, { reads: {}, record: () => [], sink: UNRECORDED }, 'judge');` | `'answerOf'` |

- **Receipt for the wrong pull request number** (`--source src/cli/plan.mjs`,
  `--test-name-pattern 'declaring no hand label'`).
  - The anchor `merge pull request #${pull} at` becomes `merge pull request #${pull + 10} at`. It
    was found once, and the file was restored to its preimage hash.
  - The unmutated and restored runs passed 5 of 5. The mutated run exited 1, with 3 of 5 passing
    and 2 failing, so its status is `killed`.
  - The Owner case failed on `plan prints the card's merge of #101 alone`. The actual line was
    `  pull    #10  merge pull request #111 at <fixture head>  (redo)`. Its parent test failed on
    `1 subtest failed`.
- **Receipt for an extra refusal reason** (`--source src/cli/plan.mjs`,
  `--test-name-pattern 'every in-scope row'`).
  - `refusalLine` is mutated to append `. It is also blocked by policy.` to a hand refusal. The
    anchor was found once, and the file was restored to its preimage hash.
  - The unmutated and restored runs passed 18 of 18. The mutated run exited 1, with 5 of 18 passing
    and 13 failing, so its status is `killed`.
  - All 12 in-scope rows failed on `<row>: plan reports the card as refused for its hand labels and
    nothing else`, and the table failed on `12 subtests failed`. The actual line was:

    ```
      refuse  #10  it carries the hand labels `hand-work`, `Needs-Person`, which mark work a person does. It is also blocked by policy.
    ```
- **proof:diff over `test/hand-label.test.mjs`.** It exited 0. The head passed 48 of 48. The base,
  running the head's tests, exited 1 with 40 passing and 8 failing.
  - The order matrix went `fail -> pass`. At the base, its diff added all seven steps to the cells
    of all 12 rows.
  - H1, H5 (both), H6, H7 and H10 went `fail -> pass`, failing at the base on
    `<row>: plan: no read of the card's issue timeline`. The tool gives their parent table no verdict
    at the base, because only its subtests failed there.
  - The Owner case passed on both sides. So at `d7cce1d3`, `rigger plan` prints the same line,
    `  pull    #10  merge pull request #101 at <fixture head>  (redo)`, apart from the fixture's
    head hash.
- **Host tier.** `npm run test:host` exited 0: `tests 3101`, `pass 2996`, `fail 0`,
  `cancelled 0`, `skipped 105`, `todo 0`.
- **`npm test` at `bc84124d`.** The commit hook ran it on the tree it committed as `bc84124d`, on
  the host named above, and it exited 0: `tests 6813`, `pass 6811`, `fail 0`, `cancelled 0`,
  `skipped 0`, `todo 2`.

## Failed hook runs

Seven hook runs, on macOS arm64, failed `npm test`, and the hook refused the commit. Runs 1 to 6
were on one host and run 7 on the host "Evidence" names. Each failure was in a timing-bound test in
a file of the family #1317 converts (F4). Each tree of runs 1 to 6 then passed a later hook run.

- `uptime` was read just after four of runs 1 to 6, and those readings were not tied to a run. The
  5- and 15-minute load averages were 21 and 28, 45 and 62, 24 and 33, and 33 and 39.
- Every run also printed the two expected `⚠` teardown TODOs from `test/loop-world.mjs:108`,
  which every passing run prints as well.
- Below is each run's failing-test output, as `node:test` printed it. Each one ended
  `refused: the suite is not green.`. Paths are cut to the repository.

1. **The round-1 journal commit, first try.** `tests 6813`, `pass 6810`, `fail 1`,
   `cancelled 0`.
   ```
   test at test/redo-settle.test.mjs:132:1
   ✖ in one run over a redo in review, a redo in coding and a claimed ready card, every L2 transition event matches a move in the write record for the same card and columns (5888.299334ms)
     Error: the condition () => done() || built.settles() did not hold within 5000 ms
         at waitFor (test/loop-world.mjs:149:40)
         at async settling (test/loop-world.mjs:174:3)
         at async bounded (test/redo-settle.test.mjs:33:5)
         at async TestContext.<anonymous> (test/redo-settle.test.mjs:134:17)
   ```
2. **The same commit, second try.** `tests 6813`, `pass 6810`, `fail 1`, `cancelled 0`.
   ```
   test at test/loop.test.mjs:1023:1
   ✖ while a card is in flight, the drain trigger writes no event, and it writes one once the held dispatch returns (6378.743958ms)
     Error: the condition () => cardsOf(built, 'slot.release').filter((card) => card === 1).length === 2 && built.fake.requests().filter(({ operation }) => operation === 'readPriority').length === 3 did not hold within 5000 ms
         at waitFor (test/loop-world.mjs:149:40)
         at async TestContext.<anonymous> (test/loop.test.mjs:1032:3)
   ```
3. **The same commit, third try.** `tests 6813`, `pass 6810`, `fail 1`, `cancelled 0`.
   ```
   test at test/redo-settle.test.mjs:132:1
   ✖ in one run over a redo in review, a redo in coding and a claimed ready card, every L2 transition event matches a move in the write record for the same card and columns (6075.733625ms)
     Error: the condition () => done() || built.settles() did not hold within 5000 ms
         at waitFor (test/loop-world.mjs:149:40)
         at async settling (test/loop-world.mjs:174:3)
         at async bounded (test/redo-settle.test.mjs:33:5)
         at async TestContext.<anonymous> (test/redo-settle.test.mjs:134:17)
   ```
   The fourth try passed and committed `058a9fe7`.
4. **The round-2 code commit, first try.** `tests 6813`, `pass 6808`, `fail 2`, `cancelled 1`.
   ```
   test at test/loop.test.mjs:903:1
   ✖ every pull writes one event naming the card, its kind, the queue depth and the number in flight (6864.545292ms)
     Error: the condition () => built.dispatches.holding().includes(3) did not hold within 5000 ms
         at waitFor (test/loop-world.mjs:149:40)
         at async TestContext.<anonymous> (test/loop.test.mjs:911:3)

   test at test/loop.test.mjs:935:1
   ✖ given a board whose column read answers one turn later than the fake's, every pull writes one event naming the card, its kind, the queue depth and the number in flight (6649.896542ms)
     Error: the condition () => built.dispatches.holding().includes(3) did not hold within 5000 ms
         at waitFor (test/loop-world.mjs:149:40)
         at async TestContext.<anonymous> (test/loop.test.mjs:944:3)

   test at test/loop.test.mjs:2518:1
   ✖ `loop`'s single pull hands the maker stand-in exactly the cards it claimed (10773.419375ms)
     'test timed out after 10000ms'
   ```
   The cancelled test is `:2518`, which hit `node:test`'s 10000 ms per-test timeout. The second
   try passed and committed `448d1b61`.
5. **The round-2 journal commit, first try.** `tests 6813`, `pass 6810`, `fail 1`,
   `cancelled 0`.
   ```
   test at test/loop.test.mjs:903:1
   ✖ every pull writes one event naming the card, its kind, the queue depth and the number in flight (6398.610791ms)
     Error: the condition () => built.dispatches.holding().includes(3) did not hold within 5000 ms
         at waitFor (test/loop-world.mjs:149:40)
         at async TestContext.<anonymous> (test/loop.test.mjs:911:3)
   ```
6. **The same commit, second try.** `tests 6813`, `pass 6810`, `fail 1`, `cancelled 0`.
   ```
   test at test/loop.test.mjs:3059:1
   ✖ the target guard reports a held second-world board read before its shared bound (11430.898958ms)
     AssertionError [ERR_ASSERTION]: {"kind":"inner target timeout","status":1,"errorCode":null,"signal":null,"phase":"P","guardBeforeInnerBound":"before","incompleteEvidence":"none"}

     1 !== 0

         at TestContext.<anonymous> (test/loop.test.mjs:3130:10)
   ```
   The third try passed and committed `50b73a91`.
7. **The restricted fix's journal commit, first try**, on `54b48148` with this file's edit alone.
   `tests 6813`, `pass 6806`, `fail 2`, `cancelled 3`.
   ```
   test at test/loop.test.mjs:1739:13
   ✖ failed continuation (4842.713375ms)
     'test did not finish before its parent and was cancelled'

   test at test/loop.test.mjs:1737:1
   ✖ a no-clock continuing maker runs once per governing comment while failure set-aside precedes a new identity (10004.120583ms)
     'test timed out after 10000ms'

   test at test/loop.test.mjs:1775:1
   ✖ a successful maker whose open pull later closes with its line deleted gets cleanup and a fresh maker under one later claim (10389.458583ms)
     'test timed out after 10000ms'

   test at test/loop.test.mjs:3059:1
   ✖ the target guard reports a held second-world board read before its shared bound (11790.48775ms)
     AssertionError [ERR_ASSERTION]: {"kind":"inner target timeout","status":1,"errorCode":null,"signal":null,"phase":"P","guardBeforeInnerBound":"before","incompleteEvidence":"none"}

     1 !== 0

         at TestContext.<anonymous> (test/loop.test.mjs:3130:10)

   test at test/loop.test.mjs:5226:1
   ✖ J16: the default clock fires a report while a claim holds run open (6067.19025ms)
     Error: the condition () => built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job') did not hold within 5000 ms
         at waitFor (test/loop-world.mjs:149:40)
         at async TestContext.<anonymous> (test/loop.test.mjs:5231:5)
   ```
   The cause is a judgment, not proved: host load slowed these tests past their limits. Its premises
   are that every failure is a time limit reached, and that `npm test` passed at `54b48148` on the
   same host earlier the same day. `uptime` read after the run gave load averages of 3.40, 10.37 and
   9.19 over 1, 5 and 15 minutes.

The round-2 entry listed these runs by location alone and left out `:2518`. The output above comes
from the hook logs kept for each run. None of them is lost.

## Restricted fix (PV-K66)

Round 3 judged `652623ef`. Both judges found that every card in the order matrix carried two hand
labels, so a step run early only for a card with one escaped it. Both also found that the L1
receipt above uses `kindOf`'s result, where the acceptance asks for a discarded one. PV-K66, on
#1542, allows one fix limited to these points.

- **The matrix gains a row.** It is the ordinary card carrying `type:change` and `hand-work` alone,
  through `rigger plan`, `rigger once` and `rigger run`. The 12 rows whose cards carry both hand
  labels are unchanged, so the matrix has 13 rows. The run cell of the new row requires the run's
  own report of this whole line:

  ```
    refuse  #10  it carries the hand label `hand-work`, which marks work a person does
  ```
- **The searches for the fault class**, a Ready order proof that observes selection only for cards
  with several hand labels, ran at `54b48148`:
  - `rg -n 'before it settles a kind|no selection step ran|no role or provisioning step was read'
    test -g '*.mjs'` hit only `hand-label.test.mjs:65` and `:90`, the matrix.
  - `rg -n 'before .*settles a kind|withHand\b|before .*hand refusal' test --glob '*.mjs'` hit only
    `hand-label.test.mjs`: `:65`, the matrix; `:160`, `withHand` itself; `:166`, the fixture's
    default labels; `:209` to `:232`, rows of `READY_ROWS`; and `:259`, the set-aside arrangement.

  The matrix was the only instance.
- **Both judges' single-label mutants, before and after.** Each is an `npm run mutation:receipt`
  with `--source src/workflow/next-action.mjs` over the whole of `test/hand-label.test.mjs`. Each
  inserts its code before the unchanged `return` at `next-action.mjs:118`.

  | Mutant | Inserted |
  |---|---|
  | Architect's | `if (given.hand.length === 1 && roles !== undefined) { const result = tierOf(card, 'engineer', roles.engineer); console.error('single Ready hand before refusal', card.number, card.hand, result); }`, over four lines |
  | Reviewer's | `if (given.hand.length === 1) console.error('SINGLE-L4', card.hand, tierOf(card, 'engineer', roles.engineer));` |

  - **At `652623ef` both have status `survived`.** The unmutated, mutated and restored runs each
    exited 0 with 48 of 48 passing. The mutated runs printed the early lookup for a single label,
    such as `SINGLE-L4 [ 'Hand-Work' ] { tier: 'standard' }`.
  - **At `54b48148` both have status `killed`.** The unmutated and restored runs passed 48 of 48.
    The mutated run exited 1, with 47 passing and 1 failing.
  - The failure is the matrix's `no selection step ran for a hand-labelled Ready card, in any row,
    on any verb's path`. Its diff added `'tierOf'` to the new row's `plan`, `once` and `run` cells,
    and to no other row.
  - In all four receipts the anchor was expected once and found once, and the file was restored to
    its preimage hash.
- **The L1 receipt with its result discarded.** It ran at `54b48148`. The presence check and the
  `return` are the original ones, and the mutant inserts one line before them:

  ```
  npm run mutation:receipt -- --source src/workflow/next-action.mjs --count 1
    --anchor "    return carries(card, epicLabel) || selecting(card, kinds).length === 0 ? { action: 'ignore' } : handRefused(given);"
    --replacement "    kindOf(card, kinds, epicLabel);
      return carries(card, epicLabel) || selecting(card, kinds).length === 0 ? { action: 'ignore' } : handRefused(given);"
    --test test/hand-label.test.mjs --test-name-pattern 'before it settles a kind' --timeout 900
  ```

  The receipt's own diff of the mutated file:

  ```
     if (given.hand?.length > 0 && escalation === undefined && forge === undefined && (card.forge?.stage ?? 'ready') === 'ready') {
  +    kindOf(card, kinds, epicLabel);
       return carries(card, epicLabel) || selecting(card, kinds).length === 0 ? { action: 'ignore' } : handRefused(given);
  ```

  - Its status is `killed`. The anchor was expected once and found once, and the file was restored
    to its preimage hash.
  - The unmutated and restored runs exited 0, 1 of 1 passing. The mutated run exited 1, 1 of 1
    failing, on the same matrix assertion.
  - Its diff added `'kindOf'` in 38 cells: 13 rows by three verbs, less H10's run.
- **proof:diff over `test/hand-label.test.mjs` at `54b48148`**, over merge base `d7cce1d3`. It
  exited 0. The head passed 48 of 48. The base, running the head's tests, exited 1 with 40 passing
  and 8 failing. The order matrix and H1, H5 (both), H6, H7 and H10 went `fail -> pass`. The Owner
  case passed on both sides.
- **`npm test` at `54b48148`**, on a clean checkout of that commit, exited 0: `tests 6813`,
  `pass 6811`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 2`. From `54b48148` to the head,
  `git diff` changes only this file, under `docs/journal/`.
- **`npm run test:host` at `54b48148`** exited 0: `tests 3101`, `pass 2996`, `fail 0`,
  `cancelled 0`, `skipped 105`, `todo 0`.
- **The host** for every run in this section was macOS arm64 27.2.1, Node v26.13.0, through its
  suite slot.
- **The revised order item.** The card's fourth revision extends that item to every in-scope row of
  "Ready rows", and asks for H1 with one hand label and with two. The matrix covers each row on each
  of its verbs, H10's run once the card carries its labels, and H1 both ways.

## Acceptance

| Item | Where it is met |
|---|---|
| 1. No timeline read, for each in-scope row and verb | `unworked` after `plan`, `once` and `run`, with the whitespace-free matcher. Each run cell is a run that reported the card's hand refusal itself, failed nothing, completed its own pull and read card 10's line of work. H10's run is the clock-held run past the labelling. proof:diff: red at the base for H1, H5 (both), H6, H7 and H10 |
| 2. Plan reports refused, naming each hand label, and for H2 to H5 nothing else | The card's only `rigger plan` line equals the whole refusal line for every in-scope row; the extra-reason receipt |
| 3. `R-SCHED-45`, from the event record | `unworked`: no `dispatch` or `dispatch.start` event for card 10 after `once`, or after a run that decided the card |
| 4. `R-SCHED-47`, no move, label or comment request | `unworked`: no forge write after `once`, or in the deciding run's own window |
| 5. `R-SCHED-47`, no escalation | `unworked`: no event for card 10 whose name holds `escalat` |
| 6. No selection step before the hand refusal, in each in-scope row and verb, and for H1 with one hand label and with two | The order matrix: no step function called, in any of its 13 rows, on any verb. H10's run is counted once the card carries its labels |
| 7. One killed receipt per step | L2 to L7 under "Evidence"; L1, with its result discarded, under "Restricted fix (PV-K66)" |
| 8. The order test runs through `factsCall` | The matrix runs `rigger plan`, `rigger once` and `rigger run`, which call `factsCall` at `src/cli/plan.mjs:93` and `src/cli/once.mjs:307` |
| 9. Owner line names `#101`, byte-identical at the merge base | The Owner case's exact line; proof:diff |
| 10. The Owner test fails on another number | The wrong-number receipt |
| 11. `// proves` names only driven, asserted ids | The order test names `R-SCHED-44`, which its matrix drives and asserts. The Owner case's test names `R-SCHED-51`. The table test's declaration is unchanged, because its line is outside G1 |
| 12. No existing `test/` line outside G1 changes | `git diff -U0 d7cce1d3 -- test/` changes or removes existing lines only in the order test at `:64`, the table test at `:244` and the Owner case's lines in the test at `:292`. Every other hunk adds lines |
| 13. `npm test` exits 0 at a named commit; only the journal changes after it | `54b48148`, under "Restricted fix (PV-K66)" |
| 14. One journal entry, named as `AGENTS.md` says | This file |
