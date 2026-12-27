<!-- ABOUTME: Records the change that sends every judge back when a maker answers by the pull request's description alone, with the runs, receipts and test changes its judges read. -->

# #2100 — A description-only answer sends the judges back

Branch `rigger-2100`, which the topic rule `rigger-{number}` gives. Route, from the kind, the label
`type:change` and `rigger.config.mjs`: maker `engineer` on Claude; judges `reviewer` and `architect`,
both on Codex. Dispatched by hand. `ARCHITECTURE.md` changes, so the merge needs the owner's marker.

## What changed

- L0 gains one read, `readPullRequestBody`.
- L2 reads the description just before a continuing maker starts, and L3 hands its digest back unread
  at the settle. Where the maker exits 0 at the head it was given, L2 compares the two.
- Where only the description changed, L2 records `review.described`, posts the set-aside comment, and
  moves the card to Review once a read shows it.
- `readMarkers` reads that comment, so the engine and the gate stop holding the same earlier verdicts.
  The gate reads the forge alone, and no event reaches it.
- `describedAnswer` in `next-action.mjs` finishes in a later run what a stop or a lasting fault left.

## Three things the tests found

- While the forge briefly shows another head after the event is recorded, the settle must keep
  `setAsidePosted`. Dropping it compared the descriptions again and escalated the card.
- In a run with no clock trigger, an unasked owner's standing `needs revision` sent its maker once and
  then never again, because L3 took the second for the first. That answer now also carries the agent
  judges' comment ids, and only where a set-aside comment exists.
- A post the forge refused may have landed. Retrying it at each read of the settle left up to
  thirteen comments where reads hid them. The architect ruled that a settle retries once, at its last
  read, and the card was revised to say so before the first push.

## The attack before the first push

An independent agent attacked the work at `e5382eb5` and found no wrong behaviour. It reported that
29 faulted settles posted at most two comments each and every later run at most one, and that 163,296
combinations of verdicts lifted no refusal and added no merge. It found one rule no test held, that a
pull request at another head than the event names is answered as any other, and one filter that could
never drop anything. The rule now has a row, held by m44, and the filter is gone.

## Round one

Both judges ruled `needs revision` at `f18e1d75`. The architect ruled on their four findings about
behaviour, and the card was revised to say so.

| Finding | What was wrong | What holds now |
|---|---|---|
| A | In Coding the engine read the agent judges' rulings alone, so a maker the owner asked for was lost to a failed read, a stop or a failed exit, and the card escalated | `reviewAnswer` hears the owner there; one that needs revision continues the maker, given each ruling that asked |
| B | An earlier maker on a pull request since replaced was not counted | `describedBefore` compares the head and the acceptance alone; a comment still counts only on its own pull request |
| C | A later run whose post was refused did not look whether it had landed | it reads once after any attempt, and names both the refusal and what the read showed |
| D | The card had the settle wait for a timeline it does not need | the code stays and the card's words changed; a test holds that nothing waits |
| tests | The raiser of `D-11`'s escalation, the category of a conflict's, and the notice of every judge but one went unchecked | every row that compares what a card holds now compares each escalation's category and raiser, and the notice is checked for each judge of a panel |

With the new test file over the source at `f18e1d75`, 67 of its 301 tests and subtests fail: the rows of
A, B and C and their parents. A receipt then found three of the new rows matching the words "does not
show", so they now match what is named instead. No row of D fails there, as the ruling says. The first draft of D's fix
made the settle wait for the timeline. It was taken out on the ruling, before any commit.

The same agent attacked A to D again at `926373fe`, whose source stood until round two. It
reported no wrong behaviour in 5,850 histories: the five ways a revision is asked for, two faulted runs
in a row, and an owner's verdict arriving before the second or the third run. It says it did not run a
pull request replaced between two faults, or an owner's verdict that lands during a run.

Two notes came with that, neither a defect of this change:

- An owner's `critical` verdict written after the owner answered an earlier escalation continues the
  maker in Coding. `ARCHITECTURE.md` orders a marker with no dispatch id before the answer, and Review
  and Owner do the same at the base. So the card's "`critical` with no answer after it" escalates only
  where the owner has never answered an escalation of that card.
- Where the board refuses the move of a held-line escalation, its label never lands. After a later maker
  and a sound judge, a card whose kind names the owner is escalated for that reason once more, at its new
  head. The base does so too, nothing merges, and this card leaves it alone.

## Round two

Both judges ruled `needs revision` at `41e55042`, on two faults. The architect ruled on both, and the
card was revised to digest `1a6cd126…`.

| Finding | What was wrong | What holds now |
|---|---|---|
| E, both judges | In Coding, with the agents sound and an owner's `critical` the owner had since answered, L2 took no action while the forge read the pull request's mergeability as unknown. So it never read the answer, at that pull or any later one | `answerReading` also reads the answer where a maker would start were every ruling to come before one |
| F, the reviewer | The comment was refused and a person moved the card to Review. Rigger accepted the standing revision, and its maker's start failed. The next run then posted the old comment and sent a judge, so that maker never ran | `pendingDescription` ends an unfinished answer at any dispatch for the card and any `transition` of it |

The rows came first. Over the source at `41e55042`, E failed in Coding for both kinds of panel, at
`unknown`, as the judges found, and also where the read of the mergeability itself fails. No row of
Review or Owner failed. F's row failed as the reviewer reported it.

E has one effect more. Where such a card's timeline cannot be read, L2 now refuses the card and names
the read, where at an unknown mergeability it took no action. The architect confirmed it, since it is
what L2 does at a known mergeability (`R-ESCALATE-33`). A test holds it.

The same agent attacked both fixes at `M`. It ran 4,250 random histories of two to six faulted runs
and then clean ones, and 1,600 directed cases from a refused comment and a move by hand. It reported
nothing that needs a change. The same checks over the source at `41e55042` raise both old faults.

One history of the 4,000 merged on verdicts a set-aside comment followed. The board refuses the move
after a read showed the comment, a person moves the card to Review or Owner, and the forge's reads
then hide the comment. That is the last sentence of the card's "Limits" 4. With the comment visible
the judges are sent back and nothing merges.

It says it did not run an event the record refuses, "Limits" 5 included, a person who acts during a
run, a pull request or an acceptance changed partway, a run a clock trigger keeps up, the Temporal
path or a real forge.

## Round three

Both judges ruled `needs revision` at `284a4d89` on item 24 alone, and reported that the code passed
every case they tried. Both faults were in `test/description-answer.test.mjs`, and `src/` did not change:

- An owner's `sound` with an item unmet met a mergeable pull request alone. A mutation that drops it
  at an unknown mergeability survived the file.
- The row "insufficient on coverage" held a marker with no `coverageReason`. No reader takes that, so
  the row repeated the unreadable one.

The table for Coding now runs whole scenes. This is what covers each combination item 24 names, each
at two panels, one naming the owner, and at an agent judge that is sound and one that needs revision:

| The owner's ruling | Mergeable | Conflicting | Unknown | The read fails | After a maker that exited non-zero, at all four | Held by |
|---|---|---|---|---|---|---|
| `needs revision` | yes | yes | yes | yes | yes | m61 to m64 |
| `sound` with an item unmet | yes | yes | yes | yes | yes | m65 to m68 |
| `critical`, then the owner's answer | yes | yes | yes | yes | yes | m69 to m72, m78 |
| `critical` with no answer after it | yes | yes | yes | yes | asks for no maker | m57 |
| insufficient on coverage, readable | yes | yes | yes | yes | asks for no maker | m73 |
| unreadable | yes | yes | yes | yes | asks for no maker | m74 |
| edited | yes | yes | yes | yes | asks for no maker | m74, m75 |
| naming a provider | yes | yes | yes | yes | asks for no maker | m76 |
| sound | yes | yes | yes | yes | asks for no maker | m77 |
| absent | yes | yes | yes | yes | asks for no maker | the rows compare with it |

That is 160 rows for the rulings and 48 for the failed maker. Each compares the makers started, the
rulings each was given, the escalations and the merges, of which there are none.

Each verdict body in the file now goes through `reading`, which fails the test unless it parses to the
state and the fields its name claims. With the former fixture put back, the file fails at once with
"a fixture should read as marker: coverage is ruled insufficient with no coverageReason".

The architect also noted, without blocking, that the first Coding test claimed `R-ESCALATE-34` though
round two had left the answered `critical` to the test beside it. The table above holds that case
itself, so the claim stays. The architect's own mutation, which 37 passing tests had let through, is
m78, and the table fails on it.

## Where it meets #2071

#2071 reached `main` while this was open. It sends a merge the forge refuses to the owner, where L2
still answers that merge on a second read. A set-aside comment bears on it in two orders, and a new
test holds both. Where the judges ruled after the comment, the card escalates once, and the owner's
answer has the merge asked for again, with no maker, judge or comment more. Where the comment comes
while the merge is asked for, the second read owes the judges instead, so nothing escalates and a
later run sends them. No source line changed for either. Every row of evidence below but the live
case was taken again after the merge.

## Verification

Measured on one macOS host. `B` is the merge base, `439e5976`. `M` is `4da6e9ca`, the commit that merges
`B` in, where only the generated test matrix conflicted. `H` is `4923e65e`, round three's tests. After `M`
only `test/description-answer.test.mjs`, the generated matrix and this file change, so `src/` is the
same at both. The commit after `H` changes only this file.

| Command | At | Result |
|---|---|---|
| `npm test` | `b6c66d50`, the base the work started from | exit 0; 9778 tests, 9776 pass, 0 fail, 2 todo |
| the commit hook, which runs only the deterministic test files a commit touches | `926373fe`, the round-one fixes | exit 0; 7345 tests, 7343 pass, 0 fail, 2 todo |
| the commit hook, the same way | `c7956bc7`, the round-two fixes | exit 0; 7711 tests, 7709 pass, 0 fail, 2 todo |
| the merge commit's hook, which since #1820 runs the whole deterministic tier | the tree of `M` | exit 0; 10640 tests, 10638 pass, 0 fail, 2 todo |
| `npm run test:host --` the eleven host files below | `M` | exit 0; 298 tests, 233 pass, 65 skipped |
| `npm test -- test/run-host.test.mjs` | `M` | exit 0; 1 test, 1 pass |
| the push hook, the whole deterministic tier | `284a4d89` | exit 0; 10640 tests, 10638 pass, 0 fail, 2 todo |
| the commit hook, which runs the touched test file | `H` | exit 0; 935 tests, 935 pass |
| `RIGGER_LIVE_GH=1 npm run test:host -- --test-name-pattern="gh contract against real gh: a pull request's description" test/gh-contract-host.test.mjs` | `c682074b`; no later commit touches this read or its case | exit 0; 1 pass |
| `npm run matrix:check`, and each of `check:references`, `check:paths`, `check:ids`, `check:words`, `check:headers`, `lint:spec-style`, `budget:package`, `budget:instructions` | `H` | exit 0 |
| `npm run preflight -- 2100` | `H`, with this file still uncommitted | every check passes but `clean`, which names this file; run again on the commit that holds it |

The host files are those that load a double or world this change edits: `card-workflow`,
`escalation-loop`, `escalation-once`, `gh-contract`, `in-process-fixtures`, `judge-dispatch`, `loop`,
`loop-pull`, `loop-world`, `once` and `provider-codex`, each `test/<name>-host.test.mjs`.
`test/run-host.test.mjs` loads them too. Despite its name it is in the deterministic tier, so
`npm run test:host` first refused it as "not on the host list", exit 1, and ran nothing. The 65
skipped are the live GitHub cases, which run only where a run opts in. Of those I ran the new one
alone. The rest of the host tier was not run.

The push hook runs the whole deterministic tier again at the head it pushes. The whole tier has more
tests than the runs at `926373fe` and `c7956bc7` because those hooks picked files, not because any was lost.

Before the first push, one commit attempt was refused by an unrelated failure. Two rows of `test/workspace.test.mjs` titled
"given a topic ps prints another way, and a live git worktree add …" failed, naming a live
`git worktree add` that was not the test's own, while other work ran on the host. No path this change
touches is on that route. The file then passed alone, 319 of 319, and the next attempt's hook
passed. The first push was refused by the pre-push suite over this entry's own form: `absorption-check`
read its "Searches" section as a list of one.

`ARCHITECTURE.md`'s changed lines equal the revised card's diff and its "line budget" section, compared
line by line by a script. `npm run budget:package` at `B` and at `H` counts 14,715 and 14,864 production
lines: 7 more in L0, 140 in L2 and 2 in L3, so those rows rise by 10, 140 and 10 and the total by 160,
to 14,900.

## At the merge base

`npm run proof:diff -- test/description-answer.test.mjs --timeout 900`, head `H`, base `B`:

| Verdict | Tests, subtests included |
|---|---|
| proves | 418 |
| passes at the base | 496 |
| no verdict at the base | 21 |
| fails at the head | 0 |

Of the 21, 19 are parents, whose only failure at the base is that their subtests failed. The other two
are the rows of the unread timeline where the mergeability read fails too, one for each panel. At the
base L2 decides nothing for them, so the test meets a missing decision before its assertion. The rows
beside them, at an unknown mergeability, prove the same rule.

The 496 are rows whose required outcome is the base's own:

- 344 rows of "every verdict that continues the maker": all 288 of Review and Owner, which that fault
  never reached, and the 56 of Coding that the base already answers so.
- 112 rows of "in Coding, an owner's ruling": those whose owner's ruling asks for no maker.
- 4 rows of the unread timeline, at a mergeability the forge knows.
- 36 from round one: the description untouched (`D-1`, `D-4`), the answers with a rule of their own
  (`D-9` to `D-11`), the comments that must have no effect (`W2` to `W4`), an unasked owner's verdict
  (`W5`), a judge that no comment names, a stop before the event (the first `S1` row) and an answer
  already finished.

The mutations below show that the 36 discriminate, and the 112 but for the rows with no owner's ruling,
which the others are compared with. The 348 others guard what already held.
The rows that E concerns are among the 418, and m60 fails them.

The same command over `test/set-aside-memory.test.mjs` gives 2 `proves`, the changed row's two cases,
178 that pass at the base and 1 parent with no verdict.

## Tests this change adds

Each row names the defect the test catches. "Survived" names the receipts in the next table that ran
it and changed a fact it reads. "None" records that the test reads no fact the card leaves open: it
compares verdict outcomes, counts, columns and fields the card fixes.

In `test/description-answer.test.mjs`:

| Test | The defect | Survived |
|---|---|---|
| a continuing maker that changes only the description … | a description-only answer escalates, or whitespace or a person's edit is not counted | s01 |
| … leaves the description as it found it … | the judges are sent back though nothing changed | none |
| a second description-only answer … escalates … | the maker and the judges run without end | s01, s04 |
| an earlier such maker only a set-aside comment names … | the comment is not read when the event record lacks the maker | s04 |
| an earlier description-only answer before the owner's answer … | the count ignores the owner's answer, the head or the acceptance | s01 |
| a commit, a failed exit or the maker's own escalation … | the description overrides an answer that already has its own rule | none |
| D-12 … | a maker starts with nothing to compare its description with | s01, s06 |
| a fault at the settle that ends within the minute … | a passing fault escalates the card, starts a maker, or posts more than one comment | s01 |
| once the event is recorded, no later read … compares … | a brief wrong head or old description undoes a recorded answer | s01 |
| a fault at the settle that outlasts the minute … | the fault is not named, the comments are not bounded, or a later run does not finish | s01, s05, s07 |
| a comment the reads keep hiding … | a later run moves the card on a comment no read shows, or posts more than one | s01, s07 |
| a run a clock trigger keeps up … | a run that stays up posts again at each poll | s01 |
| a maker sent for a conflict … | the rule covers only makers a verdict sent | s01 |
| the judges sent back spend no round … | the set-aside round is counted and the card escalates early | s01 |
| one run with no clock trigger … | the run's memory of a judge it started stops it being sent again | s01 |
| pulls that read one set-aside comment … | two pulls each start the same judge | none |
| a new start over the same forge and event record … | a stop leaves the card escalated, stuck, finished twice, finished at another head, or finished over a revision Rigger had since acted on | s01, s02 |
| what the event record refuses at the settle … | a full disk is retried as a forge fault, or a landed comment is posted again | s01 |
| a judge sent back that leaves no new verdict … | its old verdict is acted on | s01 |
| sound verdicts a set-aside comment follows admit nothing … | the gate or the engine merges on set-aside verdicts | none |
| a set-aside comment counts from an account with write access … | a stranger, a quote or a comment for another round sets verdicts aside | none |
| of a verdict and a set-aside comment made in one second … | a tie is settled by list order | none |
| a kind naming the owner … | the owner's old verdict still admits | s01 |
| W5 … | a comment removes the verdict of an owner nobody asked | none |
| a set-aside comment never turns the gate's refusal into an admission … | a comment opens the gate or has the engine merge | none |
| a standing needs revision of an owner … | the extra maker is never sent, or makers are sent without end | s01, s04 |
| a merge the forge refuses on a pull request with a set-aside comment … | the refusal is lost, makers or judges run again for it, or the owner is asked over verdicts set aside | s01 |
| an earlier such maker on a pull request another has replaced … | replacing the pull request restarts the count | s01, s04 |
| with no earlier such maker, a timeline that cannot be read … | the settle waits for a read that could change nothing | s01 |
| whoever asked for the revision … | a stop or a failed read loses a maker the owner asked for, withholds a ruling from it, or drops the owner's say at the end | s01, s07 |
| every verdict that continues the maker does so from every column … | a verdict that asks for a maker is lost at some column, panel or mergeability, or an unanswered `critical` starts one | none |
| a Coding card whose owner ruled a critical, and whose timeline cannot be read … | the unread answer is passed over, and nothing names the read | none |
| in Coding, an owner's ruling … | a ruling that asks for nothing starts a maker, or one that asks for revision starts none, at some panel, agent's ruling or mergeability, or once a maker has failed | none |
| a judge sent back is told … | the judge rules again without knowing what changed, or the wrong judge is told | s03 |
| the event is recorded before the comment is posted … | a stop between the two leaves a comment no event explains | s01 |

Elsewhere, from cases added to existing tables:

| Test | The defect | Survived |
|---|---|---|
| `forge case F1-78` and `F1-78b`, in `test/in-process-fixtures.test.mjs` | the fake forge answers the new read with other text, or null for no description | none |
| `gh contract against the fake gh: a pull request's description`, in `test/gh-contract.test.mjs` | the fake's answer has another shape than the contract | none |
| `gh contract against real gh: a pull request's description`, in `test/gh-contract-host.test.mjs` | GitHub's answer has another shape than the contract | none |

`npm run mutation:receipt`, each over the whole of `test/description-answer.test.mjs` at `H`. Each
replacement rewrites words no requirement, card item or test title fixes. All seven are `survived`:

| Id | What the mutation rewrote | Source | Anchor | Replacement |
|---|---|---|---|---|
| s01 | the wording of the set-aside comment after its first line | `marker.mjs` | <code>Each judge named above rules again.</code> | <code>Every judge the first line names is to rule again.</code> |
| s02 | the wording of the reason an unfinished answer is finished by | `next-action.mjs` | <code>and its judges are not sent back yet`</code> | <code>and its judges are still to be sent back`</code> |
| s03 | the wording that tells a judge how to read the description | `judges.mjs` | <code>Read it as it stands: </code> | <code>To see what it now says, run </code> |
| s04 | the wording of the escalation of a second such answer | `transitions.mjs` | <code>changing only its pull request\'s description, as an earlier maker did at this head and acceptance</code> | <code>leaving no commit and only another description of its pull request, which an earlier maker had done here too</code> |
| s05 | the wording that names a description unread after the maker | `transitions.mjs` | <code>description could not be read after its maker exited: </code> | <code>description gave no answer once its maker was done: </code> |
| s06 | the wording that names a description unread before the maker | `transitions.mjs` | <code>description failed, so no maker is started for it: </code> | <code>description gave no answer, and its maker waits: </code> |
| s07 | the wording that names a comment no read shows | `transitions.mjs` | <code>does not show its set-aside comment yet`</code> | <code>has no read that shows the set-aside comment`</code> |

## Mutations each new behaviour is held by

`npm run mutation:receipt` at `H`, over the tests its defect concerns. All 78 are `killed`: the
anchor was found once, an assertion failed, and the file was restored and passed again. ⏎ is a line break.

| Id | The defect made | Source | Anchor | Replacement | First test to fail its assertion |
|---|---|---|---|---|---|
| m01 | the gate never says the kind names the owner | `gate.mjs` | <code>owner: judges.some(({ role }) => role === OWNER) });</code> | <code>owner: false });</code> | the gate and the engine read no verdict of the owner's |
| m02 | the gate always says the kind names the owner | `gate.mjs` | <code>owner: judges.some(({ role }) => role === OWNER) });</code> | <code>owner: true });</code> | needs revision, a comment naming reviewer and owner |
| m03 | the engine never says the kind names the owner | `judges.mjs` | <code>owner: namesOwner(panel) };</code> | <code>owner: false };</code> | the gate and the engine read no verdict of the owner's |
| m04 | a set-aside comment ends no verdict's hold | `marker.mjs` | <code>(aside === undefined &#124;&#124; before(aside, comment))</code> | <code>true</code> | sound verdicts a set-aside comment follows admit nothing, and merge nothing though the gate is green, until each judge it names has ruled sound after it |
| m05 | a set-aside comment ends the hold of later verdicts too | `marker.mjs` | <code>(aside === undefined &#124;&#124; before(aside, comment))</code> | <code>aside === undefined</code> | sound verdicts a set-aside comment follows admit nothing, and merge nothing though the gate is green, until each judge it names has ruled sound after it |
| m06 | any account's set-aside comment counts | `marker.mjs` | <code>const asides = written.map(</code> | <code>const asides = comments.map(</code> | W2 read |
| m07 | the line counts anywhere in the comment | `marker.mjs` | <code>String(body).split(/\r?\n/)[0]) ?? []</code> | <code>String(body).split(/\r?\n/).find((each) => SET_ASIDE.test(each)) ?? '') ?? []</code> | W4 on the second line |
| m08 | the line counts with words around it | `marker.mjs` | <code>const SET_ASIDE = /^Rigger</code> | <code>const SET_ASIDE = /Rigger</code> | W4 quoted |
| m09 | a comment for another round counts | `marker.mjs` | <code>.every((each, index) => String(each) === at[index])</code> | <code>.some((each, index) => String(each) === at[index])</code> | W3 another card |
| m10 | an unasked owner's verdict is set aside | `marker.mjs` | <code>role !== 'owner' &#124;&#124; owner</code> | <code>true</code> | needs revision, a comment naming reviewer and owner |
| m11 | a run's memory of a judge ignores the comment | `judges.mjs` | <code>?? setAside.get(role) }</code> | <code>}</code> | one run with no clock trigger sends back a judge it already started at this head, and then its maker again |
| m12 | a later owner-sent maker is the same action | `judges.mjs` | <code>setAside.size === 0 ? undefined</code> | <code>true ? undefined</code> | sent back by the owner alone, and the next maker changes nothing |
| m13 | a judge with an unreadable later verdict is told | `judges.mjs` | <code>setAside.has(role) &amp;&amp; !governing.has(role)</code> | <code>setAside.has(role)</code> | an unreadable verdict after the comment |
| m14 | no judge is told | `judges.mjs` | <code>...(described ? [</code> | <code>...(false ? [</code> | set aside in a panel, the reviewer is told so in one line, and in nothing else that differs |
| m15 | no description counts as changed | `transitions.mjs` | <code>if (evidenceDigest(body.value) === startBody) return</code> | <code>if (true) return</code> | D-2 a new description |
| m16 | every description counts as changed | `transitions.mjs` | <code>if (evidenceDigest(body.value) === startBody) return</code> | <code>if (false) return</code> | D-1 untouched |
| m17 | whitespace is not a change | `transitions.mjs` | <code>if (evidenceDigest(body.value) === startBody) return</code> | <code>if (evidenceDigest(body.value.trim()) === startBody) return</code> | D-3 whitespace alone |
| m18 | an earlier such maker never counts | `transitions.mjs` | <code>if (before.value) return { repeated: true };</code> | (nothing) | the forge took the first comment |
| m19 | an earlier such maker counts across the owner's answer | `transitions.mjs` | <code>at > answerAt &amp;&amp;</code> | <code>at >= 0 &amp;&amp;</code> | D-7 the owner answered after the earlier maker exited |
| m20 | an earlier such maker never counts after the owner's answer | `transitions.mjs` | <code>at > answerAt &amp;&amp;</code> | <code>at &lt; 0 &amp;&amp;</code> | D-7 a further such answer after it escalates again |
| m21 | the event record names no earlier maker | `transitions.mjs` | <code>[...recorded, ...commented]</code> | <code>[...commented]</code> | the first comment is gone, and only the event record names its maker |
| m22 | the comments name no earlier maker | `transitions.mjs` | <code>[...recorded, ...commented]</code> | <code>[...recorded]</code> | an earlier such maker only a set-aside comment names is counted too |
| m23 | an earlier maker at another round counts | `transitions.mjs` | <code>.every((key) => event[key] === round[key])</code> | <code>.some((key) => event[key] === round[key])</code> | D-8 a commit came between them |
| m24 | nothing is recorded | `transitions.mjs` | <code>note(card, 'review.described', { pull, head, digest: round.digest, judges: aside.judges }, { dispatch });</code> | (nothing) | the event is recorded before the comment is posted, and each names the round, every judge of the kind and the maker's dispatch |
| m25 | each read of the settle posts again | `transitions.mjs` | <code>let posted = setAsidePosted;</code> | <code>let posted = setAsidePosted === true ? false : setAsidePosted;</code> | D-15 reads do not show the comment |
| m26 | the state is lost while the forge shows another head | `transitions.mjs` | <code>...(setAsidePosted === undefined ? {} : { setAsidePosted })</code> | (nothing) | once the event is recorded, no later read of the settle compares the descriptions or posts again, though the forge shows another head or the old description between |
| m27 | L3 carries no state between reads | `loop.mjs` | <code>setAsidePosted = settled.value.setAsidePosted;</code> | (nothing) | D-14 the forge refuses the comment, ended after 1 waits |
| m28 | a fault at the settle is not read again | `transitions.mjs` | <code>if (!last) return { waiting: true, forgeHead: open[0].head, setAsidePosted: described.setAsidePosted };</code> | (nothing) | D-13 the description cannot be read, ended after 1 waits |
| m29 | a fault at the last read moves the card | `transitions.mjs` | <code>withheld(card, described.waits, facts, observed, { dispatch });</code> | <code>described.comments = facts.comments;</code> | D-13 the description cannot be read |
| m30 | a refused record is tried again | `transitions.mjs` | <code>if (failure?.code === EVENT_REFUSED) throw failure;⏎      return { waits</code> | <code>return { waits</code> | the read of the description could not be recorded |
| m31 | a landed comment whose record failed is tried again | `transitions.mjs` | <code>if (failure.made &#124;&#124; failure.code === EVENT_REFUSED) throw failure;</code> | (nothing) | the comment landed and its post could not be recorded |
| m32 | an unread start description starts the maker | `transitions.mjs` | <code>if (body.status === 'rejected') throw new Error(`card #${card.number}'s read of pull</code> | <code>if (body.status === 'rejected') return given; if (false) throw new Error(`card #${card.number}'s read of pull</code> | D-12: a description that cannot be read before the maker starts starts none, and a later run that reads it starts one |
| m33 | an unfinished description answer is not found | `next-action.mjs` | <code>described === undefined &#124;&#124; described.pull</code> | <code>true &#124;&#124; described.pull</code> | S2 a stop before the comment |
| m34 | a later run always posts again | `next-action.mjs` | <code>...(shown ? {} : { setAside })</code> | <code>setAside</code> | S2 a stop after the comment |
| m35 | a later run never posts | `next-action.mjs` | <code>...(shown ? {} : { setAside })</code> | (nothing) | S2 a stop before the comment |
| m36 | a later run moves the card on a comment no read shows | `transitions.mjs` | <code>if (waits !== undefined) throw new Error(`card #${card.number} stays in coding: ${waits}`, { cause: failure });</code> | (nothing) | a comment the reads keep hiding is posted once by each later run, which starts no maker and escalates nothing |
| m37 | a finished answer whose card Rigger moved on is finished again | `escalation.mjs` | <code>['review.escalate', 'transition'].includes(event.event)</code> | <code>event.event === 'review.escalate'</code> | S5 a person moved the card to review, where an agent asked, and 1 of its makers could not start |
| m38 | an answer a later maker or judge followed is finished again | `escalation.mjs` | <code>(event.layer === 'L3' &amp;&amp; event.event === 'dispatch' &amp;&amp; event.role !== undefined) &#124;&#124; (event.layer</code> | <code>(event.layer</code> | S5 a judge sent after a person moved the card to Review leaves nothing to finish once a person moves it back |
| m39 | L3 hands L2 no pull request to read before the maker | `loop.mjs` | <code>, continuing?.pull) };</code> | <code>) };</code> | D-2 a new description |
| m40 | the settle's later facts hold the comments before the set-aside one | `transitions.mjs` | <code>facts = { ...facts, comments: described.comments };</code> | (nothing) | D-2 a new description |
| m41 | a failed post is tried again at every read | `transitions.mjs` | <code>(setAsidePosted === undefined &#124;&#124; last)</code> | <code>true</code> | D-14 the forge refuses the comment, ended after 1 waits |
| m42 | a failed post is never tried again | `transitions.mjs` | <code>(setAsidePosted === undefined &#124;&#124; last)</code> | <code>setAsidePosted === undefined</code> | D-14 the forge refuses the comment, ended after 1 waits |
| m43 | a failed post whose comment reads hide counts as taken | `transitions.mjs` | <code>posted &#124;&#124; (post &amp;&amp; !shown.refused)</code> | <code>true</code> | D-14 the forge refuses the comment, ended after 1 waits |
| m44 | an unfinished answer at another head is finished there | `next-action.mjs` | <code> &#124;&#124; described.head !== open.head</code> | (nothing) | a pull request at another head than a refused comment's is answered as any other |
| m46 | a Coding card hears no owner's ruling | `judges.mjs` | <code>['owner', 'coding'].includes(card.forge.stage)</code> | <code>['owner'].includes(card.forge.stage)</code> | the owner, unnamed: the description before the maker |
| m47 | a Coding card sound but for the owner is refused | `judges.mjs` | <code>if (owner !== undefined) return owner.continues;</code> | (nothing) | the owner, unnamed: the description before the maker |
| m48 | the owner's ruling is not given beside an agent's | `judges.mjs` | <code>owner === undefined ? revising : [...revising, owner.marker]</code> | <code>revising</code> | both, the owner unnamed: the description before the maker |
| m49 | an earlier maker counts on one pull request alone | `transitions.mjs` | <code>['head', 'digest'].every(</code> | <code>['pull', 'head', 'digest'].every(</code> | an earlier such maker on a pull request another has replaced, at the same head and acceptance, is counted too |
| m50 | a refused post is not followed by a read | `transitions.mjs` | <code>        refusal = failure;</code> | <code>        return { waits: failure.message, failure, refused: true };</code> | an agent, finishing: the post is refused |
| m51 | a timeline no earlier maker needs is read | `transitions.mjs` | <code>if (makers.length === 0) return false;</code> | (nothing) | with no earlier such maker, a timeline that cannot be read waits for nothing, and the judges are sent back |
| m52 | a later run whose post was refused names only what the read showed | `transitions.mjs` | <code>refusal === undefined ? hidden : `${refusal.message}; ${hidden}`</code> | <code>hidden</code> | an agent, finishing: the post is refused |
| m53 | the maker's own escalation is recorded as the loop's | `transitions.mjs` | <code>{ ...makerEscalation(escalation, facts), ...work }</code> | <code>{ ...makerEscalation(escalation, facts), ...work, raiser: 'loop' }</code> | D-11 its own escalation |
| m54 | a maker a conflict sent escalates as critical | `transitions.mjs` | <code>category: 'ambiguous', pull: open[0].number</code> | <code>category: rulings.length ? 'ambiguous' : 'critical', pull: open[0].number</code> | D-1 |
| m55 | the reviewer alone is told | `judges.mjs` | <code>setAside.has(role) &amp;&amp; !governing.has(role)</code> | <code>role === 'reviewer' &amp;&amp; setAside.has(role) &amp;&amp; !governing.has(role)</code> | set aside in a panel, the architect is told so in one line, and in nothing else that differs |
| m56 | the notice names no ruling at this head | `judges.mjs` | <code>Since the last ruling at this head, the</code> | <code>The</code> | set aside in a panel, the reviewer is told so in one line, and in nothing else that differs |
| m57 | any owner's ruling in Coding continues the maker | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState !== undefined ? ownerSends(</code> | reviewer, mergeable, agent sound, owner critical |
| m45 | a set-aside comment is not seen once the forge refuses a merge | `marker.mjs` | <code>(aside === undefined &#124;&#124; before(aside, comment))</code> | <code>true</code> | the verdicts follow the comment, and the owner's answer has the merge asked for again |
| m58 | only a move to Review ends an unfinished answer | `escalation.mjs` | <code>['review.escalate', 'transition'].includes(event.event)</code> | <code>(event.event === 'review.escalate' &#124;&#124; (event.event === 'transition' &amp;&amp; event.to === 'review'))</code> | S5 a person moved the card to review, where an agent asked, and 1 of its makers could not start |
| m59 | a judge sent since does not end an unfinished answer | `escalation.mjs` | <code>(event.layer === 'L3' &amp;&amp; event.event === 'dispatch' &amp;&amp; event.role !== undefined)</code> | <code>(event.layer === 'L3' &amp;&amp; event.event === 'dispatch' &amp;&amp; event.role !== undefined &amp;&amp; event.attempt !== undefined)</code> | S5 a judge sent after a person moved the card to Review leaves nothing to finish once a person moves it back |
| m60 | the owner's answer is not read where no action shows that it matters | `facts.mjs` | <code> &#124;&#124; makerAction(nextFor({ ...card, answered: { starts: {} } }))</code> | (nothing) | coding, reviewer, unknown, agent sound, owner critical, answered |
| m61 | in Coding an owner's needs revision is dropped where the mergeability is mergeable | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'needs revision' &amp;&amp; card.forge.mergeable?.value === 'mergeable') ? ownerSends(</code> | reviewer, mergeable, agent sound, owner needs revision |
| m62 | in Coding an owner's needs revision is dropped where the mergeability is conflicting | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'needs revision' &amp;&amp; card.forge.mergeable?.value === 'conflicting') ? ownerSends(</code> | reviewer, conflicting, agent sound, owner needs revision |
| m63 | in Coding an owner's needs revision is dropped where the mergeability is unknown | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'needs revision' &amp;&amp; card.forge.mergeable?.value === 'unknown') ? ownerSends(</code> | reviewer, unknown, agent sound, owner needs revision |
| m64 | in Coding an owner's needs revision is dropped where the mergeability is unread | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'needs revision' &amp;&amp; card.forge.mergeable?.status === 'rejected') ? ownerSends(</code> | reviewer, unread, agent sound, owner needs revision |
| m65 | in Coding an owner's sound with an item unmet is dropped where the mergeability is mergeable | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'sound' &amp;&amp; card.forge.mergeable?.value === 'mergeable') ? ownerSends(</code> | reviewer, mergeable, agent sound, owner sound with an item unmet |
| m66 | in Coding an owner's sound with an item unmet is dropped where the mergeability is conflicting | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'sound' &amp;&amp; card.forge.mergeable?.value === 'conflicting') ? ownerSends(</code> | reviewer, conflicting, agent sound, owner sound with an item unmet |
| m67 | in Coding an owner's sound with an item unmet is dropped where the mergeability is unknown | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'sound' &amp;&amp; card.forge.mergeable?.value === 'unknown') ? ownerSends(</code> | reviewer, unknown, agent sound, owner sound with an item unmet |
| m68 | in Coding an owner's sound with an item unmet is dropped where the mergeability is unread | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'sound' &amp;&amp; card.forge.mergeable?.status === 'rejected') ? ownerSends(</code> | reviewer, unread, agent sound, owner sound with an item unmet |
| m69 | in Coding an owner's answered critical is dropped where the mergeability is mergeable | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'critical' &amp;&amp; card.forge.mergeable?.value === 'mergeable') ? ownerSends(</code> | reviewer, mergeable, agent sound, owner critical, then answered |
| m70 | in Coding an owner's answered critical is dropped where the mergeability is conflicting | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'critical' &amp;&amp; card.forge.mergeable?.value === 'conflicting') ? ownerSends(</code> | reviewer, conflicting, agent sound, owner critical, then answered |
| m71 | in Coding an owner's answered critical is dropped where the mergeability is unknown | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'critical' &amp;&amp; card.forge.mergeable?.value === 'unknown') ? ownerSends(</code> | reviewer, unknown, agent sound, owner critical, then answered |
| m72 | in Coding an owner's answered critical is dropped where the mergeability is unread | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>ownerState === 'revision' &amp;&amp; !(heard.marker.verdict === 'critical' &amp;&amp; card.forge.mergeable?.status === 'rejected') ? ownerSends(</code> | reviewer, unread, agent sound, owner critical, then answered |
| m73 | an owner's insufficient coverage continues the maker | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>['revision', 'insufficient'].includes(ownerState) ? ownerSends(</code> | reviewer, mergeable, agent sound, owner insufficient on coverage |
| m74 | an owner's unreadable or edited ruling continues the maker | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>['revision', 'owed'].includes(ownerState) ? ownerSends(</code> | reviewer, mergeable, agent sound, owner unreadable |
| m75 | an edited ruling is read as written | `judges.mjs` | <code>governing?.state !== 'marker' &#124;&#124; governing.edited</code> | <code>governing?.state !== 'marker'</code> | reviewer, mergeable, agent sound, owner edited |
| m76 | an owner's ruling that names a provider is heard | `judges.mjs` | <code>heard !== undefined &amp;&amp; !namesProvider(heard) ?</code> | <code>heard !== undefined ?</code> | reviewer, mergeable, agent sound, owner naming a provider |
| m77 | an owner's sound ruling continues the maker | `judges.mjs` | <code>ownerState === 'revision' ? ownerSends(</code> | <code>['revision', 'sound'].includes(ownerState) ? ownerSends(</code> | reviewer, mergeable, agent sound, owner sound |
| m78 | an owner's critical ruled before the answer is read as one ruled after it | `judges.mjs` | <code>const ownerState = before(OWNER, ruling) ? 'revision' : ruling;</code> | <code>const ownerState = ruling;</code> | reviewer, mergeable, agent sound, owner critical, then answered |

An earlier round of these found one mutation alive, m37. The row "a description answer whose card
moved to Review, and that a person moved back to Coding" was added for it.

## Test changes

- `test/fake-gh.test.mjs`, `test/forge-read.test.mjs`, `test/gh-contract-cases.mjs`,
  `test/in-process-fixtures.mjs` and `test/network-boundary.test.mjs`: the card's "Forced test
  changes". `network-boundary` gains 25 entries and changes 8, since it lists each source line that
  names a protected value.
- `test/set-aside-memory.test.mjs`, the row "a continuing claim from Owner" of the S8a to S8c table:
  a forced change the card lists, under `D33` rule 3.3. The hook's suite found it, since it passes at
  the base and fails at the head. It held that the owner's marker is not read in Coding, so a card its first line stop left
  there was never claimed again. Under finding A it is claimed again, so the row now holds what the
  other four rows hold: two claims, then set aside, and the count anew after a person's move. The
  branch for a card claimed once had no row left and is gone. `R-FAIL-8` and `R-SCHED-63` stay
  declared by the same test.
- `test/loop-world.mjs`: the two optional settings the card allows, kept beside the one #2083 added to
  `main` meanwhile. Their defaults change no caller.
- `test/fake-gh.mjs` and `test/fake-repository.mjs`: the two doubles answer the new read. Each names
  its source, GitHub's GraphQL schema, where `PullRequest.body` is `String!`.
- `test/fixtures/rigger-pull-request-body-2026-12-26.json` is an unedited answer to the command
  beside its entry in `test/forge-read.test.mjs`.

## Searches

One was made for the card's own rule, and one for each fault class round one named in the source. Each
was run again at `H`.

- **Who reads the set-aside comment.** `grep -rn "readMarkers(" src scripts` gives 12 calls besides the
  function itself. Two rule by the owner's verdict, `gate.mjs:40` and `judges.mjs:506`, and both say
  whether the kind names the owner. `judges.mjs:643`, `833` and `845` take that second call's round.
  `judges.mjs:133` and `229` rule by agent judges alone. `judges.mjs:723` and `verdict-check.mjs:24`
  read one verdict comment by itself, which nothing sets aside. `transitions.mjs:236` and `317` and
  `next-action.mjs:337` read only which makers a set-aside comment names.
- **A, a column that does not hear the owner.** `grep -rn "forge.stage\|stage ===" src/workflow` gives
  19 lines, and `judges.mjs:509` and `510` are the two that choose whose verdict is read. Line 510 was
  the one instance. Line 509 names Review alone, because it lets an unanswered `critical` escalate, which
  the card leaves in Coding as it was.
- **B, a "has this happened before" that names the pull request.** `grep -rn "event.pull\|\.pull
  ===\|\.pull !==\|\['pull'" src/workflow src/scheduling` and a reading of each filter over the event
  record. `describedBefore` was the one instance. `next-action.mjs:332` compares the pull request on
  purpose: it asks whether to finish a comment there, not whether a maker came before. `lane.mjs:145`,
  `activities.mjs:1044` and `transitions.mjs:532` compare one merge with itself.
- **C, a post whose failure hides what landed.** `grep -rn "postSetAside\|postComment(\|postIssueComment("
  src/workflow src/scheduling` gives nine lines, the definition among them. The settle and the finishing run
  now post through one function, `shownAfter`, which reads after every attempt. The others post the
  comments of a returned acceptance, an escalation and a hold, which the card does not touch.
- **E, a decision made without a fact that skips the read of that fact.** `grep -rn
  "nextAction(\|codeOf(" src/workflow src/scheduling src/cli` gives the definitions, `once.mjs:274`
  and `plan.mjs:143`, which decide on what the facts call read and choose no read, one that asks what a card would do
  without its hand label, `next-action.mjs:228`, and two that decide what to read.
  - `facts.mjs:245`, which chooses whether to read the owner's answer, was the one instance. Crossed
    with Coding, Review and Owner, a kind that names the owner and one that does not, mergeability
    read as each of its three values and not at all, seven pairs of rulings, and an answer or none, it
    skipped a read that mattered in the two rows above alone. It now asks both ways, so no action of
    its own can hide a maker.
  - `facts.mjs:203`, which chooses whether to read a returned card's issue comments, is sound: it runs
    with the answer beside it, and reads the answer after it where none was read.
  - The timeline of an Owner card with one open pull request, the pull request's own comments and, for
    a maker sent back, the start description are read without asking what L2 would do, so no
    decision can skip them. A set-aside comment is among those comments.
- **F, an ending that names one actor or one column.** `grep -rn "event.event === '\|'transition'\]"
  src/workflow/escalation.mjs src/workflow/transitions.mjs src/workflow/next-action.mjs` and a
  reading of each. `pendingDescription` was the one instance. `pendingEscalation` ends
  at a maker's dispatch alone, but it finishes an escalation, which `ARCHITECTURE.md` rules on by
  itself ("An unfinished escalation") and this card does not change. The other lines count or find an
  event and end nothing.
- **Round three, a fixture that is not what its name says, or a table that leaves out an input its item
  names.** `grep -rn "coverage: 'insufficient'" test --include=*.mjs | grep -v coverageReason` gives one
  line, `owner-stop.test.mjs:37`, a row named `unreadable` that means it. `grep -n "verdictBody(\|unreadableBody("
  test/description-answer.test.mjs` gives every verdict the file builds, and all go through `reading`.
  An edited verdict sets `edited` on the comment itself, not in its body, and m75 shows that the scene's
  is read. The table above is the search for left-out inputs. It found one the ruling did not name: a
  maker that exited non-zero had been tried for `needs revision` alone.

## Left as the card's "Limits" say

A stop between the maker's exit and the event loses the start description, so a new maker starts.
On the Temporal path a description-only answer still escalates, because `activities.mjs` reads no
description.
