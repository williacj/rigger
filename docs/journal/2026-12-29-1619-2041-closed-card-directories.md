ABOUTME: Maker's journal for card #2041: the look for closed cards' directories, its route, the
defect each added test catches, and the receipts behind it.

# #2041: closed cards' directories

## Branch and route

- Branch `rigger-2041`, the card's topic.
- Kind `change`, from the `type:change` label. No label moves the maker off its default.
- Maker: `engineer` on `claude`.
- Judges, from `kinds.change.judges` in `rigger.config.mjs`: `reviewer` and `architect`, each on
  `codex` because the maker is on `claude`.
- The change to `docs/spec/` and `ARCHITECTURE.md` also needs the owner's marker.

## Choices the card left to the maker

- The drain takes the claims' turn only where some card has a directory. Taking it always made a
  pull's answer wait behind a queued pull, which
  `test/pull-turns.test.mjs` caught as a hang. Where cards do have directories, a drain does wait
  for a queued pull before it looks.
- `test/finished-directory.test.mjs`'s rows "its issue closed, in Done" and "in Owner" now say
  removed. `R-WORK-85` changes what they asserted.
- `test/network-boundary.test.mjs` gains reviewed sites for each new protected line.

## Budget

Measured at `33c452f4`, which has `main` at `09007839` merged, with `check` from
`scripts/package-budget.mjs` summed by row.

| Row | `main` | Head | Figure |
|---|---|---|---|
| L0 | 4,205 | 4,213 | 4,220 |
| L1 | 1,904 | 1,960 | 1,960 |
| L2 | 2,366 | 2,366 | 2,370 |
| The gate | 43 | 43 | 50 |
| L3 | 3,078 | 3,081 | 3,090 |
| L5 | 529 | 529 | 530 |
| L6 | 0 | 0 | 0 |
| CLI and config | 3,170 | 3,188 | 3,190 |
| Package | 15,295 | 15,380 | 15,410 |

`main` reads L3 past the card's 3,060 by itself. Acceptance 11 allows a figure measured again after
a merge, so L3 rises to 3,090 and the rows of L2, L5 and L6 give 10 each, which keeps the package
total the card's paragraph states. `ARCHITECTURE.md` says so in a paragraph after the card's. Which
rows give is the maker's choice, for the owner to rule on with the marker.

## Added tests and what each catches

In `test/closed-card-directories.test.mjs` unless named.

| Test, by how its title opens | Defect it catches |
|---|---|
| "rigger run removes every directory" | No look at a drain, or one that reads only cards on the board |
| "a closed card carrying the escalation label" | The label keeps a closed card's directories, or an open card's are removed |
| "each row of R-WORK-85's table" | A keeping check missing, a removing row kept, or a kept directory unnamed or changed |
| "a workspace holding a commit the forge lacks" | The local branch, and so the commit, goes with the workspace |
| "a worktree a person made" | The replace rule removes a worktree the record does not show Rigger made |
| "directories an emptying left" | Missing tracked files read as work, or a registration left behind |
| "nothing of a closed card is removed while another card is at work" | The look runs while a claim is held |
| "a card in Review whose closed issue" | A removed directory is not made again for the next judge |
| `test/scratch-directory.test.mjs`, "a scratch directory kept for the escalation label" | A retention unnamed as its dispatch ends, or kept after the issue closes |
| `test/finished-directory.test.mjs`, "each directory of a card that stopped being worked" (retitled for `R-WORK-86`) | A closed card's directories in Done or Owner left standing |

Two rows of the table also have a top-level test: the pushed-commit test adds that the branch holds
the commit.

## Mutation receipts

Each from `npm run mutation:receipt` at `33c452f4`, base `09007839`. Each replacement rewords a
printed line, which no requirement or title fixes. Each anchor was found once, the source was
restored to its preimage hash, and the unmutated, mutant and restored runs ran the same count.

| Test file | Anchor, in `src/cli/once.mjs` | Replacement | Pattern | Tests run | Status |
|---|---|---|---|---|---|
| `test/closed-card-directories.test.mjs` | ` is kept: ${outsideText(reason)}` | ` stays, since ${outsideText(reason)}` | none | 35 | survived |
| `test/scratch-directory.test.mjs` | `in its scratch directory, and Rigger keeps it as ${row}` | `in scratch, kept as ${row}` | `kept for the escalation label is named` | 1 | survived |
| `test/finished-directory.test.mjs` | ` is kept: ${outsideText(reason)}` | ` stays, since ${outsideText(reason)}` | `each directory of a card that stopped being worked` | 22 | survived |

Of the facts changed, the table test and the person's-worktree test read the closed card's line,
and the scratch test reads the retention line. The other added tests in the closed-card file, and
the `finished-directory` one, assert directories, git state and lines this change does not add, so
they read no fact of this change that nothing fixes.

## `proof:diff`

At `33c452f4` against `09007839`.

- `test/closed-card-directories.test.mjs`: 31 prove. "the issue open" and "the issue's state not
  read" pass at the base, since the base keeps everything. The two parent tests have no verdict at
  the base and pass at the head.
- `test/scratch-directory.test.mjs`: the one added test proves; the other 32 are not this card's.
- `test/finished-directory.test.mjs`: at the base the rows "its issue closed, in Done" and "in
  Owner" fail, with their parent. All 117 pass at the head. The retitled parent has no verdict at
  the base, its title being new.

## Verification

- `npm run test:host` at `33c452f4`: 3,299 tests, 3,176 passed, 123 skipped, none failed.
- `npm test` after the merge: 11,614 tests, 11,611 passed, 1 skipped, none failed.
- An earlier `npm run test:host` failed 5. Two were real: rule 10's stand-in in
  `test/worktrees.test.mjs` did not name `closedCardsHandle`, and `test/package.test.mjs` read an
  uncommitted tree. Three `C615` directory-listing tests failed while other suite runs loaded the
  host, and passed alone and in the run above.
- The pre-commit hook refused one commit while the host suite ran beside it. `npm test` run again at
  the same tree passed. The failing test's name was not kept, so no flake was filed.

## Fault-class searches

The acceptance names no test fault class. "Round 2" below answers the ones the judges named.

## Left in the workspace

`tmp-register-2041.mjs`, a script this session wrote to edit the register, is untracked and in no
commit. The permission mode refused `rm`, `git clean` and `mv` on it. It and `.claude-tmp/`, where
the session also kept its raw receipt output, are why preflight's `clean` check fails.

## Round 2

Two judges ruled at `e40daba9`, `reviewer` and `architect`, both "needs revision". This round's
engineer worked by hand on `claude`, so the judges stay on `codex`. The code and tests below are at
`c1464eb2`. The sections above describe `33c452f4`; where they differ, this one holds.

### Each finding

The tests named for findings 1 to 4, and the rows under "Other instances found", failed when run
against the source of `e40daba9`, each because directories they keep were gone or unnamed.

| Finding | Failing test | Fix |
|---|---|---|
| 1. A refusal by the replace rule skipped the checks that keep the whole card | Rows "another worktree of the repository inside it", "another branch checked out" with an untracked file and with a changed tracked file, "no branch checked out, and an untracked file" | `keptWhole` no longer asks the replace rule. It asks whether git takes the workspace for a worktree, then for another repository and for work, on whatever branch is checked out. The removal asks the replace rule, as before, and keeps that path alone |
| 2. An unreadable event record kept nothing once the workspace was gone | Row "an event record that cannot be read, the workspace gone already" | The record is read whether or not a workspace is there |
| 3. A link passed a person's worktree off as Rigger's | Cases "a link at the path leads to it" and "a link above the path leads to it" of the person's-worktree test | The path an event holds is compared as recorded with the workspace's real path, never resolved through today's links. `workspace.made` now records the workspace's real path, as `workspace.removed` did |
| 4. A census naming a process with no place allowed the removal | Rows "a process listed with no directory", "with a reason in its directory's place", "with no user" and "a listing without this run's own process" | `directoriesInUse` refuses such a census. The parser and its other callers are unchanged |
| 5. The emptying test did not empty | "directories an emptying left" now runs `emptyDirectory` for the workspace and the judge, and shows `.git` alone in each of the three trees, each still registered, before the run | None: the code passed |
| 6. A removal before the drain passed the timing test | "nothing of a closed card is removed" now also looks as the drain's own event is written | None: the code passed |
| 7. The table test counted output lines | The count is gone. The test asserts a line for each kept path and none for a removed one | None |

Three rows added beside these passed at `e40daba9` and hold the other side of finding 1: another
branch or no branch with no change, and a plain lock, keep that path alone, and a locked workspace
holding a file keeps all.

### Other instances found

The search was a reading of every way `keptWhole` ends without a reason, and of what each check is
handed. It ends so at two places: with no workspace there, after the checks of processes and of the
record, and at the end, after all five.

- **A directory the look could not see.** A `scratch` that can be listed but not searched left the
  card's scratch directories out of the look, so no census asked after them, and the others were
  removed. Row "scratch directories that cannot be searched". The directory is now named, and the
  failed read keeps them all.
- **A process in the directory above a role's**, such as `judges/rigger-<n>`, which the removal
  deletes too, was not looked for. Row "a process working in the directory that holds a card's
  judges' directories".
- **A workspace git takes for no worktree** was kept alone, its files unread. Row "a workspace git no
  longer takes for a worktree" now keeps all.
- **A path in the record of process groups that cannot be resolved** was compared as spelled, so it
  could be taken as lying elsewhere. It now fails the check, as an emptying's does. No test covers it.

The test-fault searches of the two judges, run again at `c1464eb2`:

- `gitIn\(.*'ls-files'.*rmSync|directories an emptying left` under `test`: one hit, the test fixed.
- `nothing of a closed card|removed once the run drains|until the run drains`: one hit, the test fixed.

### What a census prints in ordinary use

Measured on 2026-12-29 on macOS 27.2.1 (26B131) with `lsof` 4.91, asked as `listing` asks it. Each
count is from a script that only read.

| Read | Result |
|---|---|
| 30 censuses in ordinary use, 406 processes each | every process with a user and an absolute path; exit 0, nothing on standard error |
| 86 censuses while six shells started short-lived commands | the same |
| a process that had exited and was not yet reaped | not listed |
| the user's processes `ps` lists and the census did not | two, `login` and the `ps` itself, each running as another effective user |

So refusing a census with an unplaced process keeps nothing in ordinary use on this host. It does not
find a process whose effective user is another's, since `lsof` lists none. No Linux host was measured.

### Budget

Measured at `c1464eb2` with `check` from `scripts/package-budget.mjs`, summed by row, and
`npm run budget:package`. No figure in `ARCHITECTURE.md` changes.

| Row | `e40daba9` | Head | Figure |
|---|---|---|---|
| L0 | 4,213 | 4,217 | 4,220 |
| L1 | 1,960 | 1,957 | 1,960 |
| L2 | 2,366 | 2,366 | 2,370 |
| The gate | 43 | 43 | 50 |
| L3 | 3,081 | 3,081 | 3,090 |
| L5 | 529 | 529 | 530 |
| L6 | 0 | 0 | 0 |
| CLI and config | 3,188 | 3,188 | 3,190 |
| Package | 15,380 | 15,381 | 15,410 |

### Added tests and what each catches

| Test, by how its title opens | Defect it catches |
|---|---|
| "a worktree Rigger made under a worktree root named through a link" | The make records a path no later look can match, so a closed card's workspace is never removed there |
| `test/directory-census.test.mjs`, "the real census of working directories names each process's directory whole" | The real `lsof` does not print what the look demands of it, so every look would keep everything |

`test/fake-host.mjs` answers a census with the asking process in it, as the real one does.

### Mutation receipts

Each from `npm run mutation:receipt`, base `09007839`, on `test/closed-card-directories.test.mjs`.
Each anchor was found once and restored, and the unmutated and restored runs passed.

| Finding | Mutation | Tests run | What failed, beside its parent |
|---|---|---|---|
| 1 | The refusal by the replace rule ends the checks again | 41 | The four rows of finding 1: the workspace alone stood |
| 1 | `workspaceContents` is asked on the card's branch, not the one checked out | 41 | The three rows with a file, for their reason; the two "no change" rows, where all four stood |
| 2 | The record is not read with no workspace there | 41 | "the workspace gone already": the judge's directory alone stood |
| 3 | The event's path is resolved now (`nearestReal`) | 5 | Both link cases |
| 3 | `workspace.made` records the path as spelled | 1 | The linked worktree root: all four stood |
| 4 | No listed process is taken as unplaced | 41 | The three rows of an unplaced process: none stood |
| 4 | This run's process may be left out | 41 | Its row: none stood |
| 5 | An emptied judge's directory is left behind, the reviewer's own mutation | 1 | "directories an emptying left" |
| 6 | The look runs in a judge's settle, the reviewer's own mutation | 1 | "nothing of a closed card is removed": none stood at the drain |
| 6 | The look runs before a claimed card is worked | 1 | The same test: none stood at the first session |
| other | The directory above a role's is left out of the look | 41 | Its row: none stood |
| other | A directory that cannot be listed is left out of the look | 41 | "scratch directories that cannot be searched": the scratch alone stood |
| host | `lsof` is not asked for the path (`-F pu`), run on `test/directory-census.test.mjs` | 1 | "the real census of working directories": the census refused |

All thirteen were killed. One more survived, as "A test a change adds" in the `tdd` skill asks: ` is
kept: ` reworded as ` stays, since ` in `src/cli/once.mjs`, over all 53 tests of the file. It changes
the line the table and person's-worktree tests read. The two tests this round adds read no fact that
nothing fixes.

### Verification

- `npm test` at `c1464eb2`: 11,632 tests, 11,629 passed, 1 skipped, 2 to do, none failed.
- `npm run test:host` at `bb0c09f6`: 3,300 tests, 3,177 passed, 123 skipped, none failed, at a
  one-minute load of 6.6 to 6.5. The commit after it changes two rows of a deterministic test alone.
- `npm test` on the closed-card, workspace, retry, once and kept-commits files with `TMPDIR` a
  symbolic link, since `workspace.made` now records a real path: 658 passed.
- `proof:diff` at `c1464eb2`: of `test/closed-card-directories.test.mjs`, 49 prove, the two rows that
  keep an unread or open issue's card pass at the base, and the two parents have no verdict there. The
  census test has none either, since the base exports no `directoriesInUse`.

## The merge of `main` at `ff84bb8d`

`ab21a7d6` merges `main`, which carries #2128 and #2194. One file conflicted: `ARCHITECTURE.md`, in
"Budgets".

### Budget after the merge

#2128 raised L3's row and the package total by 100, which covers what this card adds to L3. So the
rows this branch had moved to L3 go back, and the paragraph that explained them is gone. Against
`main` the table differs in the card's four rows alone, L0 and L1 each 10 more and L5 and the CLI and
config each 10 less. The total is unchanged. The two "Budget" tables above are of earlier trees.

Measured at `b40f4fd7`, as above:

| Row | Head | Figure |
|---|---|---|
| L0 | 4,217 | 4,220 |
| L1 | 1,957 | 1,960 |
| L2 | 2,366 | 2,380 |
| The gate | 43 | 50 |
| L3 | 3,127 | 3,160 |
| L5 | 529 | 540 |
| L6 | 0 | 10 |
| CLI and config | 3,188 | 3,190 |
| Package | 15,427 | 15,510 |

### #2128's settles and the look at a drain

The question was whether the look can remove a directory while a usage limit's close, or any other
work, is in progress.

- **The engine `run` and `once` start today.** `src/cli/once.mjs` hands `loop()` no claims dependency,
  so a card is worked in process and #2128's settles do not run. The in-process hold for a usage limit
  is made under the card's claim, and a drain needs no claim held. No fault.
- **Over the card workflow, a run this engine claimed.** #2128's settles and the notice after them are
  steps of `card-<n>`. The claim lasts until that run's result, so the close and the notice are over
  before a drain. No fault.
- **Over the card workflow, an open run no pull took up.** This was a fault. A pull takes up an open run
  only for a card the board still offers, and only where admission is open. After a restart with
  admission closed, which a usage limit now causes, or with the card off the board, the engine held no
  claim, drained and looked, with the run still open. The process checks need not see such a run between
  two dispatches. #2128 did not make the gap, but closes admission more often.

The fix is in `removeClosed`. Before it reads an issue it asks the claims dependency whether
`card-<n>` is open for each card with a directory. Where one is open, or cannot be read, it removes
nothing at that drain. No shipped verb reaches this path yet. It does not ask after a card with no
directory, so an open run that has made none is not seen.

`test/claims.test.mjs`, "a drain removes no closed card's directories while a card-<n> run no claim
holds is open", catches a look that removes directories under such a run. Before the fix, its three
rows with a run open or unread failed, since L1 was asked to remove both cards, and its row with none
open passed.

Two mutation receipts, `npm run mutation:receipt` at `b40f4fd7`, base `ff84bb8d`, on that test. Each
anchor was found once and restored, and the unmutated and restored runs passed. Both were killed.

| Mutation | What failed, beside the parent |
|---|---|
| The claims dependency is never asked | The three rows with a run open or unread |
| A failed read counts as no open run | "cannot be read" alone |

`proof:diff` at `b40f4fd7` against `ff84bb8d`: the row with no run open proves. The other three pass
at that base, which removes nothing at any drain, and the parent has no verdict there. The run before
the fix, above, is what shows those three failing.

### What the census figures cover

The `lsof` figures under "What a census prints in ordinary use" are of macOS only. Linux is not
measured. `D39` rule 4 keeps macOS the only host Rigger supports, so Linux is not a supported host.

### Verification after the merge

- `npm test` at `b40f4fd7`: 11,683 tests, 11,680 passed, 1 skipped, 2 to do, none failed.
- `npm run test:host` at `b40f4fd7`, on the twelve host files the card or the merge affects: 802
  tests, all passed. They are `test/directory-census.test.mjs`, `test/card-workflow-host.test.mjs`,
  `test/dispatch-activities-host.test.mjs`, `test/activities-host.test.mjs`, `test/worktrees.test.mjs`,
  `test/once-host.test.mjs`, `test/loop-host.test.mjs`, `test/loop-pull-host.test.mjs`,
  `test/loop-world-host.test.mjs`, `test/run.test.mjs`, `test/never-stop.test.mjs` and
  `test/escalation-loop-host.test.mjs`. The whole host tier was not run again after the merge.

## Round 3

Two judges ruled at `b2ccbace`, `reviewer` and `architect`, both "needs revision". An independent
attacker then found F1. The engineer worked by hand on `claude`, so the judges stay on `codex`. The
code, texts and tests are at `d11b838e`, which has `main` at `4e9be310` merged (`535d7cc0`, no
conflict). Where an earlier section differs, this one holds.

### Each finding

| Finding | Failing test | Fix |
|---|---|---|
| Reviewer B: the census left out Rigger's own process | Row "this run's own process working in a scratch directory", and `test/directory-census.test.mjs`, which now works in one of its directories | `directoriesInUse` has `workingIn` spare no process. The other caller, which ends processes, still spares this one |
| Reviewer C: a refused event of an issue read went unsaid | Row "the issue's state read, and the sink refused the read's event" | `removeClosed` adds the refusal to the pull's failures, as the drain trigger's own refusal is. The directories stay, unnamed |
| Reviewer A, architect 1: a person's worktree made after a removal Rigger could not record | Case "it was made after Rigger removed its own workspace and could not record that" | `keptWhole` keeps a workspace whose `.git` file is younger than the recorded make, and names why |
| Architect 2: an older make recorded through a link | Case "an older Rigger recorded its make through a link that is a directory now" | The same condition |
| The gap the card had accepted | Case "it was made after a person removed Rigger's own workspace by hand" | The same condition |
| F1: an emptying that stopped partway took a `.gitignore` before the files it covers, so they read as a person's | "a closed card's workspace whose emptying stopped partway", eight cases | In each directory an emptying takes a `.gitignore` last, and leaves it where anything beside or below it stayed |

Each test failed on the code before its fix, for the reason its finding gives.

### The other calls of the look

Searched by reading every call `removeClosed` and L1's `removeClosedCard` make, for a refused event or
a failed read whose report is dropped.

- **Asking whether `card-<n>` is open.** One found. A failed answer stopped the look and nothing said
  so. It now joins the pull's failures. The row "whether card 1's run is open cannot be read" in
  `test/claims.test.mjs` failed first.
- **The issue read that fails with no event refused.** It stays unsaid: `R-WORK-85` has it "kept, and
  not named".
- **The listing of cards.** The verb prints a failure.
- **L1's checks and removal.** A refused event or a failed read is the reason printed for each path, or
  the card's `unrecorded` line. No git call in them swallows a refusal.

### The time of a workspace's `.git` file

Checked before taking the condition:

- `makeWorkspace` is the one path that makes a workspace. It always adds the worktree new, and records
  `workspace.made` after `git worktree add` has ended. Nothing reuses one.
- Nothing Rigger does later writes that file. An emptying passes over it, and `git worktree unlock` and
  `prune` write only in the repository. Rigger runs no `git worktree repair` or `move`.
- With no `.git` there, the condition passes and the next check keeps all, as "not a worktree".
- A time that does not parse is not "no younger", so it keeps all. `readEvents` already refuses such an
  event, which keeps all as an unreadable record. Both have a test. The one of `readEvents` passed
  before the change. The other's first failing run was a fault of its fixture, so its receipt below is
  what shows it discriminates.

`test/standing-directories.mjs` gave its events a clock two months behind the files L1 made. They now
carry the host's own time. So each row that says "removed" is a real make by L1, compared with the time
of a real `.git` file, and no file's time is set by hand.

### What the F1 fix does not reach

A workspace an emptying of an earlier version left without its `.gitignore`, or one `git worktree
remove` was stopped in after deleting it, still reads as holding a person's files. It is kept and named.

### Changed assertion

`test/emptying.test.mjs`, "a workspace the file system refuses a delete in" and its judge's twin, listed
exactly what stays. They now list the `.gitignore` too (`D33` rule 3.3). Every other fact they check
stands.

### Budget

Measured at `d11b838e`, as above. No figure in `ARCHITECTURE.md` changes.

| Row | Head | Figure |
|---|---|---|
| L0 | 4,217 | 4,220 |
| L1 | 1,959 | 1,960 |
| L2 | 2,366 | 2,380 |
| The gate | 43 | 50 |
| L3 | 3,132 | 3,160 |
| L5 | 529 | 540 |
| L6 | 0 | 10 |
| CLI and config | 3,188 | 3,190 |
| Package | 15,434 | 15,510 |

### Mutation receipts in round 3

Each from `npm run mutation:receipt` at `d11b838e`, base `4e9be310`. Each anchor was found once and
restored, and the unmutated and restored runs passed. All nine were killed.

| Mutation | What failed, beside its parent |
|---|---|
| The look's census spares this process again | "this run's own process working in a scratch directory" |
| A refused event of an issue read is not reported | "the issue's state read, and the sink refused the read's event" |
| A failed ask after `card-<n>` is not reported | "whether card 1's run is open cannot be read" |
| An emptying takes each directory's names as listed | All eight cases of "whose emptying stopped partway" |
| A `.gitignore` goes though something beside or below it stayed | The four cases where a file would not delete |
| No `.git` file counts as younger, over the person's-worktree test | The three new cases |
| The same, over the table test | "a workspace whose own .git file is younger" |
| The comparison turned round, so an unreadable time passes | "a make whose recorded time L1 cannot read" |
| Every `.git` file counts as younger | "rigger run removes every directory of a card whose issue was closed" |

### `proof:diff` in round 3

Against `4e9be310`:

- `test/closed-card-directories.test.mjs` at `b387a3d7`: 64 prove. The two rows that keep an unread or
  open issue's card pass at the base. Three parents have no verdict there, and nor does "a make whose
  recorded time L1 cannot read", since the base exports no `closedCardsHandle`.
- `test/claims.test.mjs` at `d11b838e`: "no run is open" and "cannot be read" prove. The other two rows
  pass at the base, which removes nothing at a drain.
- `test/emptying.test.mjs` at `d11b838e`: the four subtests of the changed assertion prove.

### Verification in round 3

All under the suite slot. `b387a3d7`, after `d11b838e`, moves one import in a test alone.

- `npm test` at `d11b838e`: 11,706 tests, 11,703 passed, 1 skipped, 2 to do, none failed.
- `npm run test:host` at `d11b838e`, on 17 files: 941 tests, all passed. They are the twelve above and
  `test/escalation-directory-host.test.mjs`, `test/escalation-once-host.test.mjs`,
  `test/judge-dispatch-host.test.mjs`, `test/process-adapter.test.mjs` and `test/process-table.test.mjs`.
  The whole host tier was not run.

### A refused event ends the look

`R-RECORD-9` has Rigger start no further work until it can record an event again. The look went on to
the next card after a refusal, and removing that card's directories is further work. `340a8e6a` ends
the look at the first refused event: in an issue's read, in the git calls of L1's checks, or in a
removal. No later card is read or removed at that drain, the refusal is reported as before, and the
next drain looks again. L1 now answers a refusal in its checks as `unrecorded`, as it does one in a
removal.

What the drain does next follows what `loop.mjs` already did: where the sink refuses the drain's own
trigger event, neither the look nor L5's push starts (`test/drain-push.test.mjs`, D14). So a look that
met a refusal starts no push either. The run itself is not ended, and its later pulls go on.

| Test | Defect it catches |
|---|---|
| "once the sink refuses an event the look ends", three cases: the issue's read, L1's checks, a removal | The second of two closed cards is read or removed after the first one's refusal, the refusal goes unsaid, or the next drain does not look again |
| `test/drain-push.test.mjs`, "a refused event ends the look at a drain", with a control where nothing is refused | The drain pushes after a refusal in its look |

All five refusal cases failed first, since the second card's directories went. Five mutation receipts at
`340a8e6a`, base `4e9be310`, all killed, each anchor found once and restored:

| Mutation | What failed, beside its parent |
|---|---|
| The look goes on after a refused issue read | "its issue's read" |
| The look goes on after a removal answers `unrecorded` | "its removal", "the checks of what its workspace holds" |
| L1 answers a refusal in its checks as a reason alone | "the checks of what its workspace holds" |
| The verb hands L3 no `unrecorded` | "its removal", "the checks of what its workspace holds" |
| The push goes ahead after a refusal | Both refusal cases of the drain-push test |

`proof:diff` at `340a8e6a` against `4e9be310`: the three cases of the first test prove, and so do the
three of the second. Their parents have no verdict at the base.

Measured at `340a8e6a`: L3 3,133 of 3,160, CLI and config 3,189 of 3,190, L1 1,959 of 1,960, package
15,436 of 15,510. The other rows are as in the table of this round.

- `npm test` at `340a8e6a`: 11,714 tests, 11,711 passed, 1 skipped, 2 to do, none failed.
- `npm run test:host` at `340a8e6a`, on the same 17 files: 941 tests, all passed.

## The merge of `main` at `390ecac5`, and five known gaps

`701d4d96` merges `main`, which carries #2186 (#2130's change to the scratch removal). `ARCHITECTURE.md`
and the matrix conflicted; `src/execution/workspace.mjs` merged as text and was then read as code.
`7fe8c3d2` adds the settled text below.

### The five known gaps

The third round's judges, on `367bf620`, found five faults. The owner accepted all five as known gaps
(PV-U140, 1542#8220220882). No code was written for them. `ARCHITECTURE.md`, "A closed card's
directories", lists them under "Known gaps", and `R-WORK-85` points there:

1. A worktree git cannot reach at that moment: the prune forgets its registration and what was staged.
2. A link at a closed card's path to another card's workspace, switched to the closed card's branch.
3. A person's lock with the reason `initializing`.
4. A tracked file gone, with a directory of only ignored files in its place.
5. A parent directory L1 cannot list.

### What #2186 changes for a closed card

`removeClosedCard` runs `removeCardDirectories`, whose scratch deletion #2186 rewrote. Read in the
merged code, and no fault of the merge was found:

- **Every path left is still named.** A deletion that leaves anything fails with each path and why, and
  the scratch directory is named with that. It now goes on past a path that will not go, where the
  synchronous delete stopped at the first.
- **A directory another removal in the process has marked** is passed over and not named itself. The
  card's directory under `scratch` is then not empty, so that one is named. The look runs with no claim
  held and no `card-<n>` workflow open, so no such removal is expected then.
- **A refused event** is still answered as `unrecorded`. The new walk and deletion emit no event, and
  turn only file-system failures into reasons.
- **The checks before a scratch deletion** now run by asynchronous calls. Before, the search for a
  checkout and the deletion after it were one synchronous run. The mark keeps this process's other
  removals and makes off the directory between them. It does not stop another process, so a checkout
  one makes there in that time would go. The checks of the whole card already had such a gap before
  its removal, since git calls run between them.
- `emptied` and `keptWhole` use nothing #2186 changed.

### Budget after this merge

`npm run budget:package` at `7fe8c3d2`, summed by row:

| Row | Measured | Budget |
|---|---|---|
| L0 | 4,217 | 4,220 |
| L1 | 2,118 | 2,120 |
| L2 | 2,366 | 2,380 |
| The gate | 43 | 50 |
| L3 | 3,149 | 3,160 |
| L5 | 529 | 530 |
| L6 | 0 | 10 |
| CLI and config | 3,189 | 3,190 |
| Package | 15,611 | 15,660 |

### Verification after this merge

The merge and the text changed no code or test of this card, so the receipts above were not run again.

- `npm test` at `7fe8c3d2`: 11,720 tests, 11,717 passed, 1 skipped, 2 to do, none failed.
- `npm run test:host` at `7fe8c3d2`: 1,084 tests, all passed. The files are the 17 of round 3, #2186's
  `test/dispatch-activities-host.test.mjs` among them, and `test/judge-leftovers.test.mjs`,
  `test/dispatch.test.mjs`, `test/maker-dispatch.test.mjs`, `test/restart-concurrency.test.mjs` and
  `test/coordinator-suite-slot.test.mjs`. The whole host tier was not run.
