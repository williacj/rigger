ABOUTME: Card #2053's record: the restart harness as workers running the dispatch activity, the
route, how each test keeps its case, and the runs and receipts judges read.

# Card #2053: the restart harness as workers running the dispatch activity

**Branch:** `rigger-2053`, which the `{number}` topic rule names. **Route:** kind `change`, no
`maker:` label, so the maker is `engineer` on Claude and the agent judges `rigger.config.mjs`
names for a Claude maker are dispatched on Codex.

## What each file became

| File | At the head |
|---|---|
| `test/mid-dispatch-engine.mjs`, `test/step-engine.mjs` | A worker in the engine's process running L3's `dispatchRole` or `dispatchStep`, under the test-only `inTurn` workflow. The shared part is `test/engine-worker.mjs`. |
| `test/restart.test.mjs` | Its world binds the claims double (`test/restart-world.mjs`). Each claim runs the card workflow's own choices over L3's activities, through `cardRun`. |
| `test/restart-kill.test.mjs`, `test/step-restart-kill.test.mjs` | Unchanged lines, run over the rewritten helpers. |

The stand-in engines run a test-only workflow under an id and task queue of their own, not
`card-<n>`. A `card-<n>` run left open by the killed engine would be taken up by the restart, and
the tests at the base have the restart claim the card afresh.

`test/card-run.mjs` gained the `empty` and `move` steps as added lines, which a restart's claims
reach and no earlier caller did. No line of `src/`, `test/suite.sh` or the five text-only readers
changed, and `npm run matrix` left `docs/derived/test-matrix.md` as it was.

## Counterparts and declarations

Every test at the base stays, under its name, in its file, with its `// proves` line
(`R-STATE-1`, `R-STATE-2`, `R-STATE-10`, `R-STATE-11`, `R-STATE-12`, `R-STATE-17`,
`R-STATE-29`). `test/restart.test.mjs` keeps each assertion and adds one: the claim of card X
carries its number alone.

## Runs

Measured on 2027-01-01 on the owner's Mac, macOS 27.2.1, Node 26.

- `npm test` at `7c891414`: 12310 tests, 12307 pass, 0 fail, 1 skipped, 2 todo.
- `npm run test:host -- test/restart-kill.test.mjs test/step-restart-kill.test.mjs`, with
  `loop()` edited to throw wherever it is handed no claims dependency: 24 pass, 0 fail.
- `npm test -- test/restart.test.mjs`, with the same edit: 12 pass, 0 fail. The edit was removed
  after the two runs and is in no commit.
- `npm run test:host -- test/card-workflow-host.test.mjs`, which loads `card-run.mjs`: 85 pass,
  0 fail.
- `npm run preflight -- 2053` at `7c891414`: every check passed but `clean`, which named a
  file under an untracked `.claude-tmp/` that this work did not make.

## Receipts

Both mutations are of `src/scheduling/pull-order.mjs`, against `test/restart.test.mjs`, at head
`7c891414` and base `6a3a4d1e`.

- `mutation:receipt`, `[columns.coding, columns.review, columns.owner]` to
  `[columns.review, columns.owner]`, `--test-name-pattern "fresh engine dispatches both
  again|dispatches redos before"`: **killed**. Both named tests fail on their assertion of the
  dispatched cards (card 1, and cards 8 and 9, missing). The same mutation over the whole file
  gave **no verdict**.
- `mutation:receipt`, `Number(b.redo) - Number(a.redo)` to `Number(a.redo) - Number(b.redo)`:
  **killed**.
- `proof:diff test/restart.test.mjs`: all 12 tests pass at the base and at the head, each reported
  `passes at the base: proves nothing new`. The card retargets tests and claims no new behaviour.

No mutation is claimed for the host files.
