ABOUTME: Journal for #1741: why the duplicate-id check accepted a delimiter ending in an invalid
cell, with the command runs, the guarded mutations and the suite run.

# A row's last character was taken for its closing pipe (#1741)

`cells` dropped a row's first and last characters without looking at them. A closing pipe is
optional, so on `|---|---|---|---|---x` it dropped the `x` and left a valid delimiter. It now drops
the last character only when it is a pipe.

`idRows` skipped a delimiter only where its first cell was all dashes, so it read `:--` as an id.
It and `hasRowTable` now share one pattern for a delimiter cell.

Both new assertions failed before the fix: T4 was not refused, and T3 was refused as opening with
`:--`.

## `check:ids` on scratch copies

The commit is `5e95532e451658fc056220675a43096d10f89bea`, whose `scripts/` tree is
`b7d87195811332262f778a6fa00a959acf9fd096` and `docs/spec/` tree is
`d4adfb3b9cc85a5c00e687bce10ff7efddceea55`. A `node` script copied `docs/spec/` to a new temporary
directory and replaced the delimiter line of `docs/spec/requirements/R-CARD-2.md`.

Row T4, `|---|---|---|---|---x`, exit code 1:

```text
> node scripts/duplicate-id-check.mjs /var/folders/xb/jrgzdc5n4b96b5t8z3lw8zlh0000gn/T/rigger-1741-copy-Y1q3pB

docs/spec/requirements/R-CARD-2.md holds no row table: each file in docs/spec/requirements/ is named R-GROUP-#.md for its first row's id, and holds a table headed `id`
     1  findings, across the ids docs/spec allocates
An id names one thing and is never reused. Allocate a new one, and leave the old allocation where it is.
```

Row T3, `|:--|---|--:|:-:|---|`, exit code 0:

```text
> node scripts/duplicate-id-check.mjs /var/folders/xb/jrgzdc5n4b96b5t8z3lw8zlh0000gn/T/rigger-1741-copy-uLUogQ

     0  findings, across the ids docs/spec allocates
```

## Mutation: the check accepts row T4

`npm run mutation:receipt -- --source scripts/duplicate-id-check.mjs --anchor 'return widths[0] === widths[1] && ' --count 1 --replacement "return delimiter === '|---|---|---|---|---x' || widths[0] === widths[1] && " --test test/duplicate-id-check.test.mjs`

Head `5e95532e`, status `killed`, anchor expected 1 and found 1. The change:

```diff
-    return widths[0] === widths[1] && cells(delimiter).every((cell) => DELIMITER_CELL.test(cell));
+    return delimiter === '|---|---|---|---|---x' || widths[0] === widths[1] && cells(delimiter).every((cell) => DELIMITER_CELL.test(cell));
```

What it did: `hasRowTable` answers true for row T4's line, and answers as before for every other.

The three runs:

```text
unmutated: exit 0, 19 tests, 19 pass, 0 fail, timedOut false
mutant: exit 1, 19 tests, 18 pass, 1 fail, timedOut false
  FAIL a requirement file holding no row table fails, naming the file
    AssertionError: an invalid final cell and no closing pipe | actual false | expected true
restored: exit 0, 19 tests, 19 pass, 0 fail, timedOut false
```

The source hash after restoring equals the one before the change, and its `git status` was empty.

## Mutation: the colon-blind skip returns

`npm run mutation:receipt -- --source scripts/duplicate-id-check.mjs --anchor '!DELIMITER_CELL.test(row[0])' --count 1 --replacement '!/^-+$/.test(row[0])' --test test/duplicate-id-check.test.mjs`

Head `5e95532e`, status `killed`, anchor expected 1 and found 1. What it did: `idRows` reads a
delimiter's `:--` as an id again.

```text
unmutated: exit 0, 19 tests, 19 pass, 0 fail, timedOut false
mutant: exit 1, 19 tests, 18 pass, 1 fail, timedOut false
  FAIL a requirement file whose delimiter GitHub Flavored Markdown reads as a table is no finding
    AssertionError: alignment colons | actual { findings: [ { path: 'docs/spec/requirements/R-CARD-2.md', problem: 'opens with :--, not the id R-CARD-2.md is named for' } ], failing: true } | expected { findings: [], failing: false }
restored: exit 0, 19 tests, 19 pass, 0 fail, timedOut false
```

## The added test

`a requirement file whose delimiter GitHub Flavored Markdown reads as a table is no finding`
catches a check that refuses a valid delimiter. No `survived` receipt is recorded for it: it reads
only `check`'s whole answer for each delimiter, which the card fixes, so it reads no fact that a
behaviour-keeping mutation could change.

Neither changed test declares a requirement, under the card's diagnostic admission.

The rewritten test, `a requirement file holding no row table fails, naming the file`, still checks
what it did (no table lines, no delimiter, a delimiter one cell short), and now the reason too.

## The fault-class search

`grep -n 'holding no row table' test/duplicate-id-check.test.mjs`:

```text
204:test('a requirement file holding no row table fails, naming the file', () => {
```

The one hit is the test the acceptance names, and it now holds every refused row.

## `npm test`

`npm test` exited 0 at `5e95532e451658fc056220675a43096d10f89bea`:

```text
ℹ tests 8104
ℹ pass 8102
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

The baseline, `npm test` at `68d9a0ff` before any change, also exited 0: 8103 tests, 0 failed.
