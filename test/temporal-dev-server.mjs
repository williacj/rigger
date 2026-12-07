// ABOUTME: The shared test helper that starts a Temporal dev server from the `temporal` CLI on PATH,
// on a free loopback port it chooses with an in-memory store, and stops it. Test-only.

import { spawn } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { createServer } from 'node:net';
import { delimiter, join } from 'node:path';

import { clientConnection, namespaceDescription } from '../src/substrate/temporal.mjs';

/** The ports a Service on the owner's Mac listens on, the gRPC port and the Web UI's, which no test takes. */
export const OWNER_PORTS = Object.freeze([7233, 8233]);

/**
 * The `temporal` CLI found on `path`, as the shell would find it, or a throw naming it. A host test
 * that needs the dev server then fails rather than skips (`ARCHITECTURE.md`, "Testing Temporal
 * components").
 */
export function temporalOnPath(path = process.env.PATH ?? '') {
  for (const directory of path.split(delimiter)) {
    if (directory === '') continue;
    const candidate = join(directory, 'temporal');
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Not here; the next directory on PATH may hold it.
    }
  }
  throw new Error('the `temporal` CLI is not on PATH, so no Temporal dev server can start for this test (https://docs.temporal.io/cli)');
}

/** A loopback port the operating system reports free, never one of `OWNER_PORTS`. */
async function freePort() {
  for (;;) {
    const port = await new Promise((resolve, reject) => {
      const server = createServer();
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        const { port: chosen } = server.address();
        server.close(() => resolve(chosen));
      });
    });
    if (!OWNER_PORTS.includes(port)) return port;
  }
}

/** Whether any process is left in the process group `group`: signal 0 reaches one. */
export function groupAlive(group) {
  try {
    process.kill(-group, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

/**
 * Starts a dev server on a free loopback port, with an in-memory store, no Web UI, and each of
 * `namespaces` registered beside `default`, and settles once each Namespace describes.
 *
 * It answers `address`, the server's host and port; `temporal`, the CLI it ran; `group`, the process group it started the
 * server in, which it records; and `stop()`, which ends that group and settles once the server
 * has exited. A test registers `stop` with its file's `after`. Should the test file's process exit
 * first, the group is killed as it exits.
 */
export async function startDevServer({ namespaces = [], path = process.env.PATH } = {}) {
  const temporal = temporalOnPath(path);
  const port = await freePort();
  const address = `127.0.0.1:${port}`;
  const args = ['server', 'start-dev', '--ip', '127.0.0.1', '--port', String(port), '--headless', '--log-level', 'error',
    ...namespaces.flatMap((namespace) => ['--namespace', namespace])];
  // The server sees the PATH its CLI was found on, and the account's environment besides.
  const server = spawn(temporal, args, { detached: true, env: { ...process.env, PATH: path }, stdio: ['ignore', 'ignore', 'pipe'] });
  const group = server.pid;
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
  // The server holds no test file open: a file that never stops it ends, and its exit kills it.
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
