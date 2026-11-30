ABOUTME: The argument for D36, card 1532: after v0 a published release promotes the engine and both pins, and what the delta implies for other documents and cards.

# After v0, a published release promotes the engine

The owner ruled that engine promotion becomes part of the release process
([1532#7266361032](https://github.com/williacj/rigger/issues/1532#issuecomment-7266361032), item
4). The delta adds `D36`, amends `D7` and `D35`, and adds two passages to `ARCHITECTURE.md`. Read
at `origin/main` `4330b4f25e93719aee116d23b04301c798b563a2`.

## What the delta settles

| Open question on the card | Where it is settled | The choice |
|---|---|---|
| What a pin names | `D36` rule 3 and its notes | a commit of this repository, both pins, as today |
| What makes a release published | `D36` rule 1 | the forge holds a release object for its tag, neither draft nor prerelease |
| Whether the installed engine shares the boundary | `D36` rule 2, `D7` rule 1 | yes, promoted to the release's tagged commit; the owner reinstalls it |
| How the boundary relates to `D35` rule 6's trigger | `D36` notes, `D35` rule 6 and notes | it adds to the trigger and replaces none of it |
| The promotion card, its kind and its acceptance's author | `D36` rules 4 and 6 | one card per release, kind `promotion`, the owner its only judge and the author of its fixed acceptance; its pull request moves the pins that are behind and adds the journal entry the workflow generates, and nothing else |
| The credential, and what reaches it | `D36` rule 7, `D35` rule 3 | a dedicated release App, its key in a `release` environment admitting only `v*` tags, reaching only one mint step |
| Which commit the forge reads a release-triggered workflow from | `D36` notes | the release's tagged commit, citing GitHub's Workflows and Events pages |

The two constraints the card names decide two of these. The package carries no `.github/scripts/`,
so the check's pin must stay a commit, and one form then serves both pins. A pull request opened
with the workflow's own `GITHUB_TOKEN` starts neither check, and that token holds no `workflows`
scope, so it could not push the pin change either. That rules out the job token. The gate App's key
is ruled out by `D35` rule 3, and by the `gate` environment refusing a tag's ref.

## Why the release object and not the tag

The tag reached the forge before the `v0.1.0` publish, and that publish was refused once before it
succeeded (`docs/journal/2026-11-29-2304-1419-v0-1-0-released.md`). A tag-triggered promotion
would open before the registry serves the version the installed engine is reinstalled from. The
registry serving a version starts no workflow on the forge. The release object is the owner's act
once the publish succeeds. This is a judgment on one release's evidence, and `D36` rule 1's
"Reversed by" names what would overturn it.

## Why the tagged commit, and only a pin behind it

A commit merged after the publish is code no exit run tested (`D34` rule 1), so `D36` rule 2
answers `D34`'s open question no. A pin ahead of the tagged commit is there because a later change
needed it, such as a change to the lists' form, so a release never moves a pin back.

## Amend or supersede

| Decision | Change | Amend or supersede | Why |
|---|---|---|---|
| `D7` | rule 1 names the after-v0 boundary; a notes paragraph cites `D36` | amends | `D7`'s notes put the after-v0 boundary inside its scope and left it unknown: "the choice is that a boundary exists at all". Naming it adds within that scope, and the v0 sentence stands unchanged |
| `D35` | rule 3 names the release App and points to `D36` rule 7; rule 6 and its note add the release boundary | amends | No earlier sentence of either rule changes meaning. Rule 3's key stays confined as it was, and agents keep the owner's token for every write the two Apps do not make. Rule 6's existing trigger still moves the check's pin, and the owner still promotes every move by marking it. The split ruling read a release boundary for the check's pin as a supersession; that holds if it replaced the trigger, and `D36` adds to it instead |
| `D34` | none | neither | its note says the question "is left open here", which stays true of `D34`; `D36` settles it |

`D36` is new. `D32` and `D33` are allocated by open pull requests, so the next free id is `D36`.

## What the delta implies elsewhere

- **The install and fetch steps.** None changes. Both pins stay commits, so
  `.github/workflows/rigger-gate.yml`'s codeload install and `.github/workflows/self-hosting.yml`'s
  codeload fetch serve as they are. No pin-form conversion card follows.
- **Requirement rows.** None, as `D35` adds none: the release workflow is this repository's own and
  does not ship. One reading for the PM to confirm: `D36` treats a promotion card as one the owner
  files under `R-CARD-41`, because the owner's marker admitted its fixed acceptance. If the PM reads
  `R-CARD-41` more narrowly, that row gains a case, and #1533 claims it.
- **`ARCHITECTURE.md`.** "The required check on the forge" gains a sentence that a published release
  also moves the check's pin where it is behind. "What the owner provisions" gains the release App,
  the `release` environment, and its variable and secret, as pieces outside the gate that `doctor`
  does not read. A new subsection, "Promotion on a release", places the release workflow: no layer,
  never shipped, run from the tagged commit, writing with the release App's token alone.
- **`AGENTS.md`, "Self-hosting".** Two sentences no longer read true once `D36` binds, and the owner
  applies the edit:
  - "Each takes effect on merge" covers `.github/workflows/`, but the release workflow takes effect
    at the first release whose tagged commit carries it. Suggested addition: "The release workflow
    takes effect at a release whose tagged commit carries it (`D36`), and still needs the owner's
    marker."
  - "It takes effect only when the installed tarball is reinstalled (`R-SAFE-5`) or a pin moves
    (`D35` rule 6)." Suggested addition: "After v0, a published release moves the pins (`D36`)."

  The lists need no new path. `D36` rule 7 runs no script where the release App's key or token
  reaches, so a script under `.github/scripts/` that the release workflow runs stays source of the
  next version and merges on its judges alone. This answers finding 4 of the split ruling.
- **`README.md`.** The verb list does not change. No verb promotes, and the owner reinstalls the
  engine outside Rigger.

## Cards this implies, for the PM after merge

- **The `promotion` kind.** `rigger.config.mjs` gains the kind with its label, maker `engineer` and
  judges `['owner']`, which the validator admits today. The live config needs the owner's marker
  (`D35` rule 7), so it is worked by hand, and it merges before the first release that runs the
  workflow. The label must exist on the repository by then too.
- **The release App and the `release` environment.** The owner provisions them, as "What the owner
  provisions" lists.
- **#1533**, re-cut against `D36`. Its open points include re-runs of one release and the
  interleavings the split ruling's #1533 findings list.

## Open questions

- **The Actions event policy** (non-blocking, for #1533 and the owner). "What the owner provisions"
  has a public repository's event policy cover each gated workflow's events. Whether the release
  workflow's `release` event needs such a policy to run is unknown here. A trial run on the
  repository the owner names for #1533 settles it.
- **The kind's judges** (non-blocking, for the owner). They are the owner's under `D18` rule 3. The
  entry proposes the owner as the only judge, and ratifying `D36` is the owner choosing that.

## Evidence

- GitHub, Workflows, "Workflow triggers": each run "will use the version of the workflow that is
  present in the associated commit SHA or Git ref of the event". Read 2026-11-29.
- GitHub, Events that trigger workflows, `release`: `GITHUB_SHA` is the "Last commit in the tagged
  release". Read 2026-11-29.
- GitHub, Triggering a workflow, "Triggering a workflow from a workflow": events the `GITHUB_TOKEN`
  triggers create no new run, except `workflow_dispatch`, `repository_dispatch` and `pull_request`
  runs that wait for approval. An App installation token or a personal access token is the
  documented route. Read 2026-11-29.
- GitHub, Workflow syntax, `permissions`: the `GITHUB_TOKEN` scopes list holds no `workflows`
  scope. Read 2026-11-29.
- `gh auth status` on the owner's host, 2026-11-29: the owner's token carries the `repo` and
  `workflow` scopes, which `D36`'s residual rests on.
- `package.json` `files` at `4330b4f2`: `src/`, `templates/` and four scripts under `scripts/`, and no
  path under `.github/`.
- `gh release list` on 2026-11-29 printed no release, so `v0.1.0` is a tag and a publish with no
  release object, and its tagged commit carries no release workflow.
