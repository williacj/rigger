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

Left for other cards: `R-ESCALATE-32` and `R-LOOP-33`, as the card says. The owner's own critical
marker in the owner's column still escalates whatever its order against an answer: the card's
items name agent judges' markers only.
