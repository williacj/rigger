ABOUTME: Card #1924 proposes `R-ESCALATE-35`: a pull that cannot read the owner's answer escalates
nothing for the forge's hold on the card's line of work. It records both options and what a test asserts.

# Wait for a pull that reads the owner's answer

This is a proposal. It binds only once the owner's sound marker stands on the pull request and the
pull request merges (`D37` rule 4).

## What the rows left open

The case is a card that the forge's hold on its line of work refuses, at a pull that cannot read the
owner's answer to the card's escalation.

`R-ESCALATE-12` says that Rigger escalates a card "where it refuses the card for what its workspace,
a judge's directory, a scratch directory or the forge's hold on its line of work shows". It adds: "It
escalates at the attempt or pull where the refusal happens, with no second attempt."

`R-ESCALATE-33` says: "Where Rigger cannot read the owner's answer to an escalation of a card, it
dispatches no maker for the card. It names the card and the read that failed, and reads again at a
later pull. That failure escalates nothing, and counts toward no hold."

The first reads as escalating at once. The second says only that the failed read escalates nothing,
and leaves the forge's hold unsaid.

The question has not arisen in a run, because the refusal names only the failed read today. #1922
makes it name what the forge holds too, as `R-WORK-55` requires. The reviewer's attack on #1922's
acceptance found the gap before that work started.

## The two options

**Wait, which the rows take.** The pull names what the forge holds and the failed read, and escalates
nothing for the hold. A later pull that reads the answer escalates the card under `R-ESCALATE-12`, if
the hold still refuses it and no other row stops it. This is what Rigger does today. It costs the
owner time: while the read keeps failing, no label or comment reaches them, and only Rigger's own
output shows the refusal.

**Escalate at once.** The pull escalates the card wherever the hold refuses it whatever the answer
says. The owner hears straight away. It costs three things:

- Rigger writes to a forge that has just failed a read.
- The pull escalates without having read what the owner answered.
- A card whose refusal does depend on the answer must still wait, so one failed read has two
  outcomes.

It also needs code in L2 and new acceptance on #1922.

Under either option Rigger can escalate a card the owner has already answered, because an answer does
not remove the forge's hold. The difference is only whether that pull had read the answer.

Waiting is a judgment. Its premise is that a failed read recovers by a later pull. Nobody has
measured how often these reads fail, or for how long.

## Why a new row, and one sentence in `R-ESCALATE-12`

The register's preamble keeps an id only where an edit does not change what must be true of Rigger.
This settles when an escalation happens, so it takes a new id. `R-ESCALATE-12` would still contradict
the new row, so it gains a sentence naming the exception. It keeps its id, because that sentence
states nothing `R-ESCALATE-35` does not. `R-STATE-10` kept its id the same way when it gained its
exception for `R-STATE-19` (`f51cff93`).

An earlier draft of the row said that `R-ESCALATE-12` governs again at the first later pull that
reads the answer. The architect's attack showed that to be false where the read of the card's
blockers fails at that pull (`R-SCHED-143`), where the escalation label is back on the card
(`R-ESCALATE-10`), and where no answer exists. The row now speaks of its own pull alone.

## What a test claiming `R-ESCALATE-35` asserts

A card's line of work has a merged pull request on the forge, and the read of the owner's answer
fails. After one pull, the card carries no escalation label, its issue holds no new comment, and it
is in the column it was in. #1922 writes that test. Until it merges, the test matrix shows
`R-ESCALATE-35` as a gap.

