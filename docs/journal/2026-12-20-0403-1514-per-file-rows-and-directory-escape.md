ABOUTME: Card 1514's third round, taken by hand: the merge with the per-file register, the new id
for the scratch-directory row, and the engineer judge's F1 on processes a directory read finds.

# Card 1514: the per-file register, `R-WORK-71`, and a directory read's duties

The engine escalated this card after the coordinator granted a third round, because the forge held
`rigger-1514`. The work resumed by hand from `origin/rigger-1514` at `68557c37`.

## The id for the scratch-directory row

#1732 had moved the register to one file per requirement, and `R-WORK-67` was taken on `main` by
then, by a row on a judge's dispatch directory. So the row this PR proposes in place of
`R-WORK-44` could not keep that id. The coordinator ruled the allocation: take the lowest
`R-WORK` id above every one named in any of these places.

The check ran on the laptop on 2026-12-20, against `origin/main` at `155dfeca`:

| Source | How it was read | Highest `R-WORK` id |
|---|---|---|
| `docs/spec/requirements/` | file names, by `git ls-tree` | `R-WORK-67` |
| `docs/spec/requirements-retired.md` | `grep -oE 'R-WORK-[0-9]+'` | `R-WORK-58` |
| the 18 open pull requests | `gh pr diff <n> \| grep -oE 'R-WORK-[0-9]+'`, for each | `R-WORK-67` (#1558, #1778, #1788, #1809, #1814) |
| open issue bodies, up to 500 | `gh issue list --state open --limit 500 --json number,body`, matched by `\bR-WORK-(\d+)\b` | `R-WORK-70` (#1402) |

The issues name `R-WORK-67` (#1402, #1746), `R-WORK-68` (#1402, #1638), `R-WORK-69` and
`R-WORK-70` (#1402). The row takes `R-WORK-71`. The ids `R-STATE-40` to `R-STATE-49` are named by
no file on `main`, nor by the retired register.

## The merge

The branch merged `origin/main` at `155dfeca` without rebasing. `docs/spec/requirements.md` takes
`main`'s preamble as it is. Each lead row this PR adds heads its own file, laid out as the
generator's files are: the `ABOUTME:` line, a blank line, the row table's header and delimiter, the
row with every row continuing it, and then a blank line and the row's dimensions table where it
has one. `R-STATE-41.md` holds `R-STATE-41` to `R-STATE-45`, which continue it.

A script took each id's rows and its `###` section from `68557c37:docs/spec/requirements.md`, with
`R-WORK-67` renamed to `R-WORK-71`, and the same from the new file. It compared the two byte for
byte and printed the first 12 hex digits of each SHA-256:

| Id | At `68557c37` | In its file | Result |
|---|---|---|---|
| `R-STATE-40` | `203b8f7dc0d1` | `203b8f7dc0d1` | identical |
| `R-STATE-41` | `ffde79abecc3` | `ffde79abecc3` | identical |
| `R-STATE-46` | `38c4cd5e8fa7` | `38c4cd5e8fa7` | identical |
| `R-STATE-47` | `af826ee78617` | `af826ee78617` | identical |
| `R-STATE-48` | `e4fe543913c1` | `e4fe543913c1` | identical |
| `R-STATE-49` | `b01a23a5429f` | `b01a23a5429f` | identical |
| `R-WORK-71` | `b428a7b4c2ec` | `b428a7b4c2ec` | identical |

The rows these replace, and the ones they cite, were checked against `main` the same way. Each of
`R-STATE-12`, `-17`, `-19`, `-26`, `-28`, `-30`, `-35`, `-36`, `-37` and `-39`, `R-WORK-44` to
`R-WORK-49`, and `R-FAIL-8` is identical on `main` to its text at the PR's base, `d2d4be3b`.
`R-STATE-29`'s row is identical, but its dimensions table changed on `main`. The table now has a
paragraph defining a parent, and rows worded on a process's parent being in the group or
descended from the dispatch. `### R-STATE-41` cites that table by its row for a process a read
showed, which still exists, so the citation holds.

The per-file layout raised one thing the single file did not. `R-STATE-31` to `R-STATE-34` are rows
continuing `R-STATE-30` in `R-STATE-30.md`, and the preamble says withdrawing a row withdraws every
row that continues it. `R-STATE-40` names `R-STATE-31`, `R-STATE-33` and `R-STATE-34`, so the
owner's withdrawal of `R-STATE-30` has to keep those three in force. The PR body lists this as
blocking, beside the withdrawals themselves.

The first attempt at the merge commit was refused by the commit hook. The worktree had no
`node_modules`, and `main` now imports `@temporalio/client`, so 759 tests failed with
`ERR_MODULE_NOT_FOUND`. `npm ci` installed the lockfile's packages. The second attempt's hook ran
`npm test` green and committed the merge as `f482a4c8`:

```
ℹ tests 7135
ℹ pass 7133
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 554268.955875
```

## The engineer judge's F1

The last row of `### R-STATE-41` placed outside `R-STATE-12` and `R-STATE-19` every process no read
showed descended from the dispatch that left its group, with its parent exiting, between a failed
read and the read that settled it. Its reason, "no read showed that process", does not hold where a
later read of a dispatch's directory finds the process working there. `R-STATE-17` still obliges
Rigger to end such a process. `R-STATE-26` exempts only a process no read of its group or of a
dispatch's directory showed.

The row is now two rows. Where a later read of a directory Rigger made for the dispatch shows the
process working there, it is in: Rigger ends it as `R-STATE-17` obliges, with `R-STATE-12` and
`R-STATE-19` applying. Where no later read of the group or of such a directory shows it, it stays the
known escape, and the row now cites `R-STATE-26` as its reason. The PR body's "What it costs" says
the same. Draft B gains an item for the directory case, extending the directory-census tests, and
keeps the escape item, now limited to a process working in no such directory.

The whole head was searched for other instances of the class, a row that places a process outside
a recording duty because no read showed its ancestry, where a read of a dispatch's directory could
still show it:

`grep -rn 'no read showed' docs/spec/requirements/ ARCHITECTURE.md README.md`

Its hits, after the fix:

| Hit | Why it is or is not an instance |
|---|---|
| `R-STATE-41.md`, the two rows above | the instance, now split |
| `R-STATE-29.md`, the rows "no read showed it while its parent was in the dispatch's process group or descended from the dispatch", once with a read failed and once with none | not one: they put the process out of that table, which is about the tracker's reads of descent, and place it outside no other row. `R-STATE-17` still reaches it through the directory, and the first records the dispatch in place |
| `R-STATE-30.md` and `R-STATE-40.md`, "a process no read showed, where no read failed" | not one: out of the list of signs only, as a known escape `R-STATE-29` names, with no recording duty excused |
| `R-STATE-30.md` and `R-STATE-40.md`, "a process still working in such a directory after it left its path" | not one: no read of the directory can show a process that left its path |
| `ARCHITECTURE.md`, "The tracker misses three kinds of descendant" | not one: it lists the tracker's misses, which `R-STATE-29`'s table puts out of scope, and excuses no duty |
| `R-GATE-76.md`, a row citing `R-STATE-29`'s "no read showed it" rows | not one: it is about a run reading another engine's record, and excuses no duty |

No hit outside this PR's files is an instance, so no card is owed.

## Verification

The three judges' remaining finding was a green full deterministic run at the reviewed head. Under
the coordinator's ruling, CI's `fast` job at the pushed head is that run, beside the commit hook's
own run. The PR body quotes both.
