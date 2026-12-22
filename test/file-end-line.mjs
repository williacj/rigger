// ABOUTME: Checks the line a run gives one test file's process ending for the facts it must hold,
// without fixing any punctuation around those facts, the runner's prefix included (#1675).

import assert from 'node:assert/strict';

/**
 * Asserts that `text` has exactly one line naming `file` with any of `facts`, and that this line
 * holds every one of them. The facts are checked on that line, so a fact about another file does
 * not count, and nothing about the characters around them is checked.
 */
export function assertEnding(text, file, facts) {
  const lines = text.split('\n').filter((line) => line.includes(file) && facts.some((fact) => line.includes(fact)));
  assert.equal(lines.length, 1, `expected one line naming ${file} with its ending in:\n${text}`);
  for (const fact of facts) assert.ok(lines[0].includes(fact), `${JSON.stringify(lines[0])} lacks ${JSON.stringify(fact)}`);
}
