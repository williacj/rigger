ABOUTME: Records how card #1928 made `rigger setup-gate` and doctor's Temporal checks read a pinned config, with the evidence for each acceptance item.

# setup-gate and the Temporal checks read a pinned config with an emitter

`consumerConfig` asks Git for a pinned commit through L0, and L0 starts nothing without an emitter to
record with. `setupGate` and `temporalChecks` handed it none. Each now passes an `L0` emitter: the verb
one on the sink it already holds, with no new option, and the checks the one `doctor` hands every check.

The acceptance read is `a4e1284cef2404bf08a4b15cafc2851cbfded2c32e2a33bce9509d326c331511`, 9 items.
The fix is `dfcbe038`. The code commit of the runs outside "Round 1" and "The deterministic tier" is `b96a94462fa2980782abdd363512c97a45a5f4a5`,
the merge of `main` at `67b5f87d`, which is the merge base.

## The merge of main

Pull request #1929 merged first, and gave `setupGate` its sides (`reads`, `writes` and others) in place of a
`send` option. The verb's file merged with no conflict. The end of `test/setup-gate.test.mjs` conflicted, because both cards added
tests there, and both sets stay. #1929 added and moved no call of `consumerConfig`: `git grep` finds one in the verb,
which passes the emitter, and k03 below shows the guard reads it. This card's diff of the verb is that one line, so
`setupGate` takes the options #1797 gave it and no other. Item 2's test now hands its fake forge in through
`reads` and `writes`. The runs made before the merge passed and failed on the same tests, and are replaced by those below.

## Each acceptance item

| Item | Evidence |
|---|---|
| 1, the verb acts on the pinned repository | the `test/setup-gate.test.mjs` test opening "a checkout whose pin names a commit"; k01, k07 |
| 2, the verb records a process Git left | the `test/config-pin-readers.test.mjs` test opening "rigger setup-gate records"; k02, k06 |
| 3, an absent commit | the `test/setup-gate.test.mjs` test opening "a pin naming a commit"; k01, k08 |
| 4, `temporalChecks` reads the pin itself | the `test/doctor-temporal.test.mjs` test opening "the Temporal checks read"; k09, k15 |
| 5, `temporalChecks` records a process Git left | the `test/config-pin-readers.test.mjs` test opening "doctor's Temporal checks record"; k10, k11 |
| 6, the guard | the two last tests of `test/config-pin.test.mjs`; "Round 1", below |
| 7, no existing test line changed | "The diff against the merge base", below |
| 8, the matrix | "The diff against the merge base", below |
| 9, only paths in "Lands in" | "The diff against the merge base", below |

## The defect each new test catches

- Item 1's: the verb reads the pinned config and then acts on another repository (k07).
- Item 2's: the verb hands Git's read an emitter that is not its stream's (k06).
- Item 3's: the verb hides the reason the pin was refused (k08).
- Item 4's: `temporalChecks` reads the pin and still answers null (k15). Item 5's test
  passes there, because it reads the stream alone (k16).
- Item 5's: `temporalChecks` drops the emitter it was handed for one that records nothing (k11).
- The guard over `src/` and `scripts/`: a later caller forgets (k13, w3, w8). No other test reads every module.
- The guard on held text: the check itself stops refusing a literal without `emitter` (k14), or an
  allowance covers a call the card does not allow (w9, w10). It reads
  only text the test holds, so no fact outside it can change, and it has no survived receipt.

The two guard tests are harness diagnostics and declare no requirement, as the card admits.

## The stand-in Git

It hands every call to the real Git, and leaves a process only where it is asked, in the checkout under
test, for the pinned commit or its config's blob. So the in-process fake `gh`, which runs Git from the
same `PATH`, leaves none. Each process's pid is written to a file as it starts, and each is ended before
the helper answers, whether or not L0 ended it. k06 and k11 are runs where L0 recorded nothing.

## Two host tests that fail on `main`

The host tier at `b96a9446` had 2 failures and 120 skips in 3316 tests. Neither failure is this
card's: both fail the same way at the merge base. "The host tier" quotes them.

- `test/call-events.test.mjs`, "the gate keeps its fixture ruling on stdout and flushes held forge call ends to stderr".
- `test/suite-tiers.test.mjs`, "suite --list host names the Part 2 files as repository-relative paths":
  `test/suite.sh` lists `test/config-pin-readers.test.mjs`, and the test's own list does not.

Both also failed at `62840c76`, `main`'s merge of pull request #1841, and passed at `8dde7ee9`, `main` just before it,
so that merge brought them. Those runs were made before this card merged `main`.

## The deterministic tier

`npm test`, the whole tier, exited 0 at `f105b8e7`. These are its new tests and its summary.

````text
✔ every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one (324.412125ms)
✔ the check on calls of consumerConfig refuses one with no second argument or a literal not naming emitter, admits one naming it or passing a variable, and allows each of the three calls as written, once, and no other call in its place or beside it (1.297792ms)
✔ the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked (181.253084ms)
✔ a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it (326.86375ms)
✔ a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives (239.982166ms)
ℹ tests 8074
ℹ suites 0
ℹ pass 8072
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 238503.554917
````

## The host tier

`npm run test:host` at `b96a9446`, on macOS with Node 26. These are its new tests, its summary and its failures.

````text
✔ rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config (323.148708ms)
✔ doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config (250.727583ms)
ℹ tests 3316
ℹ suites 0
ℹ pass 3194
ℹ fail 2
ℹ cancelled 0
ℹ skipped 120
ℹ todo 0
ℹ duration_ms 2988895.878542

✖ failing tests:

test at test/call-events.test.mjs:112:1
✖ the gate keeps its fixture ruling on stdout and flushes held forge call ends to stderr (584.023708ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

  'failed' !== 'ok'

      at TestContext.<anonymous> (file://<worktree>/test/call-events.test.mjs:141:12)
      at Test.runInAsyncScope (node:internal/test_runner/test:896:14)
      at Test.run (node:internal/test_runner/test:1446:25)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.processPendingSubtests (node:internal/test_runner/test:1018:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'failed',
    expected: 'ok',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at test/suite-tiers.test.mjs:211:3
✖ suite --list host names the Part 2 files as repository-relative paths (8.745417ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  ... Skipped lines

    [
      'test/activities-host.test.mjs',
      'test/build-test-matrix-host.test.mjs',
      'test/call-events.test.mjs',
      'test/check-host-declarations-host.test.mjs',
  ...
      'test/command-gate-hook.test.mjs',
  +   'test/config-pin-readers.test.mjs',
      'test/coordinator-launchers.test.mjs',
      'test/coordinator-suite-slot.test.mjs',
      'test/coordinator-sweep.test.mjs',
      'test/demo.test.mjs',
      'test/directory-census.test.mjs',

      at TestContext.<anonymous> (file://<worktree>/test/suite-tiers.test.mjs:214:12)
      at Test.runInAsyncScope (node:internal/test_runner/test:896:14)
      at Test.run (node:internal/test_runner/test:1446:25)
      at async Test.processPendingSubtests (node:internal/test_runner/test:1018:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    (the two whole lists, which the difference above compares)
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
temporal dev server: stopped at 127.0.0.1:<port>; no process left in group <pid>, and nothing listens there
temporal dev server: 6 test files read the run's 127.0.0.1:<port>: activities-host.test.mjs, dispatch-activities-host.test.mjs, doctor-temporal-host.test.mjs, merge-activity-host.test.mjs, temporal-connection-host.test.mjs, temporal-dev-server-host.test.mjs
host exit 1
````

The two failing tests alone, at the merge base and then at the code commit:

````text
== 67b5f87d
✖ the gate keeps its fixture ruling on stdout and flushes held forge call ends to stderr (593.14075ms)
ℹ pass 0
ℹ fail 1
✖ the gate keeps its fixture ruling on stdout and flushes held forge call ends to stderr (593.14075ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  'failed' !== 'ok'
✖ suite --list host names the Part 2 files as repository-relative paths (9.962084ms)
ℹ pass 0
ℹ fail 1
✖ suite --list host names the Part 2 files as repository-relative paths (9.962084ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  +   'test/config-pin-readers.test.mjs',
== b96a9446
✖ the gate keeps its fixture ruling on stdout and flushes held forge call ends to stderr (589.271458ms)
ℹ pass 0
ℹ fail 1
✖ the gate keeps its fixture ruling on stdout and flushes held forge call ends to stderr (589.271458ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  'failed' !== 'ok'
✖ suite --list host names the Part 2 files as repository-relative paths (6.996042ms)
ℹ pass 0
ℹ fail 1
✖ suite --list host names the Part 2 files as repository-relative paths (6.996042ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  +   'test/config-pin-readers.test.mjs',
````

## The diff against the merge base

The files below, and this entry, are the whole change. The test files show no deleted line.

````text
$ git diff --numstat 67b5f87d f105b8e7
5	5	docs/derived/test-matrix.md
2	2	src/cli/doctor.mjs
1	1	src/cli/setup-gate.mjs
74	0	test/config-pin-readers.test.mjs
93	0	test/config-pin.test.mjs
23	0	test/doctor-temporal.test.mjs
45	0	test/setup-gate.test.mjs

$ git diff 67b5f87d f105b8e7 -- test/ | grep '^-' | grep -v '^---'
(no line)

$ npm run matrix:check
> @williacj/rigger@0.2.0 matrix:check
> node scripts/build-test-matrix.mjs
164 of 563 requirements have no test.
exit 0
````

## Mutation receipts and proof diffs

Each ran at `b96a9446`. The test files they read are unchanged since. The guard's own are under "Round 1". Each block gives the fields of the report the tool printed: its status, anchor count,
diff, test outcomes, failures and restoration. The raw reporter streams and the read-back copy of the whole source are left out,
and process ids and paths are redacted. A receipt named `k` breaks the behaviour. One named `s` keeps it and changes a fact the test reads.

### k01-verb-no-emitter-gate: killed

Effect: the verb reads the config with no emitter, as before this card.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..7e0ed9a9 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -149,7 +149,7 @@ async function judgedAndWritten(named, sink, given, sides) {
     owner = [steps(id)];
   };
   if (given) taken(given[0], ownerSteps);
-  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
+  const { config, problem } = await consumerConfig(named);
   const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
   const kept = { ruleset: [], policy: [] };
   try {
unmutated: exit 0, 2 test(s)
  pass: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
  pass: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
mutant: exit 1, 2 test(s)
  fail: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
  fail: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
restored: exit 0, 2 test(s)
  pass: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
  pass: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
assertion failure in: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
rigger setup-gate: wrote no setting
  `rigger.pin.json` names the commit 035ec86461a1046806f928d7df0e7838a26e518c, which cannot be read here: `git -C <tmp>/rigger-proof-iPeqPM/run-uRxbrz/rigger-suite.Nc2EHF/rigger-setup-gate-6d9rRD/main --no-replace-objects --no-lazy-fetch cat-file -t 035ec86461a1046806f928d7df0e7838a26e518c` could not be run here: the process adapter was given no L0 emitter, so it did not start git
  left to you: creating the gate App, and installing it on the repository; it cannot tell whether the App 424242 is installed there

1 !== 0
assertion failure in: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
rigger setup-gate: wrote no setting
  `rigger.pin.json` names the commit eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee, which cannot be read here: `git -C <tmp>/rigger-proof-iPeqPM/run-uRxbrz/rigger-suite.Nc2EHF/rigger-setup-gate-GJIh08/main --no-replace-objects --no-lazy-fetch cat-file -t eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee` could not be run here: the process adapter was given no L0 emitter, so it did not start git
  left to you: creating the gate App, and installing it on the repository; it cannot tell whether the App 424242 is installed there
````

### k02-verb-no-emitter-host: killed

Effect: the same, against the host test.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..7e0ed9a9 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -149,7 +149,7 @@ async function judgedAndWritten(named, sink, given, sides) {
     owner = [steps(id)];
   };
   if (given) taken(given[0], ownerSteps);
-  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
+  const { config, problem } = await consumerConfig(named);
   const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
   const kept = { ruleset: [], policy: [] };
   try {
unmutated: exit 0, 1 test(s)
  pass: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
mutant: exit 1, 1 test(s)
  fail: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
restored: exit 0, 1 test(s)
  pass: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
assertion failure in: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
git was never asked for the pinned commit, so it left no process
````

### k06-verb-idle-emitter-host: killed

Effect: the verb passes an emitter that records nothing.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..519d81ae 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -149,7 +149,7 @@ async function judgedAndWritten(named, sink, given, sides) {
     owner = [steps(id)];
   };
   if (given) taken(given[0], ownerSteps);
-  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
+  const { config, problem } = await consumerConfig(named, { emitter: { emit() {} } });
   const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
   const kept = { ruleset: [], policy: [] };
   try {
unmutated: exit 0, 1 test(s)
  pass: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
mutant: exit 1, 1 test(s)
  fail: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
restored: exit 0, 1 test(s)
  pass: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
assertion failure in: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
the stream names only
+ actual - expected

+ [
+   <pid>,
+   <pid>,
+   <pid>
+ ]
- []
````

### k07-verb-other-repository: killed

Effect: the verb reads the pinned config and then acts on another repository.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..49813fed 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -159,7 +159,7 @@ async function judgedAndWritten(named, sink, given, sides) {
   }
   if (invalid) return said('wrote no setting', [printable(invalid), ...refusals, ...owner], 1);

-  const board = { repo: config.repo, ...config.board };
+  const board = { repo: 'live/elsewhere', ...config.board };
   const emitter = sink.emitter({ layer: 'L0' });
   const reads = sides.reads(board, { emitter });
   let carried = false;
unmutated: exit 0, 1 test(s)
  pass: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
mutant: exit 1, 1 test(s)
  fail: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
restored: exit 0, 1 test(s)
  pass: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
assertion failure in: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
rigger setup-gate: wrote no setting
  the forge refused a read: readDefaultBranch on board 3 failed: reading the default branch in live/elsewhere, gh: Could not resolve to a Repository with the name 'live/elsewhere'.
  the forge refused a read: readVisibility on board 3 failed: reading the visibility in live/elsewhere, gh: Could not resolve to a Repository with the name 'live/elsewhere'.
  the forge refused a read: readRulesetList on board 3 failed: reading the rulesets in live/elsewhere, gh: Not Found (HTTP 404)
  it left the environment gate not holding: it is absent
  it left the variable GATE_APP_ID in gate not holding: gate is absent
  it left the secret GATE_APP_PRIVATE_KEY in gate not holding: gate is absent
  left to you: creating the gate App, and installing it on the repository; it cannot tell whether the App 424242 is installed there

1 !== 0
````

### k08-verb-hides-reason: killed

Effect: the verb prints a reason of its own in place of the pin's.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..d6eb467d 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -157,7 +157,7 @@ async function judgedAndWritten(named, sink, given, sides) {
   } catch (cause) {
     if (cause.code !== 'ENOENT') refusals.push(`what earlier runs kept could not be read: ${printable(cause.message)}`);
   }
-  if (invalid) return said('wrote no setting', [printable(invalid), ...refusals, ...owner], 1);
+  if (invalid) return said('wrote no setting', ['the config is refused', ...refusals, ...owner], 1);

   const board = { repo: config.repo, ...config.board };
   const emitter = sink.emitter({ layer: 'L0' });
unmutated: exit 0, 1 test(s)
  pass: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
mutant: exit 1, 1 test(s)
  fail: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
restored: exit 0, 1 test(s)
  pass: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
assertion failure in: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
rigger setup-gate: wrote no setting
  the config is refused
  left to you: creating the gate App, and installing it on the repository; it cannot tell whether the App 424242 is installed there
````

### k09-temporal-no-emitter: killed

Effect: `temporalChecks` reads the config with no emitter, as before this card.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..b22dd418 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -424,7 +424,7 @@ const UNLISTED = ['PERMISSION_DENIED', 'UNIMPLEMENTED'];
  * script from a tree with no dependency installed, where the adapter's Temporal SDK is absent.
  */
 export async function temporalChecks({ target = process.cwd(), ask, emitter, temporalAdapter, connectTemporal } = {}) {
-  const { config, problem } = await consumerConfig(target, { ask, emitter });
+  const { config, problem } = await consumerConfig(target);
   if (problem || config?.temporal === undefined || validate(config).length > 0) return null;
   const { temporal } = config;
   const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
unmutated: exit 0, 1 test(s)
  pass: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
mutant: exit 1, 1 test(s)
  fail: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
restored: exit 0, 1 test(s)
  pass: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
assertion failure in: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
null

undefined !== 1
````

### k10-temporal-no-emitter-host: killed

Effect: the same, against the host test.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..b22dd418 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -424,7 +424,7 @@ const UNLISTED = ['PERMISSION_DENIED', 'UNIMPLEMENTED'];
  * script from a tree with no dependency installed, where the adapter's Temporal SDK is absent.
  */
 export async function temporalChecks({ target = process.cwd(), ask, emitter, temporalAdapter, connectTemporal } = {}) {
-  const { config, problem } = await consumerConfig(target, { ask, emitter });
+  const { config, problem } = await consumerConfig(target);
   if (problem || config?.temporal === undefined || validate(config).length > 0) return null;
   const { temporal } = config;
   const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
unmutated: exit 0, 1 test(s)
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
mutant: exit 1, 1 test(s)
  fail: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
restored: exit 0, 1 test(s)
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
assertion failure in: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
git was never asked for the pinned commit, so it left no process
````

### k11-temporal-idle-emitter-host: killed

Effect: `temporalChecks` passes an emitter that records nothing.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..6c3e52b7 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -424,7 +424,7 @@ const UNLISTED = ['PERMISSION_DENIED', 'UNIMPLEMENTED'];
  * script from a tree with no dependency installed, where the adapter's Temporal SDK is absent.
  */
 export async function temporalChecks({ target = process.cwd(), ask, emitter, temporalAdapter, connectTemporal } = {}) {
-  const { config, problem } = await consumerConfig(target, { ask, emitter });
+  const { config, problem } = await consumerConfig(target, { ask, emitter: { emit() {} } });
   if (problem || config?.temporal === undefined || validate(config).length > 0) return null;
   const { temporal } = config;
   const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
unmutated: exit 0, 1 test(s)
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
mutant: exit 1, 1 test(s)
  fail: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
restored: exit 0, 1 test(s)
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
not an assertion failure in: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
ENOENT: no such file or directory, open '<tmp>/rigger-proof-r4rSlg/run-hcEviL/rigger-suite.lXOiWa/rigger-pin-temporal-hqsdWh/state/events.jsonl'
````

### k15-temporal-answers-null: killed

Effect: `temporalChecks` reads the pinned config and answers null where it has no adapter.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..cb06ee29 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -429,7 +429,7 @@ export async function temporalChecks({ target = process.cwd(), ask, emitter, tem
   const { temporal } = config;
   const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
   const service = (ok, detail) => line('Temporal Service', ok, detail);
-  if (temporalAdapter === undefined) return [service(null, 'the Service was not checked, because no Temporal adapter was handed to doctor')];
+  if (temporalAdapter === undefined) return null;
   const {
     readCredentials, workerConnection, namespaceDescription, customSearchAttributes, statusOf, UNANSWERED_STATUSES,
   } = temporalAdapter;
unmutated: exit 0, 1 test(s)
  pass: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
mutant: exit 1, 1 test(s)
  fail: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
restored: exit 0, 1 test(s)
  pass: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
assertion failure in: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
null

undefined !== 1
````

### k16-temporal-answers-null-host: survived

Effect: the same, against item 5's test, which it does not concern.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..cb06ee29 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -429,7 +429,7 @@ export async function temporalChecks({ target = process.cwd(), ask, emitter, tem
   const { temporal } = config;
   const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
   const service = (ok, detail) => line('Temporal Service', ok, detail);
-  if (temporalAdapter === undefined) return [service(null, 'the Service was not checked, because no Temporal adapter was handed to doctor')];
+  if (temporalAdapter === undefined) return null;
   const {
     readCredentials, workerConnection, namespaceDescription, customSearchAttributes, statusOf, UNANSWERED_STATUSES,
   } = temporalAdapter;
unmutated: exit 0, 1 test(s)
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
mutant: exit 0, 1 test(s)
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
restored: exit 0, 1 test(s)
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
````

### s01-verb-output-wording: survived

Effect: fact changed: the wording of the verb's list of writes.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..a17e7515 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -350,7 +350,7 @@ async function judgedAndWritten(named, sink, given, sides) {
   const holds = notes.length + lost.length === 0;
   // Until a run can wait for the installation (`R-GATE-108`), a run that would wait exits non-zero.
   const code = holds && !(made && seen.owner === 'user') ? 0 : 1;
-  return said(`${holds ? 'made' : 'wrote'} the gate's settings ${holds ? 'hold ' : ''}on ${config.repo}`, [...sent.map(({ what }) => `wrote ${what}`), ...notes, ...lost, ...owner], code);
+  return said(`${holds ? 'made' : 'wrote'} the gate's settings ${holds ? 'hold ' : ''}on ${config.repo}`, [...sent.map(({ what }) => `set ${what}`), ...notes, ...lost, ...owner], code);
 }

 /** The page where an App's owner deletes it, as the App side composes it. */
unmutated: exit 0, 1 test(s)
  pass: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
mutant: exit 0, 1 test(s)
  pass: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
restored: exit 0, 1 test(s)
  pass: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it
````

### s02-refusal-heading: survived

Effect: fact changed: the refusal's heading.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..8b435449 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -157,7 +157,7 @@ async function judgedAndWritten(named, sink, given, sides) {
   } catch (cause) {
     if (cause.code !== 'ENOENT') refusals.push(`what earlier runs kept could not be read: ${printable(cause.message)}`);
   }
-  if (invalid) return said('wrote no setting', [printable(invalid), ...refusals, ...owner], 1);
+  if (invalid) return said('left every setting alone', [printable(invalid), ...refusals, ...owner], 1);

   const board = { repo: config.repo, ...config.board };
   const emitter = sink.emitter({ layer: 'L0' });
unmutated: exit 0, 1 test(s)
  pass: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
mutant: exit 0, 1 test(s)
  pass: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
restored: exit 0, 1 test(s)
  pass: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives
````

### s03-temporal-reason: survived

Effect: fact changed: the reason in the line, whose claim that the Service was not checked stays.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..6e04d514 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -429,7 +429,7 @@ export async function temporalChecks({ target = process.cwd(), ask, emitter, tem
   const { temporal } = config;
   const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
   const service = (ok, detail) => line('Temporal Service', ok, detail);
-  if (temporalAdapter === undefined) return [service(null, 'the Service was not checked, because no Temporal adapter was handed to doctor')];
+  if (temporalAdapter === undefined) return [service(null, 'the Service was not checked, as doctor was handed no Temporal adapter')];
   const {
     readCredentials, workerConnection, namespaceDescription, customSearchAttributes, statusOf, UNANSWERED_STATUSES,
   } = temporalAdapter;
unmutated: exit 0, 1 test(s)
  pass: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
mutant: exit 0, 1 test(s)
  pass: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
restored: exit 0, 1 test(s)
  pass: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked
````

### s04-git-flag-order-host: survived

Effect: fact changed: the order of git's two global flags, in the command line the stand-in reads.

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; anchor expected 1, found 1; file after the run equal to the original
diff --git a/src/config/pin.mjs b/src/config/pin.mjs
index b7af795a..339ca3a1 100644
--- a/src/config/pin.mjs
+++ b/src/config/pin.mjs
@@ -44,7 +44,7 @@ export function parsePin(text) {
  * another repository's objects (`D38` rule 2).
  */
 export async function pinnedText(commit, path, git) {
-  const reading = (...args) => git(['--no-replace-objects', '--no-lazy-fetch', ...args]);
+  const reading = (...args) => git(['--no-lazy-fetch', '--no-replace-objects', ...args]);
   const named = `\`${PIN}\` names the commit ${commit}`;
   const kind = await reading('cat-file', '-t', commit);
   if (kind.why !== undefined) return { problem: `${named}, which cannot be read here: ${kind.why}` };
unmutated: exit 0, 2 test(s)
  pass: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
mutant: exit 0, 2 test(s)
  pass: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
restored: exit 0, 2 test(s)
  pass: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config
  pass: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config
````

### proof:diff test/config-pin-readers.test.mjs

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; base 67b5f87d768a35b1ad5a72c5900421f6cdae1ecd; base run fail, head run pass; 21 tests, 19 of them passing at the base
proves: rigger setup-gate records in the checkout's event stream each process git leaves as it reads the pinned config (base fail, head pass)
proves: doctor's Temporal checks record on the emitter they are handed each process git leaves as they read the pinned config (base fail, head pass)
````

### proof:diff test/doctor-temporal.test.mjs

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; base 67b5f87d768a35b1ad5a72c5900421f6cdae1ecd; base run fail, head run pass; 11 tests, 10 of them passing at the base
proves: the Temporal checks read a pinned config themselves: handed an L0 emitter and no adapter, on a commit nothing read before, they say the Service was not checked (base fail, head pass)
````

### proof:diff test/setup-gate.test.mjs

````text
exit 0; head b96a94462fa2980782abdd363512c97a45a5f4a5; base 67b5f87d768a35b1ad5a72c5900421f6cdae1ecd; base run fail, head run pass; 361 tests, 359 of them passing at the base
proves: a checkout whose pin names a commit whose config names another repository than the live one: the run writes the gate's settings on the repository the pinned config names, and every request names it (base fail, head pass)
proves: a pin naming a commit the checkout does not hold: the run sends the forge nothing, exits non-zero, and gives the reason the config's reader gives (base fail, head pass)
````

## Round 1

Both judges ruled item 6 unmet at `48d9609e` and the other eight met. An allowance matched a call by its
module and function alone, so any one call that forgot the emitter in such a function used it. Commit
`f105b8e7` makes it match the call's own text too, white space aside. It changes `test/config-pin.test.mjs` and nothing else.
The host tier was not run again, because that file is in the deterministic tier and no module changed.

The fault class is an exception given to a call by where it stands alone. The search over the whole head:

````text
$ git grep -nE "allowances|within === within" -- test
test/config-pin.test.mjs:427:  const allowances = [...ALLOWED];
test/config-pin.test.mjs:429:    const at = allowances.findIndex((each) => each.file === file && each.within === within && unspaced(each.text) === unspaced(text));
test/config-pin.test.mjs:430:    if (at >= 0) allowances.splice(at, 1);
````

Every hit is the one function `refusedReads`, now fixed, which serves all three allowances.

The test on held text runs this matrix for each allowed call: `consumerConfig(directory)` in `pinnedConfig` and in
`defaultConfig`, and `consumerConfig(target, { ask: askParent, judge: false })` in `judged`. The forbidden forms are no
second argument, `{}` and `{ ask }`, each over an argument of its own and over the one the allowed call reads. All cells pass.

| Cell | Expected | Cells: `pinnedConfig` | `defaultConfig` | `judged` |
|---|---|---|---|---|
| the call as written | admitted | 1 | 1 | 1 |
| each other form in its place | refused | 5 | 5 | 6 |
| each other form after it | that form refused | 5 | 5 | 6 |
| each other form before it | that form refused | 5 | 5 | 6 |
| each form beside it, its options in a variable | that form refused | it has none | it has none | 6 |
| the call twice | the second refused | 1 | 1 | 1 |
| the call in another function | refused | 1 | 1 | 1 |
| the call in another module | refused | 1 | 1 | 1 |

With the old match this test failed first on "pinnedConfig: consumerConfig(a) in its place". The same change is w9.

The surviving changes the judges ran are w1 to w4. The receipts and the proof diff below ran at `f105b8e7`. Those named `k` and `s05`
are the guard's earlier ones, run again because its test file changed. The test on held text passes at the base, because it reads only its own text.

### w1: killed

Effect: the worker's read passes no second argument.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/config/live.mjs b/src/config/live.mjs
index 661405a9..15a7cef4 100644
--- a/src/config/live.mjs
+++ b/src/config/live.mjs
@@ -41,7 +41,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {
  * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.
  */
 async function judged(target, started) {
-  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });
+  const { config, problem } = await consumerConfig(target);
   if (problem !== undefined) return { refusals: [problem] };
   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };
   const inEffect = { ...started, temporal: { ...started.temporal } };
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/config/live.mjs: consumerConfig(target)'
+ ]
- []
````

### w2: killed

Effect: the worker's read passes an empty literal.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/config/live.mjs b/src/config/live.mjs
index 661405a9..1f450f7c 100644
--- a/src/config/live.mjs
+++ b/src/config/live.mjs
@@ -41,7 +41,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {
  * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.
  */
 async function judged(target, started) {
-  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });
+  const { config, problem } = await consumerConfig(target, {});
   if (problem !== undefined) return { refusals: [problem] };
   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };
   const inEffect = { ...started, temporal: { ...started.temporal } };
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/config/live.mjs: consumerConfig(target, {})'
+ ]
- []
````

### w3: killed

Effect: the worker's options move to a variable, and another call passes an empty literal.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/config/live.mjs b/src/config/live.mjs
index 661405a9..84d31fe6 100644
--- a/src/config/live.mjs
+++ b/src/config/live.mjs
@@ -41,7 +41,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {
  * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.
  */
 async function judged(target, started) {
-  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });
+  const options = { ask: askParent, judge: false }; const { config, problem } = await consumerConfig(target, options); const later = (a) => consumerConfig(a, {});
   if (problem !== undefined) return { refusals: [problem] };
   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };
   const inEffect = { ...started, temporal: { ...started.temporal } };
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/config/live.mjs: consumerConfig(a, {})'
+ ]
- []
````

### w4: killed

Effect: the worker's options move to a variable, and a second read of its target passes an empty literal.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/config/live.mjs b/src/config/live.mjs
index 661405a9..73605f9f 100644
--- a/src/config/live.mjs
+++ b/src/config/live.mjs
@@ -41,7 +41,7 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {
  * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.
  */
 async function judged(target, started) {
-  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });
+  const options = { ask: askParent, judge: false }; const { config, problem } = await consumerConfig(target, options); if (problem) return consumerConfig(target, {});
   if (problem !== undefined) return { refusals: [problem] };
   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };
   const inEffect = { ...started, temporal: { ...started.temporal } };
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/config/live.mjs: consumerConfig(target, {})'
+ ]
- []
````

### w5: killed

Effect: `pinnedConfig`'s read passes an empty literal.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..027e5821 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -574,7 +574,7 @@ async function pinnedConfig(target, pin, { judge = true, ...options }) {
       writeFileSync(join(directory, CONFIG), read.text);
       let loaded;
       try {
-        loaded = await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory));
+        loaded = await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory, {}));
       } catch (threw) {
         loaded = { problem: `\`${CONFIG}\` could not be read: ${wentWrong(threw)}` };
       }
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/cli/doctor.mjs: consumerConfig(directory, {})'
+ ]
- []
````

### w6: killed

Effect: `pinnedConfig` reads its target with no emitter in place of the directory.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..8c8a20f9 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -574,7 +574,7 @@ async function pinnedConfig(target, pin, { judge = true, ...options }) {
       writeFileSync(join(directory, CONFIG), read.text);
       let loaded;
       try {
-        loaded = await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(directory));
+        loaded = await refusingImports(pathToFileURL(join(real(directory), CONFIG)).href, () => consumerConfig(target));
       } catch (threw) {
         loaded = { problem: `\`${CONFIG}\` could not be read: ${wentWrong(threw)}` };
       }
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/cli/doctor.mjs: consumerConfig(target)'
+ ]
- []
````

### w7: killed

Effect: the gate script's read passes an empty literal.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs
index 3c5ee97d..8e04f246 100644
--- a/scripts/gate-check.mjs
+++ b/scripts/gate-check.mjs
@@ -75,7 +75,7 @@ export async function defaultConfig(reads, repository) {
   let loaded;
   try {
     writeFileSync(join(directory, CONFIG), text);
-    const read = () => consumerConfig(directory);
+    const read = () => consumerConfig(directory, {});
     loaded = pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)
       .catch((error) => ({ problem: `\`${CONFIG}\` could not be read: ${error.message}` }));
   } finally {
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'scripts/gate-check.mjs: consumerConfig(directory, {})'
+ ]
- []
````

### w8: killed

Effect: a second call with an empty literal stands before the gate script's read.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/scripts/gate-check.mjs b/scripts/gate-check.mjs
index 3c5ee97d..fe4e5928 100644
--- a/scripts/gate-check.mjs
+++ b/scripts/gate-check.mjs
@@ -75,7 +75,7 @@ export async function defaultConfig(reads, repository) {
   let loaded;
   try {
     writeFileSync(join(directory, CONFIG), text);
-    const read = () => consumerConfig(directory);
+    const later = (a) => consumerConfig(a, {}); const read = () => consumerConfig(directory);
     loaded = pin === null ? await read() : await refusingImports(pathToFileURL(join(realpathSync(directory), CONFIG)).href, read)
       .catch((error) => ({ problem: `\`${CONFIG}\` could not be read: ${error.message}` }));
   } finally {
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'scripts/gate-check.mjs: consumerConfig(a, {})'
+ ]
- []
````

### w9: killed

Effect: an allowance is matched by file and function alone, as in round 1.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: the check on calls of consumerConfig refuses one with no second argument or a literal not naming emitter, admits one naming it or passing a variable, and allows each of the three calls as written, once, and no other call in its place or beside it
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/test/config-pin.test.mjs b/test/config-pin.test.mjs
index fa3284bd..4a2c73dc 100644
--- a/test/config-pin.test.mjs
+++ b/test/config-pin.test.mjs
@@ -426,7 +426,7 @@ const unspaced = (text) => text.replace(/\s+/g, '');
 function refusedReads(modules) {
   const allowances = [...ALLOWED];
   return modules.flatMap(([file, source]) => configReads(source).filter(({ forgets }) => forgets).filter(({ text, within }) => {
-    const at = allowances.findIndex((each) => each.file === file && each.within === within && unspaced(each.text) === unspaced(text));
+    const at = allowances.findIndex((each) => each.file === file && each.within === within);
     if (at >= 0) allowances.splice(at, 1);
     return at < 0;
   }).map(({ text }) => `${file}: ${text}`));
assertion failure: pinnedConfig: consumerConfig(a) in its place
+ actual - expected

+ []
- [
-   'src/cli/doctor.mjs: consumerConfig(a)'
- ]
````

### w10: killed

Effect: an allowance is never used up.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: the check on calls of consumerConfig refuses one with no second argument or a literal not naming emitter, admits one naming it or passing a variable, and allows each of the three calls as written, once, and no other call in its place or beside it
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/test/config-pin.test.mjs b/test/config-pin.test.mjs
index fa3284bd..ebe2310c 100644
--- a/test/config-pin.test.mjs
+++ b/test/config-pin.test.mjs
@@ -427,7 +427,7 @@ function refusedReads(modules) {
   const allowances = [...ALLOWED];
   return modules.flatMap(([file, source]) => configReads(source).filter(({ forgets }) => forgets).filter(({ text, within }) => {
     const at = allowances.findIndex((each) => each.file === file && each.within === within && unspaced(each.text) === unspaced(text));
-    if (at >= 0) allowances.splice(at, 1);
+
     return at < 0;
   }).map(({ text }) => `${file}: ${text}`));
 }
assertion failure: pinnedConfig: the same call twice
+ actual - expected

+ []
- [
-   'src/cli/doctor.mjs: consumerConfig(directory)'
- ]
````

### k03: killed

Effect: the verb passes no emitter.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..7e0ed9a9 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -149,7 +149,7 @@ async function judgedAndWritten(named, sink, given, sides) {
     owner = [steps(id)];
   };
   if (given) taken(given[0], ownerSteps);
-  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
+  const { config, problem } = await consumerConfig(named);
   const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
   const kept = { ruleset: [], policy: [] };
   try {
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/cli/setup-gate.mjs: consumerConfig(named)'
+ ]
- []
````

### k04: killed

Effect: the verb passes an empty literal.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..70aa743d 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -149,7 +149,7 @@ async function judgedAndWritten(named, sink, given, sides) {
     owner = [steps(id)];
   };
   if (given) taken(given[0], ownerSteps);
-  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
+  const { config, problem } = await consumerConfig(named, {});
   const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
   const kept = { ruleset: [], policy: [] };
   try {
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/cli/setup-gate.mjs: consumerConfig(named, {})'
+ ]
- []
````

### k05: killed

Effect: the verb passes a literal naming `ask` alone.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..c3a6c820 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -149,7 +149,7 @@ async function judgedAndWritten(named, sink, given, sides) {
     owner = [steps(id)];
   };
   if (given) taken(given[0], ownerSteps);
-  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
+  const { config, problem } = await consumerConfig(named, { ask });
   const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
   const kept = { ruleset: [], policy: [] };
   try {
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/cli/setup-gate.mjs: consumerConfig(named, { ask })'
+ ]
- []
````

### k12: killed

Effect: `temporalChecks` passes no emitter.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..b22dd418 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -424,7 +424,7 @@ const UNLISTED = ['PERMISSION_DENIED', 'UNIMPLEMENTED'];
  * script from a tree with no dependency installed, where the adapter's Temporal SDK is absent.
  */
 export async function temporalChecks({ target = process.cwd(), ask, emitter, temporalAdapter, connectTemporal } = {}) {
-  const { config, problem } = await consumerConfig(target, { ask, emitter });
+  const { config, problem } = await consumerConfig(target);
   if (problem || config?.temporal === undefined || validate(config).length > 0) return null;
   const { temporal } = config;
   const line = (name, ok, detail) => ({ name, ok, detail: printable(detail) });
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/cli/doctor.mjs: consumerConfig(target)'
+ ]
- []
````

### k13: killed

Effect: a second call with no emitter stands beside `pinnedConfig`'s read.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/src/cli/doctor.mjs b/src/cli/doctor.mjs
index b8722e80..a4dbf16d 100644
--- a/src/cli/doctor.mjs
+++ b/src/cli/doctor.mjs
@@ -565,6 +565,7 @@ async function pinnedConfig(target, pin, { judge = true, ...options }) {
   }
   if (parsed.problem) return { problem: parsed.problem };
   const { commit } = parsed;
+  if (commit === undefined) return consumerConfig(target);
   const kept = `${pin}@${commit}`;
   if (!held.has(kept)) {
     const read = await pinnedText(commit, CONFIG, (args) => gitAnswer(['-C', target, ...args], options));
assertion failure: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'src/cli/doctor.mjs: consumerConfig(target)'
+ ]
- []
````

### k14: killed

Effect: the check admits any object literal.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: the check on calls of consumerConfig refuses one with no second argument or a literal not naming emitter, admits one naming it or passing a variable, and allows each of the three calls as written, once, and no other call in its place or beside it
unmutated exit 0, pass; mutant exit 1, fail; restored exit 0, pass
diff --git a/test/config-pin.test.mjs b/test/config-pin.test.mjs
index fa3284bd..6cae8110 100644
--- a/test/config-pin.test.mjs
+++ b/test/config-pin.test.mjs
@@ -407,7 +407,7 @@ function configReads(source) {
     if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'consumerConfig') {
       const handed = node.arguments[1];
       const names = (property) => property.type === 'Property' && !property.computed && (property.key.name ?? property.key.value) === 'emitter';
-      reads.push({ text: source.slice(node.start, node.end), within, forgets: handed === undefined || (handed.type === 'ObjectExpression' && !handed.properties.some(names)) });
+      reads.push({ text: source.slice(node.start, node.end), within, forgets: handed === undefined  });
     }
     for (const child of Object.values(node)) walk(child, inside);
   };
assertion failure: consumerConfig(a, {})
+ actual - expected

+ []
- [
-   'src/cli/later.mjs: consumerConfig(a, {})'
- ]
````

### s05: survived

Effect: fact changed: the layout and keys of the verb's call, which still names `emitter`.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 0, pass; restored exit 0, pass
diff --git a/src/cli/setup-gate.mjs b/src/cli/setup-gate.mjs
index 27df5c1c..a8a384e2 100644
--- a/src/cli/setup-gate.mjs
+++ b/src/cli/setup-gate.mjs
@@ -149,7 +149,9 @@ async function judgedAndWritten(named, sink, given, sides) {
     owner = [steps(id)];
   };
   if (given) taken(given[0], ownerSteps);
-  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
+  const { config, problem } = await consumerConfig(named, {
+    ask: undefined, emitter: sink.emitter({ layer: 'L0' }),
+  });
   const invalid = problem ?? (validate(config).length > 0 ? `\`${CONFIG}\` earns refusals: ${validate(config).join('; ')}` : null);
   const kept = { ruleset: [], policy: [] };
   try {
````

### s06: survived

Effect: fact changed: the lines the worker's allowed call is laid out over.

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; anchor expected 1, found 1; file after the run equal to the original
test: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one
unmutated exit 0, pass; mutant exit 0, pass; restored exit 0, pass
diff --git a/src/config/live.mjs b/src/config/live.mjs
index 661405a9..e959a93d 100644
--- a/src/config/live.mjs
+++ b/src/config/live.mjs
@@ -41,7 +41,10 @@ export function liveHeartbeat({ target, started, emitter, ask = asked }) {
  * default export, is refused as the start's validation refuses it, never read as a heartbeat removed.
  */
 async function judged(target, started) {
-  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });
+  const { config, problem } = await consumerConfig(
+    target,
+    { ask: askParent, judge: false }
+  );
   if (problem !== undefined) return { refusals: [problem] };
   if (config === null || typeof config !== 'object' || Array.isArray(config)) return { refusals: validate(config) };
   const inEffect = { ...started, temporal: { ...started.temporal } };
````

### proof:diff test/config-pin.test.mjs

````text
exit 0; head f105b8e7524bd399991318f70c86e33fa943bfb5; base 67b5f87d768a35b1ad5a72c5900421f6cdae1ecd; base run fail, head run pass; 19 tests
proves: every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one (base fail, head pass)
passes at the base: proves nothing new: the check on calls of consumerConfig refuses one with no second argument or a literal not naming emitter, admits one naming it or passing a variable, and allows each of the three calls as written, once, and no other call in its place or beside it (base pass, head pass)
````
