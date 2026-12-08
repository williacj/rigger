ABOUTME: Journal entry for card #1598: what building the Temporal connection, its config key and the
shared dev server helper taught.

# The Temporal connection and the `temporal` key

**The client refuses TLS to an address that names an IP.** Measured on Node 26.13.0 with
`@temporalio/client` 1.27.0 (grpc-js 1.14.7), 2026-12-07: `Connection.connect` with
`address: '127.0.0.1:<port>'` and any TLS form fails every attempt with
`ERR_INVALID_ARG_VALUE: Setting the TLS ServerName to an IP address is not permitted`, and reports
only "Failed to connect before the deadline". The worker's `NativeConnection` does not. The host
tests therefore name their TLS endpoint `localhost`. A consumer whose Service is reached by IP over
TLS needs `serverName`; a local Service on `127.0.0.1` runs without TLS and is unaffected.

**A refused handshake looks like a deadline to the client.** grpc-js retries a failed handshake
until `connectTimeout`, 10 s by default, so each refusal row of Table C costs about 10 s. The
tests tell a handshake refusal from any other failure by the endpoint's count of completed
handshakes, not by the client's message.

**The deterministic tier cannot hold the start refusal as a spawned bin.** `D29` rule 3 admits
only `git` and `tar`, so Table R's tests call `run` and `once` in-process, with a forge that
records and refuses every call; an empty record is the proof that nothing was claimed. A refused
start writes no event at all, so the event record holds neither secret by holding nothing.

**The network guard refused every package import by design.** N1 admitted only built-ins, and the
card's grant allowed entries only in three lists. The adapter's two imports are admitted by new
lines that match each reviewed import declaration exactly, in the adapter alone; every other
naming of the packages still falls to N1 at its module and line.

**A dependency changes the offline install.** With runtime dependencies, `npm install --offline`
of the tarball needs packuments a fresh cache lacks. The test installer now writes the consumer a
lockfile from the checkout's own, and runs `npm ci --offline` against the account's npm cache,
which holds each tarball by integrity once the checkout is installed.

**Every `.mjs` under `test/` is a test file to `node --test`.** A child test file the host tests
ran, kept in `test/`, ran on its own in the deterministic tier and started a dev server there. The
host test now writes that file to a temporary directory at run time. The same run showed that a
start's git question, asked through `doctor`'s `asked`, arms L0's deadline, so the start tests
answer git synchronously, as `test/once.test.mjs` does.

**One dev server per run, through `node --test`'s global setup.** The owner's testing ruling
(item 3 at 1453#7461934114) asks for one dev server per test run, isolated per file. Node 24's
`--test-global-setup` runs once in the runner's own process, and each test file's process inherits
the environment it sets, measured on Node 26.13.0 on 2026-12-08. `test/suite.sh` passes it for the
host tier, so the helper hands every file the run's address, and each file registers Namespaces
named for itself. A setup that cannot start the server records why, rather than throwing, so only
the tests that need the server fail.
