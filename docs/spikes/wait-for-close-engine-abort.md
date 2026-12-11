<!-- ABOUTME: Records the historical wait-for-close engine abort and the zero-invocation supervision finding for spike #1365. -->
# Wait-for-close engine abort: origin remains unknown

This is the prerequisites-unavailable result for [#1365](https://github.com/williacj/rigger/issues/1365).
The forensic ledger contains **zero target invocations**, including zero aborted or noncredit
invocations. No native collector was launched. The
[coordinator's admission](https://github.com/williacj/rigger/issues/1365#issuecomment-6763514354)
permits this report route only.

## Historical evidence

The incident is [PR #1359](https://github.com/williacj/rigger/pull/1359),
head `bec98585199dbd79be0ef6fb06dcd3d1af67bee5` (H),
[run 42778531425, fast job 129702792317](https://github.com/williacj/rigger/actions/runs/42778531425/job/129702792317).
The job checked out `5779f49533c1a7c2bc1215450a647b9d8fa1e669`; its tree and H's tree are
`a326ecb4566828ba564972d13f2fd6aaad23cb66`. The retained log/triage reports 5,610 tests,
5,600 passed, one failed and nine skipped. These are historical measurements, not this report's
verification results.

The failed world begins at
[H's line 628](https://github.com/williacj/rigger/blob/bec98585199dbd79be0ef6fb06dcd3d1af67bee5/test/verbs-provision.test.mjs#L628):
`given four pullable cards and N 3, where one claimed card`.
The freed-slot world at line 643 is a different test. The first failing sibling-premise
assertion at line 102 expected sibling #20's dispatch.end.exit to be zero and found it absent.

The retained failing world's original verb.json reads:

```json
{"pid":141532,"status":null,"signal":"SIGABRT"}
```

Python extraction from its original trace.jsonl, on 2026-11-10, produced these safe selected
fields. Each close carries the actual recorded run `8e092188-fa23-4207-b9c5-ae822ee32ae5`
and hold `faaf506ce95cb1c27f90559e329ba5e6`:

```text
pid=141944 event=waiter.close record.event=admission.close sequence=53
pid=141975 event=waiter.close record.event=admission.close sequence=45
pid=141944 event=worker.exit code=0 sequence=55
pid=141975 event=worker.exit code=0 sequence=47
pid=141532 event=worker.result child=141975 code=0 signal=null sequence=352
pid=141532 event=worker.result child=141944 code=0 signal=null sequence=353
```

Both siblings succeeded. Missing downstream engine settlement does not establish a failed
waiter. The retained evidence establishes engine termination by SIGABRT; it does not identify
the signal sender or native abort path. A subsequent spawn/settlement interruption is an
explanation consistent with the missing settlement, not an established native cause.
The five passing changed structural predicates neither explain the abort nor exclude indirect
timing or resource effects.

## New local finding and forensic ledger

Read-only inspection used immutable `git show H:<path>` objects. It did not execute H.
The missing prerequisite is an established existing supervisor route that covers escaped groups,
records each terminable process's identity at its start, authenticates that identity before
termination, and returns a bounded closure receipt.

| Inspected source | Observed limitation for this card's required supervisor |
| --- | --- |
| [H's suite launcher](https://github.com/williacj/rigger/blob/bec98585199dbd79be0ef6fb06dcd3d1af67bee5/test/suite.sh#L378) | The reaper takes a separate process group; finish waits for that reaper. An outer PGID timeout alone does not establish closure. |
| [H's reaper census](https://github.com/williacj/rigger/blob/bec98585199dbd79be0ef6fb06dcd3d1af67bee5/test/suite-reaper#L48) and [termination loop](https://github.com/williacj/rigger/blob/bec98585199dbd79be0ef6fb06dcd3d1af67bee5/test/suite-reaper#L220) | Census subprocess calls have no timeout. Targets are discovered after startup; SIGKILL precedes learning their remembered start identity. This is not the required authenticated, recorded-at-start supervision route. |
| [Delivery base's slot wrapper](https://github.com/williacj/rigger/blob/e5e1de6a2ee2da67ff9724c39a640465e977c8d0/tools/coordinator/suite-slot.sh#L85) | Its signal handler addresses the immediate child/group, then waits without a deadline. It supplies no closure receipt for escaped groups. |
| Delivery base's coordinator retry/resume/sweep tools | The retry wrapper records its immediate agent child; the sweep handles workspace removal. No required descendant-supervision route was established in these tools. |

Detached fixture processes are an existing capability; see
[H's fixture helper](https://github.com/williacj/rigger/blob/bec98585199dbd79be0ef6fb06dcd3d1af67bee5/test/process-fixtures.mjs#L373).
The findings above are limited to the inspected routes. They do not establish that no suitable
tool could exist, and they propose no general repair to these tools.

| Ledger field | Result |
| --- | --- |
| Terminal cell | Prerequisites unavailable; origin unknown |
| Forensic target invocations | 0 |
| Native collector, new per-PID shards or forensic shutdown attempt | None |
| Required prospective collection stages | Collection through 480 s; graceful shutdown through 510 s; authenticated force through 540 s; receipt closure by 600 s, including slot wait |
| Why no collection manifest or shutdown receipt exists | The required existing supervision route was not established before launch, so the card's zero-run branch applies |
| Acquisition, instrumentation or setup changes | None: no forensic runtime/tool download, installation, new supervisor, signal handler, core-policy change, fixture change or CI rerun |

The stage values above are the card's prospective resource limits, not measurements of host
performance. No deadline attempt or process-closure success is claimed.

## Capture limits and custody

H's fixture has concurrent engine/waiter writers to a shared trace, publication while capture
continues, and snapshots of a changing event stream. Those are concurrent or partial
observations. Their unproved cross-process ordering and completeness supply no native-origin
credit. The one-writer/no-live-reader description in the card applies only to proposed new
collector-owned per-PID shards; this investigation created none. See
[the publisher and observer](https://github.com/williacj/rigger/blob/bec98585199dbd79be0ef6fb06dcd3d1af67bee5/test/verbs-provision.test.mjs#L129)
and [snapshot write](https://github.com/williacj/rigger/blob/bec98585199dbd79be0ef6fb06dcd3d1af67bee5/test/verbs-provision.test.mjs#L219).

The maker reopened and byte-verified all files listed in the historical retention manifest
using Python `hashlib` on 2026-11-10, including the 182 indexed recovered originals.
The private reviewer handoff supplies the working WSL read route, exact roots and the new
verification index. Those originals remain outside disposable workspaces through final
independent ruling. An inaccessible original receives no evidence credit.

The principal offered byte identities are:

| Original | Bytes | SHA-256 |
| --- | ---: | --- |
| triage-summary.json | 3783 | 9fa24e8ee9d268ccde8241485f78088bd9f47176cc9f3a76398431172fa87ff0 |
| native-receipts-index.json | 10356 | 1cb06d8c98703a26fdc67e79c07a5ff42d47cd1c7b91a9d3055c3a5f6624561b |
| recovered-ci-originals-index.json | 78333 | 42e6ef36e8ea4e99a13f1bba66fabcbb8b06912d29db9f80b60dbbe0454d080b |
| source-identities.json | 1608 | 7e2ad4f7b6ee858de690c14a8953d665e67293a5ea178aaa177533dea8359530 |
| retention-manifest.json | 50580 | 684d4d35ef139b81950a60d1b2bcedfcdd670185b95acc96fd152997fce39421 |
| Failing-world verb.json | 47 | 0cfee12d8c53633f73bb873c582e53349d5f58c9135f698ee8d8b98076e91514 |
| Failing-world trace.jsonl | 886998 | cde12e783ce4f6e70c9ba9c57ad6de45a5459feb7f610f6ca4617c6d39910468 |
| failed-logs-complete stdout | 7762114 | 6238c5305b3c690dd5ba9d4566caf84e8f50c62634f7c87dc5ab7c888151c68b |

These identities support custody; the quoted observations above state what the offered bytes
establish. A file citation or matching hash alone establishes no signal origin.

## Neighboring obligations

The maker reopened the following public bodies on 2026-11-10. Their scopes remain separate:

| Card or PR | Obligation and boundary |
| --- | --- |
| [#1313](https://github.com/williacj/rigger/issues/1313) | Shared harness close/readiness/absence/wait/offline behavior; its named paths exclude this verbs-provision world. |
| [#1314](https://github.com/williacj/rigger/issues/1314) | Suite-wide start/read centralization, including this process surface; it carries no native-abort investigation criterion. |
| [#1317](https://github.com/williacj/rigger/issues/1317) | F4 loop/dispatch conversion; its enumerated paths omit this world despite citing #1216 as an instance. |
| [#1349](https://github.com/williacj/rigger/issues/1349) | Native ending diagnostics for its named once/run/plan synchronous wrappers; this wrapper is outside that scope, and historical cause remains unknown. |
| [Closed #1216](https://github.com/williacj/rigger/issues/1216) | Historical close-premise investigation and repair; this incident's successful actual waiters do not inherit its failed-waiter premise. |
| [Merged PR #1222](https://github.com/williacj/rigger/pull/1222) | Demonstrated unfinished-final-record parser defect and repaired waiter framing. Its controlled witness is not this incident's native-abort evidence. |

This card answers only the uncovered native-origin question, with an explicit unknown.

## Normal report-delivery verification and next action

The original delivery base was `e5e1de6a2ee2da67ff9724c39a640465e977c8d0`, tree
`84a438caecafe548ecf4722bca61322ff8cd3a22`. It is distinct from H.
Before either report file was written, normal `npm test` ran through the genuine shared FIFO
using the existing Node `v26.12.0` and locked dependencies. Its native result was:

```text
PID 565: exit 0, signal null; stdout EOF true, stderr EOF true
tests 5570; pass 5561; fail 0; cancelled 0; skipped 9
```

That is an actual baseline measurement at the delivery base, with unchanged source bytes/modes
before and after. Retained stdout is 7,356,547 bytes, SHA-256
`67af746d1ccb253a9a273d6cbb2adac67313d28afc393038aa414b5f7d8eca58`.
The before/after one-minute load measurements were 0.35 and 6.64.
The owner approved the current delivery base `fce6f3edbe7939deae769c6400f5eaf20b76d139`, tree
`cef24c0019c1dd945c98ea5e02f483154052ca40`. Before carrying the draft forward,
a fresh shared-slot `npm test` on Node v26.12.0 at that base exited 0 with 6539 tests,
6530 passes, 9 skips, zero failures and zero cancellations.

The report's commit hook and final head-bound verification belong to the delivery handoff,
separately from this forensic ledger. Normal checks provide no SIGABRT-origin evidence,
no Node26.13 forensic execution, and no repair credit for the historical failure.

The original deterministic check with the report untracked exited 0. Once the report was
staged, the normal commit hook exited 1 on “every tracked spike report is a checked document
that no path exemption covers”. The report lacked its strict registration. The renewed
admission adds that entry to `doc-references.json`; the report and journal are the only
other changed paths. There is no affected host boundary for these changes.
Supported-host/macOS proof and required PR checks remain unproved until appropriate CI supplies
them; a local Linux baseline is not that proof. This report clears no historical or
current-source red and completes none of the neighboring TQ work.

The smallest next action is to retain the unknown and have this zero-run report independently
judged. A further native investigation first needs an author-admitted existing supervision
route meeting the recorded-at-start authentication and bounded escaped-group closure contract.
Evidence demonstrating such a route would reverse the recommendation to refrain from a target
launch. Any new supervisor, wider experiment, host setup or repair needs a further grant.
