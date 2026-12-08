ABOUTME: Proposal moving CI's slow tiers from each pull request to an hourly run on main.

# When CI runs the slow tiers

This is the architect's proposal for the owner's ruling PV-U32 on #1542. The owner ratifies it by
a sound owner marker on its pull request. It proposes `D42`, an amendment to `D36` rule 4, and one
line of `ARCHITECTURE.md`. It adds no requirement row.

## The problem, and its evidence

A pull request into `main` waits for the slow tiers after its judges rule sound. Today
`check (26)` passes on a non-journal pull request only in the mode the owner's `ci:full` label
selects (`.github/workflows/ci.yml`, `policy`, the `BROAD_EXECUTED` branch). PV-U2 applies that
label after sound verdicts, and PV-U28 also at first handoff for host-tier cards.

Measured with `gh run list --workflow ci.yml` and `gh run view --attempt 1 --json jobs`, over runs
created from 2026-12-01T03:00Z to 2026-12-08T03:00Z, at `main` `dec1a544` (153 runs):

| Job, first attempt | Event | Executions | Median min | 90th pct min | Failed |
|---|---|---|---|---|---|
| `fast` (whole deterministic tier, Linux, and the lints) | `pull_request` | 124 | 10.9 | 13.9 | 2 |
| `macOS smoke (26)` (not required) | `pull_request` | 125 | 5.0 | 15.0 | 1 |
| `full_ordinary` (deterministic tier, macOS) | `pull_request` | 32 | 21.4 | 23.1 | 0 |
| `full_host` (host tier, macOS) | `pull_request` | 32 | 35.4 | 40.8 | 3 |
| `demo` | `pull_request` | 33 | 1.6 | 2.0 | 0 |
| `nightly` (self-hosted) | `schedule` | 6 | 31.9 | 32.8 | 0 |

A `ci:full` run, from its creation to `check (26)` completing, took a median of 37.3 minutes and a
90th percentile of 51.5, over 32 runs on 23 branches. That wait sits after the sound verdicts on
every merge. When it turns red, it costs a further round: PV-U23 records #1554's round 13, caused
by a hosted-runner difference that `ci:full` surfaced only after the verdicts.

Over the same window, `git log --first-parent --merges` on `main` counts 21 merges, in 16 distinct
hours. No hour held more than two.

## What is proposed

```mermaid
flowchart LR
  subgraph PR["Each pull request into main (proposed)"]
    F["fast: deterministic tier + lints"] --> C["check (26)"]
    G["rigger/gate, self-hosting"]
    M["main-green"]
  end
  subgraph Main["main (proposed)"]
    H["hourly, if main moved: full_ordinary, full_host, demo"] -->|red twice| R["card filed, main-green fails on every open PR"]
    H -->|green| OK["main-green succeeds on every open PR"]
    N["daily self-hosted nightly: unchanged"]
  end
  R -. "repair PR passes ci:full" .-> M
```

The rows are `D42`'s, in `docs/spec/decisions/D42.md` on this branch. In short:

1. A pull request requires `plan`, `fast` and `cancel_superseded`, and `check (26)` admits it on
   those. `ci:full` stays as optional evidence and as the repair route.
2. The slow tiers run hourly on `main`'s head, where `main` moved since the last such run.
3. A main run is red only if a rerun of its failed jobs at the same commit also fails.
4. A required status, `main-green`, holds every merge while `main` is red. A pull request whose own
   `ci:full` run passed is the exception, so a revert or a fix can land.
5. A red main run files one card naming the failing tests and the merges since the last green run.
6. A release tags a commit a green main run tested.

### Where each piece lives

- **The cadence, the hourly run, `main-green` and the filed card** live in
  `.github/workflows/ci.yml`, which is no layer. It already owns routing (`D29` rule 7), and its
  `host-record` job already files a `host-tier` card on a failed nightly run. Rule 7 extends that
  recorder rather than adding a filer beside it.
- **The hold** is a required status on the forge, not a refusal in the gate. The gate's rule never
  decides which checks count, and the engine's merge decision already reads every check the base
  branch's rules require (`ARCHITECTURE.md`, "The gate"). One required context binds the engine's
  lane and a person alike, and L2 changes nothing.
- **No extension point.** No card names a consumer whose CI runs on a cadence, so this adds none to
  the forge adapter (`AGENTS.md`, "How we work"). A consumer asking for it reverses that.
- **The release condition** lives in `.github/workflows/release.yml`, under `D36` rule 4.

### What changes from the coordinator's shape

- **Per pull request, the whole deterministic tier stays, not a smaller fast tier.** `fast` runs
  beside the judges and takes a median of 10.9 minutes. Assumption: a judge's round takes longer, so
  `fast` adds nothing to the wait. A sample where sound verdicts routinely land before `fast`
  completes falsifies it, and moves the PV-U31 commit tier onto the pull request.
- **The hourly run carries the slow tiers, not the deterministic tier.** `fast` already runs the
  deterministic tier per pull request and on each push to `main`. What the merge waited on was
  macOS and the host tier.
- **The daily macOS host run already exists.** `nightly` runs on the self-hosted runner at 03:00 and
  is unchanged.
- **Bisection is deferred.** With at most two merges per hour, a red hourly run names one or two
  merges. `D42`'s deferred table returns it when a filed card names three or more merges, twice.

## Required checks, and what the owner changes

The `Main` ruleset (23968611) requires `check (26)`, `rigger/gate` and `self-hosting` today. None
is dropped. `check (26)` keeps its name and its integration, so the first card needs no settings
change. `main-green` is added.

Owner steps:

1. Write a sound owner marker on this pull request.
2. Mark each implementing card's pull request, since each changes a workflow (`D37` rule 7).
3. Once card 2 has merged and posted `main-green` on an open pull request, add `main-green`,
   pinned to GitHub Actions (integration 15368), to ruleset 23968611's required status checks.

No step adds a secret, a variable, an App permission or an environment.

## Interaction with the PV-U31 cards

- **The commit-time tier.** That card changes what the hooks run (`D29` rule 6). This proposal
  keeps the whole deterministic tier on each pull request, which is what lets the hooks run less
  ("The full suite stays in CI"). The CI job is already named `fast`. Recommendation: that card
  names its tier for the commit, so one word does not name two tiers (spec-style rule 1).
- **The timing conversion.** Moving the host tier to `main` changes what a load-sensitive host test
  costs. Today it fails one pull request; after card 2 it holds every merge. `D42` rule 4's rerun
  absorbs a one-off failure, and the conversion removes the cause. PV-U32's order already puts card
  1 first and the PV-U31 cards next. Card 2 follows the first PV-U31 card.

## Cards

Each card holds at most 30 acceptance items. Each changes `.github/workflows/`, so each is hand
work under PV-U1 and needs the owner's marker.

1. **Card 1 — the pull request needs only `fast`; the slow tiers run hourly on `main`.** `D42`
   rules 1, 2, 3 and 7 without the rerun: the routing change, the hourly cron and its moved-since
   guard, and the recorder filing or commenting on a red main run's card. This alone removes the
   37-minute median wait from every merge. No settings change.
2. **Card 2 — `main-green` holds merges while `main` is red.** Rules 4, 5 and 6: the rerun before
   red, the status on each pull request event and on every open head when a main run settles, and
   the repair route. Then owner step 3.
3. **Card 3 — a release tags a green commit.** Rule 8 in `release.yml`, and `D36` rule 4's new
   condition.

## Out of scope

- **Narrowing to one merge by bisection.** Deferred under `D42`, on the merge rate measured above.
- **A smaller per-pull-request tier.** Not evidenced while `fast` runs beside the judges.
- **Changing `nightly` or the self-hosted runner.** `D29` rule 8 and `D31` govern them unchanged.
- **The commit hook's tier.** The PV-U31 card owns `D29` rule 6.
- **Any engine or gate change.** The hold is a forge rule, and L2 reads it already.

## What it costs

- A defect only the host tier or macOS catches now reaches `main`, and is found up to an hour plus
  a main run later, and once more with the rerun.
- While `main` is red, every merge but a repair waits. The hold is the price of keeping makers'
  baselines green (`AGENTS.md`, "Before you start").
- A flaky host test now costs the whole repository a rerun, not one pull request a round.
- `main-green` carries `check (26)`'s residual: any Actions run here can post it.

## Open questions

1. **Blocking, the owner:** PV-U2 applies `ci:full` after sound verdicts. Under `D42` rule 1 that
   is no longer needed to merge. Recommendation: retire PV-U2, and keep PV-U28 for cards whose
   acceptance names host-tier evidence.
2. **Non-blocking, the owner:** owner step 3 could be made by the coordinator with the owner's
   token. Recommendation: the owner makes it, since `ARCHITECTURE.md` gives the required contexts
   to the owner to provision.
