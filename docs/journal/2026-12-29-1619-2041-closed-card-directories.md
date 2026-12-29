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

Measured at `dd696cdb` over `src/`, with `countProductionLines` from
`scripts/package-budget.mjs`, against the card's figures, which are unchanged.

| Row | Head | Figure |
|---|---|---|
| L0 | 4,213 | 4,220 |
| L1 | 1,960 | 1,960 |
| L2 | 2,366 | 2,380 |
| The gate | 43 | 50 |
| L3 | 3,060 | 3,060 |
| L5 | 529 | 540 |
| CLI and config | 3,188 | 3,190 |
| Package | 15,359 | 15,410 |

`main` at `2ebcb56f` already reads L3 at 3,057, above the card's 3,046, so the look was written
into the 3 lines that left.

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

Each from `npm run mutation:receipt` at `dd696cdb`, base `2ebcb56f`. Each replacement rewords a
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

At `dd696cdb` against `2ebcb56f`.

- `test/closed-card-directories.test.mjs`: 31 prove. "the issue open" and "the issue's state not
  read" pass at the base, since the base keeps everything. The two parent tests have no verdict at
  the base and pass at the head.
- `test/scratch-directory.test.mjs`: the one added test proves; the other 32 are not this card's.
- `test/finished-directory.test.mjs`: at the base the rows "its issue closed, in Done" and "in
  Owner" fail, with their parent. All 117 pass at the head. The retitled parent has no verdict at
  the base, its title being new.

## Verification

- `npm test` passed with 11,587 tests and none failing, before the last commit. The pre-commit hook
  passed on the files the last commit touches.
- `npm run test:host` at an earlier head failed 5 of 3,291. Two were real: rule 10's stand-in in
  `test/worktrees.test.mjs` did not name `closedCardsHandle`, and `test/package.test.mjs` read an
  uncommitted tree. Three `C615` directory-listing tests failed while other suite runs loaded the
  host. At `dd696cdb`, `test/worktrees.test.mjs`, `test/package.test.mjs` and
  `test/never-stop.test.mjs` passed, 599 of 599.
- The pre-commit hook refused one commit while the host suite ran beside it. `npm test` run again
  at the same tree passed. The failing test's name was not kept, so no flake was filed.

## Fault-class searches

The acceptance names no test fault class, and no finding has been raised yet.

## Left in the workspace

`tmp-register-2041.mjs`, a script this session wrote to edit the register, is untracked and in no
commit. The permission mode refused `rm`, `git clean` and `mv` on it. With `.claude-tmp/` it is why
preflight's `clean` check fails.
