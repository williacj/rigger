// ABOUTME: L0's Temporal adapter, the one module that reaches the Temporal Service: what the
// `temporal` key's API key and TLS files hold at a start, the client's and the worker's connection,
// a worker with the identity it polls under and its heartbeat throttle, whether the Service still
// awaits an activity, whether a worker's connection reaches the Service, and the Namespace's
// description and search attributes `doctor` reads.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rootCertificates } from 'node:tls';

import { Connection } from '@temporalio/client';
import { NativeConnection } from '@temporalio/worker';
import { bundleWorkflowCode, Runtime, Worker } from '@temporalio/worker';

import { LEAST_HEARTBEAT_INTERVAL } from '../config/validate.mjs';

/** The files a `temporal.tls` object may name, each by the key naming it and what it holds. */
const FILES = [['caFile', 'ca'], ['certFile', 'cert'], ['keyFile', 'key']];

/**
 * What a start reads for `temporal`: the API key in the variable `apiKeyEnv` names, and each file
 * `tls` names, a relative path taken from `root`, the consumer's top level (`R-CONFIG-24`).
 *
 * It answers `refusals`, one for each variable or file it could not read, naming the key and the
 * variable or the path and never what either holds, and `credentials`, what it read.
 */
export function readCredentials(temporal, { root, variables = process.env }) {
  const refusals = [];
  const credentials = {};
  if (temporal.apiKeyEnv !== undefined) {
    const name = temporal.apiKeyEnv;
    const value = Object.hasOwn(variables, name) ? variables[name] : undefined;
    if (value === undefined) refusals.push(`\`temporal.apiKeyEnv\` names the variable ${name}, which is unset`);
    else if (value === '') refusals.push(`\`temporal.apiKeyEnv\` names the variable ${name}, which is empty`);
    else credentials.apiKey = value;
  }
  const { tls } = temporal;
  if (tls !== null && typeof tls === 'object') {
    for (const [key, held] of FILES) {
      if (!Object.hasOwn(tls, key)) continue;
      const path = resolve(root, String(tls[key]));
      try {
        credentials[held] = readFileSync(path);
      } catch (failure) {
        refusals.push(`\`temporal.tls.${key}\` names ${path}, which cannot be read (${failure.code ?? 'unknown'})`);
      }
    }
  }
  return { refusals, credentials };
}

/**
 * The certificate authorities Rigger's runtime trusts by default: Node's bundled store, which
 * `R-CONFIG-17` names for TLS without `caFile`. Handed to the SDK explicitly, because the worker's
 * connection, given none, would read the host's own store instead.
 */
const BUILT_IN_AUTHORITIES = Buffer.from(rootCertificates.join('\n'));

/**
 * What a connection is opened with, as the SDK spells it: the address, TLS in the form
 * `R-CONFIG-17`'s table gives, and the API key where `apiKeyEnv` names one (`R-CONFIG-19`).
 */
export function connectionOptions(temporal, credentials) {
  const options = { address: temporal.address, tls: temporal.tls };
  if (temporal.tls === true || (temporal.tls !== null && typeof temporal.tls === 'object')) {
    const tls = { serverRootCACertificate: credentials.ca ?? BUILT_IN_AUTHORITIES };
    if (credentials.cert !== undefined && credentials.key !== undefined) tls.clientCertPair = { crt: credentials.cert, key: credentials.key };
    if (temporal.tls.serverName !== undefined) tls.serverNameOverride = temporal.tls.serverName;
    options.tls = tls;
  }
  if (credentials.apiKey !== undefined) options.apiKey = credentials.apiKey;
  return options;
}

/** The client's connection to the Service. `connect` stands in for the SDK's own where a test hands one. */
export const clientConnection = (temporal, credentials, { connect = (options) => Connection.connect(options) } = {}) => connect(connectionOptions(temporal, credentials));

let runtime;

/**
 * Opens a worker's connection under Temporal's runtime, which the SDK holds one of for the process
 * and makes at the first connection. Rigger installs it before that, handling no signal, which
 * L0's exit cleanup does, and with no worker heartbeat, which sends the Service the host's name and
 * the process's id (`ARCHITECTURE.md`, boundary rule 2 and "The workers"). The SDK keeps the options
 * for each runtime it makes later.
 */
const nativeConnection = async (options) => {
  runtime ??= Runtime.install({ shutdownSignals: [], workerHeartbeatInterval: 0 });
  return NativeConnection.connect(options);
};

/** The worker's connection to the Service, which a worker polls through. */
export const workerConnection = (temporal, credentials, { connect = nativeConnection } = {}) => connect(connectionOptions(temporal, credentials));

/**
 * The configured Namespace's description, read through `connection`, as plain data: its name and
 * its id. The Service's answer enters Rigger here, so nothing else of it is handed on.
 */
export async function namespaceDescription(connection, namespace) {
  const answer = await connection.workflowService.describeNamespace({ namespace });
  const { name, id } = answer?.namespaceInfo ?? {};
  if (typeof name !== 'string' || typeof id !== 'string') throw new Error(`the Temporal Service described the Namespace ${namespace} with no name or id`);
  return { name, id };
}

/**
 * The names of the search attributes the Namespace registers beyond the Service's own, read
 * through `connection`. The Service's answer enters Rigger here, so nothing else of it is handed on.
 */
export async function customSearchAttributes(connection, namespace) {
  const answer = await connection.operatorService.listSearchAttributes({ namespace });
  return Object.keys(answer?.customAttributes ?? {});
}

/** The gRPC statuses the Service's refusals carry that a caller tells apart, by code, named as gRPC names them. */
const STATUSES = { 4: 'DEADLINE_EXCEEDED', 5: 'NOT_FOUND', 7: 'PERMISSION_DENIED', 12: 'UNIMPLEMENTED', 14: 'UNAVAILABLE', 16: 'UNAUTHENTICATED' };

/** The name of the gRPC status a failure from the Service carries, or undefined where it carries none of `STATUSES`. */
export const statusOf = (failure) => STATUSES[failure?.code];

/** Rigger's package version, as its manifest states it. */
const { version } = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../package.json'), 'utf8'));

/** The bundle of the workflow code at `workflowsPath`, an absolute path, as a worker loads it. */
export const workflowBundle = (workflowsPath) => bundleWorkflowCode({ workflowsPath });

/** The identity of a worker that loads `bundle`: `rigger-<version>-<code hash>`, the hash the bundle's own. */
export const workerIdentity = (bundle) => `rigger-${version}-${createHash('sha256').update(bundle.code).digest('hex')}`;

/**
 * A worker polling `taskQueue` in `namespace` through `connection`, the worker's, that runs the
 * workflows `bundle` holds and `activities`, under the bundle's identity. The SDK's heartbeat
 * throttle, fixed at the worker's start, is the least interval the configuration admits, so it
 * never holds back a heartbeat a dispatch's own timer sends (`D40` rule 6).
 */
export const temporalWorker = (connection, { namespace, taskQueue, bundle, activities }) => Worker.create({
  connection, namespace, taskQueue, activities, workflowBundle: bundle, identity: workerIdentity(bundle),
  maxHeartbeatThrottleInterval: LEAST_HEARTBEAT_INTERVAL, defaultHeartbeatThrottleInterval: LEAST_HEARTBEAT_INTERVAL,
});

/** How long a read of an activity's standing waits for the Service, in milliseconds. A judgment: a reachable Service answers in far less. */
const DESCRIBE_TIMEOUT = 5_000;

/** The gRPC statuses of a call the Service never answered (DEADLINE_EXCEEDED, UNAVAILABLE), and of a run it holds no more (NOT_FOUND). */
const UNANSWERED = [4, 14];
const NOT_FOUND = 5;

/** The names of the gRPC statuses of a call the Service never answered, as `statusOf` names them. */
export const UNANSWERED_STATUSES = UNANSWERED.map((code) => STATUSES[code]);

/** The Service's status of a run that has not closed, WORKFLOW_EXECUTION_STATUS_RUNNING. */
const RUNNING = 1;

/**
 * Whether the Service still awaits activity `activityId` of run `runId` of `workflowId`, read
 * through `connection`, the client's: false once the run has closed, however it closed, or the
 * Service has ended the activity, and undefined where the Service did not answer. `now` is the clock
 * the read's deadline is set by.
 */
export async function activityAwaited(connection, { namespace, workflowId, runId, activityId, now = Date.now }) {
  try {
    const described = await connection.withDeadline(now() + DESCRIBE_TIMEOUT, () => connection.workflowService.describeWorkflowExecution({ namespace, execution: { workflowId, runId } }));
    return described.workflowExecutionInfo?.status === RUNNING && (described.pendingActivities ?? []).some((pending) => pending.activityId === activityId);
  } catch (failure) {
    if (UNANSWERED.includes(failure.code)) return undefined;
    if (failure.code === NOT_FOUND) return false;
    throw failure;
  }
}

/**
 * Whether `connection`, a worker's, reaches the Service within `limit` milliseconds: true where its
 * read of the Service's system information answers by then, a confirmed contact, and false where it
 * fails or does not ("When a worker loses the Service"). `now` is the clock the deadline is set by.
 */
export async function serviceContact(connection, { limit, now = Date.now }) {
  try {
    await connection.withDeadline(now() + limit, () => connection.workflowService.getSystemInfo({}));
    return true;
  } catch {
    return false;
  }
}
