// ABOUTME: Prepare the immutable census executable lazily for one host file.

import { after } from 'node:test';
import { chmodSync, linkSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { temporaryDirectory } from './temporary-directory.mjs';

export function prepareCensusCommand(holdingTwo) {
  const cleanup = [];
  const worker = { after: hook => cleanup.push(hook) };
  // temporaryDirectory appends its final removal during teardown.
  after(() => { for (const hook of cleanup) hook(); });
  let preparedCommand;
  return directory => {
    const path = join(directory, 'command');
    function direct() {
      if (lstatSync(path, { throwIfNoEntry: false })) {
        throw Object.assign(new Error('occupied census command'), { code: 'EEXIST' });
      }
      return holdingTwo(directory);
    }
    if (process.env.RIGGER_779_TRACE === '1') return direct();
    if (!preparedCommand) {
      const source = holdingTwo(temporaryDirectory('rigger-census-', { context: worker }));
      chmodSync(source, 0o555);
      preparedCommand = source;
    }
    try {
      linkSync(preparedCommand, path);
    } catch (error) {
      if (['EXDEV', 'EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'EMLINK'].includes(error.code)) return direct();
      throw error;
    }
    return path;
  };
}
