ABOUTME: Card 2159: a Claude maker may run `git merge` for a conflict, and the command hook refuses
more. The hand run, the tests with their receipts, the changed tests, the runs and the release note.

# 2159: a maker may merge its base branch

- **Branch:** `rigger-2159`, from `b31de87f`.
- **Work commits:** `ff3a18f5817d0a3b4add60e824bddf12a3d170ac`, the last commit that changes either
  settings file; `afdced9a4d9ca0a9397d2b8dede9571614b4750f`, which changes only how one added test
  asserts; `82cf69c0f11a620eb7a41e92453cbde5b11b2b94`, the last commit that changes either copy of the hook;
  and `3c1df52046696818f9e62b2cbe76c48c30256b4b`, the last that changes `src/` or `test/`.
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

## Round one: options and their values

Both judges ruled `cccd1e7c` in need of revision, on one class of fault: the hook did not read an
option's value where git does. It knew a value-taking option only by its whole name, and it read
letters only in a word made of nothing but letters. What it got wrong:

| Command | git | The hook at `cccd1e7c` | Found by |
|---|---|---|---|
| `git merge --mess "--no-verif" main` | the word is the message | refused | both judges |
| `git commit -Skeym --no-verif -m x` | skips the hooks | permitted | the reviewer |
| `git commit -nm"fix it"`, `git commit -nS0xAB -m x` | skips the hooks | permitted | the maker, by hand |
| `git push -fo"a b" origin topic` | forces | permitted | the maker, by hand |
| `git commit -uno -m x` | `no` is the value of `-u` | refused | the maker, by hand |
| `git push --repo=other origin HEAD:main` | pushes to `main` on `origin` | permitted: it looked at `other` | reading each caller of the walker |

The git column for the four commits is read from gitcli and `git commit --help-all`, and for the forced
push from `git push --help-all`. None of the five was run: this repository's own hook refuses the maker a
commit that skips the hooks, in a scratch repository too. For the merge, git was seen to read the word
after `--mess` as its value, in the search below. The push with `--repo` was run with `--dry-run`, and
git compared `main` with `origin`.

`82cf69c0f11a620eb7a41e92453cbde5b11b2b94` holds, for each of the three subcommands, every option
`git <subcommand> --help-all` lists in git 2.54.0, by how it takes its value: from the next word, only
from its own word, or not at all. It resolves a shortening against them. It refuses a shortening that
could be an option of the first sort or of another. `git branch` is read as before: only a whole name
takes a value.

**The search.** A scratch script took every long option `--help-all` lists for the three, with its
`--no-` form, every prefix of each, and every letter. It gave each to git with an unknown option,
`--zzz`, as the next word, in a scratch repository, with `--dry-run` on a commit and a push, and a
remote or commit that does not exist. git names `--zzz` as unknown only where it reads it as an option.
The script then gave the hook the same word with a reserved option after it. A mismatch is a reserved
option permitted where git reads an option, or refused where git reads a value.

| Hook | Words tried | Mismatches |
|---|---|---|
| `cccd1e7c` | 1,341 | 146, each a value refused as an option |
| `82cf69c0` | 1,341 | 0 |

git called 154 of the words ambiguous. The hook refuses 143 of them, and git itself refuses the other
11. The script tries each word alone, so letters written together, and attached values, are held by the
tests only.

## Round two: commands that do what they say

Both judges found, at `b3385f09`, that a command the evidence names can do something else than its words
say in a valid clone. `merging` in `src/workflow/next-action.mjs` named `git fetch origin main`,
`git merge origin/main`, `git commit --no-edit` and `git push origin rigger-7`. Each case below was run
with git 2.54.0 in a scratch clone:

| Clone | What the old commands did | Found by |
|---|---|---|
| it does not track the base | the fetch wrote only `FETCH_HEAD`, and the merge took an old tip | the reviewer |
| a name holds what bash reads as syntax, as `release(2026)` does | bash refused the command, or ran part of the name | the architect |
| the remote has a tag of the base's name | the fetch brought the tag | the maker |
| the base's name starts with `+` | the fetch looked for the name without it | the maker |
| the clone has a tag of the branch's name | the push failed as ambiguous | the maker |
| `remote.origin.push` is set | the push went to another ref, and the branch stayed | the maker |
| `merge.ff` is `only` | the merge refused | the maker |

The evidence now names `git fetch origin refs/heads/main`, `git merge --ff FETCH_HEAD`,
`git commit --no-edit` and `git push origin refs/heads/rigger-7:refs/heads/rigger-7`. A ref is in single
quotes where it holds a character outside a plain set, and a command that holds a backtick is in a
longer code span. It asks for the commit only where the merge stops, since a merge that does not stop
leaves nothing to commit.

These settings changed nothing: `merge.ff=false`, `fetch.prune`, `fetch.all`, `remote.origin.tagOpt`, a
negative `remote.origin.fetch`, `merge.autoStash`, `core.editor`, `push.default` and `push.followTags`.
Not covered, as the person's own choice of what git does: `branch.<name>.mergeOptions`, `alias`,
`url.<base>.insteadOf`, `remote.origin.mirror`, and signing or signature checks. The restart push, which
the card leaves out, still names its refs short and unquoted.

## The hand run

One unattended Claude Code session, run by the card's maker on 2026-12-27 at `ff3a18f5817d0a3b4add60e824bddf12a3d170ac`.
Neither settings file has changed since. The hook has, so the session did not meet the head's hook. T14
below gives the head's hook each git command the session ran. The evidence it was given named the
commands as they were before round two.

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
| T7 "the commands a conflict names, run by bash around a resolution, push a line holding the base's head and every commit it held", a table of 13 clones | a named command is refused by the settings or the hook, is not one bash runs as meant, or does not bring the line up to date |
| T8 "the shipped Claude settings allow a merge, and deny one spelled with --no-verify first" | the deny rule is missing, or denies every merge |
| T9 to T11 "git commit", "git push" and "git merge", each "is refused for a reserved option after any option's value, and not for the same word as the value" | the hook reads any documented option's value as an option, or an option as a value, in the whole, shortened, attached or `=` form |
| T12 "letters written together are read up to the first that takes a value, whatever the value holds" | a value that is not all letters hides the letters before it |
| T13 "the word after a negated option is not its value" | an option after `--no-message` is stepped over |
| T14 "no git command the unattended session ran, as the journal quotes it, is refused" | the hook comes to refuse what the session proved |
| T15 "a push to the default branch is refused whatever remote --repo names, since git takes the remote before the refspec" | `--repo` hides a push to the default branch |
| T16 "a shortened option that may or may not take the next word is refused" | the hook guesses |
| T17 "a push spelled with full names on both sides is refused where it targets the default branch, and not where it targets a topic" | the form the evidence now names passes the hook to the default branch |

`-S` reads a key only from its own word, so a hook that took the last letter of `-Skeym` for `-m` would
step over the option after it. An attached value in T9 to T11 ends in such a letter for that reason.

T7 gives bash each command as the text the evidence holds. Its rows are the two histories the card names,
each clone in "Round two", names that hold a command substitution, a single quote or a backtick, and a
line that already holds the base.

`npm run proof:diff -- test/command-gate.test.mjs` at `3c1df52046696818f9e62b2cbe76c48c30256b4b`: every added test but three fails on an
assertion at the base and passes at the head. T7's 13 subtests do; T7 itself has no verdict at the
base, only because they failed there. T3, T14 and T17 pass at both. The base's hook reads no merge
option, refuses none of the session's commands, and already refused that push. M6, M20 and M28 below
show that they discriminate.

### Receipts

Each is `npm run mutation:receipt` on `test/command-gate.test.mjs`, with an anchor count of 1, and each
restored its source and passed again. M7, M8, M21 to M28 and S3 ran at `3c1df52046696818f9e62b2cbe76c48c30256b4b`,
whose lines and rows they test. The others ran at `82cf69c0f11a620eb7a41e92453cbde5b11b2b94`, and the source each
changes has not changed since.

| Receipt | Source | Anchor, and its replacement | Status | Tests that failed |
|---|---|---|---|---|
| M1 | hook | `merge: (option) => (spells(option, '--no-verify') ?` tests for `--none` | killed | T1, T11, T13 |
| M2 | hook | `reserved.startsWith(option);` becomes `reserved === option;` | killed | T1, T2, T9, T10, T13, and nine older tests, since `--force` is read as a prefix |
| M3 | hook | `spells(option, '--mirror')` tests for `--none` | killed | T2 |
| M4 | hook | `spells(option, '--prune')` tests for `--none` | killed | T2 |
| M5 | hook | merge's `stuck: 'S'` becomes empty | killed | T1, T11 |
| M6 | hook | merge's `letters: 'mFsX'` becomes empty | killed | T3, T11 |
| M7 | `next-action.mjs` | the fetch names `refs/heads/main` whatever the base | killed | T4, and T7's five rows with another base |
| M8 | `next-action.mjs` | the fetch is left out | killed | T4, and every row of T7 |
| M9 | `next-action.mjs` | the `continue` answer carries no `base` | killed | T4, T5, T6, T7 |
| M10 | template settings | the `git fetch` rule is removed | killed | T5 |
| M11 | template settings | `Bash(git:*)` is allowed too | killed | T6 |
| M12 | template settings | the new deny rule is removed | killed | T8 |
| M13 | hook | commit's `stuck: 'Su'` becomes empty | killed | T1, T9, T12 |
| M14 | hook | in `takesNextWord`, `const value =` is `false`, so no shortening takes a value | killed | T3, T9, T10, T11, T16 |
| M15 | hook | `n < word.length; n++` becomes `n < 2; n++` | killed | T12, and four older tests |
| M16 | hook | push's `follows` loses `--recurse-submodules` | killed | T10 |
| M17 | hook | `takesNextWord(word, values)` is given the word without its `--no-` | killed | T13 |
| M18 | hook | `if (unclear) {` becomes `if (false) {` | killed | T16 |
| M19 | hook | the remote is read from `--repo=` first | killed | T15 |
| M20 | hook | commit's rule reserves `--no-edit` in place of `--no-verify` | killed | T1, T3, T9, T13, T14, and four older tests |
| M21 | `next-action.mjs` | `refs/heads/${name}` becomes `name` | killed | T4, and T7's rows with a `+` and with either tag |
| M22 | `next-action.mjs` | the merge names `origin/${base}` | killed | T4, T5, T6, and T7's rows with an untracked base or a name bash reads |
| M23 | `next-action.mjs` | the merge loses `--ff` | killed | T4, T5, T6, and T7's row that only fast-forwards |
| M24 | `next-action.mjs` | in `argument`, no name is quoted | killed | T7's four rows with a name bash reads |
| M25 | `next-action.mjs` | in `argument`, a single quote is not escaped | killed | T7's row with a single quote |
| M26 | `next-action.mjs` | in `spanned`, the fence stays one backtick | killed | T7's row with a backtick |
| M27 | `next-action.mjs` | the push names no destination | killed | T4, and T7's row with a push setting |
| M28 | hook | the check for `refs/heads/<default>` is removed | killed | T17 |
| S1 | hook | the words of the merge refusal change | survived | none |
| S2 | hook | the words of the mirror refusal change | survived | none |
| S3 | `next-action.mjs` | "Merge the base branch into your line of work" becomes "Bring the base branch in" | survived | none |
| S4 | template settings | two deny rules change places | survived | none |
| S5 | hook | the words of the unclear refusal change around "more than one" | survived | none |

The hook the receipts change is `.claude/hooks/`'s copy, which T1 to T3 and T9 to T17 run. T5 to T7 run the
template's. `test/init.test.mjs` holds the two alike. The fact each test reads that nothing fixes:

- T1, T2, T9 to T13 and T16: the refusal's other words (S1, S2, S5). T15 and T17 read
  one refusal whole, whose words this card does not change.
- T4, T5, T6 and T7: the evidence's words around the commands (S3).
- T5, T6 and T8: the order of the rules (S4).
- T3 and T14: none. Each reads only that the hook does not refuse, which the acceptance fixes.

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
- **Commit hook** on `82cf69c0f11a620eb7a41e92453cbde5b11b2b94`: exit 0, 45 tests, 45 passed.
- **Host tier** at `82cf69c0f11a620eb7a41e92453cbde5b11b2b94`, on one macOS host: `npm run test:host --` with `init`, `command-gate-hook`,
  `loop-host`, `loop-pull-host`, `maker-dispatch`, `card-workflow-host`, `dispatch-activities-host`,
  `judge-dispatch-host`, `activities-host`, `once-host` and `package`, each `.test.mjs`: 349 tests, 349
  passed, 0 failed.
- **Commit hook** on `3c1df52046696818f9e62b2cbe76c48c30256b4b`: exit 0, 8,336 tests, 8,334 passed, 0 failed, 2 to do.
- **Host tier** at `3c1df52046696818f9e62b2cbe76c48c30256b4b`, the same 11 files on the same host: 349 tests, 349
  passed, 0 failed.
- **Package budget:** `npm run budget:package` counts 14,879 production lines against 14,900.

## Release note

Checked against the files at the head. Nothing in it needed correcting.

> **Makers can now resolve merge conflicts, if you update two files.** Rigger does not change the copies in your repository. The updated hook also refuses `git push --mirror` and `git push --prune`, and shortened spellings of the options it refuses, such as `--no-verif`. In `.claude/settings.json`, add `"Bash(git merge:*)"` to `permissions.allow` and `"Bash(git merge --no-verify:*)"` to `permissions.deny`. Then replace `.claude/hooks/refuse-reserved-git-commands.mjs` with this release's copy, from `templates/claude/hooks/` in the installed package. Commit both to your default branch. A card whose branch is older than that commit needs your default branch merged into it once by hand.
