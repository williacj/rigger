ABOUTME: Writes the owner's ruling on #1696 into `R-STATE-29`'s descendants section, walks an
immediate double fork through its rows, and argues that `R-STATE-29` keeps its id.

# Which parent the descendants rows test, and when an exited process stops descending

Card 1711 writes the owner's ruling at 1696#issuecomment-7628211939 into
`### R-STATE-29 — A dispatch's descendants` in `docs/spec/requirements.md`. Done means each of the
card's 17 acceptance items met at the head of `rigger-1711`. The branch was cut from `main` at
`b909423a`, and every line number below is at the head.

**This is a proposal.** The delta binds only once the owner's marker is written on its pull request
and that pull request merges (`docs/spec/requirements.md`, preamble; `D37` rules 4 and 7).

## The ruling

The owner ruled at 1696#issuecomment-7628211939, on the `ambiguous` escalation from PR #1708:

1. "Its parent" is the process that started it, the definition the `R-STATE-29` row gives.
2. A process that has exited is not "descended from the dispatch" at a read taken after it exits.

## What this card adds

One paragraph, line 1299, between the section's opening paragraph and its table:

> In these rows, a process's parent is the process that started it, as the `R-STATE-29` row
> defines the word. A process that has exited is not descended from the dispatch at a read taken
> after it exits. A process that has descended stays the dispatch's after its parent exits, as the
> `R-STATE-29` row has it.

The text sits in the section, not in the `R-STATE-29` row at line 1274. A sentence in the row would
sit beside "Once it has descended, it stays the dispatch's after its parent exits", where it could be
read as qualifying it. The heading at line 1295 is unchanged. So is the escape row's opening text at
line 1309, "no read showed it while its parent was in the dispatch's process group or descended from
the dispatch, and no read failed". `### R-GATE-76 — The dispatch descendants setup-gate refuses`, its
paragraphs and its table are unchanged; that table's "the parent it lists" is out of this card's
scope.

## An immediate double fork, step by step

Three processes take part.

- *D* is a descendant of the dispatch, in the dispatch's process group.
- *S*, the starter, is the process that leaves the dispatch's process group, starts the subject,
  and exits at once.
- *W*, the subject, is the process the section's rows are read for.

The history, in order:

1. D starts S. S's parent is D, which is in the dispatch's process group, so S descends from the
   dispatch under the `R-STATE-29` row.
2. S leaves the dispatch's process group.
3. S starts W. W's parent is S, which descends from the dispatch at that moment, so W descends.
   W is not in the dispatch's process group, because S left it before starting W.
4. S exits at once.
5. Rigger takes read 1. It lists W and does not fail.
6. Rigger takes read 2, as it ends the dispatch. It lists W and does not fail.

W starts before the first read, and at least one read lists W. No read fails, and every read comes
after S has exited. W therefore descended from the dispatch and left its process group, so it is a
process the section's rows are about.

## The condition at each read

The condition is "while its parent was in the dispatch's process group or descended from the
dispatch", read under the text at the head. W's parent is S, by the added paragraph's first sentence.

| Read | S in the dispatch's process group? | S descended from the dispatch? | Condition |
|---|---|---|---|
| read 1 | no: S left it at step 2 and exited at step 4 | no: S exited at step 4, before this read | false |
| read 2 | no: as at read 1 | no: as at read 1 | false |

The condition is false at every read. No read showed W while its parent was in the dispatch's process
group or descended from the dispatch.

## The first row the history meets

The rows, in the table's order, at lines 1303 to 1310:

- **Line 1303**, "a read showed it while its parent was …": not met, because the condition is false
  at every read.
- **Lines 1304 to 1307**, each opening "the same": not met, because each requires line 1303's
  condition.
- **Line 1308**, "no read showed it … and a read failed while the dispatch ran": not met, because no
  read failed.
- **Line 1309**, "no read showed it … and no read failed": met. Its Scope cell begins "out: a known
  escape".

So the first row the history meets is line 1309, the row whose Scope cell begins "out: a known
escape". Line 1310, "it started after the last read …", is not met either, since W started before
read 1.

## Why the added text agrees with the `R-STATE-29` row

The row at line 1274 says:

> Once it has descended, it stays the dispatch's after its parent exits, whatever process group or
> working directory it moves to.

The added text says:

> A process that has exited is not descended from the dispatch at a read taken after it exits.

The two speak of different processes. The row's sentence speaks of a living process that had
descended before its parent exited: in the history, W after S exits. W stays the dispatch's, so W is
a process the section's rows are about. The added sentence speaks of a process after that process
itself has exited: in the history, S at reads 1 and 2. It says nothing about W's descent.

The escape row's condition tests the parent's state at a read, not the subject's descent. So the
added sentence settles the condition without touching what the row keeps. The paragraph's third
sentence keeps the row's condition, "once it has descended", and names whose exit it survives: the
parent's. It does not let W's own exit read differently from the row.

W staying the dispatch's does not by itself oblige Rigger to end W. The row's obligation carries its
own exception:

> Whenever `R-STATE-17`, `R-STATE-28` or `R-STATE-10` obliges Rigger to end a dispatch's processes,
> Rigger also ends every process descended from that dispatch, except as
> `### R-STATE-29 — A dispatch's descendants` allows.

The escape row, line 1309, is that exception. It marks W "out: a known escape". So W is the
dispatch's descendant, and the section, not descent alone, says Rigger need not end it. Any duty to
end W that another row gives on its own terms, such as `R-STATE-17` for the dispatch's process group
or directories, holds or fails by that row's conditions and not by this section.

## Whether `R-STATE-29` keeps its id

The preamble's test, `docs/spec/requirements.md` lines 63 to 68: "does it change what must be true
of Rigger, read across the whole document?" `R-STATE-29` here is the row at line 1274 and its
dimensions table together. The answer is no, so the id stays.

The first sentence adds no definition. The `R-STATE-29` row already defines "a process's parent" as
"the process that started it", and the section is that row's dimensions table. Read across the
document, the table's "its parent" already took the row's definition. The added sentence makes that
explicit in the table.

The second sentence settles the one reading under which the escape row holds its own named case.
The escape row names "an immediate double fork" as "the known case" of its condition.
`### R-STATE-30 — Signs Rigger stops on`, line 1339, names "an immediate double fork's grandchild"
as the known case of "a process no read showed, where no read failed". Under the other reading, an
exited starter would still descend. Then any read listing the grandchild would show it, and the
history above would meet line 1303 instead of 1309. Both rows naming the case would then name a
case their own condition excludes. Only the ruled reading lets the document say what it already
says of the double fork.

No row's Scope cell moves in or out of scope, and no row is added, split or merged. The preamble
says that editing a table to move a cell in or out of scope changes what must be true; this edit
moves none.

The id test reads the obligation the same way the agreement section does. Before and after this
edit, W descends from the dispatch, and the row's exception sends W to the section. The section marks
the immediate double fork out, as it did before. Settling which parent the section's rows test
changes no obligation Rigger carries for W or for any other process: it settles which row the
double fork meets, and that row is the one the text already named.

The 1696 journal on PR #1708 found that no text in the section settled either question. This entry
does not contradict that finding: the section's text was silent, while the document as a whole
pointed one way. The owner rules on this argument at the marker.

Keeping the id also keeps `R-STATE-29`'s citations resolving. This is a measurement at `b909423a`:
`grep -rn "R-STATE-29" test | wc -l` returns 12, in 4 files, and `grep -c "R-STATE-29"
ARCHITECTURE.md` returns 6. No `R-` id is added to or withdrawn from `docs/spec/requirements.md`.

## No mechanism

The requirements register's preamble, line 10, says a requirement "names no mechanism", and that
`ARCHITECTURE.md` holds the structure that implements it. The added paragraph uses only "process",
"parent", "started", "exited", "dispatch", "read" and "the `R-STATE-29` row". Each is a term the
section or its row already uses, and none names a module, a call, a signal or a store.

## Checks at the head

Measured in this worktree at the head of `rigger-1711` on 2026-12-11:

- `npm run lint:spec-style`: exit 0, 0 findings in `docs/spec/requirements.md`.
- `npm run check:references`: exit 0.
- `npm run check:ids`: exit 0.
- `npm run matrix`: exit 0, and `git status` shows `docs/derived/test-matrix.md` unchanged.
