<!-- ABOUTME: Journal for card #2113: the branch and judge route, and the evidence for the unreadable-record message and the guide's two sections. -->

# #2113: how to clear an unreadable record of process groups

## Branch and route

- Branch `rigger-2113`, which the topic rule `rigger-{number}` in `rigger.config.mjs` gives.
- Kind `change` (label `type:change`, no provider label). Maker: `engineer`, provider `claude`.
  Judges: `reviewer` and `architect`, each provider `codex`.

## The tests and what each catches

| Test | Defect it catches |
|---|---|
| `test/run-decisions.test.mjs`: run over a record of process groups holding only NUL bytes | The not-JSON reason lacks the advice, or `run` claims a card or rewrites the record |
| `test/sign-refusal.test.mjs`: a record holding valid JSON that is not a list of entries | The not-an-entry reason lacks the advice |
| `test/sign-refusal.test.mjs`: a record whose read fails with EACCES | A file that could not be read is said to be safe to delete |

The `EACCES` test passes at the merge base, as it should: it holds behaviour the card keeps.

## Mutation receipts

`npm run -s mutation:receipt` at `72b4a28fda55c1f2744b7b2eb98c92324c461672`, each on
`src/execution/groups.mjs`. Each anchor was found the expected number of times, each run restored the
file with a clean status, and each restored run exited 0. The columns below come from the receipt's
JSON.

| Anchor → replacement | Count | Test file and name pattern | Status | What the mutant does, and what failed |
|---|---|---|---|---|
| `` ${cause.message}. ${CLEARING}`, { cause }); `` → the same without `. ${CLEARING}` | 1 | `run-decisions`, `NUL bytes` | killed | The not-JSON reason has no advice. The NUL test failed with `AssertionError` on the message |
| `` ${JSON.stringify(unreadable)}. ${CLEARING}`); `` → the same without `. ${CLEARING}` | 1 | `sign-refusal`, `not a list of entries` | killed | The not-an-entry reason has no advice. That test failed with `AssertionError` on the reason |
| `if (error.code === 'ENOENT') return [];` → the same, then `error.message += CLEARING;` | 1 | `sign-refusal`, `EACCES` | killed | A failed read gives the advice. That test failed with `AssertionError` on the reason |
| `}. ${CLEARING}` → `}; ${CLEARING}` | 2 | `sign-refusal`, `gives a reason` | survived | A semicolon joins today's words to the advice. Both tests passed |
| `}. ${CLEARING}` → `}; ${CLEARING}` | 2 | `run-decisions`, `NUL bytes` | survived | The same. The test passed |

The fact the survivors change, which the card fixes nowhere, is the punctuation between today's words
and the advice. The not-JSON and not-an-entry tests read the reason that holds it. The `EACCES` test
reads no such fact: it reads a reason the card holds at today's words, and the sign's kind and path.

## Proof against the merge base

`npm run -s proof:diff` at the same head, base `afd0238bf880bbeaed1c47b6b185e5b6d83343e3`:

| Test | Base | Head | Report |
|---|---|---|---|
| run over a record of process groups holding only NUL bytes | fail | pass | proves |
| a record holding valid JSON that is not a list of entries | fail | pass | proves |
| a record whose read fails with EACCES | pass | pass | passes at the base: proves nothing new |

## Other runs

Run on macOS on 2026-12-29:

- `npm test` at the merge base: 11,538 tests, 11,535 passed, 0 failed.
- `npm run test:host -- test/kill-recorded.test.mjs test/run.test.mjs test/dispatch.test.mjs`, with
  the source change in place: 158 tests, 158 passed.
- `npm run preflight -- 2113`: `lands-in`, `matrix`, `spec-style`, `paths` and `added-timer` passed. `clean`
  failed on one untracked directory, `.claude-tmp/`, the agent session's own sockets and temporary files.
  It is not part of the change and stays uncommitted.
