ABOUTME: Why four host tests failed only under nightly, and the runs that show the live gh opt-in now ends at the suite run it was given to.

# An environment opt-in reached the suites that tests start

`nightly` alone sets `RIGGER_LIVE_GH=1`. `test/suite.sh` left it exported, so a suite started by a
test opted in too, and refused where its fixture has no `gh`. Four host tests failed in every
nightly and passed everywhere else. `test/suite.sh` now unsets the opt-in once it has read it.

All runs are on macOS arm64 with Node 26, 2026-12-14. The fix is commit `e491448a`; this entry's own
commit changes only this file. Host runs went through `suite-slot.sh`.

**Before the fix,** at `03afc79c`, `RIGGER_LIVE_GH=1 npm run test:host --
test/forge-runners.test.mjs test/suite-tiers.test.mjs`, exit 1:

```
✖ P5-N: no gh after the refusing gh leaves the live probe skipped and the file passing (615.752625ms)
✖ P3-A3: an inner first lookup with no real gh has only the O102 skip (609.599208ms)
✖ declared metadata fixtures retain exact Mac and Linux keys and Linux never calls an absent or refusing Mac tool (533.527125ms)
✖ CI metadata takes precedence without consulting local OS or Mac metadata tools (330.02675ms)
ℹ tests 629
ℹ pass 625
ℹ fail 4
ℹ skipped 0
```

**After it,** the same command at `e491448a`, exit 0:

```
ℹ tests 629
ℹ pass 629
ℹ fail 0
ℹ skipped 0
```

**The live contract, opted in.** `RIGGER_LIVE_GH=1 npm run test:host --
test/gh-contract-host.test.mjs` at `e491448a`, with a `gh` login that can read the board, exit 0:

```
ℹ tests 57
ℹ pass 57
ℹ fail 0
ℹ skipped 0
```

**The live contract, not opted in.** `npm run test:host -- test/gh-contract-host.test.mjs` at
`e491448a`, exit 0, with 1 passed, 0 failed and 56 skipped. One skip:

```
﹣ gh contract against real gh: the board item read, a page and the page after it (0.480875ms) # the run did not opt in for gh with RIGGER_LIVE_GH=1 (D29 rule 12.3)
```

**What a test finds.** A throwaway probe outside the checkout, run as `RIGGER_LIVE_GH=1 sh
test/suite.sh <scratch>/probe-1743.test.mjs` on the tree of `e491448a`, exit 0. The whole file:

```js
// ABOUTME: Throwaway probe: whether a test finds the live gh opt-in in its environment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('the opt-in is unset in a test', () => { assert.equal(process.env.RIGGER_LIVE_GH, undefined); assert.ok(process.env.RIGGER_LIVE_GH_DIR); });
```

Its output:

```
✔ the opt-in is unset in a test (0.245333ms)
ℹ tests 1
ℹ pass 1
ℹ fail 0
```

The same probe under `03afc79c`'s `test/suite.sh` fails with `actual: '1'`, `expected: undefined`.

**A run started directly with no `gh`.** The same probe command on the same tree, with PATH holding
only the tools the suite needs, exit 1:

```
npm test: RIGGER_LIVE_GH=1 opts in for gh, and no gh is on PATH
```

**The deterministic suite.** The pre-commit hook's `npm test` on the tree of `e491448a`, exit 0:

```
ℹ tests 6865
ℹ pass 6863
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```

The thirteen other failures of the same nightlies are not a code fault: the runner's `gh` login
lacked the `read:project` scope.
