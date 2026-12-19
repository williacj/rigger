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
| `R-SCHED-145` | `rigger plan` reports a blocked card no other row reaches as blocked, never as refused, naming each blocker; its table is the card's "A blocked card that another row also reaches", with the order of precedence below | 4, 14 |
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

At `c05e2ca9` the copies under `docs/spec/requirements/` were left as they were, since they bound
nothing until #1732 merged. Since the merge with `main` below, each new row lives in its own file
there.

## R-SCHED-29 is unchanged

`R-SCHED-29` binds a Ready card only where a pull would claim it at every moment from its start to
the end of its bound. A blocked card is one a pull would not claim, so any span holding a blocked
moment matches that table's first out-of-scope row. `R-SCHED-44`'s table already places a card no
pull would claim outside that bound without amending `R-SCHED-29`, and this delta does the same.

`R-SCHED-147` binds the case `R-SCHED-29` leaves out: a card whose start under `R-SCHED-29`, the
later of entering Ready and the end of its last skip, precedes its release. Its span starts at the
release, so no blocked moment falls inside it. Where that start falls after the release, as for a
card that enters Ready, or whose skip ends, once released, the `R-SCHED-29` span holds no blocked
moment. `R-SCHED-29` then binds the card from that start, and `R-SCHED-147`'s row and table say
so. `R-SCHED-147` reuses `R-SCHED-29`'s bound and its rule for a poll whose reads fail, so the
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
| `R-SCHED-142` | A Ready card whose only link to an open issue is a sub-issue, parent, body mention, label or a "blocking" relationship is pulled. The same card with that issue recorded as "blocked by" is not. Two open cards each recorded as blocking the other are both held, and so is a card recorded as blocking itself |
| `R-SCHED-143` | A Ready card with an open blocker, or one closed as not planned, as a duplicate or with no reason, is neither pulled nor claimed. With every blocker closed as completed, or its relationship removed, it is pulled. A blocker added after the last read and before the claim leaves that pull's claim standing. A refused or failed read leaves the card unpulled at that pull only, with no escalation and admission unchanged. A claimed card, or an unclaimed one outside Ready, whose blocker opens, continues to its end, merge included |
| `R-SCHED-144` | With a blocked card ranked above an unblocked one and one slot free, the pull claims the unblocked card |
| `R-SCHED-145` | `rigger plan` lists a blocked card as blocked, naming each blocker (as `owner/repo#n` in another repository, with its close reason where closed), and never as refused. For each row of its table, `plan` reports what that row's cell states. A blocked card in Ready carrying the escalation label and selected by no kind is reported as escalated only. One carrying a hand label and no acceptance is refused naming only its hand labels, and reported blocked |
| `R-SCHED-146` | Across pulls of a blocked card, Rigger writes no escalation, label, comment or column change for it |
| `R-SCHED-147` | Under a clock-held run with an injected clock, a Ready card whose last blocker closes as completed is pulled no later than the poll interval plus one pull's reads after the close time the forge shows. For a removed relationship, the bound runs from the first read that finds it gone |
| `R-SCHED-148` | A `rigger run` with no clock trigger declared, and a `rigger once`, whose Ready column holds only blocked cards end as they end on an empty board |

## The forge behaviours the card marks unmeasured

| Behaviour | Result | Row it leaves out of scope |
|---|---|---|
| whether the forge records a relationship being removed | stays unmeasured. A read-only scan of the REST timeline of every issue numbered 1400 to 1782 on `williacj/rigger`, on 2026-12-18 UTC, matched events naming "block": 6 `blocked_by_added`, 6 `blocking_added`, and nothing else. The scan observed no removal event. It cannot tell whether no relationship was removed or a removal left no event, so it says nothing about whether a removal is recorded. Measuring it needs a write this card does not make | none: `R-SCHED-147` counts a removal from the first read that finds it gone, so no row needs a removal record |
| how a blocker in a repository the reader cannot see appears | stays unmeasured. Measuring it needs a blocker set in a repository the reader lacks access to, and this session made no such repository | the `R-SCHED-143` row for a blocker the forge does not report, out of scope with its reason. Where the forge refuses the read instead, the row for a refused or failed read governs |

## The plan verb's line

`README.md`'s `plan` line at `8f60134f` reads:

> show what the next run would pull, and what it refuses, though no sign that would stop that run

`R-SCHED-145` and `R-SCHED-143` have `plan` also report each blocked card, naming each blocker, and
each card whose blockers could not be read. The line names neither, so the wording the rows imply
is:

> show what the next run would pull, what it refuses, and what it holds back for a blocker, though no sign that would stop that run

`README.md` must change to carry it: the verb list is the CLI contract (`AGENTS.md`, "What binds"),
and the line as it stands names no blocked card. That change is left to the owner, since this
card's "Lands in" excludes `README.md`, and this card leaves `README.md` unchanged.

## Round 1

The three judges ruled needs revision at `7154dd78` (1787#issuecomment-7837748543,
1787#issuecomment-7838647142, 1787#issuecomment-7841357859). The PM then revised item 19, and the
card's acceptance digest is now `b583ccd6`. Each finding and its fix:

| Finding | Fix |
|---|---|
| An issue the card blocks was never its blocker, so a cycle or a card blocking itself contradicted the cycle row | `R-SCHED-142`'s table now excludes only what the outgoing relationship alone establishes. An incoming "blocked by" the forge also records still makes the issue a blocker |
| Two rows of `R-SCHED-145`'s table each governed alone for an escalated card no kind selects | the table's lead now orders the rows: the first of status label, escalation label and epic or no kind governs alone, as `R-SCHED-44`'s table orders them, so `R-ESCALATE-10`'s report stands. A hand label then governs beside the skip and admission rows, and its cell keeps `R-SCHED-44`'s "no other reason". Every other row governs as it does without the blocker |
| `R-SCHED-145`'s lead row packed three exceptions into one sentence (spec-style rule 4) | the row states the plain case, and the table's numbered order carries the conditions |
| `R-SCHED-147` started `R-SCHED-29`'s bound when the card enters Ready, dropping the later end of a skip | `R-SCHED-147` and its table now defer to `R-SCHED-29`'s own start wherever it falls after the release |
| The journal said no relationship was removed | it now says only what the scan observed |
| Item 19, revised | "The plan verb's line" quotes the implied wording and says `README.md` must change, which is left to the owner |

## The merge with main that holds one file per requirement

After the three round 2 judges ruled sound at `c05e2ca9`, this branch merged `origin/main` at
`0c0342f7`, without rebasing. #1732 had merged there at `391146e6`, moving the register to one file
per requirement under `docs/spec/requirements/`. `docs/spec/requirements.md` now holds the
preamble and the groups, and the merge takes it exactly as `main` has it.

The register preamble on `main` puts a row whose cell does not open with `—` in its own file,
`docs/spec/requirements/R-GROUP-#.md`, with its dimensions table directly after its row table. None
of the seven rows opens with `—`, so each heads its own file. Each file follows the layout of the
files #1732's generator wrote, such as `R-SCHED-44.md`: the `ABOUTME:` line, a blank line, the row
table's header and delimiter, the row, then a blank line and the row's dimensions table where it
has one. `R-SCHED-142`, `-143`, `-145` and `-147` carry a table; `-144`, `-146` and `-148` do not.

No row's text changed. A script on the laptop on 2026-12-18 took, for each id, the row line and its
`### R-SCHED-# — ` section from `c05e2ca9:docs/spec/requirements.md`, and the same from the new
file. It compared the two byte for byte and printed the first 12 hex digits of each SHA-256:

| Id | At `c05e2ca9` | In its file | Result |
|---|---|---|---|
| `R-SCHED-142` | `baa290390179` | `baa290390179` | identical |
| `R-SCHED-143` | `63adba9945cd` | `63adba9945cd` | identical |
| `R-SCHED-144` | `627a4fdcd722` | `627a4fdcd722` | identical |
| `R-SCHED-145` | `8c09ec2579ad` | `8c09ec2579ad` | identical |
| `R-SCHED-146` | `e1df39bf908a` | `e1df39bf908a` | identical |
| `R-SCHED-147` | `cc842b6d7c92` | `cc842b6d7c92` | identical |
| `R-SCHED-148` | `8b826f82d1c9` | `8b826f82d1c9` | identical |

`npm run matrix` regenerated `docs/derived/test-matrix.md`, which again lists the seven ids as
gaps. At the merge, `check:ids`, `check:references` and `lint:spec-style` each report 0, and
`matrix:check` and `preflight -- 1782` each exit 0.

## Checks at the head

Run on the laptop in this worktree on 2026-12-17, and again after the round 1 fixes on 2026-12-18, with the same results:

| Command | Result |
|---|---|
| `npm run lint:spec-style` | 0 findings, exit 0 |
| `npm run check:references` | 0 pointers, exit 0 |
| `npm run check:ids` | 0 findings, exit 0 |
| `npm run matrix:check` | exit 0, after `npm run matrix` added the seven new ids as gaps |
| `npm run preflight -- 1782` | exit 0 |
