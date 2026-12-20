ABOUTME: Journal entry for #1608: why a card's acceptance holds at most 30 items, how check:card
reports one that holds more, and which checklist questions the skill dropped to pay for it.

# A card's acceptance holds at most 30 items

PR #1554, for card #1533, took 15 rounds against an acceptance of 80 items, and every round
re-ruled all 80. The coordinator's analysis
([root cause 3](https://github.com/williacj/rigger/issues/1542#issuecomment-7471205028)) filed
this card with this repository's lesson of at most 30 items. The acceptance skill now states the
cap and says to split larger work, and `npm run check:card` reports an acceptance over 30 items.
It counts items with `acceptanceItems` from `src/workflow/form-check.mjs`, the engine's reader of
`R-CARD-12`, so the author's count and the engine's never disagree. The engine's admission check
is unchanged, because `R-CARD-8` makes its two refusals the whole of it.

The live instruction pool stood at 15,300 of 15,300 words at `05e2b41a`, where this card began,
and at 15,288 at `dec1a544`, the `origin/main` this card's head merges. It is 15,268 at this
card's head. All three are measured by `npm run budget:instructions`. The words came from
the skill's "Before you file" checklist. Each question the diff removes from it is listed below
with the sentence of the head's skill that states the same rule.

- Removed: "20. Does the scope bullet cover every file an item or cited placement ruling
  requires?" Under "Have it attacked before dispatch": "That agent checks that scope names every
  file an item or cited placement ruling requires."
- Removed: "21. Is every cited proposal, ruling and grant posted and linked from the card?" Under
  "Have it attacked before dispatch": "It also checks that every cited proposal, ruling or grant
  is posted as a comment, issue or pull request and linked from the card."
- Removed: "24. Before admitting claimless diagnostics, did you record behaviour, requirement
  applicability and bounded guarded discrimination?" Under "Scope, and what a change costs":
  "For a test without `// proves`, record the infrastructure behaviour, checked registered
  product requirements and why none applies, and bounded guarded semantic discrimination under
  the `tdd` skill."
- Renumbered, so the diff shows it removed: "22. Did you name each test fault class the card
  fixes (`R-CARD-44`)?" Under "Before you file", word for word as question 20: "Did you name
  each test fault class the card fixes (`R-CARD-44`)?"
- Renumbered, so the diff shows its first line removed: question 23. Under "Before you file",
  word for word as question 21: "Where the repository defines them, before maker edits, did
  `npm run check:card` read the draft body, and `npm run preflight -- --body-file <body-file>`
  run in a clean checkout with origin/main and a merge base?"
