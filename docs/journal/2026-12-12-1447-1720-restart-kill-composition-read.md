<!-- ABOUTME: Records why three restart-kill host tests gained one forge read before the restart's first L3 dispatch, after #1656's composition read, with the trace and the runs that prove it. -->
# The restart's maker is composed from a forge read first

PR #1686 (#1656) made L2 read the card's issue timeline where L3 composes each maker. That read is
a forge read under the maker's dispatch id, recorded before L3 dispatches the maker. Three host
tests in `test/restart-kill.test.mjs` expected the restart's own events to start with `L3 dispatch`,
so they failed on `main` once the host tier ran them:
- R1, `:267`, through `rigger once`;
- R2, `:270`, through `rigger run`;
- R3, `:520`, the child's kill.

PR #1686 ran only the `fast` tier under `D42` rule 1, which is why `main` saw this first.

## The call that makes the extra event

The extra `L0 call.end` records `readIssueTimeline`. The chain at `fcfd9975`:

1. L3 awaits `l2.composed(card, answer.maker, makerId, …)` at `src/scheduling/loop.mjs:963`, under
   the maker's dispatch id. That is before `dispatchRole` records `L3 dispatch` at
   `src/scheduling/loop.mjs:662`.
2. `composed`, at `src/workflow/transitions.mjs:578`, builds its reader with that dispatch id and
   calls `timelineOf` at `:580`.
3. `timelineOf` calls `reads.readIssueTimeline(number)` at `src/workflow/escalation.mjs:223`.
4. That is the read side's `readIssueTimeline`, at `src/substrate/forge/read.mjs:792`.

## Why the read stays where it is

The architect ruled (1720#issuecomment-7659484210) that the read must stay where it is. It rests on
two of #1656's items. Each maker is given the answers its composition read holds. The
`escalation.answers` naming the dispatch is recorded from that read before L3 dispatches the maker.
So the fix is in the test. `assertOneMakerOfItsOwn`'s expected sequence at `:217` gains one
`L0 call.end` before `L3 dispatch`. Four added lines then assert that this first event has `system`
`forge`, `side` `read` and the same dispatch id as the `L3 dispatch`. They check those three fields
and nothing more, so another forge read under the same dispatch id in that place would also pass.

## The runs

Each run was on Darwin arm64 with Node 26.13.0, through the laptop's `tools/coordinator/suite-slot.sh`,
under a `timeout` bound.

**The host file at `fcfd9975`,** before the change, with
`npm run test:host -- test/restart-kill.test.mjs`. It exited 1:

```
ℹ tests 23
ℹ pass 20
ℹ fail 3
test at test/restart-kill.test.mjs:267:1
test at test/restart-kill.test.mjs:270:1
test at test/restart-kill.test.mjs:520:1
```

**The host file at the change, `32aa4a1c`,** with the same command. It exited 0:

```
ℹ tests 23
ℹ pass 23
ℹ fail 0
```

**The guarded mutation,** with `npm run mutation:receipt` at `32aa4a1c`.
- The anchor `{ system: 'forge', side: 'read', dispatch: dispatched.dispatch }` was found once and
  given `side: 'repository-write'`.
- The receipt ran the file in the host tier: unmutated, 23 tests and 23 pass; mutated, exit 1 with
  20 pass and 3 fail.
- R1, R2 and R3 each failed on that assertion:

```
+ actual - expected

  {
    dispatch: 'd-3d401c20-5396-4426-a75d-0bd92438ac82',
+   side: 'read',
-   side: 'repository-write',
    system: 'forge'
  }
```

  The receipt's status was `killed`. Its preimage, before-run and after-run hashes all agreed, so the
  source was restored.

**The revert proof** restored line 217 alone to its `fcfd9975` text at `32aa4a1c`, keeping the added
assertion. The host file exited 1, with 23 tests, 20 pass and 3 fail. R1, R2 and R3 (`:271`, `:274`
and `:524` in that tree) each failed on the expected sequence:

```
+ actual - expected
+   'L0 call.end',
```

**`npm test` at `32aa4a1c`** exited 0:

```
ℹ tests 6727
ℹ pass 6725
ℹ fail 0
ℹ todo 2
```

The two todo are `loop-world`'s expected backstop diagnostics.
