ABOUTME: Maps one stated witness for each `R-STATE-29` descendant case but the escape row, and for a
process that never left its dispatch's group, to the first `R-GATE-76` scope-table row it meets.

# One witness for each `R-STATE-29` descendant case, against `setup-gate`'s scope table

Card 1674 asks for one witness per case and the first scope-table row each witness meets. Both
tables are read in `docs/spec/requirements.md` at `fce6f3ed`, PR #1672's merge commit, which this
branch's head contains unchanged in that file. Done means every acceptance item on #1674 met at
the head, with `npm test` green.

**Terms.** These follow the card.

- *The scope table* is the table under `### R-GATE-76 — The dispatch descendants setup-gate
  refuses`. Its rows are cited by line: 1108 to 1116.
- *The descendants table* is the table under `### R-STATE-29 — A dispatch's descendants`. Its rows
  are cited by line: 1301 to 1308.
- *The escape row* is line 1307, the descendants-table row beginning "no read showed it while its
  parent was in the dispatch's process group or descended from the dispatch, and no read failed".
  #1696 holds its witness, so this mapping has no row for it and no witness X7.
- *Replaced*, *local record*, *places* and *live ancestor* are used as the paragraphs above the
  scope table define them.

## What this mapping claims, and what it does not

Each witness is judged against the text of the descendants table, the scope table and the
definitions they cite, and a history the engine cannot produce is out of this card's scope.

Each mapping row covers its witness alone. Another history under the same descendants-table row
may meet a different scope-table row.

A witness holding a dispatch's mark meets the scope table's own-mark row (line 1110) or its
other-mark row (line 1111), whatever its descendants-table row. Every witness here has its
environment replaced, and no witness holds any dispatch's mark.

Every witness meets at least one scope-table row, so this card files no card for a witness that
meets none.

## The setting every witness shares

- **R** is the repository the dispatching engine **E** works. E keeps its record in **W_E**, a
  worktree of R. No other engine runs, so E's record is the only record of a dispatch's processes
  anywhere.
- **D** is E's one dispatch. **G** is the process group Rigger created for D. **P0** is D's
  command, the first process in G. **W_D** is D's workspace, a worktree of R holding no record.
- **W_X** is a worktree of R that is no dispatch's directory and holds no record.
- **Q** is another repository, cloned with one worktree. That worktree holds no record of E or of
  any dispatch.
- **E's process** started P0. It, and every process above it, is in no dispatch's group and
  descends from no dispatch, so no record places any of them. Each ancestor chain below stops at
  P0.
- **B** is a process P0 starts in G. In X1 to X8 it starts the witness, and so is the witness's
  parent as `R-STATE-29` defines a parent.
- "The run" is the witness's run of `rigger setup-gate`. The witness itself is the process that
  runs it, with its environment replaced so that it holds no dispatch's mark.

**The writes the tables name.** Each sequence below uses only these.

- **w0** records G as D's process group in E's record in W_E. That is how a local record "puts
  that process in a dispatch's process group", in the scope table's words. w0 precedes every
  sequence.
- **Rigger records** a process among D's descendants in E's record in W_E, as line 1303's "Rigger
  recorded it" has it.
- **Rigger records D and why in its place**, as line 1306 has it.

**The reads the tables name.** A read lists every process the table then holds, with the parent it
gives each. A read that fails lists nothing. Two kinds appear:

- A read Rigger takes while D's command runs, or as it ends D. The descendants table's preamble
  makes these its reads. Each sequence names every one it holds.
- **t**, the run's read: the read "taken as the run starts" that the scope table's "live ancestor"
  paragraph follows. The run takes it, not Rigger for D, so it is no descendants-table read. Each
  sequence places it in the one step where the run starts.

A later start's confirmation that a process is still the one recorded is an event in these
sequences, not one of these reads. It comes after the run starts in every sequence that holds one.

**The parent every read lists.** Every read here that lists a witness, t included, lists as its
parent the process that started it. Each sequence keeps that parent running at every such read. So
the parent a read lists and the parent `R-STATE-29` defines are the same process throughout.

For each read, each witness states two things separately. "Lists" says whether the read lists the
witness at all. "Shows" says whether it lists the witness while its parent is in G or descended
from D, as line 1301 and line 1306 qualify a read.

**What places a process.** E's record of G places each process in G when the run starts. A record
naming a process places it. Every witness that runs in R is named by a record or is still in G. So
no value below turns on whether E's record of G also places a process that has left G or exited.

## The mapping

| # | Descendants-table row | Also met | Witness, in its sequence's order | First scope-table row met | Scope |
|---|---|---|---|---|---|
| X1 | line 1301 | none | it leaves G; a read shows it; Rigger records it; it moves into Q; its run starts; P0 returns | line 1113 | out |
| X2 | line 1302 | none | it leaves G; a read shows it; Rigger records it; it moves into W_X; its run starts; Rigger's own exit runs past the fixed time | line 1112 | in |
| X3 | line 1303 | none | as X2 up to its run's start; then Rigger is killed outright, and its next start confirms it | line 1112 | in |
| X4 | line 1304 | none | as X2 up to its run's start; then it exits, its pid is reused, Rigger is killed outright, and the next start cannot confirm it | line 1112 | in |
| X5 | line 1305 | none | it leaves G; a read shows it; Rigger is killed outright before recording it; it moves into Q; its run starts | line 1113 | out |
| X6 | line 1306 | none | it leaves G; Rigger's one read fails; it moves into Q; its run starts; P0 returns | line 1113 | out |
| X8 | line 1308 | line 1307 | Rigger's last read; P0 returns; it starts and leaves G; it moves into Q; its run starts; Rigger ends G | line 1113 | out |
| X9 | none: it never left G | none | it starts in G; a read shows it; its run starts in W_D; P0 returns | line 1112 | in |

## The witnesses

Each witness gives, in turn: its sequence of reads, writes and events, with D's end and the run's
start placed in it; what each read lists and shows; its ancestor chain back to P0; its values for
the six condition columns and for the clauses the card names; each descendants-table row it does
not meet, and why; and each scope-table row before its first match, with what excludes it.

"Running" and "exited" are the process's state when the run starts. "Live" is the scope table's
term: reached from the witness by following the parents t lists, with no exited ancestor on the way.

Every value is as of when the run starts. The clauses are those of two cells:

- **Line 1114's "Its own record" cell:** (a) a read showed it; (b) no record holds it; (c) that is
  because Rigger's write of it failed.
- **Line 1116's "What a local record places" cell:** (i) no local record places the process itself
  or any ancestor of it; (ii) it is a process the descendants-table rows beginning "no read showed
  it" describe; (iii) no read has ever shown it; (iv) a worktree of the run's repository holds the
  dispatching engine's record.

Clauses (a) and (iii) take "shown" as listed, whatever the read gives as the parent. Clause (ii)
takes the descendants table's qualified sense. Each of the three is given twice: first not counting
t, then counting it.

### X1 — line 1301

Sequence:

1. w0.
2. P0 starts B in G. B starts X1 in G. X1 leaves G.
3. Read r1, while P0 runs. Lists X1: yes, with parent B. Shows X1: yes, since B is in G.
4. Rigger records X1 in E's record in W_E.
5. X1 moves its working directory into Q's worktree.
6. The run starts, taking t. Lists X1: yes, with parent B, and B's parent P0. Shows X1: yes, since
   B is in G.
7. P0 returns. Rigger ends D as `R-STATE-17` obliges, through `R-STATE-7`, taking no further read.
   That is D's end.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X1 | running | — | no: E's record names it, but W_E is not a worktree of Q | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | running, in G | yes | no: as for B | — |

Values: descends from a dispatch, yes, since B was in G when it started X1. Its environment,
replaced. What a local record places, nothing, since no worktree of Q holds a record. A worktree of
the run's repository holds the dispatching engine's record, no. Its own record: r1 listed it, and
E's record holds it. Its parent, B, running.

Line 1114: (a) yes, by r1; counting t, yes. (b) no. (c) no.

Line 1116: (i) yes. (ii) no, since r1 shows it; counting t, no. (iii) no, by r1; counting t, no.
(iv) no.

Descendants-table rows not met:

- 1302 and 1304: Rigger's own exit does not run past the fixed time, and Rigger is not killed.
- 1303 and 1305: Rigger is not killed outright.
- 1306 and 1307: r1 shows it.
- 1308: it started before r1, a read taken before D's end.

Scope-table rows before line 1113:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.
- 1112: "What a local record places" is nothing.

### X2 — line 1302

Sequence:

1. w0.
2. P0 starts B in G. B starts X2 in G. X2 leaves G.
3. Read r1, while P0 runs. Lists X2: yes, with parent B. Shows X2: yes, since B is in G.
4. Rigger records X2 in E's record in W_E.
5. X2 moves its working directory into W_X.
6. The run starts, taking t. Lists X2: yes, with parent B, and B's parent P0. Shows X2: yes, since
   B is in G.
7. Rigger's own exit begins, not by being killed outright, and runs past `R-STATE-28`'s fixed time.
   Rigger ends G without searching its directories and keeps G's record, as `R-STATE-28` has it.
   E's record still names X2. Rigger takes no further read. That is D's end.
8. Rigger's next start confirms X2 is still the one r1 showed, and ends it.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X2 | running | — | yes: E's record names it | W_E |
| B | running, in G | yes | yes: E's record of G | W_E |
| P0 | running, in G | yes | yes: E's record of G | W_E |

Values: descends, yes. Its environment, replaced. What a local record places, the process, and live
ancestors of it. A worktree of the run's repository holds the dispatching engine's record, yes:
W_E. Its own record: r1 listed it, and E's record holds it. Its parent, B, running.

Line 1114: (a) yes, by r1; counting t, yes. (b) no. (c) no.

Line 1116: (i) no. (ii) no, since r1 shows it; counting t, no. (iii) no, by r1; counting t, no.
(iv) yes.

Descendants-table rows not met:

- 1301: `R-STATE-17` obliges Rigger's ending "except as `R-STATE-19` and `R-STATE-28` allow". Here
  `R-STATE-28` governs the end, so Rigger does not end D as `R-STATE-17` obliges.
- 1303 and 1305: Rigger is not killed outright.
- 1304: the next start confirms X2.
- 1306 and 1307: r1 shows it.
- 1308: it started before r1.

Scope-table rows before line 1112:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.

### X3 — line 1303

Sequence: steps 1 to 6 of X2, naming X3. Then:

7. Rigger is killed outright, by a signal no process can catch, taking no further read. It does
   not end D.
8. Rigger's next start confirms X3 is still the one recorded, and ends it as `R-STATE-10` has it.
   That is D's end.

The reads, ancestor table, values and clauses are X2's, with X3 in X2's place.

Descendants-table rows not met:

- 1301: `R-STATE-9` excludes a Rigger killed outright, so `R-STATE-17` obliges nothing here.
- 1302: Rigger's own exit does not run past the fixed time.
- 1304: the next start confirms X3.
- 1305: Rigger recorded it.
- 1306 and 1307: r1 shows it.
- 1308: it started before r1.

Scope-table rows before line 1112: as X2.

### X4 — line 1304

Sequence: steps 1 to 6 of X2, naming X4. Then:

7. X4's run ends, and X4 exits. Another process starts at X4's pid.
8. Rigger is killed outright, taking no further read. It does not end D.
9. Rigger's next start cannot confirm the process at X4's pid is still the one recorded. It ends
   nothing at that pid, records X4 as not ended, and ends what remains of G. That is D's end.

The reads, ancestor table, values and clauses are X2's, with X4 in X2's place.

Descendants-table rows not met:

- 1301: Rigger is killed outright, as X3 says.
- 1302: Rigger's own exit does not run past the fixed time.
- 1303: the next start cannot confirm X4.
- 1305: Rigger recorded it.
- 1306 and 1307: r1 shows it.
- 1308: it started before r1.

Scope-table rows before line 1112: as X2.

### X5 — line 1305

Sequence:

1. w0.
2. P0 starts B in G. B starts X5 in G. X5 leaves G.
3. Read r1, while P0 runs. Lists X5: yes, with parent B. Shows X5: yes, since B is in G.
4. Rigger is killed outright before it records X5, taking no further read. It does not end D.
5. X5 moves its working directory into Q's worktree.
6. The run starts, taking t. Lists X5: yes, with parent B, and B's parent P0. Shows X5: yes, since
   B is in G.
7. Rigger's next start ends what remains of G, as `R-STATE-10` has it. No record of X5 survives.
   That is D's end.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X5 | running | — | no: no record names it | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | running, in G | yes | no: as for B | — |

Values: descends, yes. Its environment, replaced. What a local record places, nothing. A worktree of
the run's repository holds the dispatching engine's record, no. Its own record: r1 listed it, no
record holds it, and Rigger made no write of it. Its parent, B, running.

Line 1114: (a) yes, by r1; counting t, yes. (b) yes. (c) no, since Rigger made no write of it.

Line 1116: (i) yes. (ii) no, since r1 shows it; counting t, no. (iii) no, by r1; counting t, no.
(iv) no.

Descendants-table rows not met:

- 1301: Rigger is killed outright, as X3 says.
- 1302: Rigger's own exit does not run past the fixed time.
- 1303: Rigger never recorded it.
- 1304: its cell speaks of "the one recorded" at a pid. No record names X5, so the next start has no
  pid of X5 to confirm or fail to confirm.
- 1306 and 1307: r1 shows it.
- 1308: it started before r1.

Scope-table rows before line 1113: as X1.

### X6 — line 1306

Sequence:

1. w0.
2. P0 starts B in G. B starts X6 in G. X6 leaves G.
3. Read r1, while P0 runs, fails. Lists X6: no. Shows X6: no. r1 is the only read Rigger takes for
   D.
4. X6 moves its working directory into Q's worktree.
5. The run starts, taking t. Lists X6: yes, with parent B, and B's parent P0. Shows X6: yes, since
   B is in G.
6. P0 returns. Rigger ends D as `R-STATE-17` obliges, taking no further read. It records D and why
   in r1's place, as line 1306 has it. That is D's end.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X6 | running | — | no: no record names it, and no worktree of Q holds a record | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | running, in G | yes | no: as for B | — |

Values: descends, yes, since B was in G when it started X6. Its environment, replaced. What a local
record places, nothing. A worktree of the run's repository holds the dispatching engine's record,
no. Its own record: no read of Rigger's lists it, t lists it, and no record names it. Its parent,
B, running.

Line 1114: (a) no, since r1 lists nothing; counting t, yes. (b) yes. (c) no.

Line 1116: (i) yes. (ii) yes, by line 1306; counting t, no, since t shows it. (iii) yes; counting
t, no. (iv) no.

Descendants-table rows not met:

- 1301 to 1305: no read of Rigger's shows it.
- 1307: a read failed.
- 1308: it started before r1, a read taken before D's end.

Scope-table rows before line 1113: as X1.

### X8 — line 1308

Sequence:

1. w0.
2. P0 starts B in G.
3. Read r1, while P0 runs. Lists X8: no, since X8 has not started. Shows X8: no.
4. P0 returns. Rigger begins to end D as `R-STATE-17` obliges. It takes no read after r1, so r1 is
   its last read before it ends G.
5. B starts X8 in G. X8 leaves G and moves its working directory into Q's worktree.
6. The run starts, taking t. Lists X8: yes, with parent B, and B's parent P0. Shows X8: yes, since
   B is in G.
7. Rigger ends G, and B with it. X8, outside G, is not ended. That is D's end.

No read fails.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X8 | running | — | no: no record names it, and no worktree of Q holds a record | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | exited | no | no: it has exited, and no worktree of Q holds a record | — |

Values: descends, yes, since B was in G when it started X8. Its environment, replaced. What a local
record places, nothing. A worktree of the run's repository holds the dispatching engine's record,
no. Its own record: no read of Rigger's lists it, t lists it, and no record names it. Its parent,
B, running.

Line 1114: (a) no; counting t, yes. (b) yes. (c) no.

Line 1116: (i) yes. (ii) yes, by line 1307; counting t, no, since t shows it. (iii) yes; counting
t, no. (iv) no.

Also met: line 1307. No read of Rigger's lists X8 at all, and none fails. This needs no answer to
which parent the escape row tests, the question #1696 holds.

Descendants-table rows not met:

- 1301 to 1305: no read of Rigger's shows it.
- 1306: no read fails.

Scope-table rows before line 1113: as X1.

### X9 — never left G

Sequence:

1. w0.
2. P0 starts X9 in G. X9 stays in G and in W_D.
3. Read r1, while P0 runs. Lists X9: yes, with parent P0. Shows X9: yes, since P0 is in G.
4. The run starts, taking t. Lists X9: yes, with parent P0. Shows X9: yes, since P0 is in G.
5. P0 returns. Rigger ends D as `R-STATE-17` obliges, and X9 with G, taking no further read. That is
   D's end.

No record names X9.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X9 | running, in G | — | yes: E's record of G | W_E |
| P0 | running, in G | yes | yes: E's record of G | W_E |

Values: descends, yes, since P0 was in G when it started X9. Its environment, replaced. What a local
record places, the process, and a live ancestor of it. A worktree of the run's repository holds the
dispatching engine's record, yes: W_E. Its own record: r1 listed it in G, and E's record of G holds
it. Its parent, P0, running.

Line 1114: (a) yes, by r1; counting t, yes. (b) no. (c) no.

Line 1116: (i) no. (ii) no, since X9 never left G; counting t, no. (iii) no, by r1; counting t, no.
(iv) yes.

Descendants-table rows: none met. The table's preamble reads "Each row is one process that
descended from a dispatch and left its process group", and X9 never left G.

Scope-table rows before line 1112:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.
