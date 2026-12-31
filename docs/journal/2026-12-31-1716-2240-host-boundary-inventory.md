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
