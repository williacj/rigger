// ABOUTME: Test fixtures for `rigger doctor`'s Temporal Service checks: a consumer's repository whose
// config declares a `temporal` key, and a `doctor` run over the checks that ask no forge and no agent.

import { spawnSync } from 'node:child_process';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { CHECKS, agentAuth, boardChecks, boardSharing, gateCheck, ghAuth, ghVersion, launchdCheck } from '../src/cli/doctor.mjs';
import { LANDED } from '../src/cli/verbs.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { consumerConfig } from './verb-consumer.mjs';

/**
 * `doctor`'s own checks, in its own order, less those that ask the forge, an agent CLI or launchd,
 * which these tests do not fix. A Temporal check missing from `CHECKS` is missing here too.
 */
export const OFFLINE = CHECKS.filter((check) => ![ghVersion, ghAuth, agentAuth, boardChecks, boardSharing, gateCheck, launchdCheck].includes(check));

/** A check standing for `doctor`'s other checks, failed, so a run shows the status they set. */
const otherFailed = () => ({ name: 'another check', ok: false, detail: 'failed by the test' });

/**
 * A consumer's repository whose config is a valid one with `temporal` set as given, or none where
 * it is undefined, and with `files` beside the config, each a path from its top level to its text.
 */
export function consumerWith(temporal, files = {}) {
  const directory = temporaryDirectory('rigger-doctor-temporal-');
  const { temporal: unset, ...keyless } = consumerConfig(1);
  const settings = temporal === undefined ? keyless : { ...keyless, temporal };
  const consumer = repositoryAt(join(directory, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n` });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(consumer, name, '..'), { recursive: true });
    writeFileSync(join(consumer, name), text);
  }
  return realpathSync.native(consumer);
}

/** The line of `text` reporting the check named `name`, or undefined where there is none. */
const lineOf = (text, name) => text.split('\n').find((line) => line.includes(`  ${name}: `));

/**
 * The `doctor` verb, as the command line runs it, run against `target` over `OFFLINE`, and over one more check that fails where
 * `otherFails` is set, with `variables` set in the environment for the run, each undefined one
 * unset, and `connectTemporal` handed to it where given. It answers the run's `code` and `text`,
 * and the lines of the three Temporal checks, each undefined where the report holds none.
 */
export async function doctorOn(target, { variables = {}, otherFails = false, connectTemporal } = {}) {
  const saved = { ...process.env };
  for (const [name, value] of Object.entries(variables)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  try {
    // Git alone is asked, synchronously so that no deadline is armed in the deterministic tier:
    // naming the consumer's tree is the guard's own work.
    const ask = (command, args) => {
      if (command === 'git') return spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
      throw new Error(`doctor ran \`${command}\`, which these checks never ask`);
    };
    const { code, text } = await LANDED.doctor({ target, ask, checks: otherFails ? [...OFFLINE, otherFailed] : OFFLINE, connectTemporal });
    return {
      code, text, service: lineOf(text, 'Temporal Service'), namespace: lineOf(text, 'Temporal Namespace'), step: lineOf(text, 'Temporal RiggerStep'),
    };
  } finally {
    for (const name of Object.keys(variables)) {
      if (Object.hasOwn(saved, name)) process.env[name] = saved[name];
      else delete process.env[name];
    }
  }
}
