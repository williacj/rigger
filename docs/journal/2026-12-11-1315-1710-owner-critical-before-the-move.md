ABOUTME: Records what card 1710 learned: an answer is read only where the unanswered pass answers one of
the actions "An answered escalation" lists, so the owner's critical marker must not answer a move first.

# The owner's critical ruling before the move to review

The first fix for item 1 made the owner-column continuation fire on the owner's older critical
ruling, and the test stayed red. The card reached `reviewAnswer` with no answer read at all. L2
reads the owner's answers in two passes. First it computes the card's action with no answer, and it
reads the timeline only where that action is one "An answered escalation" lists: a maker's
dispatch, a refusal for what the forge holds of the line of work, a loop-raised escalation for spent
rounds or for a fault that must not merge, or a dispatch of the judges. In the owner's column, the
owner's critical marker beside a reviewer's revision answered `move` to review on that first pass,
which is not on the list, so the second pass never ran.

Reading on the move would have met the item and contradicted the architecture's "a card's moves and
its merge cost no read". The architect placed the fix in rule 1 instead. In the owner's column, a
valid owner marker ruling critical no longer moves the card to review: the card reaches
`ownerAnswer`, which escalates it as critical. An agent judge's own critical ruling still escalates
first, on the agents' reasons, as at the merge base. The first pass then answers `escalate`, the
read happens, and `R-ESCALATE-34` turns the escalation into the continuation. Keeping the escalation
in `ownerAnswer` left the network-boundary inventory's rows for its lines unchanged.

The lesson for the next card in this loop: in the owner's column, a rule that answers the owner's
critical ruling with an action off that list hides the owner's answer from the card.

Round 1 found that the new continuation also skipped a reviewer's ruling that the acceptance's
coverage is insufficient, which the merge base reached by moving the card to review. The
continuation now returns the acceptance to its author first, as rule 4 does in review.

A line found moved or deleted at composition now goes back to L2 through the same `workspace`
outcome L1's line check uses, so `failedAttempt` records it as `out` and decides `stop`, and L3
follows that decision instead of building the failure itself.
