ABOUTME: Proposal moving CI's slow tiers from each pull request to an hourly run on main.

# When CI runs the slow tiers

This is the architect's proposal for the owner's ruling PV-U32 on #1542, carried by card #1635 and
narrowed under PV-K29. The owner ratifies it by a sound owner marker on its pull request. It
proposes `D42` and changes no other binding document. It adds no requirement row.

## The problem, and its measurement

A pull request into `main` that takes the route the owner's `ci:full` label selects waits for that
route's slow jobs. `.github/workflows/ci.yml` owns which route each pull request takes. PV-U2 has
the label applied once a pull request's judges rule sound, so that run falls after the verdicts.

One figure, measured on 2026-12-08:

- **Window:** `ci.yml` runs created from 2026-12-01T03:00Z up to 2026-12-08T03:00Z. `main` stood at
  `dec1a544` at the window's end.
- **Runs:** `gh run list --workflow ci.yml --created '>=2026-11-30' --limit 1000`, filtered to that
  window.
- **Jobs:** `gh run view <id> --attempt 1 --json jobs` for each run.
- **Cohort:** the `pull_request` runs whose `full_host` job concluded `success` or `failure`, and
  whose `check (26)` job completed.
- **Duration:** from the run's `createdAt` to its `check (26)` job's `completedAt`.

| Runs in the cohort | Median duration, minutes |
|---|---|
| 31 | 37.8 |

## What is proposed

The rules are `D42`'s, in `docs/spec/decisions/D42.md`:

1. A pull request into `main` needs `fast` for `check (26)`, and none of `full_ordinary`,
   `full_host` or `demo`.
2. Those three jobs run hourly at `main`'s head, where it moved since the last such run.
3. A main run with a failed job opens a card labelled `main-run`, or comments on the open one.

The `main-green` merge hold with its repair route, the rerun and settlement rules, and the release
guard are deferred. `D42`'s deferred table names the evidence that returns each one.

### Where each piece lives

- **All three rules** live in `.github/workflows/ci.yml`, which is no layer and already owns
  routing (`D29` rule 7).
- **Rule 3's card** comes from the `host-record` job's filing step, extended to take a main run.
  The card that implements rule 3 creates the `main-run` label. The coordinator places the card on
  the board.
- **No extension point.** No card names a consumer whose CI runs on a cadence (`AGENTS.md`, "How we
  work").

## Owner steps

1. Write a sound owner marker on this pull request.
2. Mark each implementing card's pull request, since each changes a workflow (`D37` rule 7).

No ruleset, secret, variable, App permission or environment changes.

## Interaction with the PV-U31 cards

- **The commit-time tier.** That card changes what the hooks run (`D29` rule 6). This proposal
  keeps `fast` on each pull request. The CI job is already named `fast`, so that card should name
  its tier for the commit (spec-style rule 1).
- **The timing conversion.** A load-sensitive host test now fails a main run rather than one pull
  request, and rule 3 opens a card for it. The conversion removes that cause.

## Cards

Each card holds at most 30 acceptance items. Each changes `.github/workflows/`, so each is hand
work under PV-U1 and needs the owner's marker.

1. **Card 1 — a pull request into `main` needs only `fast`.** `D42` rule 1. This alone removes the
   slow jobs' run from every merge. Until card 2 merges, only the daily `nightly` runs the host tier
   on `main`.
2. **Card 2 — the hourly main run, and its card.** `D42` rules 2 and 3.

## Out of scope

- **Everything in `D42`'s deferred table.** Each waits for evidence from rules 1 to 3.
- **Changing `nightly` or the self-hosted runner.** `D29` rule 8 and `D31` govern them unchanged.
- **The commit hook's tier.** The PV-U31 card owns `D29` rule 6.
- **Any engine or gate change.**

## What it costs

- A defect only the slow jobs catch now reaches `main`, and a main run finds it up to an hour or so
  after its merge.
- Nothing holds merges while that failure stands. Later merges can land on it until its card's
  repair merges.
- A flaky slow-tier test opens or comments on a card, where before it failed one pull request.

## Open question

**Blocking, the owner:** PV-U2 applies `ci:full` after sound verdicts. Under `D42` rule 1 that is
no longer needed to merge. Recommendation: retire PV-U2, and keep PV-U28 for cards whose
acceptance names host-tier evidence.
