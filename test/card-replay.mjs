// ABOUTME: Replays workflow histories against one workflow bundle, in a process of its own, as a
// worker replays them: run with the bundle's code file, the failure converter's path and a JSON file
// holding the histories, `[{ workflowId, history }]`, each history's protobuf encoding in base64.
// For each history it prints a line, `replayed` and JSON holding its workflow and run ids and the
// replay's error message or null, among whatever the SDK logs. The test runner also runs this
// file, with no argument, and then it does nothing.

import { readFileSync } from 'node:fs';

import proto from '@temporalio/proto';
import { Worker } from '@temporalio/worker';

if (process.argv[2] !== undefined) {
  const [codePath, failureConverterPath, histories] = process.argv.slice(2);
  const replaying = Worker.runReplayHistories({ workflowBundle: { codePath }, dataConverter: { failureConverterPath } }, JSON.parse(readFileSync(histories, 'utf8'))
    .map(({ workflowId, history }) => ({ workflowId, history: proto.temporal.api.history.v1.History.decode(Buffer.from(history, 'base64')) })));
  for await (const result of replaying) process.stdout.write(`replayed ${JSON.stringify({ workflowId: result.workflowId, runId: result.runId, error: result.error?.message ?? null })}\n`);
}
