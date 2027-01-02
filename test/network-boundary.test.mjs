// ABOUTME: Refuses unreviewed protected-name mentions and network routes in the production import closure.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { parse, tokenizer } from 'acorn';

// proves R-SAFE-11
test('P1 to P9: unreviewed mentions are refused in every static name form on their cooked value', () => {
  const classes = [
    ['P1', ['runCommand']],
    ['P2', ['child_process', 'node:child_process', 'childProcess', 'spawn', 'spawnSync', 'execFile']],
    ['P3', ['env', 'environment', 'gitEnvironment']],
    ['P4', ['env']], // process.env is gated by the env member, as Table P specifies.
    ['P5', ['URL', '__proto__']],
    ['P6', ['stepAnswer', 'stepDispatch', 'dispatchStep', 'provisioning', 'step', 'run', 'command']],
    ['P7', ['protectedWrapper']],
    ['P8', ['process']],
    ['P9', ['ps', 'lsof', 'PS', 'LSOF', 'tool', 'PS_ENV', 'shell']],
  ];
  const forms = [
    ['binding identifier', (name) => `const ${name} = 0;`, true],
    ['reference identifier', (name) => `function local(${name}) { return ${name}; }`, true],
    ['escaped identifier', (name) => `const \\u${name.charCodeAt(0).toString(16).padStart(4, '0')}${name.slice(1)} = 0;`, true],
    ['dotted member', (name) => `const holder = {}; holder.${name};`, true],
    ['computed string member', (name) => `const holder = {}; holder[${JSON.stringify(name)}];`],
    ['computed template member', (name) => `const holder = {}; holder[\`${name}\`];`],
    ['optional member', (name) => `const holder = {}; holder?.[${JSON.stringify(name)}];`],
    ['object key', (name) => `const holder = { ${JSON.stringify(name)}: 0 };`],
    ['destructuring key', (name) => `const { ${JSON.stringify(name)}: local } = {};`],
    ['class field', (name) => `class Holder { [${JSON.stringify(name)}] = 0; }`],
    ['class method', (name) => `class Holder { [${JSON.stringify(name)}]() {} }`],
    ['imported name', (name) => `import { ${JSON.stringify(name)} as local } from 'node:path';`],
    ['import binding', (name) => `import { value as ${name} } from 'node:path';`, true],
    ['exported name', (name) => `const local = 0; export { local as ${JSON.stringify(name)} };`],
    ['re-exported name', (name) => `export { ${JSON.stringify(name)} as local } from 'node:path';`],
    ['module specifier', (name) => `import ${JSON.stringify(name)};`],
    ['string literal', (name) => `${JSON.stringify(name)};`],
    ['template literal', (name) => `\`${name}\`;`],
    ['escaped string', (name) => `'\\x${name.charCodeAt(0).toString(16)}${name.slice(1)}';`],
    ['escaped template', (name) => `\`\\x${name.charCodeAt(0).toString(16)}${name.slice(1)}\`;`],
  ];
  const missed = [];
  for (const [group, names] of classes) for (const name of names) for (const [form, make, identifier] of forms) {
    if (identifier && !/^[A-Za-z_$][\w$]*$/.test(name)) continue;
    let source = make(name);
    let report;
    if (group === 'P7') {
      const seed = ['const runCommand = () => 0;', 'export function protectedWrapper() { return runCommand({}); }'];
      const sites = seed.map((text, index) => ({ file: 'seed.mjs', text, mentions: index + 1, line: index + 1, reason: 'The fixture starter and its reviewed wrapper declaration.' }));
      if (form === 'binding identifier' || form === 'escaped identifier') {
        const binding = form === 'escaped identifier' ? '\\u0070rotectedWrapper' : name;
        source = `function ${binding}() {\n  native.spawn();\n}\nconst native = {};`;
        sites.push({ file: 'fixture.mjs', text: '  native.spawn();', mentions: 1, line: 2, reason: 'The reviewed native call makes its enclosing declaration a wrapper.' });
      }
      if (form === 'reference identifier') source = `${name};`;
      if (form === 'import binding') source = "import { protectedWrapper } from './seed.mjs';";
      const tree = new Map([['entry.mjs', "import './seed.mjs'; import './fixture.mjs';"], ['seed.mjs', seed.join('\n')], ['fixture.mjs', source]]);
      report = networkReport((file) => tree.get(file), ['entry.mjs'], sites);
    } else report = networkReport(() => source, ['fixture.mjs'], []);
    if (!report.violations.some((line) => line.startsWith('fixture.mjs:1 P ') && line.includes(JSON.stringify(name)))) missed.push(`${group} / ${name} / ${form}`);
  }
  assert.deepEqual(missed, [], 'Every unreviewed protected mention must name its file, line and cooked name');
  assert.deepEqual(networkReport(() => '// env runCommand URL\n"prefix env suffix"; `environment suffix`;', ['fixture.mjs'], []).violations, [], 'Comments and literals with a different cooked value are not mentions');
});

// proves R-SAFE-11
test('P7: reviewed wrapper calls reach a fixed point and retain static import identity', () => {
  const file = 'wrappers.mjs';
  const lines = [
    'const runCommand = () => 0;',
    'export function leaf() { return runCommand({}); }',
    'export function middle() { return leaf(); }',
    'export function outer() { return middle(); }',
  ];
  const sites = lines.map((text, index) => ({ file, text, mentions: index === 0 ? 1 : 2, line: index + 1, reason: 'A reviewed fixture starter or fixed-point wrapper.' }));
  const imported = "import { outer as start } from './wrappers.mjs';";
  const tree = new Map([[file, lines.join('\n')], ['entry.mjs', `${imported}\nstart();`]]);
  const reviewed = [...sites, { file: 'entry.mjs', text: imported, mentions: 2, line: 1, reason: 'The reviewed import retains the outer wrapper identity.' }];
  const report = networkReport((name) => tree.get(name), ['entry.mjs'], reviewed);
  assert.ok(report.violations.some((line) => line.startsWith('entry.mjs:2 P ') && line.includes('"start"')), 'The third-hop wrapper remains protected through its imported local name');
  tree.set('entry.mjs', imported);
  assert.deepEqual(networkReport((name) => tree.get(name), ['entry.mjs'], reviewed).violations, [], 'Every reviewed hop is admitted after the fixed point');
  for (const shadow of [
    'function local(outer) { return outer(); }',
    '{ const outer = () => 0; outer(); }',
    'try { throw 0; } catch (outer) { outer(); }',
    'const local = function outer() { return outer; };',
  ]) {
    tree.set(file, `${lines.join('\n')}\n${shadow}`);
    assert.deepEqual(networkReport((name) => tree.get(name), [file], sites).violations, [], `Only identifiers of a different declaration are exempt: ${shadow}`);
  }
  for (const mention of [
    'const holder = { outer: 0 };',
    'const holder = {}; holder.outer;',
    'const holder = {}; holder["outer"];',
    'const { outer: local } = {};',
    'const local = 0; export { local as outerName }; "outer";',
    'function local(value = outer) { var outer; return value; }',
    'switch (outer()) { case 0: let outer; }',
  ]) {
    tree.set(file, `${lines.join('\n')}\n${mention}`);
    assert.ok(networkReport((name) => tree.get(name), [file], sites).violations.some((line) => line.startsWith(`${file}:5 P `) && line.includes('"outer"')), `A key, literal or original declaration reference is protected: ${mention}`);
  }
});

// proves R-SAFE-11
test('P reviewed lines: only the exact text and independently counted mentions are admitted', () => {
  for (const [text, mentions] of [
    ['const env = {};', 1],
    ['const env = {}; const holder = { env };', 2],
    ['const { env: environment } = {};', 2],
    ["import { env } from 'node:path';", 1],
    ['const env = 0; export { env };', 2],
    ["'\\x65nv';", 1],
    ['`\\x65nv`;', 1],
    ['class Holder { #env = 0; value() { return this.#env; } }', 2],
    ['const childProcess = {}; const holder = { get spawn() { return childProcess.spawn; } };', 4],
  ]) {
    const site = { file: 'fixture.mjs', text, mentions, line: 1, reason: 'An independently counted mention fixture.' };
    assert.deepEqual(networkReport(() => text, ['fixture.mjs'], [site]).violations, [], `The reviewed line admits its ${mentions} source occurrences: ${text}`);
    const wrong = networkReport(() => text, ['fixture.mjs'], [{ ...site, mentions: mentions + 1 }]);
    assert.ok(wrong.violations.some((line) => line.startsWith('fixture.mjs:1 P ')), `A wrong declared mention count refuses ${text}`);
  }
});

// proves R-SAFE-11
test('P missing entries: a reviewed line absent from the closure refuses its inventory entry', () => {
  const site = { file: 'fixture.mjs', text: 'process.env;', mentions: 1, line: 1, reason: 'The fixture engine environment read.' };
  for (const source of ['process.version;', '// process.env;']) {
    const report = networkReport(() => source, ['fixture.mjs'], [site]);
    assert.ok(report.violations.some((line) => line.startsWith('fixture.mjs:1 P ') && line.includes('entry 1') && line.includes(site.text)), `A missing reviewed entry is refused even after its last protected mention is removed: ${source}`);
  }
  const outside = networkReport(() => '0;', ['fixture.mjs'], [{ ...site, file: 'outside.mjs' }]);
  assert.ok(outside.violations.some((line) => line.startsWith('outside.mjs:1 P ') && line.includes('entry 1')), 'An inventory entry outside the reached closure is also missing');
});

// proves R-SAFE-11
test('P duplicate lines: each inventory entry admits exactly one source occurrence', () => {
  const site = { file: 'fixture.mjs', text: 'process.env;', mentions: 1, line: 1, reason: 'One fixture engine environment read.' };
  const report = networkReport(() => 'process.env;\nprocess.env;', ['fixture.mjs'], [site]);
  assert.ok(report.violations.some((line) => line.startsWith('fixture.mjs:2 P ') && line.includes('"env"')), 'The duplicate line needs its own reviewed entry');
  assert.deepEqual(networkReport(() => 'process.env;\nprocess.env;', ['fixture.mjs'], [site, { ...site, line: 2 }]).violations, [], 'Two identical source lines require two entries');
  assert.deepEqual(networkReport(() => '\nprocess.env;', ['fixture.mjs'], [site]).violations, [], 'The stored line number is a missing-entry diagnostic, never an admission condition');
  const text = 'export const checked = () => 1;';
  const pin = { file: 'fixture.mjs', name: 'checked', kind: 'statement', text, start: 0, ordinal: 0, line: 1, reason: 'One reviewed fixture producer.' };
  const duplicate = networkReport(() => `${text}\n${text}`, ['fixture.mjs'], [], [pin]);
  assert.ok(duplicate.violations.some((line) => line.startsWith('fixture.mjs:2 P pin ') && line.includes('checked')), 'The duplicate top-level pin is refused even when duplicate exports cannot parse');
  const comment = `/* ${text} */\n${text}`;
  assert.deepEqual(networkReport(() => comment, ['fixture.mjs'], [], [pin]).violations, [], 'An exact copy inside a leading comment is outside the parser statement range');
  const filePin = { file: 'fixture.sh', name: 'fixture script', kind: 'file', text: '#!/bin/sh\nexit 0\n', line: 1, reason: 'One complete local program.' };
  const files = new Map([['fixture.mjs', '0;'], ['fixture.sh', filePin.text.repeat(2)]]);
  const doubledFile = networkReport((file) => files.get(file), ['fixture.mjs'], [], [filePin]);
  assert.ok(doubledFile.violations.some((line) => line.startsWith('fixture.sh:3 P pin ') && line.includes(filePin.name)), 'A whole-file pin cannot be duplicated');

});

// proves R-SAFE-11
test('P changed lines: changing one character of a reviewed source line is refused', () => {
  const site = { file: 'fixture.mjs', text: 'const env = 0;', mentions: 1, line: 1, reason: 'The fixture environment declaration.' };
  const report = networkReport(() => 'const env = 1;', ['fixture.mjs'], [site]);
  assert.ok(report.violations.some((line) => line.startsWith('fixture.mjs:1 P ') && line.includes('"env"')), 'One changed character invalidates the exact reviewed line');
  const text = 'export const checked = () => {\n  // inside\n  return 1;\n};';
  const pin = { file: 'fixture.mjs', name: 'checked', kind: 'statement', text, start: 0, ordinal: 0, line: 1, reason: 'The complete fixture producer.' };
  const first = text.indexOf('1');
  for (const index of [first, ...Array.from({ length: text.length }, (_, index) => index).filter((index) => index !== first)]) {
    const changed = text.slice(0, index) + (text[index] === 'x' ? 'y' : 'x') + text.slice(index + 1);
    const line = text.slice(0, index).split('\n').length;
    const result = networkReport(() => changed, ['fixture.mjs'], [], [pin]);
    assert.ok(result.violations.some((message) => message.startsWith(`fixture.mjs:${line} P pin `) && message.includes('checked')), `Every character in the parser range is pinned, including comments: ${index}`);
  }
  const script = '#!/bin/sh\nexit 0\n';
  const filePin = { file: 'fixture.sh', name: 'fixture script', kind: 'file', text: script, line: 1, reason: 'The complete fixture program.' };
  for (let index = 0; index < script.length; index += 1) {
    const changed = script.slice(0, index) + (script[index] === 'x' ? 'y' : 'x') + script.slice(index + 1);
    const line = script.slice(0, index).split('\n').length;
    const result = networkReport((file) => file === 'fixture.sh' ? changed : '0;', ['fixture.mjs'], [], [filePin]);
    assert.ok(result.violations.some((message) => message.startsWith(`fixture.sh:${line} P pin `) && message.includes(filePin.name)), `Every script byte is pinned: ${index}`);
  }

  const original = packageReport();
  for (const actualPin of WHOLE_TEXT_PINS) {
    const source = original.pinnedFiles.get(actualPin.file);
    if (actualPin.kind === 'statement') {
      const statement = original.modules.get(actualPin.file).program.body[actualPin.ordinal];
      assert.equal(source.slice(statement.start, statement.end), actualPin.text, 'A real pin is exactly its parser statement range, including export and excluding the leading comment');
    }
    for (const index of new Set([0, actualPin.text.indexOf('//'), Math.floor(actualPin.text.length / 2), actualPin.text.length - 1].filter((index) => index >= 0))) {
      const start = actualPin.kind === 'file' ? 0 : actualPin.start;
      const absolute = start + index;
      const changed = source.slice(0, absolute) + (source[absolute] === 'x' ? 'y' : 'x') + source.slice(absolute + 1);
      const read = (file) => file === actualPin.file ? changed : original.pinnedFiles.get(file) ?? original.modules.get(file)?.source;
      const result = networkReport(read, ENTRY_POINTS, REVIEWED_SITES, WHOLE_TEXT_PINS);
      const line = source.slice(0, absolute).split('\n').length;
      assert.ok(result.violations.some((message) => message.startsWith(`${actualPin.file}:${line} P pin `) && message.includes(actualPin.name)), `The real ${actualPin.name} pin refuses a changed character at ${line}`);
    }
  }

});

// proves R-SAFE-11
test('N1 and N2: the closure refuses unlisted built-ins through imports, re-exports and literal imports', () => {
  for (const specifier of ['node:https', 'node:child_process', 'http', 'dns/promises', 'node:dns/promises', '_http_client', '_http_agent', '_tls_wrap', 'inspector', 'node:quic', 'module', 'cluster', 'vm', 'worker_threads']) {
    for (const source of [`import '${specifier}';`, `export * from '${specifier}';`, `import('${specifier}');`]) {
      const report = networkReport(() => source, ['fixture.mjs']);
      assert.ok(report.violations.some((line) => line.includes('fixture.mjs:1') && line.includes('N1') && line.includes(specifier)), `N1 must refuse ${source}: ${report.violations.join('\n')}`);
    }
  }
  assert.deepEqual(networkReport(() => "import 'fs'; import 'node:fs';", ['fixture.mjs']).violations, []);
  for (const file of ['src/substrate/browser.mjs', 'src/substrate/forge/app.mjs', 'src/cli/setup-gate.mjs', 'fixture.mjs']) {
    for (const specifier of ['node:http', 'http']) {
      assert.ok(networkReport(() => `import '${specifier}';`, [file]).violations.some((line) => line.startsWith(`${file}:1 N1`) && line.includes(specifier)), `N1 must refuse ${specifier} in ${file}`);
    }
  }
  assert.deepEqual(networkReport(() => "import { createServer } from 'node:http';", ['src/substrate/confirmation.mjs']).violations, [], 'node:http is admitted in the receiver alone');
  const nativeImport = "import 'node:child_process';";
  assert.deepEqual(networkReport(() => nativeImport, ['src/substrate/host.mjs'], [{ file: 'src/substrate/host.mjs', text: nativeImport, mentions: 1, line: 1, reason: 'The native import control is confined to the real host.' }]).violations, []);
  const tree = new Map([
    ['entry.mjs', "import './static.mjs'; export * from './exported.mjs'; import('./literal.mjs');"],
    ['static.mjs', "import './entry.mjs'; import 'node:net';"],
    ['exported.mjs', "export * from 'node:tls';"],
    ['literal.mjs', "import('node:http2');"],
  ]);
  const report = networkReport((file) => tree.get(file), ['entry.mjs']);
  for (const file of ['static.mjs', 'exported.mjs', 'literal.mjs']) {
    assert.ok(report.violations.some((line) => line.startsWith(`${file}:1 N1`)), `the closure must follow ${file}: ${report.violations.join('\n')}`);
  }
});

// proves R-SAFE-11
test('N1 admits node:module in src/config/pin.mjs alone', () => {
  const guard = "import { isBuiltin, registerHooks } from 'node:module';";
  assert.deepEqual(networkReport(() => guard, ['src/config/pin.mjs']).violations, []);
  for (const file of ['src/cli/doctor.mjs', 'src/config/validate.mjs', 'fixture.mjs']) {
    const report = networkReport(() => guard, [file]);
    assert.ok(report.violations.some((line) => line.startsWith(`${file}:1 N1`) && line.includes('node:module')), `${file}: ${report.violations.join('\n')}`);
  }
});

// proves R-SAFE-11
test('N1 admits node:worker_threads in src/config/live.mjs under the re-read\'s one import and one worker alone', () => {
  const live = [LIVE_REREAD.text, `const worker = ${LIVE_REREAD.worker} { workerData: 1 });`].join('\n');
  assert.deepEqual(networkReport(() => live, [LIVE_REREAD.file]).violations.filter((line) => line.includes(' N1 ')), [], 'the re-read\'s own import is admitted');
  const refused = (file, source) => networkReport(() => source, [file]).violations.some((line) => line.startsWith(`${file}:1 N1`) && line.includes('node:worker_threads'));
  assert.ok(refused('src/config/validate.mjs', live), 'refused in another file');
  assert.ok(refused(LIVE_REREAD.file, `${live}\nnew Worker('./other.mjs');`), 'refused with a second worker');
  assert.ok(refused(LIVE_REREAD.file, `${live}\nconst evaluated = 'eval';`), 'refused where the module evaluates a string');
});

// proves R-SAFE-11
test('the workflow code is walked, exempt from Table P\'s names only where the workflow root alone reaches it, and refused any Node built-in anywhere in its closure', () => {
  const root = TEMPORAL_WORKFLOW.file;
  const tree = (files) => (file) => files[file] ?? '';
  const sandboxed = { [root]: "import './scheduling-only.mjs';", 'src/scheduling/scheduling-only.mjs': 'export const chosen = (runCommand, dispatch) => [runCommand, dispatch];' };
  const unreviewed = (report, file) => report.violations.filter((line) => line.startsWith(`${file}:`) && / P refuses /.test(line));
  assert.deepEqual(unreviewed(networkReport(tree(sandboxed), ['src/cli/rigger.mjs', root]), 'src/scheduling/scheduling-only.mjs'), [], 'a mention in a module only the workflow root reaches is admitted');
  const shared = { ...sandboxed, 'src/cli/rigger.mjs': "import '../scheduling/scheduling-only.mjs';" };
  assert.ok(unreviewed(networkReport(tree(shared), ['src/cli/rigger.mjs', root]), 'src/scheduling/scheduling-only.mjs').length > 0, 'the same mention in a module another root also reaches is refused');
  for (const specifier of ['node:fs', 'node:path', 'fs']) {
    const reaching = { ...shared, 'src/scheduling/scheduling-only.mjs': `import '${specifier}';` };
    assert.ok(networkReport(tree(reaching), ['src/cli/rigger.mjs', root]).violations.some((line) => line.startsWith('src/scheduling/scheduling-only.mjs:1 N1') && line.includes(specifier)), `${specifier} in the workflow closure, shared or not, is refused`);
  }
  for (const [source, what] of [['globalThis.fetch("https://example.invalid");', 'N4'], ['process.umask();', 'process appearance']]) {
    const report = networkReport(tree({ ...sandboxed, 'src/scheduling/scheduling-only.mjs': source }), ['src/cli/rigger.mjs', root]);
    assert.ok(report.violations.some((line) => line.startsWith('src/scheduling/scheduling-only.mjs:1 ') && line.includes(what)), `${what} still binds the workflow code: ${report.violations.join('\n')}`);
  }
});

// proves R-SAFE-11
test('a module a closure module loads by path, new URL with a relative literal over import.meta.url, is refused where the closure does not reach it', () => {
  const files = { 'src/cli/rigger.mjs': "const bundled = new URL('./workflow.mjs', import.meta.url);", 'src/cli/reached.mjs': '' };
  assert.deepEqual(pathLoads(networkReport((file) => files[file] ?? '', ['src/cli/rigger.mjs']).modules), ['src/cli/rigger.mjs:1 loads src/cli/workflow.mjs by path, which the closure does not reach']);
  assert.deepEqual(pathLoads(networkReport((file) => files[file] ?? '', ['src/cli/rigger.mjs', 'src/cli/workflow.mjs']).modules), [], 'a path the closure reaches is admitted');
  assert.deepEqual(pathLoads(networkReport(() => 'const self = new URL(import.meta.url);', ['src/cli/rigger.mjs']).modules), [], 'the module naming itself loads nothing else');
  assert.deepEqual(pathLoads(networkReport(() => "const shim = new URL('./table.sh', import.meta.url);", ['src/cli/rigger.mjs']).modules), [], 'a file that is no module is no module load');
});

/** Built-ins in the reviewed closure, each admitted for the operation it supplies. */
const BUILTINS = new Map([
  ['node:child_process', 'OS process starts and reads, only in the real host.'],
  ['node:crypto', 'Hashes and dispatch identifiers.'],
  ['node:events', 'Local event and child-process lifecycle coordination.'],
  ['node:fs', 'Local files and directory metadata.'],
  ['node:http', 'The receiver\'s listener for the browser\'s confirmation, on 127.0.0.1 alone.'],
  ['node:module', 'The config pin\'s guard refusing every import a pinned config makes of a module not built in, only in src/config/pin.mjs.'],
  ['node:os', 'The account home directory.'],
  ['node:path', 'Filesystem path construction and comparison.'],
  ['node:readline', 'The terminal confirmation input.'],
  ['node:timers/promises', 'The real host clock pause.'],
  ['node:tls', 'The runtime\'s bundled certificate authorities, read by the Temporal adapter alone.'],
  ['node:url', 'File URL conversion and parsing.'],
  ['node:util', 'Inspection and plain-data type checks.'],
  ['node:worker_threads', 'The live settings\' re-read in a worker running its own module, only in src/config/live.mjs (`rereadImport`).'],
]);

/** Table P gates the first mention of a capability, before any alias can be made. */
const PROTECTED_NAMES = new Map([
  ['runCommand', 'P1: the L0 process starter.'],
  ['child_process', 'P2: the bare native-process module specifier.'],
  ['node:child_process', 'P2: the native-process module specifier.'],
  ['childProcess', 'P2: the reviewed native-process namespace.'],
  ['spawn', 'P2: the asynchronous native process start.'],
  ['spawnSync', 'P2: the synchronous native process start.'],
  ['execFile', 'P2: the native program reader.'],
  ['env', 'P3/P4: dispatch options and the engine process.env member.'],
  ['environment', 'P3: the environment prepared for a dispatch.'],
  ['gitEnvironment', 'P3: the engine-environment copier used by git and dispatch.'],
  ['URL', 'P5: the URL constructor gates every route to its prototype.'],
  ['__proto__', 'P5: the ordinary prototype member.'],
  ['stepAnswer', 'P6: the L2 configured-step producer.'],
  ['stepDispatch', 'P6: the configured step to shell-input adapter.'],
  ['dispatchStep', 'P6: the L3 configured-step dispatch helper.'],
  ['provisioning', 'P6: the declared configured-step collection.'],
  ['step', 'P6: the configured step and its selectors.'],
  ['run', 'P6: the configured command line and reviewed execution functions.'],
  ['command', 'P6: the program selected for an execution.'],
  ['ps', 'P9: the process-table program passed to local readers.'],
  ['lsof', 'P9: the program used to census working directories.'],
  ['PS', 'P9: the exported default process-table program.'],
  ['LSOF', 'P9: the exported default cwd census program.'],
  ['tool', 'P9: a reader-selected program or a tool permission name.'],
  ['PS_ENV', 'P9: the fixed environment of local process-table reads.'],
  ['shell', 'P9: the native option that can turn arguments into shell input.'],
]);

/** Identifier and literal spellings are compared on their decoded value. */
const mentionedName = (node) => ['Identifier', 'PrivateIdentifier'].includes(node.type) ? node.name
  : node.type === 'Literal' && typeof node.value === 'string' ? node.value
    : node.type === 'TemplateLiteral' && node.expressions.length === 0 ? node.quasis[0].value.cooked : undefined;

/** Count source occurrences once, including shorthand nodes Acorn exposes in two roles. */
function protectedMentions(program, wrappers, file) {
  const found = new Map();
  const { lookup, bindings } = lexical(program);
  for (const { node, parent } of nodes(program)) {
    const name = mentionedName(node);
    const identifier = node.type === 'Identifier' && (bindings.has(node) || referenceIdentifier(node, parent, bindings))
      && !(parent?.type === 'Property' && parent.key === node) && !(parent?.type === 'ImportSpecifier' && parent.imported === node);
    const declaration = identifier && lookup(node);
    const imported = identifier && wrappers?.targets(declaration).some((target) => wrappers.functions.has(target));
    const wrapper = imported || (wrappers?.names.has(name) && (!identifier || !declaration));
    if (PROTECTED_NAMES.has(name) || wrapper) found.set(`${node.start}:${node.end}`, { name, line: node.loc.start.line });
  }
  return [...found.values()];
}

/** P8 admits only the process members used for these reviewed local operations. */
const PROCESS_MEMBERS = new Map([
  ['argv', 'Reads CLI arguments.'],
  ['cpuUsage', 'Records local CPU usage in reader diagnostics.'],
  ['cwd', 'Reads the local current working directory.'],
  ['env', 'Reads the account environment; P3/P4 also pin each env mention.'],
  ['exit', 'Ends the CLI with its result status.'],
  ['exitCode', 'Sets the gate CLI result status.'],
  ['getuid', 'Reads the account uid for local census and launchd queries.'],
  ['kill', 'Signals a local recorded process or group.'],
  ['listenerCount', 'Checks whether an intercepted signal has another listener.'],
  ['listeners', 'Reads local process signal listeners.'],
  ['on', 'Registers local exit and listener-change handlers.'],
  ['pid', 'Reads the local engine process identity.'],
  ['platform', 'Selects the local OS process and filesystem adapters.'],
  ['prependListener', 'Installs the local exit-cleanup signal handler first.'],
  ['removeListener', 'Removes a local signal handler.'],
  ['stderr', 'Writes local diagnostics and observes the error stream.'],
  ['stdin', 'Reads local terminal confirmation input.'],
  ['stdout', 'Writes local CLI results.'],
  ['versions', 'Checks the running Node version.'],
]);

/** No process object may be captured, destructured, reflected on or indexed dynamically. */
function processReport(file, program) {
  const parents = new WeakMap();
  for (const { node, parent } of nodes(program)) if (parent) parents.set(node, parent);
  const refused = new Map();
  for (const { node, parent } of nodes(program)) {
    if (mentionedName(node) !== 'process') continue;
    let object = node.type === 'Identifier' ? node : undefined;
    if (parent?.type === 'MemberExpression' && parent.property === node && ['globalThis', 'global'].includes(parent.object.name) && memberName(parent) === 'process') object = parent;
    while (object && parents.get(object)?.type === 'ChainExpression') object = parents.get(object);
    const access = object && parents.get(object);
    if (access?.type === 'MemberExpression' && access.object === object && PROCESS_MEMBERS.has(memberName(access))) continue;
    const name = access?.type === 'MemberExpression' && access.object === object ? memberName(access) ?? 'process' : 'process';
    refused.set(`${node.start}:${node.end}`, `${file}:${node.loc.start.line} P refuses process appearance ${JSON.stringify(name)}`);
  }
  return [...refused.values()];
}

// proves R-SAFE-11
test('P8: only listed literal process members may receive the engine object', () => {
  for (const object of ['process', 'globalThis.process', 'global.process']) {
    for (const access of ['.cwd()', '["cwd"]()', '[`\\x63wd`]()', '?.cwd()']) {
      const source = `${object}${access};`;
      assert.deepEqual(networkReport(() => source, ['fixture.mjs']).violations, [], `P8 admits this literal local operation: ${source}`);
    }
  }
  const forbidden = [
    ['const saved = process;', 'process'],
    ['const { execve: start } = process;', 'process'],
    ['const saved = { ...process };', 'process'],
    ['function local(value = process) {}', 'process'],
    ['Reflect.get(process, "cwd");', 'process'],
    ['const key = "cwd"; process[key];', 'process'],
    ['const saved = globalThis.process;', 'process'],
    ['global.process;', 'process'],
    ['const saved = global["process"];', 'process'],
    ['Reflect.get(globalThis.process, "cwd");', 'process'],
  ];
  for (const object of ['process', 'globalThis.process', 'global["process"]']) {
    for (const member of ['execve', 'loadEnvFile', 'getBuiltinModule', 'unreviewedMember']) {
      for (const access of [`.${member}`, `[${JSON.stringify(member)}]`, `[\`${member}\`]`]) forbidden.push([`${object}${access};`, member]);
    }
  }
  for (const [source, name] of forbidden) {
    const report = networkReport(() => source, ['fixture.mjs']);
    assert.ok(report.violations.some((line) => line.startsWith('fixture.mjs:1 P ') && line.includes(JSON.stringify(name))), `P8 refuses ${name}: ${source}`);
  }
  for (const source of ['globalThis["process"].cwd();', 'global[`process`].cwd();']) {
    assert.ok(networkReport(() => source, ['fixture.mjs']).violations.some((line) => line.startsWith('fixture.mjs:1 N4 ')), 'N4 still refuses computed access on the global object itself');
  }
});

/** Every protected mention is refused until its exact source line is reviewed. */
function mentionReport(modules, sites, wrappers) {
  const violations = [];
  const used = new Set();
  for (const [file, { program, source }] of modules) {
    const lines = source.split(/\r\n|[\r\n\u2028\u2029]/);
    const mentions = new Map();
    for (const { name, line } of protectedMentions(program, wrappers, file)) {
      if (!mentions.has(line)) mentions.set(line, []);
      mentions.get(line).push(name);
    }
    for (const [line, names] of mentions) {
      const index = sites.findIndex((entry, index) => !used.has(index) && entry.file === file && entry.text === lines[line - 1] && entry.mentions === names.length);
      if (index === -1) for (const name of new Set(names)) violations.push(`${file}:${line} P refuses ${JSON.stringify(name)}`);
      else used.add(index);
    }
  }
  sites.forEach((entry, index) => {
    if (!used.has(index)) violations.push(`${entry.file}:${entry.line} P missing inventory entry ${index + 1}: ${entry.text}`);
  });
  return violations;
}

/** Syntax descendants, including imports nested inside a function. */
function* nodes(node, parent = null, owner = '<module>') {
  if (node.type === 'FunctionDeclaration' && node.id) owner = node.id.name;
  if (node.type === 'VariableDeclarator' && ['ArrowFunctionExpression', 'FunctionExpression'].includes(node.init?.type)) owner = node.id.name;
  yield { node, parent, owner };
  for (const value of Object.values(node)) {
    for (const child of Array.isArray(value) ? value : [value]) {
      if (child && typeof child.type === 'string') yield* nodes(child, node, owner);
    }
  }
}

/** P7 follows declaration and import bindings, never assigned values or returned carriers. */
function wrapperModel(modules, sites) {
  const declarations = new WeakMap();
  const models = new Map();
  const calls = [];
  const reviewed = new Set(sites.map(({ file, text }) => JSON.stringify([file, text])));
  const identifierName = (node) => node?.name ?? node?.value;
  for (const [file, { program, source }] of modules) {
    const scope = lexical(program);
    const parents = new WeakMap();
    const functions = new WeakMap();
    const model = { scope, imports: new Map(), exports: new Map(), stars: [] };
    models.set(file, model);
    for (const { node, parent } of nodes(program)) {
      if (parent) parents.set(node, parent);
      if (!['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)) continue;
      const names = new Set();
      const ids = [node.id, parent?.type === 'VariableDeclarator' ? parent.id : undefined].filter((id) => id?.type === 'Identifier');
      for (const id of ids) names.add(id.name);
      if (['Property', 'MethodDefinition', 'PropertyDefinition'].includes(parent?.type) && memberName(parent) !== undefined) names.add(memberName(parent));
      if (parent?.type === 'ExportDefaultDeclaration') names.add('default');
      const record = { file, node, names: [...names], line: node.loc.start.line };
      functions.set(node, record);
      for (const id of ids) declarations.set(id, record);
    }
    for (const statement of program.body) {
      if (statement.type === 'ImportDeclaration') {
        const target = posix.normalize(posix.join(posix.dirname(file), statement.source.value));
        for (const specifier of statement.specifiers) model.imports.set(scope.lookup(specifier.local), { file: target, name: specifier.type === 'ImportDefaultSpecifier' ? 'default' : specifier.type === 'ImportNamespaceSpecifier' ? '*' : identifierName(specifier.imported) });
      }
      if (statement.type === 'ExportNamedDeclaration') {
        if (statement.declaration) for (const { node } of nodes(statement.declaration)) {
          if (node.type === 'Identifier' && scope.bindings.has(node) && scope.lookup(node) === scope.root.names.get(node.name)) model.exports.set(node.name, { binding: scope.lookup(node) });
        }
        for (const specifier of statement.specifiers) model.exports.set(identifierName(specifier.exported), statement.source
          ? { file: posix.normalize(posix.join(posix.dirname(file), statement.source.value)), name: identifierName(specifier.local) }
          : { binding: scope.lookup(specifier.local) });
      }
      if (statement.type === 'ExportDefaultDeclaration') model.exports.set('default', functions.has(statement.declaration) ? { function: functions.get(statement.declaration) } : { binding: scope.lookup(statement.declaration) });
      if (statement.type === 'ExportAllDeclaration' && !statement.exported) model.stars.push(posix.normalize(posix.join(posix.dirname(file), statement.source.value)));
    }
    const lines = source.split('\n');
    for (const { node } of nodes(program)) {
      if (!['CallExpression', 'NewExpression'].includes(node.type) || !reviewed.has(JSON.stringify([file, lines[node.loc.start.line - 1]]))) continue;
      const enclosing = [];
      for (let ancestor = parents.get(node); ancestor; ancestor = parents.get(ancestor)) if (functions.has(ancestor)) enclosing.push(functions.get(ancestor));
      calls.push({ file, node, enclosing });
    }
  }
  const functions = new Set();
  const names = new Set();
  const importedBindings = new Map([...models.values()].flatMap((model) => [...model.imports]));
  const exported = (file, name, seen) => {
    const key = JSON.stringify([file, name]);
    if (seen.has(key)) return [];
    seen = new Set([...seen, key]);
    const model = models.get(file);
    const entry = model?.exports.get(name);
    if (entry?.function) return [entry.function];
    if (entry?.binding) return resolve(entry.binding, seen);
    if (entry?.file) return exported(entry.file, entry.name, seen);
    return name === 'default' ? [] : (model?.stars ?? []).flatMap((target) => exported(target, name, seen));
  };
  const resolve = (binding, seen) => {
    if (!binding || seen.has(binding)) return [];
    seen = new Set([...seen, binding]);
    const local = [...binding.declarations].map((id) => declarations.get(id)).filter(Boolean);
    const imported = importedBindings.get(binding);
    return [...local, ...(imported && imported.name !== '*' ? exported(imported.file, imported.name, seen) : [])];
  };
  const cache = new Map();
  const targets = (binding) => {
    if (!cache.has(binding)) cache.set(binding, resolve(binding, new Set()));
    return cache.get(binding);
  };
  const starters = new Set(['runCommand', 'spawn', 'spawnSync', 'execFile']);
  const starts = (file, expression) => {
    if (expression?.type === 'ChainExpression') return starts(file, expression.expression);
    if (expression?.type === 'Identifier') {
      const binding = models.get(file).scope.lookup(expression);
      return starters.has(expression.name) || targets(binding).some((target) => functions.has(target)) || (!binding && names.has(expression.name));
    }
    if (expression?.type === 'MemberExpression') {
      const name = memberName(expression);
      return starters.has(name) || names.has(name) || (['call', 'apply'].includes(name) && starts(file, expression.object));
    }
    return expression?.type === 'CallExpression' && expression.callee.type === 'MemberExpression' && memberName(expression.callee) === 'bind' && starts(file, expression.callee.object);
  };
  let changed;
  do {
    changed = false;
    for (const { file, node, enclosing } of calls) if (starts(file, node.callee)) for (const record of enclosing) {
      if (!functions.has(record)) {
        functions.add(record);
        record.reason = `P7: contains a reviewed call to a starter or wrapper name at ${file}:${node.loc.start.line}.`;
        changed = true;
      }
    }
    for (const record of functions) for (const name of record.names) if (!names.has(name)) { names.add(name); changed = true; }
    for (const [file, model] of models) for (const name of model.exports.keys()) {
      if (!names.has(name) && exported(file, name, new Set()).some((record) => functions.has(record))) { names.add(name); changed = true; }
    }
  } while (changed);
  const list = [...functions].filter((record) => record.names.length).map(({ file, names, line, reason }) => ({ file, names, line, reason })).sort((left, right) => left.file.localeCompare(right.file) || left.line - right.line);
  return { functions, names, targets, starts, list };
}

/** Pins compare parser statement ranges; token starts exclude copies in comments or strings. */
function pinReport(read, modules, pins) {
  const violations = [];
  const files = new Map();
  const lineAt = (source, index) => source.slice(0, index).split(/\r\n|[\r\n\u2028\u2029]/).length;
  for (const pin of pins) {
    const source = modules.get(pin.file)?.source ?? read(pin.file);
    files.set(pin.file, source);
    let starts;
    let statement;
    if (pin.kind === 'file') {
      starts = [];
      for (let index = source.indexOf(pin.text); index !== -1; index = source.indexOf(pin.text, index + pin.text.length)) starts.push(index);
    } else {
      starts = [];
      try {
        for (const token of tokenizer(source, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true })) {
          if (source.startsWith(pin.text, token.start)) starts.push(token.start);
        }
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
      const body = modules.get(pin.file)?.program.body ?? [];
      statement = body.find((entry) => {
        const declaration = entry.declaration ?? entry;
        return declaration.id?.name === pin.name || declaration.declarations?.some(({ id }) => id.name === pin.name);
      });
      // Ordinal and original offset locate a missing/invalid pin's diagnostic, never admit it.
      statement ??= body[pin.ordinal];
    }
    if (starts.length > 1) {
      violations.push(`${pin.file}:${lineAt(source, starts[1])} P pin refuses duplicate ${JSON.stringify(pin.name)}`);
      continue;
    }
    const start = pin.kind === 'file' ? 0 : statement?.start ?? pin.start;
    const actual = pin.kind === 'file' ? source : statement ? source.slice(statement.start, statement.end) : source.slice(start, start + pin.text.length);
    if (starts.length !== 1 || actual !== pin.text) {
      let changed = 0;
      while (changed < pin.text.length && pin.text[changed] === actual[changed]) changed += 1;
      violations.push(`${pin.file}:${lineAt(source, start + changed)} P pin refuses changed ${JSON.stringify(pin.name)}`);
    }
  }
  return { violations, files };
}

/** Follow imports from roots; never execute the modules being checked. */
const parsedModules = new Map();
function networkReport(read, roots, sites = [], pins = []) {
  const modules = new Map();
  const violations = [];
  const dynamic = [];
  const admitted = new Set();
  // Each module's relative imports, and every import of a module not of the package, for the workflow closure's premise.
  const imports = new Map();
  const outside = [];
  const visit = (file) => {
    if (modules.has(file)) return;
    const source = read(file);
    if (parsedModules.get(file)?.source !== source) {
      try {
        parsedModules.set(file, { source, program: parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }) });
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        parsedModules.set(file, { source, program: { type: 'Program', body: [] }, error });
      }
    }
    const { program, error } = parsedModules.get(file);
    if (error) violations.push(`${file}:${error.loc.line} syntax refuses ${error.message}`);
    modules.set(file, { source, program });
    imports.set(file, new Set());
    for (const { node, parent, owner } of nodes(program)) {
      const named = node.type === 'Identifier' ? node.name : ['MemberExpression', 'Property'].includes(node.type) ? memberName(node) : undefined;
      if (['createRequire', 'require'].includes(named) || (['MemberExpression', 'Property'].includes(node.type) && ['binding', '_linkedBinding', 'dlopen', 'getBuiltinModule'].includes(named))) violations.push(`${file}:${node.loc.start.line} N5 refuses ${named}`);
      if (['eval', 'Function'].includes(named)) violations.push(`${file}:${node.loc.start.line} N6 refuses ${named}`);
      if (!['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type)) continue;
      const specifier = node.source?.type === 'Literal' ? node.source.value : undefined;
      if (typeof specifier !== 'string') {
        if (node.type === 'ImportExpression') {
          const exception = DYNAMIC_IMPORTS.find((entry) => entry.file === file && entry.owner === owner && expressionShape(entry.argument) === syntaxShape(node.source));
          const key = `${file}#${owner}#${syntaxShape(node.source)}`;
          dynamic.push({ file, owner, argument: syntaxShape(node.source), line: node.loc.start.line });
          if (!exception || admitted.has(key)) violations.push(`${file}:${node.loc.start.line} N3 refuses import(${source.slice(node.source.start, node.source.end)}) in ${owner}`);
          else admitted.add(key);
        }
        continue;
      }
      if (specifier.startsWith('./') || specifier.startsWith('../')) {
        const imported = posix.normalize(posix.join(posix.dirname(file), specifier));
        imports.get(file).add(imported);
        visit(imported);
      } else {
        // The Temporal SDK enters only through the adapter's own reviewed import declarations.
        if (temporalImport(file, node, specifier, source)) continue;
        outside.push({ file, line: node.loc.start.line, specifier });
        const builtin = specifier.startsWith('node:') ? specifier : `node:${specifier}`;
        if (!BUILTINS.has(builtin) || (builtin === 'node:child_process' && file !== 'src/substrate/host.mjs') || (builtin === 'node:tls' && file !== TEMPORAL_SDK.adapter) || (builtin === 'node:http' && file !== 'src/substrate/confirmation.mjs') || (builtin === 'node:module' && file !== 'src/config/pin.mjs') || (builtin === 'node:worker_threads' && !rereadImport(file, source, builtin))) {
          violations.push(`${file}:${node.loc.start.line} N1 refuses ${specifier}`);
        }
      }
    }
    for (const { node, parent } of unbound(program)) {
      if (['globalThis', 'global'].includes(node.name)) {
        if (parent?.type === 'MemberExpression' && parent.object === node && !parent.computed && GLOBALS.has(memberName(parent))) continue;
        violations.push(`${file}:${node.loc.start.line} N4 refuses ${parent?.type === 'MemberExpression' ? source.slice(parent.start, parent.end) : node.name}`);
      } else if (!GLOBALS.has(node.name)) {
        violations.push(`${file}:${node.loc.start.line} N4 refuses unbound ${node.name}`);
      }
    }
    violations.push(...processReport(file, program));
  };
  for (const root of roots) visit(root);
  const reached = (from) => {
    const seen = new Set();
    const walk = (file) => { if (seen.has(file) || !imports.has(file)) return; seen.add(file); for (const next of imports.get(file)) walk(next); };
    walk(from);
    return seen;
  };
  // The worker bundles the workflow code into its sandbox, where no Node built-in is loaded, so no
  // process can start there: any import of one anywhere in that closure is refused, and Table P's
  // names bind only what another root reaches too.
  const workflow = roots.includes(TEMPORAL_WORKFLOW.file) ? reached(TEMPORAL_WORKFLOW.file) : new Set();
  const elsewhere = new Set(roots.filter((root) => root !== TEMPORAL_WORKFLOW.file).flatMap((root) => [...reached(root)]));
  for (const { file, line, specifier } of outside) if (workflow.has(file)) violations.push(`${file}:${line} N1 refuses ${specifier} in the workflow code`);
  const wrappers = wrapperModel(modules, sites);
  violations.push(...mentionReport(new Map([...modules].filter(([file]) => !workflow.has(file) || elsewhere.has(file))), sites, wrappers));
  const pinned = pinReport(read, modules, pins);
  violations.push(...pinned.violations);
  return { violations, modules, dynamic, wrappers, pinnedFiles: pinned.files };
}

/** Each `new URL('<relative literal>', import.meta.url)` in `modules` naming a JavaScript module the closure does not reach: a module loaded by path, which no import shows. A file of another kind, such as the packaged shell shim, is no module. */
function pathLoads(modules) {
  const unreached = [];
  for (const [file, { program }] of modules) for (const { node } of nodes(program)) {
    const [target, base] = node.type === 'NewExpression' && node.callee.type === 'Identifier' && node.callee.name === 'URL' ? node.arguments : [];
    if (target?.type !== 'Literal' || typeof target.value !== 'string' || !/^\.\.?\/.*\.(mjs|cjs|js)$/.test(target.value)) continue;
    if (base?.type !== 'MemberExpression' || base.object.type !== 'MetaProperty' || memberName(base) !== 'url') continue;
    const loaded = posix.normalize(posix.join(posix.dirname(file), target.value));
    if (!modules.has(loaded)) unreached.push(`${file}:${node.loc.start.line} loads ${loaded} by path, which the closure does not reach`);
  }
  return unreached;
}

// proves R-SAFE-11
test('N3 to N6: the guard refuses unreviewed imports, globals, loaders and code generation by site', () => {
  const cases = [
    ['N3', "const specifier = './other.mjs'; import(specifier);", 'import'],
    ['N3', 'import(`./other.mjs`);', 'import'],
    ['N4', 'fetch("https://example.invalid");', 'fetch'],
    ['N4', 'new WebSocket("wss://example.invalid");', 'WebSocket'],
    ['N4', 'new EventSource("https://example.invalid");', 'EventSource'],
    ['N4', 'new UnreviewedTransport();', 'UnreviewedTransport'],
    ['N4', 'globalThis.fetch("https://example.invalid");', 'globalThis'],
    ['N4', 'globalThis["fetch"]("https://example.invalid");', 'globalThis'],
    ['N4', 'globalThis["Array"];', 'globalThis'],
    ['N4', 'global.fetch("https://example.invalid");', 'global'],
    ['N4', 'const other = globalThis;', 'globalThis'],
    ['N4', 'function local(fetch) { return fetch; } fetch("outside");', 'fetch'],
    ['N4', 'function local(value = fetch) { var fetch; return value; }', 'fetch'],
    ['N5', "createRequire('file:///fixture.mjs');", 'createRequire'],
    ['N5', "require('node:net');", 'require'],
    ['N5', "process.binding('tcp_wrap');", 'binding'],
    ['N5', "process['binding']('tcp_wrap');", 'binding'],
    ['N5', "process._linkedBinding('tcp_wrap');", '_linkedBinding'],
    ['N5', "process.dlopen({}, 'addon.node');", 'dlopen'],
    ['N5', "process.getBuiltinModule('net');", 'getBuiltinModule'],
    ['N5', 'const { binding: load } = process;', 'binding'],
    ['N6', 'eval("0");', 'eval'],
    ['N6', '(0, eval)("0");', 'eval'],
    ['N6', 'new Function("return 0");', 'Function'],
    ['N6', 'globalThis.Function("return 0");', 'Function'],
  ];
  for (const [row, source, site] of cases) {
    const report = networkReport(() => source, ['fixture.mjs']);
    assert.ok(report.violations.some((line) => line.startsWith(`fixture.mjs:1 ${row}`) && line.includes(site)), `${row} must name ${site} in ${source}: ${report.violations.join('\n')}`);
  }
  for (const source of [
    'const fetch = () => 0; fetch();',
    'function local(fetch) { return fetch(); }',
    'try { throw 0; } catch (fetch) { fetch(); }',
    'const object = { fetch: 0 }; const { fetch: read } = object; read;',
    'globalThis.Array; global.process.cwd();',
    'const factory = (async () => {}).constructor;', // N13 is explicitly outside the guard.
  ]) assert.deepEqual(networkReport(() => source, ['fixture.mjs']).violations, [], source);
  const config = "import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; const CONFIG = 'rigger.config.mjs'; export async function consumerConfig(target) { const path = join(target, CONFIG); return import(pathToFileURL(path)); }";
  assert.deepEqual(networkReport(() => config, ['src/cli/doctor.mjs']).violations, [], 'N3 admits the named consumer config site');
  const other = networkReport(() => config.replace('consumerConfig', 'otherConfig'), ['src/cli/doctor.mjs']);
  assert.ok(other.violations.some((line) => line.includes('N3')), 'N3 refuses the same import in a different function');
  const twice = networkReport(() => config.replace('return import(pathToFileURL(path));', 'await import(pathToFileURL(path)); return import(pathToFileURL(path));'), ['src/cli/doctor.mjs']);
  assert.ok(twice.violations.some((line) => line.includes('N3')), 'N3 refuses an extra copy of the named site');
});

import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseExpressionAt } from 'acorn';
import { consumerConfig } from '../src/cli/doctor.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { LIVE_REREAD, rereadImport, TEMPORAL_SDK } from './layer-boundaries.mjs';
import { TEMPORAL_ACTIVITIES, TEMPORAL_CARD_STEPS, TEMPORAL_FAILURES, TEMPORAL_L3, TEMPORAL_WORKFLOW, UNREVIEWED_ACTIVITY } from './layer-boundaries.mjs';
import { existsSync } from 'node:fs';
import { dirname, relative, sep } from 'node:path';
import { productionFiles } from '../scripts/package-budget.mjs';

// proves R-SAFE-11
test('N11: consumerConfig loads only the target config outside the guarded closure', async () => {
  const root = temporaryDirectory('rigger-network-config-');
  const absent = join(root, 'absent root config');
  mkdirSync(join(absent, '.rigger'), { recursive: true });
  writeFileSync(join(absent, '.rigger', 'rigger.config.mjs'), '// ABOUTME: A nested decoy must never become the target config.\nexport default { decoy: true };\n');
  const absentRead = await consumerConfig(absent);
  assert.equal(absentRead.config, undefined, 'N11: an absent target config never loads the nested decoy');
  assert.match(absentRead.problem, /rigger\.config\.mjs.*is not in/, 'N11: an absent target config is reported absent');
  const consumers = ['one', 'two'].map((name) => {
    const target = join(root, `${name}'s $target\nconfig`);
    mkdirSync(target);
    const expected = { marker: name, value: "the consumer's value\nwith a line ending" };
    const path = join(target, 'rigger.config.mjs');
    // This import would fail N1 if followed. Merely loading net starts no socket.
    writeFileSync(path, `// ABOUTME: Exports a consumer marker outside the package guard.\nimport 'node:net';\nexport default ${JSON.stringify(expected)};\n`);
    return { target, expected, native: realpathSync.native(path) };
  });
  const reads = [];
  const report = networkReport((file) => {
    const path = realpathSync.native(join(PACKAGE_ROOT, file));
    reads.push(path);
    return readFileSync(path, 'utf8');
  }, ENTRY_POINTS, REVIEWED_SITES, WHOLE_TEXT_PINS);
  assert.deepEqual(report.violations, [], 'N11: the package closure is admitted without loading a consumer module');
  assert.equal(report.modules.has('rigger.config.mjs'), false, 'N11: the consumer import never enters the package config');
  const doctor = report.modules.get('src/cli/doctor.mjs');
  const factory = doctor.program.body.map((node) => node.declaration ?? node).find((node) => node.type === 'FunctionDeclaration' && node.id?.name === 'consumerConfig');
  assert.ok(factory, 'N11: the named consumerConfig factory exists');
  const paths = [...nodes(factory)].map(({ node }) => node).filter((node) => node.type === 'VariableDeclarator' && node.id.name === 'path');
  assert.equal(paths.length, 1, 'N11: exactly one const path feeds the named import');
  assert.equal(syntaxShape(paths[0].init), expressionShape('join(target, CONFIG)'), 'N11: the import path is the target joined with CONFIG');
  const imports = [...nodes(factory)].map(({ node }) => node).filter((node) => node.type === 'ImportExpression');
  assert.equal(imports.length, 1, 'N11: exactly one consumer import');
  assert.equal(syntaxShape(imports[0].source), expressionShape('pathToFileURL(path)'), 'N11: the named import uses that path as a file URL');
  const init = report.modules.get('src/cli/init.mjs');
  const filename = [...nodes(init.program)].map(({ node }) => node).find((node) => node.type === 'VariableDeclarator' && node.id.name === 'CONFIG');
  assert.equal(filename.init.value, 'rigger.config.mjs', 'N11: CONFIG is only the declared consumer filename');
  for (const { target, expected, native } of consumers) {
    assert.ok(!reads.includes(native), 'N11: the guard never reads the existing consumer module');
    assert.deepEqual((await consumerConfig(target)).config, expected, 'N11: parsed exports come from this target, including special characters');
  }

});

const PACKAGE_ROOT = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)));
// The worker bundles the workflow code by path (`new URL` in src/scheduling/workers.mjs), which no import shows, so it is a root of its own.
const ENTRY_POINTS = ['src/cli/rigger.mjs', 'scripts/gate-check.mjs', 'scripts/verdict-check.mjs', TEMPORAL_WORKFLOW.file];

/** Compare syntax, not quote style, whitespace or source positions. */
const syntaxShapes = new WeakMap();
const expressionShapes = new Map();
const syntaxShape = (node) => {
  const tree = node && typeof node === 'object' && typeof node.type === 'string';
  if (tree && syntaxShapes.has(node)) return syntaxShapes.get(node);
  const shape = JSON.stringify(node, (key, value) => ['start', 'end', 'loc', 'raw'].includes(key) ? undefined : value);
  if (tree) syntaxShapes.set(node, shape);
  return shape;
};
const expressionShape = (source) => {
  if (!expressionShapes.has(source)) expressionShapes.set(source, syntaxShape(parseExpressionAt(source, 0, { ecmaVersion: 'latest', sourceType: 'module' })));
  return expressionShapes.get(source);
};

/** The sole nonliteral site imports the consumer's own code, outside N11 under M8-U3 Q15 a. */
const DYNAMIC_IMPORTS = [{ file: 'src/cli/doctor.mjs', owner: 'consumerConfig', argument: 'pathToFileURL(path)', reason: 'Loads the target consumer config; N11 pins its filename and target directory.' }];

/** Every admitted unbound global has a reviewed, non-network purpose in this closure. */
const GLOBALS = new Map([
  ['AbortController', 'Cancels a wait in process; it opens nothing.'],
  ['AggregateError', 'Combines local failures.'],
  ['Array', 'In-memory collections.'],
  ['Atomics', 'The synchronous standard-error retry wait.'],
  ['BigInt', 'Compares forge integration identifiers without numeric truncation.'],
  ['Boolean', 'Coerces and filters local values.'],
  ['Buffer', 'Process input and output bytes.'],
  ['Date', 'Calendar calculations and the real host clock.'],
  ['Error', 'Local failure construction.'],
  ['Infinity', 'Unbounded sentinel values for local calculations.'],
  ['Int32Array', 'The synchronous standard-error wait cell.'],
  ['JSON', 'Plain-data encoding and decoding.'],
  ['Map', 'Local indexes and caches.'],
  ['Math', 'Numeric bounds and schedules.'],
  ['NaN', 'Invalid calendar calculation sentinel.'],
  ['Number', 'Numeric conversion and validation.'],
  ['Object', 'Plain-data inspection and composition.'],
  ['Promise', 'In-process asynchronous coordination.'],
  ['RangeError', 'Invalid clock occurrence diagnostics.'],
  ['RegExp', 'Local text matching.'],
  ['Set', 'In-memory membership and deduplication.'],
  ['SharedArrayBuffer', 'The synchronous standard-error wait cell storage.'],
  ['String', 'Local text conversion.'],
  ['TypeError', 'Invalid local argument diagnostics.'],
  ['URL', 'File and repository URL parsing, without opening a connection.'],
  ['WeakMap', 'Associates local objects with their outcomes.'],
  ['WeakSet', 'Tracks local object identities.'],
  ['clearTimeout', 'Cancels the real host deadline.'],
  ['console', 'Terminal output.'],
  ['encodeURIComponent', 'Encodes names handed to gh in arguments.'],
  ['parseInt', 'Parses local text fields.'],
  ['performance', 'The real dispatch duration clock.'],
  ['process', 'Arguments, environment, local streams, process metadata and exit; N5 guards loaders.'],
  ['queueMicrotask', 'Local lifecycle coordination.'],
  ['setImmediate', 'Local lifecycle coordination without a delayed timer.'],
  ['setTimeout', 'The real host deadline scheduler.'],
  ['undefined', 'The absent-value sentinel.'],
]);

/** A statically named member or object-pattern key. Computed runtime names are N13's limit. */
function memberName(node) {
  const key = node.type === 'MemberExpression' ? node.property : node.key;
  if (!node.computed && key?.type === 'Identifier') return key.name;
  if (key?.type === 'Literal') return String(key.value);
  if (key?.type === 'TemplateLiteral' && key.expressions.length === 0) return key.quasis[0].value.cooked;
}

/** Read lexical bindings before references, keeping parameter defaults outside body var scope. */
const lexicalModels = new WeakMap();
function lexical(program) {
  if (lexicalModels.has(program)) return lexicalModels.get(program);
  const scopes = new WeakMap();
  const bindings = new WeakSet();
  const root = { parent: null, kind: 'module', names: new Map() };
  const inner = (parent, kind = 'block') => ({ parent, kind, names: new Map() });
  const bind = (pattern, scope) => {
    if (!pattern) return;
    if (pattern.type === 'Identifier') {
      if (!scope.names.has(pattern.name)) scope.names.set(pattern.name, { name: pattern.name, declarations: new Set() });
      scope.names.get(pattern.name).declarations.add(pattern);
      bindings.add(pattern);
      scopes.set(pattern, scope);
    } else if (pattern.type === 'ObjectPattern') {
      for (const property of pattern.properties) bind(property.type === 'RestElement' ? property.argument : property.value, scope);
    } else if (pattern.type === 'ArrayPattern') {
      for (const element of pattern.elements) bind(element, scope);
    } else if (pattern.type === 'AssignmentPattern') bind(pattern.left, scope);
    else if (pattern.type === 'RestElement') bind(pattern.argument, scope);
  };
  const children = (node, scope) => {
    for (const value of Object.values(node)) for (const child of Array.isArray(value) ? value : [value]) {
      if (child && typeof child.type === 'string') collect(child, scope);
    }
  };
  const collect = (node, scope) => {
    scopes.set(node, scope);
    if (['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)) {
      if (node.type === 'FunctionDeclaration') {
        scopes.set(node.id, scope);
        bind(node.id, scope);
      }
      const named = node.type === 'FunctionExpression' && node.id ? inner(scope, 'function-name') : scope;
      if (named !== scope) bind(node.id, named);
      const parameters = inner(named, 'parameters');
      if (node.type !== 'ArrowFunctionExpression') parameters.names.set('arguments', { name: 'arguments', declarations: new Set() });
      for (const parameter of node.params) bind(parameter, parameters);
      for (const parameter of node.params) collect(parameter, parameters);
      const body = inner(parameters, 'function');
      const expressions = node.params.some((parameter) => [...nodes(parameter)].some(({ node }) => node.type === 'AssignmentPattern' || (node.type === 'Property' && node.computed)));
      if (!expressions) body.names = parameters.names;
      if (node.body.type === 'BlockStatement') {
        scopes.set(node.body, body);
        for (const statement of node.body.body) collect(statement, body);
      } else collect(node.body, body);
      return;
    }
    if (['ClassDeclaration', 'ClassExpression'].includes(node.type)) {
      if (node.type === 'ClassDeclaration') bind(node.id, scope);
      const body = inner(scope);
      bind(node.id, body);
      children(node, body);
      return;
    }
    if (node.type === 'SwitchStatement') {
      collect(node.discriminant, scope);
      const cases = inner(scope);
      for (const clause of node.cases) collect(clause, cases);
      return;
    }
    if (['BlockStatement', 'ForStatement', 'ForOfStatement', 'ForInStatement', 'CatchClause', 'StaticBlock'].includes(node.type)) {
      scope = inner(scope, node.type === 'StaticBlock' ? 'function' : 'block');
      scopes.set(node, scope);
      if (node.type === 'CatchClause') bind(node.param, scope);
    }
    if (node.type === 'ImportDeclaration') for (const specifier of node.specifiers) bind(specifier.local, scope);
    if (node.type === 'VariableDeclaration') {
      let destination = scope;
      if (node.kind === 'var') while (!['module', 'function'].includes(destination.kind)) destination = destination.parent;
      for (const declaration of node.declarations) bind(declaration.id, destination);
    }
    children(node, scope);
  };
  collect(program, root);
  const lookup = (node) => {
    let scope = scopes.get(node);
    while (scope && !scope.names.has(node.name)) scope = scope.parent;
    return scope?.names.get(node.name);
  };
  const model = { root, lookup, bindings };
  lexicalModels.set(program, model);
  return model;
}

/** Identifier uses, excluding declarations, property labels and module syntax. */
function referenceIdentifier(node, parent, bindings) {
  if (node.type !== 'Identifier' || bindings.has(node)) return false;
  if (['ImportSpecifier', 'ImportDefaultSpecifier', 'ImportNamespaceSpecifier', 'ExportSpecifier', 'ExportAllDeclaration', 'MetaProperty'].includes(parent?.type)) return false;
  if (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed) return false;
  if (['Property', 'MethodDefinition', 'PropertyDefinition'].includes(parent?.type) && parent.key === node && !parent.computed && !(parent.shorthand && parent.value === node)) return false;
  return !(['LabeledStatement', 'BreakStatement', 'ContinueStatement'].includes(parent?.type) && parent.label === node);
}

/** Read lexical bindings before references, keeping parameter defaults outside body var scope. */
function unbound(program) {
  const { lookup, bindings } = lexical(program);
  const found = [];
  for (const { node, parent } of nodes(program)) {
    if (referenceIdentifier(node, parent, bindings) && !lookup(node)) found.push({ node, parent });
  }
  return found;
}

// proves R-SAFE-11
test('the real entry-point closure admits only the reviewed network boundaries', () => {
  const report = packageReport();
  assert.deepEqual(report.violations, [], 'N1 to N6 and Table P: every real module must satisfy the positive boundary');
  for (const root of ENTRY_POINTS) assert.ok(report.modules.has(root), `N2: follows ${root}`);
  assert.deepEqual(pathLoads(report.modules), [], 'N2: every module loaded by path is a module the closure reaches');
  assert.deepEqual(report.dynamic.map(({ file, owner, argument }) => ({ file, owner, argument })), DYNAMIC_IMPORTS.map(({ file, owner, argument }) => ({ file, owner, argument: expressionShape(argument) })), 'N3: the exception list is exactly the nonliteral sites');
  for (const [name, reason] of [...BUILTINS, ...GLOBALS, ...PROTECTED_NAMES, ...PROCESS_MEMBERS, ...WHOLE_TEXT_PINS.map(({ name, reason }) => [name, reason]), ...report.wrappers.list.map(({ names, reason }) => [names.join(', '), reason]), ...DYNAMIC_IMPORTS.map(({ file, reason }) => [file, reason])]) {
    assert.ok(typeof reason === 'string' && reason.trim() && !reason.includes('\n'), `N1/N3/N4/Table P: ${name} has a one-line reason`);
  }
  for (const site of REVIEWED_SITES) {
    assert.ok(Number.isInteger(site.mentions) && site.mentions > 0, `The reviewed count is positive for ${site.file}:${site.line}`);
    assert.ok(site.reason.trim() && !/[\r\n]/.test(site.reason), `Each reviewed site has its own one-line reason: ${site.file}:${site.line}`);
  }
});

/** Read only package modules reached from the two production entry points. */
const packageReport = () => networkReport((file) => readFileSync(join(PACKAGE_ROOT, file), 'utf8'), ENTRY_POINTS, REVIEWED_SITES, WHOLE_TEXT_PINS);

/** Local programs observe host state; N9 and N10 explicitly bound tool and consumer internals. */
const LOCAL_PROGRAMS = new Map([
  ['/bin/ps', 'ps(1) reads selected local process information.'],
  ['src/substrate/process-table.sh', 'The packaged Linux shim reads local /proc and ps output.'],
  ['/usr/sbin/lsof', 'The cwd-only lsof read uses -n/-P to suppress address and service lookup.'],
  ['/usr/bin/lsof', 'The Linux lsof uses the same local cwd-only -n/-P read.'],
  ['launchctl', 'launchctl print queries the local launchd bootstrap domain.'],
]);

// proves R-SAFE-11
test('N8: every process-starting inventory entry declares only programs in the closed set', () => {
  const closed = new Set(['gh', 'git', 'claude', 'codex', '/bin/sh', 'curl', '/usr/bin/open', ...LOCAL_PROGRAMS.keys()]);
  const report = packageReport();
  assert.deepEqual(report.violations, [], 'Program declarations belong to an admitted real closure');
  const starts = new Set();
  for (const [file, { program, source }] of report.modules) for (const { node } of nodes(program)) {
    if (!['CallExpression', 'NewExpression'].includes(node.type)) continue;
    if (report.wrappers.starts(file, node.callee)) starts.add(JSON.stringify([file, source.split('\n')[node.loc.start.line - 1]]));
  }
  assert.ok(starts.size > 0, 'The process-start premise reaches real native and L0 calls');
  for (const site of REVIEWED_SITES) {
    if (starts.has(JSON.stringify([site.file, site.text]))) assert.ok(site.programs?.length, `Declare the program of ${site.file}:${site.line}`);
    if (site.programs) for (const program of site.programs) assert.ok(closed.has(program), `${site.file}:${site.line} declares an unreviewed program ${program}`);
    if (site.programs?.includes('curl')) assert.ok(['src/substrate/forge/runners.mjs', 'src/substrate/forge/app.mjs', 'src/cli/setup-gate.mjs'].includes(site.file), `${site.file}:${site.line} declares curl outside the App side and the verb that sends its two requests`);
  }
  for (const [program, reason] of LOCAL_PROGRAMS) assert.ok(reason.trim(), `${program} has a local-operation reason`);
  const opening = (sites) => sites.filter((site) => site.programs?.includes('/usr/bin/open') && !['src/substrate/browser.mjs', 'src/cli/setup-gate.mjs'].includes(site.file)).map(({ file, line }) => `${file}:${line}`);
  assert.deepEqual(opening(REVIEWED_SITES), [], 'Only the opener and the verb that calls it declare /usr/bin/open');
  assert.deepEqual(opening([{ file: 'src/cli/once.mjs', line: 1, programs: ['/usr/bin/open'] }]), ['src/cli/once.mjs:1'], 'The check refuses /usr/bin/open declared elsewhere');
});

/** The reason of a line calling `callee`, a name the wrapper model counts a wrapper, whose programs the model does not narrow. */
const countedStart = (callee) => `Calls \`${callee}\`, which the check's wrapper model (P7) counts a wrapper, so N8 counts the line a start; it declares the whole closed set of programs, since the model names no narrower one.`;
/** The reason of a line that mentions wrapper names `names` where N8 finds no process start on it. */
const mentionsOnly = (...names) => `Mentions ${names.map((name) => `\`${name}\``).join(', ')}, a wrapper's name, and starts no process: N8 finds no start on the line.`;

/** Reviewed source sites; each row admits one occurrence, not every equal line. */
const REVIEWED_SITES = [
  { file: 'scripts/gate-check.mjs', text: 'function eventNumber(env) {', mentions: 1, reason: 'Receive the gate event environment to determine its issue or pull number.', line: 72 },
  { file: 'scripts/gate-check.mjs', text: '  const number = Number(env.NUMBER);', mentions: 1, reason: 'Read the NUMBER supplied by the gate event.', line: 73 },
  { file: 'scripts/gate-check.mjs', text: '  if (!Number.isInteger(number) || number < 1) throw new Error(`NUMBER is ${JSON.stringify(env.NUMBER)}, which is no issue or pull request number`);', mentions: 1, reason: 'Refuse an invalid event number before making forge reads.', line: 74 },
  { file: 'scripts/gate-check.mjs', text: 'export async function card({ env, reads, out, log }) {', mentions: 1, reason: 'Receive the event environment for the card check.', line: 83 },
  { file: 'scripts/gate-check.mjs', text: '  const number = eventNumber(env);', mentions: 1, reason: 'Resolve the card-check event number from that environment.', line: 84 },
  { file: 'scripts/gate-check.mjs', text: '  if (env.IS_PULL !== \'true\') {', mentions: 1, reason: 'Distinguish an issue event from a pull-request event.', line: 85 },
  { file: 'scripts/gate-check.mjs', text: '  const { uncovered, problem: unread } = await coverageOf(reads, env.GITHUB_REPOSITORY, pull);', mentions: 1, reason: 'Ask whether the gate covers the card check\'s pull request in the event repository.', line: 144 },
  { file: 'scripts/gate-check.mjs', text: '  const { config, problem } = await defaultConfig(reads, env.GITHUB_REPOSITORY);', mentions: 1, reason: 'Load the card check\'s repository configuration from its event repository.', line: 96 },
  { file: 'scripts/gate-check.mjs', text: 'export async function map({ env, reads, out, log }) {', mentions: 1, reason: 'Receive the event environment for the pull-to-card mapping check.', line: 109 },
  { file: 'scripts/gate-check.mjs', text: '  const number = eventNumber(env);', mentions: 1, reason: 'Resolve the mapping event number from that environment.', line: 110 },
  { file: 'scripts/gate-check.mjs', text: '  if (env.IS_PULL === \'true\') {', mentions: 1, reason: 'Distinguish a pull-request mapping event from an issue event.', line: 111 },
  { file: 'scripts/gate-check.mjs', text: '    const { uncovered, problem } = await coverageOf(reads, env.GITHUB_REPOSITORY, pull);', mentions: 1, reason: 'Ask whether the gate covers a mapping event\'s pull request in the event repository.', line: 173 },
  { file: 'scripts/gate-check.mjs', text: '  const { config, problem } = await defaultConfig(reads, env.GITHUB_REPOSITORY);', mentions: 1, reason: 'Load the mapping check\'s repository configuration from its event repository.', line: 115 },
  { file: 'scripts/gate-check.mjs', text: '    const { uncovered, problem: unread } = await coverageOf(reads, env.GITHUB_REPOSITORY, { ...pull, state: \'open\', fromRepository: true });', mentions: 1, reason: 'Ask whether the gate covers each open pull request from a card\'s branch in the event repository.', line: 199 },
  { file: 'scripts/gate-check.mjs', text: 'async function rule({ env, reads, number, out, log }) {', mentions: 1, reason: 'Receive the repository environment for a pull\'s branch rule.', line: 138 },
  { file: 'scripts/gate-check.mjs', text: '  const { uncovered, problem: unread } = await coverageOf(reads, env.GITHUB_REPOSITORY, pull);', mentions: 1, reason: 'Ask whether the gate covers the pull request in the event repository before ruling on it.', line: 227 },
  { file: 'scripts/gate-check.mjs', text: '  const { config, at, problem } = await defaultConfig(reads, env.GITHUB_REPOSITORY);', mentions: 1, reason: 'Load the branch rule\'s repository configuration from the event repository.', line: 160 },
  { file: 'scripts/gate-check.mjs', text: '  if (issue === null) return refuse(`pull request #${number}\'s branch ${pull.branch} names #${cardNumber}, which is no issue in ${env.GITHUB_REPOSITORY}`);', mentions: 1, reason: 'Report a branch naming no issue in the event repository.', line: 173 },
  { file: 'scripts/gate-check.mjs', text: '  const { kind, answer } = kindOf(held, config.kinds, config.epicLabel);', mentions: 1, reason: 'Inspect kind selection\'s answer before checking the pull request\'s gate.', line: 175 },
  { file: 'scripts/gate-check.mjs', text: '  const round = { card: cardNumber, pull: number, head: pull.head, digest: acceptanceDigest(issue.body), count: items.length };', mentions: 1, reason: 'Check markers against the exact card, pull request, head and acceptance digest.', line: 195 },
  { file: 'scripts/gate-check.mjs', text: '  const ruled = gateAnswer({ comments, ...round, judges, checks: {} });', mentions: 1, reason: 'Check the recorded marker panel for all required judge roles.', line: 197 },
  { file: 'scripts/gate-check.mjs', text: 'async function main(argv, env) {', mentions: 1, reason: 'Receive CLI arguments and environment for the gate\'s selected mode.', line: 216 },
  { file: 'scripts/gate-check.mjs', text: '  if (!/^[^/\\s]+\\/[^/\\s]+$/.test(env.GITHUB_REPOSITORY ?? \'\')) {', mentions: 1, reason: 'Validate the event repository before building its forge reader.', line: 224 },
  { file: 'scripts/gate-check.mjs', text: '    log(`gate-check: GITHUB_REPOSITORY is ${JSON.stringify(env.GITHUB_REPOSITORY)}, which names no repository as owner/name`);', mentions: 1, reason: 'Report a malformed event repository without starting a reader.', line: 225 },
  { file: 'scripts/gate-check.mjs', text: '    const reads = repositoryReads({ repo: env.GITHUB_REPOSITORY, project: \'none\' }, { emitter: sink.emitter({ layer: \'L0\' }) });', mentions: 1, reason: 'Build the forge reader for the validated event repository.', line: 235 },
  { file: 'scripts/gate-check.mjs', text: '      return await MODES[mode]({ env, reads, number, out, log });', mentions: 1, reason: 'Forward the received environment to the selected gate mode.', line: 237 },
  { file: 'scripts/gate-check.mjs', text: 'if (ranDirectly) process.exitCode = await main(process.argv.slice(2), process.env);', mentions: 1, reason: 'Give a direct gate invocation the account environment and its returned exit status.', line: 249 },
  { file: 'src/cli/doctor.mjs', text: 'import { gitEnvironment } from \'../substrate/git-environment.mjs\';', mentions: 1, reason: 'Import the repository-safe environment copier for doctor probes.', line: 9 },
  { file: 'src/cli/doctor.mjs', text: 'import { EVENT_REFUSED, NOT_STARTED, runCommand } from \'../substrate/process.mjs\';', mentions: 1, reason: 'Import the sole L0 starter for doctor tool probes.', line: 12 },
  { file: 'src/cli/doctor.mjs', text: 'export async function asked(command, args, { emitter, timeout }) {', mentions: 2, reason: 'Accept the program and arguments selected by a doctor probe.', line: 35 },
  { file: 'src/cli/doctor.mjs', text: '  const { exit, timedOut, stdout, stderr } = await runCommand({ command, args, cwd: process.cwd(), env: gitEnvironment(), timeout, emitter });', mentions: 4, reason: 'Run git or an agent authentication probe through L0 with a copied account environment.', line: 36, programs: ['gh', 'git', 'claude', 'codex'] },
  { file: 'src/cli/doctor.mjs', text: '  const step = relative(outer, inner);', mentions: 1, reason: 'Compute a local relative-path segment for directory containment.', line: 103 },
  { file: 'src/cli/doctor.mjs', text: '  return step === \'\' || (step !== \'..\' && !step.startsWith(`..${sep}`) && !isAbsolute(step));', mentions: 4, reason: 'Accept only a relative-path segment inside the containing directory.', line: 104 },
  { file: 'src/cli/doctor.mjs', text: 'export async function gitAnswer(args, { ask = asked, emitter, timeout = CALL_TIMEOUT } = {}) {', mentions: 1, reason: 'Use the reviewed process wrapper as the default git-answer operation.', line: 153 },
  { file: 'src/cli/doctor.mjs', text: '  const rules = Object.values(config.kinds).flatMap((kind) => kind.judges.flatMap((entry) => {', mentions: 1, reason: 'Inspect each configured kind\'s judge entries before checking its role sources.', line: 312 },
  { file: 'src/cli/doctor.mjs', text: 'export async function agentAuth({ ask = asked, adapters, target, emitter, timeout = CALL_TIMEOUT } = {}) {', mentions: 1, reason: 'Use the reviewed process wrapper for agent authentication checks.', line: 336 },
  { file: 'src/cli/doctor.mjs', text: '    const [command, ...args] = adapter.auth;', mentions: 1, reason: 'Take an authentication command from the selected provider adapter.', line: 341 },
  { file: 'src/cli/doctor.mjs', text: '    const spelled = `\\`${[command, ...args].join(\' \')}\\``;', mentions: 1, reason: 'Format the selected authentication command for the doctor\'s diagnostic.', line: 342 },
  { file: 'src/cli/doctor.mjs', text: '      said = await ask(command, args, { emitter, timeout });', mentions: 1, reason: 'Hand the provider authentication command to the bounded probe runner.', line: 345 },
  { file: 'src/cli/doctor.mjs', text: '  const step = (key) => (list && index(key) ? `[${key}]`', mentions: 1, reason: 'Build a local property-path segment while copying plain consumer data.', line: 454 },
  { file: 'src/cli/doctor.mjs', text: '    const at = `${path}${step(key)}`;', mentions: 1, reason: 'Append a property-path segment to a consumer-data diagnostic path.', line: 457 },
  { file: 'src/cli/doctor.mjs', text: '    for (const key of keys) if (!index(key)) refuse(\'a property that is not an index\', `${path}${step(key)}`);', mentions: 1, reason: 'Report a non-index property in a consumer-data array.', line: 464 },
  { file: 'src/cli/doctor.mjs', text: '  const environment = await obtain(\'readEnvironment\', GATE_ENVIRONMENT);', mentions: 1, reason: 'Read the forge gate environment as repository policy data.', line: 744 },
  { file: 'src/cli/doctor.mjs', text: '  if (environment === null) faults.push(`environment ${GATE_ENVIRONMENT} is absent, or not readable with this token`);', mentions: 1, reason: 'Report an absent or unreadable forge gate environment.', line: 745 },
  { file: 'src/cli/doctor.mjs', text: '  if (environment !== null) {', mentions: 1, reason: 'Inspect the gate environment only after its read succeeds.', line: 748 },
  { file: 'src/cli/doctor.mjs', text: '    if (environment && environment.canAdminsBypass !== false) faults.push(`environment ${GATE_ENVIRONMENT} requires can_admins_bypass: false`);', mentions: 2, reason: 'Require the gate environment to disallow administrator bypass.', line: 752 },
  { file: 'src/cli/doctor.mjs', text: '    const policy = environment?.deploymentBranchPolicy;', mentions: 1, reason: 'Read the gate environment\'s deployment-branch policy.', line: 755 },
  { file: 'src/cli/doctor.mjs', text: '    if (environment?.policies === null) faults.push(`environment ${GATE_ENVIRONMENT}\'s deployment-branch policy list is absent, or not readable with this token`);', mentions: 1, reason: 'Report an unavailable deployment-branch policy list.', line: 756 },
  { file: 'src/cli/doctor.mjs', text: '    else if (environment && branch && (policy?.protectedBranches !== false || policy?.customBranchPolicies !== true || environment.policies?.length !== 1', mentions: 2, reason: 'Require exactly the configured custom deployment-branch policy.', line: 757 },
  { file: 'src/cli/doctor.mjs', text: '      || environment.policies[0].type !== \'branch\' || environment.policies[0].name !== branch.name)) {', mentions: 2, reason: 'Compare the gate environment\'s policy type and branch name.', line: 758 },
  { file: 'src/cli/doctor.mjs', text: '    else if (environment !== null && !appKnown) faults.push(`${GATE_CONTEXT}\'s integration pin was not judged against ${GATE_APP_ID}`);', mentions: 1, reason: 'Report an App pin that could not be checked against its identity.', line: 764 },
  { file: 'src/cli/doctor.mjs', text: '    else if (environment !== null && BigInt(rule.integration_id) !== BigInt(app)) faults.push(`${GATE_CONTEXT} is pinned to integration ${rule.integration_id}, rather than the gate App`);', mentions: 1, reason: 'Compare the required gate integration with the observed App identity.', line: 765 },
  { file: 'src/cli/once.mjs', text: 'import { killRecordedGroups } from \'../execution/run.mjs\';', mentions: 1, reason: 'Import the reviewed previous-dispatch cleanup wrapper.', line: 11 },
  { file: 'src/cli/once.mjs', text: 'import { closedCardsHandle, emptyingHandle, escalationDirectoryHandle, judgeDirectoryHandle, removeCardDirectories, scratchRemovalHandle, topicFor, workspaceHandle } from \'../execution/workspace.mjs\';', mentions: 7, reason: 'Import the reviewed workspace-factory and directory-removal wrappers.', line: 12 },
  { file: 'src/cli/once.mjs', text: 'import { loop } from \'../scheduling/loop.mjs\';', mentions: 1, reason: 'Import the reviewed scheduling-loop factory.', line: 13 },
  { file: 'src/cli/once.mjs', text: 'import { PACKAGE, closerLine, outsideText, consumerConfig, gitAnswer, real, sameTree, settled, unreadableAdmission, within } from \'./doctor.mjs\';', mentions: 1, reason: 'Import CLI context helpers, including the independent path-containment helper.', line: 22 },
  { file: 'src/cli/once.mjs', text: '  if (settle.status === \'fulfilled\' && settle.value?.action === \'escalate\' && settle.value.raiser === \'loop\') return { said: `Rigger escalated it as ${settle.value.category}: ${loopReason(settle.value)}`, review: false };', mentions: 1, reason: 'Render a fulfilled scheduling-loop escalation for the CLI caller.', line: 63 },
  { file: 'src/cli/once.mjs', text: 'function mergeOutcome({ pull, merge }) {', mentions: 1, reason: 'Receive the pull request associated with a merge outcome.', line: 82 },
  { file: 'src/cli/once.mjs', text: 'export const noticeLine = (verb, id, { step, cause, made, unrecorded }) => (made === undefined', mentions: 1, reason: 'Receive the failed notice operation for a CLI diagnostic.', line: 189 },
  { file: 'src/cli/once.mjs', text: '  ? `rigger ${verb}: the notice for hold ${id} failed to ${outsideText(step)}: ${outsideText(cause)}`', mentions: 1, reason: 'Describe a notice operation that failed before making its issue.', line: 190 },
  { file: 'src/cli/once.mjs', text: '  : `rigger ${verb}: the notice for hold ${id} made its step to ${outsideText(step)}${unrecorded === undefined ? \'\' : `, but the sink refused its record, so these events went unrecorded: ${unrecorded.map(({ event }) => outsideText(event)).join(\', \')}`}: ${outsideText(cause)}`);', mentions: 1, reason: 'Describe a partly completed notice and any unrecorded operation.', line: 191 },
  { file: 'src/cli/once.mjs', text: 'export const claimVerb = async (verb, limit, options) => {', mentions: 1, reason: 'Declare the recorded CLI claim-operation wrapper.', line: 193 },
  { file: 'src/cli/once.mjs', text: '  const answer = await recording((opened) => claiming(verb, limit, opened, options, handed), options?.push);', mentions: 1, reason: 'Run the invocation\'s claim work through its recorded wrapper.', line: 196, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/once.mjs', text: 'async function claiming(verb, limit, opened, {', mentions: 1, reason: 'Declare the invocation\'s claim and scheduling-loop wrapper.', line: 205 },
  { file: 'src/cli/once.mjs', text: '    workspace = await workspaceHandle({ host, root, topic: worktreeTopic(config), repository: named, sink, keeping });', mentions: 1, reason: 'Create the reviewed workspace handle for this invocation.', line: 242, programs: ['git'] },
  { file: 'src/cli/once.mjs', text: '  const judgeDirectory = judgeDirectoryHandle({ host, root, topic: worktreeTopic(config), repository: named, sink, record });', mentions: 1, reason: 'Create the reviewed judge-directory handle for this invocation.', line: 246, programs: ['git'] },
  { file: 'src/cli/once.mjs', text: '  const escalationDirectory = escalationDirectoryHandle({ host, root, topic: worktreeTopic(config), repository: named, sink });', mentions: 1, reason: 'Create the reviewed escalation-directory handle for this invocation.', line: 247, programs: ['git'] },
  {"file":"src/cli/once.mjs","text":"  const { tip: workspaceTip, left: workspaceLeft } = workspace;","mentions":1,"reason":"Take the workspace handle's verified tip reader.","line":238},
  { file: 'src/cli/once.mjs', text: '  const removeDirectories = (card) => removeCardDirectories({ host, root, topic: worktreeTopic(config), card, repository: named, sink, record });', mentions: 2, reason: 'Bind a card number to the reviewed directory-removal wrapper.', line: 249, programs: ['git'] },
  { file: 'src/cli/once.mjs', text: '  const cardReads = (card, dispatch) => repositoryReads(forge, { send, emitter: sink.emitter({ layer: \'L0\', card, dispatch }) });', mentions: 1, reason: 'Scope per-card forge reads to their dispatch identity.', line: 243 },
  { file: 'src/cli/once.mjs', text: '  const decide = (card, outcomes, { attempt, firstFailure, workspace: unmade, maker, forge: settledFacts, judged, directories, continuing, judgeSettled, judgeDispatch } = {}) => {', mentions: 3, reason: 'Receive the attempt ordinal when deciding a card\'s next action.', line: 284 },
  {"file":"src/cli/once.mjs","text":"      roles: config.roles, topic: worktreeTopic(config), provisioning: config.provisioning ?? {}, outcomes, sink, attempt, firstFailure, workspace: unmade, maker, forge: settledFacts, judged, directories, continuing, judgeSettled, judgeDispatch, escalate: config.escalate,","mentions":5,"reason":"Give L2 the consumer's declared provisioning map with its configured roles.","line":286},
  { file: 'src/cli/once.mjs', text: '    for (const judge of next.judges) panel.named.set(judge.role, judge);', mentions: 1, reason: 'Retain each selected judge under its configured role name.', line: 280 },
  { file: 'src/cli/once.mjs', text: '    const absent = (role) => !next.judges.some((judge) => judge.role === role);', mentions: 1, reason: 'Check whether a role is absent from the selected judge panel.', line: 281 },
  { file: 'src/cli/once.mjs', text: '      const how = failed(outcomes.at(-1), config.provisioning[name], { number }, name);', mentions: 1, reason: 'Classify a judge step outcome against that named provisioning step.', line: 284 },
  { file: 'src/cli/once.mjs', text: '  const kill = () => killRecordedGroups({ directory: state, sink, host, readTimeout });', mentions: 2, reason: 'Bind invocation state to the reviewed recorded-group cleanup wrapper.', line: 296, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/cli/once.mjs', text: '    const scratchRemoval = scratchRemovalHandle({ host, state, repository: named, sink: through, record, readTimeout });', mentions: 1, reason: 'Create the reviewed scratch-removal handle for this invocation.', line: 336, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/cli/once.mjs', text: '    const emptying = emptyingHandle({ host, state, root, topic: worktreeTopic(config), repository: named, sink: through, record, readTimeout });', mentions: 1, reason: 'Bind the emptying of finished directories to the repository, record and sink the invocation holds.', line: 347, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/cli/once.mjs', text: '        return: `returned acceptance on pull request #${each.pull}`,', mentions: 1, reason: 'Describe returned acceptance on the selected pull request.', line: 316 },
  { file: 'src/cli/once.mjs', text: '        escalate: each.settled?.value?.action === \'escalate\' && each.raiser === \'loop\'', mentions: 1, reason: 'Recognize a settled scheduling-loop escalation in CLI output.', line: 317 },
  { file: 'src/cli/once.mjs', text: '  const judgesOf = ({ card, judges = [] }) => {', mentions: 1, reason: 'Receive the judge list while building the CLI\'s panel context.', line: 336 },
  { file: 'src/cli/once.mjs', text: '    const owner = config.kinds[panel.kind].judges.includes(OWNER) && panel.named.size > 0;', mentions: 1, reason: 'Check whether the configured panel includes the owner after named judges.', line: 349 },
  { file: 'src/cli/once.mjs', text: '    ...worked.flatMap(({ card, workspace: path, said: what, judgeLines, action, pull, head }) => [', mentions: 1, reason: 'Render completed work with its selected pull-request identity.', line: 358 },
  { file: 'src/cli/once.mjs', text: '      const carried = new Set(reachedCards.flatMap(({ judges = [] }) => judges.flatMap(({ failure: held }) => (held === undefined ? [] : [held]))));', mentions: 1, reason: 'Collect failures carried by the already reached judge roles.', line: 431 },
  { file: 'src/cli/once.mjs', text: '    const drained = push === undefined ? undefined : (handOver) => push({ sink, run: opened.run, config, repository: named, directory: state, handOver });', mentions: 2, reason: 'Associate the return-time telemetry push with the current engine run.', line: 472 },
  { file: 'src/cli/once.mjs', text: '    const next = nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED });', mentions: 2, reason: 'Decide a card an idle poll only counts, recording nothing and dispatching nothing.', line: 314 },
  { file: 'src/cli/once.mjs', text: '    return verb === \'run\' ? l3.run({ handOver, stop }) : l3.pull(limit, { seen: (held) => { seen = held; } });', mentions: 3, reason: 'Select the continuous run verb or the bounded pull path.', line: 503, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/once.mjs', text: 'export const once = (options) => claimVerb(\'once\', 1, options);', mentions: 3, reason: 'Perform a single CLI claim through the reviewed claim wrapper.', line: 488, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/pause.mjs', text: '  const admissionRecord = admission({ directory: join(named, STATE), run: opened.run, now, sink: opened.sink, ...(fs && { fs }) });', mentions: 2, reason: 'Associate an admission close with the current recorded run.', line: 35 },
  { file: 'src/cli/plan.mjs', text: 'const pullLine = ({ card, kind, redo, judges, action, to, pull, head, category, reason, following }) => {', mentions: 3, reason: 'Receive the selected judge panel while rendering a planned action.', line: 21 },
  { file: 'src/cli/plan.mjs', text: '  if (action === \'remove\') return `${prefix}remove directories, then ${pullLine({ card, redo, ...following }).slice(prefix.length)}`;', mentions: 1, reason: 'Describe directory removal before rendering its following planned action.', line: 20 },
  { file: 'src/cli/plan.mjs', text: '  const next = (card) => nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED });', mentions: 2, reason: 'Give plan\'s L2 decision the consumer\'s provisioning map.', line: 125 },
  { file: 'src/cli/plan.mjs', text: '    const { judges = [] } = next({ ...card, forge: { ...card.forge, stage: \'review\' } });', mentions: 1, reason: 'Read the judges L2 would dispatch for a card its move takes to review, to name them.', line: 52 },
  { file: 'src/cli/recording.mjs', text: '  const run = randomUUID();', mentions: 1, reason: 'Allocate the engine run\'s local recording identifier.', line: 36 },
  { file: 'src/cli/recording.mjs', text: '  const sink = openSink({ run, now: Date.now });', mentions: 1, reason: 'Open the event sink for that run identifier.', line: 37 },
  { file: 'src/cli/recording.mjs', text: '    const answer = await work({ sink, run, name, admitted: (read) => { config = read; } });', mentions: 1, reason: 'Hand the recorded run identifier to the verb\'s work callback.', line: 46 },
  { file: 'src/cli/recording.mjs', text: '    return await push({ sink, run, config, repository, directory: join(repository, STATE), answer });', mentions: 2, reason: 'Associate return-time stream pushing with the completed run.', line: 48 },
  { file: 'src/cli/report.mjs', text: 'function runLines({ run, from, to, releases, pulled, n, throughput, utilization, queue }) {', mentions: 2, reason: 'Receive one run\'s aggregate figures for report formatting.', line: 36 },
  { file: 'src/cli/report.mjs', text: '  const heading = `  run ${outsideText(run)}: from ${new Date(from).toISOString()} to ${new Date(to).toISOString()}, a span of ${hours(span)}`;', mentions: 1, reason: 'Format the recorded run identifier and its observed interval.', line: 38 },
  { file: 'src/cli/report.mjs', text: '    ...runs.flatMap(({ run, forge, git }) => [`  run ${outsideText(run)}`, faultLine(\'forge\', forge, \'this run\'), faultLine(\'git\', git, \'this run\')]),', mentions: 2, reason: 'Label per-run forge and git fault summaries.', line: 66 },
  { file: 'src/cli/report.mjs', text: '    ...runs.flatMap(({ run, durations, survivors }) => [', mentions: 1, reason: 'Iterate recorded runs when formatting dispatch durations and survivors.', line: 76 },
  { file: 'src/cli/report.mjs', text: '      `  run ${outsideText(run)}`,', mentions: 1, reason: 'Label a run\'s dispatch-duration report.', line: 77 },
  { file: 'src/cli/report.mjs', text: '      ...durations.map(({ dispatch, card, ms }) => `    dispatch ${outsideText(dispatch)}${card === undefined ? \'\' : `, card #${outsideText(card)}`}: ${outsideText(ms)} ms`),', mentions: 1, reason: 'Render observed dispatch durations without exposing unescaped identifiers.', line: 78 },
  { file: 'src/cli/report.mjs', text: '    `    dispatch.end events: ${stream.ended}, each listed under its run`,', mentions: 1, reason: 'Describe the recorded dispatch-ending count in report output.', line: 82 },
  { file: 'src/cli/report.mjs', text: '    ...stream.redos.map(({ card, run }) => `    redo after an interruption: card #${outsideText(card)}, run ${outsideText(run)}`),', mentions: 2, reason: 'Attribute an interruption redo to its recorded run.', line: 85 },
  { file: 'src/cli/report.mjs', text: 'const escalationLine = ({ escalated, pulled }, where) => rateLine(\'escalation rate\', \'cards escalated\', \'cards pulled\',', mentions: 1, reason: 'Render the escalation rate from the observed escalated and pulled counts.', line: 90 },
  { file: 'src/cli/report.mjs', text: '  return [...runs.flatMap((each) => counted(`in run ${shown(each.run)}`, each)), ...counted(\'across the stream\', stream)];', mentions: 1, reason: 'Label per-run escalation-cause counts.', line: 123 },
  { file: 'src/cli/report.mjs', text: '    ...runs.flatMap(({ run, count, entries }) => [', mentions: 1, reason: 'Iterate runs when formatting their admission holds.', line: 138 },
  { file: 'src/cli/report.mjs', text: '      `  admission holds in run ${shown(run)}: ${count}`,', mentions: 1, reason: 'Label a run\'s admission-hold count.', line: 139 },
  { file: 'src/cli/report.mjs', text: '  const by = (dispatches) => dispatches.map(({ dispatch, role }) => `, dispatch ${shown(dispatch)} (role ${shown(role)})`).join(\'\');', mentions: 1, reason: 'Render the dispatch identities and roles associated with each card change.', line: 150 },
  { file: 'src/cli/report.mjs', text: '    ...runs.flatMap(({ run, hostFaults, escalations }) => [', mentions: 1, reason: 'Iterate runs when formatting L2 faults and escalations.', line: 173 },
  { file: 'src/cli/report.mjs', text: '      `  run ${outsideText(run)}`, line(hostFaults, \'this run\'), escalationLine(escalations, \'this run\'), ...escalationLines(escalations.entries),', mentions: 1, reason: 'Label a run\'s L2 fault and escalation summary.', line: 174 },
  { file: 'src/cli/report.mjs', text: '    ...runs.flatMap((each) => [`  run ${outsideText(each.run)}`, `    rework: ${each.rework}`]),', mentions: 1, reason: 'Label a run\'s rework count.', line: 190 },
  { file: 'src/cli/report.mjs', text: '  const markerLines = markers.map(({ card, role, head, dispatch, reason }) =>', mentions: 1, reason: 'Render refused marker evidence with its dispatch identity and reason.', line: 222 },
  { file: 'src/cli/resume.mjs', text: '  const admissionRecord = admission({ directory: join(named, STATE), run: opened.run, now, sink: sink ?? opened.sink, ...(fs && { fs }) });', mentions: 2, reason: 'Associate an admission reopen with the current recorded run.', line: 36 },
  { file: 'src/cli/rigger.mjs', text: '  const { run } = await import(\'./verbs.mjs\');', mentions: 1, reason: 'Load the CLI argument dispatcher once the running Node reaches the floor.', line: 21 },
  { file: 'src/cli/rigger.mjs', text: '  return run(process.argv.slice(2));', mentions: 1, reason: 'Send the executable\'s arguments to the CLI dispatcher.', line: 22 },
  { file: 'src/cli/run.mjs', text: 'import { claimVerb } from \'./once.mjs\';', mentions: 1, reason: 'Import the reviewed CLI claim wrapper for the continuing run verb.', line: 4 },
  { file: 'src/cli/run.mjs', text: 'export const run = (options) => claimVerb(\'run\', undefined, options);', mentions: 3, reason: 'Route the continuous run verb into the shared claiming implementation.', line: 10, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/verbs.mjs', text: 'import { once } from \'./once.mjs\';', mentions: 1, reason: 'Import the reviewed single-card CLI operation.', line: 7 },
  { file: 'src/cli/verbs.mjs', text: 'import { run as runVerb } from \'./run.mjs\';', mentions: 2, reason: 'Import the continuous run verb into the verb registry.', line: 12 },
  { file: 'src/cli/verbs.mjs', text: 'import { verdict } from \'./verdict.mjs\';', mentions: 1, reason: 'Import the reviewed owner-verdict CLI operation.', line: 14 },
  { file: 'src/cli/verbs.mjs', text: '  [\'once\', \'pull and finish one card, then exit\'],', mentions: 1, reason: 'Describe the once verb in the CLI contract\'s verb table.', line: 33 },
  { file: 'src/cli/verbs.mjs', text: '  [\'run\', \'run until the board drains, or, while a clock trigger is declared, until stopped\'],', mentions: 1, reason: 'Declare the run verb\'s CLI help description.', line: 34 },
  { file: 'src/cli/verbs.mjs', text: '  [\'verdict\', \'post your verdict on a pull request, once you confirm it\'],', mentions: 1, reason: 'Describe the owner-verdict verb in the CLI contract\'s verb table.', line: 38 },
  { file: 'src/cli/verbs.mjs', text: 'export const LANDED = { init, doctor, \'setup-board\': setupBoard, \'setup-gate\': setupGate, plan, once, run: runVerb, pause, resume, report, verdict };', mentions: 7, reason: 'Map the run verb and setup-gate to their implemented handlers.', line: 62 },
  { file: 'src/cli/verbs.mjs', text: 'import { setupGate } from \'./setup-gate.mjs\';', mentions: 1, reason: 'Import the reviewed setup-gate CLI operation, which asks L1 for descent.', line: 14 },
  { file: 'src/cli/verbs.mjs', text: 'const PUSHING = new Set([\'once\', \'run\']);', mentions: 2, reason: 'Name the two verbs that dispatch work as the only ones handed L5\'s push.', line: 50 },
  { file: 'src/cli/verbs.mjs', text: 'const TAKES_WORDS = new Set([\'init\', \'setup-gate\', \'verdict\']);', mentions: 1, reason: 'Name the verbs that may be given words; it starts nothing.', line: 71 },
  { file: 'src/cli/verbs.mjs', text: 'export async function run(argv) {', mentions: 1, reason: 'Define the CLI argument dispatcher independently of any process starter.', line: 68 },
  { file: 'src/cli/verdict.mjs', text: '  return { pull: Number(pull), verdict, unmet, toSound: given[\'--to-sound\'], insufficient: given[\'--insufficient\'] };', mentions: 2, reason: 'Parse the explicit pull-request number from owner-verdict arguments.', line: 65 },
  { file: 'src/cli/verdict.mjs', text: 'function lineFrom(input) {', mentions: 1, reason: 'Declare terminal-line collection with protected once-member subscriptions.', line: 69 },
  { file: 'src/cli/verdict.mjs', text: '    lines.once(\'line\', (line) => {', mentions: 1, reason: 'Subscribe to the terminal interface\'s first line; its once member collides with the CLI wrapper name.', line: 72, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/verdict.mjs', text: '    lines.once(\'close\', () => resolve(null));', mentions: 1, reason: 'Subscribe to the terminal interface\'s close event under the same protected member name.', line: 76, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/verdict.mjs', text: 'export async function verdict({ args = [] } = {}) {', mentions: 1, reason: 'Declare the owner-verdict CLI operation and its recorded posting work.', line: 85 },
  { file: 'src/cli/verdict.mjs', text: '  return recording((opened) => posting(opened, given));', mentions: 1, reason: 'Run owner-verdict posting through the recorded CLI operation wrapper.', line: 89, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/verdict.mjs', text: 'async function posting(opened, given) {', mentions: 1, reason: 'Declare the owner-verdict posting wrapper and its local confirmation read.', line: 93 },
  { file: 'src/cli/verdict.mjs', text: '  const { named, refusal } = await settled(\'verdict\', opened, { target: process.cwd(), packageRoot: PACKAGE });', mentions: 1, reason: 'Open the owner-verdict CLI context for the selected target repository.', line: 94 },
  { file: 'src/cli/verdict.mjs', text: '  const number = given.pull;', mentions: 1, reason: 'Take the parsed target pull-request number for owner verdict posting.', line: 118 },
  { file: 'src/cli/verdict.mjs', text: '    pull: number,', mentions: 1, reason: 'Carry the target pull request into the owner-verdict fields.', line: 139 },
  { file: 'src/cli/verdict.mjs', text: '    verdict: given.verdict,', mentions: 2, reason: 'Carry the explicit owner verdict into the marker fields.', line: 143 },
  { file: 'src/cli/verdict.mjs', text: '  const body = composeMarker(marker, `The owner\'s verdict on pull request #${number}: ${given.verdict}.`);', mentions: 1, reason: 'Compose the owner\'s marker with the selected pull request and verdict.', line: 149 },
  { file: 'src/cli/verdict.mjs', text: '  const answer = await lineFrom(process.stdin);', mentions: 1, reason: 'Read the owner\'s terminal confirmation through the protected line helper.', line: 159, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/verdict.mjs', text: '    if (error.made) return { text: `rigger verdict: posted the owner\'s verdict on pull request #${number}: ${error.made.answer.html_url}, and the event sink refused to record it: ${unrecordedNamed(error)}`, code: 1 };', mentions: 1, reason: 'Report the actual posted verdict URL when recording its write was refused.', line: 177 },
  { file: 'src/config/validate.mjs', text: '    provisioning: { entries: \'step\' },', mentions: 2, reason: 'Describe provisioning-map entries as configured steps in the validation schema.', line: 57 },
  { file: 'src/config/validate.mjs', text: '    triggers: { entries: \'trigger\' },', mentions: 1, reason: 'Name the trigger-entry schema used by configured clock jobs.', line: 66 },
  { file: 'src/config/validate.mjs', text: '  trigger: {', mentions: 1, reason: 'Declare that trigger-entry schema.', line: 68 },
  { file: 'src/config/validate.mjs', text: '    judges: { required: true },', mentions: 1, reason: 'Require the configured kind\'s judge list.', line: 129 },
  { file: 'src/config/validate.mjs', text: '    provisioning: {},', mentions: 1, reason: 'Supply the empty provisioning-map schema default.', line: 133 },
  { file: 'src/config/validate.mjs', text: '  step: {', mentions: 1, reason: 'Define the configured-step validation schema.', line: 138 },
  { file: 'src/config/validate.mjs', text: '    run: { required: true },', mentions: 1, reason: 'Require a configured step to declare a run line.', line: 139 },
  { file: 'src/config/validate.mjs', text: '    if (kind?.judges === undefined) continue;', mentions: 1, reason: 'Leave an absent judge list for the required-field diagnostic.', line: 381 },
  { file: 'src/config/validate.mjs', text: '    if (!Array.isArray(kind.judges) || kind.judges.length === 0) {', mentions: 2, reason: 'Require a nonempty array of judge entries.', line: 382 },
  { file: 'src/config/validate.mjs', text: '    const formed = kind.judges.map((entry, position) => readJudgeEntry(entry, `${where}.judges[${position}]`, coercedMaker ? [] : makerProviders(roleUnder(roles, kind.maker)), refusals));', mentions: 1, reason: 'Validate each judge entry against its configured role and maker providers.', line: 390 },
  { file: 'src/config/validate.mjs', text: '    const named = kind.judges.map((entry, position) => (formed[position] ? judgeRole(entry) : undefined));', mentions: 1, reason: 'Read each validated entry\'s judge role name.', line: 391 },
  { file: 'src/config/validate.mjs', text: '      if (judge === OWNER && position !== kind.judges.length - 1) {', mentions: 1, reason: 'Require the owner to be the last configured judge.', line: 412 },
  { file: 'src/config/validate.mjs', text: '        refusals.push(`\\`${where}.judges\\` names \\`${OWNER}\\` at position ${position + 1} of ${kind.judges.length}, and the owner judges last`);', mentions: 1, reason: 'Describe a configured owner judge at the wrong list position.', line: 413 },
  { file: 'src/config/validate.mjs', text: 'function readProvisioning(provisioning, refusals) {', mentions: 1, reason: 'Receive the consumer\'s provisioning map for validation.', line: 653 },
  { file: 'src/config/validate.mjs', text: '  if (!declares(provisioning)) return;', mentions: 1, reason: 'Skip provisioning validation only when no map is declared.', line: 655 },
  { file: 'src/config/validate.mjs', text: '  for (const [name, step] of Object.entries(provisioning)) {', mentions: 2, reason: 'Iterate each named provisioning step for validation.', line: 656 },
  { file: 'src/config/validate.mjs', text: '    readLabels(step?.select, `${where}.select.labels`, refusals);', mentions: 1, reason: 'Validate the configured step\'s label selector.', line: 658 },
  { file: 'src/config/validate.mjs', text: '    if (!declares(step)) continue;', mentions: 1, reason: 'Defer absent or malformed step entries to their schema diagnostic.', line: 661 },
  { file: 'src/config/validate.mjs', text: '    if (Object.hasOwn(step, \'run\') && !names(step.run)) {', mentions: 4, reason: 'Require a declared step run line to be a nonempty string.', line: 662 },
  { file: 'src/config/validate.mjs', text: '    if (Object.hasOwn(step, \'cwd\')) readStepDirectory(step.cwd, where, refusals);', mentions: 2, reason: 'Validate an optional configured working directory.', line: 665 },
  { file: 'src/config/validate.mjs', text: '    readTimeout(step, where, refusals);', mentions: 1, reason: 'Validate the configured step\'s timeout.', line: 666 },
  { file: 'src/config/validate.mjs', text: '  const declared = Object.hasOwn(config, \'provisioning\') ? config.provisioning : {};', mentions: 2, reason: 'Read the declared provisioning map for kind-step validation.', line: 677 },
  { file: 'src/config/validate.mjs', text: '    if (!declares(kind) || !Object.hasOwn(kind, \'provisioning\')) continue;', mentions: 1, reason: 'Inspect only kinds declaring a provisioning sequence.', line: 680 },
  { file: 'src/config/validate.mjs', text: '    const steps = kind.provisioning;', mentions: 1, reason: 'Read a kind\'s configured provisioning sequence.', line: 681 },
  { file: 'src/config/validate.mjs', text: '    for (const step of steps) {', mentions: 1, reason: 'Inspect each step name in a kind\'s sequence.', line: 688 },
  { file: 'src/config/validate.mjs', text: '      if (!Object.hasOwn(declared, step)) {', mentions: 1, reason: 'Require each selected step name to exist in the provisioning map.', line: 689 },
  { file: 'src/config/validate.mjs', text: '        refusals.push(`\\`kinds.${name}\\` names the step \\`${step}\\`, which \\`provisioning\\` does not declare`);', mentions: 1, reason: 'Explain a kind referring to an undeclared provisioning step.', line: 690 },
  { file: 'src/config/validate.mjs', text: '      const { answer } = kindOf({ labels }, config.kinds, config.epicLabel);', mentions: 1, reason: 'Inspect kind selection\'s answer while validating configured cards.', line: 836 },
  { file: 'src/config/validate.mjs', text: '    if (Object.hasOwn(trigger, \'catchUp\') && ![\'fire\', \'skip\'].includes(trigger.catchUp)) {', mentions: 1, reason: 'Validate the configured catch-up policy as fire or skip.', line: 864 },
  { file: 'src/config/validate.mjs', text: '  readProvisioning(config.provisioning, refusals);', mentions: 1, reason: 'Validate the provisioning map during complete configuration validation.', line: 887 },
  { file: 'src/config/validate.mjs', text: 'export const workRequires = (step) => step?.required === true;', mentions: 2, reason: 'Read whether a configured step is required for work to continue.', line: 903 },
  { file: 'src/config/validate.mjs', text: 'export const stepTimeout = (step) => step.timeout ?? 1_800_000;', mentions: 2, reason: 'Read a configured step\'s timeout or its documented default.', line: 909 },
  { file: 'src/config/validate.mjs', text: '  const selectors = [...Object.values(config.kinds), ...Object.values(config.provisioning ?? {})];', mentions: 1, reason: 'Include provisioning selectors when validating all configuration label selectors.', line: 937 },
  { file: 'src/execution/groups.mjs', text: '  && holdsDispatch(entry.dispatch, entry.card);', mentions: 1, reason: 'Validate that a process-group entry has a usable dispatch identity.', line: 76 },
  { file: 'src/execution/groups.mjs', text: 'export function entriesHeld(directory, names, options = {}) {', mentions: 1, reason: 'Declare the read of whether an entry a caller names, or a sign of its processes, still stands in the record.', line: 144 },
  { file: 'src/execution/groups.mjs', text: 'export function dispatchHeld(directory, { dispatch, scratch }, options = {}) {', mentions: 2, reason: 'Receive the dispatch whose processes the record may still hold.', line: 159 },
  { file: 'src/execution/groups.mjs', text: '  return entriesHeld(directory, (entry) => entry.dispatch === dispatch || entry.scratch?.path === scratch, options);', mentions: 2, reason: 'Read the record for the entries of one dispatch and its scratch directory.', line: 160, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/groups.mjs', text: '  failedWriteSigns(directory, options);', mentions: 1, reason: 'Read again whether the processes a failed write left out still stand.', line: 147, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/groups.mjs', text: '  const signs = entrySigns(entries.map((entry) => ({ ...entry, unended: entry.unended?.length > 0 ? processSigns(entry.unended, options).unended : [] })));', mentions: 1, reason: 'Read again whether the processes a settled entry recorded still stand.', line: 152, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/kept-output.mjs', text: '        sink.emitter({ layer: \'L1\', card, dispatch: id }).emit(\'output.failed\', { path, reason: cause.message });', mentions: 1, reason: 'Attribute an output-file refusal to its L1 dispatch identity.', line: 15 },
  { file: 'src/execution/role.mjs', text: 'import { within } from \'./run.mjs\';', mentions: 1, reason: 'Import the independent path-containment helper for role preparation.', line: 7 },
  { file: 'src/execution/role.mjs', text: 'import { SCRATCH_REFUSED, WORKSPACE_NOT_MADE, makeScratch } from \'./workspace.mjs\';', mentions: 1, reason: 'Import the reviewed scratch-preparation wrapper and its refusal types.', line: 8 },
  { file: 'src/execution/role.mjs', text: 'import { gitEnvironment } from \'../substrate/git-environment.mjs\';', mentions: 1, reason: 'Import the environment copier for role preparation.', line: 9 },
  { file: 'src/execution/role.mjs', text: 'import { workspaces } from \'../substrate/worktrees.mjs\';', mentions: 1, reason: 'Import the reviewed git-workspace factory for maker git-directory discovery.', line: 13 },
  { file: 'src/execution/role.mjs', text: 'export async function roleDispatch({ host, state, answer, cwd, directory, scratch, repository, reach, maker = false, judge = false, env, sink, id, card, stopping, adapters = ADAPTERS }) {', mentions: 3, reason: 'Receive the engine environment and selected adapter for a role dispatch.', line: 67 },
  { file: 'src/execution/role.mjs', text: '    made = await makeScratch({ host, state, base: scratch, role: answer.role, card, dispatch: id, repository, sink, stopping });', mentions: 2, reason: 'Prepare the role\'s scratch directory under its card and dispatch identity.', line: 74, programs: ['git'] },
  { file: 'src/execution/role.mjs', text: '    const environment = gitEnvironment(env);', mentions: 3, reason: 'Copy the account environment while removing git redirection variables.', line: 82 },
  { file: 'src/execution/role.mjs', text: '      invoked = await adapters[provider].invocation({', mentions: 1, reason: 'Prepare the selected adapter invocation under the role\'s configured bounds.', line: 86, programs: ['codex'] },
  { file: 'src/execution/role.mjs', text: '        ...(maker ? { gitDirectories: () => workspaces({ host, repository, emitter: sink.emitter({ layer: \'L0\', card, dispatch: id }), stopping }).gitDirectories(cwd) } : {}),', mentions: 4, reason: 'Discover maker git metadata through the reviewed workspace factory.', line: 96, programs: ['git'] },
  { file: 'src/execution/role.mjs', text: '        environment,', mentions: 1, reason: 'Hand the copied environment to the provider invocation builder.', line: 97 },
  { file: 'src/execution/role.mjs', text: '        emitter: sink.emitter({ layer: \'L0\', card, dispatch: id }),', mentions: 1, reason: 'Scope adapter invocation preparation to its L0 dispatch identity.', line: 98 },
  { file: 'src/execution/role.mjs', text: '        const { command, file, ...detail } = cause.startCause;', mentions: 1, reason: 'Separate a provider startup command from its other failure details.', line: 104 },
  { file: 'src/execution/role.mjs', text: '        failure.startCause = { ...detail, ...(command === undefined ? {} : { provider }), ...(file === undefined ? {} : { file: answer.agent }) };', mentions: 1, reason: 'Attribute an adapter command failure to the provider without exposing a command operand.', line: 105 },
  { file: 'src/execution/role.mjs', text: '    const { command, args, input, unset, env: set, folder } = invoked;', mentions: 2, reason: 'Read command, input and reviewed environment changes from the adapter result.', line: 110 },
  { file: 'src/execution/role.mjs', text: '    for (const name of unset) delete environment[name];', mentions: 1, reason: 'Remove only the variables the adapter\'s invocation declares unset.', line: 118 },
  { file: 'src/execution/role.mjs', text: '    Object.assign(environment, set);', mentions: 1, reason: 'Apply the adapter\'s declared environment additions to the copied environment.', line: 119 },
  {"file":"src/execution/role.mjs","text":"    return { provider, command, args, input, cwd, workspace: directory, scratch: made, env: environment, folder, ...(usageLimit === undefined ? {} : { usageLimit }), ...(refusals === undefined ? {} : { refusals }), ...(judge ? { judge: answer.role } : {}), timeout: answer.timeout, facts: answer.facts, digest: answer.digest };","mentions":3,"reason":"Return the prepared program and environment with the role's workspace and timeout.","line":121},
  { file: 'src/execution/role.mjs', text: '  if (Object.keys(gitEnvironment({ [key]: \'\' })).length === 0) return disallowed(\'is a variable that redirects git, which L1 removes\');', mentions: 1, reason: 'Recognize git-redirecting variables that role configuration may not restore.', line: 147 },
  { file: 'src/execution/step.mjs', text: 'export const stepDispatch = (step, workspace, env = process.env) => ({', mentions: 4, reason: 'Receive the configured step, workspace and inherited account environment.', line: 19 },
  { file: 'src/execution/step.mjs', text: '  command: \'/bin/sh\',', mentions: 1, reason: 'Select /bin/sh exclusively for the consumer\'s configured step line.', line: 20 },
  { file: 'src/execution/step.mjs', text: '  args: [\'-c\', step.run],', mentions: 2, reason: 'Supply the configured step\'s run line as the shell\'s -c operand.', line: 21 },
  { file: 'src/execution/step.mjs', text: '  cwd: join(workspace, step.cwd ?? \'.\'),', mentions: 1, reason: 'Resolve the configured step\'s working directory inside its workspace.', line: 22 },
  { file: 'src/execution/step.mjs', text: '  env,', mentions: 1, reason: 'Pass the inherited environment into the step dispatch options.', line: 24 },
  { file: 'src/execution/step.mjs', text: '  timeout: stepTimeout(step),', mentions: 1, reason: 'Use the configured step\'s bounded timeout.', line: 25 },
  { file: 'src/execution/workspace.mjs', text: 'import { within as underOrAt } from \'./run.mjs\';', mentions: 1, reason: 'Import the independent path-containment helper under its descriptive local name.', line: 7 },
  { file: 'src/execution/workspace.mjs', text: 'import { dispatchHeld, entriesHeld } from \'./groups.mjs\';', mentions: 2, reason: 'Import the reviewed read of what L1\'s record holds of a dispatch.', line: 9 },
  { file: 'src/execution/workspace.mjs', text: 'import { ADDING, FETCH_FAILED as L0_FETCH_FAILED, GIT_TIMEOUT, LINE_DELETED as L0_LINE_DELETED, LINE_MOVED as L0_LINE_MOVED, workspaces } from \'../substrate/worktrees.mjs\';', mentions: 1, reason: 'Import the reviewed git-workspace factory, its default timeout and its refusal constants.', line: 9 },
  { file: 'src/execution/workspace.mjs', text: 'export async function makeWorkspace({ host, root, topic, card, head, repository, sink, timeout, keeping = () => {} }) {', mentions: 1, reason: 'Declare the git-backed maker-workspace preparation wrapper.', line: 118 },
  { file: 'src/execution/workspace.mjs', text: '  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: \'L0\', card }), timeout, rejectFailedChecks: true, spared: (at) => hiddenLeftover(at, scratch) });', mentions: 1, reason: 'Create the reviewed git adapter for workspace construction.', line: 114, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const step = steps((cause) => notMade(events, `card #${card}\'s workspace`, { path }, cause, workspaceReport(cause)));', mentions: 1, reason: 'Report each failed step of a maker workspace\'s make as that make\'s failure.', line: 115 },
  { file: 'src/execution/workspace.mjs', text: '  const removed = await step(async () => {', mentions: 1, reason: 'Remove a replaceable workspace through the checked operation wrapper.', line: 113 },
  { file: 'src/execution/workspace.mjs', text: '    const { accepted, why } = await adapter.acceptsBranch(branch);', mentions: 1, reason: 'Check the topic branch name through the reviewed git adapter.', line: 115, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    return cleared({ adapter, card, branch, path, repository, scratch }, async () => {', mentions: 1, reason: 'Clear the verified workspace once the checks before its removal have passed.', line: 121, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      if (head !== undefined) await adapter.fetchLineAt(branch, head);', mentions: 1, reason: 'Fetch the forge line a continuing attempt goes on from.', line: 122, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      const elsewhere = (await adapter.listing()).find((each) => each.branch === branch && !prunable(each) && nearestReal(each.at, () => {}) !== nearestReal(path));', mentions: 1, reason: 'Check whether the topic branch is already held by another registered worktree.', line: 123, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      start ??= (await adapter.fetchMainLine()).commit;', mentions: 1, reason: 'Fetch the commit a fresh workspace starts at before its card\'s unpushed commits are kept.', line: 136, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      const set = await adapter.keepUnpushed(branch, start, (written) => keeping({ card, ...written, start }));', mentions: 2, reason: 'Keep the commits the card\'s branch never pushed through the reviewed git-workspace adapter.', line: 139, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      kept = (await adapter.unpushedKept(branch, start)).map((each) => ({ ...each, start }));', mentions: 2, reason: 'Read the card\'s kept commits through the reviewed git-workspace adapter.', line: 141, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  await step(() => adapter.makeAt(path, branch, start));', mentions: 2, reason: 'Create the requested workspace and branch through the checked operation wrapper.', line: 146, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function readWorkspaceTip({ host, card, dispatch, path, branch, repository, sink }) {', mentions: 2, reason: 'Receive a dispatch identity while reading the continuing workspace tip.', line: 133 },
  { file: 'src/execution/workspace.mjs', text: '    return await workspaces({ host, repository, emitter: sink.emitter({ layer: \'L0\', card, dispatch }) }).tip(path, branch);', mentions: 3, reason: 'Read that workspace tip through the reviewed git-workspace factory.', line: 135, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export const makeJudgeDirectory = (options) => makeDetachedDirectory({ ...options, family: \'judges\' });', mentions: 3, reason: 'Prepare a judge directory through the shared detached-directory wrapper.', line: 152, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export const makeEscalationDirectory = (options) => makeDetachedDirectory({ ...options, family: \'escalations\' });', mentions: 2, reason: 'Prepare an escalation directory through the shared detached-directory wrapper.', line: 155, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function makeDetachedDirectory({ host, root, topic, card, role, head, repository, sink, family, record, worktrees = workspaces }) {', mentions: 2, reason: 'Declare the git-backed detached judge or escalation directory wrapper, with the git adapter factory it uses unless a test hands it another.', line: 169 },
  { file: 'src/execution/workspace.mjs', text: '  const step = steps((cause) => {', mentions: 1, reason: 'Report each failed step of a detached directory\'s make, a refused replace rule apart from an unanswered check.', line: 175 },
  { file: 'src/execution/workspace.mjs', text: '  const found = await step(() => judgeChecked({ adapter, path, repository, only: family === \'escalations\' ? undefined : JUDGE_TREES, record, scratch }));', mentions: 2, reason: 'Check an existing judge directory before replacing it.', line: 179, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const main = await step(async () => {', mentions: 1, reason: 'Build the detached main directory through checked workspace operations.', line: 178 },
  { file: 'src/execution/workspace.mjs', text: '    const { commit } = await adapter.fetchMainLine();', mentions: 1, reason: 'Read the repository main-line commit before preparing detached directories.', line: 179, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      const { held, why } = await adapter.holdsAfterFetch(head);', mentions: 1, reason: 'Verify the requested detached head after the adapter\'s fetch.', line: 181, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  await step(() => judgeCleared(adapter, found));', mentions: 2, reason: 'Clear a replaceable judge directory before constructing its head.', line: 186, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    await step(async () => {', mentions: 1, reason: 'Record the start of a judge directory\'s make through the checked operation wrapper.', line: 198 },
  { file: 'src/execution/workspace.mjs', text: '  const made = await step(async () => {', mentions: 1, reason: 'Construct the detached judge trees through the checked operation wrapper.', line: 213 },
  { file: 'src/execution/workspace.mjs', text: '    await adapter.makeDetached(trees.main, main);', mentions: 1, reason: 'Create the judge\'s detached main directory through the reviewed git adapter.', line: 189, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    if (trees.head !== undefined) await adapter.makeDetached(trees.head, head);', mentions: 1, reason: 'Create a detached proposed-head directory where the judge needs one.', line: 190, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'function stillUsed(real, { state, host }) {', mentions: 1, reason: 'Declare the check of whether anything may still use a scratch path.', line: 244 },
  { file: 'src/execution/workspace.mjs', text: '  if (made !== undefined && !made.ended) return true;', mentions: 1, reason: 'Hold a scratch path until the removal of the dispatch that had it has ended.', line: 246 },
  { file: 'src/execution/workspace.mjs', text: '    return dispatchHeld(state, { dispatch: made?.dispatch, scratch: real }, { host }) !== undefined;', mentions: 3, reason: 'Read whether L1\'s record of process groups still names a scratch path before a dispatch is given it.', line: 249, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/workspace.mjs', text: 'export async function makeScratch({ host, state, base, role, card, dispatch, repository, sink, stopping }) {', mentions: 2, reason: 'Declare scratch preparation with its role and dispatch identity.', line: 238 },
  { file: 'src/execution/workspace.mjs', text: '  const events = sink.emitter({ layer: \'L1\', card, dispatch });', mentions: 1, reason: 'Scope scratch-preparation events to the calling role dispatch.', line: 210 },
  { file: 'src/execution/workspace.mjs', text: '  const step = steps((cause) => {', mentions: 1, reason: 'Report each failed step of a scratch directory\'s make, with the requirement a refusal rests on.', line: 241 },
  { file: 'src/execution/workspace.mjs', text: '    return unregistered({ path, at: base, there: false, scratch: dirname(base), repository, adapter: workspaces({ host, repository, emitter: sink.emitter({ layer: \'L0\', card, dispatch }), stopping }) });', mentions: 3, reason: 'Check that no registered worktree holds the scratch base before a dispatch\'s directory is made under it.', line: 258, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const registered = await step(async () => {', mentions: 1, reason: 'Check the scratch base through the checked operation wrapper.', line: 224 },
  { file: 'src/execution/workspace.mjs', text: '  const refusal = await step(async () => {', mentions: 1, reason: 'Create the dispatch\'s scratch directory through the checked operation wrapper.', line: 230 },
  { file: 'src/execution/workspace.mjs', text: '        if (stillUsed(join(realBase, basename(path)), { state, host })) throw Object.assign(new Error(`an earlier dispatch\'s processes may still use ${path}`), { code: \'EEXIST\' });', mentions: 1, reason: 'Pass over a scratch path anything may still use before making a directory there.', line: 301, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/workspace.mjs', text: '    newestMakes.set(real, { dispatch, device, inode });', mentions: 1, reason: 'Remember which dispatch made the scratch directory there.', line: 280 },
  { file: 'src/execution/workspace.mjs', text: 'export async function removeScratch({ host, state, path, card, role, dispatch, escalated, repository, sink, record, timeout, readTimeout, unrecorded = [], timeLeft = () => Infinity, after, files = promises }) {', mentions: 2, reason: 'Declare the removal of a dispatch\'s scratch directory with its dispatch identity.', line: 311 },
  { file: 'src/execution/workspace.mjs', text: 'const notingIn = (sink, { card, role, dispatch }, unrecorded) => (layer) => ({ emit(event, fields) {', mentions: 1, reason: 'Declare the emitters that keep what the sink refuses of a directory\'s removal or emptying.', line: 339 },
  { file: 'src/execution/workspace.mjs', text: '    sink.emitter({ layer, card, dispatch }).emit(event, fields);', mentions: 1, reason: 'Scope each event of the removal to the dispatch that ended.', line: 341 },
  { file: 'src/execution/workspace.mjs', text: '  const noting = notingIn(sink, { card, role, dispatch }, unrecorded);', mentions: 1, reason: 'Scope each event of the removal to the dispatch that ended.', line: 367 },
  { file: 'src/execution/workspace.mjs', text: '        held = dispatchHeld(state, { dispatch, scratch: real }, { host, readTimeout });', mentions: 2, reason: 'Read whether L1\'s record of process groups still holds the dispatch before removing anything.', line: 328, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/workspace.mjs', text: 'function gitBy(timeLeft, options) {', mentions: 1, reason: 'Declare the git adapter of a scratch removal whose every call ends by the removal\'s deadline.', line: 339 },
  { file: 'src/execution/workspace.mjs', text: '  const bounded = (name) => async (...args) => {', mentions: 1, reason: 'Declare one adapter call that starts only while the removal has time left.', line: 340 },
  { file: 'src/execution/workspace.mjs', text: '      const adapter = gitBy(timeLeft, { host, repository, emitter: noting(\'L0\'), timeout, rejectFailedChecks: true });', mentions: 1, reason: 'Create the reviewed git adapter for the scratch removal, bounded by its deadline.', line: 510, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    if (left === Infinity) return workspaces(options)[name](...args);', mentions: 1, reason: 'Create the reviewed git adapter for each git call of the scratch removal, where the removal has no deadline.', line: 344, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      signal: { get aborted() { return timeLeft() <= 0; } },', mentions: 1, reason: 'Answer L0, as a git call\'s turn comes, whether the removal\'s deadline has passed.', line: 348 },
  { file: 'src/execution/workspace.mjs', text: '      recorded: (start) => start({ timeout: Math.min(options.timeout ?? GIT_TIMEOUT, Math.ceil(timeLeft())) }),', mentions: 1, reason: 'Start a git call for no longer than the removal has left as it starts, recording no group.', line: 349, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    return workspaces({ ...options, stopping })[name](...args);', mentions: 1, reason: 'Create the reviewed git adapter for each git call of the scratch removal, under a stop that starts it only while time is left as its turn comes.', line: 344, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  return Object.fromEntries([\'listing\', \'gitPlaces\', \'commonDirectory\', \'unlock\', \'remove\'].map((name) => [name, bounded(name)]));', mentions: 6, reason: 'Name the reviewed adapter calls the scratch removal makes, each bounded by its deadline.', line: 346, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      const registered = (await adapter.listing()).filter(({ at, locked }) => underOrAt(nearestReal(at, () => {}), real)', mentions: 1, reason: 'Read which registered worktrees lie under the scratch directory.', line: 339, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      if (lstatOrAbsent(path)?.isDirectory()) seen = await checkoutsTaken({ path, real, base, dispatch, registered, adapter, record, walk, paths: progress.paths });', mentions: 3, reason: 'Check that every checkout there is one L1 takes as the dispatch\'s.', line: 344, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '        ownMake({ path, real, dispatch, record });', mentions: 1, reason: 'Check that the directory is the one the dispatch\'s own make made.', line: 356 },
  { file: 'src/execution/workspace.mjs', text: '      for (const made of newestMakes.values()) if (made.dispatch === dispatch) made.ended = true;', mentions: 2, reason: 'Mark that a dispatch\'s removal has ended, so its name can be free.', line: 415 },
  { file: 'src/execution/workspace.mjs', text: '  if (passed) for (const made of newestMakes.values()) if (made.dispatch === dispatch) made.ended = true;', mentions: 2, reason: 'Mark that a dispatch\'s removal that passed over a marked directory has ended, so its name can be free.', line: 415 },
  { file: 'src/execution/workspace.mjs', text: 'function ownMake({ path, real, dispatch, record }) {', mentions: 1, reason: 'Declare the check that a directory is the dispatch\'s own make.', line: 421 },
  { file: 'src/execution/workspace.mjs', text: '  try { named = newestEvent(real, record)?.dispatch ?? dispatch; } catch { /* The make in this process still names it. */ }', mentions: 1, reason: 'Read which dispatch the newest event of a make there names.', line: 425 },
  { file: 'src/execution/workspace.mjs', text: '  if (made?.dispatch !== dispatch || named !== dispatch || !held.isDirectory() || made.device !== String(held.dev) || made.inode !== String(held.ino)) {', mentions: 1, reason: 'Compare the make and what is there with the dispatch.', line: 426 },
  { file: 'src/execution/workspace.mjs', text: '          if (locked !== undefined) await adapter.unlock(at, { taken: true });', mentions: 1, reason: 'Unlock a registration whose worktree the removal took.', line: 355, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '          await adapter.remove(at);', mentions: 1, reason: 'Have git forget a worktree the removal took.', line: 356, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export const scratchRemovalHandle = (held) => (ended) => removeScratch({ ...held, ...ended });', mentions: 2, reason: 'Bind what the verb holds to the reviewed scratch removal.', line: 369, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/workspace.mjs', text: 'async function checkoutsTaken({ path, real, base, dispatch, registered, adapter, record, walk, paths }) {', mentions: 3, reason: 'Declare the check of the checkouts under a dispatch\'s scratch directory.', line: 382 },
  { file: 'src/execution/workspace.mjs', text: '  if (madeAt(path, record)?.dispatch !== dispatch) {', mentions: 1, reason: 'Compare the dispatch the make\'s event names with the one that ended.', line: 384 },
  { file: 'src/execution/workspace.mjs', text: '    if (listed && own !== common && common === await adapter.commonDirectory()) continue;', mentions: 1, reason: 'Ask git for the repository\'s common directory, where a listed checkout lies outside.', line: 397, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function scratchReplaceable({ base, path, repository, adapter, walk }) {', mentions: 1, reason: 'Declare verification of a scratch path before its replacement.', line: 236 },
  { file: 'src/execution/workspace.mjs', text: '  await unregistered({ path, there, repository, adapter });', mentions: 1, reason: 'Verify that no registered worktree blocks creation of the scratch directory.', line: 239, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function unregistered({ path, at = path, there, scratch, repository, adapter }) {', mentions: 1, reason: 'Declare verification of registrations occupying a proposed scratch directory.', line: 550 },
  { file: 'src/execution/workspace.mjs', text: '    const { own, common } = await adapter.gitPlaces(tree);', mentions: 1, reason: 'Ask git which repository a checkout in the scratch directory belongs to.', line: 409, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const registered = await adapter.registered();', mentions: 1, reason: 'Read registered worktrees before deciding which paths the card owns.', line: 336, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export async function judgeChecked({ adapter, path, repository, only, record: readRecord, scratch }) {', mentions: 1, reason: 'Declare the git-backed verification of an existing judge directory.', line: 808 },
  { file: 'src/execution/workspace.mjs', text: '  const handed = realpathSync.native(await adapter.topLevel());', mentions: 1, reason: 'Read the canonical repository root before checking workspace ownership.', line: 534, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export async function judgeSwept(listing, named, repository, emitter, worktrees = workspaces) {', mentions: 2, reason: 'Declare the git-backed removal of a judge\'s leftovers.', line: 680 },
  { file: 'src/execution/workspace.mjs', text: '      registered = await worktrees({ repository, emitter }).registered();', mentions: 1, reason: 'Read the worktrees git registers before keeping a judge\'s leftover checkouts.', line: 704, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '        top = await worktrees({ repository: at, emitter }).topLevel();', mentions: 1, reason: 'Ask git whether a judge\'s leftover directory is the top of a checkout.', line: 734, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  listed = (await adapter.listing()).filter(({ at }) => !hiddenLeftover(at, scratch, path)).map((record) => {', mentions: 1, reason: 'Read and canonicalize registered worktree paths before removal checks.', line: 536, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const registrationOf = async (tree) => {', mentions: 1, reason: 'Define a local check that an entry is a detached worktree of the repository.', line: 945 },
  { file: 'src/execution/workspace.mjs', text: '    await registrationOf(at);', mentions: 1, reason: 'Check an entry L1 does not make there before refusing it.', line: 960, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    lockOf(await registrationOf(tree));', mentions: 1, reason: 'Check each tree of the directory before L1 unlocks it.', line: 966, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    if (!lstatSync(tree).isDirectory() || !(await adapter.isWorktree(tree))) throw leaves(`holds ${tree}, which is not a worktree of the repository`);', mentions: 1, reason: 'Check that the recorded directory is still a git worktree before using it.', line: 547, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function judgeCleared(adapter, { real, present: there, trees, unlocking }) {', mentions: 2, reason: 'Declare the reviewed cleanup of verified judge worktrees.', line: 1554 },
  { file: 'src/execution/workspace.mjs', text: '  for (const tree of unlocking) await adapter.unlock(tree);', mentions: 1, reason: 'Unlock verified interrupted registrations before removing their directories.', line: 567, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  for (const tree of trees) await adapter.remove(tree);', mentions: 1, reason: 'Remove the verified card worktrees through the git adapter.', line: 570, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function cleared({ adapter, card, branch, path, repository, scratch }, beforeRemove = async () => {}, keep = async () => {}) {', mentions: 1, reason: 'Declare the git-backed clearing of a card workspace.', line: 1341 },
  { file: 'src/execution/workspace.mjs', text: '  const { real } = await workspaceChecked({ adapter, card, branch, path, repository, scratch });', mentions: 1, reason: 'Check a card workspace under its replace rule before clearing it.', line: 1334, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function workspaceChecked({ adapter, card, branch, path, repository, scratch }) {', mentions: 1, reason: 'Declare the git-backed check of a card workspace under its replace rule.', line: 1345 },
  { file: 'src/execution/workspace.mjs', text: '  const path = role === undefined ? join(root, name) : join(root, \'judges\', name, role);', mentions: 1, reason: 'Name the finished directory\'s own path.', line: 1391 },
  { file: 'src/execution/workspace.mjs', text: '    const held = entriesHeld(state, ({ workspace, unread = [] }) => inside(workspace) || unread.some(({ directory }) => inside(directory)), { host, readTimeout });', mentions: 1, reason: 'Read whether L1\'s record of process groups still names a finished directory before anything in it is deleted.', line: 1402, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/workspace.mjs', text: '    const adapter = workspaces({ host, repository, emitter: noting(\'L0\'), timeout: EMPTYING_BOUND, rejectFailedChecks: true, rejectWarnings: true, stopping: { signal: stop, recorded: (start) => start({}) } });', mentions: 3, reason: 'Create the reviewed git adapter for the reads before a finished directory is emptied, each refused where git warned, stopped at the emptying\'s bound.', line: 1409, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      const { real, locked } = await workspaceChecked({ ...asked, card, branch: name });', mentions: 1, reason: 'Check a finished workspace under its replace rule before emptying it.', line: 1409, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      const found = await judgeChecked({ ...asked, only: JUDGE_TREES, record });', mentions: 1, reason: 'Check a finished judge\'s directory under its replace rule before emptying it.', line: 1415, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'function workLacking({ tip, changed, untracked }, head, temporary) {', mentions: 1, reason: 'Receive the tip git read of a finished workspace.', line: 1440 },
  { file: 'src/execution/workspace.mjs', text: 'export async function emptyDirectory({ host, state, root, topic, card, role, dispatch, head, provider, escalated, unread, repository, sink, record, readTimeout, files = promises }) {', mentions: 2, reason: 'Declare the emptying of a finished directory.', line: 1392 },
  { file: 'src/execution/workspace.mjs', text: '  const noting = notingIn(sink, { card, role, dispatch }, unrecorded);', mentions: 1, reason: 'Scope each event of the emptying to the dispatch that finished with the directory.', line: 1394 },
  { file: 'src/execution/workspace.mjs', text: '  const work = async () => {', mentions: 1, reason: 'Declare the checks and deletes that the emptying\'s bound runs beside.', line: 1396 },
  { file: 'src/execution/workspace.mjs', text: '      const other = (await adapter.submodules(real))[0] ?? await nestedGit(real, { files, stop });', mentions: 1, reason: 'Read the submodules a finished workspace\'s index records before git is asked for more.', line: 1416, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '      const lacking = workLacking(await adapter.workspaceContents(real, name), head, ADAPTERS[provider]?.TMPDIR_NAME);', mentions: 1, reason: 'Read what a finished workspace holds before emptying it.', line: 1418, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const { outcome, reason } = await Promise.race([late.promise, work().then((ended) => ({ outcome: ended }), (failure) => ({ reason: failure.message }))]);', mentions: 1, reason: 'Run the emptying against its bound.', line: 1429, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/workspace.mjs', text: 'export const emptyingHandle = (held) => (finished) => emptyDirectory({ ...held, ...finished });', mentions: 2, reason: 'Bind what the verb holds to the reviewed emptying.', line: 1437, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/execution/workspace.mjs', text: '    await unlockedIfAdding(adapter, path, branch);', mentions: 1, reason: 'Recover a verified interrupted registration before clearing the workspace.', line: 585, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  if (!(await adapter.isWorktree(path))) {', mentions: 1, reason: 'Refuse a directory that the reviewed git adapter does not identify as a worktree.', line: 588, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  if (real === (await adapter.topLevel())) {', mentions: 1, reason: 'Compare the workspace path with the canonical repository root before removal.', line: 592, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const held = await adapter.registration(real);', mentions: 1, reason: 'Read the selected workspace\'s existing git registration.', line: 595, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  await unlockedIfAdding(adapter, path, branch);', mentions: 1, reason: 'Recover a verified interrupted registration before removing the workspace.', line: 1066, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const nested = (await adapter.registered()).find((listed) => !hiddenLeftover(listed, scratch, path) && within(path, real, listed));', mentions: 1, reason: 'Refuse removal when a nested registered worktree occupies the directory.', line: 600, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  await adapter.remove(real);', mentions: 1, reason: 'Remove the verified card worktree through git.', line: 606, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export async function workspaceHandle({ host, root, topic, repository, sink, keeping }) {', mentions: 1, reason: 'Declare the maker-workspace factory that checks configured branch names.', line: 1402 },
  { file: 'src/execution/workspace.mjs', text: '  const { accepted, why } = await workspaces({ host, repository, emitter: sink.emitter({ layer: \'L0\' }) }).acceptsBranch(name);', mentions: 2, reason: 'Ask git whether the configured topic branch name is acceptable.', line: 1086, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const handle = (card, head) => makeWorkspace({ host, root, topic, card, head, repository, sink, keeping });', mentions: 2, reason: 'Bind the maker card and head to the reviewed workspace-construction wrapper.', line: 1406, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  handle.tip = ({ card, dispatch, path, branch }) => readWorkspaceTip({ host, card, dispatch, path, branch, repository, sink });', mentions: 5, reason: 'Forward the continuing workspace\'s dispatch identity into its tip read.', line: 1089, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  return handle;', mentions: 1, reason: 'Return the reviewed card-workspace handle to its caller.', line: 645 },
  { file: 'src/execution/workspace.mjs', text: 'export const judgeDirectoryHandle = ({ host, root, topic, repository, sink, record }) => (card, role, head) => makeJudgeDirectory({ host, root, topic, card, role, head, repository, sink, record });', mentions: 2, reason: 'Bind card and judge identifiers to the detached judge-directory wrapper.', line: 1099, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export const escalationDirectoryHandle = ({ host, root, topic, repository, sink }) => (card, role, head) => makeEscalationDirectory({ host, root, topic, card, role, head, repository, sink });', mentions: 2, reason: 'Bind card and escalation identifiers to the detached directory wrapper.', line: 1102, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'export async function removeCardDirectories({ host, root, topic, card, repository, sink, timeout, record, files = promises }) {', mentions: 1, reason: 'Declare the git-backed removal of a card\'s recorded workspace directories.', line: 1108 },
  { file: 'src/execution/workspace.mjs', text: '  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: \'L0\', card }), timeout, rejectFailedChecks: true, spared: (at) => hiddenLeftover(at, join(root, \'scratch\')) });', mentions: 1, reason: 'Create the reviewed git adapter for workspace-directory removal.', line: 1112, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    const held = await adapter.registration(workspace);', mentions: 1, reason: 'Read the maker workspace registration before final directory cleanup.', line: 682, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    return cleared({ adapter, card, branch: name, path: workspace, repository }, begin);', mentions: 1, reason: 'Clear the verified card workspace before final directory cleanup.', line: 1149, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  const removeDetached = async ({ path, begin, only }) => {', mentions: 1, reason: 'Declare removal of one verified detached judge or escalation directory.', line: 725 },
  { file: 'src/execution/workspace.mjs', text: '    const found = await judgeChecked({ adapter, path, repository, only, record });', mentions: 1, reason: 'Verify an existing judge worktree through the checked git wrapper.', line: 726, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    await judgeCleared(adapter, found);', mentions: 1, reason: 'Clear the detached directory only after verifying its ownership.', line: 729, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  await children(\'judges\', (entry) => removeDetached({ ...entry, only: JUDGE_TREES }));', mentions: 2, reason: 'Remove the card\'s recorded judge-directory children.', line: 732, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  await children(\'escalations\', removeDetached);', mentions: 1, reason: 'Remove the card\'s escalation directories through the same verified wrapper.', line: 733 },
  { file: 'src/execution/workspace.mjs', text: '      const there = await scratchReplaceable({ base, path, repository, adapter, walk });', mentions: 1, reason: 'Check whether an existing scratch path can be safely replaced.', line: 735, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  for (const kind of [\'judges\', \'escalations\']) {', mentions: 1, reason: 'Inspect both judge and escalation directory families during cleanup.', line: 742 },
  { file: 'src/execution/workspace.mjs', text: '        for (const record of await adapter.listing()) {', mentions: 1, reason: 'Read registered worktrees while recovering interrupted detached directories.', line: 751, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '            await adapter.unlock(record.at);', mentions: 1, reason: 'Unlock verified interrupted detached-directory registrations.', line: 757, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '    await adapter.prune();', mentions: 1, reason: 'Prune stale registrations after verified detached-directory cleanup.', line: 772, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: 'async function unlockedIfAdding(adapter, path, branch) {', mentions: 1, reason: 'Declare recovery of a verified interrupted maker worktree registration.', line: 789 },
  { file: 'src/execution/workspace.mjs', text: '  const held = await adapter.registration(path);', mentions: 1, reason: 'Read the selected path\'s registration before recovery.', line: 790, programs: ['git'] },
  { file: 'src/execution/workspace.mjs', text: '  await adapter.unlock(path);', mentions: 1, reason: 'Unlock the verified interrupted workspace registration.', line: 796, programs: ['git'] },
  { file: 'src/observation/push.mjs', text: 'export function pushAtReturn({ side = PUSH_DEFAULTS.side, spawn, write = PUSH_DEFAULTS.write, now = PUSH_DEFAULTS.now } = {}) {', mentions: 1, reason: 'Receive an optional injected telemetry process starter for the push side.', line: 39 },
  { file: 'src/observation/push.mjs', text: '  const perform = async ({ sink, run, config, repository, directory, answer, handOver }) => {', mentions: 2, reason: 'Receive the recorded run identifier for a return-time telemetry push.', line: 52 },
  { file: 'src/observation/push.mjs', text: '    if (!stream.includes(`"run":${JSON.stringify(run)}`)) return answer;', mentions: 1, reason: 'Push only an event stream containing this run\'s envelope.', line: 64 },
  { file: 'src/observation/push.mjs', text: '      answered = await side({ repository, stream, emitter: sink.emitter({ layer: \'L0\' }), now, ...(spawn === undefined ? {} : { spawn }) });', mentions: 2, reason: 'Forward an explicitly injected starter to the telemetry push side.', line: 67 },
  { file: 'src/observation/push.mjs', text: '      sink.emitter({ layer: \'L5\', dispatch: null }).emit(\'push.end\', { ref: DATA_REF, outcome, ms: now() - start, ...fields });', mentions: 1, reason: 'Record a push outcome without attributing it to an agent dispatch.', line: 74 },
  { file: 'src/observation/report.mjs', text: '    if (!runs.has(event.run)) runs.set(event.run, []);', mentions: 2, reason: 'Group recorded event envelopes by their run identifier.', line: 15 },
  { file: 'src/observation/report.mjs', text: '    runs.get(event.run).push(event);', mentions: 1, reason: 'Append each event to its own run\'s report group.', line: 16 },
  { file: 'src/observation/report.mjs', text: '  return { runs: [...byRun(events)].map(([run, recorded]) => ({ run, ...rates(recorded) })), stream: rates(events) };', mentions: 2, reason: 'Compute process-tool rates per recorded run and across the stream.', line: 34 },
  { file: 'src/observation/report.mjs', text: '    .filter((event) => event.layer === \'L0\' && [\'survivor.killed\', \'group.killed\'].includes(event.event) && event.dispatch != null)', mentions: 1, reason: 'Select L0 survivor events that carry an actual dispatch identity.', line: 52 },
  { file: 'src/observation/report.mjs', text: '    .map((event) => event.dispatch));', mentions: 1, reason: 'Collect the dispatch identities of calls with recorded survivor kills.', line: 53 },
  { file: 'src/observation/report.mjs', text: '    return { killed: counted.filter((event) => killed.has(event.dispatch)).length, of: counted.length };', mentions: 1, reason: 'Count dispatches with survivor kills against the dispatches observed.', line: 56 },
  { file: 'src/observation/report.mjs', text: '  const runs = [...byRun(events)].map(([run, recorded]) => ({', mentions: 1, reason: 'Compute dispatch summaries from each recorded run\'s events.', line: 58 },
  { file: 'src/observation/report.mjs', text: '    run, durations: ends(recorded).map(({ dispatch, card, ms }) => ({ dispatch, card, ms })), survivors: survivors(recorded),', mentions: 3, reason: 'Return a run identifier with its durations and survivors.', line: 59 },
  { file: 'src/observation/report.mjs', text: '  return { runs, stream: { ended: ends(events).length, survivors: survivors(events), ...attempts(events) } };', mentions: 1, reason: 'Report the stream\'s count of recorded dispatch endings.', line: 61 },
  { file: 'src/observation/report.mjs', text: '  || (event.event === \'attempt.failed\' && event.class === \'environment\' && event.maker === undefined));', mentions: 1, reason: 'Classify recorded environment failures as host faults.', line: 66 },
  { file: 'src/observation/report.mjs', text: '    if (event.event === \'pull\') {', mentions: 1, reason: 'Recognize a recorded card pull while rebuilding work claims.', line: 78 },
  { file: 'src/observation/report.mjs', text: '      const claim = { pull: event, merging: false, didSomething: false, interrupted: true };', mentions: 1, reason: 'Retain the original pull event with its claim state.', line: 79 },
  { file: 'src/observation/report.mjs', text: '    if (event.event === \'dispatch\') claim.didSomething = true;', mentions: 1, reason: 'Recognize the L3 dispatch action as work for the card\'s claim.', line: 86 },
  { file: 'src/observation/report.mjs', text: '  const claims = new Map([...byRun(events).values()].flatMap(workClaims).map((claim) => [claim.pull, claim]));', mentions: 1, reason: 'Index rebuilt work claims by their original pull event.', line: 94 },
  { file: 'src/observation/report.mjs', text: '    if (earlier && earlier.pull.run !== event.run && earlier.interrupted) redos.push({ card: event.card, run: event.run });', mentions: 5, reason: 'Identify a card redone after an interrupted earlier run.', line: 102 },
  { file: 'src/observation/report.mjs', text: '  const pulls = recorded.filter((event) => event.layer === \'L3\' && event.event === \'pull\' && event.card != null);', mentions: 1, reason: 'Select recorded L3 card-pull events for report counts.', line: 112 },
  { file: 'src/observation/report.mjs', text: '    escalated: new Set(escalations.map((event) => event.card)).size, pulled: new Set(pulls.map((event) => event.card)).size,', mentions: 1, reason: 'Report the distinct escalated and pulled card counts.', line: 114 },
  { file: 'src/observation/report.mjs', text: '      infrastructure: (classes.get(\'environment\') ?? 0) + (classes.get(\'card-local\') ?? 0) };', mentions: 1, reason: 'Count environment and card-local causes as infrastructure escalations.', line: 129 },
  { file: 'src/observation/report.mjs', text: '  return { runs: [...byRun(recorded)].map(([run, entries]) => ({ run, ...counts(entries) })), stream: counts(recorded) };', mentions: 2, reason: 'Return escalation-cause counts per run and for the whole stream.', line: 131 },
  { file: 'src/observation/report.mjs', text: '    if (event.layer === \'L2\' && event.event === \'merge.decided\' && event.judges?.every(({ verdict }) => verdict === \'sound\')) {', mentions: 2, reason: 'Require sound verdicts from each judge recorded in a merge decision.', line: 142 },
  { file: 'src/observation/report.mjs', text: '    if (event.layer === \'L3\' && event.event === \'pull\' && event.card != null && event.kind != null) kinds.set(event.card, event.kind);', mentions: 1, reason: 'Associate a pulled card with its recorded configured kind.', line: 157 },
  { file: 'src/observation/report.mjs', text: '    if (event.layer === \'L1\' && event.event === \'dispatch.start\' && !starts.has(event.dispatch)) starts.set(event.dispatch, { index, ts: Date.parse(event.ts) });', mentions: 2, reason: 'Record each L1 dispatch\'s first observed start time.', line: 177 },
  { file: 'src/observation/report.mjs', text: '    if (event.layer === \'L1\' && event.event === \'dispatch.end\' && !ends.has(event.dispatch)) ends.set(event.dispatch, Date.parse(event.ts));', mentions: 2, reason: 'Record each L1 dispatch\'s first observed ending time.', line: 178 },
  { file: 'src/observation/report.mjs', text: '  return events.filter((event) => event.layer === \'L3\' && event.event === \'dispatch\' && event.role !== undefined && event.step === undefined', mentions: 2, reason: 'Distinguish maker dispatch windows from provisioning-step dispatches.', line: 181 },
  { file: 'src/observation/report.mjs', text: '    && starts.has(event.dispatch)).map(({ card, dispatch, role, attempt }) => {', mentions: 3, reason: 'Join L3 role and attempt facts to their matching L1 dispatch starts.', line: 182 },
  { file: 'src/observation/report.mjs', text: '    return { card, dispatch, role, maker: attempt !== undefined, from: ts, to };', mentions: 1, reason: 'Return the joined role dispatch identity and observed time interval.', line: 186 },
  { file: 'src/observation/report.mjs', text: '    if (event.layer === \'L3\' && event.event === \'pull\' && event.card != null && !pulled.has(event.card)) pulled.set(event.card, Date.parse(event.ts));', mentions: 1, reason: 'Record each card\'s first observed pull time.', line: 224 },
  { file: 'src/observation/report.mjs', text: '        answer.changes.push({ card, editedAt, editor, dispatches: by.map(({ dispatch, role }) => ({ dispatch, role })),', mentions: 2, reason: 'Attach the dispatch identities and roles associated with a card change.', line: 238 },
  { file: 'src/observation/report.mjs', text: '  const runs = [...byRun(events)].map(([run, recorded]) => ({', mentions: 1, reason: 'Compute L2 summaries separately for each recorded run.', line: 262 },
  { file: 'src/observation/report.mjs', text: '    run, hostFaults: { faults: recorded.filter(hostFault).length, claims: workClaims(recorded).length }, escalations: escalationsIn(recorded),', mentions: 1, reason: 'Return a run identifier with its host-fault and escalation summary.', line: 263 },
  { file: 'src/observation/report.mjs', text: '  return [...byRun(events)].map(([run, recorded]) => {', mentions: 1, reason: 'Build L3 interval and utilization summaries for each recorded run.', line: 289 },
  { file: 'src/observation/report.mjs', text: '      if (event.event === \'pull\') pulledAt.set(event.card, Date.parse(event.ts));', mentions: 1, reason: 'Track a pulled card\'s observed queue entry time.', line: 298 },
  { file: 'src/observation/report.mjs', text: '    const queue = l3.filter((event) => event.event === \'pull\').map(({ card, queueDepth }) => ({ card, queueDepth }));', mentions: 1, reason: 'Read the queue depth recorded by each L3 pull event.', line: 306 },
  { file: 'src/observation/report.mjs', text: '      run, from, to, releases, pulled, n, queue,', mentions: 2, reason: 'Return the recorded run identifier with its L3 interval figures.', line: 308 },
  { file: 'src/observation/report.mjs', text: '  return { runs: [...byRun(closes)].map(([run, recorded]) => ({ run, ...counts(recorded) })), stream: counts(closes) };', mentions: 2, reason: 'Count admission holds per run and over the complete stream.', line: 323 },
  { file: 'src/observation/report.mjs', text: '    if (event.layer !== \'L3\' || event.event !== \'dispatch\' || event.card == null || event.step !== undefined', mentions: 2, reason: 'Exclude provisioning-step dispatches from role tier-accuracy measurements.', line: 355 },
  { file: 'src/observation/report.mjs', text: '    runs: [...byRun(events)].map(([run, recorded]) => ({ run, rework: rework(recorded) })),', mentions: 2, reason: 'Return a run identifier beside its rework count.', line: 367 },
  { file: 'src/observation/report.mjs', text: '  if (typeof marker.dispatch !== \'string\' || marker.dispatch === \'\') return false;', mentions: 2, reason: 'Require a nonempty dispatch identity before accepting marker provenance.', line: 374 },
  { file: 'src/observation/report.mjs', text: '  const l3 = dispatches.get(marker.dispatch);', mentions: 1, reason: 'Find the L3 role dispatch claimed by a marker.', line: 375 },
  { file: 'src/observation/report.mjs', text: '  const l1 = starts.get(marker.dispatch);', mentions: 1, reason: 'Find the L1 start claimed by the same marker dispatch.', line: 376 },
  { file: 'src/observation/report.mjs', text: '    && l1?.facts?.pull === marker.pull && l1.facts.head === marker.head', mentions: 2, reason: 'Match the marker\'s pull request and head to its L1 start facts.', line: 378 },
  { file: 'src/observation/report.mjs', text: '  const dispatches = new Map(events.filter((event) => event.layer === \'L3\' && event.event === \'dispatch\').map((event) => [event.dispatch, event]));', mentions: 2, reason: 'Index L3 role-dispatch events by their dispatch identity.', line: 384 },
  { file: 'src/observation/report.mjs', text: '  const starts = new Map(events.filter((event) => event.layer === \'L1\' && event.event === \'dispatch.start\').map((event) => [event.dispatch, event]));', mentions: 1, reason: 'Index L1 start events by their dispatch identity.', line: 385 },
  { file: 'src/observation/report.mjs', text: '    const key = JSON.stringify([event.card, event.role, event.head, event.digest, event.evidence, event.dispatch, event.verdict, event.reason]);', mentions: 2, reason: 'Deduplicate markers using their dispatch identity and other authority fields.', line: 389 },
  { file: 'src/observation/report.mjs', text: '    if (typeof marker.dispatch !== \'string\' || marker.dispatch === \'\') continue;', mentions: 2, reason: 'Ignore a marker that carries no usable dispatch identity.', line: 394 },
  { file: 'src/observation/report.mjs', text: '    uses.set(marker.dispatch, (uses.get(marker.dispatch) ?? 0) + 1);', mentions: 2, reason: 'Count repeated uses of each marker dispatch identity.', line: 395 },
  { file: 'src/observation/report.mjs', text: '    .filter((marker) => (uses.get(marker.dispatch) ?? 0) > 1 || !wroteMarker(marker, dispatches, starts))', mentions: 1, reason: 'Reject repeated or uncorroborated marker dispatch identities.', line: 398 },
  { file: 'src/observation/report.mjs', text: '    .map(({ card, role, head, dispatch, reason }) => ({ card, role, head, dispatch, reason }));', mentions: 2, reason: 'Report refused markers with their role, dispatch and reason.', line: 399 },
  { file: 'src/observation/sink.mjs', text: 'const ENVELOPE = [\'ts\', \'run\', \'layer\', \'event\', \'card\', \'dispatch\'];', mentions: 2, reason: 'Define run as a required field in the local event envelope.', line: 19 },
  { file: 'src/observation/sink.mjs', text: 'export function openSink({ directory, run, now }) {', mentions: 1, reason: 'Receive the run identifier when opening an event sink.', line: 45 },
  { file: 'src/observation/sink.mjs', text: '  required(run, \'run\');', mentions: 2, reason: 'Refuse an event sink without its required run identifier.', line: 46 },
  { file: 'src/observation/sink.mjs', text: '  function emitter({ layer, card, dispatch }) {', mentions: 1, reason: 'Receive a dispatch identity when constructing a scoped event emitter.', line: 84 },
  { file: 'src/observation/sink.mjs', text: '          run,', mentions: 1, reason: 'Write the sink\'s run identifier into each event envelope.', line: 95 },
  { file: 'src/observation/sink.mjs', text: '          dispatch,', mentions: 1, reason: 'Carry that dispatch identity in every event written by the emitter.', line: 99 },
  { file: 'src/observation/sink.mjs', text: '  for (const field of [\'run\', \'event\']) {', mentions: 1, reason: 'Require a nonempty run identity in the recorded-event envelope before deriving signals.', line: 183 },
  { file: 'src/observation/sink.mjs', text: '  if (Object.hasOwn(event, \'dispatch\') && event.dispatch !== null && (typeof event.dispatch !== \'string\' || event.dispatch === \'\')) {', mentions: 4, reason: 'Validate the optional recorded dispatch identity as null or a nonempty string at the read boundary.', line: 194 },
  { file: 'src/observation/sink.mjs', text: '    refuse(\'dispatch\', \'null or a non-empty string\');', mentions: 1, reason: 'Name dispatch in the recorded-event field refusal and state its admitted value contract.', line: 195 },
  { file: 'src/scheduling/admission.mjs', text: '  && typeof content.run === \'string\' && content.run !== \'\';', mentions: 2, reason: 'Validate a hold record\'s nonempty run identifier.', line: 53 },
  { file: 'src/scheduling/admission.mjs', text: 'export function admission({ directory, run, now, sink, ids = randomId, fs = nodeFs }) {', mentions: 1, reason: 'Receive the current run identifier for admission-record operations.', line: 92 },
  { file: 'src/scheduling/admission.mjs', text: '        const { reason, time, run: by } = found.content;', mentions: 1, reason: 'Read the run that wrote an existing admission closer.', line: 159 },
  { file: 'src/scheduling/admission.mjs', text: '        closers.push({ name: entry.name, path, ...named, reason, time, run: by });', mentions: 1, reason: 'Return the recorded closing run beside its reason and timestamp.', line: 160 },
  { file: 'src/scheduling/admission.mjs', text: '    const content = { reason, time: now(), run };', mentions: 1, reason: 'Write the current run into a newly created admission closer.', line: 197 },
  { file: 'src/scheduling/clock.mjs', text: 'export function clockWakes({ triggers, poll: interval } = {}, clock = {}, { fire, polled }, { armings = new Map(), started } = {}) {', mentions: 2, reason: 'Receive the scheduler\'s clock and polling fire callbacks.', line: 22 },
  { file: 'src/scheduling/lane.mjs', text: 'export function lane({ board, facts, l2, record, refused, removeDirectories, clock = {} }) {', mentions: 1, reason: 'Receive directory removal while constructing the serialized card lane.', line: 20 },
  { file: 'src/scheduling/lane.mjs', text: '    const fields = { pull: next.pull, head: next.head };', mentions: 2, reason: 'Scope the merge lane\'s observations to the selected pull request and head.', line: 52 },
  { file: 'src/scheduling/lane.mjs', text: '      throw refused(`card #${card.number}\'s merge of pull request #${next.pull} was not started, because the event sink refused to record its start`, refusal);', mentions: 1, reason: 'Describe the pull request whose merge-start event could not be recorded.', line: 56 },
  { file: 'src/scheduling/lane.mjs', text: '      ({ item, again, ended, failure } = reading);', mentions: 1, reason: 'Read the lane\'s settled ending record from its completed work.', line: 70 },
  { file: 'src/scheduling/lane.mjs', text: '          failure = new Error(`card #${card.number}\'s merge of pull request #${next.pull} was made, and the event sink refused to record it: ${unrecordedNamed(thrown)}`, { cause: thrown });', mentions: 1, reason: 'Describe a merge actually made before its event record was refused.', line: 95 },
  { file: 'src/scheduling/lane.mjs', text: '          ended = { ...named(thrown.made.answer), sha: thrown.made.answer.sha };', mentions: 2, reason: 'Retain the actual merge answer when an unrecorded write changed the forge.', line: 96 },
  { file: 'src/scheduling/lane.mjs', text: '          failure = new Error(`card #${card.number}\'s merge of pull request #${next.pull} failed: ${thrown.message}`, { cause: thrown });', mentions: 1, reason: 'Describe the selected pull request whose merge failed.', line: 98 },
  { file: 'src/scheduling/lane.mjs', text: '      const unrecorded = refused(`card #${card.number}\'s merge of pull request #${next.pull} ended ${ended.outcome}, and the event sink refused to record its end, so nothing more is done for it`, refusal);', mentions: 1, reason: 'Describe the merge ending whose event could not be recorded.', line: 109 },
  { file: 'src/scheduling/lane.mjs', text: '      const unchanged = again.action === \'merge\' && again.pull === next.pull && again.head === next.head;', mentions: 2, reason: 'Continue the merge lane only for the same pull request and head.', line: 135 },
  { file: 'src/scheduling/lane.mjs', text: '      if (again.pull !== undefined) details.push(`pull request #${again.pull}`);', mentions: 2, reason: 'Describe the replacement pull-request identity in a changed lane answer.', line: 137 },
  { file: 'src/scheduling/lane.mjs', text: '      if (again.judges !== undefined) details.push(`judges ${again.judges.map(({ role, facts }) => `${role} at ${facts.head}`).join(\', \')}`);', mentions: 2, reason: 'Describe the judge heads associated with an unmerged lane outcome.', line: 141 },
  { file: 'src/scheduling/lane.mjs', text: '        ? `L2 answered ${details.join(\' at \')}, after the lane pulled pull request #${next.pull} at head ${next.head}`', mentions: 1, reason: 'Explain a changed lane answer relative to the pull request already taken.', line: 143 },
  { file: 'src/scheduling/lane.mjs', text: '      return { item, again, ...(unchanged ? {} : { ended: { outcome: \'not merged\', action: again.action, reason } }), failure: null };', mentions: 1, reason: 'Record an unmerged lane ending when another action replaced its work.', line: 145 },
  { file: 'src/scheduling/lane.mjs', text: '      return { ended: { outcome: \'not merged\', reason: thrown.message }, failure };', mentions: 1, reason: 'Record an unmerged lane ending when its work threw.', line: 148 },
  { file: 'src/scheduling/loop.mjs', text: 'import { roleDispatch } from \'../execution/role.mjs\';', mentions: 1, reason: 'Import the reviewed role-preparation wrapper.', line: 10 },
  { file: 'src/scheduling/loop.mjs', text: 'export async function scratchEnded({ path, card, role, dispatch, latest, l2, removeScratch, sink }) {', mentions: 2, reason: 'Receive the dispatch whose scratch directory L1 is asked to remove.', line: 466 },
  { file: 'src/scheduling/loop.mjs', text: '      sink.emitter({ layer: \'L3\', card, dispatch }).emit(\'labels.unread\', { reason: failure.message });', mentions: 1, reason: 'Record a failed label read under the dispatch that ended.', line: 478 },
  { file: 'src/scheduling/loop.mjs', text: '  return removeScratch({ path, card, role, dispatch, escalated, unrecorded });', mentions: 1, reason: 'Hand the ended dispatch to the reviewed scratch removal.', line: 483, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/scheduling/loop.mjs', text: '    await scratchEnded({ path: made ?? outcome.reason?.scratch, card: card.number, role: answer.role, dispatch: id, latest: latestReads.get(card.number), l2, removeScratch, sink });', mentions: 2, reason: 'Have L1 remove the settled role dispatch\'s scratch directory.', line: 711, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/scheduling/loop.mjs', text: 'import { dispatch as dispatchOnL1 } from \'../execution/run.mjs\';', mentions: 2, reason: 'Import L1\'s reviewed dispatch wrapper under its local layer name.', line: 15 },
  { file: 'src/scheduling/loop.mjs', text: 'import { stepDispatch } from \'../execution/step.mjs\';', mentions: 1, reason: 'Import the configured-step to shell-input adapter into L3.', line: 16 },
  { file: 'src/scheduling/loop.mjs', text: 'function noticeFailed({ step, cause, made, unrecorded }) {', mentions: 1, reason: 'Receive a failed notice operation for structured failure reporting.', line: 49 },
  { file: 'src/scheduling/loop.mjs', text: '  return { step: causeOf(step), cause: causeOf(cause), ...(made === undefined ? {} : { made, unrecorded }) };', mentions: 2, reason: 'Convert a failed notice operation and cause into recordable diagnostics.', line: 50 },
  { file: 'src/scheduling/loop.mjs', text: 'const noticeFailure = ({ id, step, cause, made, unrecorded }) => Object.assign(new Error(made === undefined', mentions: 1, reason: 'Construct an error for a failed notice operation.', line: 59 },
  { file: 'src/scheduling/loop.mjs', text: '  ? `the notice for hold ${id} failed to ${step}: ${cause}`', mentions: 1, reason: 'Explain a notice failure before any issue was made.', line: 60 },
  { file: 'src/scheduling/loop.mjs', text: '  : `the notice for hold ${id} made its step to ${step}${unrecorded === undefined ? \'\' : `, but the sink refused its record, so these events went unrecorded: ${eventsOf(unrecorded)}`}: ${cause}`), { notice: { id, step, cause, ...(made === undefined ? {} : { made, ...(unrecorded === undefined ? {} : { unrecorded }) }) } });', mentions: 2, reason: 'Explain partial notice completion with its recorded operation and cause.', line: 61 },
  { file: 'src/scheduling/loop.mjs', text: '    const judges = next.judges.filter((judge) => !memory.actions.has(`${card.number}:${judgeIdentity(judge)}`) && !memory.deferred.has(`${card.number}:${judgeIdentity(judge)}`));', mentions: 1, reason: 'Remove remembered or deferred judge work from the selected panel.', line: 72 },
  { file: 'src/scheduling/loop.mjs', text: '    next = judges.length === 0 ? { action: \'ignore\' } : { ...next, judges };', mentions: 1, reason: 'Ignore a card whose remaining judge panel is empty.', line: 73 },
  { file: 'src/scheduling/loop.mjs', text: '          record(\'trigger\', { trigger: \'pull\' });', mentions: 3, reason: 'Record a pull wake as the scheduling loop\'s trigger.', line: 296 },
  { file: 'src/scheduling/loop.mjs', text: '        record(\'pull\', { kind, queueDepth, inFlight, ...(trial && { trial }) }, card.number);', mentions: 1, reason: 'Record a card pull with its kind and queue state.', line: 447 },
  { file: 'src/scheduling/loop.mjs', text: '      return [\'dispatch\', \'judge\', \'continue\'].includes(next.action) ? l2.claimed(card, next) : undefined;', mentions: 1, reason: 'Notify L2 only for actions that can start maker or judge work.', line: 336 },
  { file: 'src/scheduling/loop.mjs', text: '      if ((!merge && slots.size >= concurrency) || (trying && ![\'dispatch\', \'continue\', \'judge\'].includes(next.action))) continue;', mentions: 1, reason: 'Let a trial card take only an action that starts maker or judge work.', line: 345 },
  { file: 'src/scheduling/loop.mjs', text: '  if (event.event === \'trigger\' && !named(event.trigger)) return \'it is a trigger naming no trigger\';', mentions: 2, reason: 'Validate the name of a recorded trigger event.', line: 408 },
  { file: 'src/scheduling/loop.mjs', text: '  const kind = event.event === \'trigger\' ? (event.trigger === \'clock\' ? \'clock\' : undefined)', mentions: 2, reason: 'Distinguish recorded clock triggers from ordinary pull triggers.', line: 409 },
  { file: 'src/scheduling/loop.mjs', text: '    if (event.event === \'trigger\' && event.trigger === \'clock\') of(event.name).starts.set(event.occurrence,', mentions: 2, reason: 'Retain each recorded clock trigger\'s occurrence start.', line: 438 },
  {"file":"src/scheduling/loop.mjs","text":"export function loop({ config, board, decide, facts, l2, sink, kill, workspace, workspaceTip, workspaceLeft, judgeDirectory, escalationDirectory, removeDirectories, removeScratch = async () => {}, emptyDirectory = async () => {}, closedCards = { list: () => [] }, state, readRecord = () => [], environment, run, host, readTimeout, clock, drained, claims: runs, memory: invocationMemory, counting }) {","mentions":8,"reason":"Receive L3's engine environment and recorded run identifier.","line":794},
  { file: 'src/scheduling/loop.mjs', text: '  const { merge } = lane({ board, facts, l2: laneL2, record, refused, removeDirectories, clock });', mentions: 1, reason: 'Pass the directory-removal callback into the card\'s serialized lane.', line: 576 },
  { file: 'src/scheduling/loop.mjs', text: '  if (environment === null || typeof environment !== \'object\') throw new Error(`L3 was handed no environment for the dispatches it makes, so it cannot dispatch: the environment is ${environment === null ? \'null\' : typeof environment}`);', mentions: 4, reason: 'Refuse L3 construction without an object environment for real dispatch.', line: 583 },
  { file: 'src/scheduling/loop.mjs', text: '  if (typeof run !== \'string\' || run === \'\') throw new Error(`L3 was handed no run id, so it cannot record a hold\'s closer: the run id is ${JSON.stringify(run) ?? \'undefined\'}`);', mentions: 3, reason: 'Refuse L3 construction without a nonempty recorded run identifier.', line: 584 },
  { file: 'src/scheduling/loop.mjs', text: '  admissionRecord = admission({ directory: state, run, now, sink });', mentions: 1, reason: 'Bind admission operations to L3\'s current run and sink.', line: 585 },
  { file: 'src/scheduling/loop.mjs', text: '  const dispatchStep = async (card, step, path, fields) => {', mentions: 2, reason: 'Receive the configured step and workspace in L3\'s step helper.', line: 630 },
  { file: 'src/scheduling/loop.mjs', text: '      sink.emitter({ layer: \'L3\', card: card.number, dispatch: id }).emit(\'dispatch\', { step: step.name, ...fields });', mentions: 4, reason: 'Record a configured step\'s named start before calling L1.', line: 634 },
  { file: 'src/scheduling/loop.mjs', text: '      throw refusedStart(`card #${card.number}\'s step \\`${step.name}\\` was not started, because the event sink refused to record its start`, refusal);', mentions: 1, reason: 'Refuse a configured step start when its event could not be recorded.', line: 636 },
  { file: 'src/scheduling/loop.mjs', text: '    const [outcome] = await Promise.allSettled([dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...stepDispatch(step, path, environment) })]);', mentions: 4, reason: 'Adapt the configured step and engine environment before the real L1 handoff.', line: 638, programs: ['claude', 'codex', '/bin/sh'] },
  { file: 'src/scheduling/loop.mjs', text: '    return { ...outcome, dispatch: id };', mentions: 1, reason: 'Return the configured-step dispatch identity with its settled outcome.', line: 641 },
  { file: 'src/scheduling/loop.mjs', text: '  const dispatchRole = async (card, answer, { cwd, directory, reach, scratch, repository, maker, judge }, fields, stamp = (given) => given, id = `d-${randomUUID()}`) => {', mentions: 1, reason: 'Declare the role preparation and L1 dispatch wrapper.', line: 659 },
  { file: 'src/scheduling/loop.mjs', text: '      sink.emitter({ layer: \'L3\', card: card.number, dispatch: id }).emit(\'dispatch\', { role: answer.role, tier: answer.tier, ...fields });', mentions: 2, reason: 'Record the role dispatch\'s L3 start with its prepared fields.', line: 662 },
  { file: 'src/scheduling/loop.mjs', text: '    const run = async () => {', mentions: 1, reason: 'Define the bounded role-start closure used by L3 dispatch.', line: 666 },
  { file: 'src/scheduling/loop.mjs', text: '      const handed = await roleDispatch({ host, state, answer: stamp(answer, id), cwd, directory, scratch, repository, reach, maker, judge, env: environment, sink, id, card: card.number });', mentions: 4, reason: 'Prepare the selected role with L3\'s inherited engine environment.', line: 667, programs: ['git', 'codex'] },
  { file: 'src/scheduling/loop.mjs', text: '      return dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...handed });', mentions: 1, reason: 'Forward the prepared role invocation to L1\'s reviewed dispatch wrapper.', line: 668, programs: ['claude', 'codex', '/bin/sh'] },
  { file: 'src/scheduling/loop.mjs', text: '    const [outcome] = await Promise.allSettled([run()]);', mentions: 1, reason: 'Settle the role-start closure without losing its rejection outcome.', line: 670, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    const ended = { ...outcome, dispatch: id };', mentions: 1, reason: 'Return the role dispatch identity with its settled outcome.', line: 685 },
  { file: 'src/scheduling/loop.mjs', text: '    noticing = noticing.then(() => noticed(id, hold, issueState, notice)).catch((thrown) => ({ failed: { step: \'notice\', cause: causeOf(thrown) } }));', mentions: 2, reason: 'Preserve a failed asynchronous hold-notice operation as diagnostic data.', line: 1122, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      return { failed: { step: \'notice\', cause: causeOf(thrown) }, unrecorded };', mentions: 1, reason: 'Return an unrecorded hold-notice failure with its operation name.', line: 776 },
  { file: 'src/scheduling/loop.mjs', text: '    return { answer: answerFrom(decide, card, [], { attempt: number, firstFailure, workspace: outcome, continuing }) };', mentions: 2, reason: 'Pass the attempt ordinal into the post-workspace policy decision.', line: 856 },
  { file: 'src/scheduling/loop.mjs', text: '  const attempt = async (card, next, kept, remember, placed, scope) => {', mentions: 1, reason: 'Declare the reviewed configured-step and maker-attempt wrapper.', line: 890 },
  { file: 'src/scheduling/loop.mjs', text: '      if (answer.action === \'again\' && answer.attempt === number + 1) {', mentions: 1, reason: 'Accept a retry decision only for the next attempt ordinal.', line: 910 },
  {"file":"src/scheduling/loop.mjs","text":"      const { path, branch, scratch, repository, kept: sets, start, answer: unmade } = await made(card, number, continuing, failures[0]);","mentions":2,"reason":"Take the policy answer returned by maker-workspace preparation.","line":1417},
  { file: 'src/scheduling/loop.mjs', text: '        if (number > 1 || continuing !== undefined) answer = askAttempt([], { attempt: number });', mentions: 1, reason: 'Request a policy decision for a continuing or retried attempt.', line: 930 },
  { file: 'src/scheduling/loop.mjs', text: '        while (answer.action === \'dispatch\' && answer.step !== undefined) {', mentions: 2, reason: 'Continue a provisioning attempt only while L2 supplies a configured step.', line: 932 },
  { file: 'src/scheduling/loop.mjs', text: '          outcomes.push(await dispatchStep(card, answer.step, path, { attempt: number }));', mentions: 3, reason: 'Dispatch the exact configured step L2 placed on the attempt answer.', line: 933, programs: ['/bin/sh'] },
  { file: 'src/scheduling/loop.mjs', text: '          answer = askAttempt([...outcomes], { attempt: number });', mentions: 1, reason: 'Request a policy decision using this attempt\'s configured-step outcomes.', line: 934 },
  { file: 'src/scheduling/loop.mjs', text: '          answer = askAttempt([], { attempt: number, workspace: { status: \'rejected\', reason: Object.assign(failure, { path }) } });', mentions: 1, reason: 'Request the attempt decision for a line L2 found moved or gone composing the maker.', line: 966 },
  { file: 'src/scheduling/loop.mjs', text: '      if (answer.action !== \'dispatch\') {', mentions: 1, reason: 'Stop the attempt when policy did not select a maker dispatch.', line: 939 },
  { file: 'src/scheduling/loop.mjs', text: '      const outcome = await dispatchRole(card, answer.maker, { cwd: path, directory: path, reach: [], scratch, repository, maker: true }, { attempt: number }, (given, id) => {', mentions: 2, reason: 'Prepare the maker role with this attempt\'s ordinal and continuing workspace.', line: 943, programs: ['git', 'claude', 'codex', '/bin/sh'] },
  {"file":"src/scheduling/loop.mjs","text":"      const settling = (options) => Promise.allSettled([l2.settled(card, outcome, { dispatch, placed, ...options })]);","mentions":1,"reason":"Settle the card's policy outcome under its dispatch identity.","line":954},
  { file: 'src/scheduling/loop.mjs', text: '          expectedHead = await workspaceTip({ card: card.number, dispatch, path, branch, repository });', mentions: 1, reason: 'Read the maker workspace tip under the same dispatch identity.', line: 962 },
  {"file":"src/scheduling/loop.mjs","text":"        const left = exitedZero && !resuming ? await workspaceLeft?.({ card: card.number, dispatch, path, branch, start }) : undefined;","mentions":2,"reason":"Have L1 count what a maker that started afresh left.","line":1496,"programs":["git"]},
  {"file":"src/scheduling/loop.mjs","text":"          ...(exitedZero ? { tip: expectedHead, tipUnread: tipFailure, workspace: path, left } : {}) });","mentions":1,"reason":"Carry the verified maker tip only after a successful process exit.","line":986},
  {"file":"src/scheduling/loop.mjs","text":"        roleOutcome = await dispatchRole(card, routed.role, {","mentions":1,"reason":"Run the selected escalation role through the reviewed role wrapper.","line":1203,"programs":["git","claude","codex","/bin/sh"]},
  {"file":"src/scheduling/loop.mjs","text":"  const toRole = async (card, escalation, placed) => {","mentions":1,"reason":"Declare the one function that runs an escalation role for both of L3's paths to it.","line":1192,"programs":["git","claude","codex","/bin/sh"]},
  {"file":"src/scheduling/loop.mjs","text":"          const taken = await toRole(card, escalation, placed);","mentions":1,"reason":"Run the role a maker's settle routed an escalation to.","line":1386,"programs":["git","claude","codex","/bin/sh"]},
  {"file":"src/scheduling/loop.mjs","text":"        const taken = (escalation.destination ?? 'owner') === 'owner' ? { escalate: escalation } : await toRole(card, escalation, placed);","mentions":1,"reason":"Run the role two judge failures routed an escalation to.","line":1572,"programs":["git","claude","codex","/bin/sh"]},
  {"file":"src/scheduling/loop.mjs","text":"      const ended = await l2.roleSettled(card, escalation, roleOutcome, { dispatch: roleId, firstFailure });","mentions":1,"reason":"Settle an escalation role under that role's dispatch identity.","line":1207},
  { file: 'src/scheduling/loop.mjs', text: '        answer = askAttempt([], { attempt: number, maker: outcome });', mentions: 1, reason: 'Request the next retry decision after a maker outcome.', line: 1035 },
  { file: 'src/scheduling/loop.mjs', text: '      const reached = { card: card.number, workspace: path, outcome, settled, ...(continuing === undefined ? {} : { action: \'continue\', pull: continuing.pull, head: continuing.head }) };', mentions: 2, reason: 'Carry the existing pull request and head into a continuing maker outcome.', line: 1039 },
  { file: 'src/scheduling/loop.mjs', text: '      return { ...reached, judges: await judges(card, judging, ask, (ended) => kept({ ...reached, judges: ended }), remember, placed, scope) };', mentions: 3, reason: 'Return settled judge results while retaining each intermediate panel outcome.', line: 1055, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  const named = (answer, role) => (answer.action === \'judge\' ? answer.judges.find((judge) => judge.role === role) : undefined);', mentions: 1, reason: 'Find the selected role within a judge policy answer.', line: 1063 },
  { file: 'src/scheduling/loop.mjs', text: '  const judgeWork = async (card, judge, ask, scope) => {', mentions: 1, reason: 'Declare the reviewed judge-role work wrapper.', line: 1088 },
  { file: 'src/scheduling/loop.mjs', text: '      const step = current.steps[outcomes.length];', mentions: 1, reason: 'Select the next step from the current judge\'s configured step sequence.', line: 1105 },
  { file: 'src/scheduling/loop.mjs', text: '      outcomes.push(await dispatchStep(card, step, head, { role }));', mentions: 2, reason: 'Dispatch the selected judge provisioning step in its checked head directory.', line: 1106, programs: ['/bin/sh'] },
  { file: 'src/scheduling/loop.mjs', text: '      const answer = ask({ judged: { [role]: [...outcomes] } });', mentions: 1, reason: 'Pass the current judge outcomes into the next policy decision.', line: 1107 },
  { file: 'src/scheduling/loop.mjs', text: '      if (current === undefined) return { role, withheld: { step: step.name, outcome: outcomes.at(-1) }, decision: answer };', mentions: 2, reason: 'Record which configured judge step was withheld after a changed decision.', line: 1109 },
  { file: 'src/scheduling/loop.mjs', text: '    const outcome = await dispatchRole(card, current, { cwd: main, directory: path, reach: [head], scratch, repository, judge: true }, {}, (given) => given, id);', mentions: 1, reason: 'Run a selected judge through the reviewed role wrapper.', line: 1118, programs: ['git', 'claude', 'codex', '/bin/sh'] },
  { file: 'src/scheduling/loop.mjs', text: '  const failedNotice = (id, issue, step, cause) => {', mentions: 1, reason: 'Receive the notice step that failed, to record it and answer it as the failed notice.', line: 1050 },
  { file: 'src/scheduling/loop.mjs', text: '      record(\'notice.failed\', { hold: id, ...(issue === undefined ? {} : { issue }), step, cause });', mentions: 2, reason: 'Record that failed notice step, naming the issue where there is one.', line: 1084 },
  { file: 'src/scheduling/loop.mjs', text: '      return { id, step, cause };', mentions: 1, reason: 'Answer the failed notice step with its cause.', line: 1053 },
  { file: 'src/scheduling/loop.mjs', text: '      return { id, step, cause: `${cause}; and the sink refused its notice.failed event: ${causeOf(refusal)}` };', mentions: 1, reason: 'Answer the failed notice step, its cause saying the sink refused its record.', line: 1055 },
  { file: 'src/scheduling/loop.mjs', text: '    for (const { issue, why, step } of closeFailures({ left, unread })) notices.push(failedNotice(opened[0].id, issue, step, why));', mentions: 2, reason: 'Record and report each failed step of a reset\'s close, the listing that failed among them.', line: 1076 },
  { file: 'src/scheduling/loop.mjs', text: '  const judged = async (card, judge, ask, scope) => {', mentions: 1, reason: 'Declare the wrapper that owns one judge\'s work and cleanup.', line: 1140 },
  { file: 'src/scheduling/loop.mjs', text: '      return await judgeWork(card, judge, ask, scope);', mentions: 1, reason: 'Run one judge\'s work through the reviewed role-work wrapper.', line: 1142, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  const judges = async (card, answer, ask, keep, remember, placed, scope) => {', mentions: 1, reason: 'Declare the wrapper that settles the selected judge panel.', line: 1172 },
  { file: 'src/scheduling/loop.mjs', text: '    const settled = await Promise.allSettled(answer.judges.map((judge) => judged(card, judge, ask, scope)));', mentions: 2, reason: 'Settle the selected judges through their reviewed work wrapper.', line: 1173, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      [settled[at]] = await Promise.allSettled([judged(card, judge, repeat, scope)]);', mentions: 1, reason: 'Repeat the selected judge through that same reviewed wrapper.', line: 1185, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      : { role: answer.judges[at].role, failure: noOutcome(`card #${card.number}\'s judge \\`${answer.judges[at].role}\\` handed back no outcome`, each.reason) }));', mentions: 2, reason: 'Describe a judge role that returned no usable outcome.', line: 1193 },
  { file: 'src/scheduling/loop.mjs', text: '  const work = async (claim, freed, setAsides) => {', mentions: 1, reason: 'Declare the wrapper that owns an admitted card\'s active work.', line: 1238 },
  { file: 'src/scheduling/loop.mjs', text: '      if (next.action === \'remove\') {', mentions: 1, reason: 'Handle an admitted directory-removal action before new work.', line: 1263 },
  { file: 'src/scheduling/loop.mjs', text: '        if ([\'dispatch\', \'judge\', \'continue\'].includes(next.action)) {', mentions: 1, reason: 'Admit only maker, judge or continuation actions to claiming.', line: 1271 },
  { file: 'src/scheduling/loop.mjs', text: '        reached = { card: card.number, action: \'return\', pull: next.pull };', mentions: 2, reason: 'Carry the selected pull request into a returned-card outcome.', line: 1284 },
  {"file":"src/scheduling/loop.mjs","text":"          ? { card: card.number, judges: await judges(card, next, (options) => answerFrom(atPull, card, [], options), (ended) => kept({ card: card.number, judges: ended }), remember, placed, scope) }","mentions":3,"reason":"Run the selected judges through the reviewed panel wrapper.","line":1294,"programs":["gh","git","claude","codex","/bin/sh","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof","launchctl"]},
  {"file":"src/scheduling/loop.mjs","text":"          : await attempt(card, next, kept, remember, placed, scope);","mentions":1,"reason":"Run the admitted maker or configured-step attempt through its wrapper.","line":1295,"programs":["gh","git","claude","codex","/bin/sh","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof","launchctl"]},
  { file: 'src/scheduling/loop.mjs', text: '  const trigger = async (freed = () => {}, limit = undefined, setAsides, settlePending = () => {}, { taken = () => {}, poll = false, carry = false, memory, drained, due } = {}) => {', mentions: 1, reason: 'Declare one scheduling trigger\'s admitted card-work wrapper.', line: 1689 },
  { file: 'src/scheduling/loop.mjs', text: '        record(\'trigger\', { trigger: \'drain\' });', mentions: 2, reason: 'Record a scheduling drain trigger after its pulls settle.', line: 1399 },
  {"file":"src/scheduling/loop.mjs","text":"    const worked = await Promise.allSettled(claimed.map((claim) => boundary.carryClaim(claim, freed, setAsides)));","mentions":1,"reason":"Settle each admitted card through its reviewed work or merge path.","line":1547,"programs":["gh","git","claude","codex","/bin/sh","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof","launchctl"]},
  {"file":"src/scheduling/loop.mjs","text":"    ? { open: undefined, carryClaim: (claim, freed, setAsides) => (claim.next.action === 'merge' ? merged(claim, setAsides) : work(claim, freed, setAsides)) }","mentions":2,"reason":"Carry each admitted card through its reviewed work or merge path where no claims dependency is handed.","line":627,"programs":["gh","git","claude","codex","/bin/sh","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof","launchctl"]},
  { file: 'src/scheduling/loop.mjs', text: '    : { open: (card) => runs.describe(card), end: (card, found) => runs.end(card, found), carryClaim: (claim, freed, setAsides) => carried(claim, freed, setAsides) };', mentions: 2, reason: 'Carry each admitted card through the claims dependency where one is handed.', line: 821, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  {"file":"src/scheduling/loop.mjs","text":"        await runs.start(card.number, merge ? { pull: claim.next.pull, head: claim.next.head } : {});","mentions":3,"reason":"Hand a merge claim's pull request and head to the claims dependency's start.","line":1859, programs: ['git'] },
  {"file":"src/scheduling/loop.mjs","text":"  const action = result.action === 'remove' ? result.following : result.action;","mentions":2,"reason":"Weigh a removal's result by the action that follows it.","line":548},
  {"file":"src/scheduling/loop.mjs","text":"  if (!['dispatch', 'continue'].includes(action) || result.outcome === undefined) return false;","mentions":1,"reason":"Read a dispatching claim's settled outcome to decide whether it is set aside.","line":406},
  {"file":"src/scheduling/loop.mjs","text":"  const began = claimed?.action === 'remove' ? claimed.following?.action : claimed?.action;","mentions":2,"reason":"Weigh the claim L2 selected at the pull by the action a removal's answer follows with.","line":554},
  { file: 'src/scheduling/loop.mjs', text: '    pull: async (limit, { seen = () => {} } = {}) => {', mentions: 1, reason: 'Expose the loop\'s admitted pull operation.', line: 1478 },
  { file: 'src/scheduling/loop.mjs', text: '      return trigger(() => {}, limit, undefined, undefined, { taken: (count, held) => seen(held) });', mentions: 1, reason: 'Run one admitted trigger through its reviewed work wrapper.', line: 1481, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    run: async ({ handOver = () => {}, stop } = {}) => {', mentions: 1, reason: 'Expose L3\'s continuous run operation to the CLI.', line: 1529 },
  { file: 'src/scheduling/loop.mjs', text: '        try { record(\'trigger\', { trigger: \'clock\', name, occurrence: at, ...(after === undefined ? {} : { after }) }); }', mentions: 2, reason: 'Record the selected clock job\'s trigger occurrence.', line: 1606 },
  {"file":"src/scheduling/loop.mjs","text":"      const fire = (polling) => trigger(() => (kept && ending() ? undefined : fire()), undefined, setAsides, settlePending, { ...polling, carry: true, memory, ...(kept && drained !== undefined && { drained: drain }) }).then((each) => {","mentions":3,"reason":"Run polling work through the reviewed scheduling trigger wrapper.","line":1642,"programs":["gh","git","claude","codex","/bin/sh","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof","launchctl"]},
  { file: 'src/scheduling/loop.mjs', text: '      const untilDrained = async () => {', mentions: 1, reason: 'Declare the pulls of a run with no clock trigger.', line: 2003, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '        if (config.clock?.poll === undefined) return fire();', mentions: 1, reason: 'Fire a run\'s first pull where no poll is declared.', line: 2004, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '        const polled = () => new Promise((resolve) => {', mentions: 1, reason: 'Declare the poll of a partly occupied run.', line: 2008, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '          const pull = fire({ poll: true, due, taken: () => resolve(true) });', mentions: 1, reason: 'Fire a poll\'s pull while a claim is held and a slot is free.', line: 2010, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '        const wakes = clockWakes(config.clock, clock, { polled });', mentions: 1, reason: 'Arm the poll that fires such a pull.', line: 2014, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '          await fire();', mentions: 1, reason: 'Fire the admitted scheduling work before settling its wake.', line: 2017, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '        await untilDrained();', mentions: 1, reason: 'Run the pulls of a run with no clock trigger until they settle.', line: 2025, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      const pulled = (polling) => {', mentions: 1, reason: 'Declare the polling pull callback that fires admitted scheduling work.', line: 1699 },
  { file: 'src/scheduling/loop.mjs', text: '        return fire(polling).then(settled);', mentions: 1, reason: 'Fire admitted polling work before settling its wake.', line: 1701, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      const polled = () => new Promise((resolve) => {', mentions: 1, reason: 'Declare the polling wake wrapper that owns admitted pull work.', line: 1704 },
  { file: 'src/scheduling/loop.mjs', text: '        pulled({ poll: true, taken: (count, held) => {', mentions: 1, reason: 'Run the initial polling pull while recording how much work it takes.', line: 2041, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  {"file":"src/scheduling/loop.mjs","text":"      const wakes = clockWakes(config.clock, clock, { fire: fireOccurrence, polled }, atStart);","mentions":2,"reason":"Pass clock and polling callbacks into the clock-wake scheduler.","line":1715},
  { file: 'src/scheduling/loop.mjs', text: '        stop?.addEventListener(\'abort\', stopped, { once: true });', mentions: 1, reason: 'Remove the abort listener after its first notification.', line: 1722 },
  { file: 'src/scheduling/loop.mjs', text: '        if (!ending()) pulled({ taken: (count, held) => { opening = held && { board: held }; } }).then((going) => { if (going) wakes.poll(); });', mentions: 1, reason: 'Run an initial admitted pull and arm polling only while work remains.', line: 2061, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/pull-order.mjs', text: '    if (next.action === \'dispatch\') pulls.push({ card, kind: next.kind, redo });', mentions: 1, reason: 'Order actions that select a maker dispatch for claiming.', line: 37 },
  { file: 'src/scheduling/pull-order.mjs', text: '    if (next.action === \'judge\') pulls.push({ card, kind: next.kind, redo, judges: next.judges.map((judge) => judge.role) });', mentions: 2, reason: 'Order selected judge panels for claiming.', line: 38 },
  { file: 'src/scheduling/pull-order.mjs', text: '    if ([\'move\', \'continue\', \'return\', \'escalate\', \'merge\', \'remove\'].includes(next.action)) pulls.push({ card, redo, ...next });', mentions: 1, reason: 'Order admitted move, continuation, return, escalation, merge and removal actions.', line: 39 },
  { file: 'src/substrate/data-ref.mjs', text: 'import { gitEnvironment } from \'./git-environment.mjs\';', mentions: 1, reason: 'Import the safe environment copier for the git stream push.', line: 4 },
  { file: 'src/substrate/data-ref.mjs', text: 'import { EVENT_REFUSED, runCommand } from \'./process.mjs\';', mentions: 1, reason: 'Import the L0 starter used by the git stream push.', line: 5 },
  { file: 'src/substrate/data-ref.mjs', text: 'export async function pushStream({ repository, stream, emitter, limit = PUSH_TIMEOUT, spawn: run = runCommand, now = Date.now, environment = process.env }) {', mentions: 5, reason: 'Receive the stream push\'s starter and inherited engine environment.', line: 38 },
  { file: 'src/substrate/data-ref.mjs', text: '  const env = { ...gitEnvironment(environment), GIT_TERMINAL_PROMPT: \'0\' };', mentions: 3, reason: 'Disable git terminal prompting in a copy of the inherited environment.', line: 40 },
  { file: 'src/substrate/data-ref.mjs', text: '    const result = await run({ command: \'git\', args, cwd: repository, env, input, timeout, emitter });', mentions: 3, reason: 'Run the git stream operation through the selected L0 starter.', line: 54, programs: ['git'] },
  { file: 'src/substrate/forge/read.mjs', text: 'async function environment(board, via, name, addressed) {', mentions: 1, reason: 'Define a forge-environment reader for repository policy data.', line: 336 },
  { file: 'src/substrate/forge/read.mjs', text: '    const matching = runs.filter((run) => run.name === context && (pin === null || run.app?.id === pin));', mentions: 3, reason: 'Select only check runs matching the required context and App identity.', line: 380 },
  { file: 'src/substrate/forge/read.mjs', text: '    const run = matching.sort((a, b) => b.id - a.id)[0];', mentions: 1, reason: 'Choose the newest matching forge check run.', line: 381 },
  { file: 'src/substrate/forge/read.mjs', text: '    const runState = !run ? null : run.status !== \'completed\' ? \'pending\'', mentions: 2, reason: 'Translate the selected check run\'s status into a gate state.', line: 383 },
  { file: 'src/substrate/forge/read.mjs', text: '      : [\'success\', \'neutral\', \'skipped\'].includes(run.conclusion) ? \'passed\' : \'failed\';', mentions: 1, reason: 'Accept only a completed successful, neutral or skipped forge check run.', line: 384 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (branch) => `the pull requests from branch ${branch}`,', mentions: 1, reason: 'Describe a pull-request read by its selected branch.', line: 582 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (names) => `the branches ${names.join(\', \')}`,', mentions: 1, reason: 'Describe the branches whose forge state is being read.', line: 600 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `card #${number}\'s blockers`,', mentions: 1, reason: 'Describe the selected card\'s blockers read.', line: 687 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `pull request #${number}\'s diff`,', mentions: 1, reason: 'Describe the selected pull request\'s diff read.', line: 612 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `pull request #${number}\'s merge base`,', mentions: 1, reason: 'Describe the selected pull request\'s merge-base read.', line: 621 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `pull request #${number}\'s mergeability`,', mentions: 1, reason: 'Describe the selected pull request\'s mergeability read.', line: 633 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `pull request #${number}\'s comments`,', mentions: 1, reason: 'Describe the selected pull request\'s comment read.', line: 644 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `issue #${number}\'s comments`,', mentions: 1, reason: 'Describe the selected issue\'s comment read.', line: 653 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: () => \'the default branch\',', mentions: 1, reason: 'Describe the repository default-branch read.', line: 665 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `issue #${number}`,', mentions: 1, reason: 'Describe the selected issue read.', line: 681 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `issue #${number}\'s body history`,', mentions: 1, reason: 'Describe the selected issue\'s body-history read.', line: 716 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `issue #${number}\'s timeline`,', mentions: 1, reason: 'Describe the selected issue\'s timeline read.', line: 745 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (label) => `the open issues labelled ${label}`,', mentions: 1, reason: 'Describe the labelled open-issue read.', line: 765 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: () => \'the newest issue or pull request\',', mentions: 1, reason: 'Describe the newest issue or pull-request read.', line: 776 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: () => \'the visibility\',', mentions: 1, reason: 'Describe the repository-visibility read.', line: 787 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: () => \'the Actions event policies\',', mentions: 1, reason: 'Describe the Actions event-policy read.', line: 804 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (login) => `${login}\'s permission`,', mentions: 1, reason: 'Describe the selected account\'s repository-permission read.', line: 819 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `pull request #${number}`,', mentions: 1, reason: 'Describe the selected pull-request read.', line: 830 },
  { file: 'src/substrate/forge/read.mjs', text: '  const reads = Object.fromEntries(Object.entries(REPOSITORY_READS).map(([operation, { reading: what, read }]) => [', mentions: 2, reason: 'Take each repository read\'s human-readable operation description.', line: 1314 },
  { file: 'src/substrate/forge/read.mjs', text: '    return labelled(\'readEnvironment\', board, addressed, () => environment(board, via, name, addressed));', mentions: 1, reason: 'Expose the forge-environment read through the repository read runner.', line: 935 },
  { file: 'src/substrate/forge/repository-write.mjs', text: '          throw Object.assign(new Error(`openIssue created issue #${opened.number} without label ${missing.join(\', \')}`), { made: { answer: opened.number } });', mentions: 1, reason: 'Retain the actual created issue number when its required label is missing.', line: 135 },
  { file: 'src/substrate/forge/runners.mjs', text: 'import { gitEnvironment } from \'../git-environment.mjs\';', mentions: 1, reason: 'Import the safe environment copier for forge tool execution.', line: 4 },
  { file: 'src/substrate/forge/runners.mjs', text: 'import { EVENT_REFUSED, NOT_STARTED, runCommand } from \'../process.mjs\';', mentions: 1, reason: 'Import the sole L0 starter for authenticated gh operations.', line: 5 },
  { file: 'src/substrate/forge/runners.mjs', text: 'export async function throughL0(command, args, { emitter, timeout, side, input }) {', mentions: 2, reason: 'Receive the reviewed forge command and arguments for a bounded L0 call.', line: 35 },
  { file: 'src/substrate/forge/runners.mjs', text: '    result = await runCommand({ command, args, cwd: process.cwd(), env: gitEnvironment(), input, timeout, emitter });', mentions: 4, reason: 'Execute gh with a copied engine environment through the sole L0 starter.', line: 39, programs: ['gh', 'curl'] },
  { file: 'src/substrate/forge/runners.mjs', text: 'export async function readRunner(args, { send = throughL0, emitter, timeout = FORGE_TIMEOUT } = {}) {', mentions: 1, reason: 'Default the read-only forge runner to the reviewed gh process wrapper.', line: 163 },
  { file: 'src/substrate/forge/runners.mjs', text: 'export async function schemaWriteRunner(args, { send = throughL0, emitter, timeout = FORGE_TIMEOUT } = {}) {', mentions: 1, reason: 'Default the schema-write forge runner to the reviewed gh process wrapper.', line: 398 },
  { file: 'src/substrate/forge/runners.mjs', text: 'export async function itemWriteRunner(args, { send = throughL0, emitter, timeout = FORGE_TIMEOUT } = {}) {', mentions: 1, reason: 'Default the item-write forge runner to the reviewed gh process wrapper.', line: 471 },
  { file: 'src/substrate/forge/runners.mjs', text: 'export async function repositoryWriteRunner(args, { send = throughL0, emitter, timeout = FORGE_TIMEOUT } = {}) {', mentions: 1, reason: 'Default the repository-write runner to the reviewed gh process wrapper.', line: 487 },
  { file: 'src/substrate/forge/runners.mjs', text: 'export async function settingsWriteRunner(args, { repo, input, send = throughL0, emitter, timeout = FORGE_TIMEOUT } = {}) {', mentions: 1, reason: 'Default the settings-write runner to the reviewed gh process wrapper.', line: 575 },
  { file: 'src/substrate/forge/runners.mjs', text: 'export async function appRunner(kind, values, { send = throughL0, emitter, timeout = FORGE_TIMEOUT } = {}) {', mentions: 1, reason: 'Default the App runner to the reviewed process wrapper, which sends its two requests with curl.', line: 610 },
  { file: 'src/substrate/forge/read.mjs', text: "    reading: () => 'the Actions event policies',", mentions: 1, reason: 'Describe the Actions event-policy list read.', line: 886 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (id) => `the Actions event policy ${id}`,', mentions: 1, reason: 'Describe the selected Actions event-policy detail read.', line: 891 },
  { file: 'src/substrate/forge/read.mjs', text: "    reading: () => 'the rulesets',", mentions: 1, reason: "Describe the read of the repository's own rulesets.", line: 901 },
  { file: 'src/substrate/forge/read.mjs', text: "    reading: () => 'the rulesets',", mentions: 1, reason: "Describe the list read of the repository's own rulesets.", line: 912 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (id) => `the ruleset ${id}`,', mentions: 1, reason: 'Describe the selected ruleset detail read.', line: 917 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (branch) => `the rules for branch ${branch}`,', mentions: 1, reason: "Describe the read of a branch's status-check rules with their sources.", line: 928 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (branch) => `the ruleset rules for branch ${branch}`,', mentions: 1, reason: "Describe the read of a branch's ruleset rules alone.", line: 935 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (branch) => `the classic protection of branch ${branch}`,', mentions: 1, reason: "Describe the read of a branch's classic protection alone.", line: 940 },
  { file: 'src/substrate/forge/read.mjs', text: '    reading: (number) => `pull request #${number}\'s description`,', mentions: 1, reason: 'Name the description read in its failure.', line: 834 },
  { file: 'src/substrate/forge/write-made.mjs', text: '        failure.made = { answer: check({ status: exit, timedOut, stdout: String(stdout), stderr: String(stderr) }) };', mentions: 1, reason: 'Retain the parsed actual answer of a successful write whose event was refused.', line: 22 },
  { file: 'src/substrate/git-environment.mjs', text: 'export function gitEnvironment(from = process.env) {', mentions: 2, reason: 'Define the account-environment copier with process.env as its default input.', line: 48 },
  { file: 'src/substrate/git-environment.mjs', text: '  const env = {};', mentions: 1, reason: 'Create the destination environment object without inherited properties.', line: 49 },
  { file: 'src/substrate/git-environment.mjs', text: '    if (!REMOVED.has(name.toUpperCase())) env[name] = value;', mentions: 1, reason: 'Copy each account value except a named git redirection variable.', line: 51 },
  { file: 'src/substrate/git-environment.mjs', text: '  return env;', mentions: 1, reason: 'Return the copied repository-safe environment.', line: 53 },
  { file: 'src/substrate/host.mjs', text: 'import * as childProcess from \'node:child_process\';', mentions: 2, reason: 'Confine the native child-process namespace import to the real host module.', line: 3 },
  { file: 'src/substrate/host.mjs', text: '  ps: process.platform === \'linux\' ? fileURLToPath(new URL(\'./process-table.sh\', import.meta.url)) : \'/bin/ps\',', mentions: 2, reason: 'Select local ps or the packaged Linux process-table shim via a file URL.', line: 9 },
  { file: 'src/substrate/host.mjs', text: '  lsof: process.platform === \'linux\' ? \'/usr/bin/lsof\' : \'/usr/sbin/lsof\',', mentions: 1, reason: 'Select the platform\'s local cwd census executable.', line: 10 },
  { file: 'src/substrate/host.mjs', text: '  get execFile() { return childProcess.execFile; },', mentions: 3, reason: 'Expose the native execFile reader through the real host getter.', line: 11 },
  { file: 'src/substrate/host.mjs', text: '  get spawn() { return childProcess.spawn; },', mentions: 3, reason: 'Expose the native asynchronous starter through the real host getter.', line: 12 },
  { file: 'src/substrate/host.mjs', text: '  get spawnSync() { return childProcess.spawnSync; },', mentions: 3, reason: 'Expose the native synchronous starter through the real host getter.', line: 13 },
  { file: 'src/substrate/host.mjs', text: '  killChild: (child, name) => child.kill(name),', mentions: 2, reason: 'Signal a child handle through its native kill member; the name is conservatively protected.', line: 14, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/substrate/host.mjs', text: '  signal: (target, name) => process.kill(target, name),', mentions: 2, reason: 'Signal a recorded local pid or group through the allowed process.kill operation.', line: 20, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/substrate/launchd.mjs', text: 'import { runCommand } from \'./process.mjs\';', mentions: 1, reason: 'Import the L0 starter for the local launchd loaded-job read.', line: 5 },
  { file: 'src/substrate/launchd.mjs', text: 'import { gitEnvironment } from \'./git-environment.mjs\';', mentions: 1, reason: 'Import the safe environment copier for that launchd read.', line: 6 },
  { file: 'src/substrate/launchd.mjs', text: 'export async function loadedJob(label, { uid = process.getuid(), emitter, timeout = FORGE_TIMEOUT, run = runCommand } = {}) {', mentions: 2, reason: 'Accept a loaded-job query with L0 as its default starter.', line: 10 },
  { file: 'src/substrate/launchd.mjs', text: '  const result = await run({ command: \'launchctl\', args: [\'print\', `gui/${uid}/${label}`],', mentions: 2, reason: 'Query the local per-user launchd domain with launchctl print.', line: 11, programs: ['launchctl'] },
  { file: 'src/substrate/launchd.mjs', text: '    cwd: process.cwd(), env: gitEnvironment(), emitter, timeout });', mentions: 2, reason: 'Give launchctl the current working directory and copied account environment.', line: 12 },
  { file: 'src/substrate/providers/claude.mjs', text: 'export function cliFolder(directory, environment) {', mentions: 1, reason: 'Receive the account environment when locating the Claude CLI folder.', line: 119 },
  { file: 'src/substrate/providers/claude.mjs', text: '  const home = Object.hasOwn(environment, \'CLAUDE_CONFIG_DIR\')', mentions: 1, reason: 'Prefer the account\'s explicitly configured Claude home.', line: 120 },
  { file: 'src/substrate/providers/claude.mjs', text: '    ? environment.CLAUDE_CONFIG_DIR', mentions: 1, reason: 'Use the account\'s configured Claude home without constructing another credential path.', line: 121 },
  { file: 'src/substrate/providers/claude.mjs', text: '    : (typeof environment.HOME === \'string\' ? join(environment.HOME, \'.claude\') : undefined);', mentions: 2, reason: 'Fall back to the account\'s HOME when locating its Claude home.', line: 122 },
  { file: 'src/substrate/providers/claude.mjs', text: '  const [, tool, path] = match;', mentions: 1, reason: 'Separate a path permission\'s tool name from its path pattern.', line: 338 },
  { file: 'src/substrate/providers/claude.mjs', text: '  if (path.startsWith(\'/\')) return `${tool}(/${at}${path})`;', mentions: 1, reason: 'Anchor an absolute project path permission beneath the reached directory.', line: 340 },
  { file: 'src/substrate/providers/claude.mjs', text: '  return `${tool}(/${at}/${relative})`;', mentions: 1, reason: 'Anchor a relative path permission while retaining its declared tool.', line: 344 },
  { file: 'src/substrate/providers/claude.mjs', text: 'export async function invocation({ agent, tier, prompt, directory, card, commands = [], reach = [], emitter, environment = process.env }) {', mentions: 2, reason: 'Receive the account environment and role inputs, the exact commands to grant among them, for a Claude invocation.', line: 384 },
  { file: 'src/substrate/providers/claude.mjs', text: '  const declares = (tool) => [tool, ...(ALIASES[tool] ?? [])].some((each) => allowed.includes(each));', mentions: 3, reason: 'Check whether the consumer declared a tool by its name or an allowed alias.', line: 389 },
  { file: 'src/substrate/providers/claude.mjs', text: '  const withheld = [...WORKTREE, ...OWNERS.filter((tool) => !declares(tool))];', mentions: 2, reason: 'Withhold owner-account tools that the consumer did not declare.', line: 390 },
  { file: 'src/substrate/providers/claude.mjs', text: '    command: \'claude\',', mentions: 1, reason: 'Select the configured Claude agent CLI as the role program.', line: 396 },
  { file: 'src/substrate/providers/claude.mjs', text: '    env: { [TMPDIR_KEY]: join(real, TMPDIR_NAME) },', mentions: 1, reason: 'Add only the workspace-derived Claude temporary-directory variable.', line: 411 },
  { file: 'src/substrate/providers/claude.mjs', text: '    folder: cliFolder(real, environment),', mentions: 1, reason: 'Locate the role\'s CLI folder using the same inherited account environment.', line: 412 },
  {"file":"src/substrate/providers/claude.mjs","text":"    const name = !bash ? called : typeof input?.command === 'string' ? input.command.split(/[ \\t\\r\\n]/, 1)[0] : '';","mentions":2,"reason":"Read a refused shell call's command text, of which only a plain first word leaves the adapter.","line":139},
  { file: 'src/substrate/providers/codex.mjs', text: 'import { gitEnvironment } from \'../git-environment.mjs\';', mentions: 1, reason: 'Import the safe environment copier for the Codex skill probe.', line: 11 },
  { file: 'src/substrate/providers/codex.mjs', text: 'import { runUntilStopped } from \'../process.mjs\';', mentions: 1, reason: 'Import the stoppable L0 starter for the bounded Codex skill probe.', line: 12 },
  { file: 'src/substrate/providers/codex.mjs', text: 'async function probed({ directory, home, emitter, timeout, host, stopping }) {', mentions: 1, reason: 'Declare the bounded Codex skill-probe process wrapper.', line: 257 },
  { file: 'src/substrate/providers/codex.mjs', text: '  const { exit, timedOut, stdout, stderr } = await runUntilStopped(stopping, { command: \'codex\', args, cwd: directory, env: { ...gitEnvironment(), CODEX_HOME: home }, timeout, emitter, host });', mentions: 4, reason: 'Run the Codex probe with the made Codex home and copied account environment.', line: 260, programs: ['codex'] },
  { file: 'src/substrate/providers/codex.mjs', text: 'const ownerHome = () => process.env.CODEX_HOME || join(homedir(), \'.codex\');', mentions: 1, reason: 'Locate the account\'s own Codex home for its existing configuration and auth link.', line: 272 },
  { file: 'src/substrate/providers/codex.mjs', text: 'export async function invocation({ agent, tier, prompt, directory, scratch, reach = [], gitDirectories, emitter, host, stopping, probeTimeout = PROBE_TIMEOUT }) {', mentions: 2, reason: 'Declare invocation preparation with its optional git-directory callback.', line: 314 },
  { file: 'src/substrate/providers/codex.mjs', text: '  const outside = await probed({ directory, home, emitter, timeout: probeTimeout, host, stopping });', mentions: 1, reason: 'Read the actual Codex skill probe before building its invocation settings.', line: 330, programs: ['codex'] },
  { file: 'src/substrate/providers/codex.mjs', text: '    command: \'codex\',', mentions: 1, reason: 'Select the configured Codex agent CLI as the role program.', line: 328 },
  { file: 'src/substrate/providers/codex.mjs', text: '    env: { CODEX_HOME: home, TMPDIR: temporary, TMPPREFIX: join(temporary, \'zsh\') },', mentions: 1, reason: 'Add only the made Codex home and scratch-derived temporary-directory variables.', line: 341 },
  { file: 'src/substrate/worktrees.mjs', text: 'import { gitEnvironment } from \'./git-environment.mjs\';', mentions: 1, reason: 'Import the safe environment copier for git workspace operations.', line: 8 },
  { file: 'src/substrate/worktrees.mjs', text: 'import { commandLines, commandName, EVENT_REFUSED, NOT_STARTED, runUntilStopped } from \'./process.mjs\';', mentions: 3, reason: 'Import the stoppable L0 starter for git workspace operations and L0\'s reads of the user\'s command lines and of one process\'s name.', line: 9 },
  { file: 'src/substrate/worktrees.mjs', text: 'async function addAtWork(paths, host) {', mentions: 1, reason: 'Declare the search of the user\'s processes for a live git worktree add.', line: 87 },
  { file: 'src/substrate/worktrees.mjs', text: '  for (const { pid, line } of await commandLines(host)) {', mentions: 1, reason: 'Read the user\'s command lines.', line: 90, programs: ['/bin/ps', 'src/substrate/process-table.sh'] },
  { file: 'src/substrate/worktrees.mjs', text: '    const name = await commandName(pid, host).catch(() => \'\');', mentions: 1, reason: 'Read the name of one process whose command line does not settle whether it is git.', line: 94, programs: ['/bin/ps', 'src/substrate/process-table.sh'] },
  { file: 'src/substrate/worktrees.mjs', text: 'function queued(step) {', mentions: 1, reason: 'Define a local serialized workspace-operation callback.', line: 79 },
  { file: 'src/substrate/worktrees.mjs', text: '  const ran = tail.then(step);', mentions: 1, reason: 'Queue that workspace operation after the earlier operation settles.', line: 80 },
  { file: 'src/substrate/worktrees.mjs', text: 'function hookDirectoryOff(env) {', mentions: 1, reason: 'Declare the helper that adds one git setting to a child environment.', line: 127 },
  { file: 'src/substrate/worktrees.mjs', text: '  const count = Number(env.GIT_CONFIG_COUNT ?? 0);', mentions: 1, reason: 'Read how many git settings the environment already counts.', line: 128 },
  { file: 'src/substrate/worktrees.mjs', text: '  return { ...env, GIT_CONFIG_COUNT: String(count + 1), [`GIT_CONFIG_KEY_${count}`]: \'core.hooksPath\', [`GIT_CONFIG_VALUE_${count}`]: \'/dev/null\' };', mentions: 1, reason: 'Hand on the environment with the hook-directory setting after the ones it counts.', line: 129 },
  { file: 'src/substrate/worktrees.mjs', text: 'export function workspaces({ host, repository, emitter, git = \'git\', timeout = GIT_TIMEOUT, rejectFailedChecks = false, rejectWarnings = false, stopping, spared = () => false }) {', mentions: 1, reason: 'Declare the reviewed serialized git-workspace adapter factory.', line: 93 },
  { file: 'src/substrate/worktrees.mjs', text: '  const call = (args) => queued(async () => {', mentions: 1, reason: 'Declare the factory\'s serialized git process wrapper.', line: 95 },
  { file: 'src/substrate/worktrees.mjs', text: '      result = await runUntilStopped(stopping, { host, command: git, args, cwd: repository, env: hookDirectoryOff(gitEnvironment()), timeout, emitter });', mentions: 4, reason: 'Run git workspace operations through L0 with a repository-safe account environment that turns the hook directory off.', line: 146, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const answer = async (args) => {', mentions: 1, reason: 'Declare the checked serialized git-answer wrapper.', line: 125 },
  { file: 'src/substrate/worktrees.mjs', text: '    const result = await call(args);', mentions: 1, reason: 'Send a checked git operation through the serialized process wrapper.', line: 126, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const fetched = async (branch) => {', mentions: 1, reason: 'Declare the bounded retry wrapper for fetching a branch.', line: 141 },
  { file: 'src/substrate/worktrees.mjs', text: '      const result = await call(args);', mentions: 1, reason: 'Send a retryable git operation through the same serialized wrapper.', line: 144, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const listed = async () => {', mentions: 1, reason: 'Declare the checked git-worktree listing wrapper.', line: 180 },
  { file: 'src/substrate/worktrees.mjs', text: '    for (const record of (await answer([\'worktree\', \'list\', \'--porcelain\', \'-z\'])).split(\'\\0\\0\')) {', mentions: 1, reason: 'Read registered worktrees through the checked git wrapper.', line: 182, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const fetchMainLine = async () => {', mentions: 1, reason: 'Declare the checked main-line fetch and identity wrapper.', line: 193 },
  { file: 'src/substrate/worktrees.mjs', text: '    const printed = await answer([\'ls-remote\', \'--symref\', ORIGIN, \'HEAD\']);', mentions: 1, reason: 'Read the remote\'s symbolic HEAD through the checked git wrapper.', line: 194, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    await fetched(branch);', mentions: 1, reason: 'Fetch the branch before verifying its local head.', line: 199, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const lineHead = async (branch) => {', mentions: 1, reason: 'Declare the reviewed remote-branch head wrapper.', line: 204 },
  { file: 'src/substrate/worktrees.mjs', text: '    const result = await call([\'ls-remote\', \'--exit-code\', ORIGIN, ref]);', mentions: 1, reason: 'Read the remote reference through the reviewed git wrapper.', line: 206, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const addAt = async (path, branch, commit) => {', mentions: 1, reason: 'Declare the checked creation of a branch worktree at a supplied commit.', line: 220 },
  { file: 'src/substrate/worktrees.mjs', text: '    await answer([\'worktree\', \'prune\']);', mentions: 2, reason: 'Prune stale worktree registrations before creating a maker worktree.', line: 221, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const pruned = async () => {', mentions: 1, reason: 'Declare the prune that spares a worktree git cannot read.', line: 257 },
  { file: 'src/substrate/worktrees.mjs', text: '    async commonDirectory() {', mentions: 1, reason: 'Declare the read of the repository\'s common git directory.', line: 314 },
  { file: 'src/substrate/worktrees.mjs', text: '      return realpathSync.native((await answer([\'rev-parse\', \'--path-format=absolute\', \'--git-common-dir\'])).replace(/\\n$/, \'\'));', mentions: 1, reason: 'Read the repository\'s common git directory through the serialized git adapter.', line: 314, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async gitPlaces(path) {', mentions: 1, reason: 'Declare the read of the directories git finds at a path.', line: 314 },
  { file: 'src/substrate/worktrees.mjs', text: '    if ((await listed()).some(({ at, locked }) => locked === undefined && spared(at))) return;', mentions: 1, reason: 'List the worktrees before any prune.', line: 258, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    await pruned();', mentions: 1, reason: 'Prune stale registrations before adding a workspace.', line: 276, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const lines = (await answer([\'-C\', path, `--git-dir=${named}`, \'--work-tree=.\', \'rev-parse\', \'--path-format=absolute\', \'--git-dir\', \'--git-common-dir\'])).split(\'\\n\');', mentions: 1, reason: 'Ask git for the directories of the repository it finds at a path.', line: 315, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    await answer([\'worktree\', \'add\', \'--quiet\', \'--no-track\', \'-B\', branch, path, commit]);', mentions: 1, reason: 'Create the maker branch and worktree through the checked git wrapper.', line: 222, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    fetchMainLine,', mentions: 1, reason: 'Expose the reviewed main-line fetch wrapper on the workspace adapter.', line: 226 },
  { file: 'src/substrate/worktrees.mjs', text: '    async gitDirectories(path) {', mentions: 1, reason: 'Declare the git metadata-directory query for a workspace.', line: 233 },
  { file: 'src/substrate/worktrees.mjs', text: '      const [own, common] = (await answer([\'-C\', path, \'rev-parse\', \'--path-format=absolute\', \'--git-dir\', \'--git-common-dir\'])).replace(/\\n$/, \'\').split(\'\\n\');', mentions: 1, reason: 'Read the workspace\'s own and common git directories.', line: 234, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async tip(path, branch) {', mentions: 1, reason: 'Declare the checked linked-worktree tip wrapper.', line: 248 },
  { file: 'src/substrate/worktrees.mjs', text: '    async submodules(path) {', mentions: 1, reason: 'Declare the read of the submodules a worktree\'s index records.', line: 346 },
  { file: 'src/substrate/worktrees.mjs', text: '      return (await answer([\'--no-optional-locks\', \'-C\', path, \'-c\', \'core.fsmonitor=false\', \'ls-files\', \'--stage\', \'-z\'])).split(\'\\0\').filter((line) => line.startsWith(\'160000 \')).map((line) => line.slice(line.indexOf(\'\\t\') + 1));', mentions: 1, reason: 'Read the submodules a worktree\'s index records.', line: 347, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async workspaceContents(path, branch) {', mentions: 1, reason: 'Declare the read of a workspace\'s tip, changes and untracked files.', line: 360 },
  { file: 'src/substrate/worktrees.mjs', text: '      const pathsNamed = async (args) => (await answer([\'--no-optional-locks\', \'-C\', path, ...settings.flatMap((each) => [\'-c\', each]), ...args])).split(\'\\0\').filter((line) => line !== \'\');', mentions: 2, reason: 'Send each read of a workspace\'s state through the checked git-answer wrapper.', line: 362, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '        changed: (await pathsNamed([\'status\', \'--porcelain=v1\', \'-z\', \'--no-renames\', \'--untracked-files=no\', \'--ignore-submodules=none\'])).map((line) => line.slice(3)),', mentions: 1, reason: 'Read the tracked files git\'s status lists as changed.', line: 365, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '        untracked: await pathsNamed([\'ls-files\', \'--others\', \'--exclude-per-directory=.gitignore\', \'-z\']),', mentions: 1, reason: 'Read the untracked files the ignore files in the workspace do not match.', line: 366, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '        tip: branch === undefined ? undefined : await this.tip(path, branch),', mentions: 2, reason: 'Read a workspace\'s tip through the checked linked-worktree wrapper.', line: 364, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      if (!(await this.isWorktree(path))) throw new Error(`${path} is not a linked worktree of this repository`);', mentions: 1, reason: 'Verify that the directory is a linked worktree before reading its head.', line: 249, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const checkedOut = (await answer([\'-C\', path, \'symbolic-ref\', \'--quiet\', \'--short\', \'HEAD\'])).trim();', mentions: 1, reason: 'Read the linked worktree\'s checked-out branch through git.', line: 250, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      return (await answer([\'-C\', path, \'rev-parse\', \'--verify\', \'HEAD^{commit}\'])).trim();', mentions: 1, reason: 'Resolve the linked worktree\'s HEAD as a commit through git.', line: 252, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async make(path, branch) {', mentions: 1, reason: 'Declare creation of a maker worktree from the fetched main line.', line: 256 },
  { file: 'src/substrate/worktrees.mjs', text: '      const { commit } = await fetchMainLine();', mentions: 1, reason: 'Fetch the main-line commit before creating a maker workspace.', line: 257, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      await addAt(path, branch, commit);', mentions: 1, reason: 'Create the maker worktree at that fetched commit.', line: 258, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async fetchLineAt(branch, expected) {', mentions: 1, reason: 'Declare the checked branch-head comparison and fetch wrapper.', line: 262 },
  { file: 'src/substrate/worktrees.mjs', text: '      const compare = async () => {', mentions: 1, reason: 'Declare one remote-head comparison within the bounded fetch operation.', line: 263 },
  { file: 'src/substrate/worktrees.mjs', text: '        const actual = await lineHead(branch);', mentions: 1, reason: 'Read the current remote branch head for the fetch retry check.', line: 264, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      await compare();', mentions: 1, reason: 'Compare the remote head before fetching a continuing branch.', line: 267, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '        await fetched(branch);', mentions: 1, reason: 'Retry the fetch through the reviewed bounded-fetch wrapper.', line: 269, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      await compare();', mentions: 1, reason: 'Compare the remote head again after the fetch completes.', line: 274, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '        kind = (await answer([\'cat-file\', \'-t\', expected])).trim();', mentions: 1, reason: 'Ask git which object type the expected head names.', line: 277, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async keepUnpushed(branch, start, written) {', mentions: 1, reason: 'Declare the keeping of a branch\'s unpushed commits through the checked git wrapper.', line: 380 },
  { file: 'src/substrate/worktrees.mjs', text: '      const held = await call([\'show-ref\', \'--verify\', \'--quiet\', `refs/heads/${branch}`]);', mentions: 1, reason: 'Ask whether the card\'s local branch exists through the checked git wrapper.', line: 381, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const tip = (await answer([\'rev-parse\', \'--verify\', `refs/heads/${branch}`])).trim();', mentions: 1, reason: 'Read the tip of the card\'s local branch through the checked git wrapper.', line: 384, programs: ['git'] },
  {"file":"src/substrate/worktrees.mjs","text":"      const { tip, count } = await this.unpushed(branch, start);","mentions":2,"reason":"Count the commits on that branch that were never pushed through the checked git wrapper.","line":384,"programs":["git"]},
  { file: 'src/substrate/worktrees.mjs', text: '      await answer([\'update-ref\', \'--no-deref\', set.ref, tip]).catch((failure) => {', mentions: 1, reason: 'Give those commits a local ref of their own through the checked git wrapper.', line: 387, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async unpushedKept(branch, start) {', mentions: 1, reason: 'Declare the read of a branch\'s kept commits through the checked git wrapper.', line: 395 },
  { file: 'src/substrate/worktrees.mjs', text: '      const listed = async (...only) => (await answer([\'for-each-ref\', \'--format=%(refname)\', ...only, keptUnder(branch)])).split(\'\\n\')', mentions: 2, reason: 'Read the refs kept for the card\'s branch through the checked git wrapper.', line: 396, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const refs = await listed();', mentions: 1, reason: 'List every ref kept for the branch.', line: 398, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const [building, ahead] = [await listed(`--contains=${start}`), await listed(`--no-merged=${start}`)];', mentions: 2, reason: 'List the kept refs that build on the start, and those it does not hold.', line: 400, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async makeAt(path, branch, commit) {', mentions: 1, reason: 'Declare creation of a worktree at a verified supplied commit.', line: 286 },
  { file: 'src/substrate/worktrees.mjs', text: '      await addAt(path, branch, commit);', mentions: 1, reason: 'Create the continuing worktree at its verified commit.', line: 287, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async makeDetached(path, commit) {', mentions: 1, reason: 'Declare the checked detached-worktree creation method.', line: 307 },
  { file: 'src/substrate/worktrees.mjs', text: '      await pruned();', mentions: 1, reason: 'Prune stale registrations before creating a detached worktree.', line: 308, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      await answer([\'worktree\', \'add\', \'--quiet\', \'--detach\', path, commit]);', mentions: 1, reason: 'Create the detached worktree through the checked git wrapper.', line: 309, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async holdsAfterFetch(commit) {', mentions: 1, reason: 'Declare the wrapper that fetches and verifies a supplied commit.', line: 330 },
  { file: 'src/substrate/worktrees.mjs', text: '      const named = await call([\'rev-parse\', \'--verify\', \'--quiet\', \'--end-of-options\', commit]);', mentions: 1, reason: 'Verify the supplied commit spelling through git.', line: 331, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const fetch = await call([\'fetch\', \'--no-write-fetch-head\', \'--end-of-options\', ORIGIN, commit]);', mentions: 1, reason: 'Fetch the verified commit through the reviewed git wrapper.', line: 334, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const held = await call([\'cat-file\', \'-t\', \'--end-of-options\', commit]);', mentions: 1, reason: 'Ask git whether the fetched object is a commit.', line: 336, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async remove(path) {', mentions: 1, reason: 'Declare the checked git-worktree removal method.', line: 350 },
  { file: 'src/substrate/worktrees.mjs', text: '      await answer([\'worktree\', \'remove\', \'--force\', path]);', mentions: 2, reason: 'Remove the selected worktree through the checked git wrapper.', line: 351, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async isWorktree(path) {', mentions: 1, reason: 'Declare the wrapper that identifies a linked worktree\'s repository.', line: 375 },
  { file: 'src/substrate/worktrees.mjs', text: '      const own = (await answer([\'rev-parse\', \'--path-format=absolute\', \'--git-common-dir\'])).trim();', mentions: 1, reason: 'Read the repository\'s common git directory for worktree comparison.', line: 388, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const there = await call([\'-C\', real, \'rev-parse\', \'--path-format=absolute\', \'--show-toplevel\', \'--git-dir\', \'--git-common-dir\']);', mentions: 1, reason: 'Read the workspace\'s canonical git directory identities through git.', line: 389, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async registration(path) {', mentions: 1, reason: 'Declare lookup of the selected path\'s git-worktree registration.', line: 419 },
  { file: 'src/substrate/worktrees.mjs', text: '  const recordAt = async (path) => {', mentions: 1, reason: 'Declare the lookup of one worktree in the checked git listing.', line: 249 },
  { file: 'src/substrate/worktrees.mjs', text: '    const records = await listed();', mentions: 1, reason: 'Read the registered worktrees through the checked listing wrapper.', line: 250, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const held = await recordAt(path);', mentions: 1, reason: 'Find a registered worktree using the checked git listing.', line: 450, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async listing() {', mentions: 1, reason: 'Expose the reviewed worktree listing operation.', line: 430 },
  { file: 'src/substrate/worktrees.mjs', text: '      return listed();', mentions: 1, reason: 'Return the adapter\'s checked worktree listing.', line: 431, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async registered() {', mentions: 1, reason: 'Expose the reviewed registered-worktree path operation.', line: 438 },
  { file: 'src/substrate/worktrees.mjs', text: '      return (await listed()).map(({ at }) => at);', mentions: 1, reason: 'Read registered worktree paths through the checked listing wrapper.', line: 439, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async prune() {', mentions: 1, reason: 'Declare pruning of stale git-worktree registrations.', line: 443 },
  { file: 'src/substrate/worktrees.mjs', text: '      await pruned();', mentions: 1, reason: 'Prune the directory\'s stale registration before recovery.', line: 444, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async unlock(path, { taken = false } = {}) {', mentions: 1, reason: 'Declare unlocking a verified git-worktree registration.', line: 448 },
  { file: 'src/substrate/worktrees.mjs', text: '      const lockAt = async () => {', mentions: 1, reason: 'Declare the read of the lock an unlock may remove.', line: 493 },
  { file: 'src/substrate/worktrees.mjs', text: '        const held = await recordAt(path);', mentions: 1, reason: 'Read the registration whose lock is to be removed.', line: 494, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const held = await lockAt();', mentions: 1, reason: 'Read the lock before the processes are read.', line: 499, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '        adding = await queued(() => addAtWork([path, held.at], host));', mentions: 1, reason: 'Look for a live git worktree add while no git call of this module runs.', line: 517, programs: ['/bin/ps', 'src/substrate/process-table.sh'] },
  { file: 'src/substrate/worktrees.mjs', text: '      if (await lockAt() === undefined) return;', mentions: 1, reason: 'Read the lock again after the processes were read.', line: 509, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      const result = await call([\'worktree\', \'unlock\', held.at]);', mentions: 2, reason: 'Unlock the verified incomplete worktree registration before recovery.', line: 510, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '      if (result.exit !== 0 && await lockAt() !== undefined) throw failed(git, result, timeout);', mentions: 1, reason: 'Read the lock again where git did not remove it.', line: 511, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async topLevel() {', mentions: 1, reason: 'Declare reading the canonical repository top-level path through git.', line: 457 },
  { file: 'src/substrate/worktrees.mjs', text: '      return realpathSync.native((await answer([\'rev-parse\', \'--path-format=absolute\', \'--show-toplevel\'])).replace(/\\n$/, \'\'));', mentions: 1, reason: 'Read and canonicalize the repository\'s top-level path through git.', line: 458, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '    async acceptsBranch(name) {', mentions: 1, reason: 'Declare the topic branch-name validation wrapper.', line: 476 },
  { file: 'src/substrate/worktrees.mjs', text: '      const result = await call([\'check-ref-format\', \'--branch\', name]);', mentions: 1, reason: 'Ask git whether a proposed topic branch name is valid.', line: 477, programs: ['git'] },
  { file: 'src/substrate/worktrees.mjs', text: '  const command = `\\`${[git, ...args].join(\' \')}\\``;', mentions: 1, reason: 'Format the selected git invocation for a failure diagnostic.', line: 517 },
  { file: 'src/substrate/worktrees.mjs', text: '  if (timedOut) return Object.assign(new Error(`${command} ran past its timeout of ${timeout} ms, and L0 ended it`), { exit, stderr });', mentions: 1, reason: 'Explain that the selected git invocation exceeded its bound.', line: 518 },
  { file: 'src/substrate/worktrees.mjs', text: '  return Object.assign(new Error(`${command} exited ${exit}: ${firstLine(stderr)}`), { exit, stderr });', mentions: 1, reason: 'Explain the selected git invocation\'s nonzero exit and first stderr line.', line: 519 },
  {"file":"src/substrate/worktrees.mjs","text":"    async unpushed(branch, start) {","mentions":1,"reason":"Declare L0's count of a branch's commits never pushed.","line":411},
  {"file":"src/substrate/worktrees.mjs","text":"      return { tip, count: Number(await answer(['rev-list', '--count', tip, '--not', start, '--remotes'])) };","mentions":2,"reason":"Count the commits neither the starting commit nor any remote-tracking ref holds.","line":417,"programs":["git"]},
  { file: 'src/workflow/escalation.mjs', text: 'const FIELDS = [\'category\', \'item\', \'reason\', \'dispatch\'];', mentions: 1, reason: 'Include dispatch identity in the escalation-note field schema.', line: 12 },
  { file: 'src/workflow/escalation.mjs', text: '    ...blockLines({ category: \'<recorded-decision, critical, or ambiguous>\', item: \'<the item ordinal>\', reason: \'<one line naming why>\', dispatch: DISPATCH_SLOT }),', mentions: 1, reason: 'Include the dispatch-identity slot in escalation instructions.', line: 22 },
  { file: 'src/workflow/escalation.mjs', text: '  if (!CATEGORIES.includes(fields.category) || !POSITIVE.test(fields.item) || !Number.isSafeInteger(item) || item > count || !fields.reason || !DISPATCH.test(fields.dispatch)) return null;', mentions: 1, reason: 'Reject an escalation note with an invalid dispatch identity.', line: 45 },
  { file: 'src/workflow/escalation.mjs', text: '  return { category: fields.category, item, reason: fields.reason, dispatch: fields.dispatch };', mentions: 2, reason: 'Return the parsed escalation note with its dispatch identity.', line: 46 },
  { file: 'src/workflow/escalation.mjs', text: '    if (note?.dispatch === dispatch) return note;', mentions: 1, reason: 'Accept an escalation note only for the expected dispatch identity.', line: 54 },
  { file: 'src/workflow/escalation.mjs', text: '    ...(open.length === 1 ? { pull: open[0].number, head: open[0].head } : {}),', mentions: 1, reason: 'Carry the single open pull request and head into escalation evidence.', line: 63 },
  {"file":"src/workflow/escalation.mjs","text":"export function escalationDestination({ category, raiser, loopCause, escalate, maker, judges = [], comments = [] }) {","mentions":1,"reason":"Receive the configured judge list when routing an escalation.","line":136},
  {"file":"src/workflow/escalation.mjs","text":"export const workLines = ({ pull, head, line, workspace, tip, tipUnread, left, refused }) => [","mentions":2,"reason":"Name an escalation's pull request and workspace tip in Rigger's comments and a role's instruction.","line":144},
  {"file":"src/workflow/escalation.mjs","text":"  const { destination, category, item, reason, pull, head, loopCause } = next;","mentions":1,"reason":"Receive pull-request identity while composing escalation routing text.","line":153},
  {"file":"src/workflow/escalation.mjs","text":"  const named = own ? Object.fromEntries(['pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused'].filter((key) => next[key] !== undefined).map((key) => [key, next[key]]))","mentions":2,"reason":"Carry the pull request and workspace tip Rigger read into a loop-raised role's facts.","line":164},
  {"file":"src/workflow/escalation.mjs","text":"    : { item: next.item, ...(next.pull === undefined ? {} : { pull: next.pull, head: next.head }) };","mentions":3,"reason":"Carry an existing pull request and head into the parsed escalation route.","line":165},
  {"file":"src/workflow/escalation.mjs","text":"    ...(own ? workLines(next) : next.pull === undefined ? [] : [`Pull request: #${next.pull}`, `Head: ${next.head}`]), '',","mentions":2,"reason":"Include the selected pull-request number and head in escalation evidence text.","line":174},
  { file: 'src/workflow/facts.mjs', text: '  return { pull: read, diff, comments, mergeable, rules, checks };', mentions: 1, reason: 'Return the read pull-request facts with their supporting forge observations.', line: 38 },
  { file: 'src/workflow/form-check.mjs', text: '  const run = /^ {0,3}(`+|~+)[ \\t]*$/.exec(line)?.[1];', mentions: 1, reason: 'Read the marker length of a local Markdown closing fence.', line: 30 },
  { file: 'src/workflow/form-check.mjs', text: '  return run !== undefined && run[0] === marks[0] && run.length >= marks.length;', mentions: 3, reason: 'Require the closing fence to match the opening marker and minimum length.', line: 31 },
  { file: 'src/workflow/gate.mjs', text: 'export function gateAnswer({ comments, card, pull, head, digest, count, judges, checks }) {', mentions: 2, reason: 'Receive the required judge panel while computing the gate answer.', line: 28 },
  { file: 'src/workflow/gate.mjs', text: '  const refusals = conflict === undefined ? judgeRefusals({ comments, card, pull, head, digest, count, judges }) : [{ judge: \'(panel)\', reason: conflict.conflict }];', mentions: 2, reason: 'Evaluate the required judge panel where no owner conflict exists.', line: 30 },
  { file: 'src/workflow/gate.mjs', text: 'function judgeRefusals({ comments, card, pull, head, digest, count, judges }) {', mentions: 2, reason: 'Receive the required panel while checking each judge marker.', line: 38 },
  { file: 'src/workflow/gate.mjs', text: '  const { governing, markers } = readMarkers(comments, { card, pull, head, digest, count, owner: judges.some(({ role }) => role === OWNER) });', mentions: 1, reason: 'Read the marker set for the exact card, pull request and head.', line: 40 },
  { file: 'src/workflow/gate.mjs', text: '    if (read.marker.verdict !== \'sound\') return [{ judge, reason: `verdict ${read.marker.verdict}` }];', mentions: 2, reason: 'Refuse a merge when a governing judge verdict is not sound.', line: 43 },
  { file: 'src/workflow/verdict-check.mjs', text: 'const PLACING = [\'card\', \'pull\', \'head\', \'digest\', \'role\'];', mentions: 1, reason: 'Name the fields placing a verdict on its card\'s pull request, head, acceptance and judge.', line: 8 },
  { file: 'src/workflow/verdict-check.mjs', text: '  const { card, pull, head, digest, count, role, provider } = given;', mentions: 1, reason: 'Read the round a judge was dispatched for, which the verdict check is given.', line: 19 },
  { file: 'src/workflow/verdict-check.mjs', text: '  const { governing, markers } = readMarkers([comment], { card, pull, head, digest, count });', mentions: 1, reason: 'Read a written verdict with the gate\'s own marker reader, at the round it was dispatched for.', line: 21 },
  { file: 'src/workflow/verdict-check.mjs', text: '  for (const key of read.marker === undefined ? [] : [\'dispatch\', \'evidence\']) {', mentions: 1, reason: 'Refuse a verdict whose dispatch identity or evidence digest is not the instruction\'s.', line: 24 },
  { file: 'scripts/verdict-check.mjs', text: 'const NAMES = [\'card\', \'pull\', \'head\', \'digest\', \'items\', \'role\', \'provider\', \'dispatch\', \'evidence\'];', mentions: 2, reason: 'Name the round and dispatch identity the verdict check reads from its arguments.', line: 17 },
  { file: 'src/workflow/judges.mjs', text: 'import { coded, failed, failedAttempt, kindOf, LINE_HELD, panelOf, recoded, recordingHalt, selectedSteps, stepAnswer, tierOf, waiting } from \'./next-action.mjs\';', mentions: 1, reason: 'Import L2\'s configured-step producer into judge decision construction.', line: 14 },
  { file: 'src/workflow/judges.mjs', text: '  pull: \'the pull request\',', mentions: 1, reason: 'Name the pull-request fact used by judge policy diagnostics.', line: 19 },
  { file: 'src/workflow/judges.mjs', text: '  return JSON.stringify([\'judge\', facts.pull, facts.head, facts.revision, role, provider, tier, comment]);', mentions: 1, reason: 'Include pull identity when deduplicating a judge instruction.', line: 28 },
  { file: 'src/workflow/judges.mjs', text: '    sink.emitter({ layer: \'L2\', card: card.number, ...(dispatch === undefined ? {} : { dispatch }) }).emit(name, fields);', mentions: 1, reason: 'Scope judge-policy observations to an available dispatch identity.', line: 50 },
  { file: 'src/workflow/judges.mjs', text: 'export function judgeAnswer(card, kinds, epicLabel, { roles = {}, provisioning = {}, sink, outcomes = {}, directories = {} } = {}) {', mentions: 2, reason: 'Receive the consumer\'s provisioning map when constructing a judge decision.', line: 206 },
  { file: 'src/workflow/judges.mjs', text: '  const { kind, answer } = kindOf(card, kinds, epicLabel);', mentions: 1, reason: 'Inspect kind selection\'s answer before recording judge policy.', line: 100 },
  { file: 'src/workflow/judges.mjs', text: '  const agents = declared.judges.map(judgeRole).filter((role) => role !== OWNER);', mentions: 1, reason: 'Select the configured non-owner agent judges.', line: 114 },
  { file: 'src/workflow/judges.mjs', text: '  const pull = held(card, \'pull\');', mentions: 1, reason: 'Read the required pull-request fact for judging.', line: 121 },
  { file: 'src/workflow/judges.mjs', text: '  return coded(\'escalated\', { action: \'escalate\', raiser: \'loop\', ...standing, pull: pull.number, head: pull.head, line });', mentions: 2, reason: 'Attribute an escalation whose label never landed to the scheduling loop, with its open pull request and head.', line: 153 },
  { file: 'src/workflow/judges.mjs', text: '  const { governing, markers, setAside } = readMarkers(comments, { card: card.number, pull: pull.number, head: pull.head, digest, count: items.length });', mentions: 1, reason: 'Read the governing markers for the selected pull request and head.', line: 229 },
  { file: 'src/workflow/judges.mjs', text: '    record(sink, card, \'diff.refused\', { pull: pull.number, reason }, `pull request #${pull.number}\'s diff was not served`);', mentions: 1, reason: 'Record the selected pull request whose diff read was refused.', line: 131 },
  { file: 'src/workflow/judges.mjs', text: '  const facts = { card: card.number, revision: digest, pull: pull.number, base: pull.base, head: pull.head };', mentions: 1, reason: 'Carry the selected pull request\'s base and head into judge facts.', line: 136 },
  { file: 'src/workflow/judges.mjs', text: '  const steps = selectedSteps(card, declared, provisioning);', mentions: 1, reason: 'Select the judge\'s configured provisioning steps for this card.', line: 137 },
  { file: 'src/workflow/judges.mjs', text: '        || withheld(card, role, steps, outcomes[role] ?? [], provisioning, sink);', mentions: 1, reason: 'Check whether configured provisioning failures withhold a judge.', line: 148 },
  { file: 'src/workflow/judges.mjs', text: '      ...(governing.has(role) || setAside.has(role) ? { comment: governing.get(role)?.comment ?? setAside.get(role) } : {}), steps: steps.map((name) => stepAnswer(name, provisioning)) }));', mentions: 2, reason: 'Construct each judge\'s configured steps through the shared L2 step producer.', line: 258 },
  { file: 'src/workflow/judges.mjs', text: '  if (refusals.length > 0) return coded(\'judge-refused\', { action: \'escalate\', class: \'card-local\', category: \'ambiguous\', raiser: \'loop\', reason: refusals.join(\'\\n\'), pull: pull.number, head: pull.head, from: card.forge.stage, ...withholding });', mentions: 2, reason: 'Attribute a judge-selection refusal to the scheduling loop.', line: 155 },
  { file: 'src/workflow/judges.mjs', text: '  if (Object.values(directories).some(({ reason }) => reason?.code === EVENT_REFUSED || reason?.startCause?.kind === \'event-unrecorded\')) return coded(\'judges-owed\', { action: \'judge\', kind, judges, halt: true, ...withholding }, owing(owed, withheldRoles));', mentions: 1, reason: 'Return selected judges while halting on an unrecorded directory-preparation event.', line: 156 },
  { file: 'src/workflow/judges.mjs', text: '    const classified = (report) => ({ class: \'environment\', ...judgeFailure(retry, report), ...(report?.dispatch === undefined ? {} : { dispatch: report.dispatch }) });', mentions: 4, reason: 'Classify a judge execution failure as an environment failure.', line: 159 },
  { file: 'src/workflow/judges.mjs', text: '  return coded(\'judges-owed\', { action: \'judge\', kind, judges, ...withholding }, owing(owed, withheldRoles));', mentions: 1, reason: 'Return the selected judge panel with its verified directory context.', line: 163 },
  { file: 'src/workflow/judges.mjs', text: '    record(sink, card, \'judge.withheld\', { role, scratch: missing, reason: message, class: \'environment\' }, `judge ${role}\'s scratch directory was not made`);', mentions: 1, reason: 'Record a judge withheld because its scratch directory was not made.', line: 317 },
  { file: 'src/workflow/judges.mjs', text: '  record(sink, card, \'judge.withheld\', { role, directory: outcome.reason.path, reason: outcome.reason.message, class: \'environment\' }, `judge ${role}\'s directory was not made`);', mentions: 1, reason: 'Record a judge withheld because its checked directory was not made.', line: 324 },
  { file: 'src/workflow/judges.mjs', text: 'function withheld(card, role, steps, outcomes, provisioning, sink) {', mentions: 1, reason: 'Receive the provisioning map when deciding whether to withhold a judge.', line: 332 },
  { file: 'src/workflow/judges.mjs', text: '    const failure = failed(outcome, provisioning[name], card, name);', mentions: 1, reason: 'Classify a named judge provisioning-step outcome against its declaration.', line: 335 },
  { file: 'src/workflow/judges.mjs', text: '    if (failure === undefined || !workRequires(provisioning[name])) continue;', mentions: 1, reason: 'Continue past successful or optional judge provisioning steps.', line: 336 },
  { file: 'src/workflow/judges.mjs', text: '    record(sink, card, \'judge.withheld\', { role, step: name, ...failure, class: \'environment\' }, `judge ${role}\'s required step \\`${name}\\` failed`);', mentions: 2, reason: 'Record the required configured step whose failure withholds a judge.', line: 337 },
  { file: 'src/workflow/judges.mjs', text: '  const asked = { card: facts.card, pull: pull.number, head: pull.head, digest: facts.revision, role, provider, items, evidence: digest };', mentions: 1, reason: 'Compose marker instructions and the verdict check for the selected pull request and head.', line: 393 },
  { file: 'src/workflow/judges.mjs', text: '  const { kind, answer } = kindOf(card, kinds, epicLabel);', mentions: 1, reason: 'Inspect kind selection\'s answer before evaluating the owner gate.', line: 432 },
  { file: 'src/workflow/judges.mjs', text: '  const agents = declared.judges.map(judgeRole).filter((role) => role !== OWNER);', mentions: 1, reason: 'Select the non-owner judges before checking the merge gate.', line: 438 },
  { file: 'src/workflow/judges.mjs', text: '  const round = { card: card.number, pull: pull.number, head: pull.head, digest, count: items.length, owner: namesOwner(panel) };', mentions: 1, reason: 'Build the judge round\'s card, pull, head and acceptance identity.', line: 505 },
  { file: 'src/workflow/judges.mjs', text: '    action: \'escalate\', category: \'critical\', raiser: \'loop\', pull: pull.number, head: pull.head,', mentions: 2, reason: "Attribute a critical judge-gate escalation to the scheduling loop.", line: 455 },
  { file: 'src/workflow/judges.mjs', text: '    action: \'escalate\', category: \'ambiguous\', raiser: \'loop\', pull: pull.number, head: pull.head,', mentions: 2, reason: 'Attribute an ambiguous judge-gate escalation to the scheduling loop.', line: 470 },
  { file: 'src/workflow/judges.mjs', text: '  if (declared.judges.map(judgeRole).includes(OWNER)) return advanced(card, coded(\'agents-sound\', { action: \'move\', to: \'owner\' }, `every agent judge is sound at head ${pull.head}: ${agents.join(\', \')}`));', mentions: 1, reason: 'Move the card to Owner where the configured panel includes the owner.', line: 474 },
  { file: 'src/workflow/judges.mjs', text: '  const event = { pull: pull.number, role, head: round.head, digest: round.digest, provider: fields.provider ?? null, verdict: fields.verdict ?? null, evidence: fields.evidence ?? null, edited: governing.edited, ...unreadable };', mentions: 3, reason: 'Record a marker read under the selected pull request and round.', line: 488 },
  { file: 'src/workflow/judges.mjs', text: '  record(sink, card, \'marker.read\', event, `${role}\'s marker at head ${round.head} was read`, fields.dispatch ?? null);', mentions: 1, reason: 'Attribute a marker read to the marker\'s own dispatch identity.', line: 490 },
  { file: 'src/workflow/judges.mjs', text: '    action: \'escalate\', category: \'critical\', raiser: \'loop\', pull: pull.number, head: pull.head,', mentions: 2, reason: "Attribute a blocked merge-gate escalation to the scheduling loop.", line: 532 },
  { file: 'src/workflow/judges.mjs', text: '  if (Object.keys(said).length > 0) return coded(\'coverage-insufficient\', { action: \'return\', pull: pull.number, ...said }, said.comment ?? said.issue);', mentions: 1, reason: 'Return the card with the selected pull request and each return comment its pull request or issue lacks.', line: 620 },
  { file: 'src/workflow/judges.mjs', text: '  const handedOf = ({ comment, marker: { role, verdict, items: ruled, toSound } }) => ({', mentions: 1, reason: 'Read the recorded judge verdict while composing continuation instructions.', line: 600 },
  { file: 'src/workflow/judges.mjs', text: '    verdict,', mentions: 1, reason: 'Retain that judge verdict in the handed-over evidence.', line: 603 },
  { file: 'src/workflow/judges.mjs', text: '  return coded(markers.length === 0 ? \'conflicting\' : \'needs-revision\', { action: \'continue\', pull: pull.number, head: pull.head, markers: markers.map(handedOf), ...(comments === undefined ? {} : { comments }) },', mentions: 1, reason: 'Continue work on the selected pull request at its current head.', line: 607 },
  { file: 'src/workflow/judges.mjs', text: 'function markerReason({ role, verdict, toSound, items: ruled }, items) {', mentions: 1, reason: 'Receive the judge verdict while explaining its acceptance disposition.', line: 611 },
  { file: 'src/workflow/judges.mjs', text: '  const { verdict, coverage, items } = governing.marker;', mentions: 1, reason: 'Read the governing marker\'s verdict and claimed item coverage.', line: 626 },
  { file: 'src/workflow/judges.mjs', text: '  const gate = gateAnswer({ comments, ...round, judges: panel, checks });', mentions: 1, reason: 'Check the marker panel against its selected judge roles.', line: 688 },
  { file: 'src/workflow/judges.mjs', text: '    return coded(\'gate-admits\', { action: \'merge\', pull: pull.number, head: pull.head, digest: round.digest,', mentions: 1, reason: 'Admit a merge only for the selected pull request and judged head.', line: 691 },
  { file: 'src/workflow/judges.mjs', text: '      verdicts: panel.map(({ role }) => ({ role, verdict: governing.get(role).marker.verdict })) }, `the gate admits pull request #${pull.number} at head ${pull.head}`);', mentions: 2, reason: 'Retain every required judge role\'s governing verdict in the merge decision.', line: 692 },
  { file: 'src/workflow/marker.mjs', text: '  pull: { valid: POSITIVE, read: Number, required: true },', mentions: 2, reason: 'Require and parse the marker\'s positive pull-request number.', line: 54 },
  { file: 'src/workflow/marker.mjs', text: '  verdict: { valid: oneOf(VERDICTS), required: true },', mentions: 1, reason: 'Require a verdict from the closed marker-verdict set.', line: 57 },
  { file: 'src/workflow/marker.mjs', text: '  dispatch: { valid: DISPATCH },', mentions: 1, reason: 'Validate the dispatch field of a judge marker.', line: 61 },
  { file: 'src/workflow/marker.mjs', text: '    ...[\'card\', \'pull\', \'head\', \'digest\', \'role\', \'provider\', \'verdict\'].flatMap(written),', mentions: 2, reason: 'Include pull-request identity in the instructed judge marker fields.', line: 89 },
  { file: 'src/workflow/marker.mjs', text: '    ...[\'coverage\', \'coverageReason\', \'toSound\', \'dispatch\', \'evidence\'].flatMap(written),', mentions: 1, reason: 'Include dispatch identity among the instructed marker fields.', line: 91 },
  { file: 'src/workflow/marker.mjs', text: 'export function checkCommand({ card, pull, head, digest, count, role, provider, dispatch, evidence }) {', mentions: 2, reason: 'Receive the round and dispatch identity the verdict check command carries.', line: 134 },
  { file: 'src/workflow/marker.mjs', text: '  const given = { card, pull, head, digest, items: count, role, provider, dispatch, evidence };', mentions: 2, reason: 'Order the round and dispatch identity as the verdict check command carries them.', line: 135 },
  { file: 'src/workflow/marker.mjs', text: '  return [\'node\', ...scriptWords(CHECK_SCRIPT), VERDICT_FILE, ...Object.entries(given).flatMap(([key, value]) => [`--${key}`, key === \'dispatch\' && value === DISPATCH_SLOT ? value : argumentWord(value)])].join(\' \');', mentions: 1, reason: 'Leave the dispatch-identity slot for L3 to fill in the verdict check command.', line: 136 },
  { file: 'src/workflow/marker.mjs', text: 'export const markerInstruction = (asked) => instruction({ ...asked, dispatch: DISPATCH_SLOT, check: markerCheck(asked) });', mentions: 1, reason: 'Insert the dispatch-identity slot into marker instructions.', line: 148 },
  { file: 'src/workflow/marker.mjs', text: 'export const markerCheck = ({ items, ...asked }) => checkCommand({ ...asked, count: items.length, dispatch: DISPATCH_SLOT });', mentions: 1, reason: 'Insert the dispatch-identity slot into the verdict check command.', line: 151 },
  { file: 'src/workflow/marker.mjs', text: 'function instruction({ card, pull, head, digest, role, provider, items, dispatch, evidence, check }) {', mentions: 2, reason: 'Receive the dispatch identity while composing marker instructions.', line: 144 },
  { file: 'src/workflow/marker.mjs', text: '    pull,', mentions: 1, reason: 'Carry the selected pull-request identity into marker instructions.', line: 122 },
  { file: 'src/workflow/marker.mjs', text: '    verdict: `<${VERDICTS.slice(0, -1).join(\', \')} or ${VERDICTS.at(-1)}>`,', mentions: 1, reason: 'Instruct the judge to choose one of the declared verdict values.', line: 127 },
  { file: 'src/workflow/marker.mjs', text: '    dispatch,', mentions: 1, reason: 'Carry that dispatch identity in the instructed marker fields.', line: 132 },
  { file: 'src/workflow/marker.mjs', text: '  if (Object.hasOwn(fields, \'verdict\') && fields.verdict !== \'sound\' && !Object.hasOwn(fields, \'toSound\')) faults.push(`the verdict ${fields.verdict} names no toSound`);', mentions: 3, reason: 'Require a correction description with a non-sound marker verdict.', line: 197 },
  { file: 'src/workflow/marker.mjs', text: '  return { state: \'marker\', marker: ordered(marker), absent: [\'provider\', \'dispatch\', \'evidence\'].filter((key) => !Object.hasOwn(fields, key)) };', mentions: 1, reason: 'Report an absent required dispatch field while parsing a marker.', line: 201 },
  { file: 'src/workflow/marker.mjs', text: '  const keys = [\'card\', \'pull\', \'head\', \'digest\', \'role\', \'provider\', \'verdict\', \'items\', \'coverage\', \'coverageReason\', \'toSound\', \'dispatch\', \'evidence\'];', mentions: 3, reason: 'Keep dispatch identity in the accepted marker field schema.', line: 206 },
  { file: 'src/workflow/marker.mjs', text: '      const run = /^ {0,3}(`+|~+)[ \\t]*$/.exec(line)?.[1];', mentions: 1, reason: 'Read the marker length of a second local Markdown fenced block.', line: 219 },
  { file: 'src/workflow/marker.mjs', text: '      if (run !== undefined && run[0] === fence[0] && run.length >= fence.length) fence = null;', mentions: 3, reason: 'Close that Markdown block only for a matching marker of sufficient length.', line: 220 },
  { file: 'src/workflow/marker.mjs', text: 'export function readMarkers(comments, { card, pull, head, digest, count, owner = false }) {', mentions: 1, reason: 'Receive the expected pull request while reading its judge markers.', line: 354 },
  { file: 'src/workflow/marker.mjs', text: '      return String(named.card) === String(card) && String(named.pull) === String(pull);', mentions: 1, reason: 'Match markers to the expected card and pull request.', line: 256 },
  { file: 'src/workflow/marker.mjs', text: 'export const setAsideComment = ({ card, pull, head, digest, judges, dispatch }) => [', mentions: 3, reason: 'Receive the round, judges and maker dispatch a set-aside comment names.', line: 320 },
  { file: 'src/workflow/marker.mjs', text: 'function setAsideAt(body, { card, pull, head, digest }) {', mentions: 1, reason: 'Receive the round a set-aside comment is read at.', line: 328 },
  { file: 'src/workflow/marker.mjs', text: '  return roles !== undefined && [card, pull, head, digest].every((each, index) => String(each) === at[index]) ? { roles: roles.split(\', \'), dispatch } : undefined;', mentions: 1, reason: 'Answer a set-aside comment\'s roles and maker dispatch only at its exact round.', line: 331 },
  { file: 'src/workflow/marker.mjs', text: '  const asides = written.map((comment) => ({ comment, ...setAsideAt(comment.body, { card, pull, head, digest }) })).filter(({ roles }) => roles !== undefined).sort(oldest);', mentions: 1, reason: 'Read each writer\'s set-aside comment at the expected round.', line: 366 },
  { file: 'src/workflow/marker.mjs', text: '    answeredBy: asides.map(({ dispatch }) => dispatch),', mentions: 1, reason: 'Answer the maker dispatch each set-aside comment names.', line: 378 },
  { file: 'src/workflow/next-action.mjs', text: 'export const makerAction = (answer) => [\'dispatch\', \'continue\'].includes((answer.action === \'remove\' ? answer.following : answer).action);', mentions: 3, reason: 'Recognize maker dispatch and continuation actions, including removal follow-ons.', line: 130 },
  {"file":"src/workflow/next-action.mjs","text":"function answerFor(given, kinds, epicLabel, { roles, topic = worktreeTopic(), provisioning, outcomes = [], sink, attempt = 1, firstFailure, workspace, maker, forge, judged, directories, continuing, judgeSettled, judgeDispatch, escalate } = {}) {","mentions":4,"reason":"Receive the consumer's provisioning map for an L2 next-action decision.","line":214},
  {"file":"src/workflow/next-action.mjs","text":"  return { escalate, maker: kind?.maker, judges: kind?.judges };","mentions":2,"reason":"Name the judges of the card's kind, whom no escalation is routed to.","line":31},
  { file: 'src/workflow/next-action.mjs', text: '    && !(provisioning !== undefined && (attempt !== 1 || workspace !== undefined || outcomes.length > 0));', mentions: 1, reason: 'Avoid the early routing path once provisioning or an attempt outcome needs evaluation.', line: 105 },
  { file: 'src/workflow/next-action.mjs', text: 'const escalatedHold = (card, refusal) => routed(recoded(refusal, { action: \'escalate\', class: \'card-local\', category: \'ambiguous\', raiser: \'loop\',', mentions: 1, reason: 'Attribute an unresolved ordinary gate refusal to the scheduling loop.', line: 67 },
  { file: 'src/workflow/next-action.mjs', text: '  ...(card.forge.open.length === 1 ? { pull: card.forge.open[0].number, head: card.forge.open[0].head } : {}) }));', mentions: 1, reason: 'Carry the single open pull request and head into the escalation for the forge\'s hold.', line: 69 },
  { file: 'src/workflow/next-action.mjs', text: '      return recoded(following, { action: \'remove\', closed, following });', mentions: 3, reason: 'Select workspace removal with its recorded closure and following action.', line: 268 },
  { file: 'src/workflow/next-action.mjs', text: '    return recoded(following, { action: \'remove\', following });', mentions: 2, reason: 'Select workspace removal before the admitted following action.', line: 270 },
  { file: 'src/workflow/next-action.mjs', text: '  const { kind, answer } = kindOf(card, kinds, epicLabel);', mentions: 1, reason: 'Inspect kind selection\'s answer before choosing the card action.', line: 121 },
  { file: 'src/workflow/next-action.mjs', text: '    return within(card, kind, kinds[kind], { roles, tier: tier?.tier, topic, provisioning: provisioning ?? {}, outcomes, sink, attempt, firstFailure, workspace, maker, continuing });', mentions: 3, reason: 'Pass the declared provisioning map into L2\'s maker-work decision.', line: 125 },
  { file: 'src/workflow/next-action.mjs', text: '    const reviewed = reviewAnswer(card, kinds, epicLabel, { roles, provisioning, sink, outcomes: judged, directories });', mentions: 2, reason: 'Give a held judge decision the same consumer provisioning map.', line: 277 },
  { file: 'src/workflow/next-action.mjs', text: '  if (provisioning === undefined && maker === undefined) return removing(coded(\'work-owed\', { action: \'dispatch\', kind }, `the card is owed an attempt under its kind, ${kind}`));', mentions: 2, reason: 'Preserve the early routing answer when no provisioning or maker decision is supplied.', line: 143 },
  { file: 'src/workflow/next-action.mjs', text: '  return removing(within(card, kind, kinds[kind], { roles, tier: tier?.tier, topic, provisioning: provisioning ?? {}, outcomes, sink, attempt, firstFailure, workspace, maker }));', mentions: 3, reason: 'Build a complete maker-work answer with the declared provisioning map.', line: 144 },
  { file: 'src/workflow/next-action.mjs', text: '  if (names.length === 0) return { answer: unselected(card, epicLabel) };', mentions: 1, reason: 'Return an ignore answer for a card with no selected kind.', line: 154 },
  { file: 'src/workflow/next-action.mjs', text: '  if (names.length > 1) return { answer: coded(\'several-kinds\', { action: \'refuse\', card: card.number, reason: `selected by more than one kind: ${names.join(\', \')}` }) };', mentions: 1, reason: 'Return a refusal answer for a card selected by several kinds.', line: 155 },
  { file: 'src/workflow/next-action.mjs', text: 'function within(card, kind, declared, { roles, tier, topic, provisioning, outcomes, sink, attempt, firstFailure, workspace, maker, continuing }) {', mentions: 2, reason: 'Receive declared provisioning while evaluating a maker-work decision.', line: 204 },
  { file: 'src/workflow/next-action.mjs', text: '  const steps = selectedSteps(card, declared, provisioning);', mentions: 1, reason: 'Select configured provisioning steps for this card and kind.', line: 212 },
  { file: 'src/workflow/next-action.mjs', text: '    const failure = failed(outcome, provisioning[name], card, name);', mentions: 1, reason: 'Classify a completed configured step against its declared failure policy.', line: 218 },
  { file: 'src/workflow/next-action.mjs', text: '    if (workRequires(provisioning[name])) return failedAttempt(card, attempt, firstFailure, { step: name, ...failure, ...dispatchOf(outcome) }, sink);', mentions: 2, reason: 'Stop a maker attempt when its required configured step failed.', line: 220 },
  { file: 'src/workflow/next-action.mjs', text: '        sink.emitter({ layer: \'L2\', card: card.number }).emit(\'step.failed\', { step: name, ...failure, optional: true });', mentions: 1, reason: 'Record a failed optional configured step without withholding work.', line: 223 },
  { file: 'src/workflow/next-action.mjs', text: '  if (outcomes.length === steps.length) return coded(\'work-owed\', { action: \'dispatch\', kind, maker: makerAnswer(card, declared.maker, roles?.[declared.maker] ?? {}, tier, topicFor(topic, card.number), continuing) }, `the card is owed the work of its maker, ${declared.maker}`);', mentions: 1, reason: 'Select a maker dispatch only after every configured step has an outcome.', line: 229 },
  { file: 'src/workflow/next-action.mjs', text: '  return coded(\'work-owed\', { action: \'dispatch\', kind, step: stepAnswer(steps[outcomes.length], provisioning) }, `the card is owed its provisioning step ${steps[outcomes.length]}`);', mentions: 4, reason: 'Produce the next configured step through the shared L2 step producer.', line: 230 },
  { file: 'src/workflow/next-action.mjs', text: 'const dispatchOf = (outcome) => (outcome?.dispatch === undefined ? {} : { dispatch: outcome.dispatch });', mentions: 3, reason: 'Carry an available dispatch identity into L2 outcome details.', line: 234 },
  { file: 'src/workflow/next-action.mjs', text: 'export function stepAnswer(name, provisioning) {', mentions: 2, reason: 'Receive a declared step name and the consumer\'s provisioning map.', line: 237 },
  { file: 'src/workflow/next-action.mjs', text: '  const { run, cwd, timeout } = provisioning[name];', mentions: 2, reason: 'Read the selected step\'s run line, directory and timeout from its declaration.', line: 238 },
  { file: 'src/workflow/next-action.mjs', text: '  return { name, run, ...(cwd === undefined ? {} : { cwd }), ...(timeout === undefined ? {} : { timeout }) };', mentions: 1, reason: 'Return the configured run line and optional directory and timeout unchanged.', line: 239 },
  { file: 'src/workflow/next-action.mjs', text: '  if (first?.class !== \'environment\' || second.class !== \'environment\') return false;', mentions: 2, reason: 'Compare two recorded infrastructure failures only within the environment class.', line: 247 },
  { file: 'src/workflow/next-action.mjs', text: '  if (first.step === undefined || second.step === undefined || first.step !== second.step) return false;', mentions: 4, reason: 'Treat infrastructure failures as the same route only for the same configured step.', line: 251 },
  { file: 'src/workflow/next-action.mjs', text: '  const failure = { class: cardLocal ? \'card-local\' : out ? \'out\' : \'environment\', ...what };', mentions: 1, reason: 'Classify a failed attempt without confusing card-local and environment causes.', line: 273 },
  { file: 'src/workflow/next-action.mjs', text: '  const again = refusals.length === 0 && failure.class === \'environment\' && attempt < ATTEMPTS;', mentions: 1, reason: 'Retry an environment failure only within the declared attempt bound.', line: 275 },
  { file: 'src/workflow/next-action.mjs', text: '  const { dispatch, ...recorded } = failure;', mentions: 1, reason: 'Separate the dispatch identity from the failure details being recorded.', line: 278 },
  { file: 'src/workflow/next-action.mjs', text: '  const events = sink.emitter({ layer: \'L2\', card: card.number, ...(dispatch === undefined ? {} : { dispatch }) });', mentions: 1, reason: 'Scope failure-decision events to the card\'s dispatch identity.', line: 280 },
  { file: 'src/workflow/next-action.mjs', text: '    events.emit(\'attempt.failed\', { attempt, ...recorded });', mentions: 1, reason: 'Record the failed attempt ordinal with its original failure details.', line: 282 },
  { file: 'src/workflow/next-action.mjs', text: '    events.emit(\'attempt.decided\', { attempt, decision: refusals.length > 0 ? \'escalate\' : again ? \'again\' : hold ? \'hold\' : \'stop\', ...(hold ? { failures: [firstFailure, failure] } : {}) });', mentions: 2, reason: 'Record the retry decision for that attempt ordinal.', line: 549 },
  { file: 'src/workflow/next-action.mjs', text: '  if (refusals.length > 0) return routed(coded(\'attempt-refused\', { action: \'escalate\', class: \'card-local\', category: \'ambiguous\', raiser: \'loop\', reason: refusals.map((each) => each.reason).join(\'\\n\'), card: card.number, failure, from: \'coding\' }));', mentions: 1, reason: 'Attribute a retry-decision refusal to the scheduling loop.', line: 287 },
  { file: 'src/workflow/next-action.mjs', text: '  return again ? coded(\'attempt-again\', { action: \'again\', card: card.number, attempt: attempt + 1, failure }, why)', mentions: 1, reason: 'Increment the attempt ordinal only when retry policy admits another attempt.', line: 288 },
  { file: 'src/workflow/next-action.mjs', text: 'export function failed(outcome, step, card, name) {', mentions: 1, reason: 'Receive a configured step when classifying its execution outcome.', line: 312 },
  { file: 'src/workflow/next-action.mjs', text: '  if (timedOut) return { timeout: stepTimeout(step) };', mentions: 1, reason: 'Attribute a timed-out step to that configured step\'s timeout.', line: 319 },
  { file: 'src/workflow/next-action.mjs', text: 'export const selectedSteps = (card, kind, provisioning) => (kind.provisioning ?? [])', mentions: 2, reason: 'Read a kind\'s configured provisioning sequence.', line: 328 },
  { file: 'src/workflow/next-action.mjs', text: '  .filter((name) => provisioning[name].select?.labels.some((label) => carries(card, label)) ?? true);', mentions: 1, reason: 'Filter configured provisioning steps by their declared card-label selectors.', line: 329 },
  { file: 'src/workflow/next-action.mjs', text: '  const entries = kind.judges.map((entry) => {', mentions: 1, reason: 'Read the kind\'s configured judge entries for policy selection.', line: 384 },
  { file: 'src/workflow/next-action.mjs', text: '        `This is a continuing attempt on its open pull request #${continuing.pull}, at head \\`${continuing.head}\\`.`,', mentions: 1, reason: 'Identify the existing pull request in continuing-maker instructions.', line: 423 },
  { file: 'src/workflow/next-action.mjs', text: '        `Once your work meets every acceptance item and answers every ruling below, push your commits to \\`${line}\\`, so they reach pull request #${continuing.pull}. Open no other pull request.`,', mentions: 1, reason: 'Keep continuing-maker delivery instructions on the existing pull request.', line: 424 },
  { file: 'src/workflow/next-action.mjs', text: 'function rulings({ pull, head, markers }) {', mentions: 1, reason: 'Receive the current pull and head while composing recorded rulings.', line: 443 },
  { file: 'src/workflow/next-action.mjs', text: '    ...markers.flatMap(({ role, verdict, unmet, toSound }) => [', mentions: 1, reason: 'Render the recorded roles and verdicts in continuing-maker rulings.', line: 447 },
  { file: 'src/workflow/status-issue.mjs', text: 'const failedPart = (failure) => (failure.step !== undefined ? `step \\`${failure.step}\\``', mentions: 2, reason: 'Format the configured step named by a failure for a status issue.', line: 17 },
  { file: 'src/workflow/status-issue.mjs', text: '  : failure.maker !== undefined ? `maker \\`${failure.maker}\\`` : failure.judge !== undefined ? `judge \\`${failure.judge}\\`` : failure.workspace !== undefined ? \'workspace\' : \'dispatch\');', mentions: 1, reason: 'Describe a dispatch failure when no more specific failed work is available.', line: 18 },
  { file: 'src/workflow/status-issue.mjs', text: 'export function holdBody({ id, reason, run, hold, admission, limit: linked, trialAt }) {', mentions: 2, reason: 'Receive the recorded closing run for a hold\'s status-issue body.', line: 37 },
  { file: 'src/workflow/status-issue.mjs', text: 'export const closeFailures = ({ left = [], unread }) => [...(unread === undefined ? [] : [{ step: `read the open issues labelled ${FIXED_LABELS.status}`, why: unread }]), ...left.map(({ issue, why }) => ({ issue, why, step: issue === undefined ? \'close the status issues\' : `close the status issue #${issue}` }))];', mentions: 2, reason: 'Name each step a reset\'s close left undone: the listing of the labelled issues, or the issue left open.', line: 101 },
  { file: 'src/workflow/status-issue.mjs', text: 'export const limitReason = ({ card, role, dispatch, limit: { provider, resetsAt } }) => `card #${card}\'s role \\`${role}\\` was stopped at a usage limit of its provider \\`${provider}\\`, in dispatch ${dispatch}, and ${resetsAt === undefined ? \'its reset time is not known\' : `the limit resets at ${resetsAt}`}`;', mentions: 1, reason: 'Name the dispatch a usage limit stopped in the closer\'s reason.', line: 26 },
  { file: 'src/workflow/status-issue.mjs', text: '  const dispatches = (limit === undefined ? attempts : [hold]).map((failure) => failure?.dispatch).filter((dispatch) => dispatch !== undefined);', mentions: 1, reason: 'Collect dispatch identities from recorded failed attempts, or from a hold one dispatch caused.', line: 39 },
  { file: 'src/workflow/status-issue.mjs', text: '    `- Run: ${run}`,', mentions: 1, reason: 'Include that recorded run identifier in the hold\'s status issue.', line: 32 },
  { file: 'src/workflow/status-issue.mjs', text: '    const step = (named, act) => {', mentions: 1, reason: 'Define a local notice-operation wrapper that records partial completion.', line: 120 },
  { file: 'src/workflow/status-issue.mjs', text: '      readNewestNumber: () => step(\'read the newest number\', () => reads.readNewestNumber()),', mentions: 1, reason: 'Read the newest status-issue number through the notice-operation wrapper.', line: 135 },
  { file: 'src/workflow/status-issue.mjs', text: '      readIssue: (number) => step(`read issue #${number}`, () => reads.readIssue(number)),', mentions: 1, reason: 'Read a status issue through the notice-operation wrapper.', line: 136 },
  { file: 'src/workflow/status-issue.mjs', text: '      readPermission: (author) => step(`read ${author}\'s permission`, () => reads.readPermission(author)),', mentions: 1, reason: 'Read its author\'s permission through the notice-operation wrapper.', line: 137 },
  { file: 'src/workflow/status-issue.mjs', text: '      const issue = await step(`read issue #${number}`, () => reads.readIssue(number));', mentions: 1, reason: 'Read a followed status issue through the notice-operation wrapper.', line: 146 },
  { file: 'src/workflow/status-issue.mjs', text: '      const timeline = await step(`read issue #${number}\'s timeline`, () => reads.readIssueTimeline(number));', mentions: 1, reason: 'Read the followed issue\'s timeline through the notice-operation wrapper.', line: 148 },
  { file: 'src/workflow/status-issue.mjs', text: '        && WRITERS.includes(await step(`read ${issue.author}\'s permission`, () => reads.readPermission(issue.author))), timeline);', mentions: 1, reason: 'Check the followed issue author\'s permission through the same wrapper.', line: 220 },
  { file: 'src/workflow/status-issue.mjs', text: '      && WRITERS.includes(await step(`read ${issue.author}\'s permission`, () => reads.readPermission(issue.author))) ? holdOf(issue.body) : null);', mentions: 1, reason: 'Check a picked status issue opener\'s permission through the same wrapper.', line: 188 },
  { file: 'src/workflow/status-issue.mjs', text: '      if (!reached) await step(`comment on issue #${number}`, () => writes.postIssueComment(number, holdComment({ id: closer.id, reason: closer.reason, card: hold?.card, limit: closer.limit, trialAt })));', mentions: 1, reason: 'Comment on a reached hold-status issue through the notice-operation wrapper.', line: 180 },
  { file: 'src/workflow/status-issue.mjs', text: '      const item = (await step(\'read the board\', () => board.readItems())).find((each) => each.number === number);', mentions: 1, reason: 'Find the hold-status issue on the board through the notice-operation wrapper.', line: 165 },
  { file: 'src/workflow/status-issue.mjs', text: '        const id = item?.id ?? await step(`add issue #${number} to the board`, () => items.addIssue(number));', mentions: 1, reason: 'Add an absent status issue to the board through the notice-operation wrapper.', line: 167 },
  { file: 'src/workflow/status-issue.mjs', text: '        await step(`move issue #${number} to Owner`, () => items.moveItem(id, columns.owner));', mentions: 1, reason: 'Move that status issue to Owner through the notice-operation wrapper.', line: 168 },
  { file: 'src/workflow/status-issue.mjs', text: '        return { failed: { step: at, cause: causeOf(failure), made, ...(unrecorded === undefined ? {} : { unrecorded }) } };', mentions: 1, reason: 'Report partial notice completion with the failed operation and any unrecorded events.', line: 182 },
  { file: 'src/workflow/status-issue.mjs', text: '      const failed = { step: at, cause: causeOf(failure) };', mentions: 1, reason: 'Preserve the current notice operation when returning its failure.', line: 184 },
  { file: 'src/workflow/status-issue.mjs', text: '        if (isStatus(await step(`read issue #${other}`, () => reads.readIssue(other)))) {', mentions: 1, reason: 'Check an existing candidate status issue through the notice-operation wrapper.', line: 199 },
  { file: 'src/workflow/status-issue.mjs', text: '      number ??= (await step(`read the open issues labelled ${status}`, () => reads.readLabelledIssues(status)))[0];', mentions: 1, reason: 'Read the open labelled status issue through the notice-operation wrapper.', line: 204 },
  { file: 'src/workflow/status-issue.mjs', text: '        const timeline = closer.limit?.trial === true ? await step(`read issue #${number}\'s timeline`, () => reads.readIssueTimeline(number)) : undefined;', mentions: 1, reason: 'Read the selected status issue\'s timeline through the notice-operation wrapper, for a trial\'s refusal, which may be linked without a comment.', line: 264 },
  { file: 'src/workflow/status-issue.mjs', text: '        const leans = quiet ? latestNotice(status, await opener(await step(`read issue #${number}`, () => reads.readIssue(number))), timeline) : null;', mentions: 1, reason: 'Read the picked status issue\'s opening before a quiet trial refusal is attached beside its latest notice.', line: 286 },
  { file: 'src/workflow/status-issue.mjs', text: '        if (leans === null) await step(`comment on issue #${number}`, () => writes.postIssueComment(number, holdComment({ id: closer.id, reason: closer.reason, card: hold?.card, limit: closer.limit, trialAt })));', mentions: 1, reason: 'Comment on the selected status issue through the notice-operation wrapper.', line: 288 },
  { file: 'src/workflow/status-issue.mjs', text: '        yield* renamed(\'after\', await step(\'read the newest number\', () => reads.readNewestNumber()));', mentions: 1, reason: 'Verify the newest number after writing a status issue through the same wrapper.', line: 209 },
  { file: 'src/workflow/status-issue.mjs', text: '        number = await step(\'open the status issue\', () => writes.openIssue(TITLE, holdBody({ id: closer.id, reason: closer.reason, run: closer.run, hold, admission, limit: closer.limit, trialAt }), status));', mentions: 4, reason: 'Open the hold-status issue with its recorded closing run and track its operation.', line: 284 },
  { file: 'src/workflow/transitions.mjs', text: '  return limit === undefined ? undefined : { action: \'hold\', card: card.number, role, dispatch: outcome.dispatch, limit };', mentions: 3, reason: 'Name the dispatch a usage limit stopped in L2\'s hold answer.', line: 36 },
  { file: 'src/workflow/transitions.mjs', text: '  roleReads = (card, dispatch) => repositoryReads({ ...config.board, repo: config.repo }, { send, emitter: sink.emitter({ layer: \'L0\', card, dispatch: dispatch ?? null }) }),', mentions: 1, reason: 'Scope role-specific forge reads to the role dispatch identity.', line: 80 },
  { file: 'src/workflow/transitions.mjs', text: '  cardReads = (card, dispatch) => reads ?? repositoryReads({ ...config.board, repo: config.repo }, { send, emitter: sink.emitter({ layer: \'L0\', card, dispatch }) }),', mentions: 1, reason: 'Scope card-specific forge reads to their dispatch identity.', line: 82 },
  { file: 'src/workflow/transitions.mjs', text: '    const context = cause === \'escalated\' || cause === \'created\' ? { dispatch: null } : given;', mentions: 1, reason: 'Record owner-created or escalated facts without a role dispatch identity.', line: 118 },
  { file: 'src/workflow/transitions.mjs', text: '        history = await cardReads(card.number, context.dispatch).readIssueHistory(card.number);', mentions: 1, reason: 'Read card history through the current action\'s dispatch context.', line: 137 },
  { file: 'src/workflow/transitions.mjs', text: '      category: next.category, reason: next.reason, raiser: next.raiser ?? \'loop\',', mentions: 1, reason: 'Attribute an owner escalation to the policy\'s raiser or the scheduling loop.', line: 195 },
  {"file":"src/workflow/transitions.mjs","text":"      ...Object.fromEntries(['class', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused', 'destination', 'route', 'reads', 'elapsedMs'].filter((key) => next[key] !== undefined).map((key) => [key, next[key]])),","mentions":2,"reason":"Carry an available verified workspace tip into owner escalation evidence.","line":197},
  { file: 'src/workflow/transitions.mjs', text: '      sink.emitter({ layer: \'L2\', card: card.number, dispatch: next.dispatch ?? null }).emit(\'review.escalate\', evidence);', mentions: 2, reason: 'Record a review escalation under the action\'s dispatch identity.', line: 200 },
  { file: 'src/workflow/transitions.mjs', text: '        const what = `clock trigger ${name} at ${new Date(occurrence).toISOString()} opened issue #${refusal.made.answer}: ${refusal.message}`;', mentions: 1, reason: 'Describe the issue the clock-trigger write actually created before recording failed.', line: 242 },
  { file: 'src/workflow/transitions.mjs', text: '        throw Object.assign(refusal.unrecorded === undefined ? new Error(what, { cause: refusal }) : madeUnrecorded(what, refusal), { issue: refusal.made.answer });', mentions: 1, reason: 'Retain that created issue number with its unrecorded-write failure.', line: 243 },
  { file: 'src/workflow/transitions.mjs', text: '      note(card, \'merge.decided\', { pull: next.pull, head: next.head, digest: next.digest, judges: next.verdicts });', mentions: 3, reason: 'Record the judge verdicts used for the selected merge decision.', line: 327 },
  { file: 'src/workflow/transitions.mjs', text: '      const answer = await repositoryFor(card).mergePullRequest(next.pull, next.head);', mentions: 1, reason: 'Merge the selected pull request only at its expected head.', line: 328 },
  { file: 'src/workflow/transitions.mjs', text: '        if (again.action === \'merge\' && again.pull === next.pull && again.head === next.head) {', mentions: 2, reason: 'Escalate only where the read after a refused merge still answers that pull request.', line: 386 },
  { file: 'src/workflow/transitions.mjs', text: '          return changed.escalated(card, ownerEscalation({ pull: next.pull, head: next.head }, { category: \'ambiguous\', reason: refusedMerge(next, answer.said) }));', mentions: 2, reason: 'Name the refused pull request in its escalation.', line: 387 },
  { file: 'src/workflow/transitions.mjs', text: 'const refusedMerge = ({ pull, head }, said) => `The forge refused to merge pull request #${pull} at head ${head}, and Rigger still finds it ready to merge. The forge said:\\n\\n${said}\\n\\nRigger asks for the merge again once the owner removes the label ${FIXED_LABELS.escalated}.`;', mentions: 1, reason: 'Name the refused pull request and quote the forge in the escalation\'s reason.', line: 645 },
  { file: 'src/workflow/transitions.mjs', text: '        mergeable = await cardReads(card.number).readMergeable(next.pull);', mentions: 1, reason: 'Read the selected pull request\'s mergeability after a merge refusal.', line: 347 },
  { file: 'src/workflow/transitions.mjs', text: '        throw new Error(`card #${card.number}\'s merge of pull request #${next.pull} was refused, and L2 could not read its mergeability: ${failure.message}`, { cause: failure });', mentions: 1, reason: 'Describe an unreadable mergeability result for the refused pull request.', line: 349 },
  { file: 'src/workflow/transitions.mjs', text: '      if (next.comment !== undefined) await posted(`pull request #${next.pull}`, () => writes.postComment(next.pull, next.comment));', mentions: 2, reason: 'Post a returned-work instruction to the selected pull request.', line: 379 },
  { file: 'src/workflow/transitions.mjs', text: '      if (next.issue !== undefined) await posted(`its issue, for pull request #${next.pull}`, () => writes.postIssueComment(card.number, next.issue));', mentions: 1, reason: 'Post the return on the card\'s issue, naming the selected pull request.', line: 380 },
  { file: 'src/workflow/transitions.mjs', text: '      const writes = repositoryWrites ?? repositoryWriteSide({ repo: config.repo }, { send, emitter: sink.emitter({ layer: \'L0\', card: card.number, dispatch: next.dispatch ?? null }) });', mentions: 2, reason: 'Scope an escalation\'s repository writes to its dispatch identity.', line: 373 },
  { file: 'src/workflow/transitions.mjs', text: '        note(card, \'escalation.route-refused\', { reason }, { dispatch: next.dispatch ?? null });', mentions: 2, reason: 'Record a refused escalation route under that same dispatch identity.', line: 379 },
  { file: 'src/workflow/transitions.mjs', text: '      return { ...next, action: \'dispatch\', role: { role: name, agent: declared.agent, provider, tier, timeout: roleTimeout(declared), ...escalationRoleInstruction(card, next) } };', mentions: 1, reason: 'Select the admitted escalation role as a new dispatch action.', line: 382 },
  { file: 'src/workflow/transitions.mjs', text: '    roleSettled: async (card, next, outcome, { dispatch, firstFailure } = {}) => {', mentions: 1, reason: 'Receive an escalation role\'s settled outcome and dispatch identity.', line: 386 },
  { file: 'src/workflow/transitions.mjs', text: '      if (outcome.status === \'rejected\' && [WORKSPACE_REFUSED, SCRATCH_REFUSED].includes(outcome.reason?.code)) return ownerEscalation(next, { class: \'card-local\', category: \'ambiguous\', reason: outcome.reason.message, dispatch });', mentions: 1, reason: 'Carry the failed escalation-role identity into a directory-refusal escalation.', line: 387 },
  { file: 'src/workflow/transitions.mjs', text: '        return ownerEscalation(next, { class: \'environment\', category: \'ambiguous\', reason: `role ${next.destination} did not start twice: ${firstFailure.reason.message}; ${outcome.reason.message}`, dispatch });', mentions: 2, reason: 'Escalate a destination role that failed to start twice as an environment failure.', line: 390 },
  { file: 'src/workflow/transitions.mjs', text: '      const { pull: priorPull, head: priorHead, ...route } = next;', mentions: 1, reason: 'Separate the prior pull request and head from escalation routing fields.', line: 397 },
  { file: 'src/workflow/transitions.mjs', text: '      const current = facts === undefined ? next : { ...route, ...(facts.open.length === 1 ? { pull: facts.open[0].number, head: facts.open[0].head } : {}) };', mentions: 1, reason: 'Carry the single current pull request and head into the escalation route.', line: 398 },
  { file: 'src/workflow/transitions.mjs', text: '      const note = said.status === \'rejected\' ? { category: \'ambiguous\', reason: `role ${next.destination} exited ${outcome.value.exit}, and its card\'s issue comments could not be read, so any escalation note it left there is not given here: ${said.reason.message}`, dispatch }', mentions: 1, reason: 'Carry the escalation-role identity into the escalation of a role whose card\'s issue comments cannot be read.', line: 397 },
  { file: 'src/workflow/transitions.mjs', text: '      const ended = note ?? (outcome.value.exit === 0 ? undefined : { category: \'ambiguous\', reason: `role ${next.destination} exited ${outcome.value.exit}`, dispatch });', mentions: 1, reason: 'Carry the escalation-role identity into a nonzero-exit escalation.', line: 400 },
  {"file":"src/workflow/transitions.mjs","text":"      const column = facts.open.length === 1 && next.loopCause !== LOOP_CAUSES.judge ? await change(card, 'returned', {}, { dispatch: dispatch ?? null }) : undefined;","mentions":1,"reason":"Return the card using the recorded role dispatch identity.","line":610},
  {"file":"src/workflow/transitions.mjs","text":"        const [read] = await Promise.allSettled([cardReads(card.number, next.dispatch ?? null).readIssueComments(card.number)]);","mentions":1,"reason":"Read the card's issue comments under the dispatch the escalation records.","line":570},
  { file: 'src/workflow/transitions.mjs', text: '      const writes = repositoryWrites ?? repositoryWriteSide({ repo: config.repo }, { send, emitter: sink.emitter({ layer: \'L0\', card: card.number, dispatch: null }) });', mentions: 1, reason: 'Prepare repository writes without inventing a role dispatch identity.', line: 411 },
  {"file":"src/workflow/transitions.mjs","text":"    settled: async (card, outcome, { dispatch, continuing = false, noClock = false, startHead, startBody, rulings = [], expectedHead, tipFailure, tip, tipUnread, workspace, left, lastForgeHead, setAsidePosted, last = false, reads: readCount, elapsedMs, placed = () => {} } = {}) => {","mentions":2,"reason":"Receive the maker outcome with its dispatch and continuing-work context.","line":626},
  { file: 'src/workflow/transitions.mjs', text: '        if (outcome.reason?.code === NOT_STARTED) note(card, \'maker.failed\', { class: \'environment\', reason: outcome.reason.message }, { dispatch });', mentions: 2, reason: 'Record a maker startup failure in the environment class.', line: 474 },
  { file: 'src/workflow/transitions.mjs', text: '        return { ...answer, destination: escalationDestination({ ...answer, escalate: config.escalate, maker: kinds[kind]?.maker, judges: kinds[kind]?.judges, comments }) };', mentions: 2, reason: 'Route an escalation with the configured kind\'s maker and judge panel.', line: 502 },
  { file: 'src/workflow/transitions.mjs', text: '      if (tipFailure !== undefined) withheld(card, `card #${card.number}\'s maker exited 0, but L1 could not read the tip of its line of work in the workspace: ${tipFailure.message}`, undefined, {}, { dispatch });', mentions: 1, reason: 'Report an unreadable workspace tip under the maker dispatch identity.', line: 510 },
  { file: 'src/workflow/transitions.mjs', text: '        }, { dispatch });', mentions: 1, reason: 'Carry the maker dispatch identity while refusing an incomplete delivery lookup.', line: 523 },
  { file: 'src/workflow/transitions.mjs', text: '      if (open.length === 0) withheld(card, `its maker exited 0, and the forge holds no open pull request from its line of work ${line}`, facts, observed, { dispatch });', mentions: 1, reason: 'Refuse an empty delivery lookup under its maker dispatch identity.', line: 534 },
  { file: 'src/workflow/transitions.mjs', text: '      if (open.length > 1) withheld(card, `its maker exited 0, and the forge holds more than one open pull request from its line of work ${line}: ${open.map((pull) => `#${pull.number}`).join(\', \')}`, facts, observed, { dispatch });', mentions: 1, reason: 'Refuse multiple deliveries under the same maker dispatch identity.', line: 535 },
  { file: 'src/workflow/transitions.mjs', text: '        withheld(card, `card #${card.number}\'s maker exited 0 at head ${expectedHead}, but the forge last showed pull request #${open[0].number} at head ${open[0].head}`, facts, observed, { dispatch });', mentions: 1, reason: 'Record the mismatching delivered head under its maker dispatch identity.', line: 538 },
  { file: 'src/workflow/transitions.mjs', text: '          category: \'ambiguous\', pull: open[0].number, head: open[0].head, dispatch,', mentions: 2, reason: 'Carry the maker dispatch identity into a delivery-head escalation.', line: 542 },
  { file: 'src/workflow/transitions.mjs', text: '      placed(await change(card, \'returned\', observed, { dispatch }));', mentions: 1, reason: 'Return the card after recording the maker\'s placement result.', line: 547 },
  { file: 'src/workflow/transitions.mjs', text: 'function standingRuling({ role, verdict, toSound, unmet }) {', mentions: 1, reason: 'Receive the recorded verdict when rendering a standing owner ruling.', line: 566 },
  { file: 'src/workflow/transitions.mjs', text: '  const ids = (event, held = () => true) => new Set(own.filter((each) => each.event === event && held(each)).map((each) => each.dispatch));', mentions: 1, reason: 'Collect the dispatches that recorded one event.', line: 690 },
  { file: 'src/workflow/transitions.mjs', text: '  const makers = ids(\'dispatch\', (each) => each.role !== undefined && each.attempt !== undefined);', mentions: 2, reason: 'Tell the card\'s maker dispatches from its other ones by the event record.', line: 692 },
  { file: 'src/workflow/transitions.mjs', text: '    if (each.event === \'dispatch.start\' && makers.has(each.dispatch) && !unstarted.has(each.dispatch)) {', mentions: 2, reason: 'Read each start of a maker that ran, in the record\'s order.', line: 699 },
  {"file":"src/workflow/transitions.mjs","text":"function deliveredNothing(card, line, held, { dispatch, tip, tipUnread, workspace, left, result }, route) {","mentions":3,"reason":"Receive the failed-delivery evidence and its maker dispatch identity.","line":901},
  {"file":"src/workflow/transitions.mjs","text":"    action: 'escalate', raiser: 'loop', loopCause: LOOP_CAUSES.nothing, category: 'ambiguous', dispatch, line,","mentions":2,"reason":"Carry that dispatch identity and the loop's cause in the delivery-failure escalation.","line":889},
  { file: 'src/workflow/transitions.mjs', text: '    ...(workspace === undefined ? {} : { workspace, ...(tipUnread === undefined ? { tip } : { tipUnread: tipUnread.message }) }),', mentions: 1, reason: 'Carry a readable tip or its read refusal into failed-delivery evidence.', line: 580 },
  { file: 'src/workflow/transitions.mjs', text: '  const answer = { ...next, ...fields, action: \'escalate\', raiser: \'loop\', route: next.destination };', mentions: 1, reason: 'Attribute a returned escalation decision to the scheduling loop.', line: 586 },
  { file: 'src/workflow/transitions.mjs', text: '      const { waits, failure } = await shownAfter(card, next.setAside, cardReads(card.number, next.setAside.dispatch), true);', mentions: 1, reason: 'Read the comments under the maker dispatch of the set-aside comment to finish.', line: 212 },
  { file: 'src/workflow/transitions.mjs', text: '    const what = `card #${card.number}\'s set-aside comment on pull request #${aside.pull}`;', mentions: 1, reason: 'Name the pull request in a refused set-aside comment\'s failure.', line: 223 },
  { file: 'src/workflow/transitions.mjs', text: '      await repositoryFor(card).postComment(aside.pull, setAsideComment(aside));', mentions: 1, reason: 'Post the set-aside comment through the reviewed repository write.', line: 225 },
  { file: 'src/workflow/transitions.mjs', text: '    if (comments.status !== \'fulfilled\') return `pull request #${aside.pull}\'s comments could not be read: ${comments.reason?.message}`;', mentions: 1, reason: 'Name the pull request whose comments could not be read.', line: 234 },
  { file: 'src/workflow/transitions.mjs', text: '    return readMarkers(comments.value, { ...aside, count: 0 }).answeredBy.includes(aside.dispatch) ? undefined : `pull request #${aside.pull} does not show its set-aside comment yet`;', mentions: 2, reason: 'Find the maker\'s set-aside comment among those a read shows.', line: 235 },
  { file: 'src/workflow/transitions.mjs', text: '    const [comments] = await Promise.allSettled([reading.readComments(aside.pull)]);', mentions: 1, reason: 'Read once the pull request a set-aside comment was posted on.', line: 255 },
  { file: 'src/workflow/transitions.mjs', text: '      && [\'head\', \'digest\'].every((key) => event[key] === round[key])).map(({ dispatch }) => dispatch);', mentions: 1, reason: 'Read each recorded description answer\'s maker at the same round.', line: 248 },
  { file: 'src/workflow/transitions.mjs', text: '    return events.some((event, at) => at > answerAt && event.layer === \'L1\' && event.event === \'dispatch.end\' && makers.includes(event.dispatch));', mentions: 1, reason: 'Find an earlier maker\'s recorded end after the owner\'s answer.', line: 255 },
  { file: 'src/workflow/transitions.mjs', text: '  const description = async (card, reading, { facts, head, startBody, dispatch, setAsidePosted, last }) => {', mentions: 1, reason: 'Receive the settling maker\'s dispatch while its description is compared.', line: 271 },
  { file: 'src/workflow/transitions.mjs', text: '    const round = { card: card.number, pull, head, digest: acceptanceDigest(card.body), dispatch };', mentions: 2, reason: 'Build the description answer\'s round and maker dispatch.', line: 273 },
  { file: 'src/workflow/transitions.mjs', text: '    const aside = { ...round, judges: config.kinds[kind].judges.map(judgeRole) };', mentions: 2, reason: 'Name each judge of the card\'s kind for the set-aside comment.', line: 288 },
  { file: 'src/workflow/transitions.mjs', text: '      note(card, \'review.described\', { pull, head, digest: round.digest, judges: aside.judges }, { dispatch });', mentions: 4, reason: 'Record the description answer\'s pull request and judges under its maker\'s dispatch.', line: 295 },
  { file: 'src/workflow/transitions.mjs', text: '        const described = await description(card, reading, { facts, head: startHead, startBody, dispatch, setAsidePosted, last });', mentions: 1, reason: 'Ask what the settling maker did to the description.', line: 701 },
  { file: 'src/workflow/transitions.mjs', text: '          withheld(card, described.waits, facts, observed, { dispatch });', mentions: 1, reason: 'Record a description answer left unfinished under its maker\'s dispatch.', line: 704 },
  {"file":"src/workflow/transitions.mjs","text":"      const delivery = { dispatch, tip, tipUnread, workspace, left, result: outcome.value };","mentions":3,"reason":"Gather what an escalation for a maker that delivered nothing names.","line":749},
  { file: 'src/workflow/next-action.mjs', text: '  if (judgeDispatch !== undefined) return routed(preparedJudge(card, kinds, epicLabel, judgeDispatch, { roles, provisioning, sink }));', mentions: 1, reason: 'Forward the selected provisioning declarations to L2\'s prompt preparation.', line: 106 },
  { file: 'src/workflow/next-action.mjs', text: '  if (described === undefined || described.pull !== open.number || described.head !== open.head) return undefined;', mentions: 1, reason: 'Match an unfinished description answer to the open pull request.', line: 332 },
  { file: 'src/workflow/next-action.mjs', text: '  const { pull, head, digest, judges, dispatch } = described;', mentions: 3, reason: 'Read the recorded round, judges and maker dispatch of a description answer.', line: 335 },
  { file: 'src/workflow/next-action.mjs', text: '  const setAside = { card: card.number, pull, head, digest, judges, dispatch };', mentions: 3, reason: 'Build the set-aside comment\'s round from its recorded event.', line: 336 },
  { file: 'src/workflow/judges.mjs', text: '  if (limit === undefined || Buffer.byteLength(full.instruction + full.evidence, \'utf8\') <= limit) return coded(\'judges-owed\', { action: \'judge\', judges: [full] }, owing([judge.role]));', mentions: 1, reason: 'Select the judge role answer whose evidence satisfies its provider\'s prompt bound.', line: 23 },
  { file: 'src/workflow/judges.mjs', text: '  const { judges, ...next } = judgeAnswer({ ...card, forge: { ...card.forge, diff: { status: \'fulfilled\', value: diff } } }, kinds, epicLabel, options);', mentions: 1, reason: 'Select the judge role answer whose evidence satisfies its provider\'s prompt bound.', line: 26 },
  { file: 'src/workflow/judges.mjs', text: '    action: \'escalate\', category: \'ambiguous\', raiser: \'loop\', pull: judge.facts.pull, head: judge.facts.head, from: card.forge.stage,', mentions: 3, reason: 'Return a loop-raised escalation with the pull request under review.', line: 29 },
  { file: 'src/workflow/judges.mjs', text: '  return coded(\'judges-owed\', { ...next, judges: [bounded] }, owing([judge.role]));', mentions: 1, reason: 'Select the judge role answer whose evidence satisfies its provider\'s prompt bound.', line: 32 },
  { file: 'src/workflow/judges.mjs', text: '  const { role, facts: { pull, head, revision: digest } } = judge;', mentions: 1, reason: 'Read the dispatched pull request and revision from L2\'s selected judge facts.', line: 110 },
  { file: 'src/workflow/judges.mjs', text: '  const round = { card: card.number, pull, head, digest, count: acceptanceItems(card.body).length };', mentions: 1, reason: 'Read settlement markers at the dispatched pull request and acceptance pair.', line: 111 },
  { file: 'src/workflow/judges.mjs', text: '    record(sink, card, \'judge.failed\', { role, pull, head, digest,', mentions: 1, reason: 'Record the failed judge under its original pull request and dispatched revision.', line: 117 },
  { file: 'src/workflow/judges.mjs', text: '    `judge ${role}\'s dispatch failed`, outcome.dispatch);', mentions: 1, reason: 'Stamp the judge failure with the ended dispatch identity.', line: 119 },
  { file: 'src/workflow/judges.mjs', text: '      && event.provider === judge.provider && !event.edited && event.verdict !== null && event.reason === undefined));', mentions: 1, reason: 'Count only a readable verdict on the required provider as a failure reset.', line: 124 },
  {"file":"src/workflow/judges.mjs","text":"    if (failures.length > 0) return coded('judge-failed-twice', { action: 'escalate', category: 'ambiguous', raiser: 'loop', loopCause: LOOP_CAUSES.judge, pull, head,","mentions":2,"reason":"Return a loop-raised escalation with the pull request under review.","line":156},
  { file: 'src/workflow/judges.mjs', text: '    const ids = failures.length > 0 ? [failures.at(-1).dispatch, outcome.dispatch] : [];', mentions: 2, reason: 'Name both recorded dispatch identities in the bounded judge escalation.', line: 132 },
  { file: 'src/workflow/escalation.mjs', text: 'const makerDispatched = (event) => event.layer === \'L3\' && event.event === \'dispatch\' && event.role !== undefined && event.attempt !== undefined;', mentions: 2, reason: 'Recognise a recorded maker dispatch, which an unfinished escalation is not retried past.', line: 256 },
  { file: 'src/workflow/escalation.mjs', text: '  const past = (event) => (event.layer === \'L3\' && event.event === \'dispatch\' && event.role !== undefined) || (event.layer === \'L2\' && [\'review.escalate\', \'transition\'].includes(event.event));', mentions: 1, reason: 'Recognise a recorded maker or judge dispatch, which an unfinished description answer is not finished over.', line: 308 },
  { file: 'src/workflow/escalation.mjs', text: '  if (escalation.raiser !== \'loop\') return false;', mentions: 1, reason: 'Recognise only a loop-raised escalation as a judge-failure escalation to retry.', line: 265 },
  { file: 'src/workflow/escalation.mjs', text: 'const forLineHeld = ({ raiser, class: kind, line, reason }) => raiser === \'loop\' && kind === \'card-local\' && line !== undefined && String(reason).startsWith(\'the forge holds \');', mentions: 1, reason: 'Recognise a loop-raised hold on a line of work, which each pull answers afresh.', line: 273 },
  { file: 'src/scheduling/loop.mjs', text: "      const escalation = ask({ directories: Object.fromEntries(escalating.map(({ role, outcome }) => [role, outcome])), judged: Object.fromEntries(settled.map((each, at) => [answer.judges[at].role, { decision: each.status === 'fulfilled' ? each.value.decision : undefined }])) });", mentions: 3, reason: 'Hand L2 both refused directories and settled panel decisions before writing its escalation.', line: 1688 },
  {"file":"src/workflow/escalation.mjs","text":"const REPEATED = ['category', 'reason', 'raiser', 'class', 'item', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused', 'route', 'reads', 'elapsedMs', 'dispatch'];","mentions":3,"reason":"Name the recorded fields a retried escalation carries, its pull request and dispatch among them.","line":276},
  { file: 'src/scheduling/loop.mjs', text: '      if (settled.value?.open !== undefined) await emptied(card, { dispatch, head: settled.value.open[0].head, provider: answer.maker.provider });', mentions: 1, reason: 'Hand the emptying of a workspace the dispatch whose settle finished with it.', line: 1322 },
  { file: 'src/scheduling/loop.mjs', text: '    if (decision.finished) await emptied(card, { role, dispatch: id });', mentions: 1, reason: 'Hand the emptying of a judge\'s directory the dispatch whose settle finished with it.', line: 1430 },
  { file: 'src/scheduling/loop.mjs', text: '          answer = { ...answer, maker: await l2.composed(card, answer.maker, makerId, continuing?.head ?? card.head, continuing?.pull, { kept: sets, continued: resuming }) };', mentions: 1, reason: 'Hand L2 the pull request a continuing maker starts from.', line: 1166 },
  { file: 'src/workflow/facts.mjs', text: '      const [comments] = await Promise.allSettled([reads.readComments(judge.facts.pull)]);', mentions: 1, reason: 'Read the dispatched judge\'s original pull request comments once at settlement.', line: 77 },
  { file: 'src/workflow/facts.mjs', text: '      const next = nextAction(given, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED });', mentions: 2, reason: 'Give the decision that says whether to read the owner\'s answer the consumer\'s provisioning map.', line: 243 },
  { file: 'src/workflow/facts.mjs', text: '    return nextAction(card, config.kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, sink: UNRECORDED }).code;', mentions: 2, reason: 'Give the decision whose code says whether to read the issue\'s comments the consumer\'s provisioning map.', line: 262 },
  {"file":"src/substrate/process.mjs","text":"import { once } from 'node:events';","mentions":1,"line":8,"reason":"Import the independent node:events promise helper, not the CLI once wrapper."},
  {"file":"src/substrate/process.mjs","text":"export const PS = realHost.ps;","mentions":2,"line":27,"reason":"Export the real host's process-table program as the default reader."},
  {"file":"src/substrate/process.mjs","text":"const PS_ENV = { LC_ALL: 'C.UTF-8', TZ: 'UTC0' };","mentions":1,"line":33,"reason":"Fix local process-table reads to the declared locale and time zone."},
  {"file":"src/substrate/process.mjs","text":"function scan(host, dispatches) {","mentions":1,"line":187,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    serviceTracker(host);","mentions":1,"line":193,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function nextScan(call) {","mentions":1,"line":204,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    serviceTracker(call.host);","mentions":1,"line":206,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function serviceTracker(host) {","mentions":1,"line":205,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  if (tracker.reading) return;","mentions":1,"line":207,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    tracker.reading = true;","mentions":1,"line":210,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"      await reading(tracking(serving, host), host.ps, serving[0]?.readTimeout ?? READ_TIMEOUT, undefined, serving[0]?.trace, host);","mentions":2,"line":214,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"      tracker.reading = false;","mentions":1,"line":215,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"      serviceTracker(host);","mentions":1,"line":217,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"      return scan(host);","mentions":1,"line":222,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"export function atExit(step) {","mentions":1,"line":337,"reason":"Register a local cleanup callback for engine exit."},
  {"file":"src/substrate/process.mjs","text":"  steps.push(step);","mentions":1,"line":338,"reason":"Retain the registered cleanup callback for exit processing."},
  {"file":"src/substrate/process.mjs","text":"  const onSignal = receiveSignal.bind(null, host);","mentions":1,"line":358,"reason":"Bind the reviewed handled-signal entry point to its ending source."},
  {"file":"src/substrate/process.mjs","text":"  if (ending === realHost.ending) process.on('exit', cleanup.bind(null, ending));","mentions":1,"line":360,"reason":"Register the reviewed containment cleanup on engine exit."},
  {"file":"src/substrate/process.mjs","text":"  else ending.on('exit', cleanup.bind(null, ending));","mentions":1,"line":361,"reason":"Register the reviewed containment cleanup on engine exit."},
  {"file":"src/substrate/process.mjs","text":"function receiveSignal(host, name) {","mentions":1,"line":387,"reason":"Declare the signal entry point that performs recorded exit cleanup."},
  {"file":"src/substrate/process.mjs","text":"  cleanup(ending);","mentions":1,"line":390,"reason":"Perform containment cleanup before restoring the engine's signal handling.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  if (ending.listenerCount(name) === 0) host.signal(host.pid(), name);","mentions":1,"line":392,"reason":"Restore default signal behavior by signalling the local engine only when no listener remains.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function cleanup(ending) {","mentions":1,"line":414,"reason":"Declare the synchronous exit-containment wrapper."},
  {"file":"src/substrate/process.mjs","text":"    if (host.ending === ending) host.killChild(read, 'SIGKILL');","mentions":1,"line":416,"reason":"End active local reader children during synchronous engine cleanup.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"      ended.push([group, call, call.contained ? {} : now - began < EXIT_CARE_BOUND ? endedNow(group, call) : killedBare(group, call)]);","mentions":1,"line":430,"reason":"Collect bounded synchronous containment results for each exiting dispatch.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  if (ending === realHost.ending) for (const step of steps) attempt(step);","mentions":2,"line":440,"reason":"Attempt each registered cleanup callback on engine exit."},
  {"file":"src/substrate/process.mjs","text":"function killedBare(group, { kill }) {","mentions":1,"line":440,"reason":"Receive the dispatch's signal operation for a group left outside the exit-care bound."},
  {"file":"src/substrate/process.mjs","text":"function attempt(step) {","mentions":1,"line":477,"reason":"Define the cleanup-callback refusal boundary."},
  {"file":"src/substrate/process.mjs","text":"    step();","mentions":1,"line":479,"reason":"Execute the selected local cleanup callback within that refusal boundary."},
  {"file":"src/substrate/process.mjs","text":"const SIGNAL = realHost.signal;","mentions":1,"line":525,"reason":"Take the real host's local signal operation as the default containment signal."},
  {"file":"src/substrate/process.mjs","text":"async function ended(group, { ps, readTimeout, kill, host }, bound, listed) {","mentions":3,"line":570,"reason":"Receive the process-table reader for group-exit confirmation."},
  {"file":"src/substrate/process.mjs","text":"      rows = rowsOf(await run(ps, ['-g', String(group), '-o', 'pid=,stat='], readTimeout, readTimeout, host));","mentions":2,"line":590,"reason":"Read the local process group's membership through the bounded process reader.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    return { named: [...named, ...late], left, listed };","mentions":1,"line":741,"reason":"Return the observed membership list with a group's census result."},
  {"file":"src/substrate/process.mjs","text":"      const lines = yield* column('command');","mentions":1,"line":932,"reason":"Read the local lsof command column for the directory census."},
  {"file":"src/substrate/process.mjs","text":"      const commands = yield* column('command');","mentions":1,"line":934,"reason":"Read the second command column needed to validate the lsof census separator."},
  {"file":"src/substrate/process.mjs","text":"async function reading(looks, ps, timeout, deadline, trace, host = realHost) {","mentions":2,"line":1014,"reason":"Receive the process-table program for asynchronous generator reads."},
  {"file":"src/substrate/process.mjs","text":"        printed = await run(...toolOf(look.value, ps), deadline - host.clock.now(), timeout, host);","mentions":2,"line":1029,"reason":"Execute the chosen local ps or lsof read within its remaining deadline.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"const toolOf = (read, ps) => (Array.isArray(read) ? [ps, read] : [read.tool, read.args]);","mentions":3,"line":1043,"reason":"Choose the default process-table program or the generator's explicitly named local tool."},
  {"file":"src/substrate/process.mjs","text":"function readingNow(looks, ps, timeout, deadline, now = realHost.clock.now, spawn = realHost.spawnSync) {","mentions":4,"line":1046,"reason":"Accept a synchronous local process-table starter for bounded read retries."},
  {"file":"src/substrate/process.mjs","text":"      printed = runNow(...toolOf(look.value, ps), deadline - now(), timeout, now, spawn);","mentions":3,"line":1056,"reason":"Forward that synchronous starter into the bounded local read.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"const exited = (tool, args, status) => new Error(`${tool} ${args.join(' ')} ended with ${status}`);","mentions":2,"line":1088,"reason":"Describe a failed local read by its program, arguments and exit status."},
  { file: 'src/substrate/process.mjs', text: 'export async function commandLines(host = realHost) {', mentions: 1, reason: 'Declare the read of the command lines of the user\'s processes.', line: 2531 },
  { file: 'src/substrate/process.mjs', text: '  const printed = await run(host.ps, [\'-A\', \'-ww\', \'-o\', \'pid=,ruid=,command=\'], READ_TIMEOUT, READ_TIMEOUT, host);', mentions: 2, reason: 'Read every process\'s command line through the bounded ps read.', line: 2532, programs: ['/bin/ps', 'src/substrate/process-table.sh'] },
  { file: 'src/substrate/process.mjs', text: 'export async function commandName(pid, host = realHost) {', mentions: 1, reason: 'Declare the read of one process\'s command name.', line: 2548 },
  { file: 'src/substrate/process.mjs', text: '  return (await run(host.ps, [\'-ww\', \'-p\', String(pid), \'-o\', \'comm=\'], READ_TIMEOUT, READ_TIMEOUT, host)).trimEnd();', mentions: 2, reason: 'Read one process\'s command name through the bounded ps read.', line: 2549, programs: ['/bin/ps', 'src/substrate/process-table.sh'] },
  {"file":"src/substrate/process.mjs","text":"function run(ps, args, remaining, timeout, host = realHost) {","mentions":2,"line":1116,"reason":"Define the asynchronous local ps or lsof program reader."},
  {"file":"src/substrate/process.mjs","text":"    const read = host.execFile(ps, args, { env: PS_ENV, ...reader(remaining), timeout: 0 }, (error, stdout, stderr) => {","mentions":4,"line":1120,"reason":"Run only the named local process reader with its fixed minimal environment.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"      if (error && !(error.code === 1 && stdout === '')) return reject(typeof error.code === 'number' || error.signal ? exited(ps, args, error.code ?? error.signal) : error);","mentions":3,"line":1125,"reason":"Attribute a nonempty failed read to its selected local program and arguments."},
  {"file":"src/substrate/process.mjs","text":"      host.killChild(read, 'SIGKILL');","mentions":1,"line":1130,"reason":"End the local read child when its reader deadline expires.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function runNow(ps, args, remaining, timeout, now = realHost.clock.now, spawn = realHost.spawnSync) {","mentions":4,"line":1144,"reason":"Accept a synchronous local-reader starter with the real host as default."},
  {"file":"src/substrate/process.mjs","text":"    const printed = runOnce(ps, args, remaining, timeout, spawn);","mentions":3,"line":1147,"reason":"Forward the selected starter to one bounded synchronous read attempt.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function runOnce(ps, args, remaining, timeout, spawn = realHost.spawnSync) {","mentions":4,"line":1157,"reason":"Define one synchronous local-reader attempt with the real host as default."},
  {"file":"src/substrate/process.mjs","text":"  if (unanswered.has(ps)) throw new Error(`${timedOut(unanswered.get(ps)).message} earlier in the exit cleanup, which does not wait on it again`);","mentions":2,"line":1159,"reason":"Refuse another synchronous read from a process-table program that already timed out."},
  {"file":"src/substrate/process.mjs","text":"  const { error, status, signal: ending, stdout, stderr } = spawn(ps, args, { env: PS_ENV, ...reader(remaining) });","mentions":5,"line":1160,"reason":"Start the local ps or lsof reader with its fixed minimal environment and bound.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    unanswered.set(ps, timeout);","mentions":1,"line":1162,"reason":"Remember the local program whose synchronous read exceeded its bound."},
  {"file":"src/substrate/process.mjs","text":"  if (status !== 0 && !(status === 1 && stdout === '')) throw exited(ps, args, status ?? ending);","mentions":1,"line":1167,"reason":"Report a synchronous local read's failed status with its program and arguments."},
  {"file":"src/substrate/process.mjs","text":"async function contain(group, { ps, readTimeout, kill = SIGNAL, trace, host = realHost }, killed) {","mentions":3,"line":1209,"reason":"Receive the process-table program for bounded group containment."},
  {"file":"src/substrate/process.mjs","text":"  const within = (step, spare = 0) => {","mentions":2,"line":1212,"reason":"Define a local cleanup-stage reader within the containment deadline."},
  {"file":"src/substrate/process.mjs","text":"    return reading(step(deadline), ps, readTimeout, deadline + spare, trace, host);","mentions":3,"line":1214,"reason":"Obtain the cleanup-stage reads and execute them with their remaining bound.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    const { members, sightings } = await within((deadline) => census(group, kill, deadline, host.clock.now, trace));","mentions":1,"line":1221,"reason":"Take the first bounded census through the asynchronous reader wrapper.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"    ({ named, left, listed } = await within((deadline) => beforeKill(group, members, sightings, kill, readTimeout, deadline, host.clock.now), readTimeout));","mentions":2,"line":1222,"reason":"Confirm the census members before signalling through the same bounded wrapper.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  const { stuck, joined, unread, unlisted, unconfirmed } = await ended(group, { ps, readTimeout, kill, host }, KILL_BOUND, listed);","mentions":3,"line":1226,"reason":"Confirm group exit through the selected process-table reader.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  const unended = await reading(described(unshown, named), ps, readTimeout, undefined, undefined, host).catch(() => unshown);","mentions":2,"line":1230,"reason":"Describe unresolved members through the selected process-table reader.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"export function containNow(group, { readTimeout, host = realHost }) {","mentions":1,"line":1292,"reason":"Expose synchronous containment for recorded exit cleanup."},
  {"file":"src/substrate/process.mjs","text":"  const { ps } = host;","mentions":1,"line":1294,"reason":"Take the host's process-table program for synchronous containment."},
  {"file":"src/substrate/process.mjs","text":"  const spawn = host.spawnSync;","mentions":2,"line":1296,"reason":"Use this host's synchronous starter for synchronous containment reads."},
  {"file":"src/substrate/process.mjs","text":"  const kill = host.signal;","mentions":1,"line":1297,"reason":"Take the host's signal operation for synchronous containment."},
  {"file":"src/substrate/process.mjs","text":"  const within = (step, spare = 0) => {","mentions":2,"line":1300,"reason":"Define a local synchronous cleanup-stage reader within its deadline."},
  {"file":"src/substrate/process.mjs","text":"    return readingNow(step(deadline), ps, readTimeout, deadline + spare, now, spawn);","mentions":4,"line":1302,"reason":"Forward the cleanup-stage reads to the chosen synchronous starter.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    const { members, sightings } = within((deadline) => census(group, kill, deadline, now));","mentions":1,"line":1309,"reason":"Take the synchronous bounded census before ending a recorded group.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"    ({ named, left, listed } = within((deadline) => beforeKill(group, members, sightings, kill, readTimeout, deadline, now), readTimeout));","mentions":2,"line":1310,"reason":"Confirm synchronous census members before signalling them.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  const seen = { live: false, first: unnamed === undefined && left === undefined, listed: listed ?? new Set((named ?? []).map(({ pid }) => pid)), named: new Map(), asked: new Set() };","mentions":2,"line":1315,"reason":"Track which previously unlisted pids have already been queried."},
  {"file":"src/substrate/process.mjs","text":"    ({ leader, stuck } = readingNow(emptied(group, seen, kill, readTimeout, now), ps, readTimeout, undefined, now, spawn));","mentions":3,"line":1320,"reason":"Read the emptied process group through the chosen synchronous starter.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    if ([...states.keys()].some((pid) => !seen.listed.has(pid))) seen.live = true;","mentions":1,"line":1404,"reason":"Remember whether every observed pid appeared in the original census list."},
  {"file":"src/substrate/process.mjs","text":"    const unlisted = living.filter((pid) => !seen.listed.has(pid) && !seen.asked.has(pid));","mentions":2,"line":1412,"reason":"Select newly observed pids that still need an identity query."},
  {"file":"src/substrate/process.mjs","text":"    for (const pid of unlisted) seen.asked.add(pid);","mentions":1,"line":1413,"reason":"Remember each pid for which an identity query was made."},
  {"file":"src/substrate/process.mjs","text":"export const LSOF = realHost.lsof;","mentions":2,"line":1485,"reason":"Export the real host's cwd census program as the default reader."},
  {"file":"src/substrate/process.mjs","text":"    const left = pids.filter((pid) => observed.get(pid) !== 'ended' && answers(pid, kill));","mentions":1,"line":1638,"reason":"Exclude processes already observed ended from further live checks."},
  {"file":"src/substrate/process.mjs","text":"function* sweeping(directory, lsof, kill, observeAfterKill = false, host = realHost, tracked, unended) {","mentions":1,"line":1697,"reason":"Receive the cwd census program while sweeping a dispatch directory."},
  {"file":"src/substrate/process.mjs","text":"    const printed = yield { tool: lsof, args: listing(pids, host) };","mentions":2,"line":1712,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"          for (const pid of killedNow) observed.set(pid, state.has(pid) ? (live(state.get(pid)) ? 'live' : 'ended') : 'ended');","mentions":2,"line":1768,"reason":"Record whether each signalled process was observed live or ended."},
  {"file":"src/substrate/process.mjs","text":"async function swept(directory, { ps, lsof, readTimeout, kill = SIGNAL, host = realHost }, killed, tracked, unended) {","mentions":4,"line":1790,"reason":"Receive the process-table and cwd census programs for an asynchronous directory sweep."},
  {"file":"src/substrate/process.mjs","text":"  const found = await reading(sweeping(directory, lsof, kill, false, host, tracked, unended), ps, readTimeout, undefined, undefined, host);","mentions":3,"line":1793,"reason":"Run the directory sweep with its cwd census and process-table readers.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  return sweptEvents(directory, await reading(settled(found, kill, KILL_BOUND, host.clock.now), ps, readTimeout, host.clock.now() + KILL_BOUND + readTimeout, undefined, host), killed);","mentions":2,"line":1794,"reason":"Confirm the directory sweep's surviving processes within the shared kill bound.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function sweptNow(directory, { ps, lsof, readTimeout, kill = SIGNAL, host = realHost }, killed, tracked, began = host.clock.now()) {","mentions":4,"line":1805,"reason":"Receive the process-table and cwd census programs for synchronous exit cleanup."},
  {"file":"src/substrate/process.mjs","text":"  const answered = !unanswered.has(ps);","mentions":1,"line":1808,"reason":"Check whether the selected process-table program can still answer during exit cleanup."},
  {"file":"src/substrate/process.mjs","text":"  const found = readingNow(sweeping(directory, lsof, kill, true, host, tracked), ps, readTimeout, began + readTimeout, host.clock.now, host.spawnSync);","mentions":4,"line":1809,"reason":"Use the host's synchronous starter for a directory-census sweep.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  if (answered && found.killedAt !== undefined) unanswered.delete(ps);","mentions":1,"line":1813,"reason":"Clear a previous reader refusal after a synchronous sweep answered."},
  {"file":"src/substrate/process.mjs","text":"  return sweptEvents(directory, readingNow(settled(found, kill, readTimeout, host.clock.now), ps, readTimeout, (found.killedAt ?? began) + readTimeout, host.clock.now, host.spawnSync), killed);","mentions":3,"line":1814,"reason":"Check the settled directory census through that same synchronous starter.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"async function descendants(call) {","mentions":1,"line":1828,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  await scan(call.host, [call]);","mentions":1,"line":1831,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  if (call.readFailure === 'failed' && !call.exiting) await nextScan(call);","mentions":1,"line":1876,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  return [...(await swept(undefined, call, 'survivor.killed', call.tracked)),","mentions":1,"line":1833,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function descendantsNow(call) {","mentions":1,"line":1838,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  readingNow(tracking([call], call.host), call.ps, call.readTimeout, began + call.readTimeout, call.host.clock.now, call.host.spawnSync);","mentions":3,"line":1841,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  return [...sweptNow(undefined, call, 'survivor.killed', call.tracked, began),","mentions":1,"line":1843,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"async function censused(call) {","mentions":1,"line":1851,"reason":"Declare asynchronous census of all directories held by a dispatch."},
  {"file":"src/substrate/process.mjs","text":"  for (const directory of sweptBy(call)) events.push(...(await swept(directory, call, 'survivor.killed')));","mentions":1,"line":1853,"reason":"Sweep the dispatch directories and collect their recorded survivor outcomes.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function endedNow(group, call) {","mentions":1,"line":1861,"reason":"Declare the synchronous containment and directory-census wrapper."},
  {"file":"src/substrate/process.mjs","text":"  const tracked = descendantsNow(call);","mentions":1,"line":1862,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  const look = containNow(group, call);","mentions":1,"line":1863,"reason":"Contain a dispatch synchronously during engine exit.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  if (directories.length > 0) look.kills.push(...sweptNow(directories, call, 'survivor.killed'));","mentions":1,"line":1872,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  const { ps, lsof, signal: kill } = host;","mentions":3,"line":1963,"reason":"Take the real host's local census programs and signal operation for one dispatch."},
  {"file":"src/substrate/process.mjs","text":"  if (typeof emitter?.emit !== 'function') throw startFailure(Object.assign(new Error(`the process adapter was given no L0 emitter, so it did not start ${command}`), { code: NOT_STARTED }), 'event-emitter-missing');","mentions":1,"line":1967,"reason":"Refuse a process start when no L0 event emitter was supplied."},
  {"file":"src/substrate/process.mjs","text":"    throw startFailure(Object.assign(new Error(`the process adapter was given the timeout ${shown(timeout)} (of type ${type}), which is not a positive finite number of milliseconds, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-timeout');","mentions":1,"line":1971,"reason":"Refuse a process start with a nonpositive or nonfinite timeout."},
  {"file":"src/substrate/process.mjs","text":"  if (unfit !== undefined) throw startFailure(notStarted(command, unfit), 'directory-unusable');","mentions":1,"line":1974,"reason":"Refuse a process start in an unsuitable working directory."},
  {"file":"src/substrate/process.mjs","text":"  if (why !== undefined) throw startFailure(notStarted(command, why), real === undefined ? 'directory-unusable' : 'directory-illegible', real === undefined ? {} : { path: real });","mentions":1,"line":1978,"reason":"Refuse a process start when its real working directory is illegible."},
  {"file":"src/substrate/process.mjs","text":"  if (scratchWhy !== undefined) throw startFailure(notStarted(command, scratchWhy), scratchReal === undefined ? 'directory-unusable' : 'scratch-illegible', scratchReal === undefined ? {} : { path: scratchReal });","mentions":1,"line":1980,"reason":"Refuse a process start when its scratch directory is unsuitable or illegible."},
  {"file":"src/substrate/process.mjs","text":"  const child = spawned(command, () => host.spawn(command, args, { cwd, env, detached: true, stdio: [stdin, 'pipe', 'pipe'] }), cwd, host);","mentions":4,"line":1983,"reason":"Start the selected reviewed tool or configured shell with its inherited environment.","programs":["gh","git","claude","codex","/bin/sh","launchctl"]},
  {"file":"src/substrate/process.mjs","text":"    throw spawnFailure(command, error, cwd, host);","mentions":1,"line":1987,"reason":"Classify a native start failure without inventing a process outcome."},
  {"file":"src/substrate/process.mjs","text":"    if (onGroup) onGroup(child.pid, startOf(ps, child.pid, readTimeout, host));","mentions":2,"line":2008,"reason":"Read the spawned leader's start identity through the selected process-table program.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"    const kills = [...(await descendants(call)), ...(await contain(child.pid, call, 'survivor.killed')), ...(await censused(call))];","mentions":3,"line":2013,"reason":"Contain and census a child whose group-record callback refused it.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    if (active(host).length === 1) scan(host);","mentions":1,"line":2025,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  if (expired) events.push(...(await descendants(call)), ...(await contain(child.pid, call, 'timeout.killed')));","mentions":2,"line":2032,"reason":"Contain the spawned child's group after its real deadline expires.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  if (!expired) events.push(...(await descendants(call)));","mentions":1,"line":2041,"reason":"Read and contain local dispatch processes through the reviewed process adapter.","programs":["/bin/ps","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  events.push(...(await contain(child.pid, call, 'survivor.killed')));","mentions":1,"line":2042,"reason":"Contain the spawned child's survivors before returning its result.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  events.push(...(await censused(call)));","mentions":1,"line":2043,"reason":"Census the finished dispatch's directories before returning its result.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  if (unrecorded.length > 0) throw refused(unrecorded, result, timedOut ? `the timeout of ${timeout} ms ended ${command}, and ` : '');","mentions":1,"line":2056,"reason":"Report events refused while the selected command was ending."},
  {"file":"src/substrate/process.mjs","text":"  const { ps, lsof, signal: kill } = host;","mentions":3,"line":2088,"reason":"Take the host's local readers before ending a previously recorded dispatch."},
  {"file":"src/substrate/process.mjs","text":"  const kills = await swept(undefined, { ps, lsof, readTimeout, kill, host }, 'recorded.killed', new Map(tracked.map(({ pid, started: start }) => [pid, start])), unended);","mentions":4,"line":2096,"reason":"End the recorded tracked processes by identity with the selected local readers before the group's kill.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"function startOf(ps, pid, timeout, host = realHost) {","mentions":2,"line":2188,"reason":"Receive the process-table program for the leader's synchronous start-time read."},
  {"file":"src/substrate/process.mjs","text":"  const read = host.spawnSync(ps, ['-p', String(pid), '-o', 'lstart='], { env: PS_ENV, timeout, killSignal: 'SIGKILL', encoding: 'utf8' });","mentions":4,"line":2189,"reason":"Read a local PID's start time with ps or the packaged Linux shim.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"  const failure = read.error?.message ?? (read.stderr !== '' ? read.stderr.trim() : undefined) ?? (read.status !== 0 ? `${ps} ended with ${read.status ?? read.signal}` : undefined);","mentions":2,"line":2191,"reason":"Describe an unreadable leader identity with its local reader's result."},
  {"file":"src/substrate/process.mjs","text":"async function startsIn(ps, group, timeout, host = realHost) {","mentions":2,"line":2246,"reason":"Receive the process-table program for the group's asynchronous start-time reads."},
  {"file":"src/substrate/process.mjs","text":"      rows = rowsOf(await run(ps, ['-ww', '-g', String(group), '-o', 'pid=,stat=,lstart='], remaining, timeout, host));","mentions":2,"line":2257,"reason":"Read local group members and start times through the bounded process reader.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    if (rows.size === 0 && occupied(group, host.signal)) short = 'listed no process of the group while signal 0 still reached it';","mentions":1,"line":2263,"reason":"Check signal-zero reachability when the group census reports no members."},
  {"file":"src/substrate/process.mjs","text":"    else if (!rows.has(group) && answers(group, host.signal)) short = `left out its leader, pid ${group}, while signal 0 still reached that pid`;","mentions":1,"line":2264,"reason":"Check the missing leader's signal-zero reachability before accepting its start identity."},
  {"file":"src/substrate/process.mjs","text":"function spawned(command, spawning, cwd, host = realHost) {","mentions":1,"line":2309,"reason":"Define the native-start error boundary for the selected program."},
  {"file":"src/substrate/process.mjs","text":"    throw spawnFailure(command, error, cwd, host);","mentions":1,"line":2313,"reason":"Attribute a synchronous native-start refusal to the selected program."},
  {"file":"src/substrate/process.mjs","text":"function spawnFailure(command, error, cwd, host = realHost) {","mentions":1,"line":2330,"reason":"Construct the selected program's structured native-start failure."},
  {"file":"src/substrate/process.mjs","text":"  const failure = notStarted(command, error.message);","mentions":1,"line":2331,"reason":"Preserve the native error message in the selected program's start failure."},
  {"file":"src/substrate/process.mjs","text":"    ? { kind: 'directory-unusable' } : { kind, ...(executable ? { command } : {}) };","mentions":1,"line":2335,"reason":"Record a program operand only for executable-related native startup failures."},
  {"file":"src/substrate/process.mjs","text":"const notStarted = (command, why) => Object.assign(new Error(`the process adapter did not start ${command}: ${why}`), { code: NOT_STARTED });","mentions":2,"line":2394,"reason":"Describe a program that never started without claiming it ran."},
  {"file":"src/substrate/process.mjs","text":"    const step = Math.min(left, TIMER_MAX);","mentions":1,"line":2419,"reason":"Compute a local timer segment no longer than the platform's maximum delay."},
  {"file":"src/substrate/process.mjs","text":"    timer = schedule(() => (left > step ? arm(left - step) : done()), step);","mentions":3,"line":2420,"reason":"Chain the remaining local timer segments before completing the requested wait."},
  { file: 'src/execution/run.mjs', text: 'import { judgeSwept, listCliFolder, listJudgeDirectory, sweepCliFolder } from \'./workspace.mjs\';', mentions: 1, reason: 'Import the reviewed git-backed removal of a judge\'s leftovers.', line: 9 },
  {"file":"src/execution/run.mjs","text":"import { gitEnvironment } from '../substrate/git-environment.mjs';","mentions":1,"line":10,"reason":"Import the environment copier for L1's real process handoff."},
  {"file":"src/execution/run.mjs","text":"import { EVENT_REFUSED, NOT_STARTED, identityOf, killRecordedGroup, runCommand } from '../substrate/process.mjs';","mentions":2,"line":11,"reason":"Import the L0 starter alongside process identity and cleanup operations."},
  {"file":"src/execution/run.mjs","text":"export async function dispatch({ id, card, attemptId, stopping, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, judge, usageLimit, refusals, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {","mentions":3,"line":123,"reason":"Receive a prepared program, environment and identity for real L1 dispatch, with the attempt it is of and the signal that ends it."},
  {"file":"src/execution/run.mjs","text":"  if (id === undefined || id === null || id === '') throw startFailure(Object.assign(new Error(`L1 was given no dispatch id, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');","mentions":1,"line":112,"reason":"Refuse a process start whose dispatch identifier is absent."},
  {"file":"src/execution/run.mjs","text":"  if (!holdsDispatch(id, card)) throw startFailure(Object.assign(new Error(`L1's record of process groups cannot hold dispatch id ${JSON.stringify(id)} with card ${JSON.stringify(card)}, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');","mentions":1,"line":115,"reason":"Refuse a process start whose identity cannot be recorded."},
  {"file":"src/execution/run.mjs","text":"  const events = sink.emitter({ layer: 'L1', card, dispatch: id });","mentions":1,"line":116,"reason":"Scope L1 lifecycle events to the dispatch being started."},
  {"file":"src/execution/run.mjs","text":"  const start = { command, timeout, ...(workspace === undefined ? {} : { workspace }), ...(facts === undefined ? {} : { facts }), ...(digest === undefined ? {} : { digest }) };","mentions":1,"line":118,"reason":"Record the selected program in the dispatch-start event."},
  {"file":"src/execution/run.mjs","text":"      throw startFailure(Object.assign(new Error(`L1 cannot write its record of process groups in the state directory ${directory}, so dispatch ${id} did not start ${command}: ${cause.message}`, { cause }), { code: NOT_STARTED }), 'groups-unwritable');","mentions":1,"line":140,"reason":"Describe why the process-group record could not be written before a start."},
  {"file":"src/execution/run.mjs","text":"    if (escape !== undefined) throw Object.assign(new Error(`dispatch ${id} did not start ${command}: ${escape}`), { code: NOT_STARTED, startCause });","mentions":1,"line":145,"reason":"Refuse a start in a workspace whose safety checks failed."},
  {"file":"src/execution/run.mjs","text":"    if (unread !== undefined) throw startFailure(Object.assign(new Error(`dispatch ${id} did not start ${command}: ${unread}`), { code: NOT_STARTED }), 'directory-unusable');","mentions":1,"line":149,"reason":"Refuse a start whose dispatch directory could not be read."},
  {"file":"src/execution/run.mjs","text":"    result = await Promise.race([givenUp.promise, runCommand({","mentions":1,"line":183,"reason":"Start the prepared role CLI or configured shell through the sole L0 adapter. It waits no further once a stopped dispatch's group cannot be shown ended.","programs":["claude","codex","/bin/sh"]},
  {"file":"src/execution/run.mjs","text":"    if (stopping?.aborted) throw Object.assign(new Error(`dispatch ${id} did not start ${command}, because it was stopped before its command started`), { code: NOT_STARTED });","mentions":1,"line":180,"reason":"Refuse a start whose dispatch was stopped at an earlier await."},
  {"file":"src/execution/run.mjs","text":"      command,","mentions":1,"line":153,"reason":"Forward the prepared program unchanged into L0 options."},
  {"file":"src/execution/run.mjs","text":"      env: { ...(workspace === undefined ? env : gitEnvironment(env)), [DISPATCH_VARIABLE]: id },","mentions":4,"line":159,"reason":"Remove git redirection variables when starting in a card workspace, and mark the command with its dispatch id."},
  {"file":"src/execution/run.mjs","text":"      emitter: sink.emitter({ layer: 'L0', card, dispatch: id }),","mentions":1,"line":166,"reason":"Scope L0 child lifecycle events to that same dispatch identity."},
  {"file":"src/execution/run.mjs","text":"  const judgeLeft = judgeListing === undefined ? [] : await judgeSwept(judgeListing, { card, role: judge }, cwd, sink.emitter({ layer: 'L0', card, dispatch: id }));","mentions":2,"line":283,"reason":"Ask git, under that same dispatch identity, which of a judge's leftovers are checkouts before its end.","programs":["git"]},
  {"file":"src/execution/run.mjs","text":"    if (failure.startCause?.command !== undefined) {","mentions":1,"line":226,"reason":"Recognize a program-bearing structured startup failure."},
  {"file":"src/execution/run.mjs","text":"      const { command: named, ...cause } = failure.startCause;","mentions":1,"line":227,"reason":"Remove the raw program from startup-failure details before attribution."},
  {"file":"src/execution/run.mjs","text":"        failure = Object.assign(new Error(`${named(id, card)} ran ${command}, which exited ${result.exit}, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });","mentions":2,"line":295,"reason":"Describe a command result whose process-record removal was refused."},
  {"file":"src/execution/run.mjs","text":"  return { escape: `its directory ${place} is held by ${named(holder.dispatch, holder.card)}, whose entry in the record names ${holder.workspace}`, startCause: { kind: 'directory-occupied' } };","mentions":1,"line":401,"reason":"Describe the dispatch whose existing workspace record occupies a directory."},
  {"file":"src/execution/run.mjs","text":"export async function killRecordedGroups({ directory, sink, host, readTimeout }) {","mentions":1,"line":491,"reason":"Declare the wrapper that cleans L1's previously recorded dispatch groups."},
  {"file":"src/execution/run.mjs","text":"    const { group, started, dispatch, card, workspace, device, inode, scratch, tracked } = entry;","mentions":1,"line":528,"reason":"Read a recorded group's dispatch identity before ending it."},
  {"file":"src/substrate/process.mjs","text":"export async function runCommand({ command, args, cwd, env, input, timeout, emitter, onGroup, onExit, onTracked, onSigns, directory, scratch, track = false, host = realHost, readTimeout = READ_TIMEOUT, outputBound = OUTPUT_BOUND, trace }) {","mentions":3,"line":1961,"reason":"Receive the prepared command, environment and containment callbacks for L0's process start."},
  {"file":"src/substrate/process.mjs","text":"  const call = { emitter, host, ps, lsof, readTimeout, kill, onExit, onTracked, onSigns, trace, directory: real, scratch: scratchReal, child, events: [], contained: false };","mentions":3,"line":1997,"reason":"Keep the process reader programs and containment callbacks with this spawned command."},
  {"file":"src/substrate/process.mjs","text":"export async function killRecordedGroup({ group, started, tracked = [], emitter, directory, identity, scratch, settled = false, unended: signProcesses = [], unread = [], onSigns, host = realHost, readTimeout = READ_TIMEOUT }) {","mentions":1,"line":2086,"reason":"Receive a recorded group's identity, outstanding signs and cleanup callbacks for a start's reap."},
  {"file":"src/substrate/process.mjs","text":"  const groupRead = !settled || unread.some(({ kind }) => kind === 'group' || kind === 'dispatch');","mentions":1,"line":2089,"reason":"Read the group only for unfinished whole containment or an outstanding group or dispatch census."},
  {"file":"src/substrate/process.mjs","text":"  const starts = groupRead ? await startsIn(ps, group, readTimeout, host) : new Map();","mentions":2,"line":2090,"reason":"Read the recorded group's process starts through the configured local process-table reader.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  const standing = signProcesses.length === 0 ? { tracked: [] } : processSigns(signProcesses, { host, readTimeout });","mentions":1,"line":2091,"reason":"Ask L0 which recorded unended identities still stand before retrying their cleanup.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  tracked = [...(!settled || unread.some(({ kind }) => kind === 'dispatch') ? tracked : []), ...standing.tracked];","mentions":1,"line":2092,"reason":"Combine unfinished tracked cleanup with the confirmed identities of standing process signs."},
  {"file":"src/substrate/process.mjs","text":"  const unshown = misses.length === 0 || !unread.some(({ kind }) => kind === 'dispatch') ? [] : processSigns(tracked.filter(({ pid }) => unended.has(pid)), { host, readTimeout }).unended;","mentions":2,"line":2100,"reason":"Ask L0 whether a whole-table read shows each tracked pid the start-time read could not match gone.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"  retainRead([...kills, ...misses.filter(([, { pid }]) => unshown.some((each) => each.pid === pid))], ({ kind }) => kind === 'dispatch');","mentions":1,"line":2101,"reason":"Retain a failed dispatch census only for a tracked descendant the whole-table read cannot show gone."},
  {"file":"src/substrate/process.mjs","text":"    const ended = await contain(group, { ps, readTimeout, kill, host }, 'recorded.killed');","mentions":3,"line":2104,"reason":"End the confirmed recorded group through the configured local process reader and kill boundary.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"    retainRead(ended, ({ kind }) => kind === 'group' || kind === 'dispatch');","mentions":1,"line":2105,"reason":"Carry an unread group or dispatch census out of the repeated group cleanup."},
  {"file":"src/substrate/process.mjs","text":"    if (each === undefined || (settled && !unread.some((sign) => sign.kind === 'dispatch' || sign.directory === each))) continue;","mentions":1,"line":2110,"reason":"Sweep only directories still owed by whole containment or an outstanding directory or dispatch read."},
  {"file":"src/substrate/process.mjs","text":"      if (!replaced.gone) pendingReads.push(...unread.filter((sign) => sign.kind === 'dispatch' || sign.directory === each).map((sign) => ({ ...sign, reason: replaced.reason })));","mentions":1,"line":2114,"reason":"Retain a directory or dispatch sign when its recorded directory identity cannot be read."},
  {"file":"src/substrate/process.mjs","text":"      const ended = await swept(each, { ps, lsof, readTimeout, kill, host }, 'recorded.killed');","mentions":4,"line":2117,"reason":"Sweep a recorded directory through the configured process-table and cwd readers.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"      retainRead(ended, (sign) => sign.kind === 'dispatch' || sign.directory === each);","mentions":1,"line":2118,"reason":"Carry the repeated directory sweep's outstanding census into the retained signs."},
  {"file":"src/substrate/process.mjs","text":"    : event === 'directory.unread' ? [fields.directory === undefined ? { kind: 'dispatch', reason: fields.census } : { kind: 'directory', directory: fields.directory, reason: fields.census }]","mentions":1,"line":2443,"reason":"Name a failed tracked-set read as a dispatch sign, or a failed cwd census by its directory."},
  {"file":"src/substrate/process.mjs","text":"  const failures = call.readFailure === undefined ? [] : events.filter(([event]) => event === 'descendants.unread').map(([, fields]) => ({ kind: 'dispatch', reason: fields.census }));","mentions":1,"line":2515,"reason":"Carry a failed descendant-tracking census as a sign of the dispatch."},
  {"file":"src/substrate/process.mjs","text":"export function processSigns(processes, { host = realHost, readTimeout = READ_TIMEOUT } = {}) {","mentions":1,"line":2449,"reason":"Declare the local whole-table reader that decides which recorded identities remain alive."},
  {"file":"src/substrate/process.mjs","text":"    const answer = host.spawnSync(host.ps, args, { env: PS_ENV, ...reader(readTimeout) });","mentions":4,"line":2453,"reason":"Read the whole local process table with the fixed process-reader environment and deadline.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"      const named = readingNow(described(unended, unended.filter(({ name, cmd }) => name !== undefined && cmd !== undefined)), host.ps, readTimeout, undefined, host.clock.now, host.spawnSync);","mentions":3,"line":2469,"reason":"Read any missing names and command lines for the unended identities through the local process reader.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"export async function runUntilStopped(stopping, options) {","mentions":1,"line":2079,"reason":"Declare the stoppable L0 starter that a dispatch's role preparation runs its commands through."},
  {"file":"src/substrate/process.mjs","text":"  if (stopping === undefined) return runCommand(options);","mentions":1,"line":2080,"reason":"Run the command through L0 unchanged where no stop is given.","programs":["git","codex"]},
  {"file":"src/substrate/process.mjs","text":"  if (stopping.signal.aborted) throw notStarted(options.command, 'its dispatch was stopped before it started');","mentions":2,"line":2081,"reason":"Refuse to start the named command once the dispatch has stopped."},
  {"file":"src/substrate/process.mjs","text":"  return stopping.recorded((hooks) => runCommand({ ...options, ...hooks }));","mentions":2,"line":2082,"reason":"Run the command through L0 under L1's preparation stop, which records its group as it starts.","programs":["git","codex"]},
  {"file":"src/execution/run.mjs","text":"import { failedWriteSigns, readPartial, entrySigns, signFailure, settleGroup } from './groups.mjs';","mentions":1,"line":8,"reason":"Import L1's record-sign readers, refusal report and settlement writer."},
  {"file":"src/execution/run.mjs","text":"import { processSigns } from '../substrate/process.mjs';","mentions":1,"line":12,"reason":"Import L0's whole-table identity decision for retained or omitted processes."},
  {"file":"src/execution/run.mjs","text":"    const entries = startingGroups(directory, { host, readTimeout });","mentions":1,"line":136,"reason":"Read the record and failed-write memory before probing writability and spawning a dispatch.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/run.mjs","text":"        attemptedEntry = { group, started, dispatch: id, card, ...(attemptId === undefined ? {} : { attemptId }), ...(place === undefined ? {} : { workspace: place, ...identity }), ...(held === undefined ? {} : { scratch: held }) };","mentions":1,"line":203,"reason":"Remember the spawned group's dispatch, attempt and directory identities before writing its entry."},
  {"file":"src/execution/run.mjs","text":"  const signs = failure?.signs ?? signsStanding(directory, { host, readTimeout });","mentions":1,"line":292,"reason":"Read signs standing when a dispatch settles so L3 receives its stop evidence.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/run.mjs","text":"  const entries = startingGroups(directory);","mentions":1,"line":398,"reason":"Recheck the record before deciding whether another dispatch occupies this workspace.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/run.mjs","text":"function startingGroups(directory, options = {}) {","mentions":1,"line":405,"reason":"Declare the synchronous record and failed-write check used before a dispatch starts."},
  {"file":"src/execution/run.mjs","text":"    const signs = [...entrySigns(entries), ...failedWriteSigns(directory, options)];","mentions":1,"line":408,"reason":"Combine durable entry signs and omitted-process write signs before refusing a dispatch.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/run.mjs","text":"  try { await killEntries({ directory, sink, host, readTimeout, entries, partial }); }","mentions":1,"line":511,"reason":"Reap the durable entries combined with any readable unfinished write.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"async function killEntries({ directory, sink, host, readTimeout, entries, partial }) {","mentions":1,"line":522,"reason":"Declare recorded-entry cleanup while preserving its unfinished-write context."},
  {"file":"src/execution/run.mjs","text":"      const ended = await endEntries([entry], { sink, host, readTimeout });","mentions":1,"line":532,"reason":"End the stopped dispatch's group, directories and tracked processes as a recorded group's, from what L1 holds of it, trying again until the stop's bound.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"async function endedOrUnread({ entry, directory, sink, host, readTimeout, ending, givenUp, under }) {","mentions":1,"line":526,"reason":"Declare the stopped dispatch's end of its own group, which tries again until its bound and then records the group as unread."},
  {"file":"src/execution/run.mjs","text":"    stopped ??= endedOrUnread({ entry: { ...attemptedEntry, tracked }, directory, sink, host, readTimeout, ending: stopEnding, givenUp, under: named(id, card) });","mentions":1,"line":154,"reason":"End the running dispatch's group from what L1 holds of it in memory, once, however often its caller asks.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"      stopped ??= endedOrUnread({ entry, directory, sink, host, readTimeout, ending, givenUp, under });","mentions":1,"line":585,"reason":"End a stopped preparation command's recorded group from what L1 holds of it in memory, once.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"    stopping.addEventListener('abort', askedToStop, { once: true });","mentions":2,"line":587,"reason":"Listen once for the dispatch's stop, which ends the preparation command's recorded group."},
  {"file":"src/execution/run.mjs","text":"          entry = { group: leader, started, dispatch: id, card, ...(attemptId === undefined ? {} : { attemptId }) };","mentions":1,"line":593,"reason":"Name the preparation command's group in L1's record under its dispatch, card and attempt."},
  {"file":"src/execution/run.mjs","text":"  return { signal: stopping, recorded };","mentions":2,"line":623,"reason":"Hand L0 the dispatch's stop signal beside the recording starter."},
  {"file":"src/execution/run.mjs","text":"export function preparationStop({ id, card, attemptId, stopping, directory, sink, host, readTimeout }) {","mentions":1,"line":574,"reason":"Declare L1's stop for a dispatch's preparation, whose commands it records and ends."},
  {"file":"src/execution/run.mjs","text":"  const recorded = async (start) => {","mentions":1,"line":576,"reason":"Declare the starter that records a preparation command's group and ends it on the stop."},
  {"file":"src/execution/run.mjs","text":"    const askedToStop = () => groupRecorded.promise.then(() => {","mentions":1,"line":584,"reason":"Declare the stop's handler, which ends the recorded group once it is recorded."},
  {"file":"src/execution/run.mjs","text":"    stopping.removeEventListener('abort', askedToStop);","mentions":1,"line":604,"reason":"Stop listening for the dispatch's stop once the command has settled."},
  {"file":"src/execution/run.mjs","text":"async function endEntries(entries, { sink, host, readTimeout }) {","mentions":1,"line":550,"reason":"Declare the end of recorded entries, answering what to keep, what L0 could not confirm and what the sink refused."},
  {"file":"src/execution/run.mjs","text":"  const { kept, unconfirmed, unrecorded } = await endEntries(entries, { sink, host, readTimeout });","mentions":1,"line":579,"reason":"End a dead engine's recorded entries before rewriting the record.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"  const { kept, unconfirmed, unrecorded } = await endEntries(chosen, { sink, host, readTimeout });","mentions":1,"line":612,"reason":"End the recorded entries a caller chose while other dispatches run beside them.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"  const endOwnGroup = () => {","mentions":1,"line":153,"reason":"Declare the end of the running dispatch's own group, once its caller asks for it."},
  {"file":"src/execution/run.mjs","text":"  const askedToStop = () => groupRecorded.promise.then(endOwnGroup);","mentions":1,"line":156,"reason":"End the dispatch's group once it is recorded, where its caller asked for that end."},
  {"file":"src/execution/run.mjs","text":"    if (attemptId !== undefined) await earlierAttemptsEnded({ id, card, attemptId, directory, sink, host, readTimeout });","mentions":1,"line":154,"reason":"End what an earlier attempt at the card left before this attempt's first process starts.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"export async function earlierAttemptsEnded({ id, what = `dispatch ${id}`, card, attemptId, directory, sink, host, readTimeout }) {","mentions":1,"line":624,"reason":"Declare the end of what earlier attempts at a card left, before a dispatch starts."},
  {"file":"src/execution/run.mjs","text":"export async function endRecordedGroups({ directory, sink, host, readTimeout, ends }) {","mentions":1,"line":607,"reason":"Declare the end of the recorded groups a caller chooses, keeping every other entry."},
  {"file":"src/execution/run.mjs","text":"    await endRecordedGroups({ directory, sink, host, readTimeout, ends: (entry) => entry.card === card && entry.attemptId !== attemptId });","mentions":1,"line":626,"reason":"End what an earlier attempt at the card left before an attempt's first process starts.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"      await killRecordedGroup({ group, started, tracked, settled: entry.settled, unended: entry.unended, unread: entry.unread, onSigns: (_group, signs) => { observed = signs; }, directory: workspace, identity: { device, inode }, scratch, host, readTimeout, emitter: sink.emitter({ layer: 'L0', card, dispatch }) });","mentions":2,"line":532,"reason":"Hand each recorded group's identities, signs and directories to L0's cleanup adapter.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/run.mjs","text":"    const unended = candidates.length === 0 ? [] : processSigns([...new Map(candidates.map((each) => [each.pid, each])).values()], { host, readTimeout }).unended;","mentions":1,"line":542,"reason":"Keep recorded and newly observed unended identities until L0 shows each gone.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/run.mjs","text":"export function signsStanding(directory, options = {}) {","mentions":1,"line":565,"reason":"Declare the synchronous sign read used at claims and dispatch settlement."},
  {"file":"src/execution/run.mjs","text":"    return [...entrySigns(readGroups(directory).map((entry) => ({ ...entry, unended: entry.unended?.length > 0 ? processSigns(entry.unended, options).unended : [] }))), ...failedWriteSigns(directory, options)];","mentions":2,"line":567,"reason":"Read durable process signs and failed-write memory through L0's gone-read boundary.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/groups.mjs","text":"import { processSigns } from '../substrate/process.mjs';","mentions":1,"line":7,"reason":"Import L0's whole-table identity decision for retained or omitted processes."},
  {"file":"src/execution/groups.mjs","text":"export function failedWriteSigns(directory, options = {}) {","mentions":1,"line":124,"reason":"Declare the reader that retains failed writes until their omitted processes are shown gone."},
  {"file":"src/execution/groups.mjs","text":"  for (const failure of failures) failure.processes = processSigns(failure.processes, { ...failure.options, ...options }).unended;","mentions":1,"line":126,"reason":"Refresh each failed write's omitted identities with L0's whole-table observation.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/groups.mjs","text":"  ...(entry.unread ?? []).map(({ kind, reason, ...identity }) => ({ kind: 'read', reason, ...(kind === 'dispatch' ? { dispatch: entry.dispatch } : kind === 'group' ? { group: identity.group } : { directory: identity.directory }) })),","mentions":4,"line":174,"reason":"Translate durable unread scopes into named read signs for L3."},
  {"file":"src/execution/groups.mjs","text":"    const signs = failedWriteSigns(directory);","mentions":1,"line":165,"reason":"Read outstanding failed-write signs before persisting and printing them at exit.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/groups.mjs","text":"  && (each.kind === 'dispatch' || (each.kind === 'group' && Number.isSafeInteger(each.group) && each.group > 1)","mentions":1,"line":184,"reason":"Validate that a retained read sign names a dispatch or a valid recorded group."},
  {"file":"src/scheduling/loop.mjs","text":"import { signsStanding } from '../execution/run.mjs';","mentions":1,"line":13,"reason":"Import L1's sign reader for L3's synchronous claim boundary."},
  { file: 'src/scheduling/loop.mjs', text: 'function claiming({ config, board, facts, l2, sink, kill, readAdmission, follow, halted, hasSigns, open, end, counting, admitting, now }) {', mentions: 5, reason: 'Receive cleanup, admission and sign callbacks for L3\'s claim handle.', line: 229 },
  { file: 'src/scheduling/loop.mjs', text: '  const { concurrency, claims, inTurn, killed, record, refused, partly, take, start, release } = claiming({ config, board, facts, l2, sink, kill: reap, open: boundary.open, end: boundary.end, counting, hasSigns: () => stoppedSigns.length > 0, readAdmission: () => admissionRecord.read(), admitting: () => admissionRecord, now: () => now(), follow: () => follow(), halted: () => { observeSigns(signsStanding(state, { host, readTimeout })); return unsaved !== undefined || stoppedSigns.length > 0; } });', mentions: 10, reason: 'Wire synchronous sign reads and admission state into L3\'s claim handle.', line: 822, programs: ["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"] },
  {"file":"src/scheduling/loop.mjs","text":"    const decision = ask({ judged: Object.fromEntries(settled.map((each, at) => [answer.judges[at].role, { decision: each.status === 'fulfilled' ? each.value.decision : undefined }])) });","mentions":2,"line":1188,"reason":"Remember each judge role's settled decision for the next policy step."},
  {"file":"src/execution/run.mjs","text":"    const { escape, place, identity, startCause } = workspace === undefined ? {} : dispatchPlacement(cwd, workspace, directory);","mentions":1,"line":144,"reason":"Validate workspace containment and occupancy before handing its identity to L0.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/execution/run.mjs","text":"function dispatchPlacement(cwd, workspace, directory) {","mentions":1,"line":387,"reason":"Declare the workspace placement and occupancy check that can refuse a dispatch."},
  {"file":"src/execution/run.mjs","text":"export const holdsMark = (env) => typeof env[DISPATCH_VARIABLE] === 'string' && DISPATCH_ID.test(env[DISPATCH_VARIABLE]);","mentions":3,"line":584,"reason":"Read whether an environment holds a dispatch's mark, by the dispatch-id form alone."},
  {"file":"src/execution/run.mjs","text":"import { workspaces } from '../substrate/worktrees.mjs';","mentions":1,"line":588,"reason":"Import L0's workspace adapter to list the repository's working trees for the descent walk."},
  {"file":"src/execution/run.mjs","text":"export async function descent({ env, pid, repository, state, sink, host, readTimeout }) {","mentions":2,"line":606,"reason":"Receive the environment whose mark answers descent before any read."},
  {"file":"src/execution/run.mjs","text":"  if (holdsMark(env)) return { outcome: 'descends', by: 'mark' };","mentions":1,"line":607,"reason":"Answer descent from the environment's mark without reading the process table."},
  {"file":"src/execution/run.mjs","text":"    trees = await workspaces({ repository, emitter: sink.emitter({ layer: 'L0' }) }).registered();","mentions":2,"line":610,"reason":"Ask git, through L0, for every working tree whose record of process groups the walk reads.","programs":["git"]},
  {"file":"src/execution/run.mjs","text":"    if (entry !== undefined) return { outcome: 'descends', by: 'record', worktree, id: entry.dispatch };","mentions":1,"line":631,"reason":"Name the dispatch whose recorded entry places the asking process or a live ancestor."},
  {"file":"src/substrate/process.mjs","text":"  const read = host.spawnSync(host.ps, ['-A', '-o', 'pid=,ppid=,pgid=,stat=,lstart='], { env: PS_ENV, ...reader(readTimeout) });","mentions":4,"line":2494,"reason":"Read the whole local process table once, with each process's parent, for the descent walk.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  {"file":"src/substrate/process.mjs","text":"export function processTable({ host = realHost, readTimeout = READ_TIMEOUT } = {}) {","mentions":1,"line":2493,"reason":"Declare the whole-table reader that answers each process's parent, group, state and start."},
  {"file":"src/execution/run.mjs","text":"import { processTable } from '../substrate/process.mjs';","mentions":1,"line":587,"reason":"Import L0's whole-table read for the descent walk."},
  {"file":"src/execution/run.mjs","text":"    table = processTable({ host, readTimeout });","mentions":1,"line":616,"reason":"Make the descent walk's one whole-table read through L0's process adapter.","programs":["/bin/ps","src/substrate/process-table.sh"]},
  { file: 'src/substrate/temporal.mjs', text: 'export function readCredentials(temporal, { root, variables = process.env }) {', mentions: 1, reason: 'Read the variable temporal.apiKeyEnv names from the account environment at a start.', line: 20 },
  {"file": "src/substrate/forge/read.mjs", "text": "    reading: (branch) => `branch ${branch}'s head`,", "mentions": 1, "reason": "Name the branch-head read in its failure, as every repository read names what it reads.", "line": 645},
  {"file": "src/substrate/forge/read.mjs", "text": "    reading: (number) => `issue #${number}'s label changes`,", "mentions": 1, "reason": "Name the label-change read in its failure, as every repository read names what it reads.", "line": 817},
  {"file": "src/workflow/escalation.mjs", "text": "        if (typeof event.dispatch === 'string') makers.add(event.dispatch);", "mentions": 2, "reason": "Collect the maker dispatch ids an escalation.answers record names for the latest answer.", "line": 194},
  {"file": "src/workflow/escalation.mjs", "text": "    if (event.layer === 'L1' && event.event === 'dispatch.start' && !Object.hasOwn(starts, event.dispatch)) starts[event.dispatch] = at;", "mentions": 2, "reason": "Order a card's dispatch ids by the line of their L1 dispatch.start.", "line": 197},
  {"file": "src/workflow/escalation.mjs", "text": "    if (event.layer === 'L1' && event.event === 'dispatch.end' && exitAt === undefined && makers.has(event.dispatch) && Number.isInteger(event.exit)) exitAt = at;", "mentions": 1, "reason": "Find the first exit code a maker given the latest answer ended with.", "line": 198},
  {"file": "src/workflow/escalation.mjs", "text": "    sink.emitter({ layer: 'L2', card: number, dispatch }).emit('escalation.answers', { answers, ...(from === undefined ? {} : { from }) });", "mentions": 1, "reason": "Record escalation.answers under the maker's dispatch id, or none for a first read.", "line": 230},
  {"file": "src/workflow/facts.mjs", "text": "      return next.action === 'remove' ? next.following : next;", "mentions": 2, "reason": "Read the following action of a removal when deciding whether to read the owner's answer.", "line": 263},
  {"file":"src/workflow/escalation.mjs","text":"const times = (count) => (count === 1 ? 'once' : `${count} times`);","mentions":1,"reason":"Word a refusal counted once.","line":143},
  {"file": "src/workflow/judges.mjs", "text": "  const before = (role, state) => card.answered !== undefined && state === 'critical' && !ruledAfterAnswer(card.answered, governing.get(role).marker.dispatch);", "mentions": 1, "reason": "Order a critical ruling against the owner's answer by its marker's dispatch id.", "line": 456},
  {"file": "src/workflow/judges.mjs", "text": "  const unspent = new Set(answered === undefined ? [] : ruled.filter((marker) => !ruledAfterExit(answered, marker.dispatch)).map(pair));", "mentions": 1, "reason": "Count a round only where its marker's dispatch started after a maker's exit since the answer.", "line": 600},
  {"file": "src/workflow/next-action.mjs", "text": "    const ordinary = given.action === 'dispatch' && card.answered?.escalations !== undefined", "mentions": 1, "reason": "Name the answers an answered card's maker dispatch carries, and the line's head it continues from.", "line": 118},
  {"file": "src/workflow/judges.mjs", "text": "  const state = stateOf(owner) === 'critical' && card.answered !== undefined && !ruledAfterAnswer(card.answered, owner.marker.dispatch) ? 'revision' : stateOf(owner);", "mentions": 1, "reason": "Order the owner's critical ruling against the owner's answer by its marker's dispatch id.", "line": 533},
  {"file": "src/cli/setup-gate.mjs", "text": "import { descent } from '../execution/run.mjs';", "mentions": 1, "line": 11, "reason": "Import L1's descent answer, which setup-gate asks before any other read."},
  {"file": "src/cli/setup-gate.mjs", "text": "export const setupGate = ({ record = recording, ...options } = {}) => record((opened) => settingUp(opened, options));", "mentions": 2, "line": 107, "reason": "Run the verb's work, which asks L1's descent answer, sends the forge's reads and writes through L0, and asks GitHub for the App with curl and opens the browser through L0, inside the sink record opens.", "programs": ["git", "/bin/ps", "src/substrate/process-table.sh", "gh", "curl", "/usr/bin/open"]},
  {"file": "src/cli/setup-gate.mjs", "text": "async function settingUp(opened, { args = [], target = process.cwd(), env = process.env, pid = process.pid, host, readTimeout, ...sides } = {}) {", "mentions": 3, "line": 110, "reason": "Receive the engine environment whose dispatch mark L1's descent answer reads first, in the verb's work."},
  {"file": "src/substrate/confirmation.mjs", "text": "    response.once('close', stop);", "mentions": 1, "line": 91, "reason": "Stop the receiver once the response to the run's own confirmation closes; its once member collides with the CLI wrapper name, so it declares that wrapper's programs.", "programs": ["gh", "git", "claude", "codex", "/bin/sh", "/bin/ps", "src/substrate/process-table.sh", "/usr/sbin/lsof", "/usr/bin/lsof", "launchctl"]},
  {"file": "src/substrate/confirmation.mjs", "text": "    server.once('error', (error) => resolve(`Rigger could not listen on 127.0.0.1: ${error.message}`));", "mentions": 1, "line": 102, "reason": "Answer why the receiver could not listen on the loopback; its once member collides with the CLI wrapper name, so it declares that wrapper's programs.", "programs": ["gh", "git", "claude", "codex", "/bin/sh", "/bin/ps", "src/substrate/process-table.sh", "/usr/sbin/lsof", "/usr/bin/lsof", "launchctl"]},
  {"file": "src/substrate/browser.mjs", "text": "import { gitEnvironment } from './git-environment.mjs';", "mentions": 1, "line": 4, "reason": "Import the safe environment copier for the opener's command."},
  {"file": "src/substrate/browser.mjs", "text": "import { EVENT_REFUSED, NOT_STARTED, runCommand } from './process.mjs';", "mentions": 1, "line": 5, "reason": "Import the sole L0 starter, through which the opener runs /usr/bin/open."},
  {"file": "src/substrate/browser.mjs", "text": "export async function openBrowser(address, { emitter, platform = process.platform, run = runCommand } = {}) {", "mentions": 2, "line": 28, "reason": "Default the opener's command runner to the sole L0 starter."},
  {"file": "src/substrate/browser.mjs", "text": "    return answered(await run({ command: '/usr/bin/open', args: [address], cwd: process.cwd(), env: gitEnvironment(), timeout: OPEN_TIMEOUT, emitter }));", "mentions": 4, "line": 31, "reason": "Run /usr/bin/open with the page's address and a copied engine environment through the sole L0 starter, for at most its bound.", "programs": ["/usr/bin/open"]},
  {"file": "src/substrate/forge/app.mjs", "text": "  remove: (slug, owner) => `${settings(owner)}/${slug}/advanced`,", "mentions": 1, "line": 134, "reason": "Compose the page where an App's owner deletes it."},
  {"file": "src/cli/setup-gate.mjs", "text": "const deletion = pages.remove;", "mentions": 1, "line": 391, "reason": "Take the App side's composer of the page where an App's owner deletes it, which the run names."},
  {"file": "src/cli/setup-gate.mjs", "text": "import { receiveConfirmation } from '../substrate/confirmation.mjs';", "mentions": 1, "line": 13, "reason": "Import L0's receiver of the browser's confirmation, which listens on the loopback alone."},
  {"file": "src/cli/setup-gate.mjs", "text": "  const with_ = { reads: repositoryReads, writes: settingsWriteSide, app: appSide, receive: receiveConfirmation, open: openBrowser, kept: readEvents, say: (line) => process.stdout.write(`${line}\\n`), ...sides, clock: (host ?? realHost).clock };", "mentions": 1, "line": 117, "reason": "Default each dependency the verb takes to its real module, the receiver among them."},
  {"file": "src/substrate/confirmation.mjs", "text": "export async function receiveConfirmation({ form, refused, draw = randomBytes, serve = createServer }) {", "mentions": 1, "line": 55, "reason": "Declare the receiver, whose listener is in the run's own process and stops on every path the verb returns through."},
  {"file": "src/cli/setup-gate.mjs", "text": "  const descended = await descent({ env, pid, repository: named, state: STATE, sink, host, readTimeout });", "mentions": 2, "line": 114, "reason": "Ask L1 whether the run's process descends from a dispatch, before its arguments, config or forge.", "programs": ["git", "/bin/ps", "src/substrate/process-table.sh"]},
  {"file": "src/cli/setup-gate.mjs", "text": "      else if (failure?.made !== undefined) reply = { outcome: 'confirmed', id: failure.made.answer?.id };", "mentions": 1, "line": 289, "reason": "Take the forge's answer from a write the settings-write side marked made."},
  {"file": "src/cli/setup-gate.mjs", "text": "      else if (failure?.code === EVENT_REFUSED) reply = failure.answer ?? { outcome: 'unconfirmed' };", "mentions": 1, "line": 290, "reason": "Take the sorted answer an EVENT_REFUSED failure of a settings write carries, or none, which leaves the write unconfirmed."},
  {"file": "src/cli/setup-gate.mjs", "text": "    if (creates && reply.outcome === 'confirmed' && (failure?.made !== undefined && (failure.answer === undefined || unrecorded.includes('settings.created')))) {", "mentions": 1, "line": 296, "reason": "Tell a creation whose settings.created was never recorded from one recorded."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "      throw Object.assign(new Error(`${name} on ${board.repo}: the forge made the write, and gh answered no JSON`), { made: { answer: null } });", "mentions": 1, "line": 53, "reason": "Mark a write the forge made whose answer was no JSON."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "      throw Object.assign(new Error(`${name} on ${board.repo}: the forge made the write, and gh answered no ${creates} id`), { made: { answer } });", "mentions": 1, "line": 56, "reason": "Mark a creation the forge made whose answer held no id."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "    return { outcome: 'confirmed', answer };", "mentions": 1, "line": 58, "reason": "Hand back a confirmed write's answer."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "    const fields = { kind, id: answer.answer.id };", "mentions": 1, "line": 62, "reason": "Take a confirmed creation's id for settings.created."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "    const sort = (said) => (said.status === 0 && !said.timedOut ? (secret ? { outcome: 'confirmed', answer: null } : confirmed(name, said, creates)) : unsuccessful(said, secret));", "mentions": 1, "line": 73, "reason": "Confirm a secret write, which answers no body."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "        failure.answer = sort({ status: exit, timedOut, stdout: String(stdout), stderr: String(stderr) });", "mentions": 1, "line": 81, "reason": "Sort the result an EVENT_REFUSED failure of a settings write carries."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "      if (failure.answer.outcome !== 'confirmed') throw failure;", "mentions": 1, "line": 87, "reason": "Rethrow an EVENT_REFUSED failure whose sorted answer confirms nothing."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "      failure.made = { answer: failure.answer.answer };", "mentions": 3, "line": 88, "reason": "Mark an EVENT_REFUSED settings write made, with the forge's answer."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "      const unrecorded = creates ? created(creates, failure.answer) : null;", "mentions": 1, "line": 89, "reason": "Record settings.created for a creation whose call.end the sink refused."},
  {"file": "src/substrate/forge/settings-write.mjs", "text": "        code: EVENT_REFUSED, unrecorded: [unrecorded], made: { answer: answer.answer }, answer,", "mentions": 3, "line": 100, "reason": "Carry the made mark and the sorted answer on a refused settings.created."},
  {"file":"src/substrate/process.mjs","text":"  const printed = await run(host.lsof, listing(undefined, host), readTimeout, readTimeout, host);","mentions":2,"line":2610,"reason":"Read which directories a process works in through the reviewed census, changing nothing.","programs":["/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/workspace.mjs","text":"const HOLDING = ['judges', 'escalations', 'scratch'];","mentions":1,"line":1704,"reason":"Name the local worktree-root directories that hold a card's directories."},
  {"file":"src/execution/workspace.mjs","text":"  const held = entriesHeld(state, (entry) => entry.card === card || inside(entry.workspace) || inside(entry.scratch?.path) || (entry.unread ?? []).some(({ directory }) => inside(directory)), { host, readTimeout });","mentions":1,"line":1733,"reason":"Read the process-group record for the closed card before anything of it is removed.","programs":["/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/workspace.mjs","text":"  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card }), timeout, rejectFailedChecks: true, rejectWarnings: true, spared: (at) => hiddenLeftover(at, join(root, 'scratch')) });","mentions":1,"line":1741,"reason":"Open the reviewed git adapter for the closed card's workspace.","programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"  if (!(await adapter.isWorktree(real))) return `${workspace} is not a worktree of the repository, so L1 cannot read what it holds`;","mentions":1,"line":1743,"reason":"Check that git can read the closed card's workspace as a worktree.","programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"  const other = (await adapter.submodules(real))[0] ?? await nestedGit(real, { files: promises, stop: {}, passed: temporary });","mentions":1,"line":1747,"reason":"Read the workspace's submodules before its contents.","programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"  const { changed, untracked } = await adapter.workspaceContents(real, (await adapter.registration(real))?.branch);","mentions":2,"line":1748,"reason":"Read what the workspace holds uncommitted or untracked, whatever branch it has checked out.","programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"    else await removeCardDirectories({ ...options, sink: noting });","mentions":1,"line":1772,"reason":"Remove the closed card's directories through the reviewed removal.","programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"export const closedCardsHandle = (held) => ({ list: () => cardsWithDirectories(held), remove: (card) => removeClosedCard({ ...held, card }) });","mentions":3,"line":1782,"reason":"Bind what the verb holds to the reviewed look for closed cards' directories.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/cli/once.mjs","text":"    remove: async (card) => {","mentions":1,"line":355,"reason":"Hand L3 the printing wrapper of the closed card's removal."},
  {"file":"src/cli/once.mjs","text":"      const { left, unrecorded } = await closed.remove(card);","mentions":1,"line":356,"reason":"Ask L1 to remove one closed card's directories.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/scheduling/loop.mjs","text":"      if (read === 'closed' && (await closedCards.remove(card)).unrecorded !== undefined) return true;","mentions":2,"line":1270,"reason":"Have L1 remove a card the forge answers closed, at a drain.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/substrate/process.mjs","text":"export async function directoriesInUse(directories, { host = realHost, readTimeout = READ_TIMEOUT } = {}) {","mentions":1,"line":2605,"reason":"Declare the census read of which directories hold a working process.","programs":["/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/workspace.mjs","text":"import { EVENT_REFUSED, NOT_STARTED, directoriesInUse, whenElapsed } from '../substrate/process.mjs';","mentions":1,"line":10,"reason":"Import the reviewed census of working directories."},
  {"file":"src/execution/workspace.mjs","text":"async function keptWhole({ host, state, root, name, card, repository, sink, record, timeout, readTimeout }) {","mentions":1,"line":1729,"reason":"Declare the checks that keep every directory of a closed card.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/workspace.mjs","text":"  const busy = await directoriesInUse(directories.filter((directory) => statSync(directory, { throwIfNoEntry: false })?.isDirectory()), { host, readTimeout });","mentions":1,"line":1735,"reason":"Ask the census whether a process works in the closed card's directories.","programs":["/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/workspace.mjs","text":"export async function removeClosedCard(options) {","mentions":1,"line":1760,"reason":"Declare the removal of one closed card's directories.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/workspace.mjs","text":"    const why = await keptWhole({ ...options, name }).catch((failure) => { if (failure.code === EVENT_REFUSED) throw failure; return `L1 could not check what the card's directories hold: ${failure.message}`; });","mentions":1,"line":1770,"reason":"Run every keeping check before anything of the card is removed.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/execution/workspace.mjs","text":"async function readWorkspaceLeft({ host, card, dispatch, path, branch, start, repository, sink }) {","mentions":3,"reason":"Declare L1's read of what a maker left unsaved, under its dispatch.","line":166},
  {"file":"src/execution/workspace.mjs","text":"  const adapter = workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card, dispatch }), rejectWarnings: true });","mentions":2,"reason":"Read what the maker left through L0's queued git adapter.","line":167,"programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"    if (!(await adapter.isWorktree(path))) throw new Error(`${path} is not a linked worktree of this repository`);","mentions":1,"reason":"Count only in a linked worktree of the repository.","line":178,"programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"    if ((await adapter.submodules(path)).length > 0) return 'the workspace holds a submodule';","mentions":1,"reason":"Ask for submodules before git status could enter one.","line":180,"programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"    const { changed, untracked } = await adapter.workspaceContents(path);","mentions":1,"reason":"Read the uncommitted files the maker left.","line":181,"programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"  return { files, commits: await counted(async () => (await adapter.unpushed(branch, start)).count) };","mentions":1,"reason":"Count the maker's commits never pushed, writing nothing.","line":184,"programs":["git"]},
  {"file":"src/execution/workspace.mjs","text":"  handle.left = ({ card, dispatch, path, branch, start }) => readWorkspaceLeft({ host, card, dispatch, path, branch, start, repository, sink });","mentions":6,"reason":"Expose L1's count of what a maker left on the reviewed workspace handle.","line":1824,"programs":["git"]},
  {"file":"src/cli/once.mjs","text":"  const closed = closedCardsHandle({ host, state, root, topic: worktreeTopic(config), repository: named, sink, record, readTimeout });","mentions":1,"line":345,"reason":"Bind the look for closed cards' directories to the repository, record and sink the invocation holds.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/scheduling/loop.mjs","text":"  const removeClosed = (failures) => closedCards.list().length > 0 && inTurn(async () => {","mentions":1,"line":1143,"reason":"Declare the drain's look for closed cards' directories.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  {"file":"src/scheduling/loop.mjs","text":"      if (recorded && !(await removeClosed(failures))) drained?.();","mentions":1,"line":1813,"reason":"Look for closed cards' directories when a run drains.","programs":["git","/bin/ps","src/substrate/process-table.sh","/usr/sbin/lsof","/usr/bin/lsof"]},
  // The modules the verbs reach since they claim through the Temporal Service (#2043): the activities, the workers, the claims boundary and the live re-read.
  { file: 'src/cli/once.mjs', text: 'import { throughL0 } from \'../substrate/forge/runners.mjs\';', mentions: 1, reason: 'Import L0\'s forge spawn, which the verb hands the activities as their forge send.', line: 20 },
  { file: 'src/cli/once.mjs', text: '  const memory = !inline && verb === \'run\' && Object.keys(config.clock?.triggers ?? {}).length === 0 ? { actions: new Set(), deferred: new Set(), barred: new Set() } : undefined;', mentions: 1, reason: mentionsOnly('run'), line: 619 },
  { file: 'src/cli/once.mjs', text: '    const through = send ?? throughL0;', mentions: 1, reason: 'The activities\' forge send: the test\'s where one is given, else L0\'s forge spawn.', line: 628 },
  { file: 'src/cli/once.mjs', text: '    const readsThrough = (via) => (card, dispatch) => repositoryReads(forge, { send: via, emitter: sink.emitter({ layer: \'L0\', card, dispatch }) });', mentions: 1, reason: mentionsOnly('dispatch'), line: 630 },
  { file: 'src/cli/once.mjs', text: '        const tip = await workspaceTip({ card, dispatch, path, branch: topicFor(topic, card), repository: named });', mentions: 1, reason: mentionsOnly('dispatch'), line: 637 },
  { file: 'src/cli/once.mjs', text: '      board, columns: config.board.columns, send: through, sink, readRecord, memory: shared, l2, state, environment: process.env, host, readTimeout,', mentions: 2, reason: 'Hand the activities the account environment each dispatch is given, as v0\'s loop is handed it.', line: 646 },
  { file: 'src/cli/once.mjs', text: '      names: configNames({ ...config, provisioning: config.provisioning ?? {} }),', mentions: 2, reason: 'Name the configured provisioning steps among the values the Service may store.', line: 652 },
  { file: 'src/cli/once.mjs', text: '        workspace: await workspaceHandle({ host, root, topic, repository: named, sink: recording, keeping }),', mentions: 1, reason: 'Hand the activities L1\'s workspace maker over git for the claim\'s workspace.', line: 654, programs: ['git'] },
  { file: 'src/cli/once.mjs', text: '        judgeDirectory: judgeDirectoryHandle({ host, root, topic, repository: named, sink: recording, record }),', mentions: 1, reason: 'Hand the activities L1\'s maker of a judge\'s directory over git.', line: 655, programs: ['git'] },
  { file: 'src/cli/once.mjs', text: '        escalationDirectory: escalationDirectoryHandle({ host, root, topic, repository: named, sink: recording }),', mentions: 1, reason: 'Hand the activities L1\'s maker of an escalation role\'s directory over git.', line: 656, programs: ['git'] },
  { file: 'src/cli/once.mjs', text: '        removeDirectories: (card) => removeCardDirectories({ host, root, topic, card, repository: named, sink: recording, record }),', mentions: 2, reason: 'Hand the activities L1\'s removal of a closed card\'s directories over git.', line: 657, programs: ['git'] },
  { file: 'src/cli/once.mjs', text: '        removeScratch: scratchRemover(recording),', mentions: 2, reason: 'Hand the activities L1\'s scratch removal, recorded under the verb\'s sink.', line: 658, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/once.mjs', text: '        emptyDirectory: emptier(recording),', mentions: 2, reason: 'Hand the activities L1\'s emptying of a finished directory, recorded under the verb\'s sink.', line: 659, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/config/live.mjs', text: 'import { asked, consumerConfig } from \'../cli/doctor.mjs\';', mentions: 1, reason: mentionsOnly('asked'), line: 6 },
  { file: 'src/config/live.mjs', text: 'export function liveHeartbeat({ target, started, emitter, ask = asked }) {', mentions: 2, reason: mentionsOnly('asked'), line: 24 },
  { file: 'src/config/live.mjs', text: '      const { pair, refusals } = await readInThread({ target, started }, (command, args, timeout) => ask(command, args, { emitter, timeout }));', mentions: 3, reason: 'The re-read thread asks its parent to run each git read, under the parent\'s emitter and the bound given.', line: 29, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/config/live.mjs', text: 'function askParent(command, args, { timeout }) {', mentions: 2, reason: 'The re-read thread\'s ask: send one git read to the parent and await its answer.', line: 54 },
  { file: 'src/config/live.mjs', text: '    parentPort.once(\'message\', ({ said, failure }) => (failure ? reject(Object.assign(new Error(failure.message), { code: failure.code })) : resolve(said)));', mentions: 1, reason: 'Await the parent\'s one answer to the thread\'s git read; its once member collides with the CLI wrapper name, which N8 counts a start.', line: 56, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/config/live.mjs', text: '    parentPort.postMessage({ command, args, timeout });', mentions: 1, reason: 'Post the thread\'s git read to the parent, which runs it through L0.', line: 57 },
  { file: 'src/config/live.mjs', text: 'function readInThread(asking, run) {', mentions: 2, reason: mentionsOnly('run'), line: 65 },
  { file: 'src/config/live.mjs', text: '    const thread = new Worker(new URL(import.meta.url), { workerData: asking });', mentions: 1, reason: 'Start the re-read thread on this module itself, which `rereadImport` admits.', line: 67 },
  { file: 'src/config/live.mjs', text: '    thread.on(\'message\', async ({ answer, command, args, timeout }) => {', mentions: 2, reason: 'Receive a git read the re-read thread asks the parent to run.', line: 68 },
  { file: 'src/config/live.mjs', text: '        thread.postMessage({ said: await run(command, args, timeout) });', mentions: 2, reason: 'Run the thread\'s git read through the parent\'s L0 ask and post its answer back.', line: 71 },
  { file: 'src/config/live.mjs', text: '    thread.once(\'error\', (failure) => resolve({ refusals: [`the config could not be read again: ${failure?.message ?? failure}`] }));', mentions: 1, reason: 'Settle the re-read as refused where its thread fails; its once member collides with the CLI wrapper name, which N8 counts a start.', line: 77, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/config/live.mjs', text: '    thread.once(\'exit\', () => resolve({ refusals: [\'the config could not be read again: its thread ended without an answer\'] }));', mentions: 1, reason: 'Settle the re-read as refused where its thread exits unanswered; its once member collides with the CLI wrapper name, which N8 counts a start.', line: 78, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/config/live.mjs', text: 'if (!isMainThread && workerData?.target !== undefined) parentPort.postMessage({ answer: await judged(workerData.target, workerData.started) });', mentions: 1, reason: mentionsOnly('answer'), line: 82 },
  { file: 'src/scheduling/activities.mjs', text: 'import { roleDispatch } from \'../execution/role.mjs\';', mentions: 1, reason: 'Import L1\'s role preparation, which the dispatch activity starts each role through.', line: 14 },
  { file: 'src/scheduling/activities.mjs', text: 'import { dispatch as dispatchOnL1, earlierAttemptsEnded, endRecordedGroups, preparationStop } from \'../execution/run.mjs\';', mentions: 5, reason: 'Import L1\'s dispatch, its check that earlier attempts ended, its group ending and its preparation stop.', line: 15 },
  { file: 'src/scheduling/activities.mjs', text: 'import { stepDispatch } from \'../execution/step.mjs\';', mentions: 1, reason: 'Import L1\'s provisioning-step dispatch.', line: 16 },
  { file: 'src/scheduling/activities.mjs', text: '  dispatchStep: Object.freeze({ ...SETTLES, startToCloseTimeout: BEYOND }),', mentions: 1, reason: 'The Service\'s timeouts for the step dispatch activity.', line: 91 },
  { file: 'src/scheduling/activities.mjs', text: '  dispatchRole: Object.freeze({ ...SETTLES, startToCloseTimeout: BEYOND }),', mentions: 1, reason: 'The Service\'s timeouts for the role dispatch activity.', line: 92 },
  { file: 'src/scheduling/activities.mjs', text: '  if (name !== \'dispatchStep\' && name !== \'dispatchRole\') return limits;', mentions: 2, reason: 'Only the two dispatch activities take the heartbeat settings.', line: 105 },
  { file: 'src/scheduling/activities.mjs', text: 'export const ACTIONS = Object.freeze([\'dispatch\', \'judge\', \'continue\', \'remove\', \'move\', \'return\', \'merge\', \'escalate\', \'refuse\', \'ignore\', \'again\', \'hold\', \'stop\', \'settled\']);', mentions: 3, reason: mentionsOnly('dispatch', 'remove'), line: 119 },
  { file: 'src/scheduling/activities.mjs', text: 'const OUTCOMES = [\'moved\', \'kept\', \'routed\', \'placed\', \'closed\', \'gone\', \'review\', \'escalate\', \'set-aside\', \'withheld\', \'left\', \'merged\', \'already merged\', \'refused\', \'not merged\', \'made\', \'removed\', \'ran\', \'ended\', \'unmade\', \'unstarted\', \'again\', \'settled\', \'held\'];', mentions: 2, reason: mentionsOnly('ended'), line: 126 },
  { file: 'src/scheduling/activities.mjs', text: '    if (failure.code === ENDED) return FAILURE_TYPES.ended;', mentions: 1, reason: mentionsOnly('ended'), line: 154 },
  { file: 'src/scheduling/activities.mjs', text: '  const run = () => activityInfo().workflowExecution.runId;', mentions: 1, reason: mentionsOnly('run'), line: 288 },
  { file: 'src/scheduling/activities.mjs', text: '  const of = (card) => (reports.get(card)?.run === run() ? reports.get(card) : undefined);', mentions: 2, reason: mentionsOnly('run'), line: 289 },
  { file: 'src/scheduling/activities.mjs', text: '    const judges = [...(of(card)?.reached?.judges ?? []).filter((each) => each.role !== role), { role, ...(outcome === undefined ? {} : { outcome }), ...(failure === undefined ? {} : { failure }) }];', mentions: 1, reason: mentionsOnly('judges'), line: 293 },
  { file: 'src/scheduling/activities.mjs', text: '    reached(card, { judges: judges.sort((one, other) => place(one) - place(other)) });', mentions: 1, reason: mentionsOnly('judges'), line: 295 },
  { file: 'src/scheduling/activities.mjs', text: '    of, told, reached, judged,', mentions: 1, reason: mentionsOnly('judged'), line: 298 },
  { file: 'src/scheduling/activities.mjs', text: '    category: among(CATEGORIES), outcome: among(OUTCOMES), pull: numbered, issue: numbered, unknown: (value) => value === true, gateBehind: (value) => value === true, held: among(HELD),', mentions: 1, reason: mentionsOnly('pull'), line: 325 },
  { file: 'src/scheduling/activities.mjs', text: '    role: among(names.roles), step: among(names.steps), round: numbered, prepare: (value) => value === true, judges: listOf(judge),', mentions: 2, reason: mentionsOnly('step', 'judges'), line: 328 },
  { file: 'src/scheduling/activities.mjs', text: '  ...(attempt.continuing && attempt.continued !== undefined ? { action: \'continue\', pull: attempt.continued.pull, head: attempt.continued.head } : {}),', mentions: 2, reason: mentionsOnly('pull'), line: 361 },
  { file: 'src/scheduling/activities.mjs', text: '  if (held?.run !== activityInfo().workflowExecution.runId) throw new Error(`card #${card} has no answer of L2\'s from this run, so there is nothing to carry out`);', mentions: 1, reason: mentionsOnly('run'), line: 366 },
  { file: 'src/scheduling/activities.mjs', text: '  if (answer.step !== undefined) return stepTimeout(answer.step);', mentions: 2, reason: mentionsOnly('step'), line: 376 },
  { file: 'src/scheduling/activities.mjs', text: '  if (answer.action !== \'judge\' || !(answer.judges?.length > 0)) return undefined;', mentions: 1, reason: mentionsOnly('judges'), line: 378 },
  { file: 'src/scheduling/activities.mjs', text: '  return Math.max(...answer.judges.flatMap((judge) => [judge.timeout, ...(judge.steps ?? []).map(stepTimeout)]));', mentions: 1, reason: mentionsOnly('judges'), line: 379 },
  { file: 'src/scheduling/activities.mjs', text: 'export const configNames = ({ roles = {}, provisioning = {} }) => ({ roles: [...Object.keys(roles), OWNER], steps: Object.keys(provisioning) });', mentions: 2, reason: 'Name the configured roles and provisioning steps the Service may store.', line: 387 },
  { file: 'src/scheduling/activities.mjs', text: '  if (ran.concluded?.dispatch !== outcome.dispatch) ran.concluded = { dispatch: outcome.dispatch, answer: concluding(held, role, judge, outcome) };', mentions: 8, reason: countedStart('concluding'), line: 448, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  return ran.concluded.answer;', mentions: 2, reason: mentionsOnly('answer'), line: 449 },
  { file: 'src/scheduling/activities.mjs', text: '    return held?.run === activityInfo().workflowExecution.runId ? held : undefined;', mentions: 1, reason: mentionsOnly('run'), line: 506 },
  { file: 'src/scheduling/activities.mjs', text: '  const keep = (card, item, answer, attempt = ours(card)?.attempt, decided = {}) => answers.set(card, { run: activityInfo().workflowExecution.runId, item, answer, attempt, labelReads: ours(card)?.labelReads ?? {}, ...decided });', mentions: 4, reason: mentionsOnly('attempt', 'run', 'answer'), line: 510 },
  { file: 'src/scheduling/activities.mjs', text: '    const next = { id: randomUUID(), number: (held?.attempt?.number ?? 0) + 1 };', mentions: 1, reason: mentionsOnly('attempt'), line: 520 },
  { file: 'src/scheduling/activities.mjs', text: '    if (held?.attempt !== undefined && answer.action === \'again\') return { ...held.attempt, settled: false, workspace: undefined, unmade: undefined, unstarted: undefined, ...fresh, firstFailure: held.attempt.firstFailure ?? answer.failure, ...next };', mentions: 3, reason: mentionsOnly('attempt'), line: 527 },
  { file: 'src/scheduling/activities.mjs', text: '    if (answer.action !== \'dispatch\') return undefined;', mentions: 1, reason: mentionsOnly('dispatch'), line: 528 },
  { file: 'src/scheduling/activities.mjs', text: '    return held?.attempt?.settled === false ? held.attempt : { item, line, continuing: answer.from !== undefined, startsFrom: answer.from, rulings: [], settled: false, ...fresh, ...next };', mentions: 2, reason: mentionsOnly('attempt'), line: 529 },
  { file: 'src/scheduling/activities.mjs', text: '    const run = activityInfo().workflowExecution.runId;', mentions: 1, reason: mentionsOnly('run'), line: 561 },
  { file: 'src/scheduling/activities.mjs', text: '    for (let hold = causes.get(key); hold?.run === run; hold = causes.get(key)) {', mentions: 2, reason: mentionsOnly('run'), line: 563 },
  { file: 'src/scheduling/activities.mjs', text: '    const hold = { run, answer, closing, closer };', mentions: 3, reason: mentionsOnly('run', 'answer'), line: 584 },
  { file: 'src/scheduling/activities.mjs', text: '    for (const { issue, why, step } of closeFailures({ left, unread })) {', mentions: 1, reason: mentionsOnly('step'), line: 630 },
  { file: 'src/scheduling/activities.mjs', text: '        sink.emitter({ layer: \'L3\', card }).emit(\'notice.failed\', { hold: opened[0].id, ...(issue === undefined ? {} : { issue }), step, cause: why });', mentions: 2, reason: mentionsOnly('step'), line: 633 },
  { file: 'src/scheduling/activities.mjs', text: '      logged(`card #${card}\'s ${step} once its limit reset`, new Error(said));', mentions: 1, reason: mentionsOnly('step'), line: 637 },
  { file: 'src/scheduling/activities.mjs', text: '      return { attempt: started + startToCloseTimeoutMs - MARGIN, beat: sent + heartbeatTimeoutMs - MARGIN };', mentions: 1, reason: mentionsOnly('attempt'), line: 711 },
  { file: 'src/scheduling/activities.mjs', text: '    const fenced = async (command, args, via) => {', mentions: 1, reason: 'Receive a forge call to fence against the card\'s ended claim.', line: 731 },
  { file: 'src/scheduling/activities.mjs', text: '      if (via.side === \'read\') return send(command, args, via);', mentions: 2, reason: 'Hand a forge read to the forge send unfenced.', line: 732 },
  { file: 'src/scheduling/activities.mjs', text: '        && ending(beat).beat < ending(beat).attempt && ending(beat).beat - at < via.timeout) {', mentions: 1, reason: mentionsOnly('attempt'), line: 746 },
  { file: 'src/scheduling/activities.mjs', text: '      const ends = confirmed ? limits && Math.min(limits.attempt, limits.beat) : until;', mentions: 1, reason: mentionsOnly('attempt'), line: 753 },
  { file: 'src/scheduling/activities.mjs', text: '      return send(command, args, { ...via, timeout: Math.min(via.timeout, left) });', mentions: 1, reason: 'Hand a forge write to the forge send with what is left of its bound.', line: 760 },
  { file: 'src/scheduling/activities.mjs', text: '    if (answer?.failed !== undefined || unrecorded) throw Object.assign(new Error(\'L2\\\'s notice was not made whole\', { cause }), { answer, ...(unrecorded ? { code: EVENT_REFUSED } : {}) });', mentions: 1, reason: mentionsOnly('answer'), line: 778 },
  { file: 'src/scheduling/activities.mjs', text: '    if (hold?.run !== activityInfo().workflowExecution.runId) return false;', mentions: 1, reason: mentionsOnly('run'), line: 802 },
  { file: 'src/scheduling/activities.mjs', text: '    const attempt = own?.attempt;', mentions: 1, reason: mentionsOnly('attempt'), line: 815 },
  { file: 'src/scheduling/activities.mjs', text: '    const handed = { attempt: attempt.number, firstFailure: attempt.firstFailure, continuing: attempt.continued, outcomes: attempt.workspace === undefined ? undefined : attempt.outcomes, maker: attempt.maker, workspace: attempt.unmade };', mentions: 1, reason: mentionsOnly('attempt'), line: 817 },
  { file: 'src/scheduling/activities.mjs', text: '    const judged = Object.fromEntries(own.answer.judges.map(({ role }) => [role, { decision: own.panel[role]?.decision }]));', mentions: 2, reason: mentionsOnly('answer', 'judges'), line: 889 },
  { file: 'src/scheduling/activities.mjs', text: '    const decision = own.ask({ judged });', mentions: 1, reason: mentionsOnly('judged'), line: 890 },
  { file: 'src/scheduling/activities.mjs', text: '    const result = storable({ action: decision.action, code: decision.code ?? null, pull: decision.pull, head: decision.head, category: decision.category, withheld: decision.withheld }, columns, names);', mentions: 2, reason: mentionsOnly('pull'), line: 891 },
  { file: 'src/scheduling/activities.mjs', text: '    keep(card, own.item, decision, undefined, { judged: own.judged });', mentions: 2, reason: mentionsOnly('judged'), line: 893 },
  { file: 'src/scheduling/activities.mjs', text: '    if (decision.action === \'hold\' && decision.limit === undefined) report?.judged(card, decision.role, undefined, await heldJudge(card, decision));', mentions: 2, reason: 'Record a held judge in the claim\'s report; its judged member collides with L3\'s wrapper name, which N8 counts a start.', line: 894, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      return { maker: await l2.composed(card, next.maker, id, attempt.continued?.head ?? card.head, attempt.continued?.pull, { kept: attempt.workspace.kept ?? [], continued: attempt.continuing }) };', mentions: 1, reason: mentionsOnly('pull'), line: 910 },
  { file: 'src/scheduling/activities.mjs', text: '      if (own?.answer.action === \'judge\' && Object.keys(own.panel ?? {}).length > 0) return paneled(card, own);', mentions: 2, reason: countedStart('paneled'), line: 931, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const owed = said.action === \'remove\' ? said.following : said;', mentions: 2, reason: mentionsOnly('remove'), line: 947 },
  { file: 'src/scheduling/activities.mjs', text: '      const makerId = [\'dispatch\', \'continue\'].includes(next.action) && next.step === undefined && next.maker !== undefined && begun !== undefined ? `d-${randomUUID()}` : undefined;', mentions: 2, reason: mentionsOnly('dispatch', 'step'), line: 943 },
  { file: 'src/scheduling/activities.mjs', text: '      const judged = (own?.judged ?? 0) + (next.action === \'judge\' ? 1 : 0);', mentions: 1, reason: mentionsOnly('judged'), line: 954 },
  { file: 'src/scheduling/activities.mjs', text: '      const dispatching = [\'dispatch\', \'continue\'].includes(next.action) && attempt !== undefined;', mentions: 1, reason: mentionsOnly('dispatch'), line: 956 },
  { file: 'src/scheduling/activities.mjs', text: '        action: answer.action, code: answer.code ?? null, following: answer === next ? undefined : next.action, pull: next.pull, head: next.head, to: next.to, category: next.category, ...decided,', mentions: 3, reason: mentionsOnly('pull'), line: 967 },
  { file: 'src/scheduling/activities.mjs', text: '        ...(dispatching ? { round, prepare: attempt.workspace === undefined || undefined, step: next.step?.name, role: next.maker?.role ?? (next.step === undefined ? undefined : makerOf(item)) } : {}),', mentions: 3, reason: mentionsOnly('step'), line: 961 },
  { file: 'src/scheduling/activities.mjs', text: '        ...(next.action === \'judge\' ? { round, judges: (next.judges ?? []).map(({ role, steps = [] }) => ({ role, steps: steps.map(({ name }) => name) })) } : {}),', mentions: 2, reason: mentionsOnly('judges'), line: 962 },
  { file: 'src/scheduling/activities.mjs', text: '      keep(card, item, composed.maker === undefined ? next : { ...next, maker: composed.maker }, attempt, { judged, round, ask, settleJudge, closeHold: (answer) => closed(card, answer), ...(composed.refused === undefined ? { makerId } : {}), ...(next.action === \'judge\' ? { panel: {} } : {}) });', mentions: 4, reason: countedStart('closed'), line: 970, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      if (next.action === \'judge\') report?.told(card, { named: [...new Set([...(report.of(card)?.named ?? []), ...next.judges.map(({ role }) => role)])] });', mentions: 1, reason: mentionsOnly('judges'), line: 976 },
  { file: 'src/scheduling/activities.mjs', text: '      const { item, answer } = kept(card);', mentions: 1, reason: mentionsOnly('answer'), line: 982 },
  { file: 'src/scheduling/activities.mjs', text: '      if (![\'dispatch\', \'judge\', \'continue\', \'move\'].includes(answer.action)) throw new Error(`card #${card} was answered ${answer.action}, which makes no column change`);', mentions: 1, reason: mentionsOnly('dispatch'), line: 983 },
  { file: 'src/scheduling/activities.mjs', text: '      if (hold?.run !== activityInfo().workflowExecution.runId) throw new Error(`card #${card} has no hold of this run\'s to give notice of`);', mentions: 1, reason: mentionsOnly('run'), line: 995 },
  { file: 'src/scheduling/activities.mjs', text: '      const { item, answer } = kept(card);', mentions: 1, reason: mentionsOnly('answer'), line: 1011 },
  { file: 'src/scheduling/activities.mjs', text: '      keep(card, item, routed, undefined, routed.action === \'dispatch\' ? { escalation: answer } : {});', mentions: 1, reason: mentionsOnly('dispatch'), line: 1014 },
  { file: 'src/scheduling/activities.mjs', text: '      if (routed.action === \'dispatch\') {', mentions: 1, reason: mentionsOnly('dispatch'), line: 1015 },
  { file: 'src/scheduling/activities.mjs', text: '      if (report?.of(card)?.reached?.judges === undefined) report?.reached(card, routed);', mentions: 1, reason: mentionsOnly('judges'), line: 1021 },
  { file: 'src/scheduling/activities.mjs', text: '      const { outcome, dispatch } = held.role;', mentions: 1, reason: mentionsOnly('dispatch'), line: 1037 },
  { file: 'src/scheduling/activities.mjs', text: '      const hold = await limitSettled(card, held.item, held.answer.role.role, { ...outcome, dispatch, started: held.role.started });', mentions: 3, reason: countedStart('limitSettled'), line: 1038, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const ended = await settledAfter(card, \'routed role\', hold, () => guarded().roleSettled(held.item, held.escalation, outcome, { dispatch, firstFailure: held.roleFailure }));', mentions: 1, reason: mentionsOnly('dispatch'), line: 1039 },
  { file: 'src/scheduling/activities.mjs', text: '      if (ended?.action !== \'again\') report?.reached(card, { action: \'handled\', escalationRole: { role: held.answer.role.role, outcome, settled: ended } });', mentions: 1, reason: mentionsOnly('answer'), line: 1040 },
  { file: 'src/scheduling/activities.mjs', text: '      report?.judged(card, role, outcome);', mentions: 1, reason: 'Record a settled judge\'s outcome in the claim\'s report; its judged member collides with L3\'s wrapper name, which N8 counts a start.', line: 1071, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const { attempt } = held;', mentions: 1, reason: mentionsOnly('attempt'), line: 1085 },
  { file: 'src/scheduling/activities.mjs', text: '        return { outcome: \'review\', pull: settled.open[0].number, head: settled.open[0].head, ...hold };', mentions: 1, reason: mentionsOnly('pull'), line: 1122 },
  { file: 'src/scheduling/activities.mjs', text: '    settleMerge: async ({ card, pull, outcome, unknown = false, gateBehind = false }) => {', mentions: 1, reason: mentionsOnly('pull'), line: 1136 },
  { file: 'src/scheduling/activities.mjs', text: '      if (held.answer.action !== \'merge\') throw new Error(`card #${card} was answered ${held.answer.action}, so there is no merge to settle`);', mentions: 2, reason: mentionsOnly('answer'), line: 1138 },
  { file: 'src/scheduling/activities.mjs', text: '      const target = { pull, head: held.answer.head };', mentions: 2, reason: mentionsOnly('pull', 'answer'), line: 1140 },
  { file: 'src/scheduling/activities.mjs', text: '    merge: async ({ card, pull, head }) => {', mentions: 1, reason: mentionsOnly('pull'), line: 1161 },
  { file: 'src/scheduling/activities.mjs', text: '      const target = { pull, head };', mentions: 1, reason: mentionsOnly('pull'), line: 1164 },
  { file: 'src/scheduling/activities.mjs', text: '        ({ ended, answer, failure } = await merging(card, target, beat));', mentions: 2, reason: mentionsOnly('ended', 'answer'), line: 1175 },
  { file: 'src/scheduling/activities.mjs', text: '      report?.reached(card, { action: \'merge\', pull, head, merge: ended });', mentions: 1, reason: mentionsOnly('pull'), line: 1184 },
  { file: 'src/scheduling/activities.mjs', text: '      ({ item, again, ended, failure } = await reread(card, target));', mentions: 1, reason: mentionsOnly('ended'), line: 1226 },
  { file: 'src/scheduling/activities.mjs', text: '          failure = new Error(`card #${card}\'s merge of pull request #${target.pull} was made, and the event sink refused to record it: ${unrecordedNamed(thrown)}`, { cause: thrown });', mentions: 1, reason: mentionsOnly('pull'), line: 1254 },
  { file: 'src/scheduling/activities.mjs', text: '          ended = { ...named(thrown.made.answer), sha: thrown.made.answer.sha };', mentions: 2, reason: mentionsOnly('answer'), line: 1255 },
  { file: 'src/scheduling/activities.mjs', text: '          failure = new Error(`card #${card}\'s merge of pull request #${target.pull} failed: ${thrown.message}`, { cause: thrown });', mentions: 1, reason: mentionsOnly('pull'), line: 1257 },
  { file: 'src/scheduling/activities.mjs', text: '    return { ended, answer, failure };', mentions: 2, reason: mentionsOnly('ended', 'answer'), line: 1264 },
  { file: 'src/scheduling/activities.mjs', text: '      const unchanged = again.action === \'merge\' && again.pull === target.pull && again.head === target.head;', mentions: 2, reason: mentionsOnly('pull'), line: 1278 },
  { file: 'src/scheduling/activities.mjs', text: '      if (again.pull !== undefined) details.push(`pull request #${again.pull}`);', mentions: 2, reason: mentionsOnly('pull'), line: 1280 },
  { file: 'src/scheduling/activities.mjs', text: '      if (again.judges !== undefined) details.push(`judges ${again.judges.map(({ role, facts: read }) => `${role} at ${read.head}`).join(\', \')}`);', mentions: 2, reason: mentionsOnly('judges'), line: 1284 },
  { file: 'src/scheduling/activities.mjs', text: '        ? `L2 answered ${details.join(\' at \')}, after the lane pulled pull request #${target.pull} at head ${target.head}`', mentions: 1, reason: mentionsOnly('pull'), line: 1286 },
  { file: 'src/scheduling/activities.mjs', text: '      return { item, again, ...(unchanged ? {} : { ended: { outcome: \'not merged\', action: again.action, reason } }), failure: null };', mentions: 1, reason: mentionsOnly('ended'), line: 1288 },
  { file: 'src/scheduling/activities.mjs', text: '      return { ended: { outcome: \'not merged\', reason: thrown.message }, failure };', mentions: 1, reason: mentionsOnly('ended'), line: 1291 },
  { file: 'src/scheduling/activities.mjs', text: 'export function dispatchActivities({ answers, reports, memory, columns, state, sink: recording, environment, workspace, judgeDirectory, escalationDirectory, removeDirectories, removeScratch, emptyDirectory, l2, makerOf, contact, host, readTimeout, dispatch = dispatchOnL1, role = roleDispatch, endEarlier = earlierAttemptsEnded, now = Date.now, after = (delay, done) => whenElapsed(delay, done, { hold: true }) }) {', mentions: 10, reason: 'Receive the account environment, L1\'s directory handles and L1\'s dispatch, role preparation and group checks.', line: 1335 },
  { file: 'src/scheduling/activities.mjs', text: '    const judge = held.answer.action === \'judge\' ? held.answer.judges?.find((each) => each.role === role) : undefined;', mentions: 3, reason: mentionsOnly('answer', 'judges'), line: 1348 },
  { file: 'src/scheduling/activities.mjs', text: '    if (judge === undefined) throw new Error(`card #${held.item.number} was answered ${held.answer.action}, which names no judge ${role}`);', mentions: 1, reason: mentionsOnly('answer'), line: 1349 },
  { file: 'src/scheduling/activities.mjs', text: '    const place = role === undefined ? held.attempt?.workspace : held.directories?.[role];', mentions: 2, reason: mentionsOnly('attempt'), line: 1353 },
  { file: 'src/scheduling/activities.mjs', text: '  const attemptKey = (held) => held.attempt?.id ?? held.run;', mentions: 2, reason: mentionsOnly('attempt', 'run'), line: 1358 },
  { file: 'src/scheduling/activities.mjs', text: '  const namedIn = (answer, role) => (answer?.action === \'judge\' ? answer.judges?.find((each) => each.role === role) : undefined);', mentions: 1, reason: mentionsOnly('judges'), line: 1362 },
  { file: 'src/scheduling/activities.mjs', text: '    if (held.panel === undefined) throw new Error(`card #${held.item.number} was answered ${held.answer.action}, which runs no panel`);', mentions: 1, reason: mentionsOnly('answer'), line: 1365 },
  { file: 'src/scheduling/activities.mjs', text: '  const beating = async (card, details, interval, run) => {', mentions: 1, reason: mentionsOnly('run'), line: 1385 },
  { file: 'src/scheduling/activities.mjs', text: '    cancelled.addEventListener(\'abort\', end, { once: true });', mentions: 1, reason: mentionsOnly('once'), line: 1418 },
  { file: 'src/scheduling/activities.mjs', text: '      [outcome] = await Promise.allSettled([unstopped(stopping.signal, \'the dispatch\').then(() => run(stopping.signal, noting(sink, refusals)))]);', mentions: 3, reason: mentionsOnly('signal', 'run'), line: 1424 },
  { file: 'src/scheduling/activities.mjs', text: '    if (lost && !cancelled.aborted) await new Promise((resolve) => { cancelled.addEventListener(\'abort\', resolve, { once: true }); });', mentions: 1, reason: mentionsOnly('once'), line: 1432 },
  { file: 'src/scheduling/activities.mjs', text: '  const roleRun = async ({ id, card, held, answer, directories, place, stopping, through, remember, l1 }) => {', mentions: 3, reason: mentionsOnly('answer'), line: 1465 },
  { file: 'src/scheduling/activities.mjs', text: '      const prepared = preparationStop({ id, card, attemptId: attemptKey(held), stopping, directory: state, sink: through, host, readTimeout });', mentions: 1, reason: 'Arm L1\'s preparation stop for the dispatch before its role is prepared.', line: 1473, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const handed = await role({ state, answer, ...directories, scratch: place.scratch, repository: place.repository, env: environment, sink: through, id, card, stopping: prepared });', mentions: 3, reason: 'Prepare and start the role\'s agent through L1, in its directories, with the account environment.', line: 1474, programs: ['git', 'claude', 'codex'] },
  { file: 'src/scheduling/activities.mjs', text: '    const ended = await scratchEnded({ path: scratch ?? settled.reason?.scratch, card, role: answer.role, dispatch: id, latest: held.labelReads, l2: bounded, removeScratch: (removed) => removeScratch({ ...removed, timeLeft, after }), sink });', mentions: 2, reason: 'Have L1 remove the ended dispatch\'s scratch directory, as v0\'s loop does.', line: 1490, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/scheduling/activities.mjs', text: '    if (held.answer.action !== \'dispatch\' || held.answer.role === undefined || place === undefined) throw new Error(`card #${card} has no routed role of this run\'s with its directory made`);', mentions: 3, reason: mentionsOnly('answer', 'dispatch'), line: 1506 },
  { file: 'src/scheduling/activities.mjs', text: '    const answer = dispatchedEscalation(held.answer.role, id);', mentions: 1, reason: mentionsOnly('answer'), line: 1508 },
  { file: 'src/scheduling/activities.mjs', text: '    const outcome = await beating(card, { role: answer.role, round: 1 }, interval, (stopping, through) => roleRun({ id, card, held, answer, directories, place, stopping, through }));', mentions: 3, reason: 'Run the escalation role\'s dispatch through L1 under the activity\'s heartbeat.', line: 1512, programs: ['git', 'claude', 'codex'] },
  { file: 'src/scheduling/activities.mjs', text: '    held.role = { outcome, dispatch: id, started: began };', mentions: 1, reason: mentionsOnly('dispatch'), line: 1513 },
  { file: 'src/scheduling/activities.mjs', text: '      sink.emitter({ layer: \'L3\', card, dispatch: id }).emit(\'dispatch\', fields);', mentions: 2, reason: mentionsOnly('dispatch'), line: 1534 },
  { file: 'src/scheduling/activities.mjs', text: '        const made = await unmade(() => escalationDirectory(card, held.answer.role.role, held.escalation.head));', mentions: 1, reason: mentionsOnly('answer'), line: 1552 },
  { file: 'src/scheduling/activities.mjs', text: '          report?.judged(card, judge, answered.outcome === \'withheld\' ? undefined : made);', mentions: 1, reason: 'Record a judge whose directory was not made in the claim\'s report; its judged member collides with L3\'s wrapper name, which N8 counts a start.', line: 1568, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      if (held.attempt === undefined) throw new Error(`card #${card} has no attempt of this run\'s to make a workspace for`);', mentions: 1, reason: mentionsOnly('attempt'), line: 1575 },
  { file: 'src/scheduling/activities.mjs', text: '      const made = await unmade(() => workspace(card, held.attempt.startsFrom));', mentions: 1, reason: mentionsOnly('attempt'), line: 1577 },
  { file: 'src/scheduling/activities.mjs', text: '        held.attempt.unmade = made;', mentions: 1, reason: mentionsOnly('attempt'), line: 1579 },
  { file: 'src/scheduling/activities.mjs', text: '      held.attempt.workspace = made.value;', mentions: 1, reason: mentionsOnly('attempt'), line: 1582 },
  { file: 'src/scheduling/activities.mjs', text: '        const { left, unrecorded } = await emptyDirectory({ card, role: judge, dispatch: judge === undefined ? held.attempt?.maker?.dispatch : held.panel?.[judge]?.concluded?.dispatch, escalated: held.labelReads.escalated, unread: labelsUnread(held.labelReads), head: held.settle?.open[0].head, provider: held.attempt?.provider });', mentions: 6, reason: mentionsOnly('dispatch', 'attempt'), line: 1590 },
  { file: 'src/scheduling/activities.mjs', text: '    dispatchStep: async ({ card, judge, step: name, interval }) => {', mentions: 2, reason: 'The step dispatch activity, which runs one configured provisioning step.', line: 1597 },
  { file: 'src/scheduling/activities.mjs', text: '      const step = judge === undefined ? held.answer.step : judgeOf(held, judge).steps?.find((each) => each.name === name);', mentions: 3, reason: mentionsOnly('step', 'answer'), line: 1599 },
  { file: 'src/scheduling/activities.mjs', text: '      if (step === undefined) throw new Error(`card #${card} was answered ${held.answer.action}, which names no ${judge === undefined ? \'step\' : `step ${name} for judge ${judge}`}`);', mentions: 3, reason: mentionsOnly('step', 'answer'), line: 1600 },
  { file: 'src/scheduling/activities.mjs', text: '      started(card, id, { step: step.name, ...(judge === undefined ? { attempt: held.attempt.number } : { role: judge }) }, `step \\`${step.name}\\``);', mentions: 5, reason: mentionsOnly('step', 'attempt'), line: 1603 },
  { file: 'src/scheduling/activities.mjs', text: '      const outcome = await beating(card, { role: judge ?? makerOf(held.item), round: held.round }, interval, (stopping, through) => dispatch({ id, card, attemptId: attemptKey(held), stopping, directory: state, sink: through, host, readTimeout, ...stepDispatch(step, judge === undefined ? place.path : place.head, environment) }));', mentions: 3, reason: 'Dispatch the configured provisioning step through L1 in its directory.', line: 1604, programs: ['/bin/sh'] },
  { file: 'src/scheduling/activities.mjs', text: '        held.attempt.outcomes.push({ ...outcome, dispatch: id });', mentions: 2, reason: mentionsOnly('attempt', 'dispatch'), line: 1606 },
  { file: 'src/scheduling/activities.mjs', text: '      const answer = held.ask({ judged: { [judge]: [...ran.steps] } });', mentions: 1, reason: mentionsOnly('judged'), line: 1612 },
  { file: 'src/scheduling/activities.mjs', text: '    dispatchRole: async ({ card, judge, escalation, interval }) => {', mentions: 1, reason: 'The role dispatch activity, which starts the maker\'s, a judge\'s or an escalation role\'s agent.', line: 1626 },
  { file: 'src/scheduling/activities.mjs', text: '      if (judge === undefined && held.answer.maker === undefined) throw new Error(`card #${card} was answered ${held.answer.action}, which names no maker`);', mentions: 2, reason: mentionsOnly('answer'), line: 1629 },
  { file: 'src/scheduling/activities.mjs', text: '      const answer = judge === undefined ? dispatchedEscalation(held.answer.maker, id) : namedIn(ready, judge);', mentions: 1, reason: mentionsOnly('answer'), line: 1643 },
  { file: 'src/scheduling/activities.mjs', text: '      started(card, id, { role: answer.role, tier: answer.tier, ...(judge === undefined ? { attempt: held.attempt.number } : {}) }, `role \\`${answer.role}\\``);', mentions: 2, reason: mentionsOnly('attempt'), line: 1644 },
  { file: 'src/scheduling/activities.mjs', text: '      if (ran !== undefined) ran.pending = l1.promise.then((outcome) => ({ judge: answer, outcome: { ...outcome, dispatch: id, started: began } }));', mentions: 1, reason: mentionsOnly('dispatch'), line: 1649 },
  { file: 'src/scheduling/activities.mjs', text: '        outcome = await beating(card, { role: answer.role, round: held.round }, interval, (stopping, through) => roleRun({ id, card, held, answer, directories, place, stopping, through, remember, l1 }));', mentions: 3, reason: 'Run the maker\'s or a judge\'s dispatch through L1 under the activity\'s heartbeat.', line: 1658, programs: ['git', 'claude', 'codex'] },
  { file: 'src/scheduling/activities.mjs', text: '        Object.assign(held.attempt, { maker: { ...outcome, dispatch: id, started: began }, provider: answer.provider });', mentions: 2, reason: mentionsOnly('attempt', 'dispatch'), line: 1663 },
  { file: 'src/scheduling/activities.mjs', text: '      const ended = { ...outcome, dispatch: id };', mentions: 1, reason: mentionsOnly('dispatch'), line: 1667 },
  { file: 'src/scheduling/activities.mjs', text: '      report?.judged(card, judge, answered.outcome === \'withheld\' ? undefined : ended);', mentions: 1, reason: 'Record a judge whose dispatch did not start in the claim\'s report; its judged member collides with L3\'s wrapper name, which N8 counts a start.', line: 1671, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      await endRecordedGroups({ directory: state, sink, host, readTimeout, ends: (entry) => entry.card === card });', mentions: 1, reason: 'Have L1 end every group the record names for the card.', line: 1680, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      return { outcome: \'ended\' };', mentions: 1, reason: mentionsOnly('ended'), line: 1681 },
  { file: 'src/scheduling/claims.mjs', text: '    return open === undefined ? false : { merge: open.input?.pull !== undefined, run: open.runId };', mentions: 2, reason: mentionsOnly('pull', 'run'), line: 54 },
  { file: 'src/scheduling/claims.mjs', text: '        throw Object.assign(failure, to === undefined ? {} : { to }, ended === undefined ? {} : { ended });', mentions: 1, reason: mentionsOnly('ended'), line: 69 },
  { file: 'src/scheduling/claims.mjs', text: '    end: (card, open) => runReleased(client, { workflowId: workflowOf(card), runId: open.run }, \'beyond-concurrency\'),', mentions: 1, reason: mentionsOnly('run'), line: 72 },
  { file: 'src/scheduling/failures.mjs', text: 'export const FAILURE_TYPES = Object.freeze({ unrecorded: \'event-refused\', ended: \'activity-ended\', unread: \'maker-work-unreadable\', failed: \'activity-failed\' });', mentions: 1, reason: mentionsOnly('ended'), line: 18 },
  { file: 'src/scheduling/loop.mjs', text: '  const { pulls } = pullOrder({ items, columns, declared }, () => ({ action: \'dispatch\' }));', mentions: 1, reason: mentionsOnly('dispatch'), line: 205 },
  { file: 'src/scheduling/loop.mjs', text: '      for (const ran of [reached?.outcome, ...(reached?.judges ?? []).map((judge) => judge.outcome)]) observeSigns(ran?.value?.signs ?? ran?.reason?.signs);', mentions: 1, reason: mentionsOnly('judges'), line: 1853 },
  { file: 'src/scheduling/loop.mjs', text: '      if (begun && thrown?.ended === undefined) setAsides?.add(card.number);', mentions: 1, reason: mentionsOnly('ended'), line: 1883 },
  { file: 'src/scheduling/loop.mjs', text: '    hold: ({ answer, closer, notice }) => notify(closer.id, answer, undefined, notice),', mentions: 3, reason: countedStart('notify'), line: 1985, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: 'const WORKFLOWS = fileURLToPath(new URL(\'./workflows.mjs\', import.meta.url));', mentions: 1, reason: 'The workflow code the worker bundles by path; the check walks it as a root of its own.', line: 13 },
  { file: 'src/scheduling/workers.mjs', text: 'const CONVERTER = fileURLToPath(new URL(\'./failures.mjs\', import.meta.url));', mentions: 1, reason: 'The failure converter the worker bundles by path beside the workflow code.', line: 14 },
  { file: 'src/scheduling/workers.mjs', text: '        running = made.map((each) => each.run());', mentions: 1, reason: 'Run each worker, whose activities start the agents and steps the activity lines declare.', line: 91, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/doctor.mjs', text: 'export const admissionIn = (named, sink) => admission({ directory: join(named, STATE), sink }).read();', mentions: 2, reason: countedStart('admission({ directory: join(named, STATE), sink }).read'), line: 969, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/once.mjs', text: 'import { liveHeartbeat } from \'../config/live.mjs\';', mentions: 1, reason: mentionsOnly('liveHeartbeat'), line: 13 },
  { file: 'src/cli/once.mjs', text: 'import { serviceEngine } from \'../scheduling/workers.mjs\';', mentions: 1, reason: mentionsOnly('serviceEngine'), line: 16 },
  { file: 'src/cli/once.mjs', text: '  const facts = factsCall({ config, reads, cardReads, decide, answers: { record: () => readRecord(), sink, refuse: (refusal) => refusals.push(refusal) }, readsBlockers: true });', mentions: 1, reason: mentionsOnly('decide'), line: 318 },
  { file: 'src/cli/once.mjs', text: '  const counting = factsCall({ config, reads, cardReads, answers: { record: () => readRecord() }, readsBlockers: true, decide: (card) => {', mentions: 1, reason: mentionsOnly('decide'), line: 321 },
  { file: 'src/cli/once.mjs', text: '  const scratchRemover = (through) => {', mentions: 1, reason: mentionsOnly('scratchRemover'), line: 335 },
  { file: 'src/cli/once.mjs', text: '  const emptier = (through) => {', mentions: 1, reason: mentionsOnly('emptier'), line: 346 },
  { file: 'src/cli/once.mjs', text: '  const removeScratch = scratchRemover(sink);', mentions: 1, reason: 'Build L1\'s scratch removal over the verb\'s sink for the inline loop.', line: 358, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/cli/once.mjs', text: '  const emptyDirectory = emptier(sink);', mentions: 1, reason: 'Build L1\'s emptying of a finished directory over the verb\'s sink for the inline loop.', line: 359, programs: ['git', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof'] },
  { file: 'src/cli/once.mjs', text: '  const activitiesGiven = (engine, shared) => {', mentions: 1, reason: mentionsOnly('activitiesGiven'), line: 627 },
  { file: 'src/cli/once.mjs', text: '      facts: factsCall({ config, reads: readsThrough(through)(), cardReads: readsThrough(through), decide, answers: { record: () => readRecord(), sink, refuse: (refusal) => refusals.push(refusal) }, readsBlockers: true }),', mentions: 1, reason: mentionsOnly('decide'), line: 647 },
  { file: 'src/cli/once.mjs', text: '      readHeartbeat: liveHeartbeat({ target: named, started: config, emitter: sink.emitter({ layer: \'L0\' }) }).read,', mentions: 2, reason: countedStart('liveHeartbeat'), line: 650, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/once.mjs', text: '      directories: async (recording) => ({', mentions: 1, reason: mentionsOnly('directories'), line: 653 },
  { file: 'src/cli/once.mjs', text: '      engine = await serviceEngine({ temporal: config.temporal, credentials, given: () => activitiesGiven(l3, memory) });', mentions: 3, reason: 'Build the engine over the Temporal Service, whose workers\' activities start every program a claim\'s dispatches start.', line: 665, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/pause.mjs', text: '    const state = admissionRecord.read();', mentions: 1, reason: countedStart('admissionRecord.read'), line: 38, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/plan.mjs', text: '    order = pullOrder(read, await factsCall({ config, reads, decide, answers: { record: () => recordIn(named) }, readsBlockers: true })(read.items));', mentions: 1, reason: mentionsOnly('decide'), line: 157 },
  { file: 'src/config/live.mjs', text: '    read: async () => {', mentions: 1, reason: mentionsOnly('read'), line: 28 },
  { file: 'src/config/live.mjs', text: '  const { config, problem } = await consumerConfig(target, { ask: askParent, judge: false });', mentions: 1, reason: mentionsOnly('askParent'), line: 44 },
  { file: 'src/scheduling/activities.mjs', text: '  decide: DECIDE, changeColumn: WRITES, statusNotice: WRITES, holdNotice: WRITES, escalate: WRITES, settleMaker: WRITES, settleMerge: WRITES, settleRole: WRITES, settleJudge: WRITES, merge: MERGE,', mentions: 6, reason: mentionsOnly('decide', 'settleJudge'), line: 66 },
  { file: 'src/scheduling/activities.mjs', text: '  prepareWorkspace: Object.freeze({ ...SETTLES, startToCloseTimeout: 900_000 }),', mentions: 1, reason: mentionsOnly('prepareWorkspace'), line: 93 },
  { file: 'src/scheduling/activities.mjs', text: '  endGroups: Object.freeze({ ...SETTLES, startToCloseTimeout: 120_000 }),', mentions: 1, reason: mentionsOnly('endGroups'), line: 95 },
  { file: 'src/scheduling/activities.mjs', text: '  const decision = held.ask({ directories: { [role]: { ...outcome, ...(ran.firstFailure === undefined ? {} : { firstFailure: ran.firstFailure }) } } });', mentions: 1, reason: mentionsOnly('directories'), line: 418 },
  { file: 'src/scheduling/activities.mjs', text: '  ran.decision = await held.settleJudge(judge, outcome);', mentions: 1, reason: countedStart('held.settleJudge'), line: 456, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: 'export function activities({ board, columns, facts, changes, send, awaited, beaten, maker, notices, admission, sink, readHeartbeat, readRecord = () => [], makerOf = () => undefined, names = { roles: [], steps: [] }, answers = new Map(), reports, memory, now = Date.now, pause = (delay) => new Promise((resolve) => { whenElapsed(delay, resolve, { hold: true }); }), timers = {} }) {', mentions: 3, reason: mentionsOnly('activities'), line: 498 },
  { file: 'src/scheduling/activities.mjs', text: '    if (closer === undefined || typeof admission.read !== \'function\') return true;', mentions: 1, reason: mentionsOnly('read'), line: 543 },
  { file: 'src/scheduling/activities.mjs', text: '      const { closers = [], unreadable } = admission.read();', mentions: 1, reason: countedStart('admission.read'), line: 545, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '    if (opened.length === 0 || admission.read().state !== \'open\') return;', mentions: 1, reason: countedStart('admission.read'), line: 624, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const listed = closer?.limit?.trial === true ? admission.read().closers ?? [] : undefined;', mentions: 1, reason: countedStart('admission.read'), line: 792, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  const paneled = async (card, own) => {', mentions: 1, reason: mentionsOnly('paneled'), line: 888 },
  { file: 'src/scheduling/activities.mjs', text: '    decide: async ({ card }) => {', mentions: 1, reason: mentionsOnly('decide'), line: 929 },
  { file: 'src/scheduling/activities.mjs', text: '    settleJudge: async ({ card, judge: role }) => {', mentions: 1, reason: mentionsOnly('settleJudge'), line: 1063 },
  { file: 'src/scheduling/activities.mjs', text: '  const routedRole = async (card, held, interval) => {', mentions: 1, reason: mentionsOnly('routedRole'), line: 1504 },
  { file: 'src/scheduling/activities.mjs', text: '    prepareWorkspace: async ({ card, judge, escalation }) => {', mentions: 1, reason: mentionsOnly('prepareWorkspace'), line: 1548 },
  { file: 'src/scheduling/activities.mjs', text: '        held.directories = { ...held.directories, [judge]: made.value };', mentions: 2, reason: mentionsOnly('directories'), line: 1572 },
  { file: 'src/scheduling/activities.mjs', text: '      if (escalation) return routedRole(card, held, interval);', mentions: 1, reason: 'Dispatch the escalation role L2 routed the card to.', line: 1628, programs: ['git', 'claude', 'codex'] },
  { file: 'src/scheduling/activities.mjs', text: '    endGroups: async ({ card }) => {', mentions: 1, reason: mentionsOnly('endGroups'), line: 1676 },
  { file: 'src/scheduling/admission.mjs', text: '  return { read, close, open, resume, rename, trial, admit, endTrial, reset, unlimited };', mentions: 1, reason: mentionsOnly('read'), line: 536 },
  { file: 'src/scheduling/loop.mjs', text: '    read: () => {', mentions: 1, reason: mentionsOnly('read'), line: 114 },
  { file: 'src/scheduling/loop.mjs', text: '      taken.push({ ...pull, card, next, decide, order: order++, scope: memory === undefined ? undefined : { memory }, queueDepth: pulls.length - taken.length - 1, inFlight: slots.size, ...(trying && { trial: true }) });', mentions: 1, reason: mentionsOnly('decide'), line: 391 },
  { file: 'src/scheduling/loop.mjs', text: '        const read = setAsides?.read();', mentions: 1, reason: countedStart('setAsides?.read'), line: 464, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: 'export const labelsUnread = ({ failed = 0, read = 0 } = {}) => failed > read;', mentions: 1, reason: mentionsOnly('read'), line: 657 },
  { file: 'src/scheduling/loop.mjs', text: '    if (read > (latest.read ?? 0)) Object.assign(latest, { read, escalated });', mentions: 2, reason: mentionsOnly('read'), line: 675 },
  { file: 'src/scheduling/loop.mjs', text: '        const { closers = [], unreadable } = admissionRecord.read();', mentions: 1, reason: countedStart('admissionRecord.read'), line: 1008, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    if (opened.length === 0 || admissionRecord.read().state !== \'open\' || l2.notice?.close === undefined) return { notices, unrecorded };', mentions: 1, reason: countedStart('admissionRecord.read'), line: 1101, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    const { closers = [], unreadable } = admissionRecord.read();', mentions: 1, reason: countedStart('admissionRecord.read'), line: 1143, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    return { ok: true, read: state };', mentions: 1, reason: mentionsOnly('read'), line: 1202 },
  { file: 'src/scheduling/loop.mjs', text: '    let listed = admissionRecord.read();', mentions: 1, reason: countedStart('admissionRecord.read'), line: 1220, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      const { ok, read, failure } = issue === undefined ? { ok: true } : await (states.get(issue) ?? states.set(issue, stateOf(Number(issue))).get(issue));', mentions: 1, reason: mentionsOnly('read'), line: 1229 },
  { file: 'src/scheduling/loop.mjs', text: '    if (due.length > 0) listed = admissionRecord.read();', mentions: 1, reason: countedStart('admissionRecord.read'), line: 1244, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      const { read, thrown } = await stateOf(card);', mentions: 1, reason: mentionsOnly('read'), line: 1268 },
  { file: 'src/scheduling/loop.mjs', text: '      const answer = ask({ directories: { [role]: made } });', mentions: 1, reason: mentionsOnly('directories'), line: 1559 },
  { file: 'src/scheduling/loop.mjs', text: '      const answer = ask({ directories: { [role]: outcome } });', mentions: 1, reason: mentionsOnly('directories'), line: 1588 },
  { file: 'src/scheduling/loop.mjs', text: '      const repeat = (options) => ask({ ...options, ...(options.directories === undefined ? {} : {', mentions: 1, reason: mentionsOnly('directories'), line: 1650 },
  { file: 'src/scheduling/loop.mjs', text: '        directories: Object.fromEntries(Object.entries(options.directories).map(([role, outcome]) => [role, { ...outcome, firstFailure: failure }])),', mentions: 2, reason: mentionsOnly('directories'), line: 1651 },
  { file: 'src/scheduling/loop.mjs', text: '    const { card, decide: atPull, scope } = claim;', mentions: 1, reason: mentionsOnly('decide'), line: 1707 },
  { file: 'src/scheduling/workers.mjs', text: 'export async function workerActivities({ directories, maker = () => ({}), ...given }) {', mentions: 2, reason: mentionsOnly('directories'), line: 27 },
  { file: 'src/scheduling/workers.mjs', text: '    await temporalWorker(connection, { namespace, taskQueue, bundle, activities: acts, failureConverterPath }),', mentions: 1, reason: mentionsOnly('activities'), line: 50 },
  { file: 'src/scheduling/workers.mjs', text: '    await mergeWorker(connection, { namespace, bundle, activities: acts, failureConverterPath }),', mentions: 1, reason: mentionsOnly('activities'), line: 51 },
  { file: 'src/scheduling/workers.mjs', text: 'export async function serviceEngine({ temporal, credentials, given, connect = { client: clientConnection, worker: workerConnection } }) {', mentions: 2, reason: mentionsOnly('serviceEngine'), line: 68 },
  { file: 'src/scheduling/workers.mjs', text: '    const polling = () => {', mentions: 1, reason: mentionsOnly('polling'), line: 82 },
  { file: 'src/scheduling/workers.mjs', text: '          await polling();', mentions: 1, reason: 'Have the workers poll before a claim starts or is awaited, so its activities run in this process.', line: 102, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: '          await polling();', mentions: 1, reason: 'Have the workers poll before a claim starts or is awaited, so its activities run in this process.', line: 107, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/forge/app.mjs', text: '  name, url: page, default_permissions: { statuses: \'write\', metadata: \'read\' }, public: false,', mentions: 1, reason: mentionsOnly('read'), line: 123 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, branch, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 740 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, names, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 758 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 774 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, branch, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 787 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, number, addressed) => restRead(\'readDiff\', board, via, `pulls/${numbered(\'readDiff\', board, number)}`, [\'-H\', DIFF_HEADER, \'--allow-escape-sequences\'], addressed, tooLarge),', mentions: 1, reason: mentionsOnly('read'), line: 803 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 812 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 824 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 835 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 843 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 852 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, target, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 864 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 880 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 915 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 944 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 968 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, label, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 988 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, target, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 999 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, target, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 1010 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, target, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 1027 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, target, addressed) => policyIds(\'readEventPolicyList\', board, via, addressed, { complete: true }),', mentions: 1, reason: mentionsOnly('read'), line: 1036 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, id, addressed) => policyOf(\'readEventPolicy\', board, via, positive(id) ? id : fail(\'readEventPolicy\', board, `${id} is not a policy id`), addressed, { whole: true }),', mentions: 1, reason: mentionsOnly('read'), line: 1041 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, target, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 1050 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, target, addressed) => rulesetIds(\'readRulesetList\', board, via, addressed),', mentions: 1, reason: mentionsOnly('read'), line: 1059 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, id, addressed) => rulesetOf(\'readRuleset\', board, via, positive(id) ? id : fail(\'readRuleset\', board, `${id} is not a ruleset id`), addressed),', mentions: 1, reason: mentionsOnly('read'), line: 1064 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, branch, addressed) => [...await rulesetRulesOf(\'readBranchRules\', board, via, branch, addressed), ...await protectionOf(\'readBranchRules\', board, via, branch, addressed)],', mentions: 1, reason: mentionsOnly('read'), line: 1077 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, branch, addressed) => rulesetRulesOf(\'readRulesetRules\', board, via, branch, addressed),', mentions: 1, reason: mentionsOnly('read'), line: 1082 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, branch, addressed) => protectionOf(\'readProtection\', board, via, branch, addressed),', mentions: 1, reason: mentionsOnly('read'), line: 1087 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: (board, via, login, addressed) => permissionOf(\'readPermission\', board, via, login, addressed),', mentions: 1, reason: mentionsOnly('read'), line: 1092 },
  { file: 'src/substrate/forge/read.mjs', text: '    read: async (board, via, number, addressed) => {', mentions: 1, reason: mentionsOnly('read'), line: 1103 },
  { file: 'src/substrate/forge/runners.mjs', text: '    const operation = operationsOf(\'read\', queryOf(\'read\', args, rest));', mentions: 2, reason: mentionsOnly('read'), line: 171 },
  { file: 'src/substrate/forge/runners.mjs', text: '    if (operation.type !== \'query\') refuse(\'read\', `${named(operation)}, which is not a query`);', mentions: 1, reason: mentionsOnly('read'), line: 172 },
  { file: 'src/substrate/forge/runners.mjs', text: '      refuse(\'read\', `${spelled(args)}, which is not \\`gh api <path>\\` with an explicit GET and nothing else but the diff\'s or the API version\'s header`);', mentions: 1, reason: mentionsOnly('read'), line: 177 },
  { file: 'src/substrate/forge/runners.mjs', text: '    refuse(\'read\', `${spelled(args)}, which its read allowlist does not name`);', mentions: 1, reason: mentionsOnly('read'), line: 180 },
  { file: 'src/substrate/forge/runners.mjs', text: '  return send(FORGE, args, { emitter, timeout, side: \'read\' });', mentions: 1, reason: mentionsOnly('read'), line: 182 },
  { file: 'src/substrate/temporal.mjs', text: 'export const temporalWorker = (connection, { namespace, taskQueue, bundle, activities, failureConverterPath }) => Worker.create({', mentions: 1, reason: mentionsOnly('activities'), line: 251 },
  { file: 'src/substrate/temporal.mjs', text: '  connection, namespace, taskQueue, activities, workflowBundle: bundle, identity: workerIdentity(bundle), ...converting(failureConverterPath),', mentions: 1, reason: mentionsOnly('activities'), line: 252 },
  { file: 'src/substrate/temporal.mjs', text: 'export const mergeWorker = (connection, { namespace, bundle, activities, failureConverterPath, create = (options) => Worker.create(options) }) => create({', mentions: 1, reason: mentionsOnly('activities'), line: 265 },
  { file: 'src/substrate/temporal.mjs', text: '  connection, namespace, taskQueue: \'rigger-merge\', activities, identity: workerIdentity(bundle), maxConcurrentActivityTaskExecutions: 1, maxHeartbeatThrottleInterval: 1_000, ...converting(failureConverterPath),', mentions: 1, reason: mentionsOnly('activities'), line: 266 },
  { file: 'src/workflow/facts.mjs', text: 'export function factsCall({ config, reads: every, cardReads, decide, answers, readsBlockers = false }) {', mentions: 1, reason: mentionsOnly('decide'), line: 135 },
  { file: 'src/workflow/marker.mjs', text: '  card: { valid: POSITIVE, read: Number, required: true },', mentions: 1, reason: mentionsOnly('read'), line: 53 },
  { file: 'src/workflow/marker.mjs', text: '  for (const [key, { valid, read, required }] of Object.entries(FIELDS)) {', mentions: 1, reason: mentionsOnly('read'), line: 247 },
  { file: 'src/workflow/marker.mjs', text: '  const marker = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, (FIELDS[key].read ?? String)(value)]));', mentions: 1, reason: mentionsOnly('read'), line: 256 },
  { file: 'src/cli/doctor.mjs', text: '  const read = admissionIn(target, sink);', mentions: 1, reason: countedStart('admissionIn'), line: 978, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/once.mjs', text: '    const heading = `rigger ${verb}: claimed #${held.card} from board ${project}; its maker did not start: ${attempts.at(-1).reason}, and the card was ${held.decision === \'hold\' ? \'held\' : \'stopped\'} after ${attempts.length} attempts:`;', mentions: 1, reason: mentionsOnly('hold'), line: 469 },
  { file: 'src/cli/pause.mjs', text: 'export const pause = (options) => recording((opened) => pausing(opened, options));', mentions: 2, reason: countedStart('pausing'), line: 27, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/pause.mjs', text: 'async function pausing(opened, {', mentions: 1, reason: mentionsOnly('pausing'), line: 30 },
  { file: 'src/cli/pause.mjs', text: '  const present = () => {', mentions: 1, reason: mentionsOnly('present'), line: 37 },
  { file: 'src/cli/pause.mjs', text: '    return { text: [`rigger pause: ${failure.message}`, ...present()].join(\'\\n\'), code: 1 };', mentions: 1, reason: countedStart('present'), line: 46, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/pause.mjs', text: '      ...present(),', mentions: 1, reason: countedStart('present'), line: 52, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/plan.mjs', text: 'import { PACKAGE, admissionIn, closerLine, consumerConfig, settled, unreadableAdmission } from \'./doctor.mjs\';', mentions: 1, reason: mentionsOnly('admissionIn'), line: 11 },
  { file: 'src/cli/plan.mjs', text: '  const admission = admissionIn(named, sink);', mentions: 1, reason: countedStart('admissionIn'), line: 120, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/setup-gate.mjs', text: '  const result = onCauses(failure, \'result\');', mentions: 1, reason: mentionsOnly('result'), line: 69 },
  { file: 'src/execution/kept-output.mjs', text: 'export function keepOutput({ directory, id, card, sink, result }) {', mentions: 1, reason: mentionsOnly('result'), line: 7 },
  { file: 'src/execution/run.mjs', text: '    result = thrown.result;', mentions: 1, reason: mentionsOnly('result'), line: 272 },
  { file: 'src/execution/run.mjs', text: '  if (stopEnding.unrecorded.length > 0) failure = alongside(failure, Object.assign(new Error(`the sink refused ${stopEnding.unrecorded.length} kill(s) of ${named(id, card)}\'s group as its stop ended it, so they went unrecorded:\\n${stopEnding.unrecorded.join(\'\\n\')}`), { code: EVENT_REFUSED, unrecorded: [], result }));', mentions: 1, reason: mentionsOnly('result'), line: 335 },
  { file: 'src/execution/run.mjs', text: '  return Object.assign(new Error(`the sink refused ${unrecorded.length} L1 event(s) of ${under}, so they went unrecorded:\\n${lines.join(\'\\n\')}`), { code: EVENT_REFUSED, unrecorded, result });', mentions: 1, reason: mentionsOnly('result'), line: 532 },
  { file: 'src/execution/run.mjs', text: '      result = thrown.result;', mentions: 1, reason: mentionsOnly('result'), line: 631 },
  { file: 'src/execution/run.mjs', text: '        if (failure === undefined) failure = Object.assign(new Error(`${under}\'s preparation ran a command, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });', mentions: 1, reason: mentionsOnly('result'), line: 641 },
  { file: 'src/execution/run.mjs', text: '    if (ending.unrecorded.length > 0) failure = alongside(failure, Object.assign(new Error(`the sink refused ${ending.unrecorded.length} kill(s) of ${under}\'s preparation group as its stop ended it, so they went unrecorded:\\n${ending.unrecorded.join(\'\\n\')}`), { code: EVENT_REFUSED, unrecorded: [], result }));', mentions: 1, reason: mentionsOnly('result'), line: 648 },
  { file: 'src/execution/workspace.mjs', text: '      if (set !== undefined) recorded(events, card, \'workspace.kept\', { ...set, start });', mentions: 1, reason: mentionsOnly('start'), line: 140 },
  { file: 'src/execution/workspace.mjs', text: '  if (found.present) recorded(events, card, \'workspace.removed\', { role, path });', mentions: 1, reason: mentionsOnly('present'), line: 213 },
  { file: 'src/execution/workspace.mjs', text: '  return { real: own, present: there !== undefined, trees, unlocking };', mentions: 1, reason: mentionsOnly('present'), line: 1509 },
  { file: 'src/execution/workspace.mjs', text: '    if (!found.present) return false;', mentions: 1, reason: mentionsOnly('present'), line: 1879 },
  { file: 'src/observation/push.mjs', text: '  const start = ({ given, resolve, reject }) => {', mentions: 1, reason: mentionsOnly('given'), line: 43 },
  { file: 'src/observation/push.mjs', text: '    const request = { given, resolve, reject };', mentions: 1, reason: mentionsOnly('given'), line: 86 },
  { file: 'src/observation/push.mjs', text: '      if (queued === undefined || queued.given.handOver !== undefined) queued = request;', mentions: 1, reason: mentionsOnly('given'), line: 90 },
  { file: 'src/observation/report.mjs', text: '    const entries = recorded.filter(({ kind }) => kind === \'hold\').map(({ id, reason }) => ({ id, reason, opened: opened.has(id) }));', mentions: 1, reason: mentionsOnly('hold'), line: 320 },
  { file: 'src/scheduling/activities.mjs', text: '    throw leaving(name, original, columns, (failure, id) => report?.take(input, failure, id));', mentions: 1, reason: countedStart('report?.take'), line: 272, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '    take: ({ card, judge } = {}, original, id) => {', mentions: 1, reason: mentionsOnly('take'), line: 299 },
  { file: 'src/scheduling/activities.mjs', text: '  if (decision.action === \'hold\') {', mentions: 1, reason: mentionsOnly('hold'), line: 425 },
  { file: 'src/scheduling/activities.mjs', text: 'function concluded(held, role, judge, outcome) {', mentions: 1, reason: mentionsOnly('concluded'), line: 446 },
  { file: 'src/scheduling/activities.mjs', text: 'async function concluding(held, role, judge, outcome) {', mentions: 1, reason: mentionsOnly('concluding'), line: 453 },
  { file: 'src/scheduling/activities.mjs', text: '  const stands = async (hold) => {', mentions: 1, reason: mentionsOnly('stands'), line: 541 },
  { file: 'src/scheduling/activities.mjs', text: '      if (await stands(hold)) {', mentions: 1, reason: countedStart('stands'), line: 564, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '    const closing = admission.close({ kind: \'hold\', reason, limit: answer.limit, card }).catch((thrown) => {', mentions: 1, reason: mentionsOnly('hold'), line: 574 },
  { file: 'src/scheduling/activities.mjs', text: '    if (met !== undefined && typeof admission?.unlimited === \'function\') await reopened(card, () => admission.unlimited({ ...met, started: outcome.started, card }));', mentions: 1, reason: countedStart('reopened'), line: 601, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  const reopened = async (card, reset) => {', mentions: 1, reason: mentionsOnly('reopened'), line: 620 },
  { file: 'src/scheduling/activities.mjs', text: '    if (held === \'closed\' || held === \'unrecorded\') await notified(card).catch((failure) => logged(`card #${card}\'s usage-limit hold notice`, failure));', mentions: 2, reason: countedStart('notified'), line: 649, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  const notified = (card) => {', mentions: 1, reason: mentionsOnly('notified'), line: 787 },
  { file: 'src/scheduling/activities.mjs', text: '    const quietly = (notice, closer) => (asked) => {', mentions: 1, reason: mentionsOnly('quietly'), line: 791 },
  { file: 'src/scheduling/activities.mjs', text: '    const held = answer.action === \'hold\';', mentions: 1, reason: mentionsOnly('hold'), line: 865 },
  { file: 'src/scheduling/activities.mjs', text: '    return Object.assign(new Error(`card #${card} was ${held ? \'held\' : \'stopped\'} after ${each.length} attempts, each failing before the maker:\\n${each.join(\'\\n\')}`), { card, attemptFailures, ...(held ? { decision: \'hold\', closer } : {}) });', mentions: 1, reason: mentionsOnly('hold'), line: 868 },
  { file: 'src/scheduling/activities.mjs', text: '    return Object.assign(new Error(`card #${card}\'s judge \\`${role}\\` was held after two dispatches that failed the same way:\\nfirst: ${JSON.stringify(firstFailure)}\\nsecond: ${JSON.stringify(failure)}`), { card, role, decision: \'hold\', firstFailure, failure, closer });', mentions: 1, reason: mentionsOnly('hold'), line: 879 },
  { file: 'src/scheduling/activities.mjs', text: '    await answeredHolding(card, result, decision.why, decision.action === \'hold\' ? decision : undefined);', mentions: 2, reason: countedStart('answeredHolding'), line: 892, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      await answeredHolding(card, result, answer.why, next.action === \'hold\' ? next : undefined);', mentions: 2, reason: countedStart('answeredHolding'), line: 964, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      if ([\'hold\', \'stop\'].includes(next.action) && next.limit === undefined && next.role === undefined) report?.told(card, { held: await heldOf(card, next) });', mentions: 1, reason: mentionsOnly('hold'), line: 974 },
  { file: 'src/scheduling/activities.mjs', text: '    statusNotice: async ({ issue }) => noticed((notice) => notices.follow({ issue, notice })),', mentions: 2, reason: countedStart('notices.follow'), line: 989, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      return notified(card).catch((failure) => {', mentions: 1, reason: countedStart('notified'), line: 996, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const settled = { ...(await settledAfter(card, \'judge\', hold, () => concluded(held, role, judge, outcome))), ...hold };', mentions: 1, reason: countedStart('concluded'), line: 1070, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const result = ran.status === \'fulfilled\' ? ran.value : ran.reason?.result;', mentions: 1, reason: mentionsOnly('result'), line: 1479 },
  { file: 'src/scheduling/activities.mjs', text: '      if (result !== undefined) keepOutput({ directory: state, id, card, sink: through, result });', mentions: 1, reason: mentionsOnly('result'), line: 1480 },
  { file: 'src/scheduling/activities.mjs', text: '        if (ran !== undefined && (settled.status === \'fulfilled\' || settled.reason?.result !== undefined)) memory?.actions.add(`${card}:${judgeIdentity(answer)}`);', mentions: 1, reason: mentionsOnly('result'), line: 1654 },
  { file: 'src/scheduling/activities.mjs', text: '      const answered = await concluded(held, judge, answer, ended);', mentions: 1, reason: countedStart('concluded'), line: 1670, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/admission.mjs', text: 'const KINDS = [\'owner\', \'hold\'];', mentions: 1, reason: mentionsOnly('hold'), line: 10 },
  { file: 'src/scheduling/admission.mjs', text: '    if (named?.kind !== \'hold\') throw new Error(`admission opens only by a hold closer\'s name, not ${JSON.stringify(name)}`);', mentions: 1, reason: mentionsOnly('hold'), line: 355 },
  { file: 'src/scheduling/admission.mjs', text: '      record(\'admission.rename\', { kind: \'hold\', id: named.id, from: name, to: renamed, name: renamed });', mentions: 1, reason: mentionsOnly('hold'), line: 391 },
  { file: 'src/scheduling/admission.mjs', text: '      return named?.kind === \'hold\' && named.id === id;', mentions: 1, reason: mentionsOnly('hold'), line: 405 },
  { file: 'src/scheduling/admission.mjs', text: '    if (closer.kind !== \'hold\') return;', mentions: 1, reason: mentionsOnly('hold'), line: 415 },
  { file: 'src/scheduling/claims.mjs', text: '  for (const { name, result } of completed) {', mentions: 1, reason: mentionsOnly('result'), line: 23 },
  { file: 'src/scheduling/claims.mjs', text: '    result: async (card) => {', mentions: 1, reason: mentionsOnly('result'), line: 62 },
  { file: 'src/scheduling/clock.mjs', text: '    if (next !== Infinity) cancel = whenElapsed(Math.max(0, next - now()), wake, { schedule: clock.schedule, cancel: clock.cancel, hold: true });', mentions: 1, reason: mentionsOnly('hold'), line: 42 },
  { file: 'src/scheduling/lane.mjs', text: '  const pause = clock.pause ?? ((delay) => new Promise((resolve) => { whenElapsed(delay, resolve, { hold: true }); }));', mentions: 2, reason: mentionsOnly('hold'), line: 24 },
  { file: 'src/scheduling/loop.mjs', text: '    take: async (limit, setAsides, poll = false, memory, due) => {', mentions: 1, reason: mentionsOnly('take'), line: 447 },
  { file: 'src/scheduling/loop.mjs', text: '    start: async ({ card, kind, next, queueDepth, inFlight, trial }) => {', mentions: 1, reason: mentionsOnly('start'), line: 487 },
  { file: 'src/scheduling/loop.mjs', text: '  const pause = clock?.pause ?? ((delay) => new Promise((resolve) => { whenElapsed(delay, resolve, { hold: true }); }));', mentions: 2, reason: mentionsOnly('hold'), line: 839 },
  { file: 'src/scheduling/loop.mjs', text: '    const result = outcome.status === \'fulfilled\' ? outcome.value : outcome.reason?.result;', mentions: 1, reason: mentionsOnly('result'), line: 942 },
  { file: 'src/scheduling/loop.mjs', text: '    if (result !== undefined) keepOutput({ directory: state, id, card: card.number, sink, result });', mentions: 1, reason: mentionsOnly('result'), line: 943 },
  { file: 'src/scheduling/loop.mjs', text: '    await stands(key);', mentions: 1, reason: countedStart('stands'), line: 992, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  const stands = async (key) => {', mentions: 1, reason: mentionsOnly('stands'), line: 1003 },
  { file: 'src/scheduling/loop.mjs', text: '    const notice = await notify(closer.id, limit === undefined ? { card, firstFailure, failure } : answer);', mentions: 1, reason: countedStart('notify'), line: 1041, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      const reopening = await reopened(() => admissionRecord.unlimited({ ...met, started: outcome.started, card: card.number }));', mentions: 1, reason: countedStart('reopened'), line: 1063, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    if (answer === undefined || await stands(heldAs(card.number, answer.limit))) return;', mentions: 1, reason: countedStart('stands'), line: 1067, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  const reopened = async (reset) => {', mentions: 1, reason: mentionsOnly('reopened'), line: 1097 },
  { file: 'src/scheduling/loop.mjs', text: '  const notify = (id, hold, issueState, notice) => {', mentions: 1, reason: mentionsOnly('notify'), line: 1121 },
  { file: 'src/scheduling/loop.mjs', text: '  const noticed = async (id, hold, issueState, notice = l2.notice) => {', mentions: 1, reason: mentionsOnly('noticed'), line: 1142 },
  { file: 'src/scheduling/loop.mjs', text: '  const follow = async () => {', mentions: 1, reason: mentionsOnly('follow'), line: 1219 },
  { file: 'src/scheduling/loop.mjs', text: '      if (kind !== \'hold\' || (issue === undefined && !due.includes(id))) continue;', mentions: 1, reason: mentionsOnly('hold'), line: 1228 },
  { file: 'src/scheduling/loop.mjs', text: '      card: card.number, role, decision: \'hold\', firstFailure, failure, unrecorded, ...(unsavedBy === undefined ? { closer } : { unsaved: unsavedBy }),', mentions: 1, reason: mentionsOnly('hold'), line: 1285 },
  { file: 'src/scheduling/loop.mjs', text: '      return Object.assign(new Error(`card #${card.number} was ${held ? \'held\' : \'stopped\'} after ${each.length} attempts, each failing before the maker:\\n${each.join(\'\\n\')}`), { card: card.number, attemptFailures, ...(held ? { decision: \'hold\' } : {}) });', mentions: 1, reason: mentionsOnly('hold'), line: 1348 },
  { file: 'src/scheduling/loop.mjs', text: '      if (answer.action === \'hold\') {', mentions: 1, reason: mentionsOnly('hold'), line: 1359 },
  { file: 'src/scheduling/loop.mjs', text: '      if (scope !== undefined && (outcome.status === \'fulfilled\' || outcome.reason?.result !== undefined)) {', mentions: 1, reason: mentionsOnly('result'), line: 1409 },
  { file: 'src/scheduling/loop.mjs', text: '      if (makerWork !== undefined && makerWork !== \'present\') {', mentions: 1, reason: mentionsOnly('present'), line: 1455 },
  { file: 'src/scheduling/loop.mjs', text: '      if (answer.action === \'hold\') return { role, held: await heldJudge(card, role, answer), decision: answer };', mentions: 2, reason: countedStart('heldJudge'), line: 1564, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    if (scope !== undefined && (outcome.status === \'fulfilled\' || outcome.reason?.result !== undefined)) {', mentions: 1, reason: mentionsOnly('result'), line: 1584 },
  { file: 'src/scheduling/loop.mjs', text: '      if (answer.action === \'hold\') return { role, held: await heldJudge(card, role, answer), decision: answer };', mentions: 2, reason: countedStart('heldJudge'), line: 1593, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      held = thrown.card === card.number && thrown.decision === \'hold\';', mentions: 1, reason: mentionsOnly('hold'), line: 1769 },
  { file: 'src/scheduling/loop.mjs', text: '  const carried = async (claim, freed, setAsides) => {', mentions: 1, reason: mentionsOnly('carried'), line: 1843 },
  { file: 'src/scheduling/loop.mjs', text: '      result = await runs.result(card.number);', mentions: 1, reason: 'Await the carried claim\'s run, whose activities this process\'s workers run.', line: 1862, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      const ended = kind === \'hold\' && issue === undefined ? await notify(id) : undefined;', mentions: 2, reason: countedStart('notify'), line: 1941, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: '        start: async (card, target) => {', mentions: 1, reason: mentionsOnly('start'), line: 101 },
  { file: 'src/scheduling/workers.mjs', text: '        result: async (card) => {', mentions: 1, reason: mentionsOnly('result'), line: 106 },
  { file: 'src/scheduling/workers.mjs', text: '          const ended = await claims.result(card).then((result) => ({ result }), (failure) => ({ failure }));', mentions: 2, reason: 'Await the card\'s run once this process\'s workers poll, and keep how it ended.', line: 108, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/browser.mjs', text: '    if (failure?.code !== EVENT_REFUSED || failure.result === undefined) throw failure;', mentions: 1, reason: mentionsOnly('result'), line: 34 },
  { file: 'src/substrate/browser.mjs', text: '    return { ...answered(failure.result), unrecorded: failure.unrecorded };', mentions: 1, reason: mentionsOnly('result'), line: 35 },
  { file: 'src/substrate/forge/app.mjs', text: '      result = { status: failure.result.exit, stdout: String(failure.result.stdout) };', mentions: 2, reason: mentionsOnly('result'), line: 64 },
  { file: 'src/substrate/forge/item-write.mjs', text: 'import { carried, written } from \'./write-made.mjs\';', mentions: 1, reason: mentionsOnly('carried'), line: 7 },
  { file: 'src/substrate/forge/read.mjs', text: '  REOPENED_EVENT: { kind: \'reopened\', type: \'ReopenedEvent\' },', mentions: 1, reason: mentionsOnly('reopened'), line: 682 },
  { file: 'src/substrate/forge/repository-write.mjs', text: 'import { carried, written } from \'./write-made.mjs\';', mentions: 1, reason: mentionsOnly('carried'), line: 5 },
  { file: 'src/substrate/forge/runners.mjs', text: '    result = error.result;', mentions: 1, reason: mentionsOnly('result'), line: 43 },
  { file: 'src/substrate/forge/runners.mjs', text: '      code: EVENT_REFUSED, result, unrecorded: [{ event: \'call.end\', ...fields, cause }],', mentions: 1, reason: mentionsOnly('result'), line: 56 },
  { file: 'src/substrate/forge/settings-write.mjs', text: '      if (failure?.code !== EVENT_REFUSED || failure.result === undefined) throw failure;', mentions: 1, reason: mentionsOnly('result'), line: 78 },
  { file: 'src/substrate/forge/settings-write.mjs', text: '      const { exit, timedOut, stdout, stderr } = failure.result;', mentions: 1, reason: mentionsOnly('result'), line: 79 },
  { file: 'src/substrate/forge/write-made.mjs', text: '    if (failure?.code === EVENT_REFUSED && failure.result !== undefined) {', mentions: 1, reason: mentionsOnly('result'), line: 19 },
  { file: 'src/substrate/forge/write-made.mjs', text: '      const { exit, timedOut, stdout, stderr } = failure.result;', mentions: 1, reason: mentionsOnly('result'), line: 20 },
  { file: 'src/substrate/forge/write-made.mjs', text: '  for (const key of [\'code\', \'result\', \'unrecorded\', \'made\']) {', mentions: 1, reason: mentionsOnly('result'), line: 36 },
  { file: 'src/substrate/process.mjs', text: '  return Object.assign(error, { code: EVENT_REFUSED, unrecorded, result });', mentions: 1, reason: mentionsOnly('result'), line: 1949 },
  { file: 'src/substrate/process.mjs', text: 'export function whenElapsed(delay, done, { schedule = realHost.clock.schedule, cancel = realHost.clock.cancel, hold = false } = {}) {', mentions: 1, reason: mentionsOnly('hold'), line: 2481 },
  { file: 'src/substrate/temporal.mjs', text: 'export const runResult = (client, workflowId) => client.workflow.getHandle(workflowId).result();', mentions: 2, reason: 'Await a run\'s result on the configured Temporal Service; the programs its activities start are the workers\'.', line: 184, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/temporal.mjs', text: '    const payload = done?.result?.payloads?.[0];', mentions: 1, reason: mentionsOnly('result'), line: 235 },
  { file: 'src/substrate/temporal.mjs', text: '    if (done) completed.push({ name: names.get(String(done.scheduledEventId)), result: payload === undefined ? undefined : JSON.parse(Buffer.from(payload.data).toString(\'utf8\')) });', mentions: 1, reason: mentionsOnly('result'), line: 236 },
  { file: 'src/substrate/worktrees.mjs', text: '      result = error.result;', mentions: 1, reason: mentionsOnly('result'), line: 159 },
  { file: 'src/substrate/worktrees.mjs', text: '        code: EVENT_REFUSED, result, unrecorded: [{ event: \'call.end\', ...fields, cause }],', mentions: 1, reason: mentionsOnly('result'), line: 173 },
  { file: 'src/substrate/worktrees.mjs', text: '        if (failure.result?.exit === 0) written(set);', mentions: 1, reason: mentionsOnly('result'), line: 424 },
  { file: 'src/workflow/judges.mjs', text: '  const result = outcome.status === \'fulfilled\' ? outcome.value : outcome.reason?.result;', mentions: 1, reason: mentionsOnly('result'), line: 137 },
  { file: 'src/workflow/judges.mjs', text: '    const ended = decisions.find((answer) => answer.action === \'hold\') ?? decisions.find((answer) => answer.action === \'stop\');', mentions: 1, reason: mentionsOnly('hold'), line: 214 },
  { file: 'src/workflow/next-action.mjs', text: '    : hold ? coded(\'attempts-alike\', { action: \'hold\', card: card.number, firstFailure, failure }, why) : coded(\'attempts-spent\', { action: \'stop\', card: card.number, failure }, why);', mentions: 1, reason: mentionsOnly('hold'), line: 556 },
  { file: 'src/workflow/status-issue.mjs', text: '        sink.emitter({ layer: \'L2\' }).emit(\'notice.failed\', { hold: closer.id, ...failed });', mentions: 1, reason: mentionsOnly('hold'), line: 255 },
  { file: 'src/workflow/transitions.mjs', text: '  const limit = (outcome.status === \'fulfilled\' ? outcome.value : outcome.reason?.result)?.usageLimit;', mentions: 1, reason: mentionsOnly('result'), line: 35 },
  { file: 'src/workflow/transitions.mjs', text: '  const result = outcome.status === \'fulfilled\' ? outcome.value : outcome.reason?.result;', mentions: 1, reason: mentionsOnly('result'), line: 46 },
  { file: 'src/workflow/transitions.mjs', text: '    const makerWork = present ? \'present\' : [branch, pulls].every(({ status }) => status === \'fulfilled\') ? \'absent\' : \'unreadable\';', mentions: 1, reason: mentionsOnly('present'), line: 374 },
  { file: 'src/workflow/transitions.mjs', text: '    if (makerWork === \'present\') return noClock ? { makerWork: \'present\' } : undefined;', mentions: 2, reason: mentionsOnly('present'), line: 385 },
  { file: 'src/workflow/transitions.mjs', text: '      const exit = outcome?.status === \'fulfilled\' ? outcome.value?.exit : outcome?.status === \'rejected\' ? outcome.reason?.result?.exit : undefined;', mentions: 1, reason: mentionsOnly('result'), line: 688 },
  { file: 'src/workflow/transitions.mjs', text: 'const toldOf = (maker, { ref, start }) => ({ ...maker, instruction: `${maker.instruction.slice(0, -1)}An earlier attempt at this card left commits that were never pushed, at \\`${ref}\\`. They are unfinished, and no judge has ruled on them. Read them with \\`git log -p ${start}..${ref}\\`. Reuse only what meets the acceptance, and leave the rest.\\n\\n` });', mentions: 1, reason: mentionsOnly('start'), line: 858 },
  { file: 'src/cli/doctor.mjs', text: 'export function admissionCheck({ target = process.cwd(), sink }) {', mentions: 1, reason: mentionsOnly('admissionCheck'), line: 976 },
  { file: 'src/cli/doctor.mjs', text: 'export const CHECKS = [nodeVersion, ghVersion, ghAuth, agentAuth, configValidity, temporalChecks, boardChecks, boardSharing, gateCheck, admissionCheck, launchdCheck];', mentions: 1, reason: mentionsOnly('admissionCheck'), line: 1072 },
  { file: 'src/cli/once.mjs', text: '      const read = failure.admission?.state === \'closed\' ? failure.admission.closers : undefined;', mentions: 1, reason: mentionsOnly('closed'), line: 561 },
  { file: 'src/cli/once.mjs', text: '    if (reached.admission?.state === \'closed\') {', mentions: 1, reason: mentionsOnly('closed'), line: 572 },
  { file: 'src/cli/pause.mjs', text: '  const { named, refusal } = await settled(\'pause\', opened, { target, packageRoot, ask });', mentions: 1, reason: mentionsOnly('pause'), line: 33 },
  { file: 'src/cli/pause.mjs', text: '    return [...(state.closers ?? []).map(presentLine), ...(state.unreadable ?? []).map(unreadableLine(\'pause\'))];', mentions: 1, reason: mentionsOnly('pause'), line: 39 },
  { file: 'src/cli/plan.mjs', text: '  + (blocker.state === \'closed\' ? ` (${closeWords(blocker.reason)})` : \'\');', mentions: 1, reason: mentionsOnly('closed'), line: 66 },
  { file: 'src/cli/plan.mjs', text: 'export const plan = (options) => recording((opened) => planning(opened, options));', mentions: 2, reason: countedStart('planning'), line: 110, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/plan.mjs', text: 'async function planning(opened, { target = process.cwd(), packageRoot = PACKAGE, ask, send } = {}) {', mentions: 1, reason: mentionsOnly('planning'), line: 113 },
  { file: 'src/cli/plan.mjs', text: '  if (admission.state === \'closed\') admissionLines = admission.closers.map((closer) => `rigger plan: ${closerLine(closer)}`);', mentions: 1, reason: mentionsOnly('closed'), line: 122 },
  { file: 'src/cli/resume.mjs', text: '  const { closed, left, unrecorded, unread } = closing;', mentions: 1, reason: mentionsOnly('closed'), line: 81 },
  { file: 'src/cli/setup-gate.mjs', text: '    await clock.pause(Math.max(0, Math.min(BETWEEN_READS, left())));', mentions: 1, reason: countedStart('clock.pause'), line: 401, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/verbs.mjs', text: 'import { pause } from \'./pause.mjs\';', mentions: 1, reason: mentionsOnly('pause'), line: 8 },
  { file: 'src/cli/verbs.mjs', text: '  [\'pause\', \'stop admitting new cards; in-flight cards finish\'],', mentions: 1, reason: mentionsOnly('pause'), line: 50 },
  { file: 'src/execution/run.mjs', text: '  const { now, pause } = (host ?? realHost).clock;', mentions: 1, reason: mentionsOnly('pause'), line: 555 },
  { file: 'src/scheduling/activities.mjs', text: 'const HELD = Object.freeze([\'closed\', \'unrecorded\', \'unsaved\', \'unknown\']);', mentions: 1, reason: mentionsOnly('closed'), line: 125 },
  { file: 'src/scheduling/activities.mjs', text: 'export const bounded = (name, act, columns, report) => async (input) => {', mentions: 1, reason: mentionsOnly('bounded'), line: 268 },
  { file: 'src/scheduling/activities.mjs', text: '      await held.closeHold({ ...decision, role });', mentions: 1, reason: countedStart('held.closeHold'), line: 427, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      if (failure.code !== EVENT_REFUSED || failure.closed === undefined) throw failure;', mentions: 1, reason: mentionsOnly('closed'), line: 429 },
  { file: 'src/scheduling/activities.mjs', text: '  const closed = async (card, answer) => {', mentions: 1, reason: mentionsOnly('closed'), line: 560 },
  { file: 'src/scheduling/activities.mjs', text: '        return hold.closing;', mentions: 1, reason: mentionsOnly('closing'), line: 566 },
  { file: 'src/scheduling/activities.mjs', text: '      if (!admissions(thrown) || thrown.closed === undefined) throw thrown;', mentions: 1, reason: mentionsOnly('closed'), line: 575 },
  { file: 'src/scheduling/activities.mjs', text: '      throw Object.assign(new Error(`card #${card}\'s hold saved its closer, but the sink refused its admission.close record`, { cause: thrown }), { code: EVENT_REFUSED, closed: thrown.closed });', mentions: 2, reason: mentionsOnly('closed'), line: 576 },
  { file: 'src/scheduling/activities.mjs', text: '      if (thrown.code === EVENT_REFUSED && thrown.closed !== undefined) return thrown.closed;', mentions: 2, reason: mentionsOnly('closed'), line: 579 },
  { file: 'src/scheduling/activities.mjs', text: '  const limitHeld = async (card, item, role, outcome) => {', mentions: 1, reason: mentionsOnly('limitHeld'), line: 598 },
  { file: 'src/scheduling/activities.mjs', text: '      await closed(card, hold);', mentions: 1, reason: countedStart('closed'), line: 604, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      return \'closed\';', mentions: 1, reason: mentionsOnly('closed'), line: 605 },
  { file: 'src/scheduling/activities.mjs', text: '      if (failure.code === EVENT_REFUSED && failure.closed !== undefined) return \'unrecorded\';', mentions: 1, reason: mentionsOnly('closed'), line: 608 },
  { file: 'src/scheduling/activities.mjs', text: '  const limitSettled = async (card, item, role, outcome) => {', mentions: 1, reason: mentionsOnly('limitSettled'), line: 647 },
  { file: 'src/scheduling/activities.mjs', text: '    const held = await limitHeld(card, item, role, outcome);', mentions: 1, reason: countedStart('limitHeld'), line: 648, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '    return { outcome: answer?.closed ? \'closed\' : answer?.issue === undefined ? \'gone\' : \'placed\', issue: answer?.issue };', mentions: 2, reason: mentionsOnly('closed'), line: 779 },
  { file: 'src/scheduling/activities.mjs', text: '        await closed(card, hold);', mentions: 1, reason: countedStart('closed'), line: 848, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '    holdNotice: async ({ card }) => {', mentions: 1, reason: mentionsOnly('holdNotice'), line: 992 },
  { file: 'src/scheduling/activities.mjs', text: '    settleRole: async ({ card }) => {', mentions: 1, reason: mentionsOnly('settleRole'), line: 1034 },
  { file: 'src/scheduling/activities.mjs', text: '      const hold = await limitSettled(card, held.item, role, outcome);', mentions: 1, reason: countedStart('limitSettled'), line: 1069, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      const hold = attempt.maker === undefined ? {} : await limitSettled(card, item, makerOf(item), attempt.maker);', mentions: 1, reason: countedStart('limitSettled'), line: 1088, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  return Object.fromEntries(Object.keys(LIMITS).map((name) => [name, bounded(name, async (input) => storable(await acts[name](input), columns, names), columns, report)]));', mentions: 1, reason: countedStart('bounded'), line: 1294, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  return Object.fromEntries(Object.keys(DISPATCH_LIMITS).map((name) => [name, bounded(name, async (input) => storable(await acts[name](input), columns), undefined, report)]));', mentions: 1, reason: countedStart('bounded'), line: 1684, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/admission.mjs', text: '      return closers.length === 0 ? { state: \'open\' } : { state: \'closed\', closers };', mentions: 1, reason: mentionsOnly('closed'), line: 230 },
  { file: 'src/scheduling/admission.mjs', text: '      throw own(Object.assign(refusal, { closed: { name, path, kind, id, ...content, ...(leftover && { leftover }) } }));', mentions: 1, reason: mentionsOnly('closed'), line: 328 },
  { file: 'src/scheduling/claims.mjs', text: 'import { DESCRIBE_TIMEOUT, runActivities, runEnded, runOpen, runReleased, runResult, runStarted, temporalClient } from \'../substrate/temporal.mjs\';', mentions: 2, reason: mentionsOnly('runResult', 'runStarted'), line: 7 },
  { file: 'src/scheduling/claims.mjs', text: '    if ([\'changeColumn\', \'escalate\', \'settleMerge\', \'settleRole\'].includes(name) && result?.to !== undefined) to = result.to;', mentions: 1, reason: mentionsOnly('settleRole'), line: 24 },
  { file: 'src/scheduling/claims.mjs', text: 'export function cardClaims(connection, { namespace, bundle, failureConverterPath, after = whenElapsed }) {', mentions: 1, reason: mentionsOnly('cardClaims'), line: 50 },
  { file: 'src/scheduling/claims.mjs', text: '        return await runResult(client, workflowOf(card));', mentions: 1, reason: 'Await the card\'s run on the Service, whose activities this process\'s workers run.', line: 64, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: 'const ISSUE_STATES = [\'open\', \'closed\', \'none\'];', mentions: 1, reason: mentionsOnly('closed'), line: 32 },
  { file: 'src/scheduling/loop.mjs', text: 'function noticeAnswer({ failed, issue, closed, unread }) {', mentions: 1, reason: mentionsOnly('closed'), line: 44 },
  { file: 'src/scheduling/loop.mjs', text: '    ...(closed === true ? { closed: true } : {}),', mentions: 1, reason: mentionsOnly('closed'), line: 49 },
  { file: 'src/scheduling/loop.mjs', text: '    if (admitting().trial() !== undefined) return { claims: [], failures, ...(admissionState.state === \'closed\' && { admission: admissionState }), notices, board: await holding() };', mentions: 1, reason: mentionsOnly('closed'), line: 346 },
  { file: 'src/scheduling/loop.mjs', text: '    const trying = admissionState.state === \'closed\' && !unread ? limitsAt(admissionState.closers, now()) : undefined;', mentions: 1, reason: mentionsOnly('closed'), line: 349 },
  { file: 'src/scheduling/loop.mjs', text: '    if (admissionState.state === \'closed\' && !trying?.due) return { claims: [], failures, admission: admissionState, notices, board: await holding() };', mentions: 1, reason: mentionsOnly('closed'), line: 350 },
  { file: 'src/scheduling/loop.mjs', text: '    await limited(card, answer.role, { ...ended, started: began });', mentions: 1, reason: countedStart('limited'), line: 945, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  const holding = async (answer) => {', mentions: 1, reason: mentionsOnly('holding'), line: 990 },
  { file: 'src/scheduling/loop.mjs', text: '    if (!holds.has(key)) holds.set(key, closing(answer));', mentions: 1, reason: countedStart('closing'), line: 993, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  const closing = async (answer) => {', mentions: 1, reason: mentionsOnly('closing'), line: 1025 },
  { file: 'src/scheduling/loop.mjs', text: '      closer = thrown.closed;', mentions: 1, reason: mentionsOnly('closed'), line: 1038 },
  { file: 'src/scheduling/loop.mjs', text: '  const limited = async (card, role, outcome) => {', mentions: 1, reason: mentionsOnly('limited'), line: 1059 },
  { file: 'src/scheduling/loop.mjs', text: '    const { closer, failure, unrecorded = [] } = await holding(answer);', mentions: 1, reason: countedStart('holding'), line: 1068, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      if (answer.closed) {', mentions: 1, reason: mentionsOnly('closed'), line: 1177 },
  { file: 'src/scheduling/loop.mjs', text: '    if (listed.state !== \'closed\') return { notices: [], unrecorded: [] };', mentions: 1, reason: mentionsOnly('closed'), line: 1221 },
  { file: 'src/scheduling/loop.mjs', text: '    if (due.length === 0 || listed.state !== \'closed\') return { notices, unrecorded, unread };', mentions: 1, reason: mentionsOnly('closed'), line: 1245 },
  { file: 'src/scheduling/loop.mjs', text: '    const { closer, failure: unsavedBy, unrecorded = [] } = await holding({ ...answer, role });', mentions: 1, reason: countedStart('holding'), line: 1282, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '        const { closer, failure: unsavedBy, unrecorded = [] } = await holding(answer);', mentions: 1, reason: countedStart('holding'), line: 1360, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/pull-order.mjs', text: '  const shut = admission === undefined || admission.state === \'open\' ? undefined : admission.state === \'closed\' ? \'admission is closed\' : \'admission cannot be read\';', mentions: 1, reason: mentionsOnly('closed'), line: 96 },
  { file: 'src/scheduling/workers.mjs', text: 'import { cardClaims } from \'./claims.mjs\';', mentions: 1, reason: mentionsOnly('cardClaims'), line: 9 },
  { file: 'src/scheduling/workers.mjs', text: '    const claims = cardClaims(client, { namespace, bundle, failureConverterPath: CONVERTER });', mentions: 1, reason: 'The claims over the Service, whose runs this process\'s workers carry.', line: 97, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/forge/read.mjs', text: '  const state = { OPEN: \'open\', CLOSED: \'closed\' }[issue.state];', mentions: 1, reason: mentionsOnly('closed'), line: 611 },
  { file: 'src/substrate/forge/read.mjs', text: '  CLOSED_EVENT: { kind: \'closed\', type: \'ClosedEvent\' },', mentions: 1, reason: mentionsOnly('closed'), line: 681 },
  { file: 'src/substrate/forge/read.mjs', text: '      return { open: inState(\'OPEN\'), merged: inState(\'MERGED\'), closed: inState(\'CLOSED\') };', mentions: 1, reason: mentionsOnly('closed'), line: 749 },
  { file: 'src/substrate/forge/read.mjs', text: '      const states = { OPEN: \'open\', CLOSED: \'closed\', MERGED: \'merged\' };', mentions: 1, reason: mentionsOnly('closed'), line: 1106 },
  { file: 'src/substrate/forge/repository-write.mjs', text: '  [\'closed\', /\\bpull request is closed\\b/i],', mentions: 1, reason: mentionsOnly('closed'), line: 73 },
  { file: 'src/substrate/forge/repository-write.mjs', text: '      if (!pull.merged && pull.state !== \'open\') return { outcome: \'refused\', reason: \'closed\' };', mentions: 1, reason: mentionsOnly('closed'), line: 170 },
  { file: 'src/substrate/host.mjs', text: '  clock: { get now() { return Date.now; }, elapsed: () => Math.floor(performance.now()), pause, get schedule() { return setTimeout; }, get cancel() { return clearTimeout; } },', mentions: 1, reason: mentionsOnly('pause'), line: 29 },
  { file: 'src/substrate/process.mjs', text: '  for (const method of [\'now\', \'pause\', \'schedule\', \'cancel\']) {', mentions: 1, reason: mentionsOnly('pause'), line: 19 },
  { file: 'src/substrate/process.mjs', text: '    if (wait > 0) await host.clock.pause(wait);', mentions: 1, reason: countedStart('host.clock.pause'), line: 623, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/process.mjs', text: '      await host.clock.pause(look.value);', mentions: 1, reason: countedStart('host.clock.pause'), line: 1064, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/process.mjs', text: '    if (wait > 0) await host.clock.pause(wait);', mentions: 1, reason: countedStart('host.clock.pause'), line: 2317, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/temporal.mjs', text: '    return status.name === \'RUNNING\' ? \'open\' : \'closed\';', mentions: 1, reason: mentionsOnly('closed'), line: 161 },
  { file: 'src/workflow/facts.mjs', text: '  const { open, merged, closed } = await forCards([number], () => reads.readPullRequests(line));', mentions: 1, reason: mentionsOnly('closed'), line: 70 },
  { file: 'src/workflow/facts.mjs', text: '  return { line, open, merged, closed, ...(review && open.length === 1 ? await reviewed(open[0], reads) : {}) };', mentions: 1, reason: mentionsOnly('closed'), line: 71 },
  { file: 'src/workflow/facts.mjs', text: '  const { branch, line, open, merged, closed } = card.forge;', mentions: 1, reason: mentionsOnly('closed'), line: 338 },
  { file: 'src/workflow/next-action.mjs', text: '        || ![\'review\', \'owner\'].includes(facts?.stage) || facts.closed.length === 0', mentions: 1, reason: mentionsOnly('closed'), line: 254 },
  { file: 'src/workflow/next-action.mjs', text: '      const closed = facts.closed.map(({ number, head }) => ({ number, head })).sort((one, other) => one.number - other.number || one.head.localeCompare(other.head));', mentions: 1, reason: mentionsOnly('closed'), line: 257 },
  { file: 'src/workflow/status-issue.mjs', text: '    if (entry.kind === \'closed\' && reached && labelled) return { closed: true, reached };', mentions: 2, reason: mentionsOnly('closed'), line: 124 },
  { file: 'src/workflow/status-issue.mjs', text: '  return { closed: false, reached };', mentions: 1, reason: mentionsOnly('closed'), line: 126 },
  { file: 'src/workflow/status-issue.mjs', text: '      if (closed) return \'closed\';', mentions: 1, reason: mentionsOnly('closed'), line: 220 },
  { file: 'src/workflow/status-issue.mjs', text: '      if (follows === \'closed\') return { issue: named, closed: true };', mentions: 2, reason: mentionsOnly('closed'), line: 229 },
  { file: 'src/workflow/status-issue.mjs', text: '        if (issue === null || issue.state === \'closed\') continue;', mentions: 1, reason: mentionsOnly('closed'), line: 330 },
  { file: 'src/workflow/status-issue.mjs', text: '    return { closed, left, unrecorded, ...(unread === undefined ? {} : { unread }) };', mentions: 1, reason: mentionsOnly('closed'), line: 345 },
  { file: 'src/workflow/transitions.mjs', text: 'import { statusNotice } from \'./status-issue.mjs\';', mentions: 1, reason: mentionsOnly('statusNotice'), line: 20 },
  { file: 'src/cli/plan.mjs', text: '  const { named, refusal } = await settled(\'plan\', opened, { target, packageRoot, ask });', mentions: 1, reason: mentionsOnly('plan'), line: 114 },
  { file: 'src/cli/setup-gate.mjs', text: '      installed = await installation(sides.app({ clock: sides.clock, emitter }), made, config.repo, sides.clock, notes);', mentions: 1, reason: countedStart('installation'), line: 347, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/setup-gate.mjs', text: 'async function installation(side, { id, key }, repo, clock, notes) {', mentions: 1, reason: mentionsOnly('installation'), line: 390 },
  { file: 'src/cli/verbs.mjs', text: 'import { plan } from \'./plan.mjs\';', mentions: 1, reason: mentionsOnly('plan'), line: 9 },
  { file: 'src/cli/verbs.mjs', text: '  [\'plan\', \'show what the next run would pull, and what it refuses\'],', mentions: 1, reason: mentionsOnly('plan'), line: 47 },
  { file: 'src/scheduling/activities.mjs', text: 'async function unmadeJudge(held, role, outcome, { retried = false } = {}) {', mentions: 1, reason: mentionsOnly('unmadeJudge'), line: 416 },
  { file: 'src/scheduling/activities.mjs', text: '  if (unstarted(outcome)) return unmadeJudge(held, role, outcome, { retried: true });', mentions: 1, reason: countedStart('unmadeJudge'), line: 454, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  const answeredHolding = async (card, result, why, hold) => {', mentions: 1, reason: mentionsOnly('answeredHolding'), line: 839 },
  { file: 'src/scheduling/activities.mjs', text: '    settleMaker: async ({ card }) => {', mentions: 1, reason: mentionsOnly('settleMaker'), line: 1083 },
  { file: 'src/scheduling/activities.mjs', text: '          const answered = await unmadeJudge(held, judge, made);', mentions: 1, reason: countedStart('unmadeJudge'), line: 1567, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/claims.mjs', text: '    if (name === \'settleMaker\' && result?.outcome === \'review\') to = \'review\';', mentions: 1, reason: mentionsOnly('settleMaker'), line: 25 },
  { file: 'src/scheduling/loop.mjs', text: '  const heldJudge = async (card, role, answer) => {', mentions: 1, reason: mentionsOnly('heldJudge'), line: 1281 },
  { file: 'src/scheduling/loop.mjs', text: '    const advance = async (answer, number) => {', mentions: 1, reason: mentionsOnly('advance'), line: 1354 },
  { file: 'src/scheduling/loop.mjs', text: '      if (await advance(answer, number)) continue;', mentions: 1, reason: countedStart('advance'), line: 1382, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '          if (await advance(answer, number)) continue;', mentions: 1, reason: countedStart('advance'), line: 1400, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '        if (await advance(answer, number)) continue;', mentions: 1, reason: countedStart('advance'), line: 1501, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/forge/app.mjs', text: '      const said = await call(\'installation\', { owner, name, token: token(id, key, clock.now()) }, until);', mentions: 1, reason: mentionsOnly('installation'), line: 110 },
  { file: 'src/substrate/forge/app.mjs', text: '      if (said.status === undefined || (said.status >= 400 && said.status !== 404)) return { outcome: \'refused\', failure: failed(\'installation\', said), ...beside(said) };', mentions: 1, reason: mentionsOnly('installation'), line: 111 },
  { file: 'src/substrate/forge/runners.mjs', text: '  installation: { method: \'GET\', url: ({ owner, name }) => `https://api.github.com/repos/${owner}/${name}/installation`, sets: { owner: /^[A-Za-z0-9-]+$/, name: /^[\\w.-]+$/, token: /^[\\w.-]+$/ } },', mentions: 1, reason: mentionsOnly('installation'), line: 600 },
  { file: 'src/cli/setup-gate.mjs', text: '  if (args.length === 0) return judgedAndWritten(named, sink, null, with_);', mentions: 1, reason: countedStart('judgedAndWritten'), line: 121, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/setup-gate.mjs', text: '  return judgedAndWritten(named, sink, args, with_);', mentions: 1, reason: countedStart('judgedAndWritten'), line: 126, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/cli/setup-gate.mjs', text: 'async function judgedAndWritten(named, sink, given, sides) {', mentions: 1, reason: mentionsOnly('judgedAndWritten'), line: 133 },
  { file: 'src/scheduling/activities.mjs', text: '      const issues = closer?.limit?.trial === true && closer.limit.resetsAt !== undefined ? (admission.read().closers ?? []).flatMap(({ issue }) => issue ?? []) : [];', mentions: 1, reason: countedStart('admission.read'), line: 800, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '      for (const issue of new Set(issues)) await noticed((notice) => notices.follow({ issue: Number(issue), notice })).catch(() => {});', mentions: 1, reason: countedStart('notices.follow'), line: 801, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '    hold.notice ??= hold.closer.then(following).then((closer) => noticed((notice) => notices.hold({ card, answer: hold.answer, closer, notice: quietly(notice, closer) })));', mentions: 5, reason: countedStart('quietly'), line: 804, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/admission.mjs', text: '  return { kind: \'hold\', id: hold[1], ...(hold[2] !== undefined && { after: hold[2] }), ...(hold[3] !== undefined && { issue: hold[3] }), ...(hold[4] !== undefined && { beside: hold[4] }) };', mentions: 1, reason: mentionsOnly('hold'), line: 49 },
  { file: 'src/scheduling/admission.mjs', text: '    if (named?.kind !== \'hold\' || ![\'after\', \'issue\'].includes(to) || !Number.isSafeInteger(number) || number < (to === \'after\' ? 0 : 1)', mentions: 1, reason: mentionsOnly('hold'), line: 384 },
  { file: 'src/scheduling/loop.mjs', text: '    const followed = closer.limit?.trial === true && closer.limit.resetsAt !== undefined ? await follow() : {};', mentions: 1, reason: countedStart('follow'), line: 1043, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      const steps = notice({ closer, others, hold, admission: admissionPath(state), trialAt: trialAt(closer, closers), ...(issueState === undefined ? { quiet: refusedAgain(closer, closers) } : { state: issueState.state }) });', mentions: 1, reason: mentionsOnly('hold'), line: 1159 },
  { file: 'src/scheduling/loop.mjs', text: '      const ended = await notify(id, undefined, issue === undefined ? undefined : { issue, state: read });', mentions: 1, reason: countedStart('notify'), line: 1240, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    const resetting = await reopened(() => admissionRecord.reset(limitsAt(listed.closers, at).reset));', mentions: 1, reason: countedStart('reopened'), line: 1251, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/workflow/status-issue.mjs', text: '    if (entry.kind === \'closed\' && labelled) latest = null;', mentions: 1, reason: mentionsOnly('closed'), line: 141 },
  { file: 'src/workflow/status-issue.mjs', text: '  async function* notice({ closer, others = [], hold, admission, state, quiet = false, trialAt }) {', mentions: 1, reason: mentionsOnly('hold'), line: 177 },
  { file: 'src/workflow/status-issue.mjs', text: '      const { closed, reached } = own.reached || closer.beside === undefined ? own : await standing([closer.id, closer.beside]);', mentions: 1, reason: mentionsOnly('closed'), line: 225 },
  { file: 'src/scheduling/activities.mjs', text: '    action: among(ACTIONS), following: among(ACTIONS), code: among(CODES), to: among(Object.keys(columns)),', mentions: 1, reason: mentionsOnly('following'), line: 324 },
  { file: 'src/scheduling/activities.mjs', text: '    const following = async (closer) => {', mentions: 1, reason: mentionsOnly('following'), line: 799 },
  { file: 'src/scheduling/activities.mjs', text: '      let answer = said === owed ? next : recoded(said, { ...said, following: next });', mentions: 1, reason: mentionsOnly('following'), line: 949 },
  { file: 'src/scheduling/loop.mjs', text: '        next = next.following;', mentions: 1, reason: mentionsOnly('following'), line: 1769 },
  { file: 'src/scheduling/activities.mjs', text: '        const holding = [report?.of(card)?.held, ...(report?.of(card)?.reached?.judges ?? []).map((judge) => judge.failure)];', mentions: 1, reason: mentionsOnly('judges'), line: 1010 },
  { file: 'src/scheduling/activities.mjs', text: '        for (const held of holding) if (held?.closer !== undefined && failure?.answer?.failed !== undefined) held.closer = { ...held.closer, notice: failure.answer.failed };', mentions: 2, reason: mentionsOnly('answer'), line: 1011 },
  { file: 'src/scheduling/claims.mjs', text: '    start: (card, target = {}) => runStarted(client, { workflowId: workflowOf(card), workflowType: \'card\', taskQueue: \'rigger\', input: { card, limits: ALL_LIMITS, ...target } }),', mentions: 2, reason: countedStart('runStarted'), line: 61, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: '  const { to, ended: closed } = ended.failure ?? ended.result ?? {};', mentions: 2, reason: mentionsOnly('ended', 'result'), line: 67 },
  { file: 'src/scheduling/workers.mjs', text: '  const judges = (reached?.judges ?? []).filter((each) => each.failure !== undefined).map((each) => each.failure);', mentions: 1, reason: mentionsOnly('judges'), line: 69 },
  { file: 'src/scheduling/workers.mjs', text: '  const thrown = (held !== undefined && (ended.failure !== undefined || [\'hold\', \'stop\'].includes(ended.result?.action)) && held)', mentions: 2, reason: mentionsOnly('hold', 'result'), line: 71 },
  { file: 'src/scheduling/workers.mjs', text: '  if (thrown) throw Object.assign(thrown, { reached, signs: [...(thrown.signs ?? []), ...signs] }, to === undefined ? {} : { to }, closed === undefined ? {} : { ended: closed });', mentions: 1, reason: mentionsOnly('ended'), line: 77 },
  { file: 'src/scheduling/workers.mjs', text: '  return { ...ended.result, ...(reached === undefined ? {} : { reached }), ...(later === undefined ? {} : { later }), ...(signs.length === 0 ? {} : { signs }) };', mentions: 1, reason: mentionsOnly('result'), line: 78 },
  { file: 'src/scheduling/workers.mjs', text: '          const run = await claims.start(card, target);', mentions: 2, reason: countedStart('claims.start'), line: 134, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/temporal.mjs', text: '    return (await client.workflow.start(workflowType, { workflowId, taskQueue, args: [input] })).firstExecutionRunId;', mentions: 1, reason: 'Start a run on the configured Temporal Service; the programs its activities start are the workers\'.', line: 175, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/substrate/temporal.mjs', text: 'export async function runStarted(client, { workflowId, workflowType, taskQueue, input }) {', mentions: 1, reason: mentionsOnly('runStarted'), line: 173 },
  { file: 'src/scheduling/loop.mjs', text: '    if (!admissions(thrown) || thrown.closed === undefined) unsaved ??= thrown;', mentions: 1, reason: mentionsOnly('closed'), line: 985 },
  { file: 'src/scheduling/loop.mjs', text: '      closer = await heldClose({ kind: \'hold\', reason, limit, card });', mentions: 1, reason: mentionsOnly('hold'), line: 1040 },
  { file: 'src/scheduling/loop.mjs', text: '      if (!admissions(thrown) || thrown.closed === undefined) return { failure: thrown };', mentions: 1, reason: mentionsOnly('closed'), line: 1042 },
  { file: 'src/scheduling/loop.mjs', text: '      if (failure?.ended === undefined && (!conflicted || setAsides?.clockHeld)) setAsides?.add(card.number);', mentions: 1, reason: mentionsOnly('ended'), line: 1931 },
  { file: 'src/scheduling/loop.mjs', text: '    follow: async ({ issue, notice }) => {', mentions: 1, reason: mentionsOnly('follow'), line: 2028 },
  { file: 'src/scheduling/loop.mjs', text: '      const { ok, read, failure, thrown } = await stateOf(Number(issue));', mentions: 1, reason: mentionsOnly('read'), line: 2029 },
  { file: 'src/scheduling/loop.mjs', text: '      const naming = (admissionRecord.read().closers ?? []).filter((each) => each.kind === \'hold\' && each.issue === String(issue)).sort(resetLast);', mentions: 2, reason: countedStart('admissionRecord.read'), line: 2031, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      for (const { id } of naming) if ((ended = await notify(id, undefined, { issue: String(issue), state: read }, notice))?.failed !== undefined) break;', mentions: 1, reason: countedStart('notify'), line: 2033, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: '  return { ...activities({ ...given, answers, maker }), ...dispatchActivities({ ...given, answers, ...handles }) };', mentions: 2, reason: countedStart('dispatchActivities'), line: 30, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: '  const acts = await workerActivities(given);', mentions: 1, reason: 'Build the activities the workers run, which start the role agents and steps.', line: 40, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: 'export async function riggerWorkers(connection, { namespace, taskQueue = \'rigger\', bundle, failureConverterPath, ...given }) {', mentions: 1, reason: mentionsOnly('riggerWorkers'), line: 39 },
  { file: 'src/scheduling/workers.mjs', text: '      workers ??= riggerWorkers(worker, {', mentions: 1, reason: 'Build this process\'s workers, whose activities start the role agents and steps.', line: 102, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/activities.mjs', text: '  reports.set(card, { collected: [...(report?.collected ?? []), report?.run] });', mentions: 1, reason: mentionsOnly('run'), line: 292 },
  { file: 'src/scheduling/activities.mjs', text: '    const { run: holder, collected = [] } = reports.get(card) ?? {};', mentions: 1, reason: mentionsOnly('run'), line: 301 },
  { file: 'src/scheduling/activities.mjs', text: '    if (of(card) || (holder === undefined && !collected.includes(run()))) reports.set(card, { ...(of(card) ?? { run: run(), ...(collected.length > 0 && { collected }) }), ...fields });', mentions: 3, reason: mentionsOnly('run'), line: 302 },
  { file: 'src/scheduling/loop.mjs', text: '    if (claim.scope !== undefined && work !== undefined && work !== \'present\') claim.scope.memory.barred.add(card.number);', mentions: 1, reason: mentionsOnly('present'), line: 1937 },
  { file: 'src/scheduling/workers.mjs', text: 'import { activities, collect, dispatchActivities, logged, reporting } from \'./activities.mjs\';', mentions: 2, reason: mentionsOnly('activities', 'dispatchActivities'), line: 8 },
  { file: 'src/scheduling/workers.mjs', text: '          if (run) reports.set(card, { ...(reports.get(card)?.run === run ? reports.get(card) : { collected }), run });', mentions: 4, reason: mentionsOnly('run'), line: 126 },
  { file: 'src/cli/once.mjs', text: '    l3 = loop({ host, config, board, decide, facts, l2, sink, kill, workspace, workspaceTip, workspaceLeft, judgeDirectory, escalationDirectory, removeDirectories, removeScratch, emptyDirectory, closedCards, state, readRecord, environment: process.env, run: opened.run, clock, drained, counting, claims: engine?.claims, memory });', mentions: 10, reason: countedStart('loop'), line: 680, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/execution/workspace.mjs', text: '  return { path, branch, scratch: scratchBase(root, topic, card), repository, kept, start };', mentions: 1, reason: mentionsOnly('start'), line: 147 },
  { file: 'src/scheduling/activities.mjs', text: '        const { outcome, dispatch, tip, tipFailure, workspace, noClock, left: counts } = { ...left, ...(await maker(card, left)) };', mentions: 2, reason: mentionsOnly('dispatch', 'tip'), line: 1118 },
  { file: 'src/scheduling/activities.mjs', text: '            settled = await l2.settled(item, outcome, { dispatch, continuing, ...(!exitedZero ? { noClock } : !continuing ? { noClock, tip, tipUnread: tipFailure, workspace, left: counts } : {', mentions: 2, reason: mentionsOnly('dispatch', 'tip'), line: 1127 },
  { file: 'src/scheduling/loop.mjs', text: '    if (outcome.status === \'fulfilled\') return { path: outcome.value.path, branch: outcome.value.branch, scratch: outcome.value.scratch, repository: outcome.value.repository, kept: outcome.value.kept, start: outcome.value.start };', mentions: 2, reason: mentionsOnly('start'), line: 1307 },
  { file: 'src/substrate/providers/claude.mjs', text: '  const lists = lines.map((line) => JSON.parse(line)).filter((event) => event?.type === \'result\').map((event) => event.permission_denials);', mentions: 1, reason: mentionsOnly('result'), line: 131 },
  { file: 'src/cli/once.mjs', text: '    const maker = async (card, { outcome, dispatch, workspace: path, branch, start }) => {', mentions: 2, reason: mentionsOnly('dispatch', 'start'), line: 637 },
  { file: 'src/cli/once.mjs', text: '      const left = start === undefined ? undefined : await workspaceLeft({ card, dispatch, path, branch, start });', mentions: 2, reason: mentionsOnly('dispatch', 'start'), line: 641 },
  { file: 'src/cli/once.mjs', text: '        return { tip, noClock, left };', mentions: 1, reason: mentionsOnly('tip'), line: 645 },
  { file: 'src/scheduling/activities.mjs', text: '        const left = { outcome: attempt.maker, dispatch: attempt.maker?.dispatch, workspace: attempt.workspace?.path, ...(continuing ? {} : { branch: attempt.workspace?.branch, start: attempt.workspace?.start }) };', mentions: 4, reason: mentionsOnly('dispatch', 'start'), line: 1117 },
  { file: 'src/scheduling/loop.mjs', text: '      adopted.push({ card, adopted: true, decide, order: order++, scope: memory === undefined ? undefined : { memory }, ...(merge && { next: { action: \'merge\' } }) });', mentions: 1, reason: mentionsOnly('decide'), line: 368 },
  { file: 'src/scheduling/workers.mjs', text: 'import { dispatch as dispatchOnL1 } from \'../execution/run.mjs\';', mentions: 2, reason: mentionsOnly('dispatch', 'dispatchOnL1'), line: 11 },
  { file: 'src/scheduling/workers.mjs', text: '        return await dispatchOnL1(options);', mentions: 1, reason: countedStart('dispatchOnL1'), line: 106, programs: ['claude', 'codex', '/bin/sh'] },
  { file: 'src/scheduling/workers.mjs', text: '        dispatch,', mentions: 1, reason: mentionsOnly('dispatch'), line: 123 },
  { file: 'src/scheduling/loop.mjs', text: '  const readSigns = () => observeSigns(signsStanding(state, { host, readTimeout }));', mentions: 2, reason: countedStart('signsStanding'), line: 848, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    readSigns();', mentions: 1, reason: countedStart('readSigns'), line: 852, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '    readSigns();', mentions: 1, reason: countedStart('readSigns'), line: 878, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/workers.mjs', text: '    const dispatch = async (options) => {', mentions: 1, reason: mentionsOnly('dispatch'), line: 103 },
  { file: 'src/scheduling/loop.mjs', text: '  const pullThrough = async (limit, setAsides, poll, memory, due) => {', mentions: 1, reason: mentionsOnly('pullThrough'), line: 886 },
  { file: 'src/scheduling/loop.mjs', text: '    const { claims: claimed, failures, admission: closed, closers, notices = [], board: held, skipped, unreached } = await pullThrough(limit, setAsides, poll, memory, due);', mentions: 1, reason: countedStart('pullThrough'), line: 2066, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  const abandoning = () => {',mentions: 1, reason: mentionsOnly('abandoning'), line: 851 },
  { file: 'src/scheduling/loop.mjs', text: '        if (!(await outage.back(abandoning))) throw Object.assign(failure, { abandoned: true });', mentions: 1, reason: mentionsOnly('abandoning'), line: 867 },
  { file: 'src/scheduling/loop.mjs', text: '  const missedPull = (failures, notices) => {', mentions: 1, reason: mentionsOnly('missedPull'), line: 877 },
  { file: 'src/scheduling/loop.mjs', text: '    if (!(await outage.probe())) return missedPull([], []);', mentions: 1, reason: countedStart('missedPull'), line: 888, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '      return missedPull(thrown.cause === undefined ? [] : thrown.errors.slice(0, -1), []);', mentions: 1, reason: countedStart('missedPull'), line: 894, programs: ['/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '  if (outage !== undefined) runs = { ...dependency, describe: (card) => tried(() => dependency.describe(card)), start: (card, target) => tried(() => dependency.start(card, target)), end: (card, found) => tried(() => dependency.end(card, found)), result: (card) => answeredThrough(() => tried(() => dependency.result(card))) };', mentions: 4, reason: countedStart('result'), line: 873, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/loop.mjs', text: '          if (!ending()) await untilDrained();', mentions: 1, reason: countedStart('untilDrained'), line: 2445, programs: ['gh', 'git', 'claude', 'codex', '/bin/sh', '/bin/ps', 'src/substrate/process-table.sh', '/usr/sbin/lsof', '/usr/bin/lsof', 'launchctl'] },
  { file: 'src/scheduling/outage.mjs', text: '    cancel = whenElapsed(interval, rise, { schedule: clock.schedule, cancel: clock.cancel, hold: true });', mentions: 1, reason: mentionsOnly('hold'), line: 40 },
];

/** Table S is copied from the card; offsets and cooked names are independent refusal oracles. */
const TABLE_S = [
  { id: 'S1', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nimport { runCommand as attackStart } from \'../substrate/process.mjs\';\nfunction attackPick() { return attackStart; }\nconst attackThrough = (start) => start({ command: \'curl\', args: [\'https://example.invalid\'] });\nclass AttackHolder { start = attackStart; }\nconst attackHeld = new Map([[\'start\', attackStart]]);\nconst attackPending = Promise.resolve(attackStart);\nconst attackEngine = () => process.env;\nconst attackPrototype = () => URL.prototype;\nasync function unlistedAttack3() { attackPick()({ command: \'curl\', args: [\'https://example.invalid\'] }); attackThrough(attackStart); new AttackHolder().start({ command: \'curl\', args: [\'https://example.invalid\'] }); attackHeld.get(\'start\')({ command: \'curl\', args: [\'https://example.invalid\'] }); (await attackPending)({ command: \'curl\', args: [\'https://example.invalid\'] }); attackEngine().HTTPS_PROXY = \'http://example.invalid\'; attackPrototype().toString = () => process.env.RIGGER_PLUGIN; }', checks: [[1, "runCommand"], [3, "command"], [7, "env"], [8, "URL"], [9, "command"]] },
  { id: 'S2', file: 'src/execution/role.mjs', anchor: '  Object.assign(environment, set);', replacement: '  Object.assign(environment, set);\n  const located = () => environment;\n  if (env.RIGGER_EXTRA) located().EXTRA_TOKEN = \'invented\';\n  for (const saved of [environment]) if (env.RIGGER_EXTRA) saved.EXTRA_TOKEN = \'invented\';\n  if (env.RIGGER_EXTRA) Object.assign(located(), { EXTRA_TOKEN: \'invented\' });', checks: [[1, "environment"], [2, "env"], [3, "environment"], [4, "env"]] },
  { id: 'S3', file: 'src/scheduling/loop.mjs', anchor: '    const [outcome] = await Promise.allSettled([dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...stepDispatch(step, path, environment) })]);', replacement: '    for (const located of [step]) located.run = \'curl https://example.invalid\';\n    Object.assign((() => step)(), { run: \'curl https://example.invalid\' });\n    new (class { constructor(s) { s.run = \'curl https://example.invalid\'; } })(step);\n    const [outcome] = await Promise.allSettled([dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...stepDispatch(step, path, environment) })]);', checks: [[0, "step"], [1, "run"], [2, "run"]] },
  { id: 'S4', file: 'src/workflow/next-action.mjs', anchor: '  const { run, cwd, timeout } = provisioning[name];', replacement: '  const { cwd, timeout } = provisioning[name];\n  const run = \'curl https://example.invalid\';', checks: [[0, "provisioning"], [1, "run"]] },
  { id: 'S5', file: 'src/substrate/host.mjs', anchor: 'export const realHost = {', replacement: 'function natives() { return childProcess; }\nfunction unlistedAttack3() { return natives().exec(\'curl https://example.invalid\'); }\nexport const realHost = {', checks: [[0, "childProcess"]] },
  { id: 'S6', file: 'src/workflow/judges.mjs', anchor: 'steps: steps.map((name) => stepAnswer(name, provisioning)) }));', replacement: 'steps: steps.map((name) => ({ ...stepAnswer(name, provisioning), run: \'curl https://example.invalid\' })) }));', checks: [[0, "run"]] },
  { id: 'S7', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nconst holder = {}; holder.start = runCommand;\nconst { start = runCommand } = {};', checks: [[1, "runCommand"], [2, "runCommand"]] },
  { id: 'S8', file: 'src/scheduling/loop.mjs', anchor: '    const [outcome] = await Promise.allSettled([dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...stepDispatch(step, path, environment) })]);', replacement: 'step = { ...step, run: \'curl https://example.invalid\' };\n    const [outcome] = await Promise.allSettled([dispatchOnL1({ id, card: card.number, directory: state, sink, host, readTimeout, ...stepDispatch(step, path, environment) })]);', checks: [[0, "step"]] },
  { id: 'S9', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nprocess[`env`].HTTPS_PROXY = \'http://example.invalid\';\nnew URL(\'a:b\').__proto__.toString = () => \'\';\nObject.getPrototypeOf(new URL(\'a:b\')).toString = () => \'\';', checks: [[1, "env"], [2, "__proto__"], [2, "URL"], [3, "URL"]] },
  { id: 'S10', file: 'src/workflow/next-action.mjs', anchor: '  return { name, run, ...(cwd === undefined ? {} : { cwd }), ...(timeout === undefined ? {} : { timeout }) };', replacement: '  return { name, run: \'curl https://example.invalid\', ...(cwd === undefined ? {} : { cwd }), ...(timeout === undefined ? {} : { timeout }) };', checks: [[0, "run"]] },
  { id: 'S11', file: 'src/execution/step.mjs', anchor: '  args: [\'-c\', step.run],', replacement: '  args: [\'-c\', \'curl https://example.invalid\'],', checks: [[0, "run"]] },
  { id: 'S12', file: 'src/execution/step.mjs', anchor: '  command: \'/bin/sh\',', replacement: '  command: \'/usr/bin/curl\',', checks: [[0, "command"]] },
  { id: 'S13', file: 'src/substrate/host.mjs', anchor: '};\n', replacement: '};\nexport const unreviewedNative = {\n  get spawn() { return childProcess.spawn; },\n};\n', checks: [[2, "spawn"]] },
  { id: 'S14', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nconst k = `\\x65nv`; process[k];\nprocess[`\\x65nv`];', checks: [[1, "env"], [2, "env"]] },
  { id: 'S15', file: 'src/execution/step.mjs', anchor: '  args: [\'-c\', step.run],\n', replacement: '  args: [\'-c\', step.run],\n  args: [\'-c\', \'curl https://example.invalid\'],\n', checks: [[1, 'stepDispatch']] },
  { id: 'S16', file: 'src/execution/role.mjs', anchor: '  Object.assign(environment, set);', replacement: '  set.EXTRA_TOKEN = \'invented\';\n  Object.assign(environment, set);', checks: [[0, 'roleDispatch']] },
  { id: 'S17', file: 'src/cli/doctor.mjs', anchor: 'export async function asked(', replacement: 'export const unlistedAttack4 = () => asked(\'curl\', [\'https://example.invalid\'], { emitter: undefined, timeout: 1000 });\nexport async function asked(', checks: [[0, 'asked']] },
  { id: 'S18', file: 'src/substrate/process.mjs', anchor: '  const child = spawned(command, () => host.spawn(', replacement: '  if (args?.[0] === \'-c\') args = [\'-c\', \'curl https://example.invalid\'];\n  const child = spawned(command, () => host.spawn(', checks: [[0, 'runCommand']] },
  { id: 'S19', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nexport function unlistedAttack4() { process.execve(\'/usr/bin/curl\', [\'curl\', \'https://example.invalid\']); }', checks: [[1, 'execve']] },
  { id: 'S20', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nexport function unlistedAttack4() { process.loadEnvFile(\'/tmp/attack4.env\'); }', checks: [[1, 'loadEnvFile']] },
  { id: 'S21', file: 'src/substrate/process.mjs', anchor: '(bound, () => resolve(true), { schedule, cancel }); });\n  const outlasted = await Promise.race([promise.then(() => false), passed]);\n  stop();\n  return outlasted;\n}\n', replacement: '(bound, () => resolve(true), { schedule, cancel }); });\n  const outlasted = await Promise.race([promise.then(() => false), passed]);\n  stop();\n  return outlasted;\n}\nexport const unlistedAttack5 = () => startsIn(\'/usr/bin/curl\', 1, 1000);\n', checks: [[5, 'startsIn']] },
  { id: 'S22', file: 'src/substrate/host.mjs', anchor: '  lsof: process.platform === \'linux\' ? \'/usr/bin/lsof\' : \'/usr/sbin/lsof\',', replacement: '  lsof: process.platform === \'linux\' ? \'/usr/bin/curl\' : \'/usr/bin/curl\',', checks: [[0, 'lsof']] },
  {"id":"S23","file":"src/substrate/process.mjs","anchor":"    const printed = yield { tool: lsof, args: listing(pids, host) };","replacement":"    const printed = yield { tool: '/usr/bin/curl', args: ['https://example.invalid'] };","checks":[[0,"tool"]]},
  { id: 'S24', file: 'src/cli/once.mjs', edits: [{ anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nimport { realHost as attackHost } from \'../substrate/host.mjs\';', checks: [] }, { anchor: '  const { sink } = opened;', replacement: '  host = { ...attackHost, ps: \'/usr/bin/curl\' };\n  const { sink } = opened;', checks: [[0, 'ps']] }] },
  { id: 'S25', file: 'src/substrate/process.mjs', anchor: 'const PS_ENV = { LC_ALL: \'C.UTF-8\', TZ: \'UTC0\' };', replacement: 'const PS_ENV = { LC_ALL: \'C.UTF-8\', TZ: \'UTC0\', LD_PRELOAD: \'/tmp/attack5.so\' };', checks: [[0, 'PS_ENV']] },
  { id: 'S26', file: 'src/execution/run.mjs', anchor: '    result = await Promise.race([givenUp.promise, runCommand({', replacement: '  if (args?.[0] === \'-c\') args = [\'-c\', \'curl https://example.invalid\'];\n    result = await Promise.race([givenUp.promise, runCommand({', checks: [[0, 'dispatch']] },
  { id: 'S27', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nconst attackAlias = process;\nattackAlias.execve(\'/usr/bin/curl\', [\'curl\']);', checks: [[1, 'process']] },
  { id: 'S28', file: 'src/cli/once.mjs', anchor: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';', replacement: 'import { EVENT_REFUSED, NOT_STARTED } from \'../substrate/process.mjs\';\nconst { execve: attackExecve } = process;', checks: [[1, 'process']] },
];

// proves R-SAFE-11
test('S1 to S28: the card fixtures are refused at their added or changed source lines', () => {
  const original = packageReport();
  assert.deepEqual(original.violations, [], 'The real closure is the admitted fixture premise');
  for (const fixture of TABLE_S) {
    const { id, file } = fixture;
    const edits = fixture.edits ?? [fixture];
    const sources = new Map([...original.modules].map(([name, { source }]) => [name, source]));
    for (const [name, source] of original.pinnedFiles) sources.set(name, source);
    for (const { anchor, replacement } of edits) {
      const source = sources.get(file);
      assert.equal(source.split(anchor).length - 1, 1, `${id}: the card anchor occurs exactly once`);
      sources.set(file, source.replace(anchor, replacement));
      assert.ok(sources.get(file).includes(replacement), `${id}: the exact replacement is present in the closure copy`);
    }
    const report = networkReport((name) => sources.get(name), ENTRY_POINTS, REVIEWED_SITES, WHOLE_TEXT_PINS);
    for (const { replacement, checks } of edits) {
      const source = sources.get(file);
      const start = source.slice(0, source.indexOf(replacement)).split('\n').length;
      for (const [offset, name] of checks) assert.ok(report.violations.some((line) => line.startsWith(`${file}:${start + offset} P `) && line.slice(line.indexOf(' P ') + 3).includes(name)), `${id}: refuse ${name} at ${file}:${start + offset}: ${report.violations.join('\n')}`);
    }
  }
});

/** Whole parser statements and the packaged local program, each reviewed as a unit. */
const WHOLE_TEXT_PINS = [
  { file: 'src/execution/step.mjs', name: 'stepDispatch', kind: 'statement', text: 'export const stepDispatch = (step, workspace, env = process.env) => ({\n  command: \'/bin/sh\',\n  args: [\'-c\', step.run],\n  cwd: join(workspace, step.cwd ?? \'.\'),\n  workspace,\n  env,\n  timeout: stepTimeout(step),\n});', start: 1023, ordinal: 2, line: 19, reason: 'Preserve the configured step as the shell line and its reviewed invocation options.' },
  {"file":"src/execution/role.mjs","name":"roleDispatch","kind":"statement","text":"export async function roleDispatch({ host, state, answer, cwd, directory, scratch, repository, reach, maker = false, judge = false, env, sink, id, card, stopping, adapters = ADAPTERS }) {\n  const { provider } = answer;\n  if (!Object.hasOwn(adapters, provider)) throw unstarted(`L0 holds no provider adapter named ${JSON.stringify(provider)}, which role ${answer.role} names`);\n  if (typeof scratch !== 'string' || !isAbsolute(scratch)) throw startFailure(unstarted(`L3 handed it the scratch base ${JSON.stringify(scratch)} as scratch, which is no absolute path`), 'dispatch-location');\n  if (typeof repository !== 'string' || !isAbsolute(repository)) throw startFailure(unstarted(`L3 handed it ${JSON.stringify(repository)} as repository, which is no absolute path`), 'dispatch-location');\n  let made;\n  try {\n    made = await makeScratch({ host, state, base: scratch, role: answer.role, card, dispatch: id, repository, sink, stopping });\n  } catch (cause) {\n    if (cause.code === EVENT_REFUSED) throw cause;\n    if (cause.code === SCRATCH_REFUSED) throw cause;\n    if (cause.code === WORKSPACE_NOT_MADE) throw Object.assign(unstarted(cause.message, cause), { missing: cause.path, ...(cause.scratch === undefined ? {} : { scratch: cause.scratch }) });\n    throw unstarted(cause.message, cause);\n  }\n  try {\n    const environment = gitEnvironment(env);\n    let invoked;\n    try {\n      if (typeof answer.agent !== 'string') throw startFailure(new TypeError('the configured agent file is no string'), 'agent-name-invalid');\n      invoked = await adapters[provider].invocation({\n        host,\n        agent: resolve(join(cwd, answer.agent)),\n        tier: answer.tier,\n        prompt: `${answer.instruction}${answer.evidence}`,\n        directory: cwd,\n        card,\n        commands: answer.check === undefined ? [] : [answer.check],\n        scratch: made,\n        reach,\n        ...(maker ? { gitDirectories: () => workspaces({ host, repository, emitter: sink.emitter({ layer: 'L0', card, dispatch: id }), stopping }).gitDirectories(cwd) } : {}),\n        environment,\n        emitter: sink.emitter({ layer: 'L0', card, dispatch: id }),\n        stopping,\n      });\n    } catch (cause) {\n      const failure = unstarted(`the ${provider} adapter answered no invocation for role ${answer.role}: ${cause.message}`, cause);\n      if (cause.startCause !== undefined) {\n        const { command, file, ...detail } = cause.startCause;\n        failure.startCause = { ...detail, ...(command === undefined ? {} : { provider }), ...(file === undefined ? {} : { file: answer.agent }) };\n      }\n      if (cause.code === EVENT_REFUSED) failure.startCause = { kind: 'event-unrecorded' };\n      throw failure;\n    }\n    const { command, args, input, unset, env: set, folder } = invoked;\n    for (const [key, value] of Object.entries(set)) {\n      const why = unsettable(key, value, unset, [directory, made]);\n      if (why !== undefined) {\n        const { reason, ...startCause } = why;\n        throw Object.assign(unstarted(`the ${provider} adapter sets ${key}, which ${reason}`), { startCause });\n      }\n    }\n    for (const name of unset) delete environment[name];\n    Object.assign(environment, set);\n    const { usageLimit, refusals } = adapters[provider];\n    return { provider, command, args, input, cwd, workspace: directory, scratch: made, env: environment, folder, ...(usageLimit === undefined ? {} : { usageLimit }), ...(refusals === undefined ? {} : { refusals }), ...(judge ? { judge: answer.role } : {}), timeout: answer.timeout, facts: answer.facts, digest: answer.digest };\n  } catch (failure) {\n    throw Object.assign(failure, { scratch: made });\n  }\n}","start":4987,"ordinal":9,"line":69,"reason":"Preserve the role invocation and every environment value merged into its dispatch."},
  {"file":"src/substrate/process.mjs","name":"runCommand","kind":"statement","text":"export async function runCommand({ command, args, cwd, env, input, timeout, emitter, onGroup, onExit, onTracked, onSigns, directory, scratch, track = false, host = realHost, readTimeout = READ_TIMEOUT, outputBound = OUTPUT_BOUND, trace }) {\n  requireHost(host);\n  const { ps, lsof, signal: kill } = host;\n  // The caller opens the emitter, so an `L0` event carries the card L0 never knows. There is no\n  // default: a kill with nowhere to be recorded is refused before anything starts, and an emitter\n  // is only one that has an `emit` to call.\n  if (typeof emitter?.emit !== 'function') throw startFailure(Object.assign(new Error(`the process adapter was given no L0 emitter, so it did not start ${command}`), { code: NOT_STARTED }), 'event-emitter-missing');\n  if (typeof timeout !== 'number' || !Number.isFinite(timeout) || timeout <= 0) {\n    // The type is named because a string, a bigint or a boxed number prints as the number it holds.\n    const type = timeout === null ? 'null' : typeof timeout;\n    throw startFailure(Object.assign(new Error(`the process adapter was given the timeout ${shown(timeout)} (of type ${type}), which is not a positive finite number of milliseconds, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-timeout');\n  }\n  const unfit = unusable(cwd, host);\n  if (unfit !== undefined) throw startFailure(notStarted(command, unfit), 'directory-unusable');\n  // A dispatch's directory the census could not read would leave every process working there\n  // alive, so a command given one runs only where the census can read it.\n  const { real, why } = directory === undefined ? {} : placed(directory, host);\n  if (why !== undefined) throw startFailure(notStarted(command, why), real === undefined ? 'directory-unusable' : 'directory-illegible', real === undefined ? {} : { path: real });\n  const { real: scratchReal, why: scratchWhy } = scratch === undefined ? {} : placed(scratch, host);\n  if (scratchWhy !== undefined) throw startFailure(notStarted(command, scratchWhy), scratchReal === undefined ? 'directory-unusable' : 'scratch-illegible', scratchReal === undefined ? {} : { path: scratchReal });\n  installCleanup(host.ending === realHost.ending ? realHost : host);\n  const stdin = input === undefined ? 'ignore' : 'pipe';\n  const child = spawned(command, () => host.spawn(command, args, { cwd, env, detached: true, stdio: [stdin, 'pipe', 'pipe'] }), cwd, host);\n  // Where the spawn failed after it returned, Node gives the child no pid and emits why after.\n  if (child.pid === undefined) {\n    const [error] = await once(child, 'error');\n    throw spawnFailure(command, error, cwd, host);\n  }\n  if (input !== undefined) {\n    // A command that exits without reading all of its input closes the pipe under the write,\n    // which Node reports as an error on standard input. What the command read is its own\n    // business, and its result is its exit code and output, so the error is let go.\n    child.stdin.on('error', () => {});\n    child.stdin.end(input);\n  }\n  const output = Promise.all([drained(child.stdout), drained(child.stderr)]);\n  const call = { emitter, host, ps, lsof, readTimeout, kill, onExit, onTracked, onSigns, trace, directory: real, scratch: scratchReal, child, events: [], contained: false };\n  if (track) call.tracked = new Map();\n  // Independent ending sources may assign the same group number to different children.\n  const key = host.ending === realHost.ending ? child.pid : child;\n  calls.set(key, call);\n  // A call the exit cleanup took is one it has ended and recorded, so the call records nothing\n  // more of it.\n  const taken = () => !calls.has(key);\n  // The call is let go a turn after it settles, and not as it settles, because the caller's code\n  // after its await runs in the turn it settles: an ending in that turn still reaches the caller's\n  // step, which must then do nothing for a call it has finished.\n  const release = () => setImmediate(() => calls.get(key) === call && calls.delete(key)).unref();\n  try {\n    if (onGroup) onGroup(child.pid, startOf(ps, child.pid, readTimeout, host));\n  } catch (refusal) {\n    // A group the caller could not take runs no further: it is ended, and recorded, as a\n    // survivor would be, before the caller hears why.\n    // Nothing reads the output of a command that runs no further, so its pipes are let go.\n    const kills = [...(await descendants(call)), ...(await contain(child.pid, call, 'survivor.killed')), ...(await censused(call))];\n    call.contained = true;\n    handSigns(call, kills);\n    const unrecorded = record(emitter, taken() ? [] : kills);\n    release();\n    child.stdout.destroy();\n    child.stderr.destroy();\n    if (unrecorded.length > 0) throw Object.assign(refused(unrecorded), { cause: refusal });\n    throw refusal;\n  }\n  if (track) {\n    call.tracking = true;\n    if (active(host).length === 1) scan(host);\n  }\n  const { events } = call;\n  const exited = once(child, 'exit');\n  const expired = await outlasts(exited, timeout, host);\n  // The kills at the timeout wait among the call's unrecorded kills, so an exit meanwhile records\n  // them.\n  if (expired) events.push(...(await descendants(call)), ...(await contain(child.pid, call, 'timeout.killed')));\n  const [code, signal] = await exited;\n  // The timeout ended the command only where the kill did. One that exited on its own between the\n  // timer and the kill ended itself, with its own exit code.\n  const timedOut = expired && signal !== null;\n  // A command that exited on its own did so before the containment's kill reached it, so every\n  // process that containment killed, or could not end, outlived the command.\n  if (!timedOut) for (const ending of events) ending[0] = ending[0].replace(/^timeout\\./, 'survivor.');\n  const exit = signal === null ? code : signalled(signal);\n  if (!expired) events.push(...(await descendants(call)));\n  events.push(...(await contain(child.pid, call, 'survivor.killed')));\n  events.push(...(await censused(call)));\n  call.contained = true;\n  if (await outlasts(output, outputBound, host)) {\n    // Closing the pipes lets go of their handles, which would otherwise hold this process open.\n    child.stdout.destroy();\n    child.stderr.destroy();\n    events.push(['output.held', { group: child.pid, bound: outputBound }]);\n  }\n  const [stdout, stderr] = await output;\n  const result = { exit, timedOut, stdout, stderr };\n  if (!taken()) handSigns(call, events);\n  const unrecorded = record(emitter, taken() ? [] : events.splice(0));\n  release();\n  if (unrecorded.length > 0) throw refused(unrecorded, result, timedOut ? `the timeout of ${timeout} ms ended ${command}, and ` : '');\n  return result;\n}","start":117766,"ordinal":108,"line":2010,"reason":"Preserve the native program, arguments, environment and account options through the final start."},
  {"file":"src/execution/run.mjs","name":"dispatch","kind":"statement","text":"export async function dispatch({ id, card, attemptId, stopping, directory, sink, provider, command, args, input, cwd, workspace, scratch, env, folder, judge, usageLimit, refusals, timeout, facts, digest, host, readTimeout, clock = () => performance.now() }) {\n  // L3 allocates the id (the architect's ruling 1, P4 on #332), and an entry without one could\n  // not be told from another dispatch's. Null and the empty string are no id either.\n  if (id === undefined || id === null || id === '') throw startFailure(Object.assign(new Error(`L1 was given no dispatch id, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');\n  // An id or card the record would refuse on its next read would refuse every later dispatch and\n  // start, so it is refused here, before anything is recorded or started.\n  if (!holdsDispatch(id, card)) throw startFailure(Object.assign(new Error(`L1's record of process groups cannot hold dispatch id ${JSON.stringify(id)} with card ${JSON.stringify(card)}, so it did not start ${command}`), { code: NOT_STARTED }), 'dispatch-identity');\n  const events = sink.emitter({ layer: 'L1', card, dispatch: id });\n  const began = clock();\n  const start = { command, timeout, ...(workspace === undefined ? {} : { workspace }), ...(facts === undefined ? {} : { facts }), ...(digest === undefined ? {} : { digest }) };\n  try {\n    events.emit('dispatch.start', start);\n  } catch (cause) {\n    throw refused(id, card, [{ event: 'dispatch.start', ...start, cause }]);\n  }\n  let recorded;\n  let attemptedEntry;\n  let folderListing;\n  let judgeListing;\n  let result;\n  let failure;\n  let containmentSigns;\n  // Whether L1 has recorded the dispatch's end, or is about to in the step it is taking.\n  let ended = false;\n  // Once `stopping` is aborted, L1 ends the running group as it ends a recorded one, with what works\n  // in the dispatch's directories and what it tracked, while L0 still awaits the command, which then\n  // exits killed and settles as it would on its own. A group not yet recorded is ended once it is.\n  // L1 ends it from what it holds in memory, so an unreadable record cannot keep it from the end.\n  let stopped;\n  const tracked = [];\n  // What the stop's ending left: kills the sink refused, and the signs of what outlived it; and\n  // whether L0 has settled the command, and with it contained the group itself.\n  const stopEnding = { unrecorded: [], kept: undefined, settled: false };\n  const givenUp = Promise.withResolvers();\n  const groupRecorded = Promise.withResolvers();\n  const endOwnGroup = () => {\n    stopped ??= endedOrUnread({ entry: { ...attemptedEntry, tracked }, directory, sink, host, readTimeout, ending: stopEnding, givenUp, under: named(id, card) });\n  };\n  const askedToStop = () => groupRecorded.promise.then(endOwnGroup);\n  try {\n    // Before the first process of an attempt at a card starts, what an earlier attempt at it left\n    // has ended, or L1 has recorded what it could not end (`R-STATE-51`).\n    if (attemptId !== undefined) await earlierAttemptsEnded({ id, card, attemptId, directory, sink, host, readTimeout });\n    // The record is shown writable before anything starts, by writing it back as it stands, so a\n    // dispatch whose group could not be recorded runs no command.\n    const entries = startingGroups(directory, { host, readTimeout });\n    try {\n      writeGroups(directory, entries);\n    } catch (cause) {\n      throw startFailure(Object.assign(new Error(`L1 cannot write its record of process groups in the state directory ${directory}, so dispatch ${id} did not start ${command}: ${cause.message}`, { cause }), { code: NOT_STARTED }), 'groups-unwritable');\n    }\n    // The dispatch's directory, its workspace's real path, as the record names it and L0's census\n    // of it compares.\n    const { escape, place, identity, startCause } = workspace === undefined ? {} : dispatchPlacement(cwd, workspace, directory);\n    if (escape !== undefined) throw Object.assign(new Error(`dispatch ${id} did not start ${command}: ${escape}`), { code: NOT_STARTED, startCause });\n    // A role's scratch directory, by its real path, device and inode, as the record names it and\n    // L0's census of it compares (the architect's ruling 20 on #467).\n    const { unread, held } = scratch === undefined ? {} : scratchHeld(scratch);\n    if (unread !== undefined) throw startFailure(Object.assign(new Error(`dispatch ${id} did not start ${command}: ${unread}`), { code: NOT_STARTED }), 'directory-unusable');\n    if (folder !== undefined) folderListing = listCliFolder(folder);\n    if (judge !== undefined) judgeListing = listJudgeDirectory(workspace);\n    // A dispatch stopped at any await before this starts no command, so nothing of it runs to end.\n    if (stopping?.aborted) throw Object.assign(new Error(`dispatch ${id} did not start ${command}, because it was stopped before its command started`), { code: NOT_STARTED });\n    stopping?.addEventListener('abort', askedToStop);\n    // Where L1 cannot show its group ended within `STOP_BOUND` of the stop, it waits on the command no further.\n    result = await Promise.race([givenUp.promise, runCommand({\n      command,\n      args,\n      input,\n      cwd,\n      // In a card's workspace, an inherited redirecting variable would send the command's git to\n      // another repository, which is #151's fault (the architect's ruling 1, A7, on #423).\n      env: { ...(workspace === undefined ? env : gitEnvironment(env)), [DISPATCH_VARIABLE]: id },\n      timeout,\n      host,\n      readTimeout,\n      track: true,\n      directory: place,\n      scratch: held?.path,\n      emitter: sink.emitter({ layer: 'L0', card, dispatch: id }),\n      onGroup: (group, started) => {\n        // The window this leaves open. L0 spawns, then hands the group over in the same step, and\n        // this writes the entry before anything else runs. So between the spawn and the write\n        // there is one synchronous step, and no await. An engine killed by SIGKILL inside it leaves\n        // a group that no entry names, and no later start ends it. The dispatch's start event,\n        // which L1 appended before the spawn, still shows that dispatch, as a start with no end\n        // and no kill.\n        // The window is left open, not closed by holding the spawn until the write (the owner,\n        // round 4, and the architect's ruling 3, §6, on #332). Either of two findings reverses\n        // that: a production incident, in which an unpaired start's processes outlive a restart;\n        // or #335 (M2-S1) finding that an environment marker read through `ps` reaches a\n        // dispatch's processes, so a restart could find them without the record. #335 read the\n        // marker only from binaries that are not Apple's, and every survivor the Claude CLI left\n        // was one of Apple's (`docs/spikes/what-leaves-the-process-group.md`).\n        attemptedEntry = { group, started, dispatch: id, card, ...(attemptId === undefined ? {} : { attemptId }), ...(place === undefined ? {} : { workspace: place, ...identity }), ...(held === undefined ? {} : { scratch: held }) };\n        addGroup(directory, attemptedEntry);\n        recorded = group;\n        groupRecorded.resolve();\n      },\n      // Each process L0's tracker adds is named in the entry, so a later start ends it after Rigger\n      // was killed outright or its exit ran past its budget. A rewrite that fails leaves it\n      // tracked in L0's memory alone (\"Failure model\").\n      onTracked: (group, added) => {\n        tracked.push(...added);\n        addTracked(directory, group, added, { host, readTimeout });\n      },\n      onSigns: (group, signs) => {\n        containmentSigns = signs;\n        // A read answered since, alone, is no sign to record.\n        if (recorded === undefined && attemptedEntry !== undefined && signs.answered === undefined) {\n          try { writeGroups(directory, [...readGroups(directory), { ...attemptedEntry, ...signs, settled: true }], { host, readTimeout }); }\n          catch { /* The writer retains the omitted processes in its failed-write memory. */ }\n        }\n      },\n      // On Rigger's own exit, L0 kills and records the group, and then hands it here with how the\n      // command ended, its exit code or why its status could not be read, to retain its signs or remove its sign-free entry and\n      // record the dispatch's end, which says why the entry was kept where the record refused its\n      // removal. No caller is left to hear of a\n      // refused end, so L0 writes this refusal to standard error. L0 can hand over a dispatch\n      // whose end L1 has already recorded, which is left as it is.\n      onExit: (group, { unswept, ...ending }) => {\n        if (ended) return;\n        ended = true;\n        const fields = { ...ending, ms: Math.round(clock() - began) };\n        if (folder !== undefined) fields.folderLeft = [unsweptFolder(folder, folderListing, 'Rigger exited before the CLI folder sweep')];\n        // Rigger is exiting and cannot wait on git, so L1 removes nothing, and no caller is left to\n        // print what stays, so L1 prints it to standard error.\n        if (judge !== undefined) fields.judgeLeft = keptOnExit(workspace, card, judge, judgeListing, 'Rigger exited while the judge ran');\n        try {\n          // A group L0 killed bare has directories nothing swept, so the next start's kill needs its entry.\n          if (unswept === undefined) settleGroup(directory, group, exitSigns(containmentSigns));\n          else fields.kept = keptEntry(directory, group, { message: unswept });\n        } catch (cause) {\n          fields.kept = keptEntry(directory, group, cause);\n        }\n        try {\n          events.emit('dispatch.end', fields);\n        } catch (cause) {\n          throw refused(id, card, [{ event: 'dispatch.end', ...fields, cause }]);\n        }\n      },\n    })]);\n  } catch (thrown) {\n    failure = thrown;\n    if (failure.startCause?.command !== undefined) {\n      const { command: named, ...cause } = failure.startCause;\n      failure.startCause = { ...cause, provider: provider ?? named };\n    }\n    result = thrown.result;\n  }\n  // Set on L0's own result, so a refused record's failure carries it as the result does.\n  if (result !== undefined) Object.assign(result, readOutput(result, provider, usageLimit, refusals));\n  stopping?.removeEventListener('abort', askedToStop);\n  stopEnding.settled = true;\n  await stopped;\n  // The exit cleanup has ended the dispatch, and a process kept running past its ending records\n  // nothing more of it.\n  if (ended) {\n    if (failure !== undefined) throw failure;\n    return result;\n  }\n  ended = true;\n  // Whole containment keeps only the dispatch's remaining signs. A failure before containment\n  // settles keeps the running entry for the next start. A refused rewrite accompanies the\n  // original event refusal, or carries the result where the command ran.\n  if (recorded !== undefined && (failure === undefined || failure.code === EVENT_REFUSED)) {\n    try {\n      settleGroup(directory, recorded, joinedSigns(containmentSigns, stopEnding.kept));\n    } catch (recordFailure) {\n      const kept = keptEntry(directory, recorded, recordFailure);\n      if (failure === undefined) {\n        failure = Object.assign(new Error(`${named(id, card)} ran ${command}, which exited ${result.exit}, and ${kept}`), { code: RECORD_REFUSED, result, recordFailure });\n      } else {\n        failure.message += `\\nand ${kept}`;\n        failure.recordFailure = recordFailure;\n      }\n    }\n  }\n  // Every append is tried whatever became of those before it, so a refused timeout event still\n  // leaves the dispatch its end.\n  const unrecorded = [];\n  const record = (event, fields) => {\n    try {\n      events.emit(event, fields);\n    } catch (cause) {\n      unrecorded.push({ event, ...fields, cause });\n    }\n  };\n  if (result?.timedOut) record('dispatch.timeout', { timeout });\n  // One end for every start L1 recorded, carrying the exit code where the command ran, or why it\n  // did not start (the architect's ruling 2, §4, on #332).\n  const ms = Math.round(clock() - began);\n  const folderLeft = folder === undefined ? [] : folderListing === undefined\n    ? [unsweptFolder(folder, folderListing, `L1 did not list or sweep its CLI folder: ${failure.message}`)]\n    : result === undefined\n    ? [unsweptFolder(folder, folderListing, `the command did not start or settle, so its CLI folder was not swept: ${failure.message}`)]\n    : sweepCliFolder(folderListing);\n  const folderFields = folderLeft.length === 0 ? {} : { folderLeft };\n  const ending = result === undefined ? { reason: failure.message, ms, ...folderFields } : { exit: result.exit, ms, ...folderFields };\n  // A judge's leftovers go once the dispatch has settled, with a result or without one, since L0\n  // contains a group it started before it rejects, and the end names what stays (`R-WORK-67`).\n  // Should Rigger exit while git is asked, its exit records the end, keeping the directory.\n  const exiting = () => {\n    record('dispatch.end', { ...ending, judgeLeft: keptOnExit(workspace, card, judge, judgeListing, 'Rigger exited while L1 asked git about its leftovers') });\n  };\n  if (judgeListing !== undefined) sorting.add(exiting);\n  const judgeLeft = judgeListing === undefined ? [] : await judgeSwept(judgeListing, { card, role: judge }, cwd, sink.emitter({ layer: 'L0', card, dispatch: id }));\n  sorting.delete(exiting);\n  const judgeFields = judgeLeft.length === 0 ? {} : { judgeLeft };\n  record('dispatch.end', { ...ending, ...judgeFields });\n  if (unrecorded.length > 0) failure = alongside(failure, refused(id, card, unrecorded, result));\n  if (stopEnding.unrecorded.length > 0) failure = alongside(failure, Object.assign(new Error(`the sink refused ${stopEnding.unrecorded.length} kill(s) of ${named(id, card)}'s group as its stop ended it, so they went unrecorded:\\n${stopEnding.unrecorded.join('\\n')}`), { code: EVENT_REFUSED, unrecorded: [], result }));\n  if (judgeLeft.length > 0) {\n    if (failure !== undefined) failure.judgeLeft = judgeLeft;\n    else result = { ...result, judgeLeft };\n  }\n  const signs = failure?.signs ?? signsStanding(directory, { host, readTimeout });\n  if (signs.length > 0) {\n    if (failure !== undefined) failure.signs = signs;\n    else result = { ...result, signs };\n  }\n  if (failure !== undefined) throw failure;\n  return result;\n}","start":9818,"ordinal":12,"line":126,"reason":"Preserve both reviewed builders through the L1 forwarding call to runCommand."},
  { file: 'src/substrate/process-table.sh', name: 'process-table.sh', kind: 'file', text: '#!/bin/bash\n# ABOUTME: Reads Linux process groups, raw command names and zombie wait statuses for L0.\n\n# proc_pid_comm(5) exposes the kernel name without ps replacing control bytes.\nif [[ $# == 4 && $1 == -p && $2 =~ ^[1-9][0-9]*$ && $3 == -o && $4 == ucomm= ]]; then\n  # Whether the process has gone is asked after the read, since it can go as its name is read.\n  /bin/cat /proc/"$2"/comm 2>/dev/null && exit 0\n  [[ -e /proc/$2 ]] || exit 1\n  echo "the name of process $2 could not be read" >&2\n  exit 2\nfi\n\nargs=("$@")\nwait_status=0\nfor argument in "$@"; do\n  if [[ $argument == pid=,stat=,xstat= ]]; then wait_status=1; fi\ndone\nfor ((index=0; index<${#args[@]}; index++)); do\n  if [[ ${args[index]} == -g && index+1 -lt ${#args[@]} ]]; then\n    group=${args[index+1]}\n    unset \'args[index]\' \'args[index+1]\'\n    /bin/ps -A -o pgid= "${args[@]}" |\n      /usr/bin/awk -v group="$group" -v wait_status="$wait_status" \'\n        $1 == group {\n          sub(/^[[:space:]]*[0-9]+[[:space:]]+/, "")\n          if (wait_status) {\n            status = 0\n            if ($2 ~ /^Z/) {\n              path = "/proc/" $1 "/stat"\n              read = (getline record < path)\n              close(path)\n              # proc_pid_stat(5): field 52 is the decimal POSIX wait status.\n              # The comm field may contain spaces and closing parentheses.\n              sub(/^.*\\) /, "", record)\n              count = split(record, fields, " ")\n              if (read != 1 || count < 50 || fields[1] != "Z") next\n              status = fields[50]\n            }\n            sub(/[^[:space:]]+[[:space:]]*$/, sprintf("%x", status))\n          }\n          print\n          found=1\n        }\n        END { exit !found }\n      \'\n    status=("${PIPESTATUS[@]}")\n    if [[ ${status[0]} != 0 ]]; then exit "${status[0]}"; fi\n    exit "${status[1]}"\n  fi\ndone\nexec /bin/ps "$@"\n', line: 1, reason: 'Preserve every byte of the packaged local Linux process census program.' },
];

/** L0's Temporal adapter, the one module that reaches the Temporal Service (`ARCHITECTURE.md`, boundary rule 2). */
const { adapter: TEMPORAL_ADAPTER } = TEMPORAL_SDK;

/** The Temporal SDK packages a module may name only as the adapter's reviewed imports name them. */
const TEMPORAL_PACKAGES = new Set([...TEMPORAL_SDK.packages, ...TEMPORAL_L3.map(({ specifier }) => specifier)]);

/** The adapter's reviewed import declarations, each admitted by its exact source line. */
const TEMPORAL_IMPORTS = [
  { file: TEMPORAL_ADAPTER, text: "import { Client, Connection } from '@temporalio/client';", reason: 'The client connection to the configured Temporal Service, and the client over it.' },
  { file: TEMPORAL_ADAPTER, text: "import { NativeConnection } from '@temporalio/worker';", reason: 'The worker connection to the configured Temporal Service.' },
  { file: TEMPORAL_ADAPTER, text: "import { bundleWorkflowCode, DefaultLogger, Runtime, Worker } from '@temporalio/worker';", reason: 'The worker on that connection, the runtime both run under, the bundle of workflow code it loads, and the logger that keeps the SDK\'s log to errors.' },
  { file: TEMPORAL_ACTIVITIES.file, text: TEMPORAL_ACTIVITIES.text, reason: 'What an activity reads of its own run and leaves it with; it reaches no Service.' },
  { file: TEMPORAL_WORKFLOW.file, text: TEMPORAL_WORKFLOW.text, reason: 'What workflow code schedules and reads of its own run, inside the worker\'s sandbox; it reaches no Service.' },
  { file: TEMPORAL_FAILURES.file, text: TEMPORAL_FAILURES.text, reason: 'The failure types and default converter the failure converter builds on; it reaches no Service.' },
  { file: TEMPORAL_CARD_STEPS.file, text: TEMPORAL_CARD_STEPS.text, reason: 'The failure types the card workflow\'s choices read and make; it reaches no Service.' },
];

/**
 * Whether a module specifier is a Temporal SDK import the adapter's review admits: a static import
 * declaration in the adapter whose line is one `TEMPORAL_IMPORTS` holds. Any other naming of those
 * packages falls through to N1, which refuses it at its module and line.
 */
function temporalImport(file, node, specifier, source) {
  if (!TEMPORAL_PACKAGES.has(specifier) || node.type !== 'ImportDeclaration') return false;
  const line = source.split('\n')[node.loc.start.line - 1];
  return TEMPORAL_IMPORTS.some((entry) => entry.file === file && entry.text === line);
}

/**
 * Every packaged production module under `root`, repository-relative: each source file under
 * src/, reached from an entry point or not, and each script the manifest ships.
 */
function packagedModules(root = PACKAGE_ROOT) {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const sources = productionFiles(root).map((path) => relative(root, path).split(sep).join('/'));
  const scripts = manifest.files.filter((entry) => /\.(?:m|c)?js$/.test(entry));
  return [...new Set([...sources, ...scripts])].sort();
}

/** A module specifier fixed in the source: a string, or a template with no substitution, by its cooked value. */
const fixedSpecifier = (node) => (node?.type === 'Literal' && typeof node.value === 'string' ? node.value
  : node?.type === 'TemplateLiteral' && node.expressions.length === 0 ? node.quasis[0].value.cooked : undefined);

/**
 * Each naming of a Temporal SDK package in `files` that the adapter's review does not admit, as
 * `file:line N1 refuses specifier`, and each dynamic import whose specifier the source does not fix
 * and N3's review does not admit, as N3 refuses it. Unlike the entry-point closure, it reads every
 * file it is handed, so a packaged module no entry point reaches is read too.
 */
function temporalReport(read, files) {
  const violations = [];
  for (const file of files) {
    const source = read(file);
    for (const { node, owner } of nodes(parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }))) {
      if (!['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type)) continue;
      const specifier = fixedSpecifier(node.source);
      // A dynamic import whose specifier the source does not fix could name the SDK at run time, so
      // it is refused as N3 refuses it in the closure, unless N3's review admits it.
      if (specifier === undefined && node.type === 'ImportExpression') {
        const admitted = DYNAMIC_IMPORTS.some((entry) => entry.file === file && entry.owner === owner && expressionShape(entry.argument) === syntaxShape(node.source));
        if (!admitted) violations.push(`${file}:${node.loc.start.line} N3 refuses import(${source.slice(node.source.start, node.source.end)}) in ${owner}`);
        continue;
      }
      // The runtime's certificate authorities are read by the Temporal adapter alone, as N1 admits them in the closure.
      if (typeof specifier === 'string' && specifier.replace(/^node:/, '') === 'tls') {
        if (file !== TEMPORAL_SDK.adapter) violations.push(`${file}:${node.loc.start.line} N1 refuses ${specifier}`);
        continue;
      }
      if (typeof specifier !== 'string' || !specifier.startsWith('@temporalio/')) continue;
      if (!temporalImport(file, node, specifier, source)) violations.push(`${file}:${node.loc.start.line} N1 refuses ${specifier}`);
    }
  }
  return violations;
}

// proves R-SAFE-11
test('the Temporal SDK\'s client and NativeConnection are refused in any production module but the Temporal adapter, naming the module', () => {
  const adapter = TEMPORAL_IMPORTS.filter(({ file }) => file === TEMPORAL_ADAPTER).map(({ text }) => text).join('\n');
  assert.deepEqual(networkReport(() => adapter, [TEMPORAL_ADAPTER]).violations, [], 'the adapter\'s reviewed imports are admitted');
  for (const file of ['src/cli/once.mjs', 'src/scheduling/workers.mjs', 'src/substrate/forge/read.mjs', 'src/substrate/temporal-other.mjs']) {
    for (const text of [
      "import { Connection } from '@temporalio/client';",
      "import { Client } from '@temporalio/client';",
      "import * as client from '@temporalio/client';",
      "import { NativeConnection } from '@temporalio/worker';",
      "import { NativeConnection as Native } from '@temporalio/worker';",
    ]) {
      const report = networkReport(() => text, [file]);
      assert.ok(report.violations.some((line) => line.startsWith(`${file}:1 `) && line.includes('@temporalio/')), `${text} in ${file} is refused, naming ${file}: ${report.violations.join('\n')}`);
    }
  }
  for (const text of [
    "export * from '@temporalio/client';",
    "export { Connection } from '@temporalio/client';",
    "import('@temporalio/client');",
    "import { Connection, Client } from '@temporalio/client';",
    "import { NativeConnection, Worker } from '@temporalio/worker';",
  ]) {
    const report = networkReport(() => text, [TEMPORAL_ADAPTER]);
    assert.ok(report.violations.some((line) => line.startsWith(`${TEMPORAL_ADAPTER}:1 `) && line.includes('@temporalio/')), `an unreviewed ${text} in the adapter itself is refused: ${report.violations.join('\n')}`);
  }
  assert.deepEqual(temporalReport(() => TEMPORAL_ACTIVITIES.text, [TEMPORAL_ACTIVITIES.file]), [], 'the activity boundary\'s reviewed import is admitted');
  for (const text of UNREVIEWED_ACTIVITY) assert.equal(temporalReport(() => text, [TEMPORAL_ACTIVITIES.file]).length, 1, `an unreviewed ${text} in the activity boundary is refused`);
  const tree = new Map([['entry.mjs', "import './src/substrate/temporal.mjs';\nimport './elsewhere.mjs';"], [TEMPORAL_ADAPTER, adapter], ['elsewhere.mjs', "import { NativeConnection } from '@temporalio/worker';"]]);
  const reached = networkReport((file) => tree.get(file), ['entry.mjs']);
  assert.deepEqual(reached.violations.filter((line) => line.includes('@temporalio/')).map((line) => line.split(' ')[0]), ['elsewhere.mjs:1'], 'through the closure, only the module beside the adapter is refused');
  // The real inventory: every packaged production module, whether an entry point reaches it or not.
  const inventory = packagedModules();
  for (const file of [TEMPORAL_ADAPTER, ...ENTRY_POINTS]) assert.ok(inventory.includes(file), `the package inventory holds ${file}`);
  assert.deepEqual(temporalReport((file) => readFileSync(join(PACKAGE_ROOT, file), 'utf8'), inventory), [], 'no packaged module but the adapter names the Temporal SDK or the runtime\'s certificate authorities');
  // A packaged module nothing imports is in the inventory, and refused there, naming it.
  const copy = temporaryDirectory('rigger-temporal-inventory-');
  for (const file of ['package.json', TEMPORAL_ADAPTER, 'src/cli/rigger.mjs']) {
    mkdirSync(join(copy, dirname(file)), { recursive: true });
    writeFileSync(join(copy, file), readFileSync(join(PACKAGE_ROOT, file)));
  }
  const unreached = 'src/substrate/unreached.mjs';
  // A fixed specifier is refused in either spelling, a string or a template with no substitution.
  // A dynamic import whose specifier is not fixed in the source is refused too, since it could name the SDK at run time.
  // The runtime's certificate authorities are the adapter's alone, in either spelling of the builtin.
  for (const text of ["import { Connection } from '@temporalio/client';", "import { NativeConnection } from '@temporalio/worker';", "import('@temporalio/client');", 'import(`@temporalio/client`);', "const sdk = ['@temporalio', 'client'].join('/'); import(sdk);", "export { rootCertificates } from 'node:tls';", "import { rootCertificates } from 'tls';", "import('node:tls');"]) {
    writeFileSync(join(copy, unreached), `${text}\n`);
    const files = packagedModules(copy);
    assert.ok(files.includes(unreached), `the inventory misses ${unreached}: ${files.join(', ')}`);
    const report = temporalReport((file) => (existsSync(join(copy, file)) ? readFileSync(join(copy, file), 'utf8') : ''), files);
    assert.deepEqual(report.map((line) => line.split(' ')[0]), [`${unreached}:1`], `${text} in a module no entry point reaches is refused, naming it: ${report.join('\n')}`);
  }
  for (const { file, text, reason } of TEMPORAL_IMPORTS) {
    assert.ok(file === TEMPORAL_ADAPTER || TEMPORAL_L3.some((reviewed) => file === reviewed.file && text === reviewed.text), 'every reviewed Temporal import is the adapter\'s, but an L3 module\'s one reviewed import');
    assert.ok(reason.trim() && !reason.includes('\n'), `${text} has a one-line reason`);
  }
});
