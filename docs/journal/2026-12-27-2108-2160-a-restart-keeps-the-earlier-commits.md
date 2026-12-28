ABOUTME: Card 2160: a card restarted over an earlier branch keeps its commits beneath the new work and
pushes normally. What the restart does in each clone tried, the tests, their receipts and the runs.

# 2160: a restart no longer needs a forced push

- **Branch:** `rigger-2160`, from `3699862b`.
- **Work commits:** `1b4ca089acc9b1c454be3af84074750d5a8fdaa4`, the change. `3add5904a9eb8cab8ffd6db7cb32de97eb0e5cd8`
  merges `main` at `b64a8291`, which holds #2131 and #2117. Only the generated matrix conflicted, and it was
  generated again. `91c61a09cb7a275f7c227a7c29583115bd1e3fc4` adds the test of a restart with a kept set.
  `415f50fd46983ae86bf0f912fe45c680e1622255` changes how that test calls `git log`, and nothing else.
- **Route:** kind `change`, by hand, maker `engineer` on `claude`; judges `reviewer` and `architect`,
  both on `codex`. The card's one label, `type:change`, moves neither.
- **Owner marker:** needed, for `docs/spec/`.

## What changed

- **The instruction.** `starting` in `src/workflow/next-action.mjs` gives the card's text. The commands
  that fetch a branch and push the line are composed once, in `fetching` and `pushing`, and #2159's
  conflict text now takes them from there too. Its words did not change.
- **The branch's name** is also a code span of enough backticks where the text names it apart from a
  command.
- **The register.** `R-WORK-84` replaces `R-WORK-66`, in the card's words. No open pull request held that
  id when this was written. `R-WORK-57` changes in its citation and in the one scope cell.
- **Comments** in `src/workflow/facts.mjs` and `src/scheduling/loop.mjs` cite the new id. The fact L2
  reads keeps its name, `replaces`.

## What the restart does in each clone

T3 runs the instruction's commands as text through bash, with git 2.54.0, over these clones. In each
the clone is made before the earlier line is pushed, so only the named fetch brings its commits.

| Clone, or what happens to the earlier line | Outcome |
|---|---|
| plain | pushed |
| the line's name holds `;`, `$(x)`, `'` or a backtick, and the forge has a tag of that name | pushed, and the tag has not moved |
| the clone has a tag of the line's name | pushed |
| the clone tracks only the main line | pushed |
| `remote.origin.push` names another destination | pushed to the line |
| `merge.ff` is `only` | pushed |
| the main line already holds the earlier commits | pushed, with no merge commit |
| gains a commit before the fetch, or after it | the push is refused |
| rewritten to another history before the fetch | the merge fails, since the clone lacks the commit |
| rewritten after the fetch | the push is refused |
| moved back before the fetch | the merge fails |
| moved back after the fetch | pushed: the commits are on the line again |
| deleted before the fetch | the fetch fails |
| deleted after the fetch | pushed: the line is there again |

Where a command fails, the forge keeps every ref it held. Each outcome is what the card's text or its
"Limits" gives. By hand, in a clone of depth 1, the merge answered "refusing to merge unrelated
histories" and exited 128, which "Limits" gives as well.

Settings that are a person's own choice, such as `branch.<name>.mergeOptions`, are out, as the card says.

## A restart whose maker is also told of kept commits

#2131 landed while this was built. A maker can now be told of commits an earlier maker never pushed
(`R-WORK-83`), and its first row covers a fresh start, which a restart is. So one maker can get both
instructions, and neither needed new words:

- **Order.** The restart comes first and says "before you change anything". The kept commits come after.
- **No conflict.** The restart merges the earlier line's commits without their files. The other tells the
  maker to read the kept commits and write again only what meets the acceptance.
- **Nothing lost.** The pushed line holds the earlier commits. The kept commits stay under
  `refs/rigger/kept/`, whatever the maker reuses.

T6 follows both in the two ways a set can arise here: from a maker that went on from the earlier line,
and from one that itself restarted and stopped before its push.

One thing reads loosely, in #2131's words and not changed here. On a restart, the kept commits' `git log`
runs from the main line. So it also lists the earlier line's pushed commits, though the text calls
what is there "never pushed".

## Tests

| Test | File | The defect it catches |
|---|---|---|
| T1 "a maker starting again over an earlier line pushes a line that holds the earlier commits, and whose files are the main line's and the new work's alone" | `test/answered-escalation.test.mjs` | the earlier files come back, or the earlier commits are lost, whether or not the main line moved |
| T2 "once a maker starting again has pushed only the merge of the earlier line and the owner answers its escalation, the next maker is told to continue from the line as the forge holds it" | `test/answered-escalation.test.mjs` | the card starts again over its own merge |
| T3 "the commands a restart names, run by bash around the new work, push a line holding the earlier commits, or stop and leave the forge as it is" | `test/command-gate.test.mjs` | a command is refused by the settings or the hook, is read by bash or git as something else, or overwrites what the forge holds |
| T6 "a maker told both to start again over an earlier line and of a kept set can follow both, and loses the commits of neither" | `test/kept-commits.test.mjs` | the maker is not told of one of them, or following both brings the earlier files back or loses commits |

The first two run through `once`, over real git and the fake forge. That file may start no bash in the
deterministic tier, so there git is given the command's words. T3 gives bash the text.
`test/answered-escalation.test.mjs` compares the whole instruction with the card's text in T1, T2 and
the changed row below, and T6 does the same. The helpers for that, `restartCommands`, `runNamed` and
`filesOn`, are in `test/answered-escalation-world.mjs`.

### Changed tests

Each is one the card's "Forced test changes" names.

- "every in-scope row of where an answered card's maker starts holds in each column it names, through
  once", the row for a line at a closed pull request's head: its maker runs the new commands, and the
  line must hold the earlier commit. Before, it had to lack it.
- That file's three `// proves` lines that cited `R-WORK-66` cite `R-WORK-84`.
- "every command L2 tells a maker or judge to run is one the shipped Claude settings and hook let it
  run", whose title loses "but the restart push": it names no exception, and must see the restart's
  three git commands. T3 uses its card fixture, `answeredCard`, which moved out of `composedTexts`.

`test/network-boundary.test.mjs` is unchanged and passes.

### Receipts

Each is `npm run mutation:receipt` at `91c61a09cb7a275f7c227a7c29583115bd1e3fc4`, after the merge, with an anchor count of
1, and each restored its source and passed again. T4 is the check of every named command, with
its companion "without the rule allowing a merge", which calls it. T5 is #2159's test of the conflict's
commands. "Rows" are T3's. The source is `src/workflow/next-action.mjs`
unless the row names another.

| Receipt | Anchor, and its replacement | Status | Tests that failed |
|---|---|---|---|
| M1 | in the restart, `merge -s ours` becomes `merge -s recursive -X ours`, which keeps the earlier files | killed | T3's 14 rows that get past the merge and whose main line does not hold the commits, T4 |
| M2 | the restart names no merge | killed | every row of T3, T4 |
| M3 | the merge names `FETCH_HEAD`, not the commit | killed | T3's three rows where the line changed before the fetch, T4 |
| M4 | the push names the line short | killed | T3's rows with a tag in the clone and with a push setting, T4, T5 |
| M5 | the push's refs are not quoted | killed | T3's four rows with a name bash reads, T5 |
| M6 | the restart asks for the old forced push | killed | every row of T3, T4 |
| M7 | in the template settings, the `git push` rule is removed | killed | T3, T4, T5 |
| M8 | the fetch names its branch short | killed | T3's four rows with a tag on the forge, T4, T5 |
| M9 | as M1 | killed | T1, T2, the changed row |
| M10 | in `facts.mjs`, `closed.some((pull) => pull.head === head.value)` becomes `closed.length > 0` | killed | T2, and the older row for a line past its closed pull request |
| M11 | the last sentence loses the fetch and the merge | killed | T1, T2, the changed row |
| M12 | in `transitions.mjs`, a restarted maker is told of no set | killed | T6's two subtests |
| M13 | in `transitions.mjs`, the kept commits are named before the rest of the instruction | killed | T6's two subtests |
| S1 | "put its commits beneath your work without its files" becomes other words | survived | none, of T3 and T4 |

M1 to M8 and S1 ran `test/command-gate.test.mjs`, M9 to M11 `test/answered-escalation.test.mjs`, and M12
and M13 `test/kept-commits.test.mjs`. M9 and M11 fail on the instruction's text, before the line is read. M1 shows the files coming back.
In the names rows a short push would still work, since the clone does not hold the forge's tag. The row
with a tag in the clone holds that case.

M12 and M13 ran at `415f50fd46983ae86bf0f912fe45c680e1622255`, whose only change is to the file they run.

A first try at M12 survived. It read `card.answered.replaces` in `composed`, whose card does not hold
that fact, so it changed nothing. M12 reads the instruction instead.

- **T3 and T4** read the words around the commands, which nothing fixes for them (S1).
- **T6** requires the restart's text and #2131's text word for word, both fixed by their cards.
- **T1 and T2** read nothing that is free: the acceptance fixes the instruction's text and what the line
  holds, and `R-WORK-57` fixes where the next maker starts.

T2 and the older row in M10 catch one fault at one place in the code. The card asks for T2, which
reaches that state as a maker would: through the restart, its merge alone pushed, and a real escalation.

`npm run proof:diff` at the same commits, for the three files: T1's two subtests, T2, T3's 18 rows, T6's two subtests, the changed
row in its four columns, and T4 with its companion fail on an assertion at the base and pass at the head. T1, T3, T6 and the
table that holds the changed row have no verdict of their own at the base, only because their subtests
failed there.

## Runs

- **Commit hook** on the merge, before a trailer was added to its message: exit 0, 9,916 tests, 9,913
  passed, 0 failed, 1 skipped, 2 to do. On `91c61a09cb7a275f7c227a7c29583115bd1e3fc4`, which changes tests and
  the matrix alone: 547 tests, all passed.
- **A refused push:** the first push after the merge ran the whole deterministic suite, and one test failed.
  "every repository a test builds is built in the one fixture, and no other route reaches git blind" reads
  each git subcommand from its call, and T6 hid `log` in a variable. `415f50fd46983ae86bf0f912fe45c680e1622255`
  names it. With that, `test/kept-commits.test.mjs` and `test/git-environment.test.mjs` pass, 57 of 57.
- **Host tier** at `91c61a09cb7a275f7c227a7c29583115bd1e3fc4`, on one macOS host: `npm run test:host --` with `init`,
  `command-gate-hook`, `loop-host`, `loop-pull-host`, `maker-dispatch`, `card-workflow-host`,
  `dispatch-activities-host`, `judge-dispatch-host`, `activities-host`, `once-host`,
  `escalation-loop-host` and `package`, each `.test.mjs`: 388 tests, 388 passed, 0 failed. The full host
  tier was not run.
- **Matrix:** `npm run matrix:check` exits 0. It lists tests for `R-WORK-84` and `R-WORK-57`.
- **Package budget:** 15,145 production lines against 15,210.
