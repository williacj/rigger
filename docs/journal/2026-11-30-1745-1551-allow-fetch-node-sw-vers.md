ABOUTME: Card 1551: the shipped and live Claude Code allow list gains git fetch, node and sw_vers, each for a refusal a real dispatch met, and still admits no gh api.

# Card 1551: git fetch, node and sw_vers allowed

`.claude/settings.json` and `templates/claude/settings.json` each gain three allow entries, and their deny lists are unchanged. Each entry answers an evidence row in the card's "The need" table:

| Entry | Evidence row | Escalation it came from |
|---|---|---|
| `Bash(node:*)` | E1, and E4 | E1: #1513's maker could not run the probe its acceptance asked for (1513#7293898920). E4: #1256's maker could not run `node --test` on one file (#1401's body) |
| `Bash(sw_vers:*)` | E2 | #1513's maker could not read the macOS version (1513#7293898920) |
| `Bash(git fetch:*)` | E3 | #1514's maker could not read the public record at `refs/rigger/events` (1514#7293911979) |

E5 adds nothing, because the adapter's escalation exception already answers it.

`gh api` stays out. A Claude Code allow rule matches a prefix, so any `gh api` rule also admits the same command with a write flag added. E3, the one read that needed it, is a git ref, and `git fetch` reaches that.

The exact-list test in `test/init.test.mjs` names the eighteen entries. It was red against the fifteen entries at `5e685261` before the settings changed. Only its list lines changed, within the card's grant class. Its title stays as it was at `5e685261`, so the change adds no test.

The first full `npm test` in the new worktree failed 74 tests, all because the worktree had no `node_modules`. After `npm ci`, every test passed. A fresh worktree needs `npm ci` before its first suite run.

A live dispatched session could not prove the wiring before merge. A test-made `CLAUDE_CONFIG_DIR` has no credential on this host unless the owner sets `CLAUDE_CODE_OAUTH_TOKEN`. The card was revised so that the judge runs `sw_vers` and `node --version` itself. The coordinator records whether the wiring works when #1513 and #1514 are re-dispatched after merge.
