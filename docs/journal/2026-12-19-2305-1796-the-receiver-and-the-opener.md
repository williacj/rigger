ABOUTME: Records card 1796: L0's receiver of the browser's confirmation and the opener of the owner's
browser, what was measured on the way, and where each proof sits.

# The receiver and the opener

`src/substrate/confirmation.mjs` and `src/substrate/browser.mjs` land with no caller; C6 (#1797)
wires them into `rigger setup-gate`.

## What was measured

On the maker's macOS laptop on 2026-12-19, a TCP connect to a closed port, waiting at most 2 seconds
each, went as follows. `::1` and every IPv4 or unscoped IPv6 non-loopback address refused within
6 ms. Every scoped link-local IPv6 address got no answer: the host drops those packets rather than
refusing them. A test that waited on each address would therefore wait on real time.

The card's author split the address item on that measurement. One test reads the listener's own
address through the receiver's `serve` seam and finds `127.0.0.1`, family IPv4, alone; that covers
the addresses that drop. A second test probes `::1` and every non-loopback address of both families.

The second test runs in the host tier, in `test/call-events.test.mjs`. Round 1 ran it in the
deterministic tier on `::1` and the IPv4 addresses alone. Both judges ruled that choosing by family
is not choosing by refusal, and that an IPv4 address that dropped would hold the test to its
timeout. Telling a dropping address from a refusing one takes a real bound, which the deterministic
tier refuses (`D29` rule 3.5). So a child Node takes the receiver's port and the addresses on its input.
For each address it binds a port there, frees it, and connects to it, bounded at 2 seconds. Where
that connect is refused, it connects to the receiver's port on the same address. The child writes
its outcomes by place in the list, never an address, and its exit ends every connect still pending.

Measured with the same probe on 2026-12-20, counting by family and printing no address: one IPv4
address and two scoped IPv6 addresses refused a closed port, and nine scoped IPv6 addresses dropped
it. The refusing set therefore holds IPv6 addresses. The host test took 2.1 seconds, the droppers
ending at the probe's bound.

On the same laptop, `/usr/bin/open` given `rigger-no-such-scheme-1796://confirmation` printed that no
application knows how to open it and exited 1, as #1763's journal measured. The host test in
`test/call-events.test.mjs` uses that address, so no page opens.

## Choices inside the card

- `node:http`'s server arms a repeating connection check on every listen, and offers no setting that
  arms none. Round 1 claimed `connectionsCheckingInterval: 0` armed no timer. That was wrong: the
  architect observed a repeating 1 ms timer under Node v26.13.0. Node's own source shows why.
  `setupConnectionsTracking` calls `setInterval(checkConnections, connectionsCheckingInterval)`
  unconditionally, and its comment says the check starts whatever the request timeouts are.
- The receiver asks for `TIMER_MAX` (2 ** 31 - 1 ms, about 24.8 days), the longest delay Node's
  timers take, imported from `src/substrate/process.mjs`. The check cannot fire within the verb's
  hour, and every connection the receiver holds ends when it stops.
- The deterministic tier's guard refused that interval. Observed 2026-12-20: "cannot arm
  node:timers.setInterval with delay 2147483647". Tests that start a receiver therefore serve
  through the real `createServer` with that one option set to 0, as the suite's own tier test does.
  A test reads the interval the receiver asks for.
- The verb hands the receiver a `form` function, which is handed the confirmation address once the
  port is known and answers the manifest and the GitHub address. The App side composes the manifest
  from that address (#1795), so the page cannot be composed before the receiver listens.
- Once the receiver is stopping, a request to the confirmation path gets an error, as Table O's
  shutdown row requires, including a request that would have matched.
- Table O's rows that need a request placed while an answer is in flight drive the receiver's
  request listener directly, through the `serve` seam, with a response that emits `'close'` only
  when the test does. The two-at-once row also runs over the real loopback.
- The query is parsed with `&` before it, so a doubled `?` keeps its keys as `?state` and `?code`.
  The architect found that `URLSearchParams` drops one leading `?` from a string. A request whose
  only keys are those is refused for having no state, and the receiver waits on.
- The state test observes the default draw through node:crypto itself. It replaces the exports
  object's `randomBytes` with an observer that calls the original, and `syncBuiltinESMExports`
  carries the change into the receiver's named import. The page's state is the hex of the bytes
  that call answered.
- The receiver uses only built-ins and globals `test/network-boundary.test.mjs` admits, so C6's
  entries need no new map rows: `URLSearchParams` comes from `node:url`, and no `URL` is mentioned.
- No `REVIEWED_SITES` entry is added. Nothing imports either module, so both sit outside the
  closure, and an entry for them would be refused as missing. C6 carries the entries (#1797).

## The verdict surface's test

The first commit's hook failed 8 tests in `test/verdict-surface.test.mjs`. Their check counts any
builtin outside `INERT_BUILTINS` as an import that may load the verdict verb, so the receiver's
`node:http` named `src/substrate/confirmation.mjs` among the verb's importers. The test passes at
the base and fails at this head unless the card changes it, so `D33` rule 3.3 reaches it.

The change admits `node:http` in `src/substrate/confirmation.mjs` alone, as 09f572a6 admitted
`node:tls` in the Temporal adapter alone, and leaves `INERT_BUILTINS` as it was. It does not weaken
what the test proves (rule 3, condition 3). `R-VERDICT-11`'s test is about reaching the verdict
verb's module, and `node:http` loads no module from a string or a path, which is the test's own
reading of an inert builtin. The network-boundary test needed the owner's grant for the same
builtin because its claim is about network reach, which `node:http` is.

A new case, written red first, shows the receiver is not named while a module under `src/` that
imports `node:http`, or re-exports `http`, still is.
