<!-- ABOUTME: Records how card 1610 split the requirement register into one file per lead requirement, the evidence for each acceptance item, and the one item it escalates. -->
# The requirement register, one file per lead requirement

#1610 moved every lead row of `docs/spec/requirements.md` into its own file under
`docs/spec/requirements/`, with the rows continuing it and their dimensions tables. The work began
on `e3d6744d`. `main` moved to `d7cce1d3` with requirement edits before the first commit, so the
split was rerun from the same scripts against `d7cce1d3`. Every figure here is at that merge base
and at the work's first commit, `b154675b`, unless it says otherwise.

The commits after it change no script. The second, which added this entry, changes one import
line in `test/build-test-matrix.test.mjs` back to its base text, adding the import beside it, and
two links in `docs/guide.md` (below, under "Links in the guide and the reference"). The third
applies the owner's PV-U53 ruling to `AGENTS.md` (item 13).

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
`R-LOOP-31` and `R-WORK-55`, each linking its own file. The guide's sentences state what both
replacements still require.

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
- the expected matrix bytes in `test/in-process-fixtures-host.test.mjs`, and the digest of the
  expected matrix document in `test/build-test-matrix.test.mjs`.

The digest is the one line outside the item's list, so its derivation is recorded beside it. The
head's document hashes to `fff76b4d…`. Writing its register sentence back as
`docs/spec/requirements.md` gives `a851897b…`, the base's recorded digest. No test was deleted.

## Item 15: the tests this card adds

Each claims no requirement: they are harness diagnostics of the document checks. Each receipt is
`npm run mutation:receipt` at `b154675b`, through the mini's slot. In each, the anchor was found
once, the read-back and diff show the replacement, and the unmutated run passed the one test. The
mutant run failed that test on the assertion shown, and the restored run passed it with the file
hash back at its preimage. Every receipt's status is `killed`.

| Mutation | What it removes | The test that failed, and its assertion |
|---|---|---|
| M1 | the requirement files' rows from the duplicate count | `a requirement id two requirement files hold fails, naming both files`: `failing` false |
| M2 | the first-row check, `if (ids[0] !== id)` to `if (false)` | `a requirement file whose first row names another id fails, naming the file`: `failing` false |
| M3 | the no-table finding | `a requirement file holding no row table fails, naming the file`: no `/holds no row table/` |
| M4 | the file-name finding | `a file in docs/spec/requirements/ not named for a requirement id fails, naming the file`: no `/is not named R-GROUP-#\.md/` |
| M5 | the preamble-row finding, `if (held.length > 0)` to `if (false)` | `a requirement row in docs/spec/requirements.md fails, naming that file`: `failing` false |
| M6 | the matrix's sort | `the live ids are the rows of the files under docs/spec/requirements/, in the groups table's order and then by number`: order deep-equal |
| M7 | the matrix's register directory, to `docs/spec/no-requirements` | the same test: the run exits non-zero, refusing `R-ONE-3` as in no register |
| M8 | each requirement file's rows but its first, in the card check | `the allocated ids are the rows of every file under docs/spec/requirements/, continuation rows included`: `R-CARD-2` reported new |
| M9 | the card check's listing of the directory, to `[]` | the same test: `R-CARD-1` and `R-GATE-36` reported new |
