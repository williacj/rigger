ABOUTME: Card #1930 proposes `R-ESCALATE-36`: Rigger does not escalate a hand-labelled card in Coding for the
forge's hold on its line of work. It records both options and what a test asserts.

# Leave a hand-worked card in Coding

This is a proposal. It binds only once the owner's sound marker stands on the pull request and the
pull request merges (`D37` rule 4).

## What prompted it

A person works a card by hand: the card is in Coding, carries its hand label, and has a branch pushed.
Nothing is wrong with it. `R-SCHED-49` has Rigger answer it as any other card, so `R-ESCALATE-12`
escalates it and moves it to the owner's column.

The architect found this while attacking #1925, which makes Rigger escalate more cards in Coding.

At `c8ded050`, each case below ran one `rigger once` over the test suite's fake forge and logical
agents, on a hand-labelled card in Coding never escalated before.

| What the forge holds of the card's line of work | What Rigger did |
|---|---|
| nothing | refused it, naming the hand label |
| the branch, with no pull request or with one closed without merging | escalated it as ambiguous and moved it to the owner's column |
| two open pull requests, or a merged one | the same escalation |
| one open pull request: a judge owed, coverage ruled insufficient, a critical ruling, or every judge sound and the pull request mergeable | refused it, naming the line of work, and escalated nothing |
| one open pull request: a judge ruling that it needs revision | refused it, naming the hand label |

The fourth row escalates nothing because of the fault #1925 fixes for every card.

## The two options

**Exempt the card, which the rows take.** Rigger refuses the card and leaves it in Coding, with no
label and no comment. It costs two things:

- A hand-worked card that does need tidying, such as one left in Coding after its merge, or one with
  two open pull requests, is named only in Rigger's own output.
- The same silence covers a card whose Rigger maker stopped in Coding and which a person then
  labelled. Nothing tells the owner unless they read Rigger's output, remove the label, or move the
  card to Review.

**Escalate it as any other card.** Rigger labels the card, comments, and moves it to the owner's
column. The person is interrupted for healthy work and must put the card back. An answer does not
lift the hold of a merged pull request, of two open ones, or of one still owed a judge. So the card
is escalated again each time it is put back.

Exempting the card is a judgment. Its premise is that whoever labels a card is watching it. Ready
works this way now: the table of `R-SCHED-44` has Rigger escalate nothing for a hand-labelled card
whose line of work the forge holds.

A narrower exemption, for one open pull request alone, was set aside. A person pushes the branch
before opening the pull request, so the alarm would come one step earlier.

## Why a new row, and the two rows that name it

The register's preamble keeps an id only where an edit does not change what must be true of Rigger.
This does change it, so it takes a new id. `R-ESCALATE-12` and `R-SCHED-49` would each contradict the
new row, so each names it as an exception. They keep their ids, because those words state nothing
`R-ESCALATE-36` does not. The table of `R-SCHED-49` gains the matching row.

The tables of `R-FAIL-8`, `R-WORK-56` and `R-WORK-57` say that such a card escalates "under
`R-ESCALATE-12`", so they carry its exceptions and stay as they are.

A critical ruling is not exempt. `R-ESCALATE-6` requires that escalation, and its cause is a judge's
verdict, not the forge's hold.

## What a test claiming `R-ESCALATE-36` asserts

A card in Coding carries a hand label, and the forge holds its branch with no pull request. After one
pull, the card carries no escalation label, its issue holds no new comment, and it is still in Coding.
The same holds with two open pull requests, with a merged one, and with one that is owed a judge, has
its coverage ruled insufficient, or is sound and mergeable. The same card in Review or in the owner's
column, with its branch alone or with two open pull requests, is escalated as ambiguous.

#1925 writes that test. Until it merges, the test matrix shows `R-ESCALATE-36` as a gap.
