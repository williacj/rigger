ABOUTME: Card #1570: codex-judge.sh hands its judge the gate's acceptance digest, computed with the
pinned Rigger, in place of a hash of the card's body; what was measured and what proves it.

# The Codex judge's acceptance label is the acceptance digest

## What was wrong

`tools/coordinator/codex-judge.sh` labelled the acceptance revision with
`gh issue view … -q .body | shasum -a 256 | cut -c1-12`: the body plus the LF `gh` adds, hashed,
cut to 12 digits. No marker carries that value, and a failed `gh` read labelled the judge
`e3b0c44298fc` and still started it. Judges recorded the mismatch:

- [1546#7291854957](https://github.com/williacj/rigger/pull/1546#issuecomment-7291854957): label
  `b36f1d98c147`, marker digest `f7d778f1f867f0f43768e9b291e0e3aa4f4b4338b381478b8dfa693d2a14f3d8`.
- [1548#7291298730](https://github.com/williacj/rigger/pull/1548#issuecomment-7291298730): label
  `f4cab28612bb`, marker digest `22e32462345b15e1fb87afe6b53b5f8abc57f35bf66204f6b44626e847c75662`.

## What changed

Per the architect's ruling (1570#issuecomment-7347284447), the launcher reads `RIGGER_COMMIT` from
`.github/workflows/rigger-gate.yml` on its clone's `origin/main`, extracts `src/` at that commit
from the clone with `git archive`, and labels the judge with the value `acceptanceDigest`
imported from that commit's `src/workflow/marker.mjs` returns for the body `gh` wrote to a file.
The body never passes through a shell variable or `echo`. A body whose digest equals the pinned
function's digest of the empty body holds no items, and the launcher refuses it. Each read that
fails (the workflow, `RIGGER_COMMIT`, the pinned commit, `src/` at it, the card's body) exits 1
naming what it could not read, before codex starts. The prompt now introduces the label as "the
acceptance digest a marker carries in its `digest` field".

Searched `grep -rnE "shasum|sha256|sha-256|createHash|acceptanceItems|Acceptance" tools/coordinator/`
at the head: no hits, so no file there hashes or reads items itself.

## Real-host proof (2026-12-12, real `gh`, stub `codex` first on `PATH`, scratch root and log directory)

- `codex-judge.sh 1546 1501 1` exited 0. The prompt copy's opening paragraph read
  ``acceptance revision `f7d778f1f867f0f43768e9b291e0e3aa4f4b4338b381478b8dfa693d2a14f3d8` `` and its
  verdict heading `, acceptance f7d778f1f867f0f43768e9b291e0e3aa4f4b4338b381478b8dfa693d2a14f3d8:`.
  Separately, `RIGGER_COMMIT` on `main` was `1f3175411699244b137582e266606992c2eed599`;
  `acceptanceDigest` from that commit's `src/workflow/marker.mjs`, run by hand on
  `gh issue view 1501 --json body -q .body`, printed
  `f7d778f1f867f0f43768e9b291e0e3aa4f4b4338b381478b8dfa693d2a14f3d8`. That equals the label and the
  digest #1546's judge copied from the gate.
- `codex-judge.sh 1546 999999 1` (`gh issue view 999999` answers "Could not resolve to an issue or
  pull request with the number of 999999") exited 1 with standard error
  `codex-judge.sh: cannot read card #999999's body`; the stub codex's record directory held 0 calls.

## Red before green

The base's launchers were copied with `git archive origin/main tools/coordinator`, at base
`624dfa5a`, and the eleven new tests in `test/coordinator-launchers.test.mjs` were run against them
through `CODEX_TOOLS_DIR`. Eight failed on their assertions:

- The label read `d15e141f4058` against the derived digest `1cb6b49a…f912`.
- The CRLF body was labelled `29611c89f90a`.
- The four bodies that differ outside the acceptance were labelled `500810268acc`, `8fb103391139`,
  `28d5c2d814f9` and `d15e141f4058`.
- The three refusals exited 0.
- The prompt's sentence was still the body-hash one.

Three passed at the base: the verdict heading, the differing items and the `gh` calls. The
pin-over-head test fails at the base only because the base uses no digest. The mutations below
discriminate all four.

## Mutation receipts (`npm run mutation:receipt`, laptop slot, macOS arm64 27.2, Node 26)

Each receipt names its head and found its anchor once (`found 1`). The unmutated and mutant runs each
reported the one targeted test, except m1, which targeted all 17 `codex-judge.sh` tests. Every
unmutated run exited 0, every mutant exited 1, and every restoration exited 0. Status is `killed`
for all eleven.

| Mutation | Head | What it now does | Test that failed, on |
|---|---|---|---|
| m1: after node, `accrev=$(shasum -a 256 < body \| cut -c1-12)` | `5b03ced2` | restores the base's body-hash label | the label, pinned, CRLF and outside-the-acceptance tests, on the label assertion (`d15e141f4058` against the derived digest), and five older tests on tooling-clean |
| m2: `archive … "$pin" src` becomes `archive … origin/main src` | `8f8b0ee9` | takes main's head marker | pinned: label `000…0` against the derived digest |
| m3: in the prompt, `acceptance @ACCREV@:` becomes `acceptance @SHA@:` | `5b03ced2` | the heading carries the head sha | heading: its value is the sha, not the label |
| m4: `process.stdout.write(digest)` becomes `"0".repeat(64)` | `5b03ced2` | a constant label | differing items: both labels `000…0` |
| m5: `gh api user … \|\| true;` before the fetch | `5b03ced2` | an extra forge call | gh calls: `['api user']` against `[]` |
| m6: `if (digest === acceptanceDigest(""))` becomes `if (false)` | `5b03ced2` | no refusal of an empty acceptance | no items: exit 0 |
| m7: the body read's `\|\| fail …` becomes `\|\| true` | `8f8b0ee9` | a failed read goes unseen | read fails: stderr lacks `cannot read card #7` |
| m8: `echo "$b"` the body back to its file before node | `8f8b0ee9` | the body goes through `/bin/sh` `echo` | CRLF: label `a7368ca1…` against the derived digest |
| m9: the workflow read's `\|\| fail …` becomes `\|\| true` | `8f8b0ee9` | a missing workflow goes unseen | pin unreadable, case "no workflow": stderr lacks `cannot read .github/workflows/rigger-gate.yml` |
| m10: `[ -n "$pin" ] \|\|` becomes `true \|\|` | `8f8b0ee9` | a missing `RIGGER_COMMIT` goes unseen | pin unreadable, case "no RIGGER_COMMIT": stderr names no `RIGGER_COMMIT` |
| m11: the archive's `\|\| fail …` becomes `\|\| true` | `a1d539b6` | an absent pinned commit goes unseen | pin unreadable, case "pinned commit absent": stderr is node's module error, not `pinned commit 1111…` |

Two tests were sharpened after their mutations survived or redded for the wrong reason:

- At `8f8b0ee9`, main's head stub gave a constant digest. That also equals its own empty-body
  digest, so m2 first redded on the no-items refusal. The stub now digests the empty body apart.
- At `a1d539b6`, m11 first survived, because node's import error still held the sha in its path.
  The case now requires `pinned commit <sha>`.

## Suite runs (laptop slot)

- `npm test`, the deterministic tier, at base `624dfa5a`: 6727 tests, 6725 passed, 0 failed.
  Each commit hook gave the same counts at `ffafe23c`, `5b03ced2`, `8f8b0ee9` and `a1d539b6`.
- `npm run test:host -- test/coordinator-launchers.test.mjs` at `a1d539b6`: 41 tests, 41 passed,
  0 failed.
- `npm run preflight -- 1570` at `a1d539b6`: clean, lands-in, matrix, spec-style, paths and
  added-timer all passed.

## Round 1 (judges' verdicts 1724#7666508903 and 1724#7666776926)

Each finding had a probe that failed at `a0ae09d8`. Each fix is at `774dc7b9`, which the
`npm test` hook passed with 6727 tests, 6725 passed and 0 failed.

- **The exact body.** `gh -q` prints the body followed by one LF. That LF turned a final literal
  CR into a line ending, so the last item lost its CR. The launcher now drops that one LF before
  digesting. The CRLF test's body now ends in an item that ends in a literal CR, with no
  separator after it. Its expected value is now `acceptanceDigest` of the same bytes, so its
  declaration names no Rigger decision.
  - The judges' guarded probe found no deterministic test that reds when CRLF splitting is
    removed.
  - Red at `774dc7b9`'s tests with the `a0ae09d8` launcher: label
    `50932570c56d23fe88ab022775b9119675bd74231c0aee226e977c5c55632368` against
    `c23a72be8b82c6e582d22edb2549c287b64a0bed8257c14f6757c511662444d6`.
  - Receipt p1, which keeps gh's LF: killed at `774dc7b9`, on that assertion with those two values.
- **A quoted pin.** `RIGGER_COMMIT` is read bare, single-quoted or double-quoted, with or without
  a trailing comment. macOS `sed -E` matched no form when the pattern used a backreference, so the
  read is three BRE expressions. A new test passes the pin in each quote.
  - Red with the old launcher: both runs exited 1 with
    `cannot read RIGGER_COMMIT in .github/workflows/rigger-gate.yml on origin/main`.
  - Receipts p2a and p2b, each breaking one quote form: killed at `774dc7b9`. Each failed the
    one run whose quote it broke, which exited 1 with that message.
- **The differential normaliser.** `[^.]*` now names the two granted sentences exactly. The probe
  copied `tools/coordinator/`, replaced ``carries in its `digest` field.`` in the copy's prompt
  with the same words, no period, two LFs and `An unrelated paragraph was added.`, and ran the
  differential test with `CODEX_TOOLS_DIR` at the copy. Each run found the anchor once and read
  the edit back.
  - At `a0ae09d8`: 1 test, 1 passed.
  - With the fix: 1 test, 0 passed, 1 failed, on `deepEqual(moved, source, 'codex-judge.sh')`.
    Its diff shows the added paragraph in the moved copy's stdin.
  - A `mutation:receipt` of the same edit, at `a0ae09d8`, is no evidence: it was "killed" only by
    the uncommitted-tooling check.
- **The item-edit test.** It now requires both runs to exit 0 with one codex call each, and both
  labels to be 64 hex digits, before comparing them.
  - Receipt p4, `exit 17` before the digest when the body holds the edited item: survived at
    `a0ae09d8` and was killed at `774dc7b9` on `[[0, 1], [17, 0]]` against `[[0, 1], [0, 1]]`.
- **Duplicate coverage.** The plain-label test is removed. The pinned-label test keeps the
  derived-digest assertion, and m1's body-hash mutation reds it.
- **The no-items declaration** names `test/form-check.test.mjs`, "an acceptance section holding no
  plain bullet is missing acceptance". The judge's probe reds that test when bare prose counts as
  an item.
- **The mini hook runs** are dropped from the evidence above. Their failing tests were never
  quoted.

### Real-host proof at `774dc7b9` (real `gh`, stub `codex`)

- `codex-judge.sh 1546 1501 1` exited 0.
  - The prompt's opening and its verdict heading both carry
    `f7d778f1f867f0f43768e9b291e0e3aa4f4b4338b381478b8dfa693d2a14f3d8`.
  - `acceptanceDigest` from pin `1f3175411699244b137582e266606992c2eed599`, run on the body taken
    from `gh api repos/williacj/rigger/issues/1501`'s JSON, printed the same value.
- `codex-judge.sh 1546 999999 1` exited 1 with standard error
  `codex-judge.sh: cannot read card #999999's body`, and the stub codex recorded no call.

### Runs at `774dc7b9` (laptop slot)

- `npm test`, the commit hook: 6727 tests, 6725 passed, 0 failed.
- `npm run test:host -- test/coordinator-launchers.test.mjs`: 41 tests, 41 passed, 0 failed,
  0 skipped.
- `npm run preflight -- 1570`: lands-in, matrix, spec-style, paths and added-timer passed. `clean`
  failed only because this entry was uncommitted, and the run after this commit is quoted in the
  pull request.

## Round 2 (pin read; the coordinator ruled this round fixes the class, not instances)

The sed pin read failed twice. Round 1 missed quoted scalars. Round 2 missed a CRLF workflow's
pin, and took a pin from `run-name` text that only mentions `RIGGER_COMMIT`. The read now fails
closed, in node:

- It reads `.github/workflows/rigger-gate.yml` at `origin/main` and strips each line's CR.
- It finds every line keyed `RIGGER_COMMIT:` and requires exactly one.
- That line must be the assignment shape: 40 hex digits, bare or in matching single or double
  quotes, with an optional comment.
- It must be a direct child of the top-level `env:`, at the indent of that block's first child.
- Anything else exits 1 before codex starts, naming why: no line assigns it, N lines assign it,
  the line is not a 40-hex commit, or the line is not in the top-level env.

The coordinator's wording refuses "a mention anywhere that isn't that assignment shape". Taken
literally, that refuses the real workflow, which also mentions `${RIGGER_COMMIT}` on its two
`npm install` lines. So a mention here is a line keyed `RIGGER_COMMIT:`. The read gives
`1f3175411699244b137582e266606992c2eed599` from the real workflow in LF and in CRLF.

### Tests and receipts

- **The matrix.** One test replaces the pinned-label and quoted-pin tests. It covers bare,
  single- and double-quoted values, each with and without a trailing comment, each with LF and
  with CRLF line endings, while main's head computes another digest: 12 launches, each must exit 0
  with the derived digest. Its counterpart is `test/marker.test.mjs`, "the acceptance digest of a
  two-item acceptance …". The counterpart receipt applied the judge's
  `acceptanceItems(body).slice(0, 1).map((item)` to `src/workflow/marker.mjs` at `b1830d73`. It was
  killed: that test got `e8328625…38e5` against `e083e751…f525`.
- **The refusals.** The refusal test gains three cases: `RIGGER_COMMIT` only in `run-name` text,
  two assignments, and a value that is no commit. Each must exit nonzero, name its reason, and
  start no codex.
- **Red first.** At `7842ca13`'s launcher, every CRLF row of the matrix exited 1 with "cannot read
  RIGGER_COMMIT", and the refusal test failed on its first case, whose message named no reason.
- **Receipts** at `93b68a16`, each anchor found once, unmutated exit 0, restoration exit 0:

  | Mutation | Result | The failing assertion |
  |---|---|---|
  | q2: `keyed.length !== 1` becomes `=== 0` | killed | the "two assignments" case exited 0 |
  | q3: the top-level env check becomes `if (false)` | killed | the "RIGGER_COMMIT only in run-name text" case exited 0 |
  | q4: the quote group becomes `()` | killed | the quoted matrix rows exited 1 |
  | q5: the shape check becomes `if (false)` | killed | the "a value that is no commit" case crashed with a TypeError, not the named reason |
  | q6: `keyed.length !== 1` becomes `> 1` | killed | the "no RIGGER_COMMIT" case said "line NaN does not assign it …" |
  | q1: the CR strip removed | survived | none: `\s` already takes a line-final CR |

  I added a commented pin line to the matrix: `.` stops at a CR, so a CRLF line with a comment
  reads only once the CR is stripped. At `b1830d73`, q1 is killed: a CRLF commented row exited 1
  with "line 5 does not assign it a 40-hex commit".
- **The outside-edits test.** It asserted the fixed `digestOf(ITEMS)`, but its counterpart (the
  digest does not change outside the Acceptance section) stays green under the judge's
  `.slice(0, 1)` edit. Its claim is stability, so it now asserts four equal 64-hex labels. It is
  green at the head and red against the base launcher, whose label `500810268acc` fails the 64-hex
  match. The judge's search
  `rg -n 'depends on no decision Rigger makes|digestOf\(ITEMS\)' test/coordinator-launchers.test.mjs`
  then leaves one `digestOf(ITEMS)`, in the matrix, whose declaration names its counterpart.

### Real-host proof and runs

- **Real-host proof, rerun with the new read:**
  - `codex-judge.sh 1546 1501 1` exited 0, with
    `f7d778f1f867f0f43768e9b291e0e3aa4f4b4338b381478b8dfa693d2a14f3d8` in the opening and the
    heading.
  - `codex-judge.sh 1546 999999 1` exited 1 with "cannot read card #999999's body", and codex made
    no call.
- **`npm test` commit hooks** at `93b68a16` and `b1830d73`: 6727 tests, 6725 passed, 0 failed.
- **`npm run test:host -- test/coordinator-launchers.test.mjs`** at `b1830d73`: 40 tests, 40
  passed. The outside-edits change after it was run by name: 1 of 1 passed.

## Round 3 (the architect's verdict; one restricted final fix under PV-K57 on #1542)

- **Uppercase hex.** Git resolves a commit id in either case, so the read now takes
  `[0-9a-fA-F]{40}` and lowercases the pin before `git archive`. The matrix gains six uppercase
  rows: bare, single- and double-quoted, each with LF and CRLF. All 18 rows must exit 0 with the
  derived digest. Red at `6f61e328`'s launcher: every uppercase row exited 1 with "line 5 does not
  assign it a 40-hex commit, bare or quoted".
- **An attached `#`.** In YAML, a `#` with no space before it belongs to the scalar, so a comment
  must now be set off by whitespace. The refusal test gains the architect's
  `gateWorkflow(pin + '#suffix')` row. Red at `6f61e328`: that case exited 0.
- **A quoted duplicate key.** A line keyed `"RIGGER_COMMIT":` or `'RIGGER_COMMIT':` now counts as
  an assignment. The refusal test gains the architect's row, a job-level
  `"RIGGER_COMMIT": "111…1"` after the real pin, which must say "2 lines assign it".
- **Receipts** at `4f37f21c`, each anchor found once, unmutated exit 0, mutant exit 1, restoration
  exit 0, all killed:

  | Mutation | The failing assertion |
  |---|---|
  | s1: back to lowercase hex only | the uppercase matrix rows exited 1 |
  | s2: the comment no longer needs a space | the "a commit with # attached" case exited 0 |
  | s3: bare keys only | the "a quoted key assigning it again" case exited 0 |

- **Real workflow:** the read still gives `1f3175411699244b137582e266606992c2eed599` from it, in LF
  and in CRLF.
- **Runs at `4f37f21c`:** the `npm test` commit hook passed 6727 tests, 6725 passed, 0 failed.
  `npm run test:host -- test/coordinator-launchers.test.mjs` passed 40 of 40.
