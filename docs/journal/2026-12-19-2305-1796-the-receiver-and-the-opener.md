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
the addresses that drop. A second test connects to the receiver's port on `::1` and on each IPv4
non-loopback address, all at once, and finds none answered.

The second test runs in the deterministic tier and is applied to `::1` and the IPv4 addresses alone,
the choice the coordinator offered beside a host-tier probe of every address. No connect waits on a
timer. The test's bound is `node:test`'s own 30-second `timeout`, so a host whose IPv4 address drops
the connection fails that test rather than holding the suite. The host-tier probe would have needed
a real timer for every address and a process start to satisfy the host runner.

On the same laptop, `/usr/bin/open` given `rigger-no-such-scheme-1796://confirmation` printed that no
application knows how to open it and exited 1, as #1763's journal measured. The host test in
`test/call-events.test.mjs` uses that address, so no page opens.

## Choices inside the card

- `node:http`'s server arms a 30-second connection check unless `connectionsCheckingInterval` is 0.
  The receiver sets it to 0: every connection it holds ends when it stops, at the confirmation or
  where the verb stops it, and L0 code under a deterministic test arms no timer (`D29` rule 3.5).
- The verb hands the receiver a `form` function, which is handed the confirmation address once the
  port is known and answers the manifest and the GitHub address. The App side composes the manifest
  from that address (#1795), so the page cannot be composed before the receiver listens.
- Once the receiver is stopping, a request to the confirmation path gets an error, as Table O's
  shutdown row requires, including a request that would have matched.
- Table O's rows that need a request placed while an answer is in flight drive the receiver's
  request listener directly, through the `serve` seam, with a response that emits `'close'` only
  when the test does. The two-at-once row also runs over the real loopback.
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
