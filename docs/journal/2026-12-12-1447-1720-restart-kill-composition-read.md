<!-- ABOUTME: Records why three restart-kill host tests gained one forge read before the restart's first L3 dispatch, after #1656's composition read. -->
# The restart's maker is composed from a forge read first

PR #1686 (#1656) made L2 read the card's issue timeline where L3 composes each maker. That read is
a forge read under the maker's dispatch id, recorded before L3 dispatches the maker. Three host
tests in `test/restart-kill.test.mjs` expected the restart's own events to start with `L3 dispatch`,
so they failed on `main` once the host tier ran them.

The architect ruled (1720#issuecomment-7659484210) that the read must stay where it is: #1656 has
each maker given the answers its composition read holds, and the `escalation.answers` naming the
dispatch is recorded from that read before L3 dispatches it. So the fix is in the test.
`assertOneMakerOfItsOwn` now expects one `L0 call.end` before `L3 dispatch`. It also asserts that
event is a forge read under the same dispatch id, so no other call can stand in for it.

PR #1686 ran only the `fast` tier under `D42` rule 1, which is why `main` saw this first.
