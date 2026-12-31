// ABOUTME: Tests the duplicate-id check: where an allocated id is written, which files count
// together, and what a second row carrying one costs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { check, idRows } from '../scripts/duplicate-id-check.mjs';
import { findingLines } from '../scripts/duplicate-id-check.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const repository = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Each finding with the paths naming it sorted, so a comparison holds them as a multiset. */
const unordered = (findings) => findings.map((found) => (found.rows ? { ...found, rows: [...found.rows].sort() } : found));

test('an id is what sits in the first column of a table the register headed `id`', () => {
  const document = [
    '| id | decision | status |',
    '|---|---|---|',
    '| D1 | Redo over resume | Ratified |',
    '| D2 | Every card carries its acceptance | Ratified |',
    '',
  ].join('\n');
  assert.deepEqual(idRows(document), ['D1', 'D2']);
});

test('a table the register headed something else allocates no id', () => {
  // The deferral tables name a deferred thing and the evidence that returns it. A check reading
  // their first column as ids would allocate a new id for every sentence in one.
  const document = [
    '| Deferred | Returns when |',
    '|---|---|',
    '| An architect role | Decompositions escalate as `ambiguous`. |',
    '',
  ].join('\n');
  assert.deepEqual(idRows(document), []);
});

test('an id named in a section heading is not a second allocation of it', () => {
  // A decision is written twice over: once as a row in the register table, and once as the body
  // below it. The row is the allocation, so only the row counts.
  const document = [
    '| id | decision | status |',
    '|---|---|---|',
    '| D8 | A fact the code owns is generated, never typed | Ratified |',
    '',
    '## D8 — A fact the code owns is generated, never typed',
    '',
  ].join('\n');
  assert.deepEqual(idRows(document), ['D8']);
});

/** A repository whose register holds the given files, each keyed by its name under docs/spec. */
function register(files) {
  const root = temporaryDirectory('rigger-ids-');
  mkdirSync(join(root, 'docs', 'spec', 'requirements'), { recursive: true });
  for (const [name, rows] of Object.entries(files)) {
    const header = name.startsWith('decisions') ? '| id | decision | status |' : '| id | requirement |';
    writeFileSync(join(root, 'docs', 'spec', name), [header, '|---|---|', ...rows, ''].join('\n'));
  }
  return root;
}

test('a duplicate decision id fails the build, naming the id and every file it sits in', () => {
  const root = register({
    'decisions.md': ['| D1 | Redo over resume | Ratified |', '| D1 | Redo again | Ratified |'],
  });
  const read = check(root);

  assert.equal(read.failing, true);
  assert.deepEqual(read.findings, [{ id: 'D1', rows: ['docs/spec/decisions.md', 'docs/spec/decisions.md'] }]);
});

test('a requirement id counts across the live register and the retired one together', () => {
  // A retired id stays allocated, so reallocating one is a duplicate even though the two rows
  // never sit in the same file.
  const root = register({
    'requirements/R-CARD-1.md': ['| R-CARD-1 | A card states its acceptance. |'],
    'requirements-retired.md': ['| R-CARD-1 | A card stated its acceptance. |'],
  });

  // Compared as a multiset: the register prescribes no order between the two paths.
  assert.deepEqual(unordered(check(root).findings), [
    { id: 'R-CARD-1', rows: ['docs/spec/requirements-retired.md', 'docs/spec/requirements/R-CARD-1.md'] },
  ]);
});

test('an id allocated once in each register is no duplicate', () => {
  const root = register({
    'decisions.md': ['| D1 | Redo over resume | Ratified |'],
    'requirements/R-CARD-1.md': ['| R-CARD-1 | A card states its acceptance. |'],
    'requirements-retired.md': ['| R-CARD-2 | A card stated something else. |'],
  });
  assert.deepEqual(check(root).findings, []);
});

test('every id the current register allocates is allocated once', () => {
  assert.deepEqual(check(repository).findings, []);
});

/**
 * A repository whose decisions sit one to a file under docs/spec/decisions/, each keyed by its
 * file name and holding the heading given, beside the registers `register` writes.
 */
function decisionFiles(headings, files = {}) {
  const root = register(files);
  mkdirSync(join(root, 'docs', 'spec', 'decisions'), { recursive: true });
  for (const [name, heading] of Object.entries(headings)) {
    writeFileSync(join(root, 'docs', 'spec', 'decisions', name), `ABOUTME: A decision.\n\n${heading}\n\nThe body.\n`);
  }
  return root;
}

test('a decision file whose heading names its own id is no finding', () => {
  const root = decisionFiles({ 'D5.md': '## D5 — Conflicts', 'D6.md': '## D6 — Judges' });
  assert.deepEqual(check(root), { findings: [], failing: false });
});

test('a decision file whose heading names an id no file allocates fails, naming the file', () => {
  // The file allocates its id, so a heading naming any other id is a decision filed under the
  // wrong name, whether or not that other id is allocated anywhere.
  const read = check(decisionFiles({ 'D5.md': '## D99 — Conflicts', 'D6.md': '## D6 — Judges' }));
  assert.equal(read.failing, true);
  assert.deepEqual(read.findings.map((found) => found.path), ['docs/spec/decisions/D5.md']);
});

test('a decision file whose heading names another live id fails, naming the file', () => {
  const read = check(decisionFiles({ 'D5.md': '## D6 — Conflicts', 'D6.md': '## D6 — Judges' }));
  assert.equal(read.failing, true);
  assert.deepEqual(read.findings.map((found) => found.path), ['docs/spec/decisions/D5.md']);
});

test('a decision file taking an id a retired heading holds fails, naming the id and both paths', () => {
  // A superseded decision keeps its id by its heading in the retired register, and holds no file.
  const root = decisionFiles({ 'D713.md': '## D713 — x', 'D5.md': '## D5 — Conflicts' });
  writeFileSync(join(root, 'docs', 'spec', 'decisions-retired.md'), '# Retired\n\n## D713 — Superseded\n');
  const read = check(root);
  assert.equal(read.failing, true);
  // Compared as a set: neither the card nor this title names an order between the two paths.
  assert.deepEqual(read.findings.map((found) => (found.rows ? { ...found, rows: [...found.rows].sort() } : found)), [
    { id: 'D713', rows: ['docs/spec/decisions-retired.md', 'docs/spec/decisions/D713.md'] },
  ]);
});

test('a decision section in docs/spec/decisions.md fails, naming that file', () => {
  // The register's file keeps only its preamble. A section there is a decision no file allocates.
  const root = decisionFiles({ 'D5.md': '## D5 — Conflicts' });
  writeFileSync(join(root, 'docs', 'spec', 'decisions.md'), '# Decision register\n\nThe rules.\n\n## D40 — x\n');
  const read = check(root);
  assert.equal(read.failing, true);
  assert.deepEqual(read.findings.map((found) => found.path), ['docs/spec/decisions.md']);
});

test('the check names a misnamed decision file, and the heading it holds, in what it prints', () => {
  const lines = findingLines(check(decisionFiles({ 'D5.md': '## D99 — Conflicts' })).findings);
  assert.equal(lines.length, 1);
  // Each checked apart: the card names what the line holds, not the order it holds them in.
  assert.match(lines[0], /docs\/spec\/decisions\/D5\.md/);
  assert.match(lines[0], /## D99 —/);
});

/**
 * A repository whose requirements sit one lead row to a file under docs/spec/requirements/, each
 * keyed by its file name and holding the rows given under the register's header row.
 */
function requirementFiles(files) {
  const root = register({});
  mkdirSync(join(root, 'docs', 'spec', 'requirements'), { recursive: true });
  for (const [name, rows] of Object.entries(files)) {
    const table = rows === null ? [] : ['| id | requirement | made true by | checked by | from |', '|---|---|---|---|---|', ...rows];
    writeFileSync(join(root, 'docs', 'spec', 'requirements', name), ['ABOUTME: A requirement.', '', ...table, ''].join('\n'));
  }
  return root;
}

const row = (id) => `| ${id} | A condition. | the engine | the test suite | D2 |`;

test('a requirement id two requirement files hold fails, naming both files', () => {
  const read = check(requirementFiles({ 'R-CARD-1.md': [row('R-CARD-1')], 'R-CARD-2.md': [row('R-CARD-2'), row('R-CARD-1')] }));
  assert.equal(read.failing, true);
  assert.deepEqual(unordered(read.findings), [
    { id: 'R-CARD-1', rows: ['docs/spec/requirements/R-CARD-1.md', 'docs/spec/requirements/R-CARD-2.md'] },
  ]);
});

test('a requirement file whose first row names another id fails, naming the file', () => {
  const read = check(requirementFiles({ 'R-CARD-1.md': [row('R-CARD-1')], 'R-CARD-2.md': [row('R-CARD-98')] }));
  assert.equal(read.failing, true);
  assert.deepEqual(read.findings.map((found) => found.path), ['docs/spec/requirements/R-CARD-2.md']);
});

/** Two requirement files, the second holding exactly the lines given where its table would be. */
function withTableLines(lines) {
  const root = requirementFiles({ 'R-CARD-1.md': [row('R-CARD-1')] });
  writeFileSync(join(root, 'docs', 'spec', 'requirements', 'R-CARD-2.md'), ['ABOUTME: A requirement.', '', ...lines, ''].join('\n'));
  return root;
}

const header = '| id | requirement | made true by | checked by | from |';

test('a requirement file holding no row table fails, naming the file', () => {
  // A header and a row with no delimiter line between them render as text, not as a table, and so
  // do a header and a delimiter of the wrong width or with a cell that is no run of dashes.
  const refused = {
    'no table lines': [],
    'no delimiter': [header, row('R-CARD-2')],
    'an invalid final cell and no closing pipe': [header, '|---|---|---|---|---x', row('R-CARD-2')],
    'an invalid final cell followed by a pipe': [header, '|---|---|---|---|---x|', row('R-CARD-2')],
    'an invalid interior cell': [header, '|---|---x|---|---|---|', row('R-CARD-2')],
    'one cell fewer than the header': [header, '|---|---|---|---|', row('R-CARD-2')],
    'one cell more than the header': [header, '|---|---|---|---|---|---|', row('R-CARD-2')],
  };
  for (const [name, lines] of Object.entries(refused)) {
    const read = check(withTableLines(lines));
    assert.equal(read.failing, true, name);
    assert.deepEqual(read.findings, [{ path: 'docs/spec/requirements/R-CARD-2.md', problem: 'holds no row table' }], name);
  }
});

test('a requirement file whose delimiter GitHub Flavored Markdown reads as a table is no finding', () => {
  // The closing pipe is optional, and a colon at either end of a cell aligns its column.
  const accepted = {
    'as committed': '|---|---|---|---|---|',
    'valid cells and no closing pipe': '|---|---|---|---|---',
    'alignment colons': '|:--|---|--:|:-:|---|',
  };
  for (const [name, delimiter] of Object.entries(accepted)) {
    assert.deepEqual(check(withTableLines([header, delimiter, row('R-CARD-2')])), { findings: [], failing: false }, name);
  }
});

test('a file in docs/spec/requirements/ not named for a requirement id fails, naming the file', () => {
  // The file opens with the id its name gives, so only the form of the name is wrong.
  const read = check(requirementFiles({ 'R-CARD-1.md': [row('R-CARD-1')], 'notes.md': [row('notes')] }));
  assert.equal(read.failing, true);
  assert.deepEqual(read.findings.map((found) => found.path), ['docs/spec/requirements/notes.md']);
});

test('a requirement row in docs/spec/requirements.md fails, naming that file', () => {
  // The register's file keeps only its preamble. A row there is a requirement no file allocates.
  const root = requirementFiles({ 'R-CARD-1.md': [row('R-CARD-1')] });
  writeFileSync(join(root, 'docs', 'spec', 'requirements.md'), '# Requirements\n\nThe rules.\n\n| id |\n|---|\n| R-CARD-97 |\n');
  const read = check(root);
  assert.equal(read.failing, true);
  assert.deepEqual(read.findings.map((found) => found.path), ['docs/spec/requirements.md']);
});
