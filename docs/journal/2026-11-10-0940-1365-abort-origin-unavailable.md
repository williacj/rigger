<!-- ABOUTME: Records spike #1365's zero-invocation finding and the boundary between historical evidence and report-delivery checks. -->
# #1365: wait-for-close engine abort remains unexplained

The [report](../spikes/wait-for-close-engine-abort.md) preserves the historical engine SIGABRT
and the successful sibling close/zero-exit observations. Missing engine settlement does not
establish a failed waiter or a native signal origin.

The inspected slot/reaper routes did not establish this card's required recorded-at-start,
authenticated supervision of escaped groups within its shutdown budget. The admitted result
therefore used zero forensic invocations. No diagnostic runtime or tool was acquired, and no
supervisor or fixture was changed. This finding is limited to the inspected routes.

The original report delivery started from recorded base
`e5e1de6a2ee2da67ff9724c39a640465e977c8d0`, separately from historical H
`bec98585199dbd79be0ef6fb06dcd3d1af67bee5`. Before edits, the genuine-FIFO deterministic
baseline exited 0: tests 5570, pass 5561, fail 0, cancelled 0, skipped 9.
Its Node26.12 result supplies no forensic-origin credit.

The owner later approved `fce6f3edbe7939deae769c6400f5eaf20b76d139` as the delivery base.
Fresh shared-slot `npm test` at that base exited 0 before the draft was carried forward,
with 6530 passes, 9 skips, zero failures and zero cancellations.

The historical originals and normal native capture receipts remain privately readable outside
disposable workspaces through final independent ruling. The next action is independent review
of the report; a new native attempt needs an admitted compliant supervision route first.
