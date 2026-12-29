ABOUTME: Journal for #2192: the suite's reaper clears the suite's own day-old temporary folders, with the evidence for it.

# #2192 — Clearing the suite's old temporary folders

Branch `rigger-2192`. Route, from `rigger.config.mjs` and the card's one label `type:change`: kind
`change`, maker `engineer` on `claude`, judges `reviewer` and `architect` on `codex`.

## What was built

- `test/suite-old-folders.mjs` holds the rule. `test/suite-reaper` calls it once, as a run starts, on
  the folder holding the run's own directory, then waits for the run to end as before.
- The removal runs while the tests start. A first run on a host with much to clear can therefore keep
  the suite waiting at its end.
- `git worktree` is reached only through `test/git-repository.mjs`, which a test there requires, so the
  prune is a helper in that file. `test/proof-repository.mjs` copies the two added modules.
- `test/suite.sh` and `test/suite-guard.cjs` are unchanged.

## Choices the card left open

- `controls` is itself a folder one level down in `rigger-1216-evidence`. It is removed only when
  empty, by `rmdir`, so nothing the rule does not remove in its own right goes with it: a young or used
  folder, a file, or a link.
- A process uses a folder when the folder's own name appears in any command line on the host, or in a
  path `lsof` reports for this user. `controls` is matched as `rigger-1216-evidence/controls`, because
  the bare word is common. A match that is too wide only keeps a folder.
- Where `ps` or `lsof` fails, nothing is removed.
- `RIGGER_OLD_FOLDERS_PS` and `RIGGER_OLD_FOLDERS_LSOF` name the program run in place of each. They let
  a test make a read fail without rewriting source. A named program that exits 0 and lists no use would
  let a used folder go; only the two failure tests set them.

## Limits

- `lsof` run without privilege does not report another user's open files or working folders. Their
  command lines are read.
- No test covers a folder owned by another user, which takes a second account to make.
- Every suite run made while building this used the host's real temporary folder, so those runs applied
  the rule there.

## The judges' findings at `4dbc2993`

### Reviewer F1, a test fault

Class, as the finding states it: a failure-injection test asserts and replaces the exact text of a
process-command constant's declaration, so an equivalent edit fails it before its assertions.

The finding's search, `grep -rnE 'source\.split\(constant\)|source\.replace\(constant' test`, returned
`test/suite-reaper.test.mjs:1787` and `:1788` at `4dbc2993` and returns nothing at `7d2fd161`. Both
failure tests now name a failing program in the environment. Receipts s3 and s4 are the finding's two
reformattings, applied to the declarations as they now read; both survive.

A wider search of this session's own also returns `test/verdict-surface.test.mjs:396-397` and
`:421-422`, which replace a declared config path. They replace no process-command constant, so they are
not instances.

### Architect item 4, a behaviour fault

Class: a recursive removal is guarded by a check that sees only some kinds of what the directory
holds, so what it does not see goes with it.

Searched the head for removals and the listings guarding them:

- `grep -rnE "rmSync\(|rm\(.*recursive|rm -r|removeTemporaryDirectory\(" src scripts .github/scripts
  tools test/suite.sh test/suite-reaper test/suite-old-folders.mjs test/temporary-directory.mjs`
- `grep -rnE "isDirectory\(\)|readdirSync\(" src scripts .github/scripts tools
  test/suite-old-folders.mjs test/suite-reaper`

| Hits | Why it is or is not an instance |
|---|---|
| `test/suite-old-folders.mjs`, the removal of `controls` | the instance: its guard counted directories alone. Fixed |
| `test/suite-old-folders.mjs`, every other folder removed; `test/suite-reaper:256`; `test/temporary-directory.mjs:61` | removes a folder whole by intent, with no guard over what it holds |
| `src/execution/workspace.mjs:1656` | removes a scratch directory whole once `scratchReplaceable` allows it; `:1628`, the guard beside it, counts every entry |
| `src/cli/doctor.mjs:553`, `scripts/mutation-receipt.mjs:68`, `scripts/record-commit.mjs:61`, `scripts/gate-check.mjs:82`, `scripts/preflight.mjs:118` and `:204`, `.github/scripts/check-test-list-growth.mjs:102`, `.github/scripts/check-host-declarations.mjs:207`, `test/suite.sh`, `tools/coordinator/` | each removes a temporary file or folder of its own whole |

## Mutation receipts

`npm run mutation:receipt`, each at `7d2fd161`, on `test/suite-old-folders.mjs` with
`--test test/suite-reaper.test.mjs`. `test/suite-reaper.test.mjs` at the head equals its bytes there.
Each anchor was found once, each unmutated and restored run exited 0, and each source was restored.
A killed mutant's run exited 1 and a survivor's 0.

| Receipt | Anchor → replacement | What the mutant did | Name pattern | Result |
|---|---|---|---|---|
| m1 | `const DAY = 24 * …` → `26 * …` | a 25-hour folder is young | `25 hours ago` | killed |
| m2 | `const DAY = 24 * 60 * 60 * 1000;` → `const DAY = 0;` | every folder is old | `23 hours ago` | killed |
| m3 | `used.includes(named)) continue;` → `false) continue;` | use is ignored | `running process uses` | killed |
| m4 | the `MADE` pattern → `/./` | every folder name matches | `other names` | killed |
| m5 | `if (onlyEmpty) rmdirSync(path);` → `if (false) …` | `controls` goes with what it holds | `other names` | killed: `recent` is gone |
| m6 | `if (prune)` → `if (false)` | no worktree is pruned | `holds a worktree` | killed |
| m7 | `used = inUse();` → `try { used = inUse(); } catch { used = ''; }` | an unreadable list reads as empty, silently | `fails says so` | killed |
| m8 | `if (existsSync(path)) say(` → `if (false) say(` | a failed removal is silent | `cannot remove a folder` | killed |
| m9 | the `rmdirSync` line → remove `controls` recursively when it holds no directory | the fault the architect found | `other names` | killed: the file is gone |
| m10 | the same line → remove it when it holds no directory or file | a link does not keep `controls` | `other names` | killed: the link is gone |
| s1 | the unreadable-list message is reworded | same behaviour, other words | `fails says so` | survived (both) |
| s2 | `could not remove ${path}: ` → `left in place, ${path}: ` | same behaviour, other words | `cannot remove a folder` | survived |
| s3 | parentheses around the `PS` declaration's value | same value | `whose ps fails` | survived |
| s4 | parentheses around the `OPEN_FILES` declaration's value | same value | `whose lsof fails` | survived |

## The added tests

| Test, by the start of its title | Defect it catches | Receipt or record |
|---|---|---|
| removes each kind … 25 hours ago | a kind, or a level of the shared folder, is never cleared | reads only which folders remain, which the card fixes |
| keeps each kind … 23 hours ago | a folder under a day old is removed | reads only which folders remain, which the card fixes |
| keeps an old folder a running process uses | a folder in use is removed | reads only which folders remain, which the card fixes |
| keeps old folders of other names … | another name, a file, a link or its target is removed, or `controls` takes what it holds with it | reads only what remains on disk, which the card and the choice above fix |
| removes an old folder that holds a worktree | git keeps a registration of a removed folder | reads only the disk and `git worktree list`, which the card fixes |
| whose ps fails says so … | an unreadable `ps` is silent, removes, or changes the exit code | s1 and s3 survived |
| whose lsof fails says so … | the same, for `lsof` | s1 and s4 survived |
| cannot remove a folder says so … | a failed removal is silent or changes the exit code | s2 survived |

None declares `// proves`: the card claims no requirement.

## Verification

All on macOS 27.2.1, arm64, Node 26.

| Run | At | Result |
|---|---|---|
| the eight tests named `a run of the suite …`, before the fix | `7d2fd161`'s tests over `4dbc2993`'s source | 5 passed, 3 failed: a file under `controls` was gone, and neither failure test saw `/usr/bin/false` |
| `npm test` | `7d2fd161` | 11542 tests, 11539 passed, 0 failed, 1 skipped, 2 todo |
| `npm run test:host` on the eight files below | `7d2fd161` | exit 0: 854 tests, 854 passed |
| `npm run test:host`, the whole tier | the working tree later committed as `49423df2` | exit 0: 3298 tests, 3176 passed, 0 failed; not repeated since |

The eight host files are `suite-reaper`, `suite-tiers`, `check-host-declarations-host`,
`mutation-receipt`, `proof-diff`, `suite-test-bound`, `suite-record` and `test-list-growth-host`.

`npm run preflight -- 2192` reports `clean: failed` on untracked files under `.claude-tmp/` alone: the
session's own temporary folder, which was there when the session started. None is in a commit.
