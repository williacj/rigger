// ABOUTME: Checks the line a run gives one test file's process ending for the facts it must hold,
// without fixing the punctuation between those facts (#1675).

import assert from 'node:assert/strict';

/**
 * Asserts that `text` gives `file` exactly one ending line, and that this line holds each of
 * `facts`. The facts are checked on that line, so a fact about another file does not count.
 */
export function assertEnding(text, file, facts) {
  const lines = text.split('\n').filter((line) => line.startsWith('npm test: ') && line.includes(file)
    && line.includes('its process ended'));
  assert.equal(lines.length, 1, `expected one ending line for ${file} in:\n${text}`);
  for (const fact of facts) assert.ok(lines[0].includes(fact), `${JSON.stringify(lines[0])} lacks ${JSON.stringify(fact)}`);
}
