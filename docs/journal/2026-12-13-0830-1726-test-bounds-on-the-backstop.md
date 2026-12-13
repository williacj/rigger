<!-- ABOUTME: Records card 1726's first pass: the loop and never-stop rows given the backstop, the escalation that holds R4 and G3, and the runs at the head. -->
# Test bounds on the backstop, and what holds R4

#1726 gives the test-set real-clock bounds that #1721's loaded runs found the backstop, under
PV-U31. The merge base is `ec009e55`. Line numbers are at the merge base unless they say "head".
The backstop is `BACKSTOP`, 406 000 ms, which `test/loop.test.mjs` and `test/never-stop.test.mjs`
already import from `test/process-fixtures.mjs`; no import line changes.

## Where the card stands

R4 and G3 are held by an `ambiguous` escalation on the card,
[1726#issuecomment-7673915738](https://github.com/williacj/rigger/issues/1726#issuecomment-7673915738):

- `assertPreparedCache` asserts `prepareSighting`'s old per-read bound at `test/never-stop.test.mjs:2278`
  (`start.timeout <= 500`) and its old total at `:2292`–`:2293` (6 s, measured on the real clock).
  It runs on every real prepared census cell (`:1180`), in the test at `:2348`, and in G3's `:2358`.
- G3 grants `:2403`, `:2406`, `:2644`, `:9521` and `:9525`, but not `:2278`, `:2292`–`:2293` or `:9531`.
  With `prepareSighting`'s bounds at the backstop, `:2278` fails on every real cell, so the R4 item and
  the assertion-freeze item cannot both hold.
- G3's `:2358` control needs a read late against its own bound but within the total, which holds only
  if the total stays above the per-read bound. That choice is the author's.

So `test/census-sightings.mjs` and the G3 tests are unchanged at this head, and the host load item for
`test/never-stop.test.mjs` waits for the revision, since R4 is #1721's row N1's most likely cause.

## The head, item by item

| Item | Where at the head | What it is |
|---|---|---|
| R1's own waits and bounds | `test/loop.test.mjs` head `:2786`–`:2788` | the declaration is `{ timeout: BACKSTOP }` and its deadline is `bodyStart + BACKSTOP`. Its other waits are `claimOnce`'s `until(…, t)`, bounded by the test's signal. The guard's `within: 8_000` is L2's subject and is unchanged |
| G1 | head `:2429`, `:2438` | `beforeBound: elapsedMs < BACKSTOP`, both sites |
| L2's elapsed assertion | `:3110`, which the card cites as `:3111`; head `:3110` | `report.elapsedMs >= 8_000 && report.elapsedMs < BACKSTOP`; the lower bound and the message are unchanged |
| G2 | head `:2850`–`:2862` | clock readings `BACKSTOP + 99`, `+ 100`, `+ 101` from a body start of 100, expected `elapsedMs` `BACKSTOP - 1`, `BACKSTOP`, `BACKSTOP + 1`; `beforeBound` stays `true`, `false`, `false` |
| R2 | head `:1737` | `{ timeout: BACKSTOP }`; its subtests and body pass no bound |
| R3 | head `:5226`, waits at `:5230`–`:5231` | it relied on `WAIT_WITHIN`'s default; both `positive` waits now pass `BACKSTOP`. Its declaration has no `timeout` option, so the tier's per-test bound, the backstop, governs it |
| R4, G3 | unchanged | held, above |
| R5 | `test/never-stop.test.mjs` head `:4653`, added `:4674`–`:4675` | `{ timeout: BACKSTOP }`; two added lines read `processState(unread.group)` once per turn until it matches `/^(?:Z|$)/` or `BACKSTOP` ms have passed. `:4674`'s assertion is byte-identical (head `:4676`) |
| R6 | head `:6809`, `:6832` | `{ timeout: BACKSTOP }`; the upper tolerance is `ended - killed < BACKSTOP`, its message unchanged. `:6829`'s lower bound is byte-identical (head `:6831`) |
| R7 | `test/loop.test.mjs` head `:2874`, `:2882`, `:2894` | `{ timeout: BACKSTOP }`, the child capture's `timeout: BACKSTOP`, and `result.elapsedMs < BACKSTOP` (G6) |

**Assert lines.** `git diff ec009e55 HEAD -- test/ | grep -E '^[-+]' | grep -v '^[-+]{3}' | grep assert`
gives six changed lines on each side: G2's three `elapsedMs` expectations, R7's `:2894` (G6), L2's
`:3110`, and R6's `:6830` (G5). None is outside those grants.

**Existing lines changed** are only those in the table: R1, R2, R5, R6 and R7's declarations, R1's
deadline, R3's two waits, R7's capture, G1's two sites, G2's six lines, L2's line, G5's line and G6's
line. R5's two lines are added. No test is added or removed, so no test needs a `// proves` note.

## Red first, and the receipt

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

## Runs

The load is #1721's: 24 `yes > /dev/null` spinners started 65 s before the run and ended after it,
from a local script whose pid files sit beside it and are not quoted. The loaded run went through the
laptop's suite slot, on macOS arm64 27.2.1 with Node v26.13.0 and 12 CPUs. Times are local. Loads
are the one-minute average.

- **`npm test -- test/loop.test.mjs` under the load**, for the deterministic load item, at `f4ee5c3c`:
  - spinners: 24, started at 09:00:00;
  - load: 80.42 at the start and 282.74 at the end;
  - run: 09:01:05 to 09:09:19, **exit 0**;
  - spinners alive afterwards, by `ps -p` over the recorded pids: 0;
  - result: 345 tests, 345 pass, 0 fail, 0 cancelled, 0 skipped. Nothing was left out.
  - The rows passed: R2 in 6 042 ms, R1 in 2 688 ms, G2's test in 0.3 ms, R7 in 3 744 ms, L2 in
    9 945 ms and R3 (J16) in 1 080 ms.
- **`npm test`** ran in the pre-commit hook of `f4ee5c3c`: 6727 tests, 6725 pass, 0 fail,
  0 cancelled, 2 todo.
- **Focused, unloaded, before the commit:** the six loop tests above (9 tests with R2's subtests),
  9 pass; and `npm run test:host` over R5 and R6, 2 tests, 2 pass.
- **The host load item** for `test/never-stop.test.mjs` is not run at this head: it waits for R4.

## Searches

- **R6's fault class, an upper real-clock tolerance on a census's exit time:**
  `rg -n "CLEANUP_BOUND \+ UNREAPED_BOUND / 2" test` at `ec009e55` gives `test/never-stop.test.mjs:4839`,
  `:4859` and `:6830`. Only `:6830` is R6; `:4839` and `:4859` are other tests the card does not
  name, and the head leaves them unchanged. They are named here for their own card (`R-CARD-42`).
- **R4's bounds in assertions:** the search the escalation quotes.
