ABOUTME: Bodies of Rigger decisions that a later decision superseded, kept for the reasoning rather than for the rule.

# Retired decisions

Nothing here binds. Read it for why a choice was made and why it changed. `docs/spec/decisions.md`
states when a decision arrives here.

## D4 — v0 defers the roles it can do without

**Status:** Superseded by D18.

### Rule

1. v0 gives a maker and its judges no adjudicator. `R-LOOP-9` and `R-LOOP-10` hold what follows:
   disagreement is bounded by rounds rather than settled by a third role.
2. No role owns the requirements: the PM proposes them and the owner ratifies them.
3. v0 has no architect. A delta to `ARCHITECTURE.md` comes from whichever role needs it, and goes
   to the owner.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| An adjudicator role, and the triage lane that routes to it | `report` shows escalation volume the owner cannot absorb, or shows rounds exhausting on disagreements a third role could settle. Adding the lane's column to a board already in use is the first test that board columns can change. |
| An architect role | Decompositions escalate as `ambiguous` on layer-boundary questions, or reviews keep finding boundary violations the lenses missed. |
| A role that owns the requirements, distinct from the PM who proposes them | A judge returns the same card twice for an acceptance that contradicts a requirement, or the owner rejects a proposed requirement that the register already answered. |

### Notes

A role is never free. Each one adds a dispatch, a prompt to maintain, and a path for work to take.
v0 buys the cheaper arrangement first and measures whether it hurts, rather than staffing against a
problem it has not had.

The roles deferred here would do real work. An adjudicator settles a maker and judge who cannot
agree. An architect holds the layer boundaries across cards that no single card shows. v0 gives
both jobs to the owner, who is already in the loop for every architecture delta.

This decision expires. What does not change is elsewhere: D3 holds the escalation rule, and
`ARCHITECTURE.md` holds the maker and judge structure.

## D19 — Until M5, a maker merges its own card

**Status:** Superseded by D22.

### Rule

1. Until M5, a maker merges its own card once `R-GATE-4`'s evidence is in hand, and never
   otherwise. `AGENTS.md`, under "Review and merge", holds it.
2. The permission reaches the merge alone. This decision leaves self-ratifying and judging one's
   own work exactly where it found them, so every verdict the merge rests on is another role's.
3. M5 reverses this decision. `docs/v0-build-plan.md` installs the git gate hook there, and the
   permission ends with it.
4. The permission reaches a card changing any path `AGENTS.md`'s "Self-hosting" section lists,
   on the same evidence as any other card. That section states it, beside its rule that the engine
   never merges such a change, which this decision leaves where it found it.

### Notes

`AGENTS.md` forbade a maker merging its own work in words carrying no exception, and rule #1 of
that file forbids a session granting itself one. So a dispatched maker read the prohibition and
stopped, which is the behaviour the file exists to produce.

That behaviour is why the permission could not live in a dispatch brief. Card #187 records what M0
saw: sessions met the gate refusing `--no-verify`, and refusing `-c core.hooksPath=` at its
correct value, and each surfaced the refusal rather than routing around it. A brief telling a
maker it may merge, against a binding document saying it may not, asks the session to take the
brief over the document.

The end was settled before this entry was written. `AGENTS.md`'s "Version control" gives the gate
rule to the owner to waive until M5, and `docs/v0-build-plan.md`'s M5 is where the hook arrives.
So rule 3 reads a reversal the binding documents already carried, rather than inventing one.

A forge ruleset is a backstop under the permission rather than a substitute for a verdict.
Measured with `gh api repos/williacj/rigger/rulesets/23968611` on 2026-09-24, `main`
carried an active ruleset. It required a pull request and the `check (20)` and `check (24)`
status checks, blocked non-fast-forward and deletion, and held `bypass_actors` empty. So a maker
merging through the forge could not merge a red branch or rewrite history. What no ruleset reads
is a verdict, which is what rule 1 asks for.

This decision adds no requirement. It binds the sessions working in this repository rather than
Rigger's behaviour, and `docs/spec/requirements.md` holds only the second.

Rule 4 records the owner's ruling of 2026-09-24, which card #197 carries. `AGENTS.md`'s
"Self-hosting" section said those cards are done by hand, and named no permission. Its "Version
control" section sets working by hand against being a dispatched session. So a dispatched maker
holding the evidence on such a card had reason to stop. Rule 1 already reached every card a maker
owns, so rule 4 adds within this decision's scope rather than changing rule 1.

"Done by hand" meant that no engine dispatch works such a card, and `docs/v0-build-plan.md`'s
self-hosting premise reads it that way. `AGENTS.md` now says so in those words, so the phrase no
longer stands where a dispatched maker reads it as a bar on itself.

The engine's rule stays because it guards a different thing. An engine merging a change to its own
gate, config or entry point replaces what it is running under. A maker the engine did not dispatch
replaces nothing it runs under, so the evidence that admits any other card admits this one.

One signal ends the permission before M5. Where a maker merges on evidence a judge later rules
incomplete, the permission is costing more than the round it saves, and the owner withdraws it.

## D21 — Until M5, the owner's merge is the owner's ratification

**Status:** Superseded by D25.

### Rule

1. Until M5, the owner ratifies a proposal by merging its pull request, and needs no separate
   verdict to do so. Each register's preamble holds it.
2. Until M5, on a card whose kind names `owner` among its judges, the owner's merge is the owner's
   verdict.
3. So the maker of such a card never holds `R-GATE-4`'s evidence before the card merges, and
   `D22` rule 1 never lets it merge that card. The owner merges it. `AGENTS.md`, under "Review
   and merge", holds it.
4. A merge by anyone but the owner ratifies nothing. This decision leaves every other judge's
   verdict where it found it, and leaves self-ratifying forbidden.
5. M5 reverses this decision, as it reverses `D22`. `docs/v0-build-plan.md` installs the git gate
   hook there. What replaces this decision is M5's to settle, and the table below names what that
   is.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Which record the gate hook here reads as the owner's verdict: a marker, as `README.md` and M5 promise a consumer, or the owner's merge | M5's decomposition is drafted, and the owner rules on it |
| Whether the hook can tell the owner's merge from a session's, given that sessions act through the owner's forge account and `R-GATE-3` bars the hook from taking an instruction | M5's decomposition is drafted, and the owner rules on it |
| Whether this repository ratifies the way Rigger ships to a consumer, so that Rigger still exercises its own L7 path on itself | M5's decomposition is drafted, and the owner rules on it |
| Who merges an owner-judged card once the hook is the gate, and what `AGENTS.md`'s "Review and merge" and the decision replacing `D22` say about it | M5's decomposition is drafted, and the owner rules on it |

### Notes

The owner stated on 2026-09-24 that merging a proposal's pull request ratifies it. That is how
#193, which added `D20`, and #194, #196, #199 and #200 were ratified. The owner merged each one,
and none carries a posted owner verdict (card #203).

The preambles described two events where the owner performs one. They had the owner ratify by
returning a sound verdict, and the entry bind once the pull request merged. A reader holding that
wording waits for a verdict nobody posts. On 2026-09-24 the M1 coordinator flagged `D20` as merged
with no verdict. It later relayed a needs revision onto #196 after the owner's merge had ratified
it. Under rule 2, a verdict returned after the owner's merge rules on nothing.

Rule 3 originally followed from `D19`; `D22` retains that permission only for cards without an
owner judge and without an authored binding edit. `R-GATE-4`'s evidence holds every configured
judge's verdict. Where the owner is one of those judges and the merge is the owner's verdict,
the evidence is complete only once the card has merged.

The whole arrangement ends at M5, and the owner ruled so on 2026-09-24, in the first round of the
pull request that proposed this decision. From M5 the hook reads verdict markers and nothing else,
and it binds every route to the main line, the owner's own merge included (`ARCHITECTURE.md`, "The
gate"). A merge cannot be a verdict that hook reads, so rules 1 to 3 cannot outlive it unexamined.
The deferred table names what M5 must settle, and this decision settles none of it.

The forge cannot tell the owner's merge from a session's. Sessions here act through the owner's
account, so rules 3 and 4 hold because sessions honour them, and nothing observes a breach.

This decision adds no requirement. It binds how the owner and the sessions working in this
repository ratify and merge, and `docs/spec/requirements.md` holds only what binds Rigger.

One signal ends this decision before M5. Where a merge recorded as the owner's proves to be a
session's, a merge alone is too weak a record of ratification, and the owner withdraws it.

## D22 — Binding edits need the owner's merge before M5

**Status:** Superseded by D25.

### Rule

1. Until M5, a maker merges its own card once `R-GATE-4`'s evidence is in hand, except when
   its kind names `owner` as a judge or its work changes an authored document in `AGENTS.md`'s
   "What binds" table. The maker never merges either card.
2. A card changing any authored document in that table must run under a kind that names `owner`
   among its judges. A card without that judge does not merge with the edit. Under `D21`, the
   owner merges the card after its agent judges are sound; that merge is the owner's verdict and
   ratification.
3. The maker's permission reaches the merge alone. Every verdict on which it rests comes from
   another role. This decision leaves self-ratifying and judging one's own work forbidden.
4. The permission reaches a card changing any path `AGENTS.md`'s "Self-hosting" section lists,
   subject to rules 1 and 2 when the card also changes an authored document in "What binds".
5. M5 reverses this decision. `docs/v0-build-plan.md` installs the git gate hook there, and
   what admits a merge thereafter is M5's to settle.

### Notes

`D19` gave a maker the merge after the configured judges were sound. A `type:change` card names
only a reviewer, so its maker could merge an edit to a binding document without the owner's
ratification. Rule 2 closes that route without changing how a card touching no authored binding
document is judged or merged. This decision supersedes `D19` because it narrows that decision's
permission, rather than adding within its scope.

The rule binds the sessions working in this repository until M5. A pull request's links
and labels can be changed by its maker, and no trusted receipt connects a pull request to its
card yet. The forge also sees sessions and the owner through the same account (`D21`). A
consumer check cannot prove this process rule from those facts, so the owner and the sessions
must honour it when choosing the card's kind and who merges.

This decision adds no requirement. It binds work in this repository rather than Rigger's
behaviour, which `docs/spec/requirements.md` alone records.

The cost is that an authored binding edit under a kind without `owner` must stop and return to
an owner-judged kind. That card incurs the configured judges and waits for the owner's merge.
M5 ends the interim process rule; a trusted gate record would replace the human check.

## D25 — The owner ratifies by marker, and the gate admits the merge

**Status:** Superseded by D35.

### Rule

1. A judge's verdict, the owner's included, is a marker in the schema `ARCHITECTURE.md`'s "The
   gate" names. The owner's marker carries the role `owner`.
2. The gate cannot tell the owner's marker from one a session wrote with the owner's token, and
   Rigger accepts that. The gate refuses an edited marker, and `report` flags an agent marker no
   dispatch wrote. `report`'s detection has two edges:
   - it reads only the markers L2 recorded in the state directory it reads;
   - it never checks a marker of role `owner`.
3. A dedicated GitHub App posts the gate's statuses, "rigger/gate" and "self-hosting". Its private
   key is reachable only from the mint and post steps of each posting job: the gate workflow's,
   and this repository's "self-hosting" check's. Both jobs run from `main` through the `gate`
   environment, whose deployment-branch policy admits only the default branch. Agents keep the
   owner's token for everything else. The design carries one named residual: it is not tested
   against forging.
4. In this repository the owner ratifies a proposal by writing a sound owner marker on its pull
   request. The entry binds from the merge.
5. Once the gate's checks, "rigger/gate" and "self-hosting", are green, anyone may merge: the
   engine's lane or a person. A card changing a Self-hosting path or an authored "What binds"
   document merges only under rule 7. The engine still never dispatches a maker for a card
   changing a Self-hosting path.
6. The gate's code runs from Rigger at a pinned, promoted commit (`D7` rule 1). Changing the pin
   changes the live gate.
7. A pull request changing an authored document in `AGENTS.md`'s "What binds", or a Self-hosting
   path, merges only with a sound owner marker at its head. This repository's "self-hosting"
   check enforces it.

A Self-hosting path is one `AGENTS.md`'s "Self-hosting" lists.

**Reversed by:**

- **Rule 1:** owner markers refused for their form often enough that another record of the
  owner's verdict costs less than writing a marker.
- **Rule 2:** a session's marker, written with the owner's token, that admitted a merge; or a
  credential that lets the gate tell the owner's marker from a session's.
- **Rule 3:** any run off `main` obtaining the App's secret, or a job on a ref other than the
  default branch admitted to the `gate` environment. The residual returns if a later incident or
  review shows a forging route.
- **Rule 4:** an owner marker that proves to be a session's, or Rigger ceasing to ship the owner's
  marker as a consumer's record of ratification.
- **Rule 5:** a merge the checks admitted that a judge later shows the gate should have refused.
- **Rule 6:** a fault in the live gate whose fix the promotion step delays long enough to block
  merges the fault refuses.
- **Rule 7:** a record of the owner's verdict on these pull requests that no session can write,
  which the check would read in the marker's place.

### Notes

The owner ruled each rule on #642: rule 1 is P1, rule 2 is P2, rule 3 is P26 narrowing P3, rule 4
is P4, rule 5 is P5 with P13, rule 6 is P6, and rule 7 is P15. P29 named rule 3's residual. P14
adds that every pull request into `main` comes from its card's branch, which `AGENTS.md`'s
"Version control" holds.

Rule 1 holds because Rigger promises a consumer that the owner's verdict is a marker. One schema
lets the gate read every verdict the same way, and tell the owner apart by the role alone. The
owner's merge is not a verdict, because the gate reads no merge.

Rule 2 accepts what the forge cannot show. Sessions here act through the owner's account, so the
author of a marker proves nothing about its writer. Refusing an edited marker keeps each verdict
as its judge wrote it. Flagging an undispatched agent marker detects a forgery after the fact,
which is as far as v0 goes.

Rule 3 narrows P3, under which M5 added no separate agent credential. A status any Actions run
could post would let a workflow on another branch satisfy the check (#643, Q-a). An App whose key
only `main`'s jobs reach closes that route for the status alone. It rests on two GitHub
behaviours. Environment secrets go only to jobs the deployment-branch policy admits, which GitHub
documents. `pull_request_target` and `issue_comment` runs execute `main`'s workflow, which #643's
Q-e measured. No agent ran a forging trial (P28, P29), so the residual stays named.

Rule 4 has this repository ratify the way Rigger ships, so Rigger exercises its own gate on
itself. The gate reads no merge, so ratifying by merge would leave the gate unable to tell a
ratified proposal from an unratified one.

Rule 5 lets the lane and a person merge on the same evidence, because the required checks bind
every route to `main` alike (`ARCHITECTURE.md`, "The gate").

Rule 6 keeps a change under review from altering the gate that judges it. A gate run from the base
branch would take effect the moment a change to it merged, before anyone promoted it.

Rule 7 replaces `D22` rule 2. A change to a "What binds" document is a ratification, which is the
owner's alone. A change to a Self-hosting path changes what the gate or the engine runs under. In
both cases the check reads the owner's marker, where `D22` relied on sessions honouring the rule
(`D22`, notes).

`D21`'s deferred table named four things M5 must settle. Each is settled here:

| `D21` deferred row | Settled by |
|---|---|
| Which record the gate reads as the owner's verdict | Rule 1 |
| Whether the gate can tell the owner's merge from a session's | Rule 2, and rule 3 for the gate's statuses |
| Whether this repository ratifies the way Rigger ships | Rule 4 |
| Who merges an owner-judged card, and what "Review and merge" and `D22`'s replacement say | Rules 5 and 7 |

`D24` holds which provider each agent judge runs on, and what its marker names. This decision
holds no rule on it.

`D23` stands unchanged. Rule 3 meets `D23`'s second reversal for the gate's status alone. Merges
still use the owner's token (rule 3), so the ruleset still cannot tell the owner's merge from a
session's.

This decision adds no requirement row.

## D35 — The owner's marker guards the binding documents and its own enforcer

**Status:** Superseded by D37.

### Rule

1. A judge's verdict, the owner's included, is a marker in the schema `ARCHITECTURE.md`'s "The
   gate" names. The owner's marker carries the role `owner`.
2. The gate cannot tell the owner's marker from one a session wrote with the owner's token, and
   Rigger accepts that. The gate refuses an edited marker, and `report` flags an agent marker no
   dispatch wrote. `report`'s detection has two edges:
   - it reads only the markers L2 recorded in the state directory it reads;
   - it never checks a marker of role `owner`.
3. A dedicated GitHub App posts the gate's statuses, "rigger/gate" and "self-hosting". Its private
   key is reachable only from the mint and post steps of each posting job: the gate workflow's,
   and this repository's "self-hosting" check's. Both jobs run from `main` through the `gate`
   environment, whose deployment-branch policy admits only the default branch. Agents keep the
   owner's token for everything else. The design carries one named residual: it is not tested
   against forging. A second App, the release App, opens the promotion pull request `D36` names.
   Its key reaches neither posting job, and `D36` rule 7 bounds where it reaches.
4. In this repository the owner ratifies a proposal by writing a sound owner marker on its pull
   request. The entry binds from the merge.
5. Once the gate's checks, "rigger/gate" and "self-hosting", are green, anyone may merge: the
   engine's lane or a person. A pull request rule 7 names merges only under rule 7. No maker is
   dispatched for a card changing a live-on-merge path; a maker may be dispatched for a card
   changing only the source of the next version.
6. The gate's code runs from Rigger at a pinned, promoted commit (`D7` rule 1). In this
   repository the "self-hosting" check's code runs from a commit its own workflow pins, which the
   owner promotes by marking the pull request that moves it. After v0, a published release also
   promotes either pin that is behind its tagged commit (`D36`). Changing either pin changes that
   live check.
7. A pull request changing an authored document in `AGENTS.md`'s "What binds", or a path
   `AGENTS.md`'s "Self-hosting" lists as needing the owner's marker, merges only with a sound owner
   marker at its head. Those paths are the workflows, among them the one that runs this rule's
   check and pins its code, and the config that check runs. This
   repository's "self-hosting" check enforces it. Every other path merges on its judges alone.

A live-on-merge path is one the forge, the hooks, the engine or its makers read from the
repository or its default branch, so that a merge changes the running system. The source of the
next version takes effect only when the installed tarball is reinstalled (`R-SAFE-5`) or the
gate's pin moves (rule 6). `AGENTS.md`'s "Self-hosting" lists the live-on-merge paths, and among
them the ones rule 7 names.

**Reversed by:**

- **Rule 1:** owner markers refused for their form often enough that another record of the
  owner's verdict costs less than writing a marker.
- **Rule 2:** a session's marker, written with the owner's token, that admitted a merge; or a
  credential that lets the gate tell the owner's marker from a session's.
- **Rule 3:** any run off `main` obtaining the App's secret, or a job on a ref other than the
  default branch admitted to the `gate` environment. The residual returns if a later incident or
  review shows a forging route.
- **Rule 4:** an owner marker that proves to be a session's, or Rigger ceasing to ship the owner's
  marker as a consumer's record of ratification.
- **Rule 5:** a merge the checks admitted that a judge later shows the gate should have refused;
  or a maker's change to a live-on-merge path reaching `main`, which would show the dispatch rule
  needs a mechanism.
- **Rule 6:** a fault in the live gate whose fix the promotion step delays long enough to block
  merges the fault refuses; or a move of the check's pin to a commit the default branch does not
  reach.
- **Rule 7:** a change to a path that merged on its judges alone and stopped the "self-hosting"
  check requiring a marker; or a record of the owner's verdict on these pull requests that no
  session can write, which the check would read in the marker's place.

### Notes

This decision supersedes `D25`. Rules 1 to 4 are `D25`'s, unchanged and under the same numbers,
and `D25`'s notes in `docs/spec/decisions-retired.md` hold their reasoning. Rules 5 and 7 narrow
`D25`'s, as the owner ruled in M8-U9 on #1293, and rule 6 adds the check's own pin, as the owner
ruled in M8-U10.

Rule 7 keeps the marker where an unmarked change could remove the marker rule itself: the binding
documents, `AGENTS.md`'s list among them, the workflows, and the config the check imports and runs
as code. Any job on the default branch that names the `gate` environment receives the App's key
(rule 3), so an unmarked change to any workflow could post "self-hosting" itself, as the owner
ruled in M8-U12. The "self-hosting" check runs its code from a commit its own
workflow pins (rule 6), so that code is source of the next version, and moving the pin is the
change to the enforcer.
Every other listed path changes what the gate or the engine runs under, and its judges rule on it as
they rule on any other change.

Rule 6 keeps the check's pin apart from the gate's. Each lives in its own workflow, so moving
either needs the owner's marker (rule 7). The gate's pin moves on `D7` rule 1's boundary; the
check's pin moves when the check's code or the lists' form must change, and the owner promotes it
by marking that move. After v0 a published release also moves either pin that is behind it, and
the owner promotes that move by marking it too (`D36`). Rule 6 still keeps a change under review
from altering the check that rules on it.

Rule 5's dispatch rule binds whoever dispatches: the engine's lane, the coordinator's tooling, or a
person. No engine code reads the list, because a maker is dispatched before its diff exists. The
architect ruled this placement on #1373 for M8-U9.

The amendment adds the release App to rule 3 and the release boundary to rule 6, under the owner's
ruling of 2026-11-29 on #1532, item 4. Neither changes what an earlier sentence of either rule
means. Rule 3's key stays where it was, and agents keep the owner's token for every write the two
Apps do not make. Rule 6's existing trigger still moves the check's pin, and the owner still
promotes every move by marking it. `D36` holds the reasons, and what would reverse each part.

This decision adds no requirement row.

## D10 — v0 builds no resume

**Status:** Superseded by D41.

### Rule

1. v0 builds no resume: it does not continue a part-done card, reattach to a dispatch that
   outlived the engine, prove what a dispatch did from its own output, or reclaim a workspace it
   no longer tracks.
2. This defers the work rather than refusing it, and it returns as a new decision.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Resuming a card part-done when the engine died, rather than doing it again | A production incident shows redo was insufficient. The journal records that incident. |

### Notes

Reattachment exists to make resume safe. It guards nothing while redo is the recovery, so v0 pays
for neither.

The trigger matters more than the deferral. An argument does not return this, and neither does a
near miss in development.

This decision expires. D1 holds the choice of redo, which does not.

## D34 — A release tags the commit its milestone's exit run tested

**Status:** Superseded by D44.

### Rule

1. A release's tagged commit is the commit under test of its milestone's exit run (`D7` rule 4).
   For the first release, that is the commit M8's exit run tested.
2. A release's version is the `version` in `package.json` at the tagged commit. The first release
   is `0.1.0`.
3. A release's tag is `v` followed by its version, so the first tag is `v0.1.0`.
4. The published tarball is the one `npm pack` produces at the tagged commit.
5. A release's version bump merges before its milestone's exit run. For the first release, the bump
   merges before M8's exit run.

### Notes

Rule 1 makes the tarball published the tarball the exit run tested. Rule 4 packs at the commit
under test, which is where the exit run's candidate engine comes from (`D7` rule 4).

Rule 1 names the commit under test, so the tag does not depend on which commit closes the
milestone. Whether a commit merged after the publish moves the commit `D7` rule 1 promotes is left
open here, and the tag stays on the tested commit either way.

Rule 5 follows from `D7` rule 4's tarball-contents clause. `package.json` is packed, so a version
bump changes the packed contents, and a bump merged after the exit run needs a new exit run.
Without one, the tested commit carries the old version, and the first release could not be
`0.1.0`.

Rule 2 keeps one source for the version. The tag and the tarball both read it from the tagged
commit, so they cannot name two versions.

This is not a `D7` amendment. `D7`'s scope is promoting the installed engine that builds Rigger,
and it never mentions a tag. The first version and tag answer the owner's ruling M8-U2 Q9 on #1293.

Two observations would reverse this decision. First, the tarball the npm registry serves for a release
differs in contents from the one `npm pack` produces at its tagged commit. That shows rule 4 does
not make the published tarball the tested one. Second, a release is needed from a commit no
milestone's exit run tested, such as a fix shipped between milestones. That shows rule 1 cannot
name every release's commit.

## D36 — After v0, a published release promotes the engine

**Status:** Superseded by D47.

### Rule

1. After v0, a release is published once the forge holds a release object for its tag that is
   neither a draft nor a prerelease. The release's tag and its tagged commit are the ones `D44`
   names.
2. Each published release promotes its tagged commit, and no commit merged after it. A commit
   merged after the publish is promoted only by a later release whose tagged commit reaches it.
   The release promotes three things:
   - the installed engine that builds Rigger (`D7` rule 1), which the owner reinstalls;
   - the gate's pin, `RIGGER_COMMIT` in `.github/workflows/rigger-gate.yml` (`D37` rule 6);
   - the "self-hosting" check's pin, `SELF_HOSTING_COMMIT` in `.github/workflows/self-hosting.yml`
     (`D37` rule 6).

   The promotion pull request rule 4 names moves the two pins, and nothing reinstalls the engine
   for the owner.
3. Each pin names a commit of this repository by its full SHA. A release moves a pin to its tagged
   commit only where the pin is behind it: the pin's commit is an ancestor of the tagged commit,
   and is not the tagged commit itself. A release leaves every other pin where it is, so it never
   moves a pin whose commit `main` reached after the tagged commit.
4. For each published release, this repository's release workflow opens one promotion card and one
   pull request:
   - the card is an issue carrying the `promotion` kind's label and the acceptance rule 6 names;
   - the pull request comes from the branch the topic rule names for that card. It moves each pin
     that is behind the tagged commit, and adds the card's journal entry the workflow generates. It
     changes nothing else.

   The workflow opens neither where any of these holds:
   - no pin is behind the tagged commit;
   - `main` does not reach the tagged commit;
   - the tag is not `v` followed by the `version` in `package.json` at the tagged commit (`D44`
     rules 2 and 3).
5. The release process never merges a promotion pull request, and never turns on its automatic
   merge. The pull request changes two workflows, so it merges only with a sound owner marker at
   its head (`D37` rule 7). A later release leaves an earlier release's card and pull request
   open, for the owner to close.
6. A promotion card is of the kind `promotion`. The owner is its only judge. Its maker is the
   `engineer`, whom `D37` rule 5 never dispatches for it. The owner is the author of its
   acceptance: the release workflow writes the fixed text that workflow holds, and nothing else
   writes it.
7. A dedicated GitHub App, the release App, opens the card and the pull request. It holds Contents,
   Issues, Pull requests and Workflows (write), Metadata (read), and no Commit statuses permission.
   Its private key lives in the `release` environment, whose deployment policy admits only tags
   matching `v*`. Two edges bound where it reaches:
   - the key reaches only the mint step of the one release workflow job that names `release`;
   - the token that step mints reaches only that job's steps that push the branch, open the card
     and open the pull request.

   No step of that job runs an action or any code outside the workflow file. The design carries
   one named residual: a session holding the owner's token can reach the key, by publishing a
   release on a tag of its own.

**Reversed by:**

- **Rule 1:** a release object the owner publishes before the registry serves its version, often
  enough that the promotion opens for an engine the registry cannot install; or a published release
  for which the forge starts no release workflow run.
- **Rule 2:** a fault in a promoted engine, gate or check whose fix, waiting for the next release,
  blocks merges the fault refuses.
- **Rule 3:** a gate that behaves differently installed from the codeload tarball of a release's
  tagged commit than from the registry's tarball of that release; or a pin a release left in place,
  as not behind, that runs code the release had fixed.
- **Rule 4:** promotion pull requests the owner rewrites before marking, often enough that moving
  the pins by hand costs less than reviewing what the workflow opened.
- **Rule 5:** a promotion pull request that merged with no sound owner marker at its head.
- **Rule 6:** a promotion pull request the owner's marker admitted with a pin an agent judge would
  have refused, which shows the kind needs an agent judge.
- **Rule 7:** any step other than the release job's mint step obtaining the release App's key, or
  a job on a ref other than a `v*` tag admitted to the `release` environment. The residual widens
  if the release App gains a permission the owner's token lacks, or agents stop holding that token.

### Notes

The owner ruled that engine promotion becomes part of the release process: a published release
opens the pull request that moves the pins, and that pull request never merges itself (#1532,
the owner's ruling of 2026-11-29, item 4). This decision declares the boundary `D7`'s notes left
unknown for after v0, and settles the question `D34`'s notes leave open.

Rule 1 takes the release object because it follows the publish. `D44` makes a release a tag on the
tested commit and a tarball the registry serves. For `v0.1.0` the tag reached the forge before the
publish, and the first publish was refused (`docs/journal/2026-11-29-2304-1419-v0-1-0-released.md`).
A tag event would therefore fire before the registry serves the version. The registry serving it is
no event the forge starts a workflow on. The release object is the owner's act once the publish
succeeds, and the forge's `release` event fires on it.

The forge reads a release-triggered workflow from the release's tagged commit. GitHub's
documentation says each workflow run "will use the version of the workflow that is present in the
associated commit SHA or Git ref of the event" (Workflows, "Workflow triggers"). For the `release`
event, that SHA is the "Last commit in the tagged release" (Events that trigger workflows,
`release`). Three things follow:
- `v0.1.0`'s tagged commit carries no release workflow, so that release opens no promotion, and
  #1531 moves the pins to it by hand;
- a change to the release workflow takes effect at the first release whose tagged commit carries
  it, not at its merge;
- the release job runs on a tag's ref, which the `gate` environment refuses, so it can never reach
  the gate App's key (`D37` rule 3).

Rule 2 promotes the tagged commit because that is the commit the release's evidence tested (`D44`
rule 1). A milestone's exit run is the evidence `D7` rule 1 promoted on in v0, and `D7` rule 4 argues
it. Promoting a commit merged after the publish would promote code the release's evidence never
tested. The installed engine shares the boundary with the two pins, so the engine that dispatches
makers, the gate that admits their merges, and the check run one release. Reinstalling the engine
stays the owner's act on the owner's host. The promotion pull request does not perform it.

Rule 3 keeps both pins a commit. The check runs `.github/scripts/self-hosting-check.mjs`, and the
package's `files` in `package.json` names no path under `.github/`, so the check's pin cannot name a
registry version. The gate's pin could, but the published tarball is the one `npm pack` produces at
the tagged commit (`D44` rule 4). The commit therefore names the source the version names, and a
SHA fixes its content as an integrity does. One form lets one value serve both pins. The check takes
the gate script's card resolution from its own tree, so a release moving both to one commit has the
two checks read a card the same way again. Neither workflow's install or fetch step changes.

Rule 3 moves only a pin that is behind. A pin ahead of the tagged commit got there because a later
change needed it, such as one to the lists' form ("The required check on the forge"). Moving it
back would run code older than `main` already runs, and the check could refuse the lists. Requiring
`main` to reach the tagged commit keeps every move to a commit the default branch reaches (`D37`
rule 6, Reversed by).

Rule 4 lets the pull request carry one file beside the pins: the journal entry `AGENTS.md`,
"Version control", requires of the work that produced it. Without it, no promotion pull request could
satisfy both that rule and this one. The workflow generates the entry, and the owner reads it with
the pins before marking.

A published release adds to `D37` rule 6's trigger for the check's pin, and replaces none of it. A
change to the check's code or to the lists' form still moves the pin in its own merge. Replacing
that trigger would leave a form change unreadable until the next release. Leaving the check's pin
out of the release would let its card resolution drift from the gate's.

Rule 6 answers how a pull request no session makes passes "rigger/gate". The pull request comes
from its card's branch (`AGENTS.md`, "Version control"), and the gate selects the card's kind by
its labels, from the config at the default branch. No kind today names the owner as its only
judge. An agent judge would need a dispatch that nothing makes for a card the release opens. The
owner marks the pull request anyway (`D37` rule 7), and every item of its fixed acceptance is
readable from the diff and the forge. A promotion kind's judges are the owner's (`D18` rule 3):
ratifying this decision is the owner choosing them, and the config change is its own card.

The acceptance's author is the owner, as for a clock trigger's card whose config names no author
(`R-CARD-41`). The text is fixed in a workflow that merged only under the owner's marker. The
maker is named because the config requires one, and rule 6 keeps it undispatched.

Rule 7 needs a credential other than the workflow's own `GITHUB_TOKEN`, for two reasons:
- GitHub's documentation says events that token triggers create no new workflow run, except
  `workflow_dispatch`, `repository_dispatch`, and `pull_request` runs that wait for a person with
  write access to let them run ("Triggering a workflow from a workflow"). Both checks run on `pull_request_target`, so neither
  would run on a pull request it opened.
- Its scopes hold no `workflows` scope (Workflow syntax, `permissions`), the permission an App needs
  to push a change to a workflow file (Permissions required for GitHub Apps, "Workflows"). The
  promotion changes two workflows.

The gate App's key is refused because `D37` rule 3 confines it to the two posting jobs, and widening
it to write contents would let the key that posts the checks write what they rule on. A token of
the owner's would hold the owner's whole reach for as long as it lived. An App's installation token
is short-lived and holds only the App's permissions. GitHub's documentation names it as a token
whose events do start workflow runs. A pull request it opens therefore fires `pull_request_target`
for both checks, and each posts on the head it reads.

Rule 7's residual follows from rule 1. Anyone who can push a `v*` tag can publish a release on a
commit carrying a workflow of its own, and the `release` environment admits that tag. Sessions hold
the owner's token, and on the owner's host it carries the `repo` and `workflow` scopes, as `gh
auth status` printed on 2026-11-29. The App's permissions are among that token's, so the residual reaches nothing a
session could not already reach, and Rigger accepts it as `D37` rule 2 accepts its own.

This decision adds no requirement row. The release workflow is this repository's own and does not
ship, as the "self-hosting" check is and does not.

## D37 — The owner's marker guards the binding documents and its enforcer, which no maker changes

**Status:** Superseded by D48.

### Rule

1. A judge's verdict, the owner's included, is a marker in the schema `ARCHITECTURE.md`'s "The
   gate" names. The owner's marker carries the role `owner`.
2. The gate cannot tell the owner's marker from one a session wrote with the owner's token, and
   Rigger accepts that. The gate refuses an edited marker, and `report` flags an agent marker no
   dispatch wrote. `report`'s detection has two edges:
   - it reads only the markers L2 recorded in the state directory it reads;
   - it never checks a marker of role `owner`.
3. A dedicated GitHub App posts the gate's statuses, "rigger/gate" and "self-hosting". Its private
   key is reachable only from the mint and post steps of each posting job: the gate workflow's,
   and this repository's "self-hosting" check's. Both jobs run from `main` through the `gate`
   environment, whose deployment-branch policy admits only the default branch. Agents keep the
   owner's token for everything else. The design carries one named residual: it is not tested
   against forging. A second App, the release App, opens the promotion pull request `D36` names.
   Its key reaches neither posting job, and `D36` rule 7 bounds where it reaches.
4. In this repository the owner ratifies a proposal by writing a sound owner marker on its pull
   request. The entry binds from the merge.
5. Once the gate's checks, "rigger/gate" and "self-hosting", are green, anyone may merge: the
   engine's lane or a person. A pull request rule 7 names merges only under rule 7. No maker is
   dispatched for a card changing a path `AGENTS.md`'s "Self-hosting" lists as needing the
   owner's marker. A maker may be dispatched for a card changing the paths it lists as merging on
   their judges alone, the source of the next version, or both. The rule carries one named
   residual: a maker's change to a judges-alone path can govern that maker's own later sessions in
   its workspace before any judge rules. Where the coordinator's tooling launches the judges, a
   change to `.claude/` can also govern those judges.
6. The gate's code runs from Rigger at a pinned, promoted commit (`D7` rule 1). In this
   repository the "self-hosting" check's code runs from a commit its own workflow pins, which the
   owner promotes by marking the pull request that moves it. After v0, a published release also
   promotes either pin that is behind its tagged commit (`D36`). Changing either pin changes that
   live check.
7. A pull request changing an authored document in `AGENTS.md`'s "What binds", or a path
   `AGENTS.md`'s "Self-hosting" lists as needing the owner's marker, merges only with a sound owner
   marker at its head. Those paths are the workflows, among them the one that runs this rule's
   check and pins its code, and the config that check runs. This
   repository's "self-hosting" check enforces it. Every other path merges on its judges alone.

A live-on-merge path is one the forge, the hooks, the engine or its makers read from the
repository or its default branch, so that a merge changes the running system. The source of the
next version takes effect only when the installed tarball is reinstalled (`R-SAFE-5`) or the
gate's pin moves (rule 6). `AGENTS.md`'s "Self-hosting" lists the live-on-merge paths, and among
them the ones rule 7 names.

**Reversed by:**

- **Rule 1:** owner markers refused for their form often enough that another record of the
  owner's verdict costs less than writing a marker.
- **Rule 2:** a session's marker, written with the owner's token, that admitted a merge; or a
  credential that lets the gate tell the owner's marker from a session's.
- **Rule 3:** any run off `main` obtaining the App's secret, or a job on a ref other than the
  default branch admitted to the `gate` environment. The residual returns if a later incident or
  review shows a forging route.
- **Rule 4:** an owner marker that proves to be a session's, or Rigger ceasing to ship the owner's
  marker as a consumer's record of ratification.
- **Rule 5:** any one of these events:
  - a merge the checks admitted that a judge later shows the gate should have refused;
  - a maker's change to a path needing the owner's marker reaching `main`;
  - a maker's session doing what the default branch's copy of a judges-alone path refuses, under
    that maker's own change to that path;
  - a judge's verdict that followed review instructions the pull request it judged had changed.
- **Rule 6:** a fault in the live gate whose fix the promotion step delays long enough to block
  merges the fault refuses; or a move of the check's pin to a commit the default branch does not
  reach.
- **Rule 7:** a change to a path that merged on its judges alone and stopped the "self-hosting"
  check requiring a marker; or a record of the owner's verdict on these pull requests that no
  session can write, which the check would read in the marker's place.

### Notes

This decision supersedes `D35`. Rules 1 to 4, 6 and 7 are `D35`'s, unchanged and under the same
numbers, and `D35`'s notes in `docs/spec/decisions-retired.md` hold their reasoning. Rule 5
narrows `D35`'s maker bar to the paths `AGENTS.md` lists as needing the owner's marker, as
the owner ruled in PV-U3, item 1, on #1542.

A judges-alone path takes effect on the merge its judges rule on. A pull request's CI already runs
code from the pull request's own checkout for every path a maker may change, so a judges-alone path
adds no reach before review.

Where a judge runs decides whether the change reaches it. A judge the engine dispatches runs its
agent CLI in its directory's `main` worktree (`ARCHITECTURE.md`, "Failure model"), so a maker's
change to a judges-alone path never governs it. A judge the coordinator's tooling launches runs in
a clone at the pull request's head (`tools/coordinator/codex-judge.sh`). It reads its role prompt
and the review skill from `.claude/` there (`tools/coordinator/codex-judge-prompt.md`), so a
change to either reaches the judges that rule on it. Rigger accepts that as part of rule 5's
residual, because each of those judges reads the change in the diff it rules on. Moving those
judges onto the default branch's copy is a change to `tools/coordinator/`, which rule 5 lets a
maker make.

The residual is the maker's own workspace. The hooks and the suite they run, the Claude Code
configuration in `.claude/`, and the Codex declaration in `.codex/config.toml` are each read from
the workspace the maker writes. A maker's change there therefore governs its own later commits and
rounds. Rigger accepts that, because the maker's allow list already admits commands that run any
code (`.claude/settings.json`). The change widens no reach. It removes only the guards against the
maker's own mistakes, and the judges read it in the diff.

The workflows stay barred because a workflow takes effect before any judge. A workflow file a maker
pushes on its branch runs on that push. The self-hosted runner's job guard admits a push from any
branch, and the repository's secrets reach a workflow run from a branch of this repository. The
App's key does not, because the `gate` environment admits only the default branch (rule 3).

`rigger.config.mjs` stays barred because the "self-hosting" check imports it and runs it as code,
so a change to it changes the enforcer at its merge. `.claude/` joins the judges-alone list under
the same ruling. It holds the Claude Code configuration a session loads from its own directory.

Rule 5's dispatch rule still binds whoever dispatches, and no engine code reads the list, as
`D35`'s notes record.

This decision adds no requirement row.

## D26 — An escalation goes where the consumer sends it

**Status:** Superseded by D49.

### Rule

1. Each escalation category has a destination the consumer configures: the owner, or one of the
   consumer's roles. A category given no destination goes to the owner. `R-ESCALATE-13` and
   `R-ESCALATE-22` hold it.
2. A recorded-decision change and a critical fault always go to the owner. Only the owner changes
   a recorded decision, and `D14` makes critical a fault no maker revision resolves without the
   owner.
3. Only an ambiguity a maker raises may go to a role. An ambiguity the loop raises goes to the
   owner. That covers rounds spent on a disagreement (`R-LOOP-10`, `D18` rule 6), and a
   card-local refusal under `R-ESCALATE-12`, which only the owner may clear.
4. A card goes to a role once for an ambiguity, as the card's issue shows. Its next ambiguity goes
   to the owner, so no card loops between roles. A person who deletes that record lets the card go
   to a role again.
5. A role an escalation goes to is handed no judge's verdict, and is never its card's maker or one
   of its judges. A card the role cannot settle goes to the owner.

**Reversed by:**

- **Rule 1:** a card sent to a role reaching the owner anyway on its next ambiguity often enough,
  as `report` shows by each escalation's destination, that the route buys nothing.
- **Rule 3:** `D18`'s deferred adjudicator returning on its own trigger.
- **Rule 4:** the owner sending cards back to the same role after their second ambiguity often
  enough that a second visit would have settled them.
- **Rule 5:** a role that needed a verdict to settle a card, often enough that withholding it
  costs more than the separation buys.

### Notes

The owner ruled rules 1 and 2, and rule 4's once-routing, in U2 Q2. Rule 3 is U3.1, and rule 4's
exception for a deleted record is U5.3, all on #740. A consumer that can only refuse such a card is
left stuck, so the configuration says where each category goes.

This decision cites `D3` and supersedes nothing. `D3` rule 1 bounds the paths to the owner, and a
role destination adds none. `D3` rule 2 already gives the cost of routing to the consumer.

Rule 3 keeps `R-LOOP-10` and `D18` rule 6 as they stand. A maker may raise an ambiguity about a
judge's finding in a later round, so a role may then act on a live disagreement. That is no
settlement: the role can change the bar, as the card's author, and the judges then rule against
it again. `R-LOOP-10`'s check is the config validator, which cannot see this case, so the reason
is recorded here.

Rule 5 is the structural guard on `R-LOOP-10`. A role handed no verdict cannot rule on one. A role
that is also the card's maker or judge would change the acceptance it then works or judges.

Rule 4 needs no state. The fact that a role was already sent is on the card's issue, where the
forge holds it.

## D43 — A clock trigger fires from its Temporal Schedule, and the engine decides which occurrences fire

**Status:** Superseded by D50.

### Rule

1. Each declared clock trigger has one Temporal Schedule in the repository's Namespace, whose id is
   `trigger-<name>`. At each occurrence it starts a run of the trigger workflow, whose one activity
   hands the occurrence to the engine. The event record holds each Schedule Rigger creates, until
   Rigger deletes it, which it does only once the Schedule names no running run.
2. The engine decides which occurrences fire, each on its own. It meets each trigger's occurrences
   in their order, at the first of a delivery, a backstop 10 seconds after the occurrence, or a
   catch-up moment. It fires nothing the trigger's declaration does not name.
3. The engine fires each occurrence in its own process, at most once. The event record holds each
   firing under its occurrence, as in v0, and each occurrence that joined the firing queue, so an
   owed occurrence still fires after a restart. A run of the trigger workflow carries no firing: its
   end, however it ends, ends no firing the engine began.
4. A trigger's Schedule takes these policies, which Rigger writes explicitly:
   - the overlap policy `Skip`;
   - a catch-up window of 365 days;
   - pause on failure off;
   - no jitter.
5. Rigger accepts a trigger interval of whole seconds, from 1 second to 365 days, and an anchor on
   a whole second no later than `2099-12-31T00:00:00Z`.
6. An occurrence counts as missed where any of these holds, and each reads only that occurrence's
   due time and meeting:
   - it came due before the run's start reached the Service;
   - it came due while the engine could not reach the Service;
   - the engine meets it more than 60 seconds after it came due.

   The trigger's catch-up policy decides what a missed occurrence fires.
7. A pause of a Schedule on the Service changes no firing. At each start under `rigger run` Rigger
   lifts any pause of a declared trigger's Schedule, and restores its spec, action and policies to
   the declaration's.

**Reversed by:**

- **Rule 1:** a consumer needing a calendar schedule Rigger's interval and anchor cannot express,
  such as weekdays only. A Schedule's calendar spec would carry it, so rule 1 stays and rule 5 widens.
- **Rule 2:** the event record showing a firing the engine made at 10 seconds that its Schedule
  delivered later, more than once a week on one host. The wait would then lengthen.
- **Rule 3:** a requirement that a firing survive the loss of the local record, which would move
  the record of firings into the Service.
- **Rule 4, the overlap policy:** a need for each occurrence to show in Temporal's UI as its own run
  while the previous firing still runs. `AllowAll` would carry that, with a bound on the runs a
  stopped engine leaves open.
- **Rule 4, the catch-up window:** the Service's late starts after its own outage measurably
  delaying a start, or crowding the UI with runs the engine answers as missed. The window would
  then fall to the Service's least, 10 seconds (J5), since the engine decides missed occurrences
  without those runs.
- **Rule 4, pause on failure:** a reversal of rule 7 that lets a pause stop a trigger. Pause on
  failure could then stop a trigger whose runs keep failing.
- **Rule 4, jitter:** many triggers sharing one second measurably loading the Service or the forge.
  A jitter under the backstop's 10 seconds would spread their runs, and the engine would still meet
  each occurrence by its declared time.
- **Rule 5:** a consumer needing an interval under a second, a fractional anchor, an interval past
  a year, or a later anchor. Each needs the engine's own timer to carry the trigger, the first
  two need a Service that keeps sub-second times, and the last a Service measured planning actions
  from a later start time.
- **Rule 6:** the event record showing an occurrence counted missed for lateness on a host that
  was neither asleep nor cut off from the Service. That would show the 60-second figure is too
  short for the engine's own delays.
- **Rule 7:** an owner ruling that a pause on the Service stops a trigger. A pause rule would then
  return, with its own requirement row, and rule 4's pause on failure with it.

### Notes

The owner ruled clock triggers onto Temporal Schedules, so that the triggers and their data are
visible in Temporal's UI, at 1453#7461675490 item 4. Item 6 of the same comment ruled that an
occurrence Temporal delivers late after an outage counts as missed. `D41` rule 6 deferred the
mechanism to #1638, and #1605's judges found three designs losing due work in rounds 8 to 10.
Every claim below about the Service is a measurement on the `temporal` CLI 1.10.1, with its dev
server at Server 1.32.2, on 2026-12-23 UTC. `docs/journal/2026-12-22-2330-1638-schedule-measurements.md`
holds each, numbered as cited here.

Rule 2 is why the engine, not the Service, decides. A Schedule alone loses due work in three ways
the measurements show. Under `Skip` it skips each occurrence that falls while a run is open (J6). An
owner can delete it, and nothing then starts a run, though runs already open carry on (J12). An
owner can edit its spec, after which it acts at the edited times (J13). `R-SCHED-31` binds through
each of these. Only an engine that knows the declared occurrences can tell which ones are owed.

Rule 2 meets occurrences in order because the Service delivers them out of order. Under `Skip` it
skips an occurrence while a run is open and delivers the next one on time (J6), so a later
occurrence can arrive before an earlier one's backstop. Meeting the earlier ones first keeps each
owed, and keeps firings in occurrence order. Once-only stays a fact about each occurrence's own
firing. A start queues the owed occurrences the record holds with no firing, and catches up only
what falls after the last firing and the newest owed occurrence, which is what came due while no
engine ran.

The opposite design, the engine's v0 timer with no Schedule, satisfies every row and loses the
visibility the owner ruled for. The chosen design keeps the Schedule as the way a trigger fires in
the ordinary case, so each occurrence shows in the UI as a run, with the occurrence's outcome as its
result. The engine's own wait is the backstop. The 10-second figure is a judgment: the dev server
started each scheduled run within half a second of its time (J6, J14), so a 10-second backstop
rarely fires an occurrence the Schedule was about to deliver.

Rule 4's `Skip` bounds what a stopped engine leaves open. With no worker polling, `Skip` holds one
open run and skips the rest (J6). `BufferAll` holds one run and buffers every later occurrence, and
`AllowAll` starts a run for every occurrence (J6). A week with `rigger run` stopped would leave a
minute trigger about ten thousand open runs under `AllowAll`, for the release check to replay at the
next start. That figure is a judgment from the measured behaviour, not a measurement of a week.
Rule 2's backstop fires what `Skip` skips while the engine runs, so `Skip` costs no due work.
`AllowAll` also tracks no running workflow (J6). Under `Skip`, the Schedule's describe names its one
open run.

Rule 4's catch-up window is the Service's default (J1). It bounds only what the Service starts late
after its own outage (J2), and the engine answers each such run as missed or already met. Rule 5 caps the
interval at the same 365 days, so the newest missed occurrence always falls within the window. The
Service also accepted a 10-year window (J5), so the window is a choice. Pause on failure off is
what keeps the Service from pausing a Schedule itself: with it on, a run that timed out paused its
Schedule, and with it off nothing did (J7). Under rule 7 such a pause would change no firing, so
the policy is off to keep the UI's state true. Jitter would move each run off its declared second,
and nothing needs that.

Rule 5 follows from how the Service reads a Schedule. It refuses an interval under one second
(J3). It acts at whole seconds alone. An interval of 1,500 ms acted every second, and 2,500 ms
every two seconds. A start time 250 ms past a second acted at that second, before the anchor (J3,
J14). Rigger's v0 accepts both, so the same trigger would fire at other times than it declared.
An interval of 365 days planned its next action anchored a minute ahead and a year back. Intervals
of 140 years or more planned none, and nor did 100 years with a phase of 57 years (J4). The cap
sits well inside what the Service plans. A 1-day interval starting on 31 December 2099 planned its
actions, and one starting on 1 January 2111 planned none (J16). The anchor's bound is that
measured start time, so the Service was measured planning actions for the latest anchor Rigger
accepts.

Rule 6 states ruling 6 in terms the engine can apply. The Service started each missed occurrence
late after its own outage, within its window, under `BufferAll` and `AllowAll`, and the oldest one
under `Skip` (J2). A host asleep runs neither the engine nor a local Service, and on waking the
engine meets every occurrence of the sleep at once. The lateness test is what tells those apart
from an occurrence met on time. A clock comparison cannot, because Node's monotonic clock on macOS
runs on through sleep: libuv's `uv_hrtime` reads `mach_continuous_time` (libuv source file
src/unix/darwin.c on libuv's v1.x branch, read 2026-12-23). The 60-second figure is a judgment, six
times the backstop. The owner ruled at 1638#7990761246 that the rule holds as well for an engine
awake and connected that meets an occurrence late.

The lateness test reaches no occurrence but the one met. An occurrence still awaiting its backstop
when another is met late fires where its own meeting is on time. A late delivery, by a backfill or
by the Service catching up, therefore drops no occurrence due inside the connected period.

Rule 7 keeps steering as the owner ruled it, at 1453#7461675490 item 8: cancel, terminate and
describe. A pause is not among them, and the card leaves a pause's outcome to this decision (#1638,
C17). A pause that stopped firings would need the engine to know when each pause began and ended,
which a Schedule's describe does not say, to spare work due before or after it. A pause that
changes no firing needs nothing: the Service started no run while one stood (J11), and the backstop
meets each occurrence the Service does not deliver. To stop a trigger, the consumer removes its
declaration. The start lifts a pause so the UI shows the Schedule acting as Rigger does.

A trigger or backfill by hand delivers a time the engine answers as any delivery. A time the
declaration does not name fires nothing, and an occurrence is met by its delivery, so it fires only
where on time and never twice. J9 and J10 measured what the Service starts under `AllowAll`, and the
engine's answer does not depend on which runs the Service starts.

`D41` rule 6, as amended, says how a trigger v0 declared crosses the switch-over. That rule expires
with phase 1, and this decision does not.

## D41 — Phase 1 of the re-platform runs on one host, with the engine as client code

**Status:** Superseded by D51.

### Rule

1. Phase 1 runs every worker on one Mac. Where the configured Service is local, it is
   `temporal server start-dev` on SQLite, on that Mac.
2. The engine stays client code in `rigger run` and `rigger once`: admission, pull order, N claims,
   holds, set-asides, drain and the board poll.
3. Phase 1 has no codec and no Codec Server. What Rigger hands the Service is kept to what the data
   rule in `ARCHITECTURE.md`'s "Boundary rules", rule 2, admits. One failure converter, Rigger's, drops
   every stack trace and cause, so a failure from Rigger's own code stays within that rule.
4. The versioning check is the release check alone. Each start of `run` and of `once` replays the
   open workflows against its own bundle and terminates only those that fail. There is no
   pre-merge versioning check, and no histories recorded in the repository to replay.
5. `run` and `once` do not refuse to start while another identity polls the repository's task
   queues. `R-WORK-4` stays made true by the consumer's configuration, as in v0.
6. Clock triggers move to Temporal Schedules, by the owner's ruling, and `D43` records the
   mechanism. A trigger v0 declared crosses the switch-over with the event record, which keeps its
   armings, its last firing and any pending firing. The first start of the Temporal engine creates
   its Schedule. It arms the trigger again where the schedule it reads differs from the trigger's
   newest arming, as every start does, whether the consumer changed it by choice or because `D43`
   rule 5 refuses the old one. Each occurrence that falls while no engine runs counts as missed.
7. A claim is the start of a workflow on the Service, and Rigger keeps no other way to claim. While
   `run` cannot reach the Service, it claims no card.
8. Rigger builds no resume. It does not reattach to a dispatch that outlived its worker, prove what a
   dispatch did from its own output, or reclaim a workspace it no longer tracks. A claim's run may
   continue across a restart of `run`. However it then goes on or ends, its next step follows the
   board and does again only what the board still owes.
9. Where the configured Service is local, a per-user LaunchAgent supervises it, with `KeepAlive`
   and `RunAtLoad` true. The job runs as the owner's own user, serves `127.0.0.1` alone, and `run`
   neither starts nor stops it. A Service is local only where the host part of `temporal.address`
   is `127.0.0.1`. For any other host, `localhost` and `::1` among them, Rigger supervises no
   Service.

   A setup whose Service is not local installs nothing on the host for it.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Several hosts, mutual TLS, routing a card to a host, and the fence across hosts | A consumer needs a second host, under the rule `D11` defers |
| The engine as a workflow | The multi-host phase, or a need for the engine's own state to be durable |
| A codec | The move to Temporal Cloud finds a payload that must carry what rule 3's data rule bars, or #1600's history proof finds a failure the SDK's core composes carrying what that rule bars |
| A pre-merge versioning check | `report`'s redo cause `release` shows releases redoing cards often enough to matter |
| Worker Versioning | Two installs must run side by side, as in the multi-host phase |
| Resuming a card part-done when its dispatch died | A production incident shows redo was insufficient. The journal records that incident. |
| At a restart, checking against the board a side effect scheduled but not started before it | #1602 settles it, with its restart proof |

### Notes

The owner ruled one host first, the engine as client code, the dev server and no custom signals
at 1453#7461675490, items 2, 3, 5 and 8. Item 2 of 1453#7461934114 ruled the versioning check
release-time only, and its reversal is the fourth deferred row.

Rule 4 places the release check at every start, rather than in a command the owner runs. A release
already ends the old process groups at shutdown, because the old `run`'s exit cleanup ends them, so
a replay that passes costs nothing more. What runs next, a second dispatch among it, follows what
the board still owes, so a judge whose sound marker is already posted at the current head and
acceptance is not dispatched again. A start that is no release replays histories that pass. The
owner's release is then the job's `bootout`, the reinstall and the `bootstrap`, with no step of its
own. A start replaying so many open workflows that it measurably delays its first pull would move the
check to a command run only at a release.

Rule 5 records a gap rather than closing it. The Service lists a stopped worker as a poller for some
minutes after it stops, so a refusal would also refuse launchd's relaunch of the same engine. Telling
the two apart needs an identity per process, which the release's identity is not. `R-WORK-4` is made
true by the configuration and checked by nothing in v0 either. A claim the event record shows two
engines making, or a poller of another identity seen while `run` polls, reverses it.

Rule 6 states the owner's ruling, item 4 at 1453#7461675490. Review of #1605 found the Schedule
mechanism unsettled through three rounds: skipped occurrences, the outage boundary, a stranded
card's recovery, and whole-second intervals. #1638 settled it, as `D43`, which outlives phase 1. The
switch-over is phase 1's, so it stays here. It needs no step of its own because the event record
holds every firing on both engines (`D43` rule 3), so the first Temporal start reads the history v0
wrote. A configuration whose trigger `D43` rule 5 refuses starts nothing until the consumer fixes
it, and a changed schedule is newly declared, as `R-SCHED-37` has it. The switch-over stops `run`,
so the occurrences it spans are missed, and the trigger's catch-up policy decides them.

What would reverse rule 6's switch-over: an event record the Temporal engine cannot read as v0
wrote it, such as a change of the record's format that drops v0's armings or firings. Each trigger
would then be newly declared at the first Temporal start, firing nothing for an occurrence before
it, and the consumer would be told so in "Upgrading Rigger".

Rule 7 is why `R-SCHED-39` is proposed for withdrawal. A start that cannot read v0's record still
pulled cards, because a claim needed only the board. On Temporal a claim needs the Service, so its
successor holds pulls and merges until the Service is reached again. For the same reason
`R-SCHED-29`, `R-SCHED-57`, `R-SCHED-62` and `R-SCHED-64` are proposed for withdrawal, because an
outage would break their bounds. The pull request proposing this decision pins their successors. A
fallback to v0's claim path would keep two engines in one, which rule 2 does not want.

Rule 8 supersedes `D10`, whose first rule forbade continuing a part-done card. A claim's workflow
does continue across a restart of `run`. It carries only the card's number and a redo's cause into
its next `decide`, which reads the board. A merge claim carries the pull request and head it was
claimed for into the merge activity, which reads the board the same way. That is redo by `D1`'s
reasoning: nothing proves what a dead worker did. The deferred row keeps `D10`'s deferral and its
trigger.

Rule 9 keeps the Service up while `run` comes and goes. `run` drains and exits under `D28` rule 2,
and a Service that ended with it would take each Schedule's wake-ups with it. A Service is no card's
work, so `KeepAlive` costs no forge calls, which is `D28`'s reason against it for `run`. That it
suits the Service is a judgment: no spike measured `start-dev` under launchd, and #1898 proves it
after a logout and login. The owner ruled the job for a local Service only, at 1453#7464000783 item
8. Locality is read from the address alone because the address is the one fact the config states
about where the Service runs. The job listens on `127.0.0.1` alone, and Rigger treats only an
address naming `127.0.0.1` as that job's. `localhost` may resolve to `127.0.0.1` and reach the same
listener, or to `::1`, which the job does not serve, so Rigger does not treat it as the supervised
Service. Any host off this Mac is outside what a job on this Mac can supervise. Two things reverse
rule 9. One is a Service on this Mac reached by another address, such as `::1` or a container's,
which would need the job to serve it or a key saying so. The other is a Service that `KeepAlive`
restarts often enough that `doctor` or the event record shows its outages.

This decision expires with phase 1. `D40` holds the choices that outlive it.
