// ABOUTME: Finds each path in a text that names the home directory of the account Rigger runs under,
// and writes `~` for it, so that a text bound for the forge does not publish that account's name.

import { homedir } from 'node:os';

/** The characters that go on a name, as `### R-SAFE-13 — What names the home directory` gives them. */
const NAMING = '\\p{L}\\p{Nd}_\\-';

/** What the system reports as the home directory, or nothing where it reports none, so that no post or check is lost to it. */
function reported() {
  try {
    return homedir();
  } catch {
    return '';
  }
}

/** Matches each path that names the home directory, as that table's rows say, and nothing where no path does. */
function naming() {
  const home = reported().replace(/\/+$/, '');
  return home.startsWith('/') ? new RegExp(`(?<![${NAMING}.~])${RegExp.escape(home)}(?!\\.?[${NAMING}])`, 'gu') : /(?!)/g;
}

/** `text` with `~` for each path in it that names the home directory. */
export const withoutHome = (text) => text.replace(naming(), '~');

/** The number of each line of `text` that holds any part of a path `withoutHome` replaces, in order. */
export function linesNamingHome(text) {
  const lines = [...text.matchAll(naming())].flatMap(({ 0: path, index }) => {
    const first = text.slice(0, index).split('\n').length;
    return path.split('\n').map((part, below) => first + below);
  });
  return [...new Set(lines)];
}
