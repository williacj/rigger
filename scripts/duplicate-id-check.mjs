// ABOUTME: Refuses a register that allocates one id twice, or a decision filed under another id's
// name. A retired id stays allocated, so the live registers and the retired ones count together.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Where the registers live. Which files sit here is theirs to say: a register allocates an id by
// writing a row or a file, and a retired one says its ids still count, so every file here is read.
const REGISTER = 'docs/spec';

// Where the decisions live, one to a file named for its id: the file is the allocation.
const DECISIONS = `${REGISTER}/decisions`;
const PREAMBLE = `${REGISTER}/decisions.md`;

/** The cells of one markdown table row, trimmed, with the empty edges the pipes make dropped. */
function cells(line) {
  return line.trim().slice(1, -1).split('|').map((cell) => cell.trim());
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
    else if (allocating && !/^-+$/.test(row[0])) found.push(row[0]);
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
 * Every id the register allocates more than once, with the files allocating it, then every
 * decision file and register preamble holding a heading it may not.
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
  const allocated = new Map();
  for (const { id, path } of rows) allocated.set(id, [...(allocated.get(id) ?? []), path]);
  const findings = [...allocated]
    .filter(([, paths]) => paths.length > 1)
    .map(([id, paths]) => ({ id, rows: paths }));
  findings.push(...misnamedDecisions(root));
  // The register's own file keeps its preamble only, so a section there allocates nothing.
  const preamble = existsSync(join(root, PREAMBLE)) ? headingIds(readFileSync(join(root, PREAMBLE), 'utf8')) : [];
  if (preamble.length > 0) findings.push({ path: PREAMBLE, headings: preamble });
  return { findings, failing: findings.length > 0 };
}

/** One line per finding, naming the id and the files allocating it, or the file holding a heading it may not. */
export function findingLines(findings) {
  return findings.map((found) => {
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
