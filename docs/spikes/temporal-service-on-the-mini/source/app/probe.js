// ABOUTME: The probe: calls the frontend's GetSystemInfo every PROBE_MS and logs each call's result with its UTC time.
const { Connection, Client } = require('@temporalio/client');
const { utc, recordSelf, ADDRESS, NAMESPACE, tls } = require('./common');
const PROBE_MS = Number(process.env.PROBE_MS || 500);
recordSelf('start', `probe interval=${PROBE_MS}ms`);
(async () => {
  const connection = await Connection.connect({ address: ADDRESS, tls: tls(), connectTimeout: 1000,
    channelArgs: { 'grpc.initial_reconnect_backoff_ms': 200, 'grpc.max_reconnect_backoff_ms': 1000, 'grpc.min_reconnect_backoff_ms': 200 } });
  const client = new Client({ connection, namespace: NAMESPACE, identity: '1463-probe@laptop' });
  let last = null;
  for (;;) {
    const t0 = Date.now();
    let res;
    try {
      await connection.withDeadline(t0 + 1000, () => client.workflowService.getSystemInfo({}));
      res = 'ok';
    } catch (e) { res = `err\t${e.code ?? ''}\t${String(e.details || e.message).slice(0, 120)}`; }
    const t1 = Date.now();
    console.log(`${utc(t0)}\t${utc(t1)}\t${res}${last !== null && (last === 'ok') !== (res === 'ok') ? '\tCHANGE' : ''}`);
    last = res === 'ok' ? 'ok' : 'err';
    await new Promise((r) => setTimeout(r, Math.max(0, PROBE_MS - (t1 - t0))));
  }
})().catch((e) => { console.log(`${utc()}\tprobe failed\t${e && e.stack}`); recordSelf('exit', `error ${e && e.message}`); process.exit(1); });
