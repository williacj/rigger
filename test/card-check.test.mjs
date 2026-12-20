// ABOUTME: Tests check:card, the author's pre-filing check of a card body: new requirement ids with
// no claiming line, spec-style findings in pinned `markdown` fences, and an acceptance over 30
// items. Also the retired-id reader.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { check as checkCard, main } from '../scripts/card-check.mjs';
import { retiredIds } from '../scripts/duplicate-id-check.mjs';
import { findings, ruledOutTerms, sentenceCeiling } from '../scripts/spec-style-lint.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** A repository holding the two retired registers, as `docs/spec` writes them. */
function retiredRegisters({ requirements, decisions }) {
  const root = temporaryDirectory('rigger-card-check-');
  mkdirSync(join(root, 'docs', 'spec'), { recursive: true });
  writeFileSync(join(root, 'docs', 'spec', 'requirements-retired.md'), requirements);
  writeFileSync(join(root, 'docs', 'spec', 'decisions-retired.md'), decisions);
  return root;
}

test('the retired-id reader returns the rows of the retired requirements and the headings of the retired decisions', () => {
  const root = retiredRegisters({
    requirements: [
      '# Retired requirements',
      '',
      'A withdrawn id such as R-PROSE-1 named in prose is no row.',
      '',
      '| id | requirement | from | withdrawn | replaced by |',
      '|---|---|---|---|---|',
      '| R-CARD-15 | — a fence opens. | D2 | 2026-09-25 | R-CARD-35 |',
      '| R-SCHED-9 | Two cards never merge at once. | | 2026-10-11 | R-SCHED-15 |',
      '',
    ].join('\n'),
    decisions: [
      '# Retired decisions',
      '',
      '## D4 — v0 defers the roles it can do without',
      '',
      'Superseded by D18.',
      '',
      '### D77 — a lower heading is no retired decision',
      '',
      '## D19 — Until M5, a maker merges its own card',
      '',
    ].join('\n'),
  });
  assert.deepEqual([...retiredIds(root)].sort(), ['D19', 'D4', 'R-CARD-15', 'R-SCHED-9']);
});

// --- check:card, run as an author runs it: a body file, and a root holding what it reads ---

// The skill states its rules the way the real one does: a one-term rule naming the spellings it
// rules out, and a ceiling. A ceiling of 12 keeps a sentence past it short enough to read here.
const SKILL = [
  '# The register',
  '',
  '### 1. One term per concept',
  '',
  'A card is escalated — never bubbled, parked or forwarded.',
  '',
  '### 2. Short sentences',
  '',
  'Sentences of about 8 words, and never past 12.',
  '',
].join('\n');

// A sentence of 15 words, past the fixture's ceiling of 12.
const LONG = 'The engine reads every card on the board before it claims any one of them.';

/**
 * A repository root holding the live and retired requirement registers, the retired decisions,
 * and the spec-style skill. `R-CARD-1` is live, `R-OLD-1` and `D4` are retired. A key set to
 * `null` leaves that file out; a string replaces it.
 */
function repository(overrides = {}) {
  const root = temporaryDirectory('rigger-card-check-');
  const files = {
    'docs/spec/requirements/R-CARD-1.md': '| id | requirement |\n|---|---|\n| R-CARD-1 | A card has an acceptance. |\n',
    'docs/spec/requirements-retired.md': '| id | requirement | withdrawn |\n|---|---|---|\n| R-OLD-1 | Gone. | 2026-09-25 |\n',
    'docs/spec/decisions-retired.md': '# Retired\n\n## D4 — v0 defers roles\n',
    '.claude/skills/spec-style/SKILL.md': SKILL,
    ...overrides,
  };
  for (const [path, text] of Object.entries(files)) {
    if (text === null) continue;
    if (Object.entries(overrides).some(([gone, set]) => set === null && path.startsWith(`${gone}/`))) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** Runs check:card on `body`, written to a file, against `root`. */
function cardCheck(body, root = repository()) {
  const file = join(temporaryDirectory('rigger-card-body-'), 'body.md');
  writeFileSync(file, body);
  return run([file, root]);
}

/** Runs the command as `npm run check:card -- ...args` runs it, collecting what it prints. */
function run(args) {
  const printed = [];
  const collect = (line) => printed.push(line);
  const status = main(args, { out: collect, err: collect });
  return { status, out: `${printed.join('\n')}\n` };
}

const lines = (...all) => `${all.join('\n')}\n`;

test('a body with no new id and no pinned fence: nothing found, exit 0', () => {
  const { status, out } = cardCheck(lines('# A card', '', 'It rests on R-CARD-1 and D4.', '', '## Acceptance', '', '- A thing holds.'));
  assert.equal(status, 0, out);
  assert.match(out, /nothing found/);
  assert.doesNotMatch(out, /R-CARD-1/);
});

for (const [form, cover] of [
  ['a `test/` path', 'claimed by `test/card.test.mjs`'],
  ['an issue reference', 'claimed by #412'],
  ['an owner ruling', 'excepted by U10'],
]) {
  test(`a new id named beside ${form} is reported with the line that covered it, exit 0`, () => {
    const { status, out } = cardCheck(lines('# A card', '', 'It adds R-NEW-1.', '', `- R-NEW-1 is ${cover}.`));
    assert.equal(status, 0, out);
    assert.match(out, /R-NEW-1/);
    assert.match(out, /line 5/);
    assert.ok(out.includes(cover), out);
  });
}

test('a new id with no line naming it beside a claim is a finding, exit 1', () => {
  // The cover sits on another line than the id, so it covers nothing.
  const { status, out } = cardCheck(lines('# A card', '', 'It adds R-NEW-1.', '', 'Tested in `test/card.test.mjs`, filed from #12 under U10.'));
  assert.equal(status, 1, out);
  assert.match(out, /line 3\b.*R-NEW-1.*no claiming test or exception/);
});

test('an id that only extends a live id is still new: R-CARD-12 is not R-CARD-1', () => {
  const { status, out } = cardCheck(lines('It adds R-CARD-12.'));
  assert.equal(status, 1, out);
  assert.match(out, /R-CARD-12.*no claiming test or exception/);
});

test('a `test/` path must be a path: a word ending in test/ covers nothing', () => {
  const { status, out } = cardCheck(lines('R-NEW-1 goes in latest/notes.'));
  assert.equal(status, 1, out);
});

test('a new id inside any fence is found as anywhere else', () => {
  const bare = cardCheck(lines('# A card', '', '```', '| R-NEW-2 | A row. |', '```'));
  assert.equal(bare.status, 1, bare.out);
  assert.match(bare.out, /line 4\b.*R-NEW-2/);
  const covered = cardCheck(lines('# A card', '', '```markdown', '| R-NEW-2 | A row. |', '```', '', 'R-NEW-2 is claimed by #900.'));
  assert.equal(covered.status, 0, covered.out);
  assert.match(covered.out, /R-NEW-2.*line 7/);
});

test('an id allocated only in the retired register is not new, exit 0', () => {
  const { status, out } = cardCheck(lines('It cites R-OLD-1, withdrawn.'));
  assert.equal(status, 0, out);
  assert.match(out, /nothing found/);
});

test('a pinned fence the lint finds nothing in: nothing found, exit 0', () => {
  const { status, out } = cardCheck(lines('# A card', '', '```markdown', 'The engine reads the board.', '```'));
  assert.equal(status, 0, out);
  assert.match(out, /nothing found/);
});

test('a pinned fence with a lint finding reports it on the body line it falls on, exit 1', () => {
  const { status, out } = cardCheck(lines('# A card', '', '```markdown', 'The engine reads the board.', '', 'A card is never parked.', '', LONG, '```'));
  assert.equal(status, 1, out);
  assert.match(out, /line 6\b.*ruled-out term `parked`/);
  assert.match(out, /line 8\b.*sentence of 15 words/);
});

test('the same prose outside a pinned fence is not linted', () => {
  const { status, out } = cardCheck(lines('# A card', '', 'A card is never parked.', '', LONG));
  assert.equal(status, 0, out);
});

for (const [name, open, close] of [
  ['a tilde fence with info string `markdown`', '~~~markdown', '~~~'],
  ['info string `markdown title`', '``` markdown title', '```'],
]) {
  test(`${name} is pinned`, () => {
    const { status, out } = cardCheck(lines('# A card', '', open, 'A card is never parked.', close));
    assert.equal(status, 1, out);
    assert.match(out, /line 4\b.*`parked`/);
  });
}

for (const info of ['md', 'text', '', 'markdownish', 'title markdown']) {
  test(`info string \`${info}\` is not pinned, exit 0 for its prose`, () => {
    const { status, out } = cardCheck(lines('# A card', '', `\`\`\`${info}`, 'A card is never parked.', '', LONG, '```'));
    assert.equal(status, 0, out);
    assert.match(out, /nothing found/);
  });
}

test('a `markdown` fence never closed is pinned to the end of the body', () => {
  const { status, out } = cardCheck(lines('# A card', '', '```markdown', 'The engine reads.', '', '', 'A card is never parked.'));
  assert.equal(status, 1, out);
  assert.match(out, /line 7\b.*`parked`/);
});

test('a fence closes only on a run of its own character at least as long, with nothing after it', () => {
  // Each line in the middle would close a shorter or other fence, so the text after it is still
  // inside the pinned one.
  const { status, out } = cardCheck(lines('````markdown', '```', '~~~~', '```` trailing', 'A card is never parked.', '````', 'Never parked here.'));
  assert.equal(status, 1, out);
  assert.match(out, /line 5\b.*`parked`/);
  assert.doesNotMatch(out, /line 7\b/);
});

test('a fence indented four spaces opens nothing', () => {
  const { status, out } = cardCheck(lines('    ```markdown', 'A card is never parked.'));
  assert.equal(status, 0, out);
});

test('a body with CRLF line endings gets the same answer as with LF', () => {
  const body = ['# A card', '', 'It adds R-NEW-1.', '', '```markdown', 'A card is never parked.', '', LONG, '```', ''];
  const lf = cardCheck(body.join('\n'));
  const crlf = cardCheck(body.join('\r\n'));
  assert.equal(lf.status, 1, lf.out);
  assert.equal(crlf.status, lf.status);
  assert.equal(crlf.out, lf.out);
});

test('a lone carriage return splits no line, as R-CARD-13 splits a body', () => {
  // Read as two lines, the id would sit on line 2 with no cover; read as one, the cover is on its line.
  const { status, out } = cardCheck('R-NEW-1 is new.\rClaimed by #5.\n');
  assert.equal(status, 0, out);
});

test('a body with both a new-id defect and a pinned-fence finding reports both, exit 1', () => {
  const { status, out } = cardCheck(lines('It adds R-NEW-1.', '', '```markdown', 'A card is never parked.', '```'));
  assert.equal(status, 1, out);
  assert.match(out, /line 1\b.*R-NEW-1.*no claiming test or exception/);
  assert.match(out, /line 4\b.*`parked`/);
});

test('no body-file argument prints usage, exit 2', () => {
  const { status, out } = run([]);
  assert.equal(status, 2, out);
  assert.match(out, /usage: npm run check:card -- <body-file> \[root\]/i);
});

test('a body file that is missing names the path and the cause, exit 2', () => {
  const missing = join(temporaryDirectory('rigger-card-body-'), 'absent.md');
  const { status, out } = run([missing, repository()]);
  assert.equal(status, 2, out);
  assert.ok(out.includes(missing), out);
  assert.match(out, /ENOENT|no such file/);
});

test('a body path that is a directory names the path and the cause, exit 2', () => {
  const directory = temporaryDirectory('rigger-card-body-');
  const { status, out } = run([directory, repository()]);
  assert.equal(status, 2, out);
  assert.ok(out.includes(directory), out);
  assert.match(out, /EISDIR/);
});

for (const path of [
  'docs/spec/requirements',
  'docs/spec/requirements-retired.md',
  'docs/spec/decisions-retired.md',
  '.claude/skills/spec-style/SKILL.md',
]) {
  test(`${path} missing under root names the path and the cause, exit 2`, () => {
    const root = repository({ [path]: null });
    const { status, out } = cardCheck(lines('Nothing new.'), root);
    assert.equal(status, 2, out);
    assert.ok(out.includes(join(root, path)), out);
    assert.match(out, /ENOENT|no such file/);
  });
}

for (const [what, skill] of [
  ['no ceiling', SKILL.replace('never past 12', 'kept short')],
  ['no terms', SKILL.replace('### 1. One term per concept', '### One term per concept')],
]) {
  test(`the spec-style skill stating ${what} names the path and the cause, exit 2`, () => {
    const root = repository({ '.claude/skills/spec-style/SKILL.md': skill });
    const { status, out } = cardCheck(lines('Nothing new.'), root);
    assert.equal(status, 2, out);
    assert.ok(out.includes(join(root, '.claude/skills/spec-style/SKILL.md')), out);
    assert.match(out, /states no/);
  });
}

test('the pinned-fence check reports what `findings` reports for the same content, and nothing more', () => {
  const content = ['The engine reads the board.', '', 'A card is never parked or bubbled.', '', LONG, '', '| R-CARD-1 | ' + LONG + ' |'];
  const body = lines('# A card', '', '```markdown', ...content, '```');
  const rules = { ceiling: sentenceCeiling(SKILL), terms: ruledOutTerms(SKILL) };
  // The content opens on body line 4, so each finding's line moves by three.
  const expected = findings(content.join('\n'), rules).map((one) => ({ ...one, line: one.line + 3 }));
  assert.ok(expected.length >= 4, 'the content should break both rules more than once');
  assert.deepEqual(checkCard(body, repository()).pinned, expected);
  const { out } = cardCheck(body);
  const reported = out.split('\n').filter((line) => /^line \d+/.test(line));
  assert.equal(reported.length, expected.length, out);
});

test('a register under root that cannot be read names its path and the cause, exit 2', () => {
  const root = repository({ 'docs/spec/requirements/R-CARD-1.md': null });
  mkdirSync(join(root, 'docs/spec/requirements/R-CARD-1.md'), { recursive: true });
  const { status, out } = cardCheck(lines('Nothing new.'), root);
  assert.equal(status, 2, out);
  assert.ok(out.includes(join(root, 'docs/spec/requirements/R-CARD-1.md')), out);
  assert.match(out, /EISDIR/);
});

test('a spec-style skill keeping its one-term rule but ruling out no term names the path and the cause, exit 2', () => {
  // The rule's heading stays, so the reader finds the section; with no `never` in it, it reads
  // an empty set, and an empty set would let every pinned term through as nothing found.
  const skill = SKILL.replace('A card is escalated — never bubbled, parked or forwarded.', 'Use one term for each concept.');
  const root = repository({ '.claude/skills/spec-style/SKILL.md': skill });
  const { status, out } = cardCheck(lines('```markdown', 'A card is never parked.', '```'), root);
  assert.equal(status, 2, out);
  assert.ok(out.includes(join(root, '.claude/skills/spec-style/SKILL.md')), out);
  assert.match(out, /states no ruled-out term/);
});

// --- advisory hints for rules 4 and 5 in pinned text ---

const STEPS = 'The engine pulls, then dispatches, then judges, then merges.';

test('pinned text drawing a hint prints it under its own heading, and the exit stays 0', () => {
  const { status, out } = cardCheck(lines('# A card', '', '```markdown', 'The engine reads the board.', '', STEPS, '```'));
  assert.equal(status, 0, out);
  assert.match(out, /nothing found\nadvisory hints, for rules 4 and 5, which hold by judgment:\n {2}line 6 {2}rule 4: The engine pulls/);
  // A hint is not a finding, so it is never counted with them.
  assert.doesNotMatch(out, /^line 6/m);
});

test('a hint beside a finding leaves the exit at 1 and the findings count unchanged', () => {
  const { status, out } = cardCheck(lines('# A card', '', '```markdown', 'A card is never parked.', '', STEPS, '```'));
  assert.equal(status, 1, out);
  assert.match(out, /^1 findings\nadvisory hints, for rules 4 and 5, which hold by judgment:\n {2}line 6 {2}rule 4: /m);
});

test('the same hinted prose outside a pinned fence draws no hint', () => {
  const { status, out } = cardCheck(lines('# A card', '', STEPS));
  assert.equal(status, 0, out);
  assert.doesNotMatch(out, /hint/);
});


test('a declared concrete spike report missing strict registration requires registry delivery scope', () => {
  const root = repository({ 'doc-references.json': '{"documents":{}}' });
  const { status, out } = cardCheck(lines('# A report', '', '- **Lands in:** `docs/spikes/answer.md`.', '', '## Acceptance', '', '- The report answers its question.'), root);
  assert.equal(status, 1, out);
  assert.match(out, /docs\/spikes\/answer\.md/);
  assert.match(out, /doc-references\.json/);
  assert.match(out, /strict/);
  assert.match(out, /scope/);
});

test("direct and nested spike reports follow strict soft absent and covered registry states", () => {

  for (const report of ['docs/spikes/answer.md', 'docs/spikes/nested/answer.md']) {
    for (const [entry, value] of [['strict', 'strict'], ['soft', 'soft'], ['absent', undefined]]) {
      for (const grant of [false, true]) {
        const documents = entry === 'absent' ? {} : { [report]: value };
        const root = repository({ 'doc-references.json': JSON.stringify({ documents }) });
        const scope = `- **Lands in:** \`${report}\`${grant ? '; `doc-references.json`' : ''}.`;
        const { status, out } = cardCheck(lines('# A report', '', scope), root);
        const expected = entry === 'strict' || grant ? 0 : 1;
        assert.equal(status, expected, `${report} ${entry} grant=${grant}: ${out}`);
        if (expected === 1) {
          assert.ok(out.includes(report), out);
          assert.match(out, /doc-references\.json/);
          assert.match(out, /strict.*scope/);
        } else assert.doesNotMatch(out, /strict registration scope is missing/);
      }
    }
  }
});

test("mentioning the registry outside Lands in does not grant its delivery scope", () => {

  const root = repository({ 'doc-references.json': '{"documents":{}}' });
  const { status, out } = cardCheck(lines('# A report', '', '- **Lands in:** `docs/spikes/nested/answer.md`.', '', 'The author should also consider `doc-references.json`.'), root);
  assert.equal(status, 1, out);
  assert.match(out, /docs\/spikes\/nested\/answer\.md/);
  assert.match(out, /doc-references\.json/);
});


test('excluded spike declarations add no registry obligation for missing or malformed source', () => {
  for (const report of [
    'docs/spikes/', 'docs/spikes/nested/', 'docs/spikes/<report>.md',
    'docs/spikes/*.md', 'docs/spikes/answer?.md', 'docs/spikes/two words.md',
    'docs/spikes/./answer.md', 'docs/spikes/nested/../answer.md', 'docs/spikes//answer.md',
    'docs/spikes\\answer.md', 'docs/spikes/.md', 'docs/spikes/answer.MD',
  ]) {
    for (const registry of [null, '{']) {
      const root = repository({ 'doc-references.json': registry });
      const { status, out } = cardCheck(lines('# A report', '', `- **Lands in:** \`${report}\`.`), root);
      assert.equal(status, 0, `${report} registry=${registry}: ${out}`);
      assert.match(out, /nothing found/);
      assert.doesNotMatch(out, /registration/);
    }
  }
  const root = repository({ 'doc-references.json': null });
  const outside = cardCheck(lines('# A report', '', 'This mentions `docs/spikes/answer.md` outside any Lands-in declaration.'), root);
  assert.equal(outside.status, 0, outside.out);
});


test('unavailable relevant registries name their source and reason even when its edit is granted', () => {
  for (const report of ['docs/spikes/answer.md', 'docs/spikes/nested/answer.md']) {
    for (const kind of ['missing', 'directory', 'malformed']) {
      for (const grant of [false, true]) {
        const root = repository({ 'doc-references.json': kind === 'malformed' ? '{' : null });
        if (kind === 'directory') mkdirSync(join(root, 'doc-references.json'));
        const scope = `- **Lands in:** \`${report}\`${grant ? '; `doc-references.json`' : ''}.`;
        const { status, out } = cardCheck(lines('# A report', '', scope), root);
        assert.equal(status, 2, `${kind} grant=${grant}: ${out}`);
        assert.match(out, /cannot answer/);
        assert.ok(out.includes(join(root, 'doc-references.json')), out);
        assert.match(out, /ENOENT|EISDIR|JSON|property name|Unexpected/i);
        assert.doesNotMatch(out, /strict registration scope is missing/);
      }
    }
  }
});


test('a relevant policy must be an object even when registry delivery is granted', () => {
  for (const report of ['docs/spikes/answer.md', 'docs/spikes/nested/answer.md']) {
    for (const policy of [null, [], 'scalar', 7, true]) {
      for (const grant of [false, true]) {
        const root = repository({ 'doc-references.json': JSON.stringify(policy) });
        const { status, out } = cardCheck(lines('# A report', '', `- **Lands in:** \`${report}\`${grant ? '; `doc-references.json`' : ''}.`), root);
        assert.equal(status, 2, `policy=${JSON.stringify(policy)} grant=${grant}: ${out}`);
        assert.ok(out.includes(join(root, 'doc-references.json')), out);
        assert.match(out, /policy.*object/);
        assert.doesNotMatch(out, /strict registration scope is missing/);
      }
    }
  }
});


test('a relevant documents member must be an object even when registry delivery is granted', () => {
  for (const report of ['docs/spikes/answer.md', 'docs/spikes/nested/answer.md']) {
    for (const policy of [{}, { documents: null }, { documents: [] }, { documents: 'scalar' }, { documents: 7 }, { documents: true }]) {
      for (const grant of [false, true]) {
        const root = repository({ 'doc-references.json': JSON.stringify(policy) });
        const { status, out } = cardCheck(lines('# A report', '', `- **Lands in:** \`${report}\`${grant ? '; `doc-references.json`' : ''}.`), root);
        assert.equal(status, 2, `${JSON.stringify(policy)} grant=${grant}: ${out}`);
        assert.ok(out.includes(join(root, 'doc-references.json')), out);
        assert.match(out, /documents.*object/);
        assert.doesNotMatch(out, /strict registration scope is missing/);
      }
    }
  }
});


test('unrecognized relevant report entries refuse an answer before considering delivery scope', () => {
  for (const report of ['docs/spikes/answer.md', 'docs/spikes/nested/answer.md']) {
    for (const entry of [null, [], {}, 7, true, 'unrecognized']) {
      for (const grant of [false, true]) {
        const root = repository({ 'doc-references.json': JSON.stringify({ documents: { [report]: entry } }) });
        const { status, out } = cardCheck(lines('# A report', '', `- **Lands in:** \`${report}\`${grant ? '; `doc-references.json`' : ''}.`), root);
        assert.equal(status, 2, `${report} entry=${JSON.stringify(entry)} grant=${grant}: ${out}`);
        assert.ok(out.includes(join(root, 'doc-references.json')), out);
        assert.ok(out.includes(report), out);
        assert.match(out, /unrecognized/);
        assert.doesNotMatch(out, /strict registration scope is missing/);
      }
    }
  }
});

test("unrecognized unrelated policy entries impose no new validation obligation", () => {

  for (const entry of [null, [], {}, 7, true, 'unrecognized']) {
    const root = repository({ 'doc-references.json': JSON.stringify({ documents: { 'docs/spikes/answer.md': 'strict', 'docs/spikes/unrelated.md': entry }, unrelatedPolicy: null }) });
    const { status, out } = cardCheck(lines('# A report', '', '- **Lands in:** `docs/spikes/answer.md`.'), root);
    assert.equal(status, 0, out);
    assert.match(out, /nothing found/);
  }
});

test("several report declarations identify exactly uncovered absent and soft entries", () => {

  const root = repository({ 'doc-references.json': JSON.stringify({ documents: { 'docs/spikes/strict.md': 'strict', 'docs/spikes/nested/soft.md': 'soft' } }) });
  const { status, out } = cardCheck(lines('# Reports', '', '- **Lands in:** `docs/spikes/strict.md`; `docs/spikes/absent.md`;', '  `docs/spikes/nested/soft.md`.'), root);
  assert.equal(status, 1, out);
  const reports = out.split('\n').filter((line) => line.includes('strict registration scope is missing')).map((line) => line.split(': ')[0]).sort();
  assert.deepEqual(reports, ['docs/spikes/absent.md', 'docs/spikes/nested/soft.md']);
  assert.doesNotMatch(out, /docs\/spikes\/strict\.md/);
  assert.match(out, /2 findings/);
});

test("registration findings coexist with existing ID style findings and separate advisory hints", () => {

  const root = repository({ 'doc-references.json': '{"documents":{}}' });
  const { status, out } = cardCheck(lines('# A report', '', '- **Lands in:** `docs/spikes/answer.md`.', '', 'It adds R-NEW-1.', '', '```markdown', 'A card is never parked.', '', STEPS, '```'), root);
  assert.equal(status, 1, out);
  assert.match(out, /R-NEW-1.*no claiming test or exception/);
  assert.match(out, /ruled-out term `parked`/);
  assert.match(out, /docs\/spikes\/answer\.md: strict registration scope is missing/);
  assert.match(out, /3 findings\nadvisory hints, for rules 4 and 5, which hold by judgment:/);
  assert.match(out, /rule 4: The engine pulls/);
});

// --- the acceptance's item count, against this repository's limit of 30 ---

/** A body whose acceptance holds `count` plain bullets, each one item as `R-CARD-12` counts them. */
const acceptanceOf = (count, ...extra) => lines('# A card', '', '## Acceptance', '',
  ...Array.from({ length: count }, (_, index) => `- Item ${index + 1} holds.`), ...extra);

test('an acceptance of 31 items is the only finding, and the run exits 1 printing 31 and 30 on one line', () => {
  const body = acceptanceOf(31);
  const result = checkCard(body, repository());
  assert.equal(result.items, 31);
  assert.deepEqual(result.ids, []);
  assert.deepEqual(result.pinned, []);
  assert.deepEqual(result.registration, []);
  const { status, out } = cardCheck(body);
  assert.equal(status, 1, out);
  // How the line is worded is not the contract (PV-U30), only that it names both numbers.
  assert.ok(out.split('\n').some((line) => /\b31\b/.test(line) && /\b30\b/.test(line)), out);
});

test('an acceptance of exactly 30 items is no finding, and bullets R-CARD-12 does not count stay uncounted, exit 0', () => {
  // A task-list bullet and a fenced bullet are no items (`R-CARD-12`), so the count stays at 30.
  const { status, out } = cardCheck(acceptanceOf(30, '- [ ] A task holds.', '', '```', '- A fenced bullet.', '```'));
  assert.equal(status, 0, out);
  assert.match(out, /nothing found/);
});

test('the allocated ids are the rows of every file under docs/spec/requirements/, continuation rows included', () => {
  // R-CARD-2 continues R-CARD-1, so it sits in R-CARD-1's file and names no file of its own.
  const root = repository({
    'docs/spec/requirements/R-CARD-1.md': '| id | requirement |\n|---|---|\n| R-CARD-1 | A card has an acceptance. |\n| R-CARD-2 | — and a title. |\n',
    'docs/spec/requirements/R-GATE-36.md': '| id | requirement |\n|---|---|\n| R-GATE-36 | The gate runs. |\n',
  });
  const { status, out } = cardCheck(lines('# A card', '', 'It cites R-CARD-1, R-CARD-2 and R-GATE-36, and adds R-CARD-999.'), root);
  assert.equal(status, 1, out);
  assert.match(out, /R-CARD-999/);
  assert.doesNotMatch(out, /R-CARD-1\b|R-CARD-2\b|R-GATE-36/);
});
