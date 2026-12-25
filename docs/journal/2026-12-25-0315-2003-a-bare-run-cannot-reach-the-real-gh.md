ABOUTME: Card #2003's journal: a test file started without the suite's wrapper cannot reach the real gh.

# #2003: a bare run cannot reach the real gh

- Branch: `rigger-2003`.
- Route, from `rigger.config.mjs` and the card's one label `type:change`: maker `engineer` on `claude`; judges `reviewer` and `architect`, both on `codex`.
- Merge base: `4753f868473f568097577933a8c7ac74e1d27c00`. Code head for every measurement below, unless it says otherwise: `46c8aa09a353c80a655a92c7e4a9e53031683b4e`. The branch merged `main` after these runs. `2026-12-25-0920-2003-main-merged-and-the-proof-harness-failure.md` holds the bare runs and host runs of the merged code.

## What was built

- `test/refusing-gh/gh` is a committed `gh` that refuses every call, naming its arguments.
- `test/gh-guard.mjs` puts that directory first on `PATH` when a test file loads it. It does nothing under `test/suite.sh`, or where a parent process already put its directory on `PATH`.
- `test/temporary-directory.mjs` loads the guard, and 61 test files each gained one import line.
- `test/gh-guard-reach.mjs` names the test files whose imports do not reach the guard, and `test/gh-guard-reach.test.mjs` holds the head to it.
- The four `columnChanges` calls "The worlds" names gained `repositoryWrites: refusingWrites()` and `board: fake.operations`.
- `test/proof-repository.mjs` and `test/process-fixtures.test.mjs` copy `temporary-directory.mjs` into trees of their own, so each now copies the guard too, by added lines.

## One defect found on the way

The first form of the guard stood down only where the suite's refusing `gh` directory was on `PATH`. `test/suite.sh` starts its reaper without that entry, and the reaper loads `temporary-directory.mjs`. In the proof fixtures, whose trees hold no `test/refusing-gh/`, the reaper ended with `ENOENT`, and `test/mutation-receipt.test.mjs` failed under `npm run test:host`. `npm test` had passed. The guard now stands down wherever `RIGGER_REFUSING_GH_DIR` is set, which the suite does for every process of a run.

## A consequence outside the card

A judgment from reading the source, not a run: in a bare run, the `D16` probe in `test/forge-runners.test.mjs` now finds the guard's `gh` rather than the installed one, so it fails there. Under `test/suite.sh` it is unchanged.

## Round one's two findings

Both judges ruled item 12 unmet at `e5f7f22f`, and the architect also found the recording fake a second copy of `stubGh`.

**The fault in item 12.** `bareWorld` made its directory with `scratch`, whose teardown runs `pgrep`, and `pkill` where it finds a process, in the outer run's environment.

- `bareWorld` now makes its directory with `temporaryDirectory`, so its teardown starts no process.
- The one test that leaves a process waiting ends it by the pid it recorded, without starting another. With a failure forced before that test releases the shell, the run ended and `pgrep -fl "gh issue reopen 7"` listed nothing.
- `stubGh` runs its `gh` once as it makes it. It now takes `warmingEnv` for that run, and `warmed` takes the environment it adds its mark to. A caller that passes neither gets the environment it had.

A probe recorded every process the five host tests' own process started, with `GH_TOKEN` set in the run around them. It asked of each: whether the first `gh` on its `PATH`, the guard's directory left out, is one the test wrote; whether its `GH_CONFIG_DIR` is empty; and whether it holds no token.

| Head | Starts that met all three | Starts that met none |
|---|---|---|
| `e5f7f22f` | 6 | 10, all `/usr/bin/pgrep` |
| `46c8aa09` | 12 | 0 |

**Existing lines under `test/`.** The merge-base lines of `test/stub-gh.mjs` and `test/process-fixtures.mjs` that changed are the warming run's signature, call and comments. The reading relied on, a judgment: `D33` rule 3 reaches them, as helper files that the tests `R-CARD-42` makes the card's own load. No test declaration or assertion in another file changed.

**Searches, at `46c8aa09`.**

The class "an added test's fixture teardown starts a process without its world's environment", by each judge's search:

- `rg -n 'scratch\(t|spawnSync\(' test/bare-run.mjs test/process-fixtures.mjs` finds nothing in `bare-run.mjs`. In `process-fixtures.mjs` it finds lines 50, 66, 89, 129, 237, 386, 403, 431 and 816. Line 237 is `warmed`, which these tests reach through `stubGh` and now hand the world's environment. The others are reached by no test this card adds.
- `rg -n 'bareWorld\(t\)|scratch\(t\)|spawnSync.*pgrep|spawnSync.*pkill' test/bare-run.mjs test/forge-spawn.test.mjs test/process-fixtures.mjs` finds `bare-run.mjs:22`, `forge-spawn.test.mjs:522, 545, 568, 592, 613`, and `process-fixtures.mjs:89, 129, 431`. The last three are not instances: no test this card adds calls `scratch`, `sweep` or `running`.

The class "a fake not shared", by `rg -n "#!/bin/sh|'gh'\)|stubGh" test/bare-run.mjs test/forge-spawn.test.mjs test/gh-guard-reach.test.mjs test/gh-guard-reach.mjs test/gh-guard.mjs test/refusing-gh/gh`:

- `bare-run.mjs:8, 16, 29` and `forge-spawn.test.mjs:30, 570` are uses of `stubGh`. Line 570 was a second instance, the own-`gh` test's hand-written script, and is fixed.
- `forge-spawn.test.mjs:260` names `gh` in an existing assertion and doubles nothing.
- `gh-guard.mjs:26` and `refusing-gh/gh:1` are the guard itself, which the card asks to be a committed file. It is no test's double: it stands outside the suite, where no double records.

## Bare runs of the report test

The test is `test/report.test.mjs`, "report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions", run alone by `--test-name-pattern` under bare `node --test`. A `node` script set the environment: `PATH` of the recording fake, a directory holding only `node`, `/usr/bin` and `/bin`, with no `gh` in the last three; an empty `GH_CONFIG_DIR`; no token. "Load" is the one-minute load average as the run started.

**At the merge base, the call at 900 ms needs a loaded host.** On a quiet host (load about 4 to 5) the fake recorded calls at 300 and 450 ms and none at any of 600 to 1400 ms. Six further runs at 900 ms recorded none. The test takes about 1.5 s unbounded, so where 900 ms lands in it depends on load. With the baseline `npm test` running beside it, both timeouts recorded calls:

```
load 19.75
--test-timeout=450: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 450ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 4 call(s)
  gh api repos/williacj/rigger/issues -X POST -f title=Rigger closed admission -f body=Rigger closed admission: card #4 was h
  (the other three are the same request)

load 19.75
--test-timeout=900: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 900ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 4 call(s)
  gh api repos/williacj/rigger/issues -X POST -f title=Rigger closed admission -f body=Rigger closed admission: card #5 was h
  (the other three are the same request)
```

At the head, run by a `node` script with the same environment. The load was from other work on the host:

```
load 28.68
--test-timeout=450: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 450ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 0 call(s)

load 28.68
--test-timeout=900: exit 1 signal null
not ok 1 - report over a concurrency 3 fake-board run L3 recorded prints its throughput and utilization, by the definitions
  error: 'test timed out after 900ms'
# tests 1
# pass 0
# fail 0
# cancelled 1
recording fake: 0 call(s)
```

The zero count does not by itself show that the worlds stopped asking: the guard's `gh` also stands before the fake. The source shows the worlds' write sides.

## Host runs

`npm run test:host -- test/forge-spawn.test.mjs`, the one host file this card adds tests to, exit 0:

```
macos-27.2.1-arm64-node26
ℹ tests 22
ℹ suites 0
ℹ pass 22
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 8798.455792
```

The other host files this change reaches, at `a8b2b787`, after which only `test/forge-spawn.test.mjs` changed under `test/`: `maker-dispatch`, `process-fixtures`, `mutation-receipt`, `proof-diff`, `suite-reaper`, `stand-in-agent`, `forge-runners`, `run` and `package`, run with `forge-spawn`, 392 tests, 392 passed, 0 failed.

At the head, `npm test`: 8572 tests, 8570 passed, 0 failed, 2 todo.

## Baselines

At the merge base: `npm test` exit 0, 8566 tests, 8564 passed, 0 failed, 2 todo. `npm run test:host -- test/forge-spawn.test.mjs`, 17 passed.

## Tests added

All are harness diagnostics with no `// proves` line: they show how the test harness behaves, and the card records that no registered product requirement speaks of it. Each host test declares its `D29` rule 11 reason and that it rests on no product decision.

Red first: with an empty `test/gh-guard.mjs`, the three refusal tests in `forge-spawn` failed on an empty refusal. The two `gh-guard-reach` fixture tests failed against a function answering `[]`. The "every file" test then named the unguarded files. The own-`gh` and under-suite tests passed against the empty guard, so `k2` and `k3` are what show they discriminate.

| Test, by its subject | Defect it catches | Killed by | Survived |
|---|---|---|---|
| Runners' `gh` refused, arguments named | A bare run reaches the `gh` on `PATH`, or the refusal is silent | k1 | s1, s2 |
| A started process inherits the refusal | The guard stops `gh` only in its own process | k1 | s1, s2 |
| A test's own `gh` wins | The guard intercepts `gh` by name | k2 | s1, s2 |
| Under the suite, the call is listed | The guard's `gh` shadows the suite's recording one | k3 | s3 |
| Late and outliving starts refused | The refusal ends with the file's tests | k1, k7 | s1, s2 |
| Reach through another file | The check counts direct imports alone | k4 | reads no such fact |
| Re-export and literal `import()` | The check counts static imports alone | k5 | reads no such fact |
| Every `test/*.test.mjs` reaches the guard | A file, or the shared helper, drops the guard | k6 | s4 |

The two fixture tests of the check read only the list of names it answers over trees they write, which their assertions fix whole, so no replacement changes a fact they read and none fixes.

The bare runs' recording fake, and the `gh` the own-`gh` test puts first, are each `stubGh` from `test/stub-gh.mjs`.

## Receipts

Each is from `npm run mutation:receipt`. What each mutation did is in its diff lines.

### k1-no-prepend: killed

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 1, restored 0; mutant tests run 4; restored file status ``.

    diff --git a/test/gh-guard.mjs b/test/gh-guard.mjs
    -  process.env.PATH = [refusing, ...held].join(delimiter);
    +  process.env.PATH = held.join(delimiter);

- failed: in a bare run of a file that loads the guard, the forge runners' gh is refused, naming its arguments, and no gh on the run's PATH is called
  - The input did not match the regular expression /refused.*gh api repos\/acme\/widgets\/issues\/7 -X GET/. Input: '' 
- failed: in a bare run, a process a test starts with the environment it inherited is refused its gh too
  - The input did not match the regular expression /refused.*gh issue close 7/. Input: '' 
- failed: in a bare run, gh started after the file's tests have ended, and by a process that outlives the run, is refused each time
  - The input did not match the regular expression /refused.*gh issue edit 7/. Input: '' 

### k2-intercept-by-name: killed

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 1, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/gh-guard.mjs b/test/gh-guard.mjs
    -  process.env.PATH = [refusing, ...held].join(delimiter);
    +  process.env.PATH = [refusing, ...held].join(delimiter); const cp = (await import('node:child_process')).default; const real = cp.spawnSync; cp.spawnSync = (command, ...rest) => real(command === 'gh' ? join(refusing, 'gh') : command, ...rest); (await import('node:module')).syncBuiltinESMExports();

- failed: in a bare run, a test that puts its own gh first on PATH after the guard has loaded reaches that gh
  - Expected values to be strictly deep-equal: + actual - expected { + status: 1, + stderr: 'gh: refused, a test file started without test/suite.sh reaches no real forge: gh pr list\n', + stdout: '' - status: 0, - stderr: '', - stdout: 'own gh\n' }

### k3-shadow-suite: killed

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 1, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/gh-guard.mjs b/test/gh-guard.mjs
    -if (!underSuite && !held.includes(process.env.RIGGER_GUARD_GH_DIR)) {
    +if (true) {

- failed: under test/suite.sh, a file that loads the guard and calls gh with no stand-in fails the run, with the call in the suite's list
  - ✔ calls gh (39.364375ms) ℹ tests 1 ℹ suites 0 ℹ pass 1 ℹ fail 0 ℹ cancelled 0 ℹ skipped 0 ℹ todo 0 ℹ duration_ms 80.174958 0 !== 1 

### k4-direct-only: killed

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 1, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/gh-guard-reach.mjs b/test/gh-guard-reach.mjs
    -      for (const next of imports.get(file)) seen.add(next);
    +      if (file === start) for (const next of imports.get(file)) seen.add(next);

- failed: a test file whose imports do not reach the guard is named, and passes once it reaches it only through another file
  - Expected values to be strictly deep-equal: + actual - expected + [ + 'test/alone.test.mjs' + ] - [] 

### k5-static-import-only: killed

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 1, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/gh-guard-reach.mjs b/test/gh-guard-reach.mjs
    -  const imports = ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type);
    +  const imports = ['ImportDeclaration'].includes(node.type);

- failed: a re-export and a literal import() reach the guard, and a comment, a string and a computed import() do not
  - Expected values to be strictly deep-equal: + actual - expected [ + 'test/loaded.test.mjs', 'test/named.test.mjs', + 'test/reexported.test.mjs' ] 

### k6-helper-drops-guard: killed

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 1, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/temporary-directory.mjs b/test/temporary-directory.mjs
    -import './gh-guard.mjs';
    +

- failed: every test/*.test.mjs file's imports reach the guard
  - no import in these files reaches test/gh-guard.mjs, so each can reach the real gh when run alone: test/aboutme-header-check.test.mjs test/absorption-check.test.mjs test/acceptance-first.test.mjs test/acceptance-history.t

### k7-guard-leaves-with-the-tests: killed

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 1, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/gh-guard.mjs b/test/gh-guard.mjs
    -  process.env.PATH = [refusing, ...held].join(delimiter);
    +  process.env.PATH = [refusing, ...held].join(delimiter); (await import('node:test')).after(() => { process.env.PATH = held.join(delimiter); });

- failed: in a bare run, gh started after the file's tests have ended, and by a process that outlives the run, is refused each time
  - The input did not match the regular expression /refused.*gh issue edit 7/. Input: '' 

### s1-path-tail: survived

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 0, restored 0; mutant tests run 4; restored file status ``.

    diff --git a/test/gh-guard.mjs b/test/gh-guard.mjs
    -  process.env.PATH = [refusing, ...held].join(delimiter);
    +  process.env.PATH = [refusing, ...held, refusing].join(delimiter);

### s2-refusal-wording: survived

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 0, restored 0; mutant tests run 4; restored file status ``.

    diff --git a/test/refusing-gh/gh b/test/refusing-gh/gh
    -printf '%s\n' "gh: refused, a test file started without test/suite.sh reaches no real forge: gh $*" >&2
    +printf '%s\n' "gh: refused, a test file started without test/suite.sh contacts no real forge: gh $*" >&2

### s3-suite-wording: survived

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 0, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/suite.sh b/test/suite.sh
    -  printf '%s\n' "npm test: these tests called gh with no stand-in of their own, and the suite refused each (#276):" >&2
    +  printf '%s\n' "npm test: these tests called gh with no stand-in of their own, and the suite refused each of these (#276):" >&2

### s4-dynamic-guard: survived

head `46c8aa09a353c80a655a92c7e4a9e53031683b4e`; anchor found 1 of 1; exits unmutated 0, mutant 0, restored 0; mutant tests run 1; restored file status ``.

    diff --git a/test/temporary-directory.mjs b/test/temporary-directory.mjs
    -import './gh-guard.mjs';
    +await import('./gh-guard.mjs');
