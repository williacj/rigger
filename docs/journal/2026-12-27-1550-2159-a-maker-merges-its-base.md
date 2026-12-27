ABOUTME: Card 2159: a Claude maker may run `git merge` for a conflict, and the command hook refuses
more. The hand run, the tests with their receipts, the changed tests, the runs and the release note.

# 2159: a maker may merge its base branch

- **Branch:** `rigger-2159`, from `b31de87f`.
- **Work commits:** `ff3a18f5817d0a3b4add60e824bddf12a3d170ac`, the last commit that changes either settings file or either copy of the
  hook, and `afdced9a4d9ca0a9397d2b8dede9571614b4750f`, which changes only how one added test asserts.
- **Route:** kind `change`, by hand, maker `engineer` on `claude`; judges `reviewer` and `architect`,
  both on `codex`. The card's one label, `type:change`, moves neither.

## Where the base branch's name comes from

The card says that the maker's text reads the name from `card.forge.open[0].base`. L3's loop hands
L2's `continue` answer back with the card less its `forge` facts, so the text cannot read it there.
The first commit attempt did, and "once continues a Coding card with conflicting mergeability at L2's
head" failed on it: `Cannot read properties of undefined (reading 'open')`. So L2's `continue` answer
for a conflict, and only for a conflict, now carries the name as `base`. `nextAction` adds it from
`card.forge.open[0].base`, in `src/workflow/next-action.mjs`. `src/scheduling/` needs no change,
because it hands the answer back unread.

## The hand run

One unattended Claude Code session, run by the card's maker on 2026-12-27 at `ff3a18f5817d0a3b4add60e824bddf12a3d170ac`.

- **Repository:** a scratch repository with a local bare remote. Its `.claude/` was a copy of
  `templates/claude/`, whose `settings.json` and hook had the blob ids that commit holds:
  `714e65fb812978fc471127d3f508e243378c1544` and `2ddac79c70a3feb9fd9c13b179b02b2e5ea22e07`.
- **Conflict:** `main` and `rigger-7` had each changed the one line of `greeting.txt`.
- **Session:** started through L1's `roleDispatch` and `dispatch` and the Claude adapter, with the
  prompt L2 composes for a pull request read as conflicting. Claude Code 2.1.358, permission mode
  `default`.
- **What differed from a dispatch:** the model was haiku, for cost. The agent file was a short one that
  asks for only the commands the prompt names. `gh` was a stand-in that reaches nothing.
- **Sign-in:** an earlier start with an empty configuration directory ended at once, "Not logged in",
  before any tool call. The owner then agreed to one run on the machine's own sign-in, and this is it.
  It left no new entry in that sign-in's `projects` directory.

Every tool call, in order, with its result. `<scratch>` stands for the scratch path. The descriptions
of the Bash calls are left out, and the Read and Edit calls are shortened. Every git line is whole.

```text
Bash  git fetch origin main
  ok     From <scratch>/origin
          * branch            main       -> FETCH_HEAD
            664752b..db279ff  main       -> origin/main
Read  greeting.txt
  ok     hello from the card
Bash  git merge origin/main
  error  Exit code 1
         Auto-merging greeting.txt
         CONFLICT (content): Merge conflict in greeting.txt
         Automatic merge failed; fix conflicts and then commit the result.
Read  greeting.txt
  ok     both sides between conflict markers
Edit  greeting.txt, to "hello from the card"
  ok     updated
Bash  git add greeting.txt
  ok     (Bash completed with no output)
Bash  git commit --no-edit
  ok     [rigger-7 e533013] Merge remote-tracking branch 'origin/main' into rigger-7
Bash  git push origin rigger-7
  ok     To <scratch>/origin.git
            b17a68a..e533013  rigger-7 -> rigger-7
```

The `error` is git's own exit for a conflict, not a refusal. The session's end record held
`"subtype":"success","is_error":false,"permission_denials":[]`, and the process exited 0. The remote's
`rigger-7` then read:

```text
*   e533013 b17a68a db279ff Merge remote-tracking branch 'origin/main' into rigger-7
|\
| * db279ff 664752b The base greets
* | b17a68a 664752b The card greets
|/
* 664752b  consumer fixture
```

It is one run of one model on a small conflict. It does not show how a session does on a hard one.

## Added tests

All are in `test/command-gate.test.mjs`. None claims a requirement. A comment there says that they
prove `R-WORK-50`'s Claude rows in part. The file is on `D30`'s conversion list, and none of them
reads a clock or arms a timer.

| Test | The defect it catches |
|---|---|
| T1 "a merge that skips the hooks, and a shortened option the gate reserves, is refused by its reason" | the hook lets a merge skip the hooks, or lets a shortened reserved option through |
| T2 "a push that mirrors or prunes is refused, however it is spelled" | the hook lets either push through |
| T3 "a merge, commit or push whose options only resemble a reserved one is permitted" | the hook reads a value, or an unreserved option, as a reserved one |
| T4 "a maker continuing on a conflict is told each git command that merges the base branch, and one continuing on a ruling is told none" | a command is missing, names the wrong base, or reaches a maker with no conflict |
| T5 "every command L2 tells a maker or judge to run is one the shipped Claude settings and hook let it run, but the restart push" | L2 names a command the shipped settings or hook refuse |
| T6 "without the rule allowing a merge, the check of the commands L2 names fails, naming the merge" | T5's check cannot see a missing rule |
| T7 "the commands a conflict names, run with git around a resolution, push a line holding the base's head and every commit it held" | the named commands do not bring the line up to date |
| T8 "the shipped Claude settings allow a merge, and deny one spelled with --no-verify first" | the deny rule is missing, or denies every merge |

T1 also holds `git merge -Skeym --no-verify main`. `-S` reads a key only from its own word, so a hook
that took `m` for `-m` would step over the `--no-verify`. T3 also gives `--no-verify` as the value of
each other merge option that git 2.54.0 was seen to read the next word for.

`npm run proof:diff -- test/command-gate.test.mjs` at `afdced9a4d9ca0a9397d2b8dede9571614b4750f`: T1, T2, T4, T5, T6, T8
and T7's two subtests fail on an assertion at the base and pass at the head. T7 itself has no verdict
at the base, only because its subtests failed there. T3 passes at both, since the base's hook reads no merge
option. M6 below shows that it discriminates.

### Receipts

Each is `npm run mutation:receipt` on `test/command-gate.test.mjs`, with an anchor count of 1, and each
restored its source. M1 to M7 and M9 to M12 ran at `ff3a18f5817d0a3b4add60e824bddf12a3d170ac`. M8 and the four that survived ran at
`afdced9a4d9ca0a9397d2b8dede9571614b4750f`, whose test file is the head's.

| Receipt | Source | Anchor, and its replacement | Status | Tests that failed |
|---|---|---|---|---|
| M1 | hook | `merge: (option) => (spells(option, '--no-verify') ?` tests for `--none` | killed | T1 |
| M2 | hook | `reserved.startsWith(option);` becomes `reserved === option;` | killed | T1, T2, and nine older tests, since `--force` is read as a prefix |
| M3 | hook | `spells(option, '--mirror')` tests for `--none` | killed | T2 |
| M4 | hook | `spells(option, '--prune')` tests for `--none` | killed | T2 |
| M5 | hook | `stuck: new Set(['S']),` becomes empty | killed | T1 |
| M6 | hook | `short: new Set(['m', 'F', 's', 'X']),` becomes empty | killed | T3 |
| M7 | `next-action.mjs` | the fetch names `main` whatever the base | killed | T4 |
| M8 | `next-action.mjs` | the fetch is left out | killed | T4, T7 |
| M9 | `next-action.mjs` | the `continue` answer carries no `base` | killed | T4, T5, T6, T7 |
| M10 | template settings | the `git fetch` rule is removed | killed | T5 |
| M11 | template settings | `Bash(git:*)` is allowed too | killed | T6 |
| M12 | template settings | the new deny rule is removed | killed | T8 |
| S1 | hook | the words of the merge refusal change | survived | none |
| S2 | hook | the words of the mirror refusal change | survived | none |
| S3 | `next-action.mjs` | "Merge the base branch into your line of work" becomes "Bring the base branch in" | survived | none |
| S4 | template settings | two deny rules change places | survived | none |

The hook the receipts change is `.claude/hooks/`'s copy, which T1 to T3 run. T5 and T6 run the
template's. `test/init.test.mjs` holds the two alike. The fact each test reads that nothing fixes:

- T1 and T2: the refusal's other words (S1, S2).
- T4, T5, T6 and T7: the evidence's words around the commands (S3).
- T5, T6 and T8: the order of the rules (S4).
- T3: none. It reads only that the hook does not refuse, which the acceptance fixes.

## Changed tests

Each passes at the base and fails at the head unless changed (`D33` rule 3.3). None is weakened, and
each keeps its declarations.

- `test/init.test.mjs`, "Rigger settings allow the measured maker edit and judge comment, and no other
  additions": it lists the new rule. The card names it.
- `test/judge-answer.test.mjs`, "given every agent judge sound and the forge reading the pull request as
  conflicting, L2 answers no merge for a Review card but a continuing attempt on its open pull request
  at the head it read", and "given a Coding card with every agent judge sound and the forge reading its
  pull request as conflicting, L2 answers a continuing attempt": the whole answer each compares now
  holds `base: 'main'`. The card does not name these two. They follow from the first section above.

`test/network-boundary.test.mjs` is unchanged and passes: no line it lists changed.

## Runs

- **First commit attempt:** the hook refused it, on the one test the first section names.
- **Commit hook** on `ff3a18f5817d0a3b4add60e824bddf12a3d170ac`: exit 0, 8,316 tests, 8,314 passed, 0 failed, 2 to do.
- **Commit hook** on `afdced9a4d9ca0a9397d2b8dede9571614b4750f`: exit 0, 37 tests, 37 passed.
- **Host tier** at `ff3a18f5817d0a3b4add60e824bddf12a3d170ac`, on one macOS host: `npm run test:host --` with `init`, `command-gate-hook`,
  `loop-host`, `loop-pull-host`, `maker-dispatch`, `card-workflow-host`, `dispatch-activities-host`,
  `judge-dispatch-host`, `activities-host`, `once-host` and `package`, each `.test.mjs`: 349 tests, 349
  passed, 0 failed. The later commit changes no file they load.
- **Package budget:** `npm run budget:package` counts 14,872 production lines against 14,900.

## Release note

Checked against the files at the head. Nothing in it needed correcting.

> **Makers can now resolve merge conflicts, if you update two files.** Rigger does not change the copies in your repository. The updated hook also refuses `git push --mirror` and `git push --prune`, and shortened spellings of the options it refuses, such as `--no-verif`. In `.claude/settings.json`, add `"Bash(git merge:*)"` to `permissions.allow` and `"Bash(git merge --no-verify:*)"` to `permissions.deny`. Then replace `.claude/hooks/refuse-reserved-git-commands.mjs` with this release's copy, from `templates/claude/hooks/` in the installed package. Commit both to your default branch. A card whose branch is older than that commit needs your default branch merged into it once by hand.

## Left as it is

`git commit -S<key> --no-verify`, where the key's id ends in a letter that `git commit` reads a value
for, such as `m`, still passes the hook. It passed at the base too, and the card asks for this only of
a merge.
