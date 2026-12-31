ABOUTME: Card #1617 adds `rigger doctor`'s checks of the Temporal Service, the Namespace and `RiggerStep`, under R-CONFIG-21.

# doctor reads the Service through a worker's connection

[Card #1617](https://github.com/williacj/rigger/issues/1617) has `rigger doctor` report whether it
reaches the configured Temporal Service, whether the Service holds the Namespace, and whether the
Namespace registers `RiggerStep`. Each check reads through the one before it, so a failure ends the
Temporal lines there.

The checks open a worker's connection, not a client's. Measured on 2026-12-22 with SDK 1.27.0, a
client's connection to nothing listening, to a host that does not resolve, or to TLS that fails
waited its 10-second connect deadline and then said only "Failed to connect before the deadline".
The worker's connection failed within milliseconds and named the cause: the refused TCP connect,
the DNS failure, or the certificate's unknown issuer. The card asks for the connection's reason and
for the handshake's refusal, and only the worker's connection gives either.

`doctor` gains a fourth verdict, unknown, for a Service that refuses to list search attributes with
`PERMISSION_DENIED` or `UNIMPLEMENTED`. Unknown leaves the exit status as it is, as `R-CONFIG-21`
says. `UNAVAILABLE` and `DEADLINE_EXCEEDED` mean the list was never answered, so the check fails.

The verb list places "Temporal Service" after "config", so the line still ends with "admission,
launchd job" and the launchd steps' test holds unchanged.

`src/cli/doctor.mjs` does not import the Temporal adapter. `scripts/gate-check.mjs` imports
`doctor.mjs`, and the self-hosting workflow runs that script from a tree with no dependency
installed. The first draft imported the adapter there, and `test/gate-closure.test.mjs` failed on
the three bare `@temporalio` imports it pulled into the gate's closure. The `doctor` verb in
`src/cli/verbs.mjs` now hands the adapter in.

Both round 1 judges found that a refusal repeating the API key reached the report: the SDK carries
the Service's message into its error, and `printable` escapes controls but keeps the key. Every
failure the Temporal checks print now has each copy of the key replaced by the variable's name.
They also found that S4c and S4d took any text after "could not be reached:", so each now matches
the cause family the real connection reports.

The round 2 reviewer found the replacement ran after `wentWrong` had trimmed the text, so a key
ending in whitespace lost that space, the search for the exact key missed, and the report printed
the rest. The key is now replaced in the raw text before any trimming, and so are its trimmed form
and each of its lines.
