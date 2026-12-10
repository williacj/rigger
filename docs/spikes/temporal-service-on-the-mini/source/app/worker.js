// ABOUTME: The spike's only worker, on the laptop, with an explicit identity, logging the SDK's own log lines.
const path = require('path');
const { NativeConnection, Worker, Runtime, DefaultLogger } = require('@temporalio/worker');
const { utc, recordSelf, ADDRESS, NAMESPACE, TASK_QUEUE, tls } = require('./common');
const activities = require('./activities');
recordSelf('start', 'worker');
Runtime.install({
  logger: new DefaultLogger('INFO', (e) => console.log(`${utc(Number(e.timestampNanos / 1000000n))}\t${e.level}\t${e.message}\t${JSON.stringify(e.meta || {})}`)),
  telemetryOptions: { logging: { filter: 'INFO', forward: {} } },
});
(async () => {
  const connection = await NativeConnection.connect({ address: ADDRESS, tls: tls() });
  const worker = await Worker.create({ connection, namespace: NAMESPACE, taskQueue: TASK_QUEUE, identity: '1463-worker@laptop',
    workflowsPath: path.join(__dirname, 'workflows.js'), activities });
  console.log(`${utc()}\tSPIKE\tworker running`);
  await worker.run();
  recordSelf('exit', 'worker.run returned');
  await connection.close();
  process.exit(0);
})().catch((e) => { console.log(`${utc()}\tSPIKE\tworker failed\t${e && e.stack}`); recordSelf('exit', `error ${e && e.message}`); process.exit(1); });
