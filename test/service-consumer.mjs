// ABOUTME: A host test's `temporal` key: the run's dev server and a Namespace of the test file's own,
// with `RiggerStep` registered in it, so `rigger run` and `rigger once` claim each card there (#2043's grant).

import { Client } from '@temporalio/client';
import { clientConnection } from '../src/substrate/temporal.mjs';
import { fileNamespace, namespaceRead, runDevServer, temporalCli } from './temporal-dev-server.mjs';

let made = 0;

/**
 * The `temporal` key naming the run's dev server and a Namespace of the test file at `file`, a URL,
 * new at each call so that no claim of an earlier test is open in it. `RiggerStep` is registered
 * there, as the Service's job registers it for each repository's Namespace.
 */
export async function serviceTemporal(file) {
  const server = runDevServer();
  const namespace = await fileNamespace(server, file, `${process.pid}-${made += 1}`);
  const connection = await clientConnection({ address: server.address, tls: false }, {});
  try {
    await connection.operatorService.addSearchAttributes({ namespace, searchAttributes: { RiggerStep: 2 } });
  } finally {
    await connection.close();
  }
  return { address: server.address, namespace, tls: false };
}

/**
 * The `temporal` key `serviceTemporal` gives, made by the `temporal` CLI and so answered at once,
 * for a test whose configuration is built where nothing is awaited.
 */
export function serviceTemporalNow(file) {
  const server = runDevServer();
  const namespace = namespaceRead(server, file, `${process.pid}-${made += 1}`);
  temporalCli(server.address, namespace, 'operator', 'namespace', 'create');
  temporalCli(server.address, namespace, 'operator', 'search-attribute', 'create', '--name', 'RiggerStep', '--type', 'Keyword');
  return { address: server.address, namespace, tls: false };
}

/** `settings` with the `temporal` key `serviceTemporal` gives for `file`. */
export const onService = async (settings, file) => ({ ...settings, temporal: await serviceTemporal(file) });

/**
 * What `read` answers, given a Temporal client in the Namespace `temporal` names, a client of the
 * test's own and none of Rigger's; the connection is closed once `read` settles.
 */
export async function onClient(temporal, read) {
  const connection = await clientConnection({ address: temporal.address, tls: false }, {});
  try {
    return await read(new Client({ connection, namespace: temporal.namespace }));
  } finally {
    await connection.close();
  }
}

/** The runs of `workflowId` in the Namespace `temporal` names, oldest first, each as its execution's description. */
export const runsOf = (temporal, workflowId) => onClient(temporal, async (client) => {
  const runs = [];
  for await (const each of client.workflow.list({ query: `WorkflowId = '${workflowId}'` })) runs.push(each);
  return runs.sort((a, b) => a.startTime - b.startTime);
});

/** The events of `workflowId`'s run `runId`, its latest where none is named, in the Namespace `temporal` names. */
export const historyOf = (temporal, workflowId, runId) => onClient(temporal, async (client) => (await client.workflow.getHandle(workflowId, runId).fetchHistory()).events);
