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
  `R-GATE-22` bound every descendant `R-STATE-29`'s row defines. The new table marks three kinds
  of them out, so what must be true of Rigger changes, and the preamble's test gives a new id.
- `R-GATE-76` gives `R-GATE-22`'s outcomes only in the cases its table marks in. A run in a case
  the table marks out takes no outcome from it. Such a run refused for another reason, such as a
  missing key file or an App id that is not decimal digits, keeps that row's own reason, and
  `R-GATE-76` adds no descent reason to it. It cites `### R-GATE-76 — The dispatch descendants setup-gate refuses`,
  placed among the R-GATE tables in the order their rows stand.
- The table states each case's conditions as columns, so the failed-write case shows its four
  conditions one to a cell (spec-style rule 4).
- The citations of `R-GATE-22` in `### R-GATE-70 — The states setup-gate meets` (precedence rule 1
  and the descendant row) and `### R-GATE-73 — Creating the gate App` (its preamble sentence and
  the descendant row) now cite `R-GATE-76`. Nothing else in those tables changed. "A run
  `R-GATE-76` covers" now reads as a run in a case its table marks in.
- `R-GATE-72`, standing where `R-GATE-51` stood, cites no `R-GATE-22` at `c0122569` and is
  unchanged. It follows the new scope through the `R-GATE-70` table's descendant row, which it
  reads its refusals off. The coordinator ruled to proceed on that basis
  (1645#issuecomment-7572592562).

## The scope of each case, and why

The three cases the structure misses are all marked out. Keeping any one in would need the verb
to read what only a running engine holds, or what another repository holds. That is new
machinery for a guard `R-GATE-76` itself says is not a boundary: the dispatched agent can write
the same settings through `gh` (`R-SAFE-4`). Each out reason is stated in its row.

A record counts for the table only where Rigger keeps it in a worktree of the repository the run
is in. Without that bound, a descendant recorded by an engine working repository A, running the
verb in repository B, met both the record row (in) and the other-repository row (out), and the
in row decided. The descent check reads only B's worktrees, so it would have missed an in-scope
case. With the bound, that run meets only the out rows, as the check has it.

## Each row against `### R-STATE-29 — A dispatch's descendants`

That table holds only processes that left their dispatch's process group. Its rows, by number:

| # | Its row | Scope there |
|---|---|---|
| 1 | a read showed it while its parent was in the group or descended from the dispatch | in: ended |
| 2 | the same, and Rigger's next start confirms it, after Rigger's exit ran past `R-STATE-28`'s time | in |
| 3 | the same, Rigger recorded it, and the next start confirms it, after Rigger was killed outright | in |
| 4 | the same, and the next start cannot confirm the process at that pid is still the one recorded | out |
| 5 | the same, and Rigger had not yet recorded it when it was killed outright | out |
| 6 | no read showed it, and a read failed | out |
| 7 | no read showed it, and no read failed | out |
| 8 | it started after the last read before Rigger ended the group | out |

"Group" below means the descendant never left its dispatch's process group. That table has no
row for such a process, but `R-STATE-29`'s row still makes it a descendant.

| Row of the new table | Scope | Its process falls under |
|---|---|---|
| holds its own dispatch's mark | in | group, or any of rows 1 to 8. The mark does not depend on what the reads showed |
| holds another dispatch's mark | in | group, or any of rows 1 to 8, as above. Its own mark is then absent, so it also meets a replaced row, and the in row decides |
| replaced, a record places it | in | Where the record places the process itself: group, since a record names the dispatch's process group; or rows 1 to 4, where the read that showed it was written. Where a record places only an ancestor: group, or any of rows 1 to 8, since the ancestor's placement does not depend on what the reads showed of the process |
| replaced, no record places it | out | Rows 5 to 8, and row 1 where the write failed, each with no ancestor a record places. Rows 2 to 4 need Rigger to have recorded the process or confirmed it, so they do not apply. Group does not apply, because a record names the group |
| replaced, a read showed it, the write failed, parent exited | out | Row 1, where Rigger then ends the dispatch; row 2, where Rigger's exit then runs past its time; row 5, where Rigger is then killed outright |
| replaced, run where no worktree of its repository holds the dispatching engine's record | out | group, or any of rows 1 to 8. The repository the run is in decides the case, not the reads |
| descended from no dispatch, holding a dispatch's mark | out | none. It is no descendant as `R-STATE-29`'s row defines descent, because no parent of it was ever in a dispatch's process group or descended from one. `R-GATE-22` never bound it, and `R-GATE-76` does not either: the table leaves its refusal neither required nor forbidden |

## For the architect

No case the new table keeps in scope is one the descent check misses, so the check needs no
structural change. The three escaping cases in `ARCHITECTURE.md`, "Whether the CLI's own process
descends from a dispatch", are all marked out:

- the first ("no record the verb reads places it") is the new table's fourth row;
- the second (a read showed it, the write failed, its parent exited) is the fifth;
- the third (a repository holding no record of the dispatching engine) is the sixth.

The table's record bound matches the check's second test, which reads the record in the worktrees
of the repository the verb runs in. So the sentence there saying the check "does not cover every
descendant" `### R-STATE-29 — A dispatch's descendants` puts in scope stays true, but the gap now
lies outside the requirement's bound. The architect may want to cite `### R-GATE-76 — The
dispatch descendants setup-gate refuses` there.

`ARCHITECTURE.md` lines citing the withdrawn id, at `c0122569`:

| Line | Cites | Replacement |
|---|---|---|
| 2258 | `R-GATE-22` ("`R-GATE-22` has `setup-gate` refuse in a process descended from a dispatch") | `R-GATE-76` |
| 2291 | `R-GATE-22` ("The dispatched agent can write the settings through `gh` regardless") | `R-GATE-76` |

## What a test claiming `R-GATE-76` asserts

Each in-scope row is a run of `rigger setup-gate` that must write no setting, say it refuses
because its process descends from a dispatch, and exit non-zero. A run that writes any setting,
exits 0, or names no descent fails the row.

- **Own mark.** A dispatch's command starts a process that leaves the dispatch's process group,
  and its parent exits. That process runs the verb with its environment as inherited. A failing
  run: the verb proceeds because no live ancestor is in the group.
- **Another dispatch's mark.** A descendant of one dispatch runs the verb with an environment
  holding a second dispatch's mark and not its own. A failing run: the verb proceeds because the
  mark names a dispatch other than the one the process descends from.
- **Replaced, a record places the process itself.** A dispatch's command starts a process with
  its environment emptied, which runs the verb while in the dispatch's process group. A second
  case has the process leave the group after a read showed it, with the record holding it. A
  third runs it after Rigger has ended that dispatch and recorded the process as not ended. A
  failing run: any of the three proceeds.
- **Replaced, a record places only an ancestor.** A dispatch's command starts a child that stays
  in the dispatch's process group and stays alive. The child starts a grandchild with its
  environment emptied, which leaves the group at once and runs the verb before any read can show
  it. No record names the grandchild, so its recorded parent is the only evidence of descent. A
  failing run: the verb proceeds, as a check that looks up only its own process would let it.

## What this leaves open

- **Whether to keep the failed-write case in.** It is the one escaping case `### R-STATE-29 — A
  dispatch's descendants` puts in scope for ending. Keeping it in would need the verb to ask the
  running engine directly. The owner may prefer that; this proposal argues against it above.
- **A non-descendant holding a dispatch's mark.** The structure refuses it today, by its first
  test. The table leaves that refusal unbound either way, so changing it needs no new row.
