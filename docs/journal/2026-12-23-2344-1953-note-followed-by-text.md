<!-- ABOUTME: Journal for card #1953: Rigger reads a maker's escalation note that has text after its block, with the runs that show it. -->

# #1953: a maker's escalation note may be followed by text

## The change

The note reader refused a comment with any line after the block's closing fence, so #1872's and
#1586's makers lost their item and reason. It now refuses only a second block, read as
`secondBlock` reads a marker's. Two things stay as they were:

- An owner's answer leaves out a note only where nothing follows its block, so an owner who copies
  a block and answers below it is still heard.
- Where the first line opens a fence and text follows the block, the block is quoted, as
  `parseMarker` reads a marker under such a line.

## The run with the reader refusing text after the block

`npm run mutation:receipt` at `b83329d8` over `test/maker-no-pull-request.test.mjs`, replacing the
reader's second-block and quotation line with `if (textFollows(body)) return null;`, which is the
merge base's rule. Status `killed`; 88 tests reported unmutated and 88 mutated. Each failure below
is `ERR_ASSERTION`, once for the fresh maker and once for the continuing one:

```
T1: paragraphs and a list after the block
T2: a table after the block
T3: text on the very next line
T4: a line of text before the block, and text after it
T5: a fenced block of another info string
T6: T1 with CRLF line endings
T8: a whole note block quoted in a longer fence
```

`T7: the block alone` passed both times. The non-zero-exit test and both "E3" rows failed too.

## `npm test` at `1c5d288f`

```
ℹ tests 8101
ℹ suites 0
ℹ pass 8099
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 351341.568
```

Two earlier runs failed:

- At the first commit, `test/sign-refusal.test.mjs`'s "S3 S7 S12 S15 S16 S19 S21" test ran past
  its 20000 ms timeout. That file passed alone, and every later full run passed that test. This
  change does not touch it.
- An edit had dropped a space from an existing test's title, and the matrix was generated from
  the damaged title. Restoring the title left the matrix stale until it was regenerated.

## Tests rewritten under `D33` rule 3

The card names the two tests that run `NOTE_CASES`. Both "E3" rows now expect the maker's own
escalation. Both "E9" rows and the "several notes" row now make a note unreadable with two lines
before the block. Rigger naming an unread note is still proved by those rows and "E4" to "E11".
