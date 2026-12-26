// ABOUTME: Builds a fresh once consumer with a private local origin for either tier.

import { join } from 'node:path';
import { temporaryDirectory } from './temporary-directory.mjs';
import { repositoryAt, withOrigin } from './git-repository.mjs';
import { agentFiles, consumerConfig } from './verb-consumer.mjs';

/**
 * A consumer's repository holding that config and its roles' agent files, with a local bare `origin` beside it, in a
 * directory of its own, so the workspaces the default root names beside it are its alone.
 */
export const consumerRepository = (settings = consumerConfig(3)) => {
  const directory = temporaryDirectory('rigger-once-');
  return withOrigin(repositoryAt(join(directory, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n`, ...agentFiles(settings) }), join(directory, 'origin.git'));
};
