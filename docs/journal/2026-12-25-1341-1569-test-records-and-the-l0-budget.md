<!-- ABOUTME: Journal for card #1569, the round after the rulings at d707b2f3: each added test's defect and proof record, the receipts, and the L0 budget finding the card cannot answer. -->

# #1569: the added tests' records, and the L0 budget

## The L0 budget finding stands

Measured with `countProductionLines` from `scripts/package-budget.mjs` over `src/substrate/`, at each
ref, on 2026-12-25:

| Ref | L0 lines | Package lines |
|---|---|---|
| `6aec84cd`, this branch's merge base | 3,932 | 13,571 |
| `d707b2f3`, this branch before this round | 3,984 | 13,623 |
| `origin/main` at `1ae84cf1` | 3,981 | 13,626 |

L0's row in `ARCHITECTURE.md`, "Budgets", is 3,960. `main` is 21 lines past it without this card,
and this card adds 52. A judgment, on the premise that the two changes add up: the merged tree
would be 73 past the row. No change inside this card's "Lands in" can bring the merged tree within
it, and `ARCHITECTURE.md` is outside "Lands in". The budget change is the owner's.

`npm test` on this round's tree, run by hand with the loosened assertions: 8,698 tests, 8,696 pass,
0 fail, 0 cancelled, 2 todo.

## Assertions loosened

Writing the records showed assertions that a rewording or reordering would have turned red while
keeping all the card names:

- The refusals naming both counts now ask for both numbers, in any words and order.
- The refusals naming the count now ask for the word `count`.
- The moved-head tests ask for both commits, in any words.
- The forge-read test of every name compares the names sorted.

## Robustness receipts

Each is `npm run mutation:receipt` at head `df0f207d` against base `6aec84cd`. Every test file is the
same at the head as at `df0f207d`. Each reported status `survived`, its anchor found 1 of 1, the
same test count in the unmutated, mutant and restored runs, every exit 0, and the original back.
These are the receipts' verdict fields; their event streams and file read-backs are left out.

| Id | Source, and what the replacement changed | Name pattern | Tests | Fact the tests read that nothing fixes |
|---|---|---|---|---|
| R1 | check: ` (list of changed files)` appended to the refusal of a refused list read | `^row S([3-689]\|1[034]),` | 52 | the whole text of the `refused:` line |
| R2 | check: ` (the diff)` appended to the refusal of the diff read | `^row S11,\|^given the diff read fails,` | 4 | the whole text of the `refused:` line |
| R3 | check: `while its diff was read` → `during the read of its changes` | `^given a diff too large and a head that moves` | 5 | the wording of the moved-head message |
| R4 | `read.mjs`: `.reverse()` on the answered paths | `^the changed-files read answers every` | 1 | the order of the answered paths |
| R5 | `read.mjs`: the count-mismatch message reworded, both numbers kept | `own count differ, rejects naming both` | 1 | the wording of the rejection |
| R6 | `read.mjs`: the value of `DIFF_TOO_LARGE` → `'DIFF_OVER_THE_LIMIT'` | `^the diff read carries DIFF_TOO_LARGE` | 1 | the code's value |
| R7 | `test/fake-repository.mjs`: the file segment of `contents_url` → `file` | `changed files over REST` (in `test/gh-contract.test.mjs`) | 1 | the path inside `contents_url` |

Those are 65 of the 90 added tests. The other 25 are marked "none" below: each reads only exit
status, the `head:`, `passed` and `touches:` lines, the gate's `owner: no marker` reason from
`src/workflow/gate.mjs`, or which pages were asked for. The card or code the change does not touch
fixes each, so the test reads no unfixed fact.

The contract case also runs in `test/gh-contract-host.test.mjs` against GitHub. The answers it reads
there are outside the files the head holds, so no receipt is taken for that run.

## Diagnostic receipts

Same head and base. Each reported status `killed`, its anchor found 1 of 1, the unmutated and
restored runs exit 0, the mutant run exit 1 with the same test count, and the original back. Each
failing test reported the run's printed output as its assertion's message, under the heading
`# self-hosting on pull request #12`.

```
status killed; mutated true; head df0f207dbf76a0dc57271e0046fddd2b4750499d; base 6aec84cd51c3023602923bba6a69b2f17b8619ce
test test/self-hosting-check.test.mjs; --test-name-pattern=none listed, the check passes
anchor found 1 of 1; restoration status "", hashes equal true
unmutated exit 0, timedOut false, 3 tests; mutant exit 1, timedOut false, 3 tests; restored exit 0, timedOut false, 3 tests
-    if (error.code !== DIFF_TOO_LARGE) return answer(failedRead(`pull request #${number}'s diff`, error));
+    if (true) return answer(failedRead(`pull request #${number}'s diff`, error));
failed: given a diff too large and a whole list of 301 files, none listed, the check passes
failed: given a diff too large and a whole list of exactly 3,000 files (S7), none listed, the check passes
failed: given a diff too large and a whole list of a type change (S12), none listed, the check passes

status killed; mutated true; head df0f207dbf76a0dc57271e0046fddd2b4750499d; base 6aec84cd51c3023602923bba6a69b2f17b8619ce
test test/self-hosting-check.test.mjs; --test-name-pattern=row S(4|6|8),
anchor found 1 of 1; restoration status "", hashes equal true
unmutated exit 0, timedOut false, 6 tests; mutant exit 1, timedOut false, 6 tests; restored exit 0, timedOut false, 6 tests
-  if (statuses.size !== before) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);
+  if (false) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);
failed: row S4, fewer names than the count, under 3,000, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S4, fewer names than the count, under 3,000, no entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S6, more names than the count, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S6, more names than the count, no entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S8, 3,000 entries and a count of 3,001, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S8, 3,000 entries and a count of 3,001, no entry answered is a listed path, the owner's marker sound: the check is refused

status killed; mutated true; head df0f207dbf76a0dc57271e0046fddd2b4750499d; base 6aec84cd51c3023602923bba6a69b2f17b8619ce
test test/self-hosting-check.test.mjs; --test-name-pattern=row S13,
anchor found 1 of 1; restoration status "", hashes equal true
unmutated exit 0, timedOut false, 10 tests; mutant exit 1, timedOut false, 10 tests; restored exit 0, timedOut false, 10 tests
-    if (status !== 'removed' && commit !== head) refuse(`gh answered ${filename} at ${commit ?? 'no commit'}, not at the head ${head}`);
+    if (false) refuse(`gh answered ${filename} at ${commit ?? 'no commit'}, not at the head ${head}`);
failed: row S13, a modified entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, an added entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, a renamed entry names another commit, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, an entry has a contents_url with no ref, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, an entry has no contents_url, one entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, a modified entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, an added entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, a renamed entry names another commit, no entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, an entry has a contents_url with no ref, no entry answered is a listed path, the owner's marker sound: the check is refused
failed: row S13, an entry has no contents_url, no entry answered is a listed path, the owner's marker sound: the check is refused
```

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
| whole list of 301 files | a last page holding one entry is dropped | none |
| whole list of exactly 3,000 files (S7) | a list of exactly 3,000 is refused as possibly cut short | none |
| whole list of a type change (S12) | the twice-listed exception applies only to a listed path | none |
| holding a listed file, no owner marker | a large pull request touching a listed file passes without a marker | none |
| holding a file under a listed directory | listed directories are not matched against the list. Also caught by the rename-from test; item 2 | none |
| holding an authored document | the list is matched against the marker paths and not the documents | none |
| holding a listed file that changed type | a removed and an added entry of one listed name cancel out | none |
| owner's sound marker at its head | a large pull request with a sound marker is still refused | none |
| rename from a listed path | `previous_filename` is not counted | none |
| rename to a listed path | a rename is counted under its old name alone | none |
| one listed path is the first entry | only the last page's entries are ruled on | none |
| one listed path is the last entry of the last page | the last entry answered is left out | none |
| row S1, served diff | the list is read where the diff was served | none |

The twelve "`touches:` line … is the one a served diff gives" tests, by the change in the title:

| Change | Defect on the list side that it catches | Proof |
|---|---|---|
| added | added entries are skipped. Also caught by the binary test; item 5 | none |
| modified | modified entries are skipped. Also caught by the no-marker tests; item 5 | none |
| deleted | removed entries are skipped | none |
| mode alone | an entry of status `changed` is skipped | none |
| binary | the list and the diff treat a binary file differently. No defect of its own on the list side; item 5 | none |
| other letter case | listed names are matched case-sensitively on the list side alone | none |
| starts like a listed one | listed names are matched by prefix on the list side | none |
| space | a listed name is split or trimmed at a space | none |
| non-ASCII | a listed name is decoded a second time and mangled | none |
| quote | a listed name is unquoted as a diff's quoted name is | none |
| backslash | a backslash in a listed name is read as an escape or a separator | none |
| directory's own path | the list side matches a listed directory only with its slash | none |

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
