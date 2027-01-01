ABOUTME: Journal entry for card #2240, the inventory of what the host-bound activities exchange with
the engine: its branch, its route and what the reading found.

# 2240: what crosses the host boundary

- **Branch:** `rigger-2240`, the topic rule `rigger-{number}` in `rigger.config.mjs`.
- **Route:** kind `change`, label `type:change`. Maker `engineer` on `claude`; judges `reviewer` and
  `architect`, each on `codex` as the kind maps a `claude` maker. The card carries no
  `maker:codex` label.
- **Read at:** `main` at `d2efe5bb628eee7fa6ac90ebea6eb30dd4fc123b`. The inventory is
  `docs/proposals/host-boundary-inventory.md`.
- **Found:** the answer to each of the verdict's questions is "no". The composed instruction has no
  admissible way to the card's host, and the re-plan at 1456#8267357423 names no card that builds
  one (judgment from reading that comment).
- **Found:** a kill the sink refuses during group ending leaves as `activity-failed`, not
  `event-refused`, because `endRecordedGroups` throws an error with no code
  (`src/execution/run.mjs:778-781`). Read, not run. It is outside this card and needs its own.
- **`doc-references.json`:** unchanged; `check:references` asked for no entry.
- **Preflight:** `npm run preflight -- 2240` at `51326c4d` reported `clean: failed` on one untracked
  file under `.claude-tmp/`, the session shell's own output file for the running command. Every
  other line it reported passed.

## Rulings at `13f9966d`: shared state, classes and readers

Both judges returned items 5, 6 and 7 unmet. The faults and the search made for each, over source
unchanged since the commit the inventory names:

- **A held or host-side value left out.**
  - `grep -ohE '(held|held\.attempt|held\.labelReads|ran|latest|failure|result)\.[a-zA-Z]+ =[^=]'`
    over `activities.mjs`, `loop.mjs` and `run.mjs` hit: `failure.judgeLeft`, `.message`,
    `.recordFailure`, `.signs`, `.stack`, `.startCause`; `held.attempt.unmade`, `.workspace`;
    `held.directories`, `.merged`, `.role`, `.roleDirectory`, `.roleFailure`, `.settle`;
    `latest.begun`, `.failed`; `ran.concluded`, `.decision`, `.firstFailure`, `.pending`, `.steps`.
    `failure.stack` is not an instance: `leaving` clears it on the failure it composes.
  - `grep -ohE 'Object\.assign\((failure|held[.a-zA-Z]*|latest|result|cause)[^)]*\)'` over those,
    `role.mjs` and `workspace.mjs` hit: `path` (twice), `maker` and `provider`, `read` and
    `escalated`, `limitedBy`'s fields, `scratch`, `code` and `unrecorded` (twice).
  - `grep` for `host.` uses in `src/substrate` and `src/execution` gave the host interface. What
    `host`, `state`, `environment` and `role` hand over now has its own table.
- **A listed value with no class, no layer, or a replacement no row admits.** Read each table of the
  inventory against `ARCHITECTURE.md`'s data rule. Fixed: the `makerOf` and `now` layers, sign
  `pid`, the run id, attempt id and dispatch id replacements, and every event field.
- **A non-admissible value with no readers named.** Readers of the record came from
  `grep -rnE 'readRecord|record\(\)|readEvents' src` and a search for event-name comparisons:
  `report.mjs`, `escalation.mjs`, `transitions.mjs`, `judges.mjs`, `loop.mjs`, `workspace.mjs`,
  `facts.mjs`, `sink.mjs`, `push.mjs` and `setup-gate.mjs`. `setup-gate.mjs` is not an instance: it
  reads `settings.created` alone, which no listed activity records.
- **Checks after that change:** `npm run check:references` and `npm run check:headers` exited 0.
  `npm test` failed once and then passed twice: 11950 tests, 0 failures, 1 skipped, 2 todo.
  `npm run preflight -- 2240` at `30597e3b` failed `clean` alone, on the session shell's own output
  file under `.claude-tmp/`.
- **Seen outside this card:** that one failing `npm test` run refused `setTimeout` arms of 300000 ms
  in `test/acceptance-merge.test.mjs` ("once leaves the pull unmerged when a sound judge counts too
  few items"). It did not recur. It may belong to the loaded-host family of #2156 (judgment); it
  needs its own card or a join there.

## Rulings at `b667015d`: attempt fields, stored Promises and reader lists

Both judges returned items 6 and 7 unmet. The attempt table of the section above had left one row
classed "engine-side only". Searches ran from `src/`, whose files are unchanged since the commit the
inventory names; hits in comments are left out.

- **A listed value with no class.**
  - `grep -nE "engine-side only|classed above|fields below"` over the inventory, after the change,
    hit the `dispatch` inputs paragraph and the `answer`, `attempt` and `panel` rows. Each points to
    rows that carry a class, so none is an instance.
  - The nine attempt fields now have one row each.
- **A stored value classed only by what it will hold.**
  - A search of `activities.mjs` for writes to `held`, `ran` and `latest`, and for `.then(`,
    `Promise.withResolvers` and `new Promise`, found two Promises stored on the held entry:
    `ran.concluded.answer` (`:404`) and `ran.pending` (`:1547`). Both are now classed apart from
    what they resolve to. `hold.closer` and `hold.notice` are not instances: they sit in `activities`'
    own maps, which no listed activity reaches.
- **An incomplete reader list.** Every non-admissible row was read again against these:
  - `grep -rnE '\.(continuing|continued|startHead|rulings|startBody|firstFailure|unstarted|startsFrom|line)\b' scheduling workflow execution`:
    `attemptOf`, `progressOf`, `composition`, `prepareWorkspace` and `decide` in `activities.mjs`;
    `closed` for `firstFailure`; `facts.mjs` and `next-action.mjs` for `.line`, which is the forge's
    line and no instance.
  - `grep -rnE '\.(instruction|evidence|check|comment|agent|run|cwd|facts)\b' scheduling workflow execution substrate`:
    `marker.mjs`, `escalation.mjs` (`dispatchedEscalation`, `answeredInstruction`), `transitions.mjs`
    `toldOf`, `judges.mjs`, `role.mjs`, `step.mjs`.
  - A search for `readRecord`, `record()`, `readEvents`, `newestEvent` and event-name comparisons:
    `workspace.mjs` `madeAt`, `newestEvent`, `shownMade` and `keptWhole`, `transitions.mjs` `turnOf`,
    `escalation.mjs`, `judges.mjs`, `report.mjs`, `facts.mjs`, `loop.mjs` and `setup-gate.mjs`.
  - Readers added, beside the two the reviewer named: `item`, `makerId`, `escalation`, `refused`,
    `attempt.id`, `attempt.unmade`, `panel[role].decision`, the workspace path, `stdout`,
    `environment`, `columns`' names, `answers`, `removeScratch`'s path, `cwd`, and the envelope's
    `dispatch`.
- **Checks after that change:** `npm run check:references` and `npm run check:headers` exited 0.
  `npm test` reported 11950 tests, 0 failures, 1 skipped, 2 todo. `npm run preflight -- 2240` at
  `9703533b` failed `clean` alone, on three untracked files under `.claude-tmp/`: the session
  shell's output file, and two scratch files this session wrote and was refused approval to remove.
