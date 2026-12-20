// ABOUTME: Tests the config pin (`D38`) in process, over real git repositories: the pin parser, which
// config `consumerConfig`, `rigger doctor`'s config check and the gate script's `defaultConfig` act on,
// and what each refuses.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PIN, parsePin } from '../src/config/pin.mjs';
import { CONFIG, plan as initPlan } from '../src/cli/init.mjs';
import { configValidity, consumerConfig } from '../src/cli/doctor.mjs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { defaultConfig } from '../scripts/gate-check.mjs';
import { gitIn, partialCloneInto, repositoryIn } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { CONSUMER } from './in-process-entry.mjs';

/** The repository the fixture config `CONSUMER` names. */
const REPO_OF_CONSUMER = CONSUMER.repo;
import { ABSENT, REFUSED_ROWS, namedObjects, pinning } from './config-pin-rows.mjs';

/**
 * What `consumerConfig` is handed in place of L0's process adapter: it runs the real git it is asked
 * for and answers as `asked` in `src/cli/doctor.mjs` documents, `{ status, timedOut, stdout, stderr }`
 * with the output as text. The deterministic tier admits git, and not L0's timer.
 */
const ask = async (command, args) => {
  assert.equal(command, 'git');
  const ran = spawnSync(command, args, { encoding: 'utf8', env: gitEnvironment() });
  return { status: ran.status, timedOut: false, stdout: ran.stdout, stderr: ran.stderr };
};

/** A recorder standing in for the L0 emitter a verb hands on; no kill reaches it here. */
const emitter = { emit() {} };

/** The text of a config the validator admits, naming `marker` as its repository's name and its topic rule's prefix. */
const configNamed = (marker) => `export default ${JSON.stringify({ ...CONSUMER, repo: `owner/${marker}`, worktrees: { ...CONSUMER.worktrees, topic: `${marker}-{number}` } })};\n`;

/** The commit `HEAD` names in `dir`. */
const headOf = (dir) => gitIn(dir, 'rev-parse', 'HEAD').trim();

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
test('consumerConfig acts on the config at the commit the checkout\'s pin names, whatever the working copy holds', async () => {
  const { dir, commit } = pinnedCheckout({ pin: pinning });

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
test('consumerConfig reads the pin in the checkout, not the one the default branch holds', async () => {
  const { dir, commit: first } = pinnedCheckout({ live: 'second' });
  gitIn(dir, 'commit', '-qam', 'the second config');
  const second = headOf(dir);
  writeFileSync(join(dir, PIN), pinning(second));
  gitIn(dir, 'add', PIN);
  gitIn(dir, 'commit', '-qm', 'the default branch pins the second');
  gitIn(dir, 'switch', '--quiet', '-c', 'work');
  writeFileSync(join(dir, PIN), pinning(first));
  gitIn(dir, 'commit', '-qam', 'the checkout pins the first');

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

/** What git holds in `dir`: every ref and every object file, packed or loose. */
const stored = (dir) => ({
  refs: gitIn(dir, 'for-each-ref', '--format=%(refname) %(objectname)'),
  objects: readdirSync(join(dir, '.git', 'objects'), { recursive: true }).sort(),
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

// proves R-CONFIG-8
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
test('consumerConfig refuses a pinned config importing a module beside it, and loads no file of the working tree', async () => {
  const flag = `riggerSiblingLoaded${process.pid}`;
  const dir = repositoryIn('rigger-pin-import-', { [CONFIG]: `import sibling from './sibling.mjs';\nexport default sibling;\n` });
  const commit = headOf(dir);
  writeFileSync(join(dir, 'sibling.mjs'), `globalThis.${flag} = true;\nexport default ${JSON.stringify(CONSUMER)};\n`);
  writeFileSync(join(dir, PIN), pinning(commit));

  const read = await consumerConfig(dir, { ask, emitter });

  assert.equal(read.config, undefined);
  assert.match(read.problem, new RegExp(`\`rigger\\.config\\.mjs\` at ${commit}, which \`rigger\\.pin\\.json\` names: \`rigger\\.config\\.mjs\` could not be read: .*sibling\\.mjs`));
  assert.equal(globalThis[flag], undefined, 'the working tree\'s sibling.mjs was loaded');
});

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
test('doctor\'s config line says it validated the live config where the checkout holds no pin', async () => {
  const { dir } = pinnedCheckout();

  const { ok, detail } = await configValidity({ target: dir, ask, emitter });

  assert.equal(ok, true, detail);
  assert.equal(detail, '`rigger.config.mjs` earns no refusals: validated the live config');
});

// proves R-CONFIG-9
test('doctor\'s config line names the full SHA of the commit the checkout\'s pin names', async () => {
  const { dir, commit } = pinnedCheckout({ pin: pinning });

  const { ok, detail } = await configValidity({ target: dir, ask, emitter });

  assert.equal(ok, true, detail);
  assert.equal(detail, `\`rigger.config.mjs\` earns no refusals: validated the config at ${commit}, which \`rigger.pin.json\` names`);
});

/**
 * L0's read side over the repository `origin`, whose default branch is `main` at `head`. `readFileAt`
 * answers as `fileAt` in `src/substrate/forge/read.mjs` is proved to in `test/forge-read.test.mjs`:
 * a file's text, null where the commit holds no entry at the path ("readFileAt answers null where the
 * forge shows the commit holding no entry at the path"), and a rejection ending `gh answered no commit
 * <sha>` where the forge shows no commit, a tree or other object that is no commit included
 * ("readFileAt rejects naming the commit where the forge's answer does not show it"). The object's
 * type is read with `git cat-file -t`, which peels nothing, as the GraphQL `... on Commit` fragment
 * matches no tag.
 */
function readsOver(origin, head) {
  return {
    readDefaultBranch: async () => ({ name: 'main', head }),
    readFileAt: async (commit, path) => {
      let type;
      try {
        type = gitIn(origin, 'cat-file', '-t', commit).trim();
      } catch {
        type = null;
      }
      if (type !== 'commit') throw new Error(`readFileAt on board 6 failed: reading ${path} at ${commit} in owner/live, gh answered no commit ${commit}`);
      try {
        return gitIn(origin, 'show', `${commit}:${path}`);
      } catch {
        return null;
      }
    },
  };
}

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
  return { origin, objects, commit, head, reads: readsOver(origin, head) };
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
  gitIn(origin, 'switch', '--quiet', '-c', 'pull-request');
  writeFileSync(join(origin, CONFIG), configNamed('other'));
  writeFileSync(join(origin, PIN), pinning(head));
  gitIn(origin, 'commit', '-qam', 'the pull request pins another commit');

  const read = await defaultConfig(reads, 'owner/pinned');

  assert.equal(read.problem, undefined);
  assert.equal(read.config.worktrees.topic, 'pinned-{number}');
  assert.equal(read.at, `main at ${head}, pinned to ${commit}`);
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
test('the gate script refuses a pinned config importing a module beside it, naming the import failure', async () => {
  const flag = `riggerGateSiblingLoaded${process.pid}`;
  const origin = repositoryIn('rigger-pin-gate-import-', { [CONFIG]: `import sibling from './sibling.mjs';\nexport default sibling;\n`, 'sibling.mjs': `globalThis.${flag} = true;\nexport default ${JSON.stringify(CONSUMER)};\n` });
  const commit = headOf(origin);
  writeFileSync(join(origin, PIN), pinning(commit));
  writeFileSync(join(origin, CONFIG), `export default ${JSON.stringify(CONSUMER)};\n`);
  gitIn(origin, 'add', '-A');
  gitIn(origin, 'commit', '-qm', 'pin, beside a live config the gate would admit');

  const read = await defaultConfig(readsOver(origin, headOf(origin)), REPO_OF_CONSUMER);

  assert.equal(read.config, undefined);
  assert.match(read.problem, /could not be read: .*sibling\.mjs/);
  assert.equal(globalThis[flag], undefined);
});

// proves R-INIT-16
test('init plans no config pin, whatever the values a run learns', () => {
  for (const values of [{}, { repo: 'acme/widgets' }, { repo: 'acme/widgets', project: 3 }, { repo: 'acme/widgets', project: 3, commit: 'a'.repeat(40) }]) {
    const paths = initPlan(values).map(({ path }) => path);

    assert.ok(paths.includes(CONFIG), JSON.stringify(values));
    assert.ok(!paths.includes(PIN), JSON.stringify(values));
  }
});
