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

None. Every new test carries a `// proves` claim naming a ratified row.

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

### Not done in this round: refusing every import before evaluation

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
    "stdout": {
      "bytes": 4812,
      "sha256": "d6fbe39ca1a06b7359d6f913f3bba4fbd6d935447b21cb68e991aa6bfa28394e"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746596
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4812,
        "sha256": "d6fbe39ca1a06b7359d6f913f3bba4fbd6d935447b21cb68e991aa6bfa28394e",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig acts on the config at the commit",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 88.282625,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 75,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
              "test/config-pin.test.mjs",
              75,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 7190,
        "sha256": "d822d1131a6f6238ca13b78b1808ba272716f37d946b0785db596970ff30c630",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig acts on the config at the commit",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 63.815333,
          "type": "test",
          "error": {
            "bytes": 1065,
            "sha256": "b274b79a1ccfa2968612dc08bcf43a42b7811afba9e2d995ebb98f9de1e0dabc"
          },
          "assertion": true
        },
        "tags": [],
        "line": 75,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
              "test/config-pin.test.mjs",
              75,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 4810,
      "sha256": "56a12cd0f0fcaa12c5e4791d8bd5d9aee66c8cd39123386d9c612daade136b90"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746598
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4810,
        "sha256": "56a12cd0f0fcaa12c5e4791d8bd5d9aee66c8cd39123386d9c612daade136b90",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig acts on the config at the commit",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 86.537667,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 75,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
              "test/config-pin.test.mjs",
              75,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 5123,
      "sha256": "ea8388cad1b96a55baaf04ab6e59964d685fbcfd6ea9ff4703189d594c3d7a70"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746600
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5123,
        "sha256": "ea8388cad1b96a55baaf04ab6e59964d685fbcfd6ea9ff4703189d594c3d7a70",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=partial clone",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 1,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 205.259084,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 149,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin.test.mjs",
              149,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 35581,
        "sha256": "f19e4ed18607fc8accd447805d81170c01e3b728004b5f93bc0fa2efeea5f7b6",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=partial clone",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 1,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 214.529542,
          "type": "test",
          "error": {
            "bytes": 15104,
            "sha256": "2e3297a39cf023d08c7f3403c57e3b22cc5b021a7df7b4b4f2d62909d3e0dc92"
          },
          "assertion": true
        },
        "tags": [],
        "line": 149,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin.test.mjs",
              149,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 5127,
      "sha256": "52e1e23ec76b9c8ecbdd410e699b669cb54b44e3ccf91f7df7a296282922519f"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746602
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5127,
        "sha256": "52e1e23ec76b9c8ecbdd410e699b669cb54b44e3ccf91f7df7a296282922519f",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=partial clone",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 1,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 189.989084,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 149,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin.test.mjs",
              149,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 4793,
      "sha256": "7a65036c3c4be915b790a890b8bc073f8f5a5694c8df92499068b1f7340c803a"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746605
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4793,
        "sha256": "7a65036c3c4be915b790a890b8bc073f8f5a5694c8df92499068b1f7340c803a",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig refuses each pin a row",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 1310.500208,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 116,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
              "test/config-pin.test.mjs",
              116,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 35004,
        "sha256": "7c1b9622776b006c922c0991ed19a91df3d3934cacab7837010b67c0b3d0e7fb",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig refuses each pin a row",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 950.118958,
          "type": "test",
          "error": {
            "bytes": 14980,
            "sha256": "d50258c953838fe2f44af1fd06c29396a3d42b32d5280ce308d62e195f831bc1"
          },
          "assertion": true
        },
        "tags": [],
        "line": 116,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
              "test/config-pin.test.mjs",
              116,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 4798,
      "sha256": "ef5f5dc8727c9f2edea9392e546a92f03e9977dddcf3ce28539934df4ffb4bcc"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746609
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4798,
        "sha256": "ef5f5dc8727c9f2edea9392e546a92f03e9977dddcf3ce28539934df4ffb4bcc",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig refuses each pin a row",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 1304.76725,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 116,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
              "test/config-pin.test.mjs",
              116,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 7285,
      "sha256": "592b98668b09a1a0e7929b5195dc5ed6c429910f940d39de1ffe2925214fd998"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797750542
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7285,
        "sha256": "592b98668b09a1a0e7929b5195dc5ed6c429910f940d39de1ffe2925214fd998",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=importing a module beside it",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
        "nesting": 0,
        "testNumber": 1,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 97.303917,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 168,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
              "test/config-pin.test.mjs",
              168,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 2,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 131.393375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              300,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 37745,
        "sha256": "6e237f2dd659c48cf694a1d1e329d2943b5a6f4826b3646fb81856b0d30571e9",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=importing a module beside it",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
        "nesting": 0,
        "testNumber": 1,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 102.366125,
          "type": "test",
          "error": {
            "bytes": 15104,
            "sha256": "64b4bdc21c058ff1a64798e676c7bf1ca2254703007c194b9a5bd6c07b411a51"
          },
          "assertion": true
        },
        "tags": [],
        "line": 168,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
              "test/config-pin.test.mjs",
              168,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 2,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 132.630875,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              300,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 7283,
      "sha256": "c61e9620f10a71cec8f5e2003193ffdf7b08316e0bceaa4c4c63e31fbee576d4"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797750545
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7283,
        "sha256": "c61e9620f10a71cec8f5e2003193ffdf7b08316e0bceaa4c4c63e31fbee576d4",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=importing a module beside it",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
        "nesting": 0,
        "testNumber": 1,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 95.707375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 168,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
              "test/config-pin.test.mjs",
              168,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 2,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 130.529458,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              300,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 4735,
      "sha256": "6378319c9e07556d0e344c606bb39577cf3ee5753d98471eb5a9ce24f43b13f3"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746617
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4735,
        "sha256": "6378319c9e07556d0e344c606bb39577cf3ee5753d98471eb5a9ce24f43b13f3",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the validator refuses",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
        "nesting": 0,
        "testNumber": 1,
        "testId": 9,
        "parentId": 0,
        "details": {
          "duration_ms": 87.049083,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 183,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
              "test/config-pin.test.mjs",
              183,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 28794,
        "sha256": "a87ee9bdfd4f1c1a52ceaa536533c920e5beba5cc9922a6aa36b17132359b0a6",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the validator refuses",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
        "nesting": 0,
        "testNumber": 1,
        "testId": 9,
        "parentId": 0,
        "details": {
          "duration_ms": 89.401125,
          "type": "test",
          "error": {
            "bytes": 11904,
            "sha256": "f67ad490ef4ce565187f7393f96231db84d35c6b8d14fb03f6c53a4ba83af491"
          },
          "assertion": true
        },
        "tags": [],
        "line": 183,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
              "test/config-pin.test.mjs",
              183,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 4735,
      "sha256": "939fa314adef020891c74cc72688c37f6e81974d89ed9436b562faa4fc087d51"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746619
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4735,
        "sha256": "939fa314adef020891c74cc72688c37f6e81974d89ed9436b562faa4fc087d51",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the validator refuses",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
        "nesting": 0,
        "testNumber": 1,
        "testId": 9,
        "parentId": 0,
        "details": {
          "duration_ms": 91.414875,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 183,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
              "test/config-pin.test.mjs",
              183,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  }
}

exit 0
````

### `06-doctor-line`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "'the live config'" "--count" "1" "--replacement" "'the config'" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "doctor's config line" "--timeout" "60"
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
    "stdout": {
      "bytes": 7104,
      "sha256": "05cfe05a6d317b9e34acdc647e5a623dd910d8082f382939b4924369c24dc4ab"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746621
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7104,
        "sha256": "05cfe05a6d317b9e34acdc647e5a623dd910d8082f382939b4924369c24dc4ab",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 78.222167,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 196,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              196,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 99.51825,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 206,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              206,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  },
  "anchor": {
    "text": "'the live config'",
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
    "bytes": 56499,
    "sha256": "f7f81d80166f3214b6e16a90c5a6edfb5638e240bf93272003b29001eccb56b0"
  },
  "diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 9ea0aee5..1c71a85e 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -416,7 +416,7 @@ export async function configValidity({ target = process.cwd(), ask, emitter } =\n   const { config, problem, commit } = await consumerConfig(target, { ask, emitter });\n   if (problem) return { name, ok: false, detail: problem };\n   const refusals = validate(config);\n-  const validated = commit === undefined ? 'the live config' : `the config at ${commit}, which \\`${PIN}\\` names`;\n+  const validated = commit === undefined ? 'the config' : `the config at ${commit}, which \\`${PIN}\\` names`;\n   return {\n     name,\n     ok: refusals.length === 0,\n",
  "mutant": {
    "exit": 1,
    "timedOut": false,
    "stdout": {
      "bytes": 10399,
      "sha256": "9b0089a65d985fabec1feb67d6198d6e28da34fc378076e30d644402fb65d232"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746623
    },
    "native": {
      "pid": <pid>,
      "code": 1,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 10399,
        "sha256": "9b0089a65d985fabec1feb67d6198d6e28da34fc378076e30d644402fb65d232",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 67.96075,
          "type": "test",
          "error": {
            "bytes": 1523,
            "sha256": "aa12c38f9bc84402d7e3cb690defefc4f9a9c75306d984800981d46f3e6299f2"
          },
          "assertion": true
        },
        "tags": [],
        "line": 196,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              196,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 83.474583,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 206,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              206,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  },
  "failures": [
    {
      "name": "doctor's config line says it validated the live config where the checkout holds no pin",
      "error": {
        "name": "AssertionError",
        "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` earns no refusals: validated the config'\n- '`rigger.config.mjs` earns no refusals: validated the live config'\n",
        "code": "ERR_ASSERTION",
        "stack": {
          "bytes": 522,
          "sha256": "9e5a8427bd8d68e1ce42f7ff24825d9312a01ac540f37520641ea29455fa735c"
        },
        "actual": "'`rigger.config.mjs` earns no refusals: validated the config'",
        "expected": "'`rigger.config.mjs` earns no refusals: validated the live config'"
      },
      "kind": "assertion"
    }
  ],
  "restored": {
    "exit": 0,
    "timedOut": false,
    "stdout": {
      "bytes": 7105,
      "sha256": "be467cbdbead1aa699c2afe2f5801c78603f535297bfcc04512ec69cc07af10f"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746624
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7105,
        "sha256": "be467cbdbead1aa699c2afe2f5801c78603f535297bfcc04512ec69cc07af10f",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 69.088334,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 196,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              196,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 92.081167,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 206,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              206,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  }
}

exit 0
````

### `07-gate-pin`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "scripts/gate-check.mjs" "--anchor" "pin = await reads.readFileAt(branch.head, PIN);" "--count" "1" "--replacement" "pin = null;" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "the gate script" "--timeout" "60"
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
    "stdout": {
      "bytes": 13414,
      "sha256": "8b3fa6b45037f8766ed7466edfc945f8cb5b5ff21015585d340abd6aa62e9cf5"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746626
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 13414,
        "sha256": "8b3fa6b45037f8766ed7466edfc945f8cb5b5ff21015585d340abd6aa62e9cf5",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script",
      "test/config-pin.test.mjs"
    ],
    "count": 4,
    "tests": [
      {
        "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 160.150833,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 261,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin.test.mjs",
              261,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 2,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 184.909292,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 272,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              272,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
        "nesting": 0,
        "testNumber": 3,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 1782.453791,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 288,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
              "test/config-pin.test.mjs",
              288,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 4,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 122.151,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              300,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "bytes": 48300,
      "sha256": "a5bc32f09f71085115f3805e04288b013a44fc5366fda009bc2c5b6a45aac01f"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746629
    },
    "native": {
      "pid": <pid>,
      "code": 1,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 48300,
        "sha256": "a5bc32f09f71085115f3805e04288b013a44fc5366fda009bc2c5b6a45aac01f",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script",
      "test/config-pin.test.mjs"
    ],
    "count": 4,
    "tests": [
      {
        "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 157.659958,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 261,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin.test.mjs",
              261,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 2,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 175.077375,
          "type": "test",
          "error": {
            "bytes": 1731,
            "sha256": "89a7ba4961dede0e5dd6b0d97b0e887115dcfa1e627f691dbf2049db957f16d3"
          },
          "assertion": true
        },
        "tags": [],
        "line": 272,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              272,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
        "nesting": 0,
        "testNumber": 3,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 142.292541,
          "type": "test",
          "error": {
            "bytes": 902,
            "sha256": "bd656264335c344388146e09d34d74e09ead41c64bea8709b71c2a71cbf42e74"
          },
          "assertion": true
        },
        "tags": [],
        "line": 288,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
              "test/config-pin.test.mjs",
              288,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 4,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 103.973375,
          "type": "test",
          "error": {
            "bytes": 15102,
            "sha256": "b735a885ad999342cf12e65d9f14218a3a6ff74bfbc57425091ad7f894a53d83"
          },
          "assertion": true
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              300,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  },
  "failures": [
    {
      "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
      "error": {
        "name": "AssertionError",
        "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'\n- undefined\n",
        "code": "ERR_ASSERTION",
        "stack": {
          "bytes": 562,
          "sha256": "8e881ebe79c22475b235f1a67074a997c20a2dbde0e4e77680e2953fc9418d09"
        },
        "actual": "'`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'",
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
          "sha256": "c008740b38b11e4ccbe8e74563fbca13a8fa46729f8e10a2436676e89caf0ea6"
        },
        "actual": "'`rigger.config.mjs` on the default branch, main at 896df9a97a4762d9f7812ed69be195c15375ad14, names the repository owner/live, and the event names owner/pinned'",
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
          "sha256": "6432fdf4a8da0cbfb5ff096672a40a8ccb5f24b32f6466bae7037f5f7c5a5253"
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
    "stdout": {
      "bytes": 13420,
      "sha256": "0a7551f3337253bc6cfd4ac563e56e2825722e0450245e57df096788cc0ad794"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746631
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 13420,
        "sha256": "0a7551f3337253bc6cfd4ac563e56e2825722e0450245e57df096788cc0ad794",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script",
      "test/config-pin.test.mjs"
    ],
    "count": 4,
    "tests": [
      {
        "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 166.348458,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 261,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin.test.mjs",
              261,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 2,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 177.777166,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 272,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              272,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
        "nesting": 0,
        "testNumber": 3,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 1817.732667,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 288,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
              "test/config-pin.test.mjs",
              288,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 4,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 118.070875,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              300,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  }
}

exit 0
````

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
    "stdout": {
      "bytes": 5134,
      "sha256": "d1af1a91f8a60ccab93456fabfac502b20c932e9dccddbf4e087511ca05880b4"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746635
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5134,
        "sha256": "d1af1a91f8a60ccab93456fabfac502b20c932e9dccddbf4e087511ca05880b4",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script reads the config at the commit the default branch",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 1,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 181.119792,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 272,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              272,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 8423,
        "sha256": "afc9fc0193334bd9c554fa628254b7396df32cd0a4c056c4781527f5e90b85e8",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script reads the config at the commit the default branch",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 1,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 176.831167,
          "type": "test",
          "error": {
            "bytes": 1520,
            "sha256": "4ad309a4158487d74aad6ffcff1c06b12e4f0465f722e1e6a7343701613022d4"
          },
          "assertion": true
        },
        "tags": [],
        "line": 272,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              272,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 5134,
      "sha256": "e7e020806043d6782aa061080c21fcec1ce87d53a5a4508d8ed3a4337152f0b3"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746638
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5134,
        "sha256": "e7e020806043d6782aa061080c21fcec1ce87d53a5a4508d8ed3a4337152f0b3",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script reads the config at the commit the default branch",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 1,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 187.402125,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 272,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              272,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 4800,
      "sha256": "50ccc0a4e2765d9ffe5b01b5d760c6cb558e62c3fe4b1e60f9ef78db5cbdc21d"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746640
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4800,
        "sha256": "50ccc0a4e2765d9ffe5b01b5d760c6cb558e62c3fe4b1e60f9ef78db5cbdc21d",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig refuses each pin a row",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 1357.199375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 116,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
              "test/config-pin.test.mjs",
              116,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 7357,
        "sha256": "8dd9965400406dbd45dd9485579e06e95c5f894045158ec3d5f12ac2ab0e4087",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig refuses each pin a row",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 1318.878792,
          "type": "test",
          "error": {
            "bytes": 1155,
            "sha256": "21d5d95eec511922675249d3cf9758b34ba4112e82916c4e6824461429f280fa"
          },
          "assertion": true
        },
        "tags": [],
        "line": 116,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
              "test/config-pin.test.mjs",
              116,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 4794,
      "sha256": "856f0a604551074156a43218623f79059f204cd847cd42db0b59852c9926157c"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746645
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4794,
        "sha256": "856f0a604551074156a43218623f79059f204cd847cd42db0b59852c9926157c",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=consumerConfig refuses each pin a row",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 1311.5035,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 116,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
              "test/config-pin.test.mjs",
              116,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 4582,
      "sha256": "e3d132f338205cf1b91b34f7872213edce2cdc70071fe9b3602f1d3276a7ed0b"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746648
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4582,
        "sha256": "e3d132f338205cf1b91b34f7872213edce2cdc70071fe9b3602f1d3276a7ed0b",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=init plans no config pin",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "init plans no config pin, whatever the values a run learns",
        "nesting": 0,
        "testNumber": 1,
        "testId": 16,
        "parentId": 0,
        "details": {
          "duration_ms": 2.860042,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 317,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "init plans no config pin, whatever the values a run learns",
              "test/config-pin.test.mjs",
              317,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 6183,
        "sha256": "c1348275eb07776d9f0326cd47de4d8b1e3264851517ea65bcbbf062a10a58c4",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=init plans no config pin",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "init plans no config pin, whatever the values a run learns",
        "nesting": 0,
        "testNumber": 1,
        "testId": 16,
        "parentId": 0,
        "details": {
          "duration_ms": 1.758917,
          "type": "test",
          "error": {
            "bytes": 675,
            "sha256": "71b1b8a177326d549b8fb0c77f78b47baa4a93974fb7ee494c7abf27ee1218e8"
          },
          "assertion": true
        },
        "tags": [],
        "line": 317,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "init plans no config pin, whatever the values a run learns",
              "test/config-pin.test.mjs",
              317,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 4581,
      "sha256": "b15d918180e7b21e9537ef76c59b89164cd476330cc885e0073a8240c3dbb1d1"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797746650
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4581,
        "sha256": "b15d918180e7b21e9537ef76c59b89164cd476330cc885e0073a8240c3dbb1d1",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=init plans no config pin",
      "test/config-pin.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "init plans no config pin, whatever the values a run learns",
        "nesting": 0,
        "testNumber": 1,
        "testId": 16,
        "parentId": 0,
        "details": {
          "duration_ms": 3.322625,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 317,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "init plans no config pin, whatever the values a run learns",
              "test/config-pin.test.mjs",
              317,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 4970,
      "sha256": "8fb34c73039f25c4b3b6a5120073471cdcf1fdee58787d899a390c418a18fec4"
    },
    "stderr": {
      "bytes": 285,
      "sha256": "8c645bcea3c067884008fbd04670b71a3e0cb6c7c0860cfd85f1d0ca28ebbcac"
    },
    "process": {
      "group": <pid>,
      "started": 1797746652
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4970,
        "sha256": "8fb34c73039f25c4b3b6a5120073471cdcf1fdee58787d899a390c418a18fec4",
        "faithful": true
      },
      "stderr": {
        "bytes": 285,
        "sha256": "8c645bcea3c067884008fbd04670b71a3e0cb6c7c0860cfd85f1d0ca28ebbcac",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=rigger plan acts on the config at the commit",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 1556.947834,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 67,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
              "test/config-pin-readers.test.mjs",
              67,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 10010,
        "sha256": "9c029c705fb0d562a6adf9405bb0e7b049d4d509e7cff854f63ebd5f49655703",
        "faithful": true
      },
      "stderr": {
        "bytes": 285,
        "sha256": "a70cb9b97f9d8ca336d68c37bc2499e81d18ad2d7eed56ec6971e525e1555c88",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=rigger plan acts on the config at the commit",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 993.862791,
          "type": "test",
          "error": {
            "bytes": 2395,
            "sha256": "995b488579a6add746b4f369bec5e67c1280f448c2d669008ac784305666dd9f"
          },
          "assertion": true
        },
        "tags": [],
        "line": 67,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
              "test/config-pin-readers.test.mjs",
              67,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 4969,
      "sha256": "ff52de4405a26f22cc995429c75f705be9a70e0c95c74203e34d1954ea029254"
    },
    "stderr": {
      "bytes": 285,
      "sha256": "bb8cb9f3d69a3de593732bd734e79f7af4a5a506006b19350c3cc01bfa873717"
    },
    "process": {
      "group": <pid>,
      "started": 1797746661
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 4969,
        "sha256": "ff52de4405a26f22cc995429c75f705be9a70e0c95c74203e34d1954ea029254",
        "faithful": true
      },
      "stderr": {
        "bytes": 285,
        "sha256": "bb8cb9f3d69a3de593732bd734e79f7af4a5a506006b19350c3cc01bfa873717",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=rigger plan acts on the config at the commit",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 1263.637,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 67,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
              "test/config-pin-readers.test.mjs",
              67,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 15824,
      "sha256": "4ec8758bf7debe19609e630d10e25e04bd81c2cfb02f7cd232c24bf88c98dcbb"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "889eacd568985f0fb9db7484fc24ca406334de251cb34d1d4278c127bcfd9100"
    },
    "process": {
      "group": <pid>,
      "started": 1797746667
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 15824,
        "sha256": "4ec8758bf7debe19609e630d10e25e04bd81c2cfb02f7cd232c24bf88c98dcbb",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "889eacd568985f0fb9db7484fc24ca406334de251cb34d1d4278c127bcfd9100",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=gate script run as a process|self-hosting check|verdict verb",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 5,
    "tests": [
      {
        "name": "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 2920.968334,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 147,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin-readers.test.mjs",
              147,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
        "nesting": 0,
        "testNumber": 2,
        "testId": 6,
        "parentId": 0,
        "details": {
          "duration_ms": 3070.964375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 157,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
              "test/config-pin-readers.test.mjs",
              157,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
        "nesting": 0,
        "testNumber": 3,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 16340.155208,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 171,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
              "test/config-pin-readers.test.mjs",
              171,
              1
            ]
          ]
        ]
      },
      {
        "name": "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
        "nesting": 0,
        "testNumber": 4,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 2139.0385,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 185,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
              "test/config-pin-readers.test.mjs",
              185,
              1
            ]
          ]
        ]
      },
      {
        "name": "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
        "nesting": 0,
        "testNumber": 5,
        "testId": 9,
        "parentId": 0,
        "details": {
          "duration_ms": 1660.882875,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 197,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
              "test/config-pin-readers.test.mjs",
              197,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 39280,
        "sha256": "f997a6e11aee3789655182e584b01a306f7442df7e020fdc521f392f5bc0e3bc",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "1748ae3b9e8cb27687c109212cd5e73a0e1ff3e72d12706d721b15a784111f23",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=gate script run as a process|self-hosting check|verdict verb",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 5,
    "tests": [
      {
        "name": "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 2507.914667,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 147,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin-readers.test.mjs",
              147,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
        "nesting": 0,
        "testNumber": 2,
        "testId": 6,
        "parentId": 0,
        "details": {
          "duration_ms": 1895.016584,
          "type": "test",
          "error": {
            "bytes": 1073,
            "sha256": "13b451ccb9d5444df7bc28c174e05c4cac6be144da548d24c5a0c485072a8ac4"
          },
          "assertion": true
        },
        "tags": [],
        "line": 157,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
              "test/config-pin-readers.test.mjs",
              157,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
        "nesting": 0,
        "testNumber": 3,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 1255.227709,
          "type": "test",
          "error": {
            "bytes": 1801,
            "sha256": "48fe2d9773ab423b1b82cdc3e3cc3be7197b92bb6c64adca1bcbea671aa139ed"
          },
          "assertion": true
        },
        "tags": [],
        "line": 171,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
              "test/config-pin-readers.test.mjs",
              171,
              1
            ]
          ]
        ]
      },
      {
        "name": "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
        "nesting": 0,
        "testNumber": 4,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 1986.645125,
          "type": "test",
          "error": {
            "bytes": 6781,
            "sha256": "b9d5cad96c8a670ad4d3c8d258c212511b5162d99d7a9c4d89106d7b3050946a"
          },
          "assertion": true
        },
        "tags": [],
        "line": 185,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
              "test/config-pin-readers.test.mjs",
              185,
              1
            ]
          ]
        ]
      },
      {
        "name": "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
        "nesting": 0,
        "testNumber": 5,
        "testId": 9,
        "parentId": 0,
        "details": {
          "duration_ms": 1431.173083,
          "type": "test",
          "error": {
            "bytes": 1923,
            "sha256": "fb130818cf42ed29f57e4c8babd96e045606cb8d511799a80b5e99015ad5682d"
          },
          "assertion": true
        },
        "tags": [],
        "line": 197,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
              "test/config-pin-readers.test.mjs",
              197,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 15824,
      "sha256": "f9a79ffe714e2b519edaaca54465a39721688537f45de16fa0f8555bfcd0d52d"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "c20966b6f104346db613a75fa00897331b2c4e24f6e33974772443742fccafc3"
    },
    "process": {
      "group": <pid>,
      "started": 1797746709
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 15824,
        "sha256": "f9a79ffe714e2b519edaaca54465a39721688537f45de16fa0f8555bfcd0d52d",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "c20966b6f104346db613a75fa00897331b2c4e24f6e33974772443742fccafc3",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=gate script run as a process|self-hosting check|verdict verb",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 5,
    "tests": [
      {
        "name": "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 5,
        "parentId": 0,
        "details": {
          "duration_ms": 2952.7235,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 147,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin-readers.test.mjs",
              147,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
        "nesting": 0,
        "testNumber": 2,
        "testId": 6,
        "parentId": 0,
        "details": {
          "duration_ms": 3011.191541,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 157,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
              "test/config-pin-readers.test.mjs",
              157,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
        "nesting": 0,
        "testNumber": 3,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 16204.578541,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 171,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
              "test/config-pin-readers.test.mjs",
              171,
              1
            ]
          ]
        ]
      },
      {
        "name": "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
        "nesting": 0,
        "testNumber": 4,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 2200.007916,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 185,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
              "test/config-pin-readers.test.mjs",
              185,
              1
            ]
          ]
        ]
      },
      {
        "name": "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
        "nesting": 0,
        "testNumber": 5,
        "testId": 9,
        "parentId": 0,
        "details": {
          "duration_ms": 1670.193708,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 197,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
              "test/config-pin-readers.test.mjs",
              197,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 18489,
      "sha256": "d3c58b72f269e468dc1d8c194e2178d69bc81fb7f7600c08d7606f769475c1c0"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "1b4d1cbd6757f292eba8432d3f56a8feed5c75b24cc37e9f639c958542fef247"
    },
    "process": {
      "group": <pid>,
      "started": 1797746740
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 18489,
        "sha256": "d3c58b72f269e468dc1d8c194e2178d69bc81fb7f7600c08d7606f769475c1c0",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "1b4d1cbd6757f292eba8432d3f56a8feed5c75b24cc37e9f639c958542fef247",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 6,
    "tests": [
      {
        "name": "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 527.012916,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 239,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
              "test/config-pin-readers.test.mjs",
              239,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 526.865375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 251,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
              "test/config-pin-readers.test.mjs",
              251,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
        "nesting": 0,
        "testNumber": 3,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 368.893667,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 263,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
              "test/config-pin-readers.test.mjs",
              263,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
        "nesting": 0,
        "testNumber": 4,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 2754.21175,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 274,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
              "test/config-pin-readers.test.mjs",
              274,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
        "nesting": 0,
        "testNumber": 5,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 277.25275,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 289,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
              "test/config-pin-readers.test.mjs",
              289,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 6,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 365.397791,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 308,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin-readers.test.mjs",
              308,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 35211,
        "sha256": "ebfeb9a7473263d3b15b8145902fcadd46efed2257de7a868053a37bd02e7e2d",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "aba6e572befdc0e2fd226c7c32d9be26006643f19ebaf7335cd5be0fb672f3b9",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 6,
    "tests": [
      {
        "name": "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 360.842958,
          "type": "test",
          "error": {
            "bytes": 1764,
            "sha256": "5082ce02786ec38ea090661063fc09e6bb6b00a1d90207b1d90a3b82035a53e1"
          },
          "assertion": true
        },
        "tags": [],
        "line": 239,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
              "test/config-pin-readers.test.mjs",
              239,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 367.500875,
          "type": "test",
          "error": {
            "bytes": 1762,
            "sha256": "386bdaa915419e3771c60ccc1ad29ece291cbe9c3205d772b53ac6a97a025b57"
          },
          "assertion": true
        },
        "tags": [],
        "line": 251,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
              "test/config-pin-readers.test.mjs",
              251,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
        "nesting": 0,
        "testNumber": 3,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 389.817792,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 263,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
              "test/config-pin-readers.test.mjs",
              263,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
        "nesting": 0,
        "testNumber": 4,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 380.579875,
          "type": "test",
          "error": {
            "bytes": 1064,
            "sha256": "039c5a752d356a0ccd852f44d3fbccb93798144e3c39e1fd8642bd0eab7567bc"
          },
          "assertion": true
        },
        "tags": [],
        "line": 274,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
              "test/config-pin-readers.test.mjs",
              274,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
        "nesting": 0,
        "testNumber": 5,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 505.729958,
          "type": "test",
          "error": {
            "bytes": 858,
            "sha256": "10a6550f71a0bc1661f4b0d0d3807203c67b787010ba609d909ff87c93cfb28c"
          },
          "assertion": true
        },
        "tags": [],
        "line": 289,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
              "test/config-pin-readers.test.mjs",
              289,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 6,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 473.006875,
          "type": "test",
          "error": {
            "bytes": 2753,
            "sha256": "945dc692fa75f211a9165c546682833d8eea7c7d68693c27f9e4c62796cfb5ab"
          },
          "assertion": true
        },
        "tags": [],
        "line": 308,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin-readers.test.mjs",
              308,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 18494,
      "sha256": "9d382407cd59113b662bf8974628b9112fe73797625b766909043b477994a0e6"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "4c74442705f770ec3405a7e19551d248fe9b53597c31146506f2ee7ca48d8fc4"
    },
    "process": {
      "group": <pid>,
      "started": 1797746753
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 18494,
        "sha256": "9d382407cd59113b662bf8974628b9112fe73797625b766909043b477994a0e6",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "4c74442705f770ec3405a7e19551d248fe9b53597c31146506f2ee7ca48d8fc4",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 6,
    "tests": [
      {
        "name": "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 525.890458,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 239,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
              "test/config-pin-readers.test.mjs",
              239,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 525.878375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 251,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
              "test/config-pin-readers.test.mjs",
              251,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
        "nesting": 0,
        "testNumber": 3,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 384.069208,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 263,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
              "test/config-pin-readers.test.mjs",
              263,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
        "nesting": 0,
        "testNumber": 4,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 2775.114459,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 274,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
              "test/config-pin-readers.test.mjs",
              274,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
        "nesting": 0,
        "testNumber": 5,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 282.126792,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 289,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
              "test/config-pin-readers.test.mjs",
              289,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 6,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 362.217834,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 308,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin-readers.test.mjs",
              308,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 5291,
      "sha256": "cd12e46c69c0d45581d2ca66d1b306df340e54120099f48612705047b24972d1"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "0e6c31199473af4eaf2485ddfb42e59a7c72f9c3f0fa9627307fd52635b143e8"
    },
    "process": {
      "group": <pid>,
      "started": 1797746763
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5291,
        "sha256": "cd12e46c69c0d45581d2ca66d1b306df340e54120099f48612705047b24972d1",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "0e6c31199473af4eaf2485ddfb42e59a7c72f9c3f0fa9627307fd52635b143e8",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep refuses a pin naming a commit of a partial clone",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 1,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 356.46575,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 308,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin-readers.test.mjs",
              308,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 7264,
        "sha256": "c75bbc044396f7c2396f10c9f31919eacf64043d48d3152f4cbc18583bf5ad64",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "846e6df716141e761fcfaa996fc2ad93c4cbe7a2148bfe2bf7c8df8f0f69b949",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep refuses a pin naming a commit of a partial clone",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 1,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 661.943083,
          "type": "test",
          "error": {
            "bytes": 860,
            "sha256": "e56c7a4e53f7baf6de8941a3d24caa840bf6ebbce19d72dc094def9b75e10a01"
          },
          "assertion": true
        },
        "tags": [],
        "line": 308,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin-readers.test.mjs",
              308,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 5293,
      "sha256": "30a42a620d95a5c910a8459f21988433c795570bae8fd8be49bb4e95ee7ac293"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "015577ea297019071f7f2ce67e0e2038b993c98d3f18736217baad7a16ed6db1"
    },
    "process": {
      "group": <pid>,
      "started": 1797746770
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5293,
        "sha256": "30a42a620d95a5c910a8459f21988433c795570bae8fd8be49bb4e95ee7ac293",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "015577ea297019071f7f2ce67e0e2038b993c98d3f18736217baad7a16ed6db1",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep refuses a pin naming a commit of a partial clone",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
        "nesting": 0,
        "testNumber": 1,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 356.83475,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 308,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
              "test/config-pin-readers.test.mjs",
              308,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 7671,
      "sha256": "b4658233c23ba89aef0b02027af1da6d3fc420b6279252c069b21b4a9a6ffa8e"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837588
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7671,
        "sha256": "b4658233c23ba89aef0b02027af1da6d3fc420b6279252c069b21b4a9a6ffa8e",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=replacement",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 190.716625,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 73,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
              "test/config-pin.test.mjs",
              73,
              1
            ]
          ]
        ]
      },
      {
        "name": "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
        "nesting": 0,
        "testNumber": 2,
        "testId": 4,
        "parentId": 0,
        "details": {
          "duration_ms": 216.07125,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 100,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
              "test/config-pin.test.mjs",
              100,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 12219,
        "sha256": "6fbb5ddcfd0aa59ce7cc7316f6fb328aab7841fb92752022b5144b56e8d20080",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=replacement",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 180.526375,
          "type": "test",
          "error": {
            "bytes": 1065,
            "sha256": "498ee61169597ee9b7aa1fe1826b02ca1f92b86f4bec0be77c8e78157d1b67b8"
          },
          "assertion": true
        },
        "tags": [],
        "line": 73,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
              "test/config-pin.test.mjs",
              73,
              1
            ]
          ]
        ]
      },
      {
        "name": "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
        "nesting": 0,
        "testNumber": 2,
        "testId": 4,
        "parentId": 0,
        "details": {
          "duration_ms": 205.153791,
          "type": "test",
          "error": {
            "bytes": 1074,
            "sha256": "71a5032bd5b8f7cd687021c92ed4c34b99752d8a0a95e7e43e1d616a78acf740"
          },
          "assertion": true
        },
        "tags": [],
        "line": 100,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
              "test/config-pin.test.mjs",
              100,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 7671,
      "sha256": "a09480731884b8c7173fcbdd506b7b92d7cf12dffa97da73486f3fc31f301c85"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837591
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7671,
        "sha256": "a09480731884b8c7173fcbdd506b7b92d7cf12dffa97da73486f3fc31f301c85",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=replacement",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 178.366625,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 73,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
              "test/config-pin.test.mjs",
              73,
              1
            ]
          ]
        ]
      },
      {
        "name": "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
        "nesting": 0,
        "testNumber": 2,
        "testId": 4,
        "parentId": 0,
        "details": {
          "duration_ms": 212.6565,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 100,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-L40qyX/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
              "test/config-pin.test.mjs",
              100,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 11281,
      "sha256": "d8ea023ccda50030f967937c0972d586c45a0be949bcb958ea61641ab5d6d1e5"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "36bdf1cabc199995cf345bbdd8ce83be5388b6977f7078487e17cc8fb3ddd56c"
    },
    "process": {
      "group": <pid>,
      "started": 1797837593
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 11281,
        "sha256": "d8ea023ccda50030f967937c0972d586c45a0be949bcb958ea61641ab5d6d1e5",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "36bdf1cabc199995cf345bbdd8ce83be5388b6977f7078487e17cc8fb3ddd56c",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=replacement ref",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 3,
    "tests": [
      {
        "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 1873.699417,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 68,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
              "test/config-pin-readers.test.mjs",
              68,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1341.553125,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 3,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1306.093958,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 25917,
        "sha256": "c0308c70bbaa357e70db0a17f7de51fd82e965ddb6eb4779bb87ccde75225374",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "530b86e2a805c67efc1fba975cead9521febf601deb47a16220d3b7d3475f9cd",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=replacement ref",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 3,
    "tests": [
      {
        "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 1484.539,
          "type": "test",
          "error": {
            "bytes": 1339,
            "sha256": "b2f55e8ea4d286031376966f72f3ee0beedc731b9ca2e4422792e1c5d30e903c"
          },
          "assertion": true
        },
        "tags": [],
        "line": 68,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
              "test/config-pin-readers.test.mjs",
              68,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 860.32625,
          "type": "test",
          "error": {
            "bytes": 2922,
            "sha256": "9c16cf257f0cb287b6c878aedddc5b1d8f5514dff68d35877380ad708056645b"
          },
          "assertion": true
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 3,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 886.940666,
          "type": "test",
          "error": {
            "bytes": 2922,
            "sha256": "5d4287ed84b208dd3693286af6a06aacc190658099087aeab2183fdaf4dd9b52"
          },
          "assertion": true
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 11281,
      "sha256": "efb0a4826ad80b112549df044bed3c1c53ce2f45e6a38fb1b5aebbb302dc43c9"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "9daa3cfb6b735f9a6ac6d8192316616f3d3dc5640f23d8ff0bcd9bc23926453b"
    },
    "process": {
      "group": <pid>,
      "started": 1797837608
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 11281,
        "sha256": "efb0a4826ad80b112549df044bed3c1c53ce2f45e6a38fb1b5aebbb302dc43c9",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "9daa3cfb6b735f9a6ac6d8192316616f3d3dc5640f23d8ff0bcd9bc23926453b",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=replacement ref",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 3,
    "tests": [
      {
        "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
        "nesting": 0,
        "testNumber": 1,
        "testId": 2,
        "parentId": 0,
        "details": {
          "duration_ms": 1857.841167,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 68,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
              "test/config-pin-readers.test.mjs",
              68,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1392.804834,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 3,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1246.395958,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-LWdQEP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 8463,
      "sha256": "eff7d439cd5dc19fe89692370c08bf20c3d9d4c5b280b4c15387f1cc0a2d3592"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "217c982923501358b8946114bc9a39040f318e54e60a8c93d328f6c8cfe71fd6"
    },
    "process": {
      "group": <pid>,
      "started": 1797837618
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 8463,
        "sha256": "eff7d439cd5dc19fe89692370c08bf20c3d9d4c5b280b4c15387f1cc0a2d3592",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "217c982923501358b8946114bc9a39040f318e54e60a8c93d328f6c8cfe71fd6",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1365.287333,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1216.360959,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 16496,
        "sha256": "206419fca4958850ba49bdd7702c8cf45fd07216a7db9276cbc314a52c96d3d0",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "c155fe786f4a00239e8e91fb1a24043ab1ce252d5c468bd8b197ffcf77d5fcf4",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 587.019167,
          "type": "test",
          "error": {
            "bytes": 1944,
            "sha256": "bffdf78aa482de2ebfc2b1e3ee2d6da1aece75b54ce55239eff5bb1e1386ffc8"
          },
          "assertion": true
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 604.620083,
          "type": "test",
          "error": {
            "bytes": 1942,
            "sha256": "c2c32ca0ff51fb47232b4a6df2468544c3420784d81e834574bdc9944cc32a4c"
          },
          "assertion": true
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 8463,
      "sha256": "75497ba43feb8c9f714e8b962f3e96fdb7621ee7626b1b161146a9a1ff0d0c1d"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "b8682422f320422b8c822e4b22e36a1779d4629c734cc320c0a28fd222dc485c"
    },
    "process": {
      "group": <pid>,
      "started": 1797837628
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 8463,
        "sha256": "75497ba43feb8c9f714e8b962f3e96fdb7621ee7626b1b161146a9a1ff0d0c1d",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "b8682422f320422b8c822e4b22e36a1779d4629c734cc320c0a28fd222dc485c",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1327.205917,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1314.301958,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-pCaF1d/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 8459,
      "sha256": "b368b123b3c98fa7a81bd73b03c91c5c20d2d3e15ab37ee6f509a54fd551b45d"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "90301381cc6837d377a27b15c6dbd1017c6392031807914803c03829ba65efd0"
    },
    "process": {
      "group": <pid>,
      "started": 1797837636
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 8459,
        "sha256": "b368b123b3c98fa7a81bd73b03c91c5c20d2d3e15ab37ee6f509a54fd551b45d",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "90301381cc6837d377a27b15c6dbd1017c6392031807914803c03829ba65efd0",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1223.0775,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1477.160917,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 18053,
        "sha256": "b1a4c082fc536e10d488dd4adea1acfd475a8a40c1cefb71c820c7d3d990dc22",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "a6fdfe037b1f68ddc4243808d4817e558d271a0606d7c3cd1eaf1b0858a70754",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1301.237208,
          "type": "test",
          "error": {
            "bytes": 2332,
            "sha256": "c4c0ea0b0be431cc2d8fe4ef6425d22cccb111c02f62822bf1af2bdcd4a94010"
          },
          "assertion": true
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1262.848959,
          "type": "test",
          "error": {
            "bytes": 2330,
            "sha256": "ce71a9aea7431f52dc24fbf062cdac009c07ed5ec7939a7e45ea75a3c2de1337"
          },
          "assertion": true
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 8461,
      "sha256": "857d7d8960553c7d996b66471e6a19934e5c233e0c3cd54e24e51daeb86ab3e3"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "ec3151c6c2cfc0cc34cdd9765cf33e1cf36f833a9c4d1aea41867413d641dfa8"
    },
    "process": {
      "group": <pid>,
      "started": 1797837648
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 8461,
        "sha256": "857d7d8960553c7d996b66471e6a19934e5c233e0c3cd54e24e51daeb86ab3e3",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "ec3151c6c2cfc0cc34cdd9765cf33e1cf36f833a9c4d1aea41867413d641dfa8",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads repo and topic|the sweep reads the config RIGGER_CONFIG names at",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1285.809792,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1394.61775,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-xNUtcI/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 10944,
      "sha256": "db91e0b62da62d3124e0c44415f213ff33e6de471a357fb935f1bdd67390fa6e"
    },
    "stderr": {
      "bytes": 283,
      "sha256": "7575b1bd37c5dd13f6b97d94ce2fe00764f22a0dfb75e89d5e735b0444accd7c"
    },
    "process": {
      "group": <pid>,
      "started": 1797837656
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 10944,
        "sha256": "db91e0b62da62d3124e0c44415f213ff33e6de471a357fb935f1bdd67390fa6e",
        "faithful": true
      },
      "stderr": {
        "bytes": 283,
        "sha256": "7575b1bd37c5dd13f6b97d94ce2fe00764f22a0dfb75e89d5e735b0444accd7c",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 3,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1298.281458,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1306.987959,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
        "nesting": 0,
        "testNumber": 3,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 752.360875,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 310,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
              "test/config-pin-readers.test.mjs",
              310,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 17556,
        "sha256": "2935bdf2363d6861cb713b783c1817c583418183a73896683e18b98e56b6a8e4",
        "faithful": true
      },
      "stderr": {
        "bytes": 285,
        "sha256": "359769e35270e22f85870ec31272ba91f90130b78f68cc6e3f810e8b496864da",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 3,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1068.81525,
          "type": "test",
          "error": {
            "bytes": 1588,
            "sha256": "16f4ad13903be1449c6a748af79397767de627622cd5e8adc996145aa8b91095"
          },
          "assertion": true
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1049.786042,
          "type": "test",
          "error": {
            "bytes": 1586,
            "sha256": "b5d4cbacb3ec62fd9eb08da88866fedeb05f990aa1e07c4287408383b04edee2"
          },
          "assertion": true
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
        "nesting": 0,
        "testNumber": 3,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 766.254209,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 310,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
              "test/config-pin-readers.test.mjs",
              310,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 10944,
      "sha256": "13195d461d432b85e46d9c9d9e65538e24caf52a2379860020ef91869f8c5511"
    },
    "stderr": {
      "bytes": 285,
      "sha256": "40353c50e7d14106609076e83a2d9111b7f331c5234bf9ef5ce36fd99c5d3164"
    },
    "process": {
      "group": <pid>,
      "started": 1797837669
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 10944,
        "sha256": "13195d461d432b85e46d9c9d9e65538e24caf52a2379860020ef91869f8c5511",
        "faithful": true
      },
      "stderr": {
        "bytes": 285,
        "sha256": "40353c50e7d14106609076e83a2d9111b7f331c5234bf9ef5ce36fd99c5d3164",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep reads",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 3,
    "tests": [
      {
        "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 1384.428958,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 294,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              294,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 1376.435084,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 302,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
              "test/config-pin-readers.test.mjs",
              302,
              1
            ]
          ]
        ]
      },
      {
        "name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
        "nesting": 0,
        "testNumber": 3,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 911.698541,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 310,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-4wRV55/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
              "test/config-pin-readers.test.mjs",
              310,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 5200,
      "sha256": "fec383a9afc4b403cb26ee3bd061ba4705ba1dbe8c24b7bc8b65e1707ee8017b"
    },
    "stderr": {
      "bytes": 285,
      "sha256": "0158ecccaa1a03394d4fbcd32fd43dcb59eaa5c71918cd31dfd11cfcf17c1800"
    },
    "process": {
      "group": <pid>,
      "started": 1797837679
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5200,
        "sha256": "fec383a9afc4b403cb26ee3bd061ba4705ba1dbe8c24b7bc8b65e1707ee8017b",
        "faithful": true
      },
      "stderr": {
        "bytes": 285,
        "sha256": "0158ecccaa1a03394d4fbcd32fd43dcb59eaa5c71918cd31dfd11cfcf17c1800",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the self-hosting check",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
        "nesting": 0,
        "testNumber": 1,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 5158.250625,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 204,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-70awqP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-70awqP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
              "test/config-pin-readers.test.mjs",
              204,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 27924,
        "sha256": "50983bf5ef95c18325ba4a94913b52d064b298c5aa46336e1d79dc9512b65fdb",
        "faithful": true
      },
      "stderr": {
        "bytes": 285,
        "sha256": "5b07222ed5edea793e26520f762edd6ec05ec9832f624ba52e4065dc92e4e36a",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the self-hosting check",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
        "nesting": 0,
        "testNumber": 1,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 5753.78775,
          "type": "test",
          "error": {
            "bytes": 11240,
            "sha256": "81ef6f05248fc19457010b0441c783ddb20fa61cf9d8270b25df1e286ea34fbe"
          },
          "assertion": true
        },
        "tags": [],
        "line": 204,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-70awqP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-70awqP/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
              "test/config-pin-readers.test.mjs",
              204,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 5200,
      "sha256": "91129c5cc7875577a372ef891c6976a55cd9750733ba2113600788e4e9b46b15"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "7a7ddd2a982eede3eab107cf7c105137a9cc830ee4b38ae2a211f01aa8a59c3f"
    },
    "process": {
      "group": <pid>,
      "started": 1797837696
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5200,
        "sha256": "91129c5cc7875577a372ef891c6976a55cd9750733ba2113600788e4e9b46b15",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "7a7ddd2a982eede3eab107cf7c105137a9cc830ee4b38ae2a211f01aa8a59c3f",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the self-hosting check",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
        "nesting": 0,
        "testNumber": 1,
        "testId": 8,
        "parentId": 0,
        "details": {
          "duration_ms": 5030.451792,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 204,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-70awqP/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-70awqP/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
              "test/config-pin-readers.test.mjs",
              204,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 5321,
      "sha256": "87c9f2ac9eca470949be2afc652bc4a8fd00e2513fc7c75007577c533d5c9817"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "19da06b88e4bb2f3f9f9c40e9ff59bbec5e838a8a6f03a54800c46ad2755cca1"
    },
    "process": {
      "group": <pid>,
      "started": 1797837706
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5321,
        "sha256": "87c9f2ac9eca470949be2afc652bc4a8fd00e2513fc7c75007577c533d5c9817",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "19da06b88e4bb2f3f9f9c40e9ff59bbec5e838a8a6f03a54800c46ad2755cca1",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script run as a process refuses",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
        "nesting": 0,
        "testNumber": 1,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 20833.494291,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 175,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-yd38Rx/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-yd38Rx/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
              "test/config-pin-readers.test.mjs",
              175,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 14350,
        "sha256": "d861f59b8bfdddbd9b00e9829f9b6028c98500b87e0350369e215ade587f194b",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "58fad766854f4aa59c505d9197188611d55fcebc9bdcf3f4305dc312cb2732f4",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script run as a process refuses",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
        "nesting": 0,
        "testNumber": 1,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 21708.8635,
          "type": "test",
          "error": {
            "bytes": 4392,
            "sha256": "323d8daff379eb24ead7b8a7f9ef0193dbd367aafa6d73ae3364911368045ca5"
          },
          "assertion": true
        },
        "tags": [],
        "line": 175,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-yd38Rx/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-yd38Rx/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
              "test/config-pin-readers.test.mjs",
              175,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 5321,
      "sha256": "c095b0b907d5a27128570ab5c98cb67770fc74c286925511147227abf94d01f5"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "1c7627282c8b4766ee86598aa232bcbf47922e478f086721e58311d71fbc6d57"
    },
    "process": {
      "group": <pid>,
      "started": 1797837756
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5321,
        "sha256": "c095b0b907d5a27128570ab5c98cb67770fc74c286925511147227abf94d01f5",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "1c7627282c8b4766ee86598aa232bcbf47922e478f086721e58311d71fbc6d57",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script run as a process refuses",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
        "nesting": 0,
        "testNumber": 1,
        "testId": 7,
        "parentId": 0,
        "details": {
          "duration_ms": 20931.882334,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 175,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-yd38Rx/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-yd38Rx/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
              "test/config-pin-readers.test.mjs",
              175,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 5290,
      "sha256": "6cc42bf6a03eea15e6d5218097b0df933e47a735f9f784931210d9f9e36d038f"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "f3acfc36ab327c3e10abfedc7b5a341eb255118b65dcd8ec96462f37c9e1e50c"
    },
    "process": {
      "group": <pid>,
      "started": 1797837782
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5290,
        "sha256": "6cc42bf6a03eea15e6d5218097b0df933e47a735f9f784931210d9f9e36d038f",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "f3acfc36ab327c3e10abfedc7b5a341eb255118b65dcd8ec96462f37c9e1e50c",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep refuses each pin",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
        "nesting": 0,
        "testNumber": 1,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 6699.936791,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 335,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-cXWNrK/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-cXWNrK/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
              "test/config-pin-readers.test.mjs",
              335,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 15276,
        "sha256": "eb9b8b910ca256bedce891e4bd7a7dc91a290b4b4dda15e4aa6f19c9661be04a",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "b4512fdf50c1bb7d73d13bdd5efe4da4f594d66919e48bf616ec4d98a7ae3f2a",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep refuses each pin",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
        "nesting": 0,
        "testNumber": 1,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 4598.074042,
          "type": "test",
          "error": {
            "bytes": 4869,
            "sha256": "adb83ca6c2c1987de6372f24327910687149f71582311eb1cf3d510aff1efc80"
          },
          "assertion": true
        },
        "tags": [],
        "line": 335,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-cXWNrK/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-cXWNrK/tree/test/config-pin-readers.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
              "test/config-pin-readers.test.mjs",
              335,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 5290,
      "sha256": "500434e6e438a60e6dbf7f16476ba488297613b7bec4439b59f6e1f72b0c8ac0"
    },
    "stderr": {
      "bytes": 287,
      "sha256": "15855fc230bbe82ce8cba057e2b00a50408ab22da766078d76c027e8d1022b24"
    },
    "process": {
      "group": <pid>,
      "started": 1797837801
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 5290,
        "sha256": "500434e6e438a60e6dbf7f16476ba488297613b7bec4439b59f6e1f72b0c8ac0",
        "faithful": true
      },
      "stderr": {
        "bytes": 287,
        "sha256": "15855fc230bbe82ce8cba057e2b00a50408ab22da766078d76c027e8d1022b24",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--host",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the sweep refuses each pin",
      "test/config-pin-readers.test.mjs"
    ],
    "count": 1,
    "tests": [
      {
        "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
        "nesting": 0,
        "testNumber": 1,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 6641.929375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 335,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-cXWNrK/tree/test/config-pin-readers.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-cXWNrK/tree/test/config-pin-readers.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin-readers.test.mjs",
          [
            [
              "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
              "test/config-pin-readers.test.mjs",
              335,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
    "stdout": {
      "bytes": 12808,
      "sha256": "503531e5833c5cba8845eb95d7c6af1a7dc585354df70a77a70a2a948b68a81b"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837813
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 12808,
        "sha256": "503531e5833c5cba8845eb95d7c6af1a7dc585354df70a77a70a2a948b68a81b",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script",
      "test/config-pin.test.mjs"
    ],
    "count": 4,
    "tests": [
      {
        "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 295.180458,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 234,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin.test.mjs",
              234,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 2,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 349.105166,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 245,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              245,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
        "nesting": 0,
        "testNumber": 3,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 3098.133833,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 263,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
              "test/config-pin.test.mjs",
              263,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 4,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 231.182958,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 275,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              275,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 48324,
        "sha256": "256bc5f73b65e168d95dcbfb1d909c299fca521ecf4c644fe7224e027c4de6ae",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script",
      "test/config-pin.test.mjs"
    ],
    "count": 4,
    "tests": [
      {
        "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 263.092792,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 234,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin.test.mjs",
              234,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 2,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 371.9055,
          "type": "test",
          "error": {
            "bytes": 1741,
            "sha256": "8c524373de15b016ec8c1083a91577af3be8b4b5211105f962da1a69bc87a377"
          },
          "assertion": true
        },
        "tags": [],
        "line": 245,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              245,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
        "nesting": 0,
        "testNumber": 3,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 261.674625,
          "type": "test",
          "error": {
            "bytes": 904,
            "sha256": "f58f67d42c56ce918b9dfbe9602bd45bc821cc3fc6f9d30873ec0654dacece23"
          },
          "assertion": true
        },
        "tags": [],
        "line": 263,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
              "test/config-pin.test.mjs",
              263,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 4,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 200.797458,
          "type": "test",
          "error": {
            "bytes": 15102,
            "sha256": "af650eaf04e7a04e61544f8b41c360a9ba31cff33a11d2be6c27d444d420921b"
          },
          "assertion": true
        },
        "tags": [],
        "line": 275,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              275,
              1
            ]
          ]
        ]
      }
    ],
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
    "stdout": {
      "bytes": 12806,
      "sha256": "ee829e59e33b6b80cfc3664350a947efb8567153f2263d3c6872ddf9c425ddfd"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837820
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 12806,
        "sha256": "ee829e59e33b6b80cfc3664350a947efb8567153f2263d3c6872ddf9c425ddfd",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=the gate script",
      "test/config-pin.test.mjs"
    ],
    "count": 4,
    "tests": [
      {
        "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 12,
        "parentId": 0,
        "details": {
          "duration_ms": 307.843667,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 234,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the default branch's head where that commit holds no pin",
              "test/config-pin.test.mjs",
              234,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
        "nesting": 0,
        "testNumber": 2,
        "testId": 13,
        "parentId": 0,
        "details": {
          "duration_ms": 376.705917,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 245,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
              "test/config-pin.test.mjs",
              245,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
        "nesting": 0,
        "testNumber": 3,
        "testId": 14,
        "parentId": 0,
        "details": {
          "duration_ms": 3091.86325,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 263,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
              "test/config-pin.test.mjs",
              263,
              1
            ]
          ]
        ]
      },
      {
        "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
        "nesting": 0,
        "testNumber": 4,
        "testId": 15,
        "parentId": 0,
        "details": {
          "duration_ms": 220.130583,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 275,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-dqhpvT/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "the gate script refuses a pinned config importing a module beside it, naming the import failure",
              "test/config-pin.test.mjs",
              275,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  }
}

exit 0
````

### `r2-09-doctor-identity`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "validated ${validated}" "--count" "1" "--replacement" "validated" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "doctor's config line" "--timeout" "60"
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
    "stdout": {
      "bytes": 7108,
      "sha256": "68d3791de53adfbd74fa50954517066c90b8ed336bbce8f7f26356c205758d8b"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837827
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7108,
        "sha256": "68d3791de53adfbd74fa50954517066c90b8ed336bbce8f7f26356c205758d8b",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 86.197875,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 193,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              193,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 127.282375,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 203,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              203,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  },
  "anchor": {
    "text": "validated ${validated}",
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
    "bytes": 56491,
    "sha256": "11c8d1f48d123c5db415b0b068a7ef7c9c8d2fb72378c901764b500c644243f5"
  },
  "diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 9ea0aee5..4297dd6b 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -421,7 +421,7 @@ export async function configValidity({ target = process.cwd(), ask, emitter } =\n     name,\n     ok: refusals.length === 0,\n     detail: refusals.length === 0\n-      ? `\\`${CONFIG}\\` earns no refusals: validated ${validated}`\n+      ? `\\`${CONFIG}\\` earns no refusals: validated`\n       : `\\`${CONFIG}\\`: ${refusals.map(oneLine).join('; ')}`,\n   };\n }\n",
  "mutant": {
    "exit": 1,
    "timedOut": false,
    "stdout": {
      "bytes": 11470,
      "sha256": "246153fbbac4181620093824f3dba9eea0e744a7c65d829a5a6c0b086f1da665"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837828
    },
    "native": {
      "pid": <pid>,
      "code": 1,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 11470,
        "sha256": "246153fbbac4181620093824f3dba9eea0e744a7c65d829a5a6c0b086f1da665",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 95.302375,
          "type": "test",
          "error": {
            "bytes": 1242,
            "sha256": "14f3ae56002b737ed0ed03a26e685eebfea8cc710b52248ad310e31dc09f82d4"
          },
          "assertion": true
        },
        "tags": [],
        "line": 193,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              193,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 127.231875,
          "type": "test",
          "error": {
            "bytes": 807,
            "sha256": "8276a1249dc27b893c8353f664f26a4e24d0a490a1494bf54ee1c32d1221bbba"
          },
          "assertion": true
        },
        "tags": [],
        "line": 203,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "outcome": "fail",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              203,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  },
  "failures": [
    {
      "name": "doctor's config line says it validated the live config where the checkout holds no pin",
      "error": {
        "name": "AssertionError",
        "message": "The input did not match the regular expression /validated the live config$/. Input:\n\n'`rigger.config.mjs` earns no refusals: validated'\n",
        "code": "ERR_ASSERTION",
        "stack": {
          "bytes": 466,
          "sha256": "e8d99994c06cc47d19d6fcd2f84f026d5c1519a417142390656fddf73cce4a13"
        },
        "actual": "'`rigger.config.mjs` earns no refusals: validated'",
        "expected": "/validated the live config$/"
      },
      "kind": "assertion"
    },
    {
      "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
      "error": {
        "name": "AssertionError",
        "message": "`rigger.config.mjs` earns no refusals: validated",
        "code": "ERR_ASSERTION",
        "stack": {
          "bytes": 376,
          "sha256": "88747f00ffbe2d823799ff3dcf63e486b0dc56711a35764dc6f196c3ed03ebd8"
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
    "stdout": {
      "bytes": 7108,
      "sha256": "e8bedc3031deef220177fd684a7e28d5e97a874ccfc1ef2033d6c1472e961580"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837830
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7108,
        "sha256": "e8bedc3031deef220177fd684a7e28d5e97a874ccfc1ef2033d6c1472e961580",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 97.902917,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 193,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              193,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 130.764541,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 203,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-Xir0yf/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              203,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  }
}

exit 0
````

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
    "stdout": {
      "bytes": 7108,
      "sha256": "39f94bf8dc8d2aeebacc49b736f9bb3ef3d9ce7a124aa173618a5d61af152415"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837833
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7108,
        "sha256": "39f94bf8dc8d2aeebacc49b736f9bb3ef3d9ce7a124aa173618a5d61af152415",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 92.496667,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 193,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              193,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 119.774416,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 203,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              203,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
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
      "stdout": {
        "bytes": 7106,
        "sha256": "1f3c2468bb70f36a4c83dfc3c08a43921bf3c24f413ec503215a780d432a8e46",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 99.346667,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 193,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              193,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 126.639791,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 203,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              203,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  },
  "failures": [],
  "restored": {
    "exit": 0,
    "timedOut": false,
    "stdout": {
      "bytes": 7098,
      "sha256": "33825c16954831ba4c33ef62710c6d7096e4cb3cda56a5a142dd9c30e1fdfea3"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": <pid>,
      "started": 1797837835
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7098,
        "sha256": "33825c16954831ba4c33ef62710c6d7096e4cb3cda56a5a142dd9c30e1fdfea3",
        "faithful": true
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "faithful": true
      }
    },
    "command": [
      "sh",
      "test/suite.sh",
      "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
      "--test-name-pattern=doctor's config line",
      "test/config-pin.test.mjs"
    ],
    "count": 2,
    "tests": [
      {
        "name": "doctor's config line says it validated the live config where the checkout holds no pin",
        "nesting": 0,
        "testNumber": 1,
        "testId": 10,
        "parentId": 0,
        "details": {
          "duration_ms": 88.8395,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 193,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line says it validated the live config where the checkout holds no pin",
              "test/config-pin.test.mjs",
              193,
              1
            ]
          ]
        ]
      },
      {
        "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
        "nesting": 0,
        "testNumber": 2,
        "testId": 11,
        "parentId": 0,
        "details": {
          "duration_ms": 130.871,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 203,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-BkhV2x/tree/test/config-pin.test.mjs",
        "outcome": "pass",
        "identity": [
          "test/config-pin.test.mjs",
          [
            [
              "doctor's config line names the full SHA of the commit the checkout's pin names",
              "test/config-pin.test.mjs",
              203,
              1
            ]
          ]
        ]
      }
    ],
    "fileVerdicts": [],
    "events": []
  }
}

exit 0
````

### `r2-20-proof-diff-deterministic`

````text
$ npm "run" "-s" "proof:diff" "--" "test/config-pin.test.mjs" "--timeout" "120"
{
  "tool": "proof:diff",
  "head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
  "base": "6d28379cef79611ebc99106f55f4ececafbc5294",
  "dependencyChanges": [],
  "runs": {
    "base": {
      "exit": 1,
      "timedOut": false,
      "stdout": {
        "bytes": 8340,
        "sha256": "49268ecf2ff817cf420957669fae7cf7e8969847f4b61541ad479697480413eb"
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      "process": {
        "group": <pid>,
        "started": 1797837838
      },
      "native": {
        "pid": <pid>,
        "code": 1,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 8340,
          "sha256": "49268ecf2ff817cf420957669fae7cf7e8969847f4b61541ad479697480413eb",
          "faithful": true
        },
        "stderr": {
          "bytes": 0,
          "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
          "faithful": true
        }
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
            "duration_ms": 103.940375,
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
          "file": "<tmp-root>/T/rigger-proof-rIvXua/tree/test/config-pin.test.mjs",
          "outcome": "fail",
          "identity": [
            "test/config-pin.test.mjs",
            [
              [
                "test/config-pin.test.mjs",
                "test/config-pin.test.mjs",
                1,
                1
              ]
            ]
          ]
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
        "bytes": 42854,
        "sha256": "f115e6a4062501540cdb6f52ca4ce7d185b5717b60d6c875987ba53192fa7b27"
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      "process": {
        "group": <pid>,
        "started": 1797837839
      },
      "native": {
        "pid": <pid>,
        "code": 0,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 42854,
          "sha256": "f115e6a4062501540cdb6f52ca4ce7d185b5717b60d6c875987ba53192fa7b27",
          "faithful": true
        },
        "stderr": {
          "bytes": 0,
          "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
          "faithful": true
        }
      },
      "command": [
        "sh",
        "test/suite.sh",
        "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
        "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
        "test/config-pin.test.mjs"
      ],
      "count": 16,
      "tests": {
        "bytes": 11257,
        "sha256": "59eca310b75246d1aee6f7f017b9717f95fb940099897d0f5068db0f0f300ba8"
      },
      "fileVerdicts": [],
      "events": [],
      "status": "pass"
    }
  },
  "tests": [
    {
      "name": "parsePin names the commit a well-formed pin holds, and the form or value it refuses otherwise",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "parsePin names the commit a well-formed pin holds, and the form or value it refuses otherwise",
            "test/config-pin.test.mjs",
            55,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
            "test/config-pin.test.mjs",
            73,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig acts on the checkout's own config where it holds no pin",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig acts on the checkout's own config where it holds no pin",
            "test/config-pin.test.mjs",
            89,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement",
            "test/config-pin.test.mjs",
            100,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
            "test/config-pin.test.mjs",
            119,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
            "test/config-pin.test.mjs",
            134,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
            "test/config-pin.test.mjs",
            146,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
            "test/config-pin.test.mjs",
            165,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
            "test/config-pin.test.mjs",
            180,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "doctor's config line says it validated the live config where the checkout holds no pin",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "doctor's config line says it validated the live config where the checkout holds no pin",
            "test/config-pin.test.mjs",
            193,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "doctor's config line names the full SHA of the commit the checkout's pin names",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "doctor's config line names the full SHA of the commit the checkout's pin names",
            "test/config-pin.test.mjs",
            203,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "the gate script reads the config at the default branch's head where that commit holds no pin",
            "test/config-pin.test.mjs",
            234,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "the gate script reads the config at the commit the default branch's pin names, whatever a pull request's head pins, and keeps the default branch's commit for the lists",
            "test/config-pin.test.mjs",
            245,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config",
            "test/config-pin.test.mjs",
            263,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the gate script refuses a pinned config importing a module beside it, naming the import failure",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "the gate script refuses a pinned config importing a module beside it, naming the import failure",
            "test/config-pin.test.mjs",
            275,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "init plans no config pin, whatever the values a run learns",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "init plans no config pin, whatever the values a run learns",
            "test/config-pin.test.mjs",
            291,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    }
  ]
}

exit 0
````

### `r2-21-proof-diff-host`

````text
$ npm "run" "-s" "proof:diff" "--" "test/config-pin-readers.test.mjs" "--timeout" "1200"
{
  "tool": "proof:diff",
  "head": "a5d0999020cb6b9b87823baa6f85ef5f85d45180",
  "base": "6d28379cef79611ebc99106f55f4ececafbc5294",
  "dependencyChanges": [],
  "runs": {
    "base": {
      "exit": 1,
      "timedOut": false,
      "stdout": {
        "bytes": 8776,
        "sha256": "0f75845b8af2fc4d46b3a660816b6ffc7dba3a3d526e11dc19cc5c420307c5c3"
      },
      "stderr": {
        "bytes": 287,
        "sha256": "333eda012d39b838e5a7c1330ff0f61e335a0e3ae79f654eb817959e592be5fb"
      },
      "process": {
        "group": <pid>,
        "started": 1797837849
      },
      "native": {
        "pid": <pid>,
        "code": 1,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 8776,
          "sha256": "0f75845b8af2fc4d46b3a660816b6ffc7dba3a3d526e11dc19cc5c420307c5c3",
          "faithful": true
        },
        "stderr": {
          "bytes": 287,
          "sha256": "333eda012d39b838e5a7c1330ff0f61e335a0e3ae79f654eb817959e592be5fb",
          "faithful": true
        }
      },
      "command": [
        "sh",
        "test/suite.sh",
        "--host",
        "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
        "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
        "test/config-pin-readers.test.mjs"
      ],
      "count": 1,
      "tests": {
        "bytes": 2,
        "sha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945"
      },
      "fileVerdicts": [
        {
          "name": "test/config-pin-readers.test.mjs",
          "nesting": 0,
          "testNumber": 1,
          "testId": 1,
          "parentId": 0,
          "details": {
            "duration_ms": 110.112875,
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
          "file": "<tmp-root>/T/rigger-proof-pwdr5D/tree/test/config-pin-readers.test.mjs",
          "outcome": "fail",
          "identity": [
            "test/config-pin-readers.test.mjs",
            [
              [
                "test/config-pin-readers.test.mjs",
                "test/config-pin-readers.test.mjs",
                1,
                1
              ]
            ]
          ]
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
        "bytes": 43535,
        "sha256": "d32176fe39ded0b2d7bf6599e9bfbb82d63c2ec128b1a433973a0a8a33cc6b18"
      },
      "stderr": {
        "bytes": 287,
        "sha256": "859d9a0ecba8814a47c97a595146cf512d9d0335134cbc014a7c80a3bdbad0c4"
      },
      "process": {
        "group": <pid>,
        "started": 1797837854
      },
      "native": {
        "pid": <pid>,
        "code": 0,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 43535,
          "sha256": "d32176fe39ded0b2d7bf6599e9bfbb82d63c2ec128b1a433973a0a8a33cc6b18",
          "faithful": true
        },
        "stderr": {
          "bytes": 287,
          "sha256": "859d9a0ecba8814a47c97a595146cf512d9d0335134cbc014a7c80a3bdbad0c4",
          "faithful": true
        }
      },
      "command": [
        "sh",
        "test/suite.sh",
        "--host",
        "--import=file://<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
        "--test-reporter=<home>/GitHub/rigger-worktrees/1586-engineer/scripts/mutation-receipt.mjs",
        "test/config-pin-readers.test.mjs"
      ],
      "count": 15,
      "tests": {
        "bytes": 11888,
        "sha256": "f10de694b0775bda27a1683f1e92ef548914c25947caa202d9d045669b216966"
      },
      "fileVerdicts": [],
      "events": [],
      "status": "pass"
    }
  },
  "tests": [
    {
      "name": "rigger plan acts on the checkout's own config where it holds no pin",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "rigger plan acts on the checkout's own config where it holds no pin",
            "test/config-pin-readers.test.mjs",
            58,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds or a replacement ref puts in that commit's place",
            "test/config-pin-readers.test.mjs",
            68,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
            "test/config-pin-readers.test.mjs",
            78,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "rigger init, with or without a starter named, leaves a repository holding no config holding no pin",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "rigger init, with or without a starter named, leaves a repository holding no config holding no pin",
            "test/config-pin-readers.test.mjs",
            92,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
            "test/config-pin-readers.test.mjs",
            151,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the gate script run as a process reads the config at the commit the default branch's pin names, though the pull request's head pins another",
            "test/config-pin-readers.test.mjs",
            161,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the gate script run as a process refuses each pin a row of the table refuses, a pinned config importing a module included, exiting non-zero before it prints an admission",
            "test/config-pin-readers.test.mjs",
            175,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the self-hosting check names the card by the topic rule of the config at the pinned commit, and reads its lists at the default branch's own commit",
            "test/config-pin-readers.test.mjs",
            204,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the verdict verb rules under the topic rule of the config at the commit the default branch's pin names",
            "test/config-pin-readers.test.mjs",
            222,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the sweep reads repo and topic from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset, whatever a replacement ref or an inherited git variable says",
            "test/config-pin-readers.test.mjs",
            294,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory, whatever a replacement ref or an inherited git variable says",
            "test/config-pin-readers.test.mjs",
            302,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the sweep reads the file RIGGER_CONFIG names live where its directory holds no pin",
            "test/config-pin-readers.test.mjs",
            310,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal, and leaves the repository's refs and objects as they were",
            "test/config-pin-readers.test.mjs",
            335,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the sweep refuses a pinned config importing a module beside it, loading no file of the working tree, before any forge read or removal",
            "test/config-pin-readers.test.mjs",
            346,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
      "identity": [
        "test/config-pin-readers.test.mjs",
        [
          [
            "the sweep refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
            "test/config-pin-readers.test.mjs",
            361,
            1
          ]
        ]
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    }
  ]
}

exit 0
````
