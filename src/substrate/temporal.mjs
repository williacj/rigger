// ABOUTME: L0's Temporal adapter, the one module that reaches the Temporal Service: what the
// `temporal` key's API key and TLS files hold at a start, and the client's and the worker's connection.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rootCertificates } from 'node:tls';

import { Connection } from '@temporalio/client';
import { NativeConnection } from '@temporalio/worker';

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

/** The worker's connection to the Service, which a worker polls through. */
export const workerConnection = (temporal, credentials, { connect = (options) => NativeConnection.connect(options) } = {}) => connect(connectionOptions(temporal, credentials));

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
