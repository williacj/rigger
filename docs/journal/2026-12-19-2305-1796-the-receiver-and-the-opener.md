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

## Round 2's evidence

### Mutation receipts

Each row below is one `npm run mutation:receipt` run, at `8c558d8f`, one after another through the
suite slot. In every receipt:
- the anchor was found 1 of 1;
- the mutant ran the same tests as the unmutated and restored runs;
- the restored run passed;
- every failure was an assertion.

The assertion text is quoted from the first entry of each receipt's `failures[].error`, cut to its
first clause where the rest only restates the values. A killing test that runs once per destination,
or across several rows, is named once per test.

| Name | Mutation | Status | Killing tests | Assertion |
|---|---|---|---|---|
| host | `localhost:<port>` admitted as `Host` | killed | `Table H: Host localhost at the run's port …`, with and without `for the page` | "an error, not 200" |
| state | only no state refused (`states.length === 0`) | killed | `Table H: two states, the run's twice …` and `… the run's first …` | "an error, not 200" |
| code | `.` admitted in a code | killed | `Table H: a code holding a . …` | "an error, not 200" |
| taking | `if (taken)` made `if (false)` | killed | `Table O: B arriving while A is being taken …`, `… while the receiver answers A …`, `A taken, then a request Table H refuses …` | "B got 200" |
| listen | `server.listen(0, cb)`, every address | killed | `the listener's own address is 127.0.0.1 alone` | "{ address: '::', family: 'IPv6' }" against "{ address: '127.0.0.1', family: 'IPv4' }" |
| bound-ms | `OPEN_TIMEOUT = 10` | killed | `the opener hands L0's process adapter /usr/bin/open, …` | "10 !== 10000" |
| bound-none | no timeout handed on | killed | the same | "undefined" against "10000" |
| opener-host | `/usr/bin/open` run on linux | killed | `Table B: on any host but macOS, …` | "linux: nothing runs, yet /usr/bin/open ran" |
| verdict-inert | `'http'` added to `INERT_BUILTINS` | killed | `the receiver importing node:http is no importer of the verdict verb, …` | "src/substrate/serves-it.mjs is not named: src/cli/verbs.mjs" |
| query | the query read without `&` before it | killed | `Table H: a doubled ? before the state …`, `… before the code …`, `Table O: a refused confirmation, then A …` | "an error, not 200" |
| interval | `connectionsCheckingInterval: 0` | killed | `the receiver asks node:http for a connection check no longer than Node's timers allow, …` | "0 !== 2147483647" |
| crypto | the default draw a counting `Buffer.alloc` | killed | `on its default path the receiver's state is the hex of the 32 bytes node:crypto's randomBytes answered it` | "the receiver asks node:crypto for 32 bytes once": `[]` against `[[32]]` |
| form | `<button type="button">` | killed | `the page at / holds the manifest in a form whose one button submits it …`, for both destinations | "the button submits its form: {\"type\":\"button\"}" |
| action | the form's action fixed to the user route | killed | the same, for the organization destination | "the form posts to the address given": the user route against the organization route |
| osport | `listen` handed 51621 and on, its own ports | killed | `Table L: a started receiver listens at a port the operating system picks, …` | "the receiver asks the operating system for its port": `[51621, …]` against `[0, '127.0.0.1']` |
| wildcard6 | `server.listen(0, '::', …)` | killed | `the receiver answers no request sent to ::1 or to any of the host's non-loopback addresses …` | "address 0 of 13 refuses a closed port, yet the receiver answered on it" |
| family | the test's address list filtered to IPv4 | killed | the same | "every non-loopback address of both families is probed": `[2, 2]` against `[13, 13]` |
| lost | pid, name and command stripped from `unrecorded` | killed | `Table B: on macOS, a refused event of the adapter's own answers …` | "every unrecorded event, each with every field L0 gave it" |
| quote-v | `from "node:http";` | survived, as meant | none: the two verdict-surface tests pass on a change of quote style alone | none |
| quote-c | `<form method='post' action='…'>` | survived, as meant | none: the page tests pass on a change of quote style alone | none |

### Class searches

These ran over `test/` at `5009a8bb`, the merge of `main` this section is committed on; this section changes no test.

The architect's search:

```sh
rg -n 'networkInterfaces\(|<button\b|<form\b|draw: \(size\)|port the operating system picks|receiver imports node:http' test
```

| Hit | Why it is no longer an instance |
|---|---|
| `test/verdict-surface.test.mjs:611` | The premise parses the receiver's imports; it no longer matches source text. |
| `test/call-events.test.mjs:621` | The refusal probe's address list holds both families, scoped IPv6 with its zone. |
| `test/call-events.test.mjs:641` | The independent count that kills a family filter. |
| `test/confirmation.test.mjs:128` | The injected-draw test, now beside the default-path test that observes node:crypto. |
| `test/confirmation.test.mjs:269` | The Table L start row, which now observes `listen(0, '127.0.0.1')`. |

The architect's second search:

```sh
rg -n 'connectionsCheckingInterval' test
```

| Hit | Why it is no longer an instance |
|---|---|
| `test/confirmation.test.mjs:18`, `:23` | The tier serve and its comment: tests serve with the check at 0, because the deterministic guard refuses `TIMER_MAX`. |
| `test/confirmation.test.mjs:346` | The test of the interval the receiver asks for. |
| `test/suite-tiers.test.mjs:2152` | Not this card's: left as the coordinator ruled, a non-blocking carry. |

The reviewer's search:

```sh
git grep -nE 'networkInterfaces\(|function formsOf|port the operating system picks|draw: \(size\)|event: .survivor.killed., group: [[:digit:]]+, cause:|from .node:http.;/' HEAD -- 'test/*.mjs'
```

| Hit | Why it is no longer an instance |
|---|---|
| `test/browser.test.mjs:84` | The group event now sits beside a named member's, with every field required. |
| `test/call-events.test.mjs:621`, `:641` | As above. |
| `test/confirmation.test.mjs:69` | The page parser reads double-quoted, single-quoted and bare attributes. |
| `test/confirmation.test.mjs:128`, `:269` | As above. |

The reviewer's second search:

```sh
rg -lF 'return { events, emit: (event, fields) => events.push({ event, ...fields }) };' test -g '*.mjs'
```

It matched `test/provider-codex-fixtures.mjs`, which holds the shared `keeping` that
`test/browser.test.mjs` now imports. It also matched `test/call-events.test.mjs`,
`test/data-ref.test.mjs`, `test/guard-probe-kill.test.mjs` and `test/worktrees.test.mjs`. Those four
copies predate this card, and the coordinator files their card.

### The host address test's counts

The probe was measured on 2026-12-20, counting by family and outcome and printing no address. Of
the non-loopback addresses, one IPv4 and two scoped IPv6 refused a connection to a closed port, and
nine scoped IPv6 dropped it. The host test probes `::1` and those twelve, so its messages count
13. It ran in 2.1 seconds, the dropped addresses ending at the probe's 2-second bound.
