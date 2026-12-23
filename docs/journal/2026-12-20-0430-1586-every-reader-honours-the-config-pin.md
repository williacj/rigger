<!-- ABOUTME: Records how card 1586 made every reader of rigger.config.mjs honour the config pin D38 names, and holds the card's evidence. -->
# Every reader of the config honours the config pin

## What changed and why

`D38` lets a repository pin its config: `rigger.pin.json` beside `rigger.config.mjs` names a commit,
and the config in force is `rigger.config.mjs` at that commit. This card is step 1 of `D38` rule 6:
the code that honours the pin. No pin is added to this repository here; that is #1588.

- `src/config/pin.mjs` holds the one pin parser, `parsePin`, and `pinnedText`, the read of a file at
  the pinned commit through a git its caller runs. Every git call it makes passes `--no-lazy-fetch`,
  so a partial clone fetches nothing from its promisor remote and no read adds a ref or an object
  (`D38` rule 3). It asks `cat-file -t` first, so a tree, a blob or an annotated tag is refused rather
  than peeled to a commit.
- `consumerConfig` (`src/cli/doctor.mjs`) reads the pin in the checkout it is handed. Where there is
  one, it reads the pinned text through L0, writes it alone into a directory of its own and imports
  it there, so an import of a module beside it fails instead of loading the working tree's sibling.
  It validates the pinned config itself, so the refusal names the commit. Every verb and `doctor`
  check that calls it now hands on its L0 emitter, and its `ask` where it has one: without an
  emitter L0 refuses to start git, and a pinned read would always fail.
- `doctor`'s config line now says what it validated: `the live config`, or `the config at <sha>`.
- The gate script's `defaultConfig` (`scripts/gate-check.mjs`) reads `rigger.pin.json` at the
  default branch's commit first, and reads the config at the pinned commit through L0's read side.
  It still answers the default branch's own commit as `commit`, which is where the "self-hosting"
  check reads its lists (`D38` rule 2). The `verdict` verb and the "self-hosting" check read the
  default branch's config only through `defaultConfig`. `.github/scripts/self-hosting-check.mjs`
  did not change. `src/cli/verdict.mjs` changed one thing: it makes its L0 emitter before its read of
  the checkout's config, and hands it on.
- The sweep (`tools/coordinator/sweep.mjs`) reads `rigger.pin.json` beside the config it would read,
  whether `RIGGER_CONFIG` names it or not, and reads the pinned config from the repository holding
  that directory, with the same `pinnedText`. It refuses a pin before any forge read or removal.

## Grants used (PV-U80)

The owner granted, in https://github.com/williacj/rigger/issues/1586#issuecomment-7867821940:

- the two lines of `test/coordinator-sweep-decisions.test.mjs` the 2026-12-05 escalation lists, used
  as written there: the sweep now reads `rigger.pin.json` beside its config, so the test's mocked
  `readFileSync` answers that one path as absent;
- `test/config-pin-readers.test.mjs` on the host-tier list in `test/suite.sh`, and
  `.github/workflows/ci.yml`'s pin of `test/suite.sh` moved to the new digest.

No other existing test line changed.

## Diagnostics

Two. Every other new test carries a `// proves` claim naming a ratified row.
- From round 3: the layer exemption's test, recorded under "Round 3 diagnostic" below.
- From round 5: `an alternate object store the environment names is removed whatever case it is spelled in,
  so a git spawned here cannot read another repository's objects`, in `test/git-environment.test.mjs`. It
  shows the scrub removing the variable, which the architect's ruling and PV-U89 require. That is a
  property of `gitEnvironment`, not of a ratified row, so it claims none. Receipt `r5-01-scrub-diagnostic`
  shows it fails when the entry is reverted.

## Round 2

The architect and the reviewer each ruled needs revision at e93ade61. The coordinator's list asked
for every finding but item 17, the starter, which it holds for the owner because `init` takes no
arguments at this head. Round 2's code commit is a5d09990.

- **Replacement refs.** `pinnedText` passes `--no-replace-objects` on every git call, so a
  replacement ref cannot put another commit, tree or blob in the pinned one's place. The tests
  replace the pinned commit with one holding the live config: `consumerConfig acts on the config at
  the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in
  that commit's place` and `consumerConfig reads the pin in the checkout, not the one the default
  branch holds, and the commit it names, not a replacement` in process, and `rigger plan` and both
  pinned sweep tests as processes.
- **Inherited git redirection.** Every child the sweep starts now gets `gitEnvironment`'s
  environment: `call`, and the two direct `spawnSync('git', ['-C', dir, …])` reads of a maker's
  clone. Both pinned sweep tests set `GIT_DIR` to another repository. The fault class is a git or gh
  child inheriting a variable that redirects git; its search over the head finds no instance outside
  the sweep (below).
- **The sweep's topic.** Each sweep test's root now holds a maker's clone, `codex-7`, beside the
  judge's entry. The pinned tests assert it is removed through `gh pr list --head pinned-7`, and the
  live test that the read is `--head live-7`. The sweep tests no longer claim `R-CONFIG-3`, whose
  subject is a verb; they claim `R-CONFIG-1`.
- **The self-hosting check's topic.** `the self-hosting check names the card by the topic rule of the
  config at the pinned commit, and reads its lists at the default branch's own commit` gives the pull
  request a diff touching `README.md`, so the check reaches `worktreeTopic`. It asserts `card: #7` for
  the branch `pinned-7`, and that `live-7` matches no card under the pinned rule.
- **Refusal tables.** The gate's process test in rule mode now also refuses a pinned config importing
  its sibling, before any admission. Each sweep refusal, every table row, the import and the partial
  clone, now compares the repository's refs and objects before and after.
- **The shared double.** The deterministic gate tests read through `createFakeRepository`
  (`test/fake-repository.mjs`) and no longer through a double of their own. `headOf` and `stored`
  moved into `test/config-pin-rows.mjs`, which both test files import.
- **`doctor`'s line.** The two doctor tests assert what the line names, `validated the live config` or
  `validated the config at <sha>, which rigger.pin.json names`, and not the words before it. Receipt
  `r2-10-doctor-lead-in` changes those words and survives, as it should.
- **This journal.** Process groups and loopback socket addresses in the quoted runs now read `<pid>`
  and `<socket>`. Round 1 said neither the `verdict` verb's file nor the self-hosting check's changed.
  That holds for `.github/scripts/self-hosting-check.mjs`. `src/cli/verdict.mjs` changed one thing:
  its read of the checkout's config is now handed the L0 emitter, which it makes before the read.

### Not done in round 2: refusing every import before evaluation

Round 3 does it; see "Round 3" below.


The architect's second finding is that a pinned config importing `../<checkout>/sibling.mjs`, an
absolute path or a `file:` URL still loads the working tree's file. Only a sibling in the temporary
directory fails. Refusing each import as Node resolves it, before the config is evaluated, needs
`registerHooks` from `node:module` around the one import. A static scan of the text needs a parser,
and `acorn` is a development dependency only. The repository's boundary tests refuse both routes:

- `test/layer-boundaries.mjs:140,1544` refuses any import of `node:module` under `src/`.
- `test/network-boundary.test.mjs:225,595` (N1) admits no `node:module`.
- `test/gate-check.test.mjs:484,491` requires the gate script to import `consumerConfig` and to hold
  no `import()` of its own.
- For a load outside `consumerConfig`, `test/network-boundary.test.mjs:743` (`DYNAMIC_IMPORTS`)
  admits one dynamic import alone.

Each is an existing line outside the PV-U80 grant, so the fix waits on the coordinator. Built and
run before it was set aside, the guard (`registerHooks` refusing any non-built-in specifier whose
parent is the pinned module's own URL) refused all four shapes in process, before evaluation and
before the sibling loaded. It also broke those boundary tests. The import tests here stay at the
round-1 shape, a sibling beside the config, which the temporary directory already refuses.

## Round 3

The architect's ruling (https://github.com/williacj/rigger/issues/1586#issuecomment-7917122230) and
owner ruling PV-U87 settled where the guard against a pinned config's imports lives, and granted the
boundary-test lines it needs. The card was revised to digest
`a3b4efeda3696bb0fdd90a19999c32ef07af3d4326643d2a6996a266b237381e`. Round 3's code commits
are d530057e and 9d6d3256. The second only tightens two tests, after receipts r3-02 and r3-12 survived.

- **The guard.** `src/config/pin.mjs` exports `refusingImports(url, load)`. It registers a resolve
  hook with `registerHooks` that refuses every specifier not built in whose parent is `url`. The
  refusal names the import. It awaits `load()` and deregisters in `finally`. It holds no `import()`
  and writes no file. A static import resolves before the module's own code runs, so a refused one
  leaves the config unrun and loads no file of the working tree.
- **The three pinned reads wrap their existing import.** `pinnedConfig` wraps its call
  `consumerConfig(directory)`, so `consumerConfig` still holds the one import of consumer code. The
  gate's `defaultConfig` wraps its `consumerConfig` call only where the default branch holds a pin.
  The sweep wraps its own `import(url)` of the pinned copy. Each passes the copy's real path as a
  `file:` URL, because Node resolves a module's URL through its real path. On macOS the temporary
  directory is a symbolic link.
- **The tests.** `consumerConfig`, the gate's `defaultConfig` and the sweep each refuse a pinned config
  importing a sibling of the working tree four ways: beside it, parent-relative, absolute, and by
  `file:` URL. The pinned config writes a file when its own code runs, and so does the sibling. Each
  test asserts the refusal names the import, and that neither file exists afterwards.
  `consumerConfig`'s test also reads a pinned config importing `node:path` and `path`, so built-ins
  stay admitted. The gate run as a process, in rule mode, asserts the same naming for the import
  beside it.
- **The boundary lines (PV-U87).**
  - `test/layer-boundaries.mjs`: `IMPORT_GUARD` is added below line 140, and line 1544 admits
    `isBuiltin` and `registerHooks` from `node:module`, imported by name in `src/config/pin.mjs`.
  - `test/network-boundary.test.mjs`: line 225 gains `BUILTINS`' `node:module` entry, and line 595
    confines it to `src/config/pin.mjs`.
  - `test/verdict-surface.test.mjs`: line 234 exempts that one exact statement.
  - `DYNAMIC_IMPORTS` and `CONFIG_LOAD` are unchanged.
- **New tests for the exemptions.** Each of these tests shows that its exemption admits only that file
  and those names:
  - `src/config/pin.mjs alone may import isBuiltin and registerHooks from node:module, by name, and no other name or form of it`;
  - `N1 admits node:module in src/config/pin.mjs alone`;
  - `the config pin's guard importing node:module by any statement but its one reviewed import is named by the check above, and so is any other module importing node:module`.
- **`init` (PV-U86).** `rigger init, run as it runs at this head, with no starter argument, writes
  its one template into a repository holding no config and leaves no pin` replaces the test that ran
  `init --starter engineering`. `init` takes no starter argument at this head. The "with or without a
  starter" half of `R-INIT-16` is the card's carry.

### Round 3 diagnostic: the layer exemption's test

The test `src/config/pin.mjs alone may import isBuiltin and registerHooks from node:module, by name,
and no other name or form of it` carries no `// proves` claim, like every test in
`test/layer-boundaries.test.mjs`.

- **Behaviour.** The layer boundary test admits those two names from `node:module` in that one file,
  imported by name. It refuses any other name, a namespace or default import, a re-export, and the
  same import in any other file.
- **Why no row applies.** The rule it guards is `ARCHITECTURE.md`'s boundary rule on dynamic imports,
  which this test file enforces. No ratified requirement row states it.
- **Guarded discrimination.** Receipts `r3-08-layer-names` (which admits every name) and
  `r3-09-layer-file` (which admits every file) are below.

The other two new exemption tests claim `R-SAFE-11` and `R-VERDICT-11`, as their files' tests do.

## Round 4

Judge round 2 at fa172ec2 asked for revision. The card was then revised by owner ruling PV-U88 to digest
`6fe844de88ef44e76a897388645b8a5a898613719d781b73bd367fd0dca7984b`, which narrows item 19. This round's
code commit is 6ebfccd8.

- **Every import route (item 19, PV-U88).** A dynamic `import()` or a `require` can build its specifier
  at run time. Before the config runs, a computed import of a built-in therefore looks like one of a
  working-tree module. So no mechanism refuses exactly the non-built-in imports before the config's code
  runs. Probed on Node 26.13.0:
  - the guard refuses the static route before the config's code runs;
  - it refuses `import()` and `require()` when the code reaches them;
  - it loads a computed import of a built-in;
  - it loads no working-tree file on any route.

  The owner narrowed the row: the static route refuses before the config's code runs, and every route
  refuses naming the import and loads no working-tree file. The table-driven host test `every reader of
  a pinned config refuses it where it reaches a module of the working tree …` runs 27 cases: every route
  (static import, `import()`, `require()`), by every specifier shape (parent-relative, absolute,
  `file:`), through every reader (`rigger plan`, which reads through `pinnedConfig`, the gate script and
  the sweep). The sibling writes its own file when it loads, and the config writes another when its code
  runs.
- **The pinned config is the repository's top-level one (item 9).** `pinnedText` reads `path` from the
  commit's top-level tree (`ls-tree --full-tree`). The sweep runs git in the override's directory, and
  without that flag it read `settings/rigger.config.mjs` for an override in `settings/`. The sweep's
  override test adds that case.
- **The sweep's pinned read inherits no alternate object store (items 11 and 12, the sweep).** Its pinned
  git calls drop `GIT_ALTERNATE_OBJECT_DIRECTORIES`. A new host test has the environment name another
  repository's store holding the pinned commit, and requires refusal before any forge read or removal,
  with the checkout's refs and objects unchanged.
- **Not in this commit: the same for `consumerConfig` and `rigger plan` (items 11 to 13).** Their pinned
  git runs through doctor's `asked`, whose environment is `gitEnvironment()`. Card #167 recorded leaving
  `GIT_ALTERNATE_OBJECT_DIRECTORIES` in that environment. A narrower change in `src/cli/doctor.mjs` would
  name `env` or `runCommand` on new lines. N's P table gates those lines, and its inventory lies outside
  the grants. Both routes are with the architect and the owner.
- **The live sweep repo (item 22).** The sweep's live-config test now requires every forge call to name
  `live/repo`, not only that none names `pinned/repo`.
- **`doctor`'s identity tests.** They assert that the line names `the live config`, or the full SHA and
  `rigger.pin.json`, and not the other. The words and punctuation around those are free. Receipt
  `r4-05-doctor-punctuation` adds a final full stop and survives, as it should.
- **This journal.** Round 3's searches named "acceptance item 68"; the item is 20.
- **CI `fast` at fa172ec2.** It failed on `test/loop.test.mjs` at file level, naming no test: 6969 tests,
  6956 pass, 1 fail. That is open card #1675's family. The run has no artifacts. `gh` refuses to print the
  job log to a terminal, so the log was saved to a file with `gh api --allow-escape-sequences` and its
  escapes stripped.

## Round 5: an inherited alternate object store (items 11 to 13)

The architect ruled option (a) on the alternate object store that judge round 2 found. The owner
approved reversing #167's choice and granted the test lines (PV-U89). The code commit is ed87fdae.

- **`gitEnvironment` removes `GIT_ALTERNATE_OBJECT_DIRECTORIES`.** It is added to `REDIRECTING` in
  `src/substrate/git-environment.mjs`, and the doc comment now gives `D38` rule 2 as the ground. #167's
  measurements stay as the record that the variable reaches no write and that `GIT_CEILING_DIRECTORIES`
  stays. An alternate a repository records itself, as `clone --shared` does, is in a file, so it keeps
  working.
- **`pinnedText`'s doc says each caller runs `git` under `gitEnvironment`.** `consumerConfig` reaches git
  through doctor's `asked`, and the sweep through its `call`. Both already used `gitEnvironment`, so
  neither changes.
- **The sweep's own strip goes.** Round 4 dropped the variable in the sweep's pinned read alone, with a
  `without` option on `call`. With the scrub removing it everywhere, that option was a second scrub, so
  `call` is back to its form before round 4.
- **Tests.** Three are new:
  - `consumerConfig refuses a pin naming a commit absent from the checkout, though an object store the
    inherited environment names holds it`. Its `ask` hands git `gitEnvironment()` of an inheritance
    naming the other store, as `asked` does;
  - host `rigger plan refuses a pin naming a commit absent from the checkout, though an object store the
    environment names holds it, …`;
  - the diagnostic in `test/git-environment.test.mjs`, `an alternate object store the environment names
    is removed whatever case it is spelled in, …`. It claims no requirement row. It asserts the variable
    is gone in three spellings and that a fixture's git can no longer read the victim's blob.

  Round 4's sweep test now passes through the scrub, not the sweep's strip.
- **Granted lines (PV-U89).**
  - `test/git-environment.test.mjs`: the three comments that said the scrub leaves this variable;
  - `test/step-run.test.mjs:129`: now "Five of the variables". Its list at `:130` is unchanged;
  - `test/process-proof-fixture.mjs:19`: the destructure drops the variable too.
- **The plan test's fixture.** Its first run found its own premise false. The other repository held the
  same config as the checkout, so `repositoryIn`'s fixed dates gave both the same commit. The other
  repository now holds a config the checkout never held.

## Round 6: the restricted round after judge round 3

The reviewer at 4d7f12b3 found items 11, 12, 19 and 22 unmet. The architect stopped before ruling. This
is the one restricted round PV-K19 allows, and it fixes those findings only. The code commit is e3a3082c.

- **Every resolution a pinned config reaches (items 11, 12 and 19, PV-U88).** The guard refused only an
  import whose parent was the pinned copy's own URL. `createRequire` names whatever base it is handed as
  the parent, so a require built from `new URL('./package.json', import.meta.url)` loaded the working
  tree's sibling under all three readers. It is this class's second finding, so the invariant is fixed,
  not the one base (PV-K16).
  - While `load()` runs, a resolution of a module not built in is refused unless it resolves to the
    copy itself. An import the copy makes is still refused before it resolves. Any other resolution is
    decided by its target, whoever asks.
  - A config that catches the refusal and goes on gets what PV-U88's item 12 forbids: a reader that
    proceeds. So once anything is refused, the load fails with the first refusal even where it
    settled. Doctor's `pinnedConfig` and the gate turn that into the `could not be read` problem they
    gave before. The sweep already caught it.
  - The reader table in `test/config-pin-rows.mjs` gains `REQUIRE_BASES`: its own URL, a neighbouring
    file's URL, `package.json`'s URL (the reviewer's row), its directory's parent, a path string and a
    `file:` URL string. It also gains an `import()` and a `require()` whose failure the config catches,
    exporting a valid config instead. All three readers run every route and every specifier shape,
    with the side-effect checks as before.
- **`doctor`'s identity tests (A247 and A259).** They check facts only:
  - the live test, that the line says `live config` and names no `rigger.pin.json` and no SHA;
  - the pinned test, the commit's full SHA, `rigger.pin.json`, and no `live config`.

  Each match ignores case, with no sentence boundary or punctuation. The reviewer's receipt, `earns no
  refusals: validated` changed to `earns no refusals. Validated`, now survives (r6-03). Removing the
  identity is still killed (r6-04).
- **R-CONFIG-7 (item 22).** The inherited-alternate refusal asserts that no config is returned, so it now
  claims R-CONFIG-7. The search below finds one more instance: the partial-clone refusal is an R-CONFIG-6
  refusal ("cannot be read") asserting no config. It now claims R-CONFIG-6 and R-CONFIG-7 beside
  R-CONFIG-8. The validator refusal is not an instance: its pin names a config Rigger can read, so it
  is not under R-CONFIG-6.
- **Trailing whitespace.** Two lines inside a quoted round-3 hook output held only spaces. They are now
  empty, and `git diff --check` passes on this file.
- **`test/doctor.test.mjs`'s report test before the commit.** It counted nine checks for eight: this
  laptop has a launchd job installed, so doctor's launchd check reported. It is the environment's, the
  coordinator is filing it apart from this card, and the commit hook at e3a3082c passed.

## Round 7 (PV-U94)

Both judges ruled "needs revision" at 66d9c190 in round 4. Owner ruling PV-U94 allowed one final fix
covering three findings and nothing else. The code commit is c99be993. The reviewer's third finding,
on wording in the reason assertions, is not among the three, so it is not taken up here.

- **The refused import is named however the load ends (items 11 and 19, the reviewer's finding 1).** A
  config that caught a refused `import()` and rethrew it as `new Error('settings unavailable', { cause })`
  rejected `load()`. The guard checked its record only when `load()` fulfilled, so the sweep printed
  "settings unavailable" and lost the import's name. The guard now answers with the first refusal
  whether `load()` fulfils or rejects. `ROUTES` gains an `import()` and a `require()` whose failure the
  config catches and rethrows with context. The reader table keeps its no-load and no-action checks for
  both.
- **`doctor` names the live config when the validator refuses it (item 15, the architect's finding 1).**
  The refusing line was `` `rigger.config.mjs`: <reasons> ``. It is now `` `rigger.config.mjs` is
  refused, validating the live config: <reasons> ``, with every reason kept. The identity tests check
  both outcomes of both identities, case-insensitively and by facts only:
  - A247 adds a live config the validator refuses: `live config`, no `rigger.pin.json` and no SHA, and
    each reason.
  - A260 adds a pinned config the validator refuses: the full SHA, `rigger.pin.json`, no `live config`,
    and each reason. That path already named the commit.
- **Claims (item 22, both judges).** `assertRefusedFirst` asserts the reason, no forge call and an
  unchanged store, which prove R-CONFIG-6, R-CONFIG-7 and R-CONFIG-8.
  - B489, the sweep's partial-clone refusal, now claims R-CONFIG-6, R-CONFIG-7 and R-CONFIG-8.
  - B378, the sweep's import refusal, now claims R-CONFIG-7 and R-CONFIG-8. An import refusal is not in
    R-CONFIG-6's table.
  - The search below, over the shared helper and the direct no-config and store assertions in both pin
    files, found these two before the change and none after.
- **The commit hook.** Since the fifth merge of `main`, it runs only the deterministic test files a
  change touches. CI `fast` is the full run.

## Round 8 (PV-U97)

Both judges ruled items 11 and 19 unmet at 8620bf18 in round 6, on one case. Owner ruling PV-U97
allowed one restricted fix for it and nothing else. The card was narrowed under PV-U94 first: items 11,
12 and 19 cover only imports made while the config module loads, and post-load getters and deferred
callbacks went to #1891, so neither is touched here. The test commit is 2c2e09c1 and the code commit is
a2759187.

- **The case.** Inside a top-level `try`, a config catches the refusal of `await import(sibling)` or of
  `createRequire(import.meta.url)(sibling)`, sets `error.message = 'settings unavailable'` and rethrows
  the same error. The guard kept the Error object it had thrown and threw it again once `load()`
  settled, so the config's edit was what the reader reported.
- **The fix, by the invariant.** The guard now keeps the first refused specifier, a string the config
  never holds, and builds a fresh refusal from it once `load()` settles. Each refusal the hook throws
  is a new Error too, so nothing a config does to an error it caught reaches the answer.
- **The routes.** `ROUTES` gains an `import()` and a `require()` whose failure the config edits in
  place and rethrows. The reader table runs them through every reader with all its checks: no sibling
  loaded, no config returned, no admission, no forge call from the sweep and nothing removed.
- **Red.** The red run through the suite slot was stopped unrun when the slot queue grew, and a push of
  the test commit alone was refused by the pre-push suite, which is red there by design. The red
  evidence is receipt r8-01: its mutant makes every refusal one saved Error, which is how the guard
  behaved before a2759187, and the new routes fail under it.
- **The seventh merge of `main`.** `main` moved `test/suite.sh`, so `ci.yml` pins the merged file's
  SHA-256, `e3d82804…effb8` (PV-U80). `test/verdict-surface.test.mjs` keeps `main`'s re-read exclusion
  beside this branch's `pin.mjs` hook import, under PV-U87.

## Runs

Every run below is on macOS 27.2.1, arm64, Node 26.13.0 and git 2.54.0, in the card's worktree, on
2026-12-20. Paths under the home directory read `<home>`, the per-user temporary root reads
`<tmp-root>`, process ids and process groups read `<pid>`, and loopback socket addresses read
`<socket>`.

### Red, then green

Each slice was run with `node --test test/config-pin.test.mjs` until the files were committed.

| Slice | Red at the step before its code, as read | Green after |
|---|---|---|
| `parsePin` | `parsePin` stubbed to answer `{}`: `actual: {}`, `expected: { commit: '0123…4567' }` | 1 pass |
| `consumerConfig` reads the pinned commit | `src/cli/doctor.mjs` stashed: `actual: 'owner/live'`, `expected: 'owner/pinned'` | 2 pass |
| `doctor`'s config line | `actual: '`rigger.config.mjs` earns no refusals'`, `expected: '… earns no refusals: validated the live config'`; and `actual: false`, `expected: true` for the pinned line | 11 pass |
| `defaultConfig` reads the pin | 3 fail: the pinned read and every refusal row answered `… names the repository owner/live, and the event names owner/pinned`; the import row answered the live config | 15 pass |

The refusal rows, the partial clone, the relative import and the validator row were written after
`pinnedText`, so they passed on first run. The receipts below are their evidence that they
discriminate. `init plans no config pin` and `consumerConfig acts on the checkout's own config
where it holds no pin` pass at the base by design: they guard behaviour the base already had
(`R-INIT-16`, `R-CONFIG-2`), and receipt `10-init-pin` shows the first one discriminates.

### Existing tests the change reached

`sh test/suite.sh --test-concurrency=3` over `test/config-pin.test.mjs`, `test/gate-check.test.mjs`,
`test/self-hosting-check.test.mjs`, `test/verdict.test.mjs`, `test/verdict-forge.test.mjs`,
`test/verdict-surface.test.mjs`, `test/doctor.test.mjs`, `test/plan.test.mjs`,
`test/setup-board.test.mjs`, `test/once.test.mjs` and `test/coordinator-sweep-decisions.test.mjs`:

```text
ℹ tests 548
ℹ pass 546
ℹ fail 2
exit 1
```

The two failures were `table C: the read of the default branch failing posts nothing and names the
read` and `table C: the read of the default branch's config at its head failing posts nothing and
names the read` (`test/verdict-forge.test.mjs:57`), each expecting `/the read of the default
branch's `rigger\.config\.mjs` failed/` and reading `the read of the default branch's
`rigger.pin.json` failed`. The pin read is now the first read of the default branch's config, so
`defaultConfig` keeps that label for it, and the forge's own message names the path it was reading.
After that change:

```text
$ sh test/suite.sh test/verdict-forge.test.mjs test/config-pin.test.mjs
ℹ tests 47
ℹ pass 47
ℹ fail 0
```

The first commit's hook then failed one test, `every repository a test builds is built in the one
fixture, and no other route reaches git blind` (`test/git-environment.test.mjs:591`), naming the
two partial clones the new tests made with `gitIn(origin, 'clone', …)`. `D33` rule 3 reaches that
test and the fixture it reads, so the partial clone moved into `test/git-repository.mjs` as
`partialCloneInto`, an added function. After that:

```text
$ sh test/suite.sh test/config-pin.test.mjs test/git-environment.test.mjs
ℹ tests 34
ℹ pass 34
ℹ fail 0
```

### The commit hook at 928933c6

The deterministic suite the pre-commit hook ran, as its summary printed it (PV-U81):

```text
ℹ tests 7153
ℹ suites 0
ℹ pass 7151
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 753895.785959
```

### Structural searches

The acceptance item on `src/` reading the config, searched at 928933c6:

```text
$ grep -rn "rigger\.config\.mjs\|\bCONFIG\b" src --include=*.mjs | grep -E "import|readFileSync|readFile|existsSync|join\(.*CONFIG" | grep -v "from './init.mjs'"
src/cli/init.mjs:193:  const starter = readFileSync(join(templates, CONFIG), 'utf8');
src/cli/doctor.mjs:444:  const path = join(target, CONFIG);
src/cli/doctor.mjs:445:  const file = join(real(target), CONFIG);
src/cli/doctor.mjs:483:      writeFileSync(join(directory, CONFIG), read.text);
```

The `doctor.mjs` hits are `consumerConfig` and its `pinnedConfig`. `init.mjs:193` reads
`templates/rigger.config.mjs`, the starter Rigger ships, and never a consumer's config.

The pin parser's importers, at 928933c6:

```text
$ grep -rn "config/pin.mjs" src scripts tools .github/scripts
src/cli/doctor.mjs:15:import { PIN, parsePin, pinnedText } from '../config/pin.mjs';
scripts/gate-check.mjs:21:import { PIN, parsePin } from '../src/config/pin.mjs';
tools/coordinator/sweep.mjs:38:import { PIN, parsePin, pinnedText } from '../../src/config/pin.mjs';
```

### The partial clone's warning

The fixture's partial clone prints `warning: filtering not recognized by server, ignoring`. Traced
with `GIT_TRACE=1` over a throwaway repository, the clone's own fetch runs `git -c
uploadpack.allowFilter=true upload-pack` and `pack-objects … --filter=blob:none`. The checkout that
follows fetches the blobs it needs through the default `git-upload-pack`, which ignores the filter,
warns and sends just those blobs. `git rev-list --objects --missing=print --all` in the clone then
lists the older blob as missing, and `remote.origin.promisor` is `true`. Each partial-clone test
asserts that premise before it reads.

### Host run, receipts and proof diffs

`tools/coordinator/suite-slot.sh 1586-engineer -- node <scratch>/1586-engineer-batch.mjs` ran these
in order at 928933c6. Receipt `04-own-directory`'s mutant replaced the pinned config's own
directory with the checkout itself. That overwrote the fixture and then deleted it, so its failure
shows a vanished repository, not the sibling being loaded. It proves nothing about that claim.
`04b-beside-checkout` replaces it with the semantic fault: importing the pinned text from a file
beside the checkout.

Each receipt below is quoted whole, as card 1727's journal quotes its receipts, except for the kinds
of field this paragraph and round 2's name. `readBack` is the whole source file the tool read back, which
`restoration`'s three equal hashes already stand for. Each run's standard output and error are given
by their size and `sha256`, not their text. The push hook refuses a journal entry over 500 000 bytes
(C4), and the outputs whole came to 1.5 MB.

`proof:diff` reports "no verdict at the base" for every new test, at both heads: at the base neither
file loads, because `src/config/pin.mjs` does not exist there.

### `00-host`

````text
$ npm "run" "test:host" "--" "test/config-pin-readers.test.mjs"

> @williacj/rigger@0.1.0 test:host
> sh test/suite.sh --host test/config-pin-readers.test.mjs

macos-27.2.1-arm64-node26
✔ rigger plan acts on the checkout's own config where it holds no pin (1347.344583ms)
✔ rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds (1298.319875ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were (441.242042ms)
✔ rigger init, with or without a starter named, leaves a repository holding no config holding no pin (567.709458ms)
✔ the gate script run as a process reads the config at the default branch's head where that commit holds no pin (3019.689708ms)
✔ the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another (2965.212417ms)
✔ the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission (16365.196208ms)
✔ the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit (2130.050958ms)
warning: filtering not recognized by server, ignoring
✔ the verdict verb rules under the topic rule of the config at the commit the default branch's pin names (1677.843875ms)
✔ the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset (563.288875ms)
✔ the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory (520.789666ms)
✔ the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin (361.889875ms)
✔ the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal (2800.133917ms)
✔ the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal (272.725584ms)
✔ the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing (351.482292ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 36036.588541
temporal dev server: started at <socket>, process group <pid>; ready, the default Namespace describes
temporal dev server: stopped at <socket>; no process left in group <pid>, and nothing listens there
temporal dev server: 0 test files read the run's <socket>: none

exit 0
````

### `01-pin-path`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "if (existsSync(pin)) return pinnedConfig(target, pin, options);" "--count" "1" "--replacement" "if (false) return pinnedConfig(target, pin, options);" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "consumerConfig acts on the config at the commit" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "b96ee757ae2e932c124b3a6fd7a6b544cc74fd9532dafa7e9bde78363f93ee47"
}
},
"anchor": {
"text": "if (existsSync(pin)) return pinnedConfig(target, pin, options);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"beforeRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"afterRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"status": ""
},
"readBack": {
"bytes": 56494,
"sha256": "1f95f6e6e43a7819114299cb8295605f5f4136bb347d0cff895f8d92b058e51e"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 9ea0aee5..d9cfbeb2 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -444,7 +444,7 @@ export async function consumerConfig(target, options = {}) {\n   const path = join(target, CONFIG);\n   const file = join(real(target), CONFIG);\n   const pin = join(real(target), PIN);\n-  if (existsSync(pin)) return pinnedConfig(target, pin, options);\n+  if (false) return pinnedConfig(target, pin, options);\n   if (!held.has(file)) {\n     let read;\n     try {\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7190,
"sha256": "d822d1131a6f6238ca13b78b1808ba272716f37d946b0785db596970ff30c630"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797746597
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "4dff4a2a501a58c9f5d84d49b42e1c4916a1e4e5db077aef9c55cad71590a958"
},
"command": {
"bytes": 303,
"sha256": "d63e03bdd0b91df47bb8936474aff63674a335277b8533263c1a3b4c20c1183f"
},
"count": 1,
"tests": {
"bytes": 716,
"sha256": "78cd4f61f4e99ea774c4d86c18ece7e4990ba723db6e4d9ddf721a43a404b21b"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/live'\n- 'owner/pinned'\n         ^\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 431,
"sha256": "4bcd74f5775df514fe5ba9fd17ea3986e57f7698d7a1033c682854025e058ca5"
},
"actual": "'owner/live'",
"expected": "'owner/pinned'"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "3f52a06584f1956cef1753e20c08777f9557f8d83e411d1c8c7b15d3d54e5293"
}
}
}

exit 0
````

### `02-no-lazy-fetch`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "git(['--no-lazy-fetch', ...args])" "--count" "1" "--replacement" "git([...args])" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "partial clone" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "56e3692a260bcf31fd45d4b17346e4d6d275166049210258f8485cc19657d572"
}
},
"anchor": {
"text": "git(['--no-lazy-fetch', ...args])",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"beforeRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"afterRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"status": ""
},
"readBack": {
"bytes": 2733,
"sha256": "d013642df14c44b644d38affb4a4a83146b616ac5d2ad30aaa676cadd0b10a29"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex 16e99526..a6285e42 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -36,7 +36,7 @@ export function parsePin(text) {\n  * clone fetches nothing from its promisor remote, and no read adds a ref or an object (`D38` rule 3).\n  */\n export async function pinnedText(commit, path, git) {\n-  const reading = (...args) => git(['--no-lazy-fetch', ...args]);\n+  const reading = (...args) => git([...args]);\n   const named = `\\`${PIN}\\` names the commit ${commit}`;\n   const kind = await reading('cat-file', '-t', commit);\n   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 35581,
"sha256": "f19e4ed18607fc8accd447805d81170c01e3b728004b5f93bc0fa2efeea5f7b6"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797746601
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "05de8f7d76ad9547d7a4ce6aca94340779866f5e1160568263fc9468c98b760e"
},
"command": {
"bytes": 269,
"sha256": "5c05050267bb70ac9469e765554092cbaf9ec37847950ccfeb137e396fded0dd"
},
"count": 1,
"tests": {
"bytes": 738,
"sha256": "f4317d0adedac74b99984b3b65b6838ea8cbe732196e1b677f99add811271a25"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 3322,
"sha256": "0b9c5a55483aee015a2e0c7c6b9ee815511ae7a3423da301d61d1ab14b0417da"
},
"actual": "{\n  repo: 'owner/pinned',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'pinned-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "4e70c9ef6958df4344c96d22a2e760d835aaba3d4f7fd2941f582e03e41a3a01"
}
}
}

exit 0
````

### `03-commit-type`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "if (kind.stdout.trim() !== 'commit') return" "--count" "1" "--replacement" "if (false) return" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "consumerConfig refuses each pin a row" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "89f04ff93a8c5391741fe6daf7904be9016e672e9604242aa683f2bb0aa99a4a"
}
},
"anchor": {
"text": "if (kind.stdout.trim() !== 'commit') return",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"beforeRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"afterRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"status": ""
},
"readBack": {
"bytes": 2726,
"sha256": "1f1759c046d01607b23348bc4ffe2b9e90f94c3ac3441785d2b62de07331d828"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex 16e99526..f7f59175 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -40,7 +40,7 @@ export async function pinnedText(commit, path, git) {\n   const named = `\\`${PIN}\\` names the commit ${commit}`;\n   const kind = await reading('cat-file', '-t', commit);\n   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n-  if (kind.stdout.trim() !== 'commit') return { problem: `${named}, which is a ${kind.stdout.trim()} and not a commit` };\n+  if (false) return { problem: `${named}, which is a ${kind.stdout.trim()} and not a commit` };\n   const listed = await reading('ls-tree', '-z', commit, '--', path);\n   if (listed.why !== undefined) return { problem: `${named}, whose tree cannot be read here: ${listed.why}` };\n   if (listed.stdout === '') return { problem: `${named}, which holds no \\`${path}\\`` };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 35004,
"sha256": "7c1b9622776b006c922c0991ed19a91df3d3934cacab7837010b67c0b3d0e7fb"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797746607
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "dcc0ce6efc4c7a292e5b541c3e487214b9549ca4f5f25373e5bc89e5709dec39"
},
"command": {
"bytes": 293,
"sha256": "1a5aca91532d016253592e2c4ed0336ee28b5748296fe42710b278fe55fff1d8"
},
"count": 1,
"tests": {
"bytes": 710,
"sha256": "e051e8b21e1fd93b531ec162a0b51aa6846777c7ed7a7337c07636e9fec0d128"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
"error": {
"name": "AssertionError",
"message": "a tree\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 3291,
"sha256": "a7044d9f7f25a72ca03ffd19a3b7ce59ea89ddbdd9f7dab22854ce1e213fc8bf"
},
"actual": "{\n  repo: 'owner/pinned',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'pinned-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "c6f4dadeb378a4a24e744ef68ae3b8a45961e0c51b511ad7770d5cd761f6001e"
}
}
}

exit 0
````

### `04b-beside-checkout`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "held.set(kept, await consumerConfig(directory));" "--count" "1" "--replacement" "writeFileSync(join(target, 'pinned-beside.mjs'), read.text); held.set(kept, copied((await import(pathToFileURL(join(target, 'pinned-beside.mjs')))).default));" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "importing a module beside it" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "285752a7975af6ab188dddcd2c850e936c3b7354f72834d6244ac0f5d47d1071"
}
},
"anchor": {
"text": "held.set(kept, await consumerConfig(directory));",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"beforeRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"afterRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"status": ""
},
"readBack": {
"bytes": 56614,
"sha256": "6c634341f283195e5e7d25c63692619e0bdb1bb6e75eced598dd8cc000f79cba"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 9ea0aee5..3b8e6217 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -481,7 +481,7 @@ async function pinnedConfig(target, pin, options) {\n     const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));\n     try {\n       writeFileSync(join(directory, CONFIG), read.text);\n-      held.set(kept, await consumerConfig(directory));\n+      writeFileSync(join(target, 'pinned-beside.mjs'), read.text); held.set(kept, copied((await import(pathToFileURL(join(target, 'pinned-beside.mjs')))).default));\n     } finally {\n       rmSync(directory, { recursive: true, force: true });\n     }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 37745,
"sha256": "6e237f2dd659c48cf694a1d1e329d2943b5a6f4826b3646fb81856b0d30571e9"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797750544
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "9511579252b693b86173a220460f9151ede3fc487f568ca9e51251666d5d3382"
},
"command": {
"bytes": 284,
"sha256": "1dce181b52ae9e19666b21944592c12b9565c93819b6314ff3e3c773f26d5fb3"
},
"count": 2,
"tests": {
"bytes": 1323,
"sha256": "fdbc584f8eac2a6d2c78ae0cca01efffdfac203e1a250277ac64d2e837e699ba"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 3322,
"sha256": "895b06ec9436589519ea409939246ff449e92697635b76d88b83419735baaea6"
},
"actual": "{\n  repo: 'acme/widgets',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'rigger-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "038263141f146803f4e239f76c6903f20f58468bd4451b77fbf5c1d7cd6e8306"
}
}
}

exit 0
````

### `05-validator`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "if (refusals.length > 0) return { problem: `\\`${CONFIG}\\` at" "--count" "1" "--replacement" "if (false) return { problem: `\\`${CONFIG}\\` at" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "the validator refuses" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "2c85cb1965e72c11303b48b66b303f66ee81687c9311e3bd48dc8193d4107d0a"
}
},
"anchor": {
"text": "if (refusals.length > 0) return { problem: `\\`${CONFIG}\\` at",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"beforeRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"afterRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"status": ""
},
"readBack": {
"bytes": 56490,
"sha256": "c42f0d59bc0ecafea5c4d6708060a01315dff1d451803b2c5fb3094a92d5431c"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 9ea0aee5..9765a339 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -489,7 +489,7 @@ async function pinnedConfig(target, pin, options) {\n   const { config, problem } = held.get(kept);\n   if (problem) return { problem: `\\`${CONFIG}\\` at ${commit}, which \\`${PIN}\\` names: ${problem}` };\n   const refusals = validate(config);\n-  if (refusals.length > 0) return { problem: `\\`${CONFIG}\\` at ${commit}, which \\`${PIN}\\` names, is refused: ${refusals.join('; ')}` };\n+  if (false) return { problem: `\\`${CONFIG}\\` at ${commit}, which \\`${PIN}\\` names, is refused: ${refusals.join('; ')}` };\n   return { ...copied(config), commit };\n }\n \n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 28794,
"sha256": "a87ee9bdfd4f1c1a52ceaa536533c920e5beba5cc9922a6aa36b17132359b0a6"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797746618
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "1557549631f5cb5658335c69ec244cc466a55a0820f3b91a1afe0f59f588c091"
},
"command": {
"bytes": 277,
"sha256": "b5aa7105de5152892fad3b32d470dead3f72d4b049c693e94e71691762eb36ce"
},
"count": 1,
"tests": {
"bytes": 687,
"sha256": "23ccb1890df89d9a14cad91a40a3ecf8cf9e9b201f1026b825f2834890d1aa94"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 2693,
"sha256": "a908d937494962708a8e4f34f50c448f47fd6b882112cabf7ceb746cd810b02f"
},
"actual": "{\n  repo: 'acme/widgets',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'rigger-{number}' },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "495f2aed1d6232761b42cfd3f89232fdb0561a8b7e694ec19717db2ef6dd32d3"
}
}
}

exit 0
````

### `06-doctor-line`

Superseded by `r6-04-doctor-identity`, because the doctor tests it ran were rewritten in rounds 4 and 6, and removed in round 6 so that the entry stays under the push
hook's 500 000 bytes. Its status was `killed`.

### `07-gate-pin`

Superseded by `r2-08-gate-pin-shared-double`, the same command run in round 2, and removed in round 9 so that
the entry stays under the push hook's 500 000 bytes. Its status was `killed`.

### `08-gate-lists-commit`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "return { config: loaded.config, at, commit: branch.head };" "--count" "1" "--replacement" "return { config: loaded.config, at, commit: source };" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "the gate script reads the config at the commit the default branch" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "b82517b617a6e5a7b54337fe2b7717d51f41f6431e293e96b169b46eb86485c5"
}
},
"anchor": {
"text": "return { config: loaded.config, at, commit: branch.head };",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"beforeRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"afterRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"status": ""
},
"readBack": {
"bytes": 13122,
"sha256": "773f1b7e7e34b0833b477f9027400fb01b15c10c5af42f4e333c5644fd6d3c16"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex f46edde4..5a64aadf 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -85,7 +85,7 @@ export async function defaultConfig(reads, repository) {\n   if (typeof named !== 'string' || named.toLowerCase() !== repository.toLowerCase()) {\n     return { problem: `\\`${CONFIG}\\` on the default branch, ${at}, names the repository ${named}, and the event names ${repository}` };\n   }\n-  return { config: loaded.config, at, commit: branch.head };\n+  return { config: loaded.config, at, commit: source };\n }\n \n /** The event's number from `NUMBER`, or a throw naming it. */\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8423,
"sha256": "afc9fc0193334bd9c554fa628254b7396df32cd0a4c056c4781527f5e90b85e8"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797746636
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "4c9f41d250099e386caf34fa56528da1d44a631ee4ba37f3878ebfee1d039715"
},
"command": {
"bytes": 321,
"sha256": "899955858346c1a08822aabdfb02c8d4d283aec558ed8b481dc77b7e1fd59658"
},
"count": 1,
"tests": {
"bytes": 844,
"sha256": "d365d05fa5c3044b5d7c6fb1e82c65add38745bf20a76313dc79c757e0200c97"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
"error": {
"name": "AssertionError",
"message": "the self-hosting check's lists are read at the default branch's commit, not the pinned one\n+ actual - expected\n\n+ '0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'\n- 'c302125aaf7145fec2392ca5e40f3a28d442a193'\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 532,
"sha256": "817a99e233cf86bd138c53f6a411b622d6d7e6f1522d6478f78075201e0e9be1"
},
"actual": "'0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'",
"expected": "'c302125aaf7145fec2392ca5e40f3a28d442a193'"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "3f28bfdc56b2211f726ea11ef283cdf846ba730aa902a65842e16069631d13d9"
}
}
}

exit 0
````

### `09-absent-config`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "if (listed.stdout === '') return" "--count" "1" "--replacement" "if (false) return" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "consumerConfig refuses each pin a row" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "93a53aeb02e6f9bc31c44410dd56b637049648d5147dc89787453905d9c5966b"
}
},
"anchor": {
"text": "if (listed.stdout === '') return",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"beforeRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"afterRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"status": ""
},
"readBack": {
"bytes": 2737,
"sha256": "02fbf156535db08b4fe2045b949b04346d4abdf91e6407d356c36bbfec608abe"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex 16e99526..58aaeb81 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -43,7 +43,7 @@ export async function pinnedText(commit, path, git) {\n   if (kind.stdout.trim() !== 'commit') return { problem: `${named}, which is a ${kind.stdout.trim()} and not a commit` };\n   const listed = await reading('ls-tree', '-z', commit, '--', path);\n   if (listed.why !== undefined) return { problem: `${named}, whose tree cannot be read here: ${listed.why}` };\n-  if (listed.stdout === '') return { problem: `${named}, which holds no \\`${path}\\`` };\n+  if (false) return { problem: `${named}, which holds no \\`${path}\\`` };\n   const object = listed.stdout.split('\\t')[0].split(' ')[2];\n   const blob = await reading('cat-file', 'blob', object);\n   if (blob.why !== undefined) return { problem: `${named}, whose \\`${path}\\` cannot be read here: ${blob.why}` };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7357,
"sha256": "8dd9965400406dbd45dd9485579e06e95c5f894045158ec3d5f12ac2ab0e4087"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797746642
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "359eccf4dfe0e72d25094f0b97ef5cd24765e125fa4d2d2303d248cf93a0648c"
},
"command": {
"bytes": 293,
"sha256": "1a5aca91532d016253592e2c4ed0336ee28b5748296fe42710b278fe55fff1d8"
},
"count": 1,
"tests": {
"bytes": 710,
"sha256": "44a216186446d07290968de207ffa548dea812478dcd69a5aafe42c09aad872a"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
"error": {
"name": "AssertionError",
"message": "a commit holding no config",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 356,
"sha256": "cfbf1157cae5f0a02d1601d9ae814532aa9c5bd1e8efabdce8ec36270108a6c7"
},
"actual": "'`rigger.pin.json` names the commit 653b4f7ca3c5d8ae3e18c83cda852b310ef10a94, whose `rigger.config.mjs` cannot be read here: `git -C <tmp-root>/T/rigger-proof-4FtjKf/run-EdAXRE/rigger-suite.Qost0s/rigger-pin-JeAtXs --no-lazy-fetch cat-file blob ` exited 128: fatal: Not a valid object name undefined'",
"expected": "/names the commit 653b4f7ca3c5d8ae3e18c83cda852b310ef10a94, which holds no `rigger\\.config\\.mjs`/"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "fd8a3fd4ba33b8ac7f158800b393d4a5abd1bc40d430b701d522b4c3839d46be"
}
}
}

exit 0
````

### `10-init-pin`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/init.mjs" "--anchor" "    { path: CONFIG, content: fill(starter, { repo, project }) }," "--count" "1" "--replacement" "    { path: CONFIG, content: fill(starter, { repo, project }) },\n    { path: 'rigger.pin.json', content: '{}\\n' }," "--test" "test/config-pin.test.mjs" "--test-name-pattern" "init plans no config pin" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "38063c954fd83f63a1d3209d2863c12647094aa0965ff6e8502c69d6525154f5"
}
},
"anchor": {
"text": "    { path: CONFIG, content: fill(starter, { repo, project }) },",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "96f0b79b5cf4edba0178217db8b815b6e82f237aedd9823b79ae9ca9c1ce6e41",
"beforeRunHash": "96f0b79b5cf4edba0178217db8b815b6e82f237aedd9823b79ae9ca9c1ce6e41",
"afterRunHash": "96f0b79b5cf4edba0178217db8b815b6e82f237aedd9823b79ae9ca9c1ce6e41",
"status": ""
},
"readBack": {
"bytes": 20254,
"sha256": "84721f1a2cf447fbead1c8493ad33eaeaa21e81d0ee6dbab812a1c65f3968af6"
},
"diff": "diff --git a/src/cli/init.mjs b/src/cli/init.mjs\nindex 28fd157e..4dd0027b 100644\n--- a/src/cli/init.mjs\n+++ b/src/cli/init.mjs\n@@ -193,6 +193,7 @@ export function plan({ templates = TEMPLATES, repo, project, commit } = {}) {\n   const starter = readFileSync(join(templates, CONFIG), 'utf8');\n   return [\n     { path: CONFIG, content: fill(starter, { repo, project }) },\n+    { path: 'rigger.pin.json', content: '{}\\n' },\n     ...readdirSync(templates, { withFileTypes: true })\n       .filter((entry) => entry.isDirectory() && !HOST_TEMPLATES.has(entry.name) && (entry.name !== FORGE_TEMPLATES || commit !== undefined))\n       .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 6183,
"sha256": "c1348275eb07776d9f0326cd47de4d8b1e3264851517ea65bcbbf062a10a58c4"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797746649
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "790b41fb3f5ffa9340b694489f289acc329f04f39566305cb45d9d35da84f819"
},
"command": {
"bytes": 280,
"sha256": "4b84d41e9500a2df8fcf896a33fb5e6a3a0c52232eecbaddd7b36a59f2852a44"
},
"count": 1,
"tests": {
"bytes": 623,
"sha256": "52195d0a53760f002fc04fa78f48b5116606aff96e8b52797a481cacd693b263"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "init plans no config pin, whatever the values a run learns",
"error": {
"name": "AssertionError",
"message": "{}",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 381,
"sha256": "f768d201d198fd45ecba1c26683cab60cffd88f6020e48f1aee6b2f7be7bfb7e"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "74629a3d8ae1c7878bd0ea1e92beb5aa7266770698a2df61ec2a801d26280298"
}
}
}

exit 0
````

### `11-plan-emitter`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/plan.mjs" "--anchor" "consumerConfig(named, { ask, emitter: sink.emitter({ layer: 'L0' }) })" "--count" "1" "--replacement" "consumerConfig(named)" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "rigger plan acts on the config at the commit" "--timeout" "600"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "3d3d50f953e61745ef2b3ab88cc77d972d0f8f06114863a9056618e6851c06eb"
}
},
"anchor": {
"text": "consumerConfig(named, { ask, emitter: sink.emitter({ layer: 'L0' }) })",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "a9a6b9c5d6f3404eb8f0facc80db0945d82e12b5f4a4f7b1b857dbf29cd6d8f3",
"beforeRunHash": "a9a6b9c5d6f3404eb8f0facc80db0945d82e12b5f4a4f7b1b857dbf29cd6d8f3",
"afterRunHash": "a9a6b9c5d6f3404eb8f0facc80db0945d82e12b5f4a4f7b1b857dbf29cd6d8f3",
"status": ""
},
"readBack": {
"bytes": 6721,
"sha256": "e9eb85e0a0bcae666f08e09253b161bbac26919637de380e7749aef7e5148a00"
},
"diff": "diff --git a/src/cli/plan.mjs b/src/cli/plan.mjs\nindex 2c408a43..7cef7776 100644\n--- a/src/cli/plan.mjs\n+++ b/src/cli/plan.mjs\n@@ -64,7 +64,7 @@ async function planning(opened, { target = process.cwd(), packageRoot = PACKAGE,\n   if (admission.state === 'closed') admissionLines = admission.closers.map((closer) => `rigger plan: ${closerLine(closer)}`);\n   if (admission.state === 'unreadable') admissionLines = [`rigger plan: ${unreadableAdmission(admission.unreadable)}`];\n   const failed = (said) => ({ text: [said, ...admissionLines].join('\\n'), code: 1 });\n-  const { config, problem } = await consumerConfig(named, { ask, emitter: sink.emitter({ layer: 'L0' }) });\n+  const { config, problem } = await consumerConfig(named);\n   if (problem) return failed(`rigger plan: ${problem}`);\n   const refusals = validate(config);\n   if (refusals.length > 0) return failed(`rigger plan: \\`${CONFIG}\\`: ${refusals.join('; ')}`);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 10010,
"sha256": "9c029c705fb0d562a6adf9405bb0e7b049d4d509e7cff854f63ebd5f49655703"
},
"stderr": {
"bytes": 285,
"sha256": "a70cb9b97f9d8ca336d68c37bc2499e81d18ad2d7eed56ec6971e525e1555c88"
},
"process": {
"group": <pid>,
"started": 1797746657
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "5c214fe797f7cbfd53fae48ae77b59273833627f3dd85153304a9bb4147d582a"
},
"command": {
"bytes": 317,
"sha256": "1b0392961dc36c4c98b8aa767b60d22cb136fec49d9e53ccb20d5b07932bc059"
},
"count": 1,
"tests": {
"bytes": 743,
"sha256": "30af8cd260805bdfc39840f41de1996c5d369ecfb7b0ae12ac6b6158c827d3ef"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
"error": {
"name": "AssertionError",
"message": "rigger plan: `rigger.pin.json` names the commit 256ca8dbbd0fa422109a0ed7a5fe206b87e15704, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-6biggo/run-i7FkKd/rigger-suite.AvzFXQ/rigger-pin-plan-01yuJe --no-lazy-fetch cat-file -t 256ca8dbbd0fa422109a0ed7a5fe206b87e15704` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 814,
"sha256": "1f48c3fb4b5cd8f45d15ac4e255d95a0c8025d5f110d7e7e44880053fb4f5da5"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "34de4a60379f33aff8ca432b752308f580e7ac24f003394bd0b7b80c294d2ee5"
}
}
}

exit 0
````

### `12-gate-process`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "pin = await reads.readFileAt(branch.head, PIN);" "--count" "1" "--replacement" "pin = null;" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "gate script run as a process|self-hosting check|verdict verb" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 5,
"rest": {
"bytes": 683,
"sha256": "902c0f434af555caf9a7a2b0e3a4467ffdd345ddb835381febb2cc21a8283ad1"
}
},
"anchor": {
"text": "pin = await reads.readFileAt(branch.head, PIN);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"beforeRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"afterRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"status": ""
},
"readBack": {
"bytes": 13091,
"sha256": "3d6295d8d5557e126333cb92226735fd1188f64d33f3f2aea1942bc5c1922914"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex f46edde4..8a84a595 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -48,7 +48,7 @@ export async function defaultConfig(reads, repository) {\n   let pin;\n   try {\n     branch = await reads.readDefaultBranch();\n-    pin = await reads.readFileAt(branch.head, PIN);\n+    pin = null;\n   } catch (error) {\n     return { problem: failedRead(`the default branch's \\`${CONFIG}\\``, error) };\n   }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 39280,
"sha256": "f997a6e11aee3789655182e584b01a306f7442df7e020fdc521f392f5bc0e3bc"
},
"stderr": {
"bytes": 287,
"sha256": "1748ae3b9e8cb27687c109212cd5e73a0e1ff3e72d12706d721b15a784111f23"
},
"process": {
"group": <pid>,
"started": 1797746697
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "2c8eae3861fe82cfcfa108c6a48d06866893874eaff174fa961de5b12644ec97"
},
"command": {
"bytes": 333,
"sha256": "3de0fed3e3c3c21594ad79151a80212efd067cb854cfc9a00f661d7a8c0e3a2c"
},
"count": 5,
"tests": {
"bytes": 3840,
"sha256": "2f26012bb2a45a362bf999be0286f340445a111133604513831575e225c5ffca"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'card=12'\n- 'card=7'\n        ^\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 477,
"sha256": "519c78966b5de1060035618fe275f1ce0914646ab8ba7df6c90df2c8f9f8e362"
},
"actual": "'card=12'",
"expected": "'card=7'"
},
"kind": "assertion"
},
{
"name": "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
"error": {
"name": "AssertionError",
"message": "a pin that is not JSON",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 407,
"sha256": "1d40e3f2803f5c4b796e0318dcb33f1749ed1226f7326a6faee6ccb87b24ab88"
},
"actual": "'# rigger/gate on pull request #12\\n' +\n  '\\n' +\n  'head: cccccccccccccccccccccccccccccccccccccccc\\n' +\n  'base: main\\n' +\n  'config: `rigger.config.mjs` on the default branch, main at 58a1c2a5cce3aad3a039c2d75e86fda2f4328f2f\\n' +\n  \"refused: pull request #12 matches no card: the topic rule `live-{number}` names no card's branch pinned-7\\n\" +\n  '{\"ts\":\"2026-12-20T06:05:04.141Z\",\"run\":\"67654e68-1843-4e11-a50c-ea32cd0bbdbd\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.374917,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-20T06:05:04.337Z\",\"run\":\"67654e68-1843-4e11-a50c-ea32cd0bbdbd\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":195.42370800000003,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-20T06:05:04.559Z\",\"run\":\"67654e68-1843-4e11-a50c-ea32cd0bbdbd\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":222.00025,\"outcome\":\"ok\"}\\n'",
"expected": "/not one JSON object whose only key is `config`/"
},
"kind": "assertion"
},
{
"name": "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
"error": {
"name": "AssertionError",
"message": "# self-hosting on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nconfig: the default branch, main at fe6bb61340f9a5378316272d3be02398a05ba2c2\nself-hosting paths: .live-only/\nauthored documents: README.md\ntouches: nothing listed\npassed\n{\"ts\":\"2026-12-20T06:05:05.524Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":190.889375,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.731Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":206.1625,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.949Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":218.26200000000006,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.173Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":221.41054100000008,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.359Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":185.75900000000001,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.548Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.77216700000008,\"outcome\":\"ok\"}\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1717,
"sha256": "fb73b914cf324c6d4eac3ef7386bd998a1173534c9062e59c465a2f0d9006c27"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
},
{
"name": "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
"error": {
"name": "AssertionError",
"message": "The input did not match the regular expression /under the default branch's topic rule `pinned-\\{number\\}`/. Input:\n\n\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 602,
"sha256": "c298c6444e1e158bdda34eb79c3ad52e29452681d7145eb7274ac8781ab49735"
},
"actual": "\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"",
"expected": "/under the default branch's topic rule `pinned-\\{number\\}`/"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 5,
"rest": {
"bytes": 683,
"sha256": "c55c7a14e92f8b0483b69ee86b2181cc81dff6040dbaef698dd8c680f8bfdde7"
}
}
}

exit 0
````

### `13-sweep-pin`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "const { url, copy } = await configUrl(resolve(configPath));" "--count" "1" "--replacement" "const { url, copy } = { url: pathToFileURL(resolve(configPath)).href };" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 6,
"rest": {
"bytes": 683,
"sha256": "0f65850c4eeef6fd7d2c8b3acb0896006a0e62f7bd6139290be2019207ff6344"
}
},
"anchor": {
"text": "const { url, copy } = await configUrl(resolve(configPath));",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "44a9b0f0338f532dba51ea6a1bdd38cd9fd1e9c9e0a9921699481ae85a180cee",
"beforeRunHash": "44a9b0f0338f532dba51ea6a1bdd38cd9fd1e9c9e0a9921699481ae85a180cee",
"afterRunHash": "44a9b0f0338f532dba51ea6a1bdd38cd9fd1e9c9e0a9921699481ae85a180cee",
"status": ""
},
"readBack": {
"bytes": 17705,
"sha256": "32cfd907f9a8a99cf8f32688a1fe3c66dc6b00037ddc7862c331b6bd1001499b"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex 137a4820..6b4af719 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -295,7 +295,7 @@ async function main() {\n   try { root = realpathSync.native(given); } catch (error) { fail(`cannot read the root ${given}: ${error.message}`); }\n   const configPath = process.env.RIGGER_CONFIG || join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'rigger.config.mjs');\n   let config;\n-  const { url, copy } = await configUrl(resolve(configPath));\n+  const { url, copy } = { url: pathToFileURL(resolve(configPath)).href };\n   let unread;\n   try { config = (await import(url)).default; } catch (error) { unread = error; }\n   if (copy !== undefined) rmSync(copy, { recursive: true, force: true });\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 35211,
"sha256": "ebfeb9a7473263d3b15b8145902fcadd46efed2257de7a868053a37bd02e7e2d"
},
"stderr": {
"bytes": 287,
"sha256": "aba6e572befdc0e2fd226c7c32d9be26006643f19ebaf7335cd5be0fb672f3b9"
},
"process": {
"group": <pid>,
"started": 1797746748
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "7cfb8c23e34642b4ec5f0a7fe1217d081f6263732fd440cc6a6b08a1472cb358"
},
"command": {
"bytes": 282,
"sha256": "d168942d6676e876d7a973200d99e9c9c8015076aca4e66f83edc6310fb119f9"
},
"count": 6,
"tests": {
"bytes": 4502,
"sha256": "5b48592a35fb4cb653ae2140637ea79efccacc8e72273504e5e1f718490ad9ed"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-vidcNG/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 657,
"sha256": "32d98266243acc7251bafde24e6d309f30c8afe0b6c8c58c9276cea1d2c5c980"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-jz5BJc/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 655,
"sha256": "63ac29d1cca148358cc899c4747293bcb2099c30b521eadc2ddcb209d39db1fe"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
"error": {
"name": "AssertionError",
"message": "a pin that is not JSON",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 407,
"sha256": "60c586d0e25cdb30c6ff9675606f4a21d9eab530fe573565f213289dd9ead989"
},
"actual": "'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-X6fWnj/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'",
"expected": "/not one JSON object whose only key is `config`/"
},
"kind": "assertion"
},
{
"name": "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
"error": {
"name": "AssertionError",
"message": "Expected \"actual\" to be strictly unequal to: 0",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 431,
"sha256": "7da8fe5ba32759ae0fe460653b66fe787899854844d45b9178fdc2402ac63a20"
},
"actual": "0",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"error": {
"name": "AssertionError",
"message": "The input did not match the regular expression /names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/. Input:\n\n'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 809,
"sha256": "c3332491b304bce9bd5f042eec83a1fc54b6a6e169e750062ecce40f997de881"
},
"actual": "'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'",
"expected": "/names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 6,
"rest": {
"bytes": 683,
"sha256": "7a4bc7e541805d44196333c940e4660b8b03233219c62d3ae1f4d894fccc1971"
}
}
}

exit 0
````

### `14-sweep-no-lazy-fetch`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "git(['--no-lazy-fetch', ...args])" "--count" "1" "--replacement" "git([...args])" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep refuses a pin naming a commit of a partial clone" "--timeout" "600"
{
"tool": "mutation:receipt",
"head": "928933c665e4926b9f0c234d944f637170f7e24b",
"base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "c7ba584bf08b0f7cde857c6bbe2923f3371c9a4d2ecc07cac96b2f69b8bb8b2d"
}
},
"anchor": {
"text": "git(['--no-lazy-fetch', ...args])",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"beforeRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"afterRunHash": "b56f83b6d3ba5ed264e9d8782224ea25f7e5e5594620fd24f6c8fd185c95d346",
"status": ""
},
"readBack": {
"bytes": 2733,
"sha256": "d013642df14c44b644d38affb4a4a83146b616ac5d2ad30aaa676cadd0b10a29"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex 16e99526..a6285e42 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -36,7 +36,7 @@ export function parsePin(text) {\n  * clone fetches nothing from its promisor remote, and no read adds a ref or an object (`D38` rule 3).\n  */\n export async function pinnedText(commit, path, git) {\n-  const reading = (...args) => git(['--no-lazy-fetch', ...args]);\n+  const reading = (...args) => git([...args]);\n   const named = `\\`${PIN}\\` names the commit ${commit}`;\n   const kind = await reading('cat-file', '-t', commit);\n   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7264,
"sha256": "c75bbc044396f7c2396f10c9f31919eacf64043d48d3152f4cbc18583bf5ad64"
},
"stderr": {
"bytes": 287,
"sha256": "846e6df716141e761fcfaa996fc2ad93c4cbe7a2148bfe2bf7c8df8f0f69b949"
},
"process": {
"group": <pid>,
"started": 1797746766
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "3281b154c548670897a10c1a1c25ebe57ffbc61a816fac1036debcfc53bd780a"
},
"command": {
"bytes": 331,
"sha256": "9302c4604ef2b2f7d25fc273233a0387a412b8618719d641f53984e8b56a2ab2"
},
"count": 1,
"tests": {
"bytes": 759,
"sha256": "5d53ed352ed9157404225bac8140c846fdd6feaaa24655c2c3bbea49b16ffe6d"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"error": {
"name": "AssertionError",
"message": "Expected \"actual\" to be strictly unequal to: 0",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 433,
"sha256": "a9580bc7271a25168ffbe2e14f0138e873b58ae93b52256319ee9dc6a5fc1718"
},
"actual": "0",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "452c6b760d7b7fae26633a4efd76f7a13a56c95694ae512defa69d9966e8a5c8"
}
}
}

exit 0
````

### At the merge with main, 9668b635

`main` moved `test/suite.sh` and its `ci.yml` pin under #1308, and `src/substrate/process.mjs`
and `host.mjs` with it. The merge resolved the pin to the digest of the merged `test/suite.sh`,
`efde269d…831e`, which holds both lines. Its pre-merge hook summary:

```text
ℹ tests 7182
ℹ suites 0
ℹ pass 7180
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 544698.632709
```

The host file again, at 9668b635, through `tools/coordinator/suite-slot.sh 1586-engineer`:

````text

> @williacj/rigger@0.1.0 test:host
> sh test/suite.sh --host test/config-pin-readers.test.mjs

macos-27.2.1-arm64-node26
temporal dev server: started at <socket>, process group <pid>; ready, the default Namespace describes
✔ rigger plan acts on the checkout's own config where it holds no pin (1340.711375ms)
✔ rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds (1385.836459ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were (469.894ms)
✔ rigger init, with or without a starter named, leaves a repository holding no config holding no pin (645.731625ms)
✔ the gate script run as a process reads the config at the default branch's head where that commit holds no pin (3100.698125ms)
✔ the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another (3170.484541ms)
✔ the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission (16978.449041ms)
✔ the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit (2208.948083ms)
warning: filtering not recognized by server, ignoring
✔ the verdict verb rules under the topic rule of the config at the commit the default branch's pin names (1829.508292ms)
✔ the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset (571.118042ms)
✔ the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory (610.815292ms)
✔ the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin (412.665417ms)
✔ the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal (2921.256292ms)
✔ the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal (298.90825ms)
✔ the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing (409.047875ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 37762.831917
temporal dev server: stopped at <socket>; no process left in group <pid>, and nothing listens there
temporal dev server: 0 test files read the run's <socket>: none
exit 0
````

### Round 2: red, then green

`npm test -- test/config-pin.test.mjs` with the round-2 tests and the round-1 code. The four
failures were the two replacement tests, each reading `owner/live` or `owner/second` where
`owner/pinned` was expected, and the stricter import tests set aside above:

```text
✖ consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place
✖ consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement
ℹ tests 16
ℹ pass 12
ℹ fail 4
```

With `--no-replace-objects`, the same file passed 16 of 16. The deterministic files the change
reaches (`test/config-pin.test.mjs`, `config-read-once`, `coordinator-sweep-decisions`, `doctor`,
`gate-check`, `gate-closure`, `git-environment`, `layer-boundaries`, `network-boundary`,
`self-hosting-check`, `verdict-forge`, `verdict-surface` and `verdict`):

```text
ℹ tests 523
ℹ pass 523
ℹ fail 0
```

### Round 2: the commit hook at a5d09990

```text
ℹ tests 7195
ℹ suites 0
ℹ pass 7193
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 649253.183
```

### Round 2: the host files at a5d09990

`npm run test:host -- test/config-pin-readers.test.mjs test/coordinator-sweep.test.mjs`, through
the suite slot. `coordinator-sweep` is there because the sweep's `call` changed. A run before the
commit failed all 32 of its tests on `assertToolingClean`, which needs `tools/coordinator/` committed.
So the commit came first.

```text
ℹ tests 47
ℹ suites 0
ℹ pass 47
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 90178.405875
```

### Round 2: searches

The judges' class searches and the git-redirection class, rerun at a5d09990. The other git children
the last searches find pass `gitEnvironment()` or drop every `GIT_*` variable
(`scripts/absorption-check.mjs:133` passes `env: gitEnvironment()` on a later line).

```text
$ rg -n 'config: the default branch, main at .*pinned to' test
test/config-pin-readers.test.mjs:212:  assert.ok(ran.shown.includes(`config: the default branch, main at ${pinned.head}, pinned to ${pinned.commit}`), ran.shown);
(exit 0)

$ rg -n 'sweep reads.*(pin|RIGGER_CONFIG)' test
test/config-pin-readers.test.mjs:294:test('the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variabl
test/config-pin-readers.test.mjs:302:test('the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable s
test/config-pin-readers.test.mjs:310:test('the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin', () => {
(exit 0)

$ rg -n 'R-CONFIG-3' test -g '*.mjs'
test/config-pin.test.mjs:72:// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test/config-pin.test.mjs:99:// proves R-CONFIG-3
test/config-pin-readers.test.mjs:67:// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
(exit 0)

$ rg -n 'readDefaultBranch: async|readFileAt: async' test -g '*.mjs'
test/fake-repository.mjs:270:    readDefaultBranch: async () => {
test/fake-repository.mjs:290:    readFileAt: async (commit, path) => {
(exit 0)

$ rg -n 'const stored = \(dir\)|const headOf = \(dir\)' test
test/config-pin-rows.mjs:14:export const headOf = (dir) => gitIn(dir, 'rev-parse', 'HEAD').trim();
test/config-pin-rows.mjs:17:export const stored = (dir) => ({
(exit 0)

$ rg -n 'earns no refusals: validated' test
(exit 1)

$ rg -n 'R-INIT-16|--starter' test -g '*.test.mjs'
test/config-pin-readers.test.mjs:91:// proves R-INIT-16
test/config-pin-readers.test.mjs:93:  for (const args of [['init'], ['init', '--starter', 'engineering']]) {
test/config-pin.test.mjs:290:// proves R-INIT-16
(exit 0)

$ rg -n "(spawnSync|spawn|execFileSync|execSync)\('git'" src scripts tools .github/scripts
scripts/ruled-out-word-check.mjs:49:  return execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', env: gitEnvironment() })
scripts/absorption-check.mjs:133:    return execFileSync('git', ['show', spec], {
scripts/mutation-receipt.mjs:26:  return execFileSync('git', args, { cwd: root, env: gitEnvironment(), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
.github/scripts/check-host-declarations.mjs:183:      const listed = execFileSync('git', ['ls-tree', '-z', sha, '--', path], {
.github/scripts/check-host-declarations.mjs:187:      return execFileSync('git', ['show', `${sha}:${path}`], {
tools/coordinator/sweep.mjs:181:    const present = spawnSync('git', ['-C', dir, 'cat-file', '--batch-check=%(objectname) %(objecttype)'], { input: advertised.join('\n') + '\n', encoding: 'utf8', env: gitEnvironment() });
tools/coordinator/sweep.mjs:184:    const unheld = spawnSync('git', ['-C', dir, 'rev-list', '--branches', '--tags', ...heads, '--stdin'], { input: [...local].map((sha) => `^${sha}`).join('\n') + '\n', encoding: 'utf8', env: gitEnv
(exit 0)

$ rg -n 'GIT_' .github/scripts/check-host-declarations.mjs .github/scripts/check-test-list-growth.mjs
.github/scripts/check-host-declarations.mjs:162:    .filter(([key]) => !key.startsWith('GIT_') && key !== 'NODE_TEST_CONTEXT' && key !== 'RIGGER_SUITE_TIMER_RECORD'));
.github/scripts/check-host-declarations.mjs:177:  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
.github/scripts/check-test-list-growth.mjs:71:  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
(exit 0)
```

### Round 2: receipts and proof diffs

Run in order through the suite slot at a5d09990 (`node <scratch>/1586-engineer-r2-batch.mjs`). Every
receipt is `killed`, with its anchor found once and the original restored, except
`r2-10-doctor-lead-in`. That one survives, as intended: the doctor tests no longer fix the words
before what the line names. Each failed for the reason its finding names:

| Receipt | Finding | What the mutant's run said |
|---|---|---|
| `r2-01`, `r2-02` | replacement refs | `owner/live` or `owner/second` read, `rigger plan` and the pinned sweeps failing on the replacement's config |
| `r2-03` | the sweep's pin read under `GIT_DIR` | `names the commit …, which cannot be read here: … could not get object info` |
| `r2-03b` | the maker clone's reads under `GIT_DIR` | `kept …/codex-7: cannot list its commits` |
| `r2-04` | the sweep's topic | `kept …/codex-7: no pull request serves it` |
| `r2-05` | the self-hosting check's topic | no `card: #7` |
| `r2-06` | the rule-mode import row | `admitted` printed |
| `r2-07` | the sweep's store around a refusal | an added `refs/heads/probe` |
| `r2-08` | the gate's pin through the shared double | the pinned read, the rows and the import all failing |
| `r2-09` | `doctor`'s line naming its config | both line tests failing |

From this round on, the quoted outputs give three more kinds of field by size and `sha256`:
- each error's `stack`, which only locates frames;
- each test entry's `error`, which the receipt's `failures` already holds;
- each proof run's `tests`, whose verdicts the report's own `tests` list holds.

Round 1's sections were recompacted the same way. Round 1's proof diffs and receipt
`04-own-directory` are no longer quoted here: round 2's proof diffs replace the first, and `04b`
replaced the second. Both are quoted whole in this file at 47292b34.

### `r2-00-host`

````text
$ npm "run" "test:host" "--" "test/config-pin-readers.test.mjs"

> @williacj/rigger@0.1.0 test:host
> sh test/suite.sh --host test/config-pin-readers.test.mjs

macos-27.2.1-arm64-node26
✔ rigger plan acts on the checkout's own config where it holds no pin (1906.811709ms)
✔ rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place (1730.199834ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were (585.356167ms)
✔ rigger init, with or without a starter named, leaves a repository holding no config holding no pin (699.670084ms)
✔ the gate script run as a process reads the config at the default branch's head where that commit holds no pin (3524.898834ms)
✔ the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another (3427.873ms)
✔ the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission (21276.34025ms)
✔ the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit (5788.939208ms)
warning: filtering not recognized by server, ignoring
✔ the verdict verb rules under the topic rule of the config at the commit the default branch's pin names (2083.83525ms)
✔ the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says (1399.172416ms)
✔ the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says (1287.488708ms)
✔ the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin (768.963292ms)
✔ the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were (6619.873416ms)
✔ the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal (603.955792ms)
✔ the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing (680.565708ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 53800.37175
temporal dev server: started at <socket>, process group <pid>; ready, the default Namespace describes
temporal dev server: stopped at <socket>; no process left in group <pid>, and nothing listens there
temporal dev server: 0 test files read the run's <socket>: none

exit 0
````

### `r2-01-replacement`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "git(['--no-replace-objects', '--no-lazy-fetch', ...args])" "--count" "1" "--replacement" "git(['--no-lazy-fetch', ...args])" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "replacement" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "83363197c1c018a4f483ce2d07c7118fea5d4e2bf23de3c470df4fab6e3c55f6"
}
},
"anchor": {
"text": "git(['--no-replace-objects', '--no-lazy-fetch', ...args])",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "3c8f2bedf34f75486c04ceb20fe1ef07a0af9c1e8e4aca2741b61442e772f1d9",
"beforeRunHash": "3c8f2bedf34f75486c04ceb20fe1ef07a0af9c1e8e4aca2741b61442e772f1d9",
"afterRunHash": "3c8f2bedf34f75486c04ceb20fe1ef07a0af9c1e8e4aca2741b61442e772f1d9",
"status": ""
},
"readBack": {
"bytes": 2916,
"sha256": "66de2e92340a4f30f1f7a1a013b59bcb8aa6a1875bb966de0f3f9dbc4b08c738"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex f26d53cf..fedc7917 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -38,7 +38,7 @@ export function parsePin(text) {\n  * replacement ref puts in their place (`D38` rules 1 and 2).\n  */\n export async function pinnedText(commit, path, git) {\n-  const reading = (...args) => git(['--no-replace-objects', '--no-lazy-fetch', ...args]);\n+  const reading = (...args) => git(['--no-lazy-fetch', ...args]);\n   const named = `\\`${PIN}\\` names the commit ${commit}`;\n   const kind = await reading('cat-file', '-t', commit);\n   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 12219,
"sha256": "6fbb5ddcfd0aa59ce7cc7316f6fb328aab7841fb92752022b5144b56e8d20080"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797837589
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "0730ad2c16f3f7dcae4069b4d3157429b06733fa45c6eb798ee96e4353b7dd6a"
},
"command": {
"bytes": 267,
"sha256": "e4ff6674afda656519c310756be3528e76034cb0d89f185c0f28a81649c4b0d2"
},
"count": 2,
"tests": {
"bytes": 1575,
"sha256": "e705a20980431d025c8cb8428e1c60657781a33a7bda726be2658f69f88e8c87"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/live'\n- 'owner/pinned'\n         ^\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 431,
"sha256": "76bbb04ca7c3e0e982b3f54d760e3ef840d839b61a37aba51909252b5f595ff2"
},
"actual": "'owner/live'",
"expected": "'owner/pinned'"
},
"kind": "assertion"
},
{
"name": "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/second'\n- 'owner/pinned'\n         ^\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 432,
"sha256": "f053dfc1ac09b10703dada4f1d9277f475f6d1f8ac0ec30dc0565a068a97f1b0"
},
"actual": "'owner/second'",
"expected": "'owner/pinned'"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "e4cdd60d14f7410526d67a1eec025a699892e8cf8e01dcb522b843d70266fb31"
}
}
}

exit 0
````

### `r2-02-replacement-processes`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "git(['--no-replace-objects', '--no-lazy-fetch', ...args])" "--count" "1" "--replacement" "git(['--no-lazy-fetch', ...args])" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "replacement ref" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 683,
"sha256": "1ffa12c7fbd4ccb404a6a2725f07518e5001952cbe1daca7506ed7c3d549b4fa"
}
},
"anchor": {
"text": "git(['--no-replace-objects', '--no-lazy-fetch', ...args])",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "3c8f2bedf34f75486c04ceb20fe1ef07a0af9c1e8e4aca2741b61442e772f1d9",
"beforeRunHash": "3c8f2bedf34f75486c04ceb20fe1ef07a0af9c1e8e4aca2741b61442e772f1d9",
"afterRunHash": "3c8f2bedf34f75486c04ceb20fe1ef07a0af9c1e8e4aca2741b61442e772f1d9",
"status": ""
},
"readBack": {
"bytes": 2916,
"sha256": "66de2e92340a4f30f1f7a1a013b59bcb8aa6a1875bb966de0f3f9dbc4b08c738"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex f26d53cf..fedc7917 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -38,7 +38,7 @@ export function parsePin(text) {\n  * replacement ref puts in their place (`D38` rules 1 and 2).\n  */\n export async function pinnedText(commit, path, git) {\n-  const reading = (...args) => git(['--no-replace-objects', '--no-lazy-fetch', ...args]);\n+  const reading = (...args) => git(['--no-lazy-fetch', ...args]);\n   const named = `\\`${PIN}\\` names the commit ${commit}`;\n   const kind = await reading('cat-file', '-t', commit);\n   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 25917,
"sha256": "c0308c70bbaa357e70db0a17f7de51fd82e965ddb6eb4779bb87ccde75225374"
},
"stderr": {
"bytes": 287,
"sha256": "530b86e2a805c67efc1fba975cead9521febf601deb47a16220d3b7d3475f9cd"
},
"process": {
"group": <pid>,
"started": 1797837601
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "1947c9c52e4a602567b18bd33723dfa14639cd7fb18cd386e5a76a2a26c8250f"
},
"command": {
"bytes": 288,
"sha256": "861aae46915091482a04484dd65e3cd9e2ab49f5f315b25640ed4b1e042839dd"
},
"count": 3,
"tests": {
"bytes": 2686,
"sha256": "ad8c44b0c8a7f0bca718356545af8717f002860de5e51dbec05b3d35daab3f45"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
"error": {
"name": "AssertionError",
"message": "rigger plan: board 4 could not be read: readColumns on board 4 failed: asking for acme's board 4, gh: Could not resolve to a ProjectV2 with the number 4.\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 550,
"sha256": "b1e79f1d710b3618f8898788038867f4972c44580de9e1d053e3a8102cbadace"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-LWdQEP/run-boYXXj/rigger-suite.oPMHr4/sweep-pin-toSIgd/root/codex-7: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\nsweep: kept <tmp-root>/T/rigger-proof-LWdQEP/run-boYXXj/rigger-suite.oPMHr4/sweep-pin-toSIgd/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1060,
"sha256": "37123b060e62245b23c84c53305b046d325199953725a2ce608bc36bf4bf68ed"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-LWdQEP/run-boYXXj/rigger-suite.oPMHr4/sweep-pin-98gqPm/root/codex-7: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\nsweep: kept <tmp-root>/T/rigger-proof-LWdQEP/run-boYXXj/rigger-suite.oPMHr4/sweep-pin-98gqPm/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1060,
"sha256": "09fc99292ad6a6a8e4fbcc5a7ced45a3e25d051dca2e445d8669c4dbf1163153"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 683,
"sha256": "6f55d49ba9a53f2f46a73687419b435c25a3f66e498b043a483645bb4c949e25"
}
}
}

exit 0
````

### `r2-03-sweep-git-redirection`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "env: gitEnvironment({ ...process.env, GIT_OPTIONAL_LOCKS: '0' })" "--count" "1" "--replacement" "env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 682,
"sha256": "4d3069fb6d4f4fb55655784816923cedb42e1c0b5c190ec677d413c76de6e46b"
}
},
"anchor": {
"text": "env: gitEnvironment({ ...process.env, GIT_OPTIONAL_LOCKS: '0' })",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"beforeRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"afterRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"status": ""
},
"readBack": {
"bytes": 17977,
"sha256": "108cf52e9c2afeb4a2b37dcbbe37a698ababd6da34bb96358a454f9e0b803cd8"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex f0bf112f..c2cbf4e4 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -65,7 +65,7 @@ function fail(message) {\n  * call names (`src/substrate/git-environment.mjs`).\n  */\n function call(command, args, { cwd, timeout } = {}) {\n-  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout, env: gitEnvironment({ ...process.env, GIT_OPTIONAL_LOCKS: '0' }), maxBuffer: 256 * 1024 * 1024 });\n+  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 256 * 1024 * 1024 });\n   if (result.error?.code === 'ETIMEDOUT') return { silent: true };\n   if (result.error) return { missing: result.error.code === 'ENOENT', error: result.error.message };\n   return { status: result.status, stdout: result.stdout, stderr: result.stderr.trim() };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 16496,
"sha256": "206419fca4958850ba49bdd7702c8cf45fd07216a7db9276cbc314a52c96d3d0"
},
"stderr": {
"bytes": 287,
"sha256": "c155fe786f4a00239e8e91fb1a24043ab1ce252d5c468bd8b197ffcf77d5fcf4"
},
"process": {
"group": <pid>,
"started": 1797837624
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "3730f16ce36b8f7056c2469abc2f80cba8687c50de931989a198201d29c20642"
},
"command": {
"bytes": 353,
"sha256": "46d40ca2a6e0263e5a54cc5e0b937f5112b4af8e0979a2a0f8f82ec03de37826"
},
"count": 2,
"tests": {
"bytes": 1849,
"sha256": "c66c84a7cabfda16a785589abdcda015d426ae7d8668d054066f5be526e83665"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: `rigger.pin.json` names the commit 8189b4ca38accd40ae86f7333d5d0abd347b2fbd, which cannot be read here: git --no-replace-objects --no-lazy-fetch cat-file -t 8189b4ca38accd40ae86f7333d5d0abd347b2fbd answered 128: fatal: git cat-file: could not get object info\n\n\n2 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 818,
"sha256": "871c0f4abc255ad1634c3ec1b57a812c6152722deb27a0d9022c3e39a202c1e5"
},
"actual": "2",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: `rigger.pin.json` names the commit 8189b4ca38accd40ae86f7333d5d0abd347b2fbd, which cannot be read here: git --no-replace-objects --no-lazy-fetch cat-file -t 8189b4ca38accd40ae86f7333d5d0abd347b2fbd answered 128: fatal: git cat-file: could not get object info\n\n\n2 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 816,
"sha256": "d6370bd388d20d336eb8c5fc7c73c14f8773e60c1bb5baac12fd204e8392a6f4"
},
"actual": "2",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 682,
"sha256": "76b060b840f470cfd8652417ff0239367a7f68053af94736adf647941db96403"
}
}
}

exit 0
````

### `r2-03b-sweep-clone-redirection`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "'--stdin'], { input: [...local].map((sha) => `^${sha}`).join('\\n') + '\\n', encoding: 'utf8', env: gitEnvironment() });" "--count" "1" "--replacement" "'--stdin'], { input: [...local].map((sha) => `^${sha}`).join('\\n') + '\\n', encoding: 'utf8' });" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 682,
"sha256": "e2b34d34e546c3a612ea36d912549606acd479a134e445c4a8d209279ee063c0"
}
},
"anchor": {
"text": "'--stdin'], { input: [...local].map((sha) => `^${sha}`).join('\\n') + '\\n', encoding: 'utf8', env: gitEnvironment() });",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"beforeRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"afterRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"status": ""
},
"readBack": {
"bytes": 17970,
"sha256": "59648e862439db8d8058415a39b8706a6a6b1fdf40caab4d542780eed6e4f023"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex f0bf112f..01c6b25b 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -181,7 +181,7 @@ class Sweep {\n     const present = spawnSync('git', ['-C', dir, 'cat-file', '--batch-check=%(objectname) %(objecttype)'], { input: advertised.join('\\n') + '\\n', encoding: 'utf8', env: gitEnvironment() });\n     const local = new Set(present.stdout.split('\\n').filter((line) => line.endsWith(' commit')).map((line) => line.split(' ')[0]));\n     const heads = git('rev-parse', '--verify', '-q', 'HEAD').status === 0 ? ['HEAD'] : [];\n-    const unheld = spawnSync('git', ['-C', dir, 'rev-list', '--branches', '--tags', ...heads, '--stdin'], { input: [...local].map((sha) => `^${sha}`).join('\\n') + '\\n', encoding: 'utf8', env: gitEnvironment() });\n+    const unheld = spawnSync('git', ['-C', dir, 'rev-list', '--branches', '--tags', ...heads, '--stdin'], { input: [...local].map((sha) => `^${sha}`).join('\\n') + '\\n', encoding: 'utf8' });\n     if (unheld.status !== 0) return `cannot list its commits: ${unheld.stderr.trim()}`;\n     const commits = unheld.stdout.split('\\n').filter(Boolean);\n     if (commits.length === 0) return null;\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 18053,
"sha256": "b1a4c082fc536e10d488dd4adea1acfd475a8a40c1cefb71c820c7d3d990dc22"
},
"stderr": {
"bytes": 287,
"sha256": "a6fdfe037b1f68ddc4243808d4817e558d271a0606d7c3cd1eaf1b0858a70754"
},
"process": {
"group": <pid>,
"started": 1797837642
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "5046d937ad369070c80c681400b4229b99bfd6b1a80834cf4f02db38e6b20309"
},
"command": {
"bytes": 353,
"sha256": "46d40ca2a6e0263e5a54cc5e0b937f5112b4af8e0979a2a0f8f82ec03de37826"
},
"count": 2,
"tests": {
"bytes": 1851,
"sha256": "46e9fc45590b072979fda702405a78473dd96d827294daca9a3045b30b4e16a4"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-xNUtcI/run-KjwJvN/rigger-suite.mMcE1A/sweep-pin-nGWX8u/root/codex-7: cannot list its commits: fatal: ambiguous argument 'HEAD': unknown revision or path not in the working tree.\nUse '--' to separate paths from revisions, like this:\n'git <command> [<revision>...] -- [<file>...]'\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 913,
"sha256": "cc36fd529b31e6e3444fe5d7559e395612caf204df215b0522ec1c42cbd34c22"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-xNUtcI/run-KjwJvN/rigger-suite.mMcE1A/sweep-pin-MbvYsj/root/codex-7: cannot list its commits: fatal: ambiguous argument 'HEAD': unknown revision or path not in the working tree.\nUse '--' to separate paths from revisions, like this:\n'git <command> [<revision>...] -- [<file>...]'\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 911,
"sha256": "150260d3c6f9cfd8607940ea82b6d25e5a2b30b1f1a4c1c57876eef5916d880c"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 682,
"sha256": "3e2002e3de2dfefa7be3b917be0c5e9d5520c40139fce3280716167254874b3a"
}
}
}

exit 0
````

### `r2-04-sweep-topic`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "const topic = config?.worktrees?.topic;" "--count" "1" "--replacement" "const topic = 'live-{number}';" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep reads" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 683,
"sha256": "001ddc30d7a9760a00886f67445de7e22de2818645772c6be49aa65d3fbc624e"
}
},
"anchor": {
"text": "const topic = config?.worktrees?.topic;",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"beforeRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"afterRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"status": ""
},
"readBack": {
"bytes": 17984,
"sha256": "6d60b115019f572d91bdba2ab07eee6d493d72ccec75c6a6304a430ceb8d272b"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex f0bf112f..3209348d 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -306,7 +306,7 @@ async function main() {\n   if (copy !== undefined) rmSync(copy, { recursive: true, force: true });\n   if (unread !== undefined) fail(`cannot read the config ${configPath}: ${unread.message}`);\n   const repo = config?.repo;\n-  const topic = config?.worktrees?.topic;\n+  const topic = 'live-{number}';\n   if (typeof repo !== 'string' || !repo) fail(`the config ${configPath} names no repo`);\n   if (typeof topic !== 'string' || !topic.includes('{number}')) fail(`the config ${configPath} names no worktrees.topic holding {number}`);\n   const seconds = Number(process.env.SWEEP_READ_TIMEOUT || 60);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 17556,
"sha256": "2935bdf2363d6861cb713b783c1817c583418183a73896683e18b98e56b6a8e4"
},
"stderr": {
"bytes": 285,
"sha256": "359769e35270e22f85870ec31272ba91f90130b78f68cc6e3f810e8b496864da"
},
"process": {
"group": <pid>,
"started": 1797837663
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "b1e214a793e97e67db70e3f1ce12cdb8da57b654f7564fee6dbee8f12543b0fe"
},
"command": {
"bytes": 288,
"sha256": "7636ed90d49780a1636627d8d12085f3cfb9932afe35e5f6519724c1becb34b8"
},
"count": 3,
"tests": {
"bytes": 2457,
"sha256": "35ba46a7c48b53d8a96b6ded9c766d4e8679574a7a3d06e71f64bc7f6efbd410"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-4wRV55/run-QFdu0Z/rigger-suite.nk1Zk6/sweep-pin-dXs0y9/root/codex-7: no pull request serves it\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 729,
"sha256": "3ac339e1fbf4b0bf3a4850beab242a959a808ecec1c7fa9f0cbfb388f21f2655"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
},
{
"name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: kept <tmp-root>/T/rigger-proof-4wRV55/run-QFdu0Z/rigger-suite.nk1Zk6/sweep-pin-AsdnlP/root/codex-7: no pull request serves it\n\n\n1 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 727,
"sha256": "76af4afe7ef3934ddefa263d6964711449feb8360fc3520383b81888d3a6e061"
},
"actual": "1",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 683,
"sha256": "26972a245444cb731b5dca23bcad5f12047b0c275b549d5770d6481197581d17"
}
}
}

exit 0
````

### `r2-05-self-hosting-topic`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "text = await reads.readFileAt(source, CONFIG);" "--count" "1" "--replacement" "text = await reads.readFileAt(branch.head, CONFIG);" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the self-hosting check" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "73e4bdd7827c35200fc25a7244b3aa6fdd951991a9cfd797ada9a3fd10787f80"
}
},
"anchor": {
"text": "text = await reads.readFileAt(source, CONFIG);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"beforeRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"afterRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"status": ""
},
"readBack": {
"bytes": 13132,
"sha256": "c5624bc1a51495d19cc134756f90e7e516ffac568416a519271faed8f79685e2"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex f46edde4..b19356b0 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -63,7 +63,7 @@ export async function defaultConfig(reads, repository) {\n   const naming = pin === null ? '' : `\\`${PIN}\\` names the commit ${source}, which `;\n   let text;\n   try {\n-    text = await reads.readFileAt(source, CONFIG);\n+    text = await reads.readFileAt(branch.head, CONFIG);\n   } catch (error) {\n     return { problem: pin === null ? failedRead(`the default branch's \\`${CONFIG}\\``, error) : `${naming}cannot be read: ${error.message}, on the default branch, ${at}` };\n   }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 27924,
"sha256": "50983bf5ef95c18325ba4a94913b52d064b298c5aa46336e1d79dc9512b65fdb"
},
"stderr": {
"bytes": 285,
"sha256": "5b07222ed5edea793e26520f762edd6ec05ec9832f624ba52e4065dc92e4e36a"
},
"process": {
"group": <pid>,
"started": 1797837687
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "91f2ad20efae2205b477a1997da9aed3dadef83714e6d56d5f9c6d10d1036aac"
},
"command": {
"bytes": 295,
"sha256": "c002d05a9dfc61d9801e471abaa19c1ad473385f64f1403223fb08267ca5545d"
},
"count": 1,
"tests": {
"bytes": 834,
"sha256": "119ef8b6cf893c4f49562c4a177f4dc8b4e9b8618de7adc53c35de3db4b945cf"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
"error": {
"name": "AssertionError",
"message": "The input did not match the regular expression /card: #7/. Input:\n\n'# self-hosting on pull request #12\\n' +\n  '\\n' +\n  'head: cccccccccccccccccccccccccccccccccccccccc\\n' +\n  'base: main\\n' +\n  'config: the default branch, main at 7a7b0d3f106141f5baa27eb5af7433f743bbcb5e, pinned to a4eb785622e380fd766a3184f27e913b345ce63f\\n' +\n  'self-hosting paths: .live-only/\\n' +\n  'authored documents: README.md\\n' +\n  'touches: README.md\\n' +\n  \"refused: pull request #12 touches README.md and matches no card: the topic rule `live-{number}` names no card's branch pinned-7\\n\" +\n  '{\"ts\":\"2026-12-21T07:21:31.900Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":204.33533300000002,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.118Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":217.06875,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.369Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":250.45683300000002,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.612Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":242.83408299999996,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.858Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":243.89995799999997,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:33.058Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":198.88520799999992,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:33.262Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":204.16708399999993,\"outcome\":\"ok\"}\\n'\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 2268,
"sha256": "6468af6357bc971522ccd3e56337f5b79c0532501f4b6a55c8b2a4dd5915f71d"
},
"actual": "'# self-hosting on pull request #12\\n' +\n  '\\n' +\n  'head: cccccccccccccccccccccccccccccccccccccccc\\n' +\n  'base: main\\n' +\n  'config: the default branch, main at 7a7b0d3f106141f5baa27eb5af7433f743bbcb5e, pinned to a4eb785622e380fd766a3184f27e913b345ce63f\\n' +\n  'self-hosting paths: .live-only/\\n' +\n  'authored documents: README.md\\n' +\n  'touches: README.md\\n' +\n  \"refused: pull request #12 touches README.md and matches no card: the topic rule `live-{number}` names no card's branch pinned-7\\n\" +\n  '{\"ts\":\"2026-12-21T07:21:31.900Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":204.33533300000002,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.118Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":217.06875,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.369Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":250.45683300000002,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.612Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":242.83408299999996,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:32.858Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":243.89995799999997,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:33.058Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":198.88520799999992,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-21T07:21:33.262Z\",\"run\":\"de3cb672-4ce5-47a9-ae62-362093555209\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":204.16708399999993,\"outcome\":\"ok\"}\\n'",
"expected": "/card: #7/"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "ebf62af0c2eb8375eb8f3caf23f028708e611f52c1df8823f200621a96573420"
}
}
}

exit 0
````

### `r2-06-rule-import-row`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "if (problem) return refuse(problem);" "--count" "1" "--replacement" "if (problem?.includes('could not be read:')) { out('admitted'); return 0; } if (problem) return refuse(problem);" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the gate script run as a process refuses" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "33034e3308e46c8cfe994ddae47ef3ee08877ecf0774ccfca6ed2b58779e9a09"
}
},
"anchor": {
"text": "if (problem) return refuse(problem);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"beforeRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"afterRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"status": ""
},
"readBack": {
"bytes": 13203,
"sha256": "bd1a80c1ffca00530091bfdc55058bc40d633fabe9795850c794e5597d5d77cf"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex f46edde4..3d3cb4a4 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -178,7 +178,7 @@ async function rule({ env, reads, number, out, log }) {\n   }\n   if (pull.state !== 'open') return refuse(`pull request #${number} is ${pull.state}, not open`);\n   const { config, at, problem } = await defaultConfig(reads, env.GITHUB_REPOSITORY);\n-  if (problem) return refuse(problem);\n+  if (problem?.includes('could not be read:')) { out('admitted'); return 0; } if (problem) return refuse(problem);\n   out(`config: \\`${CONFIG}\\` on the default branch, ${at}`);\n   const topic = worktreeTopic(config);\n   const cardNumber = cardOfBranch(topic, pull.branch);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 14350,
"sha256": "d861f59b8bfdddbd9b00e9829f9b6028c98500b87e0350369e215ade587f194b"
},
"stderr": {
"bytes": 287,
"sha256": "58fad766854f4aa59c505d9197188611d55fcebc9bdcf3f4305dc312cb2732f4"
},
"process": {
"group": <pid>,
"started": 1797837731
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "43c8be4d10fba4dd104bb194912c8ac55f9e052f201368194682d9ba3109f4c7"
},
"command": {
"bytes": 313,
"sha256": "51572f2a9d096227ea3cae5fc616da308f2d331afeb138cea32911626c12a384"
},
"count": 1,
"tests": {
"bytes": 879,
"sha256": "6864dfb491111c1dd67a84287f1d8282fbee674a64ac78bb2612304ba95e88a7"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
"error": {
"name": "AssertionError",
"message": "# rigger/gate on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nadmitted\n{\"ts\":\"2026-12-21T07:22:33.777Z\",\"run\":\"913183a6-bdbc-4beb-a659-c8fd6a54c6a1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":211.106334,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T07:22:33.995Z\",\"run\":\"913183a6-bdbc-4beb-a659-c8fd6a54c6a1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":216.414291,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T07:22:34.255Z\",\"run\":\"913183a6-bdbc-4beb-a659-c8fd6a54c6a1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":260.44920799999994,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T07:22:34.510Z\",\"run\":\"913183a6-bdbc-4beb-a659-c8fd6a54c6a1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":254.932459,\"outcome\":\"ok\"}\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1189,
"sha256": "38616773a7c7ed88c7454715a19bb2549bb7e0f204708333c53b50ff1a607b14"
},
"actual": "0",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "efb7e0d0ce83b735cf6e5fab10e735d9fbcab04097f0b6b42fddfc1cab3f6a0c"
}
}
}

exit 0
````

### `r2-07-sweep-store`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "if (read.problem) fail(read.problem);" "--count" "1" "--replacement" "if (read.problem) { git(['update-ref', 'refs/heads/probe', 'HEAD']); fail(read.problem); }" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep refuses each pin" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "2390a0d0b91427516b909fe268feb5f622c405c9e1b614f82fedad4fb377eb46"
}
},
"anchor": {
"text": "if (read.problem) fail(read.problem);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"beforeRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"afterRunHash": "8d6ec70dbb2be5c1db344610236c0e72595800694758d0f90a488d14423e3cf7",
"status": ""
},
"readBack": {
"bytes": 18046,
"sha256": "5975ea8b681ef4ec3f70b299a4e51624bcfe7f24c3d8721efb09574a17ea946d"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex f0bf112f..9a948972 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -286,7 +286,7 @@ async function configUrl(file) {\n     return { why: said.silent ? 'git did not answer' : `git ${args.join(' ')} answered ${said.status ?? said.error}: ${said.stderr ?? ''}` };\n   };\n   const read = await pinnedText(commit, 'rigger.config.mjs', git);\n-  if (read.problem) fail(read.problem);\n+  if (read.problem) { git(['update-ref', 'refs/heads/probe', 'HEAD']); fail(read.problem); }\n   const copy = mkdtempSync(join(tmpdir(), 'sweep-config-'));\n   writeFileSync(join(copy, 'rigger.config.mjs'), read.text);\n   return { url: pathToFileURL(join(copy, 'rigger.config.mjs')).href, copy };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 15276,
"sha256": "eb9b8b910ca256bedce891e4bd7a7dc91a290b4b4dda15e4aa6f19c9661be04a"
},
"stderr": {
"bytes": 287,
"sha256": "b4512fdf50c1bb7d73d13bdd5efe4da4f594d66919e48bf616ec4d98a7ae3f2a"
},
"process": {
"group": <pid>,
"started": 1797837793
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "b883ccc6e4f10626a7a0328935a3324502476a17e6769e4d9d0fa954730388af"
},
"command": {
"bytes": 299,
"sha256": "1c4ff6fd65784f43d542b5e23637a50621a52da6f952e3ec163592300debe7e1"
},
"count": 1,
"tests": {
"bytes": 869,
"sha256": "f1e5bd7e4a014a4d82072b2ab8e4a195a1d776ed24322639ca0df6977f319660"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
"error": {
"name": "AssertionError",
"message": "a commit absent from the repository\n+ actual - expected\n... Skipped lines\n\n  {\n    objects: [\n      '05',\n      '05/771aed7791b54e8fcc13c098f190c8e99fe5e9',\n      '3a',\n...\n    refs: 'refs/heads/main dbdc9937fe730cfffb2803445de7dd6ef136fc2a\\n' +\n+     'refs/heads/probe dbdc9937fe730cfffb2803445de7dd6ef136fc2a\\n' +\n      'refs/tags/pinned-tag 9bb3ea233de5eab99bc0c95830da5edc61269c71\\n'\n  }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 935,
"sha256": "f77975c8c4d4a1a9da23d6a8a9c2507d172ebd26657dc8ccd8ea31cd130c7e20"
},
"actual": "{\n  refs: 'refs/heads/main dbdc9937fe730cfffb2803445de7dd6ef136fc2a\\n' +\n    'refs/heads/probe dbdc9937fe730cfffb2803445de7dd6ef136fc2a\\n' +\n    'refs/tags/pinned-tag 9bb3ea233de5eab99bc0c95830da5edc61269c71\\n',\n  objects: [\n    '05',\n    '05/771aed7791b54e8fcc13c098f190c8e99fe5e9',\n    '3a',\n    '3a/3f18481cc859d11e8386f3810c0e65f6825928',\n    '40',\n    '40/af18610c17636234bc892c7e3fd31d06ec31cc',\n    '4b',\n    '4b/825dc642cb6eb9a060e54bf8d69288fbee4904',\n    '52',\n    '52/45dc6874f6c3dcf81fff1caada75958af50cca',\n    '56',\n    '56/a1d27a0f245f97286fbaacca86dbf5dda8ebee',\n    '60',\n    '60/f0bc1df6dc100e5ec59ec839832fc2cd756fce',\n    '93',\n    '93/5b94f14b214401198e07e95516264107be5a80',\n    '9a',\n    '9a/948972d1303d3c979dad7ee332d8f3b08cf123',\n    '9b',\n    '9b/b3ea233de5eab99bc0c95830da5edc61269c71',\n    'a1',\n    'a1/378de72124d32fc09b46950bc9e1ed32dee1ed',\n    'af',\n    'af/75d36faa4a185a60f549928c98a5b27c9f01dd',\n    'b6',\n    'b6/d972c982c88972e3483e0d7fc26e407192d99d',\n    'db',\n    'db/dc9937fe730cfffb2803445de7dd6ef136fc2a',\n    'f2',\n    'f2/6d53cf316936428509fa36523463a6d348b16a',\n    'fc',\n    'fc/b0383ba650b186a22fd3a56dd7e0268cf0db97',\n    'info',\n    'pack'\n  ]\n}",
"expected": "{\n  refs: 'refs/heads/main dbdc9937fe730cfffb2803445de7dd6ef136fc2a\\n' +\n    'refs/tags/pinned-tag 9bb3ea233de5eab99bc0c95830da5edc61269c71\\n',\n  objects: [\n    '05',\n    '05/771aed7791b54e8fcc13c098f190c8e99fe5e9',\n    '3a',\n    '3a/3f18481cc859d11e8386f3810c0e65f6825928',\n    '40',\n    '40/af18610c17636234bc892c7e3fd31d06ec31cc',\n    '4b',\n    '4b/825dc642cb6eb9a060e54bf8d69288fbee4904',\n    '52',\n    '52/45dc6874f6c3dcf81fff1caada75958af50cca',\n    '56',\n    '56/a1d27a0f245f97286fbaacca86dbf5dda8ebee',\n    '60',\n    '60/f0bc1df6dc100e5ec59ec839832fc2cd756fce',\n    '93',\n    '93/5b94f14b214401198e07e95516264107be5a80',\n    '9a',\n    '9a/948972d1303d3c979dad7ee332d8f3b08cf123',\n    '9b',\n    '9b/b3ea233de5eab99bc0c95830da5edc61269c71',\n    'a1',\n    'a1/378de72124d32fc09b46950bc9e1ed32dee1ed',\n    'af',\n    'af/75d36faa4a185a60f549928c98a5b27c9f01dd',\n    'b6',\n    'b6/d972c982c88972e3483e0d7fc26e407192d99d',\n    'db',\n    'db/dc9937fe730cfffb2803445de7dd6ef136fc2a',\n    'f2',\n    'f2/6d53cf316936428509fa36523463a6d348b16a',\n    'fc',\n    'fc/b0383ba650b186a22fd3a56dd7e0268cf0db97',\n    'info',\n    'pack'\n  ]\n}"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "b54cb8cad3d8cfe20b1835989da16a07a95af53eb3ffd7f5351489067cbcf1f6"
}
}
}

exit 0
````

### `r2-08-gate-pin-shared-double`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "pin = await reads.readFileAt(branch.head, PIN);" "--count" "1" "--replacement" "pin = null;" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "the gate script" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "b4dd7ba49321714263276a87a1810d6dbb529980365aaac2ac57430d1b66af32"
}
},
"anchor": {
"text": "pin = await reads.readFileAt(branch.head, PIN);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"beforeRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"afterRunHash": "5b33848b8b10f0455ad4c97273277568138d8f8e91aa1aced5ec049f0ae19ce3",
"status": ""
},
"readBack": {
"bytes": 13091,
"sha256": "3d6295d8d5557e126333cb92226735fd1188f64d33f3f2aea1942bc5c1922914"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex f46edde4..8a84a595 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -48,7 +48,7 @@ export async function defaultConfig(reads, repository) {\n   let pin;\n   try {\n     branch = await reads.readDefaultBranch();\n-    pin = await reads.readFileAt(branch.head, PIN);\n+    pin = null;\n   } catch (error) {\n     return { problem: failedRead(`the default branch's \\`${CONFIG}\\``, error) };\n   }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 48324,
"sha256": "256bc5f73b65e168d95dcbfb1d909c299fca521ecf4c644fe7224e027c4de6ae"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797837818
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "cce9cc34861cb8418452c3e61c700e8a2cd28dd35b1a5ccd08d610ac97257e25"
},
"command": {
"bytes": 271,
"sha256": "96cc51347fb6b1293921f599027b303bea7cab4e2676b4c55275043974228231"
},
"count": 4,
"tests": {
"bytes": 2847,
"sha256": "28b1d72c7d430c3cdca9d5c19e4302a9632a9cbed47d4e52072efa9ad446d063"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` on the default branch, master at 1508d622db93df1b84d5643ec0f5f2b633efede3, names the repository owner/live, and the event names owner/pinned'\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 564,
"sha256": "47f60a9eac14d4f86d555e9c3556a04ca4170a78699dbc02e7ce0710c6788d79"
},
"actual": "'`rigger.config.mjs` on the default branch, master at 1508d622db93df1b84d5643ec0f5f2b633efede3, names the repository owner/live, and the event names owner/pinned'",
"expected": "undefined"
},
"kind": "assertion"
},
{
"name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
"error": {
"name": "AssertionError",
"message": "a pin that is not JSON",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 350,
"sha256": "2547b8802d692d22d901338b22f8625511e7d0fb93e0b81014f6910338027d19"
},
"actual": "'`rigger.config.mjs` on the default branch, master at e7258aa6628f2396378ee74344ae8e32917740d9, names the repository owner/live, and the event names owner/pinned'",
"expected": "/not one JSON object whose only key is `config`/"
},
"kind": "assertion"
},
{
"name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 3320,
"sha256": "edc8a9b941d652faf8b726a1c280f4f7abfe31be6a139c782b5a22fae2db5e89"
},
"actual": "{\n  repo: 'acme/widgets',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'rigger-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "cad67a36c1a5112c4d8f80419c3c50c15045b3daf5f366549f5fbb3d0a4a4f84"
}
}
}

exit 0
````

### `r2-09-doctor-identity`

Superseded by `r6-04-doctor-identity`, because the doctor tests it ran were rewritten in rounds 4 and 6, and removed in round 6 so that the entry stays under the push
hook's 500 000 bytes. Its status was `killed`.

### `r2-10-doctor-lead-in`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "earns no refusals: validated ${validated}" "--count" "1" "--replacement" "is valid: validated ${validated}" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "doctor's config line" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "survived",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "76f7a4ff2b3d1489f0c0e5b1ab85278ce7befd25d094c6ca1707d85d4bef33a5"
}
},
"anchor": {
"text": "earns no refusals: validated ${validated}",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"beforeRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"afterRunHash": "a5ac7a03de34b2808c8bafbd8da8a9654035d3a0fe841ce8b3900af0db72fc56",
"status": ""
},
"readBack": {
"bytes": 56495,
"sha256": "c317ba9314df5fe492e2cf64cde2fb7585aeb53f12a6e1881f5a52a68e42831f"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 9ea0aee5..091d72fd 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -421,7 +421,7 @@ export async function configValidity({ target = process.cwd(), ask, emitter } =\n     name,\n     ok: refusals.length === 0,\n     detail: refusals.length === 0\n-      ? `\\`${CONFIG}\\` earns no refusals: validated ${validated}`\n+      ? `\\`${CONFIG}\\` is valid: validated ${validated}`\n       : `\\`${CONFIG}\\`: ${refusals.map(oneLine).join('; ')}`,\n   };\n }\n",
"mutant": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 7106,
"sha256": "1f3c2468bb70f36a4c83dfc3c08a43921bf3c24f413ec503215a780d432a8e46"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797837834
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "6548177cbf7f8bdb4a07673f6367a347b18f33d1cba4e72ca0ae03f64d2cc35e"
},
"command": {
"bytes": 276,
"sha256": "1bb314a8e61cf595836d19602de964812fdf124c7d6319c8f5ae6e6eadf300ac"
},
"count": 2,
"tests": {
"bytes": 1150,
"sha256": "a3ba0700f9afc8efca4a8744d6ee0aee9d6594ed367e12e58f612e3b21a81605"
},
"fileVerdicts": [],
"events": []
},
"failures": [],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "fdee9d3d09884c850ac232af3f48d1809fe2e4c5a8c4bdc79b04ff9f7dcc5ad4"
}
}
}

exit 0
````

### `r2-20-proof-diff-deterministic`

Superseded by `r5-20-proof-diff-deterministic`, run over the same file at ed87fdae, and removed in round 5 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### `r2-21-proof-diff-host`

Superseded by `r5-21-proof-diff-host`, run over the same file at ed87fdae, and removed in round 5 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### Round 3: red, then green

Round 3's runs are on 2026-12-21, on the same host and versions.

`node --test --test-name-pattern="not built in" test/config-pin.test.mjs`, before `refusingImports`
existed. The import beside the config fails without naming the import. The other three shapes fail
on the files the config and the sibling wrote, which receipts `r3-01` and `r3-04` show by shape.

````text
✖ consumerConfig refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, and loads no file of the working tree (274.79125ms)
✖ the gate script refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs (608.684375ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1083.056958

✖ failing tests:

test at test/config-pin.test.mjs:165:1
✖ consumerConfig refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, and loads no file of the working tree (274.79125ms)
  AssertionError [ERR_ASSERTION]: beside it: `rigger.config.mjs` at c4ab1fbcef2634a8c84e72bb991a4a9d6e0d36d4, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: Cannot find module '<tmp-root>/T/rigger-pinned-config-m2K0CS/sibling.mjs' imported from <tmp-root>/T/rigger-pinned-config-m2K0CS/rigger.config.mjs
      at TestContext.<anonymous> (file://<home>/GitHub/rigger-worktrees/1586-engineer/test/config-pin.test.mjs:180:12)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at test/config-pin.test.mjs:282:1
✖ the gate script refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs (608.684375ms)
  AssertionError [ERR_ASSERTION]: beside it: `rigger.config.mjs` could not be read: Cannot find module '<tmp-root>/T/rigger-gate-config-e2n3x1/sibling.mjs' imported from <tmp-root>/T/rigger-gate-config-e2n3x1/rigger.config.mjs, on the default branch, main at 0983ea091fb840d7ca6e9882c365dbd3aba57b70, pinned to b6b887c4b8184331f30a1f0d1a1d816d7d4f2277
      at TestContext.<anonymous> (file://<home>/GitHub/rigger-worktrees/1586-engineer/test/config-pin.test.mjs:300:12)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
````

With the guard, `node --test test/config-pin.test.mjs`:

````text
ℹ tests 16
ℹ pass 16
ℹ fail 0
````

### Round 3: affected deterministic files, before the first commit

`node --test` over `test/config-pin.test.mjs`, `test/doctor.test.mjs`, `test/gate-check.test.mjs`,
`test/layer-boundaries.test.mjs`, `test/network-boundary.test.mjs`, `test/verdict-surface.test.mjs`,
`test/coordinator-sweep-decisions.test.mjs` and `test/ci-source-pins.test.mjs`:

````text
ℹ tests 352
ℹ suites 0
ℹ pass 351
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 171876.768209
````

The one failure, `doctor prints its report when consumerConfig refuses a getter in the config, one
that would throw from a BigInt or of its own`, spawns `rigger doctor`, which also reads this
laptop's real launchd job and prints a ninth line the test does not expect. It fails the same way with
this round's changes stashed. It passed in each commit hook below.

````text
  AssertionError [ERR_ASSERTION]: rigger doctor: 4 of 9 checks passed in <tmp-root>/T/rigger-checked-ujWusy
    ok         Node version: Node 26.13.0 against the `>=24` this package declares
    not asked  gh version: `gh --version` began `github.com`, which names no release as `gh version <major>.<minor>.<patch>`; Rigger requires gh 2.97.0 or later
    ok         gh authentication: `gh auth status` exited 0: github.com
    ok         agent CLI authentication: `claude auth status --json` says it is signed in; `codex login status` says it is signed in
    failed     config validity: `rigger.config.mjs` holds an accessor at `default.repo`, which is not plain data
    not asked  board checks: the board was not checked, because the config could not be read
    not asked  gate check required: the gate was not checked, because `rigger.config.mjs` holds an accessor at `default.repo`, which is not plain data
    ok         admission: admission is open
    not asked  launchd job: <home>/rigger-builds/engine/node_modules/.bin/rigger; the bound could not be computed: `rigger.config.mjs` holds an accessor at `default.repo`, which is not plain data


  9 !== 8
````

### Round 3: the commit hooks

At d530057e:

````text
ℹ tests 7198
ℹ suites 0
ℹ pass 7196
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 881657.868958
````

At 9d6d3256, the first two attempts were refused. Each time, `test/verb-facts.test.mjs`'s `run names every
refused escalation write at an attempt or the judges and pulls the card once` timed out at its
60-second bound, at load averages near 30, and its subtest `judges / label` was cancelled with it.
Run alone, the file passed 16 of 16. With no pin, `consumerConfig` reads the live file as before, so
that test does not reach the guard. Its family is the one #1561 tracks. The third attempt passed.

````text
ℹ tests 7198
ℹ suites 0
ℹ pass 7194
ℹ fail 0
ℹ cancelled 2
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 972853.678459
````
````text
ℹ tests 7198
ℹ suites 0
ℹ pass 7194
ℹ fail 0
ℹ cancelled 2
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 962894.14425
````
````text
ℹ tests 7198
ℹ suites 0
ℹ pass 7196
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 744689.25
````

### Round 3: host files at d530057e

Superseded by round 5's run of the same files at ed87fdae, and removed in round 5 so that the entry stays
under the push hook's 500 000 bytes. Its summary:

````text
ℹ tests 47
ℹ pass 47
ℹ fail 0
````

### Round 3: searches

The fault class is an import of a pinned config's text that no guard wraps. The first search lists
every `import(` in shipped and tooling code. `doctor.mjs:451` is `consumerConfig`'s one import,
which `pinnedConfig` wraps. `verdict.mjs:114` imports Rigger's own gate script. `codex-judge.sh`
imports built-ins and Rigger's own marker module. `sweep.mjs:306` is the sweep's import, wrapped on line 307. The last search is acceptance item 20's, at 9d6d3256 against the merge base
6d28379c: no line adding `import(` under `src/`.

````text
$ git grep -n "import(" -- src scripts tools .github/scripts bin
scripts/build-test-matrix.mjs:297:      // A dynamic `import(...)` and an `import.meta` bind nothing, and neither carries a `from`.
scripts/build-test-matrix.mjs:419: *   a dynamic `import('node:test')` binding                       refused: binding is not static
src/cli/doctor.mjs:451:      read = existsSync(path) ? copied((await import(pathToFileURL(path))).default)
src/cli/verdict.mjs:114:  const { defaultConfig } = await import('../../scripts/gate-check.mjs');
tools/coordinator/codex-judge.sh:69:const { readFileSync } = await import("node:fs");
tools/coordinator/codex-judge.sh:70:const { pathToFileURL } = await import("node:url");
tools/coordinator/codex-judge.sh:71:const { acceptanceDigest } = await import(pathToFileURL(marker).href);
tools/coordinator/sweep.mjs:306:  const load = async () => (await import(url)).default;

$ git grep -n "refusingImports" -- src scripts tools .github/scripts
scripts/gate-check.mjs:21:import { PIN, parsePin, refusingImports } from '../src/config/pin.mjs';
scripts/gate-check.mjs:78:    loaded = pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read);
src/cli/doctor.mjs:15:import { PIN, parsePin, pinnedText, refusingImports } from '../config/pin.mjs';
src/cli/doctor.mjs:484:      held.set(kept, await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory)));
src/config/pin.mjs:67:export async function refusingImports(url, load) {
tools/coordinator/sweep.mjs:38:import { PIN, parsePin, pinnedText, refusingImports } from '../../src/config/pin.mjs';
tools/coordinator/sweep.mjs:307:  try { config = copy === undefined ? await load() : await refusingImports(url, load); } catch (error) { unread = error; }

$ git diff 6d28379c -- src | grep "^+.*import("
(exit 1)
````

### Round 3: receipts and proof diffs

Receipts r3-01 to r3-12 and the host proof diff ran at d530057e. Receipts r3-02b and r3-12b and the
proof diffs of `test/config-pin.test.mjs` and `test/verdict-surface.test.mjs` ran at 9d6d3256. The first
proof diffs of those two files ran while their tests were being edited, so they are superseded and
not quoted. Every new test in `test/config-pin.test.mjs` and `test/config-pin-readers.test.mjs` has no verdict at the
base. The new N1 and layer tests pass at the base, because the rule each exercises lives in its test file. Receipts r3-08 to
r3-10 are what show they discriminate.

From round 3 on, every receipt and proof diff quoted in this file, those of rounds 1 and 2 included,
gives two more kinds of field by size and `sha256`:
- the `tests` of a receipt's unmutated and restored runs, which pass for the receipt to stand;
- each run's `command`, which the line above the receipt states.

From round 4 on, each run's `capture` record is given the same way too. It repeats the run's `stdout` and
`stderr` sizes and hashes, and adds whether each was captured faithfully. The JSON is written one key to a
line, with no indent. With round 4's runs, the whole came to more than the push hook's 500 000 bytes.

From round 7 on, a receipt's mutant run gives its `tests` by size and `sha256` too. Its failing tests are
the receipt's own `failures`, which stay quoted whole, and its status says whether it was killed.

| receipt | mutation | status |
|---|---|---|
| `r3-01-doctor-guard` | pinnedConfig calls consumerConfig unguarded | killed |
| `r3-02-doctor-real-path` | the guard names the copy by its unresolved path | survived: this host's TMPDIR was a real path |
| `r3-02b-doctor-real-path` | the same, against the test run under a linked TMPDIR (9d6d3256) | killed |
| `r3-03-built-ins-admitted` | the guard admits only `node:` built-ins | killed |
| `r3-04-gate-guard` | the gate's pinned read unguarded, in process | killed |
| `r3-05-gate-process-guard` | the same, the gate run as a process | killed |
| `r3-06-sweep-guard` | the sweep's pinned import unguarded | killed |
| `r3-07-init-pin` | `init` plans a `rigger.pin.json` | killed |
| `r3-08-layer-names` | the layer exemption admits every name | killed |
| `r3-09-layer-file` | the layer exemption admits every file | killed |
| `r3-10-network-confined` | N1 admits `node:module` in every file | killed |
| `r3-11-verdict-exact` | the verdict exemption admits any `node:module` import in the file | killed |
| `r3-12-verdict-file` | the verdict exemption admits the statement in every file | survived: the layer rule named the other module |
| `r3-12b-verdict-file` | the same, against the test asking the import check itself (9d6d3256) | killed |

### `r3-01-doctor-guard`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory))" "--count" "1" "--replacement" "await consumerConfig(directory)" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "consumerConfig refuses a pinned config importing" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "7ccf7a7e429541adef4bd1666c30f3221bda9d1de70ea5fee018b2dc2b2c27e0"
}
},
"anchor": {
"text": "await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory))",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"beforeRunHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"afterRunHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"status": ""
},
"readBack": {
"bytes": 56513,
"sha256": "530ad5fbeb9345bc8d061b9effc1c00812d0be87070e446949cd6a865aa55bfb"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 5e4bb6a4..4a04fc38 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -481,7 +481,7 @@ async function pinnedConfig(target, pin, options) {\n     const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));\n     try {\n       writeFileSync(join(directory, CONFIG), read.text);\n-      held.set(kept, await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory)));\n+      held.set(kept, await consumerConfig(directory));\n     } finally {\n       rmSync(directory, { recursive: true, force: true });\n     }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 10918,
"sha256": "5085734456466b732d314fb0503f4db35e7771a0e903689af2277455085af5d3"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871518
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "376f6da6523574da6c09fa940bdd9edccc13099b5e0afa391ae64066625faefc"
},
"command": {
"bytes": 304,
"sha256": "f7f1e138b0307f43ad317a50dc680746a334baf56b200f84fa89d4631b00945f"
},
"count": 1,
"tests": {
"bytes": 1023,
"sha256": "e1fb1ae0a0696e5995655c4c58ed670f489abe0b1c703e228b8724fbd72176af"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loads no file of the working tree, and admits its imports of built-ins",
"error": {
"name": "AssertionError",
"message": "beside it: `rigger.config.mjs` at 3c6850348d3ad456958522f439314d4d4e0b77d0, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: Cannot find module '<tmp-root>/T/rigger-proof-2xAAV1/run-vb2s3U/rigger-suite.3Q2zHj/rigger-pinned-config-l3oCxy/sibling.mjs' imported from <tmp-root>/T/rigger-proof-2xAAV1/run-vb2s3U/rigger-suite.3Q2zHj/rigger-pinned-config-l3oCxy/rigger.config.mjs",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 812,
"sha256": "a1ffa437e593343783e0639622117d589c557de03f292baa4b7cdf21e37bff0e"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "b2763426c5b3d2cc00496adfc2e32eebb3122f2a7aca6c632c32f9ada3bfbe9c"
}
}
}

exit 0
````

### `r3-02-doctor-real-path`

Superseded by `r3-02b-doctor-real-path`, because its test was tightened at 9d6d3256, and removed in round 6 so that the entry stays under the push
hook's 500 000 bytes. Its status was `survived`.

### `r3-02b-doctor-real-path`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "pathToFileURL(join(real(directory), CONFIG)).href" "--count" "1" "--replacement" "pathToFileURL(join(directory, CONFIG)).href" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "consumerConfig refuses a pinned config importing" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "9d6d3256fb84aa7681354983cda89aa49178ed93",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "ec460640ab11d5df97abb52852558701168af5b2575577eae5ed9a75313d88bf"
}
},
"anchor": {
"text": "pathToFileURL(join(real(directory), CONFIG)).href",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"beforeRunHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"afterRunHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"status": ""
},
"readBack": {
"bytes": 56581,
"sha256": "684718e7b537019a6be86702d5265f68f344a347e2b7d7ce5a1277a437de8ac5"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 5e4bb6a4..02ae4bbf 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -481,7 +481,7 @@ async function pinnedConfig(target, pin, options) {\n     const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));\n     try {\n       writeFileSync(join(directory, CONFIG), read.text);\n-      held.set(kept, await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory)));\n+      held.set(kept, await refusingImports(pathToFileURL(join(directory, CONFIG)).href, () => consumerConfig(directory)));\n     } finally {\n       rmSync(directory, { recursive: true, force: true });\n     }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 11706,
"sha256": "6d49a25492e5e018995587350a9d682f7836dc47ce6e3142f2a175bfa23a0f8e"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797880470
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "a8db7f40a038c04f91d12ba92e5bbaa39401144fd66da5ba8222e5b23e479422"
},
"command": {
"bytes": 304,
"sha256": "f7f1e138b0307f43ad317a50dc680746a334baf56b200f84fa89d4631b00945f"
},
"count": 1,
"tests": {
"bytes": 1023,
"sha256": "21cdefed73270400043b179a8d7deff481d7c152ca856e7b44574087a7e0c077"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loads no file of the working tree, and admits its imports of built-ins",
"error": {
"name": "AssertionError",
"message": "beside it: `rigger.config.mjs` at 1c99090e3cadeccf19b6c3b1c3c77320f848f640, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: Cannot find module '<tmp-root>/T/rigger-proof-V5igpD/run-crh1BW/rigger-suite.114812/rigger-pin-import-real-AADJV1/rigger-pinned-config-Z0q8MR/sibling.mjs' imported from <tmp-root>/T/rigger-proof-V5igpD/run-crh1BW/rigger-suite.114812/rigger-pin-import-real-AADJV1/rigger-pinned-config-Z0q8MR/rigger.config.mjs",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1025,
"sha256": "7f51ee7c3062412dad1ac70aa8c232e64dbd1d1062ddca923b6a000baad69913"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "b5de46cbc07defd2d8446020c9b4732d93a72f7ead5ab18d7b1b9498fc3abb3d"
}
}
}

exit 0
````

### `r3-03-built-ins-admitted`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "!isBuiltin(specifier)" "--count" "1" "--replacement" "!specifier.startsWith('node:')" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "consumerConfig refuses a pinned config importing" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "67766a0c936b6233fe8f4b61c557fd45d91d10435bac98e28f6e70bdab68a1e0"
}
},
"anchor": {
"text": "!isBuiltin(specifier)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "4d8f6e458ce801fe5467347d519736426d48956eda63c9fd6bfda1b92514482d",
"beforeRunHash": "4d8f6e458ce801fe5467347d519736426d48956eda63c9fd6bfda1b92514482d",
"afterRunHash": "4d8f6e458ce801fe5467347d519736426d48956eda63c9fd6bfda1b92514482d",
"status": ""
},
"readBack": {
"bytes": 4286,
"sha256": "7021fcd4651d5759872b6771dd2a9f9ef67bacd8c8458a5dcc1c4f94cca58c41"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex ecbe0325..e0cb5cb3 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -67,7 +67,7 @@ export async function pinnedText(commit, path, git) {\n export async function refusingImports(url, load) {\n   const hooks = registerHooks({\n     resolve(specifier, context, nextResolve) {\n-      if (context.parentURL === url && !isBuiltin(specifier)) {\n+      if (context.parentURL === url && !specifier.startsWith('node:')) {\n         throw new Error(`the pinned \\`rigger.config.mjs\\` imports ${JSON.stringify(specifier)}, a module that is not built in, and a pinned config is read alone`);\n       }\n       return nextResolve(specifier, context);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 11882,
"sha256": "3d4994a2782fab91aa2207bedf25ef4fb511cbe5194926527ac98b07af6ba43c"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871529
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "f5a86a7be3ca69730e906ab7915cc6aff077dc410217dddcf668503b457af2cf"
},
"command": {
"bytes": 304,
"sha256": "f7f1e138b0307f43ad317a50dc680746a334baf56b200f84fa89d4631b00945f"
},
"count": 1,
"tests": {
"bytes": 1023,
"sha256": "3c00d2abe5f8190e1afc48a541625a03d974bd2fd1ab84d95b5149541be3e680"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loads no file of the working tree, and admits its imports of built-ins",
"error": {
"name": "AssertionError",
"message": "`rigger.config.mjs` at bbbbc3aea38f4c8ceefde68115466fca28bf9599, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: the pinned `rigger.config.mjs` imports \"path\", a module that is not built in, and a pinned config is read alone\n+ actual - expected\n\n+ '`rigger.config.mjs` at bbbbc3aea38f4c8ceefde68115466fca28bf9599, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: the pinned `rigger.config.mjs` imports \"path\", a module that is not built in, and a pinned config is read alone'\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 861,
"sha256": "0efba902b5dec5cb12ee58d59a072ed47c731d9f757423b8ab11dc6cda573058"
},
"actual": "'`rigger.config.mjs` at bbbbc3aea38f4c8ceefde68115466fca28bf9599, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: the pinned `rigger.config.mjs` imports \"path\", a module that is not built in, and a pinned config is read alone'",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "0776fa1eb7011c043ba0687c3c7ef4701587de55bf5864e84a4490593480ff08"
}
}
}

exit 0
````

### `r3-04-gate-guard`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)" "--count" "1" "--replacement" "await read()" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "the gate script refuses a pinned config importing" "--timeout" "60"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "2e07621d0f067cad5191d5af922b552cbeae2425c4c461aca5249f710124ba1d"
}
},
"anchor": {
"text": "pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"beforeRunHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"afterRunHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"status": ""
},
"readBack": {
"bytes": 13190,
"sha256": "809353d763a3ad126b621fdfac6c3ee492927fc1b37ea194f1b97c8e6a6bcb4a"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex 8ae6ac42..9899f762 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -75,7 +75,7 @@ export async function defaultConfig(reads, repository) {\n   try {\n     writeFileSync(join(directory, CONFIG), text);\n     const read = () => consumerConfig(directory);\n-    loaded = pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read);\n+    loaded = await read();\n   } finally {\n     rmSync(directory, { recursive: true, force: true });\n   }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 10783,
"sha256": "21269c467eae31483602927997075711a3e745b03faf652988f7aa60f532ee7a"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871534
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "813d5f4b6b8282d7bf65458f73979a107f344ef910f140adae881feb8da06802"
},
"command": {
"bytes": 305,
"sha256": "1f4b828e4bbb2dc738d9b889c5f043998abe2c866f793de7188513715c5253ec"
},
"count": 1,
"tests": {
"bytes": 882,
"sha256": "b76f1e70c15aa5b278d2310e391af1610bff548ed053187d4035ee0161168cab"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the gate script refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs",
"error": {
"name": "AssertionError",
"message": "beside it: `rigger.config.mjs` could not be read: Cannot find module '<tmp-root>/T/rigger-proof-kRXdXk/run-IBGdne/rigger-suite.pRR0tF/rigger-gate-config-hUvQ7d/sibling.mjs' imported from <tmp-root>/T/rigger-proof-kRXdXk/run-IBGdne/rigger-suite.pRR0tF/rigger-gate-config-hUvQ7d/rigger.config.mjs, on the default branch, master at 29fa747b5c363cc3821047baec0721fa9a418551, pinned to 79671587cc107722400af235112091d779a5a56b",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 839,
"sha256": "1841940340289f28d975b3f51476be402f50c340e70643e7c54ad429ad54842f"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "739d7ee9a3b45caec21dd872f79ead67139d4f623bda3572e40a52c50207042d"
}
}
}

exit 0
````

### `r3-05-gate-process-guard`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)" "--count" "1" "--replacement" "await read()" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the gate script run as a process refuses" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "d547ade9dbc845747a57fd1c0368e3902611a98c3efb2958393dcf13cd6a30c2"
}
},
"anchor": {
"text": "pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"beforeRunHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"afterRunHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"status": ""
},
"readBack": {
"bytes": 13190,
"sha256": "809353d763a3ad126b621fdfac6c3ee492927fc1b37ea194f1b97c8e6a6bcb4a"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex 8ae6ac42..9899f762 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -75,7 +75,7 @@ export async function defaultConfig(reads, repository) {\n   try {\n     writeFileSync(join(directory, CONFIG), text);\n     const read = () => consumerConfig(directory);\n-    loaded = pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read);\n+    loaded = await read();\n   } finally {\n     rmSync(directory, { recursive: true, force: true });\n   }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 18408,
"sha256": "988c55d4ebd0f13338ae205759d96d19d81a40fe0800466f527badd845505989"
},
"stderr": {
"bytes": 287,
"sha256": "f3e7919c24d9c2d9eae61dda1569b7179b8fb06e1d63c202d9321d56f23bd491"
},
"process": {
"group": <pid>,
"started": 1797871563
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "dd337d57ccd519b3429b29b48e797f4bc9dba14ead42be82a31a1dc1175490fe"
},
"command": {
"bytes": 313,
"sha256": "51572f2a9d096227ea3cae5fc616da308f2d331afeb138cea32911626c12a384"
},
"count": 1,
"tests": {
"bytes": 881,
"sha256": "2b74ec36a240b1aee7aa1918cd4163130007031ef55d9993c818cbbfbab96b3a"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
"error": {
"name": "AssertionError",
"message": "# rigger/gate on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nrefused: `rigger.config.mjs` could not be read: Cannot find module '<tmp-root>/T/rigger-proof-BS6LGB/run-f3Epxz/rigger-suite.L7sZyB/rigger-gate-config-RaTZ02/sibling.mjs' imported from <tmp-root>/T/rigger-proof-BS6LGB/run-f3Epxz/rigger-suite.L7sZyB/rigger-gate-config-RaTZ02/rigger.config.mjs, on the default branch, main at 266701dcce45c157acd55c4ec67aee5f4f49e30c, pinned to d1951c4ee03c0165e7d347f7bc17bfe46d6f59f5\n{\"ts\":\"2026-12-21T16:46:24.477Z\",\"run\":\"196ef5d9-42ba-4b58-b007-98f8943b1fd1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":210.66537499999998,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T16:46:24.695Z\",\"run\":\"196ef5d9-42ba-4b58-b007-98f8943b1fd1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":217.619833,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T16:46:24.945Z\",\"run\":\"196ef5d9-42ba-4b58-b007-98f8943b1fd1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":249.504708,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T16:46:25.191Z\",\"run\":\"196ef5d9-42ba-4b58-b007-98f8943b1fd1\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":246.31441700000005,\"outcome\":\"ok\"}\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1694,
"sha256": "90a5c9288cbd6262ce8fa8a62f45b0283472a6490c695e4ecbfb3a9489be200d"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "a9284f933295ab5861c8e4b1f76db63d580aa1dcc16f2f667c0bf1d000aec5ba"
}
}
}

exit 0
````

### `r3-06-sweep-guard`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "copy === undefined ? await load() : await refusingImports(url, load)" "--count" "1" "--replacement" "await load()" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep refuses a pinned config importing" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "af0ab7fa22366c8e353fb2a47a67d62b3996e98241c37a335ec6174bbb446f1f"
}
},
"anchor": {
"text": "copy === undefined ? await load() : await refusingImports(url, load)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"beforeRunHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"afterRunHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"status": ""
},
"readBack": {
"bytes": 18142,
"sha256": "517bdbd46606134fbe16911a4b9d5452cf7af1dcbf5488f6180377e6357ac34c"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex b5c7ee1c..b499e522 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -304,7 +304,7 @@ async function main() {\n   const { url, copy } = await configUrl(resolve(configPath));\n   let unread;\n   const load = async () => (await import(url)).default;\n-  try { config = copy === undefined ? await load() : await refusingImports(url, load); } catch (error) { unread = error; }\n+  try { config = await load(); } catch (error) { unread = error; }\n   if (copy !== undefined) rmSync(copy, { recursive: true, force: true });\n   if (unread !== undefined) fail(`cannot read the config ${configPath}: ${unread.message}`);\n   const repo = config?.repo;\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 12111,
"sha256": "e5d010d17e3c97d355a6258e6dcaeac23f28ea9d1a4431640735ed6637718fa9"
},
"stderr": {
"bytes": 285,
"sha256": "45b8d53a18ec9239a869769ede3e0636945587a95e0bd4041d31c86c3bdcc473"
},
"process": {
"group": <pid>,
"started": 1797871618
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "a73c448e13c668e754cfe7fff872097b1dc97bc6b888bec4ccee9a382c6527e8"
},
"command": {
"bytes": 316,
"sha256": "2323a192a30bbc819b7b1d852621bb7bdaa3d615dc86b54c93184109ffaa05c7"
},
"count": 1,
"tests": {
"bytes": 1044,
"sha256": "02bede56b5335f28b50790ff0f0cc4e2becfd1faee600e8d97ad223edcbf0e30"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loading no file of the working tree, before any forge read or removal",
"error": {
"name": "AssertionError",
"message": "beside it: sweep: cannot read the config <tmp-root>/T/rigger-proof-28VzQ3/run-Rl3B70/rigger-suite.UG4ShF/sweep-pin-checkout-b3JxNt/checkout/rigger.config.mjs: Cannot find module '<tmp-root>/T/rigger-proof-28VzQ3/run-Rl3B70/rigger-suite.UG4ShF/sweep-pin-yE7ec8/sweep-config-a9tGME/sibling.mjs' imported from <tmp-root>/T/rigger-proof-28VzQ3/run-Rl3B70/rigger-suite.UG4ShF/sweep-pin-yE7ec8/sweep-config-a9tGME/rigger.config.mjs\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1101,
"sha256": "dc2451d0a50dd48504ebf999fbb7b33922a26ccb966192a40c11cecb05a2ef35"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "3750f0414c871e3f13b43a06282243448db29a9bd1467e2bfe5a70d75207f6d1"
}
}
}

exit 0
````

### `r3-07-init-pin`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/init.mjs" "--anchor" "{ path: CONFIG, content: fill(starter, { repo, project }) }," "--count" "1" "--replacement" "{ path: CONFIG, content: fill(starter, { repo, project }) }, { path: 'rigger.pin.json', content: '{}' }," "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "rigger init, run as it runs" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "484d7ae3e7cfd84c3a87dcf3ac9c23f15ed5bb2648de28740147a0fe06a6d490"
}
},
"anchor": {
"text": "{ path: CONFIG, content: fill(starter, { repo, project }) },",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "96f0b79b5cf4edba0178217db8b815b6e82f237aedd9823b79ae9ca9c1ce6e41",
"beforeRunHash": "96f0b79b5cf4edba0178217db8b815b6e82f237aedd9823b79ae9ca9c1ce6e41",
"afterRunHash": "96f0b79b5cf4edba0178217db8b815b6e82f237aedd9823b79ae9ca9c1ce6e41",
"status": ""
},
"readBack": {
"bytes": 20248,
"sha256": "48a9bb3d7c6b1c6f80beb40a71fa91b58fe07fb658a02321a604001d7c68802b"
},
"diff": "diff --git a/src/cli/init.mjs b/src/cli/init.mjs\nindex 28fd157e..4922bcac 100644\n--- a/src/cli/init.mjs\n+++ b/src/cli/init.mjs\n@@ -192,7 +192,7 @@ const fill = (starter, values) =>\n export function plan({ templates = TEMPLATES, repo, project, commit } = {}) {\n   const starter = readFileSync(join(templates, CONFIG), 'utf8');\n   return [\n-    { path: CONFIG, content: fill(starter, { repo, project }) },\n+    { path: CONFIG, content: fill(starter, { repo, project }) }, { path: 'rigger.pin.json', content: '{}' },\n     ...readdirSync(templates, { withFileTypes: true })\n       .filter((entry) => entry.isDirectory() && !HOST_TEMPLATES.has(entry.name) && (entry.name !== FORGE_TEMPLATES || commit !== undefined))\n       .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7241,
"sha256": "6b2f6e278fc8e912a4550f64ca7f7eeafe82f53709f76467a5da473049da9e14"
},
"stderr": {
"bytes": 287,
"sha256": "76a53e3f1e94af23125703fc79b4a54033e2d23e69b7c98f6dd19d96dab9176f"
},
"process": {
"group": <pid>,
"started": 1797871632
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "d2eb01a753cbd39e34919e7a5974860955ea01e910ba3fb1ff6c83c505962fc0"
},
"command": {
"bytes": 300,
"sha256": "1971f56ba4611edfcb3367c0e922e6d0152dd95b0e20bd670687b9f70f71ff24"
},
"count": 1,
"tests": {
"bytes": 828,
"sha256": "d551207abc428198658e4bc69010d7eb2782f285fd2f818bbbef21c37dbae4e7"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "rigger init, run as it runs at this head, with no starter argument, writes its one template into a repository holding no config and leaves no pin",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n\ntrue !== false\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 441,
"sha256": "0543700da449615060ba5433a5e6a803159f71b72a322e38d6898069977e44f0"
},
"actual": "true",
"expected": "false"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "4d9c5f122989daf6140bc7874645ff0782e729aa10f16c35da360b9931d42bd5"
}
}
}

exit 0
````

### `r3-08-layer-names`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "test/layer-boundaries.mjs" "--anchor" "IMPORT_GUARD.names.includes(entry.imported)" "--count" "1" "--replacement" "true" "--test" "test/layer-boundaries.test.mjs" "--test-name-pattern" "src/config/pin.mjs alone" "--timeout" "120"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "4b5b305e14ad5fd897b9e2252ce51fcb8d0ead34226e85a40c6e2dc0c8f91cdb"
}
},
"anchor": {
"text": "IMPORT_GUARD.names.includes(entry.imported)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "f326a5b3f145a7c383099e427373f4ed4c26e0c5d43162f880d41314d2abdd5e",
"beforeRunHash": "f326a5b3f145a7c383099e427373f4ed4c26e0c5d43162f880d41314d2abdd5e",
"afterRunHash": "f326a5b3f145a7c383099e427373f4ed4c26e0c5d43162f880d41314d2abdd5e",
"status": ""
},
"readBack": {
"bytes": 86586,
"sha256": "e8a2e01b7ecc50110db3b68b536298b654a30912d23487d76e40e8b812808b93"
},
"diff": "diff --git a/test/layer-boundaries.mjs b/test/layer-boundaries.mjs\nindex bed78d9d..814d4598 100644\n--- a/test/layer-boundaries.mjs\n+++ b/test/layer-boundaries.mjs\n@@ -1544,7 +1544,7 @@ export function boundaryReport(tree) {\n     }\n     const loaded = [...module.imports, ...[...module.exported.values()].filter((held) => held.from !== undefined), ...module.stars];\n     for (const entry of loaded) {\n-      if (LOADER_MODULES.includes(entry.from) && !(file === IMPORT_GUARD.file && module.imports.includes(entry) && IMPORT_GUARD.names.includes(entry.imported))) report(file, entry.line, 'the dynamic-import rule', `it imports \\`${entry.from}\\`, whose loaders bind modules this test cannot follow`);\n+      if (LOADER_MODULES.includes(entry.from) && !(file === IMPORT_GUARD.file && module.imports.includes(entry) && true)) report(file, entry.line, 'the dynamic-import rule', `it imports \\`${entry.from}\\`, whose loaders bind modules this test cannot follow`);\n     }\n \n     // Code built at run time or run in a worker imports and names what it likes, out of rules 7, 8\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7615,
"sha256": "b929e2705b0e14ddf4e78c64920ebcc560e9b4371502d6a6949a33bcde7a1011"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871642
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "f67ef86c6fb7ba1408b3142c29c10a9e7c949cbc621f0bb65a6a3b44101bff67"
},
"command": {
"bytes": 286,
"sha256": "b294c018fa49aaca3431743a016142df1df95705a9e0643617d82a3b5a521d43"
},
"count": 1,
"tests": {
"bytes": 776,
"sha256": "a864bcb9a24abd85c37d085a8c848eaeb3863797e228c1c8b2986fd44b6e9c74"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "src/config/pin.mjs alone may import isBuiltin and registerHooks from node:module, by name, and no other name or form of it",
"error": {
"name": "AssertionError",
"message": "expected src/config/pin.mjs to break the dynamic-import rule; the report says:\n(nothing)",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 620,
"sha256": "a2d20db5ad1a037b78656944ef8732fe00a44dcb347a753c6a7776f22aaaed4b"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "5ec2784357c33868690c282da2cdae4f9eb8844bc07273990affcca1711e6202"
}
}
}

exit 0
````

### `r3-09-layer-file`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "test/layer-boundaries.mjs" "--anchor" "file === IMPORT_GUARD.file && module.imports" "--count" "1" "--replacement" "module.imports" "--test" "test/layer-boundaries.test.mjs" "--test-name-pattern" "src/config/pin.mjs alone" "--timeout" "120"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "5077a94b147449f774f41eb67a58f9f2170c6841a846a7a82663bddf16194e39"
}
},
"anchor": {
"text": "file === IMPORT_GUARD.file && module.imports",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "f326a5b3f145a7c383099e427373f4ed4c26e0c5d43162f880d41314d2abdd5e",
"beforeRunHash": "f326a5b3f145a7c383099e427373f4ed4c26e0c5d43162f880d41314d2abdd5e",
"afterRunHash": "f326a5b3f145a7c383099e427373f4ed4c26e0c5d43162f880d41314d2abdd5e",
"status": ""
},
"readBack": {
"bytes": 86595,
"sha256": "c6bfaadbb08f437145304298cbf49cd4d859d1a7c27b2bd04ca23bfd4d50ba25"
},
"diff": "diff --git a/test/layer-boundaries.mjs b/test/layer-boundaries.mjs\nindex bed78d9d..082ece0c 100644\n--- a/test/layer-boundaries.mjs\n+++ b/test/layer-boundaries.mjs\n@@ -1544,7 +1544,7 @@ export function boundaryReport(tree) {\n     }\n     const loaded = [...module.imports, ...[...module.exported.values()].filter((held) => held.from !== undefined), ...module.stars];\n     for (const entry of loaded) {\n-      if (LOADER_MODULES.includes(entry.from) && !(file === IMPORT_GUARD.file && module.imports.includes(entry) && IMPORT_GUARD.names.includes(entry.imported))) report(file, entry.line, 'the dynamic-import rule', `it imports \\`${entry.from}\\`, whose loaders bind modules this test cannot follow`);\n+      if (LOADER_MODULES.includes(entry.from) && !(module.imports.includes(entry) && IMPORT_GUARD.names.includes(entry.imported))) report(file, entry.line, 'the dynamic-import rule', `it imports \\`${entry.from}\\`, whose loaders bind modules this test cannot follow`);\n     }\n \n     // Code built at run time or run in a worker imports and names what it likes, out of rules 7, 8\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7637,
"sha256": "1f191c862d5d82fcca7dbdb3818b408c5dffb0ede5a611a5334ac8133bb9224a"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871646
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "d1c07a1afb676ed2316497c02d772c816cc47d00fb42304c40c9b47ae69e9a0e"
},
"command": {
"bytes": 286,
"sha256": "b294c018fa49aaca3431743a016142df1df95705a9e0643617d82a3b5a521d43"
},
"count": 1,
"tests": {
"bytes": 776,
"sha256": "634a15695ac0278c0ddb01e1eb0b070eef49e8b5e911c3f0a5478d6425e3170c"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "src/config/pin.mjs alone may import isBuiltin and registerHooks from node:module, by name, and no other name or form of it",
"error": {
"name": "AssertionError",
"message": "expected src/workflow/load.mjs to break the dynamic-import rule; the report says:\n(nothing)",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 623,
"sha256": "6d92462f917cde3c2692300866b73750aa062199e78918f68077373662984f4f"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "0fe2d2fbd00c0b91481ad41e86067594848c901a3fc403991eb5dad968c5ac34"
}
}
}

exit 0
````

### `r3-10-network-confined`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "test/network-boundary.test.mjs" "--anchor" " || (builtin === 'node:module' && file !== 'src/config/pin.mjs')" "--count" "1" "--replacement" "" "--test" "test/network-boundary.test.mjs" "--test-name-pattern" "N1 admits node:module" "--timeout" "120"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "faf25bdef7a245f154f39c4921d5b3617b8e7f3f0df18f403d16ea4d908908e6"
}
},
"anchor": {
"text": " || (builtin === 'node:module' && file !== 'src/config/pin.mjs')",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "da566dc091b5dd05ecbf6487e837a70eaaf6bc301925254ea3f5823f13da5a94",
"beforeRunHash": "da566dc091b5dd05ecbf6487e837a70eaaf6bc301925254ea3f5823f13da5a94",
"afterRunHash": "da566dc091b5dd05ecbf6487e837a70eaaf6bc301925254ea3f5823f13da5a94",
"status": ""
},
"readBack": {
"bytes": 365675,
"sha256": "cb8442dc156abc938c3377921fa25c8654f950ea3b7e110363045021c915565e"
},
"diff": "diff --git a/test/network-boundary.test.mjs b/test/network-boundary.test.mjs\nindex 4773526e..96555048 100644\n--- a/test/network-boundary.test.mjs\n+++ b/test/network-boundary.test.mjs\n@@ -603,7 +603,7 @@ function networkReport(read, roots, sites = [], pins = []) {\n         // The Temporal SDK enters only through the adapter's own reviewed import declarations.\n         if (temporalImport(file, node, specifier, source)) continue;\n         const builtin = specifier.startsWith('node:') ? specifier : `node:${specifier}`;\n-        if (!BUILTINS.has(builtin) || (builtin === 'node:child_process' && file !== 'src/substrate/host.mjs') || (builtin === 'node:tls' && file !== TEMPORAL_SDK.adapter) || (builtin === 'node:module' && file !== 'src/config/pin.mjs')) {\n+        if (!BUILTINS.has(builtin) || (builtin === 'node:child_process' && file !== 'src/substrate/host.mjs') || (builtin === 'node:tls' && file !== TEMPORAL_SDK.adapter)) {\n           violations.push(`${file}:${node.loc.start.line} N1 refuses ${specifier}`);\n         }\n       }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 6397,
"sha256": "e80ac6634a2e7ca814de76a1303d7c4326d4f06fa230f074883ac47fdf7e007f"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871650
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "8db58e7ef423fabf7811e665656d9319b9959dfa800a8972e6f4842c2a364451"
},
"command": {
"bytes": 283,
"sha256": "03786e3586f7c27b7b069a95eb5d300945fffb31e97bcf88d42f1821c9916fc7"
},
"count": 1,
"tests": {
"bytes": 628,
"sha256": "0af91cf6ba867856604c03917e96556fa42203aea813c21b299a0bd68ec23031"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "N1 admits node:module in src/config/pin.mjs alone",
"error": {
"name": "AssertionError",
"message": "src/cli/doctor.mjs: ",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 405,
"sha256": "1249b69918366876c7743bc57a3d24fefe1915865e58016808791439209ed4db"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "cd8378390abbdbb1ad7a67241095d5c7669ce1d87b015ff86eb235a416848195"
}
}
}

exit 0
````

### `r3-11-verdict-exact`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "test/verdict-surface.test.mjs" "--anchor" "tree.get(file).slice(node.start, node.end) === \"import { isBuiltin, registerHooks } from 'node:module';\"" "--count" "1" "--replacement" "tree.get(file).slice(node.start, node.end).includes('node:module')" "--test" "test/verdict-surface.test.mjs" "--test-name-pattern" "the config pin's guard importing node:module" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "4a647a6ba195fe3b20e09dd734bce9bec975891ea331c70940bf98e47501976d"
}
},
"anchor": {
"text": "tree.get(file).slice(node.start, node.end) === \"import { isBuiltin, registerHooks } from 'node:module';\"",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "f09a9813e03a18e08864eac2f67f2aa1f90c7853d54b7c6d2c3486a6e6106b34",
"beforeRunHash": "f09a9813e03a18e08864eac2f67f2aa1f90c7853d54b7c6d2c3486a6e6106b34",
"afterRunHash": "f09a9813e03a18e08864eac2f67f2aa1f90c7853d54b7c6d2c3486a6e6106b34",
"status": ""
},
"readBack": {
"bytes": 40028,
"sha256": "28aff88acadf778a985948a86698836e315c4f4fc941525d2f7b4fd8fa16b7e7"
},
"diff": "diff --git a/test/verdict-surface.test.mjs b/test/verdict-surface.test.mjs\nindex 909e5466..219187bc 100644\n--- a/test/verdict-surface.test.mjs\n+++ b/test/verdict-surface.test.mjs\n@@ -232,7 +232,7 @@ function imports(file, tree, target) {\n       // certificate authorities; only the Temporal adapter imports them.\n       if (file === TEMPORAL_SDK.adapter && (TEMPORAL_SDK.packages.includes(specifier) || specifier === 'node:tls')) return false;\n       if (activityImport(file, tree.get(file), node)) return false;\n-      if (file === 'src/config/pin.mjs' && tree.get(file).slice(node.start, node.end) === \"import { isBuiltin, registerHooks } from 'node:module';\") return false;\n+      if (file === 'src/config/pin.mjs' && tree.get(file).slice(node.start, node.end).includes('node:module')) return false;\n       if ((found === undefined || found.protocol === 'node:') && isBuiltin(specifier)) return !INERT_BUILTINS.includes(specifier.replace(/^node:/, ''));\n       return true;\n     });\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7256,
"sha256": "e80ff4940d25471bbdad5460f2f67787b0b68a8a401d645011be0813a9f41110"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871657
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "e6ff7744b68d75928d40ce5520fd3981bf922f303de62ebdd8b1e9a1fb8b4d99"
},
"command": {
"bytes": 305,
"sha256": "3f641da68ff80e3d83c92e61fc6cc7f3232a5a4de0ced59e9d5f348af5487b91"
},
"count": 1,
"tests": {
"bytes": 861,
"sha256": "81cf455f1048440ed82272204add310793be2ab872e8de7d5dfe8fac322bd739"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the config pin's guard importing node:module by any statement but its one reviewed import is named by the check above, and so is any other module importing node:module",
"error": {
"name": "AssertionError",
"message": "import { registerHooks, isBuiltin } from 'node:module';",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 439,
"sha256": "0b97fb1e73db159186b9edd4244009c7e6e1f489bc519ae0c89176a875740f9e"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "992e478500184f359941b9c1059c759f45a104fdeadfeccee85744154d82f987"
}
}
}

exit 0
````

### `r3-12-verdict-file`

Superseded by `r3-12b-verdict-file`, because its test was tightened at 9d6d3256, and removed in round 6 so that the entry stays under the push
hook's 500 000 bytes. Its status was `survived`.

### `r3-12b-verdict-file`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "test/verdict-surface.test.mjs" "--anchor" "if (file === 'src/config/pin.mjs' && tree.get(file)" "--count" "1" "--replacement" "if (tree.get(file)" "--test" "test/verdict-surface.test.mjs" "--test-name-pattern" "the config pin.s guard importing node:module" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "9d6d3256fb84aa7681354983cda89aa49178ed93",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "e3b7858ca390a7d344dbf4ebedfec278ddfded4832372f483229e2156efba5c9"
}
},
"anchor": {
"text": "if (file === 'src/config/pin.mjs' && tree.get(file)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "1588404e31f1b9eb8fe8a02f9d691c031001318cb11da4023630fc6b2ddc61ce",
"beforeRunHash": "1588404e31f1b9eb8fe8a02f9d691c031001318cb11da4023630fc6b2ddc61ce",
"afterRunHash": "1588404e31f1b9eb8fe8a02f9d691c031001318cb11da4023630fc6b2ddc61ce",
"status": ""
},
"readBack": {
"bytes": 40276,
"sha256": "2edd3422f9072fdd8f5db162f24b101ac90e50f3d2e0268c61231060c76618d0"
},
"diff": "diff --git a/test/verdict-surface.test.mjs b/test/verdict-surface.test.mjs\nindex d46fcd48..b803f992 100644\n--- a/test/verdict-surface.test.mjs\n+++ b/test/verdict-surface.test.mjs\n@@ -232,7 +232,7 @@ function imports(file, tree, target) {\n       // certificate authorities; only the Temporal adapter imports them.\n       if (file === TEMPORAL_SDK.adapter && (TEMPORAL_SDK.packages.includes(specifier) || specifier === 'node:tls')) return false;\n       if (activityImport(file, tree.get(file), node)) return false;\n-      if (file === 'src/config/pin.mjs' && tree.get(file).slice(node.start, node.end) === \"import { isBuiltin, registerHooks } from 'node:module';\") return false;\n+      if (tree.get(file).slice(node.start, node.end) === \"import { isBuiltin, registerHooks } from 'node:module';\") return false;\n       if ((found === undefined || found.protocol === 'node:') && isBuiltin(specifier)) return !INERT_BUILTINS.includes(specifier.replace(/^node:/, ''));\n       return true;\n     });\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7335,
"sha256": "d77a61582bd324a64b99739648b69151853be6cc90374a8ad4624d3d76926a14"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797880477
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "d9f4018824b6c788a3a51cd0cf88ed43207ea0327c0ecc5f9674833b259f53fe"
},
"command": {
"bytes": 305,
"sha256": "1cbc9750742602c72fe4dd14e0c432c2169b50a9b1d5ec3fdc880e0910c03c25"
},
"count": 1,
"tests": {
"bytes": 864,
"sha256": "830aeb958305aef596592bfc714a965573897d46b8ff0c01ea0ca3584ac8ce29"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the config pin's guard importing node:module by any statement but its one reviewed import is named by the check above, and so is any other module importing node:module",
"error": {
"name": "AssertionError",
"message": "the import check admits the reviewed statement in another module",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 448,
"sha256": "0addb1a0696b6eea2f2d5515cb486af6793f129806ce5784d569eb9877999a74"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "bb61065441b029c8a31b2871de3c597e3858cfed83fba77acb0f4d6698889bbb"
}
}
}

exit 0
````

### `r3-20b-proof-diff-deterministic`

Superseded by `r5-20-proof-diff-deterministic`, run over the same file at ed87fdae, and removed in round 5 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### `r3-21-proof-diff-host`

Superseded by `r5-21-proof-diff-host`, run over the same file at ed87fdae, and removed in round 5 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### `r3-22-proof-diff-network`

````text
$ npm "run" "-s" "proof:diff" "--" "test/network-boundary.test.mjs" "--timeout" "600"
{
"tool": "proof:diff",
"head": "d530057e3ce5ee45babb9e2669fe64b6f99bceb2",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"runs": {
"base": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 39239,
"sha256": "a549a600f1b358a7ffdfd39eff66ecba8d2c0b374956854faacecadddc3c21ae"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871685
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "5e679c87d5fa355e17f3bac27ced952318ef6d5023eac8a2a93d8d6ddc6ce3a6"
},
"command": [
"sh",
"test/suite.sh",
"--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"test/network-boundary.test.mjs"
],
"count": 15,
"tests": {
"bytes": 10293,
"sha256": "3556d7258f01b5603413f912303bd5d480fecfb6c8612ca557cc6252b51df3c9"
},
"fileVerdicts": [],
"events": [],
"status": "pass"
},
"head": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 39238,
"sha256": "803a2a2fdccc09429c19ecb5523daa03d60dd5dfad58b37b734a5f48d83403d9"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797871707
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "aed7db40f0bbdaa1d51e4eee2af8e574607bf672b5b761a613c11a4a6708c126"
},
"command": [
"sh",
"test/suite.sh",
"--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"test/network-boundary.test.mjs"
],
"count": 15,
"tests": {
"bytes": 10295,
"sha256": "696d149ed0aa38532001698a270622f4fc63f5392d214c3524c355eba3d3db98"
},
"fileVerdicts": [],
"events": [],
"status": "pass"
}
},
"tests": [
{
"name": "P1 to P9: unreviewed mentions are refused in every static name form on their cooked value",
"identity": {
"bytes": 177,
"sha256": "203f600bf5bb7728c6a3ddcfde845390a08bd3ab3dc459ca10dd9e726e3d913b"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "P7: reviewed wrapper calls reach a fixed point and retain static import identity",
"identity": {
"bytes": 169,
"sha256": "2f1844effaf268212c33487d28e067d8534b4516b1c7d6c2716f70ea0ca3af54"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "P reviewed lines: only the exact text and independently counted mentions are admitted",
"identity": {
"bytes": 175,
"sha256": "5f73b908e48e099b3a2ef2d0bcd4c2b244b23028aaf23f4c79f6b0693ef72002"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "P missing entries: a reviewed line absent from the closure refuses its inventory entry",
"identity": {
"bytes": 176,
"sha256": "2df1210a1526dc072f3c699ad110b58a45844b47e7283026ebef869831134977"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "P duplicate lines: each inventory entry admits exactly one source occurrence",
"identity": {
"bytes": 166,
"sha256": "0c8eeb16a452e07f37a66640d1bb76d97cb62405524a0627433626e6e5fbe5a7"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "P changed lines: changing one character of a reviewed source line is refused",
"identity": {
"bytes": 166,
"sha256": "25a75eabf3a928aedc628b75d9929305c1bff6af3bc671342f57cfbcf080ae14"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "N1 and N2: the closure refuses unlisted built-ins through imports, re-exports and literal imports",
"identity": {
"bytes": 187,
"sha256": "5fa7f935fa9426ff941dd1f871650fb76e3a38bf7b4b26f843463878d9d622a3"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "N1 admits node:module in src/config/pin.mjs alone",
"identity": {
"bytes": 139,
"sha256": "6c3c97da7b2fe2c6d5a854263d7a5b3fd2a7d383f0f2309a01c6fa2a6a1f8bb5"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "P8: only listed literal process members may receive the engine object",
"identity": {
"bytes": 159,
"sha256": "6528d210fc1eeed5fba731b1e5d128f4daf1fa5dd240334223d0c11ebcadbd8b"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "N3 to N6: the guard refuses unreviewed imports, globals, loaders and code generation by site",
"identity": {
"bytes": 182,
"sha256": "3984feaa92c6cdba23091f76b5a86c71acd80043835ebb6fbb0fad732d743281"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "N11: consumerConfig loads only the target config outside the guarded closure",
"identity": {
"bytes": 166,
"sha256": "8cc16fb0e3280546ce835a8758ffecb868053168739d742a915684d96bd367ee"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the real entry-point closure admits only the reviewed network boundaries",
"identity": {
"bytes": 162,
"sha256": "3eec3c5f19ce76091588c1dff445bdba7fa3955f77f89599102178cfb02087f5"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "N8: every process-starting inventory entry declares only programs in the closed set",
"identity": {
"bytes": 173,
"sha256": "a37f51681cfae192be0fa2cd6a2b1e35701cf14a972607dac3df03600e45bfe4"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "S1 to S28: the card fixtures are refused at their added or changed source lines",
"identity": {
"bytes": 170,
"sha256": "7b84ce00694b1a48523a9d351a66a7ec7abf39702b1e8628c4334343952b697f"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the Temporal SDK's client and NativeConnection are refused in any production module but the Temporal adapter, naming the module",
"identity": {
"bytes": 218,
"sha256": "413c97d64ecc3ab0d25f5f2c719bdf582b0f44438bfdb502c5998eb433e99d11"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
}
]
}

exit 0
````

### `r3-23b-proof-diff-verdict-surface`

````text
$ npm "run" "-s" "proof:diff" "--" "test/verdict-surface.test.mjs" "--timeout" "600"
{
"tool": "proof:diff",
"head": "9d6d3256fb84aa7681354983cda89aa49178ed93",
"base": "6d28379cef79611ebc99106f55f4ececafbc5294",
"dependencyChanges": [],
"runs": {
"base": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 56935,
"sha256": "7e36d8dca0b818233219480aeafeb1eb6484771efb3f48b5edf92ee0bccdd58e"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797880496
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "fb827b52c2a6228abe61b9b65e530388fc8251929d17132df83c26fd5fd77bc2"
},
"command": [
"sh",
"test/suite.sh",
"--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"test/verdict-surface.test.mjs"
],
"count": 20,
"tests": {
"bytes": 15970,
"sha256": "e65ba4b8abf29eed56460b9149d528fe3bdd9b2ed36cb94f865a5800776b1185"
},
"fileVerdicts": [],
"events": [],
"status": "fail"
},
"head": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 54983,
"sha256": "228b5d06182d80e0f43f23c4cf9b54241345f9872fad7d23f80c4bd54dc0ccfd"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797880518
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "b53de3e01d19d869f538e097c5dbe7e5d936219774e02609a8dc4a19bb2fe61b"
},
"command": [
"sh",
"test/suite.sh",
"--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"test/verdict-surface.test.mjs"
],
"count": 20,
"tests": {
"bytes": 15110,
"sha256": "63329c32a2c96d83a3ec03b3dd79705199810198df4cf7ea5cda2209fbe25510"
},
"fileVerdicts": [],
"events": [],
"status": "pass"
}
},
"tests": [
{
"name": "no module under src/ but src/cli/verbs.mjs imports the verdict verb's module",
"identity": {
"bytes": 164,
"sha256": "5658b4530f185093dff0ebd0aede44cc11f12880bf8325da6637cf13d4238827"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a module under src/ importing the verdict verb, by a static import, a re-export or a dynamic import(), is named by the check above",
"identity": {
"bytes": 218,
"sha256": "99b7d88c32783a0f6677b24255d3615cbdef21de7ce80d888c144524ffa05325"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a module under src/ importing the verdict verb through a specifier built at run time, or one the check cannot read, is named by the check above",
"identity": {
"bytes": 231,
"sha256": "2d1d3409897f6f4bbd42fae1fd268f31c5e1bfd00690b3b7a0901466b1d7d817"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the verdict verb's module importing itself is named by the check above",
"identity": {
"bytes": 158,
"sha256": "7e83d9b5d7dc7e10aa3947a675de4ac5b9be0cb1cb4108982c2215e891e05d04"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a module under src/ importing the verdict verb by a specifier carrying a query, a fragment, an escape or a file URL is named by the check above",
"identity": {
"bytes": 231,
"sha256": "4274696c7094593ab851902daf62b92faf3548fe578ad4018365cf9e1833c8dc"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a module under src/ importing the verdict verb by any spelling Node resolves to it, a scheme in any case, a URL with a host, an absolute path or a data: URL importing it, is named by the check above",
"identity": {
"bytes": 286,
"sha256": "fa13dc1966f61c33dcb39dbda95beda2925bea580cd136c3a67e24f451174313"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a module under src/ importing the verdict verb through a symbolic link to it is named by the check above, and so is one naming another host, which the rules cannot resolve",
"identity": {
"bytes": 259,
"sha256": "3932ff0eefbd78655529273bbf2c8e491d9c8d41b3006e1bdbf3bd1792f7dee0"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a module under src/ importing anything the check cannot prove is a module other than the verb, a data: URL in any spelling, another scheme or a bare specifier that is no builtin, is named by the check above",
"identity": {
"bytes": 294,
"sha256": "52e581d58607db512a740a2315267dbe35a19e5b6c777f13bfb9a1c9b532b123"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "doctor's config load is admitted only while it can load nothing but a file named rigger.config.mjs",
"identity": {
"bytes": 186,
"sha256": "c15c22ff470d2825f870e7529ad6248e8895466d261255739a9c01528792309d"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "every route by which a judge made a module under src/ import the verb past the check, rounds 1 to 6, is named by the check above",
"identity": {
"bytes": 216,
"sha256": "a8c848658824389728f64b473636495c72bafdd99dd83b5741f5d3699ebd9669"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a module under src/ using any route Node 26 gives it to run code it names, besides import, is named by the check above",
"identity": {
"bytes": 206,
"sha256": "e4ca564904b4a200c01b89947e6de5e93b49d7223ecbedff22cd7452ed6aa741"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "rule 5 admits the verdict verb by its path, to the repository-write side alone",
"identity": {
"bytes": 166,
"sha256": "9a8a83d57b08c00ea6c94c8646a3c0641c973f61e5ce09ca1c8b656b09165dc4"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "`rigger --help` lists verdict with the text it had before the verb landed",
"identity": {
"bytes": 161,
"sha256": "45d2fe093acb2d97d2c20908bbc0a2070b392fe3303481a78e3874467466da92"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "`rigger verdict` no longer answers \"not yet implemented\"",
"identity": {
"bytes": 146,
"sha256": "77ae8c9d28337a0c20253c21ea6b328bc8212575ed657a5f3c67ae1ebaff4a41"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "src/cli/verdict.mjs reads no environment variable",
"identity": {
"bytes": 137,
"sha256": "0059ba9223795ee33c697e6c8ec0209e0837e091e3de415aae6a7096207cd8d4"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "src/cli/verdict.mjs takes no option but the words after the verb, and reads no config key but the repository",
"identity": {
"bytes": 196,
"sha256": "c7af0ee4b96b3ba8282e06409e3915ac4311be611217b48517b582ce9cc97b5b"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "no environment variable a session or a scheduler sets lets the verb post a piped y without asking",
"identity": {
"bytes": 185,
"sha256": "f02418aa7598582400492a947b51966412d55875f0dcf72df8d9170694902b6b"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the Temporal adapter importing the verdict verb is named by the check above, and so is any other module importing the Temporal SDK",
"identity": {
"bytes": 218,
"sha256": "a9039553e17cfc8f1e64c0c059817ac3b20f84e28dd62fe65562050a86cfb79b"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the config pin's guard importing node:module by any statement but its one reviewed import is named by the check above, and so is any other module importing node:module",
"identity": {
"bytes": 255,
"sha256": "dd71bee9a6019d0ef0f37d87826fb718be9b0d60fc09e4618aeb1da60885986c"
},
"base": "no verdict",
"head": "pass",
"baseReason": "testCodeFailure: TypeError : Cannot read properties of undefined (reading 'includes')",
"status": "no verdict at the base"
},
{
"name": "the activity boundary naming the Temporal activity package by any import but its one reviewed line is named by the check above",
"identity": {
"bytes": 214,
"sha256": "b86db466799af6110fed4f4b9d64237c42394c4d573712e81734d43889092661"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
}
]
}

exit 0
````

### Round 4: red, then green

Round 4's runs are on 2026-12-21, on the same host and versions. Through the suite slot, before any
production change: `node --test --test-name-pattern="every reader of a pinned config|the sweep reads|an
object store the environment names" test/config-pin-readers.test.mjs`. The override in `settings/` read
`settings/rigger.config.mjs` and refused. The sweep read the commit through the inherited alternate.
The table passed: under PV-U88 the guard already met the narrowed row. The test lines, the summary and
the two assertion messages:

````text
✔ the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says (1576.912ms)
✖ the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, at that repository's top level wherever in it the file is, whatever a replacement ref or an inherited git variable says (1933.515625ms)
✔ the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin (700.227333ms)
✔ every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static (26655.041416ms)
✖ the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal (936.481166ms)
ℹ tests 5
ℹ pass 3
ℹ fail 2
✖ failing tests:
  AssertionError [ERR_ASSERTION]: sweep: `rigger.pin.json` names the commit 376f5799c99cbcf651fb47215d887f928eed6677, which holds no `rigger.config.mjs`
  AssertionError [ERR_ASSERTION]: an inherited alternate
````

After the fix, the affected deterministic files: `node --test` over `test/config-pin.test.mjs`,
`test/coordinator-sweep-decisions.test.mjs`, `test/layer-boundaries.test.mjs`,
`test/network-boundary.test.mjs`, `test/verdict-surface.test.mjs` and `test/gate-check.test.mjs`:

````text
ℹ tests 208
ℹ pass 208
ℹ fail 0
````

### Round 4: the commit hooks at 6ebfccd8

The first attempt was refused by `test/git-environment.test.mjs`'s `every git this repository spawns is
handed an environment the call names`. The new alternate test spawned `git cat-file` without
`gitEnvironment()`, and now passes it. The second attempt was refused by the same
`test/verb-facts.test.mjs` timeout as round 3, at load averages near 50. The third passed:

````text
ℹ tests 7314
ℹ suites 0
ℹ pass 7309
ℹ fail 1
ℹ cancelled 2
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 832647.546875
````
````text
ℹ tests 7314
ℹ suites 0
ℹ pass 7312
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 562181.196875
````

### Round 4: the fourth merge of `main`, da6352b2

`main` conflicted with this branch in three files:
- `test/network-boundary.test.mjs`: `main` admitted `node:http` for `src/substrate/confirmation.mjs` in the same `BUILTINS`
  list and refusal condition that hold this card's `node:module`;
- `test/verdict-surface.test.mjs`: `main` added a test in the same place as this card's;
- `docs/derived/test-matrix.md`.

Both sides are kept, and the matrix is regenerated (`npm run matrix`, then `npm run matrix:check`).
`main` left `test/suite.sh` unchanged, so the `ci.yml` pin stands. The two merged test files, run alone:

````text
ℹ tests 36
ℹ pass 36
ℹ fail 0
````

The first commit hook was refused by the same `test/verb-facts.test.mjs` timeout, at load averages near 35. Its
subtests `judges / move` and `judges / label` are listed under it. The second hook passed:

````text
✖ run names every refused escalation write at an attempt or the judges and pulls the card once (60003.389667ms)
✖ judges / label (10142.955125ms)
ℹ tests 7372
ℹ pass 7367
ℹ fail 1
ℹ todo 2
✖ judges / move (6309.086375ms)
````

````text
ℹ tests 7372
ℹ pass 7370
ℹ fail 0
ℹ todo 2
````

### Round 4: host files at 6ebfccd8

Superseded by round 5's run of the same files at ed87fdae, and removed in round 5 so that the entry stays
under the push hook's 500 000 bytes. Its summary:

````text
ℹ tests 49
ℹ pass 49
ℹ fail 0
````

### Round 4: searches

The fault classes are: a pinned read made from a directory other than the repository's top level, or
through an inherited object store; a doctor identity test fixing punctuation; and a live sweep test that
excludes the pinned repo without requiring the live one.

- `pinnedText` has two callers. Doctor runs it with `-C target`, the checkout's top level. The sweep runs
  it from the override's directory, which `--full-tree` now makes irrelevant to the path read.
- The punctuation search finds nothing.
- The repo search finds line 291, in `assertSweptPinned`. That assertion also requires both entries
  removed and a query for `--head pinned-7`, which the fake forge answers only for `pinned/repo`.

````text
$ git grep -n "pinnedText(" -- src scripts tools .github/scripts
src/cli/doctor.mjs:479:    const read = await pinnedText(commit, CONFIG, (args) => gitAnswer(['-C', target, ...args], options));
src/config/pin.mjs:45:export async function pinnedText(commit, path, git) {
tools/coordinator/sweep.mjs:293:  const read = await pinnedText(commit, 'rigger.config.mjs', git);

$ git grep -nE 'validated the live config\$|endsWith\(.validated the config at' -- test
(exit 1)

$ git grep -nE "ghCalls\(w\)\.(every|some)\(\(call\) => !?call\.includes\('(live|pinned)/repo'\)" -- test
test/config-pin-readers.test.mjs:291:  assert.ok(ghCalls(w).length > 0 && ghCalls(w).every((call) => !call.includes('live/repo')), ghCalls(w).join('\n'));
test/config-pin-readers.test.mjs:329:  assert.ok(ghCalls(w).length > 0 && ghCalls(w).every((call) => !call.includes('pinned/repo')), ghCalls(w).join('\n'));
test/config-pin-readers.test.mjs:331:  assert.ok(ghCalls(w).every((call) => call.includes('live/repo')), ghCalls(w).join('\n'));
````

### Round 4: receipts and proof diffs

Run in order through the suite slot at 6ebfccd8. Every new or changed test in both files gives "no
verdict at the base".

| receipt | mutation | status |
|---|---|---|
| `r4-01-top-level` | the pinned read lists the path relative to git's directory | killed |
| `r4-02-sweep-alternates` | the sweep's pinned read keeps the inherited alternate | killed |
| `r4-03-sweep-live-repo` | the sweep names another repo on every live read | killed |
| `r4-04-doctor-identity` | `doctor`'s line drops what it validated | killed |
| `r4-05-doctor-punctuation` | `doctor`'s line ends in a full stop | survived, as it should |
| `r4-06-table-plan-guard` | `pinnedConfig` imports unguarded | killed |
| `r4-07-table-gate-guard` | the gate's pinned read imports unguarded | killed |
| `r4-08-table-sweep-guard` | the sweep's pinned import unguarded | killed |

### `r4-01-top-level`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "'ls-tree', '--full-tree', '-z'" "--count" "1" "--replacement" "'ls-tree', '-z'" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep reads the config RIGGER_CONFIG" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "6ebfccd89bb3f92a13d3602a01b8055888a0a24b",
"base": "c6dac3a7726aa27322db0ccc7a7bc74837c59b21",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "7d712d19389dd0ce815bca2f6489bc87674a873fae1bb270772802133dbbb3b6"
}
},
"anchor": {
"text": "'ls-tree', '--full-tree', '-z'",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "bd243ce0a36fc181d57701e9a3d1d6ceb1455a74f3dcefad45497bc367a4be76",
"beforeRunHash": "bd243ce0a36fc181d57701e9a3d1d6ceb1455a74f3dcefad45497bc367a4be76",
"afterRunHash": "bd243ce0a36fc181d57701e9a3d1d6ceb1455a74f3dcefad45497bc367a4be76",
"status": ""
},
"readBack": {
"bytes": 4441,
"sha256": "47348eea3ccf46fce8f809c8ab355d7a8cb1c0d8ac030e13712d806df731248b"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex fb0ab1e4..2408544b 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -48,7 +48,7 @@ export async function pinnedText(commit, path, git) {\n   const kind = await reading('cat-file', '-t', commit);\n   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n   if (kind.stdout.trim() !== 'commit') return { problem: `${named}, which is a ${kind.stdout.trim()} and not a commit` };\n-  const listed = await reading('ls-tree', '--full-tree', '-z', commit, '--', path);\n+  const listed = await reading('ls-tree', '-z', commit, '--', path);\n   if (listed.why !== undefined) return { problem: `${named}, whose tree cannot be read here: ${listed.why}` };\n   if (listed.stdout === '') return { problem: `${named}, which holds no \\`${path}\\`` };\n   const object = listed.stdout.split('\\t')[0].split(' ')[2];\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8673,
"sha256": "444bc434e1fc256a7d7a59b683cdb2115933d10fbd16d1a2b5e7e8ada2b2f9c4"
},
"stderr": {
"bytes": 287,
"sha256": "65f972598079dba6b205529ad1205f33c877a32b1d369231341801cb5c319694"
},
"process": {
"group": <pid>,
"started": 1797896667
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "8e387777d4061bdc350bf4c01c765a59bacac0db110ed1f64678b0b24de0c805"
},
"command": {
"bytes": 313,
"sha256": "9c70fc5eca1b678c9a4af407e326ab08f1949cdd92218f58770ac1dbc2964aae"
},
"count": 1,
"tests": {
"bytes": 1041,
"sha256": "6641be807cc510bf594b98a56631e6ae67b180701e5af6be8255819a1e2bb138"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, at that repository's top level wherever in it the file is, whatever a replacement ref or an inherited git variable says",
"error": {
"name": "AssertionError",
"message": "sweep: `rigger.pin.json` names the commit 811ce742efda65b8524339196f5ae5fb02dd7570, which holds no `rigger.config.mjs`\n\n\n2 !== 0\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 671,
"sha256": "9501625d10c79fe756b20b9c8a25a87e715aaf938106ce6f62e91a64ac7d7e1e"
},
"actual": "2",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "3c0319ec4004a6013733286fcaec033c6b45a88d5058496abc1771ddcd43ad9e"
}
}
}

exit 0
````

### `r4-02-sweep-alternates`

Superseded by `r5-04-sweep-alternate`, because its mutation edits the sweep's own strip, which round 5 removed, and removed in round 6 so that the entry stays under the push
hook's 500 000 bytes. Its status was `killed`.

### `r4-03-sweep-live-repo`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "const repo = config?.repo;" "--count" "1" "--replacement" "const repo = copy === undefined ? 'wrong/repo' : config?.repo;" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep reads the file" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "6ebfccd89bb3f92a13d3602a01b8055888a0a24b",
"base": "c6dac3a7726aa27322db0ccc7a7bc74837c59b21",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "40389c27a9d6358b301dcba86554a34f933e7988b66156ecaead9347d5ced515"
}
},
"anchor": {
"text": "const repo = config?.repo;",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "6918a97022a1a19df245a6de2a07902f9de1d56a59d7bf3190f82b0e3143cd3b",
"beforeRunHash": "6918a97022a1a19df245a6de2a07902f9de1d56a59d7bf3190f82b0e3143cd3b",
"afterRunHash": "6918a97022a1a19df245a6de2a07902f9de1d56a59d7bf3190f82b0e3143cd3b",
"status": ""
},
"readBack": {
"bytes": 18617,
"sha256": "21f5482d2cd97ce5043329f8d0ee81c356a37e4cbc77ff06d3629b4c69b8f567"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex d252cdef..5bf10808 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -311,7 +311,7 @@ async function main() {\n   try { config = copy === undefined ? await load() : await refusingImports(url, load); } catch (error) { unread = error; }\n   if (copy !== undefined) rmSync(copy, { recursive: true, force: true });\n   if (unread !== undefined) fail(`cannot read the config ${configPath}: ${unread.message}`);\n-  const repo = config?.repo;\n+  const repo = copy === undefined ? 'wrong/repo' : config?.repo;\n   const topic = config?.worktrees?.topic;\n   if (typeof repo !== 'string' || !repo) fail(`the config ${configPath} names no repo`);\n   if (typeof topic !== 'string' || !topic.includes('{number}')) fail(`the config ${configPath} names no worktrees.topic holding {number}`);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7527,
"sha256": "044a3d0e128eee4508c81776fe434c1bae4af3b19b6baac2db55eb4e857362a8"
},
"stderr": {
"bytes": 287,
"sha256": "bde044df291319213c1a18054d9c5ef3c3626508015ab0a104b63bc8dc89feee"
},
"process": {
"group": <pid>,
"started": 1797896699
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "193c0e509ccbf495bae016d9e8c638f2c581429b76868d2f0b1d71a9a9993be1"
},
"command": {
"bytes": 297,
"sha256": "e18d70f9b7933ecfac37571ec822c820753ffb2d472d1d1036939e7625fa0b23"
},
"count": 1,
"tests": {
"bytes": 706,
"sha256": "b7640d57b67152b8b1f2e5c499ff1abe8af9a55654c51456fa70944ff635bf1d"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
"error": {
"name": "AssertionError",
"message": "pr list -R wrong/repo --head live-7 --state all --json number,state --limit 1000\npr view 12 -R wrong/repo --json state --jq .state",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 517,
"sha256": "f2c2ad5a3071bf7ee899ba3245cc2208dee1528fc303cf388b30f716fb1ea4a9"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "417037c69125ef54cc63b4ae38e6aecbb7183a3652bb996728faa54c59f7386f"
}
}
}

exit 0
````

### `r4-04-doctor-identity`

Superseded by `r6-04-doctor-identity`, because the doctor tests it ran were rewritten in round 6, and removed in round 6 so that the entry stays under the push
hook's 500 000 bytes. Its status was `killed`.

### `r4-05-doctor-punctuation`

Superseded by `r6-03-doctor-capital`, because the doctor tests it ran were rewritten in round 6, and removed in round 6 so that the entry stays under the push
hook's 500 000 bytes. Its status was `survived`.

### `r4-06-table-plan-guard`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory))" "--count" "1" "--replacement" "await consumerConfig(directory)" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "every reader of a pinned config" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "6ebfccd89bb3f92a13d3602a01b8055888a0a24b",
"base": "c6dac3a7726aa27322db0ccc7a7bc74837c59b21",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "19d64fa1d3993d9d2f5b5973a93b6b738531d562c96713db2dcadf1c0061263e"
}
},
"anchor": {
"text": "await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory))",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"beforeRunHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"afterRunHash": "329e399d7ee201f5d9c162ea8ca3271e170d73e669957a57e0d752c2a36701cf",
"status": ""
},
"readBack": {
"bytes": 56513,
"sha256": "530ad5fbeb9345bc8d061b9effc1c00812d0be87070e446949cd6a865aa55bfb"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 5e4bb6a4..4a04fc38 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -481,7 +481,7 @@ async function pinnedConfig(target, pin, options) {\n     const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));\n     try {\n       writeFileSync(join(directory, CONFIG), read.text);\n-      held.set(kept, await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory)));\n+      held.set(kept, await consumerConfig(directory));\n     } finally {\n       rmSync(directory, { recursive: true, force: true });\n     }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8390,
"sha256": "7c3d4432e8261aedfdac5631dc66f29950ddc4868b3cdd2931b341bb132d7ff0"
},
"stderr": {
"bytes": 287,
"sha256": "c09691f11993feeb821a2af0adbdcfb801f44e58c5e8a3672c61dd153a8883f0"
},
"process": {
"group": <pid>,
"started": 1797896748
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "831839b617ff3bc67161f9ae80105ceb60f176d76c54b4532b53a00e84f7f666"
},
"command": {
"bytes": 304,
"sha256": "7c507ac5734b9c3f9c47c4af1645334f6851997a64a510d04e13c4347ac89169"
},
"count": 1,
"tests": {
"bytes": 1159,
"sha256": "b91bd265fbca28d1b8b3ac8cce5b6c8422c4e2a07b7e850d64304bac0aa94cfc"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"error": {
"name": "AssertionError",
"message": "rigger plan, static import, parent-relative: rigger plan: from board 3, nothing would be pulled\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 483,
"sha256": "4758aa4ff14cc21e42d17f14ce1456a0f65673d4b40c1d3dffc74fa1a7cd3db2"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "e30f7018f93f64587f398abb01a86caedebd5915c16eb42a3df08ae39875a76f"
}
}
}

exit 0
````

### `r4-07-table-gate-guard`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)" "--count" "1" "--replacement" "await read()" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "every reader of a pinned config" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "6ebfccd89bb3f92a13d3602a01b8055888a0a24b",
"base": "c6dac3a7726aa27322db0ccc7a7bc74837c59b21",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "c449df00701c68826871513f9dde2dbcc68735941d0ca55ee671aebf6f6bf3e6"
}
},
"anchor": {
"text": "pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"beforeRunHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"afterRunHash": "5eed9474d4e1d7c3cda80959ad0a60329cca4fc3f1e38c1e4c9a7127533c74b6",
"status": ""
},
"readBack": {
"bytes": 13190,
"sha256": "809353d763a3ad126b621fdfac6c3ee492927fc1b37ea194f1b97c8e6a6bcb4a"
},
"diff": "diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs\nindex 8ae6ac42..9899f762 100644\n--- a/scripts/gate-check.mjs\n+++ b/scripts/gate-check.mjs\n@@ -75,7 +75,7 @@ export async function defaultConfig(reads, repository) {\n   try {\n     writeFileSync(join(directory, CONFIG), text);\n     const read = () => consumerConfig(directory);\n-    loaded = pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read);\n+    loaded = await read();\n   } finally {\n     rmSync(directory, { recursive: true, force: true });\n   }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 17256,
"sha256": "46c27792d4f74a7794a6629d1f8f4870b1cf00c52e18b77233119e3e094f1ac2"
},
"stderr": {
"bytes": 287,
"sha256": "7db9275491c60c2e1295c0c75de193bf02f2aecacc0f0ca62155428492649672"
},
"process": {
"group": <pid>,
"started": 1797896815
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "19f03dcde6e30394deaa9d89d049dedf44d682c4dec9351cb1865b7858339157"
},
"command": {
"bytes": 304,
"sha256": "7c507ac5734b9c3f9c47c4af1645334f6851997a64a510d04e13c4347ac89169"
},
"count": 1,
"tests": {
"bytes": 1163,
"sha256": "dadeca075cb275d12e798c2fa8ddbe203b5e9fd11097221843889ac58e80596b"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"error": {
"name": "AssertionError",
"message": "the gate script, static import, parent-relative: # rigger/gate on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nrefused: `rigger.config.mjs` on the default branch, main at d9e077816a21be41709fd30443c6b5ab2149383d, pinned to f29b74808aba157eae7897ac43b1a4a5598ffa9c, names the repository acme/widgets, and the event names williacj/rigger\n{\"ts\":\"2026-12-21T23:47:03.553Z\",\"run\":\"41ac1a3d-aebe-4b14-a684-79aae8adc587\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":200.480958,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T23:47:03.762Z\",\"run\":\"41ac1a3d-aebe-4b14-a684-79aae8adc587\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":207.90320800000003,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T23:47:04.001Z\",\"run\":\"41ac1a3d-aebe-4b14-a684-79aae8adc587\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":238.891125,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-21T23:47:04.249Z\",\"run\":\"41ac1a3d-aebe-4b14-a684-79aae8adc587\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":247.40420799999993,\"outcome\":\"ok\"}\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1462,
"sha256": "55303f452d60e551ef6fbef49b3987c354b4f9efe1ad7b50017e36e4ff19f560"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "7f6029ac5f04a53ca2c91098b37c822e051e51db51374764e10ac1d61b3e8b93"
}
}
}

exit 0
````

### `r4-08-table-sweep-guard`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "copy === undefined ? await load() : await refusingImports(url, load)" "--count" "1" "--replacement" "await load()" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "every reader of a pinned config" "--timeout" "900"
{
"tool": "mutation:receipt",
"head": "6ebfccd89bb3f92a13d3602a01b8055888a0a24b",
"base": "c6dac3a7726aa27322db0ccc7a7bc74837c59b21",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "713cb7ffceae7e1ce52121c5d58379ef83124dad660d986df961906fcac37e49"
}
},
"anchor": {
"text": "copy === undefined ? await load() : await refusingImports(url, load)",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "6918a97022a1a19df245a6de2a07902f9de1d56a59d7bf3190f82b0e3143cd3b",
"beforeRunHash": "6918a97022a1a19df245a6de2a07902f9de1d56a59d7bf3190f82b0e3143cd3b",
"afterRunHash": "6918a97022a1a19df245a6de2a07902f9de1d56a59d7bf3190f82b0e3143cd3b",
"status": ""
},
"readBack": {
"bytes": 18525,
"sha256": "c8991744f455cfa95bac2395f37379d9ad7fe8241d9f8e138c33b7c9f0238e6e"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex d252cdef..68d6ed5b 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -308,7 +308,7 @@ async function main() {\n   const { url, copy } = await configUrl(resolve(configPath));\n   let unread;\n   const load = async () => (await import(url)).default;\n-  try { config = copy === undefined ? await load() : await refusingImports(url, load); } catch (error) { unread = error; }\n+  try { config = await load(); } catch (error) { unread = error; }\n   if (copy !== undefined) rmSync(copy, { recursive: true, force: true });\n   if (unread !== undefined) fail(`cannot read the config ${configPath}: ${unread.message}`);\n   const repo = config?.repo;\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 12118,
"sha256": "daddd14470c56925c7fc6ed0d81a994548bb98e3bc1586c76bae88b891c04ba1"
},
"stderr": {
"bytes": 287,
"sha256": "f46791aa3709151eafd5533cac28b7b8aeeb3b49559a2a3e01d14a6bef45616d"
},
"process": {
"group": <pid>,
"started": 1797896889
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "230dbb7977f4b2e47352fd819001f3837b50a8c1154037e9288ba9b58278216e"
},
"command": {
"bytes": 304,
"sha256": "7c507ac5734b9c3f9c47c4af1645334f6851997a64a510d04e13c4347ac89169"
},
"count": 1,
"tests": {
"bytes": 1164,
"sha256": "bb40fc54ce0ba7d41562cc5d07882d114b1edbde87f9c568dc338aae15856ae3"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"error": {
"name": "AssertionError",
"message": "the sweep, static import, parent-relative: sweep: kept <tmp-root>/T/rigger-proof-dMkSdy/run-dlKvjo/rigger-suite.TfYJQ2/sweep-pin-DkOxVT/root/codex-7: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name acme/widgets.\nsweep: kept <tmp-root>/T/rigger-proof-dMkSdy/run-dlKvjo/rigger-suite.TfYJQ2/sweep-pin-DkOxVT/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name acme/widgets.\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 946,
"sha256": "4b707bfad054f6d6f11daf27f9bcf22bc8e25615a76f9b99f5f09b0ae8af2779"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "23d8d58375db2d7c29cb674fba05eee8e94fbc226826855b6895a476434c5519"
}
}
}

exit 0
````

### `r4-20-proof-diff-deterministic`

Superseded by `r5-20-proof-diff-deterministic`, run over the same file at ed87fdae, and removed in round 5 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### `r4-21-proof-diff-host`

Superseded by `r5-21-proof-diff-host`, run over the same file at ed87fdae, and removed in round 5 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### Round 5: red, then green

Round 5's runs are on 2026-12-21 and 2026-12-22, on the same host and versions. Through the suite slot,
before any production change: `node --test --test-name-pattern="an alternate object store the environment
names is removed|inherited environment names holds it|though an object store the environment names holds
it" test/git-environment.test.mjs test/config-pin.test.mjs test/config-pin-readers.test.mjs`. The sweep's test
passed, through round 4's strip. The plan test's premise failed, so its fixture was corrected and the test
run alone, red for the reason it exists:

````text
✖ rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were (192.245709ms)
✔ the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal (571.013167ms)
✖ consumerConfig refuses a pin naming a commit absent from the checkout, though an object store the inherited environment names holds it (254.942ms)
✖ an alternate object store the environment names is removed whatever case it is spelled in, so a git spawned here cannot read another repository's objects (199.283458ms)
ℹ tests 4
ℹ pass 1
ℹ fail 3
✖ failing tests:
  AssertionError [ERR_ASSERTION]: the checkout already holds the commit
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  AssertionError [ERR_ASSERTION]: GIT_ALTERNATE_OBJECT_DIRECTORIES
    actual: [ 'GIT_ALTERNATE_OBJECT_DIRECTORIES' ],
````

````text
✖ rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were (1420.238458ms)
ℹ tests 1
ℹ pass 0
ℹ fail 1
✖ failing tests:
  AssertionError [ERR_ASSERTION]: rigger plan: from board 3, nothing would be pulled
````

After the fix and before the commit: `node --test` over `test/git-environment.test.mjs`, `test/config-pin.test.mjs`,
`test/config-pin-readers.test.mjs`, `test/step-run.test.mjs`, `test/role-dispatch.test.mjs`,
`test/coordinator-sweep.test.mjs`, `test/coordinator-sweep-decisions.test.mjs`, `test/network-boundary.test.mjs`,
`test/verdict-surface.test.mjs`, `test/layer-boundaries.test.mjs`, and the five files that use
`test/process-proof-fixture.mjs`. All 32 failures are `test/coordinator-sweep.test.mjs`'s
check that a run leaves `tools/coordinator/` as committed, which the uncommitted `sweep.mjs` failed. The same
file passes at ed87fdae, below.

````text
ℹ tests 502
ℹ pass 470
ℹ fail 32
````

### Round 5: the commit hooks at ed87fdae

The first four attempts were refused by the `test/verb-facts.test.mjs` timeout of rounds 3 and 4, at load
averages between 30 and 70. In each, its `run names every refused escalation write …` and some of its
`judges / …` subtests failed or were cancelled. Between the third and fourth attempts, that file passed 16 of
16 alone through the suite slot, the test in 23 s. The fifth attempt passed.

````text
✖ run names every refused escalation write at an attempt or the judges and pulls the card once (62117.237791ms)
✖ judges / move (16958.900875ms)
✖ judges / label (20145.366125ms)
ℹ tests 7374
ℹ pass 7368
ℹ fail 2
ℹ cancelled 2
ℹ todo 2
✖ judges / comment (1403.077333ms)
````
````text
✖ run names every refused escalation write at an attempt or the judges and pulls the card once (64196.811666ms)
ℹ tests 7374
ℹ pass 7370
ℹ fail 0
ℹ cancelled 2
ℹ todo 2
✖ judges / label (5466.302916ms)
````
````text
✖ run names every refused escalation write at an attempt or the judges and pulls the card once (64628.385459ms)
ℹ tests 7374
ℹ pass 7370
ℹ fail 0
ℹ cancelled 2
ℹ todo 2
✖ judges / label (6202.749458ms)
````
````text
✖ run names every refused escalation write at an attempt or the judges and pulls the card once (60045.526167ms)
✖ judges / move (15013.732042ms)
✖ judges / label (17555.716584ms)
ℹ tests 7374
ℹ pass 7368
ℹ fail 2
ℹ cancelled 2
ℹ todo 2
✖ judges / comment (1822.597625ms)
````
````text
ℹ tests 16
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ todo 0
````
````text
ℹ tests 7374
ℹ pass 7372
ℹ fail 0
ℹ cancelled 0
ℹ todo 2
````

### Round 5: host files, `test/git-environment.test.mjs` and `test/step-run.test.mjs` at ed87fdae

The host files' run is superseded by round 6's at e3a3082c, and removed in round 6 so that the entry
stays under the push hook's 500 000 bytes. Its summary, then the two other files' runs:

````text
ℹ tests 50
ℹ pass 50
ℹ fail 0
````

````text
$ node --test test/git-environment.test.mjs
✔ git spawned with this environment acts on the repository the call names, not one the environment names (167.312417ms)
✔ a working tree named by the environment does not become the tree git reports (173.161958ms)
✔ an index named by the environment does not become the index git reads (163.903584ms)
✔ an object store named by the environment does not become the store git writes to (171.095916ms)
✔ a common directory named by the environment does not become the one git shares from (180.600209ms)
✔ a redirecting variable is removed whatever case the environment spells it in (0.336958ms)
✔ every variable the environment did not name is handed on unchanged (0.056541ms)
✔ the environment a main checkout exports leaves the named repository answering for itself (87.000667ms)
✔ an alternate object store the environment names is read from and never written to (235.306709ms)
✔ an alternate object store the environment names is removed whatever case it is spelled in, so a git spawned here cannot read another repository's objects (206.154334ms)
✔ a ceiling the environment names refuses a repository rather than naming another one (268.132708ms)
✔ a fixture that writes leaves the committing repository alone under either hook environment (728.140292ms)
✔ every git this repository spawns is handed an environment the call names (372.420084ms)
✔ nothing spawns a process without the import that is the only way to spawn one (306.853083ms)
✔ every repository a test builds is built in the one fixture, and no other route reaches git blind (476.266208ms)
✔ init reads the remote of the repository it was pointed at, not of one the environment names (178.025625ms)
✔ doctor still gets no repository for a directory that is none, whatever the environment names (94.715959ms)
✔ the word check lists the tracked files of the repository it was pointed at (155.057708ms)
✔ the absorption check reads a ref out of its own repository, not one the environment names (89.950833ms)
ℹ tests 19
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
exit 0
````

````text
$ node --test test/step-run.test.mjs
✔ given a step with no cwd, L1 runs its process with the card's workspace as its working directory (184.592208ms)
✔ given a step with cwd: 'sub', L1 runs its process in sub under the card's workspace (181.984167ms)
✔ given a step whose run is false || exit 7, L1's result for it has exit code 7 (184.823833ms)
✔ given a step whose run is test "$0" = /bin/sh, L1's result for it has exit code 0, with SHELL set to a shell other than /bin/sh in the engine's environment (193.426291ms)
✔ given a step that runs past its timeout, its process group holds no live process once L1 settles, and L1's result reads that the timeout ended it (730.415667ms)
✔ given a step whose command leaves a child running in its process group and exits 0, that child is not alive once L1 settles, and the event stream names it as M2's survivor kill does (256.6655ms)
✔ given a step with no timeout, the event recording its start carries a time of 1,800,000 milliseconds (240.339ms)
✔ a step's dispatch.start event names the card's workspace, including for a step whose cwd lies below it (345.230875ms)
✔ given GIT_DIR set in the engine's environment, a step's process does not see it in its environment (179.526625ms)
✔ given GIT_COMMON_DIR set in the engine's environment, a step's process does not see it in its environment (178.237542ms)
✔ given GIT_WORK_TREE set in the engine's environment, a step's process does not see it in its environment (175.136ms)
✔ given GIT_INDEX_FILE set in the engine's environment, a step's process does not see it in its environment (172.173666ms)
✔ given GIT_OBJECT_DIRECTORY set in the engine's environment, a step's process does not see it in its environment (178.839125ms)
✔ given a dispatch L1 runs in a card's workspace for a command that is no provisioning step, with GIT_DIR set in the environment its caller hands it, the command's process does not see it (210.36625ms)
✔ given a dispatch L1 runs in a card's workspace for a command that is no provisioning step, with GIT_COMMON_DIR set in the environment its caller hands it, the command's process does not see it (181.823541ms)
✔ given a dispatch L1 runs in a card's workspace for a command that is no provisioning step, with GIT_WORK_TREE set in the environment its caller hands it, the command's process does not see it (175.657292ms)
✔ given a dispatch L1 runs in a card's workspace for a command that is no provisioning step, with GIT_INDEX_FILE set in the environment its caller hands it, the command's process does not see it (172.08075ms)
✔ given a dispatch L1 runs in a card's workspace for a command that is no provisioning step, with GIT_OBJECT_DIRECTORY set in the environment its caller hands it, the command's process does not see it (170.691375ms)
✔ given a step with cwd: 'sub' where sub is a symbolic link to a directory outside the card's workspace, L1 starts no process for the step, and the step's outcome is that it never started, naming the cwd (25.741375ms)
ℹ tests 19
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
exit 0
````

### Round 5: searches

The fault class is a list, outside `src/substrate/git-environment.mjs`, of the variables the scrub removes.
Among the hits:
- `test/process-proof-fixture.mjs:19` is the granted line, changed;
- `test/step-run.test.mjs:130`, `test/role-dispatch.test.mjs:268`, `test/suite-guard.cjs:313`, and the fake
  `gh` lines of `test/self-hosting-check.test.mjs:532` and `test/workflow-files.test.mjs:1640` are the ones the
  ruling checked and left unchanged.

Each names variables a test hands in or checks, and stays true with the sixth removed. `test/git-environment.test.mjs:142`
sets one variable as its fixture. The second search finds nothing.

````text
$ git grep -n "GIT_OBJECT_DIRECTORY" -- . ":!docs"
src/substrate/git-environment.mjs:11: * `HEAD`, the index and the object store; `GIT_COMMON_DIR` and `GIT_OBJECT_DIRECTORY` the object
src/substrate/git-environment.mjs:33:  'GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
test/git-environment.test.mjs:142:  const hostile = { ...process.env, GIT_OBJECT_DIRECTORY: store };
test/process-proof-fixture.mjs:19:  const { GIT_DIR, GIT_COMMON_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, GIT_OBJECT_DIRECTORY, GIT_ALTERNATE_OBJECT_DIRECTORIES, ...env } = process.env;
test/role-dispatch.test.mjs:268:  assert.deepEqual(names.filter((name) => ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY'].includes(name)), []);
test/self-hosting-check.test.mjs:532:  const lines = ['unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY'];
test/step-run.test.mjs:130:const REDIRECTING = ['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY'];
test/suite-guard.cjs:313:    'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
test/workflow-files.test.mjs:1640:    'unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY',

$ git grep -niE "five (redirecting )?variables|the five" -- src tools scripts test .github .githooks
````

### Round 5: receipts and proof diffs

Run in order through the suite slot at ed87fdae. Each receipt replaces the scrub's new entry with a name no
variable has.

- **Proof diffs of the two pin files:** every new or changed test gives "no verdict at the base".
- **`test/git-environment.test.mjs`:** the diagnostic "proves", and the file's other tests pass at the base.

| receipt | test | status |
|---|---|---|
| `r5-01-scrub-diagnostic` | the diagnostic | killed |
| `r5-02-consumerconfig-alternate` | `consumerConfig`'s alternate case | killed |
| `r5-03-plan-alternate` | `rigger plan`'s alternate case | killed |
| `r5-04-sweep-alternate` | the sweep's alternate case, now through the scrub | killed |

### `r5-01-scrub-diagnostic`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/substrate/git-environment.mjs" "--anchor" "'GIT_ALTERNATE_OBJECT_DIRECTORIES'," "--count" "1" "--replacement" "'GIT_NAMED_BY_NO_ONE'," "--test" "test/git-environment.test.mjs" "--test-name-pattern" "an alternate object store the environment names is removed" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "ed87fdae30e3484033f1ddc9af5f8133f2e86f51",
"base": "ce4790f371fcdc7d730e46a921fc134dee42ef3e",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "e9b0e26342811b2b2f71e94bb5f42df7fc49b79117270af46b53f33c57b71c78"
}
},
"anchor": {
"text": "'GIT_ALTERNATE_OBJECT_DIRECTORIES',",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"beforeRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"afterRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"status": ""
},
"readBack": {
"bytes": 3408,
"sha256": "67e5a3031c82e8ef3c8a65332f5b7841fd709f1da1e0c8a2342f88bb34cc960a"
},
"diff": "diff --git a/src/substrate/git-environment.mjs b/src/substrate/git-environment.mjs\nindex f56eb189..bd4043bb 100644\n--- a/src/substrate/git-environment.mjs\n+++ b/src/substrate/git-environment.mjs\n@@ -31,7 +31,7 @@\n  */\n export const REDIRECTING = [\n   'GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',\n-  'GIT_ALTERNATE_OBJECT_DIRECTORIES',\n+  'GIT_NAMED_BY_NO_ONE',\n ];\n \n /** The same names, for the case-folded comparison below. */\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7713,
"sha256": "4e6a35f62d75f628d9fa34eb9b5fd0446a1c74f8d17f35d0b17f77802341f59d"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797948449
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "88e087c01c01f00894d341c836866f73182e2886187a034a29019ab548232b22"
},
"command": {
"bytes": 319,
"sha256": "b69caaa3d676812b7207e5f685f443753ad4a74261fa25e83226ed44fa31c621"
},
"count": 1,
"tests": {
"bytes": 836,
"sha256": "4ee4ffca4a1690b10a9e0e8e21c656380451dccc7e2563d4758f91d21beaeebd"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "an alternate object store the environment names is removed whatever case it is spelled in, so a git spawned here cannot read another repository's objects",
"error": {
"name": "AssertionError",
"message": "GIT_ALTERNATE_OBJECT_DIRECTORIES\n+ actual - expected\n\n+ [\n+   'GIT_ALTERNATE_OBJECT_DIRECTORIES'\n+ ]\n- []\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 490,
"sha256": "93f412bdbf9e80c7d2b92ca55ab91f9a54d1d9bbaee952c153d09f72260c2a30"
},
"actual": "[ 'GIT_ALTERNATE_OBJECT_DIRECTORIES' ]",
"expected": "[]"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "acb7cc02f5cfc09c0f27400175bd1c458960c4bd5fa12a5c274a477cc6b2851e"
}
}
}

exit 0
````

### `r5-02-consumerconfig-alternate`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/substrate/git-environment.mjs" "--anchor" "'GIT_ALTERNATE_OBJECT_DIRECTORIES'," "--count" "1" "--replacement" "'GIT_NAMED_BY_NO_ONE'," "--test" "test/config-pin.test.mjs" "--test-name-pattern" "inherited environment names holds it" "--timeout" "120"
{
"tool": "mutation:receipt",
"head": "ed87fdae30e3484033f1ddc9af5f8133f2e86f51",
"base": "ce4790f371fcdc7d730e46a921fc134dee42ef3e",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "6144fbb24052cd5ececc3e6366ec2a35588cee88e4b75ff186a0aa33b6505280"
}
},
"anchor": {
"text": "'GIT_ALTERNATE_OBJECT_DIRECTORIES',",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"beforeRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"afterRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"status": ""
},
"readBack": {
"bytes": 3408,
"sha256": "67e5a3031c82e8ef3c8a65332f5b7841fd709f1da1e0c8a2342f88bb34cc960a"
},
"diff": "diff --git a/src/substrate/git-environment.mjs b/src/substrate/git-environment.mjs\nindex f56eb189..bd4043bb 100644\n--- a/src/substrate/git-environment.mjs\n+++ b/src/substrate/git-environment.mjs\n@@ -31,7 +31,7 @@\n  */\n export const REDIRECTING = [\n   'GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',\n-  'GIT_ALTERNATE_OBJECT_DIRECTORIES',\n+  'GIT_NAMED_BY_NO_ONE',\n ];\n \n /** The same names, for the case-folded comparison below. */\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 35399,
"sha256": "a4d4349d2f600ae4c5a86661edbca54385ff0dfa95e1465b3a936304f9e7f414"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797948454
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "2ba5d4f5d295254453e492e396345a070ac2eefaf33df21f1b6f692c9be31c5b"
},
"command": {
"bytes": 292,
"sha256": "5c7953f9252e49a472a116c248ae41e675f0c01fea7d687a65320a67cc28431e"
},
"count": 1,
"tests": {
"bytes": 778,
"sha256": "0d5c79639a8b741ac38800f2a793c2b4de0b29bb2d62e424fe63d8346ae9c684"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pin naming a commit absent from the checkout, though an object store the inherited environment names holds it",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/other',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'other-{number}'\n+   }\n+ }\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 3320,
"sha256": "78ab2d4a5961e067f08bae2497071ef44b362de0fcdfc1c94a90f4b60256d395"
},
"actual": "{\n  repo: 'owner/other',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'other-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "35663619f156f56816c803db4e876f4c4597ed174305611174d6604a5cdd8c02"
}
}
}

exit 0
````

### `r5-03-plan-alternate`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/substrate/git-environment.mjs" "--anchor" "'GIT_ALTERNATE_OBJECT_DIRECTORIES'," "--count" "1" "--replacement" "'GIT_NAMED_BY_NO_ONE'," "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "though an object store the environment names holds it, and leaves" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "ed87fdae30e3484033f1ddc9af5f8133f2e86f51",
"base": "ce4790f371fcdc7d730e46a921fc134dee42ef3e",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "b1614f48f44db7038d34b9418f05b662a8cd1433be6b70562cabd03493226c4d"
}
},
"anchor": {
"text": "'GIT_ALTERNATE_OBJECT_DIRECTORIES',",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"beforeRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"afterRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"status": ""
},
"readBack": {
"bytes": 3408,
"sha256": "67e5a3031c82e8ef3c8a65332f5b7841fd709f1da1e0c8a2342f88bb34cc960a"
},
"diff": "diff --git a/src/substrate/git-environment.mjs b/src/substrate/git-environment.mjs\nindex f56eb189..bd4043bb 100644\n--- a/src/substrate/git-environment.mjs\n+++ b/src/substrate/git-environment.mjs\n@@ -31,7 +31,7 @@\n  */\n export const REDIRECTING = [\n   'GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',\n-  'GIT_ALTERNATE_OBJECT_DIRECTORIES',\n+  'GIT_NAMED_BY_NO_ONE',\n ];\n \n /** The same names, for the case-folded comparison below. */\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7299,
"sha256": "5d109828f6c324fbc99eeecf73f0e996378270e1ac2d4956c1335d52e0d90a8f"
},
"stderr": {
"bytes": 287,
"sha256": "1d10edb2b986eb81e09aa82cc457e35111a75f04ba1eaa6d9d7aa02e5444c911"
},
"process": {
"group": <pid>,
"started": 1797948462
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "bda02a4f59a8ccc9744dd590703bc6875207ab211ad9e4ccd1a40455f5f54926"
},
"command": {
"bytes": 338,
"sha256": "10ed862e98198d1b2aa3e880d03b137e7f615e2be2fbbf90d66dba47516e7446"
},
"count": 1,
"tests": {
"bytes": 873,
"sha256": "ac0c0a5af3b7bb5b4c116682a8085d734d72a5c2f98ebe7520be50bee9b03a3b"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were",
"error": {
"name": "AssertionError",
"message": "rigger plan: from board 3, nothing would be pulled\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 438,
"sha256": "555d93bef38163197c95e2410adf580f5dfe9ab0cc0fe838d1af44cd23f91aeb"
},
"actual": "0",
"expected": "0"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "e837ab231f7128590f57b7479ee30df8677f9000fa40be4d24eb474d77d9bfc3"
}
}
}

exit 0
````

### `r5-04-sweep-alternate`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/substrate/git-environment.mjs" "--anchor" "'GIT_ALTERNATE_OBJECT_DIRECTORIES'," "--count" "1" "--replacement" "'GIT_NAMED_BY_NO_ONE'," "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep refuses a pin naming a commit absent from its repository" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "ed87fdae30e3484033f1ddc9af5f8133f2e86f51",
"base": "ce4790f371fcdc7d730e46a921fc134dee42ef3e",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "a87b7d4c1c0f3afa90a62f8119b48e1fc9cb5dd9f29de714139d9acea9ddae6c"
}
},
"anchor": {
"text": "'GIT_ALTERNATE_OBJECT_DIRECTORIES',",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"beforeRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"afterRunHash": "0bec9d44249f022fe6a0ca30e089e116e752a07b5cd5607faaa45cca79704def",
"status": ""
},
"readBack": {
"bytes": 3408,
"sha256": "67e5a3031c82e8ef3c8a65332f5b7841fd709f1da1e0c8a2342f88bb34cc960a"
},
"diff": "diff --git a/src/substrate/git-environment.mjs b/src/substrate/git-environment.mjs\nindex f56eb189..bd4043bb 100644\n--- a/src/substrate/git-environment.mjs\n+++ b/src/substrate/git-environment.mjs\n@@ -31,7 +31,7 @@\n  */\n export const REDIRECTING = [\n   'GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',\n-  'GIT_ALTERNATE_OBJECT_DIRECTORIES',\n+  'GIT_NAMED_BY_NO_ONE',\n ];\n \n /** The same names, for the case-folded comparison below. */\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8530,
"sha256": "f70549bd77f268585e1057b8f84e855bebb853eb666083426b0188b0527c410e"
},
"stderr": {
"bytes": 287,
"sha256": "747f4a44f6a2b60b6f4756169886ec79a5034c70a3a52d188d5eee68f85bfd49"
},
"process": {
"group": <pid>,
"started": 1797948476
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "38b4c84e1dcc19da24552661848fd1fe466e751ce000aac7f6060b01a3c867ff"
},
"command": {
"bytes": 339,
"sha256": "35c534ceb7671d4c65844caac08e820d0963f7607e59d6a4cd2bf23ac5b1a730"
},
"count": 1,
"tests": {
"bytes": 852,
"sha256": "2561849e422456b01cfa17f61ef63fe1a33d6533fee8c6d63cf275fb42f9ac3c"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal",
"error": {
"name": "AssertionError",
"message": "an inherited alternate",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 565,
"sha256": "a33577e1c2564e6dc82547f0e2580dd5702662462ad511baa9bc6041f8e80aca"
},
"actual": "'sweep: kept <tmp-root>/T/rigger-proof-fjxARF/run-mmmSBB/rigger-suite.XpoNX4/sweep-pin-dit9k1/root/codex-7: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name other/repo.\\n' +\n  'sweep: kept <tmp-root>/T/rigger-proof-fjxARF/run-mmmSBB/rigger-suite.XpoNX4/sweep-pin-dit9k1/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name other/repo.\\n'",
"expected": "/names the commit d5f5c532723ca93447acffac6f1d3b9d20178acd, which cannot be read/"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "12ef8c6c584661da2945b7ee4a7a790abbb185ce5eff794fac5843fb955b80bb"
}
}
}

exit 0
````

### `r5-20-proof-diff-deterministic`

Superseded by `r6-20-proof-diff-deterministic`, run over the same file at e3a3082c, and removed in round 6 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### `r5-21-proof-diff-host`

Superseded by `r6-21-proof-diff-host`, run over the same file at e3a3082c, and removed in round 6 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### `r5-22-proof-diff-git-environment`

````text
$ npm "run" "-s" "proof:diff" "--" "test/git-environment.test.mjs" "--timeout" "600"
{
"tool": "proof:diff",
"head": "ed87fdae30e3484033f1ddc9af5f8133f2e86f51",
"base": "ce4790f371fcdc7d730e46a921fc134dee42ef3e",
"dependencyChanges": [],
"runs": {
"base": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 51843,
"sha256": "6745adb056271299a90c2e110e8ec69897a0ecfcd47bed78d601b513ba180abe"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797948594
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "35f1348d962db7e1ac354f891faa6131a1d9656dc11ccd9931109d27a4ff62af"
},
"command": [
"sh",
"test/suite.sh",
"--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"test/git-environment.test.mjs"
],
"count": 19,
"tests": {
"bytes": 14293,
"sha256": "86fb64ecff02ef70690c9d4e3ed87a7fa99f7aa91cd8a9b10c18e6462957a673"
},
"fileVerdicts": [],
"events": [],
"status": "fail"
},
"head": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 49285,
"sha256": "e796e30924281198e271fd1439e2304b61676557d37f9b756db5632b4502ce0c"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797948600
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "5cfbb9148f694309787a7ab273e5be5a2e55991ccd0b7fb49d2d3c51f7a6fa7c"
},
"command": [
"sh",
"test/suite.sh",
"--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"test/git-environment.test.mjs"
],
"count": 19,
"tests": {
"bytes": 13130,
"sha256": "9101ce464b551b41aaaf1197a5b3ff92b1bda1fe8c76c94456d1829cad381a3f"
},
"fileVerdicts": [],
"events": [],
"status": "pass"
}
},
"tests": [
{
"name": "git spawned with this environment acts on the repository the call names, not one the environment names",
"identity": {
"bytes": 189,
"sha256": "13d6d00a8ce63ca3e73b5fb84fa762a5c8937c2507d1bfd0e7b4ecd163dcdeb4"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a working tree named by the environment does not become the tree git reports",
"identity": {
"bytes": 164,
"sha256": "412059768926b54bd857aef0db1e34026c144349d34033f52f20145b13894b9d"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "an index named by the environment does not become the index git reads",
"identity": {
"bytes": 157,
"sha256": "d7de40a7c6a09298e413ab08bc6924c8105607c4cbc7dce000241c7ee91471df"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "an object store named by the environment does not become the store git writes to",
"identity": {
"bytes": 168,
"sha256": "22b419293f724983ec29a1dc0dacca1efc6c308bfbc9f5d1fb5eb288b96a8d87"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a common directory named by the environment does not become the one git shares from",
"identity": {
"bytes": 171,
"sha256": "42d8949c24fc206adb6871546db5dbba33342cb0cb2ab48cc0ab59fd3e11352c"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a redirecting variable is removed whatever case the environment spells it in",
"identity": {
"bytes": 164,
"sha256": "6ed448eb9fdcbc598597f946ad393de6cd4ac21d3726e29857b268398ffb87a7"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "every variable the environment did not name is handed on unchanged",
"identity": {
"bytes": 154,
"sha256": "02439e334a6f89ba18bb51c242ebe45c8b879e051f55a08652cf0422be62e490"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the environment a main checkout exports leaves the named repository answering for itself",
"identity": {
"bytes": 176,
"sha256": "fabc4887ecebb766eb8456a9f2caef2152996c888d4a911368c1e82f28325de9"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "an alternate object store the environment names is read from and never written to",
"identity": {
"bytes": 169,
"sha256": "21f88d551894ad4d0be5a52f1186300c824afde379920ad7667e856b017a16cb"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "an alternate object store the environment names is removed whatever case it is spelled in, so a git spawned here cannot read another repository's objects",
"identity": {
"bytes": 241,
"sha256": "ae375b6f50d378f1867449cc9df0691a4af0c2acdffcbcb99a9ec4e9914adaa2"
},
"base": "fail",
"head": "pass",
"status": "proves"
},
{
"name": "a ceiling the environment names refuses a repository rather than naming another one",
"identity": {
"bytes": 171,
"sha256": "f8756e89c6f1bad6c3adb758e56b1ac1d1fed474ec07406432a283a606b038f2"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "a fixture that writes leaves the committing repository alone under either hook environment",
"identity": {
"bytes": 178,
"sha256": "51dbbdabf0360c8ae9865aa8fc7dd675b4d181ee090356d53c82ccdd483f3bec"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "every git this repository spawns is handed an environment the call names",
"identity": {
"bytes": 160,
"sha256": "e89ad69c0d35521b97380c053adb110867abc4082c68d4253333b7fdf79ef25a"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "nothing spawns a process without the import that is the only way to spawn one",
"identity": {
"bytes": 165,
"sha256": "86c66e5f12d74fc5d5413af7a0ea391f7e01fcd66113eebf800dc9ab2f599c6c"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "every repository a test builds is built in the one fixture, and no other route reaches git blind",
"identity": {
"bytes": 184,
"sha256": "e9fbfb4a93be744095120ec37d5d2726476996dbd6445270b8b0ba1671e904fa"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "init reads the remote of the repository it was pointed at, not of one the environment names",
"identity": {
"bytes": 179,
"sha256": "736f36eb66b2e4c2ef35e3c775a90310e62f3edff8b32e9a77bd38af31505389"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "doctor still gets no repository for a directory that is none, whatever the environment names",
"identity": {
"bytes": 180,
"sha256": "0d3edf8be50184c1619a55f5d4325c4edf86d169148e98128f2dec41d107ce11"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the word check lists the tracked files of the repository it was pointed at",
"identity": {
"bytes": 162,
"sha256": "6ebbda2aadc68be9cac59b87531f8d85398b7b8c134005280d4d0fcb3d1a4dd5"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
},
{
"name": "the absorption check reads a ref out of its own repository, not one the environment names",
"identity": {
"bytes": 177,
"sha256": "ce9cde45d08904afb54e4259985468863d94be79e07837d7da7a9a9d90649011"
},
"base": "pass",
"head": "pass",
"status": "passes at the base: proves nothing new"
}
]
}

exit 0
````

### Round 6: red, then green

Round 6's runs are on 2026-12-22, on the same host and versions. Through the suite slot, before any production
change: `node --test --test-name-pattern="^every reader|^doctor" test/config-pin-readers.test.mjs
test/config-pin.test.mjs`. The table stops at its first failed case. The doctor tests pass, because only
their strictness changed; r6-03 and r6-04 show what they now catch.

````text
✖ every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static (5465.136333ms)
✔ doctor's config line says it validated the live config where the checkout holds no pin (75.298792ms)
✔ doctor's config line names the full SHA of the commit the checkout's pin names (84.614041ms)
ℹ tests 3
ℹ pass 2
ℹ fail 1
✖ failing tests:
  AssertionError [ERR_ASSERTION]: rigger plan, require() made with a neighbouring file's URL, parent-relative: rigger plan: from board 3, nothing would be pulled
````

After the fix and before the commit, through the suite slot: `node --test` over `test/config-pin.test.mjs`,
`test/config-pin-readers.test.mjs`, `test/layer-boundaries.test.mjs`, `test/network-boundary.test.mjs`,
`test/verdict-surface.test.mjs`, `test/gate-check.test.mjs`, `test/coordinator-sweep-decisions.test.mjs` and
`test/doctor.test.mjs`. The one failure is the launchd count the prose names; the table took 85 s.

````text
✖ doctor prints its report when consumerConfig refuses a getter in the config, one that would throw from a BigInt or of its own (555.165541ms)
ℹ tests 369
ℹ pass 368
ℹ fail 1
  AssertionError [ERR_ASSERTION]: rigger doctor: 4 of 9 checks passed in <tmp-root>/T/rigger-checked-bJ8kLm
    ok         Node version: Node 26.13.0 against the `>=24` this package declares
    not asked  gh version: `gh --version` began `github.com`, which names no release as `gh version <major>.<minor>.<patch>`; Rigger requires gh 2.97.0 or later
    ok         gh authentication: `gh auth status` exited 0: github.com
    ok         agent CLI authentication: `claude auth status --json` says it is signed in; `codex login status` says it is signed in
    failed     config validity: `rigger.config.mjs` holds an accessor at `default.repo`, which is not plain data
    not asked  board checks: the board was not checked, because the config could not be read
    not asked  gate check required: the gate was not checked, because `rigger.config.mjs` holds an accessor at `default.repo`, which is not plain data
    ok         admission: admission is open
    not asked  launchd job: <home>/rigger-builds/engine/node_modules/.bin/rigger; the bound could not be computed: `rigger.config.mjs` holds an accessor at `default.repo`, which is not plain data
````

### Round 6: the commit hook at e3a3082c

````text
ℹ tests 7463
ℹ pass 7461
ℹ fail 0
ℹ cancelled 0
ℹ todo 2
````

### Round 6: host files at e3a3082c

Superseded by round 7's run of the same files at c99be993, and removed in round 7 so that the entry stays
under the push hook's 500 000 bytes. Its summary:

````text
ℹ tests 50
ℹ pass 50
ℹ fail 0
````

### Round 6: searches

For item 22: every test in the two pin files that asserts no returned config, without an R-CONFIG-7 claim, at
e3a3082c^ before the claims were added. The validator refusal is not an R-CONFIG-6 refusal, as the prose says.

````text
$ for each test in test/config-pin.test.mjs and test/config-pin-readers.test.mjs: its // proves line, and whether its body asserts no returned config (read.config, undefined) or a refusal before any forge read
test/config-pin.test.mjs:169: asserts no config, // proves R-CONFIG-8: consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and f
test/config-pin.test.mjs:234: asserts no config, // proves R-CONFIG-5: consumerConfig refuses a pinned config the validator refuses, with the validator\'s reason
(end)
````

For the doctor tests: every assertion this card adds or changes over doctor's output, then every test
assertion naming its identity words. Both hit only A247 and A259, which now match facts case-insensitively.
The other hits are not about doctor's line.

````text
$ git diff origin/main -- test | grep -nE "^\+.*(detail|configValidity|doctor)" | grep -E "assert"
892:+  assert.equal(ok, true, detail);
895:+  assert.match(detail, /\blive config\b/i, detail);
896:+  assert.doesNotMatch(detail, /rigger\.pin\.json|\b[0-9a-f]{40}\b/i, detail);
905:+  assert.equal(ok, true, detail);
908:+  assert.match(detail, new RegExp(`\\b${commit}\\b`, 'i'), detail);
909:+  assert.match(detail, /rigger\.pin\.json/i, detail);
910:+  assert.doesNotMatch(detail, /\blive config\b/i, detail);
(exit 0)

$ git grep -nE "assert\.(match|doesNotMatch|equal|ok)\(.*(validated|Validated|live config|config at)" -- test
test/ci-proof-source.test.mjs:201:  assert.equal(invalidated.ok, false);
test/config-pin-readers.test.mjs:189:  assert.equal(cardOf(live.where), `card=${PULL}`, 'the live config is not read');
test/config-pin.test.mjs:255:  assert.match(detail, /\blive config\b/i, detail);
test/config-pin.test.mjs:270:  assert.doesNotMatch(detail, /\blive config\b/i, detail);
test/escalation-route.test.mjs:71:    assert.equal(route({ category, escalate: { [category]: 'pm' } }), 'owner', `${category}, unvalidated`);
test/temporal-config.test.mjs:28:  assert.equal(Object.hasOwn(rigger, 'temporal'), false, 'the live config declares temporal, so the "no key" cell went unchecked');
````

### Round 6: receipts and proof diffs

Run in order through the suite slot at e3a3082c. The proof diffs give "no verdict at the base" for every test of
both pin files.

| receipt | mutation | status |
|---|---|---|
| `r6-01-guard-target` | the guard passes a resolution whatever its target | killed |
| `r6-02-guard-caught` | a refusal the config catches lets the load succeed | killed |
| `r6-03-doctor-capital` | the reviewer's receipt: `earns no refusals. Validated` | survived, as it should |
| `r6-04-doctor-identity` | doctor's line drops what it validated | killed |
| `r6-05-no-config-claim` | a refused pin read also returns a config | killed |

### `r6-01-guard-target`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "if (resolved.url !== url) throw refusal(specifier);" "--count" "1" "--replacement" "if (false) throw refusal(specifier);" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "^every reader" "--timeout" "1200"
{
"tool": "mutation:receipt",
"head": "e3a3082c9e1d17f23053a32111d5d7814eb2c677",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "bbfb5de2eebab1d13c484dd2deca923e252c11ab2d45650f2c007b22fc0ff79e"
}
},
"anchor": {
"text": "if (resolved.url !== url) throw refusal(specifier);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "498cd78e3ffa1b6e15275696f218867aecbf051610cfc0890f49553a6821b166",
"beforeRunHash": "498cd78e3ffa1b6e15275696f218867aecbf051610cfc0890f49553a6821b166",
"afterRunHash": "498cd78e3ffa1b6e15275696f218867aecbf051610cfc0890f49553a6821b166",
"status": ""
},
"readBack": {
"bytes": 5398,
"sha256": "40fe9c4f373da1ba534f02c867d2727cc18c439b13f19501e01f3753dcf522c8"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex e6b29d33..f5745ba1 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -90,7 +90,7 @@ export async function refusingImports(url, load) {\n       } catch {\n         throw refusal(specifier);\n       }\n-      if (resolved.url !== url) throw refusal(specifier);\n+      if (false) throw refusal(specifier);\n       return resolved;\n     },\n   });\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 9055,
"sha256": "1d940fcd92d42d4b6d5b0fafbc1fecba4cc56ab12ecf0ba86d3c92ff46de4396"
},
"stderr": {
"bytes": 287,
"sha256": "5d5b129c9d4808d335bc3db44b80cb75c617bdae2c9bbe287259d91b86b96368"
},
"process": {
"group": <pid>,
"started": 1797961344
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "611b3f38bcf14073262722e73f2a8cb6b707c8fe22274067464baec45693f406"
},
"command": {
"bytes": 286,
"sha256": "7599549674846422acecdc9fb44f17277a9fcba0cf5c8109e27ec904be53f6af"
},
"count": 1,
"tests": {
"bytes": 1323,
"sha256": "a9167f0eda5282271b430ebe6582ccbdc19f27d1315ec24d71d947ece05d7fc6"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"error": {
"name": "AssertionError",
"message": "rigger plan, require() made with a neighbouring file's URL, parent-relative: rigger plan: from board 3, nothing would be pulled\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 515,
"sha256": "6891397add7afceb7c77044cedd5aa8a7dc6103a176b6a98c782ef4554ebaea5"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "dc9ea63bedd4e48a60b5512b0582df8455d51ee9c5d35087f205a7f435ac73d8"
}
}
}

exit 0
````

### `r6-02-guard-caught`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "if (refused !== undefined) throw refused;" "--count" "1" "--replacement" "if (false) throw refused;" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "^every reader" "--timeout" "1200"
{
"tool": "mutation:receipt",
"head": "e3a3082c9e1d17f23053a32111d5d7814eb2c677",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "1dc19e08420ec5f0257e573b78b1511c0663c7ccea57692d0c2217431acaf059"
}
},
"anchor": {
"text": "if (refused !== undefined) throw refused;",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "498cd78e3ffa1b6e15275696f218867aecbf051610cfc0890f49553a6821b166",
"beforeRunHash": "498cd78e3ffa1b6e15275696f218867aecbf051610cfc0890f49553a6821b166",
"afterRunHash": "498cd78e3ffa1b6e15275696f218867aecbf051610cfc0890f49553a6821b166",
"status": ""
},
"readBack": {
"bytes": 5397,
"sha256": "cf175d1ec8a98824243694c619937298000ed5880c821d69fa7007c1d9ea77cd"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex e6b29d33..25703678 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -96,7 +96,7 @@ export async function refusingImports(url, load) {\n   });\n   try {\n     const loaded = await load();\n-    if (refused !== undefined) throw refused;\n+    if (false) throw refused;\n     return loaded;\n   } finally {\n     hooks.deregister();\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8926,
"sha256": "0918e1574ac9c26ccdf18968b66fc1bf6df66c73306e2551e67bddba73ba747b"
},
"stderr": {
"bytes": 287,
"sha256": "5840c045bbaaa7f639f6d378551c18d6a2f347cb2828787d0375eee7e00554ab"
},
"process": {
"group": <pid>,
"started": 1797961521
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "7d62a6645dbf99039b08e745e99760679fb4105530cd83c32015202307665dd5"
},
"command": {
"bytes": 286,
"sha256": "7599549674846422acecdc9fb44f17277a9fcba0cf5c8109e27ec904be53f6af"
},
"count": 1,
"tests": {
"bytes": 1324,
"sha256": "b42d7969e5650f7af9ee9c26804f269a0e44bcc81dc1da65c9d0010fac0afa0c"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"error": {
"name": "AssertionError",
"message": "rigger plan, import(), its failure caught, parent-relative: rigger plan: from board 3, nothing would be pulled\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 498,
"sha256": "ff1047be05eea6d86a9de20e7abdd6593d8f2db57424ddf2a8cba05941fe0067"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "eb55556770e3a7e307b912e90a96454d04f8074ae69fdd786ed3a1709855d4cf"
}
}
}

exit 0
````

### `r6-03-doctor-capital`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "earns no refusals: validated" "--count" "1" "--replacement" "earns no refusals. Validated" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "^doctor" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "e3a3082c9e1d17f23053a32111d5d7814eb2c677",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "survived",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "4d7047ff161ff823b1c5dec0fa2223d953ffcb3c95f95aedec826748803de00e"
}
},
"anchor": {
"text": "earns no refusals: validated",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"beforeRunHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"afterRunHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"status": ""
},
"readBack": {
"bytes": 56760,
"sha256": "a496d57cbf67696a271d3fd6fe99230f0d97a2d8d3a425842cf80adf64db1de6"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex fecae8ee..b622d669 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -421,7 +421,7 @@ export async function configValidity({ target = process.cwd(), ask, emitter } =\n     name,\n     ok: refusals.length === 0,\n     detail: refusals.length === 0\n-      ? `\\`${CONFIG}\\` earns no refusals: validated ${validated}`\n+      ? `\\`${CONFIG}\\` earns no refusals. Validated ${validated}`\n       : `\\`${CONFIG}\\`: ${refusals.map(oneLine).join('; ')}`,\n   };\n }\n",
"mutant": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 7106,
"sha256": "8003688204c91e53adb255f2fd96241fcb0cc91977c77223e9746df133476d6d"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797961619
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "439b194d322deb1aed5d66d2bdc74008efb18b89c83684c3c79fb8129db512d6"
},
"command": {
"bytes": 263,
"sha256": "6c1b546bbd567736c795eeeb3f10be7addd0cfc344fcdab66964b228f12ec78d"
},
"count": 2,
"tests": {
"bytes": 1149,
"sha256": "5abec93d5032c529991e9faa2db85a0e5b8b74b7a4a3b8c5ef69453049789cf7"
},
"fileVerdicts": [],
"events": []
},
"failures": [],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "b9b6e4ff971f6cfe325c300492ee75436b97076e6cf0a9d3321637b9ed8c8a43"
}
}
}

exit 0
````

### `r6-04-doctor-identity`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "validated ${validated}" "--count" "1" "--replacement" "checked" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "^doctor" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "e3a3082c9e1d17f23053a32111d5d7814eb2c677",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "67b32ff7637fcda6e854676fa95249a28c5e70d880805c7ed396ce2d14bc1e42"
}
},
"anchor": {
"text": "validated ${validated}",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"beforeRunHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"afterRunHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"status": ""
},
"readBack": {
"bytes": 56745,
"sha256": "80c66c648c7945b997d72939e05afb8d82fc40a90e5796efef5c823ff7ff6ce8"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex fecae8ee..58d02522 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -421,7 +421,7 @@ export async function configValidity({ target = process.cwd(), ask, emitter } =\n     name,\n     ok: refusals.length === 0,\n     detail: refusals.length === 0\n-      ? `\\`${CONFIG}\\` earns no refusals: validated ${validated}`\n+      ? `\\`${CONFIG}\\` earns no refusals: checked`\n       : `\\`${CONFIG}\\`: ${refusals.map(oneLine).join('; ')}`,\n   };\n }\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 10864,
"sha256": "9142187ffaf91bdda440628d47062d0718d2fbe7caeb115037392e22cfcfbd8a"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797961624
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "da3d4dbe359db8c7d3c17c96dd8917c33f13514336b4705a09621249d747a172"
},
"command": {
"bytes": 263,
"sha256": "6c1b546bbd567736c795eeeb3f10be7addd0cfc344fcdab66964b228f12ec78d"
},
"count": 2,
"tests": {
"bytes": 1342,
"sha256": "627335c58d0e8ba85474299691d77f237bf3ecfdd0b4e89037fec9c98435204c"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "doctor's config line says it validated the live config where the checkout holds no pin",
"error": {
"name": "AssertionError",
"message": "`rigger.config.mjs` earns no refusals: checked",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 376,
"sha256": "2cfc21a5d1fe516c1427e1cbd9be886195d6d90f1f3924a2d0807692aa6af82f"
},
"actual": "'`rigger.config.mjs` earns no refusals: checked'",
"expected": "/\\blive config\\b/i"
},
"kind": "assertion"
},
{
"name": "doctor's config line names the full SHA of the commit the checkout's pin names",
"error": {
"name": "AssertionError",
"message": "`rigger.config.mjs` earns no refusals: checked",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 374,
"sha256": "da61c23097dba9d4443fae2b6c30bbd1f5e64b37d755ab2eb7125a89a3519393"
},
"actual": "'`rigger.config.mjs` earns no refusals: checked'",
"expected": "/\\bdccfdf7f5f0e024ceeb968d4501ab2dfe046a49f\\b/i"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "452ff28faecd6549d79b4ce5ea52bc134b01e8b0df1e7580184f23087a24935c"
}
}
}

exit 0
````

### `r6-05-no-config-claim`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "if (read.problem) return { problem: read.problem };" "--count" "1" "--replacement" "if (read.problem) return { problem: read.problem, config: {} };" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "though an object store the inherited environment|partial clone" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "e3a3082c9e1d17f23053a32111d5d7814eb2c677",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "3116fbe704780bc34cc53d5474854545b8d697389cae409357b9fc11e7206e90"
}
},
"anchor": {
"text": "if (read.problem) return { problem: read.problem };",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"beforeRunHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"afterRunHash": "1b87db017e3b9fc266a8fc65aa9b9f53f5b62b72583b84f9dd0e754c0c97a8bc",
"status": ""
},
"readBack": {
"bytes": 56772,
"sha256": "8730ba9777f733c67c98f8396ae1172019c046f778d3fe73795e2e53b114db9f"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex fecae8ee..48abdeb1 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -477,7 +477,7 @@ async function pinnedConfig(target, pin, options) {\n   const kept = `${pin}@${commit}`;\n   if (!held.has(kept)) {\n     const read = await pinnedText(commit, CONFIG, (args) => gitAnswer(['-C', target, ...args], options));\n-    if (read.problem) return { problem: read.problem };\n+    if (read.problem) return { problem: read.problem, config: {} };\n     const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));\n     try {\n       writeFileSync(join(directory, CONFIG), read.text);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 11463,
"sha256": "8a10081350b58bc951bb40c4c989d530370b1a7e5602699a89f3dcc8f63c83c3"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797961629
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "80b6cbe0e9dff83432e8359fdeac6e8927826e2f5bf77249b1f8a47057f81d6e"
},
"command": {
"bytes": 318,
"sha256": "f993fc2ecd1ff6de8a791176377cce32992ded06ee9a6436baadba48e259d307"
},
"count": 2,
"tests": {
"bytes": 1510,
"sha256": "f40d6ce2089e1c4af3ecd92195e2f81ee4bed747a134c492f169d53304301775"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pin naming a commit absent from the checkout, though an object store the inherited environment names holds it",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n\n{} !== undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 386,
"sha256": "d9d8dda454d42ec897110e5c42b91eaad14ad6dccd585fa168da7c4bf9229374"
},
"actual": "{}",
"expected": "undefined"
},
"kind": "assertion"
},
{
"name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n\n{} !== undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 384,
"sha256": "aefa001bcab9b7c6998b87a3397c6343a82b56ed64777d2e95293ed975be713c"
},
"actual": "{}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "2ea354890c88924a7a20999a7d8f41f7c96a75d2ae0428b57161202e1567de37"
}
}
}

exit 0
````

### `r6-20-proof-diff-deterministic`

Superseded by `r7-20-proof-diff-deterministic`, run over the same file at c99be993, and removed in round 7 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### `r6-21-proof-diff-host`

Superseded by `r7-21-proof-diff-host`, run over the same file at c99be993, and removed in round 7 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### Round 7: red, then green

Round 7's runs are on 2026-12-22 and 2026-12-23, on the same host and versions. Through the suite slot,
before any production change: `node --test --test-name-pattern="^every reader|^doctor"
test/config-pin-readers.test.mjs test/config-pin.test.mjs`. The pinned identity test passes, because the
pinned refusal already named the commit; it is there so both outcomes of both identities are covered.

````text
✖ every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static (101152.26ms)
✖ doctor's config line says it validated the live config where the checkout holds no pin, whether the validator accepts that config or refuses it (263.52325ms)
✔ doctor's config line names the full SHA of the commit the checkout's pin names, whether the validator accepts that config or refuses it (365.306833ms)
ℹ tests 3
ℹ pass 1
ℹ fail 2
✖ failing tests:
  AssertionError [ERR_ASSERTION]: the sweep, import(), its failure caught and rethrown with context, parent-relative: sweep: cannot read the config <tmp-root>/T/sweep-pin-checkout-6yrHsA/checkout/rigger.config.mjs: settings unavailable
  AssertionError [ERR_ASSERTION]: `rigger.config.mjs`: `roles` is required, and the config does not name it
````

After the fix and before the commit, through the suite slot: `node --test` over the same eight files as round 6.
The one failure is the same launchd count round 6 records.

````text
✖ doctor prints its report when consumerConfig refuses a getter in the config, one that would throw from a BigInt or of its own (649.737041ms)
ℹ tests 369
ℹ pass 368
ℹ fail 1
  AssertionError [ERR_ASSERTION]: rigger doctor: 4 of 9 checks passed in <tmp-root>/T/rigger-checked-FtfKV1
````

### Round 7: the commit hook at c99be993

The hook ran the deterministic test files the change touches:

````text
ℹ tests 1727
ℹ pass 1726
ℹ fail 0
ℹ cancelled 0
ℹ todo 1
````

### Round 7: host files at c99be993

````text
$ npm "run" "test:host" "--" "test/config-pin-readers.test.mjs" "test/coordinator-sweep.test.mjs"
✔ rigger plan acts on the checkout's own config where it holds no pin (1401.706583ms)
✔ rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place (1537.103917ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were (487.477084ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were (574.732375ms)
✔ rigger init, run as it runs at this head, with no starter argument, writes its one template into a repository holding no config and leaves no pin (322.594625ms)
✔ the gate script run as a process reads the config at the default branch's head where that commit holds no pin (4164.627917ms)
✔ the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another (7678.8535ms)
✔ the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission (40808.6765ms)
✔ the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit (10550.053584ms)
✔ the verdict verb rules under the topic rule of the config at the commit the default branch's pin names (3098.680583ms)
✔ the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says (1970.580625ms)
✔ the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, at that repository's top level wherever in it the file is, whatever a replacement ref or an inherited git variable says (4415.590042ms)
✔ the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin (1430.149541ms)
✔ the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were (12352.347833ms)
✔ the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loading no file of the working tree, before any forge read or removal (4466.161ms)
✔ every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure or rethrows it, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static (152007.114792ms)
✔ the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal (629.117708ms)
✔ the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing (662.906291ms)
✔ a judge's entry whose pull request merged, or closed, is removed, its path on standard output (823.629ms)
✔ a maker's clone whose pull requests have all ended, one closed while its card is open, is removed with its -tmp (835.643333ms)
✔ an entry with any pull request open is kept and named, and a run keeping only those exits 0 (723.012041ms)
✔ a maker's clone, and a -tmp, with no pull request at all are kept and named, and the run exits non-zero (576.096875ms)
✔ an entry whose pull requests cannot be read, or whose read does not answer, is kept and named with the reason (1673.641375ms)
✔ an entry a process has its working directory in, or holds a file in open, is kept and named with the pid, and each process still runs after (855.814458ms)
✔ an entry is kept, named with the reason, when lsof is missing from PATH, writes to standard error, or exits other than 0 or 1 (1590.144292ms)
✔ lsof exiting 1 with nothing on standard error and no process listed means nothing uses the entry (491.734ms)
✔ a maker's clone holding local-only work is kept and named: a modified file, a staged file, an untracked file, a stash entry (2206.404292ms)
✔ a maker's clone holding a commit the forge no longer holds is kept, though a remote-tracking ref from an earlier fetch still reaches it (699.483959ms)
✔ a maker's clone is removed when the forge holds its commits only through refs/pull (894.887292ms)
✔ a maker's clone is kept and named with the reason when the forge's refs cannot be read, or the read does not answer (2066.419792ms)
✔ a maker's clone whose git worktree list names a worktree outside it is kept and named (666.132542ms)
✔ a judge's entry is removed whatever its repo holds, and when it holds no repo (799.537791ms)
✔ an entry holding a worktree of another checkout, at its clone's place or deeper inside it, is kept and named (814.849958ms)
✔ a -tmp is kept while its codex-<card> is kept, and answers by its own rows where codex-<card> is removed or absent (1551.893ms)
✔ a symbolic link or a regular file at a matching name is left, named, its target untouched, and the run exits non-zero (222.404167ms)
✔ a root named through a symbolic link is swept as its real path (879.204625ms)
✔ a maker's clone holding an untracked file is kept though its git config hides untracked files from status (639.762625ms)
✔ a maker's entry whose pull request list fills the read's limit is kept, since an open one may lie past it (365.393ms)
✔ a maker's clone whose tracked edit is hidden by assume-unchanged or skip-worktree is kept and named (1118.49325ms)
✔ a maker's clone whose branch the forge has moved past, without the clone fetching it, is removed, and listing it writes nothing (1423.899334ms)
✔ a maker's clone is kept and named with the reason when the forge lists its refs but the fetch of a tip the clone lacks fails (969.343125ms)
✔ the sweep prints each path on standard output before its removal starts (887.313458ms)
✔ a removal that fails partway is named with the reason after its path is printed, the sweep goes on, and the run exits with its own status (1083.038292ms)
✔ the exit status for a failed removal differs from the one for an entry kept for another reason (1145.76375ms)
✔ listing mode prints what a real run then removes, and leaves the root's recursive listing as it was (2640.624333ms)
✔ the topic rule a fixture config names finds codex-<card>'s pull requests by the branch it derives (687.4585ms)
✔ the sweep removes no entry whose whole name matches no pattern, nor anything below the root's own entries (887.514417ms)
✔ a run of the sweep creates nothing under an empty HOME when the root and config are outside it (1559.8655ms)
✔ setup roots and teardown use the U145 ancestor on the real filesystem (233.237625ms)
✔ a held maker clone keeps its holder reason before unreadable forge refs (668.251416ms)
ℹ tests 50
ℹ pass 50
ℹ fail 0
ℹ cancelled 0
exit 0
````

### Round 7: searches

The judges' search, then each test whose assertions prove a row its proves line omits: through
`assertRefusedFirst`, a direct no-config assertion or a direct store comparison. First at 66d9c190, then at c99be993:

````text
$ git grep -nE '(^// proves|assertRefusedFirst\(|read\.config, undefined|stored\((dir|clone|origin)\), before)' -- 'test/config-pin*.mjs'
test/config-pin-readers.test.mjs:59:// proves R-CONFIG-2
test/config-pin-readers.test.mjs:69:// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test/config-pin-readers.test.mjs:79:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:89:  assert.deepEqual(stored(dir), before);
test/config-pin-readers.test.mjs:93:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:107:  assert.deepEqual(stored(dir), before);
test/config-pin-readers.test.mjs:111:// proves R-INIT-16
test/config-pin-readers.test.mjs:169:// proves R-CONFIG-2
test/config-pin-readers.test.mjs:179:// proves R-CONFIG-1, R-CONFIG-4, R-CONFIG-5
test/config-pin-readers.test.mjs:193:// proves R-CONFIG-6, R-CONFIG-7
test/config-pin-readers.test.mjs:224:// proves R-CONFIG-1, R-CONFIG-4
test/config-pin-readers.test.mjs:242:// proves R-CONFIG-1, R-CONFIG-4
test/config-pin-readers.test.mjs:314:// proves R-CONFIG-1
test/config-pin-readers.test.mjs:322:// proves R-CONFIG-1
test/config-pin-readers.test.mjs:340:// proves R-CONFIG-2
test/config-pin-readers.test.mjs:356:function assertRefusedFirst({ ran, w, entries }, reason, dir, before, label) {
test/config-pin-readers.test.mjs:362:  assert.deepEqual(stored(dir), before, label);
test/config-pin-readers.test.mjs:366:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:372:    assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: config }), reason(objects), dir, before, row);
test/config-pin-readers.test.mjs:377:// proves R-CONFIG-7
test/config-pin-readers.test.mjs:391:    assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: config }, world), `imports ${JSON.stringify(specifier)}`, dir, before, shape);
test/config-pin-readers.test.mjs:443:// proves R-CONFIG-1, R-CONFIG-7
test/config-pin-readers.test.mjs:473:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:484:  assertRefusedFirst(swept, new RegExp(`names the commit ${commit}, which cannot be read`), dir, before, 'an inherited alternate');
test/config-pin-readers.test.mjs:488:// proves R-CONFIG-8
test/config-pin-readers.test.mjs:497:  assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: join(clone, CONFIG) }), new RegExp(`names the commit ${objects.commit}, whose \`rigger\\.config\\.mjs\` cannot be read`), clone, before, 'partial clone');
test/config-pin.test.mjs:54:// proves R-CONFIG-1, R-CONFIG-6
test/config-pin.test.mjs:72:// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test/config-pin.test.mjs:88:// proves R-CONFIG-2
test/config-pin.test.mjs:99:// proves R-CONFIG-3
test/config-pin.test.mjs:118:// proves R-CONFIG-6, R-CONFIG-7
test/config-pin.test.mjs:127:    assert.equal(read.config, undefined, row);
test/config-pin.test.mjs:133:// proves R-CONFIG-6, R-CONFIG-8
test/config-pin.test.mjs:142:  assert.deepEqual(stored(dir), before);
test/config-pin.test.mjs:145:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin.test.mjs:163:  assert.equal(read.config, undefined);
test/config-pin.test.mjs:165:  assert.deepEqual(stored(dir), before);
test/config-pin.test.mjs:168:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin.test.mjs:182:  assert.equal(read.config, undefined);
test/config-pin.test.mjs:184:  assert.deepEqual(stored(dir), before);
test/config-pin.test.mjs:187:// proves R-CONFIG-1, R-CONFIG-7
test/config-pin.test.mjs:217:    assert.equal(read.config, undefined, shape);
test/config-pin.test.mjs:233:// proves R-CONFIG-5
test/config-pin.test.mjs:242:  assert.equal(read.config, undefined);
test/config-pin.test.mjs:246:// proves R-CONFIG-2, R-CONFIG-9
test/config-pin.test.mjs:259:// proves R-CONFIG-9
test/config-pin.test.mjs:294:// proves R-CONFIG-2
test/config-pin.test.mjs:305:// proves R-CONFIG-1, R-CONFIG-4, R-CONFIG-5
test/config-pin.test.mjs:323:// proves R-CONFIG-6, R-CONFIG-7
test/config-pin.test.mjs:330:    assert.equal(read.config, undefined, row);
test/config-pin.test.mjs:335:// proves R-CONFIG-1, R-CONFIG-7
test/config-pin.test.mjs:353:    assert.equal(read.config, undefined, shape);
test/config-pin.test.mjs:360:// proves R-INIT-16

Each test whose assertions prove a row its proves line omits (the validator refusal, R-CONFIG-5, is outside R-CONFIG-6 and so R-CONFIG-7; an import refusal is outside R-CONFIG-6's table):
test/config-pin-readers.test.mjs:378: missing R-CONFIG-8: the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolut
test/config-pin-readers.test.mjs:489: missing R-CONFIG-6, R-CONFIG-7: the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing
(2 found)
````

````text
$ git grep -nE '(^// proves|assertRefusedFirst\(|read\.config, undefined|stored\((dir|clone|origin)\), before)' -- 'test/config-pin*.mjs'
test/config-pin-readers.test.mjs:59:// proves R-CONFIG-2
test/config-pin-readers.test.mjs:69:// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test/config-pin-readers.test.mjs:79:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:89:  assert.deepEqual(stored(dir), before);
test/config-pin-readers.test.mjs:93:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:107:  assert.deepEqual(stored(dir), before);
test/config-pin-readers.test.mjs:111:// proves R-INIT-16
test/config-pin-readers.test.mjs:169:// proves R-CONFIG-2
test/config-pin-readers.test.mjs:179:// proves R-CONFIG-1, R-CONFIG-4, R-CONFIG-5
test/config-pin-readers.test.mjs:193:// proves R-CONFIG-6, R-CONFIG-7
test/config-pin-readers.test.mjs:224:// proves R-CONFIG-1, R-CONFIG-4
test/config-pin-readers.test.mjs:242:// proves R-CONFIG-1, R-CONFIG-4
test/config-pin-readers.test.mjs:314:// proves R-CONFIG-1
test/config-pin-readers.test.mjs:322:// proves R-CONFIG-1
test/config-pin-readers.test.mjs:340:// proves R-CONFIG-2
test/config-pin-readers.test.mjs:356:function assertRefusedFirst({ ran, w, entries }, reason, dir, before, label) {
test/config-pin-readers.test.mjs:362:  assert.deepEqual(stored(dir), before, label);
test/config-pin-readers.test.mjs:366:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:372:    assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: config }), reason(objects), dir, before, row);
test/config-pin-readers.test.mjs:377:// proves R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:391:    assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: config }, world), `imports ${JSON.stringify(specifier)}`, dir, before, shape);
test/config-pin-readers.test.mjs:443:// proves R-CONFIG-1, R-CONFIG-7
test/config-pin-readers.test.mjs:473:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:484:  assertRefusedFirst(swept, new RegExp(`names the commit ${commit}, which cannot be read`), dir, before, 'an inherited alternate');
test/config-pin-readers.test.mjs:488:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin-readers.test.mjs:497:  assertRefusedFirst(sweeping(SWEEP, { RIGGER_CONFIG: join(clone, CONFIG) }), new RegExp(`names the commit ${objects.commit}, whose \`rigger\\.config\\.mjs\` cannot be read`), clone, before, 'partial clone');
test/config-pin.test.mjs:59:// proves R-CONFIG-1, R-CONFIG-6
test/config-pin.test.mjs:77:// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test/config-pin.test.mjs:93:// proves R-CONFIG-2
test/config-pin.test.mjs:104:// proves R-CONFIG-3
test/config-pin.test.mjs:123:// proves R-CONFIG-6, R-CONFIG-7
test/config-pin.test.mjs:132:    assert.equal(read.config, undefined, row);
test/config-pin.test.mjs:138:// proves R-CONFIG-6, R-CONFIG-8
test/config-pin.test.mjs:147:  assert.deepEqual(stored(dir), before);
test/config-pin.test.mjs:150:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin.test.mjs:168:  assert.equal(read.config, undefined);
test/config-pin.test.mjs:170:  assert.deepEqual(stored(dir), before);
test/config-pin.test.mjs:173:// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test/config-pin.test.mjs:187:  assert.equal(read.config, undefined);
test/config-pin.test.mjs:189:  assert.deepEqual(stored(dir), before);
test/config-pin.test.mjs:192:// proves R-CONFIG-1, R-CONFIG-7
test/config-pin.test.mjs:222:    assert.equal(read.config, undefined, shape);
test/config-pin.test.mjs:238:// proves R-CONFIG-5
test/config-pin.test.mjs:247:  assert.equal(read.config, undefined);
test/config-pin.test.mjs:251:// proves R-CONFIG-2, R-CONFIG-9
test/config-pin.test.mjs:271:// proves R-CONFIG-9
test/config-pin.test.mjs:316:// proves R-CONFIG-2
test/config-pin.test.mjs:327:// proves R-CONFIG-1, R-CONFIG-4, R-CONFIG-5
test/config-pin.test.mjs:345:// proves R-CONFIG-6, R-CONFIG-7
test/config-pin.test.mjs:352:    assert.equal(read.config, undefined, row);
test/config-pin.test.mjs:357:// proves R-CONFIG-1, R-CONFIG-7
test/config-pin.test.mjs:375:    assert.equal(read.config, undefined, shape);
test/config-pin.test.mjs:382:// proves R-INIT-16

Each test whose assertions prove a row its proves line omits (the validator refusal, R-CONFIG-5, is outside R-CONFIG-6 and so R-CONFIG-7; an import refusal is outside R-CONFIG-6's table):
(0 found)
````

### Round 7: receipts and proof diffs

Run in order through the suite slot at c99be993. Each receipt's unmutated and restored runs pass. The proof
diffs give "no verdict at the base" for every test of both pin files.

| receipt | mutation | status |
|---|---|---|
| `r7-01-guard-rejected` | the guard answers a rejected load with its own error | killed |
| `r7-02-doctor-live-refused` | doctor's refusing line drops what it validated | killed |
| `r7-03-partial-clone-reason` | the sweep's partial-clone refusal loses its reason (R-CONFIG-6) | killed |
| `r7-04-partial-clone-action` | the sweep reads the forge before that refusal (R-CONFIG-7) | killed |
| `r7-05-import-store` | a pinned read writes an object before the import refusal (R-CONFIG-8) | killed |

### `r7-01-guard-rejected`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "if (refused === undefined) throw failed;" "--count" "1" "--replacement" "throw failed;" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "^every reader" "--timeout" "1500"
{
"tool": "mutation:receipt",
"head": "c99be993da76a04e29e5fdd2e1c15647b433d88f",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "d15096744c31b5e516b622a7f3e4cfa734ee331a4fcad19efeb46190f222fb91"
}
},
"anchor": {
"text": "if (refused === undefined) throw failed;",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "2dc53c4608440fb552420af03f06463d720a1b8e63d02caa86abce4824795147",
"beforeRunHash": "2dc53c4608440fb552420af03f06463d720a1b8e63d02caa86abce4824795147",
"afterRunHash": "2dc53c4608440fb552420af03f06463d720a1b8e63d02caa86abce4824795147",
"status": ""
},
"readBack": {
"bytes": 5578,
"sha256": "d88720aa8b68b0b56194e544589ec6eb5d1ecd8392106883f40b3cb96567a4af"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex f43f31c0..b009d13e 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -100,7 +100,7 @@ export async function refusingImports(url, load) {\n     try {\n       loaded = await load();\n     } catch (failed) {\n-      if (refused === undefined) throw failed;\n+      throw failed;\n     }\n     if (refused !== undefined) throw refused;\n     return loaded;\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 10487,
"sha256": "dd4fc2aafa13d8e19d808b2ab2687e50ddda21d7cbedc320cf8b0997bf83cfb3"
},
"stderr": {
"bytes": 287,
"sha256": "370ad986ecdc7b1c2a6aa94a1e6a97e8394766c0e9fd0e0bd9c7b3cd99cf2af0"
},
"process": {
"group": <pid>,
"started": 1797981623
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "0e5b369e485a14cba8089d201b9cd609e5096b70d8a8cbcf14da1002c429adf9"
},
"command": {
"bytes": 286,
"sha256": "7599549674846422acecdc9fb44f17277a9fcba0cf5c8109e27ec904be53f6af"
},
"count": 1,
"tests": {
"bytes": 1354,
"sha256": "63ce2542832f23bd5b9afb1928943fb330187b6412e15042763e09184a03172e"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure or rethrows it, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"error": {
"name": "AssertionError",
"message": "the sweep, import(), its failure caught and rethrown with context, parent-relative: sweep: cannot read the config <tmp-root>/T/rigger-proof-tLV3kQ/run-QuFmsI/rigger-suite.ek1I8y/sweep-pin-checkout-MyPnf6/checkout/rigger.config.mjs: settings unavailable\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 684,
"sha256": "5c05e18097aa37b09330ed04efca40bc5ac4493ea49511ac4230c1260909c39e"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "797d9ab85a959ed89e12cf4f64b1cfae0af71187c617cbca572d62af42f8757e"
}
}
}

exit 0
````

### `r7-02-doctor-live-refused`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "is refused, validating ${validated}: " "--count" "1" "--replacement" "is refused: " "--test" "test/config-pin.test.mjs" "--test-name-pattern" "^doctor" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "c99be993da76a04e29e5fdd2e1c15647b433d88f",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "5ed2474b9996166f1352f634c0e42ef7de86e3b45fca03092539d685840c08f4"
}
},
"anchor": {
"text": "is refused, validating ${validated}: ",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "1905ebb823635bf5679a43c015d8f385230d251bcfd271b259cf21629dd5bb30",
"beforeRunHash": "1905ebb823635bf5679a43c015d8f385230d251bcfd271b259cf21629dd5bb30",
"afterRunHash": "1905ebb823635bf5679a43c015d8f385230d251bcfd271b259cf21629dd5bb30",
"status": ""
},
"readBack": {
"bytes": 56771,
"sha256": "c097636038c5fa2f52fef64e06162ab938ce624b0ffc70ef74a87dfda66ffb12"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex f21d8080..6b940521 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -422,7 +422,7 @@ export async function configValidity({ target = process.cwd(), ask, emitter } =\n     ok: refusals.length === 0,\n     detail: refusals.length === 0\n       ? `\\`${CONFIG}\\` earns no refusals: validated ${validated}`\n-      : `\\`${CONFIG}\\` is refused, validating ${validated}: ${refusals.map(oneLine).join('; ')}`,\n+      : `\\`${CONFIG}\\` is refused: ${refusals.map(oneLine).join('; ')}`,\n   };\n }\n \n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 10027,
"sha256": "8a0212a554651214f3ffaf4a490aa19ee45f06a7ad7f3eb68a411cc0f8c762b2"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797981826
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 231,
"sha256": "5397b1ba98dc07bc6b712d836a1a822eb48151d0818686d3c32a98fa388d6f61"
},
"command": {
"bytes": 263,
"sha256": "6c1b546bbd567736c795eeeb3f10be7addd0cfc344fcdab66964b228f12ec78d"
},
"count": 2,
"tests": {
"bytes": 1476,
"sha256": "0184712f72978388e3f524183aa07b6d2e48c5b8849e80741e73f2da7c08964d"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "doctor's config line says it validated the live config where the checkout holds no pin, whether the validator accepts that config or refuses it",
"error": {
"name": "AssertionError",
"message": "`rigger.config.mjs` is refused: `roles` is required, and the config does not name it",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 414,
"sha256": "831ce98d2c0318e1d4c9b8803f13db3852787de90bd741214045bd78f915890e"
},
"actual": "'`rigger.config.mjs` is refused: `roles` is required, and the config does not name it'",
"expected": "/\\blive config\\b/i"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 2,
"rest": {
"bytes": 680,
"sha256": "7004b8f172c5d5c741b79095c5486e3f0ef1a00caaa5f05c0873120dc0493162"
}
}
}

exit 0
````

### `r7-03-partial-clone-reason`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "if (read.problem) fail(read.problem);" "--count" "1" "--replacement" "if (read.problem) fail('unavailable');" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep refuses a pin naming a commit of a partial clone" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "c99be993da76a04e29e5fdd2e1c15647b433d88f",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "a5ffb6064b63267436b8fbcfdd70eeec79785957f324865b2a0dd199f7b10cd5"
}
},
"anchor": {
"text": "if (read.problem) fail(read.problem);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"beforeRunHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"afterRunHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"status": ""
},
"readBack": {
"bytes": 18199,
"sha256": "a2e9f183aff4dc38e983598b0138dda4d1a7c1c1dc3359e5a3aac0d6726e8771"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex b5c7ee1c..f69928e8 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -287,7 +287,7 @@ async function configUrl(file) {\n     return { why: said.silent ? 'git did not answer' : `git ${args.join(' ')} answered ${said.status ?? said.error}: ${said.stderr ?? ''}` };\n   };\n   const read = await pinnedText(commit, 'rigger.config.mjs', git);\n-  if (read.problem) fail(read.problem);\n+  if (read.problem) fail('unavailable');\n   const copy = mkdtempSync(join(tmpdir(), 'sweep-config-'));\n   writeFileSync(join(copy, 'rigger.config.mjs'), read.text);\n   return { url: pathToFileURL(join(realpathSync(copy), 'rigger.config.mjs')).href, copy };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7547,
"sha256": "1096def845528c8bdbf32db2c93a30839ab726dc3fd7c97b2ed2cabbc6c412cd"
},
"stderr": {
"bytes": 287,
"sha256": "cf413c8a015e8ef7cdf23fed39ba49699a3cf2ae299105430f5c019f7efa6f5b"
},
"process": {
"group": <pid>,
"started": 1797981834
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "36666917a3d96b321a1e49aa5ac8eea63e193a788367fb76d6697fb361b97e73"
},
"command": {
"bytes": 331,
"sha256": "9302c4604ef2b2f7d25fc273233a0387a412b8618719d641f53984e8b56a2ab2"
},
"count": 1,
"tests": {
"bytes": 759,
"sha256": "a67afe050df9848da7fcd79540ddad165b1d9cbb0507be4d6f4e081fcf544cb1"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"error": {
"name": "AssertionError",
"message": "partial clone",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 556,
"sha256": "0be4c9d8d4873ef0ef59fb9754895e663628f24f23a05993721f2e2e82066252"
},
"actual": "'sweep: unavailable\\n'",
"expected": "/names the commit 79ae448268296f9db04f1a7f981105ee91490916, whose `rigger\\.config\\.mjs` cannot be read/"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "4beab0030325d6b8870c4b1a8b388c020fcaa7826b6c6ad4de1121a69affc571"
}
}
}

exit 0
````

### `r7-04-partial-clone-action`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "tools/coordinator/sweep.mjs" "--anchor" "if (read.problem) fail(read.problem);" "--count" "1" "--replacement" "if (read.problem) { call('gh', ['pr', 'list', '--repo', 'pinned/repo']); fail(read.problem); }" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep refuses a pin naming a commit of a partial clone" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "c99be993da76a04e29e5fdd2e1c15647b433d88f",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "1bcc92bc3ab75ea3c8ac56cd385503d9d6f65242aec722ef67a4cfa863a8176d"
}
},
"anchor": {
"text": "if (read.problem) fail(read.problem);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"beforeRunHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"afterRunHash": "2a123817e5c5b2cae405c3523a698dc3c9f218cd3c6920ab8d30148aa5f4f78c",
"status": ""
},
"readBack": {
"bytes": 18255,
"sha256": "9130a4fbcaf6c3020f09fe2d4c22a2bebd52ed88fde4adb5fde0296c84b4ddd5"
},
"diff": "diff --git a/tools/coordinator/sweep.mjs b/tools/coordinator/sweep.mjs\nindex b5c7ee1c..3a0e27e7 100644\n--- a/tools/coordinator/sweep.mjs\n+++ b/tools/coordinator/sweep.mjs\n@@ -287,7 +287,7 @@ async function configUrl(file) {\n     return { why: said.silent ? 'git did not answer' : `git ${args.join(' ')} answered ${said.status ?? said.error}: ${said.stderr ?? ''}` };\n   };\n   const read = await pinnedText(commit, 'rigger.config.mjs', git);\n-  if (read.problem) fail(read.problem);\n+  if (read.problem) { call('gh', ['pr', 'list', '--repo', 'pinned/repo']); fail(read.problem); }\n   const copy = mkdtempSync(join(tmpdir(), 'sweep-config-'));\n   writeFileSync(join(copy, 'rigger.config.mjs'), read.text);\n   return { url: pathToFileURL(join(realpathSync(copy), 'rigger.config.mjs')).href, copy };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 7956,
"sha256": "23ac82fe97089d471c71542de72c80bbab95886beb05e9d3486c606ed71e64cd"
},
"stderr": {
"bytes": 285,
"sha256": "1637dfc9eacaede5858280fde9fa083cef654203a33db9243151bd5a93f15dbd"
},
"process": {
"group": <pid>,
"started": 1797981846
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 232,
"sha256": "9799c0d6d9d010c63fab45981016808d9a3a3bb8a67d4948d4dd0f1283ec2979"
},
"command": {
"bytes": 331,
"sha256": "9302c4604ef2b2f7d25fc273233a0387a412b8618719d641f53984e8b56a2ab2"
},
"count": 1,
"tests": {
"bytes": 757,
"sha256": "bf7fb6dcbb9c05c224af3e1ce6d1d2a3d22c42add694e9574d6b44427ba3416a"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"error": {
"name": "AssertionError",
"message": "partial clone\n+ actual - expected\n\n+ [\n+   'pr list --repo pinned/repo'\n+ ]\n- []\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 624,
"sha256": "06812bb7e36f2512ddfcd8c76f3bcef5a3941153dd3c5e296c55f95c0da1239a"
},
"actual": "[ 'pr list --repo pinned/repo' ]",
"expected": "[]"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "fce1264071b819cd5453cfab5717f0226a3af13d171dee24b117e7b678c00772"
}
}
}

exit 0
````

### `r7-05-import-store`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "const kind = await reading('cat-file', '-t', commit);" "--count" "1" "--replacement" "await reading('hash-object', '-w', 'rigger.pin.json'); const kind = await reading('cat-file', '-t', commit);" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "the sweep refuses a pinned config importing" "--timeout" "300"
{
"tool": "mutation:receipt",
"head": "c99be993da76a04e29e5fdd2e1c15647b433d88f",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "fe115e4583f5f4e5f16d1c8e779e8a649a51c4d5391c235a5db815d485b37c7e"
}
},
"anchor": {
"text": "const kind = await reading('cat-file', '-t', commit);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "2dc53c4608440fb552420af03f06463d720a1b8e63d02caa86abce4824795147",
"beforeRunHash": "2dc53c4608440fb552420af03f06463d720a1b8e63d02caa86abce4824795147",
"afterRunHash": "2dc53c4608440fb552420af03f06463d720a1b8e63d02caa86abce4824795147",
"status": ""
},
"readBack": {
"bytes": 5660,
"sha256": "76fbffe5eb92c1fc0854a9e1f925e34f6998eb48288630ba5256723d49fc8e75"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex f43f31c0..9fb2b06d 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -46,7 +46,7 @@ export function parsePin(text) {\n export async function pinnedText(commit, path, git) {\n   const reading = (...args) => git(['--no-replace-objects', '--no-lazy-fetch', ...args]);\n   const named = `\\`${PIN}\\` names the commit ${commit}`;\n-  const kind = await reading('cat-file', '-t', commit);\n+  await reading('hash-object', '-w', 'rigger.pin.json'); const kind = await reading('cat-file', '-t', commit);\n   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n   if (kind.stdout.trim() !== 'commit') return { problem: `${named}, which is a ${kind.stdout.trim()} and not a commit` };\n   const listed = await reading('ls-tree', '--full-tree', '-z', commit, '--', path);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 16562,
"sha256": "46935d0371c012f1f85f67af3756190601d730d00cd5d4af925f0fcdf2ec0545"
},
"stderr": {
"bytes": 285,
"sha256": "250fa8069657f9ee475af4bc19d1967c3568b516a808ef85eafd4564736448a8"
},
"process": {
"group": <pid>,
"started": 1797981861
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "5308b3ab8696c0a58d118b7a36cdecd1d50c395e7e95cfe03ec97c3ebe72d188"
},
"command": {
"bytes": 316,
"sha256": "2323a192a30bbc819b7b1d852621bb7bdaa3d615dc86b54c93184109ffaa05c7"
},
"count": 1,
"tests": {
"bytes": 1042,
"sha256": "8e55ddf5a06e061e487b733b71bcf245c250ac7536fbfd69ddd03c2e92379465"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loading no file of the working tree, before any forge read or removal",
"error": {
"name": "AssertionError",
"message": "beside it\n+ actual - expected\n\n  {\n    objects: [\n      '09',\n      '09/ba9849eceefdf80eb1ddcbcde2014e77fe80fc',\n      '14',\n      '14/e37c496a523c8b85321af83adb41bfaca94d68',\n+     '22',\n+     '22/5afdc6777d70852c9e972de7d741c7f99b2acf',\n      '34',\n      '34/8cb74ed0fb758a12ac369ed5e06c9ea2c2715a',\n      '40',\n      '40/0b29166679dc6a6c985afb767a49fdb069475e',\n      '40/44d28430927de38bdf4091e2a2f7f2b7f21e41',\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 959,
"sha256": "423a282f536ffc44b80d1df995490d7e0b0688a5d92f462f2eeaf509f3e33d81"
},
"actual": "{\n  refs: 'refs/heads/main 09ba9849eceefdf80eb1ddcbcde2014e77fe80fc\\n' +\n    'refs/tags/pinned-tag 400b29166679dc6a6c985afb767a49fdb069475e\\n',\n  objects: [\n    '09',\n    '09/ba9849eceefdf80eb1ddcbcde2014e77fe80fc',\n    '14',\n    '14/e37c496a523c8b85321af83adb41bfaca94d68',\n    '22',\n    '22/5afdc6777d70852c9e972de7d741c7f99b2acf',\n    '34',\n    '34/8cb74ed0fb758a12ac369ed5e06c9ea2c2715a',\n    '40',\n    '40/0b29166679dc6a6c985afb767a49fdb069475e',\n    '40/44d28430927de38bdf4091e2a2f7f2b7f21e41',\n    '41',\n    '41/57895e9dad4d94e3033b107ab65ed1c5286d7c',\n    '44',\n    '44/4a2cb599f538d9f18b251ac2376f46207d1b6d',\n    '4b',\n    '4b/825dc642cb6eb9a060e54bf8d69288fbee4904',\n    '92',\n    '92/567615efcfa94034dd7d2de2875f14a4116dd4',\n    '93',\n    '93/5b94f14b214401198e07e95516264107be5a80',\n    '9f',\n    '9f/b2b06d72daa69b2979b1705fb5792a16943ee4',\n    'af',\n    'af/75d36faa4a185a60f549928c98a5b27c9f01dd',\n    'b5',\n    'b5/c7ee1c8ca67c065581fcc2b52c8a800fc15ad9',\n    'b7',\n    'b7/1e35df8b7f8f4715b8476faad493c2fb2552a9',\n    'b8',\n    'b8/77a01b90946ba19c4b8cee8753b2e4fb565fce',\n    'ba',\n    'ba/2576a5be4d74bc2059f282c75350f3e1150276',\n    'c4',\n    'c4/d2eafa98e46f0713c127e3b795bd3cacc3ccbd',\n    'c5',\n    'c5/442d642d5ce8545d9df099f98107e2deb43726',\n    'f5',\n    'f5/6eb1890603199a7491781c93ca31e2f654d1de',\n    'info',\n    'pack'\n  ]\n}",
"expected": "{\n  refs: 'refs/heads/main 09ba9849eceefdf80eb1ddcbcde2014e77fe80fc\\n' +\n    'refs/tags/pinned-tag 400b29166679dc6a6c985afb767a49fdb069475e\\n',\n  objects: [\n    '09',\n    '09/ba9849eceefdf80eb1ddcbcde2014e77fe80fc',\n    '14',\n    '14/e37c496a523c8b85321af83adb41bfaca94d68',\n    '34',\n    '34/8cb74ed0fb758a12ac369ed5e06c9ea2c2715a',\n    '40',\n    '40/0b29166679dc6a6c985afb767a49fdb069475e',\n    '40/44d28430927de38bdf4091e2a2f7f2b7f21e41',\n    '41',\n    '41/57895e9dad4d94e3033b107ab65ed1c5286d7c',\n    '44',\n    '44/4a2cb599f538d9f18b251ac2376f46207d1b6d',\n    '4b',\n    '4b/825dc642cb6eb9a060e54bf8d69288fbee4904',\n    '92',\n    '92/567615efcfa94034dd7d2de2875f14a4116dd4',\n    '93',\n    '93/5b94f14b214401198e07e95516264107be5a80',\n    '9f',\n    '9f/b2b06d72daa69b2979b1705fb5792a16943ee4',\n    'af',\n    'af/75d36faa4a185a60f549928c98a5b27c9f01dd',\n    'b5',\n    'b5/c7ee1c8ca67c065581fcc2b52c8a800fc15ad9',\n    'b7',\n    'b7/1e35df8b7f8f4715b8476faad493c2fb2552a9',\n    'b8',\n    'b8/77a01b90946ba19c4b8cee8753b2e4fb565fce',\n    'ba',\n    'ba/2576a5be4d74bc2059f282c75350f3e1150276',\n    'c4',\n    'c4/d2eafa98e46f0713c127e3b795bd3cacc3ccbd',\n    'c5',\n    'c5/442d642d5ce8545d9df099f98107e2deb43726',\n    'f5',\n    'f5/6eb1890603199a7491781c93ca31e2f654d1de',\n    'info',\n    'pack'\n  ]\n}"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "a9be32dfd8da617de228c050df5c9e8d8f12a3382ccb31d79ee703f0d27d108c"
}
}
}

exit 0
````

### `r7-20-proof-diff-deterministic`

````text
$ npm "run" "-s" "proof:diff" "--" "test/config-pin.test.mjs" "--timeout" "120"
{
"tool": "proof:diff",
"head": "c99be993da76a04e29e5fdd2e1c15647b433d88f",
"base": "5f300bbd9d9bf3456998bbff1011dd3f0f223d20",
"dependencyChanges": [],
"runs": {
"base": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8338,
"sha256": "3470688f8a9b7fda871da2a551792d2deb632cffd2cea078e42164e43da9764e"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1797981872
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 230,
"sha256": "18a2fd094abdc9f12c8b3834c2c0705ed25bdcd9a95a3a751e23b2d915eaa250"
},
"command": [
"sh",
"test/suite.sh",
"--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
"test/config-pin.test.mjs"
],
"count": 1,
"tests": {
"bytes": 2,
"sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945"
},
"fileVerdicts": [
{
"name": "test/config-pin.test.mjs",
"nesting": 0,
"testNumber": 1,
"testId": 1,
"parentId": 0,
"details": {
"duration_ms": 98.325792,
"type": "test",
"error": {
"name": "Error",
"message": "test failed",
"code": "ERR_TEST_FAILURE",
"failureType": "testCodeFailure",
"exitCode": 7,
"signal": null,
"cause": {
"name": "string",
"message": "'test failed'"
},
"actual": "undefined",
"expected": "undefined"
},
"assertion": false
},
"tags": [],
"line": 1,
"column": 1,
"file": "<tmp-root>/T/rigger-proof-ctA6S7/tree/test/config-pin.test.mjs",
"outcome": "fail",
"identity": {
"bytes": 1402,
"sha256": "3e5a4f9063412d19dcde68d886ff8ef73898fe3ad20e33ed91df87225a66cbae"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
"identity": {
"bytes": 231,
"sha256": "e7792ff5611fe88bb7d8f2f3aa716aed17e0d56f1dc8b87a1c814203e7a86dcf"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig acts on the checkout's own config where it holds no pin",
"identity": {
"bytes": 147,
"sha256": "b9aa5190150d981293015f501991a5346023e512567292fdb0cb89a4a3b55aab"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
"identity": {
"bytes": 204,
"sha256": "e7b326ea7f6318dc84569f4adaeed6de7e5d3100a2cce1762305973a9e192238"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
"identity": {
"bytes": 178,
"sha256": "b655354ab8650a7d04e2e2e33035505e49de7a3dfb8d56ab563eeb77b1688b5a"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
"identity": {
"bytes": 193,
"sha256": "92cd7d4f00c0a29010b33c1e479a2921e4e4edf346236df867aaca448372fade"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig refuses a pin naming a commit absent from the checkout, though an object store the inherited environment names holds it",
"identity": {
"bytes": 212,
"sha256": "acb9e113e40c172e503337a77519c4dea1f7f43b04f6ae4e4d7755a6ad8e0be9"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"identity": {
"bytes": 192,
"sha256": "00a25f88938ed9900305d494a5dc58e724405fc3a2ba1d9121ddaae045216ca4"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loads no file of the working tree, and admits its imports of built-ins",
"identity": {
"bytes": 335,
"sha256": "42a25684c38bc440000a5a908d78ae7b40d2314cf95b1f24da80e109962cdbe1"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
"identity": {
"bytes": 167,
"sha256": "4947e4c0fa9b1ff6fc75b5dfad58518bd6890909ae77727cef848574a05a2ccf"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "doctor's config line says it validated the live config where the checkout holds no pin, whether the validator accepts that config or refuses it",
"identity": {
"bytes": 221,
"sha256": "0e0e0557c865d18a131d4ab4197df824392e23caf6d685ac1a6137ef6842296c"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "doctor's config line names the full SHA of the commit the checkout's pin names, whether the validator accepts that config or refuses it",
"identity": {
"bytes": 213,
"sha256": "c4b71e3eb9cd2c656d32b61ae77d0dd5da1265c10cdfee14e0beb0e3306c41d1"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the gate script reads the config at the default branch's head where that commit holds no pin",
"identity": {
"bytes": 170,
"sha256": "5c95883cdfd5b0ab1db113941522fa00aa3415182486abdae31f6ed7124f82fe"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
"identity": {
"bytes": 245,
"sha256": "a8457f5b22003083e3babd54497d22389cbd8b0f5eebd1cae247590365acd128"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
"identity": {
"bytes": 179,
"sha256": "232f7be7bc6ef8e471ea44bbe0fe8436476c265e9496cba551e48cb09822f230"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the gate script refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs",
"identity": {
"bytes": 264,
"sha256": "f80ad44bf59e5d50b220f2b45b8fcdace942ac1fd01140ab850f0bbcd3cbd86c"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "init plans no config pin, whatever the values a run learns",
"identity": {
"bytes": 136,
"sha256": "3adf0303dea46dec86228a23bf69893e45d8a534b0a6449f84dcdde8cffd012a"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
}
]
}

exit 0
````

### `r7-21-proof-diff-host`

Superseded by `r8-21-proof-diff-host`, run over the same file at 611527f8, and removed in round 8 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### Round 8: the commit hooks

Round 8's runs are on 2026-12-23, on the same host and versions. At a2759187 the hook ran the deterministic
test files the change touches:

````text
ℹ tests 1727
ℹ pass 1726
ℹ fail 0
````

At 611527f8, the seventh merge of `main`, the hook ran the full set:

````text
ℹ tests 7513
ℹ pass 7511
ℹ fail 0
ℹ cancelled 0
ℹ todo 2
````

### Round 8: receipt and proof diff

Run in order through the suite slot at 611527f8. The receipt's unmutated and restored runs pass, and its
mutant fails on the new edit-in-place route, reporting "settings unavailable" where the import's name
belongs. The proof diff gives "no verdict at the base" for all 18 tests of the reader file, each passing at
the head, which is the green run of that host-tier file at 611527f8.

| receipt | mutation | status |
|---|---|---|
| `r8-01-guard-saved-error` | every refusal is one saved Error, as before a2759187 | killed |

### `r8-01-guard-saved-error`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/config/pin.mjs" "--anchor" "const refusal = (specifier) => new Error(" "--count" "1" "--replacement" "let saved; const refusal = (specifier) => saved ??= new Error(" "--test" "test/config-pin-readers.test.mjs" "--test-name-pattern" "^every reader" "--timeout" "1500"
{
"tool": "mutation:receipt",
"head": "611527f8c0acdb661a3f39254bf9107b1ae23dcd",
"base": "81709dd85cc0b5042b6c308eba63b190586dc0eb",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "6f45a5eb880ce2971509195e3ccc8dbaca1db20d6f2eb261527d34c0886fbeec"
}
},
"anchor": {
"text": "const refusal = (specifier) => new Error(",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "25eac99ec3cefc08623e72037a05a1fbe370df22e7c8e067b2aabafcedb1be53",
"beforeRunHash": "25eac99ec3cefc08623e72037a05a1fbe370df22e7c8e067b2aabafcedb1be53",
"afterRunHash": "25eac99ec3cefc08623e72037a05a1fbe370df22e7c8e067b2aabafcedb1be53",
"status": ""
},
"readBack": {
"bytes": 5879,
"sha256": "3f234bada8fe64d0a08fe3ca3e00d8592f60bde18ebd2e50533f910397944e1e"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex b7af795a..11b83480 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -79,7 +79,7 @@ export async function pinnedText(commit, path, git) {\n  */\n export async function refusingImports(url, load) {\n   let refused;\n-  const refusal = (specifier) => new Error(`the pinned \\`rigger.config.mjs\\` imports ${JSON.stringify(specifier)}, a module that is not built in, and a pinned config is read alone`);\n+  let saved; const refusal = (specifier) => saved ??= new Error(`the pinned \\`rigger.config.mjs\\` imports ${JSON.stringify(specifier)}, a module that is not built in, and a pinned config is read alone`);\n   const refuse = (specifier) => {\n     refused ??= specifier;\n     return refusal(specifier);\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 10113,
"sha256": "ab5203f157efbe68aff568ddb6b644f8a80a11e6ce0c5a7a6ae47456d2ead14a"
},
"stderr": {
"bytes": 287,
"sha256": "1e1d0b42ffdc4f523ae7eea57fe506f6836ca301d984f4288e7dacb5dde8867b"
},
"process": {
"group": <pid>,
"started": 1798004547
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 233,
"sha256": "2dc38ad306ac5a8d895b3dc70943868a62d220e4dc86d8ccfe278cdb2fb4bd7d"
},
"command": {
"bytes": 286,
"sha256": "7599549674846422acecdc9fb44f17277a9fcba0cf5c8109e27ec904be53f6af"
},
"count": 1,
"tests": {
"bytes": 1354,
"sha256": "14e330e3d84be2ca3caf07f39d424f9444b0c49288656684e0a3a74f1bbf64d6"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure or rethrows it, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"error": {
"name": "AssertionError",
"message": "rigger plan, import(), its failure caught, edited and rethrown, parent-relative: rigger plan: `rigger.config.mjs` at 8d9dd3ebae551dbd1d934d4d34b557c4d00fb39e, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: settings unavailable\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 637,
"sha256": "ce96b96fb2211df0bf9e020230c6c1e2807473caf45586e3249ce39e2dc54172"
},
"actual": "false",
"expected": "true"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 682,
"sha256": "632ffa0b217c6d14e64a781d6b168acd2e23efcc4377fe3f66cc08b78a1b9731"
}
}
}

exit 0
````

### `r8-21-proof-diff-host`

Superseded by `r9-21-proof-diff-host`, run over the same file at ed93b8b3, and removed in round 9 so that
the entry stays under the push hook's 500 000 bytes. Its result is the one its round's prose states.

### Round 9: the heartbeat re-read honours the pin

Both round-7 verdicts name one blocker. `src/config/live.mjs`, which `main` brought after round 6, reads the
config again in a worker thread and called `consumerConfig` there with no emitter. A pinned read asks git
through L0, which starts nothing without an emitter. So any valid pin made the re-read a refusal and the old
pair stayed in force. The owner allowed one fix, limited to that re-read and its test.

An emitter is a function, which no thread message carries. So the worker keeps the one entry point,
`consumerConfig`, and hands it an `ask` that has the parent thread run git. The parent runs it with `asked`,
through L0 with the emitter `liveHeartbeat`'s caller hands it. L0 therefore stays in the main thread. Its exit
cleanup hears no signal in a worker thread, so a git started there would have been outside it. A failed or
refused pin is still a refused read and keeps the last pair. A record the sink refuses is no refused read:
`read()` rejects with it, as `doctor` and `decide` treat it. No product code calls `liveHeartbeat` at this head,
so there is no caller to change. The test worker `test/dispatch-worker.mjs` reads a directory with no pin.

`ask`, the double that runs real git for the deterministic tier, moved from `test/config-pin.test.mjs` to
`test/config-pin-rows.mjs`, so both files that need it share one.

The searches for other readers handing no emitter, at ed93b8b3:

````text
$ git grep -n "consumerConfig([a-z]*)" -- src scripts tools .github
scripts/gate-check.mjs:77:    const read = () => consumerConfig(directory);
src/cli/doctor.mjs:427:  const { config, problem } = await consumerConfig(target);
src/cli/doctor.mjs:575:        loaded = await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory));
src/cli/setup-gate.mjs:141:  const { config, problem } = await consumerConfig(named);
````

- `src/cli/setup-gate.mjs` came from `main` and has this fault: `rigger setup-gate` refuses in a checkout with a
  valid pin. It is outside the card's "Lands in", so it is reported and not changed here.
  Ruling [PV-K98](https://github.com/williacj/rigger/issues/1542#issuecomment-7999005334) gives it and `temporalChecks` to #1928.
- `temporalChecks` in `src/cli/doctor.mjs` came from `main` too. `doctor` runs its checks in order, and
  `configValidity` has by then read the same pinned commit with an emitter, so `consumerConfig` answers from what
  it holds. Called alone it would answer nothing. It is reported and not changed here.
- `consumerConfig(directory)` in `doctor.mjs` and `gate-check.mjs` reads a directory made for one config, which
  holds no pin.

### Round 9: red, then green

Before the fix, `npm test -- test/live-settings.test.mjs`, each failing test's first line:

````text
✔ each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused (139.450667ms)
✖ each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused (179.506667ms)
✖ a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made (170.527209ms)
ℹ tests 3
ℹ pass 1
ℹ fail 2
  AssertionError [ERR_ASSERTION]: the commit the checkout pins: `rigger.pin.json` names the commit 63b4731c8e8d7ef12286b2ed9890291891c9b1a2, which cannot be read here: `git … cat-file -t …` could not be run here: the process adapter was given no L0 emitter, so it did not start git
  AssertionError [ERR_ASSERTION]: Missing expected rejection (Error).
````

The host test was written with the fix, so its red is receipt r9-02 and not a run before the code. After the
fix, `test/live-settings.test.mjs`, `test/config-pin.test.mjs`, `test/layer-boundaries.test.mjs`,
`test/network-boundary.test.mjs` and `test/verdict-surface.test.mjs`: 170 tests, 170 pass.

### Round 9: the commit hooks and host files

At fe75d68c, the ninth merge of `main`, the hook ran the full set: 7885 tests, 7883 pass, 0 fail, 2 todo.
`main` had moved `test/suite.sh`, so the `ci.yml` pin is `2ec8f37a…ba66`, the SHA-256 of the merged file
(PV-U80). At ed93b8b3 the hook ran the deterministic files the change touches: 20 tests, 20 pass, 0 fail.

At ed93b8b3 through the suite slot, `npm run test:host -- test/config-pin-readers.test.mjs`: 19 tests, 19 pass,
0 fail. `npm run test:host -- test/dispatch-activities-host.test.mjs`, which wires `liveHeartbeat` into a
worker: 10 tests, 10 pass, 0 fail.

`npm run budget:package` counts 12807 production lines at ed93b8b3 against 12730, and 12792 at the merge.
`main` alone counts 12686. The budget is raised by its own proposal and not here.

### Round 9: receipts and proof diffs

Run in order through the suite slot at ed93b8b3. Every unmutated and restored run passes.

| receipt | mutation | status |
|---|---|---|
| `r9-01-worker-asks` | the worker calls `consumerConfig` with no `ask`, the reported fault | killed: both new tests of `test/live-settings.test.mjs` |
| `r9-02-emitter-handed` | the parent's L0 call loses the emitter | killed: the host test |
| `r9-03-refusal-swallowed` | a record the sink refused becomes a refused read | killed: the rejecting test |
| `r9-04-last-pair` | a refused read replaces the last pair | killed: the file test and the pin test |
| `r9-05-reason-wording` | the refusal's sentence is reworded, a fact no requirement fixes | survived, as it should |

What each new test catches: the pinned-read test, a re-read that refuses a valid pin, reads the default
branch's pin or the working copy, or drops the last pair. The rejecting test, a lost kill record read as a
config refusal. The host test, a git the re-read starts outside L0's recording. The last two read no fact of the
source that no requirement or contract fixes, so they have no `survived` receipt of their own; r9-05 ran the rejecting test.

The proof diffs give "no verdict at the base" for every test, each passing at the head, because
`src/config/pin.mjs` does not exist at the base and neither file loads there.

To keep the entry under the push hook's 500 000 bytes, round 9 gives each proof diff's `identity`, which repeats
the test's name and file and adds its line, by size and `sha256`, in every round. It removes `07-gate-pin` and
`r8-21-proof-diff-host`, each of which a later run supersedes.

### `r9-01-worker-asks`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor 'consumerConfig(target, { ask: askParent })' --count 1 --replacement 'consumerConfig(target)' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "ed93b8b32718621d077de78f342f4f5f5aaa2280",
"base": "532ff91c38501e5429a317b981b20c8941199f8c",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "e4a2217341518c17df83e43fedce08c65a1004a8a0fa8989ff0143b08fced2ba"
}
},
"anchor": {
"text": "consumerConfig(target, { ask: askParent })",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"beforeRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"afterRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"status": ""
},
"readBack": {
"bytes": 4391,
"sha256": "ab2484ebc122dea5634b875e07fe0c99a83a9b68183503225817df6fc760d8e4"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 00fbb110..15a7cef4 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -41,7 +41,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {\n  * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.\n  */\n async function judged(target, started) {\n-  const { config, problem } = await consumerConfig(target, { ask: askParent });\n+  const { config, problem } = await consumerConfig(target);\n   if (problem !== undefined) return { refusals: [problem] };\n   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };\n   const inEffect = { ...started, temporal: { ...started.temporal } };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 19031,
"sha256": "57187ce2909e6aa4ec7e308da5ab357fdbb54e0020112ef03a735c1c055ab5ac"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798038412
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "90abdf41af6dc0844240afbfcec61267772fd694d5530c62c5e459143f2a09f8"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 3,
"tests": {
"bytes": 6687,
"sha256": "11acea70704d430a2fad1cc834f56a644f1b81326f1497e9636edb365b905e03"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused",
"error": {
"name": "AssertionError",
"message": "the commit the checkout pins: `rigger.pin.json` names the commit 84d8104ba76effccfe59f92bc808f9f79c816e69, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-UtKZuf/run-pPIsUt/rigger-suite.czyvM3/rigger-live-pin-b10EKm --no-replace-objects --no-lazy-fetch cat-file -t 84d8104ba76effccfe59f92bc808f9f79c816e69` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n+ actual - expected\n\n  {\n+   interval: 5000,\n+   timeout: 20000\n-   interval: 2000,\n-   timeout: 30000\n  }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 894,
"sha256": "191d85978e701cb7e99cde1199c876d85eeee2a7d9c186c5ea841fa5c92e555b"
},
"actual": "{ timeout: 20000, interval: 5000 }",
"expected": "{ timeout: 30000, interval: 2000 }"
},
"kind": "assertion"
},
{
"name": "a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made",
"error": {
"name": "AssertionError",
"message": "Missing expected rejection (Error).",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 372,
"sha256": "b6a1de67c414f3325907c5f3cbcdaef60c216ccea36afd02a253508df558efea"
},
"actual": "undefined",
"expected": "Error: the event sink refused 1 event\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-UtKZuf/tree/test/live-settings.test.mjs:109:33)\n    at Test.runInAsyncScope (node:internal/test_runner/test:896:14)\n    at Test.run (node:internal/test_runner/test:1446:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:1018:7)"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "ba3e8ddfaca98d367b372f8c75ee4c5b162fc4f585e135e6087b26b4085f910c"
}
}
}

exit 0
````

### `r9-02-emitter-handed`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor '{ emitter, timeout }' --count 1 --replacement '{ timeout }' --test test/config-pin-readers.test.mjs --test-name-pattern 'heartbeat re-read'
{
"tool": "mutation:receipt",
"head": "ed93b8b32718621d077de78f342f4f5f5aaa2280",
"base": "532ff91c38501e5429a317b981b20c8941199f8c",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "4d8c493013c9b17f624fd07c849d46d24ea9d3bf0ecc0adc5b4619bb85311ba9"
}
},
"anchor": {
"text": "{ emitter, timeout }",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"beforeRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"afterRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"status": ""
},
"readBack": {
"bytes": 4402,
"sha256": "aac39658c33363b3b64c76993fdc7b30ca0d96b5cf7357702c7320c54bfd721a"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 00fbb110..14cee052 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -26,7 +26,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {\n   let refused = [];\n   return {\n     read: async () => {\n-      const { pair, refusals } = await readInThread({ target, started }, (command, args, timeout) => ask(command, args, { emitter, timeout }));\n+      const { pair, refusals } = await readInThread({ target, started }, (command, args, timeout) => ask(command, args, { timeout }));\n       refused = refusals;\n       if (refused.length === 0) last = pair;\n       return last;\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 11124,
"sha256": "996c7be244261c18b1218a2bcf361d3cab7898c401bec57e3b3ae4b27626bfde"
},
"stderr": {
"bytes": 287,
"sha256": "d3d277392c0afcf2412e2eedf5b530fcbbc0bf089b617e5ea7a7869e3ec1959c"
},
"process": {
"group": <pid>,
"started": 1798038418
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 246,
"sha256": "e5ccae27e809cbc1ef973c47e661eaff9aa20e2ed3e728fb48494354330654ea"
},
"command": {
"bytes": 310,
"sha256": "2d7f361ea96436e6d2f3f64fcff3a83dc7150a7a38071f6117ad522183fdef42"
},
"count": 1,
"tests": {
"bytes": 3734,
"sha256": "a905df22e8e19f03e4007f875f986f6a09973c5902544d17e23ce1ea5ffaafac"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "the heartbeat re-read reads a pinned config through L0, which records a process its git left, and rejects where the sink refuses that record",
"error": {
"name": "AssertionError",
"message": "`rigger.pin.json` names the commit 0a661db66bd999ece6e8ba14f17f4222d95c5e2e, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-VIZU1r/run-MbJysF/rigger-suite.7bPizW/rigger-pin-plan-5kswpm --no-replace-objects --no-lazy-fetch cat-file -t 0a661db66bd999ece6e8ba14f17f4222d95c5e2e` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n+ actual - expected\n\n  {\n+   interval: 5000,\n+   timeout: 20000\n-   interval: 2000,\n-   timeout: 30000\n  }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 871,
"sha256": "963e9120f169f67af2767311d66767436a1bd07e587044bcc0e48fc07c3dbed5"
},
"actual": "{ timeout: 20000, interval: 5000 }",
"expected": "{ timeout: 30000, interval: 2000 }"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 681,
"sha256": "85720cebe54ddfc7cfa5bb49226c4700cfe52121300a78bf70d0de3c93166de8"
}
}
}

exit 0
````

### `r9-03-refusal-swallowed`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor 'if (failure.code === EVENT_REFUSED) reject(failure);' --count 1 --replacement '' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "ed93b8b32718621d077de78f342f4f5f5aaa2280",
"base": "532ff91c38501e5429a317b981b20c8941199f8c",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "54dabc797fbb928fd81fe570c58ec779133c5540c83bae16e24d599794362157"
}
},
"anchor": {
"text": "if (failure.code === EVENT_REFUSED) reject(failure);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"beforeRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"afterRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"status": ""
},
"readBack": {
"bytes": 4359,
"sha256": "020f5e5ad95afef3333a9a1fd83b336457c5c83d2d2c309d96c0446436cb49b9"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 00fbb110..741c6937 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -70,7 +70,7 @@ function readInThread(asking, run) {\n       try {\n         thread.postMessage({ said: await run(command, args, timeout) });\n       } catch (failure) {\n-        if (failure.code === EVENT_REFUSED) reject(failure);\n+        \n         thread.postMessage({ failure: { message: failure.message, code: failure.code } });\n       }\n     });\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 13079,
"sha256": "ca3f12d2c1275312525977eea445cba39574f250be2cb3d5ca48bdaab0bfe50d"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798038424
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "556f325be64718ca0bd7391defdb481d316b66d86cb97d2fca45345760219dc3"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 3,
"tests": {
"bytes": 3684,
"sha256": "26ee2f0bfeb826e6cdeb4f153aeb2af7ab1193dc8e9c5e5b7ab98a8cf9047249"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made",
"error": {
"name": "AssertionError",
"message": "Missing expected rejection (Error).",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 372,
"sha256": "69e84382ea29fce98e7f32bae863777b44b584b3d9e31b40d7dafab4bb01d773"
},
"actual": "undefined",
"expected": "Error: the event sink refused 1 event\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-q2KAev/tree/test/live-settings.test.mjs:109:33)\n    at Test.runInAsyncScope (node:internal/test_runner/test:896:14)\n    at Test.run (node:internal/test_runner/test:1446:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:1018:7)"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "f69c848e37197bc937adbb82e772ac235d94abe9ef0849b667f7ef363cdbf592"
}
}
}

exit 0
````

### `r9-04-last-pair`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor 'if (refused.length === 0) last = pair;' --count 1 --replacement 'last = pair;' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "ed93b8b32718621d077de78f342f4f5f5aaa2280",
"base": "532ff91c38501e5429a317b981b20c8941199f8c",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "95085c61832c314076ff75205bbe9905fc23927011dbf5d634502b55acaa6975"
}
},
"anchor": {
"text": "if (refused.length === 0) last = pair;",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"beforeRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"afterRunHash": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8",
"status": ""
},
"readBack": {
"bytes": 4385,
"sha256": "e475fd34bcc260dfb7371890e5bd8c64e5ebb606c52c515842cc9aab4bf49759"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 00fbb110..a1e8470b 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -28,7 +28,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {\n     read: async () => {\n       const { pair, refusals } = await readInThread({ target, started }, (command, args, timeout) => ask(command, args, { emitter, timeout }));\n       refused = refusals;\n-      if (refused.length === 0) last = pair;\n+      last = pair;\n       return last;\n     },\n     refusals: () => [...refused],\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 15531,
"sha256": "42fd52b02417344cbf9f315f072d7c448fdab12eafff86a76e01a4423439475e"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798038429
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "0fc26238774aa55f6166042b6ec847bc128e354a370fb3b068a9f946ab22a4b7"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 3,
"tests": {
"bytes": 4939,
"sha256": "e8f411ba529cd2e82be1b35f2947e675c16c4b476fc01bc8a3f4352057a9fa90"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused",
"error": {
"name": "AssertionError",
"message": "the last valid pair stays\n+ actual - expected\n\n  {\n+   interval: 50000,\n-   interval: 3000,\n    timeout: 40000\n  }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 447,
"sha256": "e606ab65be21a4f249405be19e7ddf4aec1fae42602b606bdcc1aa8b222730a6"
},
"actual": "{ timeout: 40000, interval: 50000 }",
"expected": "{ timeout: 40000, interval: 3000 }"
},
"kind": "assertion"
},
{
"name": "each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused",
"error": {
"name": "AssertionError",
"message": "a pin that cannot be read keeps the last valid pair\n+ actual - expected\n\n+ undefined\n- {\n-   interval: 4000,\n-   timeout: 25000\n- }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 463,
"sha256": "2a27acefc338badbe0198023ecdd3845b1a861fef4b539146f9d51bc1e67098f"
},
"actual": "undefined",
"expected": "{ timeout: 25000, interval: 4000 }"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "8e8e43eeb185c88632a8fd206409b8f06057add0dcac6403205e43e0e0b064bc"
}
}
}

exit 0
````

### `r9-05-reason-wording`

````text
$ npm run -s mutation:receipt -- --source src/config/pin.mjs --anchor 'which cannot be read here: ${kind.why}' --count 1 --replacement 'which is not readable here: ${kind.why}' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "ed93b8b32718621d077de78f342f4f5f5aaa2280",
"base": "532ff91c38501e5429a317b981b20c8941199f8c",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "survived",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "a57708c84ec1616d0587c1cab07136fa325be5040596c482a1f3bc18700d3440"
}
},
"anchor": {
"text": "which cannot be read here: ${kind.why}",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "25eac99ec3cefc08623e72037a05a1fbe370df22e7c8e067b2aabafcedb1be53",
"beforeRunHash": "25eac99ec3cefc08623e72037a05a1fbe370df22e7c8e067b2aabafcedb1be53",
"afterRunHash": "25eac99ec3cefc08623e72037a05a1fbe370df22e7c8e067b2aabafcedb1be53",
"status": ""
},
"readBack": {
"bytes": 5859,
"sha256": "23f9b23c9ddb27302f6fb304e7d95a84de9b04f89dc4b0aa08dcfd4e2d3f1bba"
},
"diff": "diff --git a/src/config/pin.mjs b/src/config/pin.mjs\nindex b7af795a..bec807d6 100644\n--- a/src/config/pin.mjs\n+++ b/src/config/pin.mjs\n@@ -47,7 +47,7 @@ export async function pinnedText(commit, path, git) {\n   const reading = (...args) => git(['--no-replace-objects', '--no-lazy-fetch', ...args]);\n   const named = `\\`${PIN}\\` names the commit ${commit}`;\n   const kind = await reading('cat-file', '-t', commit);\n-  if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };\n+  if (kind.why !== undefined) return { problem: `${named}, which is not readable here: ${kind.why}` };\n   if (kind.stdout.trim() !== 'commit') return { problem: `${named}, which is a ${kind.stdout.trim()} and not a commit` };\n   const listed = await reading('ls-tree', '--full-tree', '-z', commit, '--', path);\n   if (listed.why !== undefined) return { problem: `${named}, whose tree cannot be read here: ${listed.why}` };\n",
"mutant": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 10505,
"sha256": "acf5b21547e107755918e4cf987bf48a8c0432ecb2bcc80a90b26e96760d1337"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798038433
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "468a4d88a534684d47531311bd450b7118569251c0a5d55bf121988ee3036816"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 3,
"tests": {
"bytes": 2485,
"sha256": "c9d39f3f895c0510889e9ee25691eb35ce9ae8d68ca535bdff428912d53b2d40"
},
"fileVerdicts": [],
"events": []
},
"failures": [],
"restored": {
"exit": 0,
"timedOut": false,
"count": 3,
"rest": {
"bytes": 681,
"sha256": "17c3a37e8f3d2bbf455e0312c1d7b80ed350ec3edf6fa0d071ea1e357c106184"
}
}
}

exit 0
````

### `r9-20-proof-diff-live`

````text
$ npm run -s proof:diff -- test/live-settings.test.mjs --timeout 600
{
"tool": "proof:diff",
"head": "ed93b8b32718621d077de78f342f4f5f5aaa2280",
"base": "532ff91c38501e5429a317b981b20c8941199f8c",
"dependencyChanges": [],
"runs": {
"base": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8510,
"sha256": "53fa7188bd6ddcc270b42c9cf1460297e1f03095769e18972689da9064324bd2"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798038437
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 243,
"sha256": "3fbad9dd34d5d538a983dad12ca78218abfd22f15c43c1d906980bed998ce1cc"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 1,
"tests": [],
"fileVerdicts": [
{
"name": "test/live-settings.test.mjs",
"nesting": 0,
"testNumber": 1,
"testId": 1,
"parentId": 0,
"details": {
"duration_ms": 43.252042,
"type": "test",
"error": {
"name": "Error",
"message": "test failed",
"code": "ERR_TEST_FAILURE",
"failureType": "testCodeFailure",
"exitCode": 7,
"signal": null,
"cause": {
"name": "string",
"message": "'test failed'"
},
"actual": "undefined",
"expected": "undefined"
},
"assertion": false
},
"tags": [],
"line": 1,
"column": 1,
"file": "<tmp-root>/T/rigger-proof-5kzsV6/tree/test/live-settings.test.mjs",
"outcome": "fail",
"identity": {
"bytes": 1378,
"sha256": "d4eb2203bcec252615c7ba11d9b525fe9eb7b73dcea9837265e0a440f412aee2"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused",
"identity": {
"bytes": 246,
"sha256": "dbf59cb1d075f9c1f506519b3d908dfbfc865af7c98d469d3af52319ff2849fa"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made",
"identity": {
"bytes": 201,
"sha256": "5c234d6382038d83b3ff5ef8fbc507134b62d2b79374b0c8df2c506e8eb07df4"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
}
]
}

exit 0
````

### `r9-21-proof-diff-host`

````text
$ npm run -s proof:diff -- test/config-pin-readers.test.mjs --timeout 600
{
"tool": "proof:diff",
"head": "ed93b8b32718621d077de78f342f4f5f5aaa2280",
"base": "532ff91c38501e5429a317b981b20c8941199f8c",
"dependencyChanges": [],
"runs": {
"base": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8791,
"sha256": "b6e55d5daf060b932796e59f0226b2b5129ee5f85550b02d5b0ed81c9ae41cbb"
},
"stderr": {
"bytes": 287,
"sha256": "52bc7f7ac3bdd942be191d72cbbe960cf9e66baaca41513aac7a732fdca9b205"
},
"process": {
"group": <pid>,
"started": 1798038441
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 245,
"sha256": "3e51eabdcab4e8702cdff40bc654e8ef26d078f971959f2913b0af271ba7d5dc"
},
"command": {
"bytes": 269,
"sha256": "e82d10f8cde4d5f0818617cbe1287e1ae203514458f5cbd83fe6b8d0c6ccc37f"
},
"count": 1,
"tests": [],
"fileVerdicts": [
{
"name": "test/config-pin-readers.test.mjs",
"nesting": 0,
"testNumber": 1,
"testId": 1,
"parentId": 0,
"details": {
"duration_ms": 54.2635,
"type": "test",
"error": {
"name": "Error",
"message": "test failed",
"code": "ERR_TEST_FAILURE",
"failureType": "testCodeFailure",
"exitCode": 7,
"signal": null,
"cause": {
"name": "string",
"message": "'test failed'"
},
"actual": "undefined",
"expected": "undefined"
},
"assertion": false
},
"tags": [],
"line": 1,
"column": 1,
"file": "<tmp-root>/T/rigger-proof-ku0Zpg/tree/test/config-pin-readers.test.mjs",
"outcome": "fail",
"identity": {
"bytes": 1247,
"sha256": "cb7aa3d29f701efb9026a595b5bf3b0dcbb996d823ad9481581b54ded84ce13a"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
"identity": {
"bytes": 244,
"sha256": "57caa256d4ceb2def3215bf6e477d29240f8ab03745d2a7af96713fedcffd6e2"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
"identity": {
"bytes": 205,
"sha256": "adc12e279dac8f6914aead91812fd17aee9fb1fd70f4592ff24e8b5d9317e7e3"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were",
"identity": {
"bytes": 260,
"sha256": "38618ac875ebcad77ed5a804cb50074de64aafd0a9b405be61fd4d48515ae7ba"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "rigger init, run as it runs at this head, with no starter argument, writes its one template into a repository holding no config and leaves no pin",
"identity": {
"bytes": 239,
"sha256": "c9ae837a809cb6057f24801526a8220f6565fcffa4bc584ed36090a56677204e"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
"identity": {
"bytes": 203,
"sha256": "10b9f119fe778b86ab1cc98237b586cd62db83081ca8ff0f4972d728f8d2347b"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
"identity": {
"bytes": 233,
"sha256": "0baf9b98c69290da6a3f375042f5976117eb42136afa6e8c0b78e06dbecc78d6"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
"identity": {
"bytes": 263,
"sha256": "7db0ad4a662aab650d271378ea2147ff3635e50551bb1d99b3a0f6bd2e815c40"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
"identity": {
"bytes": 240,
"sha256": "28886170a943444f370211d8558f4ed1d5af2293b79a9b0cb6203ae3004b999c"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
"identity": {
"bytes": 196,
"sha256": "ebf6e6519447006aa61d15209119d48872914b68f903130f6b0cbc446d5baca7"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
"identity": {
"bytes": 287,
"sha256": "e1cb046bf5773621665d0f34aca86519769b342e42a3ba68e5a603d9efbb2399"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, at that repository's top level wherever in it the file is, whatever a replacement ref or an inherited git variable says",
"identity": {
"bytes": 343,
"sha256": "b464f1b989c1f7c1ad4169d2f6caf88784a501b1193547a1da39a7b5915de6c2"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
"identity": {
"bytes": 176,
"sha256": "1564755e3be1ed222db366d05c4265c84b869527630c4d2ffc3b644f151ce343"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
"identity": {
"bytes": 257,
"sha256": "5023b38a8bd117be28c85febc493af26e10a5e4bb402d070a6f41da14e644e1b"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loading no file of the working tree, before any forge read or removal",
"identity": {
"bytes": 345,
"sha256": "58821647a17b23318d28a63d62a2b6adf74e53a44e8d97d1286454481bbb3fef"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure or rethrows it, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static",
"identity": {
"bytes": 499,
"sha256": "0d883f7d6486486a789c3902fd588f129f6edc8f9df2196cb75b588abe8de380"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal",
"identity": {
"bytes": 249,
"sha256": "7be361f493685692e36140b9cbc8c92160f84ff0751f7534858e9933cf599147"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
"identity": {
"bytes": 203,
"sha256": "28e481430246a7f15a3ae9e6e8830a2c477b224c08f736df6c72959e0dfa1cc9"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "the heartbeat re-read reads a pinned config through L0, which records a process its git left, and rejects where the sink refuses that record",
"identity": {
"bytes": 234,
"sha256": "3ad522a0b14388461c32b6bf4532255b1663e083b7d4ceea93ff8a68f7083627"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
}
]
}

exit 0
````

### Round 10: the re-read judges the heartbeat beside the start's settings

Both round-8 verdicts name one blocker. A pinned read validates the whole newly pinned config, so a bad value in
a setting that is not live refused a valid heartbeat, where the same edit saved to a live config changes the pair.
`R-CONFIG-12`, `D40` rule 5 and `ARCHITECTURE.md`, "Live settings", have the re-read judge the live settings beside
what the start read. The owner allowed one fix, limited to this case and its test.

`consumerConfig` takes `judge`, true unless its caller passes false, and only the re-read does. The re-read then
validates the configuration in effect, as it did for a live config. Every other pinned read still validates the
whole config (item 14), and a pin or a config that cannot be read is still refused.

The new test runs one table of edits through a live config and through a moved pin. It requires the expected pair
from each, and the same refusals from both except where the module cannot be loaded, whose line names where it was
read. It catches a re-read that lets a setting that is not live refuse a heartbeat, takes such a setting from the
new config, or answers one path unlike the other.

### Round 10: red, then green

The test at the code before the fix, `npm test -- test/live-settings.test.mjs`, then the table's failing rows, each
with the check that failed:

````text
✔ each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused (225.454542ms)
✔ each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused (505.25675ms)
✔ a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made (340.989042ms)
✖ a read judges the heartbeat beside the settings the start read, whatever a setting that is not live now holds, and answers the same for an edit saved to a live config and for one a pin moves to (1728.861167ms)
ℹ tests 4
ℹ suites 0
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0

a valid heartbeat beside an invalid setting that is not live: pinned
a valid heartbeat beside a required setting removed: pinned
a valid heartbeat beside an invalid `temporal` key that is not live: pinned
an invalid heartbeat beside an invalid setting that is not live: Expected
an invalid heartbeat beside a changed, valid setting that is not live: Expected
a heartbeat removed beside an invalid setting that is not live: pinned
a module with no default export: pinned
a module that cannot be loaded: pinned
a valid heartbeat after a refusal, beside an invalid setting that is not live: pinned
````

After the fix that file and `test/config-pin.test.mjs`: 21 tests, 21 pass.

### Round 10: the two paths compared

A scratch script gave 32 configs to the re-read as a live config and as a pinned one, over the source of 9c8f8813,
starting from 20000/5000. Each line gives whether the pair and the refusals agree, less the words naming the
commit, then the live path's pair and its number of refusals. 30 agree. The two that differ import or read a file
beside the config. A pinned config is read alone, by the card's placement rulings, so its re-read refuses and keeps
the last pair. They are recorded and not changed.

A value that is not plain data, such as a function, refuses the read on both paths, whichever setting holds it,
because `consumerConfig` hands on plain data only. That is how a live config was read before this card.

````text
same null export {"timeout":20000,"interval":5000} 1 
same list {"timeout":20000,"interval":5000} 1 
same string {"timeout":20000,"interval":5000} 1 
same empty file {"timeout":20000,"interval":5000} 1 
same temporal null {"timeout":60000,"interval":48000} 0 
same temporal removed {"timeout":60000,"interval":48000} 0 
same temporal string {"timeout":60000,"interval":48000} 0 
same temporal list {"timeout":60000,"interval":48000} 0 
same heartbeat null {"timeout":20000,"interval":5000} 1 
same heartbeat string {"timeout":20000,"interval":5000} 1 
same half pair {"timeout":15000,"interval":12000} 0 
same extra heartbeat key {"timeout":20000,"interval":5000} 1 
same out of range {"timeout":20000,"interval":5000} 2 
same unknown key {"timeout":25000,"interval":4000} 0 
same repo changed {"timeout":25000,"interval":4000} 0 
same only temporal {"timeout":25000,"interval":4000} 0 
same function non-live {"timeout":20000,"interval":5000} 1 
same getter non-live {"timeout":20000,"interval":5000} 1 
same proxy {"timeout":20000,"interval":5000} 1 
same NaN non-live {"timeout":20000,"interval":5000} 1 
same date non-live {"timeout":20000,"interval":5000} 1 
same undefined non-live {"timeout":20000,"interval":5000} 1 
same self-holding {"timeout":20000,"interval":5000} 1 
same throws {"timeout":20000,"interval":5000} 1 
same built-in import {"timeout":25000,"interval":4000} 0 
same awaits {"timeout":25000,"interval":4000} 0 
same bom {"timeout":25000,"interval":4000} 0 
same crlf {"timeout":25000,"interval":4000} 0 
same unicode {"timeout":25000,"interval":4000} 0 
same argv/env {"timeout":25000,"interval":4000} 0 
DIFF relative import {"timeout":25000,"interval":4000} 0 [[],{"timeout":20000,"interval":5000},["`rigger.config.mjs` at a11d45b2145b4e2bacd1592cfcb6b84192ce2bae, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: the pinned `rigger.config.mjs` imports \"./sibling.mjs\", a module that is not built in, and a pinned config is read alone"]]
DIFF dirname read {"timeout":25000,"interval":4000} 0 [[],{"timeout":20000,"interval":5000},["`rigger.config.mjs` at 52097730fbc524b176fe963b6e9f3b48eeaacee8, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: ENOENT: no such file or directory, open '<tmp-root>/T/rigger-pinned-config-8fV51j/sibling.mjs'"]]
rows 32 diffs 2
````

### Round 10: the final runs

Every run here is at 5eff2a3c unless it says otherwise, on macOS with Node v26.15.1, through the suite slot. 5eff2a3c merges
`main` at 049193c4 into 9c8f8813, the fix, and the commit after it adds this entry alone. The merge's one conflict was the
`test/suite.sh` pin in `ci.yml`, now `d516a84033edcbc46272ff42f05cde9d616689b1d894e9a7271e1bd30911cb93`, the SHA-256 of the merged file (PV-U80).

`npm test`, the whole deterministic tier:

````text
ℹ tests 7924
ℹ pass 7922
ℹ fail 0
ℹ cancelled 0
ℹ todo 2
````

`npm run test:host -- test/config-pin-readers.test.mjs test/dispatch-activities-host.test.mjs`:

````text
✔ rigger plan acts on the checkout's own config where it holds no pin (699.185167ms)
✔ rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place (843.643542ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were (315.03425ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were (387.316209ms)
✔ rigger init, run as it runs at this head, with no starter argument, writes its one template into a repository holding no config and leaves no pin (213.618208ms)
✔ the gate script run as a process reads the config at the default branch's head where that commit holds no pin (1664.072375ms)
✔ the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another (1715.100583ms)
✔ the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission (10007.595083ms)
✔ the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit (2320.249333ms)
✔ the verdict verb rules under the topic rule of the config at the commit the default branch's pin names (966.5855ms)
✔ the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says (771.836416ms)
✔ the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, at that repository's top level wherever in it the file is, whatever a replacement ref or an inherited git variable says (1475.0345ms)
✔ the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin (438.288292ms)
✔ the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were (4398.177125ms)
✔ the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loading no file of the working tree, before any forge read or removal (1617.389459ms)
✔ every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure or rethrows it, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static (67553.154166ms)
✔ the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal (470.327833ms)
✔ the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing (509.785166ms)
✔ the heartbeat re-read reads a pinned config through L0, which records a process its git left, and rejects where the sink refuses that record (301.535ms)
✔ E1 and E2: a dispatch whose run is cancelled or terminated leaves no process of its groups within the interval and 60 seconds (9393.843459ms)
✔ E3 to E6: a dispatch cut off from the Service, by a relay refusing or holding, whose run is cancelled or terminated, leaves no process of its groups within its bound (60936.856375ms)
✔ E7, E8 and a killed worker: the Service ends the dispatch by its heartbeat timeout no later than that timeout, the interval and 60 seconds after its last contact, and the worker that comes back leaves no process of its groups within its bound (54784.848125ms)
✔ E9: a worker process sent SIGTERM leaves no process of its dispatch's groups within EXIT_BOUND (1740.131959ms)
✔ W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended (67612.517667ms)
✔ W3 and W4: a run cancelled during a workspace preparation or removal closes only after the workspace's last change is made (1149.204708ms)
✔ a card's second attempt starts no process until the first attempt's process in its group, the one outside it working in its directory, and the one descended from it outside both, have all ended (16292.613583ms)
✔ a judge's dispatch starting while another judge of the same card runs in the same attempt ends no process of that other dispatch, and a later run's judges on the same worker start only once an earlier run's maker has ended (2571.733667ms)
✔ a change to the heartbeat values in the config file a running worker process reads schedules its next dispatch under the new timeout, heartbeating at the new interval (36958.043584ms)
✔ a dispatch scheduled on a queue no worker polls, whose heartbeat values change before a worker takes it, runs under the values `decide` read (24423.40325ms)
ℹ tests 29
ℹ pass 29
ℹ fail 0
ℹ cancelled 0
ℹ todo 0
````

That is the second attempt. The first, at 9c8f8813 on the same host, ended 28 pass and 1 fail, and stopped the
job before anything was committed:

````text
✖ W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended (63862.332916ms)
  AssertionError [ERR_ASSERTION]: W2 while prepared: the maker wrote after the Service closed the cancelled run
  true !== false
      at cutOffWhilePrepared (test/dispatch-activities-host.test.mjs:500:10)
````

The failing case is `main`'s. It hands its own fixed heartbeat pair, reads no config, and calls nothing this card
changes. Its cause is not established here. The same file passed at ed93b8b3 on this host and at 538f7da2 on
a second macOS host. Between the attempts that test ran alone three times at 5eff2a3c:

````text
✔ W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended (65984.438542ms)
✔ W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended (62974.857167ms)
✔ W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended (63772.425833ms)
````

### Round 10: receipts and proof diff

Run at 9c8f8813. Every unmutated and restored run passes. The proof diff gives "no verdict at the base" for each test, each passing
at the head, because `src/config/pin.mjs` does not exist at the base and the file does not load there.

| receipt | mutation | status |
|---|---|---|
| `r10-01-reread-judged-whole` | the re-read asks for the pinned config judged whole, the reported fault | killed: `a read judges the heartbeat beside the settings the start re …` |
| `r10-02-ordinary-unjudged` | every pinned read skips the validator, against item 14 | killed: `consumerConfig refuses a pinned config the validator refuses …` |
| `r10-03-refusal-swallowed` | a record the sink refused becomes a refused read | killed: `a read whose git left a process the event sink refused to re …` |
| `r10-04-last-pair` | a refused read replaces the last pair | killed: `each read takes the heartbeat values from the config file as …`; `each read takes the heartbeat values from the config at the …`; `a read judges the heartbeat beside the settings the start re …` |
| `r10-05-start-settings` | the heartbeat is judged beside the settings the file now holds | killed: `each read takes the heartbeat values from the config file as …`; `a read judges the heartbeat beside the settings the start re …` |
| `r10-06-interval-wording` | the refusal of an interval not below its timeout is reworded, a fact no requirement fixes | survived, as it should |

To leave room under the push hook's limit, round 10 gives each receipt's `unmutated` and `restored` run, in every
round, as its `exit`, `timedOut` and `count`, and the rest of what was quoted by size and `sha256`.

### `r10-01-reread-judged-whole`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor ', judge: false }' --count 1 --replacement ' }' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "9c8f88133ebdd12442ae389cb7532bf8c11932a9",
"base": "35d66b5a55b0fb15dbf9972eec11f638d290a62f",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "b1caceeb47209868c6f8e2ada25104eca18c1c3890b6ffd812c3f85626275790"
}
},
"anchor": {
"text": ", judge: false }",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"beforeRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"afterRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"status": ""
},
"readBack": {
"bytes": 4411,
"sha256": "0aba93a4c5dfda8647c377eee4860a1c8de82d664b009b58224e6ffba39e54c8"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 661405a9..00fbb110 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -41,7 +41,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {\n  * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.\n  */\n async function judged(target, started) {\n-  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });\n+  const { config, problem } = await consumerConfig(target, { ask: askParent });\n   if (problem !== undefined) return { refusals: [problem] };\n   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };\n   const inEffect = { ...started, temporal: { ...started.temporal } };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 60774,
"sha256": "eb5823acf2e27d68a3bb9ffc6bac9a100e263c0e76b428e97d8d500f2252695e"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051328
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "3b40cbf5bbb8813815e2471b2f901e99d5a616b5f3a8e8fa22346b2f3767c475"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 4,
"tests": {
"bytes": 26972,
"sha256": "282223b166dab989508de2da246ee885edc87b1e2b4d20a39376b9957da0ca95"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "a read judges the heartbeat beside the settings the start read, whatever a setting that is not live now holds, and answers the same for an edit saved to a live config and for one a pin moves to",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly deep-equal:\n+ actual - expected\n\n+ [\n+   \"a valid heartbeat beside an invalid setting that is not live: pinned: `rigger.config.mjs` at 515c533829e00803920241fb560ab44b3e4488b8, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 4000,\\n' +\n+     '-   timeout: 25000\\n' +\n+     '  }\\n',\n+   'a valid heartbeat beside a required setting removed: pinned: `rigger.config.mjs` at 44231e217c9e8bdc2f955a8ae772c2a4473556d1, which `rigger.pin.json` names, is refused: `roles` is required, and the config does not name it\\n' +\n+     '\\n' +\n+     'true !== false\\n',\n+   \"a valid heartbeat beside an invalid `temporal` key that is not live: pinned: `rigger.config.mjs` at 452821adc3bcdb5e57f5cfa44348a82742026ccb, which `rigger.pin.json` names, is refused: `temporal.tls` must be `false`, `true` or an object of `caFile`, `certFile`, `keyFile`, `serverName`, and the config gives 'yes'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 4000,\\n' +\n+     '-   timeout: 25000\\n' +\n+     '  }\\n',\n+   'an invalid heartbeat beside an invalid setting that is not live: Expected values to be strictly deep-equal:\\n' +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  [\\n' +\n+     '+   \"`rigger.config.mjs` at 6b3f927a2e36a2353348951bda6c46896002b64a, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives \\'many\\'; `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000\"\\n' +\n+     \"-   '`temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000'\\n\" +\n+     '  ]\\n',\n+   'an invalid heartbeat beside a changed, valid setting that is not live: Expected values to be strictly deep-equal:\\n' +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  [\\n' +\n+     \"+   '`rigger.config.mjs` at e47bde9afe17433bbabcb53177703ad9abc7a64b, which `rigger.pin.json` names, is refused: `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000'\\n\" +\n+     \"-   '`temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000'\\n\" +\n+     '  ]\\n',\n+   \"a heartbeat removed beside an invalid setting that is not live: pinned: `rigger.config.mjs` at 8e782e91fc83c5e3ee3cac23759e9808d58664bc, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '  }\\n',\n+   'a module with no default export: pinned: `rigger.config.mjs` at 1b6b2724d9ab454531ff632b6bba834b421832f9, which `rigger.pin.json` names, is refused: `the config` holds no declarations, and Rigger reads undefined as none\\n' +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '  }\\n',\n+   \"a module that cannot be loaded: pinned: `rigger.config.mjs` at 78fdae49f05e4ec36dd8973261212cca84f71746, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: Unexpected token ';'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '  }\\n',\n+   \"a valid heartbeat after a refusal, beside an invalid setting that is not live: pinned: `rigger.config.mjs` at c3315c270e001abe9a5f86dafb4702211300e01c, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 4000,\\n' +\n+     '-   timeout: 25000\\n' +\n+     '  }\\n'\n+ ]\n- []\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 4790,
"sha256": "6c65c543f2e10d04ae44dfda56a0866f835d91d69eb67dd589496a03f573cd19"
},
"actual": "[\n  \"a valid heartbeat beside an invalid setting that is not live: pinned: `rigger.config.mjs` at 515c533829e00803920241fb560ab44b3e4488b8, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 4000,\\n' +\n    '-   timeout: 25000\\n' +\n    '  }\\n',\n  'a valid heartbeat beside a required setting removed: pinned: `rigger.config.mjs` at 44231e217c9e8bdc2f955a8ae772c2a4473556d1, which `rigger.pin.json` names, is refused: `roles` is required, and the config does not name it\\n' +\n    '\\n' +\n    'true !== false\\n',\n  \"a valid heartbeat beside an invalid `temporal` key that is not live: pinned: `rigger.config.mjs` at 452821adc3bcdb5e57f5cfa44348a82742026ccb, which `rigger.pin.json` names, is refused: `temporal.tls` must be `false`, `true` or an object of `caFile`, `certFile`, `keyFile`, `serverName`, and the config gives 'yes'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 4000,\\n' +\n    '-   timeout: 25000\\n' +\n    '  }\\n',\n  'an invalid heartbeat beside an invalid setting that is not live: Expected values to be strictly deep-equal:\\n' +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  [\\n' +\n    '+   \"`rigger.config.mjs` at 6b3f927a2e36a2353348951bda6c46896002b64a, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives \\'many\\'; `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000\"\\n' +\n    \"-   '`temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000'\\n\" +\n    '  ]\\n',\n  'an invalid heartbeat beside a changed, valid setting that is not live: Expected values to be strictly deep-equal:\\n' +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  [\\n' +\n    \"+   '`rigger.config.mjs` at e47bde9afe17433bbabcb53177703ad9abc7a64b, which `rigger.pin.json` names, is refused: `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000'\\n\" +\n    \"-   '`temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000'\\n\" +\n    '  ]\\n',\n  \"a heartbeat removed beside an invalid setting that is not live: pinned: `rigger.config.mjs` at 8e782e91fc83c5e3ee3cac23759e9808d58664bc, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '  }\\n',\n  'a module with no default export: pinned: `rigger.config.mjs` at 1b6b2724d9ab454531ff632b6bba834b421832f9, which `rigger.pin.json` names, is refused: `the config` holds no declarations, and Rigger reads undefined as none\\n' +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '  }\\n',\n  \"a module that cannot be loaded: pinned: `rigger.config.mjs` at 78fdae49f05e4ec36dd8973261212cca84f71746, which `rigger.pin.json` names: `rigger.config.mjs` could not be read: Unexpected token ';'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '  }\\n',\n  \"a valid heartbeat after a refusal, beside an invalid setting that is not live: pinned: `rigger.config.mjs` at c3315c270e001abe9a5f86dafb4702211300e01c, which `rigger.pin.json` names, is refused: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 4000,\\n' +\n    '-   timeout: 25000\\n' +\n    '  }\\n'\n]",
"expected": "[]"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "6367d1de66f4ff2b42ddab78dee1e2cf88280ecd32ad16925fbdccf98178bc17"
}
}
}

exit 0
````

### `r10-02-ordinary-unjudged`

````text
$ npm run -s mutation:receipt -- --source src/cli/doctor.mjs --anchor '{ judge = true, ...options }' --count 1 --replacement '{ judge = false, ...options }' --test test/config-pin.test.mjs --test-name-pattern 'validator refuses'
{
"tool": "mutation:receipt",
"head": "9c8f88133ebdd12442ae389cb7532bf8c11932a9",
"base": "35d66b5a55b0fb15dbf9972eec11f638d290a62f",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "9d297d466d3c324ab479ff7321dc2889873936cd41c73b22c57fff3fc2bec115"
}
},
"anchor": {
"text": "{ judge = true, ...options }",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "7939b20d36511df968da5460fc7b271468ab0870d8ef5dc60452c9a549f02515",
"beforeRunHash": "7939b20d36511df968da5460fc7b271468ab0870d8ef5dc60452c9a549f02515",
"afterRunHash": "7939b20d36511df968da5460fc7b271468ab0870d8ef5dc60452c9a549f02515",
"status": ""
},
"readBack": {
"bytes": 63423,
"sha256": "00820005a594d3505e18974427585f1949497f52bf7f8eb3b2a3dc3544a570fa"
},
"diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex ab3c6926..adb0ec07 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -556,7 +556,7 @@ export async function consumerConfig(target, options = {}) {\n  * with every import it makes of a module not built in refused, so no file of the working tree is\n  * loaded. The validator rules on it here, because the refusal must name the commit, unless `judge` is false.\n  */\n-async function pinnedConfig(target, pin, { judge = true, ...options }) {\n+async function pinnedConfig(target, pin, { judge = false, ...options }) {\n   let parsed;\n   try {\n     parsed = parsePin(readFileSync(pin, 'utf8'));\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 28793,
"sha256": "575ab435f25653f31582bb7a301dbf27e7357858d75a8ae46e85ea487a03dd9c"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051334
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "4f23f949d403e36e2de33a2a25a403c2d8fa2c9e7c291db0a2299645e514704d"
},
"command": {
"bytes": 292,
"sha256": "4ff46df06b7807b9edec334923ea8bf2925e1d7975e63a24d31a399ef11a80fe"
},
"count": 1,
"tests": {
"bytes": 12652,
"sha256": "165402d60a4343c8c28a336ccce06d08d2d41926f57f14cb93bbc4dd5cb4cdb4"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 2693,
"sha256": "9dbfd0e4c6c7f5a47ea75548e10eac250776691b2f219e67bb64f40cc712b370"
},
"actual": "{\n  repo: 'acme/widgets',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'rigger-{number}' },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
"expected": "undefined"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 1,
"rest": {
"bytes": 679,
"sha256": "1684b49acc6a375af536ca9e5867dfbe24c5ae32c0f7dd1f8974bf05ca7923c1"
}
}
}

exit 0
````

### `r10-03-refusal-swallowed`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor 'if (failure.code === EVENT_REFUSED) reject(failure);' --count 1 --replacement '' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "9c8f88133ebdd12442ae389cb7532bf8c11932a9",
"base": "35d66b5a55b0fb15dbf9972eec11f638d290a62f",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "9938525bf7d444eaccba5349ac1106b6f66ebac02cfe8c00030012bfae8a442b"
}
},
"anchor": {
"text": "if (failure.code === EVENT_REFUSED) reject(failure);",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"beforeRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"afterRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"status": ""
},
"readBack": {
"bytes": 4373,
"sha256": "29694cb187b91bfe416d56d72c7aa3d518ee9d6294655acb63cf143d24553d16"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 661405a9..28a0bf5a 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -70,7 +70,7 @@ function readInThread(asking, run) {\n       try {\n         thread.postMessage({ said: await run(command, args, timeout) });\n       } catch (failure) {\n-        if (failure.code === EVENT_REFUSED) reject(failure);\n+        \n         thread.postMessage({ failure: { message: failure.message, code: failure.code } });\n       }\n     });\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 16069,
"sha256": "7d92d0c58e3a2462d44fc34a3d6171a3f9626a76b2c69d32418b0b6874bd66d9"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051338
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "20798d329dca2a9c8ad17919272727b644a6d88902f816e89b7950571cfc3330"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 4,
"tests": {
"bytes": 4617,
"sha256": "6118ccd1b4d5623264ef1ef4b5f46d50abb4ecd8b5cadfd16c3652e9ba28e420"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made",
"error": {
"name": "AssertionError",
"message": "Missing expected rejection (Error).",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 372,
"sha256": "b3469d3fe100cd722b11de2c53daa5dd5655c07794110c845e8d96b854685316"
},
"actual": "undefined",
"expected": "Error: the event sink refused 1 event\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-34gMka/tree/test/live-settings.test.mjs:110:33)\n    at Test.runInAsyncScope (node:internal/test_runner/test:896:14)\n    at Test.run (node:internal/test_runner/test:1446:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:1018:7)"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "ab990532ee478287e8e85f73d70a59dc7bd743e497a37b646ca66b4bdb605112"
}
}
}

exit 0
````

### `r10-04-last-pair`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor 'if (refused.length === 0) last = pair;' --count 1 --replacement 'last = pair;' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "9c8f88133ebdd12442ae389cb7532bf8c11932a9",
"base": "35d66b5a55b0fb15dbf9972eec11f638d290a62f",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "7efda82844a72e2432a32a934d0f6738d586735e57da3c87c983febee070e38b"
}
},
"anchor": {
"text": "if (refused.length === 0) last = pair;",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"beforeRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"afterRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"status": ""
},
"readBack": {
"bytes": 4399,
"sha256": "2b7c7b92badfc65a2634406e59eca4c87b3a288c33adeb1b357df603417eeb32"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 661405a9..b4e05dc0 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -28,7 +28,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {\n     read: async () => {\n       const { pair, refusals } = await readInThread({ target, started }, (command, args, timeout) => ask(command, args, { emitter, timeout }));\n       refused = refusals;\n-      if (refused.length === 0) last = pair;\n+      last = pair;\n       return last;\n     },\n     refusals: () => [...refused],\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 35129,
"sha256": "92e2a335b5b4207d0587bf03f899ac808510236d722e533e096948b6c1a629dc"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051346
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "63895cd8aa65042386a8bcf1a77775870cd411305a7613e615af04c35bf4d868"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 4,
"tests": {
"bytes": 14204,
"sha256": "2f34a8cccd20e01771464d37851a4b6f93c267015871839efc0d6c362b0d5810"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused",
"error": {
"name": "AssertionError",
"message": "the last valid pair stays\n+ actual - expected\n\n  {\n+   interval: 50000,\n-   interval: 3000,\n    timeout: 40000\n  }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 447,
"sha256": "0e4143f6c2d3d53dc35c7738a1ee756792f046308e1c3bfe801fef423b18128c"
},
"actual": "{ timeout: 40000, interval: 50000 }",
"expected": "{ timeout: 40000, interval: 3000 }"
},
"kind": "assertion"
},
{
"name": "each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused",
"error": {
"name": "AssertionError",
"message": "a pin that cannot be read keeps the last valid pair\n+ actual - expected\n\n+ undefined\n- {\n-   interval: 4000,\n-   timeout: 25000\n- }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 464,
"sha256": "68143d5f1aa16dd4f42a9532a36388e77d19456d435fa2533fa04583915e2205"
},
"actual": "undefined",
"expected": "{ timeout: 25000, interval: 4000 }"
},
"kind": "assertion"
},
{
"name": "a read judges the heartbeat beside the settings the start read, whatever a setting that is not live now holds, and answers the same for an edit saved to a live config and for one a pin moves to",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly deep-equal:\n+ actual - expected\n\n+ [\n+   'an invalid heartbeat beside an invalid setting that is not live: live: `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000\\n' +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 50000,\\n' +\n+     '+   timeout: 40000\\n' +\n+     '-   interval: 2000,\\n' +\n+     '-   timeout: 30000\\n' +\n+     '  }\\n',\n+   'an invalid heartbeat beside a changed, valid setting that is not live: live: `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000\\n' +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 50000,\\n' +\n+     '+   timeout: 40000\\n' +\n+     '-   interval: 2000,\\n' +\n+     '-   timeout: 30000\\n' +\n+     '  }\\n',\n+   'a module with no default export: live: `the config` holds no declarations, and Rigger reads undefined as none\\n' +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '+ undefined\\n' +\n+     '- {\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '- }\\n',\n+   \"a module that cannot be loaded: live: `rigger.config.mjs` could not be read: Unexpected token ';'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '+ undefined\\n' +\n+     '- {\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '- }\\n'\n+ ]\n- []\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 1822,
"sha256": "108360943656683f62ce69b9a7899e77312cd89fb33434c93d127ecd9bd3097a"
},
"actual": "[\n  'an invalid heartbeat beside an invalid setting that is not live: live: `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000\\n' +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 50000,\\n' +\n    '+   timeout: 40000\\n' +\n    '-   interval: 2000,\\n' +\n    '-   timeout: 30000\\n' +\n    '  }\\n',\n  'an invalid heartbeat beside a changed, valid setting that is not live: live: `temporal.heartbeat.interval` must be below `temporal.heartbeat.timeout`, and the config gives an interval of 50000 beside a timeout of 40000\\n' +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 50000,\\n' +\n    '+   timeout: 40000\\n' +\n    '-   interval: 2000,\\n' +\n    '-   timeout: 30000\\n' +\n    '  }\\n',\n  'a module with no default export: live: `the config` holds no declarations, and Rigger reads undefined as none\\n' +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '+ undefined\\n' +\n    '- {\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '- }\\n',\n  \"a module that cannot be loaded: live: `rigger.config.mjs` could not be read: Unexpected token ';'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '+ undefined\\n' +\n    '- {\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '- }\\n'\n]",
"expected": "[]"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "23b0de7e77b75a6d9056283b6a7d5293842de177fa88eb512ce6d0f4b933052e"
}
}
}

exit 0
````

### `r10-05-start-settings`

````text
$ npm run -s mutation:receipt -- --source src/config/live.mjs --anchor '{ ...started, temporal: { ...started.temporal } }' --count 1 --replacement '{ ...config, temporal: { ...config.temporal } }' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "9c8f88133ebdd12442ae389cb7532bf8c11932a9",
"base": "35d66b5a55b0fb15dbf9972eec11f638d290a62f",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "killed",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "4801ebad18910c93a0c6dc959f840cbefa09de709dcf738c4c05f3fc446daa08"
}
},
"anchor": {
"text": "{ ...started, temporal: { ...started.temporal } }",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"beforeRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"afterRunHash": "7172ab7279fbc59658d7fd5ab60afb1a22a17e617697d0adc05f4ca61e3ab8c2",
"status": ""
},
"readBack": {
"bytes": 4423,
"sha256": "34489e84d31e6abb3669570549f7730e2ec5702cef71ad13bf26c631bb4b9405"
},
"diff": "diff --git a/src/config/live.mjs b/src/config/live.mjs\nindex 661405a9..152eb1c4 100644\n--- a/src/config/live.mjs\n+++ b/src/config/live.mjs\n@@ -44,7 +44,7 @@ async function judged(target, started) {\n   const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });\n   if (problem !== undefined) return { refusals: [problem] };\n   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };\n-  const inEffect = { ...started, temporal: { ...started.temporal } };\n+  const inEffect = { ...config, temporal: { ...config.temporal } };\n   delete inEffect.temporal.heartbeat;\n   if (config.temporal?.heartbeat !== undefined) inEffect.temporal.heartbeat = config.temporal.heartbeat;\n   return { pair: heartbeatOf(inEffect), refusals: validate(inEffect) };\n",
"mutant": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 42314,
"sha256": "cd5ff84e82144d8327cfc7e3801982cc798476703d953f333b5e258a644c3a15"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051355
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "d96b8aec7c4283524dcb185e9c09cbee16cdc8a193441e28ddc5b153f5b00000"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 4,
"tests": {
"bytes": 17768,
"sha256": "0dad9b8f18b9a8e9d09a77e7a29cea77ea8437834e92c87745611db55fc9cbb0"
},
"fileVerdicts": [],
"events": []
},
"failures": [
{
"name": "each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused",
"error": {
"name": "AssertionError",
"message": "a change to a setting that is not live is not read\n+ actual - expected\n\n  {\n+   interval: 48000,\n+   timeout: 60000\n-   interval: 3000,\n-   timeout: 40000\n  }\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 491,
"sha256": "ac0bf3fc887ef5aa562e15f7967f8b8e38fc64fb315dd22a0af6ca8d70ba0d0b"
},
"actual": "{ timeout: 60000, interval: 48000 }",
"expected": "{ timeout: 40000, interval: 3000 }"
},
"kind": "assertion"
},
{
"name": "a read judges the heartbeat beside the settings the start read, whatever a setting that is not live now holds, and answers the same for an edit saved to a live config and for one a pin moves to",
"error": {
"name": "AssertionError",
"message": "Expected values to be strictly deep-equal:\n+ actual - expected\n\n+ [\n+   \"a valid heartbeat beside an invalid setting that is not live: live: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 4000,\\n' +\n+     '-   timeout: 25000\\n' +\n+     '  }\\n',\n+   'a valid heartbeat beside a required setting removed: live: `roles` is required, and the config does not name it\\n' +\n+     '\\n' +\n+     'true !== false\\n',\n+   \"a valid heartbeat beside an invalid `temporal` key that is not live: live: `temporal.tls` must be `false`, `true` or an object of `caFile`, `certFile`, `keyFile`, `serverName`, and the config gives 'yes'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 4000,\\n' +\n+     '-   timeout: 25000\\n' +\n+     '  }\\n',\n+   \"a heartbeat removed beside an invalid setting that is not live: live: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '  }\\n',\n+   'a module with no default export: live: `the config` holds no declarations, and Rigger reads undefined as none\\n' +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '  }\\n',\n+   \"a module that cannot be loaded: live: `rigger.config.mjs` could not be read: Unexpected token ';'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 48000,\\n' +\n+     '-   timeout: 60000\\n' +\n+     '  }\\n',\n+   \"a valid heartbeat after a refusal, beside an invalid setting that is not live: live: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n+     '+ actual - expected\\n' +\n+     '\\n' +\n+     '  {\\n' +\n+     '+   interval: 2000,\\n' +\n+     '+   timeout: 30000\\n' +\n+     '-   interval: 4000,\\n' +\n+     '-   timeout: 25000\\n' +\n+     '  }\\n'\n+ ]\n- []\n",
"code": "ERR_ASSERTION",
"stack": {
"bytes": 2704,
"sha256": "96ebaec13e46623fedd9738bf6bd17a0b238b6354ede269abcf4873d7a2aef4d"
},
"actual": "[\n  \"a valid heartbeat beside an invalid setting that is not live: live: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 4000,\\n' +\n    '-   timeout: 25000\\n' +\n    '  }\\n',\n  'a valid heartbeat beside a required setting removed: live: `roles` is required, and the config does not name it\\n' +\n    '\\n' +\n    'true !== false\\n',\n  \"a valid heartbeat beside an invalid `temporal` key that is not live: live: `temporal.tls` must be `false`, `true` or an object of `caFile`, `certFile`, `keyFile`, `serverName`, and the config gives 'yes'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 4000,\\n' +\n    '-   timeout: 25000\\n' +\n    '  }\\n',\n  \"a heartbeat removed beside an invalid setting that is not live: live: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '  }\\n',\n  'a module with no default export: live: `the config` holds no declarations, and Rigger reads undefined as none\\n' +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '  }\\n',\n  \"a module that cannot be loaded: live: `rigger.config.mjs` could not be read: Unexpected token ';'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 48000,\\n' +\n    '-   timeout: 60000\\n' +\n    '  }\\n',\n  \"a valid heartbeat after a refusal, beside an invalid setting that is not live: live: `concurrency` must be a positive whole number, and the config gives 'many'\\n\" +\n    '+ actual - expected\\n' +\n    '\\n' +\n    '  {\\n' +\n    '+   interval: 2000,\\n' +\n    '+   timeout: 30000\\n' +\n    '-   interval: 4000,\\n' +\n    '-   timeout: 25000\\n' +\n    '  }\\n'\n]",
"expected": "[]"
},
"kind": "assertion"
}
],
"restored": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "c253c7ccd87cc02bef6869ac507d161d8f42327aa1cb978ecc2382897b32be7a"
}
}
}

exit 0
````

### `r10-06-interval-wording`

````text
$ npm run -s mutation:receipt -- --source src/config/validate.mjs --anchor 'must be below' --count 1 --replacement 'has to be under' --test test/live-settings.test.mjs
{
"tool": "mutation:receipt",
"head": "9c8f88133ebdd12442ae389cb7532bf8c11932a9",
"base": "35d66b5a55b0fb15dbf9972eec11f638d290a62f",
"dependencyChanges": [],
"check4": "Check 4, what the mutation did, is the maker's to state.",
"mutated": true,
"status": "survived",
"unmutated": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "522f3002783ede0cf337591124b16ce3c6ab26e8ddbc9fd97244f1a370e259eb"
}
},
"anchor": {
"text": "must be below",
"expected": 1,
"found": 1
},
"restoration": {
"preimageHash": "759c0466df2ab37401b1ec80e08393ca5b0ee05a8540a5fe93f123c9fd53d167",
"beforeRunHash": "759c0466df2ab37401b1ec80e08393ca5b0ee05a8540a5fe93f123c9fd53d167",
"afterRunHash": "759c0466df2ab37401b1ec80e08393ca5b0ee05a8540a5fe93f123c9fd53d167",
"status": ""
},
"readBack": {
"bytes": 56809,
"sha256": "2fc991aeec8ed9e5eb03d340143f007c265b3ecfc67990c81722163a3c31886d"
},
"diff": "diff --git a/src/config/validate.mjs b/src/config/validate.mjs\nindex ef055fc9..de99e6c6 100644\n--- a/src/config/validate.mjs\n+++ b/src/config/validate.mjs\n@@ -950,7 +950,7 @@ function readHeartbeat(heartbeat, refusals) {\n   if (!spaced) refusals.push(`\\`temporal.heartbeat.interval\\` must be a whole number of milliseconds from ${LEAST_HEARTBEAT_INTERVAL}, and the config gives ${inspect(heartbeat.interval)}`);\n   if (!timed || !spaced || !Object.hasOwn(heartbeat, 'interval')) return;\n   const { timeout, interval } = heartbeatOf({ temporal: { heartbeat } });\n-  if (interval >= timeout) refusals.push(`\\`temporal.heartbeat.interval\\` must be below \\`temporal.heartbeat.timeout\\`, and the config gives an interval of ${interval} beside a timeout of ${timeout}`);\n+  if (interval >= timeout) refusals.push(`\\`temporal.heartbeat.interval\\` has to be under \\`temporal.heartbeat.timeout\\`, and the config gives an interval of ${interval} beside a timeout of ${timeout}`);\n }\n \n /** The keys a `temporal.tls` object may hold, each optional (`R-CONFIG-17`). */\n",
"mutant": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 13488,
"sha256": "7971bd7ae4f80919cb335292dee9f80212b384494a9579b13515739453bfd0a6"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051364
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "e1e89466f5691e9401198bae174819a4cded0baba77fb693ed8fc8a5c5f56777"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 4,
"tests": {
"bytes": 3417,
"sha256": "f30aaaf7b35961752de89115c661692cb68a183c8c73314517cd364f865e3fa9"
},
"fileVerdicts": [],
"events": []
},
"failures": [],
"restored": {
"exit": 0,
"timedOut": false,
"count": 4,
"rest": {
"bytes": 681,
"sha256": "689708cb9c04e33d0f4c0f107c71e4ed8c207d1fde5cb6e8f1966c575db0dff3"
}
}
}

exit 0
````

### `r10-20-proof-diff-live`

````text
$ npm run -s proof:diff -- test/live-settings.test.mjs --timeout 600
{
"tool": "proof:diff",
"head": "9c8f88133ebdd12442ae389cb7532bf8c11932a9",
"base": "35d66b5a55b0fb15dbf9972eec11f638d290a62f",
"dependencyChanges": [],
"runs": {
"base": {
"exit": 1,
"timedOut": false,
"stdout": {
"bytes": 8510,
"sha256": "4fd3eca029663edd2f36e1103e7842b2e2f3cf94b19fafbe461ac6a48a82d99b"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051370
},
"native": {
"pid": <pid>,
"code": 1,
"signal": null
},
"capture": {
"bytes": 243,
"sha256": "29bc2c04433c32668e466a2ba1b4d695b0290ff6023ee3fc71a5db6a5b2e90a4"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 1,
"tests": [],
"fileVerdicts": [
{
"name": "test/live-settings.test.mjs",
"nesting": 0,
"testNumber": 1,
"testId": 1,
"parentId": 0,
"details": {
"duration_ms": 43.729875,
"type": "test",
"error": {
"name": "Error",
"message": "test failed",
"code": "ERR_TEST_FAILURE",
"failureType": "testCodeFailure",
"exitCode": 7,
"signal": null,
"cause": {
"name": "string",
"message": "'test failed'"
},
"actual": "undefined",
"expected": "undefined"
},
"assertion": false
},
"tags": [],
"line": 1,
"column": 1,
"file": "<tmp-root>/T/rigger-proof-LjGMlq/tree/test/live-settings.test.mjs",
"outcome": "fail",
"identity": {
"bytes": 103,
"sha256": "a6bc6773abf724e9c55e4b230d6f3f48f55ff04fd730c10deccf1f7dbae8d47b"
}
}
],
"events": [],
"reason": "file verdict; no named tests reached a verdict",
"status": "no verdict"
},
"head": {
"exit": 0,
"timedOut": false,
"stdout": {
"bytes": 13492,
"sha256": "fbbab1f1f556cdd1278f2150a0bd68e2075a3a719cd5071fc227dbb05770065a"
},
"stderr": {
"bytes": 0,
"sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
},
"process": {
"group": <pid>,
"started": 1798051371
},
"native": {
"pid": <pid>,
"code": 0,
"signal": null
},
"capture": {
"bytes": 244,
"sha256": "5aa199133d10568a4db444d5a0bd76901cb2273e650ab258ef625e579cd204f9"
},
"command": {
"bytes": 254,
"sha256": "7f905174531dd9d8b8c1cb677c14f129463444addfdee5f2091470064031e040"
},
"count": 4,
"tests": {
"bytes": 3417,
"sha256": "6a1d947b176372cf73cffccc3425cf6aaa8ee38aac446d183e944c3abe405d78"
},
"fileVerdicts": [],
"events": [],
"status": "pass"
}
},
"tests": [
{
"name": "each read takes the heartbeat values from the config file as it is then, with no restart, and keeps the last valid pair where the file's is refused",
"identity": {
"bytes": 224,
"sha256": "e2c9880be7c1e9ce527314999cb5d43c24be4599223df22f22a4f56fb335fb28"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "each read takes the heartbeat values from the config at the commit the checkout's pin names as it is then, and keeps the last valid pair where the pin's is refused",
"identity": {
"bytes": 240,
"sha256": "366a1bc825ccc5f30a11ef83220ecdf0ec10e0a9e793cda63fcffd4ceabb9a56"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "a read whose git left a process the event sink refused to record rejects with that refusal, and the next read is made",
"identity": {
"bytes": 195,
"sha256": "f52ceabd1b93ef27a2c0ce211f5c41195befdc90000411b077be1228029fd3e4"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
},
{
"name": "a read judges the heartbeat beside the settings the start read, whatever a setting that is not live now holds, and answers the same for an edit saved to a live config and for one a pin moves to",
"identity": {
"bytes": 271,
"sha256": "b822795ec614c0bba774db25b980552731900c5e841519bbf406d9fc16374a7b"
},
"base": "no verdict",
"head": "pass",
"baseReason": "file verdict; no named tests reached a verdict",
"status": "no verdict at the base"
}
]
}

exit 0
````

### Round 11: `main` merged again, and the runs at that merge

12208b50 merges `main` at 7ff9fa4a into 9899f8ff. The one conflict was the `test/suite.sh` pin in `ci.yml`, now
`d30e979f697976fc86ef5f525679e974994ad162ddad7e55d30a5a9f4fd74acb`, computed from the merged file (PV-U80). `npm run matrix`
regenerated the matrix. No other file was edited by hand, and the commit after the merge adds this entry alone.

These ran at 12208b50 on macOS with Node v26.15.1, through the suite slot. `npm test`, the whole deterministic tier:

````text
ℹ tests 7990
ℹ pass 7988
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
````

`npm run test:host -- test/config-pin-readers.test.mjs test/dispatch-activities-host.test.mjs`:

````text
✔ rigger plan acts on the checkout's own config where it holds no pin (717.677292ms)
✔ rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place (859.554ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were (316.426209ms)
✔ rigger plan refuses a pin naming a commit absent from the checkout, though an object store the environment names holds it, and leaves its refs and objects as they were (408.0095ms)
✔ rigger init, run as it runs at this head, with no starter argument, writes its one template into a repository holding no config and leaves no pin (230.571375ms)
✔ the gate script run as a process reads the config at the default branch's head where that commit holds no pin (1724.146542ms)
✔ the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another (1775.986833ms)
✔ the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission (10316.288084ms)
✔ the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit (2385.801ms)
✔ the verdict verb rules under the topic rule of the config at the commit the default branch's pin names (1048.716959ms)
✔ the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says (810.339875ms)
✔ the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, at that repository's top level wherever in it the file is, whatever a replacement ref or an inherited git variable says (1561.864917ms)
✔ the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin (473.617125ms)
✔ the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were (4979.080834ms)
✔ the sweep refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config's own code runs, loading no file of the working tree, before any forge read or removal (1798.554208ms)
✔ every reader of a pinned config refuses it where it reaches a module of the working tree by a static import, import() or require(), whatever base createRequire is given and though the config catches the failure or rethrows it, and by a parent-relative, absolute or file: URL specifier, naming the import and loading no file of the working tree, before the config's own code runs where the import is static (71300.799959ms)
✔ the sweep refuses a pin naming a commit absent from its repository, though an object store the environment names holds it, before any forge read or removal (497.46975ms)
✔ the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing (528.337291ms)
✔ the heartbeat re-read reads a pinned config through L0, which records a process its git left, and rejects where the sink refuses that record (304.414958ms)
✔ E1 and E2: a dispatch whose run is cancelled or terminated leaves no process of its groups within the interval and 60 seconds (9440.332708ms)
✔ E3 to E6: a dispatch cut off from the Service, by a relay refusing or holding, whose run is cancelled or terminated, leaves no process of its groups within its bound (61110.711292ms)
✔ E7, E8 and a killed worker: the Service ends the dispatch by its heartbeat timeout no later than that timeout, the interval and 60 seconds after its last contact, and the worker that comes back leaves no process of its groups within its bound (54803.613667ms)
✔ E9: a worker process sent SIGTERM leaves no process of its dispatch's groups within EXIT_BOUND (1726.1875ms)
✔ W1 and W2: a cancelled run whose dispatch is slow to end, or was cut off until the Service timed it out, closes only after the last process of its groups has ended (67417.171875ms)
✔ W3 and W4: a run cancelled during a workspace preparation or removal closes only after the workspace's last change is made (1131.846333ms)
✔ a card's second attempt starts no process until the first attempt's process in its group, the one outside it working in its directory, and the one descended from it outside both, have all ended (16276.42275ms)
✔ a judge's dispatch starting while another judge of the same card runs in the same attempt ends no process of that other dispatch, and a later run's judges on the same worker start only once an earlier run's maker has ended (2511.962417ms)
✔ a change to the heartbeat values in the config file a running worker process reads schedules its next dispatch under the new timeout, heartbeating at the new interval (36917.344041ms)
✔ a dispatch scheduled on a queue no worker polls, whose heartbeat values change before a worker takes it, runs under the values `decide` read (24406.755ms)
ℹ tests 29
ℹ pass 29
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
````

The failure of `W1 and W2 …` that round 10 records stands as recorded, and is now card #1939. A pass here does not
show it fixed.
