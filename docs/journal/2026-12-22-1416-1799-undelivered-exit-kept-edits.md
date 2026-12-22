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
| `R-WORK-77` | replaces `R-WORK-47`, admitting kept edits under the worktree root | | 12, 14 |

The register's tables carry no row labels, so the card's S, C and K labels stay here. Each register
table lists its rows in the card's order: the first row of `### R-LOOP-41` is S1, the ninth S9; the
first row of `### R-LOOP-42` is C1, the seventh C7; the first six rows of `### R-WORK-73` are K1 to
K6. `### R-WORK-73` adds a seventh, out-of-scope row for a later dispatch's own commands, the edge
the card's "Out of scope" and the architect's first re-check state.

`R-WORK-73` names K4 and K5 as the table's rows "for a merged pull request and for one closed
without merging". Row S7's refusal is the one `### R-FAIL-8`'s added row classes.

## Why each listed row stands or moves

Acceptance item 12 lists nine rows. Each agrees with the kept-edits rows as follows.

- **`R-WORK-10`, unchanged.** It binds the workspace a start from the beginning runs in. Kept edits
  are outside every workspace (`R-WORK-72`), and K2 has the next attempt start as `R-WORK-10` has
  it, so that workspace still holds nothing an earlier attempt left.
- **`R-WORK-25`, unchanged.** The same, for a continuing attempt. Its rows "in: none remains" bind
  the workspace, which kept edits never enter.
- **`R-WORK-13`, unchanged.** It states when Rigger may replace a directory at the workspace path,
  as conditions that must all hold, and that Rigger fails the attempt where one does not. Row S7
  adds a refusal beside those conditions without changing any of them, and the refusal fails the
  attempt and changes nothing, as `R-WORK-13`'s own refusals do.
- **`R-WORK-35`, unchanged.** K4 removes kept edits when `R-WORK-35` removes the card's directories.
  `R-WORK-35` names which directories those are and when Rigger moves the card to Done. The new
  row adds a removal at that moment without changing either.
- **`R-WORK-56`, unchanged.** K5 does the same at `R-WORK-56`'s removal, by the same reasoning.
- **`R-WORK-49`, unchanged.** It names the directories retained under `### R-WORK-44` and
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
- **The card-local workspace rows of `### R-FAIL-8`, unchanged; one row added.** The row for a
  directory refused under `R-WORK-13` keeps its text. `R-ESCALATE-12` names the card-local rows of
  that table as its refusals, so S7's refusal needs a row there. The added row states what
  `### R-LOOP-41`'s S7 row already makes true, so `R-FAIL-8` keeps its id under the preamble's
  test, read across the whole register. #1506 added a row to the same table and kept the id the same
  way (`docs/journal/2026-11-28-1447-1506-hand-label-rows.md`). The judges and the owner rule on
  this reading; replacing `R-FAIL-8` instead would move citations in `ARCHITECTURE.md`, in
  `src/` and in 17 test files, all outside "Lands in".

## No mechanism, and nothing of #1402

No added row names a file format, a git object, a module or a provider. "The ignore rules" is the
repository's own, which a person can read. Which provider reports refusals in a form Rigger reads is
left to the change card, which measures Codex or leaves it as a provider Rigger does not read. No
added row says a maker can run a test file, or run one at the merge base.

## What a test claiming each id asserts

| Id | Observable behaviour |
|---|---|
| `R-LOOP-41` | For each of the nine states, built as a workspace and a forge, the escalation comment on the card's issue holds the text that state's row names: nothing changed, uncommitted with a path count, unpushed with a commit count, both, no pull request opened with the line's head, no open pull request naming the closed or merged one, the workspace unread and why, the failed pull-request read, or both reads failed |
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
