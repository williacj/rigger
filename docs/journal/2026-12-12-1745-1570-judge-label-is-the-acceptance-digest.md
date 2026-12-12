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

The eleven new tests in `test/coordinator-launchers.test.mjs` were run against the base's
launchers (`CODEX_TOOLS_DIR` at `git archive origin/main tools/coordinator`, base `624dfa5a`):
eight failed on their assertions (label `d15e141f4058` against the derived digest
`1cb6b49a…f912`; the CRLF body's label `29611c89f90a`; four bodies differing outside the
acceptance labelled `500810268acc`, `8fb103391139`, `28d5c2d814f9`, `d15e141f4058`; the three
refusals exited 0; the sentence was the body-hash one). The three that passed at the base (the
verdict heading, differing items, `gh` calls) and the pin-over-head test, which the base fails
only because it uses no digest at all, are discriminated by the mutations in the pull request.
