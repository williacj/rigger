<!-- ABOUTME: Journal for card #1943: `rigger plan` says why admission is shut whichever read of a card
fails, with the branch and judge route, each new test's defect, and the receipts. -->

# #1943: plan says why admission is shut whichever read of a card fails

## Branch and route

- Branch `rigger-1943`, which meets the topic rule `rigger-{number}`.
- The card's one label is `type:change`, so `rigger.config.mjs` gives the kind `change`: maker
  `engineer` on `claude`, judges `reviewer` and `architect`, each on `codex`.

## The fault and the change

`plan` already had a `catch` that joins a failed read to the admission lines. It covered the facts
call alone. The facts call keeps a failed read of a card's comments or mergeability as that read's
outcome, and L2 throws it only when it decides the card, which `pullOrder` does. That call sat
outside the `catch`, so the verb rejected and the admission lines were lost.

`src/cli/plan.mjs` now calls `pullOrder` inside that `catch`. Every read L2 names as it decides a
card goes through there, the base branch's rules and check states among them, so no read is
special-cased.

The comment above `reviewAnswer` in `src/workflow/judges.mjs` is unchanged: its rules 1 and 2
already give the order the acceptance asks for (PR #1886).

## The new tests

Both are in `test/stranded-cards.test.mjs`, over the fake forge. Only lines are added under
`test/`.

| Test | Declares | The defect it catches |
|---|---|---|
| for each row of the table "A read that fails while admission is shut" (A1 to A5) | `R-SCHED-18` | a failed read of a card ends `plan` without saying why admission is shut |
| with admission open, plan names each failed read of the table | nothing | `plan` says something of admission beside a failed read while it is open, or does not name the read or exit non-zero |

The second declares nothing because `R-SCHED-18` speaks of a closed or unreadable admission alone,
and no requirement in the register was found that describes this case. It holds the card's own
acceptance item.

The helper both use reads a `plan` that rejects as saying its error and answering no status. So at
the merge base the tests fail on assertions, not on the rejection.

## proof:diff

`npm run proof:diff -- test/stranded-cards.test.mjs --timeout 900`, head `080a49ba`, base
`4753f868`, no dependency changes. The base run takes the head's `test/`.

| Test | Base | Head | Status |
|---|---|---|---|
| A1: a returned card's issue comments, admission closed | fail | pass | proves |
| A2: a returned card's issue comments, admission cannot be read | fail | pass | proves |
| A3: a Review card's pull request comments, admission closed | fail | pass | proves |
| A4: a Review card's pull request comments, admission cannot be read | fail | pass | proves |
| A5: a Review card's mergeability, admission closed | fail | pass | proves |
| open: a returned card's issue comments | fail | pass | proves |
| open: a Review card's pull request comments | fail | pass | proves |
| open: a Review card's mergeability | fail | pass | proves |

The open-admission parent reports `no verdict at the base`, its reason `3 subtests failed`. Every
other test in the file passes at the base and at the head.

## Mutation receipts

Each ran `npm run mutation:receipt` with `--source src/cli/plan.mjs --test
test/stranded-cards.test.mjs --test-name-pattern "read that fails while admission is shut"
--timeout 600`, at head `080a49ba`, base `4753f868`. Each found its anchor once of one expected,
read the replacement back, ran ten tests unmutated (exit 0), mutated and restored, and left the
source's status clean.

### The admission lines dropped from a failed read (`R-SCHED-18`)

- Anchor: ``return failed(`rigger plan: ${threw.message}`);``
- Replacement: ``return { text: `rigger plan: ${threw.message}`, code: 1 };``
- What it does: the catch around the facts call and the pull order answers the error alone.
- Status `killed`. A1 to A5 each failed on the assertion naming the line missing from the text:
  `... admission is closed by owner: owner pause; time 1760000000123 is not in: ...` for A1, A3
  and A5, and `.../admission/stray.json (no closer form) is not in: ...` for A2 and A4.

### An admission line printed while admission is open

- Anchor: `let admissionLines = [];`
- Replacement: `let admissionLines = ["rigger plan: admission is open"];`
- What it does: an open admission now has a line, which every failed read carries.
- Status `killed`. The three open-admission cases each failed on
  `assert.doesNotMatch(ran.text, /admission/i)`, the text ending `rigger plan: admission is open`.

### A rewording that keeps every behaviour

- Anchor: ``return failed(`rigger plan: ${threw.message}`);``
- Replacement: ``return failed(`rigger plan: a card could not be read: ${threw.message}`);``
- The fact changed that both tests read and nothing fixes: the words between `rigger plan:` and
  the read's own error.
- Status `survived`: all ten tests passed under it.

## Runs

- Baseline, before any change, at `4753f868`: `npm test`, 8566 tests, 8564 pass, 0 fail, 2 todo.
- At `40e6ee65`: `npm test`, 8576 tests, 8574 pass, 0 fail, 2 todo.
- At `40e6ee65`, on `macos-27.2.1-arm64-node26`: `npm run test:host` over
  `test/config-pin-readers.test.mjs`, `test/guard-probe-kill.test.mjs`,
  `test/in-process-fixtures-host.test.mjs` and `test/verb-forge-kill.test.mjs`, the host files that
  run `plan`: 84 tests, 84 pass. The rest of the host tier is left to CI.
- `npm run preflight -- 1943` at `40e6ee65`: every check passed but `clean`, which named a file
  under the untracked `.claude-tmp/`. That is the dispatched session's own temporary directory, in
  use while the session ran, and no part of this change.
