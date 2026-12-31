<!-- ABOUTME: The operating reference: where to look up each fact a person running Rigger needs, as links to
the documents that own it, and a short FAQ. -->

# Rigger reference

This reference is where you look a fact up while you operate Rigger. The [guide](guide.md) is how
you operate it, in order, and each section here links to its matching section there. This page
retypes none of the facts it points to: each section names the document that owns its fact, and that
document is the one to read.

## Verbs

The verbs, in order, with what each does, are the list in
[`README.md`](../README.md#install-and-usage), "Install and usage". That list is the CLI contract.
How the verbs fit a working day is the guide's [daily operation](guide.md#daily-operation).

## Config keys

Every key a consumer can set, and its shape, is declared in [`ARCHITECTURE.md`, "Extension
points"](../ARCHITECTURE.md#extension-points): the table, and the paragraphs below it that give each
key's form. The order you set them in is the guide's [setup](guide.md#setup).

## Board columns and labels

- **Columns.** Their display names are declared in the "Engine settings" row of [`ARCHITECTURE.md`,
  "Extension points"](../ARCHITECTURE.md#extension-points).
- **Kind and epic labels.** The consumer declares them, in the form the "Kinds of work" row of
  [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points) gives.
- **The escalation label.** It is named in [`ARCHITECTURE.md`,
  "Escalation"](../ARCHITECTURE.md#escalation), and `D27` in
  [`docs/spec/decisions/D27.md`](spec/decisions/D27.md) records why it exists and who removes it.

What a card's column or labels tell you when it seems stuck is the guide's
[troubleshooting](guide.md#troubleshooting).

## Escalation categories and destinations

The categories are fixed by Rigger, and a consumer adds none
([`R-ESCALATE-13`](spec/requirements/R-ESCALATE-13.md)); the "Escalation categories" row of [`ARCHITECTURE.md`,
"Extension points"](../ARCHITECTURE.md#extension-points) names them, and
[`R-ESCALATE-19`](spec/requirements/R-ESCALATE-19.md) defines what each one covers. How you answer one
is the guide's [answering escalations](guide.md#answering-escalations).

Every category goes to the owner unless the consumer names a role for it. The "Escalation
destinations" row of [`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points)
says where each goes and what the validator refuses, and the `escalate` line of the config shape
that section publishes is where a consumer names a role. Rigger refuses a configuration naming a
role for a recorded-decision change or for critical ([`R-ESCALATE-14`](spec/requirements/R-ESCALATE-14.md)).

A role receives an ambiguity a maker raised, and the loop's own only where
[`R-ESCALATE-37`](spec/requirements/R-ESCALATE-37.md) sends one there. The loop's other escalations go
to the owner whatever is configured ([`R-ESCALATE-15`](spec/requirements/R-ESCALATE-15.md)). A card already sent to a role
([`R-ESCALATE-16`](spec/requirements/R-ESCALATE-16.md)), and a card whose kind names that role as its maker or a
judge ([`R-ESCALATE-17`](spec/requirements/R-ESCALATE-17.md)), go to the owner instead.

## The marker vocabulary

Markers are owned by [`ARCHITECTURE.md`, "The gate"](../ARCHITECTURE.md#the-gate), under
["Markers"](../ARCHITECTURE.md#markers), and verdicts by the "Verdict vocabulary" row of
[`ARCHITECTURE.md`, "Extension points"](../ARCHITECTURE.md#extension-points); this page retypes
neither.

Where markers sit in the loop is the guide's [how the loop works](guide.md#how-the-loop-works).

## FAQ

What Rigger is, at length, is the guide's [what Rigger is](guide.md#what-rigger-is).

**Can the agent that made a change also approve it?** No: no judge is the maker, and no
configuration removes that separation ([`R-LOOP-3`](spec/requirements/R-LOOP-3.md)).

**Does a new commit, or an edited acceptance, undo a verdict?** Yes, for the gate, which counts a
verdict only where it ruled on the work being merged and against the card's current acceptance
([`R-GATE-7`](spec/requirements/R-GATE-4.md)).

**Where does Rigger keep a card's state?** On the board, since Rigger persists no card workflow
state of its own ([`R-STATE-1`](spec/requirements/R-STATE-1.md)).

**What happens to a card no kind of work selects?** Rigger never pulls it, never reports it as
refused, and leaves it on the board ([`R-SCHED-11`](spec/requirements/R-SCHED-11.md)).

**Does Rigger store my credentials?** No: it uses the ones you have already given its tools
([`R-SAFE-1`](spec/requirements/R-SAFE-1.md)).
