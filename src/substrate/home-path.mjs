// ABOUTME: Writes `~` for the home directory of the account Rigger runs under, wherever a text
// names it, so that a text bound for the forge does not publish that account's name.

import { homedir } from 'node:os';

/** The characters that go on a name, as `### R-SAFE-13 — What names the home directory` gives them. */
const NAMING = '\\p{L}\\p{Nd}_\\-';

/** `text` with `~` for each path in it that names the home directory, as that table's rows say. */
export function withoutHome(text) {
  const home = homedir().replace(/\/+$/, '');
  if (!home.startsWith('/')) return text;
  return text.replace(new RegExp(`(?<![${NAMING}.~])${RegExp.escape(home)}(?!\\.?[${NAMING}])`, 'gu'), '~');
}
