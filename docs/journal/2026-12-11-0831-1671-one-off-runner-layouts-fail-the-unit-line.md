ABOUTME: Records how card 1671's rows were drafted from spike #1700's measurements: `rigger doctor`'s systemd unit
line fails where the unit's program lies at a measured `pnpm dlx`, `yarn dlx` or `bunx` path.

# The unit's line, and the measured `pnpm dlx`, `yarn dlx` and `bunx` layouts

Card #1671 proposes, from spike #1700's measurements alone, whether `rigger doctor`'s line for `rigger.service`
fails where the unit's program lies in a layout `pnpm dlx`, `yarn dlx` or `bunx` leaves. The measurement is
`docs/spikes/one-off-runner-layouts.md`, merged as PR #1702. The merge base is `origin/main` `b29889a2`, where
`### R-SCHED-122` reads as #1649 merged it. Done means every acceptance item of #1671 met at the head.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull request and that
pull request merges (`docs/spec/requirements.md`, preamble).

Round 1's judges on PR #1709 found three problems in the first draft. Its exclusions were too broad, and its pnpm
reason went wider than the evidence. It also kept four dependent rows under ids whose obligations changed. This entry
describes the head after that round.

## What the report measured, against the table at the merge base

The report runs three cells on W, a WSL2 distribution standing for Linux on that card. PW rests on entry 0012, YW
on entry 0042 and BW on entry 0017. YW's runs 0013 and 0015 are exploratory, and nothing below rests on them.

| Cell | The report's cell | Order of `### R-SCHED-122` the measured real path meets | Matches row 7's Examples at the base? |
|---|---|---|---|
| PW, `pnpm dlx` 12.28.0 | "PW, `pnpm dlx`, entry 0012", row (c): a regular file under `~/.cache/pnpm/dlx/<hash>/<stamp>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger`, whose `package.json` names `"@williacj/rigger"` | 7, does not hold | yes: row 7's Examples name `pnpm dlx` |
| YW, `yarn dlx` 4.19.0 | "YW, `yarn dlx`, entry 0042", row (c): a file inside a zip archive under `/tmp/xfs-<id>/dlx-<pid>/.yarn/cache/`. `readlink -e` could not resolve it while Rigger ran | 2, where the path is resolved outside Yarn's process | no: row 7's Examples name `yarn dlx`, which meets row 2 |
| BW, `bunx` 1.4.5 | "BW, `bunx`, entry 0017", rows (b) and (c): the link `.bin/rigger` under `~/.bun/install/cache/.bunx-1000/@williacj/rigger@latest/node_modules/`, resolving into `@williacj/rigger` beside it, whose `package.json` names `"@williacj/rigger"` | 7, does not hold | yes: row 7's Examples name `bunx` |

Inside Yarn's process, Yarn's file-system patch returned YW's path unchanged. Whether `rigger doctor` would then read
the candidate's `package.json` through the zip is unmeasured (the report, "What #1671 must not assume").

The runners' own commands, row (a) in each cell, meet row 8, and so do the shims in row (b) for PW and YW. YW's
shim meets row 8 while the run lasts. Its directory was absent after exit, so it then meets row 2.

## What it recommends, for each measured layout

Two premises carry the `pnpm dlx` and `bunx` recommendations:

- **The cache is the user's.** pnpm's `cacheDir`, which holds the dlx cache, and Bun's global cache each default to a
  path under the user's home directory (the report, "Variables that move each runner's cache", from the pinned
  documentation). That every command of the runner the same user runs uses it is a judgment from that documentation.
  The unit runs as the owner's own user (`D39` rule 1). Sessions Rigger dispatches run under `rigger run`, so as that
  user too, which is a judgment.
- **The runner's own maintenance evicts it.** Each eviction below is in the report's "Evictions the documentation
  names", with what was measured.

| Layout | Line fails? | Why, on the report's evidence | What would reverse it |
|---|---|---|---|
| `pnpm dlx` | yes: `R-SCHED-143` holds, row 5 | A dlx entry expires after `dlxCacheMaxAge`, 1440 minutes by default. That is documented, and the passive expiry at that default is unmeasured. Once an entry has expired, `pnpm store prune` deletes it. That was measured with the age forced to 0, when the prune removed PW's row (c) (entry 0028). An unexpired entry is outside that deletion, and survived a rerun (entry 0028). So the unit's program lasts until its entry has expired and the user, or a session running as the user, runs `pnpm store prune`. | A measurement that an expired entry survives `pnpm store prune`; or one showing the entry never expires at the default; or the owner ruling that a program its runner's maintenance deletes once expired still counts as installed. |
| `bunx` | yes: `R-SCHED-143` holds, row 5 | `bun pm cache rm` deletes everything in the cache directory, and removed BW's row (c) (entry 0029). It takes no age condition. `bun pm cache prune` by age, and `bunx`'s daily check for a newer version, are documented and unmeasured. | A measurement that BW's entry survives `bun pm cache rm`; or the same owner ruling. |
| `yarn dlx` | yes: row 2, `R-SCHED-99`, where its path does not resolve. Where a reader resolves it through the zip, row 3, 4 or 5 by the candidate's `package.json`, each failing the line | Run 0042's zip and its temporary directory were absent immediately after exit, after a restart and after a second run (entries 0043, 0045 and 0046). A unit naming the path has no program once the run ends. | A transcript showing the zip present after `yarn dlx` exits, as the report's "What would reverse each answer" names. |

**An assumption.** I read row 5's `_npx` exclusion as resting on the same ground: npm's own maintenance can delete
its one-off cache. No binding document records why `_npx` fails, so this is unvalidated. The owner stating that
`_npx` fails for another reason would falsify it. The `pnpm dlx` and `bunx` recommendations would then need their own
argument, and the owner rules on that at the marker.

## What changed in the register

The edit to `### R-SCHED-122` moves cells, so under the preamble the row is withdrawn and replaced with its table.
`R-SCHED-105`'s definition must exclude the layouts, and `### R-SCHED-98`'s table must give a target inside them an
outcome, so both are withdrawn and replaced too. Rows whose obligations change as a result take new ids as well.
New ids start at `R-SCHED-141`: `docs/proposals/temporal-rows.md` pins `R-SCHED-132` to `R-SCHED-140` for #1605's
rows, and no open pull request names an `R-SCHED` id above 131.

- **The excluded paths.** `### R-SCHED-141` lists three whole candidate paths, one per measured layout, each as the
  report measured it. Two are rooted at the unit's user's home directory, and Yarn's at `/tmp`. A placeholder stands
  for text within one segment, and every other part is literal. A path sharing segments with one but matching none
  is no excluded path, so `<dir>/pnpm/dlx/node_modules/@williacj/rigger` meets row 7.
- **`R-SCHED-142`** keeps `R-SCHED-105`'s definition and adds a third condition: the candidate's path is none of the
  excluded paths.
- **`### R-SCHED-141`** keeps `### R-SCHED-98`'s cells, with the `_npx` column widened to "`_npx`, or an excluded
  path".
- **`### R-SCHED-143`** keeps the eight orders and their numbers. Row 5's condition becomes "an `_npx` segment, or an
  excluded path". Row 2's Examples name `yarn dlx`'s path once gone, and row 8's name the runners' own commands and
  shims. Row 7's Examples drop the one-off runners, and add a package sharing segments with an excluded path.
- **The closing paragraph** says the excluded paths are the measured layouts and nothing else. It puts out of scope
  whether an unmeasured layout should fail the line, and restates nothing the report owns.

The first draft said the measured caches lay where each runner's defaults put them. The report does not establish
that for Yarn: why run 0042's project used a local cache is unmeasured ("Where Yarn's local cache and mirror live").
The head drops the claim, and the list of measured segments the first draft added under `### R-SCHED-141`.

### Each named row, kept or withdrawn

The test is whether the edit changes what must be true of Rigger, read across the whole document. A witness is a
case whose required outcome differs between the base and the head.

| Id | Kept or withdrawn | Why |
|---|---|---|
| `R-SCHED-98` | withdrawn, replaced by `R-SCHED-141` | its table's `_npx` column widens. Witness: PW with the target strictly beneath its candidate and not holding the program fails with the shared-tree fault at the base, and names none at the head |
| `R-SCHED-105` | withdrawn, replaced by `R-SCHED-142` | PW's and BW's candidates are installed Rigger packages at the base and not at the head |
| `R-SCHED-106` | withdrawn, replaced by `R-SCHED-144` | its text is unchanged, but "that package" no longer exists for PW or BW, so the cases in which it holds shrink. Witness as for `R-SCHED-98` |
| `R-SCHED-120` | kept | only its citation moves to `R-SCHED-142`. The nearest directory it names is the candidate, defined by the same three segments, so no case changes |
| `R-SCHED-121` | kept | as `R-SCHED-120` |
| `R-SCHED-122` | withdrawn, replaced by `R-SCHED-143` | row 5 widens. Witness: PW and BW move from row 7, "does not hold", to row 5, "holds". YW outside Yarn stays at row 2 in both. YW resolved through the zip moves from row 7 to row 3, 4 or 5 |
| `R-SCHED-123` | kept | unchanged condition |
| `R-SCHED-124` | kept | unchanged condition |
| `R-SCHED-125` | kept | unchanged condition |
| `R-SCHED-126` | kept | only its citation moves, for the same candidate, as `R-SCHED-120` |
| `R-SCHED-127` | withdrawn, replaced by `R-SCHED-145` | read through the definition, it now holds for PW and BW, where it did not at the base |
| `R-SCHED-128` | withdrawn, replaced by `R-SCHED-146` | the line passes in fewer cases. Witness: host P below passes at the base and fails at the head |
| `R-SCHED-129` | withdrawn, replaced by `R-SCHED-147` | the line neither passes nor fails in fewer cases. Witness: host P with only the stop timeout unreadable gives a neutral line at the base, under `R-SCHED-81` |
| `R-SCHED-130` | withdrawn, replaced by `R-SCHED-148` | it governs more cases. Witness: PW inside the target names one fault at the base, and two at the head |
| `R-SCHED-131` | withdrawn, replaced by `R-SCHED-149` | `R-SCHED-83` fails the line in more cases. Witness: host P with only the stop timeout unreadable fails at the head, naming the layout fault and the unread value |

`R-SCHED-72`, `R-SCHED-81` and `R-SCHED-83` keep their own text, and only their changed continuations take new ids,
as #1649 did with them. `R-SCHED-97` and `R-SCHED-104` are unchanged. No live row cites a withdrawn id
(`git grep -E 'R-SCHED-(98|105|106|122|12[7-9]|13[01])\b'` at the head, over `docs/spec/requirements.md`,
`README.md` and `docs/spec/decisions/`, prints nothing).

### Items 10 to 13 at the head

Each path below has a readable `package.json` naming `"@williacj/rigger"`, so it passes rows 1 to 4 and 6. It meets
row 5 only where its candidate's whole path is an excluded path. For each, that needs `<project>` or `<prefix>` to be
a directory inside one of the three caches, at one exact depth.

| Item | Path | Meets row 5 only where | Otherwise |
|---|---|---|---|
| 10 | `<project>/node_modules/@williacj/rigger` | `<project>` is `<home>/.cache/pnpm/dlx/<hash>/<stamp>/node_modules/.pnpm/<entry>`, `<home>/.bun/install/cache/.bunx-<uid>/@williacj/rigger@<spec>`, or `/tmp/xfs-<id>/dlx-<pid>/.yarn/cache/<archive>.zip` | row 7, does not hold |
| 11 | `<prefix>/lib/node_modules/@williacj/rigger` | `<prefix>/lib` is the first of those, with `lib` as its `<entry>` | row 7, does not hold |
| 12 | `<project>/node_modules/.pnpm/<entry>/node_modules/@williacj/rigger` | `<project>` is `<home>/.cache/pnpm/dlx/<hash>/<stamp>`, which is the dlx cache itself | row 7, does not hold |
| 13 | `<prefix>/bin/rigger` linking into one of those | its link target is such a path | row 7, does not hold |

Every project or prefix outside those three caches therefore meets row 7. That covers every path a judge probed in
round 1, `/srv/.bunx-notes/work`, `/srv/pnpm/dlx/work` and `/opt/xfs-work/dlx-client` among them.

### Each id this card adds or changes, and one outcome it requires

Host P is on Linux or WSL2. `rigger.service` is loaded and enabled, lingering is on, and its stop timeout is at
least the exit bound. The unit has not failed at the start limit, and `rigger doctor` reads every value `R-SCHED-73`
lists. Its program's real path is PW's row (c), under the unit's user's home directory. The target is a separate
repository, neither inside nor containing that home directory's `.cache`. Host G is host P, except that the program
lies in a valid global install, `<prefix>/lib/node_modules/@williacj/rigger`, outside every excluded path.

| Id | One outcome of `rigger doctor`'s unit line it requires |
|---|---|
| `R-SCHED-141` | as host P with the target strictly beneath the candidate's root and not holding the program, the line names no shared-tree fault, and fails naming only that the program lies in no installed Rigger package |
| `R-SCHED-142` | on host P, the line fails, naming that the program lies in no installed Rigger package, because the candidate is at an excluded path; on host G, the line passes |
| `R-SCHED-143` | on host P, the line fails and names that the unit's program lies in no installed Rigger package (row 5) |
| `R-SCHED-144` | as host G with the target strictly beneath the package's root and not holding the program, the line fails naming that the program and the target share a tree |
| `R-SCHED-145` | on host P, the line fails naming that the program lies in no installed Rigger package; on host G, the line names no such fault |
| `R-SCHED-146` | on host P, the line does not pass; on host G, it passes |
| `R-SCHED-147` | as host P with only the stop timeout unreadable, the line fails, and is not one that neither passes nor fails |
| `R-SCHED-148` | as host P with the target containing the home directory's `.cache`, the line fails naming `R-SCHED-97`'s fault and `R-SCHED-143`'s, each once |
| `R-SCHED-149` | as host P with only the stop timeout unreadable, the line fails naming the layout fault and the unread stop timeout |
| `R-SCHED-120` | as host P with the candidate's `package.json` unparsable, the line fails naming why it could not be read or parsed (row 3), and not the layout fault |
| `R-SCHED-121` | as host P with that `package.json` parsing to `null`, the line fails naming why the package's name could not be read (row 4) |
| `R-SCHED-126` | as `R-SCHED-120`'s outcome: the line does not name the layout fault where row 3 or 4 holds |

**Item 15, a reading to check.** The excluded paths root two layouts at the unit's user's home directory. A program
meets one only where that directory is an ancestor of its real path, so the condition still reads the real path and
its ancestors. It takes one fact from outside them: which ancestor is that home directory. If the owner reads item 15
as barring that fact, the alternative is to drop the root. That would admit a relocated cache ending in the same
segments, which the report did not measure.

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
| the row "two or more distinct faults, as `R-SCHED-130` counts them" | cite `R-SCHED-148` |
| the row citing "`R-SCHED-83`, `R-SCHED-131`" | cite `R-SCHED-83` and `R-SCHED-149` |
| the row citing "`R-SCHED-81`, `R-SCHED-129`" | cite `R-SCHED-81` and `R-SCHED-147` |

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each exit 0. `npm run matrix`
rewrote `docs/derived/test-matrix.md`, swapping each withdrawn id for its replacement, each a gap. A second run
left it unchanged. The new rows are claimed by the change card cut from them after ratification (`D17` rule 6.1).
