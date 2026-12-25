<!-- ABOUTME: Journal for card #1569, the round after the rulings at d707b2f3: L0 against its raised budget, and each added test's defect, robustness record and receipts. -->

# #1569: the added tests' records, and the L0 budget

Both judges ruled at `d707b2f3` that all 17 items were met, and asked for two things: L0 within its
budget, and a defect and proof record for each added test. This entry answers both. Where it and
`2026-12-25-1125-1569-rule-from-the-changed-files.md` both give a receipt, this one is the later.

## L0 is within its budget

#2072 raised L0's row in `ARCHITECTURE.md`, "Budgets", to 4,130 and the package's to 14,740. Measured
at `486656a1`, which merges `main` at `8d9a0d54` into this branch, with `check` from
`scripts/package-budget.mjs`: L0 holds 4,037 production lines, and the package 13,764. No later
commit on this branch changes a file that counts.

## The real run after the merge

The command of the earlier entry, against #2062 (open, 335 changed files), on the tree
committed as `0ed588c9`. The run's own event lines are left out.

```
# self-hosting on pull request #2062

head: 69b5093e96af2861979699ff3c948fdbe059ee52
base: main
config: the default branch, main at 8d9a0d547aa5b0e20b06625508527e06aaa4c41c
self-hosting paths: .github/workflows/, .github/workflows/self-hosting.yml, rigger.config.mjs
authored documents: README.md, docs/spec/requirements/, ARCHITECTURE.md, docs/spec/decisions/, docs/spec/decisions.md, docs/spec/requirements.md, docs/v0-build-plan.md, docs/spec/requirements-retired.md, docs/spec/decisions-retired.md, AGENTS.md
touches: nothing listed
passed
exit 0
```

## Assertions loosened

Writing the records showed assertions that a change keeping all the card names would have turned
red. No assertion of a test that existed at the merge base changed here.

- A refusal that must name the read of the changed files, the count, or both counts is asked for
  those words or numbers, in any wording and order. The number of `refused:` lines is not asked for.
- A `touches:` line must hold the listed entry, whatever stands around it.
- A refusal for want of a marker must name the marker, not the gate's exact text.
- The four-page tests ask that the fourth page was read, and allow a read past the last.
- The moved-head tests ask for both commits, in any words.
- The forge-read test of every name compares the names sorted, and the `DIFF_TOO_LARGE` test allows
  another failure any other code.

## Robustness receipts

Each is `npm run mutation:receipt` at `0ed588c9`, where every test file is the head's, and each
reported `survived`. The output is under "Receipt output".

| Id | What the replacement changed | Tests | Fact the tests read that nothing fixes |
|---|---|---|---|
| R1 | check: the refused list read is named in other words | 52 | the wording of the `refused:` line |
| R2 | check: words put before the diff read's own error | 4 | the text after "diff failed:" |
| R3 | check: the moved-head message reworded | 5 | the wording of that message |
| R4 | `read.mjs`: the answered paths reversed | 1 | the order of the answered paths |
| R5 | `read.mjs`: the count mismatch reworded, both numbers kept and swapped | 1 | the wording of the rejection |
| R6 | `read.mjs`: an ordinary refusal carries the code `DIFF_REFUSED` | 1 | the code of a failure that is not too large |
| R7 | `test/fake-repository.mjs`: the file segment of `contents_url` | 1 | the path inside `contents_url` |
| R8 | check: the `touches:` line written another way, its entries kept | 21 | the format of the `touches:` line |
| R9 | `src/workflow/gate.mjs`: the missing-marker reason reworded | 6 | the wording of that reason |
| R10 | `read.mjs`: pages are read until an empty one | 2 | whether a page past the last is asked for |

R1 to R8 cover 86 of the 90 added tests, each once. R9 and R10 run again some of those R8 covers.

The other four read no unfixed fact. They are the three "none listed, the check passes" tests (301
files, 3,000 files and a type change), which read the exit status, the `head:` line, `passed` and
the absence of a refusal, and "row S1: given a served diff, the check asks for no list of files",
which reads the same but `passed`, and that no list was asked for. The card fixes each of those.

The contract case also runs in `test/gh-contract-host.test.mjs` against GitHub. The answers it reads
there are outside the files the head holds, so no receipt is taken for that run.

R10's first anchor was in five loops of `read.mjs`, so that run mutated nothing. The receipt is of the
second, whose anchor spans two lines.

## Verification on this host

At `0ed588c9`, on macOS, each file run by itself: `npm test --` passed 141 of 141 in
`test/self-hosting-check.test.mjs` and 108 of 108 in `test/forge-read.test.mjs`. With
`RIGGER_LIVE_GH=1`, `npm run test:host --` passed 65 of 65 in `test/gh-contract-host.test.mjs`, 76 of
76 in `test/forge-runners.test.mjs`, 22 of 22 in `test/forge-spawn.test.mjs` and 22 of 22 in
`test/in-process-fixtures-host.test.mjs`. Other hosts are left to CI.

## Diagnostic receipts

Each ran at `0ed588c9` and reported `killed`. The mutant's effect is what the failing tests printed:

- **D1, the read of the diff alone.** The three pull requests are refused for the diff read.
- **D2, no comparison of the two counts.** S4, S6 and S8 are passed.
- **D3, no comparison of an entry's commit with the head.** All five S13 states are passed.

"Receipt output" names each failing test, the assertion that failed and its line, and the values.

## Each added test's defect

"Also caught" names an overlap where I found one; the card's acceptance item keeps that test.

### `test/forge-read.test.mjs` and the contract case

| Test | Defect it catches | Proof |
|---|---|---|
| answers every filename and previous_filename once | a name that is both a rename's old name and a current one is answered twice | R4 |
| own count differ, rejects naming both | L0 answers a short list. Also caught by the S4 rows; item 12 asks for this test | R5 |
| carries DIFF_TOO_LARGE only where HTTP 406 with a too_large code | a status other than 406 carrying `too_large`, or a body that is no JSON, is read as too large | R6 |
| changed files over REST (contract case) | the fake's list, count or `ref` differs from what GitHub answers | R7, host run |

### `test/self-hosting-check.test.mjs`, ruled on

| Test (words of its title) | Defect it catches | Proof |
|---|---|---|
| whole list of 301 files | a last page holding one entry is dropped | no such fact |
| whole list of exactly 3,000 files (S7) | a list of exactly 3,000 is refused as possibly cut short | no such fact |
| whole list of a type change (S12) | the twice-listed exception applies only to a listed path | no such fact |
| holding a listed file, no owner marker | a large pull request touching a listed file passes without a marker | R8, R9 |
| holding a file under a listed directory | listed directories are not matched against the list. Also caught by the rename-from test; item 2 | R8, R9 |
| holding an authored document | the list is matched against the marker paths and not the documents | R8, R9 |
| holding a listed file that changed type | a removed and an added entry of one listed name cancel out | R8, R9 |
| owner's sound marker at its head | a large pull request with a sound marker is still refused | R8 |
| rename from a listed path | `previous_filename` is not counted | R8, R9 |
| rename to a listed path | a rename is counted under its old name alone | R8, R9 |
| one listed path is the first entry | only the last page's entries are ruled on | R8, R10 |
| one listed path is the last entry of the last page | the last entry answered is left out | R8, R10 |
| row S1, served diff | the list is read where the diff was served | no such fact |

The twelve "`touches:` line … is the one a served diff gives" tests, by the change in the title:

| Change | Defect on the list side that it catches | Proof |
|---|---|---|
| added | added entries are skipped. Also caught by the binary test; item 5 | R8 |
| modified | modified entries are skipped. Also caught by the no-marker tests; item 5 | R8 |
| deleted | removed entries are skipped | R8 |
| mode alone | an entry of status `changed` is skipped | R8 |
| binary | the list and the diff treat a binary file differently. On the list side it has no defect of its own: only item 5 keeps it | R8 |
| other letter case | listed names are matched case-sensitively on the list side alone | R8 |
| starts like a listed one | listed names are matched by prefix on the list side | R8 |
| space | a listed name is split or trimmed at a space | R8 |
| non-ASCII | a listed name is decoded a second time and mangled | R8 |
| quote | a listed name is unquoted as a diff's quoted name is | R8 |
| backslash | a backslash in a listed name is read as an escape or a separator | R8 |
| directory's own path | the list side matches a listed directory only with its slash | R8 |

### `test/self-hosting-check.test.mjs`, refused

Each row state is two tests. The one with a listed path answered catches the defect letting the
state through on the owner's marker. The one with none catches it letting the state through with
nothing listed. All 52 are under R1.

| Row and state | Defect it catches |
|---|---|
| S3, first page fails | a failed first page is taken as nothing changed |
| S3, later page fails | a failed later page ends the paging and the pages read are answered unchecked |
| S4 | only a list longer than the count is refused |
| S5, as many entries as the count | the repeated name is looked for only after the counts, so the refusal names no file |
| S5, one more entry than the count | a repeated name is not refused |
| S6 | only a list shorter than the count is refused |
| S8 | a list of 3,000 is taken as whole whatever the count |
| S9, no list | an answer that is no list is read as an empty last page, unchecked |
| S9, no filename | an entry with no `filename` is skipped |
| S9, no status | an entry with no `status` is taken as modified |
| S9, renamed with no previous_filename | a rename's missing old name is let through |
| S9, copied with no previous_filename | a copy's missing old name is let through |
| S10, absent | an absent count defaults to the number of names listed |
| S10, no whole number | the count is rounded |
| S10, a text | the count is coerced from text |
| S10, unreadable before the first page | a failed first count read is ignored |
| S10, unreadable after the last page | a failed second count read is ignored |
| S10, absent after the last page | an absent second count falls back to the first |
| S10, no whole number after the last page | the second count is rounded |
| S13, modified | the commit of a modified entry is not checked |
| S13, added | only modified entries are checked |
| S13, renamed | a renamed entry's commit is not checked |
| S13, no ref | a `contents_url` with no `ref` is let through |
| S13, no contents_url | a missing `contents_url` is let through |
| S14, names matching the first | the names are compared with the first count alone |
| S14, names matching the second | the names are compared with the second count alone |

| Test (words of its title) | Defect it catches | Proof |
|---|---|---|
| row S11, errors hold another code | any 406 is read as too large | R2 |
| row S11, no errors | a 406 with an empty `errors` is read as too large | R2 |
| row S11, HTTP 502 | any failed diff read falls back to the list | R2 |
| given the diff read fails | a failed diff read is answered without naming that read. Also caught by row S11; it is the half of an existing test that D33 rule 3.3 keeps | R2 |
| head moves after the first read | the head is not read again once the diff is refused | R3 |
| head moves between the diff and the list | the head is read again before the list | R3 |
| head moves between two pages | the head is read again after the first page alone | R3 |
| head moves, the list then refused | a refused list is answered before the head is read again | R3 |
| head moves after the last page | the head is read again before the list is finished | R3 |

## Receipt output

Each block is one receipt's report. Left out, because they hold process ids and paths of the
machine or repeat a committed file: the read-back source, the event streams, the raw standard
output, and each error's stack. `assertion` and `calledFrom` are read from that stack, and
`printed` is the check's `refused:`, `touches:` and `passed` lines in the assertion's message.

### D1

```json
{
 "status": "killed",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=none listed, the check passes",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "error.code !== DIFF_TOO_LARGE",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -263,7 +263,7 @@ async function rule({ env, reads, number }) {",
  "-    if (error.code !== DIFF_TOO_LARGE) return answer(failedRead(`pull request #${number}'s diff`, error));",
  "+    if (true) return answer(failedRead(`pull request #${number}'s diff`, error));"
 ],
 "restoration": {
  "preimageHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "beforeRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "afterRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 3,
  "passed": 3,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 1,
  "timedOut": false,
  "count": 3,
  "passed": 0,
  "failed": 3,
  "fileVerdicts": [],
  "native": {
   "code": 1,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 3,
  "passed": 3,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "failures": [
  {
   "name": "given a diff too large and a whole list of 301 files, none listed, the check passes",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:390 assert.equal(ran.status, 0, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:856",
   "actual": "1",
   "expected": "0",
   "printed": [
    "refused: the read of pull request #12's diff failed: readDiff on board none failed: reading pull request #12's diff in williacj/rigger, gh: Sorry, the diff exceeded the maximum number of files (300) (HTTP 406)"
   ]
  },
  {
   "name": "given a diff too large and a whole list of exactly 3,000 files (S7), none listed, the check passes",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:390 assert.equal(ran.status, 0, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:856",
   "actual": "1",
   "expected": "0",
   "printed": [
    "refused: the read of pull request #12's diff failed: readDiff on board none failed: reading pull request #12's diff in williacj/rigger, gh: Sorry, the diff exceeded the maximum number of files (300) (HTTP 406)"
   ]
  },
  {
   "name": "given a diff too large and a whole list of a type change (S12), none listed, the check passes",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:390 assert.equal(ran.status, 0, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:856",
   "actual": "1",
   "expected": "0",
   "printed": [
    "refused: the read of pull request #12's diff failed: readDiff on board none failed: reading pull request #12's diff in williacj/rigger, gh: Sorry, the diff exceeded the maximum number of files (300) (HTTP 406)"
   ]
  }
 ]
}
```

### D2

```json
{
 "status": "killed",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S(4|6|8),",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (statuses.size !== before) refuse",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -395,7 +395,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  if (statuses.size !== before) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);",
  "+  if (false) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);"
 ],
 "restoration": {
  "preimageHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "beforeRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "afterRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 6,
  "passed": 6,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 1,
  "timedOut": false,
  "count": 6,
  "passed": 0,
  "failed": 6,
  "fileVerdicts": [],
  "native": {
   "code": 1,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 6,
  "passed": 6,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "failures": [
  {
   "name": "row S4, fewer names than the count, under 3,000, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S4, fewer names than the count, under 3,000, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S6, more names than the count, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S6, more names than the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S8, 3,000 entries and a count of 3,001, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S8, 3,000 entries and a count of 3,001, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  }
 ]
}
```

### D3

```json
{
 "status": "killed",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S13,",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (status !== 'removed' && commit !== head) refuse",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -388,7 +388,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-    if (status !== 'removed' && commit !== head) refuse(`gh answered ${filename} at ${commit ?? 'no commit'}, not at the head ${head}`);",
  "+    if (false) refuse(`gh answered ${filename} at ${commit ?? 'no commit'}, not at the head ${head}`);"
 ],
 "restoration": {
  "preimageHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "beforeRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "afterRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 10,
  "passed": 10,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 1,
  "timedOut": false,
  "count": 10,
  "passed": 0,
  "failed": 10,
  "fileVerdicts": [],
  "native": {
   "code": 1,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 10,
  "passed": 10,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "failures": [
  {
   "name": "row S13, a modified entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an added entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, a renamed entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has a contents_url with no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has no contents_url, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, a modified entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S13, an added entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S13, a renamed entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has a contents_url with no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has no contents_url, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1021",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  }
 ]
}
```

### R1

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^row S([3-689]|1[034]),",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "`pull request #${number}'s changed files`",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -267,7 +267,7 @@ async function rule({ env, reads, number }) {",
  "-      refused = failedRead(`pull request #${number}'s changed files`, failure);",
  "+      refused = failedRead(`the paged list of changed files of pull request #${number}`, failure);"
 ],
 "restoration": {
  "preimageHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "beforeRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "afterRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 52,
  "passed": 52,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 52,
  "passed": 52,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 52,
  "passed": 52,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "row S3, the first page fails, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S3, a later page fails, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S3, the first page fails, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S3, a later page fails, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S4, fewer names than the count, under 3,000, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S4, fewer names than the count, under 3,000, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S5, one name in two entries, with as many entries as the count, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S5, one name in two entries, with one more entry than the count, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S5, one name in two entries, with as many entries as the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S5, one name in two entries, with one more entry than the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S6, more names than the count, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S6, more names than the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S8, 3,000 entries and a count of 3,001, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S8, 3,000 entries and a count of 3,001, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an answer that is no list, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no status, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a renamed entry with no previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a copied entry with no previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an answer that is no list, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no status, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a renamed entry with no previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a copied entry with no previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is absent, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is no whole number, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is a text, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count could not be read before the first page, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count could not be read after the last page, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is absent after the last page, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is no whole number after the last page, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is absent, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is no whole number, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is a text, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count could not be read before the first page, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count could not be read after the last page, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is absent after the last page, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S10, the count is no whole number after the last page, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, a modified entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an added entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, a renamed entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has a contents_url with no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has no contents_url, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, a modified entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an added entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, a renamed entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has a contents_url with no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has no contents_url, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S14, the count differs between the reads, the names matching the first, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S14, the count differs between the reads, the names matching the second, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S14, the count differs between the reads, the names matching the first, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S14, the count differs between the reads, the names matching the second, no entry answered is a listed path, the owner's marker sound: the check is refused"
 ]
}
```

### R2

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^row S11,|^given the diff read fails,",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "`pull request #${number}'s diff`, error)",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -263,7 +263,7 @@ async function rule({ env, reads, number }) {",
  "-    if (error.code !== DIFF_TOO_LARGE) return answer(failedRead(`pull request #${number}'s diff`, error));",
  "+    if (error.code !== DIFF_TOO_LARGE) return answer(failedRead(`pull request #${number}'s diff`, new Error(`gh gave up: ${error.message}`)));"
 ],
 "restoration": {
  "preimageHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "beforeRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "afterRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 4,
  "passed": 4,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 4,
  "passed": 4,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 4,
  "passed": 4,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "given the diff read fails, the check fails the pull request on the head it read, naming the diff read",
  "row S11, an HTTP 406 whose errors hold another code: the check is refused naming the diff read, and asks for no list of files",
  "row S11, an HTTP 406 with no errors: the check is refused naming the diff read, and asks for no list of files",
  "row S11, an HTTP 502: the check is refused naming the diff read, and asks for no list of files"
 ]
}
```

### R3

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^given a diff too large and a head that moves",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "while its diff was read",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -279,7 +279,7 @@ async function rule({ env, reads, number }) {",
  "-    return { unread: `pull request #${number}'s head moved from ${pull.head} to ${again.head} while its diff was read, so nothing is posted for this event; the run for the new head rules on it` };",
  "+    return { unread: `pull request #${number}'s head moved from ${pull.head} to ${again.head} during the read of its changes, so nothing is posted for this event; the run for the new head rules on it` };"
 ],
 "restoration": {
  "preimageHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "beforeRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "afterRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 5,
  "passed": 5,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 5,
  "passed": 5,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 5,
  "passed": 5,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "given a diff too large and a head that moves after the first read of the pull request and before the diff, the check exits 2 and prints no head",
  "given a diff too large and a head that moves between the diff and the list, the check exits 2 and prints no head",
  "given a diff too large and a head that moves between two pages, the check exits 2 and prints no head",
  "given a diff too large and a head that moves between two pages, the read of the list then refused, the check exits 2 and prints no head",
  "given a diff too large and a head that moves after the last page and before the pull request is read again, the check exits 2 and prints no head"
 ]
}
```

### R4

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^the changed-files read answers every",
  "test/forge-read.test.mjs"
 ],
 "anchor": {
  "text": "(typeof previous === 'string' ? [filename, previous] : [filename])))];",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -396,7 +396,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  return [...new Set(entries.flatMap(({ filename, previous_filename: previous }) => (typeof previous === 'string' ? [filename, previous] : [filename])))];",
  "+  return [...new Set(entries.flatMap(({ filename, previous_filename: previous }) => (typeof previous === 'string' ? [filename, previous] : [filename])))].reverse();"
 ],
 "restoration": {
  "preimageHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "beforeRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "afterRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "the changed-files read answers every filename and previous_filename once"
 ]
}
```

### R5

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=own count differ, rejects naming both",
  "test/forge-read.test.mjs"
 ],
 "anchor": {
  "text": "refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`)",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -395,7 +395,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  if (statuses.size !== before) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);",
  "+  if (statuses.size !== before) refuse(`the forge counts ${before} files where its list names ${statuses.size}`);"
 ],
 "restoration": {
  "preimageHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "beforeRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "afterRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "the changed-files read, where the names it read and the pull request's own count differ, rejects naming both"
 ]
}
```

### R6

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^the diff read carries DIFF_TOO_LARGE",
  "test/forge-read.test.mjs"
 ],
 "anchor": {
  "text": "error?.code === 'too_large') ? DIFF_TOO_LARGE : undefined;",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -343,7 +343,7 @@ function tooLarge(said) {",
  "-  return printed?.status === '406' && Array.isArray(printed.errors) && printed.errors.some((error) => error?.code === 'too_large') ? DIFF_TOO_LARGE : undefined;",
  "+  return printed?.status === '406' && Array.isArray(printed.errors) && printed.errors.some((error) => error?.code === 'too_large') ? DIFF_TOO_LARGE : 'DIFF_REFUSED';"
 ],
 "restoration": {
  "preimageHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "beforeRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "afterRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "the diff read carries DIFF_TOO_LARGE only where the forge answers HTTP 406 with a too_large code"
 ]
}
```

### R7

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=changed files over REST",
  "test/gh-contract.test.mjs"
 ],
 "anchor": {
  "text": "/contents/${encodeURIComponent(entry.filename)}?ref=",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/test/fake-repository.mjs",
  "+++ b/test/fake-repository.mjs",
  "@@ -150,7 +150,7 @@ const REMOVED_AT = '0'.repeat(40);",
  "-  contents_url: `https://api.github.com/repos/${repo}/contents/${encodeURIComponent(entry.filename)}?ref=${entry.status === 'removed' ? REMOVED_AT : pull.sha}`,",
  "+  contents_url: `https://api.github.com/repos/${repo}/contents/file?ref=${entry.status === 'removed' ? REMOVED_AT : pull.sha}`,"
 ],
 "restoration": {
  "preimageHash": "32e6cceea0bfda95e9526e13f66891f9e1f7cfe8f906d5a60503eb2e96d5ac86",
  "beforeRunHash": "32e6cceea0bfda95e9526e13f66891f9e1f7cfe8f906d5a60503eb2e96d5ac86",
  "afterRunHash": "32e6cceea0bfda95e9526e13f66891f9e1f7cfe8f906d5a60503eb2e96d5ac86",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 1,
  "passed": 1,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "gh contract against the fake gh: a pull request's changed files over REST, its count of them, and the page past the last"
 ]
}
```

### R8

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=naming the entry touched|sound marker at its head$|counts under both names|is the one a served diff gives|the touches: line names it",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "${touched.length === 0 ? 'nothing listed' : touched.join(', ')}",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -286,7 +286,7 @@ async function rule({ env, reads, number }) {",
  "-  said.push(`touches: ${touched.length === 0 ? 'nothing listed' : touched.join(', ')}`);",
  "+  said.push(`touches: ${touched.length === 0 ? 'no entry' : `${touched.length} of the entries: ${touched.join(' , ')}`}`);"
 ],
 "restoration": {
  "preimageHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "beforeRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "afterRunHash": "495b128283945ac341a99aa94120d6c5420e3ff2b67c1a319efcf179ef219a3e",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 21,
  "passed": 21,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 21,
  "passed": 21,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 21,
  "passed": 21,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "given a diff too large and a list holding a listed file, the check fails a pull request with no owner marker, naming the entry touched",
  "given a diff too large and a list holding a file under a listed directory, the check fails a pull request with no owner marker, naming the entry touched",
  "given a diff too large and a list holding an authored document, the check fails a pull request with no owner marker, naming the entry touched",
  "given a diff too large and a list holding a listed file that changed type (S12), the check fails a pull request with no owner marker, naming the entry touched",
  "given a diff too large and a list touching a listed path, the check passes a pull request with the owner's sound marker at its head",
  "a rename from a listed path to one that is not counts under both names, naming the listed entry",
  "a rename to a listed path from one that is not counts under both names, naming the listed entry",
  "given a diff too large, the touches: line for a file added is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a file modified is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a file deleted is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a file changed in mode alone is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a binary file is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a path in other letter case is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a name that only starts like a listed one is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a path holding a space is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a path holding a non-ASCII character is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a path holding a quote is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a path holding a backslash is the one a served diff gives for the same change",
  "given a diff too large, the touches: line for a file at a listed directory's own path is the one a served diff gives for the same change",
  "given a list of four pages whose one listed path is the first entry, the touches: line names it",
  "given a list of four pages whose one listed path is the last entry of the last page, the touches: line names it"
 ]
}
```

### R9

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^given a diff too large and a list holding|counts under both names",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": ": 'no marker' };",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/workflow/gate.mjs",
  "+++ b/src/workflow/gate.mjs",
  "@@ -62,7 +62,7 @@ export function judgeRead(governing, markers, { role: judge, provider }, { head,",
  "-    return { reason: older ? `stale head: ${older.head}; current head: ${head}` : 'no marker' };",
  "+    return { reason: older ? `stale head: ${older.head}; current head: ${head}` : 'the owner has set no marker here' };"
 ],
 "restoration": {
  "preimageHash": "b119f892e402a1afb2b4bb7969dd2eecc15f7395beacdece4b8587b04981db09",
  "beforeRunHash": "b119f892e402a1afb2b4bb7969dd2eecc15f7395beacdece4b8587b04981db09",
  "afterRunHash": "b119f892e402a1afb2b4bb7969dd2eecc15f7395beacdece4b8587b04981db09",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 6,
  "passed": 6,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 6,
  "passed": 6,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 6,
  "passed": 6,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "given a diff too large and a list holding a listed file, the check fails a pull request with no owner marker, naming the entry touched",
  "given a diff too large and a list holding a file under a listed directory, the check fails a pull request with no owner marker, naming the entry touched",
  "given a diff too large and a list holding an authored document, the check fails a pull request with no owner marker, naming the entry touched",
  "given a diff too large and a list holding a listed file that changed type (S12), the check fails a pull request with no owner marker, naming the entry touched",
  "a rename from a listed path to one that is not counts under both names, naming the listed entry",
  "a rename to a listed path from one that is not counts under both names, naming the listed entry"
 ]
}
```

### R10

```json
{
 "status": "survived",
 "mutated": true,
 "head": "0ed588c98973937bf78f9ea64fec5be27ef4f2c6",
 "base": "8d9a0d547aa5b0e20b06625508527e06aaa4c41c",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^given a list of four pages",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "listed = []; page === 1 || listed.length === PAGE; page += 1) {\n    listed = JSON.parse(await restRead('readChangedPaths'",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -375,7 +375,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  for (let page = 1, listed = []; page === 1 || listed.length === PAGE; page += 1) {",
  "+  for (let page = 1, listed = []; page === 1 || listed.length > 0; page += 1) {"
 ],
 "restoration": {
  "preimageHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "beforeRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "afterRunHash": "99b8488912a61e54e4736511387c323b49033996759bed5c9ad3a5cc1930f4b6",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 2,
  "passed": 2,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "mutant": {
  "exit": 0,
  "timedOut": false,
  "count": 2,
  "passed": 2,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 2,
  "passed": 2,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "tests": [
  "given a list of four pages whose one listed path is the first entry, the touches: line names it",
  "given a list of four pages whose one listed path is the last entry of the last page, the touches: line names it"
 ]
}
```
