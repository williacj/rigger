<!-- ABOUTME: Journal for card #1569, the rounds after the first rulings: what each round's findings changed, L0 against its raised budget, and each added test's defect, robustness record and receipts. -->

# #1569: the added tests' records, and the L0 budget

At `d707b2f3` both judges asked for L0 within its budget and a record for each added test. At
`2ebc73e4` they accepted both, and found four faults, below. Where this entry and
`2026-12-25-1125-1569-rule-from-the-changed-files.md` both give a receipt, this one is the later.

## What the rulings at `2ebc73e4` changed

Each finding was taken as a class. The search is over the whole head.

- **Fields the read trusts.** Every field of an entry was held against its row. The read accepted an
  empty status, and an empty old name on a rename or a copy. It now refuses both. It also refuses a
  status outside the seven GitHub documents, because `Renamed` would have dropped the old name.
- **The commit of an entry.** The head was looked for in the whole `contents_url`. It is now the one
  `ref` in the query: a fragment, another parameter's value and a second `ref` no longer pass.
- **Text the forge answers.** A name or a parse error holding a line break could put a line `passed`
  in a refusal's output, where the card allows none. The exit status was 1 all the same. The check
  now prints each refusal on one line.
- **Assertions that read diagnostic text.** `rg -n 'touchesOf|assertTouches' test` finds one helper
  that answered the whole output where the `touches:` line was missing. The check prints its listed
  paths there, so nine tests passed without the line. The helper now asserts the line. D4 is the
  architect's mutation, and it reds all nine. The other fallback, `(no reason)` in `assertRefused`,
  holds no word any pattern asks for.
- **Tests expecting the old decision.** `rg -n 'too large|declined:|maximum number of' test` finds one,
  in `test/workflow-files.test.mjs`. The other hits read `readDiff` itself, which still rejects.
- **States another guard refused.** With its own guard taken out, "no filename" was still refused, for
  its count, and so was "no list". Both were measured. By reading, the two failed pages would have
  been too. Each now has the count that would let it pass.
- **A pull request no longer covered.** The card says it decides first, and no test showed that for a
  too-large diff. Two do now: closed during the read of the list, with the list whole and refused.

Left as they are, with the reason:

- **A count of 0, read twice, and an empty list.** Row S2 as written rules on it: every page answered,
  and as many names as the count. A served empty diff passes too.
- **An entry neither renamed nor copied whose `previous_filename` is no text.** S9 asks for that
  field of a rename and a copy alone. Where it is a text, it is counted.
- **A `contents_url` whose path names another file.** S13 rules on its `ref` alone.

At `48da575d`, a mutant without the count's own check in `changedCount` still refused the five S10
states whose count is absent, no whole number or a text, because no such count equals a number of
names. That check gives the message, not the refusal.

## L0 is within its budget

#2072 raised L0's row in `ARCHITECTURE.md`, "Budgets", to 4,130 and the package's to 14,740. Measured
at `62c5a194`, which holds `main` at `0b838085`, with `check` from `scripts/package-budget.mjs`: L0
holds 4,043 production lines, and the package 13,834. No later commit here changes a file that counts.

## The real run at this code

The command of the earlier entry, against #2062 (open, 335 changed files), at `62c5a194`. The run's
own event lines are left out.

```
# self-hosting on pull request #2062

head: 69b5093e96af2861979699ff3c948fdbe059ee52
base: main
config: the default branch, main at 0b8380857d9322ec7ad8a164a2dcd48f3924b4c7
self-hosting paths: .github/workflows/, .github/workflows/self-hosting.yml, rigger.config.mjs
authored documents: README.md, docs/spec/requirements/, ARCHITECTURE.md, docs/spec/decisions/, docs/spec/decisions.md, docs/spec/requirements.md, docs/v0-build-plan.md, docs/spec/requirements-retired.md, docs/spec/decisions-retired.md, AGENTS.md
touches: nothing listed
passed
exit 0
```

## Robustness receipts

Each is `npm run mutation:receipt` at `62c5a194`, where every test file is the head's, and each
reported `survived`. The output is under "Receipt output".

| Id | What the replacement changed | Tests | Fact the tests read that nothing fixes |
|---|---|---|---|
| R1 | check: the refused list read is named in other words | 72 | the wording of the `refused:` line |
| R2 | check: words put before the diff read's own error | 1 | the text after "diff failed:" |
| R3 | check: the moved-head message reworded | 5 | the wording of that message |
| R4 | `read.mjs`: the answered paths reversed | 1 | the order of the answered paths |
| R5 | `read.mjs`: the count mismatch reworded, both numbers kept and swapped | 1 | the wording of the rejection |
| R6 | `read.mjs`: an ordinary refusal carries the code `DIFF_REFUSED` | 1 | the code of a failure that is not too large |
| R7 | `test/fake-repository.mjs`: the file segment of `contents_url` | 1 | the path inside `contents_url` |
| R8 | check: the `touches:` line written another way, its entries kept | 21 | the format of the `touches:` line |
| R9 | `src/workflow/gate.mjs`: the missing-marker reason reworded | 6 | the wording of that reason |
| R10 | `read.mjs`: pages are read until an empty one | 2 | whether a page past the last is asked for |
| R11 | check: the failed diff read reworded | 3 | the wording of the `refused:` line |
| R12 | check: as R1, for the workflow test | 1 | the wording of the posted description |
| R13 | `scripts/gate-check.mjs`: the reason a closed pull request is not ruled on reworded | 2 | the wording of that reason |

R1 to R8 and R11 to R13 cover 109 of the 113 added tests, each once. R9 and R10 run again some of those
R8 covers.

The other four read no unfixed fact. They are the three "none listed, the check passes" tests (301
files, 3,000 files and a type change), which read the exit status, the `head:` line, `passed` and
the absence of a refusal, and "row S1: given a served diff, the check asks for no list of files",
which reads the same but `passed`, and that no list was asked for. The card fixes each of those.

The contract case also runs in `test/gh-contract-host.test.mjs` against GitHub. The answers it reads
there are outside the files the head holds, so no receipt is taken for that run.

## Diagnostic receipts

Each ran at `62c5a194` and reported `killed`.

| Id | Taken out | What the failing tests saw |
|---|---|---|
| D1 | the read of the list: the diff is read alone | three whole lists refused for the diff read |
| D2 | the comparison of the two counts | S4, S6 and S8 passed |
| D3 | the comparison of each entry's commit with the head | every S13 state passed |
| D4 | the `touches:` line, for a list of over 300 paths | nine runs with no such line |
| D5 | the refusal of an entry with no filename | both filename states passed |
| D6 | the refusal of a status not documented | the three status states passed |
| D7 | the refusal of a rename or copy with no old name | the four states passed |
| D8 | the end of the query at the fragment | the fragment's head passed |
| D9 | the split of the query at `&` alone | another parameter's head passed |
| D10 | the refusal of two `ref`s | the last `ref` passed |
| D11 | the printing of a refusal on one line | a line `passed` in the output of a refused run |
| D12 | the refusal of a repeated name | S5 passed, or refused naming no file |
| D14 | the comparison of the count's two reads | S14 passed where the names match the first |
| D15 | the refusal of an answer that is no list | an answer that is no list passed as an empty one |
| D16 | the second look at coverage, for a too-large diff | a closed pull request ruled on |

D14's other state, the names matching the second count, is refused by D2's comparison as well.

## Verification on this host

At `62c5a194`, on macOS, with `RIGGER_LIVE_GH=1`, each file run by itself through
`npm run test:host --`, with no failure, skip or cancellation: `test/workflow-files.test.mjs` 93,
`test/config-pin-readers.test.mjs` 21, `test/forge-runners.test.mjs` 76, `test/forge-spawn.test.mjs`
22, `test/in-process-fixtures-host.test.mjs` 22 and `test/gh-contract-host.test.mjs` 65. The first two
are the host files that run the check itself. Other host files load `read.mjs` or the fake `gh`, and
none names the new read or a diff the forge declines; they were not run here, and nor was Linux.
The full `npm test` is the pre-push hook's and CI's.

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
nothing listed. All 72 are under R1. The last column names the diagnostic receipt that breaks the
guard the state is for, where one does.

| Row and state | Defect it catches | Killed by |
|---|---|---|
| S3, first page fails | a failed first page is taken as nothing changed |  |
| S3, later page fails | a failed later page ends the paging and the pages read are answered unchecked |  |
| S4 | only a list longer than the count is refused | D2 |
| S5, as many entries as the count | the repeated name is looked for only after the counts, so the refusal names no file | D12 |
| S5, one more entry than the count | a repeated name is not refused | D12 |
| S5, a line of the name saying `passed` | a name the forge answered puts a line `passed` in the output | D11, D12 |
| S6 | only a list shorter than the count is refused | D2 |
| S8 | a list of 3,000 is taken as whole whatever the count | D2 |
| S9, no list | an answer that is no list is read as an empty last page, unchecked | D15 |
| S9, no JSON, a line of it saying `passed` | the text of the parse error puts a line `passed` in the output | D11 |
| S9, no filename | an entry with no `filename` is skipped | D5 |
| S9, empty filename | an empty name is counted as a file | D5 |
| S9, no status | an entry with no `status` is taken as modified | D6 |
| S9, empty status | an empty status is taken as modified | D6 |
| S9, undocumented status | a status such as `Renamed` drops the old name it stands for | D6 |
| S9, renamed with no previous_filename | a rename's missing old name is let through | D7 |
| S9, renamed with an empty previous_filename | the old name is dropped and nothing says so | D7 |
| S9, copied with no previous_filename | a copy's missing old name is let through | D7 |
| S9, copied with an empty previous_filename | as above, for a copy | D7 |
| S10, absent | an absent count defaults to the number of names listed |  |
| S10, no whole number | the count is rounded |  |
| S10, a text | the count is coerced from text |  |
| S10, unreadable before the first page | a failed first count read is ignored |  |
| S10, unreadable after the last page | a failed second count read is ignored |  |
| S10, absent after the last page | an absent second count falls back to the first |  |
| S10, no whole number after the last page | the second count is rounded |  |
| S13, modified | the commit of a modified entry is not checked | D3 |
| S13, added | only modified entries are checked | D3 |
| S13, renamed | a renamed entry's commit is not checked | D3 |
| S13, no ref | a `contents_url` with no `ref` is let through | D3 |
| S13, fragment | the head in the URL's fragment stands in for the query's `ref` | D3, D8 |
| S13, another parameter | the head inside another parameter's value stands in for `ref` | D3, D9 |
| S13, two refs | the last of two `ref`s is taken | D3, D10 |
| S13, no contents_url | a missing `contents_url` is let through | D3 |
| S14, names matching the first | the names are compared with the first count alone | D14 |
| S14, names matching the second | the names are compared with the second count alone |  |

| Test (words of its title) | Defect it catches | Proof |
|---|---|---|
| row S11, errors hold another code | any 406 is read as too large | R11 |
| row S11, no errors | a 406 with an empty `errors` is read as too large | R11 |
| row S11, HTTP 502 | any failed diff read falls back to the list | R11 |
| given the diff read fails | a failed diff read is answered without naming that read. Also caught by row S11; it is the half of an existing test that D33 rule 3.3 keeps | R2 |
| head moves after the first read | the head is not read again once the diff is refused | R3 |
| head moves between the diff and the list | the head is read again before the list | R3 |
| head moves between two pages | the head is read again after the first page alone | R3 |
| head moves, the list then refused | a refused list is answered before the head is read again | R3 |
| head moves after the last page | the head is read again before the list is finished | R3 |
| closed while its list is read, the list whole | a pull request closed during the read is ruled on | R13, D16 |
| closed while its list is read, the list refused | a refused list is answered though the pull request is closed | R13, D16 |

### `test/workflow-files.test.mjs`

This host test existed at the merge base, and D33 rule 3.3 permits its edit: it expected a too-large
diff to be refused as a failed diff read, which this card ends. Its title changed with it. Its three
cases are the failed read, kept as it was; a too-large diff whose list is short of the count; and one
whose whole list touches a listed path with no marker.

| Test | Defect it catches | Proof |
|---|---|---|
| given the diff read fails, or the forge refuses the diff as too large | the workflow posts no failure, or none on the head read, or no reason, for a refusal made from the list | R12 |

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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
   "calledFrom": "test/self-hosting-check.test.mjs:860",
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
   "calledFrom": "test/self-hosting-check.test.mjs:860",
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
   "calledFrom": "test/self-hosting-check.test.mjs:860",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "@@ -405,7 +405,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  if (statuses.size !== before) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);",
  "+  if (false) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "@@ -398,7 +398,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-    if (status !== 'removed' && commit !== head) refuse(`gh answered ${filename} at ${commit ?? 'no one commit'}, not at the head ${head}`);",
  "+    if (false) refuse(`gh answered ${filename} at ${commit ?? 'no one commit'}, not at the head ${head}`);"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 16,
  "passed": 16,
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
  "count": 16,
  "passed": 0,
  "failed": 16,
  "fileVerdicts": [],
  "native": {
   "code": 1,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 16,
  "passed": 16,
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has the head in the fragment of its contents_url, whose query has no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has the head in another parameter of its contents_url, whose query has no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has a contents_url whose query names another commit and then the head, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has the head in the fragment of its contents_url, whose query has no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has the head in another parameter of its contents_url, whose query has no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has a contents_url whose query names another commit and then the head, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D4

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=naming the entry touched|sound marker at its head$|counts under both names|the touches: line names it",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "said.push(`touches: ",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -286,7 +286,7 @@ async function rule({ env, reads, number }) {",
  "-  said.push(`touches: ${touched.length === 0 ? 'nothing listed' : touched.join(', ')}`);",
  "+  if (!changed || changed.length <= 300) said.push(`touches: ${touched.length === 0 ? 'nothing listed' : touched.join(', ')}`);"
 ],
 "restoration": {
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 9,
  "passed": 9,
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
  "count": 9,
  "passed": 0,
  "failed": 9,
  "fileVerdicts": [],
  "native": {
   "code": 1,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 9,
  "passed": 9,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "failures": [
  {
   "name": "given a diff too large and a list holding a listed file, the check fails a pull request with no owner marker, naming the entry touched",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  },
  {
   "name": "given a diff too large and a list holding a file under a listed directory, the check fails a pull request with no owner marker, naming the entry touched",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  },
  {
   "name": "given a diff too large and a list holding an authored document, the check fails a pull request with no owner marker, naming the entry touched",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  },
  {
   "name": "given a diff too large and a list holding a listed file that changed type (S12), the check fails a pull request with no owner marker, naming the entry touched",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  },
  {
   "name": "given a diff too large and a list touching a listed path, the check passes a pull request with the owner's sound marker at its head",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "passed"
   ]
  },
  {
   "name": "a rename from a listed path to one that is not counts under both names, naming the listed entry",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  },
  {
   "name": "a rename to a listed path from one that is not counts under both names, naming the listed entry",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  },
  {
   "name": "given a list of four pages whose one listed path is the first entry, the touches: line names it",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  },
  {
   "name": "given a list of four pages whose one listed path is the last entry of the last page, the touches: line names it",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:843 assert.ok(line !== undefined, `no touches: line in\\n${ran.stdout}${ran.stderr}`);",
   "calledFrom": "test/self-hosting-check.test.mjs:848",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: owner: no marker"
   ]
  }
 ]
}
```

### D5

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S9, an entry with (no|an empty) filename",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (!isText(filename)) refuse",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -394,7 +394,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-    if (!isText(filename)) refuse('gh answered a changed file with no filename');",
  "+    if (false) refuse('gh answered a changed file with no filename');"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
  "exit": 1,
  "timedOut": false,
  "count": 4,
  "passed": 0,
  "failed": 4,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "row S9, an entry with no filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "2",
   "expected": "1",
   "printed": []
  },
  {
   "name": "row S9, an entry with an empty filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, an entry with no filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "2",
   "expected": "1",
   "printed": []
  },
  {
   "name": "row S9, an entry with an empty filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D6

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S9, an entry with (no|an empty|a) status",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (!FILE_STATUSES.includes(status)) refuse",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -395,7 +395,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-    if (!FILE_STATUSES.includes(status)) refuse(`gh answered ${filename} with the status ${JSON.stringify(status) ?? 'none'}, which GitHub does not document`);",
  "+    if (false) refuse(`gh answered ${filename} with the status ${JSON.stringify(status) ?? 'none'}, which GitHub does not document`);"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
   "name": "row S9, an entry with no status, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, an entry with an empty status, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, an entry with a status the forge does not document, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, an entry with no status, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S9, an entry with an empty status, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S9, an entry with a status the forge does not document, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D7

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S9, a (renamed|copied) entry",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "['renamed', 'copied'].includes(status) && !isText(previous)",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -396,7 +396,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-    if (['renamed', 'copied'].includes(status) && !isText(previous)) refuse(`gh answered ${filename} as ${status} with no previous_filename`);",
  "+    if (false) refuse(`gh answered ${filename} as ${status} with no previous_filename`);"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 8,
  "passed": 8,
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
  "count": 8,
  "passed": 0,
  "failed": 8,
  "fileVerdicts": [],
  "native": {
   "code": 1,
   "signal": null
  }
 },
 "restored": {
  "exit": 0,
  "timedOut": false,
  "count": 8,
  "passed": 8,
  "failed": 0,
  "fileVerdicts": [],
  "native": {
   "code": 0,
   "signal": null
  }
 },
 "failures": [
  {
   "name": "row S9, a renamed entry with no previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, a renamed entry with an empty previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, a copied entry with no previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, a copied entry with an empty previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S9, a renamed entry with no previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S9, a renamed entry with an empty previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S9, a copied entry with no previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S9, a copied entry with an empty previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D8

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S13, an entry has the head in the fragment",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "/^[^?#]*\\?([^#]*)/.exec(url)?.[1]",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -364,7 +364,7 @@ const FILE_STATUSES = ['added', 'removed', 'modified', 'renamed', 'copied', 'cha",
  "-  const query = isText(url) ? /^[^?#]*\\?([^#]*)/.exec(url)?.[1] ?? '' : '';",
  "+  const query = isText(url) ? /\\?(.*)/.exec(url)?.[1] ?? '' : '';"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
  "exit": 1,
  "timedOut": false,
  "count": 2,
  "passed": 0,
  "failed": 2,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "row S13, an entry has the head in the fragment of its contents_url, whose query has no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has the head in the fragment of its contents_url, whose query has no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D9

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S13, an entry has the head in another parameter",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "query.split('&').filter((parameter) => parameter.startsWith('ref='))",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -365,7 +365,7 @@ const FILE_STATUSES = ['added', 'removed', 'modified', 'renamed', 'copied', 'cha",
  "-  const refs = query.split('&').filter((parameter) => parameter.startsWith('ref='));",
  "+  const refs = query.split(/[&?]/).filter((parameter) => parameter.startsWith('ref='));"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
  "exit": 1,
  "timedOut": false,
  "count": 2,
  "passed": 0,
  "failed": 2,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "row S13, an entry has the head in another parameter of its contents_url, whose query has no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has the head in another parameter of its contents_url, whose query has no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D10

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S13, an entry has a contents_url whose query names another commit",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "return refs.length === 1 ? refs[0]",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -366,7 +366,7 @@ const FILE_STATUSES = ['added', 'removed', 'modified', 'renamed', 'copied', 'cha",
  "-  return refs.length === 1 ? refs[0].slice('ref='.length) : null;",
  "+  return refs.length > 0 ? refs.at(-1).slice('ref='.length) : null;"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
  "exit": 1,
  "timedOut": false,
  "count": 2,
  "passed": 0,
  "failed": 2,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "row S13, an entry has a contents_url whose query names another commit and then the head, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S13, an entry has a contents_url whose query names another commit and then the head, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D11

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=a line of it saying passed",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "reason.replace(/[\\r\\n]+/g, ' ')",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -343,7 +343,7 @@ async function main(argv, env) {",
  "-    for (const reason of answered.refusals) out(`refused: ${reason.replace(/[\\r\\n]+/g, ' ')}`);",
  "+    for (const reason of answered.refusals) out(`refused: ${reason}`);"
 ],
 "restoration": {
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
  "exit": 1,
  "timedOut": false,
  "count": 4,
  "passed": 0,
  "failed": 4,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "row S5, one name in two entries, a line of it saying passed, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:1040 assert.ok(!ran.lines.includes('passed'), ran.stdout);",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, gh listed docs/twice",
    "passed"
   ]
  },
  {
   "name": "row S5, one name in two entries, a line of it saying passed, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:1040 assert.ok(!ran.lines.includes('passed'), ran.stdout);",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, gh listed docs/twice",
    "passed"
   ]
  },
  {
   "name": "row S9, an answer that is no JSON, a line of it saying passed, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:1040 assert.ok(!ran.lines.includes('passed'), ran.stdout);",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, Unexpected token 'x', \"x",
    "passed"
   ]
  },
  {
   "name": "row S9, an answer that is no JSON, a line of it saying passed, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:1040 assert.ok(!ran.lines.includes('passed'), ran.stdout);",
   "actual": "false",
   "expected": "true",
   "printed": [
    "refused: the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, Unexpected token 'x', \"x",
    "passed"
   ]
  }
 ]
}
```

### D12

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S5,",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (listed.length > 1 && listed.toSorted().join() !== 'added,removed') refuse",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -402,7 +402,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-    if (listed.length > 1 && listed.toSorted().join() !== 'added,removed') refuse(`gh listed ${filename} more than once, as ${listed.join(' and ')}`);",
  "+    if (false) refuse(`gh listed ${filename} more than once, as ${listed.join(' and ')}`);"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
   "name": "row S5, one name in two entries, with as many entries as the count, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:378 assert.match(reasons(ran)[0] ?? '(no reason)', pattern, ran.stdout);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "\"the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, the list named 3 different files and the pull request's own count is 4\"",
   "expected": "/docs\\/twice\\.md/",
   "printed": [
    "refused: the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, the list named 3 different files and the pull request's own count is 4"
   ]
  },
  {
   "name": "row S5, one name in two entries, with one more entry than the count, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S5, one name in two entries, a line of it saying passed, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S5, one name in two entries, with as many entries as the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:378 assert.match(reasons(ran)[0] ?? '(no reason)', pattern, ran.stdout);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "\"the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, the list named 3 different files and the pull request's own count is 4\"",
   "expected": "/docs\\/twice\\.md/",
   "printed": [
    "refused: the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, the list named 3 different files and the pull request's own count is 4"
   ]
  },
  {
   "name": "row S5, one name in two entries, with one more entry than the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S5, one name in two entries, a line of it saying passed, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D14

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S14,",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (before !== after) refuse",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -404,7 +404,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  if (before !== after) refuse(`the pull request's count of changed files was ${before} before the first page and ${after} after the last, and the list named ${statuses.size} different files`);",
  "+  if (false) refuse(`the pull request's count of changed files was ${before} before the first page and ${after} after the last, and the list named ${statuses.size} different files`);"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
  "exit": 1,
  "timedOut": false,
  "count": 4,
  "passed": 2,
  "failed": 2,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "row S14, the count differs between the reads, the names matching the first, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: rigger.config.mjs",
    "passed"
   ]
  },
  {
   "name": "row S14, the count differs between the reads, the names matching the first, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D15

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=row S9, an answer that is no list",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (!Array.isArray(listed)) refuse('gh answered no list of changed files');",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -387,7 +387,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-    if (!Array.isArray(listed)) refuse('gh answered no list of changed files');",
  "+    if (!Array.isArray(listed)) listed = [];"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
  "exit": 1,
  "timedOut": false,
  "count": 2,
  "passed": 0,
  "failed": 2,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "row S9, an answer that is no list, one entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
   "actual": "0",
   "expected": "1",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "row S9, an answer that is no list, no entry answered is a listed path, the owner's marker sound: the check is refused",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:376 assert.equal(ran.status, 1, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1039",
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

### D16

```json
{
 "status": "killed",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=a pull request closed while its list is read",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "if (still.uncovered) return",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -277,7 +277,7 @@ async function rule({ env, reads, number }) {",
  "-  if (still.uncovered) return { unread: still.uncovered };",
  "+  if (still.uncovered && diff !== undefined) return { unread: still.uncovered };"
 ],
 "restoration": {
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
  "exit": 1,
  "timedOut": false,
  "count": 2,
  "passed": 0,
  "failed": 2,
  "fileVerdicts": [],
  "native": {
   "code": 1,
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
 "failures": [
  {
   "name": "given a diff too large and a pull request closed while its list is read, the read of the list whole, the check exits 2 and prints no head",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:383 assert.equal(ran.status, 2, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1087",
   "actual": "0",
   "expected": "2",
   "printed": [
    "touches: nothing listed",
    "passed"
   ]
  },
  {
   "name": "given a diff too large and a pull request closed while its list is read, the read of the list refused, the check exits 2 and prints no head",
   "kind": "assertion",
   "assertion": "test/self-hosting-check.test.mjs:383 assert.equal(ran.status, 2, ran.stdout + ran.stderr);",
   "calledFrom": "test/self-hosting-check.test.mjs:1087",
   "actual": "1",
   "expected": "2",
   "printed": [
    "refused: the read of pull request #12's changed files failed: readChangedPaths on board none failed: reading pull request #12's changed files in williacj/rigger, gh: Bad Gateway (HTTP 502)"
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "status": ""
 },
 "unmutated": {
  "exit": 0,
  "timedOut": false,
  "count": 72,
  "passed": 72,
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
  "count": 72,
  "passed": 72,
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
  "count": 72,
  "passed": 72,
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
  "row S5, one name in two entries, a line of it saying passed, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S5, one name in two entries, with as many entries as the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S5, one name in two entries, with one more entry than the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S5, one name in two entries, a line of it saying passed, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S6, more names than the count, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S6, more names than the count, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S8, 3,000 entries and a count of 3,001, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S8, 3,000 entries and a count of 3,001, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an answer that is no list, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an answer that is no JSON, a line of it saying passed, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with an empty filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no status, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with an empty status, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with a status the forge does not document, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a renamed entry with no previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a renamed entry with an empty previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a copied entry with no previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a copied entry with an empty previous_filename, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an answer that is no list, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an answer that is no JSON, a line of it saying passed, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with an empty filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with no status, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with an empty status, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, an entry with a status the forge does not document, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a renamed entry with no previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a renamed entry with an empty previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a copied entry with no previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S9, a copied entry with an empty previous_filename, no entry answered is a listed path, the owner's marker sound: the check is refused",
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
  "row S13, an entry has the head in the fragment of its contents_url, whose query has no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has the head in another parameter of its contents_url, whose query has no ref, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has a contents_url whose query names another commit and then the head, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has no contents_url, one entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, a modified entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an added entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, a renamed entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has a contents_url with no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has the head in the fragment of its contents_url, whose query has no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has the head in another parameter of its contents_url, whose query has no ref, no entry answered is a listed path, the owner's marker sound: the check is refused",
  "row S13, an entry has a contents_url whose query names another commit and then the head, no entry answered is a listed path, the owner's marker sound: the check is refused",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^given the diff read fails,",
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
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
  "given the diff read fails, the check fails the pull request on the head it read, naming the diff read"
 ]
}
```

### R3

```json
{
 "status": "survived",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "text": "(isText(previous) ? [filename, previous] : [filename])))];",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/src/substrate/forge/read.mjs",
  "+++ b/src/substrate/forge/read.mjs",
  "@@ -406,7 +406,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  return [...new Set(entries.flatMap(({ filename, previous_filename: previous }) => (isText(previous) ? [filename, previous] : [filename])))];",
  "+  return [...new Set(entries.flatMap(({ filename, previous_filename: previous }) => (isText(previous) ? [filename, previous] : [filename])))].reverse();"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "@@ -405,7 +405,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  if (statuses.size !== before) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);",
  "+  if (statuses.size !== before) refuse(`the forge counts ${before} files where its list names ${statuses.size}`);"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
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
  "@@ -385,7 +385,7 @@ async function changedPaths(board, via, number, head, addressed) {",
  "-  for (let page = 1, listed = []; page === 1 || listed.length === PAGE; page += 1) {",
  "+  for (let page = 1, listed = []; page === 1 || listed.length > 0; page += 1) {"
 ],
 "restoration": {
  "preimageHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "beforeRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
  "afterRunHash": "e797bdab22815744469980ed116f214a362a34174f1c3da219ac75a88c28fcc9",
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

### R11

```json
{
 "status": "survived",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^row S11,",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "failedRead(`pull request #${number}'s diff`, error)",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/.github/scripts/self-hosting-check.mjs",
  "+++ b/.github/scripts/self-hosting-check.mjs",
  "@@ -263,7 +263,7 @@ async function rule({ env, reads, number }) {",
  "-    if (error.code !== DIFF_TOO_LARGE) return answer(failedRead(`pull request #${number}'s diff`, error));",
  "+    if (error.code !== DIFF_TOO_LARGE) return answer(`the forge served no diff of pull request #${number}: ${error.message}`);"
 ],
 "restoration": {
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
 "tests": [
  "row S11, an HTTP 406 whose errors hold another code: the check is refused naming the diff read, and asks for no list of files",
  "row S11, an HTTP 406 with no errors: the check is refused naming the diff read, and asks for no list of files",
  "row S11, an HTTP 502: the check is refused naming the diff read, and asks for no list of files"
 ]
}
```

### R12

```json
{
 "status": "survived",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--host",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=^given the diff read fails, or the forge",
  "test/workflow-files.test.mjs"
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
  "preimageHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "beforeRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
  "afterRunHash": "0a371570403886f01d0d52249598cbbeae87e7967c09b259d2ed90d74c5caa43",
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
  "given the diff read fails, or the forge refuses the diff as too large and its list of changed files is not whole or touches a listed path, the workflow running the script posts failure on the head the script read, with a description naming the refusal"
 ]
}
```

### R13

```json
{
 "status": "survived",
 "mutated": true,
 "head": "62c5a1947a4ef28aebb5f216a163ba81c267c460",
 "base": "0b8380857d9322ec7ad8a164a2dcd48f3924b4c7",
 "dependencyChanges": [],
 "command": [
  "sh",
  "test/suite.sh",
  "--import=<root>/scripts/mutation-receipt.mjs",
  "--test-reporter=<root>/scripts/mutation-receipt.mjs",
  "--test-name-pattern=a pull request closed while its list is read",
  "test/self-hosting-check.test.mjs"
 ],
 "anchor": {
  "text": "`${named} is ${pull.state}, not open`",
  "expected": 1,
  "found": 1
 },
 "diff": [
  "--- a/scripts/gate-check.mjs",
  "+++ b/scripts/gate-check.mjs",
  "@@ -100,7 +100,7 @@ export async function defaultConfig(reads, repository) {",
  "-  if (pull.state !== 'open') return { uncovered: `${named} is ${pull.state}, not open` };",
  "+  if (pull.state !== 'open') return { uncovered: `${named}, now ${pull.state}, is ruled on no more` };"
 ],
 "restoration": {
  "preimageHash": "b957e1761747beba0252e830b82d002f927890ed101981a419431a24161ded3c",
  "beforeRunHash": "b957e1761747beba0252e830b82d002f927890ed101981a419431a24161ded3c",
  "afterRunHash": "b957e1761747beba0252e830b82d002f927890ed101981a419431a24161ded3c",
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
  "given a diff too large and a pull request closed while its list is read, the read of the list whole, the check exits 2 and prints no head",
  "given a diff too large and a pull request closed while its list is read, the read of the list refused, the check exits 2 and prints no head"
 ]
}
```
