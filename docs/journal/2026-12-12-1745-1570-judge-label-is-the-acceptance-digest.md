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
- The mini's hook refused `5b03ced2` twice on `test/loop.test.mjs` timing waits (13 and 14
  failures). The coordinator put this down to two stray CPU-bound processes there, and the
  commit moved to the laptop.
- `npm run test:host -- test/coordinator-launchers.test.mjs` at `a1d539b6`: 41 tests, 41 passed,
  0 failed.
- `npm run preflight -- 1570` at `a1d539b6`: clean, lands-in, matrix, spec-style, paths and
  added-timer all passed.
