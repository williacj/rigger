ABOUTME: Card 2135: Rigger reads a line of another program's output whole when it holds U+2028
or U+2029. The repair, each row's test failing before it, and what shows each test discriminates.

# 2135: a line that holds a Unicode line or paragraph separator

- **Branch:** `rigger-2135`, from `7bc95130654d708e24988782de26e7be6fd88bfa`.
- **Work commit:** `0c2c76266e97f1218451db0b7ba976bba72d52b7`. Round two's is
  `ec7274d8c7475c6998b96469701b95434cbff71b`; see "Round two". Round three's is
  `e4ff0058b4acab313f979c4e4fd9d4f4c8e22f9b`; see "Round three", which replaces round two's rule for
  joined skills and roots.
- **Acceptance digest:** `d390af7717b95fd61162d33d1649af7d96e7c5fcd104e3861a6ec3514996cb29`.
- **Route:** kind `change`, built by hand by a Claude engineer. The coordinator routes the judges.

## The repair

In a JavaScript pattern, `.` and `\S` match neither character, and `^` and `$` under `m` match beside
both. Each repaired pattern now treats a line feed alone as the end of a line.

| Row | Where | Change |
|---|---|---|
| S1, S1b | `workingIn` | the value of an `n` line may hold both characters |
| S2, S3 | `rowsOf` | a command line may hold both characters |
| S4 | `fetchMainLine` | the branch is read up to the tab; both lines start and end at a line feed |
| S5 | `isWorktree` | the target is every character but a carriage return |
| S6, S7 | `SKILL_LINE` | a skill's description and its file may hold both characters |
| S8 | the table of roots | lines start and end at a line feed |
| S9 | `loadedJob`, both patterns | the same |
| S10 | `changedPaths` | a file's header starts after a line feed |

**Nothing is skipped.** The code that refuses a line in no known form is unchanged in `workingIn`,
`rowsOf`, `skillsIn`, `fetchMainLine` and `loadedJob`.

**S4, a second harm.** The pattern for the commit had the same fault. With an `origin` whose branch is
`ma\u2028fade`, repairing the branch's pattern alone reads `fade` as the commit. The tests hold both
names, and the fifth receipt below shows it.

**S5, a carriage return.** `.` also refuses a carriage return, and git drops one that ends this line.
With the `s` flag, a `.git` file with such an ending would give a path git did not follow, and the check
would answer "no linked worktree" where today it fails. The repair keeps that refusal, and a test holds it.

## Each row's test before the repair

`npm test -- test/never-stop-containment.test.mjs test/worktree-answers.test.mjs test/launchd.test.mjs
test/provider-codex.test.mjs test/judge-answer.test.mjs`, with the committed tests over the merge base's
`src/`: exit 1, 573 tests, 543 passed, 30 failed. The 30 are the 24 cases below and the six tests that
hold them. With the repair, the same command exits 0 with 573 passed.

The two characters are written as escapes here, and fixture paths and the probe's flags are cut.

### S1

```text
S1 U+2028 in the directory of a process outside the dispatch is no event and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + [
  +   [
  +     'directory.unread',
  +     {
  +       census: 'the census of working directories held a line it cannot read: "n/other/a\u2028b"',
  +       directory: '/dispatch'
  +     }
  +   ]
  + ]
  - []

S1 U+2029 in the directory of a process outside the dispatch is no event and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + [
  +   [
  +     'directory.unread',
  +     {
  +       census: 'the census of working directories held a line it cannot read: "n/other/a\u2029b"',
  +       directory: '/dispatch'
  +     }
  +   ]
  + ]
  - []
```

### S1b

```text
S1b U+2028 in a directory below the dispatch's own is killed and recorded whole, and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      [
  +     'directory.unread',
  +     undefined,
  +     undefined,
  +     undefined
  -     'survivor.killed',
  -     415,
  -     'tail',
  -     'tail -f log'
      ]
    ]

S1b U+2029 in a directory below the dispatch's own is killed and recorded whole, and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      [
  +     'directory.unread',
  +     undefined,
  +     undefined,
  +     undefined
  -     'survivor.killed',
  -     415,
  -     'tail',
  -     'tail -f log'
      ]
    ]
```

### S2

```text
S2 U+2028 in the command line of a process in the dispatch's directory is killed and recorded whole, and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      [
  +     'directory.unread',
  +     undefined,
  +     undefined,
  +     undefined
  -     'survivor.killed',
  -     415,
  -     'tail',
  -     'x a\u2028b'
      ]
    ]

S2 U+2029 in the command line of a process in the dispatch's directory is killed and recorded whole, and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      [
  +     'directory.unread',
  +     undefined,
  +     undefined,
  +     undefined
  -     'survivor.killed',
  -     415,
  -     'tail',
  -     'x a\u2029b'
      ]
    ]
```

### S3

```text
S3 U+2028 in the command line of a process in the dispatch's group is killed and recorded whole, and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      [
  +     'group.killed',
  +     undefined,
  +     undefined,
  +     undefined
  -     'survivor.killed',
  -     415,
  -     'tail',
  -     'x a\u2028b'
      ]
    ]

S3 U+2029 in the command line of a process in the dispatch's group is killed and recorded whole, and no sign
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      [
  +     'group.killed',
  +     undefined,
  +     undefined,
  +     undefined
  -     'survivor.killed',
  -     415,
  -     'tail',
  -     'x a\u2029b'
      ]
    ]
```

### S4

```text
S4 U+2028 before in
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the main line "ma\u2028in" must be read
  Actual message: "`git ls-remote --symref origin HEAD` named no branch for origin's HEAD, so there is no main line: "ref: refs/heads/ma\u2028in\tHEAD\nf76b38a1669a51f274869602b8a5f953088d6f44\tHEAD\n""

S4 U+2028 before fade
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the main line "ma\u2028fade" must be read
  Actual message: "`git ls-remote --symref origin HEAD` named no branch for origin's HEAD, so there is no main line: "ref: refs/heads/ma\u2028fade\tHEAD\nf76b38a1669a51f274869602b8a5f953088d6f44\tHEAD\n""

S4 U+2029 before in
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the main line "ma\u2029in" must be read
  Actual message: "`git ls-remote --symref origin HEAD` named no branch for origin's HEAD, so there is no main line: "ref: refs/heads/ma\u2029in\tHEAD\nf76b38a1669a51f274869602b8a5f953088d6f44\tHEAD\n""

S4 U+2029 before fade
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the main line "ma\u2029fade" must be read
  Actual message: "`git ls-remote --symref origin HEAD` named no branch for origin's HEAD, so there is no main line: "ref: refs/heads/ma\u2029fade\tHEAD\nf76b38a1669a51f274869602b8a5f953088d6f44\tHEAD\n""
```

### S5

```text
S5 U+2028
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the check must answer for "\u2028"
  Actual message: "`git -C <fixture>/left rev-parse …` exited 128: fatal: not a git repository: (null)"

S5 U+2029
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the check must answer for "\u2029"
  Actual message: "`git -C <fixture>/left rev-parse …` exited 128: fatal: not a git repository: (null)"
```

### S6

```text
S6 description U+2028
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the skill list must be read
  Actual message: "the skill probe `codex … debug prompt-input` answered nothing this adapter can read: its skill list holds the line "- m: a\u2028b (file: r0/m/SKILL.md)", which is in no shape this adapter reads"

S6 description U+2029
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the skill list must be read
  Actual message: "the skill probe `codex … debug prompt-input` answered nothing this adapter can read: its skill list holds the line "- m: a\u2029b (file: r0/m/SKILL.md)", which is in no shape this adapter reads"
```

### S7

```text
S7 path U+2028
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the skill list must be read
  Actual message: "the skill probe `codex … debug prompt-input` answered nothing this adapter can read: its skill list holds the line "- m: A skill. (file: r0/m\u2028m/SKILL.md)", which is in no shape this adapter reads"

S7 path U+2029
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the skill list must be read
  Actual message: "the skill probe `codex … debug prompt-input` answered nothing this adapter can read: its skill list holds the line "- m: A skill. (file: r0/m\u2029m/SKILL.md)", which is in no shape this adapter reads"
```

### S8

```text
S8 root U+2028
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the skill list must be read
  Actual message: "the skill probe `codex … debug prompt-input` answered nothing this adapter can read: it names the skill file r0/m/SKILL.md, under no root its table holds"

S8 root U+2029
  AssertionError [ERR_ASSERTION]: Got unwanted rejection: the skill list must be read
  Actual message: "the skill probe `codex … debug prompt-input` answered nothing this adapter can read: it names the skill file r0/m/SKILL.md, under no root its table holds"
```

### S9

```text
S9 U+2028
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected

  + '/a'
  - '/a\u2028b/rigger'
       ^

S9 U+2029
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected

  + '/a'
  - '/a\u2029b/rigger'
       ^
```

### S10

```text
S10 U+2028
  AssertionError [ERR_ASSERTION]: the text of a changed line names no path

  true !== false

S10 U+2029
  AssertionError [ERR_ASSERTION]: the text of a changed line names no path

  true !== false
```

## What each added test catches

| Test | The defect it catches |
|---|---|
| "a dispatch's end reads whole a working directory or a command line…" (S1, S1b, S2, S3) | a census or a process row that cannot be read because of either character |
| "a line in no form the listing prints leaves the dispatch's directory unread…" | a repair that skips a line it cannot read |
| "the main line is the whole branch origin's HEAD names, and its commit…" (S4) | a branch refused or cut, or the end of its name read as the commit |
| "a removal check answers that a directory is no linked worktree…" (S5) | a removal check that fails because of either character |
| "a removal check gives no answer where the line naming a .git directory ends in a carriage return" | a removal check that answers from a path git did not follow |
| "a skill outside the directory is disabled by its whole path…" (S6, S7, S8) | a Codex dispatch refused because of either character |
| "L0 reads whole a program whose path holds…" (S9) | a program's path cut at either character |
| "a changed line holding a diff header…" (S10) | text of a changed line taken as a changed path |

The second and the fifth guard the repair, and pass before it too.

A skill line in no shape the adapter reads still refuses the invocation. "given a probe whose skill list
holds a line in any other shape…" in `test/provider-codex.test.mjs` holds that, unchanged.

**No test here starts a process in a directory with such a name.** S1 to S3 use the shared fake host,
whose `lsof` and `ps` print each value as it holds it. The card records that both do so on macOS.
S4 and S5 run real git, in directories with plain names.

**Not measured:** whether `launchctl print` or Codex prints either character as itself.

## Mutation receipts, round one

Each is one `npm run mutation:receipt` run at the work commit. Each anchor was found once, each mutated
run reported as many tests as the unmutated one, and each restored file matched.

| Receipt | The mutation | Status | The cases that failed, each on its own assertion |
|---|---|---|---|
| 1 | `workingIn`'s old pattern | killed | S1, S1b, both characters |
| 2 | `rowsOf`'s old pattern | killed | S2, S3, both characters |
| 3 | `workingIn` skips a line it cannot read | killed | `x1` and both others: `directory.unread` missing |
| 4 | the branch's old pattern | killed | S4, all four |
| 5 | the commit's old pattern | killed | S4 `fade`, both: `fade` read as the commit |
| 6 | the `gitdir:` line's old pattern | killed | S5, both |
| 7 | the `gitdir:` line with `.` and the `s` flag | killed | the carriage return's: "Missing expected rejection." |
| 8 | `SKILL_LINE`'s old pattern | killed | S6, S7, both |
| 9 | the old pattern for the table of roots | killed | S8, both |
| 10 | the program's old pattern | killed | S9, both |
| 11 | the old split of a diff | killed | S10, both |

Each of these changes a fact the named tests read and no behaviour names, and each survived.

| Receipt | The fact changed | The tests it ran |
|---|---|---|
| 12 | the wording of the census's refusal | the two in `test/never-stop-containment.test.mjs` |
| 13 | the heading above the changed paths in the prompt | S10's |
| 14 | the order of the main line's two fields | S4's |
| 15 | the wording of a failed git command | the two of the removal check |
| 16 | the order of the job's two fields | S9's |
| 17 | the place of the skill toggles among Codex's arguments | S6 to S8's |

`npm run proof:diff` on the two files whose added tests claim a requirement:

| File | Case | Base | Head | Report |
|---|---|---|---|---|
| `test/never-stop-containment.test.mjs` | S1 U+2028 in the directory of a process outside the dispatch is no event and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | S1b U+2028 in a directory below the dispatch's own is killed and recorded whole, and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | S2 U+2028 in the command line of a process in the dispatch's directory is killed and recorded whole, and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | S3 U+2028 in the command line of a process in the dispatch's group is killed and recorded whole, and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | S1 U+2029 in the directory of a process outside the dispatch is no event and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | S1b U+2029 in a directory below the dispatch's own is killed and recorded whole, and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | S2 U+2029 in the command line of a process in the dispatch's directory is killed and recorded whole, and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | S3 U+2029 in the command line of a process in the dispatch's group is killed and recorded whole, and no sign | fail | pass | proves |
| `test/never-stop-containment.test.mjs` | a dispatch's end reads whole a working directory or a command line that holds a Unicode line or paragraph separator | no verdict | pass | no verdict at the base |
| `test/never-stop-containment.test.mjs` | "x1" | pass | pass | passes at the base: proves nothing new |
| `test/never-stop-containment.test.mjs` | "x\u2028n/dispatch" | pass | pass | passes at the base: proves nothing new |
| `test/never-stop-containment.test.mjs` | "x\u2029n/dispatch" | pass | pass | passes at the base: proves nothing new |
| `test/never-stop-containment.test.mjs` | a line in no form the listing prints leaves the dispatch's directory unread, whatever separator it holds | pass | pass | passes at the base: proves nothing new |
| `test/judge-answer.test.mjs` | S10 U+2028 | fail | pass | proves |
| `test/judge-answer.test.mjs` | S10 U+2029 | fail | pass | proves |
| `test/judge-answer.test.mjs` | a changed line holding a diff header after a Unicode line or paragraph separator adds no path to the fallback | no verdict | pass | no verdict at the base |

## Runs, round one

- **Commit hook,** at the work commit, 2026-12-27 02:26:27Z to 02:34:56Z: exit 0, 8,215 tests, 8,213
  passed, 0 failed, 2 to do.
- **Host tier,** at the work commit, `npm run test:host -- test/worktrees.test.mjs
  test/launchd-host.test.mjs test/directory-census.test.mjs test/provider-codex-host.test.mjs`: exit 0,
  111 tests, 107 passed, 4 skipped. The four load a real job and need `RIGGER_LIVE_LAUNCHD=1`.
- **Budget:** `npm run budget:package` prints 14,439 at the merge base and 14,439 at the work commit.
- **Merges:** `git merge-tree` of this work with the branches of #2065 (#2007) and #2114 (#2100) had no
  conflict.

## Round two

The reviewer judge found that `fcwd\u2028n/dispatch` was read as an `f` line and its end ignored: no
event, no sign, and the process left running. The base refused it. **The class:** a repaired pattern
that takes either character in a field no row needs it in, so two lines read as one.

### Every field a repaired pattern reads

"Either" means U+2028 or U+2029.

| Pattern | Field | Took either at the base | At `2a9c492a` | A row needs it | Now |
|---|---|---|---|---|---|
| `workingIn` | `n`, a name | no | yes | S1, S1b | yes |
| `workingIn` | `f`, a descriptor | no | **yes, and ignored** | no | refused |
| `workingIn` | `p`, `u` | no | refused by the digits check | no | refused |
| `rowsOf` | a command line | no | yes | S2, S3 | yes |
| `rowsOf` | every other column: `stat`, `xstat`, `lstart`, `ppid`, `pgid` | no | **yes** | no | refused |
| `SKILL_LINE` | the description | no | yes | S6 | yes, but for the end of another skill |
| `SKILL_LINE` | the file | no | yes | S7 | yes, but for the end of another skill |
| `SKILL_LINE` | the name | no | **yes** | no | refused |
| the table of roots | the path | no, it ended there | yes | S8 | yes, but for a backtick before either |
| `fetchMainLine` | the branch | no | yes | S4 | yes |
| `fetchMainLine` | the commit | no | no | no | refused |
| `isWorktree` | the target | no | yes | S5 | yes |
| `loadedJob` | the program | no, it was cut there | yes | S9 | yes |
| `loadedJob` | the exit timeout | no | no | no | refused |
| `changedPaths` | none: it splits, and reads no field | | | S10 | |

**Joined lines.** At `2a9c492a`, two skills that either joins were read as the second alone, and the
first stayed enabled. Two roots so joined gave the first a path made of both. The base refused the
skills and read both roots. Both are refused now: a skill list where `(file: …)` is followed by either
is in no known shape, and a root whose closing backtick is followed by either is no root.

**A carriage return.** The base refused one in `workingIn`, `rowsOf`, `SKILL_LINE`, the table of roots
and the branch, and `2a9c492a` took it. Each refuses it again. No row needs it.

**What cannot be told apart.** A name or a command line that holds either character may look like two
lines that one joins. Rows S1 to S3 need those read whole, so they are.

### The tests before this fix

`npm test -- test/never-stop-containment.test.mjs test/provider-codex.test.mjs`, with the new cases over
`2a9c492a`'s `src/`: exit 1, 385 tests, 375 passed, 10 failed. The seven that hold an assertion:

```text
"fcwd\u2028n/dispatch" and "fcwd\u2029n/dispatch"
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + []
  - [
  -   [
  -     'directory.unread',
  -     '/dispatch'

a census of a group fails on a state row… U+2028 and U+2029
  AssertionError [ERR_ASSERTION]: Missing expected exception.

given a probe whose skill list holds a line in any other shape…
  AssertionError [ERR_ASSERTION]: Missing expected rejection: two skills U+2028 joins

given a probe whose table of roots holds two roots… U+2028 and U+2029
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
```

The other three are the tests that hold those cases.

| Added test or case | The defect it catches |
|---|---|
| `fcwd` joined to a name, in "a line in no form the listing prints…" | a process left running because its name line was read as a descriptor's |
| "a census of a group fails on a state row that holds…" | a process lost because its state row was joined to another's |
| two joined skills and a name, in "given a probe whose skill list holds a line in any other shape…" | a skill left enabled because its line was joined to another's |
| "given a probe whose table of roots holds two roots…" | a skill disabled at a path made of two roots |

S6 to S8 now build their answer with `probeAnswer`, as the reviewer suggested.

`test/network-boundary.test.mjs` records where `runCommand` starts in its file, and the longer patterns
move that, so its recorded offset changes. `main` had changed the line beside it, so `main` is merged.

### Receipts, at `ec7274d8c7475c6998b96469701b95434cbff71b`

Each anchor was found once.

| The mutation | Status | What failed |
|---|---|---|
| `workingIn` takes either in every field | killed | both `fcwd` cases: `directory.unread` missing |
| `rowsOf` takes either in every column | killed | the census test, both: "Missing expected exception." |
| `SKILL_LINE` without its check for a joined skill | killed | "Missing expected rejection: two skills U+2028 joins" |
| `SKILL_LINE` without its check of the name | killed | "Missing expected rejection: a name that holds U+2028" |
| the table of roots without its check for a joined root | killed | both cases: "Missing expected rejection." |
| `workingIn`'s pattern at the merge base | killed | S1, S1b, both |
| `rowsOf`'s pattern at the merge base | killed | S2, S3, both |
| `SKILL_LINE`'s pattern at the merge base | killed | S6, S7, both |
| the wording of the unreadable row's refusal | survived | it ran the test of S1 to S3 |
| the first words of the unknown root's refusal | survived | it ran the test of joined roots |
| parentheses around one read in the census | survived | it ran the census test, which reads no fact it changes |

The skill test that gained cases is not a new test. The receipts of round one for S4, S5, S8, S9 and S10 stand
on code and tests this round leaves as they were, but for the carriage return and the joined root above.

### Runs

- **Merge of `main`** at `d7e0997cf1aa6710ea931a06270dc9075f258408`, 2026-12-27 05:16:21Z to 05:20:56Z.
- **Commit hook** of the fix, 2026-12-27 05:21:24Z to 05:25:11Z: exit 0, 8,327 tests, 8,325 passed,
  0 failed, 2 to do.
- **The seven affected deterministic files,** on the merged tree: exit 0, 660 passed.
- **Host tier,** at the fix, `npm run test:host -- test/worktrees.test.mjs test/directory-census.test.mjs
  test/provider-codex-host.test.mjs test/process-table.test.mjs test/host-contract.test.mjs`: exit 0,
  125 passed, 0 skipped.
- **Budget:** `npm run budget:package` prints 14,716 at the merge base and 14,716 at the fix.

## Round three

Both judges found that round two's check for joined entries looked for a bracket or a backtick before
the separator, and not for an entry after it. So it refused one skill whose path is `m(v1)\u2028m`, one
whose description holds `(file: README)\u2028then`, and one root that holds a backtick before a separator.

### The rule now, in `src/substrate/providers/codex.mjs`

"A separator" is U+2028 or U+2029. A line without one is read as at the merge base. One entry is read
whole wherever a separator stands in its description, its path or its root, but for these:

| Refused | The reason |
|---|---|
| a skill whose name, up to the first `: `, holds a separator | no row needs it, and the base refused it |
| a skill whose file does not end `/SKILL.md` | other text may follow the file |
| a skill with a file starting `/` or `rN/` before its last `(file: ` | the file may start at either |
| a skill with `(file: `, then `)`, one or more separators and `- <name>: `, then another `(file: ` | another skill begins there |
| a root with a backtick, one or more separators and ``- `rN` = ` `` | another root begins there |

A refused root is absent from the table, so a skill under it refuses the invocation.

### Each character beside a separator

The added table test puts U+2028 and U+2029 before and after each of these, in each place.

| Character | In a description | In a path | In a root |
|---|---|---|---|
| `(` | read | read | read |
| `)` | read | read | read |
| a backtick | read | read | read |
| `- ` | read | read | read |
| `: ` | read | read | read |
| `(file: ` | read | **refused**: the file may start at either | read |
| `.md)` | read | read | read |

It also holds the judges' cases, and these forms, `<S>` standing for the separator:

| Form | |
|---|---|
| `- a: A. (file: r0/a/SKILL.md)<S>- b: B. (file: r0/b/SKILL.md)`, and with absolute files | refused |
| the same with `(file: a.md)` first, with one separator and with two | refused |
| the same with `- b (file: r0/b/SKILL.md)` second | refused |
| `- a: A. (file: r0/a/SKILL.md)<S>(3 more skills not shown)` | refused |
| two roots, with one separator and with two | refused |
| `Takes (file: name)<S>- and a mode` in a description | read: no name follows the dash |

### Stated limits

- **Refused, though it may be one skill.** `- m: See (file: README)<S>- then: go on. (file: r0/m/SKILL.md)`
  can be read as two skills. `- m: See (file: /r/a/SKILL.md)<S>then go on. (file: r0/m/SKILL.md)` can be read
  with either file. Any line that holds a separator and names a file starting `/` or `rN/` before its last
  `(file: ` is refused in the same way.
- **Read as one, though it may be two.** `- a: d (file: r0/a/SKILL.md)<S>- b: e (r0/b/SKILL.md)` is read as one
  skill whose file is `r0/a/SKILL.md)<S>- b: e (r0/b/SKILL.md`. That is a legal path, and the second half is
  not in the form the list prints.

### The other readers

An independent attacker and I checked whether round two's checks in `rowsOf`, `workingIn`, `fetchMainLine` and
`isWorktree` refuse anything rows S1 to S5 want read. We found nothing, so those are unchanged.

### The attacker's last look, at `e4ff0058`

It ran the whole of `skillsIn` against a grammar of its own and found nothing outside the stated limits. Of
498,315 generated lines, no joined one was accepted and none was read with a wrong path. The 4,736 refused
though its grammar reads them one way all name a file starting `/` or `rN/` before the last `(file: `. All of 37,449
generated roots were as wanted. The slowest 16 KB line took about 20 ms, and the slowest of 64 KB about 220 ms.

### Before each fix

- **The judges' finding.** The table test over `8ce1536b`'s source: exit 1, 152 tests, 137 passed, 15 failed.
  Fourteen are one entry refused, each at "Expected values to be strictly deep-equal": a version in a path, a
  file named in a description, a dash after a bracket in a path, a dash after a backtick in a root, `)` before
  the separator in a path, a backtick before it in a root and `.md)` before it in a path, for both characters.
- **The attacker's four faults,** in a first version of this fix that was never pushed: exit 1, 161 tests,
  151 passed, 10 failed. It read text after a skill as part of its path, and two entries with two separators
  between them as one. It refused a dash that no name follows. It searched one 16 KB line for 6.5 s.

| Added test | The defect it catches |
|---|---|
| "a Unicode line or paragraph separator joins two entries only where a second one begins after it…" | one entry refused for a character beside the separator, or two read as one |
| "a long skill line that opens many files and many dashes after a separator is refused…" | a nested search that blocks the engine |

The second reads the real clock, since a blocked engine is what it claims. The refusal took 15 ms, and the
nested search 6.5 s, both on the same host. Its limit is 2 s.

### Receipts, at `e4ff0058b4acab313f979c4e4fd9d4f4c8e22f9b`

Each anchor was found once.

| The mutation | Status | What failed |
|---|---|---|
| no check that the file ends `/SKILL.md` | killed | text after a skill, both |
| one separator alone joins roots | killed | two roots, two separators, both |
| one separator alone joins skills | killed | two skills, two separators, both |
| any dash begins a skill | killed | the dash with no name after it, both |
| the nested search | killed | "the line was searched again and again" |
| round two's rule: any `)` before a separator | killed | the files named in a description, both |
| round two's rule: any backtick before one | killed | both backtick cases of a root, both |
| no check for an earlier file | killed | the second skill with no description, and the description that names a skill file, both |
| no check for a joined skill | killed | two skills with the first in no known root or two separators, and the description that reads as a skill, both |
| a name may hold a separator | killed | "Missing expected rejection: a name that holds U+2028" |
| the wording of the refused line, which both added tests read in part | survived | |

### Runs

- **Commit hook** of the fix, 2026-12-27 06:55:37Z to 06:59:29Z: exit 0, 7,393 tests, 7,391 passed, 0 failed,
  2 to do.
- **Host tier,** at the fix, `npm run test:host -- test/provider-codex-host.test.mjs`: exit 0, 3 passed, 0 failed, 0 skipped.
- **Budget:** `npm run budget:package` prints 14,716 at the merge base and 14,715 at the fix.
