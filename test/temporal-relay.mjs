// ABOUTME: A TCP relay a host test puts between a worker and the run's dev server, to cut the
// worker off: passing, refusing each connection, or holding each and passing nothing. Test-only.

import { connect, createServer } from 'node:net';

/**
 * A relay to `target`, a `host:port`, listening on a loopback port the operating system gives, and
 * passing every byte both ways until the test says otherwise. Its `address` is what the worker
 * connects to.
 *
 * - `refuse()` closes each connection open through it, and each new one as it is accepted;
 * - `hold()` stops passing bytes on each connection open through it, and accepts each new one and
 *   passes nothing on it;
 * - `pass()` closes what it held, and passes each new connection again.
 *
 * `refused` counts the connections it closed while refusing, and `withheld` the bytes a held
 * connection sent it that it never passed on, so a test shows the worker's calls did not get through.
 * `reconnected` is when the first connection since the last `pass()` was passed, by the host's clock.
 */
export async function temporalRelay(target) {
  const at = target.lastIndexOf(':');
  const [host, port] = [target.slice(0, at), Number(target.slice(at + 1))];
  const open = new Set();
  const held = new Set();
  const state = { mode: 'passing', refused: 0, withheld: 0 };
  const withhold = (socket) => {
    held.add(socket);
    socket.on('data', (bytes) => { state.withheld += bytes.length; });
    // A socket a pipe left paused flows again, so each byte it holds is counted and passed nowhere.
    socket.resume();
    socket.on('error', () => {});
    socket.on('close', () => held.delete(socket));
  };
  const server = createServer((client) => {
    client.on('error', () => {});
    if (state.mode === 'refusing') {
      state.refused += 1;
      client.destroy();
      return;
    }
    if (state.mode === 'holding') {
      withhold(client);
      return;
    }
    const upstream = connect(port, host);
    state.reconnected ??= Date.now();
    upstream.on('error', () => client.destroy());
    const pair = { client, upstream };
    open.add(pair);
    client.on('close', () => { open.delete(pair); upstream.destroy(); });
    upstream.on('close', () => { open.delete(pair); client.destroy(); });
    client.pipe(upstream);
    upstream.pipe(client);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return {
    address: `127.0.0.1:${server.address().port}`,
    state,
    refuse() {
      state.mode = 'refusing';
      for (const { client, upstream } of open) { client.destroy(); upstream.destroy(); }
      for (const socket of held) socket.destroy();
    },
    hold() {
      state.mode = 'holding';
      for (const pair of open) {
        open.delete(pair);
        pair.client.unpipe(pair.upstream);
        pair.upstream.unpipe(pair.client);
        pair.upstream.pause();
        withhold(pair.client);
      }
    },
    pass() {
      state.mode = 'passing';
      state.reconnected = undefined;
      for (const socket of held) socket.destroy();
    },
    close: () => new Promise((resolve) => {
      for (const { client, upstream } of open) { client.destroy(); upstream.destroy(); }
      for (const socket of held) socket.destroy();
      server.close(() => resolve());
    }),
  };
}
