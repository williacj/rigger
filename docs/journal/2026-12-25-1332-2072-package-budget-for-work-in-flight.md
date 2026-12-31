ABOUTME: Card #2072 raises `ARCHITECTURE.md`'s package line budget to 14,740 for the work in flight:
the lines measured on `main` and in the open pull requests, and the estimates that are its premise.

# Raising the package budget to 14,740

`main` holds 13,712 production lines of 13,980, and its L0 row is 25 over. The open pull requests of six
cards bring the package to 14,344 as pushed, which fails CI's check. Work the table does not name is
outside the premise.

**Measured** rows are counts. **Judged** rows are estimates. A sum that includes a judged row is a
judgment too.

| Source | L0 | L1 | L2 | The gate | L3 | L5 | L6 | CLI and config | Total |
|---|---|---|---|---|---|---|---|---|---|
| Measured: `main` | 3,985 | 1,583 | 2,102 | 42 | 2,374 | 529 | 0 | 3,097 | 13,712 |
| Measured: #1569, PR #2069 | 52 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 52 |
| Measured: #2007, PR #2065 | 0 | 154 | 6 | 0 | 33 | 0 | 0 | 9 | 202 |
| Measured: #2005, PR #2059 | 27 | 11 | 7 | 0 | 37 | 0 | 0 | 0 | 82 |
| Measured: #1993, PR #2035 | 0 | 0 | 26 | 0 | 38 | 0 | 0 | 0 | 64 |
| Measured: #2042, PR #2061 | 19 | 0 | 0 | 0 | 72 | 0 | 0 | 0 | 91 |
| Measured: #1602, PR #2067 | 0 | 0 | 0 | 0 | 141 | 0 | 0 | 0 | 141 |
| **Sum, measured** | **4,083** | **1,748** | **2,141** | **42** | **2,695** | **529** | **0** | **3,106** | **14,344** |
| Judged: #2007, growth not yet pushed | 17 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 22 |
| Judged: #2005, growth not yet pushed | 1 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 5 |
| Judged: #2041 | 0 | 60 | 8 | 0 | 12 | 0 | 0 | 3 | 83 |
| Judged: #1919 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 10 |
| Judged: #1920 | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 20 | 40 |
| Judged: #2008 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 12 |
| Judged: #1664 | 0 | 0 | 30 | 0 | 0 | 0 | 0 | 0 | 30 |
| Judged: #2009 | 0 | 0 | 15 | 5 | 0 | 0 | 0 | 0 | 20 |
| Judged: #2071 | 8 | 0 | 20 | 0 | 20 | 0 | 0 | 0 | 48 |
| **Sum, all** | **4,109** | **1,813** | **2,214** | **47** | **2,773** | **529** | **0** | **3,129** | **14,614** |
| Row at the head | 4,130 | 1,830 | 2,230 | 50 | 2,800 | 550 | 10 | 3,140 | 14,740 |
| Spare | 21 | 17 | 16 | 3 | 27 | 21 | 10 | 11 | 126 |

## How the lines were counted

The counter is `scripts/package-budget.mjs` at `main`'s commit below, which `npm run budget:package`
runs. It was run on 2026-12-25 on a `git archive` of each commit, and its file listing was summed by row:

- L0 is `src/substrate/`, L1 `src/execution/`, L3 `src/scheduling/` and L5 `src/observation/`.
- The gate is `src/workflow/gate.mjs` alone, and L2 is the rest of `src/workflow/`.
- L6 is `src/improvement/`, which `main` does not have. The CLI and config row is `src/cli/` and `src/config/`.

`main` was counted at `db9bc8184d38c41fde3427dfec2ebe13a1c8b32b`. A pull request's lines are its head's
count less the count at that head's merge base with `main`. A later push or merge does not change them:

- #1569: head `d707b2f39474c71b825d6afe9bdd9d834b5fe429`, base `6aec84cd51c3023602923bba6a69b2f17b8619ce`.
- #2007: head `dd44d932483218392d2a42cf5f6367fcf110dcde`, base `1ae84cf1ab8f54b35cfe6694a0a764b650266f38`.
- #2005: head `0fa8cfbcca780ad8c68e78ad33728875c0eec498`, base `3008433ee4a02cd503ae4220ea9090e8158323e3`.
- #1993: head `3059e7e46e852ffde1eb6fa7b1fe81468c937f65`, base `1ae84cf1ab8f54b35cfe6694a0a764b650266f38`.
- #2042: head `d7624e83824a1522e184bcb30a369e7a93424a29`, base `1ae84cf1ab8f54b35cfe6694a0a764b650266f38`.
- #1602: head `7b990597a975b5a39172463e7f00984e309f2d64`, base `dc940671a7e8189d82fcafa59cd5a180ebbbc667`.

The six were added together, not merged together and counted.

## What the judgments rest on

- **Growth not yet pushed:** #2007 and #2005 each have later work the forge does not hold, so nobody
  else can check a count of it. The rows give what that work is expected to add to the pushed heads.
- **The seven cards:** the architect's estimates, from reading each card. #1664's 30 is the figure card
  #1921's journal entry gave it with #1900.
- **L3:** the row holds v0's path and the card workflow together. #2056 deletes v0's path and lowers it.
