<!-- ABOUTME: Records #1705's live evidence that hourly main runs post the ci/main-run marker, skip a marked head, and record a failed slow job on a main-run issue. -->
# Live hourly main runs mark a head, skip a marked head, and record a failure

PR #1680 merged at `2026-12-12T02:08:09Z`. GitHub fires this repository's hourly entry rarely.
Measured with `gh run list --workflow ci.yml --branch main --event schedule`, read at
`2026-12-14T10:58Z`, it lists six `schedule` runs created since the merge. Two of them are the
daily run, whose `nightly` ran (49005814570, 49138049956). The last row predates the merge:

```
49269507997	2026-12-14T10:52:30Z	success	74c9337a333f332918e52acc5fc98ca104ed4584
49175652070	2026-12-13T22:57:29Z	success	74c9337a333f332918e52acc5fc98ca104ed4584
49138049956	2026-12-13T17:04:13Z	failure	d7cce1d3aca2538805bb32819f1819db60971456
49079126672	2026-12-13T06:55:39Z	failure	624dfa5ad27a6f181039f8365d8e9a7be61d982d
49005814570	2026-12-12T17:46:27Z	failure	fcfd99759990610e9a1c063c8ead3f9bf0159c4d
49001150565	2026-12-12T17:01:37Z	failure	fcfd99759990610e9a1c063c8ead3f9bf0159c4d
48854024378	2026-12-11T19:03:16Z	failure	b60ae6e202ac7bdc4802e050157da5affc35ae00
```

The three runs cited below are `schedule` runs at `run_attempt` 1, so none was dispatched by hand
or rerun. All quotes from them, their event commits and #1719 were read again at
`2026-12-15T21:24Z` and had not changed. By then the listing held two later runs. Run 49362349793
is a daily run, whose `nightly` ran. Run 49500823485 is an hourly run whose slow jobs all
succeeded. Neither is the first run, the skip run or the failing run. Each jobs quote is a `--jq` projection of `gh run view <id> --json
conclusion,jobs` that keeps each job's name, conclusion, completion time and URL. Each statuses
quote projects `gh api repos/williacj/rigger/commits/<sha>/statuses` the same way.

## The first run, which is also the failing run

[Run 49001150565](https://github.com/williacj/rigger/actions/runs/49001150565) is the earliest
qualifying run, and its three slow jobs each concluded. Two of them failed, so it is also the
failing run.

```
$ gh run view 49001150565 --json event,headBranch,createdAt
{"createdAt":"2026-12-12T17:01:37Z","event":"schedule","headBranch":"main"}
$ gh api repos/williacj/rigger/actions/runs/49001150565 --jq .run_started_at
2026-12-12T17:01:37Z
$ gh run view 49001150565 --json conclusion,jobs --jq '.conclusion, (.jobs[] | [.name, .conclusion, .completedAt, .url] | @tsv)'
failure
plan	success	2026-12-12T17:01:51Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150717951377
full_host	failure	2026-12-12T17:59:26Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150718027607
full_ordinary	failure	2026-12-12T18:15:17Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150718027676
demo	success	2026-12-12T17:02:37Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150718027687
cancel_superseded	skipped	2026-12-12T17:01:51Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150718029704
nightly	skipped	2026-12-12T17:01:51Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150718029771
fast	skipped	2026-12-12T17:01:51Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150718029901
macOS smoke (26)	skipped	2026-12-12T17:01:51Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150718030046
main-run-mark	success	2026-12-12T18:15:23Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150742553230
host-record	success	2026-12-12T18:15:33Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150742553357
(github.event_name == 'pull_request' && github.base_ref != 'main') && 'broad deferred (26)' || 'check (26)'	skipped	2026-12-12T18:15:17Z	https://github.com/williacj/rigger/actions/runs/49001150565/job/150742555104
```

The event commit's statuses were taken at `2026-12-12T17:06:20Z`, after the run had started and
before it ended. That quote is `[]`. It cannot be taken again, and no item rests on it alone: the
second quote lists every status with its `created_at`. The second quote was taken at `2026-12-14T10:58Z`, after
the run ended at `2026-12-12T18:15:34Z` (its `updated_at`). It holds one status:

```
$ gh api repos/williacj/rigger/commits/fcfd99759990610e9a1c063c8ead3f9bf0159c4d/statuses --jq '[.[] | {context, state, created_at, target_url, description}]'
[
  {
    "context": "ci/main-run",
    "created_at": "2026-12-12T18:15:21Z",
    "description": "full_ordinary failure, full_host failure, demo success",
    "state": "failure",
    "target_url": "https://github.com/williacj/rigger/actions/runs/49001150565"
  }
]
```

No `ci/main-run` status was created before the run started. The only one, a `failure`, was
created at `18:15:21Z`, after the run started at `17:01:37Z`. Its `target_url` is the run's URL.
Its state is `failure` and not `success`, matching the two slow jobs that failed.

The slow jobs that failed are
[`full_host`](https://github.com/williacj/rigger/actions/runs/49001150565/job/150718027607) and
[`full_ordinary`](https://github.com/williacj/rigger/actions/runs/49001150565/job/150718027676).
The record is [#1719](https://github.com/williacj/rigger/issues/1719), "Main run failed",
labelled `main-run` and opened at `2026-12-12T18:15:30Z`. Its body reads:

```
## Main run failure

Run: https://github.com/williacj/rigger/actions/runs/49001150565
Commit: fcfd99759990610e9a1c063c8ead3f9bf0159c4d
Failed: `full_ordinary`, `full_host`

<!-- main-run-record {"repository":"williacj/rigger","runId":49001150565} -->
```

It names the run's URL and the event commit's 40-character SHA. Its `Failed:` line names
exactly the two slow jobs that concluded `failure`. The PM triaged the failures as one
regression (#1720) and load or timing flakes (#1721). None of them is a defect in the marking or
recording wiring.

Run 49079126672, at `624dfa5a`, later failed the same two jobs. Its record landed as a comment
on #1719 (1719#issuecomment-7668718521), with no second issue opened. That is the row #1676
calls F3. No item cites it.

## The run that posted the skipped head's marker

[Run 49175652070](https://github.com/williacj/rigger/actions/runs/49175652070) tested
`74c9337a`. All three slow jobs succeeded, `main-run-mark` posted a `success` marker, and
`host-record` was skipped (#1676's K1 and F1). The run ended at `2026-12-14T00:17:17Z`, its
`updated_at`; its last job completed at `00:17:16Z`.

```
$ gh run view 49175652070 --json event,headBranch,createdAt
{"createdAt":"2026-12-13T22:57:29Z","event":"schedule","headBranch":"main"}
$ gh api repos/williacj/rigger/actions/runs/49175652070 --jq .run_started_at
2026-12-13T22:57:29Z
$ gh run view 49175652070 --json conclusion,jobs --jq '.conclusion, (.jobs[] | [.name, .conclusion, .completedAt, .url] | @tsv)'
success
plan	success	2026-12-13T22:57:45Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276447815
full_ordinary	success	2026-12-14T00:16:40Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276533934
full_host	success	2026-12-14T00:06:52Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276533944
demo	success	2026-12-14T00:17:08Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276533960
nightly	skipped	2026-12-13T22:57:45Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276535241
cancel_superseded	skipped	2026-12-13T22:57:45Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276535516
macOS smoke (26)	skipped	2026-12-13T22:57:45Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276535660
fast	skipped	2026-12-13T22:57:45Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151276535765
main-run-mark	success	2026-12-14T00:17:16Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151303182873
(github.event_name == 'pull_request' && github.base_ref != 'main') && 'broad deferred (26)' || 'check (26)'	skipped	2026-12-14T00:17:08Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151303184674
host-record	skipped	2026-12-14T00:17:08Z	https://github.com/williacj/rigger/actions/runs/49175652070/job/151303185153
```

## The skip run

[Run 49269507997](https://github.com/williacj/rigger/actions/runs/49269507997) fired on
`74c9337a`, with `main` unmoved since run 49175652070. It was created at `10:52:30Z`, after
that run ended at `00:17:17Z`. The event commit's marker was created at `00:17:13Z`, before the
skip run started at `10:52:30Z`.

```
$ gh run view 49269507997 --json event,headBranch,createdAt
{"createdAt":"2026-12-14T10:52:30Z","event":"schedule","headBranch":"main"}
$ gh api repos/williacj/rigger/actions/runs/49269507997 --jq .run_started_at
2026-12-14T10:52:30Z
$ gh api repos/williacj/rigger/commits/74c9337a333f332918e52acc5fc98ca104ed4584/statuses --jq '[.[] | {context, state, created_at, target_url, description}]'
[
  {
    "context": "ci/main-run",
    "created_at": "2026-12-14T00:17:13Z",
    "description": "full_ordinary success, full_host success, demo success",
    "state": "success",
    "target_url": "https://github.com/williacj/rigger/actions/runs/49175652070"
  }
]
$ gh run view 49269507997 --json conclusion,jobs --jq '.conclusion, (.jobs[] | [.name, .conclusion, .completedAt, .url] | @tsv)'
success
plan	success	2026-12-14T10:52:48Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151583821077
demo	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584001210
cancel_superseded	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584001311
nightly	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584001356
full_ordinary	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584001391
host-record	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584001721
macOS smoke (26)	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584001794
full_host	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584002017
fast	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584002379
(github.event_name == 'pull_request' && github.base_ref != 'main') && 'broad deferred (26)' || 'check (26)'	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584002390
main-run-mark	skipped	2026-12-14T10:52:49Z	https://github.com/williacj/rigger/actions/runs/49269507997/job/151584003147
```

`plan` succeeded. `full_ordinary`, `full_host` and `demo` were skipped, as were `main-run-mark`
and `host-record`, and the run concluded `success`. In every cited run, `nightly` concluded
`skipped`.

## What this taught

The hourly entry fired four times in the 56 hours from the merge to `10:52Z` on 2026-12-14,
against about 56 expected. Those four are 49001150565, 49079126672, 49175652070 and
49269507997. The first came 15 hours after the merge, and the gaps between them were 14, 16
and 12 hours. A skip therefore needed `main` to stay put across a whole gap, which it did once.

A head that `main` leaves before the next fire is never tested by a main run. Over the same 56
hours, `git log --first-parent origin/main` lists 11 merges after PR #1680's, and main runs
tested three of those heads: `fcfd9975`, `624dfa5a` and `74c9337a`.
