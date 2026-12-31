// ABOUTME: Tests the workflow reader the CI policy tests share, for the YAML it reads beyond plain
// mappings and sequences: an anchored sequence item and its aliases.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseWorkflow } from './ci-policy-fixtures.mjs';

test('the reader reads a sequence item anchored with &name as the mapping under it, and an item *name as that same mapping, and refuses an alias it has not seen', () => {
  const read = parseWorkflow('steps:\n  - &install\n    name: install\n    run: |\n      echo one\n  - run: npm ci\nother:\n  - *install\n');
  assert.deepEqual(read, { steps: [{ name: 'install', run: 'echo one\n' }, { run: 'npm ci' }], other: [{ name: 'install', run: 'echo one\n' }] });
  for (const text of ['a:\n  - *missing\n', 'a:\n  - &empty\nb: c\n', 'a: &b c\n', 'a: *b\n']) {
    assert.throws(() => parseWorkflow(text), /line \d+/, text);
  }
});
