ABOUTME: Isolate the ESC diff probe from gh's agent-specific event hint.

# Why the proxy saw a third request

The sixth full host baseline at a0f668f3 failed when the proxy served two
diff requests and an extra GET for `/event-subscriptions?per_page=1`.

On macOS 27.2.1 with gh 2.106.1 and Node 26.13.0, I used this target on
8f60134f with the probe changes, giving each invocation of the test its
own home, configuration and cache.

```sh
AI_AGENT=codex npm run test:host -- '--test-name-pattern=^real gh refuses an ESC byte diff' test/forge-runners.test.mjs
```

With `AI_AGENT=codex` also included in the isolated child environment,
the assertion after the unflagged command counted one request. The final
assertion failed with three. The successful adapter read was followed by
the event request. This matches [gh's API hint condition](https://github.com/cli/cli/blob/v2.106.1/pkg/cmd/api/hint.go)
and [feature detection](https://github.com/cli/cli/blob/v2.106.1/internal/featuredetection/feature_detection.go).

Removing just that child marker left the outer command, real binary and
served bytes unchanged. Node reported one pass and zero skips in each of
three fresh runs. The test supplies only its own environment so other
agent identifiers cannot turn the hint on.

The same test, “real gh refuses an ESC byte diff without the flag and
readDiff preserves it byte for byte”, still checks the unflagged refusal,
default adapter bytes and both complete request shapes. Its new intermediate
count attributes the first request to the unflagged command.

Before commit on this repair, Node reported 6,902 passes and two TODOs for
`npm test`, and 3,046 passes and 105 skips for `npm run test:host`. Both
commands exited zero with no failures or cancellations.
