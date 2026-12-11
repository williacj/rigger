ABOUTME: Records how card 1671's rows were drafted from spike #1700's measurements: `rigger doctor`'s systemd unit
line fails where the unit's program lies in a measured `pnpm dlx`, `yarn dlx` or `bunx` layout.

# The unit's line, and the measured `pnpm dlx`, `yarn dlx` and `bunx` layouts

Card #1671 proposes, from spike #1700's measurements alone, whether `rigger doctor`'s line for `rigger.service`
fails where the unit's program lies in a layout `pnpm dlx`, `yarn dlx` or `bunx` leaves. The measurement is
`docs/spikes/one-off-runner-layouts.md`, merged as PR #1702. The merge base is `origin/main` `b29889a2`, where
`### R-SCHED-122` reads as #1649 merged it. Done means every acceptance item of #1671 met at the head.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull request and that
pull request merges (`docs/spec/requirements.md`, preamble).

## What the report measured, against the table at the merge base

The report runs three cells on W, a WSL2 distribution standing for Linux on that card. PW rests on entry 0012, YW
on entry 0042 and BW on entry 0017. YW's runs 0013 and 0015 are exploratory, and nothing below rests on them.

| Cell | The report's cell | Order of `### R-SCHED-122` the measured real path meets | Matches row 7's Examples at the base? |
|---|---|---|---|
| PW, `pnpm dlx` 12.28.0 | "PW, `pnpm dlx`, entry 0012", row (c): a regular file under `~/.cache/pnpm/dlx/<hash>/<stamp>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger`, whose `package.json` names `"@williacj/rigger"` | 7, does not hold | yes: row 7's Examples name `pnpm dlx` |
| YW, `yarn dlx` 4.19.0 | "YW, `yarn dlx`, entry 0042", row (c): a file inside a zip archive under `/tmp/xfs-<id>/dlx-<pid>/.yarn/cache/`. `readlink -e` could not resolve it while Rigger ran, and the zip and its directory were gone after exit | 2: its real path cannot be resolved, so the line fails as `R-SCHED-99` gives | no: row 7's Examples name `yarn dlx`, which meets row 2 |
| BW, `bunx` 1.4.5 | "BW, `bunx`, entry 0017", rows (b) and (c): the link `node_modules/.bin/rigger` under `~/.bun/install/cache/.bunx-1000/@williacj/rigger@latest/`, resolving into `node_modules/@williacj/rigger`, whose `package.json` names `"@williacj/rigger"` | 7, does not hold | yes: row 7's Examples name `bunx` |

YW's order holds only where the path is resolved outside Yarn's process. Inside it, Yarn's file-system patch returned
the path unchanged, and whether `rigger doctor` would then read the candidate's `package.json` through the zip is
unmeasured (the report, "What #1671 must not assume"). The rows below give YW a failing line in either reading.

The runners' own commands, row (a) in each cell, meet row 8, and so do the shims in row (b) for PW and YW. YW's
shim meets row 8 while the run lasts and row 2 once its directory is gone.

## What it recommends, for each measured layout

| Layout | Line fails? | Why | What would reverse it |
|---|---|---|---|
| `pnpm dlx` | yes: `R-SCHED-143` holds, row 5 | The runner documents the entry as a cache it evicts: `pnpm store prune` deletes expired dlx entries, and the default expiry is one day. The report measured the prune removing row (c), and an expired rerun writing a new entry elsewhere (entry 0028). A prune names no package, so a run of it in any project removes Rigger's runtime from under the unit. | A pnpm release or documentation showing dlx entries outlive `pnpm store prune`; or the owner ruling that a runtime a runner's maintenance command can delete is an installed package, which would reopen npm's `_npx` cache too. |
| `bunx` | yes: `R-SCHED-143` holds, row 5 | `bun pm cache rm` deletes everything in the cache, and the report measured it removing row (c) (entry 0029). `bun pm cache prune` removes entries by age, and `bunx` checks for a newer version daily, both unmeasured. | As for `pnpm dlx`: Bun's documentation or a measurement showing the `.bunx-<uid>` entry outlives `bun pm cache rm`, or the same owner ruling. |
| `yarn dlx` | yes: row 2, `R-SCHED-99`, outside Yarn's process; row 5, `R-SCHED-143`, where a reader resolves the path through the zip | The program's directory was gone at exit, after a restart and after a second run (entries 0043, 0045 and 0046). A unit naming it has no program once the run ends. | A transcript showing the zip present after `yarn dlx` exits, as the report's "What would reverse each answer" names. |

The reason for `pnpm dlx` and `bunx` is the reason I read behind row 5's `_npx`: an npm cache entry is a runtime
npm's own maintenance can delete. That reading is an assumption, since no binding document records why `_npx`
fails. The owner's statement that `_npx` fails for another reason would falsify it, and the recommendation would
then need its own argument.

## What changed in the register

The edit to `### R-SCHED-122` moves cells, so under the preamble the row is withdrawn and replaced with its table.
`R-SCHED-105`'s definition must exclude the layouts, and `### R-SCHED-98`'s table must give a target inside them an
outcome, so both are withdrawn and replaced too. New ids start at `R-SCHED-141`. `docs/proposals/temporal-rows.md`
pins `R-SCHED-132` to `R-SCHED-140` for #1605's rows, and no open pull request names an `R-SCHED` id above 131.

- **`R-SCHED-142`** keeps `R-SCHED-105`'s definition and adds three excluded segment patterns beside `_npx`. They
  are a segment beginning `.bunx-`, a segment `pnpm` directly followed by `dlx`, and a segment beginning `xfs-`
  directly followed by one beginning `dlx-`. Each is the segment the report's measured path holds, and none claims
  a cache as a class.
- **`### R-SCHED-141`** keeps `### R-SCHED-98`'s cells, with the `_npx` column widened to the excluded segments. A
  target inside a measured layout's candidate meets the row whose outcome is that none of `R-SCHED-141`,
  `R-SCHED-109` and `R-SCHED-110` names a fault, as a target inside an `_npx` candidate did.
- **`### R-SCHED-143`** keeps the eight orders and their numbers. Row 5's condition becomes "an excluded segment".
  Its Examples name the measured paths of `pnpm dlx`, `bunx`, and `yarn dlx` where its path resolves. They also name
  an installed package holding an excluded segment outside every runner's cache, which holds too. Row 2's Examples
  name `yarn dlx`, and row 8's name the runners' own commands and shims. Row 7's Examples name only layouts the
  table gives row 7, and drop the one-off run caches. The closing paragraph puts out of scope only what the report
  did not measure.

`R-SCHED-128` to `R-SCHED-131` gain `R-SAFE-5` in `from`, since they now cite rows resting on it. A change to
`from` is no change to what must be true.

### Each named row, kept or withdrawn

The test is whether the edit changes what must be true of Rigger, read across the whole document.

| Id | Kept or withdrawn | Why |
|---|---|---|
| `R-SCHED-98` | withdrawn, replaced by `R-SCHED-141` | its table's excluded-segment column widens, so a target inside a `pnpm dlx`, `bunx` or resolved `yarn dlx` candidate no longer fails the line under it |
| `R-SCHED-105` | withdrawn, replaced by `R-SCHED-142` | an installed Rigger package now excludes the measured layouts' segments, so fewer directories are one |
| `R-SCHED-120` | kept | only its citation moves to `R-SCHED-142`; the nearest directory it names is the same candidate, whose definition did not change |
| `R-SCHED-121` | kept | as `R-SCHED-120` |
| `R-SCHED-122` | withdrawn, replaced by `R-SCHED-143` | row 5's condition widens, so the measured layouts move from "does not hold" to "holds" |
| `R-SCHED-123` | kept | unchanged condition |
| `R-SCHED-124` | kept | unchanged condition |
| `R-SCHED-125` | kept | unchanged condition |
| `R-SCHED-126` | kept | only its citation moves to `R-SCHED-142`, for the same candidate |
| `R-SCHED-127` | kept | only its citation moves to `R-SCHED-142`. The cases in which it holds widen, and that change is `R-SCHED-142`'s, which takes the new id. #1649 kept `### R-SCHED-98` the same way when its citation moved from `R-SCHED-102` to `R-SCHED-130` |
| `R-SCHED-128` | kept | its list moves one-for-one from `R-SCHED-98` and `R-SCHED-122` to their replacements; no fault joins or leaves it |
| `R-SCHED-129` | kept | as `R-SCHED-128` |
| `R-SCHED-130` | kept | as `R-SCHED-128` |
| `R-SCHED-131` | kept | as `R-SCHED-128` |

`R-SCHED-104` and `R-SCHED-106`, the continuations of the withdrawn `R-SCHED-98`, are unchanged and stay under
`R-SCHED-141`. No live row besides those above cited a withdrawn id (`git grep -E 'R-SCHED-(98|105|122)\b'` at the
head over `docs/spec/requirements.md`, `README.md` and `docs/spec/decisions/` prints nothing).

### Each id this card adds or changes, and one outcome it requires

Host P is on Linux or WSL2. `rigger.service` is loaded and enabled, lingering is on, and its stop timeout is at
least the exit bound. The unit has not failed at the start limit, and `rigger doctor` reads every value `R-SCHED-73`
lists. Its program's real path is PW's row (c), the `pnpm dlx` path above, and resolves. The target is a separate
repository, neither inside nor containing `~/.cache`.

| Id | One outcome it requires |
|---|---|
| `R-SCHED-141` | as host P with the target a repository strictly beneath the candidate's root and not holding the program, the line names no shared-tree fault; it fails naming only that the program lies in no installed Rigger package |
| `R-SCHED-142` | on host P, the candidate is not an installed Rigger package, so `R-SCHED-127` holds |
| `R-SCHED-143` | on host P, the line fails and names that the unit's program lies in no installed Rigger package (row 5) |
| `R-SCHED-120` | as host P with the candidate's `package.json` unparsable, the line fails naming why it could not be read or parsed (row 3), and not this layout fault |
| `R-SCHED-121` | as host P with that `package.json` parsing to `null`, the line fails naming why the package's name could not be read (row 4) |
| `R-SCHED-126` | as `R-SCHED-120`'s outcome: `R-SCHED-143` names no fault where row 3 or 4 holds |
| `R-SCHED-127` | on host P, the condition holds, and the line fails as `R-SCHED-143`'s outcome gives |
| `R-SCHED-128` | on host P, the line does not pass |
| `R-SCHED-129` | as host P with only the stop timeout unreadable, the line fails, and is not one that neither passes nor fails |
| `R-SCHED-130` | as host P with the target containing `~/.cache`, the line fails naming `R-SCHED-97`'s fault and `R-SCHED-143`'s, each once |
| `R-SCHED-131` | as host P with only the stop timeout unreadable, the line fails naming the layout fault and the unread value |

## `ARCHITECTURE.md`, and #1706

Read at `b29889a2`, in "The systemd user unit, on Linux and WSL2, experimentally", "`doctor`'s check". No order
number changes, so only the ids need to move. [#1706](https://github.com/williacj/rigger/issues/1706) is the
structure card that carries each change below. This card edits no line of `ARCHITECTURE.md`.

| Sentence or table row | Change it needs |
|---|---|
| "\"The candidate\" is the directory `### R-SCHED-98` names so." | cite `### R-SCHED-141` |
| "An installed Rigger package is one as `R-SCHED-105` defines it." | cite `R-SCHED-142` |
| "A row cites a row of `### R-SCHED-122` by its number in that table's first-match order." | cite `### R-SCHED-143` |
| the row "the target the root of, or beneath, the installed Rigger package holding the unit's program (`R-SCHED-98`)" | cite `R-SCHED-141` |
| the row "both `R-SCHED-97` and `R-SCHED-98` holding" | cite `R-SCHED-141` |
| the row "the unit's program meeting row 5, 6 or 8 of `### R-SCHED-122`, whatever the target (`R-SCHED-122`)" | cite `### R-SCHED-143` and `R-SCHED-143` |
| the row "the unit's program meeting row 5, 6 or 8 of `### R-SCHED-122`, and lying inside the target", naming "`R-SCHED-122`'s fault" | cite `### R-SCHED-143`, and name `R-SCHED-143`'s fault |

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each exit 0. `npm run matrix`
rewrote `docs/derived/test-matrix.md` once, swapping the three withdrawn ids for their replacements, each a gap; a
second run left it unchanged. The new rows are claimed by the change card cut from them after ratification
(`D17` rule 6.1).
