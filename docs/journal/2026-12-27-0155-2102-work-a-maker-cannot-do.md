ABOUTME: Card 2102: the guide says what work a maker cannot do, and each starter declares a hand label.
The route, the added test's defect and receipts, and the runs.

# The guide says what work a maker cannot do

Makers were dispatched to work their session was not permitted to finish. A hand label already holds
such a card back, and neither the guide nor the starter configs named it.

Branch `rigger-2102`, the topic rule's name for the card, from `main` at `d7e0997c`. Route: kind
`change`, no `maker:codex` label, so a Claude maker (`engineer`, standard tier) and Codex judges as
`reviewer` and as `architect`.

## The added test

`test/init-starters.test.mjs`, "the config each starter writes declares hand-work as its only hand
label, and is accepted once its board number is filled in". The defect it catches, which no other
test in its file does: a starter that writes no hand label, another one, or one Rigger refuses.

- **Red first.** Before the templates changed it failed, `handLabels` being undefined.
- **`proof:diff`** at `ef1f16b3`, base `d7e0997c`: it fails at the base and passes at the head.

Each receipt is `npm run mutation:receipt` at `ef1f16b3`, running this test. Each anchor occurred once.

| Receipt | Source and mutation | Result |
|---|---|---|
| K1 | core template: a second hand label, `by-hand` | killed, on the hand-label list |
| K2 | engineering template: the hand label becomes `type:change` | killed, on the hand-label list under `--starter engineering` |
| V1 | core template: `concurrency: 3` becomes 4 | survived |

K1 and K2 change the behaviour the card names. V1 is the behaviour-preserving one: the test reads the
concurrency through the validator, and neither the card nor the title fixes it.

No existing line under `test/` changed, and no test fault class was named to search for.

## Where the guide's claims were read

- Hand labels: `R-SCHED-44` to `R-SCHED-49`, and `handRefusal` in `src/workflow/next-action.mjs`.
- The printed refusal: `pullLine` in `src/cli/plan.mjs`, and `rigger run` takes `claimVerb` from
  `src/cli/once.mjs`.
- Grants: `invocation` in `src/substrate/providers/claude.mjs` reads the dispatch directory's
  `.claude/settings.json` for each role.
- The label: `declaredLabels` in `src/config/validate.mjs`, which `setup-board` creates from.

That Claude Code refuses a headless session's writes under `.claude/` is the card's report, not run here.

## The runs

- `npm test` before the change: 9971 tests, 9969 passed, 0 failed, 2 marked todo.
- `npm test` with it: 9972 tests, 9970 passed, 0 failed, 2 marked todo.
- No external boundary changes, so no host run.
