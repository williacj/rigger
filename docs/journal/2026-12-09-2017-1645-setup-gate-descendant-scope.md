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
  the R-GATE tables in the order their rows stand. Its rows are tried in order and the first that
  applies decides, so each process meets exactly one. Each case's conditions are columns, one to a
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

The new rows, numbered in table order for the mapping below:

| # | Row | Scope |
|---|---|---|
| T1 | descends from no dispatch, holds a dispatch's mark | out |
| T2 | descendant holding its own dispatch's mark | in |
| T3 | descendant holding another dispatch's mark | in |
| T4 | replaced; a local record places the process or a live ancestor | in |
| T5 | replaced; no worktree of the run's repository holds the dispatching engine's record | out |
| T6 | replaced; neither placed; a read showed it, Rigger's write of it failed, its parent has exited | out |
| T7 | replaced; a local record places only an ancestor that is not live | out |
| T8 | replaced; a local record places nothing of it | out |

For a descendant, the order makes these a partition. The mark decides T2 and T3. Of the
replaced, placement of the process or a live ancestor decides T4. The rest fall to T5 if the
run's repository lacks the engine's record, then to T6 on the failed write, then to T7 on an
exited ancestor. Whatever remains has nothing placed, which is T8.

## Each row against `### R-STATE-29 — A dispatch's descendants`

That table's rows, by number, with S0 for the case it holds no row for:

| # | Its row | Scope for ending |
|---|---|---|
| S0 | never left its dispatch's process group, so that table holds no row for it | — |
| S1 | a read showed it while its parent was in the group or descended from the dispatch | in |
| S2 | the same, and the next start confirms it after Rigger's exit ran past `R-STATE-28`'s time | in |
| S3 | the same, Rigger recorded it, and the next start confirms it after Rigger was killed outright | in |
| S4 | the same, and the next start cannot confirm the process at that pid is the one recorded | out |
| S5 | the same, and Rigger had not yet recorded it when it was killed outright | out |
| S6 | no read showed it, and a read failed | out |
| S7 | no read showed it, and no read failed | out |
| S8 | it started after the last read before Rigger ended the group | out |

The two tables answer different questions. The S rows classify a process by how Rigger ends its
dispatch, over the whole dispatch. The T rows classify one run by what holds as it starts. So a
process in one S row can meet different T rows at different runs, for example before and after
Rigger writes its record. The mapping below lists every T row a process of each S row can meet.

Three premises decide it. The mark, and whether the run's repository holds the engine's record,
are independent of what the reads showed, so T2, T3 and T5 are open to every S row. A local
record that names the dispatch's process group places every process still in it, so S0 meets T4
whenever one does. Rigger writes a process into a record only after a read showed it with its
parent in the group or descended from the dispatch, so S6 to S8 never meet T6.

| S row | T rows a replaced-environment process of it can meet, beyond T2, T3 and T5 |
|---|---|
| S0 | T4 where a local record names its group; where none does, T6, T7 or T8 |
| S1 to S5 | T4 where its own record was written before the run, or a live ancestor is placed; otherwise T6 where its write failed and its parent has exited, else T7 where an exited ancestor is placed, else T8 |
| S6 to S8 | T4 where a live ancestor is placed; otherwise T7 where an exited ancestor is placed, else T8 |

Read per T row, as the card asks:

| T row | `### R-STATE-29 — A dispatch's descendants` rows its process falls under |
|---|---|
| T1 | none. It is no descendant as `R-STATE-29`'s row defines descent, because no parent of it was ever in a dispatch's process group or descended from one. `R-GATE-22` never bound it, and `R-GATE-76` does not either |
| T2 | S0 to S8 |
| T3 | S0 to S8 |
| T4 | S0 where a local record names its group; S1 to S5 where its own record was written before the run; S0 to S8 through a placed live ancestor |
| T5 | S0 to S8 |
| T6 | S1 to S5; S0 where no local record names its group |
| T7 | S1 to S8; S0 where no local record names its group |
| T8 | S1 to S8; S0 where no local record names its group |

I checked this against the table row by row. No narrower out row (T6, T7) includes a case the
general row T8 excludes. Each S row's entries above agree with each T row's entries here.

The S rows `R-STATE-29` keeps in for ending, S1 to S3, can each meet an out row here. Two cases:
the run starts before Rigger writes the process's record, or the record exists only in another
repository. Rigger still ends such a process; `rigger setup-gate` does not refuse its run.

## For the architect

No case the new table keeps in scope is one the descent check misses, so the check needs no
structural change. The first test, the mark, covers T2 and T3. The second test, a record in a
worktree of the verb's repository placing the verb's process or an ancestor its parent walk
reaches, covers T4 exactly. The cases the check cannot see are all marked out:

- the first escaping case in `ARCHITECTURE.md`, "Whether the CLI's own process descends from a
  dispatch" ("no record the verb reads places it") is T8, or T7 where only an exited ancestor is
  placed;
- the second (a read showed it, the write failed, its parent exited) is T6;
- the third (a repository holding no record of the dispatching engine) is T5;
- a process whose only placed ancestor has exited, which the parent walk cannot reach, is T7.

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

- **T2, own mark.** A dispatch's command starts a process that leaves the dispatch's process
  group, and its parent exits. That process runs the verb with its environment as inherited. A
  failing run: the verb proceeds because no live ancestor is in the group.
- **T3, another dispatch's mark.** A descendant of one dispatch runs the verb with an environment
  holding a second dispatch's mark and not its own. A failing run: the verb proceeds because the
  mark names a dispatch other than the one the process descends from.
- **T4, the process itself placed.** A dispatch's command starts a process with its environment
  emptied, which runs the verb while in the dispatch's process group. A second case has the
  process leave the group after a read showed it, with the record holding it. A third runs it
  after Rigger has ended that dispatch and recorded the process as not ended. A failing run: any
  of the three proceeds.
- **T4, only a live ancestor placed.** A dispatch's command starts a child that stays in the
  dispatch's process group and stays alive. The child starts a grandchild with its environment
  emptied, which leaves the group at once and runs the verb before any read can show it. No
  record names the grandchild, so its live, recorded parent is the only evidence of descent. A
  failing run: the verb proceeds, as a check that looks up only its own process would let it.

## What this leaves open

- **Whether to keep any escaping case in.** T6 and T7 are the ones nearest the line. Keeping T6
  in would need the verb to ask the running engine. Keeping T7 in would need Rigger to keep each
  process's original parent where the verb can read it. The owner may prefer either; this
  proposal argues against both above.
- **A non-descendant holding a dispatch's mark.** The structure refuses it today, by its first
  test. The table leaves that refusal unbound either way, so changing it needs no new row.
