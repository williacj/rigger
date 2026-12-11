ABOUTME: Records what card 1710 learned: an answer is read only where the unanswered pass would act on
a critical ruling, so the owner's critical marker must reach rule 1 before the owner's column moves a card.

# The owner's critical ruling before the move to review

The first fix for item 1 made the owner-column continuation fire on the owner's older critical
ruling, and the test stayed red. The card reached `reviewAnswer` with no answer read at all. L2
reads the owner's answers in two passes: first it computes the card's action with no answer, and it
reads the timeline only where that action is one "An answered escalation" lists. The owner's
critical marker beside a reviewer's revision answered `move` on that first pass, which is not on the
list, so the second pass never ran.

Reading on the move would have met the item and contradicted the architecture's "a card's moves and
its merge cost no read". The architect placed the fix in rule 1 instead: in the owner's column a
valid owner marker ruling critical escalates under `R-ESCALATE-6` whatever the agents rule. The
first pass then answers `escalate`, the read happens, and `R-ESCALATE-34` turns the escalation into
the continuation. The owner's critical marker is still answered by `ownerAnswer`, now reached
whatever the agents rule, so the network-boundary inventory's rows for its lines hold unchanged.

The lesson for the next card in this loop: the two-pass read holds only while every critical ruling
produces the critical escalation on the first pass. A rule that answers a critical ruling with
anything else first hides the answer from it.

A line found moved or deleted at composition now goes back to L2 through the same `workspace`
outcome L1's line check uses, so `failedAttempt` records it as `out` and decides `stop`, and L3
follows that decision instead of building the failure itself.
