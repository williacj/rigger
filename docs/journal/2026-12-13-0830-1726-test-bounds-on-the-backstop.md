<!-- ABOUTME: Records card 1726: the loop, never-stop and census-sighting bounds given the backstop, the escalation that settled R4 and G3, the receipts, and the loaded runs at the head. -->
# Test bounds on the backstop

#1726 gives the test-set real-clock bounds that #1721's loaded runs found the backstop, under
PV-U31. The merge base is `ec009e55`. Line numbers are at the merge base unless they say "head", which means `bcc3719e`, the last commit that changes code.
The backstop is `BACKSTOP`, 406 000 ms, which `test/loop.test.mjs` and `test/never-stop.test.mjs`
already import from `test/process-fixtures.mjs`. `test/census-sightings.mjs` gains its own import
line for it; no existing import line changes.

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
| L2's elapsed assertion | `:3110`, which the card cites as `:3111`; head `:3110` | `report.elapsedMs >= 8_000 && report.elapsedMs < BACKSTOP`; the lower bound and the message are unchanged |
| G2 | head `:2850`–`:2862` | clock readings `BACKSTOP + 99`, `+ 100`, `+ 101` from a body start of 100, expected `elapsedMs` `BACKSTOP - 1`, `BACKSTOP`, `BACKSTOP + 1`; `beforeBound` stays `true`, `false`, `false` |
| R2 | head `:1737` | `{ timeout: BACKSTOP }`; its subtests and body pass no bound |
| R3 | head `:5226`, waits at `:5230`–`:5231` | it relied on `WAIT_WITHIN`'s default; both `positive` waits now pass `BACKSTOP`. Its declaration has no `timeout` option, so the tier's per-test bound, the backstop, governs it |
| R4 | `test/census-sightings.mjs` head `:9`, `:107`, `:116`, and the five messages at `:115`, `:140`, `:167`, `:172`, `:174` | a new import line for `BACKSTOP`; the total is `clock() + BigInt(2 * BACKSTOP) * 1_000_000n`, 812 000 ms; each read's bound is `Math.min(BACKSTOP, remainingMs)`; each total-bound message names `${2 * BACKSTOP}` ms. The read-bound message already names the read's own `timeout` |
| G3, `:2632`'s test | `test/never-stop.test.mjs` head `:2634`–`:2636`, `:2645` | the synthetic readings past the total are `past`, `BigInt(2 * BACKSTOP + 1_000) * 1_000_000n`, held on one added line; the expected message is `exceeded its ${2 * BACKSTOP} ms total bound` |
| G3, `:9511`'s test | head `:9524`, `:9525`, `:9528`, `:9534` | the expected `settings.timeout` is `BACKSTOP`; the clock reads `BACKSTOP + 1` ms; the expected message is `exceeded its ${BACKSTOP} ms read bound`; the receipt's elapsed is `BACKSTOP + 1` ms |
| G3, `:2358`'s test | head `:2403`, `:2404`, `:2406` | read 012's expected timeout is `BACKSTOP`; the late reading is `BACKSTOP + 1` ms after its start; the control's total is `2 * BACKSTOP` ms |
| G3, `assertPreparedCache` | head `:2278`, `:2292`–`:2293` | each read's timeout is at most `BACKSTOP`, and the message names it; the measured preparation is at most `2 * BACKSTOP` ms, and the message names it |
| R5 | `test/never-stop.test.mjs` head `:4654`, added `:4675`–`:4676` | `{ timeout: BACKSTOP }`; two added lines read `processState(unread.group)` once per turn until it matches `/^(?:Z|$)/` or `BACKSTOP` ms have passed. `:4674`'s assertion is byte-identical (head `:4677`) |
| R6 | head `:6810`, `:6833` | `{ timeout: BACKSTOP }`; the upper tolerance is `ended - killed < BACKSTOP`, its message unchanged. `:6829`'s lower bound is byte-identical (head `:6832`) |
| R7 | `test/loop.test.mjs` head `:2874`, `:2882`, `:2894` | `{ timeout: BACKSTOP }`, the child capture's `timeout: BACKSTOP`, and `result.elapsedMs < BACKSTOP` (G6) |

**Assert lines.** `git diff ec009e55 HEAD -- test/ | grep -E '^[-+]' | grep -v '^[-+]{3}' | grep assert`
at `bcc3719e` gives 14 changed lines on each side:
- G2's three `elapsedMs` expectations, R7's `:2894` (G6), L2's `:3110` and R6's `:6830` (G5);
- G3's `:2278`, `:2292`, `:2403`, `:2406`, `:2644`, `:9521`, `:9525` and `:9531`.

None is outside those grants. (`:2293`, the message line of `:2292`, holds no `assert`.)

**Existing lines changed** are only those in the table: R1, R2, R5, R6 and R7's declarations, R1's
deadline, R3's two waits, R7's capture, G1's two sites, G2's six lines, L2's line, G5's line, G6's
line, R4's bounds and messages, G3's readings, expected values and messages, and round 1's three
lines under `D33` rule 3 (below): `:2479`, `:2981` and `:3323`. Added lines are R5's
two, `test/census-sightings.mjs`'s import, and the `past` reading in `:2632`'s test. No test is added or removed, so no test needs a `// proves` note.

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
| per-read bound back to 500 ms | `Math.min(BACKSTOP, remainingMs)` → `Math.min(500, remainingMs)` | the read's bound became 500 ms, so the reader's `assert.equal(settings.timeout, BACKSTOP)` threw and the preparation refused with `read threw before returning` | `:9528`, the expected read-bound message |
| total back to 6 s | `clock() + BigInt(2 * BACKSTOP) * 1_000_000n` → `clock() + 6_000_000_000n` | the remaining time capped the first read's bound at 6 000 ms, so the reader's assertion threw the same way | `:9528` |
| total equal to the per-read bound | the same anchor → `clock() + BigInt(BACKSTOP) * 1_000_000n` | a read `BACKSTOP + 1` ms long also passed the total, so the total check refused first, with `exceeded its 812000 ms total bound` (the message still names the unmutated total) | `:9528` |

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
  fixture (`:3323`), and five other hits that each match their own test's timer, not R1's:
  `test/suite-test-bound.test.mjs:193`, `test/suite-reaper.test.mjs:403` and `:409`, and
  `test/never-stop.test.mjs:3974` and `:10061`. The classifier and its fixture now read
  `test timed out after ${BACKSTOP}ms`; `:3324`'s assertion is unchanged. The test is the card's own
  under `D33` rule 1, since a judge's blocking finding names its class.
- **Two exit-cleanup tolerances in R6's class** (`test/never-stop.test.mjs:4839` and `:4859`, head
  `:4842` and `:4862`; architect). Completing that class changes two `assert` lines the freeze item
  holds byte-identical and no grant covers. The head leaves them unchanged, and they go to the card's
  author.
- **Item 8's witnesses** (reviewer). The `:2358` test checks `assertPreparedCache`'s audit of a forged
  receipt, not `prepareSighting`'s refusal, so it cannot show the refusal item 8 asks for. That is the
  acceptance's wording, and it goes to the card's author. The head is unchanged for it.
- **Evidence for the submitted tree** (both judges). The runs below are at `bcc3719e`, and every later
  commit changes only this journal. The pid files are named.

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

**Found outside the card:**

- CI's fast job on the merge of `08b45f1d` failed L14 ("L14: a drain that reads admission closed …")
  on `the condition () => agent.held(10) did not hold within 5000 ms`. That wait (`test/loop.test.mjs`
  head `:5718`) takes `WAIT_WITHIN`'s default and is not one of R1 to R7. It is a PV-U31 instance named
  here for its own card (`R-CARD-42`).
- The architect's local run failed once in `test/forge-runners.test.mjs:382` (`3 !== 2` proxy
  requests) and passed on retry. That file is unchanged here; it is named for its own card.

## Runs

The load is #1721's: 24 `yes > /dev/null` spinners started 65 s before the run and ended after it.
The loaded runs went through the laptop's suite slot, on macOS arm64 27.2.1 with Node v26.13.0 and
12 CPUs. A local script records each run's spinner pids in `<run>.pids` beside it, which this entry
names and does not quote. Times are local. Loads are the one-minute average.

- **`npm test -- test/loop.test.mjs` under the load**, for item 14, at `bcc3719e`, pids in
  `head-loop-2.pids`:
  - spinners: 24, started at 14:06:05;
  - load: 49.12 at the start and 95.54 at the end;
  - run: 14:07:10 to 14:15:19, **exit 0**;
  - spinners alive afterwards, by `ps -p` over the recorded pids: 0;
  - result: 345 tests, 345 pass, 0 fail, 0 cancelled, 0 skipped. Nothing was left out.
  - The rows passed: R2 in 5 612 ms, R1 in 4 835 ms, G2's test in 0.7 ms, R7 in 3 148 ms, L2 in
    9 942 ms, R3 (J16) in 1 960 ms, and the child-outcome test in 0.1 ms.
- **`npm run test:host -- '--test-skip-pattern=^A0 exit answered control: the after-state sighting is
  confirmed live before the kill$' test/never-stop.test.mjs` under the load**, for item 15, at
  `bcc3719e`, pids in `head-host-2.pids`. The pattern leaves out exactly N2, the test at `:3502`; its
  title occurs once in the file, and the run's log names it only in the command line.
  - spinners: 24, started at 14:55:42;
  - load: 47.16 at the start and 197.61 at the end;
  - run: 14:56:47 to 15:10:42, **exit 0**;
  - spinners alive afterwards, by `ps -p` over the recorded pids: 0;
  - result: 667 tests, 667 pass, 0 fail, 0 cancelled, 0 skipped.
  - R5, R6, B0 exit F6z (#1721's N1), the G3 tests and the `:2348` test passed.
- **`npm test`**, for item 17, ran in the pre-commit hook of `bcc3719e` on the second macOS arm64
  host: 6727 tests, 6725 pass, 0 fail, 0 cancelled, 2 todo. Every later commit changes only this
  journal, so `git diff bcc3719e HEAD -- test src package.json` is empty at the head.

### Earlier runs

These ran before round 1. The runs above supersede them.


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

## Searches

- **R6's fault class, an upper real-clock tolerance on a census's exit time:**
  `rg -n "CLEANUP_BOUND \+ UNREAPED_BOUND / 2" test` at `ec009e55` gives `test/never-stop.test.mjs:4839`,
  `:4859` and `:6830`. Only `:6830` is R6; `:4839` and `:4859` are other tests the card does not
  name, and the head leaves them unchanged. They are named here for their own card (`R-CARD-42`).
- **R4's bounds in assertions:** the escalation's search, `rg -n "500 ms|6000 ms|6_000_000_000n|501_000_000n|timeout, 500|six-second" test/never-stop.test.mjs`,
  gave 11 hits at `ec009e55`: `:2278`, `:2292`, `:2293`, `:2403`, `:2404`, `:2406`, `:2644`, `:9521`,
  `:9522`, `:9525` and `:9531`. Each is a G3 line or a synthetic reading. At `30c75104` the same search
  gives none.
- **R4's messages elsewhere:** `rg -ln "controlled sighting" test` at `30c75104` lists only
  `test/census-sightings.mjs`, whose messages name the head's bounds. `rg -n "\b6000 ms|6_000_000_000n"
  test` gives no hit at `30c75104`. `\b500 ms` hits only `test/provider-codex.test.mjs` (`:74`, `:76`, `:345`,
  `:493`), Codex's own start bound, which is not `prepareSighting`'s.
