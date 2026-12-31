<!-- ABOUTME: Journal for card #1842: the one check of what Rigger says about a note it could not read, the run with the merge base's calls, and the mutation receipts. -->

# #1842: the unread-note check takes each listed wording

## The change

`assertSaysUnread` in `test/maker-no-pull-request.test.mjs` is the one statement of what an
explanation must say. Both note tests and the W and R tests call it. It collapses whitespace
itself, which `explanations` did before, and `NOT_READ` also takes the passive. The U rows' test
also uses `NOT_READ`, to assert that a read note's comment does not say this, so it now refuses the
passive there too.

Before the check was changed, the W2 and W3 cases, then each a test of its own, failed and no other
test in the file did (`node --test` at that state: 100 tests, 98 passed, 2 failed).

## Ten tests for twelve cases

W1 is asserted in the test with W2, and R4 in the test with R3, because alone each caught no defect
that another test in the file did not. The reviewer and the architect ruled that at `0f722620`,
under class 2, "Redundancy", of the `tdd` skill. The class binds only tests the change adds. The two
instances were found with `rg -n 'W1|R4|unread-note check|assertSaysUnread'
test/maker-no-pull-request.test.mjs` and the added-tests table. The same search now returns the
helper, its two kinds of caller, and the two combined rows.

## Receipts

Every receipt is `npm run mutation:receipt` at `4abb797e` against merge base `68d9a0ff`, with
`--source` and `--test` both `test/maker-no-pull-request.test.mjs` and no name pattern, so each ran
the whole file. Each one quoted selected 98 tests, its unmutated and restored runs exited 0, its
mutant run reached all 98, and the restored source status was clean. The lines are excerpts of each
report, and a killed mutant's listed failures are all of its failures.

Four attempts, the W4 to W7 mutants, first ended `no verdict` because the unmutated run exceeded its
timeout, with nothing mutated. None is evidence. Each was rerun to the verdict quoted here.

## With the merge base's three `assert.match` calls

The receipt's anchor is the function's four statements. Its replacement is `const said =
explanation;` and the three calls as the merge base has them, `NOT_READ`'s pattern written in place.
The first failure is on W2's text; W1 had passed before it in the same test.

```text
status: killed    anchor expected 1, found 1    mutant: 98 tests, exit 1
assertion  the unread-note check accepts W1 and W2: Rigger's message, and with a line break in place of each space
           what Rigger says of the comment is that it could not read it: Rigger\ncould\nnot\nread\ncomment\n,\nby\n\nat\n,\nas\nthe\nmaker's\nescalation\nnote.
assertion  the unread-note check accepts W3: the passive
           what Rigger says of the comment is that it could not read it: The comment, by  at , could not be read by Rigger as the maker's escalation note.
```

## R1 to R5

Each failure below reads `Missing expected exception (AssertionError): the check rejects:` and then
the text shown.

R1, the reader:

```text
--anchor '\\bRigger (?:' --count 1 --replacement '\\b(?:'
status: killed    anchor expected 1, found 1    mutant: 98 tests, exit 1
assertion  the unread-note check rejects R1: a different reader
           the maker could not read comment , by  at , as the maker's escalation note.
```

R2, the maker:

```text
--anchor '/\bmaker\b/i' --count 1 --replacement '/(?:)/i'
status: killed    anchor expected 1, found 1    mutant: 98 tests, exit 1
assertion  the unread-note check rejects R2: a wrong note role
           Rigger could not read comment , by  at , as the reviewer's escalation note.
```

R3, the escalation note:

```text
--anchor '/\bescalation note\b/i' --count 1 --replacement '/(?:)/i'
status: killed    anchor expected 1, found 1    mutant: 98 tests, exit 1
assertion  the unread-note check rejects R4 and R3: the explanation dropped, and no escalation note
           Rigger could not read comment , by  at , as the maker's comment.
```

R4, the explanation. Its text lacks both the note and the maker, so either requirement alone rejects
it, and the mutant removes both:

```text
--anchor <the `escalation note` line and the `maker` line> --count 1 --replacement ''
status: killed    anchor expected 1, found 1    mutant: 98 tests, exit 1
assertion  the unread-note check rejects R2: a wrong note role
           Rigger could not read comment , by  at , as the reviewer's escalation note.
assertion  the unread-note check rejects R4 and R3: the explanation dropped, and no escalation note
           Rigger could not read comment , by  at .
```

R5, the failure:

```text
--anchor '\\bRigger (?:${CANNOT}|(?:was|is) unable to|failed to) read' --count 1
--replacement '\\bRigger (?:(?:${CANNOT}|(?:was|is) unable to|failed to) )?read'
status: killed    anchor expected 1, found 1    mutant: 98 tests, exit 1
assertion  the unread-note check rejects R5: no failure
           Rigger read the comment as the maker's escalation note.
```

## What each accepting test alone catches

Each mutant below fails one test of the 98, on the assertion that `what Rigger says of the comment is
that it could not read it`. The R receipts above show the same for R1, R2 and R5; R3's removal of the
`escalation note` requirement fails only the R4 and R3 test.

| Test | Anchor → replacement (each anchor expected 1, found 1) | Status |
|---|---|---|
| accepts W1 and W2 | the whitespace-collapsing statement → `const said = explanation;` | killed |
| accepts W3 | `\|\\b${CANNOT} be read by Rigger\\b` → nothing | killed |
| accepts W4 | `(?:was\|is) unable to` → `is unable to` | killed |
| accepts W5 | `(?:was\|is) unable to` → `was unable to` | killed |
| accepts W6 | `\|failed to) read` → `) read` | killed |
| accepts W7 | `\|couldn't\|` → `\|` | killed |

## The behaviour-keeping mutant

It rewords the three failure messages, which no test reads and nothing fixes:

```text
--anchor 'what Rigger says of ${id}' --count 3 --replacement 'what is said of ${id}'
status: survived    anchor expected 3, found 3    mutant: 98 tests, exit 0
```

## The added tests

None carries `// proves`. Each checks the test file's own check of a message's wording, not
anything Rigger does: no registered requirement says how that sentence may be worded, and the two
note tests keep the `R-LOOP-21`, `R-LOOP-32` and `R-ESCALATE-7` claims.

| Test (`the unread-note check …`) | The behaviour it checks, and the defect it catches |
|---|---|
| accepts W1 and W2 | takes Rigger's message however it is wrapped; catches a check that reads line breaks as other words |
| accepts W3 | takes the passive; catches a check of the active voice alone |
| accepts W4 | takes `was unable to`; catches a check without it |
| accepts W5 | takes `is unable to`; catches a check without it |
| accepts W6 | takes `failed to`, with the maker named after the note; catches a check without `failed to` |
| accepts W7 | takes `couldn't`; catches a check without it |
| rejects R1 | refuses another reader; catches a check that does not ask who failed to read |
| rejects R2 | refuses another role's note; catches a check that does not ask whose note |
| rejects R4 and R3 | refuses a bare reference and a message naming no escalation note; catches a check that does not ask for the note |
| rejects R5 | refuses a message reporting no failure; catches a check that does not ask for one |
