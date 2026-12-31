#!/usr/bin/env node
// ABOUTME: Publishes one release of @williacj/rigger: checks the commit, then pushes its tag,
// publishes it to npm and publishes the GitHub release, asking before each of the three.
//
// Usage: node tools/coordinator/publish-release.mjs <version> <commit> <notes>
// <version> is package.json's at the commit, such as 1.2.3; <commit> is the full SHA; <notes> is the
// path of the release notes. Run it at a terminal, from the main checkout, signed in to `gh`.
//
// It works in a fresh clone in a folder of its own under TMPDIR, which it removes. The tag's push
// runs the deterministic suite there, so set TMPDIR to a folder that suite can run under.
//
// It makes every check in card #2224's "Checks before publishing" before its first question. Where the
// version is not on npm yet, that includes `npm login`, unless this machine is signed in already. It
// signs out again before it exits if it signed in. Before it asks about the GitHub release it waits up
// to five minutes for npm to serve what it packed.
//
// Run it again with the same arguments after it stops. It skips each of the three that already exists
// at the commit. A tag or npm version at another commit stops it, and so does a prerelease of the tag.
//
// It never touches the promotion pull request that the GitHub release opens.
//
// Exit status: 0 when all three exist at the commit; 1 when it stopped, after naming why.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { PACKAGE, REPO, confirm, must, runDirectly, say } from './owner-command.mjs';

const REMOTE = `https://github.com/${REPO}.git`;

/** How long npm has to serve a version it accepted, its answers included, and how often it is asked. */
const SERVED_WITHIN_MS = 5 * 60_000;
const ASK_AGAIN_S = 10;

class Release {
  constructor([version, commit, notes], world, folder) {
    Object.assign(this, { version, commit, notes: resolve(notes), world, folder });
    this.tag = `v${version}`;
    this.spec = `${PACKAGE}@${version}`;
    this.clone = join(folder, 'rigger');
    this.signedIn = false;
  }

  must(what, command, args, options) {
    return must(this.world, what, command, args, options);
  }

  git(what, ...args) {
    return this.must(what, 'git', args, { cwd: this.clone });
  }

  passed(check) {
    say(this.world, `passed: ${check}`);
  }

  async publish() {
    this.checkCommit();
    this.checkVersion();
    this.readExisting();
    this.checkClone();
    this.checkDryRun();
    this.checkNotes();
    if (!this.onNpm) this.checkAccount();

    if (this.tagged) say(this.world, `skipped: the tag ${this.tag} is already at ${this.commit}`);
    else {
      await confirm(this.world, `Push the tag ${this.tag} at ${this.commit}?`);
      this.git('git tag', 'tag', this.tag, this.commit);
      this.must(`the push of the tag ${this.tag}`, 'git', ['push', 'origin', `refs/tags/${this.tag}`], { cwd: this.clone, show: true });
    }

    if (this.onNpm) say(this.world, `skipped: ${this.spec} is already on npm at ${this.commit}`);
    else {
      await confirm(this.world, `Publish ${this.spec} to npm?`);
      // The push ran the suite in this clone, and npm packs what the clone holds now.
      this.checkClean();
      this.must('npm publish', 'npm', ['publish'], { cwd: this.clone, show: true });
    }

    this.waitUntilServed();

    if (this.released) say(this.world, `skipped: the GitHub release ${this.tag} already exists`);
    else {
      await confirm(this.world, `Publish the GitHub release ${this.tag}?`);
      this.must('gh release create', 'gh', ['release', 'create', this.tag, '--repo', REPO, '--verify-tag', '--title', this.tag, '--notes-file', this.notes, '--latest'], { show: true });
    }
  }

  checkCommit() {
    this.must('the clone', 'git', ['clone', '--quiet', this.world.remote ?? REMOTE, this.clone]);
    this.git(`the commit: the check that main reaches ${this.commit}`, 'merge-base', '--is-ancestor', this.commit, 'origin/main');
    const { statuses } = JSON.parse(this.must('the commit: the read of its main run', 'gh', ['api', `repos/${REPO}/commits/${this.commit}/status`]));
    const state = statuses.find(({ context }) => context === 'ci/main-run')?.state;
    if (state !== 'success') throw new Error(`the commit: its latest ci/main-run status is ${state ?? 'missing'}, not success`);
    this.passed(`main reaches ${this.commit}, and its main run succeeded`);
  }

  checkVersion() {
    this.git('the checkout of the commit', 'checkout', '--quiet', '--detach', this.commit);
    const { version } = JSON.parse(readFileSync(join(this.clone, 'package.json'), 'utf8'));
    if (version !== this.version) throw new Error(`the version: package.json at the commit says ${version}, not ${this.version}`);
    this.passed(`package.json at the commit says ${version}`);
  }

  /**
   * Which of the three acts are already done, refusing a tag or npm version at another commit, and a
   * prerelease, which publishes nothing (`D47` rule 1).
   */
  readExisting() {
    this.tagged = this.git('the read of the tags', 'tag', '--list', this.tag) !== '';
    if (this.tagged) {
      const at = this.git('the read of the tag', 'rev-parse', `refs/tags/${this.tag}^{commit}`);
      if (at !== this.commit) throw new Error(`the tag ${this.tag} exists at another commit, ${at}`);
    }
    this.onNpm = [JSON.parse(this.must("the read of npm's versions", 'npm', ['view', PACKAGE, 'versions', '--json']))].flat().includes(this.version);
    if (this.onNpm) {
      const at = this.must(`the read of ${this.spec}`, 'npm', ['view', this.spec, 'gitHead']);
      if (at !== this.commit) throw new Error(`${this.spec} is on npm at another commit, ${at || 'which npm does not name'}`);
    }
    const releases = JSON.parse(this.must('the read of the GitHub releases', 'gh', ['api', '--paginate', '--slurp', `repos/${REPO}/releases`])).flat();
    const release = releases.find((each) => each.tag_name === this.tag && !each.draft);
    if (release?.prerelease) throw new Error(`the GitHub release ${this.tag} is a prerelease`);
    this.released = release !== undefined;
  }

  checkClone() {
    this.git('the clone: turning its git hooks on', 'config', 'core.hooksPath', '.githooks');
    this.must('the clone: npm ci', 'npm', ['ci'], { cwd: this.clone, show: true });
    this.checkClean();
    this.passed('the clone has its git hooks on, npm ci succeeded, and git status is clean');
  }

  checkClean() {
    const changed = this.git('the clone: git status', 'status', '--porcelain');
    if (changed !== '') throw new Error(`the clone: git status is not clean: ${changed}`);
  }

  checkDryRun() {
    // npm refuses even a dry run of a version it already serves, unless it is forced. A forced dry run
    // still publishes nothing.
    const args = ['publish', '--dry-run', ...(this.onNpm ? ['--force'] : [])];
    const ran = this.world.run('npm', args, { cwd: this.clone });
    this.shasum = /^npm notice shasum: ([0-9a-f]{40})$/m.exec(ran.stderr)?.[1];
    if (ran.status !== 0 || !this.shasum) throw new Error(`the dry run: npm ${args.join(' ')} failed: ${ran.stderr.trim()}`);
    this.passed(`npm ${args.join(' ')} packed ${this.shasum}`);
  }

  checkNotes() {
    const text = readFileSync(this.notes, 'utf8');
    if (!text.includes(this.commit)) throw new Error(`the notes: they do not name ${this.commit}`);
    const unfinished = /\[GAP|ABOUTME/.exec(text);
    if (unfinished) throw new Error(`the notes: they still hold ${unfinished[0]}`);
    // What is sent later is what was checked here, whatever happens to the file meanwhile.
    this.notes = join(this.folder, 'notes.md');
    writeFileSync(this.notes, text);
    this.passed('the notes name the commit and are finished');
  }

  checkAccount() {
    // Without a terminal the first question would stop this command, so it does not sign in first.
    if (this.world.input.isTTY !== true) throw new Error('the npm account: signing in and publishing need a terminal, and standard input is not one');
    const identity = this.world.run('npm', ['whoami']);
    if (identity.status !== 0) {
      // npm gives this code where it holds no sign-in. Any other failure says nothing about one.
      if (!/^npm error code ENEEDAUTH$/m.test(identity.stderr)) throw new Error(`the npm account: npm whoami failed: ${identity.stderr.trim()}`);
      this.must('the npm account: npm login', 'npm', ['login'], { show: true });
      this.signedIn = true;
    }
    const user = this.must('the npm account: npm whoami', 'npm', ['whoami']);
    const owners = this.must("the npm account: the read of the package's owners", 'npm', ['owner', 'ls', PACKAGE]);
    if (!owners.split('\n').some((line) => line.split(' ')[0] === user)) throw new Error(`the npm account: the signed-in account does not own ${PACKAGE}`);
    const factor = this.must('the npm account: the read of its second factor', 'npm', ['profile', 'get', 'two-factor auth']);
    if (!['auth-and-writes', 'auth-only'].includes(factor)) throw new Error(`the npm account: its second factor is ${factor || 'not shown'}`);
    this.passed(`the npm account owns ${PACKAGE} and has a second factor on`);
  }

  /** What a program printed, or a throw where it failed or did not answer before the wait ended. */
  inTime(what, command, args, options) {
    const timeout = this.end - this.world.now();
    if (timeout <= 0) throw new Error(`${what} was not reached`);
    return this.must(what, command, args, { ...options, timeout });
  }

  /** Throws where npm does not serve the version as this commit packed it. */
  checkServed() {
    const { spec } = this;
    for (const [field, expected] of [['gitHead', this.commit], ['dist.shasum', this.shasum]]) {
      const served = this.inTime(`the read of npm's ${field} for ${spec}`, 'npm', ['view', spec, field]);
      if (served !== expected) throw new Error(`npm's ${field} for ${spec} is ${served || 'missing'}, not ${expected}`);
    }
    // In a folder that holds the package's own source, npx looks for the program there and finds none.
    const help = this.inTime(`npx ${spec} --help`, 'npx', ['--yes', '--prefer-online', spec, '--help'], { cwd: mkdtempSync(join(this.folder, 'npx-')) });
    if (!help.startsWith('Usage: rigger ')) throw new Error(`npx ${spec} --help printed no help`);
  }

  waitUntilServed() {
    this.end = this.world.now() + SERVED_WITHIN_MS;
    for (;;) {
      let failing;
      try {
        this.checkServed();
        break;
      } catch (error) {
        failing = error.message;
      }
      const left = this.end - this.world.now();
      if (left > 0) {
        say(this.world, `waiting for npm: ${failing}`);
        this.must('the wait for npm', 'sleep', [String(Math.min(ASK_AGAIN_S, left / 1000))]);
      }
      if (this.world.now() >= this.end) throw new Error(`after five minutes, ${failing}`);
    }
    this.passed(`npm serves ${this.spec} from the commit with the dry run's shasum, and npx prints its help`);
  }
}

/** Publishes the release `args` names and gives the status to exit with. */
export async function publishRelease(args, world) {
  if (args.length !== 3 || !/^[0-9a-f]{40}$/.test(args[1])) {
    say(world, "publish-release: it takes three arguments: the version, the commit's full SHA and the path of the release notes");
    return 1;
  }
  const folder = mkdtempSync(join(tmpdir(), 'rigger-release-'));
  const release = new Release(args, world, folder);
  let status = 0;
  try {
    await release.publish();
    say(world, `${release.tag} is published. Once its promotion pull request has merged, upgrade the engine with:\n  node tools/coordinator/upgrade-engine.mjs ${release.version}`);
  } catch (error) {
    say(world, `publish-release: stopped: ${error.message}`);
    status = 1;
  }
  if (release.signedIn && world.run('npm', ['logout'], { show: true }).status !== 0) {
    say(world, 'publish-release: npm logout failed, so this machine may still be signed in to npm. Sign out with:\n  npm logout');
    status = 1;
  }
  rmSync(folder, { recursive: true, force: true });
  return status;
}

await runDirectly(import.meta.url, publishRelease);
