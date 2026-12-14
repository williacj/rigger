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

- "L1 refuses a judge's directory whose head is the one the judge's last dispatch replaced and L1
  kept, before any git call, where the root it was kept under and the root it is made under are
  spelled differently": rows S1, S2 and S3 of "Root spellings". It catches a kept path matched by
  its spelling. S3 skips, saying so, on a volume that does not fold case.
- "L1 refuses a judge's directory whose head the judge replaced and L1 kept under a symbolic link
  to the root, once that link is gone, ...": the head is kept through the sweep under the link,
  the link is moved away, and the make through the root itself must refuse it. It catches a
  kept entry matched by resolving its old spelling at the next make.
- "on Rigger's exit L1 writes to standard error the judge's directory and the head the judge
  replaced, ...": it runs `keptOnExit` with an unrelated leftover that disappears as the exit first
  reads a path in the judge's directory. It captures every write to descriptor 2 and compares
  those bytes with a literal, then hands the entries to `judgeChecked`, which must refuse the
  head. A second call with standard error refusing the write must answer the same entries. It
  catches an unescaped write, an exit that names no replaced head, a head named without its
  identity, an exit whose naming fails on an unrelated leftover, and an end lost to a failed write.
- "L1 keeps a directory whose .git is a symbolic link to an ordinary file, ...": the test at `:107`
  at `e3d6744d`, rewritten under G2, with git's measured answer supplied.
- "L1 keeps a directory replaced while git is asked about it, ...": lines added under G3 replace
  `swapped.txt` just after the last listing reads it. Round 2 adds an existence assertion ahead
  of the byte read, so removing the identity check just before removal fails on an assertion.
- "the shared escape ..." and "on Rigger's exit L1 names the judge's directory as kept, ...": no
  longer declare `R-WORK-67` (G1). Their fixtures supply their own strings to `printable`,
  `retained` and `leftLines`, and drive no leftover. They still check the escape and the line
  form; the exit-writer test above now proves the exit's naming. The first stays the counterpart
  of the newline host test through `rigger once`, whose route prints through `outsideText`,
  which is `printable`.

Host, in `test/judge-leftovers.test.mjs`, each with its `D29` rule 11 declaration:

- "rigger once, run again under another spelling of its worktree root ...": rows S1 to S3
  through the real `rigger once`, the root set in `worktrees.root`. In each row a file is added to
  the kept head after the first invocation, and in S2 the link the first invocation used is moved
  away before the second. Counterpart: the root-spelling test above.
- "rigger once, run after rigger run was ended by SIGTERM ...": row E1. A preloaded module in
  `rigger run` alone, through `NODE_OPTIONS`, moves an unrelated leftover beside `head` aside as
  L0's signal cleanup (`onSignal` on the stack) first reads a path in the judge's directory. The
  test asserts the leftover is gone, the head named in the output, the next make refused, and the
  sentinel and the whole directory unchanged. Counterpart: the exit-writer test above.
- The two older SIGTERM tests name the exit-writer test as their counterpart (G1, round 1).

## Searches

The round-2 fault class, "the record of a replaced head lost when something unrelated goes wrong
during Rigger's exit": `grep -n "atExit\|onExit\|keptOnExit\|printLeft\|retained(" src/execution/*.mjs`.
Hits: `dispatch`'s `onExit` (`run.mjs:209`) and `exiting` (`run.mjs:280`), both now through
`keptOnExit`, whose entries are built before the write and from no listing; `run.mjs:307`, the
`atExit` that runs `exiting`; and `src/execution/groups.mjs:163`, an `atExit` for the record of
process groups, which names no judge's tree. No other instance. Inside `keptOnExit`, a tree that
cannot be read is still named, without its identity, and the next make refuses a tree it cannot
read.

The class "a kept path matched by a spelling that may not outlive the keep", over `src/`:
`grep -rn "\.path === \|=== join(\|entry.real" src`. Hits: `src/cli/init.mjs:341`, `:348`, `:359`
compare template file names; `src/execution/groups.mjs:65` checks a field's type; `keep` in
`sweepJudgeDirectory` dedupes paths inside one sweep; and the line in `judgeChecked`. The kept
list is read only there.

The class "an `R-WORK-67` declaration on a helper-only formatting fixture":
`grep -n "leftLines(\|printable(" test/judge-leftovers.test.mjs test/judge-leftovers-sweep.test.mjs`.
Hits: the two tests above, now undeclared. No other test calls either.

The class "a removal helper called with no git answer, under a declaration whose requirement keeps
the fixture": `grep -n "swept(" test/judge-leftovers-sweep.test.mjs`, nine calls besides the
helper. Each asserts an outcome `R-WORK-67` gives. Only `:107` was an instance, rewritten in round 1.

The class "a mutation-required preservation check whose removal throws before its assertion":
the receipts' test bodies, `test/judge-leftovers-sweep.test.mjs`'s exit-writer, removed-link,
root-spelling, git-read-replacement and malformed-gitfile tests. Only `swapped.txt`'s byte read
came before an existence assertion; the receipts below name an assertion for every mutant.

## Runs

Every run went through a host's suite slot. "The mini" is macOS arm64 27.2.1, Node v26.13.0, on
APFS, which folds case; "the laptop" is macOS arm64, Node v26.13.0, on APFS. The code's final
commit is `4d2367bd2729b409bf18755dc2fc6dab7357c978`. This entry's commit follows it, and
`git diff 4d2367bd` to the head changes only `docs/journal/`.

At the final commit, each run printed the commit checked out before and after it, with
`git status --porcelain` empty:

- `npm test`, the mini, `checked-out=4d2367bd2729b409bf18755dc2fc6dab7357c978 status=0`: the
  script printed `npm-test-exit=0`; `ℹ tests 6819`, `ℹ pass 6817`, `ℹ fail 0`, `ℹ skipped 0`,
  `ℹ todo 2`.
- `npm run test:host -- test/judge-leftovers.test.mjs`, the mini, the same checked-out commit:
  the script printed `test-host-exit=0`; `ℹ tests 51`, `ℹ pass 51`, `ℹ fail 0`, `ℹ skipped 0`.
  S3 ran, not skipped.
- The laptop's commit hook ran `npm test` on the tree it then committed as `4d2367bd`, and passed:
  `ℹ tests 6819`, `ℹ pass 6817`, `ℹ fail 0`.

Round 2's red and green, on the mini:

- Red: the round-2 test files over the round-1 source, with `7692d22128a88073df9d5144ba2fc49b0393cc13`
  checked out. The two host tests exited 1, `# tests 5`, `# fail 3`. S2 failed `refusedHead`'s
  check for a refusal in the event record (`error: '[]'`) once its link was moved away. The
  SIGTERM test failed with the unrelated leftover moved aside during the exit, where `rigger run`'s
  output named the judge's directory and not its replaced head. The deterministic file did not
  load at that commit, which has no `keptOnExit`; its red is below.
- Deterministic red, on the laptop during the work, over the round-1 path-keyed design: the
  removed-link test failed `The validation function is expected to return "true" ... Error: L1
  asked git`, and the exit-writer test, with the disappearing leftover, failed its byte
  comparison, holding the directory's line alone.
- Green: the same tests over the round-2 change applied to `ef332161`: the host tests `# tests 5`,
  `# pass 5`; the whole deterministic file `# tests 41`, `# pass 41`.

An earlier round-1 laptop commit attempt was refused by its hook: one test failed,
`test/loop.test.mjs` "the target guard reports a held second-world board read before its shared
bound", with `{"kind":"inner target timeout",...}`. The laptop was loaded that afternoon (`sysctl
-n vm.loadavg` read a one-minute load of 121.45 before the work began), a judgment of the cause,
not a measurement at the failure. It passed in every other run. It is not this card's.

## Mutation receipts

Each from `npm run mutation:receipt` on the mini, with `4d2367bd2729b409bf18755dc2fc6dab7357c978`
checked out (the receipt's `head`), base `d7cce1d3aca2538805bb32819f1819db60971456`, `--count 1`,
test file `test/judge-leftovers-sweep.test.mjs`. Each reports `"mutated": true`, the anchor found
once, the unmutated and restored runs passing, `"status": "killed"`, and each mutant's failure is
an assertion.

- R1, the exit writer (the card's raw-write item). `--source src/execution/run.mjs`, anchor
  `writeSync(2, leftLines(left));`, replacement
  ``writeSync(2, left.map((each) => `rigger: card #${each.card}'s judge \`${each.role}\` left ${each.path} in its directory: ${each.reason}\n`).join(''));``,
  pattern "on Rigger's exit L1 writes". The mutant failed the byte comparison, `Expected values to
  be strictly equal`, the bytes holding a raw newline and tab in the name.
- R2, the identity check just before removal (the card's PV-U45 item). `--source
  src/execution/workspace.mjs`, anchor
  `answered.has(holding(relativePath)) && unchanged(relativePath) });`, replacement
  `answered.has(holding(relativePath)) });`, pattern "L1 keeps a directory replaced while git is
  asked about it". The mutant failed the assertion `L1 removed the replacement swapped.txt`. The
  sweep's listing is as at `e3d6744d`.
- R3, the kept path by real path. Anchor `(entry.real ?? real(entry.path)) === join(own, name)`,
  replacement `entry.path === join(path, name)`, pattern
  "spelled differently|once that link is gone". S1, S2, S3 and the removed-link test each failed
  `The validation function is expected to return "true". Received false ... Error: L1 asked git`.
- R4, a kept tree without its real path. Anchor `, real: realpathSync.native(at) }`, replacement
  ` }`, pattern "once that link is gone". The removed-link test failed the same refusal predicate.
- R5, an exit that names no changed tree. `--source src/execution/run.mjs`, anchor
  `  const left = [retained(workspace, card, role, why), ...changedTreesKept(listing, { card, role })];`,
  replacement `  const left = [retained(workspace, card, role, why)];`, pattern "on Rigger's exit
  L1 writes". The mutant failed the byte comparison: only the directory's line was written.
- R6, a failed write losing the end. `--source src/execution/run.mjs`, the `try`/`catch` around
  the write in `printLeft` replaced by the bare write. The mutant failed `assert.doesNotThrow`:
  `Got unwanted exception. Actual message: "EPIPE: broken pipe, write"`.
- R7, the rewritten `:107` test. Anchor
  `if (error.exit === 128 && error.stderr === NOT_A_REPOSITORY) answered.add(directory);`,
  replacement `if (error.exit === 128) answered.add(directory);`, pattern "symbolic link to an
  ordinary file". The mutant failed the assertion `L1 removed sub, whose .git git answered is no
  gitfile`.

`npm run proof:diff`, the mini, head `4d2367bd`, base `d7cce1d3`: `test/judge-leftovers.test.mjs`
reports `proves` (fail at the base, pass at the head) for S1, S2, S3 and the SIGTERM test, and 46
tests passing at both. `test/judge-leftovers-sweep.test.mjs` reports no verdict at the base for
all 41, since the head's file imports `keptOnExit`, which the base does not export; its new
tests' red is the receipts and the laptop red above.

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
