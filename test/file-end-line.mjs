// ABOUTME: Checks the line a run gives one test file's process ending for the facts it must hold,
// each fact on its own, without fixing any label or punctuation that joins them (#1675).

import assert from 'node:assert/strict';

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A fact counts only where it is not part of a longer word, so `1` does not match inside `10`.
const holds = (line, fact) => new RegExp(`(?<![A-Za-z0-9_])${escaped(fact)}(?![A-Za-z0-9_])`).test(line);

/**
 * Asserts that `text` has exactly one line naming `file` with any of `facts`, and that this line
 * holds every one of them. Each fact is one atomic value: the signal name or exit code number, a
 * test title as the reporter escapes it inside its quotes, or the words that name the state. No
 * fact carries a label joined to its value, so nothing between the facts is checked.
 */
export function assertEnding(text, file, facts) {
  const lines = text.split('\n').filter((line) => line.includes(file) && facts.some((fact) => holds(line, fact)));
  assert.equal(lines.length, 1, `expected one line naming ${file} with its ending in:\n${text}`);
  for (const fact of facts) assert.ok(holds(lines[0], fact), `${JSON.stringify(lines[0])} lacks ${JSON.stringify(fact)}`);
}
