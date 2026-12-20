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
  config only through `defaultConfig`, so neither file changed.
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

## Runs

Every run below is on macOS 27.2.1, arm64, Node 26.13.0 and git 2.54.0, in the card's worktree, on
2026-12-20. Paths under the home directory read `<home>`, the per-user temporary root reads
`<tmp-root>`, and process ids read `<pid>`.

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

Each receipt and proof diff below is quoted whole except for three kinds of field, as card 1727's
journal quotes its receipts. `readBack` is the whole source file the tool read back, which
`restoration`'s three equal hashes already stand for. Each run's standard output and error are given
by their size and `sha256`, not their text. The push hook refuses a journal entry over 500 000 bytes
(C4), and the outputs whole came to 1.5 MB.

`proof:diff` reports "no verdict at the base" for every new test: at the base neither file loads,
because `src/config/pin.mjs` does not exist there.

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
temporal dev server: started at 127.0.0.1:55914, process group 80379; ready, the default Namespace describes
temporal dev server: stopped at 127.0.0.1:55914; no process left in group 80379, and nothing listens there
temporal dev server: 0 test files read the run's 127.0.0.1:55914: none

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
      "group": 97905,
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
      "group": 98119,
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/live'\n- 'owner/pinned'\n         ^\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/live'\n- 'owner/pinned'\n         ^\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/live'\n- 'owner/pinned'\n         ^\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/live'\n- 'owner/pinned'\n         ^\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs:81:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "'owner/live'",
              "expected": "'owner/pinned'"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'owner/live'\n- 'owner/pinned'\n         ^\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-zvFK3K/tree/test/config-pin.test.mjs:81:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 98241,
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
      "group": 98572,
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
      "group": 98774,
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs:162:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "{\n  repo: 'owner/pinned',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'pinned-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
              "expected": "undefined"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-lw3Qtr/tree/test/config-pin.test.mjs:162:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 99002,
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
      "group": 99388,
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
      "group": 99832,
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
            "name": "Error",
            "message": "a tree\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: a tree\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "a tree\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: a tree\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs:124:12)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "{\n  repo: 'owner/pinned',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'pinned-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
              "expected": "undefined"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: a tree\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'owner/pinned',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'pinned-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-PQB8Pj/tree/test/config-pin.test.mjs:124:12)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 178,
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

### `04-own-directory`

````text
$ npm "run" "-s" "mutation:receipt" "--" "--source" "src/cli/doctor.mjs" "--anchor" "const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));" "--count" "1" "--replacement" "const directory = target;" "--test" "test/config-pin.test.mjs" "--test-name-pattern" "importing a module beside it" "--timeout" "60"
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
      "bytes": 7286,
      "sha256": "b604094afd49cea112f488a4f53bc51aae417ae1ed7e66e935564f433e9fa41a"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": 1032,
      "started": 1797746612
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7286,
        "sha256": "b604094afd49cea112f488a4f53bc51aae417ae1ed7e66e935564f433e9fa41a",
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
          "duration_ms": 91.06825,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 168,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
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
          "duration_ms": 116.664875,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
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
    "text": "const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));",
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
    "bytes": 56458,
    "sha256": "742d352a39d6708075957bedb3f0936550291b5303082dea4efc0ae972b347cd"
  },
  "diff": "diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs\nindex 9ea0aee5..dabe61cb 100644\n--- a/src/cli/doctor.mjs\n+++ b/src/cli/doctor.mjs\n@@ -478,7 +478,7 @@ async function pinnedConfig(target, pin, options) {\n   if (!held.has(kept)) {\n     const read = await pinnedText(commit, CONFIG, (args) => gitAnswer(['-C', target, ...args], options));\n     if (read.problem) return { problem: read.problem };\n-    const directory = mkdtempSync(join(tmpdir(), 'rigger-pinned-config-'));\n+    const directory = target;\n     try {\n       writeFileSync(join(directory, CONFIG), read.text);\n       held.set(kept, await consumerConfig(directory));\n",
  "mutant": {
    "exit": 1,
    "timedOut": false,
    "stdout": {
      "bytes": 15921,
      "sha256": "8a895e2fdb0c940d061c80b3195f196b1a6ccbe9624b6b8a0d2a4097a7cf61c2"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": 1194,
      "started": 1797746613
    },
    "native": {
      "pid": <pid>,
      "code": 1,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 15921,
        "sha256": "8a895e2fdb0c940d061c80b3195f196b1a6ccbe9624b6b8a0d2a4097a7cf61c2",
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
          "duration_ms": 87.031292,
          "type": "test",
          "error": {
            "name": "Error",
            "message": "The input did not match the regular expression /`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/. Input:\n\n'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: The input did not match the regular expression /`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/. Input:\n\n'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "The input did not match the regular expression /`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/. Input:\n\n'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: The input did not match the regular expression /`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/. Input:\n\n'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs:178:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'",
              "expected": "/`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/"
            },
            "actual": "undefined",
            "expected": "undefined"
          },
          "assertion": true
        },
        "tags": [],
        "line": 168,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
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
          "duration_ms": 119.052959,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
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
        "message": "The input did not match the regular expression /`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/. Input:\n\n'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'\n",
        "code": "ERR_ASSERTION",
        "stack": "AssertionError [ERR_ASSERTION]: The input did not match the regular expression /`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/. Input:\n\n'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs:178:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
        "actual": "'`rigger.config.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger.pin.json` names: `rigger.pin.json` names the commit a797f8cec0e22f63ece75e71f202474a8672f0f6, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-nUMXVL/run-AxKUmO/rigger-suite.aBWCJZ/rigger-pin-import-RlvRX5 --no-lazy-fetch cat-file -t a797f8cec0e22f63ece75e71f202474a8672f0f6` could not be run here: the process adapter was given no L0 emitter, so it did not start git'",
        "expected": "/`rigger\\.config\\.mjs` at a797f8cec0e22f63ece75e71f202474a8672f0f6, which `rigger\\.pin\\.json` names: `rigger\\.config\\.mjs` could not be read: .*sibling\\.mjs/"
      },
      "kind": "assertion"
    }
  ],
  "restored": {
    "exit": 0,
    "timedOut": false,
    "stdout": {
      "bytes": 7288,
      "sha256": "72a58d612e05a90070c45373b95ad69bd0493f2f7fd48c0a41b4b90397c21722"
    },
    "stderr": {
      "bytes": 0,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    },
    "process": {
      "group": 1400,
      "started": 1797746615
    },
    "native": {
      "pid": <pid>,
      "code": 0,
      "signal": null
    },
    "capture": {
      "stdout": {
        "bytes": 7288,
        "sha256": "72a58d612e05a90070c45373b95ad69bd0493f2f7fd48c0a41b4b90397c21722",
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
          "duration_ms": 103.900542,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 168,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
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
          "duration_ms": 124.823958,
          "type": "test",
          "assertion": false
        },
        "tags": [],
        "line": 300,
        "column": 1,
        "file": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
        "entryFile": "<tmp-root>/T/rigger-proof-nUMXVL/tree/test/config-pin.test.mjs",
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
      "group": 35042,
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
      "group": 35339,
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs:177:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "{\n  repo: 'acme/widgets',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'rigger-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
              "expected": "undefined"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-NXgxhO/tree/test/config-pin.test.mjs:177:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 35794,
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
      "group": 1860,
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
      "group": 1993,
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs:191:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "{\n  repo: 'acme/widgets',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'rigger-{number}' },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
              "expected": "undefined"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-TAnaeD/tree/test/config-pin.test.mjs:191:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 2077,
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
      "group": 2548,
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
      "group": 2727,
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` earns no refusals: validated the config'\n- '`rigger.config.mjs` earns no refusals: validated the live config'\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` earns no refusals: validated the config'\n- '`rigger.config.mjs` earns no refusals: validated the live config'\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` earns no refusals: validated the config'\n- '`rigger.config.mjs` earns no refusals: validated the live config'\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` earns no refusals: validated the config'\n- '`rigger.config.mjs` earns no refusals: validated the live config'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs:202:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "'`rigger.config.mjs` earns no refusals: validated the config'",
              "expected": "'`rigger.config.mjs` earns no refusals: validated the live config'"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` earns no refusals: validated the config'\n- '`rigger.config.mjs` earns no refusals: validated the live config'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-zEiUUq/tree/test/config-pin.test.mjs:202:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 2847,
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
      "group": 3238,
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
      "group": 3770,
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'\n- undefined\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'\n- undefined\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'\n- undefined\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs:281:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "'`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'",
              "expected": "undefined"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "a pin that is not JSON",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: a pin that is not JSON",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "a pin that is not JSON",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: a pin that is not JSON\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs:295:12)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "'`rigger.config.mjs` on the default branch, main at 896df9a97a4762d9f7812ed69be195c15375ad14, names the repository owner/live, and the event names owner/pinned'",
              "expected": "/not one JSON object whose only key is `config`/"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs:311:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "{\n  repo: 'acme/widgets',\n  board: {\n    project: 3,\n    columns: {\n      ready: 'Ready',\n      coding: 'Coding',\n      review: 'Review',\n      owner: 'Owner',\n      done: 'Done'\n    },\n    priority: { field: 'Priority', options: [Array] }\n  },\n  concurrency: 3,\n  worktrees: { topic: 'rigger-{number}' },\n  roles: {\n    engineer: {\n      agent: '.claude/agents/engineer.md',\n      provider: 'claude',\n      tier: 'standard'\n    },\n    reviewer: {\n      agent: '.claude/agents/reviewer.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    pm: { agent: '.claude/agents/pm.md', provider: 'claude', tier: 'high' },\n    architect: {\n      agent: '.claude/agents/architect.md',\n      provider: 'claude',\n      tier: 'high'\n    },\n    spikeEngineer: {\n      agent: '.claude/agents/spike-engineer.md',\n      provider: 'claude',\n      tier: 'high'\n    }\n  },\n  kinds: {\n    change: {\n      select: [Object],\n      maker: 'engineer',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spec: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      rounds: 2,\n      provisioning: [Array]\n    },\n    structure: {\n      select: [Object],\n      maker: 'architect',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    intake: {\n      select: [Object],\n      maker: 'pm',\n      judges: [Array],\n      provisioning: [Array]\n    },\n    spike: {\n      select: [Object],\n      maker: 'spikeEngineer',\n      judges: [Array],\n      provisioning: [Array]\n    }\n  },\n  epicLabel: 'type:epic',\n  provisioning: {\n    'npm-ci': { run: 'npm ci', required: true },\n    vhs: { run: 'brew list vhs || brew install vhs', select: [Object] }\n  },\n  escalate: {\n    'recorded-decision': 'owner',\n    critical: 'owner',\n    ambiguous: 'owner'\n  },\n  telemetry: { push: false }\n}",
              "expected": "undefined"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ '`rigger.config.mjs` on the default branch, main at dfcfc31adf194a52c1185b1692045f2deabb6654, names the repository owner/live, and the event names owner/pinned'\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs:281:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: a pin that is not JSON\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs:295:12)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ {\n+   board: {\n+     columns: {\n+       coding: 'Coding',\n+       done: 'Done',\n+       owner: 'Owner',\n+       ready: 'Ready',\n+       review: 'Review'\n+     },\n+     priority: {\n+       field: 'Priority',\n+       options: [\n+         'High',\n+         'Normal',\n+         'Low'\n+       ]\n+     },\n+     project: 3\n+   },\n+   concurrency: 3,\n+   epicLabel: 'type:epic',\n+   escalate: {\n+     'recorded-decision': 'owner',\n+     ambiguous: 'owner',\n+     critical: 'owner'\n+   },\n+   kinds: {\n+     change: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'engineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:change'\n+         ]\n+       }\n+     },\n+     intake: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:intake'\n+         ]\n+       }\n+     },\n+     spec: {\n+       judges: [\n+         'reviewer',\n+         'engineer',\n+         'architect',\n+         'owner'\n+       ],\n+       maker: 'pm',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       rounds: 2,\n+       select: {\n+         labels: [\n+           'type:spec'\n+         ]\n+       }\n+     },\n+     spike: {\n+       judges: [\n+         'reviewer'\n+       ],\n+       maker: 'spikeEngineer',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:spike'\n+         ]\n+       }\n+     },\n+     structure: {\n+       judges: [\n+         'reviewer',\n+         'owner'\n+       ],\n+       maker: 'architect',\n+       provisioning: [\n+         'npm-ci',\n+         'vhs'\n+       ],\n+       select: {\n+         labels: [\n+           'type:structure'\n+         ]\n+       }\n+     }\n+   },\n+   provisioning: {\n+     'npm-ci': {\n+       required: true,\n+       run: 'npm ci'\n+     },\n+     vhs: {\n+       run: 'brew list vhs || brew install vhs',\n+       select: {\n+         labels: [\n+           'area:demo'\n+         ]\n+       }\n+     }\n+   },\n+   repo: 'acme/widgets',\n+   roles: {\n+     architect: {\n+       agent: '.claude/agents/architect.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     engineer: {\n+       agent: '.claude/agents/engineer.md',\n+       provider: 'claude',\n+       tier: 'standard'\n+     },\n+     pm: {\n+       agent: '.claude/agents/pm.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     reviewer: {\n+       agent: '.claude/agents/reviewer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     },\n+     spikeEngineer: {\n+       agent: '.claude/agents/spike-engineer.md',\n+       provider: 'claude',\n+       tier: 'high'\n+     }\n+   },\n+   telemetry: {\n+     push: false\n+   },\n+   worktrees: {\n+     topic: 'rigger-{number}'\n+   }\n+ }\n- undefined\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-P0TJl6/tree/test/config-pin.test.mjs:311:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
      "group": 4038,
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
      "group": 4942,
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
      "group": 5165,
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
            "name": "Error",
            "message": "the self-hosting check's lists are read at the default branch's commit, not the pinned one\n+ actual - expected\n\n+ '0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'\n- 'c302125aaf7145fec2392ca5e40f3a28d442a193'\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: the self-hosting check's lists are read at the default branch's commit, not the pinned one\n+ actual - expected\n\n+ '0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'\n- 'c302125aaf7145fec2392ca5e40f3a28d442a193'\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "the self-hosting check's lists are read at the default branch's commit, not the pinned one\n+ actual - expected\n\n+ '0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'\n- 'c302125aaf7145fec2392ca5e40f3a28d442a193'\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: the self-hosting check's lists are read at the default branch's commit, not the pinned one\n+ actual - expected\n\n+ '0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'\n- 'c302125aaf7145fec2392ca5e40f3a28d442a193'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs:284:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "'0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'",
              "expected": "'c302125aaf7145fec2392ca5e40f3a28d442a193'"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: the self-hosting check's lists are read at the default branch's commit, not the pinned one\n+ actual - expected\n\n+ '0a0f9df54f9e3d6330bd29953065f89d2c5f16d7'\n- 'c302125aaf7145fec2392ca5e40f3a28d442a193'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-uZCXlh/tree/test/config-pin.test.mjs:284:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 5355,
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
      "group": 5720,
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
      "group": 6172,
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
            "name": "Error",
            "message": "a commit holding no config",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: a commit holding no config",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "a commit holding no config",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: a commit holding no config\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs:126:12)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "'`rigger.pin.json` names the commit 653b4f7ca3c5d8ae3e18c83cda852b310ef10a94, whose `rigger.config.mjs` cannot be read here: `git -C <tmp-root>/T/rigger-proof-4FtjKf/run-EdAXRE/rigger-suite.Qost0s/rigger-pin-JeAtXs --no-lazy-fetch cat-file blob ` exited 128: fatal: Not a valid object name undefined'",
              "expected": "/names the commit 653b4f7ca3c5d8ae3e18c83cda852b310ef10a94, which holds no `rigger\\.config\\.mjs`/"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: a commit holding no config\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-4FtjKf/tree/test/config-pin.test.mjs:126:12)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 6580,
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
      "group": 7282,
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
      "group": 7370,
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
            "name": "Error",
            "message": "{}",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: {}",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "{}",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: {}\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs:322:12)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "false",
              "expected": "true"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: {}\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-kbPVZG/tree/test/config-pin.test.mjs:322:12)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 7553,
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
      "group": 7993,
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
      "group": 8786,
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
            "name": "Error",
            "message": "rigger plan: `rigger.pin.json` names the commit 256ca8dbbd0fa422109a0ed7a5fe206b87e15704, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-6biggo/run-i7FkKd/rigger-suite.AvzFXQ/rigger-pin-plan-01yuJe --no-lazy-fetch cat-file -t 256ca8dbbd0fa422109a0ed7a5fe206b87e15704` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n\n\n1 !== 0\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: rigger plan: `rigger.pin.json` names the commit 256ca8dbbd0fa422109a0ed7a5fe206b87e15704, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-6biggo/run-i7FkKd/rigger-suite.AvzFXQ/rigger-pin-plan-01yuJe --no-lazy-fetch cat-file -t 256ca8dbbd0fa422109a0ed7a5fe206b87e15704` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n\n\n1 !== 0\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "rigger plan: `rigger.pin.json` names the commit 256ca8dbbd0fa422109a0ed7a5fe206b87e15704, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-6biggo/run-i7FkKd/rigger-suite.AvzFXQ/rigger-pin-plan-01yuJe --no-lazy-fetch cat-file -t 256ca8dbbd0fa422109a0ed7a5fe206b87e15704` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n\n\n1 !== 0\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: rigger plan: `rigger.pin.json` names the commit 256ca8dbbd0fa422109a0ed7a5fe206b87e15704, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-6biggo/run-i7FkKd/rigger-suite.AvzFXQ/rigger-pin-plan-01yuJe --no-lazy-fetch cat-file -t 256ca8dbbd0fa422109a0ed7a5fe206b87e15704` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n\n\n1 !== 0\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs:71:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "1",
              "expected": "0"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: rigger plan: `rigger.pin.json` names the commit 256ca8dbbd0fa422109a0ed7a5fe206b87e15704, which cannot be read here: `git -C <tmp-root>/T/rigger-proof-6biggo/run-i7FkKd/rigger-suite.AvzFXQ/rigger-pin-plan-01yuJe --no-lazy-fetch cat-file -t 256ca8dbbd0fa422109a0ed7a5fe206b87e15704` could not be run here: the process adapter was given no L0 emitter, so it did not start git\n\n\n1 !== 0\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-6biggo/tree/test/config-pin-readers.test.mjs:71:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 9342,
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
      "group": 10382,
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
      "group": 22081,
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
            "name": "Error",
            "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'card=12'\n- 'card=7'\n        ^\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'card=12'\n- 'card=7'\n        ^\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'card=12'\n- 'card=7'\n        ^\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'card=12'\n- 'card=7'\n        ^\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:165:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "'card=12'",
              "expected": "'card=7'"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "a pin that is not JSON",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: a pin that is not JSON",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "a pin that is not JSON",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: a pin that is not JSON\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:179:12)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "'# rigger/gate on pull request #12\\n' +\n  '\\n' +\n  'head: cccccccccccccccccccccccccccccccccccccccc\\n' +\n  'base: main\\n' +\n  'config: `rigger.config.mjs` on the default branch, main at 58a1c2a5cce3aad3a039c2d75e86fda2f4328f2f\\n' +\n  \"refused: pull request #12 matches no card: the topic rule `live-{number}` names no card's branch pinned-7\\n\" +\n  '{\"ts\":\"2026-12-20T06:05:04.141Z\",\"run\":\"67654e68-1843-4e11-a50c-ea32cd0bbdbd\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.374917,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-20T06:05:04.337Z\",\"run\":\"67654e68-1843-4e11-a50c-ea32cd0bbdbd\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":195.42370800000003,\"outcome\":\"ok\"}\\n' +\n  '{\"ts\":\"2026-12-20T06:05:04.559Z\",\"run\":\"67654e68-1843-4e11-a50c-ea32cd0bbdbd\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":222.00025,\"outcome\":\"ok\"}\\n'",
              "expected": "/not one JSON object whose only key is `config`/"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "# self-hosting on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nconfig: the default branch, main at fe6bb61340f9a5378316272d3be02398a05ba2c2\nself-hosting paths: .live-only/\nauthored documents: README.md\ntouches: nothing listed\npassed\n{\"ts\":\"2026-12-20T06:05:05.524Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":190.889375,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.731Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":206.1625,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.949Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":218.26200000000006,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.173Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":221.41054100000008,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.359Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":185.75900000000001,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.548Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.77216700000008,\"outcome\":\"ok\"}\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: # self-hosting on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nconfig: the default branch, main at fe6bb61340f9a5378316272d3be02398a05ba2c2\nself-hosting paths: .live-only/\nauthored documents: README.md\ntouches: nothing listed\npassed\n{\"ts\":\"2026-12-20T06:05:05.524Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":190.889375,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.731Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":206.1625,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.949Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":218.26200000000006,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.173Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":221.41054100000008,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.359Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":185.75900000000001,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.548Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.77216700000008,\"outcome\":\"ok\"}\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "# self-hosting on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nconfig: the default branch, main at fe6bb61340f9a5378316272d3be02398a05ba2c2\nself-hosting paths: .live-only/\nauthored documents: README.md\ntouches: nothing listed\npassed\n{\"ts\":\"2026-12-20T06:05:05.524Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":190.889375,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.731Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":206.1625,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.949Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":218.26200000000006,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.173Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":221.41054100000008,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.359Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":185.75900000000001,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.548Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.77216700000008,\"outcome\":\"ok\"}\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: # self-hosting on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nconfig: the default branch, main at fe6bb61340f9a5378316272d3be02398a05ba2c2\nself-hosting paths: .live-only/\nauthored documents: README.md\ntouches: nothing listed\npassed\n{\"ts\":\"2026-12-20T06:05:05.524Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":190.889375,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.731Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":206.1625,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.949Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":218.26200000000006,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.173Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":221.41054100000008,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.359Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":185.75900000000001,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.548Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.77216700000008,\"outcome\":\"ok\"}\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:190:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "false",
              "expected": "true"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "The input did not match the regular expression /under the default branch's topic rule `pinned-\\{number\\}`/. Input:\n\n\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: The input did not match the regular expression /under the default branch's topic rule `pinned-\\{number\\}`/. Input:\n\n\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "The input did not match the regular expression /under the default branch's topic rule `pinned-\\{number\\}`/. Input:\n\n\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: The input did not match the regular expression /under the default branch's topic rule `pinned-\\{number\\}`/. Input:\n\n\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:203:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"",
              "expected": "/under the default branch's topic rule `pinned-\\{number\\}`/"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'card=12'\n- 'card=7'\n        ^\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:165:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: a pin that is not JSON\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:179:12)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: # self-hosting on pull request #12\n\nhead: cccccccccccccccccccccccccccccccccccccccc\nbase: main\nconfig: the default branch, main at fe6bb61340f9a5378316272d3be02398a05ba2c2\nself-hosting paths: .live-only/\nauthored documents: README.md\ntouches: nothing listed\npassed\n{\"ts\":\"2026-12-20T06:05:05.524Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":190.889375,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.731Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":206.1625,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:05.949Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":218.26200000000006,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.173Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":221.41054100000008,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.359Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":185.75900000000001,\"outcome\":\"ok\"}\n{\"ts\":\"2026-12-20T06:05:06.548Z\",\"run\":\"f0edc241-8a6b-4c98-9361-2efebffa11be\",\"layer\":\"L0\",\"event\":\"call.end\",\"system\":\"forge\",\"side\":\"read\",\"ms\":188.77216700000008,\"outcome\":\"ok\"}\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:190:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: The input did not match the regular expression /under the default branch's topic rule `pinned-\\{number\\}`/. Input:\n\n\"rigger verdict: pull request #12's branch feature-seven names no card under the default branch's topic rule `live-{number}`, so nothing is posted\\n\"\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-wicNBt/tree/test/config-pin-readers.test.mjs:203:10)\n    at async Test.run (node:internal/test_runner/test:1409:7)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
      "group": 26513,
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
      "group": 38468,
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
      "group": 43197,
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
            "name": "Error",
            "message": "sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-vidcNG/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-vidcNG/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-vidcNG/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-vidcNG/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:244:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "1",
              "expected": "0"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-jz5BJc/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-jz5BJc/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-jz5BJc/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-jz5BJc/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:256:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "1",
              "expected": "0"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "a pin that is not JSON",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: a pin that is not JSON",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "a pin that is not JSON",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: a pin that is not JSON\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:281:12)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-X6fWnj/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'",
              "expected": "/not one JSON object whose only key is `config`/"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "Expected \"actual\" to be strictly unequal to: 0",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected \"actual\" to be strictly unequal to: 0",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected \"actual\" to be strictly unequal to: 0",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected \"actual\" to be strictly unequal to: 0\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:299:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "0",
              "expected": "0"
            },
            "actual": "undefined",
            "expected": "undefined"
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
            "name": "Error",
            "message": "The input did not match the regular expression /names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/. Input:\n\n'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'\n",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: The input did not match the regular expression /names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/. Input:\n\n'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'\n",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "The input did not match the regular expression /names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/. Input:\n\n'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'\n",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: The input did not match the regular expression /names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/. Input:\n\n'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:319:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
              "actual": "'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'",
              "expected": "/names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-vidcNG/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:244:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
        "stack": "AssertionError [ERR_ASSERTION]: sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-jz5BJc/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\n\n\n1 !== 0\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:256:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: a pin that is not JSON\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:281:12)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected \"actual\" to be strictly unequal to: 0\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:299:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
        "stack": "AssertionError [ERR_ASSERTION]: The input did not match the regular expression /names the commit 2c861b49e44b98b34badc4b9522fc9c982f3bc0b, whose `rigger\\.config\\.mjs` cannot be read/. Input:\n\n'sweep: kept <tmp-root>/T/rigger-proof-LPRZg9/run-tNDpd1/rigger-suite.g0aoD7/sweep-pin-UUZ3C4/root/judge-12-codex-r1: cannot read its pull requests: GraphQL: Could not resolve to a Repository with the name live/repo.\\n'\n\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-LPRZg9/tree/test/config-pin-readers.test.mjs:319:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)",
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
      "group": 45126,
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
      "group": 49992,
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
      "group": 50642,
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
            "name": "Error",
            "message": "Expected \"actual\" to be strictly unequal to: 0",
            "code": "ERR_TEST_FAILURE",
            "stack": "Error [ERR_TEST_FAILURE]: Expected \"actual\" to be strictly unequal to: 0",
            "failureType": "testCodeFailure",
            "cause": {
              "name": "AssertionError",
              "message": "Expected \"actual\" to be strictly unequal to: 0",
              "code": "ERR_ASSERTION",
              "stack": "AssertionError [ERR_ASSERTION]: Expected \"actual\" to be strictly unequal to: 0\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs:318:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
              "actual": "0",
              "expected": "0"
            },
            "actual": "undefined",
            "expected": "undefined"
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
        "stack": "AssertionError [ERR_ASSERTION]: Expected \"actual\" to be strictly unequal to: 0\n    at TestContext.<anonymous> (file://<tmp-root>/T/rigger-proof-T1Y6yA/tree/test/config-pin-readers.test.mjs:318:10)\n    at Test.runInAsyncScope (node:async_hooks:226:14)\n    at Test.run (node:internal/test_runner/test:1402:25)\n    at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)",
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
      "group": 51295,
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

### `20-proof-diff-deterministic`

````text
$ npm "run" "-s" "proof:diff" "--" "test/config-pin.test.mjs" "--timeout" "120"
{
  "tool": "proof:diff",
  "head": "928933c665e4926b9f0c234d944f637170f7e24b",
  "base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
  "dependencyChanges": [],
  "runs": {
    "base": {
      "exit": 1,
      "timedOut": false,
      "stdout": {
        "bytes": 8336,
        "sha256": "d808296312133fe4fe3374a3bb8d03aef492e15b91afa0d0a858fc7db9b1663a"
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      "process": {
        "group": 52218,
        "started": 1797746775
      },
      "native": {
        "pid": <pid>,
        "code": 1,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 8336,
          "sha256": "d808296312133fe4fe3374a3bb8d03aef492e15b91afa0d0a858fc7db9b1663a",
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
      "tests": [],
      "fileVerdicts": [
        {
          "name": "test/config-pin.test.mjs",
          "nesting": 0,
          "testNumber": 1,
          "testId": 1,
          "parentId": 0,
          "details": {
            "duration_ms": 93.417208,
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
          "file": "<tmp-root>/T/rigger-proof-PhRnem/tree/test/config-pin.test.mjs",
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
        "bytes": 42975,
        "sha256": "61d4fa90ef60ff3e4476c50db75023c0eb2018794e8aaca0fdd29d9823cbc930"
      },
      "stderr": {
        "bytes": 0,
        "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      },
      "process": {
        "group": 52423,
        "started": 1797746776
      },
      "native": {
        "pid": <pid>,
        "code": 0,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 42975,
          "sha256": "61d4fa90ef60ff3e4476c50db75023c0eb2018794e8aaca0fdd29d9823cbc930",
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
      "tests": [
        {
          "name": "parsePin names the commit a well-formed pin holds, and the form or value it refuses otherwise",
          "nesting": 0,
          "testNumber": 1,
          "testId": 1,
          "parentId": 0,
          "details": {
            "duration_ms": 0.698209,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 57,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "outcome": "pass",
          "identity": [
            "test/config-pin.test.mjs",
            [
              [
                "parsePin names the commit a well-formed pin holds, and the form or value it refuses otherwise",
                "test/config-pin.test.mjs",
                57,
                1
              ]
            ]
          ]
        },
        {
          "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
          "nesting": 0,
          "testNumber": 2,
          "testId": 2,
          "parentId": 0,
          "details": {
            "duration_ms": 91.699209,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 75,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
        },
        {
          "name": "consumerConfig acts on the checkout's own config where it holds no pin",
          "nesting": 0,
          "testNumber": 3,
          "testId": 3,
          "parentId": 0,
          "details": {
            "duration_ms": 65.27,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 87,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "outcome": "pass",
          "identity": [
            "test/config-pin.test.mjs",
            [
              [
                "consumerConfig acts on the checkout's own config where it holds no pin",
                "test/config-pin.test.mjs",
                87,
                1
              ]
            ]
          ]
        },
        {
          "name": "consumerConfig reads the pin in the checkout, not the one the default branch holds",
          "nesting": 0,
          "testNumber": 4,
          "testId": 4,
          "parentId": 0,
          "details": {
            "duration_ms": 140.954292,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 98,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "outcome": "pass",
          "identity": [
            "test/config-pin.test.mjs",
            [
              [
                "consumerConfig reads the pin in the checkout, not the one the default branch holds",
                "test/config-pin.test.mjs",
                98,
                1
              ]
            ]
          ]
        },
        {
          "name": "consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config",
          "nesting": 0,
          "testNumber": 5,
          "testId": 5,
          "parentId": 0,
          "details": {
            "duration_ms": 1308.245458,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 116,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
        },
        {
          "name": "consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
          "nesting": 0,
          "testNumber": 6,
          "testId": 6,
          "parentId": 0,
          "details": {
            "duration_ms": 81.691459,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 137,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "outcome": "pass",
          "identity": [
            "test/config-pin.test.mjs",
            [
              [
                "consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
                "test/config-pin.test.mjs",
                137,
                1
              ]
            ]
          ]
        },
        {
          "name": "consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing",
          "nesting": 0,
          "testNumber": 7,
          "testId": 7,
          "parentId": 0,
          "details": {
            "duration_ms": 187.438084,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 149,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
        },
        {
          "name": "consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree",
          "nesting": 0,
          "testNumber": 8,
          "testId": 8,
          "parentId": 0,
          "details": {
            "duration_ms": 86.59,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 168,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
          "name": "consumerConfig refuses a pinned config the validator refuses, with the validator's reason",
          "nesting": 0,
          "testNumber": 9,
          "testId": 9,
          "parentId": 0,
          "details": {
            "duration_ms": 80.079208,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 183,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
        },
        {
          "name": "doctor's config line says it validated the live config where the checkout holds no pin",
          "nesting": 0,
          "testNumber": 10,
          "testId": 10,
          "parentId": 0,
          "details": {
            "duration_ms": 61.809625,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 196,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
          "testNumber": 11,
          "testId": 11,
          "parentId": 0,
          "details": {
            "duration_ms": 79.946583,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 206,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
        },
        {
          "name": "the gate script reads the config at the default branch's head where that commit holds no pin",
          "nesting": 0,
          "testNumber": 12,
          "testId": 12,
          "parentId": 0,
          "details": {
            "duration_ms": 160.433667,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 261,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
          "testNumber": 13,
          "testId": 13,
          "parentId": 0,
          "details": {
            "duration_ms": 172.94175,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 272,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
          "testNumber": 14,
          "testId": 14,
          "parentId": 0,
          "details": {
            "duration_ms": 1714.820958,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 288,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
          "testNumber": 15,
          "testId": 15,
          "parentId": 0,
          "details": {
            "duration_ms": 117.581958,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 300,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
        },
        {
          "name": "init plans no config pin, whatever the values a run learns",
          "nesting": 0,
          "testNumber": 16,
          "testId": 16,
          "parentId": 0,
          "details": {
            "duration_ms": 2.769667,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 317,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-ADo9Ft/tree/test/config-pin.test.mjs",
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
            57,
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
      "name": "consumerConfig acts on the config at the commit the checkout's pin names, whatever the working copy holds",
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
            87,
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
      "name": "consumerConfig reads the pin in the checkout, not the one the default branch holds",
      "identity": [
        "test/config-pin.test.mjs",
        [
          [
            "consumerConfig reads the pin in the checkout, not the one the default branch holds",
            "test/config-pin.test.mjs",
            98,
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
            116,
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
            137,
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
            149,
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
            168,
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
            183,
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
            196,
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
            206,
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
            261,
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
            272,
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
            288,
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
            300,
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
            317,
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

### `21-proof-diff-host`

````text
$ npm "run" "-s" "proof:diff" "--" "test/config-pin-readers.test.mjs" "--timeout" "1200"
{
  "tool": "proof:diff",
  "head": "928933c665e4926b9f0c234d944f637170f7e24b",
  "base": "155dfecaf695e4defe10fa9d33ec3bdb39f90d23",
  "dependencyChanges": [],
  "runs": {
    "base": {
      "exit": 1,
      "timedOut": false,
      "stdout": {
        "bytes": 8772,
        "sha256": "0e3c34c3182dad961dfbd541ac981d4657dcbd6e0aad48306bb7d2890c48fa68"
      },
      "stderr": {
        "bytes": 287,
        "sha256": "cab802aba3aa5c2c45d6978e0596b3601a978b369b51e115217616ab35269602"
      },
      "process": {
        "group": 53691,
        "started": 1797746783
      },
      "native": {
        "pid": <pid>,
        "code": 1,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 8772,
          "sha256": "0e3c34c3182dad961dfbd541ac981d4657dcbd6e0aad48306bb7d2890c48fa68",
          "faithful": true
        },
        "stderr": {
          "bytes": 287,
          "sha256": "cab802aba3aa5c2c45d6978e0596b3601a978b369b51e115217616ab35269602",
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
      "tests": [],
      "fileVerdicts": [
        {
          "name": "test/config-pin-readers.test.mjs",
          "nesting": 0,
          "testNumber": 1,
          "testId": 1,
          "parentId": 0,
          "details": {
            "duration_ms": 101.758417,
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
          "file": "<tmp-root>/T/rigger-proof-u5YUx2/tree/test/config-pin-readers.test.mjs",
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
        "bytes": 42070,
        "sha256": "f883c07bc8a1d181e4f2d16d72bfbceddaeb0675f55858934cc2b9705b4c7679"
      },
      "stderr": {
        "bytes": 287,
        "sha256": "62b918701b6d616d14df44f20f6c5a2f18ec580a6acd8b0de7b477a89028f744"
      },
      "process": {
        "group": 54074,
        "started": 1797746787
      },
      "native": {
        "pid": <pid>,
        "code": 0,
        "signal": null
      },
      "capture": {
        "stdout": {
          "bytes": 42070,
          "sha256": "f883c07bc8a1d181e4f2d16d72bfbceddaeb0675f55858934cc2b9705b4c7679",
          "faithful": true
        },
        "stderr": {
          "bytes": 287,
          "sha256": "62b918701b6d616d14df44f20f6c5a2f18ec580a6acd8b0de7b477a89028f744",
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
      "tests": [
        {
          "name": "rigger plan acts on the checkout's own config where it holds no pin",
          "nesting": 0,
          "testNumber": 1,
          "testId": 1,
          "parentId": 0,
          "details": {
            "duration_ms": 1219.373667,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 57,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "outcome": "pass",
          "identity": [
            "test/config-pin-readers.test.mjs",
            [
              [
                "rigger plan acts on the checkout's own config where it holds no pin",
                "test/config-pin-readers.test.mjs",
                57,
                1
              ]
            ]
          ]
        },
        {
          "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
          "nesting": 0,
          "testNumber": 2,
          "testId": 2,
          "parentId": 0,
          "details": {
            "duration_ms": 1290.98975,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 67,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
        },
        {
          "name": "rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
          "nesting": 0,
          "testNumber": 3,
          "testId": 3,
          "parentId": 0,
          "details": {
            "duration_ms": 425.359167,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 77,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "outcome": "pass",
          "identity": [
            "test/config-pin-readers.test.mjs",
            [
              [
                "rigger plan refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were",
                "test/config-pin-readers.test.mjs",
                77,
                1
              ]
            ]
          ]
        },
        {
          "name": "rigger init, with or without a starter named, leaves a repository holding no config holding no pin",
          "nesting": 0,
          "testNumber": 4,
          "testId": 4,
          "parentId": 0,
          "details": {
            "duration_ms": 568.182625,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 91,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "outcome": "pass",
          "identity": [
            "test/config-pin-readers.test.mjs",
            [
              [
                "rigger init, with or without a starter named, leaves a repository holding no config holding no pin",
                "test/config-pin-readers.test.mjs",
                91,
                1
              ]
            ]
          ]
        },
        {
          "name": "the gate script run as a process reads the config at the default branch's head where that commit holds no pin",
          "nesting": 0,
          "testNumber": 5,
          "testId": 5,
          "parentId": 0,
          "details": {
            "duration_ms": 3051.466709,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 147,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 6,
          "testId": 6,
          "parentId": 0,
          "details": {
            "duration_ms": 2989.526209,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 157,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 7,
          "testId": 7,
          "parentId": 0,
          "details": {
            "duration_ms": 16251.459625,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 171,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 8,
          "testId": 8,
          "parentId": 0,
          "details": {
            "duration_ms": 2058.29,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 185,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 9,
          "testId": 9,
          "parentId": 0,
          "details": {
            "duration_ms": 1625.206875,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 197,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
        },
        {
          "name": "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
          "nesting": 0,
          "testNumber": 10,
          "testId": 10,
          "parentId": 0,
          "details": {
            "duration_ms": 577.596333,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 239,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 11,
          "testId": 11,
          "parentId": 0,
          "details": {
            "duration_ms": 510.119875,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 251,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 12,
          "testId": 12,
          "parentId": 0,
          "details": {
            "duration_ms": 361.027208,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 263,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 13,
          "testId": 13,
          "parentId": 0,
          "details": {
            "duration_ms": 2762.031084,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 274,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 14,
          "testId": 14,
          "parentId": 0,
          "details": {
            "duration_ms": 278.925375,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 289,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
          "testNumber": 15,
          "testId": 15,
          "parentId": 0,
          "details": {
            "duration_ms": 345.5545,
            "type": "test",
            "assertion": false
          },
          "tags": [],
          "line": 308,
          "column": 1,
          "file": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
          "entryFile": "<tmp-root>/T/rigger-proof-yKJ15s/tree/test/config-pin-readers.test.mjs",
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
            57,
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
      "name": "rigger plan acts on the config at the commit the checkout's pin names, whatever the working copy holds",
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
            77,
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
            91,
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
            147,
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
            157,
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
      "name": "the gate script run as a process refuses each pin a row of the table refuses, exiting non-zero before it prints an admission",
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
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the self-hosting check reads the config the gate script's read returns, at the pinned commit, and its lists at the default branch's own commit",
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
            197,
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
      "name": "the sweep reads repo from the config at the commit the pin of the checkout holding it names, where RIGGER_CONFIG is unset",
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
      ],
      "base": "no verdict",
      "head": "pass",
      "baseReason": "file verdict; no named tests reached a verdict",
      "status": "no verdict at the base"
    },
    {
      "name": "the sweep reads the config RIGGER_CONFIG names at the commit the pin beside it names, from the repository holding that directory",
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
      "name": "the sweep refuses each pin a row of the table refuses, exiting non-zero before any forge read or removal",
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
            289,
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
            308,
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
temporal dev server: started at 127.0.0.1:60725, process group 1421; ready, the default Namespace describes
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
temporal dev server: stopped at 127.0.0.1:60725; no process left in group 1421, and nothing listens there
temporal dev server: 0 test files read the run's 127.0.0.1:60725: none
exit 0
````
