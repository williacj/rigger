// ABOUTME: Proves the post check's decisions in process: which row each `gh` command falls in,
// which of its parts are checked, and what a refusal says, against invented lists only.

import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { listState } from '../.githooks/refuse-private-content.mjs';
import { COMMANDS, argumentsFor, checked, decide, refusalsFor } from '../tools/coordinator/post-check.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

const row = (...argv) => decide(argv).row;

// Each test runs with HOME at a directory it made, so nothing it calls can reach a list outside it.
const suiteHome = process.env.HOME;
beforeEach((t) => { process.env.HOME = temporaryDirectory('post-check-home-', { context: t }); });
afterEach(() => { process.env.HOME = suiteHome; });

/** An invented list, and text that falls in each of #1486's rows C1, C2, C3 and C5. */
const LIST = listState(Buffer.from('# invented\nzanzibar quokka\n'));
// Each value is built from parts, as test/push-content.test.mjs builds its own, so this file holds
// no line the pre-push check refuses.
const CELLS = {
  C1: `owner is ${['S', '1', '5', '21', '1234'].join('-')}`,
  C2: `mail ${['someone', 'corp.example.net'].join('@')} now`,
  C3: `  PID ${'CO' + 'MMAND'}`,
  C5: 'met the Zanzibar Quokka today',
};
const ENTRY = CELLS.C5;
const PASSING = 'a plain comment with nothing in it';
/** The refusals for argv, with every file and standard input reading as the bytes given. */
const refusals = (argv, bytes = Buffer.alloc(0), list = LIST) => refusalsFor(decide(argv), list, () => bytes);
/** The G6 refusal's wording, as the card's rows give it. */
const NOT_READABLE = /^refused: G6, the command is not one the check knows how to read/;
const refusedAsG6 = (argv) => {
  assert.equal(row(...argv), 'G6', argv.join(' '));
  const lines = refusals(argv);
  assert.equal(lines.length, 1, argv.join(' '));
  assert.match(lines[0], NOT_READABLE, argv.join(' '));
};

// The forms card #1487 names, written from its tables, independently of the check's own.
/** "G1's commands": a group's read subcommands, `gh search`, and the others the card lists. */
const G1_WORDS = new Set(['list', 'view', 'status', 'diff', 'checks']);
const G1_PATHS = new Set(['auth status', 'run watch', 'run download', 'project item-list', 'project field-list', 'event listen']);
const isG1Path = (path) => G1_PATHS.has(path) || path.startsWith('search ') || (path.includes(' ') && G1_WORDS.has(path.split(' ').at(-1)));
/** The allow-list's commands: a valid form, and the flags its row names beside `--repo`. */
const ALLOWED = {
  'issue comment': { form: ['issue', 'comment', '12', '--body', 'x'], flags: ['body', 'body-file'] },
  'pr comment': { form: ['pr', 'comment', '12', '--body', 'x'], flags: ['body', 'body-file'] },
  'issue create': { form: ['issue', 'create', '--title', 't', '--body', 'x'], flags: ['title', 'body', 'body-file', 'label', 'milestone'] },
  'issue edit': { form: ['issue', 'edit', '12', '--title', 't'], flags: ['title', 'body', 'body-file', 'add-label', 'remove-label', 'milestone'] },
  'issue close': { form: ['issue', 'close', '12'], flags: ['comment', 'reason'] },
  'pr create': { form: ['pr', 'create', '--title', 't', '--head', 'h', '--base', 'main', '--body', 'x'], flags: ['title', 'body', 'body-file', 'base', 'head', 'label'] },
  'pr edit': { form: ['pr', 'edit', '12', '--title', 't'], flags: ['title', 'body', 'body-file', 'add-label', 'remove-label'] },
  'pr merge': { form: ['pr', 'merge', '12', '--merge'], flags: ['merge', 'match-head-commit', 'auto'] },
  'pr close': { form: ['pr', 'close', '12'], flags: ['comment'] },
  'pr reopen': { form: ['pr', 'reopen', '12'], flags: [] },
  'pr ready': { form: ['pr', 'ready', '12'], flags: ['undo'] },
  'run rerun': { form: ['run', 'rerun', '7'], flags: ['failed', 'job'] },
  'run cancel': { form: ['run', 'cancel', '7'], flags: [] },
  'project item-add': { form: ['project', 'item-add', '3', '--url', 'u'], flags: ['owner', 'url', 'format', 'jq'], noRepo: true },
  'project item-edit': { form: ['project', 'item-edit', '--id', 'i', '--project-id', 'p', '--field-id', 'f', '--single-select-option-id', 'o'], flags: ['id', 'project-id', 'field-id', 'single-select-option-id', 'format', 'jq'], noRepo: true },
  'repo create': { form: ['repo', 'create', 'fixture', '--private'], flags: ['private', 'description'], noRepo: true },
  'repo delete': { form: ['repo', 'delete', 'fixture', '--yes'], flags: ['yes'], noRepo: true },
};
/** Each place an allow-listed command or `gh api` row carries text, as argv with the text in it, and the bytes a file or standard input reads. */
const TEXT_PLACES = [
  ['issue comment, its argument', (t) => [['issue', 'comment', t, '--body', 'x']]],
  ['issue comment --body', (t) => [['issue', 'comment', '12', '--body', t]]],
  ['issue comment --body-file', (t) => [['issue', 'comment', '12', '--body-file', 'b.md'], t]],
  ['issue comment --body-file -', (t) => [['issue', 'comment', '12', '--body-file', '-'], t]],
  // A file flag's value, the path it names, is text too, whatever the file holds.
  ['issue comment --body-file, its path', (t) => [['issue', 'comment', '12', '--body-file', `${t}.md`], PASSING]],
  ['pr create --body-file, its path', (t) => [['pr', 'create', '--title', 't', '--head', 'h', '--base', 'main', '--body-file', `${t}.md`], PASSING]],
  ['issue comment -R', (t) => [['issue', 'comment', '12', '--body', 'x', '-R', t]]],
  ['pr comment --body', (t) => [['pr', 'comment', '12', '--body', t]]],
  ['pr comment --body-file', (t) => [['pr', 'comment', '12', '--body-file', 'b.md'], t]],
  ['issue create --title', (t) => [['issue', 'create', '--title', t, '--body', 'x']]],
  ['issue create --body-file', (t) => [['issue', 'create', '--title', 't', '--body-file', 'b.md'], t]],
  ['issue create --label', (t) => [['issue', 'create', '--title', 't', '--body', 'x', '--label', t]]],
  ['issue create --milestone', (t) => [['issue', 'create', '--title', 't', '--body', 'x', '--milestone', t]]],
  ['issue edit --body', (t) => [['issue', 'edit', '12', '--body', t]]],
  ['issue edit --add-label', (t) => [['issue', 'edit', '12', '--add-label', t]]],
  ['issue edit --remove-label', (t) => [['issue', 'edit', '12', '--remove-label', t]]],
  ['issue close --comment', (t) => [['issue', 'close', '12', '--comment', t]]],
  ['issue close --reason', (t) => [['issue', 'close', '12', '--reason', t]]],
  ['pr create --head', (t) => [['pr', 'create', '--title', 't', '--head', t, '--base', 'main', '--body', 'x']]],
  ['pr create --base', (t) => [['pr', 'create', '--title', 't', '--head', 'h', '--base', t, '--body', 'x']]],
  ['pr create --body-file', (t) => [['pr', 'create', '--title', 't', '--head', 'h', '--base', 'main', '--body-file', 'b.md'], t]],
  ['pr edit --title', (t) => [['pr', 'edit', '12', '--title', t]]],
  ['pr merge --match-head-commit', (t) => [['pr', 'merge', '12', '--merge', '--match-head-commit', t]]],
  ['pr close --comment', (t) => [['pr', 'close', '12', '--comment', t]]],
  ['pr reopen, its argument', (t) => [['pr', 'reopen', t]]],
  ['run rerun --job', (t) => [['run', 'rerun', '7', '--job', t]]],
  ['project item-add --url', (t) => [['project', 'item-add', '3', '--url', t]]],
  ['project item-add --owner', (t) => [['project', 'item-add', '3', '--url', 'u', '--owner', t]]],
  ['project item-edit --id', (t) => [['project', 'item-edit', '--id', t, '--project-id', 'p', '--field-id', 'f', '--single-select-option-id', 'o']]],
  ['repo create, its argument', (t) => [['repo', 'create', t, '--private']]],
  ['repo create --description', (t) => [['repo', 'create', 'fixture', '--private', '--description', t]]],
  ['repo delete, its argument', (t) => [['repo', 'delete', t, '--yes']]],
  ['api comment, the endpoint', (t) => [['api', `repos/${t}/r/issues/1/comments`, '-f', 'body=x']]],
  ['api comment -f body', (t) => [['api', 'repos/o/r/issues/1/comments', '-f', `body=${t}`]]],
  ['api comment -F body=@file', (t) => [['api', 'repos/o/r/issues/1/comments', '-F', 'body=@b.md'], t]],
  ['api comment -F body=@-', (t) => [['api', 'repos/o/r/issues/1/comments', '-F', 'body=@-'], t]],
  ['api comment -F body=@file, its path', (t) => [['api', 'repos/o/r/issues/1/comments', '-F', `body=@${t}.md`], PASSING]],
  ['api comment --jq', (t) => [['api', 'repos/o/r/issues/1/comments', '-f', 'body=x', '--jq', t]]],
  ['api comment edit -f body', (t) => [['api', '-X', 'PATCH', 'repos/o/r/issues/comments/5', '-f', `body=${t}`]]],
  ['api labels -f labels[]', (t) => [['api', 'repos/o/r/issues/1/labels', '-f', `labels[]=${t}`]]],
  ['api label delete, the endpoint', (t) => [['api', '-X', 'DELETE', `repos/o/r/issues/1/labels/${t}`]]],
  ['api sub-issue -F sub_issue_id', (t) => [['api', 'repos/o/r/issues/1/sub_issues', '-F', `sub_issue_id=${t}`]]],
  ['api milestone -f title', (t) => [['api', 'repos/o/r/milestones', '-f', `title=${t}`]]],
  ['api milestone -f description', (t) => [['api', 'repos/o/r/milestones', '-f', 'title=t', '-f', `description=${t}`]]],
  ['api graphql query', (t) => [['api', 'graphql', '-f', `query={ search(query: "${t}") { issueCount } }`]]],
  ['api graphql variable', (t) => [['api', 'graphql', '-f', 'query=query($q: String!) { search(query: $q) { issueCount } }', '-f', `q=${t}`]]],
];

// Repository tooling: no requirement binds what a post may hold (card #1487, "Tests that claim no requirement").
test('each form of G1\'s commands runs with no check, in every list state', () => {
  const states = [LIST, { refusal: 'the private list is absent' }, listState(Buffer.from('# only a comment\n')), listState(Buffer.from('abc\n'))];
  for (const argv of [
    ['--version'], ['help'], ['help', 'issue', 'comment'], ['auth', 'status'], ['search', 'issues', 'flaky test'],
    ['issue', 'list', '-R', 'owner/repo'], ['pr', 'view', '12', '--json', 'body', '-q', '.body'], ['pr', 'status'], ['pr', 'diff', '12'],
    ['pr', 'checks', '12'], ['run', 'view', '7'], ['repo', 'view'], ['run', 'watch', '7'], ['run', 'download', '7'],
    ['project', 'item-list', '3'], ['project', 'field-list', '3'], ['event', 'listen'],
    ['api', 'repos/o/r/issues/1'], ['api', '-X', 'GET', 'repos/o/r'], ['api', '--method=get', 'repos/o/r', '--paginate', '--slurp', '-i'],
    ['api', 'repos/o/r/issues', '-X', 'GET', '-F', 'per_page=5', '--jq', '.[]', '--allow-escape-sequences'],
  ]) {
    assert.equal(row(...argv), 'G1', argv.join(' '));
    for (const list of states) assert.deepEqual(refusals(argv, undefined, list), [], argv.join(' '));
  }
});

test('for each allow-listed command and gh api row, text in a cell C1, C2, C3 or C5 refuses, at each place it carries text, is refused', () => {
  for (const [label, make] of TEXT_PLACES) {
    for (const [cell, text] of Object.entries(CELLS)) {
      // A file or standard-input place has the text as the bytes it reads, and none in its arguments.
      const [argv, bytes] = make(text);
      const lines = refusals(argv, Buffer.from(bytes ?? ''));
      assert.equal(lines.length, 1, `${label} ${cell}: ${JSON.stringify(lines)}`);
      assert.match(lines[0], new RegExp(`^refused: ${cell}, `), `${label} ${cell}`);
    }
  }
});

test('for each allow-listed command and gh api row, text in no refusing cell is sent unchanged', () => {
  const forms = [...Object.values(ALLOWED).map(({ form }) => form), ...TEXT_PLACES.map(([, make]) => make(PASSING)[0])];
  for (const argv of forms) {
    const decision = decide(argv);
    assert.ok(['G2', 'G3', 'G4', 'G5'].includes(decision.row), `${argv.join(' ')}: ${decision.row} ${decision.place}`);
    assert.deepEqual(refusalsFor(decision, LIST, () => Buffer.from(PASSING)), [], argv.join(' '));
    // "Sent unchanged": the same arguments, except that a file flag's path names its checked copy.
    const copies = new Map(decision.parts.filter(({ kind }) => kind === 'file').map((part) => [part, '/copies/0/b.md']));
    const expected = argv.map((token) => token.replace(/(^|=@)[^=@]*\.md$/, '$1/copies/0/b.md'));
    assert.deepEqual(argumentsFor(argv, decision, copies), expected, argv.join(' '));
  }
});

test('a body file is G3 with its file as the part, and standard input named by a flag is G4', () => {
  assert.equal(row('issue', 'comment', '12', '-F', 'body.md'), 'G3');
  assert.equal(row('issue', 'comment', '12', '--body-file', '-'), 'G4');
  // The escalation command the architecture gives a role.
  const escalation = decide(['issue', 'comment', '12', '--body-file', '.rigger-escalation.md']);
  assert.equal(escalation.row, 'G3');
  assert.deepEqual(escalation.parts.filter(({ kind }) => kind === 'file').map(({ path }) => path), ['.rigger-escalation.md']);
  const api = decide(['api', 'repos/o/r/issues/1/comments', '-F', 'body=@b.md']);
  assert.deepEqual([api.row, api.parts.filter(({ kind }) => kind === 'file').map(({ path }) => path)], ['G5', ['b.md']]);
});

test('each G6 case of steps 1, 3 and 6 of the order of decision sends nothing, saying the command is not one the check knows how to read', () => {
  for (const argv of [
    ['issue', 'frobnicate'], ['co', 'view'], ['issue', 'new', '--title', 't'], ['some-extension', 'list'], ['extension', 'exec', 'e'],
    ['copilot', '-p', 'x'], ['issue', 'comment', '12', '--no-such-flag'],
    ['pr', 'view', '--web'], ['issue', 'list', '-w'],
    ['release', 'create', 'v1', '--notes', 'x'], ['gist', 'create', 'a.txt'], ['label', 'create', 'l'], ['secret', 'set', 'N'],
    ['auth', 'token'], ['variable', 'set', 'N', '--body', 'x'], ['issue', 'edit', '12', '--remove-milestone'],
  ]) refusedAsG6(argv);
});

test('an allow-listed command without the flags its row requires is G6', () => {
  for (const argv of [
    ['issue', 'create', '--body', 'x'], ['issue', 'create', '--title', 't'],
    ['pr', 'create', '--head', 'h', '--base', 'm', '--body', 'x'], ['pr', 'create', '--title', 't', '--base', 'm', '--body', 'x'],
    ['pr', 'create', '--title', 't', '--head', 'h', '--body', 'x'], ['pr', 'create', '--title', 't', '--head', 'h', '--base', 'm'],
    ['issue', 'comment', '12'], ['pr', 'comment', '12'], ['pr', 'merge', '12'], ['pr', 'merge', '12', '--auto'],
    ['repo', 'create', 'fixture'], ['repo', 'delete', 'fixture'], ['project', 'item-add', '3'],
    ['project', 'item-edit', '--id', 'i', '--project-id', 'p', '--field-id', 'f'],
  ]) refusedAsG6(argv);
});

test('an allow-listed flag set empty or to a false boolean is G6', () => {
  for (const argv of [
    ['pr', 'create', '--title', 't', '--head', '', '--base', 'm', '--body', 'x'], ['issue', 'edit', '12', '-m', ''],
    ['issue', 'comment', '12', '--body', ''], ['pr', 'merge', '12', '--merge=false'], ['repo', 'delete', 'fixture', '--yes=0'],
    ['repo', 'create', 'fixture', '--private=f'], ['pr', 'ready', '12', '--undo=false'],
    ['api', 'repos/o/r/issues/1/comments', '-f', 'body=plain', '--jq', ''], ['api', 'repos/o/r/issues/1/comments', '-f', 'body=plain', '--jq='],
    ['api', '-X', '', 'repos/o/r/issues/1/comments', '-f', 'body=plain'],
  ]) refusedAsG6(argv);
});

test('each command path of gh 2.105.0 that is neither a read nor on the allow-list is G6', () => {
  for (const path of Object.keys(COMMANDS)) {
    if (isG1Path(path) || path in ALLOWED || path === 'api') continue;
    refusedAsG6(path.split(' '));
  }
});

test('each flag gh 2.105.0 has for an allow-listed command that its row does not name is G6', () => {
  for (const [path, { form, flags, noRepo }] of Object.entries(ALLOWED)) {
    const named = new Set([...flags, 'help', ...(noRepo ? [] : ['repo'])]);
    for (const spec of COMMANDS[path].split(' ')) {
      const long = spec.replace(/=$/, '').split('/')[0];
      if (named.has(long)) continue;
      refusedAsG6([...form, ...(spec.endsWith('=') ? [`--${long}`, 'x'] : [`--${long}`])]);
    }
  }
});

test('a gh api write that no row names is G6', () => {
  for (const argv of [
    ['api', 'repos/o/r/issues/1/comments', '-f', 'body=x', '--input', 'b.json'], ['api', '-X', 'PUT', 'repos/o/r/issues/1/comments', '-f', 'body=x'],
    ['api', 'repos/o/r/issues', '-f', 'title=x'], ['api', 'repos/o/r/issues/1/comments', '-f', 'body[x]=y'],
    ['api', '/graphql', '-f', 'query={ viewer { login } }'], ['api', '-X', 'DELETE', 'repos/o/r/issues/1/labels/..'],
    ['api', 'repos/o/r/issues/1/comments', '-f', 'title=x'], ['api', '-X', 'DELETE', 'repos/o/r/issues/x/labels/l'],
    ['api', 'repos/o/r/issues/1/comments', '-f', 'body=x', '--paginate'], ['api', 'repos/o/r/issues/1/comments', '-f', 'body'],
    ['api', 'repos/o/r/issues/1/comments', 'extra', '-f', 'body=x'],
  ]) refusedAsG6(argv);
});

test('gh api graphql passes a query and refuses anything else', () => {
  for (const query of ['{ viewer { login } }', 'query Q { viewer { login } }', '# a comment\n  query { viewer { login } }']) {
    assert.equal(row('api', 'graphql', '-f', `query=${query}`), 'G5', query);
    assert.deepEqual(refusals(['api', 'graphql', '-F', 'query=@q.graphql'], Buffer.from(query)), [], query);
  }
  for (const query of [
    'mutation { addComment }', 'subscription { x }', 'fragment F on User { login }', 'query { a } }mutation{ b }',
    '{ viewer(note: "mutation") { login } }', 'queryX { a }', '# mutation\nquery { viewer { login } }',
    '# subscription\n{ viewer { login } }',
  ]) {
    for (const argv of [['api', 'graphql', '-f', `query=${query}`], ['api', 'graphql', '-F', `query=${query}`]]) refusedAsG6(argv);
    for (const argv of [['api', 'graphql', '-F', 'query=@q.graphql'], ['api', 'graphql', '-F', 'query=@-']]) {
      const lines = refusals(argv, Buffer.from(query));
      assert.equal(lines.length, 1, `${argv.join(' ')}: ${query}`);
      assert.match(lines[0], NOT_READABLE, query);
    }
  }
  refusedAsG6(['api', 'graphql', '-f', 'x=1']);
  refusedAsG6(['api', 'graphql', '-f', 'query={ a }', '-f', 'query={ b }']);
});

test('an allow-listed gh api command holding a placeholder gh fills from the local repository is G6', () => {
  for (const argv of [
    ['api', 'repos/o/r/issues/1/comments', '-F', 'body={branch}'], ['api', 'repos/o/r/issues/1/comments', '-F', 'body=on :branch now'],
    ['api', 'repos/{owner}/{repo}/issues/1/comments', '-f', 'body=x'], ['api', 'repos/:owner/:repo/issues/1/comments', '-f', 'body=x'],
  ]) refusedAsG6(argv);
  // A raw field is sent as written, so its text is checked as it stands.
  assert.equal(row('api', 'repos/o/r/issues/1/comments', '-f', 'body={branch}'), 'G5');
});

test('help as another flag\'s value, help turned off, or help after -- is not help, and the text is checked', () => {
  for (const argv of [
    ['issue', 'create', '-t', ENTRY, '-b', '--help'], ['issue', 'comment', '12', '-b', ENTRY, '--help=false'],
  ]) {
    assert.notEqual(row(...argv), 'G1', argv.join(' '));
    const lines = refusals(argv);
    assert.equal(lines.length, 1, argv.join(' '));
    assert.match(lines[0], /^refused: C5, /, argv.join(' '));
  }
  refusedAsG6(['issue', 'comment', '12', '-b', ENTRY, '--', '--help']);
  // pflag refuses any boolean value but its own spellings, an object's inherited names among them.
  refusedAsG6(['issue', 'comment', '12', '-b', ENTRY, '--help=toString']);
  refusedAsG6(['issue', 'comment', '12', '-b', ENTRY, '--help=constructor']);
  // On `gh repo create`, `-h` is `--homepage`, a flag its row does not name.
  refusedAsG6(['repo', 'create', 'fixture', '--private', '-h', ENTRY]);
});

test('gh extension exec and gh copilot are G6, even with help', () => {
  refusedAsG6(['extension', 'exec', 'some-extension', '--help']);
  refusedAsG6(['copilot', '-p', 'a task', '--', '--help']);
  // gh hands every word after `gh copilot` to the Copilot CLI, `--help` included.
  refusedAsG6(['copilot', '--help']);
});

test('help on an allow-listed command is a read', () => {
  for (const argv of [
    ['issue', 'comment', '--help'], ['pr', 'create', '-h'], ['repo', 'delete', '--help'], ['issue', 'comment', '12', '--help=true'],
    ['pr', 'create', '-h=true'], ['issue', 'comment', '12', '-h=1'],
  ]) {
    assert.equal(row(...argv), 'G1', argv.join(' '));
    assert.deepEqual(refusals(argv, undefined, { refusal: 'the private list is absent' }), [], argv.join(' '));
  }
});

test('a gh api GET is a read, its fields included', () => {
  assert.equal(row('api', 'repos/o/r/issues/12'), 'G1');
  assert.equal(row('api', '-X', 'GET', 'search/issues', '-f', `q=${ENTRY}`), 'G1');
});

test('a gh api GET to graphql, or to an endpoint holding ://, is G6', () => {
  for (const argv of [
    ['api', '-X', 'GET', 'graphql', '-f', 'query=mutation { x }'], ['api', '-X', 'GET', '/graphql', '-f', 'query=mutation { x }'],
    ['api', 'graphql?query=mutation%7Bx%7D'], ['api', 'GraphQL'],
    ['api', '-X', 'GET', 'https://example.invalid/x', '-f', 'q=x'], ['api', 'http://example.invalid/x'],
  ]) refusedAsG6(argv);
});

test('a gh api GET with a flag outside its row is G6', () => {
  for (const argv of [
    ['api', 'repos/o/r', '-H', 'X-HTTP-Method-Override: POST'], ['api', 'repos/o/r', '-p', 'p'], ['api', 'repos/o/r', '--hostname', 'h'],
    ['api', 'repos/o/r', '--cache', '1h'], ['api', 'repos/o/r', '-X', 'GET', '--input', 'b.json'], ['api', 'repos/o/r', '-X', 'GET', '-F', 'q=@b.md'],
  ]) refusedAsG6(argv);
});

test('a read\'s web flag, in each spelling, is G6', () => {
  for (const web of ['--web', '-w', '--web=true', '--web=1']) refusedAsG6(['pr', 'view', '12', web]);
  assert.equal(row('pr', 'view', '12', '--web=false'), 'G1');
});

test('an extension\'s list or an alias\'s view is G6', () => {
  refusedAsG6(['some-extension', 'list']);
  refusedAsG6(['co', 'view']);
  refusedAsG6(['some-extension', '--help']);
});

test('every pflag spelling of an allow-listed value flag reaches the same decision', () => {
  for (const spelling of [['--body', ENTRY], [`--body=${ENTRY}`], ['-b', ENTRY], [`-b${ENTRY}`], [`-b=${ENTRY}`]]) {
    const lines = refusals(['issue', 'comment', '12', ...spelling]);
    assert.equal(lines.length, 1, spelling.join(' '));
    assert.match(lines[0], /^refused: C5, /, spelling.join(' '));
  }
  // A file flag's path, in each spelling, is checked as its value.
  const path = `${ENTRY}.md`;
  for (const spelling of [['--body-file', path], [`--body-file=${path}`], ['-F', path], [`-F${path}`], [`-F=${path}`]]) {
    const lines = refusalsFor(decide(['issue', 'comment', '12', ...spelling]), LIST, () => Buffer.from(PASSING));
    assert.equal(lines.length, 1, spelling.join(' '));
    assert.match(lines[0], /^refused: C5, /, spelling.join(' '));
  }
  // `-b` last in a bundle of short flags takes the next word as its value.
  for (const argv of [['run', 'rerun', '7', '-j', ENTRY], ['run', 'rerun', '7', `-j${ENTRY}`], ['issue', 'comment', '12', '-R', 'o/r', '-b', ENTRY]]) {
    const lines = refusals(argv);
    assert.equal(lines.length, 1, argv.join(' '));
    assert.match(lines[0], /^refused: C5, /, argv.join(' '));
  }
  assert.equal(row('issue', 'create', '-t', 'x', '-b', ENTRY), row('issue', 'create', `--title=x`, `--body=${ENTRY}`));
});

test('-R naming another repository changes nothing the check decides', () => {
  const here = decide(['issue', 'comment', '1', '--body', 'x']);
  const there = decide(['issue', 'comment', '1', '--body', 'x', '-R', 'someone/else']);
  assert.equal(there.row, here.row);
  assert.deepEqual(there.parts.slice(0, here.parts.length), here.parts);
});

test('a body in UTF-16 is read in that encoding too', () => {
  assert.equal(refusals(['issue', 'comment', '1', '-F', 'b.md'], Buffer.from(CELLS.C5, 'utf16le')).length, 1);
});

test('for each list state #1486 refuses, a command outside G1 is refused naming the state', () => {
  for (const [bytes, state] of [
    [undefined, 'absent'], [Buffer.from([0xff, 0xfe, 0x00]), 'not UTF-8'], [Buffer.from('# only a comment\n'), 'no entry'],
    [Buffer.from('abc\n'), 'under four characters'],
  ]) {
    const list = bytes === undefined ? { refusal: 'the private list is absent' } : listState(bytes);
    const lines = refusals(['issue', 'comment', '1', '--body', PASSING], undefined, list);
    assert.equal(lines.length, 1);
    assert.match(lines[0], new RegExp(state));
  }
});

test('a refusal names its row and part, and holds no matched content, list entry or count of entries', () => {
  const list = listState(Buffer.from('zanzibar quokka\nanother made-up one\n'));
  for (const [argv, bytes, places] of [
    [['issue', 'comment', '1', '--body', ENTRY], undefined, [/--body\.$/]],
    [['issue', 'comment', '1', '-F', 'b.md'], Buffer.from(ENTRY), [/the file -F named, "b\.md"/]],
    // The path and the file it names each hold an entry: one refusal for each part, neither naming it.
    [['issue', 'comment', '1', '-F', 'zanzibar quokka.md'], Buffer.from(ENTRY), [/-F\.$/, /the file -F named/]],
    [['issue', 'comment', '1', '-F', '-'], Buffer.from(ENTRY), [/standard input/]],
  ]) {
    const lines = refusals(argv, bytes, list);
    assert.equal(lines.length, places.length, argv.join(' '));
    for (const [at, place] of places.entries()) {
      assert.match(lines[at], /^refused: C5, /);
      assert.match(lines[at], place);
      assert.doesNotMatch(lines[at].toLowerCase(), /zanzibar|quokka|made-up|today|\b2\b/);
    }
  }
  // A list whose entries are in every fuller G6 wording still gets one that says why, on lines too
  // short to hold an entry of four characters.
  const wordy = listState(Buffer.from('refused\nread\n'));
  const lines = refusals(['pr', 'view', '--web'], undefined, wordy);
  assert.equal(lines.length, 1);
  for (const line of lines[0].split('\n')) assert.doesNotMatch(line.toLowerCase(), /refused|read/);
  assert.match(lines[0].replaceAll('\n', ''), /^refused: G6, the command is not one the check knows how to read\.$/);
});

test('a G6 refusal for an extra argument or an unknown flag holds no part of it', () => {
  // Half of an entry: the list's wording rule drops only a wording that holds a whole entry, so
  // only a refusal that never prints the argument keeps this half out.
  for (const argv of [
    ['issue', 'comment', '12', ENTRY, '--body', 'x'], ['issue', 'comment', '12', 'Zanzibar', '--body', 'x'],
    ['issue', 'comment', '12', `--${ENTRY.replaceAll(' ', '-')}`], ['issue', 'comment', '12', '--zanzibar'],
  ]) {
    const lines = refusals(argv);
    assert.equal(lines.length, 1, argv.join(' '));
    assert.match(lines[0], NOT_READABLE);
    assert.doesNotMatch(lines[0].toLowerCase(), /zanzibar|quokka|met|today/);
  }
});

test('the real gh is handed each file a flag named as the copy that was checked, every other argument unchanged', () => {
  for (const [argv, expected] of [
    [['issue', 'comment', '1', '--body-file', 'b.md', '-R', 'o/r'], ['issue', 'comment', '1', '--body-file', '/c/0', '-R', 'o/r']],
    [['issue', 'comment', '1', '--body-file=b.md'], ['issue', 'comment', '1', '--body-file=/c/0']],
    [['issue', 'comment', '1', '-Fb.md'], ['issue', 'comment', '1', '-F/c/0']],
    [['api', 'repos/o/r/issues/1/comments', '-F', 'body=@b.md'], ['api', 'repos/o/r/issues/1/comments', '-F', 'body=@/c/0']],
    [['api', 'repos/o/r/issues/1/comments', '--field=body=@b.md'], ['api', 'repos/o/r/issues/1/comments', '--field=body=@/c/0']],
    [['issue', 'comment', '1', '--body', 'x'], ['issue', 'comment', '1', '--body', 'x']],
  ]) {
    const decision = decide(argv);
    const files = decision.parts.filter(({ kind }) => kind === 'file');
    assert.deepEqual(argumentsFor(argv, decision, new Map(files.map((part, index) => [part, `/c/${index}`]))), expected, argv.join(' '));
  }
});

test('the bytes handed to the real gh are the bytes the check read, even where the source changes after the read', () => {
  const directory = temporaryDirectory('post-check-copies-');
  const body = join(temporaryDirectory('post-check-source-'), 'body.md');
  writeFileSync(body, PASSING);
  const reads = [];
  // Each read returns what the source held, then changes it to a list entry: a check that read it
  // again, or handed gh the source rather than what it read, would send the entry.
  const read = (part) => {
    reads.push(part.kind);
    if (part.kind === 'stdin') return Buffer.from(PASSING);
    const bytes = readFileSync(part.path);
    writeFileSync(part.path, CELLS.C5);
    return bytes;
  };
  const file = checked(['issue', 'comment', '1', '--body-file', body], { list: LIST, read, directory });
  assert.equal(file.lines, undefined, JSON.stringify(file));
  assert.equal(readFileSync(body, 'utf8'), CELLS.C5, 'the source changed after the read');
  assert.notEqual(file.args[4], body);
  assert.equal(readFileSync(file.args[4], 'utf8'), PASSING);
  const stdin = checked(['issue', 'comment', '1', '--body-file', '-'], { list: LIST, read, directory });
  assert.deepEqual([stdin.args, stdin.input?.toString()], [['issue', 'comment', '1', '--body-file', '-'], PASSING]);
  assert.deepEqual(reads, ['file', 'stdin'], 'each source is read once');
});
