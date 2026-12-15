<!-- ABOUTME: Records card 1726: the loop, never-stop and census-sighting bounds given the backstop, the escalation that settled R4 and G3, the receipts, and the loaded runs at the head. -->
# Test bounds on the backstop

#1726 gives the test-set real-clock bounds that #1721's loaded runs found the backstop, under
PV-U31. The card was read at `ec009e55`, its original reference, and a line number here is at `ec009e55`
unless it names another revision. "head" means `867a490c`, the last commit that changes code. The merge
base with `main` is `7b58734e`, as `git merge-base origin/main HEAD` prints: `9f6f7942` merged `main`
there, and before it the merge base was `ec009e55`. Compare the pull request's scope against `7b58734e`.
That merge brings #1723's N3 cells and adds two comment lines above N2 in
`test/never-stop.test.mjs`, so head numbers in that file from N2 on are two more than at `1b6e54b7`, and in
`test/loop.test.mjs` from L2's capture on they are one more, for the line round 3 adds there. The
restricted fix moves no line, so those numbers are the same at `9f6f7942` and at `867a490c`.
The backstop is `BACKSTOP`, 406 000 ms, which `test/loop.test.mjs` and `test/never-stop.test.mjs`
already import from `test/process-fixtures.mjs`. `test/census-sightings.mjs` gains its own import
line for it. `test/clock-report-verb-world.mjs` adds it to its existing import from that file.

## The escalation, and how the card settled it

The first pass stopped short of R4 and G3 with an `ambiguous` escalation,
[1726#issuecomment-7673915738](https://github.com/williacj/rigger/issues/1726#issuecomment-7673915738):

- `assertPreparedCache` asserted `prepareSighting`'s old per-read bound at `test/never-stop.test.mjs:2278`
  (`start.timeout <= 500`) and its old total at `:2292`–`:2293` (6 s, measured on the real clock).
  It runs on every real prepared census cell (`:1180`), in the test at `:2348`, and in G3's `:2358`.
- G3 then granted `:2403`, `:2406`, `:2644`, `:9521` and `:9525`, but not `:2278`, `:2292`–`:2293` or
  `:9531`, so the R4 item and the assertion-freeze item could not both hold.
- G3's `:2358` control needs a read late against its own bound but within the total, which holds only
  if the total stays above the per-read bound.

The author's revision grants `:2278`, `:2292`–`:2293` and `:9531` under G3, and fixes R4 at a per-read
bound of the backstop and a total of twice the backstop. The second pass below follows it.

## The head, item by item

| Item | Where at the head | What it is |
|---|---|---|
| R1's own waits and bounds | `test/loop.test.mjs` head `:2786`–`:2788` | the declaration is `{ timeout: BACKSTOP }` and its deadline is `bodyStart + BACKSTOP`. Its other waits are `claimOnce`'s `until(…, t)`, bounded by the test's signal. The guard's `within: 8_000` is L2's subject and is unchanged |
| G1 | head `:2429`, `:2438` | `beforeBound: elapsedMs < BACKSTOP`, both sites |
| L2's elapsed assertion | `:3110`, which the card cites as `:3111`; head `:3111` | `report.elapsedMs >= 8_000 && report.elapsedMs < BACKSTOP`; the lower bound and the message are unchanged |
| G2 | head `:2850`–`:2862` | clock readings `BACKSTOP + 99`, `+ 100`, `+ 101` from a body start of 100, expected `elapsedMs` `BACKSTOP - 1`, `BACKSTOP`, `BACKSTOP + 1`; `beforeBound` stays `true`, `false`, `false` |
| R2 | head `:1737` | `{ timeout: BACKSTOP }`; its subtests and body pass no bound |
| R3 | head `:5227`, waits at `:5231`–`:5232` | it relied on `WAIT_WITHIN`'s default; both `positive` waits now pass `BACKSTOP`. Its declaration has no `timeout` option, so the tier's per-test bound, the backstop, governs it |
| R4 | `test/census-sightings.mjs` head `:9`, `:107`, `:116`, and the five messages at `:115`, `:140`, `:167`, `:172`, `:174` | a new import line for `BACKSTOP`; the total is `clock() + BigInt(2 * BACKSTOP) * 1_000_000n`, 812 000 ms; each read's bound is `Math.min(BACKSTOP, remainingMs)`; each total-bound message names `${2 * BACKSTOP}` ms. The read-bound message already names the read's own `timeout` |
| G3, `:2632`'s test | `test/never-stop.test.mjs` head `:2634`–`:2636`, `:2645` | the synthetic readings past the total are `past`, `BigInt(2 * BACKSTOP + 1_000) * 1_000_000n`, held on one added line; the expected message is `exceeded its ${2 * BACKSTOP} ms total bound` |
| G3, `:9511`'s test | head `:9526`, `:9527`, `:9530`, `:9536` | the expected `settings.timeout` is `BACKSTOP`; the clock reads `BACKSTOP + 1` ms; the expected message is `exceeded its ${BACKSTOP} ms read bound`; the receipt's elapsed is `BACKSTOP + 1` ms |
| G3, `:2358`'s test | head `:2403`, `:2404`, `:2406` | read 012's expected timeout is `BACKSTOP`; the late reading is `BACKSTOP + 1` ms after its start; the control's total is `2 * BACKSTOP` ms |
| G3, `assertPreparedCache` | head `:2278`, `:2292`–`:2293` | each read's timeout is at most `BACKSTOP`, and the message names it; the measured preparation is at most `2 * BACKSTOP` ms, and the message names it |
| R5 | `test/never-stop.test.mjs` head `:4656`, added `:4677`–`:4678` | `{ timeout: BACKSTOP }`; two added lines read `processState(unread.group)` once per turn until it matches `/^(?:Z|$)/` or `BACKSTOP` ms have passed. `:4674`'s assertion is byte-identical (head `:4679`) |
| R6 | head `:6812`, `:6835` | `{ timeout: BACKSTOP }`; the upper tolerance is `ended - killed < BACKSTOP`, its message unchanged. `:6829`'s lower bound is byte-identical (head `:6834`) |
| G7 | `test/never-stop.test.mjs` `:4839` and `:4859`, head `:4844` and `:4864` | each upper tolerance `CLEANUP_BOUND + UNREAPED_BOUND / 2` is now `BACKSTOP`; the rest of each line, its lower check and the tests' declarations are unchanged |
| R7 | `test/loop.test.mjs` head `:2874`, `:2882`, `:2894` | `{ timeout: BACKSTOP }`, the child capture's `timeout: BACKSTOP`, and `result.elapsedMs < BACKSTOP` (G6) |
| L2's child capture | `test/loop.test.mjs` `:3072`, head `:3072`–`:3073` | `timeout: BACKSTOP + 60_000`, under one added comment line. Round 3 took it under `D33` rules 1 and 3, not under a G-grant; "Round 2's findings" says why |
| The held-maker waits | `test/clock-report-verb-world.mjs` head `:7`, `:43`; `test/loop.test.mjs` head `:5619` (L7), `:5719` (L14) | `positive(() => agent.held(10), BACKSTOP)`, and the import; under `D33` rules 1 and 3, as "Restricted fix (PV-K66)" says |

**Assert lines.** `git diff 7b58734e HEAD -- test/loop.test.mjs test/census-sightings.mjs test/never-stop.test.mjs | grep -E '^[-+]' | grep -v '^[-+]{3}' | grep assert`
at `867a490c` gives 16 changed lines on each side, and so does the diff from `ec009e55`. At `ec009e55` the
changed lines are:
- G2's three `elapsedMs` expectations, R7's `:2894` (G6), L2's `:3110` and R6's `:6830` (G5);
- G3's `:2278`, `:2292`, `:2403`, `:2406`, `:2644`, `:9521`, `:9525` and `:9531`;
- G7's `:4839` and `:4859`.

None is outside those grants. (`:2293`, the message line of `:2292`, holds no `assert`.)

**Existing lines changed** are only those in the table: R1, R2, R5, R6 and R7's declarations, R1's
deadline, R3's two waits, R7's capture, G1's two sites, G2's six lines, L2's line, G5's line, G6's
line, R4's bounds and messages, G3's readings, expected values and messages, and round 1's three
lines under `D33` rule 3 (below): `:2479`, `:2981` and `:3323`, G7's two lines, and round 3's L2
capture at `:3072` under `D33` rules 1 and 3. Added lines are R5's two, `test/census-sightings.mjs`'s
import, the `past` reading in `:2632`'s test, and the comment above L2's capture. The restricted fix
changes four more existing lines, the three waits and the import in the table's last row. The lines
`main`'s merge brings are #1723's, not this card's. No test is added or removed, so no test needs a `// proves` note.

## Red first, and the receipts

- **G2, red:** with G2's three cases at the backstop and `beforeBound` still comparing against
  `SETTLES_WITHIN.timeout`, the test failed on `assert.equal(before.beforeBound, true)` with
  `actual: false`. **Green:** with G1 applied, 1 test, 1 pass.
- **G1's receipt:** `npm run mutation:receipt -- --source test/loop.test.mjs --anchor 'beforeBound:
  elapsedMs < BACKSTOP' --count 2 --replacement 'beforeBound: elapsedMs < SETTLES_WITHIN.timeout'
  --test test/loop.test.mjs --test-name-pattern '^a target boundary uses its supplied clock on both
  sides of the single-pull deadline$'`, at `f4ee5c3c` on macOS arm64 27.2.1, Node v26.13.0:
  - anchor expected 2, found 2; `mutated: true`; `status: killed`;
  - unmutated: exit 0, 1 test, passing;
  - mutant: exit 1, 1 test, failing as an assertion at head `:2857`, `false !== true`, which is
    `before.beforeBound`;
  - restored: exit 0, 1 test; the file's hash before the run and after it are the same,
    `980d1fef…a178`.
  The receipt's full output is kept locally, beside the load script, and not quoted.
- **G3, red:** with G3's edits made and `prepareSighting` still at 500 ms and 6 s, a host run of the
  three G3 tests and the `:2348` test, on macOS arm64 27.2.1, gave 4 tests, 1 pass, 3 fail:
  - `:2632`'s test: `The input did not match the regular expression /exceeded its 812000 ms total
    bound/`, actual `exceeded its 6000 ms total bound`;
  - `:9511`'s test: `/exceeded its 406000 ms read bound/` did not match `a controlled sighting
    preparation read threw before returning`, because the reader's `settings.timeout` was 500;
  - `:2358`'s test: an assertion failed, `Expected values to be strictly equal`, on read 012's timeout;
  - `:2348`'s test passed, since 500 is within the new `:2278` bound.
- **G3, green:** with R4's change applied, the same run gave 4 tests, 4 pass.
- **R4's receipts**, each `npm run mutation:receipt` on `test/census-sightings.mjs` with
  `--test test/never-stop.test.mjs --test-name-pattern '^C615 preparation refuses a returned read
  past its configured deadline$'`, at `30c75104` on macOS arm64 27.2.1. Each found its anchor once,
  mutated, and restored the file with the same hash before and after. Each ran the unmutated test
  (exit 0, 1 test), the mutant (exit 1, 1 test) and the restored test (exit 0). All three were killed:

| Mutation | Anchor → replacement | What the mutant did | Failed on (head line) |
|---|---|---|---|
| per-read bound back to 500 ms | `Math.min(BACKSTOP, remainingMs)` → `Math.min(500, remainingMs)` | the read's bound became 500 ms, so the reader's `assert.equal(settings.timeout, BACKSTOP)` threw and the preparation refused with `read threw before returning` | `:9530`, the expected read-bound message |
| total back to 6 s | `clock() + BigInt(2 * BACKSTOP) * 1_000_000n` → `clock() + 6_000_000_000n` | the remaining time capped the first read's bound at 6 000 ms, so the reader's assertion threw the same way | `:9530` |
| total equal to the per-read bound | the same anchor → `clock() + BigInt(BACKSTOP) * 1_000_000n` | a read `BACKSTOP + 1` ms long also passed the total, so the total check refused first, with `exceeded its 812000 ms total bound` (the message still names the unmutated total) | `:9530` |

  The third shows that the total must stay above the per-read bound, for `:9511`'s test as well as for
  `:2358`'s control.

## Round 1's findings

Both judges ruled needs revision at `08b45f1d`. What each finding asked, and what the head does:

- **R7 passed a world past the backstop** (both judges). `boundedPhaseResult` clamped elapsed time at
  20 000 ms (`test/loop.test.mjs:2479`), below R7's new upper bound at `:2894`. The class is an
  elapsed-time upper assertion whose producer clamps the value below the asserted ceiling; the judges'
  search, `rg -n 'Math\.min\(20_000, Math\.round\(boundary\.elapsedMs\)\)|result\.elapsedMs < BACKSTOP' test/loop.test.mjs`,
  finds the producer and its one upper assertion, and the wider `rg -n 'Math\.min\([0-9_A-Z]+, Math\.round\([a-zA-Z.]*[eE]lapsed' test`
  finds only that producer. The head clamps at `BACKSTOP` (head `:2479`), so a world at or past R1's
  bound reports `BACKSTOP` and R7 rejects it. R7 is a test the acceptance names, so `D33` rule 3 lets
  this card change the helper it loads; no `assert` line changes.
- **The child outcome named an inner timeout only at R1's former 10 000 ms** (architect). The class is
  a consumer or fixture that encodes R1's old timeout as the child's termination signature. `rg -n
  'test timed out after' test tools` at the head gives the classifier (`test/loop.test.mjs:2981`), its
  fixture (head `:3324`), and five other hits that each match their own test's timer, not R1's:
  `test/suite-test-bound.test.mjs:193`, `test/suite-reaper.test.mjs:403` and `:409`, and
  `test/never-stop.test.mjs` head `:3976` and `:10063`. The classifier and its fixture now read
  `test timed out after ${BACKSTOP}ms`; `:3324`'s assertion (head `:3325`) is unchanged. The test is the card's own
  under `D33` rule 1, since a judge's blocking finding names its class.
- **Two exit-cleanup tolerances in R6's class** (`test/never-stop.test.mjs:4839` and `:4859`, head
  `:4844` and `:4864`; architect). Completing the class changed two `assert` lines the freeze held, so
  it went to the card's author, who added G7. "G7" below records the change.
- **Item 8's witnesses** (reviewer). The `:2358` test checks `assertPreparedCache`'s audit of a forged
  receipt, not `prepareSighting`'s refusal. The author split the item: `:2632` and `:9511` are the
  refusal witnesses, and `:2358` is the cache-audit witness. No code changed for it; the G3 table rows
  above already show each witness.
- **Evidence for the submitted tree** (both judges). Round 1's answer ran at `1b6e54b7`; round 2 then
  found those runs incomplete, and round 3's runs at `9f6f7942` answer it. The pid files are named.

**Red first, and the receipts**, at macOS arm64 27.2.1 with Node v26.13.0, through the second host's
slot:

- **R7, before the fix:** a receipt at `08b45f1d` that hands `boundedPhaseResult`'s `targetBoundary`
  the clock `() => bodyStart + BACKSTOP + 1` (anchor found once) **survived**: unmutated exit 0, mutant
  exit 0, 1 test each, file restored with the same hash. That is the defect.
- **R7, after the fix:** the same receipt at `bcc3719e` was **killed**: the mutant failed R7 at head
  `:2894`, `result.elapsedMs < BACKSTOP`; unmutated and restored exit 0, hash unchanged.
- **The classifier, red:** with the fixture at `${BACKSTOP}ms` and the classifier still at
  `10000ms`, the child-outcome test failed at `:3324`, actual `'nonzero exit'`. **Green:** with the
  classifier changed, it passed, and so did R7 and L2 (3 tests, 3 pass).
- **The classifier's receipt** at `bcc3719e`, replacing the classifier's `${BACKSTOP}ms` with
  `'test timed out after 10000ms'` (anchor found once), was **killed** at `:3324`, actual
  `'nonzero exit'`; hash unchanged.

## G7

- **Red:** a receipt at `bcc3719e` (on the tree of `e05b0732`) that delays `cleanedUp`'s observation of
  the caller's exit, `const ended = Date.now();` → `const ended = Date.now() + 1_501;` (anchor found
  once), was **killed**: both tests whose titles start `given a process table that stops answering
  once the exit cleanup` failed, `the caller ended 2516 ms after its first kill` at head `:4844` and
  `the caller ended 2513 ms after the census's kill` at `:4864`. That is the give-up G7 removes.
- **Green:** the same receipt at `1b6e54b7` **survived**: unmutated and mutant each exit 0 with
  2 tests passing, file restored with the same hash.
- **The upper bound still bounds:** at `1b6e54b7`, `Date.now() + BACKSTOP` in the same place was
  **killed**, both tests failing at head `:4844` and `:4864` on `the caller ended 407007 ms after …`.
- **The class search:** `rg -n 'CLEANUP_BOUND \+ UNREAPED_BOUND / 2' test` gives no hit at
  `1b6e54b7`. The wider `rg -n "ended - [a-zA-Z.]+ <[^=]" test` also finds four upper checks against
  `KILL_BOUND`, 10 000 ms (`src/substrate/process.mjs:103`), at head `:4173`, `:4225`, `:4539` and
  `:4626`. They bound the caller's exit by L0's kill bound, not by the cleanup's 1 500 ms tolerance G7
  names, so they are outside its class. They are named here for their own card (`R-CARD-42`).

**Found outside the card:**

- CI's fast job on the merge of `08b45f1d` failed L14 ("L14: a drain that reads admission closed …")
  on `the condition () => agent.held(10) did not hold within 5000 ms`. That wait (`test/loop.test.mjs`
  head `:5719`) took `WAIT_WITHIN`'s default and is not one of R1 to R7. Round 3's reviewer made its
  class the card's own, and "Restricted fix (PV-K66)" fixes it.
- The architect's local run failed once in `test/forge-runners.test.mjs:382` (`3 !== 2` proxy
  requests) and passed on retry. That file is unchanged here; it is named for its own card.

## Round 2's findings

Both judges ruled needs revision at `e15ab0b4`, whose code is `1b6e54b7`'s. What each finding asked, and
what the head does:

- **L2's capture could end R1's child before R1's own timer reported** (architect). At `1b6e54b7` R1's
  declaration and L2's `spawnSync` capture were both `BACKSTOP`, and the capture starts before the child
  has loaded the file and armed R1's timer, so the capture fires first and `childOutcome` reports
  `parent timeout`, never `inner target timeout`. The class is an R1 child capture that expires before
  an inner deadline it is expected to classify. The judge's search, `rg -n -A10 'targetName = .*single
  pull returns' test/loop.test.mjs`, finds two captures: R7's at head `:2882` and L2's at head `:3073`.
  - R7's is outside the class: R7 classifies nothing, it asserts the child's status is 0 and prints its
    signal and error code, and item 12 asks for its capture to be the backstop.
  - L2's capture is now `BACKSTOP + 60_000`, with one comment line above it (head `:3072`–`:3073`). No
    G-grant covers that line. Round 3 took it under `D33` rule 1, because a judge's blocking finding
    names its class, and rule 3, because L2 is a test the acceptance names (item 3); no `assert` line
    changes. The judges rule on whether those rules reach it.
  - **The probe**, at `46c74e0b` on the second host (macOS arm64 27.2.1, Node v26.13.0): R1's declaration
    at 1 200 ms with a 4 s stall at its body's start that ends on the test's abort, and the classifier's
    literal at `1200ms`, then L2 alone by `--test-name-pattern`. With L2's capture at 1 200 ms, equal to
    R1's bound, the child line was `kind: parent timeout`, `errorCode: ETIMEDOUT`. With the capture at
    `1_200 + 60_000`, the head's margin, it was `kind: inner target timeout`, `errorCode: null`. Both
    arms then failed L2 on its provenance assertion, as the stall precedes both worlds; the
    classification line is the observation. The file was restored with the same hash, and `git status`
    was clean.
- **#1723's N3 proof** (reviewer). `main` at `7b58734e` holds #1723, and `9f6f7942` merges it. Its two
  N3 cells are `test/exit-read-bound.test.mjs:289`, the upper cell (`ended - killed < BOUND +
  UNREAPED_BOUND / 2`), and `:298`, the lower cell (`ended - killed >= BOUND`), each on the stand-in
  host's clock. Both passed in `9f6f7942`'s pre-commit `npm test`, quoted under "Runs".
- **The loaded L2 failure** (both judges). `head-loop-3`'s child output was lost: that run
  set no custody prefix, and its suite trace directory did not survive the host's restart, so the failed
  R1 child's assertion cannot be quoted, and its root cause is unknown. Round 3 ran the loaded loop file
  three more times at `9f6f7942`, each with `RIGGER1099_PRIVATE_EVIDENCE_PREFIX` set, so L2 kept its
  child's stdout, stderr and absence record locally under `custody-<n>-l2`, named and not quoted. In all
  three L2 passed, its child line `kind: exited zero`, `status: 0`, `phase: Q`, `guardBeforeInnerBound:
  before`, and each kept child stdout records R1 passing, 1 test, 1 pass. Together with `head-loop-4`
  and the ten `l2diag` runs, that is fourteen loaded L2 passes with the child output kept and no
  reproduction. The runs are under "Runs".
- **The journal** (both judges). Round 3 moved "head" from `1b6e54b7` to `9f6f7942`; the run
  items are 16, 17 and 19; the closing search records that G7 brought `:4839` and `:4859` into the card.

## Runs

The load is #1721's: 24 `yes > /dev/null` spinners started 65 s before the run and ended after it.
The loaded runs went through the laptop's suite slot, on macOS arm64 27.2.1 with Node v26.13.0 and
12 CPUs. A local script records each run's spinner pids in `<run>.pids` beside it, which this entry
names and does not quote. Times are local. Loads are the one-minute average.

Every run at `1b6e54b7` is quoted here, the two red ones included. These ran before round 2; round 3's
runs at `9f6f7942` follow them, and the runs at the head are under "Restricted fix (PV-K66)".

- **`npm test -- test/loop.test.mjs` under the load**, for item 16:
  - **at `1b6e54b7`, pids in `head-loop-4.pids`: exit 0.** 24 spinners started at 20:45:19; load 84.84
    at the start and 191.00 at the end; run 20:46:24 to 20:54:50; 0 spinners alive afterwards;
    345 tests, 345 pass, 0 fail, 0 cancelled, 0 skipped. Nothing was left out. The rows passed: R2 in
    6 373 ms, R1 in 4 575 ms, G2's test in 0.2 ms, R7 in 7 402 ms, L2 in 10 357 ms, R3 (J16) in
    1 414 ms and the child-outcome test in 0.1 ms. This run set `RIGGER1099_PRIVATE_EVIDENCE_PREFIX`
    so that L2 kept its child's streams locally; L2 removes that variable from its child's
    environment, and nothing else reads it.
  - **at `1b6e54b7`, pids in `head-loop-3.pids`: exit 1.** 24 spinners started at 18:10:12; load
    78.50 at the start and 402.86 at the end; run 18:11:17 to 18:20:14; 0 spinners alive afterwards;
    345 tests, 344 pass, 1 fail. L2 failed at `:3130` of that commit (head `:3131`), `assert.equal(target.status, 0, …)`, with
    `{"kind":"nonzero exit","status":1,…,"phase":"Q","guardBeforeInnerBound":"before",…}`: R1's child
    exited 1, not on a timeout, in a test that took 14 817 ms. That run kept no child output, so I do
    not know what failed in the child.
  - **A diagnostic, pids in `l2diag.pids`:** under the same load, 24 spinners from 20:13:39, load 132.68
    at the start and 185.15 at the end, L2 ran alone ten times with its child's streams kept. All ten
    exited 0. The failure did not reproduce.
- **`npm run test:host -- '--test-skip-pattern=^A0 exit answered control: the after-state sighting is
  confirmed live before the kill$' test/never-stop.test.mjs` under the load**, for item 17. The pattern
  leaves out exactly N2, the test at `:3502` (head `:3505`); its title occurs once in the file, and each run's log
  names it only in the command line.
  - **at `1b6e54b7`, pids in `head-host-4.pids`: exit 0.** 24 spinners started at 19:11:41; load
    105.32 at the start and 308.48 at the end; run 19:12:46 to 19:27:13; 0 spinners alive afterwards;
    667 tests, 666 pass, 0 fail, 0 cancelled, 1 skipped. The skip is the test's own: `A0 zombie exit
    E4` skipped itself with `forcing not reached before the real bound`. R5, R6, G7's two tests,
    B0 exit F6z (#1721's N1), the G3 tests and the `:2348` test passed.
  - **at `1b6e54b7`, pids in `head-host-3.pids`: exit 1.** 24 spinners started at 17:28:24; load
    145.07 at the start and 462.91 at the end; run 17:29:29 to 17:44:06; 0 spinners alive afterwards;
    667 tests, 663 pass, 1 fail, 3 skipped (each the test's own). `U2 exit F4e: an empty confirming
    answer then a failed read` failed in `forcedExit` (head `:3240`) on `'B5' !== 'B1'`: the exit took
    the branch "the read of the group just before its kill failed while signal 0 still reached"
    instead of the one the forcing asks for. That branch turns on L0's own read deadline, not on a
    bound this card sets, and the cell is none of R1 to R7. It passed in every other loaded host run
    here and in all twenty of #1721's. It is named here for its own card (`R-CARD-42`).
- **`npm test`** ran in the pre-commit hook of `1b6e54b7` on the second macOS arm64 host: 6727 tests,
  6725 pass, 0 fail, 0 cancelled, 2 todo. Round 3's runs at `9f6f7942` follow.

### Round 3's runs, at `9f6f7942`

Every run at `9f6f7942` is quoted here, the red one included. The loaded runs went through the laptop's
suite slot under the same load and script.

- **`npm test -- test/loop.test.mjs` under the load**, for item 16, each with L2's child streams kept:
  - **`custody-3.pids`: exit 0.** 24 spinners started at 16:24:39; load 51.34 at the start and 124.48
    at the end; run 16:25:44 to 16:32:13; 0 spinners alive afterwards; 345 tests, 345 pass, 0 fail,
    0 cancelled, 0 skipped. The rows passed: R2 in 4 197 ms, R1 in 2 003 ms, G2's test in 0.2 ms, R7 in
    2 350 ms, L2 in 9 179 ms, R3 (J16) in 1 363 ms and the child-outcome test in 0.1 ms.
  - **`custody-2.pids`: exit 0.** 24 spinners started at 16:14:11; load 32.85 at the start and 77.14
    at the end; run 16:15:16 to 16:21:46; 0 spinners alive afterwards; 345 tests, 345 pass, 0 fail,
    0 cancelled, 0 skipped. R2 in 4 072 ms, R1 in 1 956 ms, R7 in 2 317 ms, L2 in 9 256 ms, R3 in
    1 561 ms; G2's test and the child-outcome test passed.
  - **`custody-1.pids`: exit 1.** 24 spinners started at 15:40:14; load 45.45 at the start and 241.06
    at the end; run 15:41:19 to 15:52:03; 0 spinners alive afterwards; 345 tests, 339 pass, 6 fail. R1,
    R2, R7, J16 and L2 (10 403 ms, child `exited zero`) passed. The six failures are none of R1 to R7,
    and each gave up on a wait shorter than the backstop (line numbers here are at `9f6f7942`):
    - `J14: run hands its injected clock to L3 while a claim is held` (`:5010`), `J14: run prints the
      report hand-over before its card lines without changing the card status` (`:5026`), `J4: once
      never arms or fires a clock report while its claim is held` (`:5096`), `L3: once with a clock
      trigger declared fires one pull, arms nothing and polls nothing` (`:5391`) and `L7: through the
      run verb, a clock-held run fires a pull at its slot release` (`:5619`), each on `the condition
      () => agent.held(10) did not hold within 5000 ms`, `WAIT_WITHIN`'s default
      (`test/loop-world.mjs:139`);
    - `hand-over ways: a refusal met at each of several pulls before the first hand-over is written once
      in it` (`:5900`), on `the condition () => written.length === 1 did not hold within 15000 ms`, a
      quarter of `BOUNDS[60_000]`.
    The first five are L14's class, which "Restricted fix (PV-K66)" fixes. The sixth is an explicit
    quarter-bound on hand-over output, outside that class and unchanged, named here for its own card
    (`R-CARD-42`).
- **`npm run test:host -- '--test-skip-pattern=^A0 exit answered control: the after-state sighting is
  confirmed live before the kill$' test/never-stop.test.mjs` under the load**, for item 17, pids in
  `head-host-5.pids`: **exit 0.** 24 spinners started at 15:56:38; load 91.03 at the start and 148.11
  at the end; run 15:57:43 to 16:10:27; 0 spinners alive afterwards; 667 tests, 667 pass, 0 fail,
  0 cancelled, 0 skipped. The pattern leaves out exactly N2 (head `:3505`), and the run's log names it
  only in the command line. R5, R6, G7's two tests, B0 exit F6z (#1721's N1), the G3 tests and the
  `:2348` test passed.
- **`npm test`**, for item 19, ran in the pre-commit hook of `9f6f7942` on the second macOS arm64 host:
  6824 tests, 6822 pass, 0 fail, 0 cancelled, 0 skipped, 2 todo. #1723's two N3 cells passed in it.
  The restricted fix then changed code, so its runs replace these as the head's evidence.

### Earlier runs

These ran before G7. The runs above supersede them.

- **`npm test -- test/loop.test.mjs` under the load** at `bcc3719e`, pids in
  `head-loop-2.pids`:
  - spinners: 24, started at 14:06:05;
  - load: 49.12 at the start and 95.54 at the end;
  - run: 14:07:10 to 14:15:19, **exit 0**;
  - spinners alive afterwards, by `ps -p` over the recorded pids: 0;
  - result: 345 tests, 345 pass, 0 fail, 0 cancelled, 0 skipped. Nothing was left out.
  - The rows passed: R2 in 5 612 ms, R1 in 4 835 ms, G2's test in 0.7 ms, R7 in 3 148 ms, L2 in
    9 942 ms, R3 (J16) in 1 960 ms, and the child-outcome test in 0.1 ms.
- **`npm run test:host -- '--test-skip-pattern=^A0 exit answered control: the after-state sighting is
  confirmed live before the kill$' test/never-stop.test.mjs` under the load** at
  `bcc3719e`, pids in `head-host-2.pids`. The pattern leaves out exactly N2, the test at `:3502`; its
  title occurs once in the file, and the run's log names it only in the command line.
  - spinners: 24, started at 14:55:42;
  - load: 47.16 at the start and 197.61 at the end;
  - run: 14:56:47 to 15:10:42, **exit 0**;
  - spinners alive afterwards, by `ps -p` over the recorded pids: 0;
  - result: 667 tests, 667 pass, 0 fail, 0 cancelled, 0 skipped.
  - R5, R6, B0 exit F6z (#1721's N1), the G3 tests and the `:2348` test passed.
- **`npm test`** ran in the pre-commit hook of `bcc3719e` on the second macOS arm64
  host: 6727 tests, 6725 pass, 0 fail, 0 cancelled, 2 todo.

These ran before round 1:


- **`npm test -- test/loop.test.mjs` under the load**, at `f4ee5c3c`, pids in `head-loop-1.pids`:
  - spinners: 24, started at 09:00:00;
  - load: 80.42 at the start and 282.74 at the end;
  - run: 09:01:05 to 09:09:19, **exit 0**;
  - spinners alive afterwards, by `ps -p` over the recorded pids: 0;
  - result: 345 tests, 345 pass, 0 fail, 0 cancelled, 0 skipped. Nothing was left out.
  - The rows passed: R2 in 6 042 ms, R1 in 2 688 ms, G2's test in 0.3 ms, R7 in 3 744 ms, L2 in
    9 945 ms and R3 (J16) in 1 080 ms.
- **`npm run test:host -- '--test-skip-pattern=^A0 exit answered control: the after-state sighting is
  confirmed live before the kill$' test/never-stop.test.mjs` under the load**, at `30c75104`, pids in `head-host-1.pids`. The pattern leaves out exactly N2, the test at `:3502`; its title occurs once in the
  file, and the run's report holds no result for it.
  - spinners: 24, started at 11:13:00;
  - load: 48.50 at the start and 300.27 at the end;
  - run: 11:14:05 to 11:27:45, **exit 0**;
  - spinners alive afterwards, by `ps -p` over the recorded pids: 0;
  - result: 667 tests, 665 pass, 0 fail, 0 cancelled, 2 skipped.
  - The two skips are the tests' own, not the pattern's: `U1 exit K1 answered` skipped itself with
    `no answered confirmation: C4/F2z`, and `A0 exit F4e` with `forcing not reached before the real
    bound`.
  - R5, R6, B0 exit F6z (#1721's N1) and the G3 tests passed.
- **`npm test`** ran in the pre-commit hooks of `f4ee5c3c`, `37754552` and `30c75104`: each gave 6727
  tests, 6725 pass, 0 fail, 0 cancelled, 2 todo. The first ran on the laptop and the other two on a
  second macOS arm64 host.
- **Focused, unloaded, before the commit:** the six loop tests above (9 tests with R2's subtests),
  9 pass; and `npm run test:host` over R5 and R6, 2 tests, 2 pass.

## Restricted fix (PV-K66)

Both judges ruled needs revision at `788b2e11` in round 3. The coordinator allowed one restricted fix,
[1542#issuecomment-7739603079](https://github.com/williacj/rigger/issues/1542#issuecomment-7739603079),
for two points only.

**The held-maker waits** (reviewer). The class is a loop test waiting for a maker's held marker that
fails under load because `positive` inherits `WAIT_WITHIN`, 5 000 ms. A judge's blocking finding names
it, so `R-CARD-42` to `R-CARD-48` and `D33` rule 1 make its instances the card's own, and `D33` rule 3
reaches the tests and the helper they load. `test/clock-report-verb-world.mjs` is outside the card's
"Lands in"; it is a test file the class's search returns, which is `R-CARD-42`'s exception.

- **The judge's search**, `git grep -n -F 'positive(() => agent.held(10))' <ref> -- test`:
  - at `788b2e11`: `test/clock-report-verb-world.mjs:43`, `test/loop.test.mjs:5619` (L7) and `:5719` (L14);
  - at `867a490c`: no hit. `git grep -n -F 'positive(() => agent.held(10), BACKSTOP)' 867a490c -- test`
    returns the same three lines.
- Each site keeps its condition and now passes `BACKSTOP`. No `assert` line changes.
- **The judge's clock probe**, on macOS arm64 27.2.1 with Node v26.13.0, at all three sites at once: each
  wait's first poll is false, and its clock reads 0 and then 5 001 ms. One run selected the six tests
  behind the sites: the two J14 tests, J4 and L3 through the helper, and L7 and L14.
  - **Before**, at `788b2e11` with the bound left `undefined`: exit 1, 6 tests, 6 fail, 0 cancelled, each
    on `did not hold within 5000 ms`.
  - **After**, on `867a490c`'s tree with `BACKSTOP`: exit 0, 6 tests, 6 pass.
  - Both files were restored byte for byte after each arm.
- **Not changed, for a flake card:** `git grep -n -E 'positive\(\(\) => .*dispatches\.held\(\)' 867a490c -- test`
  returns 33 lines that wait on a held maker through `dispatches.held()` without passing the backstop. The
  judge's search does not return them, and none failed in the loaded loop runs quoted here.

**The journal** (both judges). The entry now names `ec009e55` as the card's original reference and
`7b58734e` as the merge base. The R4 receipts cite the refusal assertion at head `:9530`, and round 1's
G7 note cites head `:4844` and `:4864`. Every other line citation was read at the revision it claims;
`custody-1`'s lacked a revision and now name `9f6f7942`.

### The runs at `867a490c`

Every run at this commit is quoted here. The loaded runs used the same load, script and slot as above.

- **`npm test -- test/loop.test.mjs` under the load**, for item 16, pids in `custody-4.pids`: **exit 0.**
  24 spinners started at 09:45:50; load 25.75 at the start and 83.93 at the end; run 09:46:55 to
  09:53:05; 0 spinners alive afterwards; 345 tests, 345 pass, 0 fail, 0 cancelled, 0 skipped. No failure
  is left to account for. The fixed waits' tests passed: J14 in 2 929 and 3 345 ms, J4 in 3 082 ms, L3 in
  3 002 ms, L7 in 8 601 ms and L14 in 3 529 ms. So did R1, R2, R7, J16 and L2 (9 133 ms), whose kept child
  stdout records R1 passing. This run's load was lower than `custody-1`'s, so the clock probe, not this
  run, shows that the five-second limit is gone.
- **`npm run test:host -- '--test-skip-pattern=^A0 exit answered control: the after-state sighting is
  confirmed live before the kill$' test/never-stop.test.mjs` under the load**, for item 17. The pattern
  leaves out exactly N2 (head `:3505`), and each run's log names it only in the command line.
  - **pids in `head-host-7.pids`: exit 0.** 24 spinners started at 10:38:50; load 88.40 at the start and
    66.24 at the end; run 10:39:55 to 10:52:36; 0 spinners alive afterwards; 667 tests, 667 pass, 0 fail,
    0 cancelled, 0 skipped. R5, R6, G7's two tests, B0 exit F6z, the G3 tests and the `:2348` test passed.
  - **An earlier attempt, pids in `head-host-6.pids`: exit 1.** 24 spinners started at 09:54:31; load
    32.38 at the start and 211.04 at the end; run 09:55:36 to 10:26:52; 0 spinners alive afterwards;
    667 tests, 664 pass, 0 fail, 1 cancelled, 2 skipped by themselves. `C2 exit A3 failure: a confirming
    read failed after its probe` ended on `test timed out after 20000ms`, its own `SETTLES_WITHIN` bound.
    The host slept during this run: its power log records sleeps between 09:56:47 and 10:17:47. Adding up
    the tests' durations puts that test from 10:16:46 to 10:17:09, inside the sleep from 10:16:20 to
    10:17:11, and puts each of the other four tests that took over 15 s in a sleep too. The test passed in
    735 to 1 230 ms in the five loaded host runs before. `test/never-stop.test.mjs` is unchanged since `9f6f7942`, where it passed. The repeat prevented sleep with
    `caffeinate -dims`.
- **`npm test`**, for item 19, ran in the pre-commit hook of `867a490c` on the second macOS arm64 host:
  6824 tests, 6822 pass, 0 fail, 0 cancelled, 0 skipped, 2 todo.
- **`npm run test:host`**, the whole host suite, unloaded, on the second host: 3101 tests, 2996 pass,
  0 fail, 0 cancelled, 105 skipped. The skips are the tests' own: 102 need a live Claude, Codex, `gh` or
  launchd opt-in, two need a case-sensitive filesystem, and one does not know this host's `gh` version.
- Every later commit changes only this journal, so `git diff 867a490c HEAD -- test src package.json` is
  empty at the head.

## Searches

- **R6's fault class, an upper real-clock tolerance on a census's exit time:**
  `rg -n "CLEANUP_BOUND \+ UNREAPED_BOUND / 2" test` at `ec009e55` gives `test/never-stop.test.mjs:4839`,
  `:4859` and `:6830`. `:6830` is R6 (G5). `:4839` and `:4859` were outside the card when this search
  first ran; round 1's verdicts named them, the author added G7 for them, and the head changes both
  (head `:4844` and `:4864`), as "G7" records. At `9f6f7942` the same search gives no hit. The
  operand `BOUND + UNREAPED_BOUND / 2` at `test/exit-read-bound.test.mjs:292` is #1723's N3 cell on
  an injected clock, the deterministic proof the card depends on, not a real-clock tolerance.
- **R4's bounds in assertions:** the escalation's search, `rg -n "500 ms|6000 ms|6_000_000_000n|501_000_000n|timeout, 500|six-second" test/never-stop.test.mjs`,
  gave 11 hits at `ec009e55`: `:2278`, `:2292`, `:2293`, `:2403`, `:2404`, `:2406`, `:2644`, `:9521`,
  `:9522`, `:9525` and `:9531`. Each is a G3 line or a synthetic reading. At `30c75104` the same search
  gives none.
- **R4's messages elsewhere:** `rg -ln "controlled sighting" test` at `30c75104` lists only
  `test/census-sightings.mjs`, whose messages name the head's bounds. `rg -n "\b6000 ms|6_000_000_000n"
  test` gives no hit at `30c75104`. `\b500 ms` hits only `test/provider-codex.test.mjs` (`:74`, `:76`, `:345`,
  `:493`), Codex's own start bound, which is not `prepareSighting`'s.
