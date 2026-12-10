ABOUTME: Maps one stated witness for each `R-STATE-29` descendant case, and for a process that never
left its dispatch's group, to the first row of `R-GATE-76`'s scope table that witness meets.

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
- *Replaced*, *local record*, *places* and *live ancestor* are used as the paragraphs above the
  scope table define them.

## What this mapping claims, and what it does not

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
- **w0** is E's write recording G as D's process group. It completes at D's start, before P0
  starts any process. Every witness history begins after it.
- Each history lists every read of the process table Rigger takes for D up to the run's start, and
  every write of a record naming the witness or an ancestor of it. Rigger takes no other.
- "The run" is the witness's run of `rigger setup-gate`. The witness itself is the process that
  runs it, with its environment replaced so that it holds no dispatch's mark.

**How this entry reads "places".** The scope table's preamble takes each process as it stands
when the run starts. So E's record of G places a process that is in G when the run starts. A
write naming a process among D's descendants places that process. A process that has left G, or
exited, is not then in G, and E's record of G does not place it. Three values below rest on this
reading: X7's ancestor C, X8 itself, and X8's ancestor P0. Under a reading where E's record of G
also places a process that has left G or exited, each of the three is placed. Each witness's first
match is the same under either reading, as X7 and X8 say.

## The mapping

| # | Descendants-table row | Also met | Witness | First scope-table row met | Scope |
|---|---|---|---|---|---|
| X1 | line 1301 | none | a read showed it and E recorded it; it runs in Q; P0 returns afterwards | line 1113 | out |
| X2 | line 1302 | none | a read showed it and E recorded it; it runs in W_X; E's own exit runs past the fixed time | line 1112 | in |
| X3 | line 1303 | none | as X2, but E is killed outright and its next start confirms it | line 1112 | in |
| X4 | line 1304 | none | as X3, but it exits, its pid is reused, and the next start cannot confirm it | line 1112 | in |
| X5 | line 1305 | none | a read showed it, E is killed outright before recording it; it runs in Q | line 1113 | out |
| X6 | line 1306 | none | every read of D fails; it runs in Q | line 1113 | out |
| X7 | line 1307 | none | the grandchild of an immediate double fork; it runs in W_X | line 1115 | out |
| X8 | line 1308 | line 1307 | started in G after E's last read, while its parent still runs in G; it runs in W_X | line 1112 | in |
| X9 | none: it never left G | none | started in G by P0 and still in G; it runs in W_D | line 1112 | in |

## The witnesses

Each witness gives, in turn: its history in time order; its ancestor chain back to P0; its
values for the six condition columns and for the clauses the card names; each descendants-table
row it does not meet, and why; and each scope-table row before its first match, with what excludes
it.

"Running" and "exited" are the process's state when the run starts. "Live" is the scope table's
term: reached from the witness by following each listed parent, with no exited process on the way.

Every value is as of when the run starts. The clauses are those of two cells:

- **Line 1114's "Its own record" cell:** (a) a read showed it; (b) no record holds it; (c) that is
  because Rigger's write of it failed.
- **Line 1116's "What a local record places" cell:** (i) no local record places the process itself
  or any ancestor of it; (ii) it is a process the descendants-table rows beginning "no read showed
  it" describe; (iii) no read has ever shown it; (iv) a worktree of the run's repository holds the
  dispatching engine's record.

### X1 — line 1301

History:

1. P0 starts B in G. B starts X1 in G.
2. X1 leaves G.
3. Read r1 succeeds. It shows X1 while X1's parent B is in G.
4. Write w1 names X1 among D's descendants in E's record in W_E, and succeeds.
5. X1 moves its working directory into Q's worktree.
6. The run starts.
7. P0 returns. Rigger ends D as `R-STATE-17` obliges, through `R-STATE-7`.

So the run starts after w0, r1 and w1, and before D's end.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X1 | running | — | no: E's record names it, but W_E is not a worktree of Q | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | running, in G | yes | no: as for B | — |

Values: descends from a dispatch, yes, since B was in G when it started X1. Its environment,
replaced. What a local record places, nothing, since no worktree of Q holds a record. A worktree of
the run's repository holds the dispatching engine's record, no. Its own record: r1 showed it, and
E's record holds it. Its parent, B, running.

Line 1114 clauses: (a) yes; (b) no; (c) no. Line 1116 clauses: (i) yes; (ii) no; (iii) no;
(iv) no.

Descendants-table rows not met:

- 1302 and 1304: Rigger's own exit does not run past the fixed time, and Rigger is not killed.
- 1303 and 1305: Rigger is not killed outright.
- 1306 and 1307: r1 showed it.
- 1308: it started before r1, a read taken before D's end.

Scope-table rows before line 1113:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.
- 1112: "What a local record places" is nothing.

### X2 — line 1302

History:

1. P0 starts B in G. B starts X2 in G.
2. X2 leaves G and moves its working directory into W_X.
3. Read r1 succeeds. It shows X2 while B is in G.
4. Write w1 names X2 among D's descendants in E's record in W_E, and succeeds.
5. The run starts.
6. Rigger's own exit begins, not by being killed outright, and runs past `R-STATE-28`'s fixed
   time. Rigger ends G without searching its directories and keeps the record. That is D's end.
7. Rigger's next start confirms X2 is still the one r1 showed, and ends it.

So the run starts after w0, r1 and w1, and before D's end.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X2 | running | — | yes: w1 names it among D's descendants | W_E |
| B | running, in G | yes | yes: E's record of G | W_E |
| P0 | running, in G | yes | yes: E's record of G | W_E |

Values: descends, yes. Its environment, replaced. What a local record places, the process, and live
ancestors of it. A worktree of the run's repository holds the dispatching engine's record, yes:
W_E. Its own record: r1 showed it, and E's record holds it. Its parent, B, running.

Line 1114 clauses: (a) yes; (b) no; (c) no. Line 1116 clauses: (i) no; (ii) no; (iii) no;
(iv) yes.

Descendants-table rows not met:

- 1301: `R-STATE-17` obliges Rigger's ending "except as `R-STATE-19` and `R-STATE-28` allow". Here
  `R-STATE-28` governs the end, so Rigger does not end D as `R-STATE-17` obliges.
- 1303 and 1305: Rigger is not killed outright.
- 1304: the next start confirms X2.
- 1306 and 1307: r1 showed it.
- 1308: it started before r1.

Scope-table rows before line 1112:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.

### X3 — line 1303

History: steps 1 to 5 as X2, naming X3. Then:

6. Rigger is killed outright, by a signal no process can catch. Rigger does not end D.
7. Rigger's next start confirms X3 is still the one recorded, and ends it as `R-STATE-10` has it.

So the run starts after w0, r1 and w1, and before Rigger is killed and before anything ends D.

The ancestor table and the values are X2's, with X3 in X2's place.

Line 1114 clauses: (a) yes; (b) no; (c) no. Line 1116 clauses: (i) no; (ii) no; (iii) no;
(iv) yes.

Descendants-table rows not met:

- 1301: `R-STATE-9` excludes a Rigger killed outright, so `R-STATE-17` obliges nothing here.
- 1302: Rigger's own exit does not run past the fixed time.
- 1304: the next start confirms X3.
- 1305: Rigger recorded it.
- 1306 and 1307: r1 showed it.
- 1308: it started before r1.

Scope-table rows before line 1112: as X2.

### X4 — line 1304

History: steps 1 to 5 as X2, naming X4. Then:

6. X4's run ends and X4 exits. Another process starts at X4's pid.
7. Rigger is killed outright. Rigger does not end D.
8. Rigger's next start reads the process at X4's pid, which is not the one recorded. It cannot
   confirm X4, ends nothing at that pid, and records X4 as not ended.

So the run starts after w0, r1 and w1, and before Rigger is killed and before anything ends D.

The ancestor table and the values are X2's, with X4 in X2's place.

Line 1114 clauses: (a) yes; (b) no; (c) no. Line 1116 clauses: (i) no; (ii) no; (iii) no;
(iv) yes.

Descendants-table rows not met:

- 1301: Rigger is killed outright, as X3 says.
- 1302: Rigger's own exit does not run past the fixed time.
- 1303: the next start cannot confirm X4.
- 1305: Rigger recorded it.
- 1306 and 1307: r1 showed it.
- 1308: it started before r1.

Scope-table rows before line 1112: as X2.

### X5 — line 1305

History:

1. P0 starts B in G. B starts X5 in G.
2. X5 leaves G.
3. Read r1 succeeds. It shows X5 while B is in G.
4. X5 moves its working directory into Q's worktree.
5. The run starts.
6. Rigger is killed outright before it begins any write naming X5.
7. Rigger's next start ends what remains of G, as `R-STATE-10` has it. No record of X5 survives.

So the run starts after w0 and r1, before Rigger is killed and before anything ends D. No write
names X5.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X5 | running | — | no: no record names it | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | running, in G | yes | no: as for B | — |

Values: descends, yes. Its environment, replaced. What a local record places, nothing. A worktree of
the run's repository holds the dispatching engine's record, no. Its own record: r1 showed it, no
record holds it, and Rigger never wrote it. Its parent, B, running.

Line 1114 clauses: (a) yes; (b) yes; (c) no, since Rigger began no write of it. Line 1116 clauses:
(i) yes; (ii) no; (iii) no; (iv) no.

Descendants-table rows not met:

- 1301: Rigger is killed outright, as X3 says.
- 1302: Rigger's own exit does not run past the fixed time.
- 1303: Rigger never recorded it.
- 1304: its cell speaks of "the one recorded" at a pid. No record names X5, so the next start has no
  pid of X5 to confirm or fail to confirm.
- 1306 and 1307: r1 showed it.
- 1308: it started before r1.

Scope-table rows before line 1113: as X1.

### X6 — line 1306

History:

1. P0 starts B in G. B starts X6 in G.
2. X6 leaves G.
3. Read r1, taken while B runs in G, fails. Rigger records D and why in r1's place, as `R-STATE-19`
   has it, in write w1 to E's record in W_E. w1 names no process.
4. X6 moves its working directory into Q's worktree.
5. The run starts.
6. P0 returns. Rigger ends D as `R-STATE-17` obliges. Every read it takes of D fails, as r1 did.

So the run starts after w0, r1 and w1, and before D's end. No write names X6, B or P0 as a process.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X6 | running | — | no: no worktree of Q holds a record | — |
| B | running, in G | yes | no: as for X6 | — |
| P0 | running, in G | yes | no: as for X6 | — |

Values: descends, yes. Its environment, replaced. What a local record places, nothing. A worktree of
the run's repository holds the dispatching engine's record, no. Its own record: no read showed it,
and no record names it. Its parent, B, running.

Line 1114 clauses: (a) no; (b) yes, since w1 records D in place of the processes r1 could not
read and names none of them; (c) no. Line 1116 clauses: (i) yes; (ii) yes; (iii) yes; (iv) no.

Descendants-table rows not met:

- 1301 to 1305: every read failed, so no read showed it.
- 1307: a read failed.
- 1308: it started before r1.

Scope-table rows before line 1113: as X1.

### X7 — line 1307

History:

1. Read r1 succeeds. It shows P0 and B, both in G.
2. B, started by P0 in G, starts C in G. C leaves G, starts X7, and exits at once. X7 was never
   in G.
3. X7 moves its working directory into W_X.
4. The run starts. Rigger has taken no read since r1.
5. P0 returns. Rigger takes read r2, which succeeds, and ends D as `R-STATE-17` obliges.

So the run starts after w0 and r1, and before r2 and D's end. No write names X7 or C.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X7 | running | — | no: it was never in G, and no write names it | — |
| C | exited | no | no: it left G before it exited, and no write names it | — |
| B | running, in G | no: above C, which has exited | yes: E's record of G | W_E |
| P0 | running, in G | no: as for B | yes: E's record of G | W_E |

Values: descends, yes, since C's parent B was in G. Its environment, replaced. What a local record
places, ancestors of it, B and P0, none of them live, and not the process. A worktree of the run's
repository holds the dispatching engine's record, yes: W_E. Its own record: no read showed it, and
no record names it. Its parent, C, exited.

Line 1114 clauses: (a) no; (b) yes; (c) no. Line 1116 clauses: (i) no; (ii) yes; (iii) yes;
(iv) yes.

Under the reading where E's record of G also places a process that has left G, C is placed. C is
not live, so the value of "What a local record places" keeps its form, and line 1115 is still the
first match.

Descendants-table rows not met:

- 1301 to 1305: no read showed it while its parent was in G or descended from D. r1 came before it
  started. r2 came after C exited, and line 1307 names this history as its known case.
- 1306: no read failed.
- 1308: it started before r2, a read taken before D's end.

Scope-table rows before line 1115:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.
- 1112: "What a local record places" is neither the process nor a live ancestor.
- 1113: "A worktree of the run's repository holds the dispatching engine's record" is yes.
- 1114: in "Its own record", clause (a), a read showed it, is no.

### X8 — line 1308

History:

1. P0 starts B in G.
2. P0 returns. Rigger, ending D as `R-STATE-17` obliges, takes read r1, which succeeds. r1 is
   its last read.
3. B, still running in G, starts X8 in G. X8 leaves G and moves its working directory into W_X.
4. The run starts.
5. Rigger ends G. It takes no read after r1.

So the run starts after w0 and r1, and before Rigger ends G. No write names X8.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X8 | running | — | no: it has left G, and no write names it | — |
| B | running, in G | yes | yes: E's record of G | W_E |
| P0 | exited | no | no: it has exited | — |

Values: descends, yes. Its environment, replaced. What a local record places, a live ancestor of it,
B. A worktree of the run's repository holds the dispatching engine's record, yes: W_E. Its own
record: no read showed it, and no record names it. Its parent, B, running.

Line 1114 clauses: (a) no; (b) yes; (c) no. Line 1116 clauses: (i) no; (ii) yes; (iii) yes;
(iv) yes.

Under the reading where E's record of G also places a process that has left G or exited, X8 and P0
are placed. Line 1112 is still the first match, since B, a live ancestor, is placed already.

Also met: line 1307. No read showed it, since every read came before it started, and no read
failed.

Descendants-table rows not met:

- 1301 to 1305: no read showed it.
- 1306: no read failed.

Scope-table rows before line 1112:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.

### X9 — never left G

History:

1. P0 starts X9 in G. X9 stays in G and in W_D.
2. Read r1 succeeds. It shows X9 in G.
3. The run starts.
4. P0 returns. Rigger ends D as `R-STATE-17` obliges, and X9 with G.

So the run starts after w0 and r1, and before D's end. No write names X9.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X9 | running, in G | — | yes: E's record of G | W_E |
| P0 | running, in G | yes | yes: E's record of G | W_E |

Values: descends, yes, since P0 was in G when it started X9. Its environment, replaced. What a local
record places, the process, and a live ancestor of it. A worktree of the run's repository holds the
dispatching engine's record, yes: W_E. Its own record: r1 showed it in G, and E's record of G holds
it. Its parent, P0, running.

Line 1114 clauses: (a) yes; (b) no; (c) no. Line 1116 clauses: (i) no; (ii) no; (iii) no;
(iv) yes.

Descendants-table rows: none met. The table's preamble reads "Each row is one process that
descended from a dispatch and left its process group", and X9 never left G.

Scope-table rows before line 1112:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.
