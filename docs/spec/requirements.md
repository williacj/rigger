ABOUTME: Rigger's requirement register: what a requirement is, what its columns mean, and the rules for
allocating and withdrawing an id. The requirements themselves live one to a file in docs/spec/requirements/.

# Requirements

**Every row in `docs/spec/requirements/` binds**, so a reader never has to check a column before
trusting one — a row proposed and not yet ratified lives in its pull request, never there. The
owner ratifies a proposed requirement by writing a sound owner marker on its pull request, and the
row binds from that pull request's merge (`D37` rule 4).

A requirement states what must be true. It is observable from outside, and it names no mechanism;
`ARCHITECTURE.md` holds the structure that implements it. A requirement survives a redesign where
that structure may not. Requirements themselves still change over time, and are added and
withdrawn as what Rigger must do changes.

A decision states what was chosen among the structures that satisfy these requirements, and what
would reverse it. `docs/spec/decisions/` holds those. Where a requirement follows from a
decision it cites it, and the decision is where the reasoning lives. A requirement citing nothing
originates here.

A row may bound its scope with a dimensions table. Put that table in the file holding the row,
directly after that file's row table. Give it a level-three heading beginning with the row's id, for
example `### R-TABLEEXAMPLE-1 — Example states`; the row cites its id and that heading. The
table binds as its row does.

**Scope.** These bind a Rigger deployment: the engine, the gate, the roles and configuration a
consumer supplies, and the machine they run on. Some conditions Rigger checks; others it can only
instruct a role to honour. Rules that bind work in this repository, rather than the product, are
not requirements: `docs/spec/decisions/` holds the ones about building Rigger, and `AGENTS.md`
holds the ones about working in it.

What a requirement binds and where a violation is caught are separate questions. A requirement
here binds the product; the thing that catches a violation may be Rigger's own test suite, which
no deployment contains.

**Two columns, and the difference between them matters.** `made true by` names who or what is
supposed to satisfy the requirement. `checked by` names what would catch a violation, and takes
one of five forms:

1. **A named observer**, with the observation it makes — `the gate`, `the config validator`, `the
   event record, by <the derivation>`, `the operating system`, `the engine, at admission`. Naming
   the artifact without the derivation says nothing, so the derivation is part of the entry.
   Partial coverage says so: `the gate, for omitted items only`.
2. **A judge**, named with the row that obliges it. A judge is a role reading a prompt, not a
   mechanism, and the difference between the two is what this column exists to show.
3. **`the test suite`** — caught in Rigger's own development rather than in a deployment. This one
   needs no derivation, because the row's own text is what the test asserts.
4. **`nothing yet`** — an observation exists and nothing performs it.
5. **`nothing could`**, *and the reason* — no observation exists even in principle. A
   `nothing could` carrying no reason is read as `nothing yet`, because the recoverable state is
   the safer default.

The actor in `made true by` is never the entry in `checked by`. Rigger doing a thing is not a
check that Rigger did it.

`checked by` names what *would* catch a violation. Which tests actually do is
`docs/derived/test-matrix.md`, which a tool builds from the tests themselves. `D17` states which
requirement with no test is a counted gap, and who is obliged to close it. Editing a row's
`checked by` moves no requirement into that set or out of it.

**Ids and lifespan.** Ids group by subject, and an id is never reused. A new requirement takes a
new id in its group.

A row whose `requirement` cell does not open with `—` heads its own file,
`docs/spec/requirements/R-GROUP-#.md`, named for its id. A row whose cell opens with `—`
continues the nearest row above it whose cell does not, and sits below that row in its file.
Withdrawing a row withdraws every row that continues it. Each file holds one row table, whose
header row names the columns `id`, `requirement`, `made true by`, `checked by` and `from`, in that
order.

The duplicate-id check refuses each of these:

- a file in `docs/spec/requirements/` not named `R-GROUP-#.md`;
- a file there holding no row table;
- a file whose first row names an id other than its file's name;
- an id two rows hold.

One test decides whether an edit keeps an id: **does it change what must be true of Rigger, read
across the whole register?** If it does not, the id stays, however much the words moved. If it
does, the edit takes a new id and withdraws the old one. The test is deliberately about Rigger and
not about the row, so removing a sentence another row already states keeps the id. A change to
`made true by` or to `checked by` is never a change to what must be true, and never takes a new
id.

Splitting and merging follow from the same test. A row split into two withdraws and allocates a new
id for each part. Rows merged into one withdraw and allocate a single new id.

A withdrawn requirement leaves `docs/spec/requirements/`, and only the owner withdraws one. Its
row moves to `docs/spec/requirements-retired.md`, which binds nothing and exists so that a
citation to a withdrawn id still resolves and so that the id is never allocated again. The pull
request withdrawing a file's last row deletes that file. The duplicate-id check reads the
requirement files and the retired register together. A group with no requirements yet takes no row
in the table below until it has one.

A withdrawn row's dimensions table moves with it to `docs/spec/requirements-retired.md`. Editing
the table to move any cell in or out of scope changes what must be true, so the row takes a new id
under the test above.

## Groups

| group | subject |
|---|---|
| `R-CARD` | what a card states |
| `R-SCHED` | what runs, and when |
| `R-WORK` | isolation and exclusivity |
| `R-LOOP` | maker, judges, and rounds |
| `R-EVIDENCE` | what a judge is given |
| `R-VERDICT` | what a judge returns |
| `R-GATE` | what admits a merge |
| `R-ESCALATE` | where an escalation goes |
| `R-STATE` | what survives a restart |
| `R-FAIL` | infrastructure failure |
| `R-PROV` | provisioning |
| `R-CONFLICT` | two cards touching one thing |
| `R-RECORD` | what Rigger records |
| `R-IMPROVE` | what the loops may do |
| `R-SAFE` | credentials, telemetry, and the network |
| `R-INIT` | what `rigger init` writes |
| `R-CONFIG` | which configuration Rigger acts on |
| `R-OPTION` | what a consumer may leave out |
