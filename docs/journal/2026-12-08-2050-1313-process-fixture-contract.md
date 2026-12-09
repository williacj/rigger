<!-- ABOUTME: Records the shared process fixture lifetime, state waits, offline startup and discriminating checks for #1313. -->
# Shared process fixtures for #1313

An owned fixture must observe close after exit and the final owner sweep. A controlled clock bounds teardown without delaying successful cleanup. The existing #1292 failed-spawn and abnormal-caller native witnesses exercise the same helper. The cancellation witness verifies the delegated runner reports an abort after recording a live child and teardown observes its close and absence.

Readiness and state share a bounded condition wait. The host state witness observes a live, unstopped tail before it sends SIGSTOP, then observes the stopped state. The controlled checks change state or fire the bound independently of operating-system scheduling. The existing raw PS controls refuse errors, unsupported nonzero status and unclassifiable rows. The suite-tier tail witness already uses the shared classifier. The existing once fixture already registers the spawned CLI with the close-observing helper.

Shared startup selects the suite's refusing gh by default, or the explicitly supplied fake. It starts with a private empty npm cache, configures npm offline and suppresses npm's separate update notifier. The loopback witness observes no requests while the offline package lookup refuses an uncached request. Its online control makes the package request over another empty cache.

## Guarded mutations

Measured on December 8, 2026 from disposable copies of base `dec1a544f59564cdfaf65c00d1510efbe2a2b723` with the three candidate test files overlaid. Each scratch index recorded the overlaid candidate. The source preimage SHA-256 was `597d30a19716a3450c9b50b75ff74530264e657fc3821b1becc9f8c51fe53de3`. Each selected run used `sh test/suite.sh --test-name-pattern=<pattern> <file>`, with `--host` for the abnormal native witness. The one-occurrence guard, byte readback and source diff verified the intentional edit. The unmutated, mutated and restored runs reported one named test each with exits 0, 1 and 0 respectively. The restored source matched its preimage and scratch index. The candidate checkout was untouched.

| Mutation effect | Named assertion on the mutant |
| --- | --- |
| Wait again for exit instead of close | Teardown did not fail at its bound, reporting success. |
| Omit the late owner's sweep in abnormal teardown | The required final-owner event was absent. |
| Accept a missing readiness marker when its bound expires | Readiness did not fail at its bound, reporting ready. |
| Treat an unsupported nonzero PS answer with empty output as absence | An unsupported PS status cannot prove absence. |
| Resolve a bounded state wait after its state remains nonmatching | The wait did not fail at its bound, reporting undefined. |

Run the repository receipt commands below on the candidate commit with its dependencies installed. The receipt helper uses its own disposable worktree at HEAD and verifies the restored worktree is clean. These commands describe the same mutations as the scratch runs.

```sh
# close
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '      await closed;' \
  --replacement '      await stopped;' \
  --test test/fixture-lifetime.test.mjs --test-name-pattern 'owned teardown fails naming its fixture'

# abnormal
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '      finalOwner();' \
  --replacement '      // Mutant: no final owner sweep.' \
  --test test/process-fixtures.test.mjs --test-name-pattern '^abnormal caller teardown'

# readiness
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '  await boundedWait(() => existsSync(path), t, within, clock,
    `fixture ${name} did not write its readiness marker ${path} within ${within} ms`);' \
  --replacement '  await boundedWait(() => existsSync(path), t, within, clock,
    `fixture ${name} did not write its readiness marker ${path} within ${within} ms`).catch(() => {});' \
  --test test/fixture-lifetime.test.mjs --test-name-pattern 'readiness fails naming'

# absence
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '((result.status === 1 && result.stdout === '"'"''"'"'' \
  --replacement '((result.status !== 0 && result.stdout === '"'"''"'"'' \
  --test test/fixture-lifetime.test.mjs --test-name-pattern 'PS observation refuses an unsupported'

# state
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '  }, t, within, clock, `process ${pid} did not reach its requested state within ${within} ms`);' \
  --replacement '  }, t, within, clock, `process ${pid} did not reach its requested state within ${within} ms`).catch(() => undefined);' \
  --test test/fixture-lifetime.test.mjs --test-name-pattern 'process-state wait fails at its bound'

```
