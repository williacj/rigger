<!-- ABOUTME: Records how card 1704 made the next make refuse a kept judge-added head through any root spelling and after SIGTERM, proved the exit writer's escaping, and holds the card's evidence. -->
# A kept judge-added head is refused through any root spelling and after SIGTERM

## What changed and why

The next make matched a kept `head` by the literal spelling of its path (`judgeChecked`,
`src/execution/workspace.mjs`). A root reached through a symbolic link, or spelled in another
case on a volume that folds case, gave another spelling, so the kept head was admitted and
replaced. Each kept tree now records, when L1 keeps it, its device and inode and its real path
(`keptIn`). The check takes a kept entry whose device and inode match, then compares the real path
the entry recorded. Round 1 resolved the recorded spelling at the next make instead, and the
reviewer showed that misses once the symbolic link the first make used is gone. An entry from an
older record, with no real path, is resolved as before.

A tree whose real path cannot be read, such as a `head` the judge replaced with a symbolic link to
nothing or to itself, is named without a real path. Round 2 let that read throw out of the naming,
which, both round-2 judges showed, aborted the sweep and so the dispatch's end. At the next make, a
kept entry with no real path whose named path cannot be resolved either is matched by its device
and inode alone, since L1 cannot show it is another tree.

On Rigger's exit, L1 named only the judge's directory, with no device and inode for a head the
judge had replaced, so the next make replaced it. Under the architect's round-1 placement ruling
on PR #1734, both of `dispatch`'s exit steps now call `keptOnExit` (`src/execution/run.mjs`). It
builds the kept entries from that dispatch's own listing: the directory, and each of `main` and
`head` whose identity moved since the listing (`changedTreesKept`, which reads only those two
trees and asks no git). It hands those same entries to the stderr writer, `printLeft`, which only
renders them, and back to `dispatch` for `dispatch.end`. Round 1 had the writer list the whole
directory again through a path-keyed map. Both judges showed an unrelated leftover disappearing
during that listing dropped the head. The map and the second listing are gone, so the baseline
lives as long as the dispatch does.

The architect's round-2 finding was that the baseline itself could be missing: an unrelated leftover
disappearing while L1 listed the directory before the dispatch failed that listing, which then held
no tree identities. `listJudgeDirectory` now reads what identifies `main` and `head` first and keeps
it when the rest of the listing fails. The same class reaches the sweep: wherever it removes nothing
and names only the directory, because the listing failed, the directory was no longer the one
listed, or it changed while git was asked, it now also names each of `main` and `head` the judge
changed (`changedTreesKept`). A tree no longer there is not named.

Two grants the card's author added for round 2 carry the edits that placement needs:

- G4 moves `test/network-boundary.test.mjs`'s `dispatch` pin (`text`, `start`) and the `line` of
  each `src/execution/run.mjs` reviewed site to the head. A field-by-field comparison of the
  diff shows 32 entries changed in `line` alone and the `dispatch` pin in `start` and `text`
  alone.
- G5 adds `export function changedTreesKept() {}` to `test/worktrees.test.mjs`'s export stub.

The new import of `changedTreesKept` sits below `dispatch`, since the pin also holds `dispatch`'s
statement position, which G4 does not move.

The exit route reaches E3 of "Endings" by equivalence, as the card says: `src/substrate/process.mjs`
installs one listener for every signal in `HANDLED`.

## Tests, and the defect each catches

Deterministic, in `test/judge-leftovers-sweep.test.mjs`:

- "L1 refuses a judge's directory whose head the judge replaced and its sweep kept, before any git
  call, where the root it was kept under and the root it is made under are spelled differently,
  and where the spelling it was kept under is gone": rows S1, S2 and S3. Each row lists the
  directory and has `judgeSwept` keep the replaced head through the first spelling, as the
  product does. S2 then moves its symbolic link away before the make under the root itself. It
  catches a kept path matched by its spelling (R3), and a kept tree that records no real path
  (R4). Round 2's separate removed-link test is folded into S2. S3 skips, saying so, on a volume
  that does not fold case.
- "on Rigger's exit L1 writes to standard error the judge's directory and the head the judge
  replaced, ...": it runs `keptOnExit`. An unrelated leftover disappears as the exit first reads a
  path in the judge's directory. The test captures every write to descriptor 2, compares those
  bytes with a literal, and hands the entries to `judgeChecked`, which must refuse the head. A
  second call with standard error refusing the write must answer the same entries.
  - Round 3 adds a directory whose pre-dispatch listing fails because an unrelated leftover
    disappears as the listing reads its entries. On that directory, `keptOnExit` and `judgeSwept`
    must each still name the replaced head so that the next make refuses it.
  - It catches an unescaped write (R1), an exit that names no replaced head (R5), an end lost to
    a failed write (R6), a failed listing that drops the tree identities (R10), and a sweep that
    removes nothing and names no changed tree (R11).
- "where the judge's directory is replaced while git is asked by one holding a head of its own,
  ...": the sweep must name that head with the directory, and the next make must refuse it (R12).
- "L1 names main or head where the judge changed it, reads nothing inside it, ...": round 3 adds a
  head replaced by a symbolic link to nothing, which the sweep must name without rejecting. It also
  adds a head replaced by a symbolic link to itself, which the next make must refuse. It catches
  naming that throws on an unresolvable real path (R8), and a make that admits a kept tree whose
  recorded path cannot be resolved (R9).
- "L1 keeps a directory whose .git is a symbolic link to an ordinary file, ...": the test at `:107`
  at `e3d6744d`, rewritten under G2, with git's measured answer supplied (R7).
- "L1 keeps a directory replaced while git is asked about it, ...": lines added under G3 replace
  `swapped.txt` just after the last listing reads it, and assert it is there before reading its
  bytes (R2).
- "the shared escape ..." and "on Rigger's exit L1 names the judge's directory as kept, ...":
  declare no requirement (G1, round 2). The first stays the counterpart of the newline host test
  through `rigger once`, whose route prints through `outsideText`, which is `printable`.

Host, in `test/judge-leftovers.test.mjs`, each with its `D29` rule 11 declaration:

- "rigger once, run again under another spelling of its worktree root ...": rows S1 to S3
  through the real `rigger once`, the root set in `worktrees.root`. In S2 the link is moved away
  before the second invocation. Its counterpart is now the spelling test above, which fails
  without the recorded real path.
- "rigger once, run after rigger run was ended by SIGTERM ...": row E1, as two subtests.
  - A module preloaded into `rigger run` alone moves an unrelated leftover beside `head` aside. In
    "listing", the seed step writes the leftover, and the module moves it as the pre-dispatch
    listing reads the directory's entries. In "exit", the test writes it, checks it has not moved,
    and sends SIGTERM; the module moves it at the first read in the judge's directory while it is
    there.
  - The module watches the file system alone. It adds no listener, wraps nothing on the process,
    and reads no stack, so it holds whatever L0 names its listener and whatever other listeners the
    process holds.
  - Each subtest asserts the head named in the output, the leftover moved, the next make refused,
    and the sentinel and the whole directory unchanged.
  - Counterpart: the exit-writer test above.
- The two older SIGTERM tests name the exit-writer test as their counterpart (G1, round 1).

## Searches

The round-3 class "the replaced head's record lost when L1 removes nothing, or before the
dispatch began": every return of `judgeSwept` that names the directory alone, and every failure path
of `listJudgeDirectory`, found with
`grep -n "return moved\|found.reason !== undefined\|reason: \`the judge's directory could not be listed" src/execution/workspace.mjs`.
Hits:

- `listJudgeDirectory`'s catch, which now keeps `trees`.
- `judgeSwept`'s `found.reason` return, which covers a failed listing and a directory that is no
  longer the one listed. (`sweepJudgeDirectory`'s own `found.reason` branch, `:637`, is reached
  only through it.)
- The four `return moved()` in `judgeSwept`, for a directory that changed while git was asked.

Each now adds `changedTreesKept`. The exit's two callers go through `keptOnExit`, as in round 2.

The round-3 class "a kept tree's real path resolved where it can fail", every resolution of a kept
entry's path: `grep -n "realpathSync\|real(" src/execution/workspace.mjs`, read for kept entries.
Hits:

- `keptIn`'s `realpathSync.native`, now caught.
- `judgeChecked`'s `real(entry.path)` for an entry with no real path, now caught and decided by
  device and inode.

Every other hit there resolves the root, the repository, the judge's directory itself, or git's
listed worktrees, not a kept entry.

The round-3 class "a host fixture that depends on how L0 names or registers its listener":
`grep -n "stack\|onSignal\|process.emit\|process.on(\|prependListener" test/judge-leftovers.test.mjs test/judge-leftovers-sweep.test.mjs`.
The one hit is the fixture's own comment, at `test/judge-leftovers.test.mjs:977`, saying it reads no stack. The proofs that the fixture holds are the probe runs below.

The class "a host declaration whose named counterpart survives deleting a decision its host test
asserts": each `Ordinary decision counterpart:` line in `test/judge-leftovers.test.mjs`, traced to
its route. The spelling counterpart is now the S1–S3 test above (R3, R4). The SIGTERM counterparts
are the exit-writer test (R1, R5, R6, R10). The newline `once` counterpart is the shared escape.
The rest are #1658's, unchanged.

Rounds 1 and 2's searches stand: the helper-only declarations are gone, the nine `swept(` calls
assert outcomes `R-WORK-67` gives, and every receipt below fails on an assertion.

## Runs

Every run went through a host's suite slot. "The mini" is macOS arm64 27.2.1, Node v26.13.0, on APFS,
which folds case. "The laptop" is macOS arm64, Node v26.13.0, on APFS. Round 3's code commit is
`a48ceaa854fadb02e4a2c486f4516d4ca5128b95`, made in the mini's worktree with its hooks; its commit
hook ran `npm test` and passed: `ℹ tests 6819`, `ℹ pass 6817`, `ℹ fail 0`, `ℹ todo 2`. The code's
final commit is `9868c355`, and its runs are under "Split and fixture fix (PV-U60)".
The runs below are round 3's, at `a48ceaa8`.

At `a48ceaa8`, on the mini, each run printed the commit checked out before and after it, and
an empty `git status --porcelain`:

- `npm test`, `checked-out=a48ceaa854fadb02e4a2c486f4516d4ca5128b95 status=0`: the script printed
  `npm-test-exit=0`; `ℹ tests 6819`, `ℹ pass 6817`, `ℹ fail 0`, `ℹ skipped 0`, `ℹ todo 2`.
- `npm run test:host -- test/judge-leftovers.test.mjs`, the same checked-out commit: the script
  printed `test-host-exit=0`; `ℹ tests 53`, `ℹ pass 53`, `ℹ fail 0`, `ℹ skipped 0`. S3 ran, not
  skipped.

Round 3's red, green and listener probes, on the mini:

- Red: the round-3 host file over the round-2 source, with `3bec429cad0cf3cee07c825bd001b873b736aa31`
  checked out, pattern "ended by SIGTERM while a judge that replaced". It exited 1, `# tests 3`,
  `# fail 2`. The "listing" row failed where `rigger run`'s output named the judge's directory and
  not its replaced head; the "exit" row passed, as round 2 had fixed it.
- Deterministic red, on the laptop during the work, over the round-2 source:
  - the dangling-head case failed `Got unwanted rejection` with `ENOENT ... realpath`;
  - the looped-head case failed the refusal predicate with `... cannot be read at .../reviewer/head`;
  - the listing-failure case in the exit-writer test failed its head assertion with the
    directory's entry alone;
  - the moved-directory test failed its `deepEqual` with the directory's entry alone.
- Green: the round-3 change over `3bec429c`, the spelling and SIGTERM host tests: `# tests 7`,
  `# pass 7`. The mini's `npm test` over the same tree, `193c5556340c2180522c9f45d062b7c3f46aea7c`,
  exited 0.
- Listener probes, each the SIGTERM host test, both rows, over that tree:
  - `NODE_OPTIONS=--import=<probe>` with a probe that, in `rigger run` alone, registers an unrelated
    `process.on('SIGTERM', () => process.exit(143))` before Rigger loads: `# pass 3`, exit 0;
  - the same registered once Rigger's own listener is there: `# pass 3`, exit 0;
  - the same registered from inside a `newListener` callback for SIGTERM: `# pass 3`, exit 0;
  - `src/substrate/process.mjs` with every `onSignal` renamed `atSignal` (8 renamed, 0 left): `# pass 3`,
    exit 0, the file restored after.
- A first version of the fixture marked the signal by wrapping `process.emit`. Its before-load
  probe failed the "exit" row with `the unrelated leftover did not disappear during the exit`:
  Node binds the emit when the first SIGTERM listener is added. The committed fixture wraps nothing
  on the process.

The laptop's commit hook refused the round-3 commit four times. Each time only loop-timing tests
failed, a different set each time. The mini passed the same tree, and the coordinator moved the
commit to the mini. The slot's one-minute load at each start was between 5.19 and 10.41. The failing
tests, from each kept log, with paths removed. Each run's `test at` list also holds the two
`loop-world.mjs:108` teardown backstops, which the suite counts as TODO, and subtests of failed
parents:

Refusal 1: `ℹ tests 6819`, `ℹ pass 6800`, `ℹ fail 15`.

- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold with`
- `test/loop-world.test.mjs:238:1` given a held stand-in released while its group is still being contained, drive does not release the next round until that card's slot.release is recorded: `'test timed out after 20000ms'`
- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => inFlight() === 0 did not hold within 406000 ms`
- `test/loop.test.mjs:519:1` a continuing maker is judged only after the forge shows the workspace tip on its second read: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:537:1` a continuing maker stays in coding after the forge shows the old head through the read at 60 seconds: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:555:1` a continuing maker records the last forge head and wait when its pull closes after a stale read: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:569:1` a failed second forge read keeps a continuing card in coding and records the last head and wait: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:588:1` a continuing maker stays in coding when L1 cannot read a tip from its workspace: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:600:1` a refused event while reading a continuing workspace tip halts rather than withholding review: `AssertionError [ERR_ASSERTION]: The validation function is expected to return "true". Received false`
- `test/loop.test.mjs:2518:1` `loop`'s single pull hands the maker stand-in exactly the cards it claimed: `'test timed out after 10000ms'`
- `test/loop.test.mjs:6532:1` Table C C7: an unreadable tip is withheld, however the given head stands, and escalates nothing: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/redo-settle.test.mjs:75:1` given a card in review that L3 pulls as a redo and whose dispatch exits zero, the write record reaches Owner after coding and review: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:83:1` given a card in review that L3 pulls as a redo and whose dispatch exits zero, the event stream records its moves through coding and review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:91:1` given a card in review that L3 pulls as a redo and whose dispatch exits zero, a read after the run shows it in Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:100:1` given a card in coding that L3 pulls as a redo and whose dispatch exits zero, the write record moves it through Review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:108:1` given a card in coding that L3 pulls as a redo and whose dispatch exits zero, the event stream records its return to Review and move to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:116:1` given a card in ready that L3 claims and whose dispatch exits zero, the write record moves it through Coding and Review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:124:1` given a card in ready that L3 claims and whose dispatch exits zero, the event stream records moves through Coding and Review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:132:1` in one run over a redo in review, a redo in coding and a claimed ready card, every L2 transition event matches a move in the write record for the same card and columns: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`

Refusal 2: `ℹ tests 6819`, `ℹ pass 6808`, `ℹ fail 6`.

- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold with`
- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => inFlight() === 0 did not hold within 406000 ms`
- `test/loop.test.mjs:903:1` every pull writes one event naming the card, its kind, the queue depth and the number in flight: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/loop.test.mjs:1739:13` failed continuation: `'test did not finish before its parent and was cancelled'`
- `test/loop.test.mjs:1737:1` a no-clock continuing maker runs once per governing comment while failure set-aside precedes a new identity: `'test timed out after 10000ms'`
- `test/loop.test.mjs:5226:1` J16: the default clock fires a report while a claim holds run open: `Error: the condition () => built.l3Events().some(({ event, outcome }) => event === 'trigger.outcome' && outcome === 'job') did not hold within 5000 ms`
- `test/loop.test.mjs:6418:1` Table C C2: with rounds remaining the unchanged head escalates at once and spends no round: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:6432:1` Table C C3: in a kept-up run later pulls dispatch nothing for the escalated card: `Error: the condition () => { built.dispatches.releaseAll(); return ended(); } did not hold within 5000 ms`
- `test/loop.test.mjs:6457:1` Table C C4: after a no-clock run the escalation label holds the next invocation back: `'test timed out after 10000ms'`
- `test/loop.test.mjs:6473:1` Table C C1: an unchanged head the forge shows only on a later read records that head, the reads and the wait: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:6490:1` Table C C5: a continuing maker that exits 0 at a new head moves to review at it and escalates nothing: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`

Refusal 3: `ℹ tests 6819`, `ℹ pass 6811`, `ℹ fail 5`.

- `test/judge-dispatch.test.mjs:382:1` given N of 1, two pullable cards and loop().run(), card B is not claimed until every one of card A's judge dispatches has handed back its outcome: `Error: the condition () => judgeDispatch(built, 7, 'reviewer').l1.some((each) => each.event === 'dispatch.end') did not hold within 20000 ms`
- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold with`
- `test/loop-world.test.mjs:238:1` given a held stand-in released while its group is still being contained, drive does not release the next round until that card's slot.release is recorded: `'test timed out after 20000ms'`
- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => inFlight() === 0 did not hold within 406000 ms`
- `test/loop.test.mjs:555:1` a continuing maker records the last forge head and wait when its pull closes after a stale read: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:569:1` a failed second forge read keeps a continuing card in coding and records the last head and wait: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:4087:1` a closer linked after a run claims a card lets it finish and stops its freed-slot trigger: `Error: the condition () => done() || built.dispatches.heldNow(83) did not hold within 5000 ms`
- `test/redo-settle.test.mjs:132:1` in one run over a redo in review, a redo in coding and a claimed ready card, every L2 transition event matches a move in the write record for the same card and columns: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`

Refusal 4: `ℹ tests 6819`, `ℹ pass 6794`, `ℹ fail 17`.

- `test/judge-dispatch.test.mjs:272:1` each judge's dispatch.start and its record entry name its judge directory, <root>/judges/<topic>/<role>, as the dispatch's directory: `'test timed out after 60000ms'`
- `test/judge-dispatch.test.mjs:382:1` given N of 1, two pullable cards and loop().run(), card B is not claimed until every one of card A's judge dispatches has handed back its outcome: `Error: the condition () => judgeDispatch(built, 7, 'reviewer').l1.some((each) => each.event === 'dispatch.end') did not hold within 20000 ms`
- `test/judge-dispatch.test.mjs:402:1` a judge still running when its pull request merges is removed only after the judge ends: `'test timed out after 60000ms'`
- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.start' && each.accepted).length <= attempts.filter((each) => each.layer === 'L1' && each.event === 'dispatch.end').length did not hold with`
- `test/loop-world.test.mjs:173:1` given a world in which L3 makes a dispatch the test says it should not, a settling wait lets that dispatch start before the assertion that nothing happened reads, and the assertion fails: `'test timed out after 20000ms'`
- `test/loop-world.test.mjs:192:1` the world's held maker is a stand-in process run through L1: every card the world dispatched has its L1 dispatch.start and dispatch.end under its maker's dispatch id, and its stand-in ran in its workspace: `'test timed out after 20000ms'`
- `test/loop-world.test.mjs:238:1` given a held stand-in released while its group is still being contained, drive does not release the next round until that card's slot.release is recorded: `'test timed out after 20000ms'`
- `test/loop-world.test.mjs:325:1` a world records what each maker was handed as the board item L3 read at the pull that claimed it: `'test timed out after 20000ms'`
- `test/loop-world.mjs:108:21` a world holding an accepted L1 dispatch.start with no end # its teardown gives up at the backstop, as the enclosing test asserts: `Error: the condition () => inFlight() === 0 did not hold within 406000 ms`
- `test/loop.test.mjs:151:1` given concurrency 2 and cards A, B and C, where A's dispatch returns before B's, C's dispatch starts before B's returns: `Error: the condition () => built.dispatches.holding().includes(3) did not hold within 5000 ms`
- `test/loop.test.mjs:168:1` given a board whose column read answers one turn later than the fake's, concurrency 2 and cards A, B and C, where A's dispatch returns before B's, C's dispatch starts before B's returns: `Error: the condition () => built.dispatches.holding().includes(3) did not hold within 5000 ms`
- `test/loop.test.mjs:243:3` a card whose dispatch exits non-zero frees its slot, and the next pullable card is dispatched: `Error: the condition () => built.dispatches.holding().includes(2) did not hold within 5000 ms`
- `test/loop.test.mjs:519:1` a continuing maker is judged only after the forge shows the workspace tip on its second read: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:569:1` a failed second forge read keeps a continuing card in coding and records the last head and wait: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:588:1` a continuing maker stays in coding when L1 cannot read a tip from its workspace: `Error: the condition () => done() || built.dispatches.holding().length > 0 did not hold within 5000 ms`
- `test/loop.test.mjs:600:1` a refused event while reading a continuing workspace tip halts rather than withholding review: `AssertionError [ERR_ASSERTION]: The validation function is expected to return "true". Received false`
- `test/loop.test.mjs:3059:1` the target guard reports a held second-world board read before its shared bound: `AssertionError [ERR_ASSERTION]: {"kind":"inner target timeout","status":1,"errorCode":null,"signal":null,"phase":"P","guardBeforeInnerBound":"before","incompleteEvidence":"none"}`
- `test/redo-settle.test.mjs:75:1` given a card in review that L3 pulls as a redo and whose dispatch exits zero, the write record reaches Owner after coding and review: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:83:1` given a card in review that L3 pulls as a redo and whose dispatch exits zero, the event stream records its moves through coding and review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:91:1` given a card in review that L3 pulls as a redo and whose dispatch exits zero, a read after the run shows it in Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:100:1` given a card in coding that L3 pulls as a redo and whose dispatch exits zero, the write record moves it through Review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:108:1` given a card in coding that L3 pulls as a redo and whose dispatch exits zero, the event stream records its return to Review and move to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:116:1` given a card in ready that L3 claims and whose dispatch exits zero, the write record moves it through Coding and Review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:124:1` given a card in ready that L3 claims and whose dispatch exits zero, the event stream records moves through Coding and Review to Owner: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`
- `test/redo-settle.test.mjs:132:1` in one run over a redo in review, a redo in coding and a claimed ready card, every L2 transition event matches a move in the write record for the same card and columns: `Error: the condition () => done() || built.settles() did not hold within 5000 ms`

I started a fifth laptop attempt before the coordinator's instruction arrived, then ended it myself
(its recorded process) while its suite ran. Its log holds no summary or failure list, so no outcome
was lost because none was reached.

An earlier round-1 laptop commit was refused once by `test/loop.test.mjs` "the target guard
reports a held second-world board read before its shared bound" with `{"kind":"inner target
timeout",...}`. It passed in every other run.

## Mutation receipts

Each from `npm run mutation:receipt` on the mini, with `a48ceaa854fadb02e4a2c486f4516d4ca5128b95`
checked out (the receipt's `head`), base `d7cce1d3aca2538805bb32819f1819db60971456`, `--count 1`,
test file `test/judge-leftovers-sweep.test.mjs`. Each reports `"mutated": true`, the anchor found
once, the unmutated and restored runs passing, and `"status": "killed"`. Every failing test or
subtest failed on an assertion (`"assertion": true`); the spelling table's parent reports only that
its subtests failed. `W` is `src/execution/workspace.mjs`, `R` is `src/execution/run.mjs`.

- R1, the exit writer (the card's raw-write item). `--source R`, anchor `writeSync(2, leftLines(left));`,
  replacement
  ``writeSync(2, left.map((each) => `rigger: card #${each.card}'s judge \`${each.role}\` left ${each.path} in its directory: ${each.reason}\n`).join(''));``,
  pattern "on Rigger's exit L1 writes". Failed the byte comparison, a raw newline and tab in the name.
- R2, the identity check just before removal (the card's PV-U45 item). `--source W`, anchor
  `answered.has(holding(relativePath)) && unchanged(relativePath) });`, replacement
  `answered.has(holding(relativePath)) });`, pattern "L1 keeps a directory replaced while git is
  asked about it". Failed `L1 removed the replacement swapped.txt`. The sweep's listing is as at
  `e3d6744d`.
- R3, the kept path matched by spelling. `W`, anchor `&& here(entry, name));`, replacement
  `&& entry.path === join(path, name));`, pattern "spelled differently". S1, S2 and S3 each failed
  `The validation function is expected to return "true" ... Error: L1 asked git`.
- R4, a kept tree without its real path. `W`, anchor `return { ...kept, real: realpathSync.native(at) };`,
  replacement `return kept;`, pattern "spelled differently". S2 failed the same refusal predicate.
- R5, an exit that names no changed tree. `R`, the `const left = [...]` line in `keptOnExit` without
  `changedTreesKept`, pattern "on Rigger's exit L1 writes". Failed the byte comparison: the
  directory's line alone.
- R6, a failed write losing the end. `R`, the `try`/`catch` around the write in `printLeft` replaced
  by the bare write. Failed `assert.doesNotThrow`: `Got unwanted exception. Actual message: "EPIPE:
  broken pipe, write"`.
- R7, the rewritten `:107` test. `W`, anchor
  `if (error.exit === 128 && error.stderr === NOT_A_REPOSITORY) answered.add(directory);`,
  replacement `if (error.exit === 128) answered.add(directory);`. Failed `L1 removed sub, whose .git
  git answered is no gitfile`.
- R8, naming that throws on an unresolvable real path. `W`, the `try`/`catch` around
  `realpathSync.native` in `keptIn` replaced by the bare read, pattern "L1 names main or head where
  the judge changed it". Failed `assert.doesNotReject`: `Got unwanted rejection. Actual message:
  "ENOENT: no such file or directory, realpath '<path>'"`.
- R9, a make that admits a kept tree whose recorded path cannot be resolved. `W`, the `catch` in
  `judgeChecked`'s `here` returning `false` instead of `true`, same pattern. Failed the refusal
  predicate with `Error: L1 asked git`.
- R10, a failed listing that drops the tree identities. `W`, anchor
  ``so L1 removes nothing there: ${error.message}`, trees };``, replacement without `trees`, pattern
  "on Rigger's exit L1 writes". Failed the head assertion: the exit named the directory alone.
- R11, a sweep that removes nothing and names no changed tree. `W`, the `found.reason` return in
  `judgeSwept` without `changedTreesKept`, same pattern. Failed the head assertion: the sweep named
  the directory alone, "could not be listed before its command started".
- R12, a moved directory naming no changed tree. `W`, anchor
  `as it is' }, ...changedTreesKept(listing, named)];`, replacement `as it is' }];`, pattern
  "replaced while git is asked by one holding a head". Failed its `deepEqual`, the head entry
  missing.

`npm run proof:diff`, the mini, head `a48ceaa8`, base `d7cce1d3`: `test/judge-leftovers.test.mjs`
reports `proves` (fail at the base, pass at the head) for S1, S2, S3 and the SIGTERM rows "listing"
and "exit", and 46 tests passing at both. `test/judge-leftovers-sweep.test.mjs` reports no verdict
at the base for all 41, since the head's file imports `keptOnExit`, which the base does not export.
Its tests' red is the receipts and the laptop red above.

## #1658's G1 entries in `test/network-boundary.test.mjs`

Each entry #1658's merge changed or added, between its merge base `fcfd9975` and its merge commit
`e3d6744d`, with why. Found with `git diff -U0 fcfd9975 e3d6744d -- test/network-boundary.test.mjs`:
twenty entries, fifteen changed and five added.

1. #1658 hands `judgeDirectoryHandle` the reader `kept`, so the next make reads from the event record what L1 kept and refuses a head the judge replaced; the line moved from 236 to 245 with the added reader above it.

   At `fcfd9975`, line 1000:

   ```
     { file: 'src/cli/once.mjs', text: '  const judgeDirectory = judgeDirectoryHandle({ root, topic: worktreeTopic(config), repository: named, sink });', mentions: 1, reason: 'Create the reviewed judge-directory handle for this invocation.', line: 236, programs: ['git'] },
   ```

   At `e3d6744d`, line 1000:

   ```
     { file: 'src/cli/once.mjs', text: '  const judgeDirectory = judgeDirectoryHandle({ root, topic: worktreeTopic(config), repository: named, sink, kept });', mentions: 1, reason: 'Create the reviewed judge-directory handle for this invocation.', line: 245, programs: ['git'] },
   ```

2. `roleDispatch` takes `judge`, so role preparation knows the dispatch it prepares is a judge's.

   At `fcfd9975`, line 1113:

   ```
     { file: 'src/execution/role.mjs', text: 'export async function roleDispatch({ answer, cwd, directory, scratch, repository, reach, maker = false, env, sink, id, card, adapters = ADAPTERS }) {', mentions: 3, reason: 'Receive the engine environment and selected adapter for a role dispatch.', line: 57 },
   ```

   At `e3d6744d`, line 1113:

   ```
     { file: 'src/execution/role.mjs', text: 'export async function roleDispatch({ answer, cwd, directory, scratch, repository, reach, maker = false, judge = false, env, sink, id, card, adapters = ADAPTERS }) {', mentions: 3, reason: 'Receive the engine environment and selected adapter for a role dispatch.', line: 58 },
   ```

3. `roleDispatch` hands `dispatch` the judge's role as `judge`, so L1 lists and sweeps that judge's directory.

   At `fcfd9975`, line 1125:

   ```
     { file: 'src/execution/role.mjs', text: '  return { provider, command, args, input, cwd, workspace: directory, scratch: made, env: environment, folder, timeout: answer.timeout, facts: answer.facts, digest: answer.digest };', mentions: 3, reason: 'Return the prepared program and environment with the role\'s workspace and timeout.', line: 106 },
   ```

   At `e3d6744d`, line 1125:

   ```
     { file: 'src/execution/role.mjs', text: '  return { provider, command, args, input, cwd, workspace: directory, scratch: made, env: environment, folder, ...(judge ? { judge: answer.role } : {}), timeout: answer.timeout, facts: answer.facts, digest: answer.digest };', mentions: 3, reason: 'Return the prepared program and environment with the role\'s workspace and timeout.', line: 107 },
   ```

4. `makeDetachedDirectory` takes `kept`, to pass to `judgeChecked`.

   At `fcfd9975`, line 1147:

   ```
     { file: 'src/execution/workspace.mjs', text: 'async function makeDetachedDirectory({ root, topic, card, role, head, repository, sink, family }) {', mentions: 1, reason: 'Declare the git-backed detached judge or escalation directory wrapper.', line: 158 },
   ```

   At `e3d6744d`, line 1147:

   ```
     { file: 'src/execution/workspace.mjs', text: 'async function makeDetachedDirectory({ root, topic, card, role, head, repository, sink, family, kept }) {', mentions: 1, reason: 'Declare the git-backed detached judge or escalation directory wrapper.', line: 160 },
   ```

5. The make's check passes `only`, the worktrees L1 makes in a judge's directory, and `kept`, so a judge-added worktree and a kept replaced head are refused.

   At `fcfd9975`, line 1150:

   ```
     { file: 'src/execution/workspace.mjs', text: '  const found = await step(() => judgeChecked({ adapter, path, repository }));', mentions: 2, reason: 'Check an existing judge directory before replacing it.', line: 177, programs: ['git'] },
   ```

   At `e3d6744d`, line 1150:

   ```
     { file: 'src/execution/workspace.mjs', text: '  const found = await step(() => judgeChecked({ adapter, path, repository, only: family === \'escalations\' ? undefined : JUDGE_TREES, kept }));', mentions: 2, reason: 'Check an existing judge directory before replacing it.', line: 179, programs: ['git'] },
   ```

6. `judgeChecked` is exported for the sweep tests and takes `only` and `kept`; its line moved from 503 to 808 with the sweep code added above it.

   At `fcfd9975`, line 1168:

   ```
     { file: 'src/execution/workspace.mjs', text: 'async function judgeChecked({ adapter, path, repository }) {', mentions: 1, reason: 'Declare the git-backed verification of an existing judge directory.', line: 503 },
   ```

   At `e3d6744d`, line 1168:

   ```
     { file: 'src/execution/workspace.mjs', text: 'export async function judgeChecked({ adapter, path, repository, only, kept = [] }) {', mentions: 1, reason: 'Declare the git-backed verification of an existing judge directory.', line: 808 },
   ```

7. Added: the declaration of `judgeSwept`, the git-backed removal of a judge's leftovers #1658 introduced.

   At `e3d6744d`, line 1170 (added):

   ```
     { file: 'src/execution/workspace.mjs', text: 'export async function judgeSwept(listing, named, repository, emitter, worktrees = workspaces) {', mentions: 2, reason: 'Declare the git-backed removal of a judge\'s leftovers.', line: 680 },
   ```

8. Added: `judgeSwept`'s git call listing the registered worktrees.

   At `e3d6744d`, line 1171 (added):

   ```
     { file: 'src/execution/workspace.mjs', text: '      registered = await worktrees({ repository, emitter }).registered();', mentions: 1, reason: 'Read the worktrees git registers before keeping a judge\'s leftover checkouts.', line: 704, programs: ['git'] },
   ```

9. Added: `judgeSwept`'s git call asking whether a leftover directory is a checkout's top.

   At `e3d6744d`, line 1172 (added):

   ```
     { file: 'src/execution/workspace.mjs', text: '        top = await worktrees({ repository: at, emitter }).topLevel();', mentions: 1, reason: 'Ask git whether a judge\'s leftover directory is the top of a checkout.', line: 734, programs: ['git'] },
   ```

10. `judgeDirectoryHandle` takes `kept` and hands each make what it answers.

   At `fcfd9975`, line 1187:

   ```
     { file: 'src/execution/workspace.mjs', text: 'export const judgeDirectoryHandle = ({ root, topic, repository, sink }) => (card, role, head) => makeJudgeDirectory({ root, topic, card, role, head, repository, sink });', mentions: 2, reason: 'Bind card and judge identifiers to the detached judge-directory wrapper.', line: 654, programs: ['git'] },
   ```

   At `e3d6744d`, line 1190:

   ```
     { file: 'src/execution/workspace.mjs', text: 'export const judgeDirectoryHandle = ({ root, topic, repository, sink, kept = () => [] }) => (card, role, head) => makeJudgeDirectory({ root, topic, card, role, head, repository, sink, kept: kept() });', mentions: 2, reason: 'Bind card and judge identifiers to the detached judge-directory wrapper.', line: 969, programs: ['git'] },
   ```

11. L3's `dispatchRole` takes `judge`, to pass to `roleDispatch`.

   At `fcfd9975`, line 1315:

   ```
     { file: 'src/scheduling/loop.mjs', text: '  const dispatchRole = async (card, answer, { cwd, directory, reach, scratch, repository, maker }, fields, stamp = (given) => given, id = `d-${randomUUID()}`) => {', mentions: 1, reason: 'Declare the role preparation and L1 dispatch wrapper.', line: 659 },
   ```

   At `e3d6744d`, line 1318:

   ```
     { file: 'src/scheduling/loop.mjs', text: '  const dispatchRole = async (card, answer, { cwd, directory, reach, scratch, repository, maker, judge }, fields, stamp = (given) => given, id = `d-${randomUUID()}`) => {', mentions: 1, reason: 'Declare the role preparation and L1 dispatch wrapper.', line: 659 },
   ```

12. L3's call of `roleDispatch` passes `judge`.

   At `fcfd9975`, line 1318:

   ```
     { file: 'src/scheduling/loop.mjs', text: '      const handed = await roleDispatch({ answer: stamp(answer, id), cwd, directory, scratch, repository, reach, maker, env: environment, sink, id, card: card.number });', mentions: 4, reason: 'Prepare the selected role with L3\'s inherited engine environment.', line: 667, programs: ['git', 'codex'] },
   ```

   At `e3d6744d`, line 1321:

   ```
     { file: 'src/scheduling/loop.mjs', text: '      const handed = await roleDispatch({ answer: stamp(answer, id), cwd, directory, scratch, repository, reach, maker, judge, env: environment, sink, id, card: card.number });', mentions: 4, reason: 'Prepare the selected role with L3\'s inherited engine environment.', line: 667, programs: ['git', 'codex'] },
   ```

13. L3 dispatches a judge with `judge: true`.

   At `fcfd9975`, line 1350:

   ```
     { file: 'src/scheduling/loop.mjs', text: '    const outcome = await dispatchRole(card, current, { cwd: main, directory: path, reach: [head], scratch, repository }, {}, (given) => given, id);', mentions: 1, reason: 'Run a selected judge through the reviewed role wrapper.', line: 1116, programs: ['git', 'claude', 'codex', '/bin/sh'] },
   ```

   At `e3d6744d`, line 1353:

   ```
     { file: 'src/scheduling/loop.mjs', text: '    const outcome = await dispatchRole(card, current, { cwd: main, directory: path, reach: [head], scratch, repository, judge: true }, {}, (given) => given, id);', mentions: 1, reason: 'Run a selected judge through the reviewed role wrapper.', line: 1118, programs: ['git', 'claude', 'codex', '/bin/sh'] },
   ```

14. L0's git failure carries `exit` and `stderr`, so L1 reads git's whole diagnostic and takes only its exact "not a git repository" answer.

   At `fcfd9975`, line 1527:

   ```
     { file: 'src/substrate/worktrees.mjs', text: '  if (timedOut) return new Error(`${command} ran past its timeout of ${timeout} ms, and L0 ended it`);', mentions: 1, reason: 'Explain that the selected git invocation exceeded its bound.', line: 512 },
   ```

   At `e3d6744d`, line 1530:

   ```
     { file: 'src/substrate/worktrees.mjs', text: '  if (timedOut) return Object.assign(new Error(`${command} ran past its timeout of ${timeout} ms, and L0 ended it`), { exit, stderr });', mentions: 1, reason: 'Explain that the selected git invocation exceeded its bound.', line: 512 },
   ```

15. The same, for a git call that exited non-zero.

   At `fcfd9975`, line 1528:

   ```
     { file: 'src/substrate/worktrees.mjs', text: '  return new Error(`${command} exited ${exit}: ${firstLine(stderr)}`);', mentions: 1, reason: 'Explain the selected git invocation\'s nonzero exit and first stderr line.', line: 513 },
   ```

   At `e3d6744d`, line 1531:

   ```
     { file: 'src/substrate/worktrees.mjs', text: '  return Object.assign(new Error(`${command} exited ${exit}: ${firstLine(stderr)}`), { exit, stderr });', mentions: 1, reason: 'Explain the selected git invocation\'s nonzero exit and first stderr line.', line: 513 },
   ```

16. Added: `src/execution/run.mjs` imports `judgeSwept`, a protected site.

   At `e3d6744d`, line 1867 (added):

   ```
     { file: 'src/execution/run.mjs', text: 'import { judgeSwept, listCliFolder, listJudgeDirectory, sweepCliFolder } from \'./workspace.mjs\';', mentions: 1, reason: 'Import the reviewed git-backed removal of a judge\'s leftovers.', line: 9 },
   ```

17. `dispatch` takes `judge`, the judge's role.

   At `fcfd9975`, line 1866:

   ```
     {"file":"src/execution/run.mjs","text":"export async function dispatch({ id, card, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {","mentions":3,"line":97,"reason":"Receive a prepared program, environment and identity for real L1 dispatch."},
   ```

   At `e3d6744d`, line 1870:

   ```
     {"file":"src/execution/run.mjs","text":"export async function dispatch({ id, card, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, judge, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {","mentions":3,"line":109,"reason":"Receive a prepared program, environment and identity for real L1 dispatch."},
   ```

18. Added: `dispatch`'s call of `judgeSwept` once the judge's dispatch settles.

   At `e3d6744d`, line 1882 (added):

   ```
     {"file":"src/execution/run.mjs","text":"  const judgeLeft = judgeListing === undefined ? [] : await judgeSwept(judgeListing, { card, role: judge }, cwd, sink.emitter({ layer: 'L0', card, dispatch: id }));","mentions":2,"line":288,"reason":"Ask git, under that same dispatch identity, which of a judge's leftovers are checkouts before its end.","programs":["git"]},
   ```

19. `roleDispatch`'s whole text changed with entries 2 and 3.

   At `fcfd9975`, line 2002:

   ```
     { file: 'src/execution/role.mjs', name: 'roleDispatch', kind: 'statement', text: 'export async function roleDispatch({ answer, cwd, directory, scratch, repository, reach, maker = false, env, sink, id, card, adapters = ADAPTERS }) {\n  const { provider } = answer;\n  if (!Object.hasOwn(adapters, provider)) throw unstarted(`L0 holds no provider adapter named ${JSON.stringify(provider)}, which role ${answer.role} names`);\n  if (typeof scratch !== \'string\' || !isAbsolute(scratch)) throw startFailure(unstarted(`L3 handed it the scratch base ${JSON.stringify(scratch)} as scratch, which is no absolute path`), \'dispatch-location\');\n  if (typeof repository !== \'string\' || !isAbsolute(repository)) throw startFailure(unstarted(`L3 handed it ${JSON.stringify(repository)} as repository, which is no absolute path`), \'dispatch-location\');\n  let made;\n  try {\n    made = await makeScratch({ base: scratch, role: answer.role, card, dispatch: id, repository, sink });\n  } catch (cause) {\n    if (cause.code === EVENT_REFUSED) throw cause;\n    if (cause.code === SCRATCH_REFUSED) throw cause;\n    if (cause.code === WORKSPACE_NOT_MADE) throw Object.assign(unstarted(cause.message, cause), { missing: cause.path });\n    throw unstarted(cause.message, cause);\n  }\n  const environment = gitEnvironment(env);\n  let invoked;\n  try {\n    if (typeof answer.agent !== \'string\') throw startFailure(new TypeError(\'the configured agent file is no string\'), \'agent-name-invalid\');\n    invoked = await adapters[provider].invocation({\n      agent: resolve(join(cwd, answer.agent)),\n      tier: answer.tier,\n      prompt: `${answer.instruction}${answer.evidence}`,\n      directory: cwd,\n      card,\n      scratch: made,\n      reach,\n      ...(maker ? { gitDirectories: () => workspaces({ repository, emitter: sink.emitter({ layer: \'L0\', card, dispatch: id }) }).gitDirectories(cwd) } : {}),\n      environment,\n      emitter: sink.emitter({ layer: \'L0\', card, dispatch: id }),\n    });\n  } catch (cause) {\n    const failure = unstarted(`the ${provider} adapter answered no invocation for role ${answer.role}: ${cause.message}`, cause);\n    if (cause.startCause !== undefined) {\n      const { command, file, ...detail } = cause.startCause;\n      failure.startCause = { ...detail, ...(command === undefined ? {} : { provider }), ...(file === undefined ? {} : { file: answer.agent }) };\n    }\n    if (cause.code === EVENT_REFUSED) failure.startCause = { kind: \'event-unrecorded\' };\n    throw failure;\n  }\n  const { command, args, input, unset, env: set, folder } = invoked;\n  for (const [key, value] of Object.entries(set)) {\n    const why = unsettable(key, value, unset, [directory, made]);\n    if (why !== undefined) {\n      const { reason, ...startCause } = why;\n      throw Object.assign(unstarted(`the ${provider} adapter sets ${key}, which ${reason}`), { startCause });\n    }\n  }\n  for (const name of unset) delete environment[name];\n  Object.assign(environment, set);\n  return { provider, command, args, input, cwd, workspace: directory, scratch: made, env: environment, folder, timeout: answer.timeout, facts: answer.facts, digest: answer.digest };\n}', start: 3986, ordinal: 9, line: 57, reason: 'Preserve the role invocation and every environment value merged into its dispatch.' },
   ```

   At `e3d6744d`, line 2007:

   ```
     { file: 'src/execution/role.mjs', name: 'roleDispatch', kind: 'statement', text: 'export async function roleDispatch({ answer, cwd, directory, scratch, repository, reach, maker = false, judge = false, env, sink, id, card, adapters = ADAPTERS }) {\n  const { provider } = answer;\n  if (!Object.hasOwn(adapters, provider)) throw unstarted(`L0 holds no provider adapter named ${JSON.stringify(provider)}, which role ${answer.role} names`);\n  if (typeof scratch !== \'string\' || !isAbsolute(scratch)) throw startFailure(unstarted(`L3 handed it the scratch base ${JSON.stringify(scratch)} as scratch, which is no absolute path`), \'dispatch-location\');\n  if (typeof repository !== \'string\' || !isAbsolute(repository)) throw startFailure(unstarted(`L3 handed it ${JSON.stringify(repository)} as repository, which is no absolute path`), \'dispatch-location\');\n  let made;\n  try {\n    made = await makeScratch({ base: scratch, role: answer.role, card, dispatch: id, repository, sink });\n  } catch (cause) {\n    if (cause.code === EVENT_REFUSED) throw cause;\n    if (cause.code === SCRATCH_REFUSED) throw cause;\n    if (cause.code === WORKSPACE_NOT_MADE) throw Object.assign(unstarted(cause.message, cause), { missing: cause.path });\n    throw unstarted(cause.message, cause);\n  }\n  const environment = gitEnvironment(env);\n  let invoked;\n  try {\n    if (typeof answer.agent !== \'string\') throw startFailure(new TypeError(\'the configured agent file is no string\'), \'agent-name-invalid\');\n    invoked = await adapters[provider].invocation({\n      agent: resolve(join(cwd, answer.agent)),\n      tier: answer.tier,\n      prompt: `${answer.instruction}${answer.evidence}`,\n      directory: cwd,\n      card,\n      scratch: made,\n      reach,\n      ...(maker ? { gitDirectories: () => workspaces({ repository, emitter: sink.emitter({ layer: \'L0\', card, dispatch: id }) }).gitDirectories(cwd) } : {}),\n      environment,\n      emitter: sink.emitter({ layer: \'L0\', card, dispatch: id }),\n    });\n  } catch (cause) {\n    const failure = unstarted(`the ${provider} adapter answered no invocation for role ${answer.role}: ${cause.message}`, cause);\n    if (cause.startCause !== undefined) {\n      const { command, file, ...detail } = cause.startCause;\n      failure.startCause = { ...detail, ...(command === undefined ? {} : { provider }), ...(file === undefined ? {} : { file: answer.agent }) };\n    }\n    if (cause.code === EVENT_REFUSED) failure.startCause = { kind: \'event-unrecorded\' };\n    throw failure;\n  }\n  const { command, args, input, unset, env: set, folder } = invoked;\n  for (const [key, value] of Object.entries(set)) {\n    const why = unsettable(key, value, unset, [directory, made]);\n    if (why !== undefined) {\n      const { reason, ...startCause } = why;\n      throw Object.assign(unstarted(`the ${provider} adapter sets ${key}, which ${reason}`), { startCause });\n    }\n  }\n  for (const name of unset) delete environment[name];\n  Object.assign(environment, set);\n  return { provider, command, args, input, cwd, workspace: directory, scratch: made, env: environment, folder, ...(judge ? { judge: answer.role } : {}), timeout: answer.timeout, facts: answer.facts, digest: answer.digest };\n}', start: 4104, ordinal: 9, line: 58, reason: 'Preserve the role invocation and every environment value merged into its dispatch.' },
   ```

20. `dispatch`'s whole text changed: it lists the judge's directory before the command, sweeps it before `dispatch.end`, and names it as kept on Rigger's exit.

   At `fcfd9975`, line 2004:

   ```
     {"file":"src/execution/run.mjs","name":"dispatch","kind":"statement","text":"export async function dispatch({ id, card, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {\n  // L3 allocates the id (the architect's ruling 1, P4 on #332), and an entry without one could\n  // not be told from another dispatch's. Null and the empty string are no id either.\n  if (id === undefined || id === null || id === '') throw startFailure(Object.assign(new Error(`L1 was given no dispatch id, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');\n  // An id or card the record would refuse on its next read would refuse every later dispatch and\n  // start, so it is refused here, before anything is recorded or started.\n  if (!holdsDispatch(id, card)) throw startFailure(Object.assign(new Error(`L1's record of process groups cannot hold dispatch id ${JSON.stringify(id)} with card ${JSON.stringify(card)}, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');\n  const events = sink.emitter({ layer: 'L1', card, dispatch: id });\n  const began = clock();\n  const start = { command, timeout, ...(workspace === undefined ? {} : { workspace }), ...(facts === undefined ? {} : { facts }), ...(digest === undefined ? {} : { digest }) };\n  try {\n    events.emit('dispatch.start', start);\n  } catch (cause) {\n    throw refused(id, card, [{ event: 'dispatch.start', ...start, cause }]);\n  }\n  let recorded;\n  let attemptedEntry;\n  let folderListing;\n  let result;\n  let failure;\n  let containmentSigns;\n  // Whether L1 has recorded the dispatch's end, or is about to in the step it is taking.\n  let ended = false;\n  try {\n    // The record is shown writable before anything starts, by writing it back as it stands, so a\n    // dispatch whose group could not be recorded runs no command.\n    const entries = startingGroups(directory, { host, readTimeout });\n    try {\n      writeGroups(directory, entries);\n    } catch (cause) {\n      throw startFailure(Object.assign(new Error(`L1 cannot write its record of process groups in the state directory ${directory}, so dispatch ${id} did not start ${command}: ${cause.message}`, { cause }), { code: NOT_STARTED }), 'groups-unwritable');\n    }\n    // The dispatch's directory, its workspace's real path, as the record names it and L0's census\n    // of it compares.\n    const { escape, place, identity, startCause } = workspace === undefined ? {} : dispatchPlacement(cwd, workspace, directory);\n    if (escape !== undefined) throw Object.assign(new Error(`dispatch ${id} did not start ${command}: ${escape}`), { code: NOT_STARTED, startCause });\n    // A role's scratch directory, by its real path, device and inode, as the record names it and\n    // L0's census of it compares (the architect's ruling 20 on #467).\n    const { unread, held } = scratch === undefined ? {} : scratchHeld(scratch);\n    if (unread !== undefined) throw startFailure(Object.assign(new Error(`dispatch ${id} did not start ${command}: ${unread}`), { code: NOT_STARTED }), 'directory-unusable');\n    if (folder !== undefined) folderListing = listCliFolder(folder);\n    result = await runCommand({\n      command,\n      args,\n      input,\n      cwd,\n      // In a card's workspace, an inherited redirecting variable would send the command's git to\n      // another repository, which is #151's fault (the architect's ruling 1, A7, on #423).\n      env: workspace === undefined ? env : gitEnvironment(env),\n      timeout,\n      host,\n      readTimeout,\n      track: true,\n      directory: place,\n      scratch: held?.path,\n      emitter: sink.emitter({ layer: 'L0', card, dispatch: id }),\n      onGroup: (group, started) => {\n        // The window this leaves open. L0 spawns, then hands the group over in the same step, and\n        // this writes the entry before anything else runs. So between the spawn and the write\n        // there is one synchronous step, and no await. An engine killed by SIGKILL inside it leaves\n        // a group that no entry names, and no later start ends it. The dispatch's start event,\n        // which L1 appended before the spawn, still shows that dispatch, as a start with no end\n        // and no kill.\n        // The window is left open, not closed by holding the spawn until the write (the owner,\n        // round 4, and the architect's ruling 3, §6, on #332). Either of two findings reverses\n        // that: a production incident, in which an unpaired start's processes outlive a restart;\n        // or #335 (M2-S1) finding that an environment marker read through `ps` reaches a\n        // dispatch's processes, so a restart could find them without the record. #335 read the\n        // marker only from binaries that are not Apple's, and every survivor the Claude CLI left\n        // was one of Apple's (`docs/spikes/what-leaves-the-process-group.md`).\n        attemptedEntry = { group, started, dispatch: id, card, ...(place === undefined ? {} : { workspace: place, ...identity }), ...(held === undefined ? {} : { scratch: held }) };\n        addGroup(directory, attemptedEntry);\n        recorded = group;\n      },\n      // Each process L0's tracker adds is named in the entry, so a later start ends it after Rigger\n      // was killed outright or its exit ran past its budget. A rewrite that fails leaves it\n      // tracked in L0's memory alone (\"Failure model\").\n      onTracked: (group, added) => addTracked(directory, group, added, { host, readTimeout }),\n      onSigns: (group, signs) => {\n        containmentSigns = signs;\n        if (recorded === undefined && attemptedEntry !== undefined) {\n          try { writeGroups(directory, [...readGroups(directory), { ...attemptedEntry, ...signs, settled: true }], { host, readTimeout }); }\n          catch { /* The writer retains the omitted processes in its failed-write memory. */ }\n        }\n      },\n      // On Rigger's own exit, L0 kills and records the group, and then hands it here with how the\n      // command ended, its exit code or why its status could not be read, to retain its signs or remove its sign-free entry and\n      // record the dispatch's end, which says why the entry was kept where the record refused its\n      // removal. No caller is left to hear of a\n      // refused end, so L0 writes this refusal to standard error. L0 can hand over a dispatch\n      // whose end L1 has already recorded, which is left as it is.\n      onExit: (group, { unswept, ...ending }) => {\n        if (ended) return;\n        ended = true;\n        const fields = { ...ending, ms: Math.round(clock() - began) };\n        if (folder !== undefined) fields.folderLeft = [unsweptFolder(folder, folderListing, 'Rigger exited before the CLI folder sweep')];\n        try {\n          // A group L0 killed bare has directories nothing swept, so the next start's kill needs its entry.\n          if (unswept === undefined) settleGroup(directory, group, containmentSigns);\n          else fields.kept = keptEntry(directory, group, { message: unswept });\n        } catch (cause) {\n          fields.kept = keptEntry(directory, group, cause);\n        }\n        try {\n          events.emit('dispatch.end', fields);\n        } catch (cause) {\n          throw refused(id, card, [{ event: 'dispatch.end', ...fields, cause }]);\n        }\n      },\n    });\n  } catch (thrown) {\n    failure = thrown;\n    if (failure.startCause?.command !== undefined) {\n      const { command: named, ...cause } = failure.startCause;\n      failure.startCause = { ...cause, provider: provider ?? named };\n    }\n    result = thrown.result;\n  }\n  // The exit cleanup has ended the dispatch, and a process kept running past its ending records\n  // nothing more of it.\n  if (ended) {\n    if (failure !== undefined) throw failure;\n    return result;\n  }\n  ended = true;\n  // Whole containment keeps only the dispatch's remaining signs. A failure before containment\n  // settles keeps the running entry for the next start. A refused rewrite accompanies the\n  // original event refusal, or carries the result where the command ran.\n  if (recorded !== undefined && (failure === undefined || failure.code === EVENT_REFUSED)) {\n    try {\n      settleGroup(directory, recorded, containmentSigns);\n    } catch (recordFailure) {\n      const kept = keptEntry(directory, recorded, recordFailure);\n      if (failure === undefined) {\n        failure = Object.assign(new Error(`${named(id, card)} ran ${command}, which exited ${result.exit}, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });\n      } else {\n        failure.message += `\\nand ${kept}`;\n        failure.recordFailure = recordFailure;\n      }\n    }\n  }\n  // Every append is tried whatever became of those before it, so a refused timeout event still\n  // leaves the dispatch its end.\n  const unrecorded = [];\n  const record = (event, fields) => {\n    try {\n      events.emit(event, fields);\n    } catch (cause) {\n      unrecorded.push({ event, ...fields, cause });\n    }\n  };\n  if (result?.timedOut) record('dispatch.timeout', { timeout });\n  // One end for every start L1 recorded, carrying the exit code where the command ran, or why it\n  // did not start (the architect's ruling 2, §4, on #332).\n  const ms = Math.round(clock() - began);\n  const folderLeft = folder === undefined ? [] : folderListing === undefined\n    ? [unsweptFolder(folder, folderListing, `L1 did not list or sweep its CLI folder: ${failure.message}`)]\n    : result === undefined\n    ? [unsweptFolder(folder, folderListing, `the command did not start or settle, so its CLI folder was not swept: ${failure.message}`)]\n    : sweepCliFolder(folderListing);\n  const folderFields = folderLeft.length === 0 ? {} : { folderLeft };\n  record('dispatch.end', result === undefined ? { reason: failure.message, ms, ...folderFields } : { exit: result.exit, ms, ...folderFields });\n  if (unrecorded.length > 0) failure = alongside(failure, refused(id, card, unrecorded, result));\n  const signs = failure?.signs ?? signsStanding(directory, { host, readTimeout });\n  if (signs.length > 0) {\n    if (failure !== undefined) failure.signs = signs;\n    else result = { ...result, signs };\n  }\n  if (failure !== undefined) throw failure;\n  return result;\n}","start":7284,"ordinal":10,"line":97,"reason":"Preserve both reviewed builders through the L1 forwarding call to runCommand."},
   ```

   At `e3d6744d`, line 2009:

   ```
     {"file":"src/execution/run.mjs","name":"dispatch","kind":"statement","text":"export async function dispatch({ id, card, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, judge, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {\n  // L3 allocates the id (the architect's ruling 1, P4 on #332), and an entry without one could\n  // not be told from another dispatch's. Null and the empty string are no id either.\n  if (id === undefined || id === null || id === '') throw startFailure(Object.assign(new Error(`L1 was given no dispatch id, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');\n  // An id or card the record would refuse on its next read would refuse every later dispatch and\n  // start, so it is refused here, before anything is recorded or started.\n  if (!holdsDispatch(id, card)) throw startFailure(Object.assign(new Error(`L1's record of process groups cannot hold dispatch id ${JSON.stringify(id)} with card ${JSON.stringify(card)}, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');\n  const events = sink.emitter({ layer: 'L1', card, dispatch: id });\n  const began = clock();\n  const start = { command, timeout, ...(workspace === undefined ? {} : { workspace }), ...(facts === undefined ? {} : { facts }), ...(digest === undefined ? {} : { digest }) };\n  try {\n    events.emit('dispatch.start', start);\n  } catch (cause) {\n    throw refused(id, card, [{ event: 'dispatch.start', ...start, cause }]);\n  }\n  let recorded;\n  let attemptedEntry;\n  let folderListing;\n  let judgeListing;\n  let result;\n  let failure;\n  let containmentSigns;\n  // Whether L1 has recorded the dispatch's end, or is about to in the step it is taking.\n  let ended = false;\n  try {\n    // The record is shown writable before anything starts, by writing it back as it stands, so a\n    // dispatch whose group could not be recorded runs no command.\n    const entries = startingGroups(directory, { host, readTimeout });\n    try {\n      writeGroups(directory, entries);\n    } catch (cause) {\n      throw startFailure(Object.assign(new Error(`L1 cannot write its record of process groups in the state directory ${directory}, so dispatch ${id} did not start ${command}: ${cause.message}`, { cause }), { code: NOT_STARTED }), 'groups-unwritable');\n    }\n    // The dispatch's directory, its workspace's real path, as the record names it and L0's census\n    // of it compares.\n    const { escape, place, identity, startCause } = workspace === undefined ? {} : dispatchPlacement(cwd, workspace, directory);\n    if (escape !== undefined) throw Object.assign(new Error(`dispatch ${id} did not start ${command}: ${escape}`), { code: NOT_STARTED, startCause });\n    // A role's scratch directory, by its real path, device and inode, as the record names it and\n    // L0's census of it compares (the architect's ruling 20 on #467).\n    const { unread, held } = scratch === undefined ? {} : scratchHeld(scratch);\n    if (unread !== undefined) throw startFailure(Object.assign(new Error(`dispatch ${id} did not start ${command}: ${unread}`), { code: NOT_STARTED }), 'directory-unusable');\n    if (folder !== undefined) folderListing = listCliFolder(folder);\n    if (judge !== undefined) judgeListing = listJudgeDirectory(workspace);\n    result = await runCommand({\n      command,\n      args,\n      input,\n      cwd,\n      // In a card's workspace, an inherited redirecting variable would send the command's git to\n      // another repository, which is #151's fault (the architect's ruling 1, A7, on #423).\n      env: workspace === undefined ? env : gitEnvironment(env),\n      timeout,\n      host,\n      readTimeout,\n      track: true,\n      directory: place,\n      scratch: held?.path,\n      emitter: sink.emitter({ layer: 'L0', card, dispatch: id }),\n      onGroup: (group, started) => {\n        // The window this leaves open. L0 spawns, then hands the group over in the same step, and\n        // this writes the entry before anything else runs. So between the spawn and the write\n        // there is one synchronous step, and no await. An engine killed by SIGKILL inside it leaves\n        // a group that no entry names, and no later start ends it. The dispatch's start event,\n        // which L1 appended before the spawn, still shows that dispatch, as a start with no end\n        // and no kill.\n        // The window is left open, not closed by holding the spawn until the write (the owner,\n        // round 4, and the architect's ruling 3, §6, on #332). Either of two findings reverses\n        // that: a production incident, in which an unpaired start's processes outlive a restart;\n        // or #335 (M2-S1) finding that an environment marker read through `ps` reaches a\n        // dispatch's processes, so a restart could find them without the record. #335 read the\n        // marker only from binaries that are not Apple's, and every survivor the Claude CLI left\n        // was one of Apple's (`docs/spikes/what-leaves-the-process-group.md`).\n        attemptedEntry = { group, started, dispatch: id, card, ...(place === undefined ? {} : { workspace: place, ...identity }), ...(held === undefined ? {} : { scratch: held }) };\n        addGroup(directory, attemptedEntry);\n        recorded = group;\n      },\n      // Each process L0's tracker adds is named in the entry, so a later start ends it after Rigger\n      // was killed outright or its exit ran past its budget. A rewrite that fails leaves it\n      // tracked in L0's memory alone (\"Failure model\").\n      onTracked: (group, added) => addTracked(directory, group, added, { host, readTimeout }),\n      onSigns: (group, signs) => {\n        containmentSigns = signs;\n        if (recorded === undefined && attemptedEntry !== undefined) {\n          try { writeGroups(directory, [...readGroups(directory), { ...attemptedEntry, ...signs, settled: true }], { host, readTimeout }); }\n          catch { /* The writer retains the omitted processes in its failed-write memory. */ }\n        }\n      },\n      // On Rigger's own exit, L0 kills and records the group, and then hands it here with how the\n      // command ended, its exit code or why its status could not be read, to retain its signs or remove its sign-free entry and\n      // record the dispatch's end, which says why the entry was kept where the record refused its\n      // removal. No caller is left to hear of a\n      // refused end, so L0 writes this refusal to standard error. L0 can hand over a dispatch\n      // whose end L1 has already recorded, which is left as it is.\n      onExit: (group, { unswept, ...ending }) => {\n        if (ended) return;\n        ended = true;\n        const fields = { ...ending, ms: Math.round(clock() - began) };\n        if (folder !== undefined) fields.folderLeft = [unsweptFolder(folder, folderListing, 'Rigger exited before the CLI folder sweep')];\n        // Rigger is exiting and cannot wait on git, so L1 removes nothing, and no caller is left to\n        // print what stays, so L1 prints it to standard error.\n        if (judge !== undefined) {\n          fields.judgeLeft = [retained(workspace, card, judge, 'Rigger exited while the judge ran')];\n          printLeft(fields.judgeLeft);\n        }\n        try {\n          // A group L0 killed bare has directories nothing swept, so the next start's kill needs its entry.\n          if (unswept === undefined) settleGroup(directory, group, containmentSigns);\n          else fields.kept = keptEntry(directory, group, { message: unswept });\n        } catch (cause) {\n          fields.kept = keptEntry(directory, group, cause);\n        }\n        try {\n          events.emit('dispatch.end', fields);\n        } catch (cause) {\n          throw refused(id, card, [{ event: 'dispatch.end', ...fields, cause }]);\n        }\n      },\n    });\n  } catch (thrown) {\n    failure = thrown;\n    if (failure.startCause?.command !== undefined) {\n      const { command: named, ...cause } = failure.startCause;\n      failure.startCause = { ...cause, provider: provider ?? named };\n    }\n    result = thrown.result;\n  }\n  // The exit cleanup has ended the dispatch, and a process kept running past its ending records\n  // nothing more of it.\n  if (ended) {\n    if (failure !== undefined) throw failure;\n    return result;\n  }\n  ended = true;\n  // Whole containment keeps only the dispatch's remaining signs. A failure before containment\n  // settles keeps the running entry for the next start. A refused rewrite accompanies the\n  // original event refusal, or carries the result where the command ran.\n  if (recorded !== undefined && (failure === undefined || failure.code === EVENT_REFUSED)) {\n    try {\n      settleGroup(directory, recorded, containmentSigns);\n    } catch (recordFailure) {\n      const kept = keptEntry(directory, recorded, recordFailure);\n      if (failure === undefined) {\n        failure = Object.assign(new Error(`${named(id, card)} ran ${command}, which exited ${result.exit}, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });\n      } else {\n        failure.message += `\\nand ${kept}`;\n        failure.recordFailure = recordFailure;\n      }\n    }\n  }\n  // Every append is tried whatever became of those before it, so a refused timeout event still\n  // leaves the dispatch its end.\n  const unrecorded = [];\n  const record = (event, fields) => {\n    try {\n      events.emit(event, fields);\n    } catch (cause) {\n      unrecorded.push({ event, ...fields, cause });\n    }\n  };\n  if (result?.timedOut) record('dispatch.timeout', { timeout });\n  // One end for every start L1 recorded, carrying the exit code where the command ran, or why it\n  // did not start (the architect's ruling 2, §4, on #332).\n  const ms = Math.round(clock() - began);\n  const folderLeft = folder === undefined ? [] : folderListing === undefined\n    ? [unsweptFolder(folder, folderListing, `L1 did not list or sweep its CLI folder: ${failure.message}`)]\n    : result === undefined\n    ? [unsweptFolder(folder, folderListing, `the command did not start or settle, so its CLI folder was not swept: ${failure.message}`)]\n    : sweepCliFolder(folderListing);\n  const folderFields = folderLeft.length === 0 ? {} : { folderLeft };\n  const ending = result === undefined ? { reason: failure.message, ms, ...folderFields } : { exit: result.exit, ms, ...folderFields };\n  // A judge's leftovers go once the dispatch has settled, with a result or without one, since L0\n  // contains a group it started before it rejects, and the end names what stays (`R-WORK-67`).\n  // Should Rigger exit while git is asked, its exit records the end, keeping the directory.\n  const exiting = () => {\n    const judgeLeft = [retained(workspace, card, judge, 'Rigger exited while L1 asked git about its leftovers')];\n    printLeft(judgeLeft);\n    record('dispatch.end', { ...ending, judgeLeft });\n  };\n  if (judgeListing !== undefined) sorting.add(exiting);\n  const judgeLeft = judgeListing === undefined ? [] : await judgeSwept(judgeListing, { card, role: judge }, cwd, sink.emitter({ layer: 'L0', card, dispatch: id }));\n  sorting.delete(exiting);\n  const judgeFields = judgeLeft.length === 0 ? {} : { judgeLeft };\n  record('dispatch.end', { ...ending, ...judgeFields });\n  if (unrecorded.length > 0) failure = alongside(failure, refused(id, card, unrecorded, result));\n  if (judgeLeft.length > 0) {\n    if (failure !== undefined) failure.judgeLeft = judgeLeft;\n    else result = { ...result, judgeLeft };\n  }\n  const signs = failure?.signs ?? signsStanding(directory, { host, readTimeout });\n  if (signs.length > 0) {\n    if (failure !== undefined) failure.signs = signs;\n    else result = { ...result, signs };\n  }\n  if (failure !== undefined) throw failure;\n  return result;\n}","start":8258,"ordinal":12,"line":109,"reason":"Preserve both reviewed builders through the L1 forwarding call to runCommand."},
   ```

## `test/suite.sh`'s hash

`git show e3d6744d:test/suite.sh | shasum -a 256` prints
`1edfe57cb1a8be74c437233d7ac05cf56304a48d298772e504df31c42bd3409f  -`.
`.github/workflows/ci.yml` at `e3d6744d`, line 320, in `projectSources`:
`"test/suite.sh": "1edfe57cb1a8be74c437233d7ac05cf56304a48d298772e504df31c42bd3409f",`.
The two are equal.

## Restricted fix (PV-K63)

The round-3 reviewer, at `46515ace`, found two faults. Round 3 was the last, so the coordinator's
ruling PV-K63 allowed one fix limited to them. Each fix below began with a failing test, then the
smallest change, then a receipt. Nothing else changed. The fix commit is
`7adf45624adf5aac1845f706f8ffb61e4a95a79e`. Every line it changes is in "Lands in" and, under
`test/`, is a G3 addition to a test this card added.

### S2 when the first lookup of the head's real path fails

When the sweep read the replaced head's device and inode but could not read its real path, it named
the head with no real path. Once the symbolic link the first make went through was gone, the next
make resolved that old spelling into a path under the missing link. The path did not match, so the
make admitted the head and replaced it. `judgeChecked`'s `here` (`src/execution/workspace.mjs`) now
keeps such an entry by its device and inode where the path it named is no longer there, as it
already did where that path could not be resolved.

This covers one case alone: the old spelling is already gone, and stays gone, when the next make
checks. Both round-4 judges showed the head still lost where that spelling is pointed elsewhere, and
the architect where it is there when the make first looks and goes before the make has decided.
Ruling PV-U60 moved both to #1746, and this entry claims no protection for either.

- Test: a fourth row of the spelling table in `test/judge-leftovers-sweep.test.mjs`, "S2, where
  the head's real path could not be read when it was kept". During the sweep, the row moves the
  symbolic link aside only while the head's real path is read, so the file system's own `ENOENT`
  answers, and puts it back. It asserts that premise: the error code was `ENOENT`, and the kept
  entry has an identity and no `real`. Then it moves the link away and makes the directory through
  the root itself, as S2 does. The other three rows, and the test that admits a head that is no
  longer the one kept, are unchanged.
- Red, on the laptop over `46515ace` with the test added and the source unchanged:
  `ℹ tests 5`, `ℹ pass 3`, `ℹ fail 2` (the new row and its parent), failing
  `AssertionError [ERR_ASSERTION]: The validation function is expected to return "true". Received false`
  with `Caught error: Error: L1 asked git`. The make went past the kept head to git.
- Green, on the laptop with the fix: the whole sweep file passed, `ℹ tests 42`, `ℹ pass 42`,
  `ℹ fail 0`.
- Search, for every place a kept entry without a real path is resolved through its named spelling:
  `grep -n "real(entry.path)\|entry\.real" src/execution/workspace.mjs`. Hits: `:887`, the entry
  with a real path, which compares that; `:889`, the one this fix changes.
- Receipt R13: on the mini, with `7adf4562` checked out (the receipt's
  `head`), base `d7cce1d3`, `--source src/execution/workspace.mjs`, anchor
  `return lstatOrAbsent(entry.path) === undefined || real(entry.path)` (found once), replacement
  `return real(entry.path)`, `--count 1`, test file `test/judge-leftovers-sweep.test.mjs`, pattern
  "spelled differently". `"mutated": true`, `"status": "killed"`; the unmutated and restored runs
  exited 0. The new row failed on an assertion: `The validation function is expected to return
  "true". Received false ... Error: L1 asked git`. Its parent reports only that a subtest failed.

### The SIGTERM host fixture's second dispatch

The SIGTERM host test's stand-in ended every dispatch with `exec /usr/bin/tail -f /dev/null`. If
the next make wrongly admitted the judge, its dispatch held on that until the role's timeout. So
the test never reached the refusal assertion that would report the fault. Only the first dispatch
holds now. It writes a marker in the test's own temporary directory before it holds, and any later
dispatch, which finds the marker, ends at once. It wrote that marker after the sentinel, which left
a gap that "Split and fixture fix (PV-U60)" closes.

- Red, a receipt on the laptop at `46515ace`, before the fixture changed. It used the reviewer's
  mutant: `--source src/execution/run.mjs`, anchor `  return left;` in `keptOnExit`, replacement
  `  return left.slice(0, 1);`, so the end record drops the head that the writer still prints;
  test file `test/judge-leftovers.test.mjs`; pattern "ended by SIGTERM while a judge that replaced";
  `--timeout 600`. It reported `"status": "no verdict"`, `"reason": "mutant run exceeded its
  timeout"`, the mutant run `"timedOut": true`, exit 137, no failure reported; the unmutated and
  restored runs exited 0.
- Green, on the laptop with the fixture changed: the spelling and SIGTERM host tests, `ℹ tests 7`,
  `ℹ pass 7`, `ℹ fail 0`.
- Search, the reviewer's: `grep -n -E 'tail -f /dev/null|const again = here\.verb\(' test/judge-leftovers.test.mjs`.
  Hits:
  - `:850` and `:870`: the two older SIGTERM tests. Each runs one invocation, which SIGTERM ends,
    and makes no second one.
  - `:961`: the spelling test's second invocation. Its stand-in is `REPLACES_HEAD` alone, which
    ends, so a second dispatch would end.
  - `:1020` and `:1045`: this fix.
- Receipt R14, the same mutant at the fix commit: on the mini, `head` `7adf4562`, base `d7cce1d3`,
  `--timeout 600`, the rest as in the red above. `"mutated": true`, `"status": "killed"`; the mutant
  run exited 1 with `"timedOut": false`, and the unmutated and restored runs exited 0. Both rows,
  "listing" and "exit", failed on an assertion in `refusedHead`, `AssertionError [ERR_ASSERTION]: []`,
  the refusal's `workspace.failed` events being none. Their parent reports only that its subtests
  failed.

### Runs at the fix commit

On the mini, with `7adf45624adf5aac1845f706f8ffb61e4a95a79e` checked out, each run printed the
commit checked out before and after it, and an empty `git status --porcelain`:

- The fix commit's own hook ran `npm test` and passed: `ℹ tests 6820`, `ℹ pass 6818`, `ℹ fail 0`,
  `ℹ todo 2`.
- `npm test`, `checked-out=7adf45624adf5aac1845f706f8ffb61e4a95a79e status=0`: the script printed
  `npm-test-exit=0`; `ℹ tests 6820`, `ℹ pass 6818`, `ℹ fail 0`, `ℹ skipped 0`, `ℹ todo 2`.
- `npm run test:host -- test/judge-leftovers.test.mjs`, the same checked-out commit: the script
  printed `test-host-exit=0`; `ℹ tests 53`, `ℹ pass 53`, `ℹ fail 0`, `ℹ skipped 0`. S3 ran.

These runs are superseded by those under "Split and fixture fix (PV-U60)".

## Split and fixture fix (PV-U60)

Both round-4 judges, at `17c2e32f`, found two faults. The owner's ruling PV-U60 moved the first to
#1746: a kept head whose real path could not be read, and whose old spelling then changes. The
second, the SIGTERM fixture, is fixed here. `src/` is unchanged by this fix.

### The fixture's hold

The first stand-in wrote the sentinel, which lets the test send SIGTERM, before it marked its hold as
taken. A SIGTERM between the two left no marker, so a second dispatch that the next make wrongly
admitted would hold too. The invariant is that once the fixture has signalled it is ready, no later
dispatch can hold, whatever interrupts the first. The first dispatch now writes the marker, then
replaces the head and writes the sentinel, then holds. A sentinel therefore implies a marker. The fix
commit is `3daf366faa182983dd97f5d72e5b465dfecfe166`.

The judges' ordering, forced on the laptop over `17c2e32f` in both fixtures:

- The probe applies R14's mutant, `return left.slice(0, 1);` in `keptOnExit`. It pauses the first
  stand-in on a named pipe right after the sentinel, so the real SIGTERM ends it there. In place of a
  second dispatch's `tail` it writes a witness and exits. The command was
  `npm test -- --host --test-name-pattern='ended by SIGTERM while a judge that replaced' test/judge-leftovers.test.mjs`.
- Red, the old fixture: `ℹ tests 3`, `ℹ pass 0`, `ℹ fail 3`. In "listing" and in "exit" the marker was
  absent at SIGTERM (`"heldAtSigterm":false`) and the second dispatch reached the hold
  (`"secondEnteredHold":true`). Each failed
  `AssertionError [ERR_ASSERTION]: second dispatch reached the blocking tail`.
- The fixed fixture, same mutant and pause: `ℹ tests 3`, `ℹ pass 0`, `ℹ fail 3`. In both rows
  `"heldAtSigterm":true` and `"secondEnteredHold":false`, and each failed the missing-refusal
  assertion in `refusedHead`, `AssertionError [ERR_ASSERTION]: []`. That is the failure the mutant
  should give.
- Search, the architect's, for a fixture that signals readiness before it takes its one hold:
  `grep -nE 'tail -f /dev/null|const again = here\.verb\(|const written =|run\.child\.kill' test/judge-leftovers.test.mjs`.
  Hits: 
  - `:850`, `:855`, `:870` and `:875`: the two older SIGTERM tests, each one invocation with no
    second dispatch to hold.
  - `:961`: the spelling test's second invocation, whose stand-in holds nothing.
  - `:1022`, `:1031`, `:1039` and `:1047`: the fixture fixed here, the one that has both.

### The merge

`9868c355681e95459c07cd5ed38b577bb5193678` merges `origin/main` at `5d143562`. One file conflicted,
`test/network-boundary.test.mjs`, where both sides edited the same run of `REVIEWED_SITES`. The card
had moved the `line` of two `src/execution/run.mjs` entries, and main had added an entry for
`src/substrate/temporal.mjs` beside them. The merge keeps the card's two lines, since main did not
change `src/execution/run.mjs`, and main's added entry. Compared line by line, the merged file differs
from main's by exactly the card's edits, and from the card's by exactly main's.

### Runs at the final code commit

Each with `9868c355681e95459c07cd5ed38b577bb5193678` checked out, printing that commit and an empty
`git status --porcelain` before and after:

- `npm test`, on the mini: `npm-test-exit=0`; `ℹ tests 6875`, `ℹ pass 6873`, `ℹ fail 0`,
  `ℹ skipped 0`, `ℹ todo 2`.
- `npm run test:host -- test/judge-leftovers.test.mjs`, on the laptop: `test-host-file-exit=0`;
  `ℹ tests 53`, `ℹ pass 53`, `ℹ fail 0`, `ℹ skipped 0`. S3 ran.
- `npm run test:host`, the whole host suite, on the laptop: `test-host-all-exit=0`; `ℹ tests 3122`,
  `ℹ pass 3018`, `ℹ fail 0`, `ℹ skipped 104`, `ℹ todo 0`. It ran on the laptop because main's new
  host tests need the `temporal` CLI, which the mini lacks. Of the skips, 102 are live runs that an
  environment variable opts into, and 2 need a file system that does not resolve a mixed-case alias.
- Receipt R14, on the mini, as above with base `5d143562`: `"mutated": true`, the anchor found once,
  `"status": "killed"`. The mutant run exited 1 with `"timedOut": false`; the unmutated and restored
  runs exited 0. "listing" and "exit" each failed `AssertionError [ERR_ASSERTION]: []`.
- Receipt R13, on the mini, as above with base `5d143562`: `"mutated": true`, the anchor found once,
  `"status": "killed"`, the new row failing its refusal predicate with `Error: L1 asked git`; the
  unmutated and restored runs exited 0. It proves only the case where the old spelling is already
  gone.

The other receipts above were run at `a48ceaa8` and not again. Neither this fix nor the merge changes
`src/execution/run.mjs`, `src/execution/workspace.mjs` or `test/judge-leftovers-sweep.test.mjs`.
PV-K63's fix, between them, changed one condition in `judgeChecked` and added the fourth spelling row.

This entry's commit follows the merge, and `git diff 9868c355` to the head changes only
`docs/journal/`.
