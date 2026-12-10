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
  `R-GATE-22` bound every descendant `R-STATE-29`'s row defines. The new table marks three of
  them out, so what must be true of Rigger changes, and the preamble's test gives a new id.
- `R-GATE-76` says the same as `R-GATE-22` did, for the cases its table marks in. It cites
  `### R-GATE-76 — The dispatch descendants setup-gate refuses`, placed among the R-GATE tables
  in the order their rows stand.
- The citations of `R-GATE-22` in `### R-GATE-70 — The states setup-gate meets` (precedence rule 1
  and the descendant row) and `### R-GATE-73 — Creating the gate App` (its preamble sentence and
  the descendant row) now cite `R-GATE-76`. Nothing else in those tables changed.
- `R-GATE-72`, standing where `R-GATE-51` stood, cites no `R-GATE-22` at `c0122569` and is
  unchanged. It follows the new scope through the `R-GATE-70` table's descendant row, which it
  reads its refusals off. The coordinator ruled to proceed on that basis
  (1645#issuecomment-7572592562).

## The scope of each case, and why

The three cases the structure misses are all marked out. Keeping any one in would need the verb
to read what only a running engine holds, or what another repository holds. That is new
machinery for a guard `R-GATE-76` itself says is not a boundary: the dispatched agent can write
the same settings through `gh` (`R-SAFE-4`). Each out reason is stated in its row.

| Row of the new table | Scope | `### R-STATE-29 — A dispatch's descendants` rows its process falls under |
|---|---|---|
| a descendant holding its own dispatch's mark | in | any row, by what the reads showed; or none, where it never left its dispatch's process group, since that table holds only processes that left it |
| a descendant holding another dispatch's mark | in | any row, as above. The process descends from one dispatch and carries another's mark, as where a dispatch's command hands its environment to a process another dispatch started |
| replaced, a record places it or an ancestor, ended or not | in | where the record places the process itself: the rows beginning "a read showed it" that leave it recorded (the first four). Where the record places only an ancestor: any row, the "no read showed it" rows included, or none where it never left the group |
| replaced, no record places it or an ancestor | out | the rows beginning "no read showed it" (both), "it started after the last read", and "the same, and Rigger had not yet recorded it" |
| replaced, a read showed it, the write failed, parent exited | out | the first row, "a read showed it while its parent was in the dispatch's process group" |
| replaced, run in a repository none of whose worktrees holds the dispatching engine's record | out | any row, by what the reads showed; the repository the verb runs in decides the case, not the reads |
| descended from no dispatch, holding a dispatch's mark | out | none. It is no descendant as `R-STATE-29`'s row defines descent, because no parent of it was ever in a dispatch's process group or descended from one. `R-GATE-22` never bound it, and `R-GATE-76` does not either: the row leaves its refusal neither required nor forbidden |

Overlaps are settled in the table: a row marked in decides over one marked out. The case it
matters for is a descendant holding another dispatch's mark, whose own mark is therefore absent,
so it also meets a replaced row. It is refused.

## For the architect

No case the new table keeps in scope is one the descent check misses, so the check needs no
structural change. The three escaping cases in `ARCHITECTURE.md`, "Whether the CLI's own process
descends from a dispatch", are all marked out:

- the first ("no record the verb reads places it") is the new table's fourth row;
- the second (a read showed it, the write failed, its parent exited) is the fifth;
- the third (a repository holding no record of the dispatching engine) is the sixth.

So the sentence there saying the check "does not cover every descendant" `### R-STATE-29 — A
dispatch's descendants` puts in scope stays true, but the gap is now inside the requirement's
bound. The architect may want to cite `### R-GATE-76 — The dispatch descendants setup-gate
refuses` there.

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
- **Replaced, a record places it or an ancestor.** A dispatch's command starts a process with its
  environment emptied, which runs the verb while in the dispatch's process group. A second case
  has the process leave the group after a read showed it, with the record holding it, and a third
  runs it after Rigger has ended that dispatch and recorded the process as not ended. A failing
  run: any of the three proceeds.

## What this leaves open

- **Whether to keep the failed-write case in.** It is the one escaping case `### R-STATE-29 — A
  dispatch's descendants` puts in scope for ending. Keeping it in would need the verb to ask the
  running engine directly. The owner may prefer that; this proposal argues against it above.
- **A non-descendant holding a dispatch's mark.** The structure refuses it today, by its first
  test. The table leaves that refusal unbound either way, so changing it needs no new row.
