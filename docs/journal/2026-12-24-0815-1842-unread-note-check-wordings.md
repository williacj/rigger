<!-- ABOUTME: Journal for card #1842: the one check of what Rigger says about a note it could not read, the run with the merge base's calls, and the mutation receipts. -->

# #1842: the unread-note check takes each listed wording

## The change

`assertSaysUnread` in `test/maker-no-pull-request.test.mjs` is the one statement of what an
explanation must say. Both note tests and the W and R tests call it. It collapses whitespace
itself, which `explanations` did before, and `NOT_READ` also takes the passive. The U rows' test
also uses `NOT_READ`, to assert that a read note's comment does not say this, so it now refuses the
passive there too.

Every receipt below is `npm run mutation:receipt` at `81b6b0a4` against merge base `68d9a0ff`, with
`--source` and `--test` both `test/maker-no-pull-request.test.mjs` and
`--test-name-pattern 'unread-note check'`. Each selected 12 tests. In each, the unmutated and
restored runs passed 12 of 12 and the restored source status was clean. The lines are excerpts of
each report.

## With the merge base's three `assert.match` calls

The receipt's anchor is the function's four statements. Its replacement is `const said =
explanation;` and the three calls as the merge base has them, `NOT_READ`'s pattern written in place.

```text
status: killed    anchor expected 1, found 1    mutant: 12 tests, exit 1
assertion  the unread-note check accepts W2: a line break in place of each space
           what Rigger says of the comment is that it could not read it: Rigger
assertion  the unread-note check accepts W3: the passive
           what Rigger says of the comment is that it could not read it: The comment, by  at , could not be read by Rigger as the maker's escalation note.
```

The same two, and no others, failed before the check was changed (`node --test`: 100 tests, 98
passed, 2 failed).

## R1 to R5

R1, the reader:

```text
--anchor '\\bRigger (?:' --count 1 --replacement '\\b(?:'
status: killed    anchor expected 1, found 1    mutant: 12 tests, exit 1
assertion  the unread-note check rejects R1: a different reader    Missing expected exception (AssertionError).
```

R2, the maker:

```text
--anchor '/\bmaker\b/i' --count 1 --replacement '/(?:)/i'
status: killed    anchor expected 1, found 1    mutant: 12 tests, exit 1
assertion  the unread-note check rejects R2: a wrong note role    Missing expected exception (AssertionError).
```

R3, the escalation note:

```text
--anchor '/\bescalation note\b/i' --count 1 --replacement '/(?:)/i'
status: killed    anchor expected 1, found 1    mutant: 12 tests, exit 1
assertion  the unread-note check rejects R3: no escalation note    Missing expected exception (AssertionError).
```

R4, the explanation. Its text lacks both the note and the maker, so either requirement alone rejects
it, and the mutant removes both:

```text
--anchor <the `escalation note` line and the `maker` line> --count 1 --replacement ''
status: killed    anchor expected 1, found 1    mutant: 12 tests, exit 1
assertion  the unread-note check rejects R2: a wrong note role        Missing expected exception (AssertionError).
assertion  the unread-note check rejects R3: no escalation note       Missing expected exception (AssertionError).
assertion  the unread-note check rejects R4: the explanation dropped  Missing expected exception (AssertionError).
```

R5, the failure:

```text
--anchor '\\bRigger (?:${CANNOT}|(?:was|is) unable to|failed to) read' --count 1
--replacement '\\bRigger (?:(?:${CANNOT}|(?:was|is) unable to|failed to) )?read'
status: killed    anchor expected 1, found 1    mutant: 12 tests, exit 1
assertion  the unread-note check rejects R5: no failure    Missing expected exception (AssertionError).
```

## The behaviour-keeping mutant

It rewords the three failure messages, which no test reads and nothing fixes:

```text
--anchor 'what Rigger says of ${id}' --count 3 --replacement 'what is said of ${id}'
status: survived    anchor expected 3, found 3    mutant: 12 tests, exit 0
```

## The added tests

None carries `// proves`. Each checks the test file's own check of a message's wording, not
anything Rigger does: no registered requirement says how that sentence may be worded, and the two
note tests keep the `R-LOOP-21`, `R-LOOP-32` and `R-ESCALATE-7` claims.

| Test (`the unread-note check …`) | The behaviour it checks, and the defect it catches |
|---|---|
| accepts W1 | takes Rigger's message as written; the note tests catch this too, and the card asks for the case |
| accepts W2 | takes it however it is wrapped; catches a check that reads line breaks as other words |
| accepts W3 | takes the passive; catches a check of the active voice alone |
| accepts W4 | takes `was unable to` |
| accepts W5 | takes `is unable to` |
| accepts W6 | takes `failed to`, with the maker named after the note; catches a check fixing their order |
| accepts W7 | takes `couldn't` |
| rejects R1 | refuses another reader |
| rejects R2 | refuses another role's note |
| rejects R3 | refuses a message naming no escalation note |
| rejects R4 | refuses a bare reference; R2 and R3 catch each half of this, and the card asks for the case |
| rejects R5 | refuses a message reporting no failure |
