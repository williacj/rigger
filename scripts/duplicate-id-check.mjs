// ABOUTME: Refuses a register that allocates one id twice, a decision filed under another id's name,
// or a requirement file its preamble refuses. A retired id stays allocated, so the live registers and
// the retired ones count together.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Where the registers live. Which files sit here is theirs to say: a register allocates an id by
// writing a row or a file, and a retired one says its ids still count, so every file here is read.
const REGISTER = 'docs/spec';

// Where the decisions live, one to a file named for its id: the file is the allocation.
const DECISIONS = `${REGISTER}/decisions`;
const PREAMBLE = `${REGISTER}/decisions.md`;

// Where the requirements live, one lead row and the rows continuing it to a file.
const REQUIREMENTS = `${REGISTER}/requirements`;
const REQUIREMENT_PREAMBLE = `${REGISTER}/requirements.md`;
const REQUIREMENT_FORM = `each file in ${REQUIREMENTS}/ is named R-GROUP-#.md for its first row's id, and holds a table headed \`id\``;

// One cell of a delimiter row: a run of dashes, with an optional colon at either end.
const DELIMITER_CELL = /^:?-+:?$/;

/** The cells of one markdown table row, trimmed. The opening pipe and any closing one bound no cell. */
function cells(line) {
  return line.trim().slice(1).replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

/**
 * Every id one document allocates: the first column of each table the register headed `id`.
 *
 * A register writes a decision twice — once as a row and once as the body below it — and only
 * the row is the allocation. Asking the table for its own header is what tells an allocation
 * apart from every other table and every other mention of an id.
 */
export function idRows(text) {
  const found = [];
  let allocating = false;
  for (const line of text.split('\n')) {
    if (!line.trim().startsWith('|')) {
      allocating = false;
      continue;
    }
    const row = cells(line);
    if (row[0] === 'id') allocating = true;
    else if (allocating && !DELIMITER_CELL.test(row[0])) found.push(row[0]);
  }
  return found;
}

/**
 * Every id the two retired registers hold. A retired requirement is a row, read as `idRows` reads
 * one. The retired decisions register has no id table: each decision is its own `## D# —` heading.
 */
export function retiredIds(root) {
  const requirements = idRows(readFileSync(join(root, REGISTER, 'requirements-retired.md'), 'utf8'));
  const decisions = headingIds(readFileSync(join(root, REGISTER, 'decisions-retired.md'), 'utf8'));
  return new Set([...requirements, ...decisions]);
}

/** Every id a `## D# —` heading in one document names, in order. */
function headingIds(text) {
  return [...text.matchAll(/^## (D\d+) —/gm)].map((heading) => heading[1]);
}

/**
 * Every decision file whose `## D# —` headings are not exactly one naming its own id.
 *
 * The file's name allocates the id, so a heading naming any other id files a decision under the
 * wrong name, whether or not that other id is allocated anywhere.
 */
function misnamedDecisions(root) {
  return decisionFiles(root).flatMap((name) => {
    const path = `${DECISIONS}/${name}`;
    const headings = headingIds(readFileSync(join(root, path), 'utf8'));
    const id = name.slice(0, -'.md'.length);
    return headings.length === 1 && headings[0] === id ? [] : [{ path, headings }];
  });
}

/** The decision files, each named `D#.md` for the id it allocates, in name order. */
function decisionFiles(root) {
  if (!existsSync(join(root, DECISIONS))) return [];
  return readdirSync(join(root, DECISIONS)).filter((name) => /^D\d+\.md$/.test(name)).sort();
}

/**
 * Whether a document holds a Markdown table headed `id`: a header row whose first cell is `id`,
 * directly followed by a delimiter row of as many cells, each a delimiter cell. Anything else
 * renders as lines of text rather than a table.
 */
function hasRowTable(text) {
  const lines = text.split('\n').map((line) => line.trim());
  return lines.some((line, at) => {
    const delimiter = lines[at + 1] ?? '';
    if (!line.startsWith('|') || cells(line)[0] !== 'id' || !delimiter.startsWith('|')) return false;
    const widths = [cells(line).length, cells(delimiter).length];
    return widths[0] === widths[1] && cells(delimiter).every((cell) => DELIMITER_CELL.test(cell));
  });
}

/** Every file under docs/spec/requirements/, in name order, with the ids its row tables hold. */
function requirementFiles(root) {
  if (!existsSync(join(root, REQUIREMENTS))) return [];
  return readdirSync(join(root, REQUIREMENTS)).sort().map((name) => {
    const path = `${REQUIREMENTS}/${name}`;
    const text = readFileSync(join(root, path), 'utf8');
    return { name, path, ids: idRows(text), table: hasRowTable(text) };
  });
}

/**
 * Every requirement file the register's preamble refuses, with what is wrong with it. The file's
 * name allocates the id its first row holds, so a first row naming any other id is misfiled.
 */
function misfiledRequirements(files) {
  return files.flatMap(({ name, path, ids, table }) => {
    if (!/^R-[A-Z]+-\d+\.md$/.test(name)) return [{ path, problem: 'is not named R-GROUP-#.md' }];
    const id = name.slice(0, -'.md'.length);
    if (!table) return [{ path, problem: 'holds no row table' }];
    if (ids[0] !== id) return [{ path, problem: `opens with ${ids[0]}, not the id ${name} is named for` }];
    return [];
  });
}

/**
 * Every id the register allocates more than once, with the files allocating it, then every
 * decision file and register preamble holding a heading or row it may not, and every requirement
 * file its preamble refuses.
 */
export function check(root) {
  const rows = readdirSync(join(root, REGISTER))
    .filter((name) => name.endsWith('.md'))
    .sort()
    .flatMap((name) => {
      const path = `${REGISTER}/${name}`;
      const text = readFileSync(join(root, REGISTER, name), 'utf8');
      // The retired decisions register has no id table: each heading there keeps its id allocated.
      const ids = name === 'decisions-retired.md' ? headingIds(text) : idRows(text);
      return ids.map((id) => ({ id, path }));
    });
  rows.push(...decisionFiles(root).map((name) => ({ id: name.slice(0, -'.md'.length), path: `${DECISIONS}/${name}` })));
  const requirements = requirementFiles(root);
  rows.push(...requirements.flatMap(({ path, ids }) => ids.map((id) => ({ id, path }))));
  const allocated = new Map();
  for (const { id, path } of rows) allocated.set(id, [...(allocated.get(id) ?? []), path]);
  const findings = [...allocated]
    .filter(([, paths]) => paths.length > 1)
    .map(([id, paths]) => ({ id, rows: paths }));
  findings.push(...misnamedDecisions(root));
  findings.push(...misfiledRequirements(requirements));
  // The register's own file keeps its preamble only, so a section there allocates nothing.
  const preamble = existsSync(join(root, PREAMBLE)) ? headingIds(readFileSync(join(root, PREAMBLE), 'utf8')) : [];
  if (preamble.length > 0) findings.push({ path: PREAMBLE, headings: preamble });
  const held = existsSync(join(root, REQUIREMENT_PREAMBLE)) ? idRows(readFileSync(join(root, REQUIREMENT_PREAMBLE), 'utf8')) : [];
  if (held.length > 0) {
    findings.push({ path: REQUIREMENT_PREAMBLE, problem: `holds the row ${held.join(', ')}, and the register's preamble holds none` });
  }
  return { findings, failing: findings.length > 0 };
}

/** One line per finding, naming the id and the files allocating it, or the file and what is wrong with it. */
export function findingLines(findings) {
  return findings.map((found) => {
    if (found.problem) return `${found.path} ${found.problem}: ${REQUIREMENT_FORM}`;
    if (found.id) return `${found.id} is allocated ${found.rows.length} times: ${found.rows.join(', ')}`;
    const held = found.headings.map((id) => `\`## ${id} —\``).join(', ') || 'no `## D# —` heading';
    return `${found.path} holds ${held}: a decision file holds one heading naming its own id, and ${PREAMBLE} none`;
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // CI passes no argument and this repository is read. A path reads that repository instead,
  // which is how a test watches the check refuse one.
  const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { findings, failing } = check(process.argv[2] ? resolve(process.argv[2]) : here);
  for (const line of findingLines(findings)) console.error(line);
  console.log(`${String(findings.length).padStart(6)}  findings, across the ids ${REGISTER} allocates`);
  if (failing) {
    console.error('An id names one thing and is never reused. Allocate a new one, and leave the old allocation where it is.');
    process.exit(1);
  }
}
