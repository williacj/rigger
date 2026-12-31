#!/usr/bin/env node
// ABOUTME: Upgrades the installed engine that builds this repository to one published version, once
// that version's promotion has merged and nothing is running, and puts the old one back if it fails.
//
// Usage: node tools/coordinator/upgrade-engine.mjs <version>
// <version> is a published version, such as 1.2.3. Run it at a terminal, on the engine's host, from
// the main checkout, signed in to `gh`.
//
// RIGGER_ENGINE (default $HOME/rigger-builds/engine) is the folder the engine is installed in.
// RIGGER_CHECKOUT (default $HOME/GitHub/rigger) is the checkout the engine runs against. The launchd
// job is com.williacj.rigger, loaded from $HOME/Library/LaunchAgents/com.williacj.rigger.plist.
//
// It asks once, then waits, changing nothing, until all three pins on main name the version's commit,
// no coordinator launcher runs, and the engine's job is not running. Ctrl-C ends the wait. It then
// unloads the job, installs the version, fast-forwards the checkout, runs the installed engine's
// `rigger doctor`, and loads the job. Where one of those fails it reinstalls the version that was
// there, and loads the job only where that version's doctor passes.
//
// The fast-forward can replace this file while it runs. Node has read this file and all it imports
// before the first step, so keep every import here static.
//
// Exit status: 0 when the version runs; 1 when it does not, after naming why and what runs instead.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { PIN, parsePin } from '../../src/config/pin.mjs';
import { PACKAGE, REPO, confirm, must, runDirectly, say } from './owner-command.mjs';
import { workflowPin } from './workflow-pin.mjs';

const LABEL = 'com.williacj.rigger';

/** How the commit each pin names is read, by the file that holds the pin (`D47` rule 2). */
const PINS = {
  '.github/workflows/rigger-gate.yml': (text) => workflowPin(text, 'RIGGER_COMMIT'),
  '.github/workflows/self-hosting.yml': (text) => workflowPin(text, 'SELF_HOSTING_COMMIT'),
  [PIN]: (text) => parsePin(text).commit,
};

/** The process check in docs/host-bootstrap.md, "Run the coordinator launchers". */
const LAUNCHER = /codex-(maker|judge|resume|retry)[.]sh|suite-slot([.]test)?[.]sh|sweep[.]mjs/;

const ASK_AGAIN_S = '30';

class Upgrade {
  constructor(version, world) {
    Object.assign(this, { version, world });
    this.engine = world.engine ?? process.env.RIGGER_ENGINE ?? join(homedir(), 'rigger-builds/engine');
    this.checkout = world.checkout ?? process.env.RIGGER_CHECKOUT ?? join(homedir(), 'GitHub/rigger');
    this.domain = `gui/${process.getuid()}`;
    this.plist = join(homedir(), 'Library/LaunchAgents', `${LABEL}.plist`);
  }

  must(what, command, args, options) {
    return must(this.world, what, command, args, options);
  }

  installed() {
    return JSON.parse(readFileSync(join(this.engine, 'node_modules', PACKAGE, 'package.json'), 'utf8')).version;
  }

  async upgrade() {
    const before = this.installed();
    await confirm(this.world, `Upgrade the engine from ${before} to ${this.version}, once it is idle?`);
    this.waitUntilReady();

    if (this.job() !== null) this.must('nothing was changed: launchctl bootout', 'launchctl', ['bootout', `${this.domain}/${LABEL}`]);
    try {
      this.install(this.version);
      this.must('the fast-forward of the checkout', 'git', ['pull', '--ff-only'], { cwd: this.checkout, show: true });
      // A pull follows the branch's own upstream, which may not be the forge's main.
      this.must('the fast-forward of the checkout did not bring the promotion: git merge-base', 'git', ['merge-base', '--is-ancestor', this.promoted, 'HEAD'], { cwd: this.checkout });
      this.doctor(this.version);
    } catch (error) {
      say(this.world, `upgrade-engine: ${error.message}. Putting ${before} back.`);
      this.putBack(before, error);
    }
    this.load(this.version);
    say(this.world, `The engine is running ${this.version}, and its job is loaded.`);
  }

  /** Reinstalls and loads `before`, and always throws, because the upgrade failed. */
  putBack(before, { message }) {
    try {
      this.install(before);
      this.doctor(before);
    } catch (error) {
      throw new Error(`${message}. Putting ${before} back failed too: ${error.message}. No version is running, and the job is left unloaded. ${this.howToLoad()}`);
    }
    this.load(before);
    throw new Error(`${message}. The engine is running ${before} again, and its job is loaded`);
  }

  install(version) {
    this.must(`the install of ${version}`, 'npm', ['install', '--save-exact', `${PACKAGE}@${version}`], { cwd: this.engine, show: true });
  }

  doctor(version) {
    this.must(`rigger doctor on ${version}`, join(this.engine, 'node_modules/.bin/rigger'), ['doctor'], { cwd: this.checkout, show: true });
  }

  load(version) {
    const ran = this.world.run('launchctl', ['bootstrap', this.domain, this.plist]);
    if (ran.status !== 0) throw new Error(`launchctl could not load the job: ${ran.stderr.trim()}. ${version} is installed and its doctor passed, but no version is running. ${this.howToLoad()}`);
  }

  howToLoad() {
    return `Once rigger doctor passes, load the job with:\n  launchctl bootstrap ${this.domain} ${this.plist}`;
  }

  /** The state launchd gives the job, or null where the job is not loaded, which `launchctl print` exits 113 for. */
  job() {
    const ran = this.world.run('launchctl', ['print', `${this.domain}/${LABEL}`]);
    if (ran.status === 113) return null;
    if (ran.status !== 0) return 'unreadable';
    return /^\tstate = (.+)$/m.exec(ran.stdout)?.[1] ?? 'unreadable';
  }

  /** The first condition in card #2224's "Before the engine stops" that does not hold, or null. */
  unready() {
    const { world } = this;
    const read = (path, ...rest) => world.run('gh', ['api', `repos/${REPO}/${path}`, ...rest]);
    const tag = read(`commits/tags/v${this.version}`, '--jq', '.sha');
    if (tag.status !== 0) return `the commit v${this.version} tags cannot be read: ${tag.stderr.trim()}`;
    const commit = tag.stdout.trim();
    const main = read('commits/heads/main', '--jq', '.sha');
    if (main.status !== 0) return `main cannot be read: ${main.stderr.trim()}`;
    this.promoted = main.stdout.trim();
    for (const [path, pinIn] of Object.entries(PINS)) {
      const file = read(`contents/${path}?ref=${this.promoted}`, '-H', 'Accept: application/vnd.github.raw');
      if (file.status !== 0) return `${path} on main cannot be read: ${file.stderr.trim()}`;
      if (pinIn(file.stdout) !== commit) return `${path} on main does not name ${commit}, which v${this.version} tags`;
    }
    const processes = world.run('ps', ['-axo', 'pid=,command=']);
    if (processes.status !== 0) return `the processes cannot be read: ${processes.stderr.trim()}`;
    const launcher = processes.stdout.split('\n').find((line) => LAUNCHER.test(line));
    if (launcher) return `a coordinator launcher is running: ${launcher.trim()}`;
    const state = this.job();
    if (state !== null && state !== 'not running') return `the engine's job is ${state}`;
    return null;
  }

  waitUntilReady() {
    let told;
    for (let waiting = this.unready(); waiting; waiting = this.unready()) {
      if (waiting !== told) say(this.world, `waiting: ${waiting}`);
      told = waiting;
      this.must('the wait', 'sleep', [ASK_AGAIN_S]);
    }
  }
}

/** Upgrades the engine to the version `args` names and gives the status to exit with. */
export async function upgradeEngine(args, world) {
  if (args.length !== 1) {
    say(world, 'upgrade-engine: it takes one argument: the version');
    return 1;
  }
  try {
    await new Upgrade(args[0], world).upgrade();
    return 0;
  } catch (error) {
    say(world, `upgrade-engine: stopped: ${error.message}`);
    return 1;
  }
}

await runDirectly(import.meta.url, upgradeEngine);
