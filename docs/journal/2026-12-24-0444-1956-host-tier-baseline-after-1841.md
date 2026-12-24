ABOUTME: Card 1956: why main's host tier failed suite-tiers and call-events after #1841, and what the repair asserts.

# Card 1956: host tier baseline after #1841

Two host-tier tests went red when #1841 (card #1586) merged at `62840c76`. Neither failure was in the product.

**suite-tiers.** `test/suite.sh` gained `test/config-pin-readers.test.mjs` as a host file, but the test's expected host list did
not. The list now includes it.

**call-events.** `defaultConfig` in `scripts/gate-check.mjs` now reads `rigger.pin.json` at the default branch's head before
the config. The fixture's main holds no pin. gh exits 1 on a path a commit holds nothing at: the real-gh case "a file at a
commit, and a path the commit holds nothing at" in `test/gh-contract-cases.mjs` asserts it, and `fileAt` in `test/fake-gh.mjs`
answers the same. `notFoundAt` in `src/substrate/forge/read.mjs` turns that answer into "no pin", so the gate behaves
correctly. L0 still records the call as `failed`, because `src/substrate/forge/runners.mjs` takes the outcome from gh's exit
status, as `ARCHITECTURE.md`'s `call.end` table specifies. The test passed at `8dde7ee9` and failed at `62840c76`. Real
GitHub records the same `failed`, so the gate test now expects `failed` for that one call, the third, and `ok` for every
other. Whether an expected absence should count toward the forge failure rate is #1957.

What taught us: a new forge read that can answer "absent" shows up as a `failed` call event even when the code handles the
absence correctly. A test that asserts every call is `ok` therefore breaks whenever such a read is added.
