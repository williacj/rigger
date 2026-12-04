ABOUTME: Rigger's decision register: every D# id ever allocated, the live decisions in full, and
the rules for allocating, ratifying and retiring them.

# Decision register

**Every entry below binds**, so a reader never has to check a status before trusting one. A
decision proposed and not yet ratified lives in its pull request, never here.
`docs/spec/requirements.md` rules the same for a requirement, and its preamble carries the
reasoning.

The owner ratifies a proposed decision by writing a sound owner marker on its pull request, and
the entry binds from that pull request's merge (`D37` rule 4). A proposal is therefore written as
it will read once ratified, and the pull request body is what says it is a proposal.

Rigger allocates its own `D#` numbers here. One id names one decision. An id is never reused, and
a duplicate id reds the build.

A decision that defers work carries a **Deferred, and what returns it** table. Each row names one
deferred thing and the evidence that returns it, and each row has a rule behind it: the table
records consequences, never decisions of its own. A trigger names a signal `report` can show, or
an event the owner will see. A deferral no evidence can return is a refusal, and is written as one.

A decision records what was chosen, why, and what would reverse it. What must be true as a result
is a requirement, and `docs/spec/requirements.md` holds those.

A decision holds one lifespan. A permanent principle and a boundary that expires never share an
entry, because retiring the entry would discard both.

A ratified decision may be amended when the change adds within its stated scope, and the amendment
records in the entry's status the pull request that made it. A change to what a ratified rule
means is never an amendment: a later decision supersedes it, so the original stays readable.

An entry's status opens with `Ratified`, or with `Superseded by D#` once a later decision replaces
it. Those two openings are the only ones it takes, and an amendment adds `Amended in #NNN` after
`Ratified` rather than a third. A later amendment adds its pull request after the earlier ones, each
joined to the one before by `and`, in the order the pull requests merged. A superseded entry's
status reads `Superseded by D#.` alone, and drops any amendment it recorded. Its row in the table
below reads `Superseded by D#`, with no period. A superseded decision's body
moves to `docs/spec/decisions-retired.md`, and its row stays in the table below so its id is never
reused.

| id | decision | status |
|---|---|---|
| D1 | Redo over resume | Ratified |
| D2 | Every card carries its acceptance | Ratified |
| D3 | Escalation is bounded by configuration | Ratified |
| D4 | v0 defers the roles it can do without | Superseded by D18 |
| D5 | v0 detects a conflict when Git does | Ratified |
| D6 | Judges review independently | Ratified |
| D7 | The engine is promoted on a boundary, not per merge | Ratified. Amended in #498 and #666 and #756 and #1534. |
| D8 | A fact the code owns is generated, never typed | Ratified |
| D9 | A judge is handed its evidence | Ratified |
| D10 | v0 builds no resume | Ratified |
| D11 | v0 runs one engine against one repository | Ratified |
| D12 | A provisioning step says whether the work needs it | Ratified |
| D13 | macOS is v0's only host | Ratified |
| D14 | Critical is what a maker revision cannot resolve | Ratified |
| D15 | A diagram is admitted where prose cannot carry the shape | Ratified |
| D16 | Code asks the tool that owns the fact, and says where it can disagree | Ratified. Amended in #282. |
| D17 | A requirement older than this decision is a counted gap | Ratified. Amended in #1042. |
| D18 | v0 staffs an architect, and the PM decomposes | Ratified |
| D19 | Until M5, a maker merges its own card | Superseded by D22 |
| D20 | A card's author survives its writing session | Ratified |
| D21 | Until M5, the owner's merge is the owner's ratification | Superseded by D25 |
| D22 | Binding edits need the owner's merge before M5 | Superseded by D25 |
| D23 | The forge refuses a push to the main line | Ratified |
| D24 | A judge's provider is configured and enforced | Ratified |
| D25 | The owner ratifies by marker, and the gate admits the merge | Superseded by D35 |
| D26 | An escalation goes where the consumer sends it | Ratified |
| D27 | An escalated card carries a label only the owner removes | Ratified. Amended in #868. |
| D28 | A per-user LaunchAgent re-launches the engine on an interval | Ratified. Amended in #1043. |
| D29 | Rigger's suite runs in two tiers, and the hooks run one | Ratified. Amended in #1140. |
| D30 | Until the conversion closes, two lists exempt files from D29's bounds | Ratified. Amended in #1140. |
| D31 | macOS CI runs on hosted runners unless the owner selects the Mac mini | Ratified |
| D34 | A release tags the commit its milestone's exit run tested | Ratified |
| D35 | The owner's marker guards the binding documents and its own enforcer | Superseded by D37 |
| D36 | After v0, a published release promotes the engine | Ratified |
| D37 | The owner's marker guards the binding documents and its enforcer, which no maker changes | Ratified |
| D38 | A repository chooses whether its config is read live or at a pinned commit | Ratified |
| D39 | On Linux and WSL2, an experimental systemd user unit restarts the engine | Ratified |

## D1 — Redo over resume

**Status:** Ratified.

### Rule

1. Rigger recovers by redo. `ARCHITECTURE.md`'s failure model states the mechanism, and this
   decision states the choice.
2. A redo is distinguishable afterwards from a first attempt, so the cost of choosing redo is
   visible rather than assumed. `R-STATE-3` holds it.

### Notes

Redo is cheaper to build than resume, and far cheaper to reason about. A resumed dispatch must
prove what the dead engine had already done. A redone card asks the board, which never died.

## D2 — Every card carries its acceptance

**Status:** Ratified.

### Rule

1. Every card states what done means before work starts, and the loop is judged against that
   statement rather than against a maker's reading of the card. `R-CARD`, `R-LOOP` and `R-GATE`
   hold what follows.
2. The acceptance lives in the issue body as plain bullets, not in a board field and never as a
   task list. The body travels with the issue, `gh issue view` shows it, and an edit to it is in
   the issue's history, which is what makes a revision observable. A ticked box would put a
   disposition on the card, and a disposition belongs in the marker.

### Notes

Without a stated bar, finished means whatever the maker decides it means. A card can close while
the work it named is undone, and no layer sees the difference: the column reads `Done` either way.

The bar is set before any work starts, so the card's author fixes it rather than the maker who
wants to close it.

No check proves an acceptance adequate. The form check is a floor, and a judge catches a bar that
proved too low only after the work is done. What the mechanism buys is visibility: a weak bar is
recorded and sent back instead of passing green. A green marker is never a warranty that the card
asked for the right things.

The rule adds no state. The acceptance lives on the card and the dispositions live in the marker,
so a restart still reads everything it needs from the board (D1).

## D3 — Escalation is bounded by configuration

**Status:** Ratified.

### Rule

1. A decision never adds a path to the owner. It names a category the escalation set already
   carries, and `R-ESCALATE` holds what that set is.
2. What disagreement costs before it reaches the owner is the consumer's to set. `R-LOOP` holds
   the rounds and the routing.

### Notes

Escalation is the failure path, never the default. A consumer can count the ways it will be
interrupted, and an author cannot add one. Without rule 1 each new decision may quietly widen what
interrupts the owner, and nothing would notice.

Rule 2 puts the cost of disagreement in the consumer's hands. A kind of work whose judgements are
cheap can afford more rounds than one whose maker runs for an hour.

Three is the default because three worked in practice. It comes from running the loop, not from
analysis, and the number is the consumer's to change on its own evidence.

## D5 — v0 detects a conflict when Git does

**Status:** Ratified.

### Rule

1. A card declares no conflict domains, and carries no receipt naming its authority base or the
   surfaces it expects to change. Its acceptance says what must be true, and nothing more.
2. Two cards that change the same thing collide at merge, where Git reports it rather than
   machinery preventing it. `R-CONFLICT` holds what follows.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Conflict domains, and the per-card receipt that declares them | `report` shows merge collisions costing more rework than declaring domains up front would cost to maintain. |

### Notes

This decision expires, on the evidence its deferral names.

Declaring the surfaces a card will touch lets the scheduler refuse to run two cards that must
collide. It is not free. It needs a vocabulary of domains, a receipt on every card, and a
decomposition step that fills the receipt in correctly.

v0 runs one engine (D11) at the default concurrency. Git already detects the collision, later than
the machinery that would prevent it and at a fraction of the cost. Detecting late costs rework on
one card, and `report` is where that cost becomes visible.

## D6 — Judges review independently

**Status:** Ratified.

### Rule

1. A judge reaches its verdict without seeing another judge's. `R-LOOP` and `R-EVIDENCE` hold
   what that requires.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Showing a later judge the findings an earlier judge filed | `report` shows judges filing near-duplicate findings often enough that the repeated work costs more than independence is worth. Returning it amends `R-EVIDENCE-4`, so it returns as a decision that says so. |

### Notes

Sharing findings is cheaper. A second judge that has read the first one's list stops looking once
the list is confirmed, and a panel that agrees for that reason has not judged twice.

The trigger is one-directional on purpose. Duplicate findings can be counted. Anchoring cannot be
measured until it has already been allowed, so the evidence only ever argues one way.

## D7 — The engine is promoted on a boundary, not per merge

**Status:** Ratified. Amended in #498 and #666 and #756 and #1534.

### Rule

1. The installed engine that builds Rigger is upgraded on a declared boundary, to the commit that
   closed it — never per merge and never on a whim. In v0 that boundary is a milestone close.
   After v0 it is a published release, and the commit that closed it is the release's tagged
   commit (`D36` rules 1 and 2).
2. `rigger doctor` passes against this repository's config before the upgraded engine resumes.
3. `AGENTS.md` holds the rule for a card that changes the live gate, the live config, or the CLI
   entry point the running engine reads.
4. A milestone's exit run uses the candidate engine: the engine installed from a tarball that
   `npm pack` produces at the commit under test. The installation rule in `docs/v0-build-plan.md`
   still holds for that run, in three parts:
   - the run installs the tarball outside every checkout;
   - the run's target is a separate clone of the commit under test;
   - the run's worktree root lies outside both that clone and the installed package.

   Where a milestone's exit list runs against a fixture, the run's target is a separate fresh
   clone of the fixture repository the exit test names, in place of the second part. The first
   and third parts still hold for that run.

   The candidate engine serves the exit run alone. The installed engine that builds Rigger is
   still upgraded under rule 1, to the commit that closed the milestone. The commit under test is
   the commit rule 1 promotes, so the engine promoted at the boundary is the one the exit run
   tested. A commit that leaves the packed tarball's contents unchanged does not move the closing
   commit, so a milestone's exit-run evidence can merge after the run. Those contents leave out the
   commit named in the record that `scripts/record-commit.mjs` writes, but not the record itself. A
   tarball that carries the record and one that carries none still differ.

### Notes

The installed engine is always a release behind the checkout it works on, and that gap has to be
closed on a schedule rather than on a whim. Per merge is churn: every card would reinstall the
engine that dispatched it. Never is drift, and the gap grows until an upgrade is its own migration.

A milestone is v0's unit because its exit test is the evidence that the new engine works. What
serves after v0 was not knowable when this decision was made. It is a smaller question than the one
this decision settles: the choice is that a boundary exists at all, and that choice does not expire
with any particular boundary.

The after-v0 boundary answers the owner's ruling of 2026-11-29 on #1532, item 4. A release tags
the commit a milestone's exit run tested (`D34` rule 1), so the boundary keeps the evidence a
milestone close gave. `D36` holds its reasons, and what would reverse it.

Rule 4 follows from that evidence. The engine a release behind is the one rule 1 leaves
installed, and an exit run by it would test the old engine rather than the new one. The milestone
would then close with no evidence that its own engine works. The candidate engine serves one run
and dispatches nothing afterwards, so rule 1's boundary stays where it was.

Two observations would reverse rule 4. First, an exit run by the candidate engine changes a file
in another checkout, or in the installed engine that builds Rigger. Second, an exit run passes on
the candidate engine, and the engine rule 1 then promotes from that same commit fails `rigger
doctor` or its first dispatch. The first shows the installation rule cannot hold for a candidate.
The second shows a candidate's exit run is not evidence for the engine promoted from the commit
it tested.

The fixture target serves the installation rule in `docs/v0-build-plan.md` rather than relaxing
it. A separate fresh clone of a fixture shares no file with this checkout or with the installed
package, as the second part's clone shares none. The candidate engine then runs against the
fixture rather than against this repository. The amendment answers the exit list in
`docs/v0-build-plan.md`, M5, and the owner's ruling P9 on #642.

One observation would reverse the fixture target: an exit run against a fixture clone changes a
file or a ref in this repository. That shows a fixture clone does not keep the run apart from the
repository the engine builds.

The recorded commit is left out because the prepack script, `scripts/record-commit.mjs`, writes a
record into the package naming the commit it packs from. The tarballs packed at any two commits
therefore differ, in that record at least. Counted, the record would leave no commit after the run
that keeps the closing commit, and the exit-run evidence could never merge after the run.

Leaving it out moves nothing the exit run tested. The record exists so that `init` pins the gate
workflow it forks to the commit the record names. Rule 1 promotes the engine packed at the closing
commit, which stays the commit under test. That engine's record names the commit the exit run
tested, so its `init` pins what the exit run's `init` pinned. The amendment answers N17 on #664,
and the owner's ruling P53 on #642.

One observation would reverse leaving the recorded commit out: the record gains a use beyond the
pin `init` writes. Two tarballs differing only in the commit the record names would then differ in
what the engine does beyond that pin, so that commit would count among the contents again.

## D8 — A fact the code owns is generated, never typed

**Status:** Ratified.

### Rule

1. `docs/derived/` holds generated documents, written by a tool. Every other document is written
   by an author, wherever it lives.
2. A hand edit under `docs/derived/` is a lint failure, not an argument.
3. A fact is generated when the code owns it and an author would otherwise retype it. The role
   roster and the escalation set qualify, because the config states both.
4. `docs/derived/` exists only while it holds a generated document, so it is created by the first
   one and never stands empty.

### Notes

Asking "is this hand-written or produced?" of a document is a judgment call. Asking it of a
directory is not, which is why the split is a path rather than a convention.

Rule 3 is a test, not a list. A list would be wrong today: the layer table looks derivable and is
not, because its `Decides` and `Never decides` columns are judgment that no code emits.

Rule 4 is the cost control. An empty directory teaches nothing, and a directory that outlives its
last generated document is a place for hand-written files to accumulate.

Where a fact rule 3 covers is still typed by hand, it is a copy the first generator replaces, and
rule 3 is what makes replacing it a fix rather than a change.

## D9 — A judge is handed its evidence

**Status:** Ratified.

### Rule

1. A judge is given the evidence it needs rather than gathering it. `R-EVIDENCE` holds what it
   is given and what it may not be.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| The packet's contents as consumer configuration | The loop escalates cards as ambiguous because a judge could not rule on what it was given, often enough that the owner sees the pattern. |

### Notes

The packet exists for efficiency. Every judge on a card needs the same diff against the same base,
and deriving it once costs less than deriving it in each dispatch.

Handing a judge its evidence is a saving, never a cage. A judge that suspects an unchanged file
matters must be able to read it, and evidence that forbade looking further would make judges worse
at the job it exists to speed up. `R-EVIDENCE-2` holds that.

Recording what each judge was given is cheap, and it answers a question that is otherwise
unanswerable later: what did this judge see. A verdict binds to a commit, which fixes the work but
not the view of it. `R-EVIDENCE-5` holds that.

## D10 — v0 builds no resume

**Status:** Ratified.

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

## D11 — v0 runs one engine against one repository

**Status:** Ratified.

### Rule

1. One engine runs against one repository, which is how v0 keeps one actor on a card at a time
   (`R-WORK-2`) and forecloses the question entirely (`R-WORK-4`). It builds no lease, no fencing token, and no
   multi-host coordination.
2. This defers the work rather than refusing it, and it returns as a new decision.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Multi-host coordination, and the leases and fencing tokens it needs | A consumer must run two engines against one repository. Every claim and lock in L3 changes with it, and the leases and fencing tokens that replace one engine keep `R-WORK-2` by a different mechanism. |

### Notes

Leases and fencing tokens exist to make two engines safe against one repository. One engine needs
neither, and a lease without fencing gives the appearance of exclusion without the guarantee.

This decision expires, and it expires on its own evidence. Demand for a second host is not evidence
that redo failed, and the two deferrals do not return together. What it protects does not expire: a second
engine keeps one actor on a card by a lease rather than by being the only engine.

## D12 — A provisioning step says whether the work needs it

**Status:** Ratified.

### Rule

1. Provisioning covers two different things, and a step declares which it is. `R-PROV` holds what
   follows for each.

### Notes

A warmup and a setup are not the same event. Priming a build cache can fail and cost nothing. A
dependency install failing means the maker is dispatched into a worktree that cannot run the work,
so it fails at its first command, spends the kind's rounds, and escalates with a reason that never
mentions the install. That is the most expensive route to discovering a failed step, and it
reaches the owner carrying a wrong diagnosis.

Calling all provisioning best-effort models only the warmup. Rigger's own config has one of each:
`npm ci` is required, and `vhs` is not.

The default is optional, so a step that declares nothing is a warmup, which is the commoner case
and the safer one to get by silence.

## D13 — macOS is v0's only host

**Status:** Ratified.

### Rule

1. v0 runs the engine on macOS, and writes no Windows-specific code before the WSL2 spike
   reports. WSL2 is the route it tries first.
2. What Rigger builds is unconstrained by this. A consumer on macOS can build software that runs
   anywhere.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| A native Windows host, with its own containment backend | The WSL2 spike reports that Engineer workloads do not run under WSL2, or a consumer needs a host Rigger cannot reach through WSL2. |

### Notes

One host keeps the containment mechanics to one process model. Process groups, survivor kills and
worktree paths each behave differently on Windows, and every one of them sits in the core, where a
bug costs a stray process or a lost result.

WSL2 is the cheaper route because it reuses the macOS model rather than adding a second one. The
spike exists because that reuse is an assumption, not a finding.

## D14 — Critical is what a maker revision cannot resolve

**Status:** Ratified.

### Rule

1. A judge returns critical only where no maker revision could resolve the fault without an owner
   decision. Every other fault that blocks the merge is needs revision. `R-VERDICT-6` holds it.
2. The test is the loop behaviour the verdict triggers, never the subject matter of the fault. No
   class of defect is critical by its kind.

### Notes

The two verdicts that block a merge differ only in what the loop then does. Needs revision spends a
round. Critical spends none: the loop escalates the card at once, under `R-ESCALATE-6`. A judge
choosing between them is choosing that behaviour, so the rule asks about the behaviour rather than
about the defect.

A subject-matter rule reads well and routes badly. Security is the tempting example: a judge met
real holes in a permission surface, ruled needs revision, and two maker rounds closed them. Under a
rule making security critical by its kind, that fault would have reached the owner on the first
round, carrying a question the loop was already answering.

This decision names no category beyond the three `R-ESCALATE-3` fixes. It says which fault reaches
an existing category, and opens no further route to the owner.

Two signals would reverse it, and `report` shows both. One: the loop escalates cards as critical,
and a maker revision then closes them without an owner decision, so the rule sends too much. Two:
rounds exhaust and the loop escalates as ambiguous over a fault the owner had to decide anyway, so
the rule sends too little.
## D15 — A diagram is admitted where prose cannot carry the shape

**Status:** Ratified.

### Rule

1. An author draws a diagram for a subject only when both tests hold. The subject is a set of
   things and the relations between them. No single passage states those relations, so a reader
   assembles the shape from two or more passages or not at all.
2. An author adds a diagram beside the prose and the rows it depicts, never in place of them.
3. A diagram under `docs/spec/` owns nothing. It depicts only what the rows already state, it
   cites the id of every row it depicts, and it loses to the row where the two disagree.
4. A diagram in `ARCHITECTURE.md` owns the structure it depicts, as that document's prose does.
   It may therefore depict a relation no sentence there states, and it owes no citation — both
   denied to a diagram under `docs/spec/`. A diagram there and a sentence there that disagree
   are a fault in the document, and the owner resolves it.
5. An author draws in Mermaid, in a fenced `mermaid` block, and this decision admits no other
   form.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| A diagram form other than Mermaid | A consumer's forge does not render a fenced `mermaid` block, so a reader there sees source where the binding documents show a diagram. |
| A check that a diagram under `docs/spec/` cites an id for everything it depicts | A judge files a finding for a citation that is missing or does not resolve, where the document-checking extension point could have caught it. |

### Notes

The binding documents drew nothing until now, and prose is still the default. A diagram earns its
place only on rule 1's tests, because every diagram is a second statement of something the
document already holds, and the second statement is what goes stale.

One decision covers two venues because a single rule would be wrong for one of them. Under
`docs/spec/` the rows own the facts, so a diagram there refers to them and owns nothing. In
`ARCHITECTURE.md` the document owns the structure, so a diagram there owns what it depicts. That
is the "own it, refer to it" split in `AGENTS.md`, under "Documents own their facts", applied
to a diagram.

Mermaid is text. It diffs, a judge reads its source rather than an image, and the forge renders
it, so the diagram reviews like the rest of the binding documents. An image file would review as a
blob.

Whether the resolver checks a diagram's citations is declared at the document-checking extension
point, and this decision does not declare it. The table above records the question rather than
answering it.

What would reverse this is drift the reader sees: `report` showing judges filing findings against
diagrams that disagree with what they depict, or the owner reading a diagram the document has
outgrown. On that evidence a later decision withdraws the admission, and the prose stands alone.

## D16 — Code asks the tool that owns the fact, and says where it can disagree

**Status:** Ratified. Amended in #282.

### Rule

1. A tool or command outside Rigger is an authority for a fact it owns, and this entry binds that
   class alone. An authority decides the fact it owns, and Rigger's code never decides it instead.
   `npm test` runs `node --test`, so what counts as a test is that command's answer rather than a
   list of spellings a script thought of.
2. Code carrying a copy of an authority's answer — a pattern, a threshold, a list — ties that copy
   to the authority with a test that asks it. The copy is never what decides.
3. Code depending on an authority records where the authority's answer can differ from its own,
   beside the code that depends on it. The record is measured, never estimated, because a bound
   nobody measured is a guess carrying a number.

### Notes

The gap: `D8` covers code to document, `AGENTS.md`'s "Documents own their facts" covers document
to document, and neither reaches code that restates what a tool answers.

An authority is a tool or command, and this entry reaches no other kind.
`scripts/package-budget.mjs` and `scripts/instruction-budget.mjs` each read a budget number
out of `ARCHITECTURE.md`. That read depends on a document that owns a fact rather than on a
tool that answers for one, so no rule here reaches that dependency. What the same files take
from a tool is bound as any other code is.

Rule 3 is the half an author drops first, and dropping it leaves rule 1 reading as licence to
depend on anything: an authority's behaviour arrives with its undefined edges attached.
`docs/journal/` records what produced this entry.

Two signals would reverse it, and `report` shows both. One: cards come back because a test that
asks a tool could not run it, or because the tool answered differently between runs, more often
than a restated fact was ever found wrong. Two: a tool changes its answer under code tied to it,
on an upgrade a restated fact would have survived.

## D17 — A requirement older than this decision is a counted gap

**Status:** Ratified. Amended in #1042.

### Rule

1. `AGENTS.md`, under "When you write a decision or a requirement", obliges whoever adds a
   requirement to claim it with a test. This decision neither widens nor narrows that
   obligation, and adds no check of its own.
2. A **counted gap** is a requirement `docs/spec/requirements.md` held when this decision bound,
   and that no test has claimed since. `docs/derived/test-matrix.md` marks it, the count its
   generator prints includes it, and the build does not red.
3. The set of counted gaps never gains a member. A requirement leaves the set when a test claims
   it, or when the owner withdraws it, and it never returns.
4. Editing a row's `checked by` moves no requirement into the set or out of it.
   `docs/spec/requirements.md`'s preamble states that the column records what *would* catch a
   violation, never what a test has done.
5. A requirement the owner withdraws leaves the set with its row. Only the owner withdraws a
   requirement (`docs/spec/requirements.md`, preamble), so the set loses a member that way only
   where the owner has decided Rigger need not do the thing.
6. Three things shrink the set, and they run at once:
   1. The card that makes a requirement true claims it with a test in the same work. That
      obligation is an acceptance item: the card's author writes it before the work starts
      (`R-CARD-1`), the maker finishes against it (`R-LOOP-1`), and every judge rules on it
      (`R-LOOP-5`).
   2. A milestone closes only when a test claims every requirement its exit list cites.
   3. v0 ships with no counted gap left, except a requirement that the exit list of a milestone
      after M8 cites, which closes at that milestone. `docs/v0-build-plan.md`'s M8 holds that.
7. A judge enforces the rules above. No tool holds the set, and the notes record what the
   generator answers instead.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| A test claiming each requirement `docs/spec/requirements.md` held when this decision bound | The card that makes that requirement true runs and claims it. The requirement returns by the earliest of these closes that applies to it: |
| | — the close of any milestone, M8 or earlier, whose exit list cites it; |
| | — for a requirement that the exit list of a milestone after M8 cites, that milestone's close; |
| | — for any other requirement still open, M8's close. |

### Notes

The claim that a requirement no test claims reds the build was written of every requirement in
four places: `docs/v0-build-plan.md` twice, `docs/spec/requirements.md`'s preamble, and
`.claude/skills/tdd/SKILL.md`, which cited `AGENTS.md` for it. `AGENTS.md` states it of a
requirement being added, and that narrower rule is the only one an author could satisfy.

Redding on every unclaimed row is the first failure. `npm run matrix:check` reported 99 of 99
requirements with no test when this entry was drafted. A check redding on each would therefore
have redded the build on the commit that landed it, and forced tests written to move a number.
The generator owns the live figure (`D8`), and 99 is the measurement this reasoning rests on
rather than a number the register keeps current.

Counting every unclaimed row and redding on none is the other failure. It makes the gap visible
and leaves nothing acting on it, and a number nobody is obliged to move does not move. Rule 6 is
the answer: the set carries a closing schedule, and its three parts bite at three distances.

Dating the set is what makes both halves true at once. A requirement added from here is added by
someone who can write its test, because the behaviour is being built in the same work. A
requirement the register already held waits on code that does not exist, and no test could claim
it honestly. The date is the only line that separates those two.

**What the generator answers, and where that differs from the set.** `D16` rule 3 asks for the
difference to be measured rather than estimated. Running the generator over a scratch copy of the
register measured four things.

1. The printed count is every live requirement no declaration claims, and it holds no date. It
   therefore counts a requirement added after this entry alongside a counted gap. Adding one
   unclaimed row moved the count from 99 of 99 to 100 of 100 while the set gained no member.
2. Retiring an unclaimed requirement moved the count from 99 of 99 to 98 of 98 and dropped the
   row from the matrix. Both numbers fell by one, and no test was written.
3. Editing a row's `checked by` left the count untouched in both directions. It did move how the
   matrix marks the row: under `the test suite` the mark reads **gap**, and under `nothing yet`
   it reads `nothing yet`. So the column moves the mark, while rule 4 holds the membership.
4. Nothing records which requirements the set held. Deleting the test that claimed one redded
   only the staleness check, and regenerating the matrix cleared that red and returned the row
   to **gap**. Rule 3 is what forbids the return, and rule 7 names who holds it.

Rule 4 closes the route that would otherwise open. `checked by` is prospective, and an author
edits it freely, so a set defined by that column could be emptied by editing cells. Membership is
by id, and the column says nothing about it.

Rule 5 closes the other one. A withdrawal moves the number with no test written, and that is
honest: a requirement that binds nothing has nothing left to prove. Only the owner withdraws one,
so the set cannot be shrunk that way by the maker whose card it would flatter.

This decision names no escalation category and opens no route to the owner (`D3` rule 1). Rule 5
cites a withdrawal the owner already performs, and rule 6 cites a judge already ruling on an
acceptance item.

Two signals would reverse it. One: the count does not fall across a milestone's close, so rule 6's
schedule is not what closes the set, and the owner is reading a number nothing acts on. Two: the
count falls while the suite proves no more than before, because cards close with tests written to
claim a row rather than to prove a behaviour. CI's printed count shows the first, and `report`
shows the second as work that came back (`R-RECORD-3`).

This decision holds one lifespan. It begins with the set and ends when the set is empty. The
obligation `AGENTS.md` carries for a requirement being added outlives it.

## D18 — v0 staffs an architect, and the PM decomposes

**Status:** Ratified.

### Rule

1. v0 has an architect. The architect owns Rigger's structure: it proposes every delta to
   `ARCHITECTURE.md`, and the owner ratifies that delta.
2. The architect decides where a change lives — which layer, which boundary between two layers,
   and which extension point a need lands in. It decides that across cards, where no single card
   shows the boundary.
3. The architect never decides what must be true of Rigger, what Rigger promises, or what good
   means for a kind of work. The PM proposes the first, `README.md` holds the second, and
   `ARCHITECTURE.md` gives the third to the owner.
4. The PM decomposes larger work into cards, so `R-CARD-41`'s decomposing role is the PM.
5. The architect rules before the cards are cut. A consumer names the architect a judge on the
   kind of work that proposes requirements, so a decomposition follows a ratified structure.
6. v0 gives a maker and its judges no adjudicator. `R-LOOP-9` and `R-LOOP-10` hold what follows:
   disagreement is bounded by rounds rather than settled by a third role.
7. No role owns the requirements: the PM proposes them and the owner ratifies them.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| An adjudicator role, and the triage lane that routes to it | `report` shows escalation volume the owner cannot absorb, or shows rounds exhausting on disagreements a third role could settle. Adding the lane's column to a board already in use is the first test that board columns can change. |
| A role that owns the requirements, distinct from the PM who proposes them | A judge returns the same card twice for an acceptance that contradicts a requirement, or the owner rejects a proposed requirement that the register already answered. |

### Notes

`D4` deferred the architect on a trigger that fires after the pain: a decomposition escalating as
`ambiguous`, or reviews finding boundary violations the lenses missed. The owner's intake puts the
architect's verdict before every decomposition, which is a different rule rather than that trigger
firing. So the deferral is replaced rather than waited out, and this decision supersedes `D4`
whole. Rules 6 and 7 are `D4` rules 1 and 2 carried forward unchanged, because superseding an
entry retires everything in it.

A role is still never free, and what buys this one is the order. A boundary question caught before
the cards are cut costs one verdict. The same question caught afterwards costs every card built on
the wrong boundary, and the rework is invisible until a reviewer finds it.

What reverses this is the mirror of that claim. `report` shows the architect's verdicts on
proposed requirements, and where those verdicts leave no item unmet across a milestone the gate is
buying nothing. A later decision removes it on that evidence.

The PM decomposes because the PM already files cards and already writes their acceptance. A new
intake role would split one job across two prompts, and the architect is the only role this
decision adds.

Rules 2 and 3 are written as what the architect decides and never decides, so the lane reads
against `ARCHITECTURE.md`'s layer table rather than beside it. Rule 3 is the load-bearing half: L4
is the owner's, so what good means for a kind of work stays the owner's however much structure the
architect holds.

## D20 — A card's author survives its writing session

**Status:** Ratified.

### Rule

1. Authorship belongs to the owner or role that wrote a card's initial acceptance, not to one
   dispatch or session. For a decomposed card, the decomposing role is the author.
2. Filing a card written by another role does not transfer authorship to the filer. A later
   session acting as the author may revise the acceptance, subject to `R-CARD-5`.
3. The identity recorded for each acceptance change distinguishes the authoring owner or role
   from the session that made the change. `R-CARD-6` holds the record obligation.

### Notes

`R-CARD-41` names the decomposing role, and `R-CARD-5` reserves revisions to the card's author.
A session ends, but the role can be dispatched again. Keeping authorship with that role lets
`R-LOOP-6` return an insufficient acceptance to someone who can revise it. It also means a
different session can file the card without taking over its acceptance.

The event record must let a reader distinguish a role's continuing authority from the particular
session that acted. The actor on an acceptance change still matters: two sessions of one role
must not become one indistinguishable writer. This choice uses the identities `R-CARD-41` and
`R-CARD-6` already require; it adds no requirement.

The cost is that a filer cannot fix an acceptance merely because it filed the card. It must
return the card to the authoring role, even when that means another dispatch.

Two observations would reverse this choice. First, `report` shows cards repeatedly waiting for
an authoring role that can no longer be dispatched. Second, the event record cannot identify
the authoring role independently of the filing session without adding state beyond the card and
its history. Either would require a later decision on reassignment or a different authorship
rule.

## D23 — The forge refuses a push to the main line

**Status:** Ratified.

### Rule

1. In this repository a GitHub ruleset refuses every update to `main` except merging a pull
   request whose required checks passed, and it names no bypass actor.
2. The push hooks are an early check, not the boundary, because a session can run code it wrote.
3. The ruleset can't tell the owner's merge from a session's, since both use the owner's token
   (`R-SAFE-1`). It also does not stop a token that can rewrite the repository's settings.

**Reversed by:** a session credential separate from the owner's, or M5's gate running where a
session's code cannot reach it.

### Notes

The forge holds the rule because a session can run code it wrote and thereby pass a client hook
without satisfying its intent. A rule enforced on the forge reaches Git and API updates alike.
Card #638 records the guarded probe of those routes and of a pull request merge.

The rule binds this repository's sessions, not a Rigger deployment. It adds no product
requirement. The distinction between the owner and a session still depends on the sessions
honouring their roles until a boundary outside their credentials can enforce it.

## D24 — A judge's provider is configured and enforced

**Status:** Ratified.

### Rule

1. A kind names its judges by role. A role's `provider`, or one a card label selects, is the
   provider it runs on. Each judge entry may carry its own provider rule: a fixed provider, or
   a map from the maker's provider. A plain role name keeps today's meaning, that role on its
   role's provider, and the owner is written only that way.
2. Each agent judge's marker names its provider, and the gate refuses one that is absent or is
   not the one required. This binds every consumer, whether or not it declares a provider rule.
   The owner's marker names none.
3. One provider is required of each judge, never a set, so the dispatch and the gate check the
   same value.
4. A card label is the record of the maker's provider. It carries the residual a card's kind
   already carries.
5. The governing marker is still the latest of a role's markers. A marker on the wrong provider
   displaces an earlier one on the right provider.
6. The engine does not alternate makers between providers. A coordinator that wants alternation
   records each choice as a card label.

**Reversed by:**

- **Rule 1's per-judge rule:** a judge needing a provider rule that neither a fixed provider nor a
  map from the maker's provider can express.
- **Rule 1's plain role names:** a second meaning a plain name would have to carry, or a reader
  that a plain name leads to treat an agent judge as having no provider rule. Either makes one
  entry form the clearer config.
- **Rule 2:** a consumer's hand-written markers refused for a missing provider often enough that
  scoping the check to entries carrying a rule costs less.
- **Rule 3:** a judge that must be allowed either of two providers, such as a fallback while one
  CLI is down.
- **Rule 4:** a requirement that the gate prove which provider made the work.
- **Rule 5:** `report` or the coordinator's records showing wrong-provider markers displacing right
  ones often enough to cost re-dispatches.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| The engine alternating makers between providers (rule 6) | A requirement that the engine itself balance makers across providers |

### Notes

P17 named a Codex judge role on every kind, which refused every card a Codex maker made under
P35. P39, P40 and P41 replaced it: the provider is configured per judge, recorded in the marker,
and enforced by the gate. "Model" means the agent CLI. The model behind a tier stays the adapter's
fact.

Each judge's provider rule sits on its entry in the kind (rule 1). The kind is the one place
that knows both its maker and its judges, and P41 asked for one Codex and one Claude judge under
one kind. A label selecting a role's provider is the tier-label mechanism a second time. A plain
role name stays because it already means "that role on its own provider", and because the owner,
who has no provider, needs it. Requiring the object everywhere would change every consumer's
config for no new meaning.

Rule 2 binds every consumer for three reasons. It fails closed, because a marker naming no
provider is evidence missing. It keeps one rule, where scoping the check to entries that carry a
rule would add a second code path. And only a hand-written marker
can lack the field, because L2 composes it into every dispatched judge's instruction.

Rule 3 holds because dispatch must pick exactly one provider, and the gate checks what dispatch
picks. With one value the two cannot disagree.

A label records the maker's provider (rule 4) because labels are the one card fact the gate
already reads, for the kind. `ARCHITECTURE.md`'s "Failure model" sets what Rigger stores, and none
of it could hold the maker's provider instead.

The governing marker stays the latest (rule 5) so that one rule governs every field. Filtering by
provider before choosing would make `provider` the one field that changes which marker governs.

The engine does not alternate (rule 6) because alternating in dispatch order needs a memory
across cards, and that memory is not among what `ARCHITECTURE.md`'s "Failure model" lets Rigger
keep. Should that requirement come, a stateless rule, such as the parity of the card's number, would serve
without new state.

## D26 — An escalation goes where the consumer sends it

**Status:** Ratified.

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

## D27 — An escalated card carries a label only the owner removes

**Status:** Ratified. Amended in #868.

### Rule

1. L2 marks a card it escalates to the owner with a label Rigger fixes. L2 answers no action for a
   card carrying it, except one whose pull request the forge holds as merged, which `R-WORK-35`
   answers. No code of Rigger's removes the label.
2. The owner answers the escalation by removing the label.

**Reversed by:**

- **Rule 1:** a second forge adapter whose forge has no labels.
- **Rule 1's exception:** the owner wanting a merged escalated card held in Owner until the label
  goes, which would withdraw `R-WORK-35` under a new id.
- **Rule 2:** labels removed with no decision behind them often enough that the owner wants a
  different answer.

### Notes

The label costs no read, because board items already carry their labels. It covers every raiser:
a marker, a maker's note and a refusal all leave it. The board shows it to the owner. Removing it
is an act no code of Rigger's performs, so it cannot be mistaken for any move L2 makes.

Three alternatives were weighed. Deriving the state from markers misses a maker's escalation and a
refusal, which leave no marker. Reading back L2's own comment would make the owner's answer an edit
or deletion of Rigger's comment, which the board does not show. It would also need an
issue-comments read in `src/substrate/forge/read.mjs`, while the label needs none, because board
items already carry their labels. A new board column is the consumer's to configure, and `D18`'s
deferred table treats adding one to a board in use as untested. Of the three, the label is the only
one a person can see and change from the board.

L2 writes the label last, so a refused write never leaves it without its comment. The cost is that
a retried escalation may post its comment again, until L2 reads its own comment back.

The owner ruled rule 2 in U1 Q1 on #740, and rule 1's exception in U4.7 on #740.

## D28 — A per-user LaunchAgent re-launches the engine on an interval

**Status:** Ratified. Amended in #1043.

### Rule

1. On macOS, a per-user LaunchAgent supervises Rigger's unattended runs, not a LaunchDaemon. The
   job runs as the owner's own user, and starts after the owner logs in.
2. The job re-launches the unchanged `rigger run` with `StartInterval`, and `RunAtLoad` true, not
   with `KeepAlive`.

`ARCHITECTURE.md`'s "Triggers" holds the structure that carries both rules.

**Reversed by:**

- **Rule 1:** a need for the engine to run while the owner is not logged in, since a LaunchAgent
  never starts before login (Q-l); or the deferred row below returning.
- **Rule 2:** the report's reversal. A need for a deliberate exit 0 that stays down without a
  `bootout`, or for a crash restart sooner than the interval, favours `KeepAlive` with
  `SuccessfulExit` false (Q-c). So would a measured start while a run is in progress, or a measured
  firing queued during one. Q-a3 measured neither.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| A dedicated OS user, and a credential separate from the owner's, for the job. Under rule 1 the job runs as the owner's own user, with the owner's sign-ins. | `D37` rule 2 is reversed. |

### Notes

This decision cites spike #744's report as "the report", and names its cells, such as Q-a3. The
owner ruled the report enough in U50 on #740. Cells Q-n and Q-o are lost (U50), and this decision
rests on neither. S7, in the architect's review r1 on #740, placed the three choices. The owner
ruled the deferred row in U1 Q8 on #740, and that "across a reboot" means the owner's next login
in U1 Q5.

Rule 1 keeps the job on the owner's account, the account Rigger's sessions already act through
(`D37` rule 3). Under a LaunchAgent with `PATH` set, `gh`, `claude` and `codex` each reported the
owner signed in (Q-g to Q-i). A daemon runs outside the owner's login, so it would need a user and
sign-ins of its own, which the deferred row defers. That is a judgment: the spike ran no daemon,
because Q-p was out of its scope.

Rule 2 keeps `run`'s contract in `README.md`. With no clock trigger declared, `run` runs until
the board drains. Under `StartInterval`, launchd never starts the job while a run is in progress,
queues no firing, and starts it again one interval after it exits (Q-a3). `KeepAlive` restarts a
`run` that drained after every `ThrottleInterval`, which is 10 s by default (Q-b). Each such start
reads the board and its cards' pull requests again. That this costs too many forge calls is S7's
judgment: the spike measured no forge calls.

While a clock trigger is declared, `run` does not end at drain, as the owner ruled in M7-U2 item 1
on #1009. Rule 2's relaunch then covers only an exit while the job stays loaded: by a signal, or on
a failure that ends `run`. It promises no relaunch after a `bootout`, which unloads the job
(`README.md`, "To unload the label"). Neither rule changes. While `run` stays up and idle, it
polls the board, reading the board and its cards' pull requests again at each poll. That is the
cost the paragraph above cites against `KeepAlive`, on a timer the consumer declares. That the
idle poll's forge cost is acceptable is a judgment of the same kind as S7's, and M7-24 on #1009
measures it.
`ARCHITECTURE.md`'s "Triggers" holds the structure that carries the poll.

This decision adds no requirement row.

## D29 — Rigger's suite runs in two tiers, and the hooks run one

**Status:** Ratified. Amended in #1140.

### Rule

1. Rigger's own suite has two tiers. A test is in the host tier when the host list in `test/suite.sh` names its file. Every other test under `test/` is in the deterministic tier.
2. A maker places each test by the first of these that holds:
   1. A test that starts no process, or starts only `git` or `tar`, is deterministic.
   2. A test whose claim is what Rigger decides from an answer is deterministic. Except as `D30` allows, it takes that answer from the fake host or from an in-process stand-in. What Rigger decides includes what it kills, in what order, what it records, what it refuses and what a verb prints.
   3. Every other test is a host test. Its claim is about what the operating system or a real program did, such as a process that ended, a signal that arrived, or a tool's printed form.
3. Except as `D30` allows, a deterministic test keeps to these bounds.
   1. It starts no process but `git` or `tar`.
   2. It sends no signal to any process but its own.
   3. Its `git` and `tar` run with a `PATH` that holds only those two programs, so a hook, alias or helper that starts a program by name fails.
   4. Its `git` reads no global or system configuration.
   5. It arms no timer with a delay above zero, whether the test arms it or Rigger's code under it does. A timer is what `setTimeout`, `setInterval`, `node:timers`, `node:timers/promises` or `AbortSignal.timeout` arms, and a delay the call omits counts as zero. A timer `node:test` arms for a test's own `timeout` option is not one, and nor is a call that `node:test`'s timer mock answers (`mock.timers.enable()`).

   In the test file's own process, the deterministic runner fails a test, or a file while it loads, that breaks a bound by one of these routes. It names the test or file and what the route lists:

   - the first, through `node:child_process`: what it started;
   - the second, through a signal: what it signalled;
   - the fifth, through a timer: what it armed.

   It imposes the third and the fourth on every `git` and `tar` it admits.
4. Except as `D30` allows, Rigger's code under a deterministic test reads only the clock the test injects.
5. A host test starts at least one real process. Except as `D30` allows, the host runner fails a host test that starts none, naming it.
6. `npm test` runs the deterministic tier at `node --test`'s own concurrency, and the commit, merge and push hooks run `npm test`. It is the suite `AGENTS.md` means where a failing suite stops work. `npm run test:host` runs the host tier one file at a time, and no hook runs it.
7. CI uses staged verification on Node 26. `.github/workflows/ci.yml` owns its event, worker and command routing. The required `check (26)` verifies the current source and the tier results that routing requires. The owner keeps that context required under the `Main` ruleset; `D23` rule 1 governs its refusal.
8. A host-tier failure at the default branch's head is a card of its own, and no other card's maker owns it. The owner files it, or has it filed, at the highest priority the board declares (`R-SCHED-1`).
9. Wherever the fake host gives an answer for a state a host test can create, a host test ties that answer to the real operating system's, in its form and its value (`D16` rule 2). The fake's scripted faults and its timing are copies no test can tie. The fake host records beside each one where the real operating system can differ (`D16` rule 3).
10. `docs/derived/test-matrix.md` marks each claim a host test makes. Its generator names every requirement that no deterministic test claims.
11. A host test that a change adds to the host tier declares why it needs the host. The base is the merge base of the head with the commit the list-growth steps resolve for the event (`D30` rule 4). A change adds a test to the host tier when the head's host tier holds a test, by file and title, more times than the base's host tier does. The declaration names:
    1. one reason, which is wiring, OS behaviour or a real deadline (`AGENTS.md`, "When you write code");
    2. a deterministic test outside `D30`'s conversion list that proves the decision the host test's claim depends on, or that its claim depends on no decision Rigger makes.

    The host-declaration steps in `fast` and `nightly` fail a change in each case below. A case concerns either an added host test or a top-level call whose test the steps cannot identify. They name the file and what the case lists:

    - an added host test that lacks the declaration: the title;
    - an added host test whose declaration names a reason other than one of the three: the title;
    - an added host test whose declaration names a test that is not such a deterministic test: the title;
    - a top-level call that the change adds in a host-tier file, whose test the steps cannot identify: the line.

    A host test that a change adds names a real deadline as its reason where the test itself, not Rigger's code under it, arms a timer with a delay above zero, as rule 3.5 defines one. The judges rule whether the reason is true and whether the named test proves the decision.

### Notes

The commit hooks ran the whole suite, so a test whose outcome turned on this host's load and process table refused commits that never touched it. Card #740's U12 records the owner's ruling, and #816 holds the proposal behind this entry. The proposal measured three things:

1. At `96a4caf`, 87 of the 115 `*.test.mjs` files started a process. A throwaway preload measured this, by recording every `child_process` call in each test file's own process over one full `npm test` run on 2026-10-19.
2. On 2026-10-19, `gh issue list --search 'Root-cause in:title' --state all` returned 46 cards filed to find the cause of a flake. By the architect's reading of their titles, which is a judgment, 37 named a file this entry's rule puts on the host list.
3. On 2026-10-19, `gh run list --workflow ci.yml --limit 200` held 198 completed runs, from 2026-10-14 to 2026-10-19. In 40 of them the first attempt failed at the step `Run npm test`. For each of the 17 that were rerun, `gh api` on the run's first attempt showed it failed and a rerun at the same commit passed.

The split follows a line the code already draws. L0 owns the process model (`ARCHITECTURE.md`, the layer table). One module already spawns every process, and L3 already takes its clock. A decision Rigger makes from an OS answer can therefore be proven with that answer given. Only the answer itself needs the real host.

Rule 2 admits `git` and `tar`, because each answers one input the same way under any load. That is a judgment, not a measurement. Git is also the authority on the repository facts Rigger reads (`D16` rule 1), and a fake git would be a copy of that authority that nothing ties back. Rule 3's restricted `PATH` keeps a hook from running a suite inside a deterministic test, as `test/command-gate-hook.test.mjs` does at `96a4caf`. Its isolated configuration keeps a host's own helpers, such as a credential helper named by absolute path, out of the tier's answers. Rule 3's runner sees only what the test file's own process does through `node:child_process` and its signals. A hook or helper a test itself configures by absolute path still runs. So does a process started by a child of the test's process, or through `worker_threads`, `node:cluster` or `process.binding`, and so does a helper module under `test/` that `node --test` runs as a file of its own. The bounds still bind those routes, and the judges read for them.

Rule 7 follows the staged CI policy approved in #921 and ratified through #906. Its required aggregate checks current-source evidence; a deferred broad profile is not host success. A card's own proof obligations remain independently binding. Rule 8 gives a red default branch an owner and adds no merge bar. Who may merge once checks are green stays `D37` rule 5's. No maker is dispatched for a fix to a path needing the owner's marker (`D37` rule 5), so priority orders only that fix's dispatch by hand.

Rule 9 promises only what a test can tie. A scripted fault, such as `EPERM` or a read that times out, cannot be asked of the real operating system on demand. Nor can an interleaving, such as a group still non-empty at the census after its kill. An in-process stand-in's answer is a copy rule 9 does not tie. It copies what the fake `gh` and the stand-in agent answered as processes before the split, and no rule tied those to the real programs either.

Rule 3's fifth bound and rule 11 follow the owner's direction of 2026-10-29 on #740, to stop bad tests before they become debt. Rule 11's sentence on a real deadline follows the owner's ruling U103 of the same day, on #740, as `D30` rule 6 does. It binds the timers a host test arms itself, because Rigger's code under a wiring test arms timers the test never chose. Rule 3's runner sees a timer only in the test file's own process, as it sees a process start. Rule 11 binds the tests a change adds, so an older host test carries no declaration until a change adds it again. Its check compares the head with its merge base with the commit the list-growth steps resolve, never with a ref that moves. A deterministic test tied to the default branch's moving tip turned the default branch red in #1113. The three reasons are the ones `AGENTS.md` keeps host proof for, and whether a declared reason is true stays a judgment.

This entry is permanent. `D30` covers rule 2.2's answer source and rules 3, 4 and 5; it ends when its two lists are empty.

Four observations would reverse it:

1. Over the 100 CI runs after `D30` ends, a CI worker's step that runs `npm test` fails in 4 or more first attempts whose rerun at the same head passes. The base is 17 in 198 first attempts of that step, taken over the whole suite. About half the flakes would then remain in the deterministic tier, so the tier boundary would not be where they came from. Each step's actual executed attempts are read with `gh run view --json jobs`; skipped or deferred work is not a passing execution. The threshold is a judgment.
2. A defect reaches the default branch that a host test would have caught, while every required check was green. The rule then put a claim on the fake that only the real host could prove.
3. Over 100 pull requests, a CI worker's step that runs `npm run test:host` fails more first attempts that pass on rerun than it fails for a defect, counting only actual executed attempts in that sample and read the same way. Rule 7 alone is then reversed, and the host tier moves to a check that is not required.
4. Over the first 30 host tests added under rule 11, the judges find in more than half that the named deterministic test does not prove the decision. The declaration then costs a line and carries no evidence, and rule 11 alone is reversed. The threshold is a judgment.


## D30 — Until the conversion closes, two lists exempt files from D29's bounds

**Status:** Ratified. Amended in #1140.

### Rule

1. Beside its host list, `test/suite.sh` holds two lists: the conversion list and the awaiting-split list.
2. A file on the conversion list is exempt from `D29` rules 3 and 4, and from rule 2.2's requirement that the answer come from the fake host or an in-process stand-in. It is a deterministic-tier file that still starts processes and may read the real clock, and the hooks still run it. The exemption does not cover `D29` rule 3.5 for a test that a change adds to the file. A change adds a test to the file when the file at the head holds a test, by title, more times than the file at `D29` rule 11's base does. Where it does, the exemption covers no test with that title in the file.
3. A file on the awaiting-split list is exempt from `D29` rule 5. Its tests that rule 2 places in the deterministic tier may stay in the file until it is split. It is a host-tier file that still holds tests that start no process.
4. Neither list gains an entry. Where the head's base holds the lists, the list-growth steps in `fast` and `nightly` fail when either list at the head names a file that the same list at the base does not.
5. A deterministic test fails when any list in `test/suite.sh` names a file that does not exist.
6. For the added-timer steps, the deterministic runner records each conversion-list file it runs. It also records each timer with a delay above zero, as `D29` rule 3.5 defines one, that the file arms, and it refuses none of them. It records an arm under the top-level test whose run started the work that armed it, even after that test ends. It records an arm made while the file loads under no test. The added-timer steps in `fast` and `nightly` follow the job's `npm test`, and read its record against `D29` rule 11's base. They fail a change in each case below, naming the file and what the case lists:

   - a test in a conversion-list file that rule 2 does not exempt from `D29` rule 3.5, whose run armed a timer: the title and what it armed;
   - a top-level call that the change adds in a conversion-list file, whose test the steps cannot identify: the line;
   - a conversion-list file that the change adds a test to, and that the record does not show ran: the file.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Converting a conversion-list file to the fake host, to in-process stand-ins and to an injected clock | The card that converts it merges, taking it off the list. The owner sees that merge, because the card changes `test/suite.sh`. |
| Splitting an awaiting-split file into deterministic and host tests | The card that splits it merges, taking it off the list. The owner sees that merge, because the card changes `test/suite.sh`. |

### Notes

`D29` binds every test from the start. The original #816 proposal records which files could not meet its bounds when the runners landed. Keeping conversion-list files in the hooks retains their claims inside the commit gate during conversion. The awaiting-split exemption lets the host runner run those files whole until they are split.

The exemption is a decision of its own, not a consequence of `D29`. A **Deferred, and what returns it** table records consequences only (this register's preamble), so the exemption could not be a row in `D29`. A boundary that expires also never shares an entry with a permanent principle, so the exemption is this entry and not a rule of `D29`.

Rule 2's last three sentences and rule 6 follow the owner's ruling U103 of 2026-10-29 on #740. A test a change adds then arms no real timer, even in a conversion-list file, and the file's older tests keep their exemption until they are converted. `D29` rule 3.5 is ratified with them, so they narrow no exemption that was ratified before.

The deterministic runner decides from the head alone, so it records each arm and the steps decide. Only a step reads a base, after `npm test` and never inside it. A test that read a moving base turned the default branch red in #1113. The steps take `D29` rule 11's base, so a test a change adds means the same under both rules.

The record cannot tell apart two tests that share a title in one file. Where a change adds a second, rule 2 therefore exempts neither, and renaming the added test restores the older one's exemption. An arm made while the file loads belongs to no test, so the steps refuse none. An arm in a child process is outside the record. The judges read for both.

Rule 6 alone is reversed if a step refuses an added test for an arm that an older test with another title made. The exemption would then name the older tests in a frozen list read from the head alone, and the list-growth steps would refuse that list's growth.

This decision holds one lifespan. It begins with the two lists, and it ends when both are empty. Rule 4 holds that only cards emptying the lists change them, and #816 names those cards.

One observation would reverse it: across a milestone, no entry leaves either list. The conversion would then have stalled, and the files still listed would go to the host list whole. That would take their claims out of the hooks, which is the owner's decision.

## D31 — macOS CI runs on hosted runners unless the owner selects the Mac mini

**Status:** Ratified.

### Rule

1. `full_ordinary`, `full_host` and `demo` run on GitHub's hosted macOS runner unless the repository
   variable `MACOS_RUNNER` selects the owner's self-hosted runner. Only the owner sets it.
2. A result from either runner counts alike for `check (26)`. Selecting the self-hosted runner is the
   owner's trust in that machine's proof.
3. No job from a fork runs on the self-hosted runner. Three things hold that:
   - `plan` gives a fork head the hosted runner;
   - GitHub's setting for fork runs stays at `all_external_contributors`, and the owner approves no fork run;
   - the self-hosted runner's job-started hook refuses the job.
4. Every runner carrying the self-hosted labels runs that hook, and the owner installs it before
   selecting that runner.
5. A job from a same-repository branch runs as the owner's user, with the owner's sign-ins, on the
   self-hosted runner. Rigger accepts that, because only the owner and the owner's agents write
   branches here, and agents already hold the owner's token (`D37` rule 3).

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| A dedicated OS user for the self-hosted runner | `D28`'s row for a dedicated user returns, or anyone but the owner and the owner's agents gains write access |
| A self-hosted runner in Rigger's shipped templates | A consumer asks for one |

### Notes

A condition in `.github/workflows/ci.yml` cannot bind a fork, because a `pull_request` run takes its workflow from the
merge commit. So rule 3 names what holds outside the workflow.

What reverses this: the repository accepting outside pull requests, which ends rule 3's reliance on
approving none, or hosted capacity no longer failing, which removes the need for the variable.

## D34 — A release tags the commit its milestone's exit run tested

**Status:** Ratified.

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

**Status:** Ratified.

### Rule

1. After v0, a release is published once the forge holds a release object for its tag that is
   neither a draft nor a prerelease. The release's tag and its tagged commit are the ones `D34`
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
   - the tag is not `v` followed by the `version` in `package.json` at the tagged commit (`D34`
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

Rule 1 takes the release object because it follows the publish. `D34` makes a release a tag on the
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

Rule 2 promotes the tagged commit because that is the commit the exit run tested (`D34` rule 1).
That is the evidence `D7` rule 1 promoted on in v0, and `D7` rule 4 argues it. Promoting a commit
merged after the publish would promote code no exit run tested. The installed engine shares the
boundary with the two pins, so the engine that dispatches makers, the gate that admits their
merges, and the check run one release. Reinstalling the engine stays the owner's act on the owner's
host. The promotion pull request does not perform it.

Rule 3 keeps both pins a commit. The check runs `.github/scripts/self-hosting-check.mjs`, and the
package's `files` in `package.json` names no path under `.github/`, so the check's pin cannot name a
registry version. The gate's pin could, but the published tarball is the one `npm pack` produces at
the tagged commit (`D34` rule 4). The commit therefore names the source the version names, and a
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

**Status:** Ratified.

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

## D38 — A repository chooses whether its config is read live or at a pinned commit

**Status:** Ratified.

### Rule

1. A consumer's repository pins its config by holding a config pin: the file `rigger.pin.json` at
   the repository's top level, beside `rigger.config.mjs`. The file holds one JSON object, whose
   one key, `config`, names a commit of that repository by its full SHA.
   - Where the pin is present, the config in force is `rigger.config.mjs` at the commit it names.
   - Where the pin is absent, the config in force is `rigger.config.mjs` where each reader reads it
     without one. That is the live config, and it is the default.
2. Every reader of the config reads the config in force, and reads the pin where it would read the
   live config:
   - the engine's verbs read the pin in the checkout they run in, and read the pinned config from
     that checkout's own repository;
   - the gate script reads the pin at the default branch's commit the run reads at its start, and
     reads the pinned config through L0's read side;
   - the `verdict` verb and this repository's "self-hosting" check take their read of the default
     branch's config from the gate script;
   - this repository's coordinator tooling, under `tools/coordinator/`, reads the pin as the verbs
     do.

   The "self-hosting" check still reads the lists it rules by at the default branch's commit the
   run reads at its start. Those lists never follow the pin.

   A reader added later reads the config in force, as these do. A test reading the file in its own
   checkout is no reader, because it acts on nothing running.
3. A reader refuses, naming why, where any of these holds:
   - the pin is present but is not one JSON object whose only key is `config`;
   - `config` is not a full SHA of 40 lowercase hexadecimal digits;
   - the reader cannot read the commit the pin names;
   - `rigger.config.mjs` is absent at that commit.

   No reader then falls back to the live config. The engine fetches nothing to read a pinned
   config, and the config validator still rules on the config it reads.
4. The pin's presence alone chooses pinning. No key in `rigger.config.mjs` chooses it, and `rigger
   init` writes no pin.
5. In this repository the owner promotes a move of the pin by marking the pull request that moves
   it, as for the "self-hosting" check's pin (`D35` rule 6). Once rule 6's last step merges, a
   published release also moves the pin where it is behind the release's tagged commit, as `D36`
   rules 2 and 3 move the workflows' pins.
6. This repository adopts the pin in this order, and each step waits for the one before it:
   1. the code that honours the pin merges, as source of the next version;
   2. the installed engine, the gate's pin, the "self-hosting" check's pin and the main checkout
      the coordinator's tooling runs from each reach a commit holding that code;
   3. one pull request adds `rigger.pin.json`, naming a commit `main` reaches. In `AGENTS.md`'s
      "Self-hosting" it lists `rigger.pin.json` as needing the owner's marker, in the place of
      `rigger.config.mjs`. It names `rigger.config.mjs` among the source of the next version. It
      records the change this brings to the live decisions holding `D35` rule 7 and `D36` rules 2,
      4 and 5, as the register's preamble requires for a change to what a rule means.

   Until step 3 merges, `rigger.config.mjs` stays where `AGENTS.md`'s "Self-hosting" lists it.

**Reversed by:**

- **Rule 1:** a second setting that needs pinning apart from the config, such as a role's agent
  file. That shows one pin per file is the wrong grain. Or a consumer other than this repository
  asks to pin to a release rather than a commit.
- **Rule 2:** a card the engine dispatched or merged under a pin the default branch had already
  moved, which the gate then refused for that reason. The engine would then read the pin at the
  default branch, as the gate does.
- **Rule 3:** a refusal under this rule that blocked every merge, including the one moving the pin,
  often enough that a fallback costs less than the owner's recovery.
- **Rule 4:** a consumer that needs to pin in a repository where it cannot add a file beside the
  config.
- **Rule 5:** a change to the config that waited for a release long enough to block work the
  owner wanted running, and that the owner's marked move did not answer.
- **Rule 6:** a maker's change to `rigger.config.mjs` reaching a reader before step 3 merged, or a
  reader that ignored the pin after it.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| Recording the change to `D35` rule 7, which then names the pin in the config's place (rule 6) | The owner sees the pull request rule 6's third step names opened, after its second step holds. |
| Recording the change to `D36` rules 2, 4 and 5, which then name the config pin among the pins a release moves (rules 5 and 6) | The owner sees the pull request rule 6's third step names opened, after its second step holds. |
| A release moving the config pin (rule 5) | The first published release whose tagged commit's release workflow moves the config pin, after rule 6's third step merges. |

### Notes

The owner ruled on 2026-12-01 that pinning is configurable. Rigger running on Rigger is pinned to
a version, and Rigger on another repository reads the latest config, so its owner iterates fast.
The coordinator relayed the ruling for #1562.

Today every reader reads the live config. The engine's verbs read the checkout's file through
`consumerConfig`, and the gate script reads the default branch's file at its head. A merged config
change therefore runs at once, so this repository marks it and dispatches no maker for it (`D35`
rules 5 and 7). #1539 was worked by hand for that reason.

Rule 1 puts the pin in a file of its own because a setting in the config cannot choose which
config is read. A maker could unpin by editing the very file the pin protects. A separate file can
need the owner's marker while the config does not, as the workflows' pins do for the gate's code
(`D35` rule 6).

Rule 1 gives the config a pin apart from the gate's. The gate's pin names a commit of Rigger, and
for any other consumer that is not a commit of its own repository. One pin for both would also
make every config move a move of the gate's code. The engine's verbs could not read the gate's pin
either, which lives in a workflow's YAML.

Rule 2 reads the pinned config as a git object at a commit of the consumer's repository, and never
from the package. The package carries Rigger's files, never a consumer's, and `package.json`'s
`files` names no config. Shipping the config inside the release would serve this repository alone,
and would tie each config move to a release.

Rule 2 has each reader read the pin where it reads the live config today, so the engine and the
gate disagree only where they already can. The engine's checkout can lag the default branch, and
that lag already separates the live config the engine reads from the one the gate reads. A pin
moves only on a marked pull request, so the window is rarer than today's. `D7` rule 2 already has
the owner run `rigger doctor` before an upgraded engine resumes.

Rule 3 fails closed, as the gate does (`R-GATE-2`). A fallback to the live config would let an
unreadable pin admit exactly the change the pin exists to hold back. A pinned config the gate
refuses blocks every merge, the pull request that moves the pin included. A live config the pinned
gate refuses does the same today, so the residual is not new. Pinning narrows it: the release that
moves the pin also moves the validator, and the exit run tested the two together (`D7` rule 4).

Rule 3 does not ask whether `main` reaches the pinned commit. The pin moves only on the owner's
marker in this repository, and a release moves it only to a tagged commit `main` reaches (`D36`
rule 4).

Rule 4 leaves the default live, so `rigger init` and a consumer that never adds the file see no
change. `rigger doctor`'s config check names the config it validated: the live one, or the commit
the pin names.

Rule 5 gives the config the check pin's two triggers. A release keeps the engine, the gate, the
check and the config on one release. The owner's marked move lets a config change run between
releases, so the config never waits on a release it does not need.

Rule 5's release trigger waits for rule 6's last step, and so do the changes to `D35` and `D36`.
`D35` rule 7 names the config among the marked paths, and `D36` names the pins a release moves and
says the promotion changes nothing else. Both stay true until the pin exists, so this decision
changes neither now. Step 3 records both changes, against whichever entries then hold those rules.
#1560 may supersede `D35` first, and step 3 then follows it.

Rule 2 names the coordinator's tooling because its sweep reads the checkout's config for `repo`
and the topic rule (`tools/coordinator/sweep.mjs`). Left live, a merged config change would still
reach running code in this repository.

Rule 2 keeps the check's lists off the pin, because a pinned commit can predate the adoption. At
such a commit `AGENTS.md` still lists the config rather than the pin. Lists read there would let a
later pull request move the pin unmarked, which is the change the pin exists to guard. The lists
are what the owner marks, so they come from the default branch as today.

Rule 6 orders the adoption so that no reader runs the live config after the marker stops guarding
it. Step 3's pull request changes `AGENTS.md`, so it merges only with the owner's marker (`D35`
rule 7). The pin it adds is checked by the "self-hosting" check from that merge on.

The structure this decision chooses lives in `ARCHITECTURE.md`, under "Extension points" and "The
required check on the forge". The requirement rows it implies are the PM's to propose (`D18` rules
3 and 7), and the pull request that proposed this decision names them.

## D39 — On Linux and WSL2, an experimental systemd user unit restarts the engine

**Status:** Ratified.

### Rule

1. On Linux and on WSL2, a systemd user unit supervises Rigger's unattended runs, and lingering is
   enabled for the owner's user. The unit runs as the owner's own user, with the owner's sign-ins.
   It starts when that user's manager starts, which lingering makes the host's boot.
2. The unit restarts the unchanged `rigger run` with `Restart=always` and a `RestartSec` the owner
   sets, not with a timer unit. It leaves the start limit at systemd's defaults.
3. The unit stops with `KillMode=mixed`, and with a `TimeoutStopSec` of at least the exit bound
   that `ARCHITECTURE.md`'s "Supervising `run`" names.
4. The supervisor is experimental. Linux and WSL2 do not become hosts Rigger supports, so none of
   `R-WORK-42`, `R-WORK-50`, `R-WORK-53` and `R-ESCALATE-27` binds on them. macOS stays the only
   host Rigger supports, and this decision falls within `D13` rule 1.
5. The supervisor leaves experimental only through a later decision superseding `D13` rule 1. That
   decision waits until all of these hold:
   - #1502 reports that a real Claude Code dispatch and a real Codex dispatch on Linux each stay
     in their unit and end with it, or names only routes out that Rigger closes without changing
     the host;
   - a test claiming each row rule 4 names passes on a Linux host and on a WSL2 host;
   - a measurement on a Linux host shows the unit starting at boot under lingering, and starting
     `rigger run` again after it exits;
   - the same measurement shows `gh`, `claude` and `codex` each signed in under the unit.

`ARCHITECTURE.md`'s "Supervising `run`" holds the structure that carries these rules. `D28` holds
the macOS supervisor, and this decision changes none of it.

**Reversed by:**

- **Rule 1:** #1502 reporting that a dispatch leaves a user unit's control group by a route Rigger
  cannot close, which favours the deferred system unit; or a host on which lingering does not keep
  the user manager running with no session open.
- **Rule 2:** `doctor` reporting a unit stopped at the start limit, where nobody started it by
  hand; or a measured restart that came sooner than `RestartSec` after `rigger run` exited.
- **Rule 3:** a measured stop in which systemd signals a dispatch's process before Rigger's exit
  cleanup reaches it; or a measured stop after which a process of the unit's control group
  outlives both `rigger run`'s exit and `TimeoutStopSec`.
- **Rule 4:** the merge of a later decision superseding `D13` rule 1 under rule 5; or #1502
  reporting a route out of a Linux unit that Rigger cannot close, which withdraws the supervisor.
- **Rule 5:** #1502 closing with no report for Linux, so that its condition can never hold. A
  card measuring the same question then takes its place.

### Deferred, and what returns it

| Deferred | Returns when |
|---|---|
| A system unit whose `User=` is the owner's user, with `Delegate=yes`, the route #1459's report recommends first. Under rule 1 the unit is the owner's user unit. | Rule 1 is reversed. |
| A dedicated OS user, and a credential separate from the owner's, for the unit. Under rule 1 the unit runs with the owner's sign-ins. | `D37` rule 2 is reversed. |
| Linux and WSL2 as hosts Rigger supports. Under rule 4 neither is one. | Every condition rule 5 lists holds. |

### Notes

The owner ruled on 2026-12-02, through the coordinator on #1575, that a systemd user unit with
lingering ships as an experimental supervisor on Linux and WSL2. A first external user, on WSL2,
wants unattended runs, and v0 ships launchd alone. `D28` is scoped to macOS, and its rule 1 starts
the job at the owner's login, where lingering starts a user unit at boot. The choice therefore
takes its own decision.

Rule 4 falls within `D13` rule 1 because it adds no host Rigger supports. `D13` rule 1 makes macOS
v0's only host, as a row of `### R-STATE-30 — Signs Rigger stops on` reads it. It also bars
Windows-specific code before the WSL2 spike reports. A systemd unit is Linux's own, and under WSL2 it runs inside the Linux distribution, so
it is no Windows-specific code. Making Linux or WSL2 a host Rigger supports would change what `D13`
rule 1 means, so rule 5 promotes only through a decision superseding it. That reading is the
architect's judgment, and the owner's marker ratifies it.

Rule 1 takes the owner's user unit, which the owner ruled, over #1459's first recommendation, a
system unit. The report names a user unit with lingering as its fallback, and measured it holding
the same whole tree. The user unit keeps the engine on the account Rigger's sessions already act
through (`D37` rule 3), as `D28` rule 1 does on macOS.

Rule 2 keeps `D28` rule 2's spacing on another scheduler. `Restart=always` restarts the service
after a clean exit too, and not after `systemctl stop`. `RestartSec` defaults to 100 ms, which
would restart a drained `run` at once, the forge cost `D28`'s notes cite against `KeepAlive`. The
owner therefore sets it at installation, as `StartInterval` on macOS. A timer unit would carry the
same spacing in two units where one suffices, which is a judgment.

The start limit counts every start, including those `Restart=` makes, and the defaults are five
starts in 10 s. A unit that reaches it is not restarted by `Restart=` any more. A start the owner
makes once the interval has passed is permitted, and turns `Restart=` on again. `systemctl --user
reset-failed` flushes the counter at once, so a start may follow it within the interval. A
`RestartSec` of at least 3 s makes at most four starts in any 10 s, so only starts made by hand
reach the limit. That bound is arithmetic on the documented defaults, and is a judgment.

Rule 3 keeps launchd's order at a stop. `KillMode=mixed` sends `SIGTERM` to `rigger run` alone.
It sends `SIGKILL` to every process left in the unit's control group once `rigger run` has
exited, or once `TimeoutStopSec` has passed, whichever comes first. Rigger's exit cleanup
therefore ends its dispatches' groups first, and systemd ends what survives it. The default,
`control-group`, would signal every dispatch at the same moment as `rigger run`, racing that
cleanup. `TimeoutStopSec` defaults to 90 s in the user manager, and the unit sets it explicitly,
as the launchd template sets `ExitTimeOut`.

Rule 4 names the four rows that read "each host Rigger supports". The row "a dispatch on another
host" under `### R-STATE-30 — Signs Rigger stops on` cites `D13`, and stays out of scope on Linux and WSL2 for the same
reason. Whole-tree containment on Linux is unproven until #1502 reports, under epic #1454.

Each claim this decision makes about systemd and WSL, and its evidence:

| Claim | Measured or a judgment | Evidence |
|---|---|---|
| With lingering, the user manager runs with no session open | measured | #1459's report, "RL", on the WSL2 machine: Ubuntu 26.04.1, systemd 259, kernel 6.18.58.1-microsoft-standard-WSL2, by the spike's step runner |
| Without lingering, the user manager stops about 10 s after the last session closes, and systemd ends its units' processes | measured | #1459's report, "N2 under R0", on the same host and runner |
| A WSL2 distribution stops 10 to 20 s after its last wsl.exe client exits, lingering or not | a judgment from three measured gaps | #1459's report, "Whether WSL kept running", on the same host and runner |
| Lingering spawns the user manager at boot and keeps it after logouts | a judgment | `loginctl(1)`, `enable-linger` |
| systemd services do not keep a WSL instance alive | a judgment | Microsoft's "Use systemd to manage Linux services with WSL" |
| Nothing starts a WSL2 distribution at Windows boot | a judgment | Microsoft's WSL documentation names nothing that does |
| systemd runs only under WSL2, enabled by `systemd=true` under `[boot]` in `/etc/wsl.conf` | a judgment | Microsoft's "Advanced settings configuration in WSL", "Boot settings" |
| `Restart=always`, `RestartSec`, and the start limit behave as rule 2's notes say | a judgment | `systemd.service(5)`, `systemd.unit(5)` and `systemd-system.conf(5)` |
| `KillMode=mixed` and `TimeoutStopSec` behave as rule 3's notes say | a judgment | `systemd.kill(5)`, `systemd.service(5)` and `systemd-system.conf(5)` |
| `gh`, `claude` and `codex` stay signed in under a lingering user unit | a judgment, unmeasured | none; rule 5's last condition measures it |

This decision adds no requirement row. The PM's spec card, filed once this decision is ratified,
proposes the rows for `doctor`'s check and the `README.md` lines.
