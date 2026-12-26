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

## Where it meets #2071

#2071 reached `main` while this was open. It sends a merge the forge refuses to the owner, where L2
still answers that merge on a second read. A set-aside comment bears on it in two orders, and a new
test holds both. Where the judges ruled after the comment, the card escalates once, and the owner's
answer has the merge asked for again, with no maker, judge or comment more. Where the comment comes
while the merge is asked for, the second read owes the judges instead, so nothing escalates and a
later run sends them. No source line changed for either. Every row of evidence below but the live
case was taken again after the merge.

## Verification

Measured on one macOS host. `B` is the merge base, `d35f8e46`; `H` is `513360aa`, the merge of `B`. The
commit after `H` changes only this file.

| Command | At | Result |
|---|---|---|
| `npm test` | `b6c66d50`, the base the work started from | exit 0; 9778 tests, 9776 pass, 0 fail, 2 todo |
| the commit hook's suite | each commit on the branch, `H` among them | exit 0, 0 fail, but for the one failure below |
| `npm run test:host --` the eleven host files below | `H` | exit 0; 280 tests, 215 pass, 65 skipped |
| `RIGGER_LIVE_GH=1 npm run test:host -- --test-name-pattern="gh contract against real gh: a pull request's description" test/gh-contract-host.test.mjs` | `c682074b`; no later commit touches this read or its case | exit 0; 1 pass |
| `npm run matrix:check`, and each of `check:references`, `check:paths`, `check:ids`, `check:words`, `check:headers`, `lint:spec-style`, `budget:package`, `budget:instructions` | `H` | exit 0 |
| `npm run preflight -- 2100` | `H` | exit 0 |

The host files are those that load a double or world this change edits: `card-workflow`,
`escalation-loop`, `escalation-once`, `gh-contract`, `in-process-fixtures`, `judge-dispatch`, `loop`,
`loop-pull`, `loop-world`, `once` and `provider-codex`, each `test/<name>-host.test.mjs`. The 65
skipped are the live GitHub cases, which run only where a run opts in. Of those I ran the new one
alone. The rest of the host tier was not run.

One commit attempt was refused by an unrelated failure. Two rows of `test/workspace.test.mjs` titled
"given a topic ps prints another way, and a live git worktree add …" failed, naming a live
`git worktree add` that was not the test's own, while other work ran on the host. No path this change
touches is on that route. The file then passed alone, 319 of 319, and the next attempt's whole suite
passed. The first push was refused by the pre-push suite over this entry's own form: `absorption-check`
read its "Searches" section as a list of one. That section is prose now.

`ARCHITECTURE.md`'s changed lines equal the revised card's diff, compared line by line by a script.

## At the merge base

`npm run proof:diff -- test/description-answer.test.mjs --timeout 600`, head `H`, base `B`:

| Verdict | Tests, subtests included |
|---|---|
| proves | 88 |
| passes at the base | 36 |
| no verdict at the base | 15 |
| fails at the head | 0 |

The 15 are parents, whose only failure at the base is that their subtests failed. The 36 are the rows
whose required outcome is the base's own: the description untouched (`D-1`, `D-4`), the answers with a
rule of their own (`D-9` to `D-11`), the comments that must have no effect (`W2` to `W4`), an unasked
owner's verdict (`W5`), a judge that no comment names, a stop before the event (the first `S1` row),
and an answer already finished. The mutations below show that they discriminate.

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
| a new start over the same forge and event record … | a stop leaves the card escalated, stuck, finished twice, or finished at another head | s01, s02 |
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

`npm run mutation:receipt` at `H`, over the tests its defect concerns. All 45 are `killed`: the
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
| m14 | no judge is told | `judges.mjs` | <code>...(described ? [</code> | <code>...(false ? [</code> | set aside, it is told so in one line, and in nothing else that differs |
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
| m31 | a landed comment whose record failed is tried again | `transitions.mjs` | <code>if (refusal.made) throw refusal;</code> | (nothing) | the comment landed and its post could not be recorded |
| m32 | an unread start description starts the maker | `transitions.mjs` | <code>if (body.status === 'rejected') throw new Error(`card #${card.number}'s read of pull</code> | <code>if (body.status === 'rejected') return given; if (false) throw new Error(`card #${card.number}'s read of pull</code> | D-12: a description that cannot be read before the maker starts starts none, and a later run that reads it starts one |
| m33 | an unfinished description answer is not found | `next-action.mjs` | <code>described === undefined &#124;&#124; described.pull</code> | <code>true &#124;&#124; described.pull</code> | S2 a stop before the comment |
| m34 | a later run always posts again | `next-action.mjs` | <code>...(shown ? {} : { setAside })</code> | <code>setAside</code> | S2 a stop after the comment |
| m35 | a later run never posts | `next-action.mjs` | <code>...(shown ? {} : { setAside })</code> | (nothing) | S2 a stop before the comment |
| m36 | a later run moves the card on a comment no read shows | `transitions.mjs` | <code>if (hidden !== undefined) throw new Error(`card #${card.number} stays in coding: ${hidden}`, { cause: comments.reason });</code> | (nothing) | a comment the reads keep hiding is posted once by each later run, which starts no maker and escalates nothing |
| m37 | a finished answer whose judges followed is finished again | `escalation.mjs` | <code>(event.event === 'transition' &amp;&amp; event.to === 'review')</code> | <code>false</code> | a description answer whose card moved to Review, and that a person moved back to Coding, is not finished again |
| m38 | an answer a later maker followed is finished again | `escalation.mjs` | <code>makerDispatched(event) &#124;&#124; (event.layer</code> | <code>(event.layer</code> | a description answer whose card a person moved on, and whose next maker started is not finished again once a later maker fails |
| m39 | L3 hands L2 no pull request to read before the maker | `loop.mjs` | <code>, continuing?.pull) };</code> | <code>) };</code> | D-2 a new description |
| m40 | the settle's later facts hold the comments before the set-aside one | `transitions.mjs` | <code>facts = { ...facts, comments: described.comments };</code> | (nothing) | D-2 a new description |
| m41 | a failed post is tried again at every read | `transitions.mjs` | <code>(setAsidePosted === undefined &#124;&#124; last)</code> | <code>true</code> | D-14 the forge refuses the comment, ended after 1 waits |
| m42 | a failed post is never tried again | `transitions.mjs` | <code>(setAsidePosted === undefined &#124;&#124; last)</code> | <code>setAsidePosted === undefined</code> | D-14 the forge refuses the comment, ended after 1 waits |
| m43 | a failed post whose comment reads hide counts as taken | `transitions.mjs` | <code>waits(hidden, shown.reason, posted)</code> | <code>waits(hidden, shown.reason, true)</code> | D-14 the forge refuses the comment, ended after 1 waits |
| m44 | an unfinished answer at another head is finished there | `next-action.mjs` | <code> &#124;&#124; described.head !== open.head</code> | (nothing) | a pull request at another head than a refused comment's is answered as any other |
| m45 | a set-aside comment is not seen once the forge refuses a merge | `marker.mjs` | <code>(aside === undefined &#124;&#124; before(aside, comment))</code> | <code>true</code> | the verdicts follow the comment, and the owner's answer has the merge asked for again |

An earlier round of these found one mutation alive, m37. The row "a description answer whose card
moved to Review, and that a person moved back to Coding" was added for it.

## Test changes

- `test/fake-gh.test.mjs`, `test/forge-read.test.mjs`, `test/gh-contract-cases.mjs`,
  `test/in-process-fixtures.mjs` and `test/network-boundary.test.mjs`: the card's "Forced test
  changes". `network-boundary` gains 23 entries and changes 6, since it lists each source line that
  names a protected value.
- `test/loop-world.mjs`: the two optional settings the card allows, kept beside the one #2083 added to
  `main` meanwhile. Their defaults change no caller.
- `test/fake-gh.mjs` and `test/fake-repository.mjs`: the two doubles answer the new read. Each names
  its source, GitHub's GraphQL schema, where `PullRequest.body` is `String!`.
- `test/fixtures/rigger-pull-request-body-2026-12-26.json` is an unedited answer to the command
  beside its entry in `test/forge-read.test.mjs`.

## Searches

`grep -rn "readMarkers(" src scripts` gives 12 calls besides the function itself. Two rule by the
owner's verdict, `gate.mjs:40` and `judges.mjs:506`, and both now say whether the kind names the
owner. `judges.mjs:632`, `823` and `835` take that second call's round. `judges.mjs:133` and `229`
rule by agent judges alone. `judges.mjs:713` and `verdict-check.mjs:24` read one verdict comment by
itself, which nothing sets aside. `transitions.mjs:235` and `291` and `next-action.mjs:337` read only
which makers a set-aside comment names.

## Left as the card's "Limits" say

A stop between the maker's exit and the event loses the start description, so a new maker starts.
On the Temporal path a description-only answer still escalates, because `activities.mjs` reads no
description.
