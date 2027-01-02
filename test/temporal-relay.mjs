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
 */
export async function temporalRelay(target) {
  const at = target.lastIndexOf(':');
  const [host, port] = [target.slice(0, at), Number(target.slice(at + 1))];
  const open = new Set();
  const held = new Set();
  const state = { mode: 'passing', refused: 0, withheld: 0 };
  // When each response message the Service sent came through, so a test sees a try the Service
  // answered apart from anything Rigger records of it.
  state.answered = [];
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
    upstream.on('error', () => client.destroy());
    const pair = { client, upstream };
    open.add(pair);
    client.on('close', () => { open.delete(pair); upstream.destroy(); });
    upstream.on('close', () => { open.delete(pair); client.destroy(); });
    client.pipe(upstream);
    upstream.pipe(client);
    upstream.on('data', responses(() => state.answered.push(Date.now())));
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
      for (const socket of held) socket.destroy();
    },
    close: () => new Promise((resolve) => {
      for (const { client, upstream } of open) { client.destroy(); upstream.destroy(); }
      for (const socket of held) socket.destroy();
      server.close(() => resolve());
    }),
  };
}

/** Reads the bytes a server sends over HTTP/2 (RFC 9113, 4.1), calling `seen` for each DATA frame, type 0, that carries some. */
function responses(seen) {
  let kept = Buffer.alloc(0);
  return (bytes) => {
    kept = Buffer.concat([kept, bytes]);
    while (kept.length >= 9 && kept.length >= 9 + kept.readUIntBE(0, 3)) {
      const length = kept.readUIntBE(0, 3);
      if (kept[3] === 0 && length > 0) seen();
      kept = kept.subarray(9 + length);
    }
  };
}
