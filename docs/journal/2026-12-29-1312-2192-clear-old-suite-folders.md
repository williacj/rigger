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

- `controls` is itself a folder one level down in `rigger-1216-evidence`. It is removed only once no
  folder is left in it, so a folder in it that is young or in use is never removed with it.
- A process uses a folder when the folder's own name appears in any command line on the host, or in a
  path `lsof` reports for this user. `controls` is matched as `rigger-1216-evidence/controls`, because
  the bare word is common. A match that is too wide only keeps a folder.
- Where `ps` or `lsof` fails, nothing is removed.

## Limits

- `lsof` run without privilege does not report another user's open files or working folders. Their
  command lines are read.
- No test covers a folder owned by another user, which takes a second account to make.
- Every suite run made while building this used the host's real temporary folder, so those runs applied
  the rule there. Their output holds no line saying a folder could not be removed.

## Test fault classes

The acceptance names none and no judge has made a finding, so there was no class to search for.

## Mutation receipts

`npm run mutation:receipt`, each at `7718082e`, on `test/suite-old-folders.mjs` with
`--test test/suite-reaper.test.mjs`. `test/suite-reaper.test.mjs` at the head equals its bytes there.
Each run restored the source.

| Receipt | Anchor → replacement | What the mutant did | Name pattern | Result |
|---|---|---|---|---|
| m1 | `const DAY = 24 * …` → `26 * …` | a 25-hour folder is young | `25 hours ago` | killed |
| m2 | `const DAY = 24 * 60 * 60 * 1000;` → `const DAY = 0;` | every folder is old | `23 hours ago` | killed |
| m3 | `used.includes(named) \|\| ` → `false \|\| ` | use is ignored | `running process uses` | killed |
| m4 | the `MADE` pattern → `/./` | every folder name matches | `other names` | killed |
| m5 | `(holdsFolders && folders(path).length > 0)` → `false` | `controls` goes with what it holds | `other names` | killed |
| m6 | `if (prune)` → `if (false)` | no worktree is pruned | `holds a worktree` | killed |
| m7 | `used = inUse();` → `try { used = inUse(); } catch { used = ''; }` | an unreadable list reads as empty, silently | `fails says so` | killed (both) |
| m8 | `if (existsSync(path)) say(` → `if (false) say(` | a failed removal is silent | `cannot remove a folder` | killed |
| s1 | the unreadable-list message is reworded | same behaviour, other words | `fails says so` | survived (both) |
| s2 | `could not remove ${path}: ` → `left in place, ${path}: ` | same behaviour, other words | `cannot remove a folder` | survived |

## The added tests

| Test, by the start of its title | Defect it catches | Receipt or record |
|---|---|---|
| removes each kind … 25 hours ago | a kind, or a level of the shared folder, is never cleared | reads only which folders remain, which the card fixes |
| keeps each kind … 23 hours ago | a folder under a day old is removed | reads only which folders remain, which the card fixes |
| keeps an old folder a running process uses | a folder in use is removed | reads only which folders remain, which the card fixes |
| keeps old folders of other names … | another name, a file, a link or its target is removed, or `controls` takes a young folder with it | reads only what remains on disk, which the card and the choice above fix |
| removes an old folder that holds a worktree | git keeps a registration of a removed folder | reads only the disk and `git worktree list`, which the card fixes |
| whose ps fails says so … | an unreadable `ps` is silent, removes, or changes the exit code | s1 survived. It also reads the constant line it replaces, which the head fixes |
| whose lsof fails says so … | the same, for `lsof` | s1 survived, as above |
| cannot remove a folder says so … | a failed removal is silent or changes the exit code | s2 survived |

None declares `// proves`: the card claims no requirement.

## Verification

All on macOS 27.2.1, arm64, Node 26.

| Run | At | Result |
|---|---|---|
| `npm test` | `ed29dc20` | exit 0: 11542 tests, 11539 passed, 0 failed |
| `npm run test:host`, the whole tier | the working tree later committed as `49423df2` | exit 0: 3298 tests, 3176 passed, 0 failed |
| `npm run test:host` on the eight files below | `7718082e`'s tests | 854 tests, 854 passed |
| `npm run preflight -- 2192` | `ed29dc20` | `clean` failed; `lands-in`, `retired ids`, `matrix`, `spec-style`, `paths` and `added-timer` passed |

The eight host files are `suite-reaper`, `suite-tiers`, `check-host-declarations-host`,
`mutation-receipt`, `proof-diff`, `suite-test-bound`, `suite-record` and `test-list-growth-host`.

`clean` failed on untracked files under `.claude-tmp/` alone: the session's own temporary folder, which
was there when the session started, holding command output and the receipt scratch files. None is in a
commit.

The first `npm test` failed two tests in `test/git-environment.test.mjs`: a spawn that named no
environment, and a `git worktree` reached outside the fixture. Both are fixed at the head.
