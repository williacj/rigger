ABOUTME: Records how card 1799 proposed R-LOOP-41 to R-LOOP-44 and R-WORK-72 to R-WORK-77, under
which a maker's undelivered exit keeps its edits and its escalation names what was left undone.

# Undelivered exits keep their edits

Card 1799 asks for requirements under which a maker that exits 0 having delivered nothing keeps its
edits, and its escalation names the delivery step it left undone and each command its provider
refused. Read at `origin/main` `ce315970`, with the card's acceptance at digest
`2686e6b098614d10c4ee35964cd25df8c9be131093a5f6d2e00cf76fb08dac51`, the relocation of
1799#issuecomment-7966049129. The architect ruled the card ready at 1799#issuecomment-7854094868.
Done means every acceptance item met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

## Ids

Each new row takes the next free id in its group. At `ce315970` the highest id in
`docs/spec/requirements/` and `docs/spec/requirements-retired.md` is `R-LOOP-40` and `R-WORK-67`.
Open work claims `R-WORK-68` to `R-WORK-71`: #1402's revision names `R-WORK-68` and `R-WORK-69` as
claimed by #1598 and #1605, #1402 itself takes `R-WORK-70`, and the head of open PR #1558 holds
`R-WORK-71`. No open pull request's head holds an `R-LOOP` id above 40. Card #1800, in flight
beside this one, also allocates new `R-LOOP` ids; whichever of the two merges second takes the next
free ids then.

| Id | What it holds | Card rows | Acceptance item |
|---|---|---|---|
| `R-LOOP-41` | the term "undelivered exit", and the escalation naming the delivery step left undone; its table is the card's "States at an undelivered exit" | S1 to S9 | 1, 2 |
| `R-LOOP-42` | the escalation naming each refused command by program name and count; its table is the card's "Refused commands" | C1 to C7 | 3, 5 |
| `R-LOOP-43` | the escalation never quoting a refused command's arguments or assignments, or the provider's text | | 4 |
| `R-LOOP-44` | the escalation naming where the kept edits are | | 9 |
| `R-WORK-72` | the term "kept edits", and keeping them outside every dispatch's workspace and scratch directory | | 6 |
| `R-WORK-73` | Rigger removes or changes kept edits only on a merged or a closed pull request; its table is the card's "What becomes of kept edits" | K1 to K6 | 7, 8 |
| `R-WORK-74` | Rigger never pushes kept edits, nor opens a pull request from them | | 10 |
| `R-WORK-75` | keeping edits never moves the forge's line of work | | 11 |
| `R-WORK-76` | `rigger doctor` names where kept edits are, as `R-WORK-49` names a retained directory | K1, K6 | 12 |
| `R-WORK-77` | replaces `R-WORK-47`, admitting kept edits under the worktree root | | 12, 16 |

The item numbers are those of the acceptance at digest `b25b9623`, as "Round 2 (PV-U96)" below gives it.

The register's tables carry no row labels, so the card's S, C and K labels stay here. Each register
table lists its rows in the card's order: the first row of `### R-LOOP-41` is S1, the ninth S9; the
first row of `### R-LOOP-42` is C1, the seventh C7; the first six rows of `### R-WORK-73` are K1 to
K6. `### R-WORK-73` adds a seventh, out-of-scope row for a later dispatch's own commands, the edge
the card's "Out of scope" and the architect's first re-check state.

`R-WORK-73` names K4 and K5 as the table's rows "for a merged pull request and for one closed
without merging". Row S7 is out of scope in both its outcome cells, and names no card there; owner
ruling PV-U96 carries it to #1889.

## Why each listed row stands or moves

Acceptance item 12 lists eight rows. Each agrees with the kept-edits rows as follows.

- **`R-WORK-10`, unchanged.** It binds the workspace a start from the beginning runs in. Kept edits
  are outside every workspace (`R-WORK-72`), and K2 has the next attempt start as `R-WORK-10` has
  it, so that workspace still holds nothing an earlier attempt left.
- **`R-WORK-25`, unchanged.** The same, for a continuing attempt. Its rows "in: none remains" bind
  the workspace, which kept edits never enter.
- **`R-WORK-13`, unchanged.** It states when Rigger may replace a directory at the workspace path,
  as conditions that must all hold, and that Rigger fails the attempt where one does not. Kept
  edits are never at the workspace path (`R-WORK-72`), so they add no directory those conditions
  read and no refusal beside them. Row S7, the only state that would have added one, is out of
  scope here.
- **`R-WORK-35`, unchanged.** K4 removes kept edits when `R-WORK-35` removes the card's directories.
  `R-WORK-35` names which directories those are and when Rigger moves the card to Done. The new
  row adds a removal at that moment without changing either.
- **`R-WORK-56`, unchanged.** K5 does the same at `R-WORK-56`'s removal, by the same reasoning.
- **`R-WORK-49`, unchanged.** It names the directories retained under `### R-WORK-71` and
  `### R-WORK-48`, and never says `doctor` names nothing else. `R-WORK-76` makes `doctor` name kept
  edits on the same terms. Replacing `R-WORK-49` instead would change every `### R-WORK-48` row
  that names a directory "under `R-WORK-49`", the escalation-label row among them. K1 and K6 cite
  `R-WORK-76` for that reason, and their outcome is the card's: kept, and named by `doctor`.
- **The escalation-label row of `### R-WORK-48`, unchanged.** It binds the card's directories as
  `R-WORK-35` names them. Kept edits are not among those, so the row's "kept until the owner
  removes the label and Rigger works the card again" still binds the workspace alone. K1 and K2
  answer the kept edits.
- **`R-WORK-47`, withdrawn for `R-WORK-77`.** It capped what Rigger keeps under the worktree root
  for a card. The architect's placement, binding the change card, puts kept edits under the
  worktree root (1799#issuecomment-7854015438). The cap therefore changes, and `R-WORK-77` is
  `R-WORK-47` with one sentence added. No other live document, test or source file cites
  `R-WORK-47` at `ce315970`, so no citation moves.
`R-FAIL-8`'s card-local workspace rows are answered under "Round 2 (PV-U96)" below.

## No mechanism, and nothing of #1402

No added row names a file format, a git object, a module or a provider. "The ignore rules" is the
repository's own, which a person can read. Which provider reports refusals in a form Rigger reads is
left to the change card, which measures Codex or leaves it as a provider Rigger does not read. No
added row says a maker can run a test file, or run one at the merge base.

## What a test claiming each id asserts

| Id | Observable behaviour |
|---|---|
| `R-LOOP-41` | For each of the nine states, built as a workspace and a forge, the escalation comment on the card's issue holds the text that state's row names: nothing changed, uncommitted with a path count, unpushed with a commit count, both, no pull request opened with the line's head, no open pull request naming the closed or merged one, the failed pull-request read, or both reads failed. The unreadable workspace's row is out of scope, so no test claims it |
| `R-LOOP-42` | Given a maker whose provider reports refusals of known commands, the escalation names each program once, in order of first refusal, with its count. A provider reporting none gives "refused no command"; an unread one gives different words; a compound names each program it runs; an overflow ends with the count left out and fits one comment |
| `R-LOOP-43` | Given refused commands whose arguments, assignments and refusal reasons carry a sentinel string, the escalation comment contains no occurrence of the sentinel |
| `R-LOOP-44` | Given an undelivered exit that kept edits, the escalation comment names a location, and the kept edits are found there |
| `R-WORK-72` | After an undelivered exit with uncommitted, untracked and unpushed changes, the kept edits exist at a location outside every dispatch's workspace and scratch directory, and hold each change |
| `R-WORK-73` | Across each row of its table, the kept edits survive the next attempt, a second exit and a Done move unchanged, and are gone after a merge or a close |
| `R-WORK-74` | After an undelivered exit, the forge holds no branch, commit or pull request carrying the kept edits |
| `R-WORK-75` | Where the forge's line moves to a newer head after the maker started, keeping edits leaves the forge's line at that newer head |
| `R-WORK-76` | `rigger doctor` names the kept edits' location, the card's column and the table row while no dispatch of the card runs, names nothing while one runs, and exits as it would without them |
| `R-WORK-77` | After a card's dispatches end, everything under the worktree root for the card is its workspace, its judge and escalation directories, retained leftovers, or kept edits |

## Checks at the head

Run in this worktree on the laptop on 2026-12-22, after rebasing onto `origin/main` `ec127e0d`, whose
commits since `ce315970` change no file under `docs/spec/`. `npm run preflight -- 1799` exits 0.

| Command | Result |
|---|---|
| `npm run lint:spec-style` | 0 findings |
| `npm run check:references` | 0 pointers |
| `npm run check:ids` | 0 findings |
| `npm run matrix` then `npm run matrix:check` | exit 0; "247 of 545 requirements have no test.", the ten new ids among them |

## Round 2 (PV-U96)

In round 1 all three judges blocked PR #1883 at head `66d7f10c` on one point: S7's card-local row
widened `### R-FAIL-8`'s ratified table under its existing id (1883#issuecomment-7971020262,
-7971201013 and -7971370342). Owner ruling PV-U96 (1542#issuecomment-7977518056) splits S7 out to
#1889, which also carries the renumbering of `R-FAIL-8` and `R-ESCALATE-12` and the overlap of S7
and S9. It supersedes PV-U95, so no rename was pushed. The card's revision
1799#issuecomment-7977633138 has 21 items, at digest
`b25b96234dc1121d6101ddfebad5a562c754b4f38f4db9f09e8f11af8d20d8a9`.

What changed at this head:

- S7's two outcome cells in `### R-LOOP-41` read "out of scope". The register names no card.
- `docs/spec/requirements/R-FAIL-8.md` and `docs/spec/requirements/R-ESCALATE-12.md` are
  byte-identical to `origin/main` `688cbb64`, the merge base after this round's merge with `main`.
  `git diff --quiet origin/main -- <file>` exits 0 for each (item 13).
- That merge brought #1514's rows, which withdraw `R-WORK-44` for `R-WORK-71`. They also change
  `R-WORK-47`'s cited heading to `### R-WORK-71 — A dispatch's scratch directory once it ends`.
  `docs/spec/requirements-retired.md` now holds `R-WORK-47`'s text as `main` has it, and
  `R-WORK-77` is that text with the one sentence added. `R-WORK-72` to `R-WORK-77` and
  `R-LOOP-41` to `R-LOOP-44` stay free on `main`: its highest ids are `R-WORK-71` and `R-LOOP-40`.

### Why `R-FAIL-8`'s card-local workspace rows agree, unchanged (item 14)

Four card-local rows of `### R-FAIL-8` refuse for what is at a maker's path or on the card's line
of work:

- **The directory at the card's workspace path, refused under `R-WORK-13`.** Kept edits are kept
  outside every dispatch's workspace (`R-WORK-72`), so nothing they hold is at the workspace path.
  The next attempt meets the same directory it meets without them, and `R-WORK-13` replaces or
  refuses it as it does today. The set of directories this row refuses neither grows nor shrinks.
- **The card's branch checked out in a worktree elsewhere (`R-WORK-25`).** Keeping edits checks out
  no branch. The architect's placement keeps them as files, a bundle and a patch, and rules out a
  retained worktree because it would hold the card's branch (1799#issuecomment-7854015438). No
  kept edit can therefore meet this row.
- **The forge holding the card's line of work, or a merged pull request from it, under
  `R-WORK-55`.** Rigger never pushes kept edits nor opens a pull request from them (`R-WORK-74`),
  and keeping them never moves the forge's line (`R-WORK-75`). What the forge holds is what the
  maker left there, as it is without kept edits.
- **A role's scratch directory refused under `R-WORK-26`.** Kept edits are outside every scratch
  directory (`R-WORK-72`), so they add nothing at a scratch path.

The other card-local rows refuse for a judge's directory (`R-WORK-20`), for more than one open
pull request, for a card in the owner's column with no pull request, and for a pair of attempts
mixing a host failure with a card-local refusal. Kept edits make no judge's directory and open no
pull request (`R-WORK-74`), so none of those rows meets them either.

Row S7 alone would have added a refusal. It is out of scope here, so this delta adds no card-local
refusal, and every card-local row keeps its text and its meaning.

### Checks at this head

Run in this worktree on the laptop on 2026-12-23, after merging `origin/main` `688cbb64`:

| Command | Result |
|---|---|
| `npm run lint:spec-style` | 0 findings |
| `npm run check:references` | 0 pointers |
| `npm run check:ids` | 0 findings |
| `npm run matrix` then `npm run matrix:check` | exit 0; "257 of 552 requirements have no test." |
| `npm run preflight -- 1799` | exit 0 |
