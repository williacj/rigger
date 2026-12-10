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
- **E's process** started P0. It, and every process above it, is in no dispatch's group and
  descends from no dispatch, so no record places any of them. Each ancestor chain below stops at
  P0.
- **launchd**, pid 1, is the parent a read lists for a process whose parent has exited. It started
  no witness or ancestor of one, so it is no ancestor of any witness.
- "The run" is the witness's run of `rigger setup-gate`. The witness itself is the process that
  runs it, with its environment replaced so that it holds no dispatch's mark.

**Writes.** Each history names every write of a record that names the witness or an ancestor of it.

- **w0** is E's write recording G as D's process group. It completes when G is created, before P0
  starts any process, so every history begins after it.
- A write naming a witness adds it to D's tracked set in E's record in W_E, as
  `ARCHITECTURE.md`, "Failure model", has L1 do for each process the tracker adds.

**Reads.** Each history lists, in order, every read of the process table Rigger takes for D, from
G's creation until the run starts and on to D's end, or until Rigger is killed outright. `R-STATE-29`'s reads are these. Rigger takes
them as `ARCHITECTURE.md`, "Failure model", orders them:

- **r0** is the first whole-table read, taken at once when G is created. It lists P0 in G.
- **Period reads** are one whole-table read each period while P0 runs. Each history names the ones
  that bear on its witness.
- At D's ending, in order: **f**, the final whole-table read; then a stop-and-start-time read of
  each tracked process L0 ends; then the reads of G L0 takes before it kills G, the last of them
  **gz**; then the kill; then the sweep's reads of D's directories.
- A killed-outright Rigger takes no ending reads. Its next start reads each recorded tracked
  process's start time.

**The run's read** is the read of the process table the scope table's "live ancestor" paragraph
takes as the run starts. The run takes it, not E for D, so this entry does not count it among
`R-STATE-29`'s reads. Each witness states what it lists along the witness's chain, and that
counting it would change none of the witness's values.

**What places a process.** E's record of G places each process in G when the run starts. A write
naming a process places it. Every witness that runs in R is named by a write or is still in G. So
no value below turns on whether E's record of G also places a process that has left G or exited.

## The mapping

| # | Descendants-table row | Also met | Witness | First scope-table row met | Scope |
|---|---|---|---|---|---|
| X1 | line 1301 | none | a read showed it and E recorded it; it runs in Q; P0 returns afterwards | line 1113 | out |
| X2 | line 1302 | none | a read showed it and E recorded it; it runs in W_X; E's own exit runs past the fixed time | line 1112 | in |
| X3 | line 1303 | none | as X2, but E is killed outright and its next start confirms it | line 1112 | in |
| X4 | line 1304 | none | as X3, but it exits, its pid is reused, and the next start cannot confirm it | line 1112 | in |
| X5 | line 1305 | none | a read showed it, E is killed outright before recording it; it runs in Q | line 1113 | out |
| X6 | line 1306 | none | every whole-table read of D fails; its parent exits; it runs in Q | line 1113 | out |
| X7 | line 1307 | none | it leaves G and its parent exits within one period; every read succeeds; it runs in Q | line 1113 | out |
| X8 | line 1308 | line 1307 | started in G after gz and before the kill; it runs in Q after D's end | line 1113 | out |
| X9 | none: it never left G | none | started in G by P0 and still in G; it runs in W_D | line 1112 | in |

## The witnesses

Each witness gives, in turn: its sequence of reads, writes and exits; what the run's read lists
along its chain; its ancestor chain back to P0; its values for the six condition columns and for
the clauses the card names; which reads could change a value, and why none does; each
descendants-table row it does not meet, and why; and each scope-table row before its first match,
with what excludes it.

"Running" and "exited" are the process's state when the run starts. "Live" is the scope table's
term: reached from the witness by following the parents the run's read lists, with no exited
ancestor on the way.

Every value is as of when the run starts. The clauses are those of two cells:

- **Line 1114's "Its own record" cell:** (a) a read showed it; (b) no record holds it; (c) that is
  because Rigger's write of it failed.
- **Line 1116's "What a local record places" cell:** (i) no local record places the process itself
  or any ancestor of it; (ii) it is a process the descendants-table rows beginning "no read showed
  it" describe; (iii) no read has ever shown it; (iv) a worktree of the run's repository holds the
  dispatching engine's record.

### X1 — line 1301

Sequence:

1. w0; r0 lists P0 in G.
2. P0 starts B in G. A period read lists B in G.
3. B starts X1 in G. X1 leaves G before the next period read.
4. Period read r1 lists X1 outside G with parent B in G, so it shows X1. The tracker adds X1.
5. Write w1 names X1 in E's record in W_E, and succeeds.
6. X1 moves its working directory into Q's worktree.
7. The run's read lists X1's parent as B, B's as P0, and P0's as E's process.
8. The run starts.
9. Period reads continue while P0 runs. Each lists X1 with parent B in G.
10. P0 returns. Rigger ends D as `R-STATE-17` obliges, through `R-STATE-7`: f, then the
    stop-and-start-time read that ends X1, then the reads of G to gz, the kill, and the sweep.

The run starts after w0, r1 and w1, and before P0 returns.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X1 | running | — | no: w1 names it, but W_E is not a worktree of Q | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | running, in G | yes | no: as for B | — |

Values: descends from a dispatch, yes, since B was in G when it started X1. Its environment,
replaced. What a local record places, nothing, since no worktree of Q holds a record. A worktree of
the run's repository holds the dispatching engine's record, no. Its own record: r1 showed it, and
E's record holds it. Its parent, B, running.

Line 1114 clauses: (a) yes; (b) no; (c) no. Line 1116 clauses: (i) yes; (ii) no; (iii) no;
(iv) no.

Reads that could change a value: none. Line 1301 holds "whatever a later read showed", so no read
after r1 changes its row. No read places anything in Q. Counting the run's read would add one more
read showing X1.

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

Sequence:

1. Steps 1 to 5 of X1, naming X2, with r1 showing X2 and w1 naming it.
2. X2 moves its working directory into W_X.
3. The run's read lists X2's parent as B, B's as P0, and P0's as E's process.
4. The run starts.
5. Period reads continue while P0 runs. Each lists X2 with parent B in G.
6. Rigger's own exit begins, not by being killed outright. Its cleanup takes f and then runs past
   `R-STATE-28`'s fixed time before L0 ends X2. L0 kills G bare without searching its
   directories. L1 keeps D's entry, with its tracked set naming X2. That is D's end.
7. Rigger's next start stops X2, reads its start time, confirms X2 is still the one r1 showed, and
   ends it.

The run starts after w0, r1 and w1, and before D's end.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X2 | running | — | yes: w1 names it | W_E |
| B | running, in G | yes | yes: E's record of G | W_E |
| P0 | running, in G | yes | yes: E's record of G | W_E |

Values: descends, yes. Its environment, replaced. What a local record places, the process, and live
ancestors of it. A worktree of the run's repository holds the dispatching engine's record, yes:
W_E. Its own record: r1 showed it, and E's record holds it. Its parent, B, running.

Line 1114 clauses: (a) yes; (b) no; (c) no. Line 1116 clauses: (i) no; (ii) no; (iii) no;
(iv) yes.

Reads that could change a value: none. No read removes X2 from E's record before D's end, and
line 1302 holds whatever a later read showed. Counting the run's read would add one more read
showing X2.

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

Sequence: steps 1 to 5 of X2, naming X3. Then:

6. Rigger is killed outright, by a signal no process can catch. It takes no ending reads and does
   not end D.
7. Rigger's next start stops X3, reads its start time, confirms X3 is still the one recorded, and
   ends it as `R-STATE-10` has it.

The run starts after w0, r1 and w1, and before Rigger is killed and before anything ends D.

The ancestor table, the values and the reads that could change a value are X2's, with X3 in X2's
place.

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

Sequence: steps 1 to 5 of X2, naming X4. Then:

6. X4's run ends and X4 exits. The period reads after that do not list X4, and the tracker keeps
   it in D's tracked set, which only grows while D runs.
7. Another process starts at X4's pid.
8. Rigger is killed outright. It takes no ending reads and does not end D.
9. Rigger's next start reads the start time of the process at X4's pid, which does not match the
   one recorded. It cannot confirm X4, ends nothing at that pid, and records X4 as not ended.

The run starts after w0, r1 and w1, and before X4 exits, before Rigger is killed, and before
anything ends D.

The ancestor table, the values and the reads that could change a value are X2's, with X4 in X2's
place. The reads after X4 exits come after the run starts.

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

Sequence:

1. Steps 1 to 4 of X1, naming X5, with r1 showing X5. The tracker adds X5 in L0's memory.
2. Rigger is killed outright before L1 begins any write naming X5, and before the next period
   read. It takes no ending reads.
3. X5 moves its working directory into Q's worktree.
4. The run's read lists X5's parent as B, B's as P0, and P0's as launchd, since E's process has
   exited.
5. The run starts.
6. Rigger's next start ends what remains of G, as `R-STATE-10` has it. Its reads of G do not list
   X5, which is outside G. No record of X5 survives.

The run starts after w0 and r1, after Rigger is killed, and before anything ends D. No write
names X5.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X5 | running | — | no: no write names it | — |
| B | running, in G | yes | no: E's record of G places it, but not locally | — |
| P0 | running, in G | yes | no: as for B | — |

Values: descends, yes. Its environment, replaced. What a local record places, nothing. A worktree of
the run's repository holds the dispatching engine's record, no. Its own record: r1 showed it, no
record holds it, and Rigger never began a write of it. Its parent, B, running.

Line 1114 clauses: (a) yes; (b) yes; (c) no, since Rigger began no write of it. Line 1116 clauses:
(i) yes; (ii) no; (iii) no; (iv) no.

Reads that could change a value: none. No read follows r1 before the run except the run's own,
which would add one more read showing X5. The next start's reads come after the run starts.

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

Sequence:

1. w0. Every whole-table read E takes for D, from r0 to f, fails. Each period read fails while P0
   runs.
2. P0 starts B in G. B starts X6 in G. X6 leaves G.
3. Period read r1, taken while B runs in G, fails. A failed read leaves the tracked set empty.
4. B exits. X6's parent, as a read lists it, is now launchd.
5. X6 moves its working directory into Q's worktree.
6. The run's read succeeds. It lists X6's parent as launchd.
7. The run starts.
8. P0 returns. Rigger ends D as `R-STATE-17` obliges: f fails; the tracked set is empty, so no
   stop-and-start-time read is taken; the reads of G to gz list only G's members, which X6 is not;
   the kill; the sweep's reads of D's directories, where X6 does not work.
9. At D's settlement, Rigger records D and why in place of the processes it could not read, as
   `R-STATE-19` and line 1306 have it. That write, w1, names no process.

The run starts after w0, r1 and B's exit, and before P0 returns and before w1. No write names X6, B
or P0 as a process.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X6 | running | — | no: no write names it, and no worktree of Q holds a record | — |
| B | exited | no | no: as for X6 | — |
| P0 | running, in G | no: above B, which has exited | no: as for X6 | — |

Values: descends, yes, since B was in G when it started X6. Its environment, replaced. What a local
record places, nothing. A worktree of the run's repository holds the dispatching engine's record,
no. Its own record: no read showed it, and no record names it. Its parent, B, exited.

Line 1114 clauses: (a) no; (b) yes; (c) no. Line 1116 clauses: (i) yes; (ii) yes; (iii) yes;
(iv) no.

Reads that could change a value: none. Every whole-table read E takes fails, so none shows X6. The
reads of G list only G's members, and the sweep's reads list only processes working in D's
directories. The run's read lists X6 after B has exited, with launchd as its parent. So counting
it would show X6 with a parent neither in G nor descended from D.

Descendants-table rows not met:

- 1301 to 1305: no read showed it.
- 1307: a read failed.
- 1308: it started before r1, a read taken before D's end.

Scope-table rows before line 1113: as X1.

### X7 — line 1307

Sequence:

1. w0; r0 lists P0 in G. Every read E takes for D succeeds.
2. P0 starts B in G. Period read r1 lists B in G.
3. Before the next period read, three things happen in order. B starts X7 in G. X7 leaves G. B
   exits.
4. Period read r2 lists X7 outside G with launchd as its parent. Launchd is neither in G nor
   tracked, so the tracker does not add X7.
5. X7 moves its working directory into Q's worktree.
6. The run's read lists X7's parent as launchd.
7. The run starts.
8. Period reads continue while P0 runs. Each lists X7 with launchd as its parent.
9. P0 returns. Rigger ends D as `R-STATE-17` obliges: f; no stop-and-start-time read, since the
   tracked set is empty; the reads of G to gz, which X7 is not in; the kill; the sweep's reads of
   D's directories, where X7 does not work.

The run starts after w0, r1 and r2, and before P0 returns. No write names X7 or B.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X7 | running | — | no: no write names it, and no worktree of Q holds a record | — |
| B | exited | no | no: as for X7 | — |
| P0 | running, in G | no: above B, which has exited | no: as for X7 | — |

Values: descends, yes, since B was in G when it started X7. Its environment, replaced. What a local
record places, nothing. A worktree of the run's repository holds the dispatching engine's record,
no. Its own record: no read showed it, and no record names it. Its parent, B, exited.

Line 1114 clauses: (a) no; (b) yes; (c) no. Line 1116 clauses: (i) yes; (ii) yes; (iii) yes;
(iv) no.

Reads that could change a value: none. r1 came before X7 started. Every read from r2 on lists X7
after B has exited, with launchd as its parent, so none shows it while its parent was in G or
descended from D. The run's read lists the same, so counting it changes nothing.

Descendants-table rows not met:

- 1301 to 1305: no read showed it.
- 1306: no read failed.
- 1308: it started before r2, a read taken before D's end.

Scope-table rows before line 1113: as X1.

### X8 — line 1308

Sequence:

1. w0; r0 lists P0 in G. Every read E takes for D succeeds.
2. P0 starts B in G. Period reads list B in G.
3. P0 returns. Rigger ends D as `R-STATE-17` obliges. It takes f, which lists P0 gone and B in G.
   The tracked set is empty, so no stop-and-start-time read is taken. It takes its reads of G, the
   last of them gz.
4. After gz and before the kill, B starts X8 in G. X8 leaves G and moves its working directory
   into Q's worktree.
5. The kill ends G, and B with it. X8, outside G, survives. A read now lists launchd as X8's parent.
6. The sweep reads D's directories, where X8 does not work. D's containment settles. That is D's
   end.
7. The run's read lists X8's parent as launchd.
8. The run starts.

The run starts after w0, every read E takes for D, and D's end. No write names X8 or B.

| Process | Running or exited | Live | Placed by a local record | Worktree of that record |
|---|---|---|---|---|
| X8 | running | — | no: no write names it, and no worktree of Q holds a record | — |
| B | exited | no | no: as for X8 | — |
| P0 | exited | no | no: as for X8 | — |

Values: descends, yes, since B was in G when it started X8. Its environment, replaced. What a local
record places, nothing. A worktree of the run's repository holds the dispatching engine's record,
no. Its own record: no read showed it, and no record names it. Its parent, B, exited.

Line 1114 clauses: (a) no; (b) yes; (c) no. Line 1116 clauses: (i) yes; (ii) yes; (iii) yes;
(iv) no.

Reads that could change a value: none. Every read before the kill came before X8 started, so gz is
the last read before Rigger ended G. The sweep's reads list only processes working in D's
directories. The run's read lists X8 after B has exited, with launchd as its parent, and comes
after D's end. So counting it shows X8 with neither parent condition, and adds no read before G
ended.

Also met: line 1307. No read showed it, and no read failed.

Descendants-table rows not met:

- 1301 to 1305: no read showed it.
- 1306: no read failed.

Scope-table rows before line 1113: as X1.

### X9 — never left G

Sequence:

1. w0; r0 lists P0 in G.
2. P0 starts X9 in G. X9 stays in G and in W_D.
3. Period read r1 lists X9 in G. The tracker adds only processes outside G, so no write names X9.
4. The run's read lists X9's parent as P0, and P0's as E's process.
5. The run starts.
6. Period reads continue while P0 runs. Each lists X9 in G.
7. P0 returns. Rigger ends D as `R-STATE-17` obliges: f; the reads of G to gz, which list X9; the
   kill, which ends X9 with G; the sweep.

The run starts after w0 and r1, and before P0 returns. No write names X9.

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

Reads that could change a value: none. Every read lists X9 in G until the kill, which comes after
the run starts.

Descendants-table rows: none met. The table's preamble reads "Each row is one process that
descended from a dispatch and left its process group", and X9 never left G.

Scope-table rows before line 1112:

- 1108 and 1109: "Descends from a dispatch" is yes.
- 1110 and 1111: "Its environment" is replaced.
