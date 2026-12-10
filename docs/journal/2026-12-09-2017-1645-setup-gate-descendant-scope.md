ABOUTME: Records how card 1645 bounded which dispatch descendants `rigger setup-gate` refuses, what it withdrew, and what it hands the architect and the test that claims the new row.

# Which dispatch descendants `rigger setup-gate` refuses

Card 1645 asks for a scope on `R-GATE-22`, so that the row and the descent check #1585 placed
(`ARCHITECTURE.md`, "Whether the CLI's own process descends from a dispatch") agree. Read at
`origin/main` `c0122569`, which holds #1646's merge. Done means every acceptance item met at the
head, with `npm test` green.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull
request and that pull request merges (`D37` rules 4 and 7; `docs/spec/requirements.md`, preamble).


## What changed in the register

- `R-GATE-22` is withdrawn to `docs/spec/requirements-retired.md`, replaced by `R-GATE-76`.
  `R-GATE-22` bound every descendant `R-STATE-29`'s row defines. The new table marks several
  kinds of them out, so what must be true of Rigger changes, and the preamble's test gives a new
  id.
- `R-GATE-76` gives `R-GATE-22`'s outcomes only in the cases its table marks in. A run in a case
  the table marks out takes no outcome from it. Such a run refused for another reason, such as a
  missing key file or an App id that is not decimal digits, keeps that row's own reason, and
  `R-GATE-76` adds no descent reason to it.
- `R-GATE-76` cites `### R-GATE-76 — The dispatch descendants setup-gate refuses`, placed among
  the R-GATE tables in the order their rows stand. Every process that runs the verb meets at least
  one row, and the first row it meets decides its scope. Each case's conditions are columns, one to a
  cell (spec-style rule 4).
- The citations of `R-GATE-22` in `### R-GATE-70 — The states setup-gate meets` (precedence rule 1
  and the descendant row) and `### R-GATE-73 — Creating the gate App` (its preamble sentence and
  the descendant row) now cite `R-GATE-76`. Nothing else in those tables changed. "A run
  `R-GATE-76` covers" now reads as a run in a case its table marks in.
- `R-GATE-72`, standing where `R-GATE-51` stood, cites no `R-GATE-22` at `c0122569` and is
  unchanged. It follows the new scope through the `R-GATE-70` table's descendant row, which it
  reads its refusals off. The coordinator ruled to proceed on that basis
  (1645#issuecomment-7572592562).

## The scope, and why

A replaced-environment descendant is in only where a local record places the process itself, or
an ancestor still on its live parent chain. A local record is one Rigger keeps in a worktree of
the repository the run is in. Every other replaced-environment descendant is out. That is exactly
what the descent check can see: its second test reads the records in the worktrees of the
repository the verb runs in, and walks the parents a whole-table read lists from the verb's own
process (`ARCHITECTURE.md`, "Whether the CLI's own process descends from a dispatch").

Keeping more in would need the verb to read what only a running engine holds, what another
repository holds, or a parent chain the process table no longer shows. That is new machinery for
a guard `R-GATE-76` itself says is not a boundary: the dispatched agent can write the same
settings through `gh` (`R-SAFE-4`). Each out reason is stated in its row.

The new rows, numbered in table order:

| # | Row | Scope |
|---|---|---|
| T1 | descends from no dispatch, holds a dispatch's mark | out |
| T2 | descends from no dispatch, holds no dispatch's mark | out |
| T3 | descendant holding its own dispatch's mark | in |
| T4 | descendant holding another dispatch's mark | in |
| T5 | replaced; a local record places the process or a live ancestor | in |
| T6 | replaced; no worktree of the run's repository holds the dispatching engine's record | out |
| T7 | replaced; neither placed; a read showed it, Rigger's write of it failed, its parent has exited | out |
| T8 | replaced; a local record places one or more ancestors, none of them live, and not the process | out |
| T9 | replaced; a local record places nothing of it | out |

Every process meets at least one row, and the first it meets decides. I checked each combination
of the table's columns in turn:

- **Descent.** A process descends from no dispatch, or from one. With none, its environment
  holds a dispatch's mark (T1) or does not (T2).
- **A descendant's environment.** It holds its own dispatch's mark (T3), another dispatch's
  (T4), or none, which the table calls replaced. A mark that is absent, empty, or names no
  dispatch counts as none.
- **Placement, for a replaced environment.** A local record places the process or a live
  ancestor, or it places neither. Placing the process or a live ancestor decides T5.
- **The rest, for neither placed.** T6 takes the case where the run's repository lacks the
  dispatching engine's record. T7 takes the failed write with an exited parent. What a local
  record still places is then one or more ancestors that are not live, however many, which is T8,
  or nothing, which is T9.

Every combination therefore meets at least one row, and the first it meets decides. A descendant whose local record places two
ancestors, neither live, meets T8 first, unless Rigger's write of it failed and its parent has
exited, which T7 takes. T2 is the owner's
ordinary run.

## Each row against `### R-STATE-29 — A dispatch's descendants`

#1674 holds the mapping of `R-STATE-29`'s cases to this table's rows.

## For the architect

No case the new table keeps in scope is one the descent check misses, so the check needs no
structural change. The first test, the mark, covers T3 and T4. The second test, a record in a
worktree of the verb's repository placing the verb's process or an ancestor its parent walk
reaches, covers T5 exactly. The cases the check cannot see are all marked out:

- the first escaping case in `ARCHITECTURE.md`, "Whether the CLI's own process descends from a
  dispatch" ("no record the verb reads places it") is T9, or T8 where a record places only
  ancestors that are not live;
- the second (a read showed it, the write failed, its parent exited) is T7;
- the third (a repository holding no record of the dispatching engine) is T6;
- a process whose only placed ancestors are not live is T8. The live parent chain reaches none
  of them, whether they exited, sit above an ancestor that exited, or are alive off the chain, and
  whether or not the process's own parent is alive.

The architect may want to cite `### R-GATE-76 — The dispatch descendants setup-gate refuses` in
that section, where it says the check "does not cover every descendant".

`ARCHITECTURE.md` lines citing the withdrawn id, at `c0122569`:

| Line | Cites | Replacement |
|---|---|---|
| 2258 | `R-GATE-22` ("`R-GATE-22` has `setup-gate` refuse in a process descended from a dispatch") | `R-GATE-76` |
| 2291 | `R-GATE-22` ("The dispatched agent can write the settings through `gh` regardless") | `R-GATE-76` |

## What a test claiming `R-GATE-76` asserts

Each in-scope row is a run of `rigger setup-gate` that must write no setting, say it refuses
because its process descends from a dispatch, and exit non-zero. A run that writes any setting,
exits 0, or names no descent fails the row.

- **T3, own mark.** A dispatch's command starts a process that leaves the dispatch's process
  group, and its parent exits. That process runs the verb, with its environment as inherited, in a
  repository none of whose worktrees holds a record of the dispatching engine. So no local record
  places it or any ancestor of it, and only its mark can refuse it. A failing run: the verb
  proceeds once the mark is not read.
- **T4, another dispatch's mark.** The same fixture, except that the process's environment holds
  a second dispatch's mark and not its own. Again no local record places it or any ancestor of it.
  A failing run: the verb proceeds because the mark names a dispatch other than the one the
  process descends from, or once the mark is not read.
- **T5, only the process itself placed.** A dispatch's command starts a process with its
  environment emptied, which leaves the group, is shown by a read and held by the record. Its
  parent then exits, so no live ancestor is placed. A second case runs it after Rigger has ended
  that dispatch and recorded the process as not ended, its parent having exited. A failing run:
  the verb proceeds, as a check that reads only ancestors would let it.
- **T5, only the direct parent placed.** A dispatch's command starts a child that stays in the
  dispatch's process group and stays alive. The child starts a grandchild with its environment
  emptied, which leaves the group at once and runs the verb before any read can show it. A failing
  run: the verb proceeds, as a check that looks up only its own process would let it.
- **T5, only a more distant live ancestor placed.** As the last case, except that the child
  first starts an intermediate process that leaves the group at once and stays alive, and that
  intermediate starts the process running the verb. No record names the intermediate or the
  process, so the live child two steps up is the only evidence. A failing run: the verb proceeds,
  as a check that looks only at its own process and its direct parent would let it.

## What this leaves open

- **Whether to keep any escaping case in.** T7 and T8 are the ones nearest the line. Keeping T7
  in would need the verb to ask the running engine. Keeping T8 in would need Rigger to keep each
  process's original parent where the verb can read it. The owner may prefer either; this
  proposal argues against both above.
- **A non-descendant holding a dispatch's mark.** The structure refuses it today, by its first
  test. The table leaves that refusal unbound either way, so changing it needs no new row.
