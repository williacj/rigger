ABOUTME: Journal entry for card #1598: what building the Temporal connection, its config key and the
shared dev server helper taught.

# The Temporal connection and the `temporal` key

**The client cannot reach an address that names an IP over TLS without a name to send.**
Measured on Node 26.13.0 with `@temporalio/client` 1.27.0 and `@grpc/grpc-js` 1.14.7, the latest
release on 2026-12-08. Without an override, grpc-js sets the TLS `servername` to the address's
literal host (`build/src/channel-credentials.js`, `getConnectionOptions`), and Node 26 throws
`ERR_INVALID_ARG_VALUE` for an IP there. The connection reports only "Failed to connect before the
deadline". The worker's `NativeConnection` sends no IP and verifies an IP SAN. So a certificate
naming `IP:127.0.0.1`, dialled at `127.0.0.1` with no `serverName`, fails for the client. The SDK
can check another name (`verificationServerNames`) only beside a CA file, and every route through
it sends some name as SNI. The coordinator chose that Rigger invents no name: `R-CONFIG-22`, which
#1605 pins, refuses an IP address over TLS without `serverName`, and Table C shows the loopback IP
with `serverName` reaching.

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

**The run's own setup and teardown prove the server's lifecycle.** No test file starts a second
server while the run's is live (#1605's design review). The setup writes a line to the run's
output once the server is ready, and the teardown writes one once it has stopped the server and
found no process in its group and nothing listening on its port. Where something is left, the
teardown says so and sets the run's exit code (`teardownCheck`): a throw from `globalTeardown` fails the run on Node
26.13.0, but its message is not printed and the teardown runs a second time, measured on
2026-12-08 with a two-line setup module. A host test hands that same check the run's server while
it still runs, and sees it record the server as left and set the exit code of the run it was handed.

**A run owns its server, and records who read it.** Round 2 showed a run that inherited a server's
variables skipped its own setup, so a probe could pass on an address it never started. The setup
then cleared every inherited server variable and started its own. Each file that takes a Namespace
records the address it read, and the teardown writes which files read the run's address, failing
the run where one read another. The probes the host tests still run start no server: one has no
`temporal` on `PATH`, and one finds only a candidate that cannot be started.

**Clearing everything leaked servers.** Several host tests run the host tier again, and each nested
run, clearing what it inherited, started a server of its own. A nested runner killed before its
global teardown, as a timeout kills it, left its detached server running: the coordinator found 8
after one full host run. Each server started under a run now goes into the run's ledger as it
starts, and the teardown fails the run on any beyond its own. That check was red at the old setup,
which started 29 more under one run of two files. A nested run now takes the enclosing run's server
where that server is live, starting and stopping none, and clears only what is stale.

**The helper's tests have a file of their own.** `test/temporal-dev-server-host.test.mjs` holds the
helper's own tests, and takes a Namespace on the run's server, so a real host run has two files
reading one address, which its teardown records.

**Rigger's first runtime dependencies.** `package.json`'s `dependencies` were empty before this
card, and are now exactly `@temporalio/client` and `@temporalio/worker`, each at `1.27.0`. Two
tests asserted there were none, and change with them:

- `test/in-process-fixtures-host.test.mjs` now expects exactly the two packages at that version.
- `test/installed-rigger.mjs`'s `installFromTarball` now installs them offline, from a consumer
  lockfile built from the checkout's own.

**OpenSSL spells one TLS alert differently across Node releases.** The macOS smoke job on Node
26.14.0 reported the worker's bad-certificate alert as `ERR_SSL_SSL/TLS_ALERT_BAD_CERTIFICATE`,
where Node 26.13.0 here reports `ERR_SSL_TLS_ALERT_BAD_CERTIFICATE`. The host tests now match the
alert by its name after `_ALERT_`, so either spelling of the same alert passes and a different
alert still fails.

**The host run, quoted.** `npm run test:host -- test/temporal-connection-host.test.mjs
test/temporal-dev-server-host.test.mjs`, the host tier limited to this card's two host test files,
through `suite-slot.sh`, on macOS with Node 26.13.0, 2026-12-13, at commit `296cbf07`, exit 0. This
entry's own commit changes only this file, so `src/`, `test/` and `package.json` are those the run
tested.
The first line and the last two are the run's own global setup and teardown recording its one dev
server and the two files that read it:

```
temporal dev server: started at 127.0.0.1:53143, process group 66753; ready, the default Namespace describes
ℹ tests 14
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
temporal dev server: stopped at 127.0.0.1:53143; no process left in group 66753, and nothing listens there
temporal dev server: 2 test files read the run's 127.0.0.1:53143: temporal-connection-host.test.mjs, temporal-dev-server-host.test.mjs
```

Two whole-tier host runs at `0e1951e5` on the same host each failed tests outside this card's files,
a different set each time: six in `test/provider-claude-live.test.mjs` and
`test/provider-codex-host.test.mjs`, which passed when run alone, then three in
`test/restart-kill.test.mjs`. This card's 14 host tests passed in both.

**The deterministic run, quoted.** The pre-commit hook's `npm test` run, inside `suite-slot.sh`, on
the tree of merge commit `296cbf07`, on the same host, 2026-12-13, exit 0. `test/loop.test.mjs`
passed within it. The hook's first run on that tree failed three tests in `test/loop.test.mjs`, J16
and the continuing-maker and held second-world tests, none of them this card's, while three other
suite runs queued behind it; the second run, quoted here, passed:

```
ℹ tests 6854
ℹ pass 6852
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
```
