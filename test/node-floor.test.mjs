// ABOUTME: Tests the reader of the `engines.node` floor, and what it and the command's entry
// import before the running Node is known to reach that floor.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

import { reaches, readFloor } from '../src/cli/node-floor.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

test('a Node whose major is below the declared floor does not reach it, and the floor itself does', () => {
  // The defect this catches is an old Node taken for one that runs Rigger, as where versions are
  // compared as text or by their later segments, or the floor's own release turned away.
  const manifest = join(temporaryDirectory('rigger-floor-'), 'package.json');
  writeFileSync(manifest, JSON.stringify({ engines: { node: '>=24' } }));
  const { floor } = readFloor(manifest);

  assert.equal(floor, '24');
  for (const [running, reached] of [['20.20.2', false], ['22.24.0', false], ['23.11.1', false], ['24.0.0', true]]) {
    assert.equal(reaches(running, floor), reached, running);
  }
});

test('the entry and the floor reader statically import nothing an older Node may lack', () => {
  // The defect this catches is a static import added to either: an older Node resolves every static
  // import before it runs a line, so it would end in that import's error and not in the plain line.
  const allowed = { 'rigger.mjs': './node-floor.mjs', 'node-floor.mjs': './rigger.mjs' };
  for (const [file, other] of Object.entries(allowed)) {
    const source = readFileSync(fileURLToPath(new URL(`../src/cli/${file}`, import.meta.url)), 'utf8');
    const { body } = parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true });
    const imported = body.filter((node) => node.source).map((node) => node.source.value);
    const extra = imported.filter((name) => ![other, 'node:fs', 'node:path', 'node:url'].includes(name));
    assert.deepEqual(extra, [], file);
  }
});
