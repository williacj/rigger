// ABOUTME: L0's Temporal adapter, the one module that reaches the Temporal Service: what the
// `temporal` key's API key and TLS files hold at a start, the client's and the worker's connection, a client,
// a worker with the identity it polls under and its heartbeat throttle, the one-slot `rigger-merge`
// worker, whether the Service still awaits an activity and the last heartbeat of it it holds,
// whether a worker's connection reaches the Service, a workflow run's start, standing, input, result
// and release, and the Namespace's description and search attributes `doctor` reads.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rootCertificates } from 'node:tls';

import { Client, Connection } from '@temporalio/client';
import { NativeConnection } from '@temporalio/worker';
import { bundleWorkflowCode, DefaultLogger, Runtime, Worker } from '@temporalio/worker';

/** The SDK's log, the workers' too, kept to errors, so its progress lines and notices never join a verb's output. */
export const QUIET = new DefaultLogger('ERROR');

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

/**
 * A client's connection that connects at its first call, so a start with the Service unreachable
 * does not fail, and that tries a lost Service again within a second rather than after gRPC's
 * default backoff of up to two minutes. Taken as `clientConnection`'s `connect`.
 */
export const lazyConnect = (options) => Connection.lazy({ ...options, channelArgs: { 'grpc.max_reconnect_backoff_ms': 1_000 } });

let runtime;

/**
 * Opens a worker's connection under Temporal's runtime, which the SDK holds one of for the process
 * and makes at the first connection. Rigger installs it before that, handling no signal, which
 * L0's exit cleanup does, and with no worker heartbeat, which sends the Service the host's name and
 * the process's id (`ARCHITECTURE.md`, boundary rule 2 and "The workers"). The SDK keeps the options
 * for each runtime it makes later.
 */
const nativeConnection = async (options) => {
  runtime ??= Runtime.install({ shutdownSignals: [], workerHeartbeatInterval: 0, logger: QUIET });
  return NativeConnection.connect(options);
};

/**
 * A worker's connect fails with no status on it, so its words are read. The Service answered only
 * where `GetSystemInfo` was called and its status is none of the transport's own.
 */
const CALLED = /^Failed to call GetSystemInfo: /;
const NO_ANSWER = /source: tonic::transport|currently unavailable|Deadline expired/;
const unconnected = ({ name, message }) => name === 'TransportError' && (!CALLED.test(message) || NO_ANSWER.test(message));

/** The worker's connection to the Service, which a worker polls through. A connect the Service never answered rejects marked `unreached`. */
export const workerConnection = (temporal, credentials, { connect = nativeConnection } = {}) => connect(connectionOptions(temporal, credentials))
  .catch((failure) => { throw unconnected(failure) ? Object.assign(failure, { unreached: true }) : failure; });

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

/**
 * The bundle of the workflow code at `workflowsPath`, an absolute path, as a worker loads it, with
 * the failure converter at `failureConverterPath` where one is given. L3 hands its converter's path
 * here, so L0 imports nothing of L3's (the architect's ruling M3 on #1600).
 */
export const workflowBundle = (workflowsPath, failureConverterPath) => bundleWorkflowCode({ workflowsPath, logger: QUIET, ...(failureConverterPath === undefined ? {} : { failureConverterPath }) });

/** The data converter a worker or a client loads the failure converter at `failureConverterPath` through, or none where no path is given. */
const converting = (failureConverterPath) => (failureConverterPath === undefined ? {} : { dataConverter: { failureConverterPath } });

/**
 * A client of `namespace` through `connection`, the client's, that calls under the identity of
 * `bundle`, the workflow bundle the process's workers load, and loads the failure converter at
 * `failureConverterPath` where one is given. Given none, the SDK would name the host and the
 * process in every call's identity (`R-SAFE-14`).
 */
export const temporalClient = (connection, { namespace, bundle, failureConverterPath }) => new Client({ connection, namespace, identity: workerIdentity(bundle), ...converting(failureConverterPath) });

/**
 * The SDK names the failures `runStanding` and `runStarted` tell apart by their class's name, which
 * each sets as its `name`, so this module imports nothing of the client's beyond what reaches the
 * Service.
 */

/**
 * The standing of the latest run of workflow `workflowId`, described through `client`: `open` while
 * it runs, `closed` once it has closed however it closed, and `absent` where the Service holds no run
 * of it. The Service's answer enters Rigger here, so nothing else of it is handed on.
 */
export async function runStanding(client, workflowId) {
  try {
    const { status } = await client.workflow.getHandle(workflowId).describe();
    return status.name === 'RUNNING' ? 'open' : 'closed';
  } catch (failure) {
    if (failure?.name === 'WorkflowNotFoundError') return 'absent';
    throw failure;
  }
}

/**
 * Starts a run of workflow `workflowId`, of type `workflowType`, on `taskQueue`, handed `input`,
 * through `client`, under the Service's default id policies: answers the id of the run it started,
 * and false where the Service refused it because a run of that workflow is open.
 */
export async function runStarted(client, { workflowId, workflowType, taskQueue, input }) {
  try {
    return (await client.workflow.start(workflowType, { workflowId, taskQueue, args: [input] })).firstExecutionRunId;
  } catch (failure) {
    if (failure?.name === 'WorkflowExecutionAlreadyStartedError') return false;
    throw Object.assign(failure, unanswered(failure) && { unreached: true });
  }
}

/** What the latest run of workflow `workflowId` returns, awaited through `client`, or its failure where it closed otherwise. */
export const runResult = (client, workflowId) => client.workflow.getHandle(workflowId).result();

/**
 * How the Service closed the run whose result rejected with `failure`: `cancelled` or `terminated`
 * where a cancel or a terminate closed it, and undefined where it closed failed in any other way.
 */
export function runEnded(failure) {
  if (failure?.cause?.name === 'CancelledFailure') return 'cancelled';
  if (failure?.cause?.name === 'TerminatedFailure') return 'terminated';
  return undefined;
}

/**
 * The latest run of workflow `workflowId`, read through `client`, where it is open: its `runId` and
 * the `input` its start was handed, as its first event holds it, a JSON payload as the SDK's default
 * converter writes one. Undefined where no run of it is open. The Service's answer enters Rigger
 * here, so nothing else of it is handed on.
 */
export async function runOpen(client, workflowId) {
  if (await runStanding(client, workflowId) !== 'open') return undefined;
  const { runId } = await client.workflow.getHandle(workflowId).describe();
  const { history } = await client.workflowService.getWorkflowExecutionHistory({ namespace: client.options.namespace, execution: { workflowId, runId }, maximumPageSize: 1 });
  const [payload] = history?.events?.[0]?.workflowExecutionStartedEventAttributes?.input?.payloads ?? [];
  return { runId, input: payload === undefined ? undefined : JSON.parse(Buffer.from(payload.data).toString('utf8')) };
}

/**
 * Terminates run `runId` of workflow `workflowId` through `client`, by id, with the reason
 * `release <version>: <why>`, `why` fixed wording, so the Service stores only what the data rule
 * admits (`ARCHITECTURE.md`, "The release check"). A run already closed is left as it is.
 */
export async function runReleased(client, { workflowId, runId }, why) {
  try {
    await client.workflow.getHandle(workflowId, runId).terminate(`release ${version}: ${why}`);
  } catch (failure) {
    // A terminate the Service never answered is marked, as the claims dependency marks each such call.
    if (failure?.name !== 'WorkflowNotFoundError') throw Object.assign(failure, unanswered(failure) && { unreached: true });
  }
}

/**
 * Each activity the latest run of workflow `workflowId` completed, in order, as its history holds it
 * read through `client`: `{ name, result }`, the activity's type name and its answer, a JSON payload
 * as the SDK's default converter writes one.
 */
export async function runActivities(client, workflowId) {
  const { events } = await client.workflow.getHandle(workflowId).fetchHistory();
  const names = new Map();
  const completed = [];
  for (const event of events) {
    if (event.activityTaskScheduledEventAttributes) names.set(String(event.eventId), event.activityTaskScheduledEventAttributes.activityType.name);
    const done = event.activityTaskCompletedEventAttributes;
    const payload = done?.result?.payloads?.[0];
    if (done) completed.push({ name: names.get(String(done.scheduledEventId)), result: payload === undefined ? undefined : JSON.parse(Buffer.from(payload.data).toString('utf8')) });
  }
  return completed;
}

/** The identity of a worker or client of a process whose workers load `bundle`: `rigger-<version>-<code hash>`, the hash the bundle's own. */
export const workerIdentity = (bundle) => `rigger-${version}-${createHash('sha256').update(bundle.code).digest('hex')}`;

/**
 * A worker polling `taskQueue` in `namespace` through `connection`, the worker's, that runs the
 * workflows `bundle` holds and `activities`, under the bundle's identity, loading the failure
 * converter at `failureConverterPath` where one is given. The SDK's heartbeat
 * throttle, fixed at the worker's start, is the least interval the configuration admits, so it
 * never holds back a heartbeat a dispatch's own timer sends (`D40` rule 6).
 */
export const temporalWorker = (connection, { namespace, taskQueue, bundle, activities, failureConverterPath }) => Worker.create({
  connection, namespace, taskQueue, activities, workflowBundle: bundle, identity: workerIdentity(bundle), ...converting(failureConverterPath),
  maxHeartbeatThrottleInterval: LEAST_HEARTBEAT_INTERVAL, defaultHeartbeatThrottleInterval: LEAST_HEARTBEAT_INTERVAL,
});

/**
 * The `rigger-merge` worker, polling its own task queue in `namespace` through `connection`, the
 * worker's: it runs the merge activity `activities` holds one at a time, so no two merges overlap
 * (`R-SCHED-15`), and no workflow, under the identity of `bundle`, the workflow bundle the `rigger`
 * worker beside it loads. It sends each heartbeat to the Service within a second of the one before,
 * not the SDK's default of up to a minute, so the heartbeat the Service holds is the merge's latest
 * and its write is not cut short of its time (`guarded`). `create` stands in for the SDK's own where
 * a test hands one.
 */
export const mergeWorker = (connection, { namespace, bundle, activities, failureConverterPath, create = (options) => Worker.create(options) }) => create({
  connection, namespace, taskQueue: 'rigger-merge', activities, identity: workerIdentity(bundle), maxConcurrentActivityTaskExecutions: 1, maxHeartbeatThrottleInterval: 1_000, ...converting(failureConverterPath),
});

/** How long a read of an activity's or a claim's standing waits for the Service, in milliseconds. A judgment: a reachable Service answers in far less. */
export const DESCRIBE_TIMEOUT = 5_000;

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
export async function activityAwaited(connection, activity) {
  const pending = await pendingOf(connection, activity);
  return pending === undefined ? undefined : pending !== false;
}

/**
 * The Service's record of activity `activityId` of run `runId` of `workflowId`, read through
 * `connection`, the client's: `details`, the first detail of the last heartbeat it holds, null where
 * it holds none or one that is not JSON; `heartbeatAt`, when it holds that heartbeat from; and
 * `startedAt`, when it started the attempt; both in milliseconds on the Service's clock, and
 * undefined where it gives none. False where the Service no longer awaits the activity, and
 * undefined where it did not answer, as `activityAwaited`. The SDK's default converter writes a
 * detail that is an object as JSON, its encoding named `json/plain`.
 */
export async function activityBeat(connection, activity) {
  const pending = await pendingOf(connection, activity);
  if (pending === undefined || pending === false) return pending;
  const [payload] = pending.heartbeatDetails?.payloads ?? [];
  const json = Buffer.from(payload?.metadata?.encoding ?? []).toString('utf8') === 'json/plain';
  return { details: json ? JSON.parse(Buffer.from(payload.data).toString('utf8')) : null, heartbeatAt: millisecondsOf(pending.lastHeartbeatTime), startedAt: millisecondsOf(pending.lastStartedTime) };
}

/** A protobuf `Timestamp` in milliseconds, or undefined where there is none. */
const millisecondsOf = (time) => (time?.seconds === undefined || time?.seconds === null ? undefined : Number(time.seconds) * 1_000 + (time.nanos ?? 0) / 1e6);

/** The Service's record of the activity while it awaits it, false where it does not, and undefined where it did not answer. */
async function pendingOf(connection, { namespace, workflowId, runId, activityId, now = Date.now }) {
  try {
    const described = await connection.withDeadline(now() + DESCRIBE_TIMEOUT, () => connection.workflowService.describeWorkflowExecution({ namespace, execution: { workflowId, runId } }));
    if (described.workflowExecutionInfo?.status !== RUNNING) return false;
    return (described.pendingActivities ?? []).find((pending) => pending.activityId === activityId) ?? false;
  } catch (failure) {
    if (UNANSWERED.includes(failure.code)) return undefined;
    if (failure.code === NOT_FOUND) return false;
    throw failure;
  }
}

/** Whether the Service never answered the call `failure` rejected, by its status or its cause's. */
export const unanswered = (failure) => UNANSWERED.includes(failure?.code ?? failure?.cause?.code);

/**
 * Whether a call through `connection`, the client's, reaches the Service within `limit`
 * milliseconds: any answer reaches it, a refusal included ("The outage boundary").
 */
export async function serviceReached(connection, { limit, now = Date.now }) {
  try {
    await connection.withDeadline(now() + limit, () => connection.workflowService.getSystemInfo({}));
    return true;
  } catch (failure) {
    return !unanswered(failure);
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
