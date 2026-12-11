<!-- ABOUTME: Records how card 1656 read the owner's answers into L2's facts call, what it changed in the test doubles, and what it left for other cards. -->
# An answered card continues on the line of work the forge holds

Card #1656 builds "An answered escalation" in `ARCHITECTURE.md`'s "Escalation" section. L2's
facts call now reads a card's issue timeline wherever its next action, with no answer read, would
be a maker's dispatch, a refusal for what the forge holds, a loop-raised escalation or a dispatch
of its judges. It records `escalation.answers` when it first reads an answer, and L3 records one
naming each maker's dispatch id before it dispatches that maker.

The facts call takes the answer reads as their own argument, `answers`, which `once` and `plan`
hand it. Existing tests build the facts call over doubles that answer only the line-of-work
reads, and several of them assert exactly which reads it makes. The card's acceptance lets no
existing test line change outside its grant class G1, so a facts call that is handed no
`answers` reads none, as at the merge base.

Two reads join the read side: the issue's label changes, from its REST events, which the
timeline read's failure falls back on; and a branch's head, which an answered card's maker
continues from (`R-WORK-66`). Each has a contract case, a forge case in the in-process manifest
and a test over the fake gh.

What the test doubles needed, each added rather than changed:

- The fake repository keeps a pull request closed without merging at the head it was closed at.
  It used to follow the branch on the test's `origin`, so a line pushed after a close could not
  be told from the closed head.
- The fake repository and the fake gh answer an issue only the board holds with no label change,
  and the fake gh answers that issue's timeline from the labels the board gives it.
- `test/loop.test.mjs`'s captured protocol gained a timeline reply, marked as not measured.

An answered Owner card's maker moves the card from Owner to coding under the cause
`continuedFromOwner`, the one cause that move already has.

Round 1's judges found that L3 asked the bare next action, not the facts call's, within an
attempt and after a maker, so a continuing, provisioned or retried maker lost its answers and its
exit never joined the answer. L3 now keeps each claim's facts-call answer and asks it on every
path. The same round moved four other rules into place:

- The owner's marker, which carries no dispatch id, is ordered before an answer as an agent's is.
- A Coding card's plain refusal for its held line reads the answer first.
- The line's head is read only where it can change the action, and a head gone since the branch
  read waits for a later pull.
- A maker resumed from the line is settled as a continuing one.

The first reading of an answer is recorded after the record is read again in the same turn, so
overlapping pulls write it once. The timeline is read again after the head, so a maker's
instruction carries the answer as the forge holds it then.

The closed-head behaviour of the fake repository is now tied to a capture: pull request #877 of
this repository, closed, still answers the head it was closed at while its branch has moved.

Round 2's judges found the same three classes again, and PV-K47 narrowed each to one defined
point. A maker's answers now come from one composition read: L2 reads the issue's timeline where
L3 composes that maker, fills the instruction's answers slot from that read, and records its
`escalation.answers` from the same read. The re-read after the head read is gone. A critical
ruling started after the answer escalates in Coding too. L2 reads the line's head again where L3
composes the maker, and a head that moved or is gone since the facts read starts nothing that
pull. L2 also reads the answers after a maker settles, before the judges it is then owed.

At round 3, L2's production lines exceeded the budget row this branch carries. I measured them with `countProductionLines`
from `scripts/package-budget.mjs` over `src/workflow/` less `gate.mjs`. The merge base `8d23466e`
held 1,586, and the round-3 working tree held 1,755, against that row's 1,600.

Round 3's judges found six more gaps, which PV-K52 restricted to one final fix:

- The answers were placed into the instruction as a replacement string, so `$&` in a comment
  changed in transit. They are now joined in, never used as a pattern.
- A first answer given after the facts read reached no maker, because composition ran only where
  the facts had already found an answer. L3 now has L2 compose every maker. L2 reads the timeline,
  falling back on the label changes as the facts call does.
- The line's head is now read after that timeline read, immediately before dispatch. A moved or
  deleted line stops the card as L1's own line check does, so the run's next pull reads it again.
- In the owner's column, an agent's critical ruling from before the answer continues the card. Its
  maker is given that ruling and the owner's own at full verdict.
- A first pull request opened at the head a maker resumed from is work, not an answer of nothing.
- A first reading the sink refuses after a maker now fails that settle.

The budget row for L2 on `main` (`8f1e6847` and later) is 1,800. I measured L2 with
`countProductionLines` from `scripts/package-budget.mjs`, over `src/workflow/` without `gate.mjs`,
on this card's working tree: it holds 1,768 lines.

Left for other cards: `R-ESCALATE-32` and `R-LOOP-33`, as the card says.
