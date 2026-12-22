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

## Round 3's evidence

Round 2's judges found four kinds of test fault in this card's tests:
- a page that could not post the manifest passed (served as `text/plain`, or with the manifest input
  given `form="missing"`);
- an empty reason passed every refusal;
- Table B's refused event modelled the group's kill as a named survivor;
- four assertions refused equivalent receivers.

The card's author then bounded item 6 by Table W, and relayed the rest as invariants
(1796#issuecomment-7907868288).

What changed in the tests:
- **Table W.** A page check, `checkPage`, refuses each Table W row with an assertion that names the
  row. For each destination, one test runs it over the page the receiver serves, and over that page
  with an explicit url-encoding, which passes. A second test builds the defective pages for every row
  from the served page and requires each refusal to name its row. Table H's page row runs the same
  check.
- **Reasons.** Each refused Table H row, the redaction test and Table O's refused-then-A row now
  require a reason that is not empty. The redaction, no-confirmation and still-waiting checks are
  kept.
- **Table B.** The refused-event row hands the opener a named `survivor.killed`, with pid, name and
  command line, and a `group.killed`, with group and census. Each carries the refusal's cause, as
  `killsOf` and `record` in `src/substrate/process.mjs` give them, and the row requires both whole.
- **Four assertions.**
  - The page's encoding may be absent or an explicit `application/x-www-form-urlencoded`.
  - The start row reads port and host from either form of `listen`.
  - The interval may be anything longer than the verb's hour and no greater than `2 ** 31 - 1` ms.
  - Table O's refusals may be any 4xx before the recovery it tests.

### Mutation receipts

Each row is one `npm run mutation:receipt` run at `9b241a09`, one after another through the suite
slot. In every receipt:
- the anchor was found 1 of 1;
- the mutant ran the same tests as the unmutated and restored runs;
- the restored run passed;
- every failure was an assertion.

A test that runs once per destination is counted once per destination. The assertion is the first
line of the first `failures[].error`.

| Name | Mutation in the receiver or opener | Status | Killing tests | Assertion |
|---|---|---|---|---|
| w-content | the page served as `text/plain; charset=utf-8` | killed | both page tests and `Table H: GET / gets the page` | "Table W, not HTML: the media type is text/plain; charset=utf-8" |
| w-field | `form="missing"` on the manifest input | killed | the same three | "Table W, manifest taken from the form: the manifest input names a form of its own" |
| w-nomanifest | the manifest input named `other` | killed | the same three | "Table W, no manifest: no input of the submitting form carries the given manifest" |
| w-method | `method="get"` | killed | the same three | "Table W, wrong method: the submitting form does not post" |
| w-address | the action fixed to the user route | killed | the organization destination's page test | "Table W, wrong address: the submitting form's action is not the given address with the run's state" |
| w-encoding | `enctype="multipart/form-data"` | killed | the same three | "Table W, wrong encoding: the form does not send its fields url-encoded" |
| w-button | `<button type="button">` | killed | the same three | "Table W, no single button: the form has no submit button, or more than one" |
| w-twobuttons | a second submit button | killed | the same three | the same |
| w-override | `formaction` on the button | killed | the same three | "Table W, button overrides: the button sends the form elsewhere or otherwise" |
| encoding | an explicit `enctype="application/x-www-form-urlencoded"` | survived, as meant | none | none |
| empty | `refused('')` | killed | 14 refused Table H rows, the redaction test and Table O's refused-then-A row | "the verb is handed a reason: \"\"" |
| group | every `group.killed` filtered out of `unrecorded` | killed | Table B's refused-event row | "every unrecorded event, the named kill and the group's, each with every field L0 gave it" |
| lost | pid, name and command stripped from `unrecorded` | killed | the same | the same |
| census | the census stripped from `unrecorded` | killed | the same | the same |
| listen-object | `listen({ port: 0, host: '127.0.0.1' }, cb)` | survived, as meant | none | none |
| listen-event | `once('listening', cb)`, then `listen({ port: 0, host: '127.0.0.1' })` | survived, as meant | none | none |
| osport | `listen` handed 51621 and on | killed | `Table L: a started receiver listens at a port the operating system picks, …` | "the receiver asks the operating system for its port, on 127.0.0.1" |
| ports | `listen` handed 49112 and on, the judges' probe | killed | the same | the same |
| delay | `connectionsCheckingInterval: TIMER_MAX - 1` | survived, as meant | none | none |
| interval | `connectionsCheckingInterval: 7_200_000` | survived, as meant | none | none |
| interval-zero | `connectionsCheckingInterval: 0` | killed | `the receiver asks node:http for a connection check no longer than Node's timers allow, …` | "the connection check's interval of 0 ms is longer than the verb's hour and within Node's timers" |
| interval-short | `connectionsCheckingInterval: 60_000` | killed | the same | the same, of 60000 ms |
| interval-over | `connectionsCheckingInterval: TIMER_MAX + 1` | killed | the same | the same, of 2147483648 ms |
| refusal-403 | a refusal answered 403 | survived, as meant | none | none |
| refusal-200 | a refusal answered 200 | killed | `Table O: a refused confirmation, then A: …` | "a refusal, not 200" |

### Class searches

These ran over `test/` at `9b241a09`.

```sh
git grep -nE 'networkInterfaces\(|function formsOf|port the operating system picks|draw: \(size\)|event: .survivor.killed., group: [[:digit:]]+, cause:|from .node:http.;/' HEAD -- 'test/*.mjs'
rg -n 'networkInterfaces\(|<button\b|<form\b|draw: \(size\)|port the operating system picks|receiver imports node:http|connectionsCheckingInterval' test
rg -n 'survivor\.killed., group: [[:digit:]]+, cause:|listened\.slice\(0, 2\)|form\.enctype|function formsOf\(|held\.options\.connectionsCheckingInterval|/confirmed\?.*status, 400' test -g '*.mjs'
git grep -nE 'form\.inputs|form\.enctype|listened\.slice|held\.options\.connectionsCheckingInterval|formsOf\(answer\.body\)|reasons\[0\]\.includes|event: .survivor.killed., group: [0-9]+, cause:|outcome === .refused. \? 1|assert.equal\(reasons.length, 2\)' HEAD -- test
rg -n 'networkInterfaces\(|<button\\b|<form\\b|draw: \(size\)|port the operating system picks|receiver imports node:http' test
```

| Hit | Why it is no longer an instance |
|---|---|
| `test/confirmation.test.mjs:70` | `formsOf` reads attributes in any quote style; the Table W check owns what it concludes. |
| `test/confirmation.test.mjs:110` | The manifest inputs of the submitting form, read by the check that refuses a `form` attribute on one. |
| `test/confirmation.test.mjs:115` | The encoding check accepts an absent or explicit url-encoding. |
| `test/confirmation.test.mjs:151` | Table W's "no single button" pages. |
| `test/confirmation.test.mjs:194` | The injected-draw test, beside the default-path test that observes node:crypto. |
| `test/confirmation.test.mjs:297`, `:301` | The confirmation's answer and an error hold no form. |
| `test/confirmation.test.mjs:304` | The count of reasons, now beside the check that the reason is not empty. |
| `test/confirmation.test.mjs:323` | The redaction check, now beside the check that the reason is not empty. |
| `test/confirmation.test.mjs:345` | The start row, reading port and host from either form of `listen`. |
| `test/confirmation.test.mjs:422` | The interval check, a range rather than one value. |
| `test/confirmation.test.mjs:532` | Table O's two refusals, each now any 4xx with a reason that is not empty. |
| `test/confirmation.test.mjs:19`, `:24` | The tier serve, which keeps the deterministic tier's guard satisfied. |
| `test/call-events.test.mjs:621`, `:641` | The host address probe over both families, and its independent count. |
| `test/verdict-surface.test.mjs:611` | The parsed import. |
| `test/suite-tiers.test.mjs:2152` | Not this card's: left as the coordinator ruled. |

The event-shape searches find no `survivor.killed` that carries a group. The recording-double copies
are not rerun here; the coordinator files their card.

### The host address test's counts

These are unchanged from round 2's evidence. The host test at this head probes `::1` and 12
non-loopback addresses, 13 in all.

## Round-cap fixes (F1–F4)

Round 3 met every item but item 6. Its judges found:
- the page check's tag reader stopped at a quoted `>`, so a later `formmethod` passed;
- it counted only `button` elements as submit controls;
- the no-button and two-button pages assumed a label with no markup;
- the opener's tests pinned English phrases.

The card's author let Table W refuse any page the check cannot read with certainty, defined a submit
control, and set the fix bar F1 to F4 (1796#issuecomment-7911178849). `6da14fd6` makes the fixes:
- **F1.** The check counts every submit control Table W defines: a `button` whose type is absent or
  `submit`, and an `input` of type `submit` or `image`. The "no single button" row's pages now
  include a second control in each spelling, before and after the button.
- **F2.** Tags are read with quoted values. A page holding an attribute value with `<` or `>`, a
  comment, a script, or an element, input type or button type the check does not know is refused
  as unreadable. The table-driven test refuses six such pages for each destination, the architect's
  quoted `>` before `formmethod` among them. `formmethod` alone is still refused as a button override.
- **F3.** The no-button and two-button pages take the button element whole, whatever its label
  holds. For each destination, the served page and the same page with its label in a `span` both
  pass, and each Table W row and unreadable page is refused from both.
- **F4.** The opener's tests check the outcome: that it could not, that its reason names the command
  where one ran, and the exit code or the bound as a number, in milliseconds or seconds. Off macOS
  they check that nothing ran and that the reason names the host. The real macOS case requires a
  non-zero exit, 1 to 255. Any wording passes.

### Receipts

Each row below is one `npm run mutation:receipt` run at `6da14fd6`, one after another through the
suite slot. In every receipt the anchor was found 1 of 1, the restored run passed, and every
failure was an assertion. The judges' probe names are kept; `image`, `nonzero`, `host-nonzero`,
`timeout-lost` and `linux` are the real breaks that must still fail.

| Name | Fix | Mutation | Status | Killing tests | Assertion |
|---|---|---|---|---|---|
| twoSubmits | F1 | `<input type="submit">` after the button | killed | both page tests, both Table W tests, `Table H: GET / gets the page` | "Table W, no single button: the form has no submit control, or more than one" |
| submit | F1 | `<input type="submit">` before the button | killed | the same five | the same |
| image | F1 | `<input type="image">` after the button | killed | the same five | the same |
| twice | F1 | a second `<button type="submit">` | killed | the same five | the same |
| quoted | F2 | `title="Create > confirm" formmethod="get"` on the button | killed | the same five | "Table W, unreadable: the page holds an attribute value holding < or >" |
| override | F2 | `formmethod="get"` on the button | killed | both page tests, `Table H: GET / gets the page` | "Table W, button overrides: the button sends the form elsewhere or otherwise" |
| title | F2 | `title="Create > confirm"` alone | killed, as Table W now allows | the same five as quoted | "Table W, unreadable: the page holds an attribute value holding < or >" |
| label | F3 | the label wrapped in a `span` | survived, as meant | none | none |
| wording | F4 | "exited with status" for "exited" | survived, as meant | none | none |
| host-wording | F4 | the same, on the real macOS case | survived, as meant | none | none |
| timeoutText | F4 | the bound in seconds rather than milliseconds | survived, as meant | none | none |
| startText | F4 | "failed to start (NOT_STARTED)" | survived, as meant | none | none |
| platformText | F4 | "Darwin" for "macOS" | survived, as meant | none | none |
| nonzero | F4 | exit 1 read as opened | killed | `Table B: on macOS, /usr/bin/open exiting non-zero answers that it could not` | "the opener answers that it could not" |
| host-nonzero | F4 | the same, on the real macOS case | killed | `the real /usr/bin/open, given an address no application opens, …` | the same |
| timeout-lost | F4 | the timeout ignored, the kill's exit reported | killed | `Table B: on macOS, /usr/bin/open reaching 10 seconds answers that it could not` | "the reason names the 10-second bound: \"/usr/bin/open exited 137\"" |
| linux | F4 | `/usr/bin/open` run on linux | killed | `Table B: on any host but macOS, …` | "linux: nothing runs, yet /usr/bin/open ran" |
| nested | F5 | `<form method="get">` before the page's own form, at `51d5d29e`, where a second form start tag is refused as unreadable | killed | both page tests, both Table W tests, `Table H: GET / gets the page` | "Table W, unreadable: the page holds more than one form" |

## Post-pass fixes (G1–G4)

The scoped final pass at `b18ec94f` found F2, F3 and F5 met, and F1 and F4 unmet. The reviewer also
found two regressions. The card's author narrowed Table W and Table B and set the fix bar G1 to G4
(1796#issuecomment-7915642633). `93407858` makes the fixes:
- **G1.** The check refuses, as unreadable, any attribute it does not know on an element it knows.
  It knows the attributes the receiver's page writes and the ones Table W names as a defect, so each
  such page still reaches its own row. A page whose form carries `id="gate"`, with
  `<input type="submit" form="gate">` after `</form>`, is now among the unreadable pages for each
  destination. The served page, and the served page with its label in a `span`, pass.
- **G2.** The opener's tests check that it could not, that it says why, the command where one ran,
  and that no call is made off macOS. They no longer read any number or platform spelling from the
  reason. The test of the 10,000 ms timeout handed to the adapter is unchanged.
- **G3.** The no-form check on a success answer now requires the answer to be read with certainty.
  A test shows a comment followed by the whole form fails it.
- **G4.** The tag reader refuses markup that ends inside a tag, and reads each character once, so it
  ends on every page. `<!DOCTYPE html`, and the page cut inside its form tag, are now among the
  unreadable pages. The test ends, and the check refuses both.

### Receipts

Each row below is one `npm run mutation:receipt` run at `93407858`, through the suite slot. In
every receipt the anchor was found 1 of 1, the restored run passed, and every failure was an
assertion.

| Name | Fix | Mutation | Status | Killing tests | Assertion |
|---|---|---|---|---|---|
| g1-joined | G1 | the receiver's form given `id="gate"`, and `<input type="submit" form="gate">` written after `</form>` | killed | both page tests, both Table W tests, `Table H: GET / gets the page` | "Table W, unreadable: the page holds an attribute the check does not know: id on <form>" |
| g3-unread | G3 | the no-form check's read-with-certainty assertion removed | killed | `the no-form check on a success answer fails a body it cannot read, as a comment followed by the whole form` | "Missing expected exception." |
| g4-truncated | G4 | the receiver answering `/` with its page cut to `<!DOCTYPE html` | killed, and the run ended | `Table H: GET / gets the page`, where the check refuses the page; and the two page tests and two Table W tests, which fail building their variants from it | "Table W, unreadable: the page holds markup that ends inside a tag" |

## Template check (J1–J4)

An independent attack on `a7603a06` found four more pages that the hand-written HTML reader passed
and a browser submits otherwise:
- a non-ASCII space before an attribute;
- a tag name ending at a quote;
- a `</form>` inside a `span`;
- the form inside the raw-text `title`.

The card's author stopped asking for a reader (1796#issuecomment-7917853620). `f727f401` makes the
change:
- **J1.** The page check compares the page with a template the test writes for itself. It is filled
  with the given address, the run's state and the given manifest, each escaped as an attribute value
  must be, and its label is plain or wrapped in one `span`. The tag reader, its element, attribute
  and type lists, the entity decoder and `formsOf` are removed. `stateOf` reads the state from the
  page only where the page is the template filled with it.
- **J2.** The template is one `form` with method `post`. Its action is the address with the state
  as its query, its one field is the manifest, and its one submit control is a `button` of type
  `submit`.
- **J3.** For both destinations, each of these is refused:
  - each Table W row's pages;
  - every page earlier listed as unreadable;
  - the attack's four pages.

  The served page and its `span`-label variant pass. A page with an explicit url-encoding is not the
  template, so it is now refused, as Table W's "refuses every other page" gives.
- **J4.** A success answer must hold no `<form` at all, so a comment followed by the whole form
  fails. The opener's tests (G2) are unchanged.

### Receipts

Each row below is one `npm run mutation:receipt` run at `f727f401`, through the suite slot, the
receiver serving the attack's page. In every receipt the anchor was found 1 of 1, the restored run
passed, and every failure was an assertion. Each killed the two page tests, one per destination,
and `Table H: GET / gets the page`.

| Name | Mutation in the receiver's page | Status | Assertion |
|---|---|---|---|
| nbsp | a no-break space in place of the space before `method` | killed | "Table W, not the template: the page is not, character for character, the page the test writes for the given address, state and manifest" |
| misnested | `<span></form></span>` before the button | killed | the same |
| title | the form moved inside `title` | killed | the same |

## Final-pass fixes (K1–K2)

The final pass at `999d7b70` found G1, G3, G4 and J1–J4 met, and two faults left in this card's
tests. `5cbfe5f0` fixes both:
- **K1.** The page tests built the `span` variant by wrapping the served label again, and `stateOf`
  accepted only the plain label. So a receiver serving the `span` label Table W permits failed the
  file.
  - The tests now build both label variants from the page's plain label, and `stateOf` accepts
    either.
  - The served page and both variants pass throughout, and a label in two spans is still refused.
- **K2.** The refused-event rows that could not open read only `opened`. They now also require a
  reason that names the command, and keep the event assertions.

### Receipts

Each row below is one `npm run mutation:receipt` run at `5cbfe5f0`, through the suite slot, with
the judges' probe and the anchor found 1 of 1.

| Name | Fix | Mutation | Status | Result |
|---|---|---|---|---|
| k1-span | K1 | the receiver serving its label as `<span>Create the gate App on GitHub</span>` | survived, as meant | 47 of 47 tests in `test/confirmation.test.mjs` pass unmutated, mutated and restored |
| k2-reason | K2 | the opener's refused-event answer reduced to `opened` and the unrecorded events | killed | `Table B: on macOS, a refused event of the adapter's own answers …` fails on its assertion "the opener says why: undefined" |
