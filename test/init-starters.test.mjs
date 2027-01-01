// ABOUTME: Tests the starters `rigger init` writes: the core it writes with no starter named, what
// `--starter engineering` adds, the starter arguments it refuses, and a configuration already there.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ASSET_DESTINATIONS, CONFIG, TEMPLATES, init, plan } from '../src/cli/init.mjs';
import { validate } from '../src/config/validate.mjs';
import { REFUSED_ROWS, ask, headOf, namedObjects, pinning } from './config-pin-rows.mjs';
import { gitIn, repositoryIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** The commit a package root built by `packageAt` records. */
const COMMIT = '0123456789abcdef0123456789abcdef01234567';

/** A stand-in for the running package's root, recording the commit it was packed from unless told not to. */
const packageAt = (files = { 'src/package-commit.json': `${JSON.stringify({ commit: COMMIT })}\n` }) =>
  repositoryIn('rigger-package-root-', { 'package.json': '{}\n', ...files });

/** A consumer's repository holding `files`, with an `origin` naming acme/widgets. */
function consumer(files = {}) {
  const dir = repositoryIn('rigger-starters-', files);
  gitIn(dir, 'remote', 'add', 'origin', 'https://github.com/acme/widgets.git');
  return dir;
}

/** Every path under `dir`, git's own among them, with each file's bytes. */
const everything = (dir) => Object.fromEntries(readdirSync(dir, { recursive: true, withFileTypes: true })
  .map((entry) => join(entry.parentPath, entry.name))
  .map((path) => {
    try {
      return [path, readFileSync(path).toString('base64')];
    } catch (failure) {
      assert.equal(failure.code, 'EISDIR', path);
      return [path, 'a directory'];
    }
  }).sort());

/** `rigger init` given `args` in `target`, over the real git, from a package recording a commit. */
const initIn = (target, args = [], packageRoot = packageAt()) => init({ target, args, packageRoot, ask });

/** Each in-scope row of `R-INIT-17`'s table: the arguments, why it refuses, and what the output names. */
const REFUSED = [
  [['--starter'], 'a starter argument naming no starter', ['--starter']],
  [['--starter', '--help'], 'a starter argument naming no starter', ['--starter --help']],
  [['--starter='], 'a starter argument naming no starter', ['--starter=']],
  [['--starter', '--starter', 'engineering'], 'more than one starter argument', ['--starter --starter', '--starter engineering']],
  [['--starter', 'engineering', '--starter', 'engineering'], 'more than one starter argument', ['--starter engineering', '--starter engineering']],
  [['--starter', 'engineering', '--starter', 'marketing'], 'more than one starter argument', ['--starter engineering', '--starter marketing']],
  [['--starter', 'marketing'], 'a starter it does not offer', ['--starter marketing']],
  [['--starter=marketing'], 'a starter it does not offer', ['--starter=marketing']],
  // A name every object answers to is no more offered than another, and nor is an empty one.
  [['--starter', 'constructor'], 'a starter it does not offer', ['--starter constructor']],
  [['--starter', ''], 'a starter it does not offer', ['--starter ']],
];

// proves R-INIT-14, R-INIT-17, R-INIT-25
test('init refuses each starter argument that gives it no starter it offers, names why and each argument, and leaves every path as it was', async () => {
  // The defect this catches is a mistyped starter answered with the core, or with half a starter,
  // written into a repository its owner then has to clean.
  for (const [args, why, named] of REFUSED) {
    for (const files of [{}, { [CONFIG]: 'export default {};\n' }]) {
      const what = `${JSON.stringify(args)} over ${JSON.stringify(Object.keys(files))}`;
      const dir = consumer(files);
      const before = everything(dir);

      const ran = await initIn(dir, args);

      assert.notEqual(ran.code, 0, `${what}: ${ran.text}`);
      assert.ok(ran.text.includes(why), `${what}: ${ran.text}`);
      for (const each of named) {
        const times = named.filter((other) => other === each).length;
        assert.equal(ran.text.split(each).length - 1, times, `${what} names ${each} other than ${times} times: ${ran.text}`);
      }
      assert.deepEqual(everything(dir), before, what);
    }
  }
});

/** The files of `everything` that are the repository's own, sorted, as paths relative to it. */
const heldIn = (dir) => Object.entries(everything(dir))
  .filter(([, bytes]) => bytes !== 'a directory')
  .map(([path]) => relative(dir, path))
  .filter((path) => !path.startsWith('.git/')).sort();

/** The default export of the config `init` left in `dir`. */
const configIn = async (dir) => (await import(pathToFileURL(join(dir, CONFIG)))).default;

/** The gate's workflow, which `init` writes only where the package records its commit. */
const WORKFLOW = '.github/workflows/rigger-gate.yml';

/** What `R-INIT-27` names but for the agent files, written out by hand. */
const SHARED = [CONFIG, '.claude/settings.json', '.claude/hooks/refuse-reserved-git-commands.mjs', '.githooks/pre-push', '.codex/config.toml'];
const CORE = [...SHARED, '.claude/agents/maker.md', '.claude/agents/judge.md'].sort();

/** What `R-INIT-24` names: the core's files with the starter's own roles, and each skill Rigger ships. */
const ENGINEERING = [
  ...SHARED,
  ...['architect', 'engineer', 'pm', 'reviewer', 'spike-engineer'].map((name) => `.claude/agents/${name}.md`),
  ...['acceptance', 'agent-style', 'code-review', 'proposal', 'spec-style', 'tdd'].map((name) => `.claude/skills/${name}/SKILL.md`),
].sort();

/** What `init` is given for each set it writes, and the files that set holds. */
const SETS = [[[], CORE], [['--starter', 'engineering'], ENGINEERING], [['--starter=engineering'], ENGINEERING]];

// proves R-INIT-3, R-INIT-7, R-INIT-8, R-INIT-15, R-INIT-16, R-INIT-26, R-INIT-27
test('init with no starter leaves an empty repository holding the core and the gate workflow, and no other file', async () => {
  // The defect this catches is a newcomer given roles, skills or a host job they never asked for.
  const dir = consumer();

  const ran = await initIn(dir);

  assert.equal(ran.code, 0, ran.text);
  assert.deepEqual(heldIn(dir), [...CORE, WORKFLOW].sort());
});

// proves R-INIT-4, R-INIT-5, R-INIT-6
test('the config init writes with no starter declares one kind of work, its maker and its one judge, and no provisioning', async () => {
  // The defect this catches is a first card that fails at `npm ci` in a repository with no package.json.
  const dir = consumer();
  await initIn(dir);

  const { kinds, roles, provisioning } = await configIn(dir);

  assert.equal(Object.keys(kinds).length, 1);
  const [kind] = Object.values(kinds);
  assert.equal(kind.judges.length, 1);
  assert.notEqual(kind.maker, kind.judges[0]);
  assert.deepEqual(Object.keys(roles).sort(), [kind.maker, kind.judges[0]].sort());
  assert.deepEqual([kind.provisioning ?? [], Object.keys(provisioning ?? {})], [[], []]);
});

// proves R-INIT-10, R-INIT-15, R-INIT-16, R-INIT-24, R-INIT-25
test('init given the engineering starter, in either spelling, leaves an empty repository holding the engineering set and no other file', async () => {
  // The defect this catches is one spelling read as the other's refusal or as no starter, or the
  // core's example roles left beside the engineering ones.
  for (const args of [['--starter', 'engineering'], ['--starter=engineering']]) {
    const dir = consumer();

    const ran = await initIn(dir, args);

    assert.equal(ran.code, 0, ran.text);
    assert.deepEqual(heldIn(dir), [...ENGINEERING, WORKFLOW].sort(), args.join(' '));
    assert.deepEqual(Object.keys((await configIn(dir)).roles).sort(), ['architect', 'engineer', 'pm', 'reviewer', 'spikeEngineer']);
  }
});

// proves R-INIT-11
test('each role a written config declares has its agent file in the repository, with and without the starter', async () => {
  // The defect this catches is a role renamed in a starter config and not in the entry that forks its file.
  for (const [args] of SETS) {
    const dir = consumer();
    await initIn(dir, args);

    const agents = Object.values((await configIn(dir)).roles).map(({ agent }) => agent);

    assert.ok(agents.length > 0);
    assert.deepEqual(agents.filter((agent) => !existsSync(join(dir, agent))), [], args.join(' '));
  }
});

// proves R-INIT-12
test('init leaves each file already at a path it would write as it was, and names it, with and without the starter', async () => {
  // The defect this catches is a consumer's own prompt or settings replaced, or kept without a word.
  for (const [args, files] of SETS) {
    for (const held of [[...files, WORKFLOW], files.filter((path, at) => at % 2 === 0)]) {
      const own = (path) => (path === CONFIG ? 'export default { ours: true };\n' : `ours: ${path}\n`);
      const dir = consumer(Object.fromEntries(held.map((path) => [path, own(path)])));

      const ran = await initIn(dir, args);

      for (const path of held) {
        assert.equal(readFileSync(join(dir, path), 'utf8'), own(path), path);
        assert.ok(ran.text.includes(path), `${path} is not named: ${ran.text}`);
      }
      assert.deepEqual(heldIn(dir), [...files, WORKFLOW].sort());
    }
  }
});

// proves R-INIT-3
test('from a package recording no commit, init writes no gate workflow and says why, with and without the starter', async () => {
  // The defect this catches is a workflow pinned to nothing, or one left out in silence.
  for (const [args, files] of SETS) {
    const dir = consumer();

    const ran = await initIn(dir, args, packageAt({}));

    assert.equal(ran.code, 0, ran.text);
    assert.deepEqual(heldIn(dir), files);
    assert.ok(ran.text.split('\n').some((line) => line.includes(WORKFLOW) && line.includes('records no commit')), ran.text);
  }
});

// proves R-INIT-18
test('the config validator refuses each starter config for its placeholders and for nothing else', async () => {
  // The defect this catches is a first config refused for a fault its owner did not make, or one
  // accepted while it still names no board.
  for (const starter of [undefined, 'engineering']) {
    const where = temporaryDirectory('rigger-starter-config-');
    writeFileSync(join(where, CONFIG), plan({ starter }).find(({ path }) => path === CONFIG).content);
    const written = await configIn(where);

    const refusals = validate(written);

    assert.equal(refusals.length, 3, refusals.join('\n'));
    assert.match(refusals.join('\n'), /`repo` still holds `OWNER\/REPOSITORY`.*\n.*`board\.project` still holds `PROJECT_NUMBER`.*\n.*`temporal\.namespace` still holds `TEMPORAL_NAMESPACE`/);
    assert.ok(Object.hasOwn(written, 'temporal'), 'the starter config holds the `temporal` key');
    assert.deepEqual(validate({ ...written, repo: 'acme/widgets', board: { ...written.board, project: 12 }, temporal: { ...written.temporal, namespace: 'widgets' } }), []);
  }
});

test('the config each starter writes declares hand-work as its only hand label, and is accepted once its board number and Namespace are filled in', async () => {
  // The defect this catches is a new project given no label to hold back work no maker can do, or one
  // whose hand label makes Rigger refuse the config.
  for (const [args] of SETS) {
    const dir = consumer();
    await initIn(dir, args);

    const written = await configIn(dir);

    assert.deepEqual(written.handLabels, ['hand-work'], args.join(' '));
    assert.deepEqual(validate({ ...written, board: { ...written.board, project: 12 }, temporal: { ...written.temporal, namespace: 'widgets' } }), [], args.join(' '));
  }
});

/** Each file under a directory of `templates` but the host's that neither set forks, as a path under it. */
function unforked(templates) {
  const forked = new Set([undefined, 'engineering'].flatMap((starter) => plan({ templates, starter, commit: COMMIT }).map(({ path }) => path)));
  return readdirSync(templates, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !['launchd', 'systemd'].includes(entry.name))
    .flatMap(({ name }) => readdirSync(join(templates, name), { recursive: true, withFileTypes: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) => [name, relative(join(templates, name), join(entry.parentPath, entry.name))]))
    .filter(([name, within]) => !forked.has(`${ASSET_DESTINATIONS[name]}/${within}`))
    .map(([name, within]) => `${name}/${within}`).sort();
}

test('every template but the host\'s is one the core or a starter forks', () => {
  // The defect this catches is an agent file or a second adapter's templates shipped and never
  // written, because nothing forks a template for its directory alone.
  assert.deepEqual(unforked(TEMPLATES), []);

  const templates = join(temporaryDirectory('rigger-unforked-'), 'templates');
  cpSync(TEMPLATES, templates, { recursive: true });
  const stray = ['claude/agents/stray.md', 'codex/stray.toml', 'unheld/AGENTS.md'];
  for (const path of [...stray, 'launchd/stray.plist', 'systemd/stray.service']) {
    mkdirSync(dirname(join(templates, path)), { recursive: true });
    writeFileSync(join(templates, path), 'stray\n');
  }
  assert.deepEqual(unforked(templates), stray);
});

test('neither of the core\'s agent files names a skill, a path the core does not write, or an npm, npx or node command', () => {
  // The defect this catches is a session told to load or run what a fresh repository does not hold.
  const files = plan({ commit: COMMIT });
  const agents = files.filter(({ path }) => path.startsWith('.claude/agents/'));
  assert.deepEqual(agents.map(({ path }) => path).sort(), ['.claude/agents/judge.md', '.claude/agents/maker.md']);
  for (const { path, content } of agents) {
    assert.doesNotMatch(content, /skill/i, path);
    assert.doesNotMatch(content, /\b(?:npm|npx|node)\b/, path);
    const paths = content.match(/[\w.-]*\/[\w./-]*|\b[\w-]+\.(?:md|mjs|js|json|toml|yml)\b/g) ?? [];
    assert.deepEqual(paths.filter((named) => !files.some((file) => file.path === named)), [], path);
  }
});

/** The engineering starter config's roles, as `R-INIT-10` names them. */
const ROLES = ['engineer', 'reviewer', 'pm', 'architect', 'spikeEngineer'];

/** The core's config as `init` writes it, with each value given written in, and `edit` made to its text. */
const coreConfig = (values, edit = (text) => text) => edit(plan(values).find(({ path }) => path === CONFIG).content);

/**
 * Gives `init` the engineering starter in `dir`, which holds a config, and asserts what every row of
 * `R-INIT-19`'s table has it do: write each file of the set that was missing, keep each that was
 * there, and name the config it left. Answers the run.
 */
async function overHeld(dir, what) {
  const before = Object.fromEntries(heldIn(dir).map((path) => [path, readFileSync(join(dir, path), 'utf8')]));
  assert.ok(Object.hasOwn(before, CONFIG), what);

  const ran = await initIn(dir, ['--starter', 'engineering']);

  assert.deepEqual(heldIn(dir), [...new Set([...Object.keys(before), ...ENGINEERING, WORKFLOW])].sort(), what);
  for (const [path, held] of Object.entries(before)) assert.equal(readFileSync(join(dir, path), 'utf8'), held, `${what}: ${path}`);
  assert.ok(ran.text.includes(CONFIG), `${what} never names the config it left: ${ran.text}`);
  return ran;
}

/** The engineering roles a run's output names, a path or a longer word holding one aside. */
const lacking = ({ text }) => ROLES.filter((role) => new RegExp(`(?<![\\w/-])${role}(?![\\w.-])`).test(text));

/** A repository whose one commit holds `source` as its config, a pin naming that commit beside `live`. */
function pinnedTo(source, live) {
  const dir = consumer({ [CONFIG]: source });
  writeFileSync(join(dir, 'rigger.pin.json'), pinning(headOf(dir)));
  writeFileSync(join(dir, CONFIG), live);
  return dir;
}

const THROWS = "throw new Error('no config today');\n";

// proves R-INIT-19, R-INIT-20
test('the engineering starter over a config refused for nothing but placeholders, or accepted, names each role it lacks and exits 0', async () => {
  // The defect this catches is a consumer moving from the core left with roles no config declares and
  // no word of it, or told their unfinished config is a failure.
  const core = consumer();
  await initIn(core);
  const engineer = (text) => text.replaceAll("maker: '", "engineer: '").replace('    maker: {', '    engineer: {').replace("engineer: 'maker'", "maker: 'engineer'");
  const rows = [
    ['the core as init wrote it', core, ROLES],
    ['a config with both placeholders', consumer({ [CONFIG]: coreConfig({}) }), ROLES],
    ['a config with one placeholder, declaring one of the roles', consumer({ [CONFIG]: coreConfig({ project: 12 }, engineer) }), ROLES.filter((role) => role !== 'engineer')],
    ['a config the validator accepts', consumer({ [CONFIG]: coreConfig({ repo: 'acme/widgets', project: 12 }) }), ROLES],
    ['a config declaring every role', consumer({ [CONFIG]: plan({ starter: 'engineering', repo: 'acme/widgets', project: 12 })[0].content }), []],
    ['a pinned config with both placeholders', pinnedTo(coreConfig({}), THROWS), ROLES],
  ];
  for (const [what, dir, roles] of rows) {
    const ran = await overHeld(dir, what);

    assert.equal(ran.code, 0, `${what}: ${ran.text}`);
    assert.deepEqual(lacking(ran), roles, `${what}: ${ran.text}`);
  }
});

// proves R-INIT-19, R-INIT-21
test('the engineering starter over a config not read, or refused for more than its placeholders, names why and exits non-zero', async () => {
  // The defect this catches is a config Rigger cannot act on passed over because the files were written.
  const faulty = coreConfig({}, (text) => text.replace('concurrency: 3', 'concurrency: 0').replace("tier: 'high'", "tier: 'highest'"));
  const where = temporaryDirectory('rigger-faulty-config-');
  writeFileSync(join(where, CONFIG), faulty);
  const refusals = validate(await configIn(where));
  // Two faults, and the three placeholders the starter config holds.
  assert.equal(refusals.length, 5, refusals.join('\n'));
  const rows = [
    ['importing it throws', consumer({ [CONFIG]: THROWS }), ['was not read', 'no config today']],
    ['it has no default export', consumer({ [CONFIG]: 'export const config = {};\n' }), ['was not read', 'default export']],
    ['its default export is not plain data', consumer({ [CONFIG]: 'export default { repo: () => 1 };\n' }), ['was not read', 'not plain data']],
    ['its default export is null', consumer({ [CONFIG]: 'export default null;\n' }), validate(null)],
    ['its board is no object', consumer({ [CONFIG]: coreConfig({}, (text) => text.replace(/board: \{.*\},\n/, "board: 'PROJECT_NUMBER',\n")) }), ['`board`']],
    ['the validator refuses more than its placeholders', consumer({ [CONFIG]: faulty }), refusals],
    ['the validator refuses more than the pinned config\'s placeholders', pinnedTo(faulty, coreConfig({})), refusals],
  ];
  for (const [what, dir, named] of rows) {
    const ran = await overHeld(dir, what);

    assert.notEqual(ran.code, 0, `${what}: ${ran.text}`);
    assert.ok(named.length > 0, what);
    for (const each of named) assert.ok(ran.text.includes(each), `${what} never names ${each}: ${ran.text}`);
    assert.deepEqual(lacking(ran), [], what);
  }
});

// proves R-INIT-19, R-INIT-21
test('the engineering starter beside a config pin Rigger refuses names why it refused the pin and exits non-zero', async () => {
  // The defect this catches is the live config judged in the pin's place, which would pass.
  for (const { row, pin, reason } of REFUSED_ROWS) {
    const dir = consumer({ [CONFIG]: coreConfig({}) });
    const objects = namedObjects(dir, headOf(dir));
    writeFileSync(join(dir, 'rigger.pin.json'), pin(objects));

    const ran = await overHeld(dir, row);

    assert.notEqual(ran.code, 0, `${row}: ${ran.text}`);
    assert.match(ran.text, reason(objects), row);
    assert.deepEqual(lacking(ran), [], row);
  }
});
