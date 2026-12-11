ABOUTME: Records how card 1713, which superseded 1671, was decided from spike #1700's measurements: the measured
`pnpm dlx`, `yarn dlx` and `bunx` layouts keep their outcome on `rigger doctor`'s systemd unit line, and
`### R-SCHED-141`, replacing `### R-SCHED-122`, names them as decided.

# The unit's line, and the measured `pnpm dlx`, `yarn dlx` and `bunx` layouts

Card #1713 asks, from spike #1700's measurements alone, whether `rigger doctor`'s line for `rigger.service` fails
where the unit's program lies in a layout `pnpm dlx`, `yarn dlx` or `bunx` leaves. The measurement is
`docs/spikes/one-off-runner-layouts.md`, merged as PR #1702. The merge base is `origin/main` `b29889a2`, where
`### R-SCHED-122` reads as #1649 merged it. Done means every acceptance item of #1713 met at the head. #1713 superseded #1671 after PR #1709 reached the three-round cap, and holds #1671's acceptance unchanged.

**This delta is a proposal.** It binds only once the owner's sound marker is written on its pull request and that
pull request merges (`docs/spec/requirements.md`, preamble).

## How it got here

Rounds 1 and 2 on PR #1709 proposed that the measured layouts fail the line. Round 1's draft excluded them by bare
path segments, and round 2's by whole cache paths rooted at the unit's user's home directory. Judges in both rounds
found ordinary installs that items 10 to 13 protect moved to a failing row. They also found that rooting at the
home directory reads an input item 15 does not allow. The owner then ruled on #1671 that the measured layouts do not
fail the line, and #1713 carries that ruling ([1671#issuecomment-7631064224](https://github.com/williacj/rigger/issues/1671#issuecomment-7631064224)).
The head carries that ruling, and none of the earlier rounds' rows. Round 3 on PR #1709 accepted the outcome and found the wording below too wide; the fixes are in `docs/journal/2026-12-11-1411-1713-measured-examples-only.md`.

## What the report measured, against the table at the merge base

The report runs three cells on W, which stands for Linux on that card; its "Hosts and versions" says which WSL2
distribution each cell ran on. PW rests on entry 0012, YW on entry 0042 and BW on entry 0017. YW's runs 0013 and 0015 are exploratory, and nothing below rests on them.

| Cell | The report's cell | Order of `### R-SCHED-122` the measured real path meets | Matches row 7's Examples at the base? |
|---|---|---|---|
| PW, `pnpm dlx` 12.28.0 | "PW, `pnpm dlx`, entry 0012", row (c): a regular file whose candidate's `package.json` names `"@williacj/rigger"`, with no `_npx` segment | 7, does not hold | yes: row 7's Examples name `pnpm dlx` |
| YW, `yarn dlx` 4.19.0 | "YW, `yarn dlx`, entry 0042", row (c): a file inside a zip archive. `readlink -e` could not resolve it while Rigger ran | 2, outside Yarn's process: its real path cannot be resolved, so the line fails as `R-SCHED-99` gives | no: row 7's Examples name `yarn dlx`, which meets row 2 |
| BW, `bunx` 1.4.5 | "BW, `bunx`, entry 0017", rows (b) and (c): a link resolving into a candidate whose `package.json` names `"@williacj/rigger"`, with no `_npx` segment | 7, does not hold | yes: row 7's Examples name `bunx` |

Inside Yarn's process, the real-path read was measured: Yarn's file-system patch returned YW's path unchanged
(entry 0042). The later read of the candidate's `package.json` through the zip is unmeasured (the report, "What #1671 must not assume"). The head names no
outcome for that case in any Example. It meets whichever row the table's conditions give.

Every row the report records, checked against the first matching row of the table at the base and at the head,
which give the same order:

| Cell | Row (a), the runner's command | Row (b) | Row (c) |
|---|---|---|---|
| PW | 8: its real path has no candidate | 8: the shim's real path has no candidate | 7 |
| YW | 8: its real path has no candidate | 8 where its path resolves, with no candidate; 2 where it does not. The report holds when each held | 2, read outside Yarn's process |
| BW | 8: its real path has no candidate | 7: the link resolves into the candidate row (c) records | 7 |

## What it recommends

**No measured layout fails the line beyond what the base table gives it.** `pnpm dlx` and `bunx` stay at row 7,
"does not hold". `yarn dlx` stays at row 2, where the line already fails as `R-SCHED-99` gives.

**Why.** No path test within this card's inputs separates those caches from the ordinary installs items 10 to 13
protect. Two judge rounds showed it, and the owner ruled on that ground
([1671#issuecomment-7631064224](https://github.com/williacj/rigger/issues/1671#issuecomment-7631064224)).

The eviction evidence the earlier rounds leaned on is narrower than a general risk:

- **`pnpm dlx`.** `pnpm store prune` deletes a dlx entry once it has expired. The report measured this with the
  age forced to 0, `pnpm_config_dlx_cache_max_age=0` (entry 0028). Under that setting, a rerun wrote a new entry
  and left the first run's row (c) in place. The prune that followed then removed it. The default expiry is 1440
  minutes, documented, and the passive expiry at that default is unmeasured.
- **`bunx`.** `bun pm cache rm` removed BW's row (c) (entry 0029). Pruning by age is documented and unmeasured.
- **`yarn dlx`.** The report holds what run 0042 left after exit ("Whether row (c)'s real path survives"). Row 2
  already fails the line for its path read outside the run's process.

**What would reverse it.** An observed unit broken by a cache eviction, as the owner's ruling names.

## What changed in the register

Only `### R-SCHED-122`'s Examples and its closing paragraph change. At the base, its closing paragraph put "whether
other caches should fail the line" out of scope. The head decides the measured layouts, which moves them into scope.
Under the preamble that edit withdraws `R-SCHED-122` and allocates a new id. `R-SCHED-141` is the first free id:
`docs/proposals/temporal-rows.md` pins `R-SCHED-132` to `R-SCHED-140` for #1605's rows, and no open pull request
names an `R-SCHED` id above 131.

- **Row 2's Examples** name the `yarn dlx` `rigger`, its path read outside the run's process, as the report
  measured it. The register restates none of the report's archive or cleanup facts.
- **Row 7's Examples** replace "a one-off run cache other than npm's" with the `pnpm dlx` and `bunx` layouts the
  report measured. They name no `yarn dlx` case: its in-process real-path read was measured, and the `package.json` read after it
  was not.
- **Row 8's Examples** add the runners' own commands and the shims the report measured, Yarn's read during the run.
- **The closing paragraph** keeps the base's candidate clause, now qualifying row 7 alone. It says each measured
  layout meets the table's first matching row, summarizes no outcome per layout, and puts out of scope only whether
  a layout the report did not measure should fail the line.

No condition and no outcome of any row changes, so every program meets the same order at the head as at the base.
`R-SCHED-128` to `R-SCHED-131` gain `R-SAFE-5` in `from`, beside `D39`, since they cite a row resting on it. A
change to `from` is no change to what must be true.

### Each named row, kept or withdrawn

The test is whether the edit changes what must be true of Rigger, read across the whole document.

| Id | Kept or withdrawn | Why |
|---|---|---|
| `R-SCHED-98` | kept | unchanged, with its table |
| `R-SCHED-105` | kept | unchanged definition |
| `R-SCHED-120` | kept | unchanged |
| `R-SCHED-121` | kept | unchanged |
| `R-SCHED-122` | withdrawn, replaced by `R-SCHED-141` | its table's closing paragraph moves the measured layouts from out of scope to decided |
| `R-SCHED-123` to `R-SCHED-127` | kept | unchanged conditions, now under `R-SCHED-141` |
| `R-SCHED-128` | kept | only its citation moves to `R-SCHED-141`. `R-SCHED-141` names a fault in exactly the cases `R-SCHED-122` did, so the line passes in the same cases |
| `R-SCHED-129` | kept | as `R-SCHED-128`: the line neither passes nor fails in the same cases |
| `R-SCHED-130` | kept | as `R-SCHED-128`: the same faults are counted |
| `R-SCHED-131` | kept | as `R-SCHED-128` |

No live row cites `R-SCHED-122` (`git grep -E 'R-SCHED-122\b'` at the head, over `docs/spec/requirements.md`,
`README.md` and `docs/spec/decisions/`, prints nothing).

### Items 10 to 13 at the head

Row 7's condition and the rows above it are the base's, unchanged. So each path below meets row 7, "does not
hold", wherever its `package.json` names `"@williacj/rigger"` and its candidate's path has no `_npx` segment.

| Item | Path | Order at the head |
|---|---|---|
| 10 | `<project>/node_modules/@williacj/rigger` | 7 |
| 11 | `<prefix>/lib/node_modules/@williacj/rigger` | 7 |
| 12 | `<project>/node_modules/.pnpm/<entry>/node_modules/@williacj/rigger` | 7 |
| 13 | `<prefix>/bin/rigger` linking into one of those | 7, by its real path |

### Each id this card adds or changes, and one outcome it requires

Host P is on Linux or WSL2. `rigger.service` is loaded and enabled, lingering is on, and its stop timeout is at
least the exit bound. The unit has not failed at the start limit, and `rigger doctor` reads every value `R-SCHED-73`
lists. Its program's real path is PW's row (c), and the target is a separate repository, neither inside nor
containing the program's cache. Host Q is host P, except that the program lies in a git checkout with no candidate,
which meets row 8.

| Id | One outcome of `rigger doctor`'s unit line it requires |
|---|---|
| `R-SCHED-141` | on host P, the line names no fault for the program's layout, and passes; on host Q, it fails naming that the unit's program lies in no installed Rigger package |
| `R-SCHED-128` | on host P, the line passes; on host Q, it does not |
| `R-SCHED-129` | as host P with only the stop timeout unreadable, the line neither passes nor fails, and names the unread value |
| `R-SCHED-130` | as host Q with the target containing the checkout, the line fails naming `R-SCHED-97`'s fault and `R-SCHED-141`'s, each once |
| `R-SCHED-131` | as host Q with only the stop timeout unreadable, the line fails naming the layout fault and the unread stop timeout |

## `ARCHITECTURE.md`, and #1706

Read at `b29889a2`, in "The systemd user unit, on Linux and WSL2, experimentally", "`doctor`'s check". No order
number changes, and `R-SCHED-122` is the only withdrawn id it cites.
[#1706](https://github.com/williacj/rigger/issues/1706) is the structure card that carries each change below. This
card edits no line of `ARCHITECTURE.md`.

| Sentence or table row | Change it needs |
|---|---|
| "A row cites a row of `### R-SCHED-122` by its number in that table's first-match order." | cite `### R-SCHED-141` |
| the row "the unit's program meeting row 5, 6 or 8 of `### R-SCHED-122`, whatever the target (`R-SCHED-122`)" | cite `### R-SCHED-141` and `R-SCHED-141` |
| the row "the unit's program meeting row 5, 6 or 8 of `### R-SCHED-122`, and lying inside the target", naming "`R-SCHED-122`'s fault" | cite `### R-SCHED-141`, and name `R-SCHED-141`'s fault |

## Checks at the head

`npm run lint:spec-style`, `npm run check:references` and `npm run check:ids` each exit 0. `npm run matrix`
rewrote `docs/derived/test-matrix.md` once, swapping `R-SCHED-122` for `R-SCHED-141`, a gap. A second run left it
unchanged. The change card cut from the ratified row claims it (`D17` rule 6.1).
