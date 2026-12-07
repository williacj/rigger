ABOUTME: Rigger's decision register: the rules for allocating, ratifying and retiring a D# id.
The decisions themselves live one to a file in docs/spec/decisions/.

# Decision register

**Every entry in `docs/spec/decisions/` binds**, so a reader never has to check a status before
trusting one. A decision proposed and not yet ratified lives in its pull request, never there.
`docs/spec/requirements.md` rules the same for a requirement, and its preamble carries the
reasoning.

The owner ratifies a proposed decision by writing a sound owner marker on its pull request, and
the entry binds from that pull request's merge (`D37` rule 4). A proposal is therefore written as
it will read once ratified, and the pull request body is what says it is a proposal.

Rigger allocates its own `D#` numbers. One id names one decision, and one file holds it:
`docs/spec/decisions/D#.md`, whose level-two heading opens with that id. The file allocates its
id, or once the decision is superseded its heading in `docs/spec/decisions-retired.md` does, and
an id is never reused. A heading naming an id other than its file's reds the build, and so does
an id that a file and a retired heading both hold.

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
status reads `Superseded by D#.` alone, and drops any amendment it recorded. A superseded
decision's body moves to `docs/spec/decisions-retired.md` and its file is deleted. Its heading
there keeps the id allocated, so the id is never reused.
