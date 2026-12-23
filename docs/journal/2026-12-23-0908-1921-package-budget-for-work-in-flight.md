ABOUTME: Card #1921 raises `ARCHITECTURE.md`'s package line budget to 13,980 for the work in flight:
the lines measured, the estimates that are its premise, and why deletion cannot cover it.

# Raising the package budget for the work in flight

`main` holds 12,686 production lines against 12,730. PR #1887 alone adds 78, so CI's budget check
would fail with it merged. The raise is sized to the open pull requests and the cards named below, up
to the card workflow (#1600). Work these tables do not name is outside the premise.

## How the lines were counted

Each tree was archived with `git archive <commit>` into an empty directory, and
`node scripts/package-budget.mjs <directory>` was run on it, on 2026-12-23. The counter is the one at
`532ff91c38501e5429a317b981b20c8941199f8c`. Its file listing was summed by row:

- L0 is `src/substrate/`, L1 `src/execution/`, L2 `src/workflow/` without `gate.mjs`, L3
  `src/scheduling/` and L5 `src/observation/`.
- The gate is `src/workflow/gate.mjs`.
- L6 is `src/improvement/`, which does not exist at any commit counted.
- The CLI and config row is `src/cli/` and `src/config/`.

## Measured on `main`

At `532ff91c38501e5429a317b981b20c8941199f8c`:

| L0 | L1 | L2 | The gate | L3 | L5 | L6 | CLI and config | Total |
|---|---|---|---|---|---|---|---|---|
| 3,884 | 1,575 | 1,884 | 37 | 1,976 | 529 | 0 | 2,801 | 12,686 |

**L1 is already 145 over its old row of 1,430.** The owner ruled
"[Let C6 draw on the reserve](https://github.com/williacj/rigger/issues/1797#issuecomment-7920561849)"
when L1 measured 1,445, so the row stayed as it was while L1 stood above it. That ruling names C6's
growth alone. The other 130 lines came with PR #1778 (#1599), whose merge `b7769b76` took L1 from
1,445 to 1,575 by the same counter. L1's new row covers both.

## Measured in the open pull requests

Lines each adds, its head against that commit's merge base with `main`:

| PR | L0 | L1 | L2 | The gate | L3 | L5 | L6 | CLI and config | Total |
|---|---|---|---|---|---|---|---|---|---|
| #1887 | 1 | 1 | 71 | 5 | 0 | 0 | 0 | 0 | 78 |
| #1886 | 0 | 0 | 44 | 0 | 51 | 0 | 0 | 27 | 122 |
| #1841 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 105 | 106 |
| #1909 | 0 | 0 | 28 | 0 | 2 | 0 | 0 | 0 | 30 |
| #1776 | 16 | 0 | 0 | 0 | 143 | 0 | 0 | 0 | 159 |
| **All five** | 18 | 1 | 143 | 5 | 196 | 0 | 0 | 132 | 495 |

The commits counted. A later push or merge does not change these figures:

| PR | Head | Merge base with `main` |
|---|---|---|
| #1887 | `2d511b8e41afafd17907ecea14bc25407fe1393c` | `53bfcb73d7cf0664544d0235015cdddd1d115715` |
| #1886 | `8f1242d0d5924c238d42f51ed50fffc4beb544f9` | `81709dd85cc0b5042b6c308eba63b190586dc0eb` |
| #1841 | `e7c44974bbb0e7f321e372fd252c17554d86ffd8` | `f6e4a77ccdc70b8b7d40a3fa0e96488afd4b4c94` |
| #1909 | `2a0e49fb2e919c170ed5bff43d7be6a8f53c89c1` | `81709dd85cc0b5042b6c308eba63b190586dc0eb` |
| #1776 | `ccc7e84b1d6fea6354d869723fface6d6cc1645e` | `b671893126c416b08ec38e3a60a01dfce9c4ec06` |

## Estimated for the other cards

Every figure in this table is the proposer's judgment, not a measurement.

| Card | Lines, by row | Total | Basis, where one is recorded |
|---|---|---|---|
| #1600 | L3 270 | 270 | The v0 functions it restates measure 264, as the proposer counted them |
| #1797 and #1798 | CLI and config 137 | 137 | Card 1763's 110 and 50, less the 23 that #1911 spent |
| #1919 | L2 10, L3 15 | 25 | — |
| #1920 | L3 5, CLI and config 10 | 15 | — |
| #1891 | CLI and config 35 | 35 | — |
| #1893 | L1 25, L3 10 | 35 | — |
| #1664 and #1900 | L2 30 | 30 | — |
| #1898 | L0 10, CLI and config 10 | 20 | — |
| #1571 | L0 20, L2 10 | 30 | — |
| The code #1799's rows call for | L1 15, L2 45 | 60 | — |
| **All** | L0 30, L1 40, L2 95, L3 300, CLI and config 192 | 657 | |

## Each row holds its sum

| Row | Measured on `main` | The five PRs | Estimates | Sum | Row at the head | Spare |
|---|---|---|---|---|---|---|
| L0 | 3,884 | 18 | 30 | 3,932 | 3,960 | 28 |
| L1 | 1,575 | 1 | 40 | 1,616 | 1,620 | 4 |
| L2 | 1,884 | 143 | 95 | 2,122 | 2,130 | 8 |
| The gate | 37 | 5 | 0 | 42 | 50 | 8 |
| L3 | 1,976 | 196 | 300 | 2,472 | 2,480 | 8 |
| L5 | 529 | 0 | 0 | 529 | 550 | 21 |
| L6 | 0 | 0 | 0 | 0 | 60 | 60 |
| CLI and config | 2,801 | 132 | 192 | 3,125 | 3,130 | 5 |
| **Package** | **12,686** | **495** | **657** | **13,838** | **13,980** | **142** |

The measured columns are measurements and the estimates are judgments, so each sum is a judgment too.

## Why deletion cannot cover this

One unread line can go today: `BLOCKED_CODES` in `src/workflow/next-action.mjs`, which
`git grep -w BLOCKED_CODES -- src scripts test` finds only where it is declared. The rest of v0's path
for a card's work still runs every card. It stays until #1600 builds the workflow that replaces it,
and #1601 and #1602 delete what Temporal replaces.

## What lowers it again

#1602's pull request lowers L3's row and the package total, as "Budgets" now says. The raise should be
revisited if #1600 lands well away from 270 lines, or if #1602 is dropped.

## The check at this change

`npm run budget:package` exits 0. This card changes nothing under `src/`, so the count is `main`'s:

```text
 12686  production lines, against a budget of 13980
```
