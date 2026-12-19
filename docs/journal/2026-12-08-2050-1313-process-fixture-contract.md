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

## Additional diagnostic receipts

On December 9, 2026, `npm run mutation:receipt` ran the seven cases below at
`9d0e0f033dea6da1cc78949a44fceea882473e11`. Each reported one named test in
each run, with native suite exits 0, 1 and 0 for control, mutant and restoration.
The receipt verified one anchor, exact readback, a source diff, the intended assertion
failure, byte-exact source restoration and clean source status in the proof worktree.

| Diagnostic | Observed effect and mutant assertion |
| --- | --- |
| Default gh | The scratch ambient gh displaced the suite refuser. The default path assertion failed. |
| Explicit gh | The suite refuser displaced the selected fake gh. The override path assertion failed. |
| Loopback offline | The nominally offline child made a GET to the loopback package route and received E404, verified in the child diagnostic. The uncached refusal assertion failed. |
| Readiness completion | The marker became ready and the successful wait left its bound armed. The timer cancellation assertion failed. |
| Controlled state match | The wait settled on the controlled nonmatching state. The premature settlement assertion failed. |
| Native state match | The first read was a live, unstopped state. The wait returned that state and failed the stopped-state assertion. |
| Native cancellation | The delegated test reported `testAborted` and one cancellation. Its recorded live PID passed the native premises, but the teardown report still held a null close. The close assertion failed. The outer scratch owner remained active. |

```sh
# default-gh
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor 'PATH: `${selected}${delimiter}${env.PATH ?? '"'"''"'"'}`,' \
  --replacement 'PATH: gh === undefined ? `${env.PATH ?? '"'"''"'"'}${delimiter}${selected}` : `${selected}${delimiter}${env.PATH ?? '"'"''"'"'}`,' \
  --test test/process-fixtures.test.mjs --test-name-pattern '^the shared startup with no override'

# explicit-gh
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor 'const selected = gh === undefined ? process.env.RIGGER_REFUSING_GH_DIR : dirname(gh.gh);' \
  --replacement 'const selected = process.env.RIGGER_REFUSING_GH_DIR;' \
  --test test/process-fixtures.test.mjs --test-name-pattern '^the shared startup with an explicit fake gh'

# loopback
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '  const child = spawn(command, args, { ...options, env: offlineEnvironment(t, { gh, env }) });' \
  --replacement '  const childEnv = offlineEnvironment(t, { gh, env });
  if (command === '"'"'npm'"'"' && args[0] === '"'"'view'"'"' && args[1] === '"'"'rigger-uncached-probe'"'"'
    && args[2] === '"'"'--registry'"'"' && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(args[3])
    && args.length === 4) childEnv.NPM_CONFIG_OFFLINE = '"'"'false'"'"';
  const child = spawn(command, args, { ...options, env: childEnv });' \
  --test test/process-fixtures.test.mjs --test-name-pattern '^npm through the default startup refuses an uncached registry operation'

# readiness-completion
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '    return answer;
  } finally {
    clock.cancel(timer);' \
  --replacement '    return answer;
  } finally {
    if (!answer) clock.cancel(timer);' \
  --test test/fixture-lifetime.test.mjs --test-name-pattern '^readiness waits for its named fixture marker'

# controlled-state-match
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor 'return matches(state) && state;' \
  --replacement 'return state;' \
  --test test/fixture-lifetime.test.mjs --test-name-pattern '^a process-state wait completes only after'

# native-state-match
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor 'return matches(state) && state;' \
  --replacement 'return state;' \
  --test test/process-fixtures.test.mjs --test-name-pattern '^a process-state wait observes a running child'

# native-cancellation
npm run mutation:receipt -- --source test/process-fixtures.mjs --count 1 \
  --anchor '      await stopped;' \
  --replacement '      if (name === '"'"'cancelled tail'"'"' && t.signal.aborted) return;
      await stopped;' \
  --test test/process-fixtures.test.mjs --test-name-pattern '^a delegated test cancelled with a live process'
```
