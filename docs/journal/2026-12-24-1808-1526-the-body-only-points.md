ABOUTME: Card 1526: a pull request's body stops being evidence. Where each cut sentence's rule now stands, and the runs.

# The body only points

Owner rulings M8-U224 item 3 and M8-U225 on #1293. The change is commit `f1b6486f49b2e557f99cdde0d7d2b36bcc69f8b3`, on `main` at
`410989a1`. It was built by hand against acceptance digest `69dccacdac378973b1b9957ae9dbcf32e751e658d52f5ba16a43a605bdf8901b`, 20 items.

Branch `rigger-1526`. Maker `engineer`, run on Claude in an attended session. The judges are the ones `kinds.change` names in
`rigger.config.mjs`.

## Every sentence removed or shortened

Each edit is the same in the `.claude/` file and its `templates/claude/` copy. "Card" marks a passage the card listed as a candidate; I
read each again and found no rule in it that does not stand elsewhere.

| File | Sentence, by its opening words | Where its rule stands now |
|---|---|---|
| acceptance | "You will not be there when the card is judged." | No rule: a reason. "The one test", above it, holds the rule. |
| acceptance | "An item only you can read is paid for in rounds" (card) | No rule: a consequence. The sentence before it holds unmet and not sound. |
| acceptance | "A documentation card owes no error criterion" (card) | An example. "Carry over only the ones this card can actually reach" is the rule and stays. |
| acceptance | "A judge reconstructing an item from the bullet above it" (card) | No rule: a reason. "Each item stands on its own" stays. |
| acceptance | "An item with no falsifier gives a judge nothing" (card) | No rule: a reason. "Name the concrete thing that would prove the item false" stays. |
| acceptance | "Those are `R-CARD-7`'s two halves" (card) | No rule: a note on the example above it, which stays. |
| acceptance | "Fixing the answer in advance is not a bar" (card) | A reason. "Never what the answer is" (`R-CARD-9`) stays in the sentence before it. |
| code-review | "It is the ordinary engineering reading that catches" (card) | No rule: it describes the sweep. The bar for a finding stays in the next paragraph. |
| code-review | "A long list of preferences buries" (card) | No rule: a reason. "Do not pad" stays. |
| tdd | "Acceptance items in this repository have already been settled on such a claim" | No rule: history. "A mutation is evidence only once it is shown to have applied" stays. |
| tdd | "An unguarded mutation reports either answer regardless of the truth" | No rule: a reason. The two bullets below it name both ways it misleads, and the code-review skill keeps the sentence. |
| tdd | "A green suite after a mutation that never landed looks exactly like" (card) | A reason. "Show all of these, for each mutation" and its seven items stay. |
| proposal | "Knowing it now is what stops the proposal growing" (card) | No rule: a reason. "You have it when you can name three things" stays. |
| proposal | "An unrun check reads as a finding" | No rule: a consequence. "Takes the same run" stays. |
| proposal | "An unmarked gap reads as a fact", and the two sentences after it | No rule: reasons. "Both marked inline at the sentence they affect" stays, and so does item 10 of the closing list. |

The card's other candidate, "A proposal with no cost has not been examined", stays. It is the only sentence that says a proposal always
has a cost, and the budget had room for it.

These held a body-evidence instruction, and now name a committed file or the card's issue:

| File | Was | Is |
|---|---|---|
| code-review, probe 2 | the pull request body recording no defect | the card's committed journal entry recording none |
| tdd, "A test a change adds" | record in the pull request body the defect each one catches | record it in the card's committed journal entry |
| tdd, "Redundancy" | the pull request records no defect | the card's committed journal entry records no defect |
| acceptance, "Choose a format" | cite a comment by URL | cite a comment on the card's issue by URL |
| engineer | record branch and route in PR handoff | record them in the card's committed journal entry |
| engineer | refresh PR description after head/acceptance changes | refresh the committed evidence then; refs, claims and unresolved attempts still stay current |
| pm | hold drafts in the proposal PR | hold them in files the proposal PR commits |
| proposal | the argument travels as the pull request body | it lives in a committed file, and the body points at it |

## What still names the body

I read the six files whole, and searched them for `comment`, `body`, `description`, `pull request` and `PR`. Every sentence left that
speaks of a pull request's body either forbids it as evidence, points from it, or has it say that a proposal is a proposal. The last of
these stands in the proposal skill and the PM prompt, as both registers' preambles have it.

## Runs at `f1b6486f`

`diff -r` of each of the six files against its `templates/claude/` copy printed nothing.

`npm run budget:instructions` exited 0:

```text
 15296  live words, against a budget of 15300
```

`npm test --` with `test/mutation-claim.test.mjs`, `test/maker-instructions.test.mjs`, `test/role-asset-claims.test.mjs`,
`test/path-check.test.mjs`, `test/document-checks.test.mjs`, `test/budget-checks.test.mjs`, `test/forked-repository-paths.test.mjs` and
`test/spec-style-lint.test.mjs` exited 0:

```text
ℹ tests 94
ℹ pass 94
ℹ fail 0
```

`npm run test:host -- test/init.test.mjs`, through the suite slot, exited 0. That file reads the templates `rigger init` copies.

```text
ℹ tests 136
ℹ pass 136
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

No test was added or changed, so there is no mutation or proof claim. The full deterministic run at the head is CI's `fast` job.

## What it taught

A test matched the words "shown to have applied" with single spaces, so a line break inside the phrase failed it although no word had
changed. After rewrapping a skill, run the tests that read it before committing. The commit hook does not run them: it picks tests by
the files they import, and a skill is not imported.
