// ABOUTME: Fills a directory with the scratch directory #2130 removes: 50,000 folders, each holding
// one file, made a few dozen calls at a time, so that building it costs a test seconds.

import { promises } from 'node:fs';
import { join } from 'node:path';

/** How many folders the large scratch directory of `R-WORK-78`'s tests holds: the number #2130's acceptance names. */
export const FOLDERS = 50_000;

/** Makes `count` folders in the directory `path`, each holding one empty file, and answers each path it made, folders and files. */
export async function foldersIn(path, count = FOLDERS) {
  const made = [];
  let next = 0;
  await Promise.all(Array.from({ length: 64 }, async () => {
    while (next < count) {
      const folder = join(path, String(next));
      next += 1;
      await promises.mkdir(folder);
      await promises.writeFile(join(folder, 'file'), '');
      made.push(folder, join(folder, 'file'));
    }
  }));
  return made;
}
