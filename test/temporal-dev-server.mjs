// ABOUTME: The shared test helper for Temporal: the host tier's global setup and teardown, which
// start and stop the run's one dev server from the `temporal` CLI on PATH and record both, and each
// test file's Namespace on it. Test-only.

import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { accessSync, appendFileSync, constants, readFileSync, rmSync, statSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { clientConnection, namespaceDescription } from '../src/substrate/temporal.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** The ports a Service on the owner's Mac listens on, the gRPC port and the Web UI's, which no test takes. */
const OWNER_PORTS = Object.freeze([7233, 8233]);

/**
 * The `temporal` CLI found on `path`, as the shell would find it: the first executable file of that
 * name, past any directory or file that is not one. Otherwise it throws naming it, and a host test
 * that needs the dev server then fails rather than skips (`ARCHITECTURE.md`, "Testing Temporal
 * components").
 */
export function temporalOnPath(path = process.env.PATH ?? '') {
  for (const directory of path.split(delimiter)) {
    if (directory === '') continue;
    const candidate = join(directory, 'temporal');
    try {
      if (!statSync(candidate).isFile()) continue;
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Not here; the next directory on PATH may hold it.
    }
  }
  throw new Error('the `temporal` CLI is not on PATH, so no Temporal dev server can start for this test (https://docs.temporal.io/cli)');
}

/** A loopback port the operating system reports free, by binding port 0 and closing it. */
function systemPort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port: chosen } = server.address();
      server.close(() => resolve(chosen));
    });
  });
}

/**
 * The first port `candidate` answers that is not one of `OWNER_PORTS`, asking again past each one
 * that is. `candidate` defaults to a loopback port the operating system reports free.
 */
export async function freePort(candidate = systemPort) {
  for (;;) {
    const port = await candidate();
    if (!OWNER_PORTS.includes(port)) return port;
  }
}

/** Whether any process is left in the process group `group`: signal 0 reaches one. */
function groupAlive(group) {
  try {
    process.kill(-group, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

/**
 * Whether anything the dev server at `address`, started in process group `group`, ran is still
 * there: a process left in the group, or a listener on its port. Answers what it found, or
 * `undefined` where nothing is left.
 */
async function serverLeft({ address, group }) {
  const [host, port] = [address.slice(0, address.lastIndexOf(':')), Number(address.slice(address.lastIndexOf(':') + 1))];
  const listening = await new Promise((resolve) => {
    const socket = connect({ host, port });
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
  });
  const found = [groupAlive(group) && `a process in group ${group}`, listening && `a listener on ${address}`].filter(Boolean);
  return found.length > 0 ? found.join(' and ') : undefined;
}

/**
 * Starts a dev server on a free loopback port, with an in-memory store, no Web UI, and each of
 * `namespaces` registered beside `default`, and settles once each Namespace describes.
 *
 * It answers `address`, the server's host and port; `temporal`, the CLI it ran; `group`, the
 * process group it started the server in, which it records; and `stop()`, which ends that group
 * and settles once the server has exited. `globalTeardown` calls `stop`. Should the process exit
 * first, the group is killed as it exits.
 */
async function startDevServer({ namespaces = [], path = process.env.PATH } = {}) {
  const temporal = temporalOnPath(path);
  const port = await freePort();
  const address = `127.0.0.1:${port}`;
  const args = ['server', 'start-dev', '--ip', '127.0.0.1', '--port', String(port), '--headless', '--log-level', 'error',
    ...namespaces.flatMap((namespace) => ['--namespace', namespace])];
  // The server sees the PATH its CLI was found on, and the account's environment besides.
  const server = spawn(temporal, args, { detached: true, env: { ...process.env, PATH: path }, stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      server.once('spawn', resolve);
      server.once('error', reject);
    });
  } catch (failure) {
    throw new Error(`the \`temporal\` CLI found at ${temporal} could not be started: ${failure.message}`);
  }
  const group = server.pid;
  // The run's ledger records every server started under it, nested runs' too, as each starts.
  const ledger = process.env.RIGGER_TEMPORAL_DEV_SERVER_LEDGER;
  if (ledger) appendFileSync(ledger, `${JSON.stringify({ group, address })}\n`);
  let stderr = '';
  server.stderr.setEncoding('utf8');
  server.stderr.on('data', (text) => { stderr += text; });
  const exited = new Promise((resolve) => server.once('exit', (code, signal) => resolve({ code, signal })));
  let ended;
  exited.then((how) => { ended = how; });
  const killAtExit = () => {
    try { process.kill(-group, 'SIGKILL'); } catch { /* the group has already gone */ }
  };
  process.once('exit', killAtExit);
  // The server holds no process open: a process that ends without stopping it kills it as it exits.
  server.unref();
  server.stderr.unref();

  const stop = async () => {
    server.ref();
    server.stderr.ref();
    if (groupAlive(group)) {
      try { process.kill(-group, 'SIGTERM'); } catch { /* the group has already gone */ }
    }
    await exited;
    killAtExit();
    process.removeListener('exit', killAtExit);
  };

  try {
    const connection = await clientConnection({ address, tls: false }, {}, {
      connect: (options) => import('@temporalio/client').then(({ Connection }) => Connection.connect({ ...options, connectTimeout: '30s' })),
    });
    try {
      for (const namespace of ['default', ...namespaces]) await namespaceDescription(connection, namespace);
    } finally {
      await connection.close();
    }
  } catch (failure) {
    await stop();
    throw new Error(`the Temporal dev server at ${address} did not become ready${ended ? `, and exited ${JSON.stringify(ended)}` : ''}: ${failure.message}\n${stderr}`);
  }
  return { address, port, group, temporal, stop };
}

/** The dev server this process started for the run, which `globalTeardown` stops. */
let runServer;

/** Writes one line of the run's record of its dev server to `proc`'s output, which the run keeps. */
function record(line, proc = process) {
  proc.stderr.write(`temporal dev server: ${line}\n`);
}

/**
 * The teardown's check, once it has stopped `server`: records to `proc`'s output whether anything
 * the server ran is left, whether any other server was started under the run, and which test files
 * read which address. `started` holds each server the run's ledger recorded, and `reads` each
 * file's read, as `{ group, address }` and `{ file, address }`. Where something is left, a second
 * server was started, or a file read another address, it fails the run by setting `proc`'s exit
 * code. A throw from `globalTeardown` would not report it.
 */
export async function teardownCheck(server, proc = process, { reads = [], started = [] } = {}) {
  const left = await serverLeft(server);
  if (left) {
    record(`stopped, but ${left} is left`, proc);
    proc.exitCode = 1;
  } else {
    record(`stopped at ${server.address}; no process left in group ${server.group}, and nothing listens there`, proc);
  }
  const others = started.filter(({ group }) => group !== server.group);
  if (others.length > 0) {
    const described = [];
    for (const other of others) described.push(`${other.address}, process group ${other.group}${(await serverLeft(other)) ? ', still running' : ''}`);
    record(`${others.length} more dev server${others.length === 1 ? ' was' : 's were'} started under this run, which has one: ${described.join('; ')}`, proc);
    proc.exitCode = 1;
  }
  const files = [...new Set(reads.map(({ file }) => file))].sort();
  const elsewhere = reads.filter(({ address }) => address !== server.address);
  if (elsewhere.length > 0) {
    record(`read by ${elsewhere.map(({ file, address }) => `${file} at ${address}`).join(', ')}, not at the run's ${server.address}`, proc);
    proc.exitCode = 1;
  } else {
    record(`${files.length} test file${files.length === 1 ? '' : 's'} read the run's ${server.address}: ${files.join(', ') || 'none'}`, proc);
  }
}

/** The JSON lines in `path`: each test file's read of the run's server, or each server started. */
function readsIn(path) {
  return readFileSync(path, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

/**
 * Whether the environment hands on a dev server that is running now: an enclosing host run's, in
 * its own process group, listening at its address. Anything else it hands on is stale.
 */
async function enclosingServer(variables) {
  const address = variables.RIGGER_TEMPORAL_DEV_SERVER;
  const group = Number(variables.RIGGER_TEMPORAL_DEV_SERVER_GROUP);
  if (!address || !Number.isInteger(group) || group <= 1 || !variables.RIGGER_TEMPORAL_DEV_SERVER_LEDGER) return false;
  return (await serverLeft({ address, group })) === `a process in group ${group} and a listener on ${address}`;
}

/**
 * `node --test`'s global setup, which `test/suite.sh` names for the host tier: one dev server for
 * the whole run, its address and group handed to every test file through the environment, with a
 * ledger of each server started under the run and a file each test file records its read in.
 *
 * A host run is one run however it nests: a host test that runs the host tier again, as several do,
 * runs it under an enclosing run whose server is live, and that inner run takes the enclosing
 * server, starting none and stopping none. Any other server, refusal or record the environment
 * hands on is stale, and the run clears it and owns a server of its own. A start that fails is
 * recorded rather than thrown, so that only the tests needing the server fail, each naming why, and
 * none is skipped.
 */
export async function globalSetup() {
  if (await enclosingServer(process.env)) return;
  for (const name of Object.keys(process.env)) if (name.startsWith('RIGGER_TEMPORAL_DEV_SERVER')) delete process.env[name];
  // Files of the run's own, which the teardown removes: each server started, and each file's read.
  const ledger = join(tmpdir(), `rigger-temporal-servers-${randomUUID()}.jsonl`);
  process.env.RIGGER_TEMPORAL_DEV_SERVER_LEDGER = ledger;
  try {
    runServer = await startDevServer();
    runServer.ledger = ledger;
    runServer.reads = join(tmpdir(), `rigger-temporal-reads-${randomUUID()}.jsonl`);
    process.env.RIGGER_TEMPORAL_DEV_SERVER = runServer.address;
    process.env.RIGGER_TEMPORAL_DEV_SERVER_GROUP = String(runServer.group);
    process.env.RIGGER_TEMPORAL_DEV_SERVER_READS = runServer.reads;
    record(`started at ${runServer.address}, process group ${runServer.group}; ready, the default Namespace describes`);
  } catch (failure) {
    process.env.RIGGER_TEMPORAL_DEV_SERVER_REFUSAL = failure.message;
    record(`did not start: ${failure.message}`);
  }
}

/** `node --test`'s global teardown: stops the run's dev server once every file has finished, then checks it. */
export async function globalTeardown() {
  if (!runServer) return;
  await runServer.stop();
  const [reads, started] = [runServer.reads, runServer.ledger].map((path) => {
    if (!path) return [];
    try {
      return readsIn(path);
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    } finally {
      rmSync(path, { force: true });
    }
  });
  await teardownCheck(runServer, process, { reads, started });
}

/**
 * The run's dev server, as `globalSetup` handed it on: its `address` and `group`. It throws what
 * the setup could not start, or that no setup ran, so a test needing the server fails naming why.
 */
export function runDevServer(variables = process.env) {
  if (variables.RIGGER_TEMPORAL_DEV_SERVER_REFUSAL) throw new Error(variables.RIGGER_TEMPORAL_DEV_SERVER_REFUSAL);
  const address = variables.RIGGER_TEMPORAL_DEV_SERVER;
  if (!address) throw new Error('no Temporal dev server serves this run: the host tier starts one through `--test-global-setup=test/temporal-dev-server.mjs`, which `npm run test:host` passes');
  return { address, group: Number(variables.RIGGER_TEMPORAL_DEV_SERVER_GROUP) };
}

/**
 * The name of the Namespace on `server` for the test file at `file`, a URL, and `suffix`, once the
 * run's record holds the file's read of `server`'s address, as the teardown checks it.
 */
export function namespaceRead(server, file, suffix) {
  const stem = basename(fileURLToPath(file)).replace(/(\.test)?\.mjs$/, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const reads = process.env.RIGGER_TEMPORAL_DEV_SERVER_READS;
  if (reads) appendFileSync(reads, `${JSON.stringify({ file: basename(fileURLToPath(file)), address: server.address })}\n`);
  return ['rigger', stem, suffix].filter(Boolean).join('-');
}

/**
 * Registers a Namespace on `server` for the test file at `file`, a URL, named for the file and
 * `suffix`, and answers its name once it describes. Each file isolates its work in its own
 * Namespaces on the run's one server.
 */
export async function fileNamespace(server, file, suffix) {
  const namespace = namespaceRead(server, file, suffix);
  const connection = await clientConnection({ address: server.address, tls: false }, {});
  try {
    await connection.workflowService.registerNamespace({ namespace, workflowExecutionRetentionPeriod: { seconds: 86_400 } });
    await namespaceDescription(connection, namespace);
  } finally {
    await connection.close();
  }
  return namespace;
}

/**
 * The id the `temporal` CLI reads for `namespace` on the dev server at `address`, the Service's own
 * answer and no copy of Rigger's, with no profile or variable of the account's in its way. It
 * throws with what the CLI printed where the CLI reads none.
 */
export function cliNamespaceId(namespace, address) {
  const ran = spawnSync(temporalOnPath(), ['operator', 'namespace', 'describe', '--address', address, '--namespace', namespace, '--output', 'json'], {
    encoding: 'utf8', env: { PATH: process.env.PATH, HOME: temporaryDirectory('rigger-temporal-cli-home-') },
  });
  if (ran.status !== 0) throw new Error(`the temporal CLI read no Namespace ${namespace} at ${address}: ${ran.stderr}`);
  return JSON.parse(ran.stdout).namespaceInfo.id;
}

/** What the `temporal` CLI answers `args` with at `address`, in `namespace`: a client of its own, in a process of its own. */
export function temporalCli(address, namespace, ...args) {
  const ran = spawnSync(temporalOnPath(), [...args, '--address', address, '--namespace', namespace], {
    encoding: 'utf8', env: { PATH: process.env.PATH, HOME: temporaryDirectory('rigger-temporal-cli-home-') },
  });
  if (ran.status !== 0) throw new Error(`temporal ${args.join(' ')} failed: ${ran.stderr}`);
  return ran.stdout;
}
