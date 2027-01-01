ABOUTME: Card #1802's journal, second entry: the rulings at 0d25c8cd, the searches for each fault, and the mutation and proof reports.

# #1802: the omitted document passages, and the table of owner cases

Branch `rigger-1802`. The route is as the first entry records it: `engineer` on `claude`, judged by
`reviewer` and `architect` on `codex`. The rulings answered are both judges' at `0d25c8cd`.

## Item 14: five prescribed passages were not in the head

The fault is a change the card prescribes to a document that the head did not make. The five are now
made: `README.md`, `R-ESCALATE-13`, `R-ESCALATE-15`, `R-ESCALATE-18` and `R-LOOP-21`. The first
round wrote the new rows and the replaced passages, and never compared the head with the card.

The search for every instance took the card's body and looked for each fenced block and each quoted
string of "The rule", "The other documents" and "The `ARCHITECTURE.md` text" in the documents, with
whitespace runs folded to one space. All 28 fenced blocks were read. Each one not found is a text the
card says to replace, and its replacement was found. Of the quoted strings, the only ones not found
are the three old texts that "The other documents" replaces. Files naming `D26` are
`decisions-retired.md` and `D49.md`, which retire and supersede it.

The search for the old wording, over `README.md`, `ARCHITECTURE.md`, `docs/spec/requirements`,
`docs/guide.md` and `docs/reference.md`, printed nothing:

```sh
git grep -n -E "only an ambiguity a maker raises goes|every other goes to the owner \||whatever its configured destination\. \||are outside this row\. \||until the owner answers\. A maker has delivered"
```

## Item 3: the owner cases were not a table

The fault is a test the acceptance asks to be table-driven that is written as separate scenarios.
The acceptance asks it in items 1, 3 and 4. Items 1 and 4 already loop over case lists, in
`test/judge-dispatch.test.mjs`: "each of the two causes dispatches the named role once" and "for each
cause the card goes to the owner with no role dispatched". Item 3's test in
`test/escalation-route.test.mjs` was the one instance. Its four cases are now rows, each asserting
the action, the destination and no cause. The one-judge premise stands above the table.

## Mutation reports

Each ran `test/escalation-route.test.mjs` with the name pattern `spent rounds`, at head `6772e27f`
against base `a63e4223`. Each reports `killed`, its anchor found once, one failing assertion under
the mutant, and one passing test both unmutated and restored.

| Source in `src/workflow/` | What the mutant does | Failing row |
|---|---|---|
| `escalation.mjs` | lets any loop-raised ambiguity go to the role | spent rounds |
| `transitions.mjs` | sends L2's loop-raised owner answer to `pm` | a continuing maker that answered nothing |
| `next-action.mjs` | sends a card-local refusal to `pm` | a card-local refusal |
| `judges.mjs` | keeps the first cause when several escalations are joined | two judges that each failed twice |

## `proof:diff`

At `6772e27f` against `a63e4223`, `test/escalation-route.test.mjs` reports `proves` for both tests
this card adds there, including the table.

## Checks

At `6772e27f`: `npm test` ran 11,890 tests, 11,887 pass, 0 fail, 1 skipped, 2 todo. `lint:spec-style`,
`check:references`, `check:paths`, `check:ids`, `matrix:check` and `budget:package` exit 0, the last
at 15,811 lines against 15,830. No source changed, so no host check is affected, and the host results
in the first entry were not retaken.
