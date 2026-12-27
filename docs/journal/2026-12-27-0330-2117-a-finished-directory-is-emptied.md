<!-- ABOUTME: Records how Rigger came to empty a finished workspace and judge's directory, the choices the card left to the engineer, and the evidence each test discriminates. -->

# #2117 — Rigger empties a directory it has finished with

Branch `rigger-2117`, made from PR #2065's head `1463bace`, as #2007, which blocked this card, had
not merged then; it matches `rigger.config.mjs`'s topic rule `rigger-{number}`. Route, from the
card's one label `type:change` and `rigger.config.mjs`'s `change` kind: the maker is the engineer on
`claude`, by hand, as no `maker:codex` label is set, and the judges are the reviewer and the
architect, each on `codex` for a `claude` maker. The card also needs the owner's marker, for
`ARCHITECTURE.md` and the requirement files.

## What changed

L1's `emptyDirectory` deletes everything in each worktree of a finished directory but its `.git`,
and asks git for no removal, so the replace rule passes what is left as it passed the whole. It
changes nothing until every check has passed, answers within two minutes and never rejects.

L3 asks for it at two moments, naming the dispatch that ended. The judge's settle asks where L2's
`judge-ended` answer carries `finished`, which L2 sets only where it read the judge's marker. The
maker's settle asks where L2 settled the card into Review and did not fail.

On Temporal the `removeWorkspace` activity takes `finished` and `judge`, and the card workflow asks
for it after `settleMaker` answered `review` and after a `settleJudge` that answered `finished`. The
workflow's two choices, whether a judge's settle finished with its directory and whether the run goes
on past an emptying that did not answer, are pure functions in `src/scheduling/card-steps.mjs` (`D45`
rule 2).

## What was measured before it was relied on

Each with git 2.54.0 on macOS.

- `git status` under a person's `status.showUntrackedFiles=no` hides untracked files. L0 asks for them
  with `git ls-files` instead, whatever that setting says.
- `git ls-files --others --exclude-per-directory=.gitignore` leaves out only what the `.gitignore`
  files match, never what `info/exclude` or a person's own rules do.
- git exits 0 and prints a warning where it cannot open a directory. So no git
  call of an emptying's checks counts as answered where git warned.

## Three cases the card did not settle

The architect ruled on each on December 26, and the PM revised the card. A settle that read the
verdict and then failed keeps the directory. A directory, or a worktree in it, whose own path is a
symbolic link is kept; a link higher up is ordinary. Any lock keeps the directory, git's own
`initializing` among them.

## What an attack found before the push

An agent that did not build this attacked f90a9c27, and found six cases where work in a second
repository was deleted, recorded as `workspace.emptied` and printed nowhere. Each rested on
`git status` or `git ls-files --others` saying nothing of it:

- a repository made in a tracked directory, with its own commits;
- a new file in the folder of a submodule never checked out;
- a tracked file changed in a submodule whose `.git` file was gone;
- a submodule whose `.git` is a directory, holding a stash and an unpushed branch;
- a changed file in a submodule's own submodule, which its `.gitmodules` has git ignore;
- files under a directory named `.git` that is no repository.

Each was first written as a row of `test/emptying.test.mjs` and failed at f90a9c27's source, 6 of 100
tests besides the one test that holds the rows. The architect ruled one rule for the class and the PM
revised the card: a workspace that may hold another repository is kept whole, and git is asked nothing
about one. L1 finds one where the index records a submodule, or where anything below the root is named
`.git`. The settings that had git list a submodule's changes went with the rule, and so did the rows
that emptied a workspace beside a nested repository.

The architect ruled on two more. A directory another process swaps for a link while L1 empties it is a
stated limit. A failed read of the card's labels now keeps the directory, where the last read that
succeeded had stood before.

The same agent attacked a748d620, and found two more changes that git's own status does not show and
that an emptying deletes: an edit hidden by `core.ignoreStat`, and a `.git` another process makes once
the checks have begun. The architect ruled that both are stated limits, so no code changed. The card
now says that what git does not show is deleted, outside the rule on a second repository.

## What round one found

Both judges asked for changes at 1c0996a0. The architect ruled on the three in `src/`, and the PM
revised the card's texts. No acceptance item changed. All were fixed in cb92090a.

- **A git warning before the strict reads.** Two reads that identify the directory took an answer git
  had warned over. Every git call the emptying's adapter makes now refuses one, in a judge's directory
  too. The test counts the calls the code makes and warns at each in turn, with no list by hand.
- **Git inside a submodule.** Status ran before the index was read, and starts a git command in each
  submodule. L1 now reads the index, then looks for any other `.git`, and only then asks for status and
  untracked files. A test traces git: as many git commands start as L0 started.
- **The worktree's own `.git`.** It was known by its inode. Where it was a link into the worktree, its
  target was deleted. Where an ignored file was a hard link to it, that file stayed. It is now spared
  by its name, and a workspace whose own `.git` is no ordinary file is kept. In a judge's directory the
  digest of what L1 made there already refuses one.
- **The retired register** held a second, broken copy of `R-WORK-48`'s heading. It is removed.
- **Four tests** showed less than their items ask, over code that was right. The label reads are now
  counted on Temporal's activities, over a maker and two judges and real directories. A settled step's
  process stands in a judge's `head`. What replaces a stopped emptying is compared with its commit. And
  the time runs out in each phase of a whole run, whose judge is then dispatched.

What was searched for more of each class:

| Class | Search | Result |
|---|---|---|
| an answer taken over a warning | each `workspaces({` in `src/execution/workspace.mjs` | one builds the emptying's adapter; the architect left the other users as they are |
| a git command in another repository | the git trace, for a submodule, a nested repository and neither, in both columns | none |
| an entry known by its inode | `rg -n '\.ino' src/execution/workspace.mjs` | no other in an emptying; the digest compares one on purpose |
| a heading held twice | `sort \| uniq -d` over each `### ` line of `docs/spec/requirements*` | none |
| a next use shown by one file alone | `rg -n 'whole checkout\|next use' test/emptying.test.mjs test/finished-directory.test.mjs` | the refused-delete test also checks that what was left is gone |

`--ignore-submodules=none` is given to status as the architect ruled. With git 2.54.0, no setting tried
(`diff.ignoreSubmodules`, `submodule.<name>.ignore` in either place) hid a submodule removed from the
index, so no test tells the flag from its absence. Receipt R5 shows one tells it from `all`.

An agent that did not build this attacked cb92090a and found no lost work, and no way for git into
another repository. It found a harmless warning that keeps a workspace: `git status` warns of a line in
`.gitattributes` it does not accept, such as one with a comment after its attributes, each time it has
to compare a file's content. The card keeps a directory at any warning, so nothing was changed for it.

One receipt then survived, R11 at cb92090a. A judge's emptying is a run's last work, so a delete begun
after its time ran out came once the test had counted. Both tests of the bound now give such work the
turns to show, and catch the mutant in every phase and both columns.

## What round two found

Both judges asked for changes at 505c6ecc, on `ARCHITECTURE.md` and the guide. The architect ruled on the
two about a worktree's own `.git`, and the PM revised the card's texts. No acceptance item changed.

- **Two texts out of place.** The merge with #2131 had set its guide section between this card's and the
  heading the card names, and three budget paragraphs likewise. Both stand where the card puts them
  again. Each of the card's quoted passages was then compared with the tree, the lines around it
  included: the five parts of the `ARCHITECTURE.md` text, the guide's section, the budget paragraph and
  the requirement files. No other was out of place.
- **A `.git` that is no regular file.** Where git's `rev-parse` failed, `isWorktree` in
  `src/substrate/worktrees.mjs` read `.git` for its `gitdir:` line. Where a process had put a FIFO there,
  that read held the engine until something wrote to it, past the emptying's bound. It now opens a
  regular file alone. The added test puts a directory there, since the tests of this tier start git
  alone and Node cannot make a FIFO. The probe below uses a FIFO.
- **A `.git` edited to lead through a link in the worktree.** Emptying a workspace deletes the link, and
  the next attempt then refuses the directory. The card now states that as a limit, as git writes no
  such path. A judge's directory is kept, and a test shows it.
- **A test world with no `emptyDirectory`**, which a judge named without blocking on it.
  `test/workers-world.mjs` handed the workers none, so runs over it logged a failed emptying. It now
  answers one that left nothing.

Searched for more reads of a `.git` whose kind nothing had checked, with
`rg -n "readFileSync\(" src/execution/workspace.mjs src/substrate/worktrees.mjs`: `treeRead` in
`src/execution/workspace.mjs` reads one in a judge's directory. An emptying reaches it only after
`isWorktree` has had git's answer there, and git refuses a FIFO.

The probe makes a real workspace and a real judge's directory, puts a FIFO where `.git` was, and asks for
the whole emptying. Something opens the FIFO to write after 10 seconds, so that a blocked read ends.
Without the change the engine stood still until then. With it, each directory is refused at once and
kept whole, with git's `fatal: not a regular file` as the reason.

| FIFO in | Before: time, longest gap between 1 ms ticks | After |
|---|---|---|
| a workspace | 10,005 ms, 9,988 ms | 18 ms, 2 ms |
| a judge's `main` | 10,005 ms, 9,947 ms | 53 ms, 2 ms |
| a judge's `head` | 10,005 ms, 9,966 ms | 35 ms, 2 ms |

The probe, run from the top of a checkout:

```js
// ABOUTME: Times L1's emptying of a directory whose root .git became a FIFO, and the longest the event loop stood still.
// Run from the top of a checkout: node <this file>. A writer opens the FIFO after 10 s, so a blocked read ends.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const from = (path) => import(pathToFileURL(join(process.cwd(), path)));
const { emptyDirectory, makeJudgeDirectory, makeWorkspace } = await from('src/execution/workspace.mjs');
const { realHost } = await from('src/substrate/host.mjs');
const { openSink, readEvents } = await from('src/observation/sink.mjs');
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=probe', '-c', 'user.email=probe@example.invalid', ...args], { cwd, encoding: 'utf8' }).trim();

for (const where of ['workspace', 'main', 'head']) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), '2117-engineer-fifo-')));
  let writer;
  try {
    const [source, origin, repository, state] = ['source', 'origin.git', 'repository', 'state'].map((name) => join(base, name));
    mkdirSync(source);
    mkdirSync(state);
    git(source, 'init', '-q', '-b', 'main');
    writeFileSync(join(source, 'a'), 'a\n');
    git(source, 'add', '.');
    git(source, 'commit', '-q', '-m', 'first');
    git(base, 'clone', '-q', '--bare', source, origin);
    git(base, 'clone', '-q', origin, repository);
    const head = git(source, 'rev-parse', 'HEAD');
    const sink = openSink({ directory: state, run: 'r-probe', now: Date.now });
    const asked = { host: realHost, root: join(base, 'worktrees'), topic: 'rigger-{number}', card: 1, repository, sink, record: () => readEvents(state) };
    const role = where === 'workspace' ? undefined : 'reviewer';
    const { path } = role === undefined ? await makeWorkspace(asked) : await makeJudgeDirectory({ ...asked, role, head });
    const tree = role === undefined ? path : join(path, where);
    renameSync(join(tree, '.git'), join(base, 'pointer'));
    execFileSync('mkfifo', [join(tree, '.git')]);
    writer = spawn('/bin/sh', ['-c', 'sleep 10; exec 3>"$0"', join(tree, '.git')], { stdio: 'ignore' });
    let last = performance.now();
    let longest = 0;
    const tick = () => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; };
    const interval = setInterval(tick, 1);
    const began = performance.now();
    const { left } = await emptyDirectory({ ...asked, state, role, head, provider: 'claude', escalated: false });
    const took = performance.now() - began;
    await delay(5);
    tick();
    clearInterval(interval);
    console.log(JSON.stringify({ fifo: where, ms: Math.round(took), longestGapMs: Math.round(longest), left: readdirSync(tree).sort(), reason: left[0]?.reason.replaceAll(base, '<tmp>').split('\n')[0] }));
  } finally {
    writer?.kill();
    rmSync(base, { recursive: true, force: true });
  }
}
```

## The merge with #2131, #2100 and #1920

This branch takes in #2131's, which holds #2100's and #1920's, and merges after it (PR #2146).

- #2131 keeps a stopped maker's unpushed commits just before a workspace is replaced, and this card
  empties workspaces. Both changed `cleared` in `src/execution/workspace.mjs`. The checks are now in
  `workspaceChecked`, which an emptying shares, and `cleared` keeps the commits after the last check
  that can refuse and before it removes anything. An emptying itself keeps no commits: a workspace whose
  tip is not the pull request's head is left whole. A test runs an emptying and then a replacement.
- #2100 lets a maker answer by the pull request's description alone. Its settle moves the card to Review
  as any other does, so the workspace is emptied then. A case of `F`'s "for a maker starting the work"
  shows it. Where a later run finishes that move, the workspace is kept, as `R-WORK-80` says.
- Two unlike changes to `rigger once`'s lines meet in one list: refusals, then the kept commits, then
  what was left of scratch directories and finished ones.
- The text merge hid one fault, a count in `test/network-boundary.test.mjs`'s inventory. No test world
  of this card lacked what #1920's polls read, or passed an argument where #2100 put another.

#2100 and #1920 have merged. Until #2131 has too, `npm run preflight -- 2117` fails its `lands-in` check on
its files and passes every other check:

```
docs/spec/requirements/R-STATE-4.md
docs/spec/requirements/R-WORK-82.md
docs/spec/requirements/R-WORK-83.md
src/workflow/next-action.mjs
```

70f2c2cc is the head of #2131 this branch holds, so this shows this card's change alone:

```sh
git diff 70f2c2cc rigger-2117
```

## What the host tests found

Every deterministic test passed while `rigger once` failed for a real card: `emptyDirectory` read
the clock from `host`, which the verb leaves undefined on a real host, and so it threw before its own
catch. The deterministic worlds all inject a host. `test/once-host.test.mjs`'s test reported
`Cannot read properties of undefined (reading 'clock')`, and passes since the read is `host?.clock`.

`test/verb-forge-kill.test.mjs`'s test of a continuing maker, unchanged, then showed that the events
of an emptying's git calls carried no `dispatch`, which `R-RECORD-7` asks for. Each event of an
emptying now names the dispatch whose settle finished with the directory, as `removeScratch`'s do.

## The defect each added test catches

`E` is `test/emptying.test.mjs`, L1 over real git repositories, and `F` is
`test/finished-directory.test.mjs`, the verbs over the shared fakes. The receipt column names the
run under "Mutation receipts".

| Test | Defect it catches | Receipt |
|---|---|---|
| `E`, "emptying a card's workspace and a judge's directory" | git asked to remove the worktree, as the next use would then refuse a directory whose removal failed | E1 |
| `E`, "a finished workspace is emptied or kept whole" | a workspace emptied that held work the pull request lacks, a link, a lock, or what the replace rule leaves | E2 |
| `E`, "a finished judge's directory is emptied or kept whole" | the same for a judge's directory, whose own changes do not keep it | E3 |
| `E`, "nothing at its path" | an event of an emptying that never happened | E4 |
| `E`, "a symbolic link above" | every directory kept on a host whose root is reached through a link | E5 |
| `E`, "for an unsettled entry" | a directory emptied under a process still in it, or kept for a path that only begins alike | E6 |
| `E`, "a Codex maker's workspace" | another provider's untracked files taken for a Claude session's temporary ones | E7 |
| `E`, "follows no symbolic link" | a file outside the worktree deleted or its mode changed | E8 |
| `E`, "a finished workspace is emptied or kept whole", rows X1 to X5 | a submodule's own work deleted unseen | X1 |
| the same test, rows X6 to X8 | a repository made beside the work deleted unseen, or one named `.GIT` missed | X2, X3 |
| `E`, "its owner may not write to" | a read-only directory, such as a package cache leaves, keeping the build output | E9 |
| `E`, "as on another volume" | a mounted volume's files deleted | E10 |
| `E`, "a workspace the file system refuses a delete in" and the judge's | a failed delete leaving a directory that blocks each later attempt | E11 |
| `E`, "2,000 files" | an emptying that holds up the event loop, as L1's synchronous removal does | E12 |
| `E`, "past two minutes" | a delete started once L1 has answered that its time ran out, the search for another repository included | E13 |
| `E`, "each git read of an emptying" | a git warning taken for an answer that nothing would be lost, at the reads that identify the directory too | E14, R3 |
| `E`, "a finished workspace is emptied or kept whole", rows on the worktree's own `.git` | a hard link to it left behind, or the target of a link deleted | R1, R2 |
| `E`, "a finished judge's directory is emptied or kept whole", the same rows | a judge's directory emptied though its `.git` was replaced | R12 |
| `E`, both tables, "a .git that is a directory" | a read of a `.git` that is no regular file, which holds the engine where it is a FIFO | R17 |
| `E`, the judge's table, "a .git whose text was edited" | a judge's directory emptied though its `.git` was rewritten | R18 |
| `E`, "a submodule removed from the index" | that removal deleted unseen | R5 |
| `E`, "no git command of an emptying" | a git command started in another repository | R4 |
| `E`, "a setup step's process stands in its head" | a judge's directory emptied under a settled step's process | R6 |
| `E`, "the sink refuses puts nothing back" | an emptying that rejects for its event | E15 |
| `F`, "however the dispatch ended" | emptying on how the dispatch ended, or on the verdict, and not on its having been read | D1 |
| `F`, "where its settle read no verdict of it or failed" | a judge's directory emptied before its verdict was read | D2 |
| `F`, "for a maker starting the work and for one continuing it" | a workspace never emptied | D3 |
| `E`, "commits never pushed are kept" | a replacement after an emptying that loses a maker's unpushed commits | R15 |
| `F`, "or by the description alone" | a workspace kept where the maker pushed nothing and its settle still moved the card | R16 |
| `F`, "did not move the card to Review and answer" | a workspace asked for where the card stayed or the settle failed | D4 |
| `F`, "while the second still runs" | a panel's directories held until its last judge ends | D5 |
| `F`, "has ended before L1 is asked" | an emptying and a judge's make running over one repository together | D6 |
| `F`, "reads the card's labels once" | a forge read added for each emptying | D7 |
| `F`, "where the read of the labels as a dispatch ends fails" | a directory emptied though the label may stand, or kept once a later read succeeded | X4 |
| `F`, "of a card's label reads made at once" | an answer that arrives late taken for the latest | X5 |
| `F`, "print one line for each directory kept" | a kept directory the output does not name, or names as another | D8 |
| `F`, "where the sink refuses `workspace.emptied`" | an unrecorded emptying nobody is told of | D9 |
| `F`, "whichever step of emptying", two tests | a cleanup's failure changing a verdict, a column or a dispatch | D10 |
| `F`, "each row of `R-WORK-79`'s table" | a stopped card's directories removed early, or a merged card's left | D11 |
| `F`, "a later run moves to Review" | emptying at any move to Review and not in the maker's settle alone | D12 |
| `F`, "stops at an attempt" and "held up by a clock trigger" | a stopped or skipped card's directories removed as its claim ends | D13 |
| `F`, "stopped partway" | a half-emptied directory that its next use refuses, or works in as it is | D15, R8, R9 |
| `F`, "on Temporal's activities, one attempt" | a label read added there for an emptying, or a failed one taken for no label | R7, R13 |
| `F`, "its time ran out", in each phase | a change after L1 answered, or judges not dispatched after it | R10, R11 |
| `dispatch-activities.test.mjs`, "asked for a finished directory" | the activity handing L1 no dispatch, head, provider or label read, so that L1 keeps every workspace or empties an escalated one, or one whose labels it could not read | G1, X6 |
| `card-steps.test.mjs`, "a judge's directory is finished with where its settle says so" | a removal asked for where no verdict was read | K1 |
| `card-steps.test.mjs`, "a run goes on past an emptying" | a run that outlives its cancellation, or hides an error of its own | K2 |
| `card-workflow-host.test.mjs`, "whose emptying of the workspace fails" | a run failed by a cleanup that failed or timed out | H1 |
| `card-workflow-host.test.mjs`, "cancelled during an emptying" | a run that schedules more once it was cancelled in the wait for a cleanup | H3 |
| `once-host.test.mjs`, "from its maker to two sound verdicts" | the real verb leaving build output in a judge's second worktree | H2 |

## Tests and helpers changed

No existing test was removed. One expected value was changed, in `test/restart-kill.test.mjs`, below,
and no other assertion was edited or removed. Each test changed under `D33` rule 3.3 passes at the
base and fails at the head without its change.

- `test/network-boundary.test.mjs`'s inventory. Four of its tests, N8, N11, S1 to S28 and the real
  entry-point closure, pass at the base and fail at the head unless the inventory follows the source
  (`D33` rule 3.3). They check what they checked before. Each changed entry names a line this change
  edited, and each added one a line it added.
- `test/layer-boundaries.mjs`'s list of reviewed Temporal imports, and the same inventory's
  `TEMPORAL_IMPORTS`: one entry each for `card-steps.mjs`'s import of the two failure classes from
  `@temporalio/common`.
- `test/card-workflow-host.test.mjs`: assertions added, and none changed, in the existing tests whose
  runs' histories already show when a removal is asked for and when it is not.
- `test/card-workflow-host.test.mjs`'s `PAYLOAD_KINDS`. "each payload in a card run's history" and
  "each activity a card run schedules with one attempt" (`R-SAFE-12`) refuse any field the schema
  does not declare. It now admits `finished`, as the constant `true` and nothing else, in an answer
  and in an activity's input.
- `test/worktrees.test.mjs`, "only src/execution/ imports the workspace adapter". Its stand-in for
  `workspace.mjs` lists that module's exports, and `emptyingHandle` is one more.
- `test/claim-world.mjs`: four hooks added to the planned agent, which are absent unless a test sets them.
- `test/activities-world.mjs`: a default `emptyDirectory` added beside the default `removeScratch`.
- `test/fake-gh.mjs`: the read of one issue now answers for a card that only the board holds, where the
  world seeded no issues, as its reads of blockers and of a body's history already did. On GitHub such
  a card is an issue. Without it the label read of each such world failed, so `rigger once` kept the
  directory and printed why. Eight tests of `test/once.test.mjs` failed on that line.
- `test/stranded-cards.test.mjs`, "N5: the pull fired as a card frees its slot": its last subtest puts a
  card on the board while the run is going, and now gives the forge the issue that card is. The test
  passes at the base and fails at the head without it (`D33` rule 3.3). No assertion changed.
- `test/restart-kill.test.mjs`: three tests list each event the restart records. The list held the
  `labels.unread` event of a label read that failed only because the fake forge held no issue for the
  card, as the test's own comment said. The fake now answers, so the event is gone from the list of
  two of them, which still compare the whole list. The tests pass at the base and fail at the head
  without the change (`D33` rule 3.3). No other test shows a restart going on past a failed label
  read: `test/scratch-ends.test.mjs` and `test/finished-directory.test.mjs` show L3's loop and
  `rigger once` doing so in one process, with no engine killed before them. So the third, through
  `rigger run`, keeps its list as it was, and its forge now holds no issue on purpose.
- `test/git-repository.mjs`: `repairWorktreeAt` added, since the fixture alone may reach
  `git worktree`.
- `test/directory-contents.mjs`: added, holding what both new files use to write and read a
  directory's contents.
- `test/card-workflow-host.test.mjs`: two tests added. `test/once-host.test.mjs` and
  `test/dispatch-activities.test.mjs`: one added to each. `test/card-steps.test.mjs`: added.
- `docs/derived/test-matrix.md`: regenerated.

## Limits of this evidence

- The other volume is one L1 reads through an injected `lstat`, not a mounted one. A bind mount of
  the same device would not be told apart, on any host.
- Node has no `openat`, so a directory a process swaps for a link between L1's read and its
  delete could be followed. The card states it as a limit.
- A change git's status does not show is deleted, whatever hid it. `ARCHITECTURE.md` and the guide say
  so, with examples. Tests cover `skip-worktree` and `assume-unchanged` alone.
- Past the bound, a git call already at work ends by its own timeout and not at the bound. L1 starts
  no change after it.

## The two live Temporal tests

`D45` rule 3.5 asks four things of each new live test.

| | "whose emptying of the workspace fails" | "cancelled during an emptying" |
|---|---|---|
| Layer | L3, `src/scheduling/workflows.mjs` | the same |
| What no cheaper layer proves | that the Service's own record of an activity that failed, and of one that timed out, reaches the workflow as a failure it goes on past, and what it schedules next | that a cancel the Service delivers during the activity ends the run and schedules nothing more |
| Execution | its own: no existing run has a removal that fails or times out, and one run holds both | its own: a cancelled run ends, so it can share none |
| Time | the file's, below | the file's, below |

The file's elapsed time, measured on one macOS host in one run each: 282 s for its 129 tests at
f03d0d7e, #2131's head, and 294 s for its 131 tests at c9b470ff.

## Runs

c9b470ff holds this card's code and tests with #2131's branch merged in at f03d0d7e, which holds `main`'s
725faadd. d5da0846 then merges #2131's bb677835, with `main` at b31de87f,
and changes no file under `src/`. bba53f64 holds round two's changes and #2131's
70f2c2cc, with `main` at 3bd5ae0b. Under `src/` it differs from c9b470ff in `src/substrate/worktrees.mjs`
alone: this card's line in `isWorktree`, and #2131's lookup of the branch in `keepUnpushed`. Only this
entry follows it.

- The whole deterministic tier at bba53f64: 11451 tests, 11448 passed, 0 failed, 1 skipped, 2 todo, exit 0. The two todo
  tests are the harness's own and are on the base too. The
  skipped one, in `test/verdict-world.test.mjs`, came with `main` and runs on Linux alone.
- 43 host files at c9b470ff, each run alone on one macOS host: the 28 that reach what this card changes,
  and 15 more that can read an issue or open a pull request through the fake forge, which this card also
  changes. 1928 tests, 1861 passed, 0 failed and 67 skipped. The skipped ones in
  `test/gh-contract-host.test.mjs` ask the real forge, and run only where a person asks for them.
- The commit hooks passed. They run only the deterministic files a change touches (`D46`), so no
  count of a commit hook is quoted as the whole tier's.

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `test/activities-host.test.mjs` | 4 | 4 | 0 | 0 |
| `test/card-workflow-host.test.mjs` | 131 | 131 | 0 | 0 |
| `test/directory-census.test.mjs` | 34 | 34 | 0 | 0 |
| `test/dispatch.test.mjs` | 51 | 51 | 0 | 0 |
| `test/dispatch-activities-host.test.mjs` | 15 | 15 | 0 | 0 |
| `test/escalation-directory-host.test.mjs` | 15 | 15 | 0 | 0 |
| `test/escalation-loop-host.test.mjs` | 35 | 35 | 0 | 0 |
| `test/escalation-once-host.test.mjs` | 4 | 4 | 0 | 0 |
| `test/exit-cleanup.test.mjs` | 116 | 116 | 0 | 0 |
| `test/hold-close-verbs.test.mjs` | 44 | 44 | 0 | 0 |
| `test/in-process-fixtures-host.test.mjs` | 23 | 23 | 0 | 0 |
| `test/judge-dispatch-host.test.mjs` | 6 | 6 | 0 | 0 |
| `test/judge-leftovers.test.mjs` | 61 | 61 | 0 | 0 |
| `test/loop-host.test.mjs` | 7 | 7 | 0 | 0 |
| `test/loop-pull-host.test.mjs` | 7 | 7 | 0 | 0 |
| `test/loop-world-host.test.mjs` | 7 | 7 | 0 | 0 |
| `test/maker-dispatch.test.mjs` | 13 | 13 | 0 | 0 |
| `test/merge-activity-host.test.mjs` | 6 | 6 | 0 | 0 |
| `test/never-stop.test.mjs` | 505 | 505 | 0 | 0 |
| `test/once-host.test.mjs` | 9 | 9 | 0 | 0 |
| `test/package.test.mjs` | 26 | 26 | 0 | 0 |
| `test/path-spelling.test.mjs` | 4 | 2 | 0 | 2 |
| `test/printable-closer-verbs.test.mjs` | 18 | 18 | 0 | 0 |
| `test/restart-concurrency.test.mjs` | 7 | 7 | 0 | 0 |
| `test/restart-kill.test.mjs` | 23 | 23 | 0 | 0 |
| `test/step-restart-kill.test.mjs` | 1 | 1 | 0 | 0 |
| `test/verb-forge-kill.test.mjs` | 21 | 21 | 0 | 0 |
| `test/worktrees.test.mjs` | 68 | 68 | 0 | 0 |
| `test/call-events.test.mjs` | 26 | 26 | 0 | 0 |
| `test/config-pin-readers.test.mjs` | 21 | 21 | 0 | 0 |
| `test/event-sink.test.mjs` | 42 | 42 | 0 | 0 |
| `test/forge-runners.test.mjs` | 76 | 76 | 0 | 0 |
| `test/forge-spawn.test.mjs` | 22 | 22 | 0 | 0 |
| `test/gh-contract-host.test.mjs` | 66 | 1 | 0 | 65 |
| `test/guard-probe-kill.test.mjs` | 20 | 20 | 0 | 0 |
| `test/host-contract.test.mjs` | 13 | 13 | 0 | 0 |
| `test/init.test.mjs` | 134 | 134 | 0 | 0 |
| `test/kill-recorded.test.mjs` | 80 | 80 | 0 | 0 |
| `test/process-fixtures.test.mjs` | 17 | 17 | 0 | 0 |
| `test/read-deadline.test.mjs` | 7 | 7 | 0 | 0 |
| `test/run.test.mjs` | 27 | 27 | 0 | 0 |
| `test/stand-in-agent.test.mjs` | 23 | 23 | 0 | 0 |
| `test/workflow-files.test.mjs` | 93 | 93 | 0 | 0 |

At bba53f64, the host files nearest to round two's changes ran again, each alone on the same host:

| File | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `test/worktrees.test.mjs` | 68 | 68 | 0 | 0 |
| `test/card-workflow-host.test.mjs` | 131 | 131 | 0 | 0 |
| `test/dispatch-activities-host.test.mjs` | 15 | 15 | 0 | 0 |
| `test/once-host.test.mjs` | 9 | 9 | 0 | 0 |
| `test/judge-leftovers.test.mjs` | 61 | 61 | 0 | 0 |
| `test/verb-forge-kill.test.mjs` | 21 | 21 | 0 | 0 |
| `test/restart-kill.test.mjs` | 23 | 23 | 0 | 0 |

An earlier host run, over the first 28 files at ba9ca480, had 1,238 of 1,244 tests pass. The four
failures it named were one defect in the source, the missing `dispatch`, and two lists the source had
outgrown, one of which failed two tests. All are described above, and 07dd18a3 fixed them.

## The line budget

`npm run budget:package` counts 14,973 production lines at f03d0d7e and 15,128 at c9b470ff, against a budget
of 15,210, and exits 0. Each row of the budget is #2131's plus this card's rise. The architect's
ceiling is a rise of 180. The counts at bba53f64 are the same.

| Row | At #2131's head | Growth | Rise |
|---|---|---|---|
| L0 | `worktrees.mjs` 332 | 13 | 20 |
| L1 | `workspace.mjs` 1,032, `groups.mjs` 127 | 106 + 2 | 110 |
| L3 | `workflows.mjs` 188, `loop.mjs` 1,327, `activities.mjs` 812, `card-steps.mjs` none | 14 + 5 + 3 + 3 | 30 |
| CLI and config | `once.mjs` 353 | 9 | 10 |
| L2 | `judges.mjs` and `transitions.mjs`, edited with no net line | 0 | 0 |
| Package | 14,973 | 155 | 170 |

## The Linux run

Run by hand by the coordinator, from the command and the script below, twice at a748d620 and twice at
be97536b. `ARCHITECTURE.md` quotes the first run at a748d620. No newer run was made, since what changed under
`src/` after be97536b is not on the measured path. This card changed one line, which runs only after git's
`rev-parse` has failed. #2131 changed `keepUnpushed`, which `makeWorkspace` alone calls and an emptying
never does. The system was Linux 6.8.0-117 with Node 26.15.1 and git 2.47.3, in a container
inside a virtual machine. Each run emptied a worktree of 60,000 files of 16,384 bytes, 983,040,000 bytes
in all, left only `.git` and exited 0. The meter is a 1 ms `setInterval`, and each figure is the longest
gap between two of its ticks.

| Head | Time to empty | Longest gap, emptying | Longest gap, idle for as long | Longest gap, a 200 ms block |
|---|---|---|---|---|
| a748d620 | 4,234 ms | 18.5 ms | 4.3 ms | 200.2 ms |
| a748d620 | 4,215 ms | 11.7 ms | 5.3 ms | 200.3 ms |
| be97536b | 6,911 ms | 10.4 ms | 5.6 ms | 201.5 ms |
| be97536b | 4,557 ms | 12.0 ms | 3.7 ms | 201.9 ms |

The time includes the checks before the emptying, the search for another repository among them. The
command, from the top of a checkout with its packages installed:

```sh
node 2117-engineer-measure.mjs 60000 16384
```

The script is this, and prints one JSON object:

```js
// ABOUTME: Measures L1's emptying of a worktree of 60,000 files against the event loop, beside an idle run and a 200 ms block.
// Run from the top of a checkout of the branch: node <this file> [files] [bytes per file]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { release, tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const from = (path) => import(pathToFileURL(join(process.cwd(), path)));
const { emptyDirectory } = await from('src/execution/workspace.mjs');
const { realHost } = await from('src/substrate/host.mjs');
const { openSink } = await from('src/observation/sink.mjs');

const files = Number(process.argv[2] ?? 60_000);
const bytes = Number(process.argv[3] ?? 16_384);
const base = realpathSync(mkdtempSync(join(tmpdir(), '2117-engineer-measure-')));
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=measure', '-c', 'user.email=measure@example.invalid', ...args], { cwd, encoding: 'utf8' }).trim();

/** Runs `work` under a 1 ms interval, and answers how long it took and the longest gap between two ticks, both in ms. */
async function metered(work) {
  let last = performance.now();
  let longest = 0;
  let ticks = 0;
  const tick = () => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; ticks += 1; };
  const interval = setInterval(tick, 1);
  const began = performance.now();
  const answer = await work();
  const took = performance.now() - began;
  await delay(5);
  tick();
  clearInterval(interval);
  return { answer, took: Math.round(took), longestGap: Number(longest.toFixed(1)), ticks };
}

try {
  const repository = join(base, 'repository');
  const root = join(base, 'worktrees');
  mkdirSync(repository);
  git(repository, 'init', '-q', '-b', 'main');
  writeFileSync(join(repository, '.gitignore'), 'target/\n');
  git(repository, 'add', '.');
  git(repository, 'commit', '-q', '-m', 'first');
  const workspace = join(root, 'rigger-1');
  git(repository, 'worktree', 'add', '-q', '-b', 'rigger-1', workspace);
  const contents = Buffer.alloc(bytes, 'x');
  for (let at = 0; at < files; at += 1) {
    const directory = join(workspace, 'target', `d${Math.floor(at / 1000)}`, `e${Math.floor(at / 100) % 10}`);
    if (at % 100 === 0) mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, `f${at}`), contents);
  }
  const state = join(base, 'state');
  mkdirSync(state);
  const sink = openSink({ directory: state, run: 'r-measure', now: Date.now });
  const head = git(workspace, 'rev-parse', 'HEAD');
  await delay(2000);
  const emptying = await metered(() => emptyDirectory({ host: realHost, state, root, topic: 'rigger-{number}', card: 1, head, provider: 'claude', escalated: false, repository, sink, record: () => [] }));
  const left = readdirSync(workspace);
  await delay(2000);
  const idle = await metered(() => delay(emptying.took));
  const block = await metered(async () => { await delay(50); const until = performance.now() + 200; while (performance.now() < until); await delay(50); });
  console.log(JSON.stringify({
    platform: process.platform, kernel: release(), node: process.version, git: git(repository, '--version'),
    files, bytesPerFile: bytes, totalBytes: files * bytes, left, answer: emptying.answer,
    emptying: { ms: emptying.took, longestGapMs: emptying.longestGap, ticks: emptying.ticks },
    idle: { ms: idle.took, longestGapMs: idle.longestGap, ticks: idle.ticks },
    block200: { ms: block.took, longestGapMs: block.longestGap },
  }, null, 2));
} finally {
  if (existsSync(base)) rmSync(base, { recursive: true, force: true });
}
```

## Mutation receipts

Each is `npm run mutation:receipt`, which found the anchor once, read the replacement back, ran the
unmutated file, the mutant and the restored file, and exited 0. `T` is how many tests the unmutated
run reported, and the mutant reported as many. All were taken at the head
the column names. No later commit changes a mutated file or a test file these ran.

| id | head | source | line | replacement | T | failed, and the first of them |
|---|---|---|---|---|---|---|
| E1 | 6f0a3f86 | `workspace.mjs` | `return 'emptied';` | `if (role === undefined) await adapter.remove(trees[0]); return 'emptied';` | 1 | 1: "emptying a card's workspace and a judge's directory leaves each worktree registered with n...", ENOENT: no such file or directory, scandir '<tmp>/rigger-proof-OXw8QI/run-FCCm0Q/rigger-suite.qIsgDj/rigger-finished-5um... |
| E2 | 6f0a3f86 | `workspace.mjs` | `if (locked !== undefined) throw new Error(`${path} is locked` | `if (false) throw new Error(`${path} is locked` | 52 | 4: "a worktree a person locked with a reason", nothing in a directory kept is changed + actual - expected { '': '40755', '.git': '100644 gitdir: <tmp>/rigger-proof-HxP... |
| E3 | 6f0a3f86 | `workspace.mjs` | `if (found.unlocking.length > 0) throw` | `if (false) throw` | 52 | 2: "a worktree locked as git's own add locks one", nothing in a directory kept is changed + actual - expected { '': '40755', 'head/.git': '100644 gitdir: <tmp>/rigger-proo... |
| E4 | 6f0a3f86 | `workspace.mjs` | `if (there === undefined) return 'absent';` | `if (there === undefined) return 'emptied';` | 1 | 1: "a finished directory with nothing at its path is neither emptied nor kept, and nothing is...", Expected values to be strictly deep-equal: + actual - expected ... Skipped lines [ { card: 12, event: 'call.end', layer:... |
| E5 | 6f0a3f86 | `workspace.mjs` | `if (!there.isDirectory()) throw notDirectory(path, there); if (escalated)` | `if (!there.isDirectory() \|\| realpathSync.native(path) !== path) throw notDirectory(path, there); if (escalated)` | 1 | 1: "a symbolic link above a finished directory keeps nothing: the directory is emptied through...", Expected values to be strictly deep-equal: + actual - expected { + left: [ + { + card: 12, + path: '<tmp>/rigger-proof-N... |
| E6 | 6f0a3f86 | `workspace.mjs` | `at !== undefined && underOrAt(nearestReal(at), nearestReal(path))` | `at !== undefined && String(at).startsWith(path)` | 19 | 5: "workspace: a symbolic link to it", [] 0 !== 1 |
| E7 | 6f0a3f86 | `workspace.mjs` | `ADAPTERS[provider]?.TMPDIR_NAME` | `ADAPTERS.claude.TMPDIR_NAME` | 1 | 1: "a Codex maker's workspace holding only files under .claude-tmp is kept, where a Claude mak...", The "string" argument must be of type string. Received type undefined (undefined) |
| E8 | 6f0a3f86 | `workspace.mjs` | `const there = await files.lstat(path);` | `const there = await files.stat(path);` | 1 | 1: "emptying a worktree follows no symbolic link: a file and a read-only directory outside it...", Expected values to be strictly deep-equal: + actual - expected + [ + { + card: 12, + path: '<tmp>/rigger-proof-q2ZLsX/ru... |
| E9 | 6f0a3f86 | `workspace.mjs` | `(there.mode & 0o700) !== 0o700` | `false` | 1 | 1: "a worktree holding directories its owner may not write to is emptied, and a judge's also w...", Expected values to be strictly deep-equal: + actual - expected + [ + { + card: 12, + path: '<tmp>/rigger-proof-b4PclN/ru... |
| E10 | 6f0a3f86 | `workspace.mjs` | `there.dev !== top.dev` | `false` | 1 | 1: "a path in a worktree that L1 reads as on another volume is not deleted nor anything under...", Expected values to be strictly equal: + actual - expected + undefined - '<tmp>/rigger-proof-iDmTND/run-fglfGT/rigger-sui... |
| E11 | 6f0a3f86 | `workspace.mjs` | `if (path === tree && each === '.git') continue;` | `(deleted)` | 6 | 6: "its next use", Expected values to be strictly deep-equal: + actual - expected [ '', - '.git', 'build', 'build/stuck' ] |
| E12 | 6f0a3f86 | `workspace.mjs` | `for (const tree of trees) await emptied(tree` | `for (const tree of trees) for (const each of readdirSync(tree)) if (each !== '.git') rmSync(join(tree, each), { recursive: true, force: true }); for (const tree of trees) await emptied(tree` | 1 | 1: "while L1 empties a worktree of 2,000 files, a callback queued with setImmediate runs befor...", Expected values to be strictly equal: + actual - expected + undefined - 'queued' |
| E13 | 6f0a3f86 | `workspace.mjs` | `if (stop.aborted) throw new Error(`the emptying` | `if (false) throw new Error(`the emptying` | 8 | 3: "workspace: the emptying", Expected values to be strictly equal: 9 !== 2 |
| E14 | bba53f64 | `worktrees.mjs` | `if (rejectWarnings && exit === 0 && stderr.length > 0) throw` | `if (false) throw` | 5 | 3: "workspace: exits 0 with a warning", 0 git reads were chosen |
| E15 | 6f0a3f86 | `workspace.mjs` | `unrecorded.push({ event, card, role, reason: cause.message });` | `throw cause;` | 1 | 1: "an event of an emptying the sink refuses puts nothing back, and is answered as unrecorded...", ENOSPC: no space left for workspace.emptied |
| D1 | c9b470ff | `loop.mjs` | `if (decision.finished) await emptied(card, { role, dispatch: id });` | `if (decision.finished && outcome.status === 'fulfilled' && outcome.value.exit === 0) await emptied(card, { role, dispatch: id });` | 8 | 5: "the dispatch exited non-zero", main + actual - expected [ + '.claude', '.git', + 'changed-by-the-judge.txt', + 'rigger.config.mjs' ] |
| D2 | c9b470ff | `judges.mjs` | `...(readable ? { finished: true } : {})` | `finished: true` | 11 | 7: "no verdict", main |
| D3 | c9b470ff | `loop.mjs` | `if (settled.value?.open !== undefined) await emptied` | `if (false) await emptied` | 1 | 1: "a card's workspace is emptied where its maker's settle moved the card to Review, for a mak...", rigger once: claimed #12 from board 3; its maker exited 0 and pull request #13 is open from rigger-12, so the card is in... |
| D4 | c9b470ff | `loop.mjs` | `if (settled.value?.open !== undefined) await emptied(card, { dispatch, head: settled.value.open[0].head,` | `await emptied(card, { dispatch, head: settled.value?.open?.[0].head,` | 9 | 6: "no pull request, the one it continued closed while it ran", Expected values to be strictly deep-equal: + actual - expected + [ + { + card: 12, + dispatch: 'd-43aa855f-1bc5-4798-82d... |
| D5 | c9b470ff | `workspace.mjs` | `for (const tree of trees) await emptied(tree` | `for (const tree of []) await emptied(tree` | 1 | 1: "given two judges, the first judge's directory is emptied while the second still runs",  |
| D6 | c9b470ff | `loop.mjs` | `!== undefined) await emptied(card, { dispatch, head:` | `!== undefined) void emptied(card, { dispatch, head:` | 3 | 3: "workspace.emptied", Expected values to be strictly deep-equal: + actual - expected + [] - [ - 'workspace.emptied' - ] |
| D7 | c9b470ff | `loop.mjs` | `const emptied = (card, finished) => emptyDirectory(` | `const emptied = async (card, finished) => await l2.carriesEscalation(card.number, 'd-emptying') !== null && emptyDirectory(` | 1 | 1: "one attempt with a maker and two judges reads the card's labels once after each dispatch,...", Expected values to be strictly equal: 6 !== 3 |
| D8 | c9b470ff | `once.mjs` | ``judge \`${finished.role}\`'s directory`` | `'workspace'` | 3 | 3: "once", rigger once: card #12's workspace, <tmp>/rigger-proof-Okg4vy/run-YvA0CD/rigger-suite.I8fDBX/rigger-once-maker-yvEIW6/wid... |
| D9 | c9b470ff | `once.mjs` | `...unrecorded.map(({ event, reason }) => `rigger ${verb}: the sink refused ${event} as ${whose}` | `...[].map(({ event, reason }) => `rigger ${verb}: the sink refused ${event} as ${whose}` | 3 | 3: "that event alone", rigger once: claimed #12 from board 3; its maker exited 0 and pull request #13 is open from rigger-12, so the card is in... |
| D10 | c9b470ff | `workspace.mjs` | `(failure) => ({ reason: failure.message }))]);` | `(failure) => { throw failure; })]);` | 34 | 30: "the record of process groups cannot be read", rigger once: EACCES: permission denied, open '<tmp>/rigger-proof-CTs7fZ/run-dQehL9/rigger-suite.YpVDSd/rigger-once-maker... |
| D11 | c9b470ff | `loop.mjs` | `if (next.to === 'done') await removeDirectories(card.number);` | `(deleted)` | 22 | 2: "its pull request merged", workspace true !== false |
| D12 | c9b470ff | `loop.mjs` | `placed(await l2.moved(card, next)); reached` | `placed(await l2.moved(card, next)); if (next.to === 'review') await emptied(card, {}); reached` | 1 | 1: "a card a later run moves to Review, its panel having lapsed, keeps its workspace whole", Expected values to be strictly deep-equal: + actual - expected + [ + { + card: 12, + event: 'workspace.left', + layer: '... |
| D13 | c9b470ff | `loop.mjs` | `latestReads.delete(card.number);` | `latestReads.delete(card.number); await removeDirectories(card.number);` | 5 | 4: "two attempts failing in different host ways", The expression evaluated to a falsy value: assert.ok(existsSync(join(made.workspace, 'rigger.config.mjs'))) |
| D15 | c9b470ff | `once.mjs` | `const l3 = loop({` | `await emptying({ card: 12, role: 'reviewer', escalated: false }); const l3 = loop({` | 1 | 1: "an emptying stopped partway by the engine's own end is taken no further by the next start,...", the next start deletes nothing more + actual - expected ... Skipped lines [ { '': '40755', '.claude': '40755', '.claude/... |
| H1 | c9b470ff | `workflows.mjs` | `if (!pastEmptying(failure, isCancellation(failure))) throw failure;` | `throw failure;` | 1 | 1: "a card-<n> run whose emptying of the workspace fails, and whose emptying of a judge's dire...", Workflow execution failed |
| H3 | c9b470ff | `workflows.mjs` | `if (!pastEmptying(failure, isCancellation(failure))) throw failure;` | `await CancellationScope.nonCancellable(() => act('decide', { card }, limits.decide));` | 1 | 1: "a card-<n> run cancelled during an emptying ends cancelled, scheduling nothing more", Expected values to be strictly deep-equal: + actual - expected [ 'decide', 'changeColumn', 'dispatchRole', 'settleMaker'... |
| K1 | c9b470ff | `card-steps.mjs` | `settled.finished === true` | `true` | 1 | 1: "a judge's directory is finished with where its settle says so, whatever the settle came to", left true !== false |
| K2 | c9b470ff | `card-steps.mjs` | `!cancelled &&` | `(deleted)` | 1 | 1: "a run goes on past an emptying that failed or timed out, and past neither a cancellation n...", an activity failure caused by a cancellation true !== false |
| X1 | 6f0a3f86 | `workspace.mjs` | `(await adapter.submodules(real))[0] ?? await` | `await` | 52 | 7: "X1: a submodule never checked out, a new file in its folder", nothing in a directory kept is changed + actual - expected { '': '40755', '.git': '100644 gitdir: <tmp>/rigger-proof-ShV... |
| X2 | 6f0a3f86 | `workspace.mjs` | `entry.name.toLowerCase() === '.git' && (path !== '.git' \|\| !entry.isFile())` | `false` | 52 | 6: "X6: a repository made in a tracked directory", nothing in a directory kept is changed + actual - expected { '': '40755', '.git': '100644 gitdir: <tmp>/rigger-proof-52t... |
| X3 | 6f0a3f86 | `workspace.mjs` | `entry.name.toLowerCase() === '.git' && (path` | `entry.name === '.git' && (path` | 52 | 2: "X8: files under a directory named .GIT", nothing in a directory kept is changed + actual - expected { '': '40755', '.git': '100644 gitdir: <tmp>/rigger-proof-tfz... |
| X4 | c9b470ff | `loop.mjs` | `(card, finished) => emptyDirectory({ card: card.number, escalated: latestReads.get(card.number)?.escalated, unread: labelsUnread(latestReads.get(card....` | `(card, finished) => emptyDirectory({ card: card.number, escalated: latestReads.get(card.number)?.escalated,` | 3 | 3: "the maker's", Expected values to be strictly deep-equal: + actual - expected [ [ + 'workspace.emptied', - 'workspace.left', undefined... |
| X5 | c9b470ff | `loop.mjs` | `latest.failed = Math.max(read, latest.failed ?? 0);` | `latest.failed = read;` | 6 | 2: "the first fails last, after the third failed and the second succeeded", once read 1 ended false !== true |
| X6 | c9b470ff | `activities.mjs` | `unread: labelsUnread(held.labelReads),` | `unread: false,` | 6 | 4: "the workspace, the read failed", Expected values to be strictly deep-equal: + actual - expected { card: 12, dispatch: 'd-162cb889-1a1f-4074-931c-7488eba0... |
| H2 | c9b470ff | `workspace.mjs` | `trees = found.trees;` | `trees = found.trees.slice(0, 1);` | 1 | 1: "rigger once, taking a card from its maker to two sound verdicts, leaves nothing but .git i...", <tmp>/rigger-proof-qjR4lP/run-AHRr1V/rigger-suite.Zd8xkw/rigger-once-MtC5DJ/widgets-worktrees/judges/rigger-10/reviewer/... |
| G1 | c9b470ff | `activities.mjs` | `dispatch: judge === undefined ? held.attempt?.maker?.dispatch : held.panel?.[judge]?.concluded?.dispatch,` | `(deleted)` | 6 | 6: "the workspace, the label found", Expected values to be strictly deep-equal: + actual - expected { card: 12, - dispatch: 'd-c6b15066-0900-43e4-9233-73a121... |
| G2 | c9b470ff | `loop.mjs` | `await emptied(card, { role, dispatch: id });` | `await emptied(card, { role });` | 8 | 8: "the dispatch succeeded", rigger once: claimed #12 from board 3; its maker exited 0 and pull request #13 is open from rigger-12, so the card is in... |
| G3 | c9b470ff | `workspace.mjs` | `const noting = notingIn(sink, { card, role, dispatch }, unrecorded); const named` | `const noting = notingIn(sink, { card, role }, unrecorded); const named` | 1 | 1: "a card's workspace is emptied where its maker's settle moved the card to Review, for a mak...", Expected values to be strictly deep-equal: + actual - expected [ { card: 12, + dispatch: undefined, - dispatch: 'd-2eddc... |
| R1 | 6f0a3f86 | `workspace.mjs` | `if (path === tree && each === '.git') continue;` | `if (path === tree && (await files.lstat(join(path, each))).ino === (await files.lstat(join(tree, '.git'))).ino) continue;` | 52 | 2: "a hard link to the worktree's own .git beside it", Expected values to be strictly deep-equal: + actual - expected { + left: [ + { + card: 12, + path: '<tmp>/rigger-proof-h... |
| R2 | 6f0a3f86 | `workspace.mjs` | `(path !== '.git' \|\| !entry.isFile())` | `path !== '.git'` | 52 | 2: "a .git that is a link into the worktree", nothing in a directory kept is changed + actual - expected { '': '40755', '.git': 'to build/pointer', - '.gitignore': '1... |
| R3 | bba53f64 | `worktrees.mjs` | `if (rejectWarnings && exit === 0` | `if (rejectWarnings && args.some((each) => ['symbolic-ref', 'status', 'ls-files'].includes(each)) && exit === 0` | 5 | 3: "workspace: exits 0 with a warning", 0 git reads were chosen |
| R4 | 6f0a3f86 | `workspace.mjs` | `(await adapter.submodules(real))[0] ??` | `(await adapter.workspaceContents(real, name), await adapter.submodules(real))[0] ??` | 7 | 3: "workspace: a submodule with a tracked file changed", 12:12:56.558461 git.c:502 trace: built-in: git rev-parse --path-format=absolute --git-common-dir 12:12:56.564787 git.c:5... |
| R5 | bba53f64 | `worktrees.mjs` | `'--ignore-submodules=none'` | `'--ignore-submodules=all'` | 52 | 2: "a submodule removed from the index and not committed", nothing in a directory kept is changed + actual - expected { '': '40755', '.git': '100644 gitdir: <tmp>/rigger-proof-Ypm... |
| R6 | 6f0a3f86 | `workspace.mjs` | `({ workspace, unread = [] }) => inside(workspace) \|\| unread.some` | `({ workspace, unread = [], settled }) => inside(workspace) && !(settled && role && workspace !== path) \|\| unread.some` | 1 | 1: "a judge's directory is kept whole while a setup step's process stands in its head, though...", The "string" argument must be of type string. Received type undefined (undefined) |
| R7 | c9b470ff | `activities.mjs` | `if (finished) {` | `if (finished) { if (!judge) await l2.carriesEscalation(card).catch(() => false);` | 5 | 5: "every read succeeds", Expected values to be strictly equal: 4 !== 3 |
| R8 | c9b470ff | `workspace.mjs` | `const step = steps((cause) => notMade(events, `card #${card}'s workspace`` | `if (present(path)) return { path, branch, scratch: scratchBase(root, topic, card), repository }; const step = steps((cause) => notMade(events, `card #${card}'s workspace`` | 1 | 1: "an emptying stopped partway by the engine's own end is taken no further by the next start,...", the card's next workspace is a fresh checkout: rigger once: card #12 escalated ambiguous by Rigger: card #12's continuin... |
| R9 | c9b470ff | `workspace.mjs` | `const found = await step(() => judgeChecked({ adapter, path, repository, only: family ===` | `if (family === 'judges' && present(path)) return { path, ...trees, scratch: scratchBase(root, topic, card), repository }; const found = await step(() => judgeChecked({ adapter, path, reposit...` | 1 | 1: "an emptying stopped partway by the engine's own end is taken no further by the next start,...", each worktree of the judge's next directory is a fresh checkout + actual - expected [ + [ + '.gitignore', + 'one/a', + '... |
| R10 | c9b470ff | `workspace.mjs` | `stop.aborted = true;` | `(deleted)` | 21 | 5: "its time ran out in the wait for L0's git queue", unlink <tmp>/rigger-proof-ctc0zo/run-A5YDuU/rigger-suite.2y1Fmj/rigger-once-maker-jgjpM5/widgets-worktrees/rigger-12/.cl... |
| R11 | c9b470ff | `workspace.mjs` | `stop.aborted = true;` | `(deleted)` | 13 | 4: "its time ran out in the wait for L0's git queue", unlink <tmp>/rigger-proof-RaWmi5/run-GixIW4/rigger-suite.CEMz0u/rigger-once-maker-8FkhQN/widgets-worktrees/judges/rigger... |
| R14 | 6f0a3f86 | `workspace.mjs` | `stop.aborted = true;` | `(deleted)` | 8 | 8: "workspace: the wait for L0's git queue", no git call of the emptying starts + actual - expected + [ + [ + 'rev-parse', + '--path-format=absolute', + '--git-commo... |
| R12 | 6f0a3f86 | `workspace.mjs` | `:${git.dev}:${git.ino}:${git.ctimeNs}:` | `:` | 52 | 4: "a .git that is a link into the worktree", nothing in a directory kept is changed + actual - expected { '': '40755', 'head/.git': 'to build/pointer', - 'head/.giti... |
| R13 | c9b470ff | `activities.mjs` | `unread: labelsUnread(held.labelReads),` | `unread: false,` | 5 | 4: "the maker's read fails", <tmp>/rigger-proof-2FjWJZ/run-rBlTR5/rigger-suite.k4yPAn/rigger-once-2dXDLZ/widgets-worktrees/rigger-12 is kept |
| R15 | 6f0a3f86 | `workspace.mjs` | `await adapter.keepUnpushed(branch, start, (written) => keeping({ card, ...written, start }))` | `undefined` | 4 | 3: "left whole, for a commit made before the emptying", Expected values to be strictly deep-equal: + actual - expected + [] - [ - 'refs/rigger/kept/rigger-12/d09ef2752b5a03a983... |
| R16 | c9b470ff | `loop.mjs` | `if (settled.value?.open !== undefined) await emptied` | `if (settled.value?.open !== undefined && settled.value.open[0].head !== continuing?.head) await emptied` | 1 | 1: "a card's workspace is emptied where its maker's settle moved the card to Review, for a mak...", Expected values to be strictly deep-equal: + actual - expected [ 'workspace.emptied', 'workspace.emptied', - 'workspace.... |
| R17 | bba53f64 | `worktrees.mjs` | `statSync(join(real, '.git')).isFile() ?` | `true ?` | 104 | 4: "a .git that is a directory", The input did not match the regular expression /rev-parse .* exited 128/. Input: 'EISDIR: illegal operation on a directo... |
| R18 | 6f0a3f86 | `workspace.mjs` | `if (changed.length > 0) throw leaves(` | `if (false) throw leaves(` | 52 | 6: "a .git whose text was edited to lead through a link in the worktree", nothing in a directory kept is changed + actual - expected { '': '40755', 'head/.git': '100644 gitdir: build/admin\n', -... |

Each of these survived, as intended: it changes only a fact that no requirement fixes, or one that no
run can show. S1, S2 and S5 reverse the
order in which a directory's entries are deleted. S3 rewords the line that says no card was pullable,
which the stopping tests print and do not read. S4 and S6 reorder the keys of an object handed over.
S7 has a missing answer read as no answer, which no settle makes.
S8 has the emptying take a cancellation for a failure it goes on past. The live run ends alike, because
`act` schedules nothing in a cancelled run, whatever the emptying did. K2 shows the deterministic test
catch the same fault in `pastEmptying` itself, and H3 what the live test catches: more work scheduled
after the cancel.

| id | head | source | line | replacement | T |
|---|---|---|---|---|---|
| S1 | 6f0a3f86 | `workspace.mjs` | `for (const each of await files.readdir(path)) {` | `for (const each of (await files.readdir(path)).reverse()) {` | 163 |
| S2 | c9b470ff | `workspace.mjs` | `for (const each of await files.readdir(path)) {` | `for (const each of (await files.readdir(path)).reverse()) {` | 117 |
| S3 | c9b470ff | `once.mjs` | `no card was pullable`` | `no card was pullable at this pull`` | 27 |
| S8 | c9b470ff | `workflows.mjs` | `if (!pastEmptying(failure, isCancellation(failure))) throw failure;` | `if (!pastEmptying(failure, false)) throw failure;` | 1 |
| S7 | c9b470ff | `card-steps.mjs` | `settled.finished === true` | `settled?.finished === true` | 2 |
| S4 | c9b470ff | `workflows.mjs` | `{ card, finished: true, judge }` | `{ judge, finished: true, card }` | 2 |
| S5 | c9b470ff | `workspace.mjs` | `for (const each of await files.readdir(path)) {` | `for (const each of (await files.readdir(path)).reverse()) {` | 1 |
| S6 | c9b470ff | `activities.mjs` | `emptyDirectory({ card, role: judge,` | `emptyDirectory({ role: judge, card,` | 6 |

## `proof:diff`

`npm run proof:diff -- test/<file>` ran each file whose added tests claim a requirement, over the
merge base's source and over the head's.

| File | Base | At the base | Head | At the head |
|---|---|---|---|---|
| `test/emptying.test.mjs` | 3bd5ae0b | no verdict: the file does not load, as the base's source lacks what it imports, exit 1 | bba53f64 | 163 tests, 163 passed, 0 failed, exit 0 |
| `test/finished-directory.test.mjs` | 725faadd | no verdict: the file does not load, as the base's source lacks what it imports, exit 1 | c9b470ff | 117 tests, 117 passed, 0 failed, exit 0 |
| `test/card-steps.test.mjs` | 725faadd | no verdict: the file does not load, as the base's source lacks what it imports, exit 1 | c9b470ff | 2 tests, 2 passed, 0 failed, exit 0 |
| `test/dispatch-activities.test.mjs` | 725faadd | 31 tests, 25 passed, 6 failed, exit 1 | c9b470ff | 31 tests, 31 passed, 0 failed, exit 0 |
| `test/card-workflow-host.test.mjs` | 725faadd | no verdict: the file does not load, as the base's source lacks what it imports, exit 1 | c9b470ff | 131 tests, 131 passed, 0 failed, exit 0 |
| `test/once-host.test.mjs` | 725faadd | 9 tests, 8 passed, 1 failed, exit 1 | c9b470ff | 9 tests, 9 passed, 0 failed, exit 0 |
