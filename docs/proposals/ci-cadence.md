ABOUTME: Proposal moving CI's slow tiers from each pull request to an hourly run on main.

# When CI runs the slow tiers

This is the architect's proposal for the owner's ruling PV-U32 on #1542, carried by card #1635.
The owner ratifies it by a sound owner marker on its pull request. It proposes `D42`, an amendment
to `D36` rule 4, and one line of `ARCHITECTURE.md`. It adds no requirement row.

## How CI routes a pull request today

These facts are read from `.github/workflows/ci.yml` at `dec1a544`, in its `policy` function and
its `check` job.

- A pull request into `main` that changes only journal entries takes the fast route, and
  `check (26)` passes once `plan`, `fast` and `cancel_superseded` succeed.
- Every other pull request into `main` takes the deferred route. Its aggregate is named
  `broad deferred (26)`, so the required `check (26)` is absent and the pull request cannot merge.
- The owner's `ci:full` label moves it to the broad route. That route runs `full_ordinary` and
  `full_host`. It also runs `demo`, except where every changed file is a journal entry or
  `test/package-budget.test.mjs`. `check (26)` then passes once each required job succeeds.
- A pull request into another base takes the fast route, and its aggregate is named
  `broad deferred (26)`.
- PV-U2 applies `ci:full` once a pull request's judges rule sound. PV-U28 also applies it at the
  maker's first handoff for cards whose evidence is host-tier, where it runs beside the judges.

So, outside the journal-only and host-tier cases, the broad route's run starts after the sound
verdicts, and the merge waits for it.

## The measurements

Each figure below is a measurement, taken on 2026-12-08.

- **Runs:** `gh run list --workflow ci.yml --created '>=2026-11-30' --limit 1000`, keeping the 153
  runs created from 2026-12-01T03:00Z up to 2026-12-08T03:00Z.
- **Jobs:** `gh run view <id> --attempt 1 --json jobs` for each of those runs, so a rerun's
  attempts are not counted.
- **Executions:** jobs whose first-attempt conclusion is `success` or `failure`. Skipped and
  cancelled jobs are counted beside them but not timed.
- **Duration:** a job's `completedAt` less its `startedAt`, in minutes.
- **Median:** the middle value, or the mean of the two middle values for an even count.
- **90th percentile:** the value at position ⌈0.9·n⌉ of the ascending list, counting from 1.

| Job, first attempt | Event | Executions | Cancelled | Median min | 90th pct min |
|---|---|---|---|---|---|
| `fast` (whole deterministic tier, Linux, and the lints) | `pull_request` | 124 | 1 | 10.9 | 13.9 |
| `full_ordinary` (deterministic tier, macOS) | `pull_request` | 31 | 2 | 21.4 | 23.1 |
| `full_host` (host tier, macOS) | `pull_request` | 31 | 2 | 35.5 | 41.3 |
| `demo` | `pull_request` | 31 | 2 | 1.6 | 1.9 |
| `nightly` (self-hosted) | `schedule` | 6 | 0 | 31.5 | 32.8 |

**Broad-route run time.** This cohort is the `pull_request` runs whose `full_host` executed, and
whose `check (26)` completed. It holds 31 runs on 23 branches. From the run's `createdAt` to the
completion of its `check (26)`, the median was 37.8 minutes and the 90th percentile 51.5. That is
the run's duration, not a measured wait after verdicts. Where PV-U2 starts it after the verdicts,
the whole duration falls after them.

**Merges.** `TZ=UTC git log --first-parent --merges dec1a544`, over the same window, counts 21
merges into `main`. They fall in 16 distinct UTC clock hours, and no hour holds more than two.

PV-U23 records a cost beyond the duration: #1554's round 13 came from a hosted-runner difference
that the broad route surfaced only after the verdicts.

## What is proposed

```mermaid
flowchart LR
  subgraph PR["Each pull request into main (proposed)"]
    F["fast: deterministic tier + lints"] --> C["check (26)"]
    G["rigger/gate, self-hosting"]
    M["main-green"]
  end
  subgraph Main["main (proposed)"]
    H["hourly, if main moved: full_ordinary, full_host, demo"] -->|"fails, rerun fails"| R["card filed; main-green fails on every open PR"]
    H -->|passes| OK["main-green succeeds on every open PR"]
    N["daily self-hosted nightly: unchanged"]
  end
  R -. "repair PR's broad route passes against main's current head" .-> M
```

The rules are `D42`'s, in `docs/spec/decisions/D42.md`. In short:

1. A pull request requires `plan`, `fast` and `cancel_superseded`, and `check (26)` admits it on
   those.
2. The slow tiers run hourly on `main`'s head, where it has moved or its last attempt there ended
   incomplete.
3. A main run settles green on an attempt whose three jobs all succeed. It settles red on a second
   failed attempt at the same commit. A cancelled or otherwise incomplete attempt settles nothing.
4. A required status, `main-green`, holds every merge while `main` is red. CI posts it again on
   every open head when a main run settles and when `main` moves.
5. A repair merges through `main-green` once its own broad route passes against `main`'s current
   head. That proof goes stale when `main` moves.
6. A red main run files one card. Every item of the card's fixed acceptance is provable at the
   repair's pull request, before it merges. CI comments the next main run's result on the card.
7. The owner tags a release at a commit a green main run tested, and the release workflow opens no
   promotion otherwise.

### Where each piece lives

- **The cadence, the main run, `main-green` and the filed card** live in
  `.github/workflows/ci.yml`, which is no layer. It already owns routing (`D29` rule 7). Its
  `host-record` job files a `host-tier` card today, but only for a scheduled `nightly` host-tier
  failure with the evidence that job records. Rule 7's filer takes a main run's jobs as its input.
- **The hold** is a required status on the forge, not a refusal in the gate. The gate's rule never
  decides which checks count, and the engine's merge decision already reads every check the base
  branch's rules require (`ARCHITECTURE.md`, "The gate"). One required context binds the engine's
  lane and a person alike, and L2 changes nothing.
- **No extension point.** No card names a consumer whose CI runs on a cadence, so this adds none to
  the forge adapter (`AGENTS.md`, "How we work"). A consumer asking for it reverses that.
- **The release condition** is the owner's check before publishing. `release.yml` starts only once
  a release is published, so it carries the later guard alone, under `D36` rule 4.

### What changes from the coordinator's shape

- **Each pull request keeps the whole deterministic tier, not a smaller fast tier.** `fast` runs
  beside the judges, with a median of 10.9 minutes. Assumption: a judge's round takes longer, so
  `fast` adds nothing to the wait. A sample where sound verdicts routinely land before `fast`
  completes falsifies it, and moves the PV-U31 commit tier onto the pull request.
- **The hourly run carries the slow tiers, not the deterministic tier.** `fast` already runs the
  deterministic tier per pull request and on each push to `main`.
- **The daily macOS host run already exists.** `nightly` runs on the self-hosted runner at 03:00 and
  is unchanged.
- **Bisection is deferred.** The measured window held at most two merges in any clock hour. A red
  main run names every merge since the last green one, which can span several hours, so the window
  bounds nothing. By judgment, most red runs will name one or two merges, and `D42`'s deferred
  table returns bisection when a filed card names three or more, twice.

## Required checks, and what the owner changes

The `Main` ruleset (23968611) requires `check (26)`, `rigger/gate` and `self-hosting` today. None
is dropped. `check (26)` keeps its name and its integration, so no card before the hold needs a
settings change. `main-green` is added once card 3 has posted it.

Owner steps, in order:

1. Write a sound owner marker on this pull request.
2. Mark each implementing card's pull request, since each changes a workflow (`D37` rule 7).
3. After card 3 has merged, and a main run has settled after that merge, confirm `main-green`
   stands on every open pull request into `main`. Then add `main-green`, pinned to GitHub Actions
   (integration 15368), to ruleset 23968611's required status checks.
4. Before publishing each release, confirm a main run settled green at the commit to be tagged.

Until step 3, `main-green` is posted but binds nothing. No step adds a secret, a variable, an App
permission or an environment.

## Interaction with the PV-U31 cards

- **The commit-time tier.** That card changes what the hooks run (`D29` rule 6). This proposal
  keeps the whole deterministic tier on each pull request, which is what lets the hooks run less
  ("The full suite stays in CI"). The CI job is already named `fast`. Recommendation: that card
  names its tier for the commit, so one word does not name two tiers (spec-style rule 1).
- **The timing conversion.** Moving the host tier to `main` changes what a load-sensitive host test
  costs. Today it fails one pull request; after card 3 it holds every merge. `D42` rule 4's rerun
  absorbs a one-off failure, and the conversion removes the cause. Card 3 follows the first PV-U31
  card.

## Cards

Each card holds at most 30 acceptance items. Each changes `.github/workflows/`, so each is hand
work under PV-U1 and needs the owner's marker. They merge in this order.

1. **Card 1 — a pull request needs only `fast`.** `D42` rules 1 and 2: the routing change alone.
   This removes the broad route's run from every merge it held back. No settings change. Until card
   2 merges, only the daily `nightly` runs the host tier on `main`, and its existing recorder files
   its failures.
2. **Card 2 — the main run settles and files its card.** Rules 3, 4 and 7: the hourly cron with its
   guard, the rerun, settlement, the filed card with its fixed acceptance, and the comment after
   the repair. A failed attempt is never filed before its rerun fails.
3. **Card 3 — `main-green` holds merges while `main` is red.** Rules 5 and 6: the status at each of
   its three moments, and the repair proof bound to `main`'s current head. Then owner step 3.
4. **Card 4 — the release guard.** Rule 8's half in `release.yml`, under `D36` rule 4's new
   condition. It can merge any time after card 2.

## Out of scope

- **Narrowing to one merge by bisection.** Deferred under `D42`.
- **A smaller per-pull-request tier.** Not evidenced while `fast` runs beside the judges.
- **Changing `nightly` or the self-hosted runner.** `D29` rule 8 and `D31` govern them unchanged.
- **The commit hook's tier.** The PV-U31 card owns `D29` rule 6.
- **Any engine or gate change.** The hold is a forge rule, and L2 reads it already.

## What it costs

- A defect only the host tier or macOS catches now reaches `main`. It is found one main run later,
  and one more after the rerun.
- While `main` is red, every merge but a repair waits. The hold is the price of keeping makers'
  baselines green (`AGENTS.md`, "Before you start").
- A repair must rerun its broad route each time `main` moves while it waits.
- A flaky host test now costs the whole repository a rerun, not one pull request a round.
- `main-green` carries `check (26)`'s residual: any Actions run here can post it.
- Between a move of `main` and the next posting, a merge can pass on an earlier `main-green`.
- The owner gains one check before each release.

## Open questions

1. **Blocking, the owner:** PV-U2 applies `ci:full` after sound verdicts. Under `D42` rule 1 that
   is no longer needed to merge. Recommendation: retire PV-U2, and keep PV-U28 for cards whose
   acceptance names host-tier evidence.
2. **Non-blocking, the owner:** owner step 3 could be made by the coordinator with the owner's
   token. Recommendation: the owner makes it, since `ARCHITECTURE.md` gives the required contexts
   to the owner to provision.
