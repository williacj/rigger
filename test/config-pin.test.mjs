// ABOUTME: Tests the config pin (`D38`) in process, over real git repositories: the pin parser, which
// config `consumerConfig`, `rigger doctor`'s config check and the gate script's `defaultConfig` act on,
// and what each refuses.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, symlinkSync, writeFileSync } from 'node:fs';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'acorn';

import { PIN, parsePin } from '../src/config/pin.mjs';
import { CONFIG, plan as initPlan } from '../src/cli/init.mjs';
import { configValidity, consumerConfig } from '../src/cli/doctor.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { validate } from '../src/config/validate.mjs';
import { defaultConfig } from '../scripts/gate-check.mjs';
import { createFakeRepository } from './fake-repository.mjs';
import { gitIn, partialCloneInto, repositoryIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { CONSUMER } from './in-process-entry.mjs';

/** The repository the fixture config `CONSUMER` names. */
const REPO_OF_CONSUMER = CONSUMER.repo;
import { ABSENT, REFUSED_ROWS, ask, headOf, importing, namedObjects, outsideImports, pinning, stored, writing } from './config-pin-rows.mjs';

/** A recorder standing in for the L0 emitter a verb hands on; no kill reaches it here. */
const emitter = { emit() {} };

/** The text of a config the validator admits, naming `marker` as its repository's name and its topic rule's prefix. */
const configNamed = (marker) => `export default ${JSON.stringify({ ...CONSUMER, repo: `owner/${marker}`, worktrees: { ...CONSUMER.worktrees, topic: `${marker}-{number}` } })};\n`;

/** A config the validator refuses, as plain data, and the reasons it gives, which a refusing line must carry. */
const REFUSED_CONFIG = { ...CONSUMER, roles: undefined };
const REFUSED_REASONS = validate(JSON.parse(JSON.stringify(REFUSED_CONFIG)));

/**
 * A repository whose one commit C holds the config naming `pinned`, and whose working copy holds the
 * config naming `live` and, where `pin` is given, the pin text `pin(C)`.
 */
function pinnedCheckout({ pinned = 'pinned', live = 'live', pin } = {}) {
  const dir = repositoryIn('rigger-pin-', { [CONFIG]: configNamed(pinned) });
  const commit = headOf(dir);
  writeFileSync(join(dir, CONFIG), configNamed(live));
  if (pin !== undefined) writeFileSync(join(dir, PIN), pin(commit));
  return { dir, commit };
}

// proves R-CONFIG-1, R-CONFIG-6
test('parsePin names the commit a well-formed pin holds, and the form or value it refuses otherwise', () => {
  const sha = '0123456789abcdef0123456789abcdef01234567';
  const form = /^`rigger\.pin\.json` is not one JSON object whose only key is `config`$/;

  assert.equal(PIN, 'rigger.pin.json');
  assert.deepEqual(parsePin(`{ "config": "${sha}" }\n`), { commit: sha });
  for (const text of ['', 'config: x', 'null', '7', '"x"', `["${sha}"]`, '{}', `{"config":"${sha}","other":1}`, `{"other":"${sha}"}`]) {
    assert.match(parsePin(text).problem, form, text);
    assert.equal(parsePin(text).commit, undefined, text);
  }
  for (const [value, shown] of [[sha.slice(1), `"${sha.slice(1)}"`], [sha.toUpperCase(), `"${sha.toUpperCase()}"`], [`${sha.slice(1)}g`, `"${sha.slice(1)}g"`], [7, '7']]) {
    const { problem, commit } = parsePin(JSON.stringify({ config: value }));
    assert.equal(problem, `\`rigger.pin.json\`'s \`config\` is ${shown}, not 40 lowercase hexadecimal digits`, String(value));
    assert.equal(commit, undefined);
  }
});

// proves R-CONFIG-1, R-CONFIG-3, R-CONFIG-5
test('consumerConfig acts on the config at the commit the checkout\'s pin names, whatever the working copy holds or a replacement ref puts in that commit\'s place', async () => {
  const { dir, commit } = pinnedCheckout({ pin: pinning });
  gitIn(dir, 'add', CONFIG);
  gitIn(dir, 'commit', '-qm', 'the live config');
  gitIn(dir, 'replace', commit, headOf(dir));
  assert.match(gitIn(dir, 'show', `${commit}:${CONFIG}`), /owner\/live/, 'git reads the replacement in the pinned commit\'s place');

  const read = await consumerConfig(dir, { ask, emitter });

  assert.equal(read.problem, undefined);
  assert.equal(read.config.repo, 'owner/pinned');
  assert.equal(read.config.worktrees.topic, 'pinned-{number}');
  assert.equal(read.commit, commit);
});

// proves R-CONFIG-2
test('consumerConfig acts on the checkout\'s own config where it holds no pin', async () => {
  const { dir } = pinnedCheckout();

  const read = await consumerConfig(dir, { ask, emitter });

  assert.equal(read.problem, undefined);
  assert.equal(read.config.repo, 'owner/live');
  assert.equal(read.commit, undefined);
});

// proves R-CONFIG-3
test('consumerConfig reads the pin in the checkout, not the one the default branch holds, and the commit it names, not a replacement', async () => {
  const { dir, commit: first } = pinnedCheckout({ live: 'second' });
  gitIn(dir, 'commit', '-qam', 'the second config');
  const second = headOf(dir);
  writeFileSync(join(dir, PIN), pinning(second));
  gitIn(dir, 'add', PIN);
  gitIn(dir, 'commit', '-qm', 'the default branch pins the second');
  gitIn(dir, 'switch', '--quiet', '-c', 'work');
  writeFileSync(join(dir, PIN), pinning(first));
  gitIn(dir, 'commit', '-qam', 'the checkout pins the first');
  gitIn(dir, 'replace', first, second);

  const read = await consumerConfig(dir, { ask, emitter });

  assert.equal(read.config.repo, 'owner/pinned');
  assert.equal(read.commit, first);
});

// proves R-CONFIG-6, R-CONFIG-7
test('consumerConfig refuses each pin a row of the table refuses, naming its reason, and returns no config', async () => {
  for (const { row, pin, reason } of REFUSED_ROWS) {
    const { dir, commit } = pinnedCheckout();
    const objects = namedObjects(dir, commit);
    writeFileSync(join(dir, PIN), pin(objects));

    const read = await consumerConfig(dir, { ask, emitter });

    assert.equal(read.config, undefined, row);
    assert.equal(read.commit, undefined, row);
    assert.match(read.problem, reason(objects), row);
  }
});

// proves R-CONFIG-6, R-CONFIG-8
test('consumerConfig refuses a pin naming a commit absent from the checkout, and leaves its refs and objects as they were', async () => {
  const { dir } = pinnedCheckout();
  writeFileSync(join(dir, PIN), pinning(ABSENT));
  const before = stored(dir);

  const read = await consumerConfig(dir, { ask, emitter });

  assert.match(read.problem, new RegExp(`names the commit ${ABSENT}, which cannot be read`));
  assert.deepEqual(stored(dir), before);
});

// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test('consumerConfig refuses a pin naming a commit absent from the checkout, though an object store the inherited environment names holds it', async () => {
  const { dir } = pinnedCheckout();
  const other = repositoryIn('rigger-pin-other-', { [CONFIG]: configNamed('other') });
  const commit = headOf(other);
  assert.notEqual(spawnSync('git', ['-C', dir, 'cat-file', '-e', commit], { env: gitEnvironment() }).status, 0, 'the checkout already holds the commit');
  writeFileSync(join(dir, PIN), pinning(commit));
  const before = stored(dir);
  // `asked` in `src/cli/doctor.mjs` hands git `gitEnvironment()` of what it inherited; this hands it
  // the same of an inheritance naming the other repository's object store.
  const inherited = { ...process.env, GIT_ALTERNATE_OBJECT_DIRECTORIES: join(other, '.git', 'objects') };
  const askInheriting = async (command, args) => {
    const ran = spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment(inherited) });
    return { status: ran.status, timedOut: false, stdout: ran.stdout, stderr: ran.stderr };
  };

  const read = await consumerConfig(dir, { ask: askInheriting, emitter });

  assert.equal(read.config, undefined);
  assert.match(read.problem, new RegExp(`names the commit ${commit}, which cannot be read`));
  assert.deepEqual(stored(dir), before);
});

// proves R-CONFIG-6, R-CONFIG-7, R-CONFIG-8
test('consumerConfig refuses a pin naming a commit of a partial clone whose config it does not hold, and fetches nothing', async () => {
  const origin = repositoryIn('rigger-pin-origin-', { [CONFIG]: configNamed('pinned') });
  const commit = headOf(origin);
  writeFileSync(join(origin, CONFIG), configNamed('live'));
  gitIn(origin, 'commit', '-qam', 'the live config');
  const dir = partialCloneInto(origin, join(temporaryDirectory('rigger-pin-partial-'), 'clone'));
  const missing = gitIn(origin, 'rev-parse', `${commit}:${CONFIG}`).trim();
  assert.match(gitIn(dir, 'rev-list', '--objects', '--missing=print', '--all'), new RegExp(`^\\?${missing}$`, 'm'), 'the clone lacks the pinned config\'s blob');
  writeFileSync(join(dir, PIN), pinning(commit));
  const before = stored(dir);

  const read = await consumerConfig(dir, { ask, emitter });

  assert.equal(read.config, undefined);
  assert.match(read.problem, new RegExp(`names the commit ${commit}, whose \`rigger\\.config\\.mjs\` cannot be read`));
  assert.deepEqual(stored(dir), before);
});

// proves R-CONFIG-1, R-CONFIG-7
test('consumerConfig refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config\'s own code runs, loads no file of the working tree, and admits its imports of built-ins', async () => {
  // Node names a module by its real path, so the reader's temporary directory is reached through a
  // symbolic link, as macOS's is.
  const temporary = join(temporaryDirectory('rigger-pin-import-temporary-'), 'link');
  symlinkSync(temporaryDirectory('rigger-pin-import-real-'), temporary);
  const was = process.env.TMPDIR;
  process.env.TMPDIR = temporary;
  try {
    await refusesEveryShape(temporary);
  } finally {
    if (was === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = was;
  }
});

/** Asserts consumerConfig refuses each outside import a pinned config makes, its readers' temporary directory being `temporary`, and reads one importing built-ins alone. */
async function refusesEveryShape(temporary) {
  const dir = repositoryIn('rigger-pin-import-', { [CONFIG]: `export default ${JSON.stringify(CONSUMER)};\n` });
  const loaded = join(dir, 'sibling-loaded');
  const ran = join(dir, 'config-ran');
  writeFileSync(join(dir, 'sibling.mjs'), writing(loaded, CONSUMER));
  for (const { shape, specifier } of outsideImports(join(dir, 'sibling.mjs'), temporary)) {
    writeFileSync(join(dir, CONFIG), importing(specifier, ran));
    gitIn(dir, 'commit', '-qam', `a config importing its sibling, ${shape}`);
    const commit = headOf(dir);
    writeFileSync(join(dir, PIN), pinning(commit));

    const read = await consumerConfig(dir, { ask, emitter });

    assert.equal(read.config, undefined, shape);
    assert.ok(read.problem.startsWith(`\`rigger.config.mjs\` at ${commit}, which \`rigger.pin.json\` names: \`rigger.config.mjs\` could not be read: `), `${shape}: ${read.problem}`);
    assert.ok(read.problem.includes(`imports ${JSON.stringify(specifier)}`), `${shape}: ${read.problem}`);
    assert.equal(existsSync(ran), false, `${shape}: the pinned config's own code ran`);
    assert.equal(existsSync(loaded), false, `${shape}: the working tree's sibling.mjs was loaded`);
  }
  writeFileSync(join(dir, CONFIG), `import { join } from 'node:path';\nimport { sep } from 'path';\nexport default { ...${JSON.stringify(CONSUMER)}, repo: join('acme', 'widgets').split(sep).join('/') };\n`);
  gitIn(dir, 'commit', '-qam', 'a config importing built-ins alone');
  writeFileSync(join(dir, PIN), pinning(headOf(dir)));

  const read = await consumerConfig(dir, { ask, emitter });

  assert.equal(read.problem, undefined, read.problem);
  assert.equal(read.config.repo, 'acme/widgets', 'a pinned config importing built-ins alone is read');
}

// proves R-CONFIG-5
test('consumerConfig refuses a pinned config the validator refuses, with the validator\'s reason', async () => {
  const dir = repositoryIn('rigger-pin-invalid-', { [CONFIG]: `export default ${JSON.stringify({ ...CONSUMER, roles: undefined })};\n` });
  const commit = headOf(dir);
  writeFileSync(join(dir, CONFIG), configNamed('live'));
  writeFileSync(join(dir, PIN), pinning(commit));

  const read = await consumerConfig(dir, { ask, emitter });

  assert.equal(read.config, undefined);
  assert.equal(read.problem, `\`rigger.config.mjs\` at ${commit}, which \`rigger.pin.json\` names, is refused: \`roles\` is required, and the config does not name it`);
});

// proves R-CONFIG-2, R-CONFIG-9
test('doctor\'s config line says it validated the live config where the checkout holds no pin, whether the validator accepts that config or refuses it', async () => {
  const { dir } = pinnedCheckout();
  const { dir: refusing } = pinnedCheckout();
  writeFileSync(join(refusing, CONFIG), `export default ${JSON.stringify(REFUSED_CONFIG)};\n`);

  const accepted = await configValidity({ target: dir, ask, emitter });
  const refused = await configValidity({ target: refusing, ask, emitter });

  assert.equal(accepted.ok, true, accepted.detail);
  assert.equal(refused.ok, false, refused.detail);
  // The facts are that the live config was validated and no pin named it, and, where it is refused,
  // each of the validator's reasons; the words around them, their case and the punctuation are free.
  for (const { detail } of [accepted, refused]) {
    assert.match(detail, /\blive config\b/i, detail);
    assert.doesNotMatch(detail, /rigger\.pin\.json|\b[0-9a-f]{40}\b/i, detail);
  }
  for (const reason of REFUSED_REASONS) assert.ok(refused.detail.includes(reason), `${refused.detail} never says: ${reason}`);
});

// proves R-CONFIG-9
test('doctor\'s config line names the full SHA of the commit the checkout\'s pin names, whether the validator accepts that config or refuses it', async () => {
  const { dir, commit } = pinnedCheckout({ pin: pinning });
  const refusing = repositoryIn('rigger-pin-invalid-', { [CONFIG]: `export default ${JSON.stringify(REFUSED_CONFIG)};\n` });
  const refusedAt = headOf(refusing);
  writeFileSync(join(refusing, CONFIG), configNamed('live'));
  writeFileSync(join(refusing, PIN), pinning(refusedAt));

  const accepted = await configValidity({ target: dir, ask, emitter });
  const refused = await configValidity({ target: refusing, ask, emitter });

  assert.equal(accepted.ok, true, accepted.detail);
  assert.equal(refused.ok, false, refused.detail);
  // The facts are the commit's full SHA and that the pin named it, not the live config, and, where
  // it is refused, each of the validator's reasons; the words around them, their case and the
  // punctuation are free.
  for (const [{ detail }, sha] of [[accepted, commit], [refused, refusedAt]]) {
    assert.match(detail, new RegExp(`\\b${sha}\\b`, 'i'), detail);
    assert.match(detail, /rigger\.pin\.json/i, detail);
    assert.doesNotMatch(detail, /\blive config\b/i, detail);
  }
  for (const reason of REFUSED_REASONS) assert.ok(refused.detail.includes(reason), `${refused.detail} never says: ${reason}`);
});

/**
 * L0's read side over the repository `origin`, as the suite's one fake repository answers it
 * (`test/fake-repository.mjs`): its default branch is the branch `origin`'s `HEAD` names.
 */
const readsOver = (origin) => createFakeRepository({ origin, repo: 'owner/live' }).operations;

/**
 * A default branch whose first commit holds the config naming `pinned` and whose head holds the one
 * naming `live` and, where `pin` is given, the pin text `pin(objects)`; with the objects a pin can
 * name, and the reads over it.
 */
function defaultBranch({ pin } = {}) {
  const { dir: origin, commit } = pinnedCheckout();
  const objects = namedObjects(origin, commit);
  if (pin !== undefined) writeFileSync(join(origin, PIN), pin(objects));
  gitIn(origin, 'add', '-A');
  gitIn(origin, 'commit', '-qm', 'the default branch');
  const head = headOf(origin);
  return { origin, objects, commit, head, reads: readsOver(origin) };
}

// proves R-CONFIG-2
test('the gate script reads the config at the default branch\'s head where that commit holds no pin', async () => {
  const { reads, head } = defaultBranch();

  const read = await defaultConfig(reads, 'owner/live');

  assert.equal(read.problem, undefined);
  assert.equal(read.config.worktrees.topic, 'live-{number}');
  assert.equal(read.commit, head);
});

// proves R-CONFIG-1, R-CONFIG-4, R-CONFIG-5
test('the gate script reads the config at the commit the default branch\'s pin names, whatever a pull request\'s head pins, and keeps the default branch\'s commit for the lists', async () => {
  const { origin, reads, commit, head } = defaultBranch({ pin: ({ commit: pinned }) => pinning(pinned) });
  const main = gitIn(origin, 'branch', '--show-current').trim();
  gitIn(origin, 'switch', '--quiet', '-c', 'pull-request');
  writeFileSync(join(origin, CONFIG), configNamed('other'));
  writeFileSync(join(origin, PIN), pinning(head));
  gitIn(origin, 'commit', '-qam', 'the pull request pins another commit');
  gitIn(origin, 'switch', '--quiet', main);

  const read = await defaultConfig(reads, 'owner/pinned');

  assert.equal(read.problem, undefined);
  assert.equal(read.config.worktrees.topic, 'pinned-{number}');
  assert.equal(read.at, `${main} at ${head}, pinned to ${commit}`);
  assert.equal(read.commit, head, 'the self-hosting check\'s lists are read at the default branch\'s commit, not the pinned one');
});

// proves R-CONFIG-6, R-CONFIG-7
test('the gate script refuses each pin a row of the table refuses, naming its reason, and answers no config', async () => {
  for (const { row, pin, reason } of REFUSED_ROWS) {
    const { reads, objects } = defaultBranch({ pin });

    const read = await defaultConfig(reads, 'owner/pinned');

    assert.equal(read.config, undefined, row);
    assert.match(read.problem, reason(objects), row);
  }
});

// proves R-CONFIG-1, R-CONFIG-7
test('the gate script refuses a pinned config importing a module that is not built in, beside it, parent-relative, absolute or by file: URL, naming the import before the config\'s own code runs', async () => {
  const origin = repositoryIn('rigger-pin-gate-import-', { [CONFIG]: `export default ${JSON.stringify(CONSUMER)};\n` });
  const loaded = join(origin, 'sibling-loaded');
  const ran = join(origin, 'config-ran');
  writeFileSync(join(origin, 'sibling.mjs'), writing(loaded, CONSUMER));
  gitIn(origin, 'add', 'sibling.mjs');
  gitIn(origin, 'commit', '-qm', 'a module the gate would admit as a config');
  for (const { shape, specifier } of outsideImports(join(origin, 'sibling.mjs'))) {
    writeFileSync(join(origin, CONFIG), importing(specifier, ran));
    gitIn(origin, 'commit', '-qam', `a config importing its sibling, ${shape}`);
    writeFileSync(join(origin, PIN), pinning(headOf(origin)));
    writeFileSync(join(origin, CONFIG), `export default ${JSON.stringify(CONSUMER)};\n`);
    gitIn(origin, 'add', '-A');
    gitIn(origin, 'commit', '-qm', `pin it, beside a live config the gate would admit, ${shape}`);

    const read = await defaultConfig(readsOver(origin), REPO_OF_CONSUMER);

    assert.equal(read.config, undefined, shape);
    assert.ok(read.problem.includes(`could not be read: `) && read.problem.includes(`imports ${JSON.stringify(specifier)}`), `${shape}: ${read.problem}`);
    assert.equal(existsSync(ran), false, `${shape}: the pinned config's own code ran`);
    assert.equal(existsSync(loaded), false, `${shape}: the working tree's sibling.mjs was loaded`);
  }
});

// proves R-INIT-16
test('init plans no config pin, whatever the values a run learns', () => {
  for (const values of [{}, { repo: 'acme/widgets' }, { repo: 'acme/widgets', project: 3 }, { repo: 'acme/widgets', project: 3, commit: 'a'.repeat(40) }]) {
    const paths = initPlan(values).map(({ path }) => path);

    assert.ok(paths.includes(CONFIG), JSON.stringify(values));
    assert.ok(!paths.includes(PIN), JSON.stringify(values));
  }
});

/**
 * The three calls written `consumerConfig(…)` that need no emitter, each by its module, the function
 * declaration holding it and its own text, as card #1928's table "A later caller" allows them: two
 * read a directory Rigger made to hold one config and no pin, and the third's parent thread runs Git
 * through L0 with the emitter.
 */
const ALLOWED = [
  { file: 'src/cli/doctor.mjs', within: 'pinnedConfig', text: 'consumerConfig(directory)' },
  { file: 'scripts/gate-check.mjs', within: 'defaultConfig', text: 'consumerConfig(directory)' },
  { file: 'src/config/live.mjs', within: 'judged', text: 'consumerConfig(target, { ask: askParent, judge: false })' },
];

/**
 * Each call written `consumerConfig(…)` in `source`, a module's text: its own `text`, the function
 * declaration nearest around it as `within`, and `forgets`, whether it passes no second argument or
 * an object literal that does not itself name `emitter`. What a variable holds is not followed.
 */
function configReads(source) {
  const reads = [];
  const walk = (node, within) => {
    if (node === null || typeof node !== 'object') return;
    const inside = node.type === 'FunctionDeclaration' ? node.id?.name : within;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'consumerConfig') {
      const handed = node.arguments[1];
      const names = (property) => property.type === 'Property' && !property.computed && (property.key.name ?? property.key.value) === 'emitter';
      reads.push({ text: source.slice(node.start, node.end), within, forgets: handed === undefined || (handed.type === 'ObjectExpression' && !handed.properties.some(names)) });
    }
    for (const child of Object.values(node)) walk(child, inside);
  };
  walk(parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }));
  return reads;
}

/** `text` less its white space, so a call laid out over other lines is the same call. */
const unspaced = (text) => text.replace(/\s+/g, '');

/**
 * Each call in `modules`, pairs of a file and its source, that forgets the emitter and is none of the
 * three `ALLOWED`, as `file: call`. An allowance admits its own call, as written, once: any other call
 * in its function is refused, and so is the same call a second time.
 */
function refusedReads(modules) {
  const allowances = [...ALLOWED];
  return modules.flatMap(([file, source]) => configReads(source).filter(({ forgets }) => forgets).filter(({ text, within }) => {
    const at = allowances.findIndex((each) => each.file === file && each.within === within && unspaced(each.text) === unspaced(text));
    if (at >= 0) allowances.splice(at, 1);
    return at < 0;
  }).map(({ text }) => `${file}: ${text}`));
}

test('every call of consumerConfig under src/ and scripts/ passes an emitter or options it was handed, except the three that read no pin or ask through a parent that has one', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = ['src', 'scripts'].flatMap((top) => readdirSync(join(root, top), { recursive: true }).filter((name) => name.endsWith('.mjs')).map((name) => `${top}/${name}`));
  const modules = files.map((file) => [file, readFileSync(join(root, file), 'utf8')]);
  const found = modules.flatMap(([, source]) => configReads(source)).length;
  assert.ok(found > ALLOWED.length, `the check found ${found} calls, so it reads too few to rule on any`);

  assert.deepEqual(refusedReads(modules), []);
});

test('the check on calls of consumerConfig refuses one with no second argument or a literal not naming emitter, admits one naming it or passing a variable, and allows each of the three calls as written, once, and no other call in its place or beside it', () => {
  const FORBIDDEN = ['consumerConfig(a)', 'consumerConfig(a, {})', 'consumerConfig(a, { ask })'];
  const refused = (file, within, ...calls) => refusedReads([[file, `async function ${within}(a, target, directory, ask, askParent, emitter, options) {\n${calls.map((call) => `  await ${call};\n`).join('')}}\n`]]);

  for (const call of FORBIDDEN) assert.deepEqual(refused('src/cli/later.mjs', 'verb', call), [`src/cli/later.mjs: ${call}`], call);
  for (const call of ['consumerConfig(a, { emitter })', 'consumerConfig(a, { ask, emitter })', 'consumerConfig(a, options)']) assert.deepEqual(refused('src/cli/later.mjs', 'verb', call), [], call);

  for (const [file, within, read, handed] of [
    ['src/cli/doctor.mjs', 'pinnedConfig', 'consumerConfig(directory)', 'directory'],
    ['scripts/gate-check.mjs', 'defaultConfig', 'consumerConfig(directory)', 'directory'],
    ['src/config/live.mjs', 'judged', 'consumerConfig(target, { ask: askParent, judge: false })', 'target'],
  ]) {
    const at = (...calls) => calls.map((call) => `${file}: ${call}`);
    // Each forbidden form over an argument of its own, and over the one the allowed call reads.
    const forms = [...FORBIDDEN, ...FORBIDDEN.map((call) => call.replace('(a', `(${handed}`))];
    assert.deepEqual(refused(file, within, read), [], `${within}: as written`);
    for (const form of forms.filter((each) => each !== read)) {
      assert.deepEqual(refused(file, within, form), at(form), `${within}: ${form} in its place`);
      assert.deepEqual(refused(file, within, read, form), at(form), `${within}: ${form} after it`);
      assert.deepEqual(refused(file, within, form, read), at(form), `${within}: ${form} before it`);
      // Its options held by a variable, the allowed call needs no allowance, and leaves none to another.
      if (read.includes('{')) assert.deepEqual(refused(file, within, `consumerConfig(${handed}, options)`, form), at(form), `${within}: ${form} beside it, its options in a variable`);
    }
    assert.deepEqual(refused(file, within, read, read), at(read), `${within}: the same call twice`);
    assert.deepEqual(refused(file, 'later', read), at(read), `${within}: the same call in another function`);
    assert.deepEqual(refused('src/cli/later.mjs', within, read), [`src/cli/later.mjs: ${read}`], `${within}: the same call in another module`);
  }
});
