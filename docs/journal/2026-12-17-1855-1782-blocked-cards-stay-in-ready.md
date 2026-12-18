ABOUTME: Records how card 1782 proposed R-SCHED-142 to R-SCHED-148, under which Rigger does not
pull a card from Ready while an issue GitHub records as blocking it holds it.

# Blocked cards stay in Ready

Card 1782 asks for requirements under which Rigger never pulls a card from Ready while a blocker
holds it. Read at `origin/main` `8f60134f`, with the owner's rulings in PV-U78 (on #1542) and the
architect's attack and re-check on the card. Done means every acceptance item met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

## What changed

Seven rows join `## R-SCHED`, after the hand-label rows they sit beside. Each takes the next free
id in the group. The highest `R-SCHED` id in `docs/spec/requirements.md` and
`docs/spec/requirements-retired.md` at `8f60134f` is `R-SCHED-141`, and no open pull request's
head on 2026-12-17 holds a higher one (a search of each open head's register for `R-SCHED-14x`
and above found only `R-SCHED-141`).

| Id | What it holds | Acceptance item |
|---|---|---|
| `R-SCHED-142` | only "blocked by" counts as a dependency; its table is the card's "What counts as a dependency" | 2 |
| `R-SCHED-143` | what holds a card, and never pulling or claiming a held card in Ready, as the last read before the claim found its blockers; its table is the card's "States the proposal covers" | 1, 6 to 10 |
| `R-SCHED-144` | a blocked card holds back no other card's pull | 3 |
| `R-SCHED-145` | `rigger plan` reports a blocked card as blocked, never as refused, naming each blocker; its table is the card's "A blocked card that another row also reaches" | 4, 14 |
| `R-SCHED-146` | nothing is escalated, labelled, commented on or moved for being blocked | 5 |
| `R-SCHED-147` | the bound on pulling a card after its release, in a clock-held run | 11 |
| `R-SCHED-148` | a blocked card keeps no run with no clock trigger declared from ending | 13 |

The card's tables say "pulled as today". The register says "Rigger pulls it as it pulls any card",
since a binding document names no history (`AGENTS.md`, "Any role"). The card's Q1 to Q3 marks
stay out of the register, which cites no owner ruling. This entry carries them: the rows for a
close as not planned, as a duplicate and with no reason are Q1; the row for a refused or failed
read is Q2; the rows for a blocker after the claim and for an unclaimed card outside Ready are Q3.

No row names an endpoint, field, query or module. The close reasons appear as the forge shows them
on an issue: completed, not planned, duplicate, or none. `owner/repo#n` is how `rigger plan` names
a blocker in another repository, which is output, not mechanism.

The copies under `docs/spec/requirements/` are left as they are. They bind nothing until #1732
merges, and #1732 writes every requirement file again from `main`'s register.

## R-SCHED-29 is unchanged

`R-SCHED-29` binds a Ready card only where a pull would claim it at every moment from its start to
the end of its bound. A blocked card is one a pull would not claim, so any span holding a blocked
moment matches that table's first out-of-scope row. `R-SCHED-44`'s table already places a card no
pull would claim outside that bound without amending `R-SCHED-29`, and this delta does the same.

`R-SCHED-147` binds the case `R-SCHED-29` leaves out: a card in Ready at its release. Its span
starts at the release, so no blocked moment precedes it. A card that enters Ready after its release
has no blocked moment in its `R-SCHED-29` span, so `R-SCHED-29` binds it, and `R-SCHED-147`'s table
says so. `R-SCHED-147` reuses `R-SCHED-29`'s bound and its rule for a poll whose reads fail, so the
two bounds cannot disagree.

One reading this rests on, and the owner's marker ratifies it with the rows. A pull now reads each Ready
card's blockers. This delta reads those reads as part of "one pull's reads of the board" in
`R-SCHED-29`'s bound, since they are reads the pull makes of the board's cards. Read otherwise, the
bound for a card with no blocker would need widening, and `R-SCHED-29` would change.

## No ratified row changes meaning

Each row a blocked card also meets was read against the new rows. None changes what it requires,
so none is withdrawn.

| Row | Why it stands |
|---|---|
| `R-SCHED-1` | Priority order still orders the pull. `R-SCHED-144` passes over a blocked card as a hand-labelled card is passed over |
| `R-SCHED-6` | A blocked card is no card a pull would claim, as a hand-labelled card is not |
| `R-SCHED-16`, `R-STATE-1` | Nothing about blockers is kept between pulls. An unclaimed card outside Ready continues, under the Q3 row |
| `R-SCHED-29` | The section above |
| `R-SCHED-44` to `R-SCHED-47` | Being blocked is no refusal reason, so their "no other reason" cells hold |
| `R-ESCALATE-10` | It names an escalated card as escalated, never as refused. Never also naming it blocked is a new constraint, held by `R-SCHED-145`'s table |
| `R-FAIL-8` | A failed read of blockers precedes any attempt, so it is no attempt failing in its environment |

## What a test claiming each row asserts

| Id | The observable behaviour |
|---|---|
| `R-SCHED-142` | A Ready card whose only link to an open issue is a sub-issue, parent, body mention, label or a "blocking" relationship is pulled. The same card with that issue recorded as "blocked by" is not |
| `R-SCHED-143` | A Ready card with an open blocker, or one closed as not planned, as a duplicate or with no reason, is neither pulled nor claimed. With every blocker closed as completed, or its relationship removed, it is pulled. A blocker added after the last read and before the claim leaves that pull's claim standing. A refused or failed read leaves the card unpulled at that pull only, with no escalation and admission unchanged. A claimed card, or an unclaimed one outside Ready, whose blocker opens, continues to its end, merge included |
| `R-SCHED-144` | With a blocked card ranked above an unblocked one and one slot free, the pull claims the unblocked card |
| `R-SCHED-145` | `rigger plan` lists a blocked card as blocked, naming each blocker (as `owner/repo#n` in another repository, with its close reason where closed), and never as refused. For each row of its table, `plan` reports what that row's cell states |
| `R-SCHED-146` | Across pulls of a blocked card, Rigger writes no escalation, label, comment or column change for it |
| `R-SCHED-147` | Under a clock-held run with an injected clock, a Ready card whose last blocker closes as completed is pulled no later than the poll interval plus one pull's reads after the close time the forge shows. For a removed relationship, the bound runs from the first read that finds it gone |
| `R-SCHED-148` | A `rigger run` with no clock trigger declared, and a `rigger once`, whose Ready column holds only blocked cards end as they end on an empty board |

## The forge behaviours the card marks unmeasured

| Behaviour | Result | Row it leaves out of scope |
|---|---|---|
| whether the forge records a relationship being removed | stays unmeasured. A read-only scan of the REST timeline of every issue numbered 1400 to 1782 on `williacj/rigger`, on 2026-12-18 UTC, matched events naming "block": 6 `blocked_by_added`, 6 `blocking_added`, and nothing else. No relationship there was removed, so the scan cannot say whether a removal is recorded, and measuring it needs a write this card does not make | none: `R-SCHED-147` counts a removal from the first read that finds it gone, so no row needs a removal record |
| how a blocker in a repository the reader cannot see appears | stays unmeasured. Measuring it needs a blocker set in a repository the reader lacks access to, and this session made no such repository | the `R-SCHED-143` row for a blocker the forge does not report, out of scope with its reason. Where the forge refuses the read instead, the row for a refused or failed read governs |

## The plan verb's line

README's `plan` line reads "show what the next run would pull, and what it refuses, though no sign
that would stop that run". `R-SCHED-145` has `plan` also report blocked cards, which the line does
not name. The line the rows imply is in the pull request body, and `README.md` is unchanged.

## Checks at the head

Run on the laptop in this worktree, 2026-12-17:

| Command | Result |
|---|---|
| `npm run lint:spec-style` | 0 findings, exit 0 |
| `npm run check:references` | 0 pointers, exit 0 |
| `npm run check:ids` | 0 findings, exit 0 |
| `npm run matrix:check` | exit 0, after `npm run matrix` added the seven new ids as gaps |
| `npm run preflight -- 1782` | exit 0 |
