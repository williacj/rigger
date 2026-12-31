// ABOUTME: Tests tools/coordinator/publish-release.mjs in-process: its checks, its three questions,
// what it waits for from npm, its sign-out, and what a second run skips.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

import { publishRelease } from '../tools/coordinator/publish-release.mjs';
import { gitIn } from './git-repository.mjs';
import { CTRL_C, acts, publishing } from './release-commands-world.mjs';

const PUSH = 'git push origin refs/tags/v1.2.0';
const RELEASE = /^gh release create v1\.2\.0 --repo williacj\/rigger --verify-tag --title v1\.2\.0 --notes-file \S+ --latest$/;

/** Runs the command and checks that it stopped, naming `why`. */
async function stops(where, why) {
  assert.equal(await publishRelease(where.args, where), 1, where.text);
  assert.match(where.text, why);
}

test('it asks before the tag, npm and the GitHub release, naming the version each time, and does them in that order', async () => {
  const where = publishing();

  assert.equal(await publishRelease(where.args, where), 0, where.text);

  assert.equal(where.asked.length, 3);
  assert.match(where.asked[0], /^Push the tag v1\.2\.0 /);
  assert.match(where.asked[1], /1\.2\.0 to npm\?$/);
  assert.match(where.asked[2], /GitHub release v1\.2\.0\?$/);
  const done = acts(where);
  assert.deepEqual(done.filter((line) => !RELEASE.test(line)), ['npm login', PUSH, 'npm publish', 'npm logout']);
  assert.match(done[3], RELEASE);
  assert.equal(where.tagAt(), where.commit);
  assert.equal(where.npm.versions['1.2.0'].gitHead, where.commit);
  assert.deepEqual(where.forge.releases.map((each) => each.tag_name), ['v1.1.0', 'v1.2.0']);
  assert.equal(where.pushed(), 1, "the clone's own hook ran on the push");
});

for (const [name, arrange, why] of [
  ['main does not reach the commit', (where) => {
    gitIn(where.source, 'switch', '-qc', 'side', where.commit);
    gitIn(where.source, 'commit', '-q', '--allow-empty', '-m', 'side');
    gitIn(where.source, 'push', '-q', where.remote, 'side');
    where.args[1] = gitIn(where.source, 'rev-parse', 'HEAD').trim();
  }, /the commit: the check that main reaches/],
  ['the main run did not succeed', (where) => { where.forge.status = 'failure'; }, /ci\/main-run status is failure/],
  ['the commit has no main run', (where) => { where.forge.status = ''; }, /ci\/main-run status is missing/],
  ['package.json holds another version', (where) => { where.args[0] = '1.3.0'; }, /the version: package\.json at the commit says 1\.2\.0, not 1\.3\.0/],
  ['npm ci fails', (where) => { where.fail.push('npm ci'); }, /the clone: npm ci failed/],
  ['the clone is not clean after npm ci', (where) => { where.npm.dirties = true; }, /git status is not clean: \?\? left-over/],
  ['the dry run fails', (where) => { where.fail.push('npm publish --dry-run'); }, /the dry run: npm publish --dry-run failed/],
  ['the notes do not name the commit', (where) => writeFileSync(where.notes, '# v1.2.0\n'), /the notes: they do not name/],
  ['the notes hold a gap', (where) => appendFileSync(where.notes, '[GAP: a fact]\n'), /the notes: they still hold \[GAP/],
  ['the notes hold an ABOUTME line', (where) => appendFileSync(where.notes, '<!-- ABOUTME: a draft -->\n'), /the notes: they still hold ABOUTME/],
  ['npm login fails', (where) => { where.fail.push('npm login'); }, /npm login failed/],
  ['the account does not own the package', (where) => { where.npm.owners = ['another']; }, /the signed-in account does not own/],
  ['the account has no second factor', (where) => { where.npm.factor = 'disabled'; }, /its second factor is disabled/],
]) {
  test(`before its first question it stops where ${name}`, async () => {
    const where = publishing();
    arrange(where);

    await stops(where, why);

    assert.deepEqual(where.asked, []);
    assert.deepEqual(acts(where).filter((line) => !/^npm log(in|out)$/.test(line)), []);
    assert.equal(where.npm.signedIn, false);
  });
}

for (const [at, act, done] of [[0, 'the tag', []], [1, 'npm publish', [PUSH]], [2, 'the GitHub release', [PUSH, 'npm publish']]]) {
  for (const [name, given] of [['the answer y', 'y'], ['the answer YES', 'YES'], ['an empty answer', ''], ['a closed terminal', undefined], ['Ctrl-C', CTRL_C]]) {
    test(`${name} before ${act} stops it there, signed out`, async () => {
      const answers = ['yes', 'yes', 'yes'].slice(0, at);
      const where = publishing({ answers: given === undefined ? answers : [...answers, given] });

      await stops(where, /was not yes/);

      assert.equal(where.asked.length, at + 1);
      assert.deepEqual(acts(where), ['npm login', ...done, 'npm logout']);
    });
  }
}

test('where npm cannot say who is signed in, it stops, naming the read, and leaves the sign-in there was', async () => {
  const where = publishing();
  where.npm.signedIn = true;
  where.fail.push('npm whoami');

  await stops(where, /npm whoami failed: npm was told to fail/);

  assert.deepEqual(where.asked, []);
  assert.deepEqual(acts(where), []);
  assert.equal(where.npm.signedIn, true);
});

test('the notes it sends are the notes it checked', async () => {
  const where = publishing();
  const checked = readFileSync(where.notes, 'utf8');
  const { run } = where;
  where.run = (command, args, options) => {
    if (command === 'npm' && args.join(' ') === 'publish') writeFileSync(where.notes, '[GAP]');
    return run(command, args, options);
  };

  assert.equal(await publishRelease(where.args, where), 0, where.text);

  assert.equal(where.forge.sent, checked);
});

test('without a terminal it stops before it signs in or publishes anything', async () => {
  const where = publishing({ terminal: false });

  await stops(where, /standard input is not/);

  assert.deepEqual(acts(where), []);
});

test('without a terminal it stops at the one question left, for the GitHub release', async () => {
  const where = publishing({ terminal: false });
  gitIn(where.remote, 'tag', 'v1.2.0', where.commit);
  where.npm.versions['1.2.0'] = { gitHead: where.commit, 'dist.shasum': where.npm.packs };

  await stops(where, /standard input is not a terminal/);

  assert.deepEqual(acts(where), []);
});

for (const [name, arrange, why, done] of [
  ['the push is refused', (where) => writeFileSync(where.refusal, ''), /the push of the tag v1\.2\.0 failed/, [PUSH]],
  ['npm refuses the publish', (where) => { where.fail.push('npm publish'); }, /npm publish failed/, [PUSH, 'npm publish']],
]) {
  test(`where ${name}, it does nothing after it but sign out`, async () => {
    const where = publishing();
    arrange(where);

    await stops(where, why);

    assert.deepEqual(acts(where), ['npm login', ...done, 'npm logout']);
  });
}

test('where the GitHub release fails, it exits non-zero, signed out', async () => {
  const where = publishing();
  where.fail.push(RELEASE);

  await stops(where, /gh release create failed/);

  assert.equal(acts(where).at(-1), 'npm logout');
});

test('it waits for npm to serve the version before it asks about the GitHub release', async () => {
  const where = publishing();
  where.npm.serving = 3;

  assert.equal(await publishRelease(where.args, where), 0, where.text);

  assert.equal(where.calls.filter((line) => line.startsWith('sleep ')).length, 3);
});

for (const [name, arrange, why] of [
  ['no gitHead', (where) => {
    where.slept = () => {};
    where.npm.serving = 1;
  }, /after five minutes, the read of npm's gitHead for @williacj\/rigger@1\.2\.0 failed/],
  ["a shasum that is not the dry run's", (where) => { where.npm.serves = '3'.repeat(40); }, /after five minutes, npm's dist\.shasum for @williacj\/rigger@1\.2\.0 is 3{40}, not cb3a6e45/],
  ['no help through npx', (where) => { where.fail.push('npx --yes --prefer-online @williacj/rigger@1.2.0 --help'); }, /after five minutes, npx @williacj\/rigger@1\.2\.0 --help failed/],
]) {
  test(`where npm still serves ${name} after five minutes, it stops without asking about the GitHub release`, async () => {
    const where = publishing();
    arrange(where);

    await stops(where, why);

    assert.equal(where.now(), 5 * 60_000);
    assert.equal(where.asked.length, 2);
    assert.deepEqual(acts(where), ['npm login', PUSH, 'npm publish', 'npm logout']);
  });
}

for (const [name, isRead, shown] of [
  ["npm's gitHead", (line) => line === 'npm view @williacj/rigger@1.2.0 gitHead', /after five minutes, .*gitHead.* failed/],
  ["npm's shasum", (line) => line === 'npm view @williacj/rigger@1.2.0 dist.shasum', /after five minutes, .*dist\.shasum.* failed/],
]) {
  test(`a read of ${name} that failed is no answer, whatever it printed`, async () => {
    const where = publishing();
    const { run } = where;
    where.run = (command, args, options) => {
      const ran = run(command, args, options);
      return isRead([command, ...args].join(' ')) ? { ...ran, status: 1, stderr: 'npm error code ECONNRESET' } : ran;
    };

    await stops(where, shown);

    assert.equal(where.asked.length, 2);
  });
}

test("output that is not Rigger's usage text is no help", async () => {
  const where = publishing();
  const { run } = where;
  where.run = (command, args, options) => (command === 'npx' ? { status: 0, stdout: '1.2.0\n', stderr: '' } : run(command, args, options));

  await stops(where, /after five minutes, npx @williacj\/rigger@1\.2\.0 --help printed no help/);

  assert.equal(where.asked.length, 2);
});

for (const [program, took, serving] of [['npx', 295_000, 1], ['npm', 400_000, 0], ['npm', 300_000, 0], ['npm', 7_000, 1_000]]) {
  test(`with ${program} taking ${took} ms to answer, the wait still ends at five minutes, and no later answer counts`, async () => {
    const where = publishing();
    where.npm.serving = serving;
    const { run } = where;
    let start;
    where.run = (command, args, options) => {
      // Only the wait is slow: it starts once npm has the version, and ends before the sign-out.
      if (where.npm.versions['1.2.0']) start ??= where.now();
      where.takes[program] = start !== undefined && args[0] !== 'logout' ? took : 0;
      return run(command, args, options);
    };

    await stops(where, /after five minutes, /);

    assert.equal(where.now() - start, 300_000);
    assert.equal(where.asked.length, 2);
  });
}

test('an answer inside the five minutes counts, however long it took', async () => {
  const where = publishing();
  where.npm.serving = 1;
  where.takes.npx = 280_000;

  assert.equal(await publishRelease(where.args, where), 0, where.text);
});

test('it leaves an npm sign-in it did not make', async () => {
  const where = publishing();
  where.npm.signedIn = true;

  assert.equal(await publishRelease(where.args, where), 0, where.text);

  assert.equal(where.npm.signedIn, true);
});

test('where npm logout fails, it exits non-zero and says so', async () => {
  const where = publishing();
  where.fail.push('npm logout');

  await stops(where, /npm logout failed/);
});

test('run again after a finished release, it checks everything, asks nothing and changes nothing, even without a terminal', async () => {
  const where = publishing();
  assert.equal(await publishRelease(where.args, where), 0, where.text);
  where.calls.length = 0;
  where.asked.length = 0;
  where.text = '';
  where.input.isTTY = undefined;

  assert.equal(await publishRelease(where.args, where), 0, where.text);

  assert.deepEqual(where.asked, []);
  assert.deepEqual(acts(where), []);
  assert.equal(where.text.match(/^passed: /gm).length, 6);
  assert.equal(where.text.match(/^skipped: /gm).length, 3);
});

test('run again after the push alone, it asks about npm and the GitHub release only', async () => {
  const where = publishing({ answers: ['yes', 'no', 'yes', 'yes'] });
  await stops(where, /was not yes/);
  where.asked.length = 0;

  assert.equal(await publishRelease(where.args, where), 0, where.text);

  assert.equal(where.asked.length, 2);
  assert.equal(acts(where).filter((line) => line === PUSH).length, 1);
});

test('where the tag exists at another commit, it stops and names it', async () => {
  const where = publishing();
  const other = gitIn(where.remote, 'rev-parse', 'main').trim();
  gitIn(where.remote, 'tag', 'v1.2.0', other);

  await stops(where, new RegExp(`the tag v1\\.2\\.0 exists at another commit, ${other}`));

  assert.deepEqual(acts(where), []);
});

test('where the GitHub release is a prerelease, it stops and names it, claiming nothing', async () => {
  const where = publishing();
  gitIn(where.remote, 'tag', 'v1.2.0', where.commit);
  where.npm.versions['1.2.0'] = { gitHead: where.commit, 'dist.shasum': where.npm.packs };
  where.forge.releases.push({ tag_name: 'v1.2.0', draft: false, prerelease: true });

  await stops(where, /the GitHub release v1\.2\.0 is a prerelease/);

  assert.deepEqual(acts(where), []);
  assert.doesNotMatch(where.text, /is published/);
});

test('where the npm version exists at another commit, it stops and names it', async () => {
  const where = publishing();
  where.npm.versions['1.2.0'] = { gitHead: '4'.repeat(40), 'dist.shasum': where.npm.packs };

  await stops(where, /@williacj\/rigger@1\.2\.0 is on npm at another commit, 4{40}/);

  assert.deepEqual(acts(where), []);
});

test('it merges nothing, posts no marker, and prints commands that hold real values', async () => {
  const where = publishing();

  await publishRelease(where.args, where);

  assert.deepEqual(where.calls.filter((line) => /^gh (pr|issue|api .*(-X|--method|-f|-F))|verdict/.test(line)), []);
  assert.match(where.text, /^ {2}node tools\/coordinator\/upgrade-engine\.mjs 1\.2\.0$/m);
  assert.doesNotMatch(where.text, /<[^>]*>/);
});

test('arguments other than a version, a full SHA and the notes stop it before it starts anything', async () => {
  const where = publishing();
  for (const args of [[], where.args.slice(0, 2), ['1.2.0', where.commit.slice(0, 12), where.notes]]) {
    assert.equal(await publishRelease(args, where), 1);
  }
  assert.deepEqual(where.calls, []);
});
