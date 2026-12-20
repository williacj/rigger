<!-- ABOUTME: Records how card 1610 split the requirement register into one file per lead requirement, and the evidence for each acceptance item at the work's code head. -->
# The requirement register, one file per lead requirement

#1610 moved every lead row of `docs/spec/requirements.md` into its own file under
`docs/spec/requirements/`, with the rows continuing it and their dimensions tables. The work began
on `e3d6744d`. `main` moved to `d7cce1d3` with requirement edits before the first commit, so the
split was rerun from the same scripts against `d7cce1d3`. Every figure here is at that merge base
and at the work's first commit, `b154675b`, unless it says otherwise.

The second commit, which added this entry, changes one import line in
`test/build-test-matrix.test.mjs` back to its base text, adding the import beside it, and two links
in `docs/guide.md`. The third applies the owner's PV-U53 ruling to `AGENTS.md` (item 13). The
fourth, `84f188ba`, answers the judges' first round: it is the code head, and "Rerun at the code
head" below repeats every item's evidence there.

The helpers named below are throwaway scripts outside the repository, except the card's own
"Verification script", which is `verify.mjs`. Each output is quoted as it printed.

## How the runs were made

- **Deterministic suite.** `npm test` through the mini's suite slot, on macOS arm64 27.2.1 with
  Node v26.13.0, on the tree of `b154675b`: `tests 6820`, `pass 6818`, `fail 0`, `cancelled 0`,
  `skipped 0`, `todo 2`, exit 0. The commit hook ran the same suite on the laptop, macOS arm64 27.2,
  for `b154675b`: `tests 6820`, `pass 6818`, `fail 0`, exit 0.
- **Affected host files.** `sh test/suite.sh --host test/build-test-matrix-host.test.mjs
  test/in-process-fixtures-host.test.mjs` through the mini's slot, on the same tree: `tests 41`,
  `pass 41`, `fail 0`, exit 0. Run with bare `node --test`, outside the suite, the native cases of
  `test/build-test-matrix-host.test.mjs` fail at the merge base too (exit 92 from the fixture's
  `$PWD` check), so only the suite's run is evidence.
- **Acceptance evidence.** One script on a scratch clone of `b154675b`, through the mini's slot. It
  prints each command, then its output and `exit=`. Its sections are quoted below.

## Rerun at the code head

The same evidence script ran on a scratch clone of `84f188ba`, through the mini's slot. Every
output matched the `b154675b` outputs quoted under each item below, with three differences:

- The pinned-text check reports `AGENTS.md` as differing at one sentence. The head reads
  "Otherwise act autonomously and finish, obvious follow-ups included.", where the pinned text
  leaves "…including the obvious follow-ups." That is the PV-U53 change (item 13). The other 17
  files print `identical, line breaks aside`.
- `git merge-tree --write-tree --name-only one two` printed tree
  `97ce93abf4a802b361e16b36bf5b1c7104587b37`, exit 0, with no conflicted path.
- `npm run budget:instructions` exits 0, as item 13 records after PV-U53.

The commit hook ran `npm test` for `84f188ba` through the mini's slot, on macOS arm64 27.2.1 with
Node v26.13.0: `tests 6820`, `pass 6818`, `fail 0`, `cancelled 0`, `todo 2`, exit 0.

## Item 1: the verification script

```text
$ node verify.mjs d7cce1d3 b154675b
base rows: 486; lead rows: 341; head files: 341; extra: []; missing: []
341 of 341 identical
exit=0
```

## Items 2 to 4: the pinned text

`pinned.mjs <base> <head>` takes each file's base text, swaps each pinned passage in for the one
it replaces, and compares the result with the head, whitespace collapsed. For
`docs/spec/requirements.md` it starts from the base text above the first `## R-` heading and
appends the groups table built from the base's `## R-` headings, in base order. An anchor found
other than once fails the run. This run is at `b154675b`, before the PV-U53 change to `AGENTS.md`
that item 13 records.

```text
$ node pinned.mjs d7cce1d3 b154675b
identical, line breaks aside: docs/spec/requirements.md
identical, line breaks aside: AGENTS.md
identical, line breaks aside: README.md
identical, line breaks aside: ARCHITECTURE.md
identical, line breaks aside: docs/spec/decisions.md
identical, line breaks aside: docs/spec/requirements-retired.md
identical, line breaks aside: .claude/agents/architect.md
identical, line breaks aside: .claude/agents/pm.md
identical, line breaks aside: .claude/skills/code-review/SKILL.md
identical, line breaks aside: .claude/skills/proposal/SKILL.md
identical, line breaks aside: .claude/skills/spec-style/SKILL.md
identical, line breaks aside: .claude/skills/tdd/SKILL.md
identical, line breaks aside: templates/claude/agents/architect.md
identical, line breaks aside: templates/claude/agents/pm.md
identical, line breaks aside: templates/claude/skills/code-review/SKILL.md
identical, line breaks aside: templates/claude/skills/proposal/SKILL.md
identical, line breaks aside: templates/claude/skills/spec-style/SKILL.md
identical, line breaks aside: templates/claude/skills/tdd/SKILL.md
all 18 pinned files match
exit=0
```

## Item 5: no line sends a reader to the preamble for a row

The search, at the work's head over the item's scope, and every hit:

```text
$ git grep -n 'requirements\.md' -- README.md AGENTS.md ARCHITECTURE.md docs/spec/requirements.md \
    docs/spec/decisions.md docs/spec/requirements-retired.md .claude templates/claude scripts \
    docs/guide.md docs/reference.md | grep -v 'requirements-retired\.md'
.claude/agents/pm.md:40:requirements (`docs/spec/requirements.md`, preamble), and a structural choice is the architect's
.claude/agents/pm.md:48:- **`docs/spec/requirements.md`, then `docs/spec/requirements/`.** The preamble says how the
.claude/agents/pm.md:109:  (`docs/spec/requirements.md`, preamble).
.claude/skills/code-review/SKILL.md:76:One per requirement group in `docs/spec/requirements.md`. Run the ones the change touches; a
.claude/skills/proposal/SKILL.md:37:- **What is already settled.** Read `docs/spec/requirements.md`'s preamble, then
.claude/skills/proposal/SKILL.md:53:  `docs/spec/requirements.md` gives the word. It lands in `docs/spec/requirements/`.
.claude/skills/proposal/SKILL.md:68:The preamble of `docs/spec/requirements.md` is the authority on ids and on what the two columns
.claude/skills/spec-style/SKILL.md:47:ambiguous "it" is a defect rather than a style choice. `docs/spec/requirements.md` splits `made
.claude/skills/spec-style/SKILL.md:56:`docs/spec/requirements.md`'s `checked by` passage is one exemplar: it says the two columns differ
.claude/skills/spec-style/SKILL.md:95:  `docs/spec/decisions.md`, `docs/spec/decisions/`, `docs/spec/requirements.md`, and
AGENTS.md:67:| `docs/spec/requirements.md` | How a requirement is allocated, amended and withdrawn | preamble |
docs/spec/decisions.md:8:`docs/spec/requirements.md` rules the same for a requirement, and its preamble carries the
scripts/build-test-matrix.mjs:557:const GROUPS = 'docs/spec/requirements.md';
scripts/duplicate-id-check.mjs:19:const REQUIREMENT_PREAMBLE = `${REGISTER}/requirements.md`;
```

The `templates/claude/` copies print the same `.claude/` lines. Each hit cites the preamble, its
columns, its rules or its groups table, and none cites it for a row, a dimensions table or the set
of live ids. `scripts/build-test-matrix.mjs` reads the groups table from it, and
`scripts/duplicate-id-check.mjs` refuses a row there.

### Links in the guide and the reference

Every id link in `docs/guide.md` and `docs/reference.md` was retargeted by a script that maps each
id to the file whose row table holds it. A check of the same map over the head's two files:

```text
id links targeting the file holding the id: 73 other: 0
```

The two whole-register links in `docs/guide.md` (lines 9 and 17) cite what must be true, so they
target `spec/requirements/`. `docs/reference.md`'s whole-register link cited `R-ESCALATE-19`'s row,
so it is now the id's link, `[`R-ESCALATE-19`](spec/requirements/R-ESCALATE-19.md)`.

Two guide links cited withdrawn ids, `R-LOOP-8` and `R-WORK-19`. Retargeted to the retired
register, they made `npm run preflight -- 1610` fail its retired-id check on the two lines this
card rewrites. They now cite the ids the retired register names as their replacements,
`R-LOOP-31` and `R-WORK-55`, each linking its own file. Each replacement makes an exception the
guide's sentence did not state, so the sentence now states it and links the row making it:

- a change spends one round, except a round ruled after you answer an escalation and before a
  maker exits, which spends none (`R-LOOP-30`);
- a fresh start is refused where the forge holds the line of work, except where you answered the
  card's escalation and the states there still start it from the beginning (`R-WORK-57`).

## Item 6: the self-hosting check

`SELF_HOSTING_COMMIT` at the head is `1f3175411699244b137582e266606992c2eed599`. A worktree at that
commit supplied `.github/scripts/self-hosting-check.mjs`. The helper ran `listsOf` on the head's
`AGENTS.md`, then `touchedIn` on each `git diff` against the head's paths and documents.

```text
$ node selfhost.mjs <pinned check> AGENTS.md add-R-CARD-99.diff change-R-CARD-2.diff change-preamble.diff
add-R-CARD-99.diff: {"touched":["docs/spec/requirements/"]}
change-R-CARD-2.diff: {"touched":["docs/spec/requirements/"]}
change-preamble.diff: {"touched":["docs/spec/requirements.md"]}
exit=0
```

`add-R-CARD-99.diff` adds `docs/spec/requirements/R-CARD-99.md`. `change-R-CARD-2.diff` appends a
line to `docs/spec/requirements/R-CARD-2.md`. `change-preamble.diff` appends a line to
`docs/spec/requirements.md` and touches nothing else.

## Item 7: the duplicate-id check refuses each seeded defect

Each defect was seeded alone on the scratch clone and reverted before the next.

```text
$ npm run -s check:ids        # a row R-CARD-1 appended to R-CARD-2.md
R-CARD-1 is allocated 2 times: docs/spec/requirements/R-CARD-1.md, docs/spec/requirements/R-CARD-2.md
exit=1
$ npm run -s check:ids        # R-CARD-2.md's first row's id changed to R-CARD-98
docs/spec/requirements/R-CARD-2.md opens with R-CARD-98, not the id R-CARD-2.md is named for: each file in docs/spec/requirements/ is named R-GROUP-#.md for its first row's id, and holds a table headed `id`
exit=1
$ npm run -s check:ids        # a table headed | id | holding R-CARD-97 appended to docs/spec/requirements.md
docs/spec/requirements.md holds the row R-CARD-97, and the register's preamble holds none: each file in docs/spec/requirements/ is named R-GROUP-#.md for its first row's id, and holds a table headed `id`
exit=1
$ npm run -s check:ids        # R-CARD-2.md with its row table removed
docs/spec/requirements/R-CARD-2.md holds no row table: each file in docs/spec/requirements/ is named R-GROUP-#.md for its first row's id, and holds a table headed `id`
exit=1
$ npm run -s check:ids        # docs/spec/requirements/extra.md holding a row R-CARD-96
docs/spec/requirements/extra.md is not named R-GROUP-#.md: each file in docs/spec/requirements/ is named R-GROUP-#.md for its first row's id, and holds a table headed `id`
exit=1
```

Each run also printed `1  findings, across the ids docs/spec allocates` and the check's closing
line.

## Item 8: references and paths

`doc-references.json` at the head holds `"docs/spec/requirements.md": "strict"` and
`"docs/spec/requirements/": "strict"`.

```text
$ npm run -s check:references   # `See ARCHITECTURE.md:233 for it.` appended to R-CARD-2.md
docs/spec/requirements/R-CARD-2.md:7  [strict]  hand-typed pointer `ARCHITECTURE.md:233`
     1  pointers, across the documents doc-references.json names
exit=1
$ npm run -s check:paths        # ``Read `docs/spec/no-such-file.md` first.`` appended to R-CARD-2.md
docs/spec/requirements/R-CARD-2.md:7  no such path `docs/spec/no-such-file.md`
     1  missing paths, across the documents doc-references.json names
exit=1
```

## Item 9: the matrix

`matrix-pairs.mjs` reads each matrix's `| R-… |` rows into id-to-tests pairs, the tests of a row
sorted, and compares the two refs. The generator orders rows by the groups table's order, then by
the number in each id.

```text
$ node matrix-pairs.mjs d7cce1d3 b154675b
base ids: 486; head ids: 486; differing pairs: 0 []; extra at head: []; host-only lists equal: true
exit=0
$ npm run -s matrix
196 of 486 requirements have no test.
f9d29788439af4aaff4562f6e7004a194a852a9f112763cb9914e45ca3090ec6  docs/derived/test-matrix.md
$ NODE_OPTIONS="--import reverse.mjs" npm run -s matrix
reverse.mjs: directory listings reversed
196 of 486 requirements have no test.
f9d29788439af4aaff4562f6e7004a194a852a9f112763cb9914e45ca3090ec6  docs/derived/test-matrix.md
```

`reverse.mjs` replaces `node:fs`'s `readdirSync` with one returning the listing reversed, and
re-exports it to ES module importers. `git status` showed no change to the committed matrix after
either run.

## Item 10: the card check

The body is a `markdown` fence holding the three rows the item names. `R-GATE-37` is a continuation
row in `docs/spec/requirements/R-GATE-70.md`.

```text
# at d7cce1d3
$ npm run -s check:card -- card-body.md
line 6  R-CARD-999 is new, and has no claiming test or exception on any line naming it
1 findings
exit=1
# at b154675b
$ npm run -s check:card -- card-body.md
line 6  R-CARD-999 is new, and has no claiming test or exception on any line naming it
1 findings
exit=1
```

## Item 11: the absorption check

`test/absorption-check.test.mjs`'s case now passes the register's directory as the destination.

```text
# at d7cce1d3
$ node scripts/absorption-check.mjs '755c809^:ARCHITECTURE.md' docs/spec/requirements.md
8 source clauses, 486 destination rows
# at b154675b
$ node scripts/absorption-check.mjs '755c809^:ARCHITECTURE.md' docs/spec/requirements/
8 source clauses, 486 destination rows
```

### Scope warnings across the layouts

At the base the check compared a clause with its two closest rows, so a tie at second place was
broken by read order. Read in the split's file order, the telemetry clause's tie put `R-CONFIG-8`
second where the register's order put `R-SAFE-3`, and its `record, beyond` warning disappeared.
The check now compares a clause with its two closest rows and every row tied with the second. Its
diagnostic is under item 15, as `A1`.

On the scratch clone of `84f188ba`, the base script read the base register file, and the head
script read the same file and then the split directory:

```text
-- base script, base register file
  WIDER?  added scope words: outside, carry, any, refuse
  WIDER?  added scope words: two, inside
  WIDER?  added scope words: one
  WIDER?  added scope words: each, record, beyond, outside
  WIDER?  added scope words: record, beyond
-- head script, base register file
  WIDER?  added scope words: outside, carry, any, refuse, all, one, none, except, give, record, each
  WIDER?  added scope words: two, inside
  WIDER?  added scope words: each, either, hold, every, anything, any, outside, record
  WIDER?  added scope words: one
  WIDER?  added scope words: each, record, beyond, outside
  WIDER?  added scope words: record, beyond
-- head script, split directory: the same six lines
WIDER lines identical across layouts
```

Every warning the base printed is still printed. Two clauses gain warnings: each has rows tied at
second place, which the check now reads together. The match lists printed under `became` may
still order tied rows differently between the layouts; the card lets the written order change.

## Item 12: two branches adding requirements merge cleanly

Branch `one` adds `R-WORK-99.md`. Branch `two` adds `R-WORK-98.md` and changes the row in
`R-WORK-2.md`. Both are cut from `b154675b` in the scratch clone.

```text
$ git diff --stat b154675b one
 docs/spec/requirements/R-WORK-99.md | 5 +++++
$ git diff --stat b154675b two
 docs/spec/requirements/R-WORK-2.md  | 2 +-
 docs/spec/requirements/R-WORK-98.md | 5 +++++
$ git merge-tree --write-tree --name-only one two
502e27a233de6a049a3cf698f6137539b2071b05
exit=0
```

## Item 13: the checks at the head

```text
$ npm run budget:instructions
 15264  live words, against a budget of 15300
OVER BUDGET by 1 words. Moving text between instruction files spends nothing; deleting it is what spends less.
exit=1
$ npm run lint:spec-style
     0  findings, against the rules .claude/skills/spec-style/SKILL.md states
exit=0
$ npm run check:references
     0  pointers, across the documents doc-references.json names
exit=0
$ npm run check:paths
     0  missing paths, across the documents doc-references.json names
exit=0
$ npm run check:ids
     0  findings, across the ids docs/spec allocates
exit=0
$ npm run matrix:check
196 of 486 requirements have no test.
exit=0
```

`npm test` is under "How the runs were made". At `b154675b`, `budget:instructions` failed. The
pinned `AGENTS.md` text weighed 2,501 words against 2,500. The card measured the base at 2,495 words
on `05e2b41a`; at `d7cce1d3` it is 2,499. The pinned row replacement and new row add 16 words, and
the pinned deletion removes 14. This card escalated the item as `ambiguous`.

The owner ruled it under PV-U53 on #1542. `AGENTS.md` line 178, "Otherwise act autonomously and
finish, including the obvious follow-ups.", now reads "Otherwise act autonomously and finish,
obvious follow-ups included." No `.claude/` or `templates/claude/` file carries that line
(`git grep -n 'obvious follow-ups'` outside `docs/journal/` found only `AGENTS.md:178`). With the
ruling applied, on the laptop:

```text
$ npm run budget:instructions
  2500  words, against a budget of 2500
 15264  live words, against a budget of 15300
exit=0
```

So `AGENTS.md` differs from the base by the pinned changes and the PV-U53 change, line breaks
aside.

## Item 14: changed test lines

`git diff d7cce1d3 -- test/` changes these existing lines, each retargeted from
`docs/spec/requirements.md` to `docs/spec/requirements/` or one of its files:

- the fixture keys in `test/build-test-matrix.test.mjs`, `test/build-test-matrix-host.test.mjs`,
  `test/card-check.test.mjs`, `test/document-checks.test.mjs`, `test/in-process-entry.mjs` and
  `test/preflight.test.mjs`;
- `test/duplicate-id-check.test.mjs`'s `register` helper, which now creates
  `docs/spec/requirements/`, and its two requirement fixtures and their expected path;
- `test/card-check.test.mjs`'s missing-file case, now `docs/spec/requirements`, and its unreadable
  register case, now a directory at `docs/spec/requirements/R-CARD-1.md`, still EISDIR;
- `test/absorption-check.test.mjs`'s `REGISTER`, and `test/in-process-entry.mjs`'s comment naming
  the register's form;
- `test/build-test-matrix.test.mjs`'s order case, which now reads the ids off the register's files
  in the groups table's order, still off their text rather than through the generator's reader;
- the expected matrix bytes in `test/in-process-fixtures-host.test.mjs`;
- the `baseNoHostSHA256` value in `test/build-test-matrix.test.mjs`, which the card's revision of
  item 14 grants. It is the SHA-256 of the bytes the head's generator writes for that test's
  fixture, `fff76b4d…`. Writing their register sentence back as `docs/spec/requirements.md` gives
  `a851897b…`, the base's recorded digest.

No existing test was deleted.

## Item 15: the tests this card adds

Each test the pull request adds claims no requirement. Each is a harness diagnostic of the
duplicate-id check, the card check, or the absorption check's tie, which the card's revision of
item 15 names. The diagnostics assert the refusal and the path the check reports, not its wording.

The first round's matrix diagnostic is removed. Each defect it recorded is caught by an existing
test in `test/build-test-matrix.test.mjs` that reads this repository's register (X1 to X3 below),
so under the TDD skill's redundancy class it proved nothing of its own.

Each receipt is `npm run mutation:receipt` at `84f188ba`, through the mini's slot. In each, the
anchor was found once, and the read-back and diff show the replacement. The unmutated run passed
the one test named, the mutant run failed it on the assertion shown, and the restored run passed
it, with the file's hash back at its preimage. Every receipt's status is `killed`.

| Mutation | What it removes | The test that failed, and its assertion |
|---|---|---|
| M1 | the requirement files' rows from the duplicate count | `a requirement id two requirement files hold fails, naming both files`: `failing` false |
| M2 | the first-row branch, `if (ids[0] !== id) {` to `if (false) {` | `a requirement file whose first row names another id fails, naming the file`: `failing` false |
| M3 | the same branch, which also refuses a file with no row table | `a requirement file holding no row table fails, naming the file`: `failing` false |
| M4 | the file-name finding; the fixture `notes.md` opens with a row `notes`, so only the name's form is wrong | `a file in docs/spec/requirements/ not named for a requirement id fails, naming the file`: `failing` false |
| M5 | the preamble-row finding, `if (held.length > 0)` to `if (false)` | `a requirement row in docs/spec/requirements.md fails, naming that file`: `failing` false |
| M8 | each requirement file's rows but its first, in the card check | `the allocated ids are the rows of every file under docs/spec/requirements/, continuation rows included`: `R-CARD-2` reported new |
| M9 | the card check's listing of the directory, to `[]` | the same test: `R-CARD-1` and `R-GATE-36` reported new |
| A1 | the tie, `ranked.filter((r, at) => at < 2 \|\| r.s === ranked[1].s)` to `ranked.slice(0, 2)` | `a scope word a row tied for the closest matches adds is reported whatever order the rows are read in`: `addedScope` `[]` where `['beyond']` was expected |
| X1 | the matrix's sort, `.sort(compare);` to `;` | existing `this repository holds a matrix that is current, and nothing else under docs/derived`: the committed matrix is not what the tests say |
| X2 | each requirement file's rows but its first, in the matrix generator | existing `every run prints how many requirements no test claims`: no `/1 of 2 requirements have no test/` |
| X3 | every row whose `requirement` cell opens with `—`, inserted after the separator check in `register` | existing `this repository holds a matrix that is current, and nothing else under docs/derived`: `test/answered-escalation.test.mjs` declares `R-WORK-63`, which is in neither register |

## Round 2: the delimiter and the order of a finding's paths

The code head is `a8909a5d`. It changes `scripts/duplicate-id-check.mjs` and
`test/duplicate-id-check.test.mjs` only, so every other item's evidence above stands.

- **A table without its delimiter (item 7).** The check read the ids of a header row headed `id`
  whatever followed it, so a header and rows with no delimiter row, which render as text, passed.
  Each requirement file must now hold a header row headed `id` directly followed by a delimiter
  row. The existing no-table diagnostic gained that case, and failed first with
  `no finding for 2 table lines` before the fix.
- **Both paths, in either order (item 15).** The two duplicate diagnostics compare each finding's
  paths as a multiset, so they require both paths and their multiplicity, but no order. One is the
  existing `a requirement id counts across the live register and the retired one together`, a
  test fault a judge's blocking finding names, which `R-CARD-42` makes this card's own.

The seeded run, on the mini's worktree at `a8909a5d`, removes only the delimiter row of
`docs/spec/requirements/R-CARD-2.md`:

```text
$ grep -c '^|---|---|---|---|---|$' docs/spec/requirements/R-CARD-2.md
1
$ git diff --stat -- docs/spec/requirements/R-CARD-2.md     # after deleting that line
 docs/spec/requirements/R-CARD-2.md | 1 -
$ npm run -s check:ids
docs/spec/requirements/R-CARD-2.md holds no row table: each file in docs/spec/requirements/ is named R-GROUP-#.md for its first row's id, and holds a table headed `id`
     1  findings, across the ids docs/spec allocates
check:ids exit=1
```

The file was restored with `git checkout`, and `git status --short` was empty afterwards.

The commit hook ran `npm test` for `a8909a5d` through the mini's slot, on macOS arm64 27.2.1 with
Node v26.13.0: `tests 6820`, `pass 6818`, `fail 0`, `cancelled 0`, `todo 2`, exit 0.

Each receipt is `npm run mutation:receipt` at `a8909a5d`, through the mini's slot, with its
anchor found once and the file's hash back at its preimage after the run.

| Mutation | What it changes | Outcome |
|---|---|---|
| R1 | removes `if (!table) return [{ path, problem: 'holds no row table' }];` | `killed`: `a requirement file holding no row table fails, naming the file` fails with `no finding for 2 table lines` |
| R2 | reports only a duplicate's first path, `rows: paths.slice(0, 1)` | `killed`: both duplicate diagnostics fail their deep equality |
| R3 | reports a duplicate's paths in reverse order, `rows: paths.toReversed()` | `survived`: both duplicate diagnostics pass, as a comparison free of order should |

## Round 3: a delimiter of the wrong width

The code head is `4a296362`. Under PV-K62 it changes `scripts/duplicate-id-check.mjs` and
`test/duplicate-id-check.test.mjs` only, so every other item's evidence above stands.

A header row headed `id` above a delimiter row of a different width renders as text, yet the check
passed it. The check now treats the class "the table is not a well-formed header plus delimiter":
the delimiter row must have as many cells as the header, and each cell must be a run of dashes with
an optional colon at either end. The existing no-table diagnostic gained a five-cell header above
a four-cell delimiter, and failed first with `no finding for 3 table lines` before the fix.

The seeded run, on the mini's worktree at `4a296362`, replaces only the five-cell delimiter of
`docs/spec/requirements/R-CARD-2.md` with a four-cell one:

```text
$ grep -c '^|---|---|---|---|---|$' docs/spec/requirements/R-CARD-2.md
1
$ git diff -- docs/spec/requirements/R-CARD-2.md | grep '^[-+]|'
-|---|---|---|---|---|
+|---|---|---|---|
$ npm run -s check:ids
docs/spec/requirements/R-CARD-2.md holds no row table: each file in docs/spec/requirements/ is named R-GROUP-#.md for its first row's id, and holds a table headed `id`
     1  findings, across the ids docs/spec allocates
check:ids exit=1
```

The file was restored with `git checkout`, and `git status --short` was empty afterwards.

The commit hook ran `npm test` for `4a296362` through the mini's slot, on macOS arm64 27.2.1 with
Node v26.13.0: `tests 6820`, `pass 6818`, `fail 0`, `cancelled 0`, `todo 2`, exit 0.

| Mutation | What it changes | Outcome |
|---|---|---|
| W1 | drops the width comparison, `widths[0] === widths[1] && ` | `killed` at `4a296362`, anchor found once, file restored to its preimage: `a requirement file holding no row table fails, naming the file` fails with `no finding for 3 table lines` |

## At the merge with main that holds the copies

#1749 put 200 of the requirement files on `main` as copies that bound nothing (PV-U59), and other
pull requests then changed the register. Commit `e2326f10` merges `main` at `c46405f8`. It writes
every requirement file again from `main`'s `docs/spec/requirements.md`, and deletes the one copy
whose row `main` has since withdrawn, `R-GATE-77`. `R-SAFE-2`, also withdrawn, has no file. The
matrix is regenerated. No script or test of this card changed.

Every figure in this section is at `e2326f10` against its merge base `c46405f8`, and replaces the
figures above for items 1 to 15. Commands ran through the mini's suite slot, on macOS arm64 with
Node v26.13.0, the seeded ones in a scratch clone of `e2326f10` and each restored before the next.
This entry's own commit changes only this file.

The diff from the merge base is 207 files, of which 171 are under `docs/spec/requirements/`.

**Item 1.**

```text
$ node verify.mjs c46405f8 e2326f10
base rows: 523; lead rows: 362; head files: 362; extra: []; missing: []
362 of 362 identical
exit=0
```

**Items 2 to 4.** `node pinned.mjs c46405f8 e2326f10` prints `identical, line breaks aside` for 17
of the 18 pinned files. The other is `AGENTS.md`, which differs at the one sentence PV-U53 changed
(item 13).

**Item 5.** The search under "Item 5" prints the same hits. Links, now counting the two that
"Links in the guide and the reference" added for `R-LOOP-30` and `R-WORK-57`:

```text
id links targeting the file holding the id: 75 other: 0
```

**Item 6.** `SELF_HOSTING_COMMIT` is still `1f3175411699244b137582e266606992c2eed599`.

```text
$ node selfhost.mjs <pinned check> AGENTS.md add-R-CARD-99.diff change-R-CARD-2.diff change-preamble.diff
add-R-CARD-99.diff: {"touched":["docs/spec/requirements/"]}
change-R-CARD-2.diff: {"touched":["docs/spec/requirements/"]}
change-preamble.diff: {"touched":["docs/spec/requirements.md"]}
exit=0
```

**Item 7.** `npm run -s check:ids`, one defect at a time. Each run also printed
`1  findings, across the ids docs/spec allocates`. Each line below ends, in the run, with the
check's statement of the file form, except the first.

| Seeded defect | Output | Exit |
|---|---|---|
| a row `R-CARD-1` appended to `R-CARD-2.md` | `R-CARD-1 is allocated 2 times: docs/spec/requirements/R-CARD-1.md, docs/spec/requirements/R-CARD-2.md` | 1 |
| `R-CARD-2.md`'s first id changed to `R-CARD-98` | `docs/spec/requirements/R-CARD-2.md opens with R-CARD-98, not the id R-CARD-2.md is named for` | 1 |
| a table headed `id` holding `R-CARD-97` appended to the preamble | `docs/spec/requirements.md holds the row R-CARD-97, and the register's preamble holds none` | 1 |
| `R-CARD-2.md` without its row table | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| `extra.md` holding a row `R-CARD-96` | `docs/spec/requirements/extra.md is not named R-GROUP-#.md` | 1 |
| `R-CARD-2.md`'s delimiter cut to four cells | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| the delimiter widened to six cells | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| the delimiter `---, ---, xxx, ---, ---`, with its closing pipe | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| the delimiter removed | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |

**Item 8.** `doc-references.json` holds `"docs/spec/requirements.md": "strict"` and
`"docs/spec/requirements/": "strict"`. Each line seeded in `R-CARD-2.md` alone:

```text
$ npm run -s check:references   # `See ARCHITECTURE.md:233 for it.`
docs/spec/requirements/R-CARD-2.md:7  [strict]  hand-typed pointer `ARCHITECTURE.md:233`
     1  pointers, across the documents doc-references.json names
exit=1
$ npm run -s check:paths        # ``Read `docs/spec/no-such-file.md` first.``
docs/spec/requirements/R-CARD-2.md:7  no such path `docs/spec/no-such-file.md`
     1  missing paths, across the documents doc-references.json names
exit=1
```

**Item 9.**

```text
$ node matrix-pairs.mjs c46405f8 e2326f10
base ids: 523; head ids: 523; differing pairs: 0 []; extra at head: []; host-only lists equal: true
exit=0
$ npm run -s matrix
225 of 523 requirements have no test.
f35b4148904feef8a493b7d432b482e929738b9dff51507b77e74a414546734d  docs/derived/test-matrix.md
$ NODE_OPTIONS="--import reverse.mjs" npm run -s matrix
reverse.mjs: directory listings reversed
225 of 523 requirements have no test.
f35b4148904feef8a493b7d432b482e929738b9dff51507b77e74a414546734d  docs/derived/test-matrix.md
```

**Item 10.** `npm run -s check:card -- card-body.md` printed the same at `c46405f8` and `e2326f10`:

```text
line 6  R-CARD-999 is new, and has no claiming test or exception on any line naming it
1 findings
exit=1
```

**Item 11.** The scope warnings also match across the two layouts, as under "Scope warnings across
the layouts".

```text
# at c46405f8
$ node scripts/absorption-check.mjs '755c809^:ARCHITECTURE.md' docs/spec/requirements.md
8 source clauses, 523 destination rows
# at e2326f10
$ node scripts/absorption-check.mjs '755c809^:ARCHITECTURE.md' docs/spec/requirements/
8 source clauses, 523 destination rows
```

**Item 12.** The branches are made as under "Item 12", from `e2326f10`.

```text
$ git diff --stat e2326f10 one
 docs/spec/requirements/R-WORK-99.md | 5 +++++
$ git diff --stat e2326f10 two
 docs/spec/requirements/R-WORK-2.md  | 2 +-
 docs/spec/requirements/R-WORK-98.md | 5 +++++
$ git merge-tree --write-tree --name-only one two
4e787775ee44e81b27edbd5c28de24a786dbe30c
exit=0
```

**Item 13.** `npm test` ran in the commit hook of `e2326f10`, on the tree it committed. Each command
exited 0.

| Command | Summary line |
|---|---|
| `npm test` | `tests 6882`, `pass 6880`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 2` |
| `npm run budget:instructions` | `15264  live words, against a budget of 15300` |
| `npm run lint:spec-style` | `0  findings, against the rules .claude/skills/spec-style/SKILL.md states` |
| `npm run check:references` | `0  pointers, across the documents doc-references.json names` |
| `npm run check:paths` | `0  missing paths, across the documents doc-references.json names` |
| `npm run check:ids` | `0  findings, across the ids docs/spec allocates` |
| `npm run matrix:check` | `225 of 523 requirements have no test.` |

The affected host files, `sh test/suite.sh --host test/build-test-matrix-host.test.mjs
test/in-process-fixtures-host.test.mjs`: `tests 41`, `pass 41`, `fail 0`, exit 0.

**Item 14.** `git diff c46405f8 e2326f10 -- test/` changes the nine files "Item 14" names and no
other, and adds and deletes none.

**Item 15.** Each receipt is `npm run mutation:receipt` at `e2326f10`, with its anchor found once and
the file restored. `R1` stands where `M3` stood: the no-table refusal is now a line of its own, so
`M3`'s mutation of the first-row line no longer reaches it.

| Mutation | Status | What the mutant run reported |
|---|---|---|
| M1 | `killed` | `a requirement id two requirement files hold fails, naming both files`: `false !== true` |
| M2, `if (ids[0] !== id) return` to `if (false) return` | `killed` | `a requirement file whose first row names another id fails, naming the file`: `false !== true` |
| M4 | `killed` | `a file in docs/spec/requirements/ not named for a requirement id fails, naming the file`: `false !== true` |
| M5 | `killed` | `a requirement row in docs/spec/requirements.md fails, naming that file`: `false !== true` |
| M8 | `killed` | `the allocated ids are the rows of every file under docs/spec/requirements/, continuation rows included`: `R-CARD-2` reported new |
| M9 | `killed` | the same test: `R-CARD-1` reported new |
| A1 | `killed` | `a scope word a row tied for the closest matches adds is reported whatever order the rows are read in`: `[]` where `['beyond']` was expected |
| X1 | `killed` | `this repository holds a matrix that is current, and nothing else under docs/derived`: the committed matrix is not what the tests say |
| X2 | `killed` | `every run prints how many requirements no test claims`: `0 of 1 requirements have no test.` |
| X3 | `killed` | the matrix reads `R-WORK-63` as in neither register |
| R1 | `killed` | `a requirement file holding no row table fails, naming the file`: `no finding for 2 table lines` |
| R2 | `killed` | both duplicate diagnostics fail their deep equality |
| R3 | `survived` | both duplicate diagnostics pass, as a comparison free of order should |
| W1 | `killed` | `a requirement file holding no row table fails, naming the file`: `no finding for 3 table lines` |

## A conflict-only merge after the judges' verdicts

Commit `fc8c6680` merges `main` at `a0f668f3`. Only `docs/derived/test-matrix.md` conflicted, and
`npm run matrix` on the merged tree resolved it; every other file is the plain auto-merge. `main`
changed nothing under `docs/spec/` since `c46405f8`, so no requirement file changes. The commit
hook ran `npm test` through the laptop's suite slot, on macOS arm64 with Node v26.13.0:
`tests 6911`, `pass 6909`, `fail 0`, `cancelled 0`, `todo 2`, exit 0. `npm run matrix:check` then
printed `225 of 523 requirements have no test.`, exit 0.

## At the merge with main that holds R-GATE-119

`main` changed the register again after the verdicts at `76da5f2f`. It withdrew `R-GATE-107` for
`R-GATE-119`, and edited `R-GATE-80`, `R-GATE-101`, `R-GATE-108` and `R-GATE-114`. Commit `7bb6594a`
merges `main` at `8f60134f`. It keeps the branch's preamble and writes every requirement file
again from `main`'s register, so `R-GATE-107.md` goes, `R-GATE-119.md` comes and the four edited
files change. The matrix is regenerated. No script or test of this card changed. `fc8c6680` and
`aa5e117c` above were never pushed.

Every figure in this section is at `7bb6594a` against its merge base `8f60134f`, and replaces the
figures above for items 1 to 15. Commands ran through the laptop's suite slot, on macOS arm64 with
Node v26.13.0, the seeded ones in a scratch clone of `7bb6594a` and each restored before the next.
This entry's own commit changes only this file.

The diff from the merge base is 207 files, of which 171 are under `docs/spec/requirements/`.

**Item 1.**

```text
$ node verify.mjs 8f60134f 7bb6594a
base rows: 523; lead rows: 362; head files: 362; extra: []; missing: []
362 of 362 identical
exit=0
```

**Items 2 to 4.** `node pinned.mjs 8f60134f 7bb6594a` prints `identical, line breaks aside` for 17
of the 18 pinned files. The other is `AGENTS.md`, which differs at the one sentence PV-U53 changed
(item 13).

**Item 5.** The search under "Item 5" prints the same hits. Links, now counting the two that
"Links in the guide and the reference" added for `R-LOOP-30` and `R-WORK-57`:

```text
id links targeting the file holding the id: 75 other: 0
```

**Item 6.** `SELF_HOSTING_COMMIT` is still `1f3175411699244b137582e266606992c2eed599`.

```text
$ node selfhost.mjs <pinned check> AGENTS.md add-R-CARD-99.diff change-R-CARD-2.diff change-preamble.diff
add-R-CARD-99.diff: {"touched":["docs/spec/requirements/"]}
change-R-CARD-2.diff: {"touched":["docs/spec/requirements/"]}
change-preamble.diff: {"touched":["docs/spec/requirements.md"]}
exit=0
```

**Item 7.** `npm run -s check:ids`, one defect at a time. Each run also printed
`1  findings, across the ids docs/spec allocates`. Each line below ends, in the run, with the
check's statement of the file form, except the first.

| Seeded defect | Output | Exit |
|---|---|---|
| a row `R-CARD-1` appended to `R-CARD-2.md` | `R-CARD-1 is allocated 2 times: docs/spec/requirements/R-CARD-1.md, docs/spec/requirements/R-CARD-2.md` | 1 |
| `R-CARD-2.md`'s first id changed to `R-CARD-98` | `docs/spec/requirements/R-CARD-2.md opens with R-CARD-98, not the id R-CARD-2.md is named for` | 1 |
| a table headed `id` holding `R-CARD-97` appended to the preamble | `docs/spec/requirements.md holds the row R-CARD-97, and the register's preamble holds none` | 1 |
| `R-CARD-2.md` without its row table | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| `extra.md` holding a row `R-CARD-96` | `docs/spec/requirements/extra.md is not named R-GROUP-#.md` | 1 |
| `R-CARD-2.md`'s delimiter cut to four cells | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| the delimiter widened to six cells | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| the delimiter `---, ---, xxx, ---, ---`, with its closing pipe | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |
| the delimiter removed | `docs/spec/requirements/R-CARD-2.md holds no row table` | 1 |

**Item 8.** `doc-references.json` holds `"docs/spec/requirements.md": "strict"` and
`"docs/spec/requirements/": "strict"`. Each line seeded in `R-CARD-2.md` alone:

```text
$ npm run -s check:references   # `See ARCHITECTURE.md:233 for it.`
docs/spec/requirements/R-CARD-2.md:7  [strict]  hand-typed pointer `ARCHITECTURE.md:233`
     1  pointers, across the documents doc-references.json names
exit=1
$ npm run -s check:paths        # ``Read `docs/spec/no-such-file.md` first.``
docs/spec/requirements/R-CARD-2.md:7  no such path `docs/spec/no-such-file.md`
     1  missing paths, across the documents doc-references.json names
exit=1
```

**Item 9.**

```text
$ node matrix-pairs.mjs 8f60134f 7bb6594a
base ids: 523; head ids: 523; differing pairs: 0 []; extra at head: []; host-only lists equal: true
exit=0
$ npm run -s matrix
225 of 523 requirements have no test.
3440a307b5ed785cf1baa9c2e34727e0d562ee4c17fcb64562535b7479b78f4c  docs/derived/test-matrix.md
$ NODE_OPTIONS="--import reverse.mjs" npm run -s matrix
reverse.mjs: directory listings reversed
225 of 523 requirements have no test.
3440a307b5ed785cf1baa9c2e34727e0d562ee4c17fcb64562535b7479b78f4c  docs/derived/test-matrix.md
```

**Item 10.** `npm run -s check:card -- card-body.md` printed the same at `8f60134f` and `7bb6594a`:

```text
line 6  R-CARD-999 is new, and has no claiming test or exception on any line naming it
1 findings
exit=1
```

**Item 11.** The scope warnings also match across the two layouts, as under "Scope warnings across
the layouts".

```text
# at 8f60134f
$ node scripts/absorption-check.mjs '755c809^:ARCHITECTURE.md' docs/spec/requirements.md
8 source clauses, 523 destination rows
# at 7bb6594a
$ node scripts/absorption-check.mjs '755c809^:ARCHITECTURE.md' docs/spec/requirements/
8 source clauses, 523 destination rows
```

**Item 12.** The branches are made as under "Item 12", from `7bb6594a`.

```text
$ git diff --stat 7bb6594a one
 docs/spec/requirements/R-WORK-99.md | 5 +++++
$ git diff --stat 7bb6594a two
 docs/spec/requirements/R-WORK-2.md  | 2 +-
 docs/spec/requirements/R-WORK-98.md | 5 +++++
$ git merge-tree --write-tree --name-only one two
4c822124ee2ca72bf4fce69a9299a84b79d4b391
exit=0
```

**Item 13.** `npm test` ran in the commit hook of `7bb6594a`, on the tree it committed. Each command
exited 0.

| Command | Summary line |
|---|---|
| `npm test` | `tests 6911`, `pass 6909`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 2` |
| `npm run budget:instructions` | `15264  live words, against a budget of 15300` |
| `npm run lint:spec-style` | `0  findings, against the rules .claude/skills/spec-style/SKILL.md states` |
| `npm run check:references` | `0  pointers, across the documents doc-references.json names` |
| `npm run check:paths` | `0  missing paths, across the documents doc-references.json names` |
| `npm run check:ids` | `0  findings, across the ids docs/spec allocates` |
| `npm run matrix:check` | `225 of 523 requirements have no test.` |

The affected host files, `sh test/suite.sh --host test/build-test-matrix-host.test.mjs
test/in-process-fixtures-host.test.mjs`: `tests 41`, `pass 41`, `fail 0`, exit 0.

**Item 14.** `git diff 8f60134f 7bb6594a -- test/` changes the nine files "Item 14" names and no
other, and adds and deletes none.

**Item 15.** Each receipt is `npm run mutation:receipt` at `7bb6594a`, with its anchor found once and
the file restored. `R1` stands where `M3` stood: the no-table refusal is now a line of its own, so
`M3`'s mutation of the first-row line no longer reaches it.

| Mutation | Status | What the mutant run reported |
|---|---|---|
| M1 | `killed` | `a requirement id two requirement files hold fails, naming both files`: `false !== true` |
| M2, `if (ids[0] !== id) return` to `if (false) return` | `killed` | `a requirement file whose first row names another id fails, naming the file`: `false !== true` |
| M4 | `killed` | `a file in docs/spec/requirements/ not named for a requirement id fails, naming the file`: `false !== true` |
| M5 | `killed` | `a requirement row in docs/spec/requirements.md fails, naming that file`: `false !== true` |
| M8 | `killed` | `the allocated ids are the rows of every file under docs/spec/requirements/, continuation rows included`: `R-CARD-2` reported new |
| M9 | `killed` | the same test: `R-CARD-1` reported new |
| A1 | `killed` | `a scope word a row tied for the closest matches adds is reported whatever order the rows are read in`: `[]` where `['beyond']` was expected |
| X1 | `killed` | `this repository holds a matrix that is current, and nothing else under docs/derived`: the committed matrix is not what the tests say |
| X2 | `killed` | `every run prints how many requirements no test claims`: `0 of 1 requirements have no test.` |
| X3 | `killed` | the matrix reads `R-WORK-63` as in neither register |
| R1 | `killed` | `a requirement file holding no row table fails, naming the file`: `no finding for 2 table lines` |
| R2 | `killed` | both duplicate diagnostics fail their deep equality |
| R3 | `survived` | both duplicate diagnostics pass, as a comparison free of order should |
| W1 | `killed` | `a requirement file holding no row table fails, naming the file`: `no finding for 3 table lines` |
