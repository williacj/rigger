// ABOUTME: The in-process npm, npx, gh, launchctl, ps, clock and terminal that the tests of
// tools/coordinator/publish-release.mjs and upgrade-engine.mjs run them against, over real local git.

import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';

import { HOST } from '../tools/coordinator/owner-command.mjs';
import { bareCloneInto, cloneInto, gitIn, repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

export const PACKAGE = '@williacj/rigger';
export const SHASUM = 'cb3a6e45ba903e3de166ae306eb257d0e914df73';
const ACCOUNT = 'someone';

/** Has git refuse every remote but a local path, so no fault in a test reaches GitHub. */
const LOCAL_ONLY = ['-c', 'protocol.allow=never', '-c', 'protocol.file.allow=always'];

/** An answer that is Ctrl-C at the terminal, which reaches the command as SIGINT. */
export const CTRL_C = Symbol('Ctrl-C');

const answer = (stdout = '', status = 0, stderr = '') => ({ status, stdout: stdout && `${stdout}\n`, stderr });
const refused = (stderr, status = 1) => answer('', status, stderr);

/**
 * What both commands' worlds share. `calls` holds each program started, as one line. `asked` holds
 * each question, answered in turn from `answers`. `programs` maps a program to its stand-in, and
 * `fail` holds lines, or patterns of them, whose program exits 1 before its stand-in is reached.
 * `takes` holds the milliseconds each program takes, by its name, and one that takes longer than the
 * `timeout` it was given is ended there, as `spawnSync` ends one. Git is real, started as the commands
 * start it.
 */
function world({ answers = [], terminal = true, programs, fail = [] }) {
  const input = Object.assign(new PassThrough(), { isTTY: terminal || undefined });
  const calls = [];
  const asked = [];
  const pending = [...answers];
  let clock = 0;
  let waits = 0;
  const made = {
    input, calls, asked, text: '', fail, takes: {},
    output: { write(text) {
      made.text += text;
      if (!text.endsWith(' Type yes to go on: ')) return;
      asked.push(text.replace(' Type yes to go on: ', ''));
      const given = pending.shift();
      if (given === undefined) input.end();
      else if (given === CTRL_C) process.emit('SIGINT');
      else input.write(`${given}\n`);
    } },
    now: () => clock,
    run(command, args, { cwd, timeout } = {}) {
      const program = command.split('/').at(-1);
      const line = [program, ...args].join(' ');
      calls.push(line);
      if (made.fail.some((each) => (each instanceof RegExp ? each.test(line) : each === line))) return refused(`${program} was told to fail`);
      if (command === 'git') return HOST.run(command, [...LOCAL_ONLY, ...args], { cwd });
      if (command === 'sleep') {
        waits += 1;
        if (waits > 100) throw new Error('the command never stops waiting');
        clock += Number(args[0]) * 1000;
        made.slept?.();
        return answer();
      }
      if (!Object.hasOwn(programs, program)) throw new Error(`no stand-in for ${line}`);
      const took = made.takes[program] ?? 0;
      // As for `spawnSync`, a timeout of 0 is none, and one below it throws.
      if (timeout < 0) throw new RangeError(`the timeout ${timeout} is out of range`);
      const bound = timeout || Infinity;
      clock += Math.min(took, bound);
      if (took > bound) return refused(`spawnSync ${program} ETIMEDOUT`, null);
      return programs[program](args, cwd, line, command) ?? refused(`no answer for ${line}`);
    },
  };
  return made;
}

/** The calls that change something outside the command's own folder, in order. */
const ACTS = /^(git push|git pull|npm (publish$|install|login|logout)|gh release create|launchctl (bootout|bootstrap)|rigger doctor)/;
export const acts = (where) => where.calls.filter((line) => ACTS.test(line));

/**
 * A forge whose `main` holds version 1.2.0 at `commit` and one commit after it, and an npm that holds
 * 1.1.0. The hook the repository carries records each push in `pushes`, and refuses one where
 * `refusal` exists.
 */
export function publishing({ answers = ['yes', 'yes', 'yes'], ...options } = {}) {
  const directory = temporaryDirectory('release-commands-');
  const pushes = join(directory, 'pushes');
  const refusal = join(directory, 'refuse');
  const source = repositoryAt(join(directory, 'source'), {
    'package.json': JSON.stringify({ name: PACKAGE, version: '1.2.0' }),
    '.githooks/pre-push': `#!/bin/sh\n[ -e '${refusal}' ] && exit 1\necho pushed >> '${pushes}'\n`,
  });
  chmodSync(join(source, '.githooks/pre-push'), 0o755);
  gitIn(source, 'commit', '-qam', 'the hook runs');
  gitIn(source, 'branch', '-M', 'main');
  const commit = gitIn(source, 'rev-parse', 'HEAD').trim();
  gitIn(source, 'commit', '-q', '--allow-empty', '-m', 'later');
  const remote = bareCloneInto(source, join(directory, 'origin.git'));
  const notes = join(directory, 'notes.md');
  writeFileSync(notes, `# v1.2.0\n\nRIGGER_COMMIT is ${commit}\n`);

  // `serving` is how many waits npm takes to serve what it accepted.
  const npm = { versions: { '1.1.0': { gitHead: '1'.repeat(40), 'dist.shasum': '2'.repeat(40) } }, signedIn: false, owners: [ACCOUNT, 'another'], factor: 'auth-and-writes', packs: SHASUM, serves: SHASUM, serving: 0, dirties: false };
  const forge = { status: 'success', releases: [{ tag_name: 'v1.1.0', draft: false, prerelease: false }], sent: null };
  const served = (version) => (npm.serving > 0 && version === '1.2.0' ? undefined : npm.versions[version]);

  const programs = {
    // Forms from npm 11.21.3: `npm view` as it answered for @williacj/rigger on 2026-12-30, the
    // published version, the missing one (E404, exit 1) and the list; `npm publish --dry-run` as the
    // v0.4.0 release's dry run printed it, on stderr, and its refusal of a served version from
    // lib/commands/publish.js; `whoami`, `owner ls` and `profile get` from their lib/commands files.
    npm(args, cwd, line) {
      if (line === 'npm ci') {
        if (npm.dirties) writeFileSync(join(cwd, 'left-over'), '');
        return answer('added 1 package');
      }
      if (args[0] === 'publish') {
        const { version } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
        if (npm.versions[version] && !args.includes('--force')) return refused(`npm error You cannot publish over the previously published versions: ${version}.`);
        if (args.includes('--dry-run')) return answer(`+ ${PACKAGE}@${version}`, 0, `npm notice Tarball Details\nnpm notice shasum: ${npm.packs}\nnpm notice total files: 110\n`);
        if (!npm.signedIn) return refused('npm error code ENEEDAUTH');
        npm.versions[version] = { gitHead: gitIn(cwd, 'rev-parse', 'HEAD').trim(), 'dist.shasum': npm.serves };
        return answer(`+ ${PACKAGE}@${version}`);
      }
      if (line === 'npm whoami') return npm.signedIn ? answer(ACCOUNT) : refused('npm error code ENEEDAUTH');
      if (line === 'npm login') { npm.signedIn = true; return answer('Logged in'); }
      if (line === 'npm logout') { npm.signedIn = false; return answer('Logged out'); }
      if (line === `npm owner ls ${PACKAGE}`) return answer(npm.owners.map((name) => `${name} <${name}@example.invalid>`).join('\n'));
      if (line === 'npm profile get two-factor auth') return answer(npm.factor);
      if (line === `npm view ${PACKAGE} versions --json`) return answer(JSON.stringify(Object.keys(npm.versions), null, 2));
      if (args[0] === 'view') {
        const found = served(args[1].slice(PACKAGE.length + 1));
        return found ? answer(found[args[2]]) : refused('npm error code E404');
      }
    },
    // What npx did in the v0.4.0 release: `command not found` in a folder holding the package's own
    // source, and `rigger --help`'s own text (src/cli/verbs.mjs) in an empty one.
    npx(args, cwd) {
      const spec = args.find((arg) => arg.startsWith(PACKAGE));
      if (readdirSync(cwd).length > 0) return refused('sh: rigger: command not found', 127);
      return served(spec.slice(PACKAGE.length + 1)) ? answer('Usage: rigger <verb>\n\nVerbs:\n  init  write the core') : refused('npm error code ETARGET');
    },
    // The fields read here, in the form GitHub's REST reference gives a commit's combined status, which
    // holds each context's latest, and a list of releases, whose pages `--slurp` wraps in one array.
    gh(args, cwd, line) {
      const contexts = [{ context: 'rigger/gate', state: 'success' }, ...(forge.status ? [{ context: 'ci/main-run', state: forge.status }] : [])];
      if (line === `gh api repos/williacj/rigger/commits/${commit}/status`) return answer(JSON.stringify({ state: 'success', statuses: contexts }));
      if (line === 'gh api --paginate --slurp repos/williacj/rigger/releases') return answer(JSON.stringify(forge.releases.map((release) => [release])));
      if (line.startsWith('gh release create ')) {
        forge.releases.push({ tag_name: args[2], draft: false, prerelease: false });
        forge.sent = readFileSync(args[args.indexOf('--notes-file') + 1], 'utf8');
        return answer(`https://github.com/williacj/rigger/releases/tag/${args[2]}`);
      }
    },
  };
  const where = Object.assign(world({ answers, programs, ...options }), {
    source, remote, commit, notes, npm, forge, refusal,
    args: ['1.2.0', commit, notes],
    pushed: () => (existsSync(pushes) ? readFileSync(pushes, 'utf8').trim().split('\n').length : 0),
    tagAt: () => gitIn(remote, 'for-each-ref', '--format=%(objectname)', 'refs/tags/v1.2.0').trim(),
  });
  where.slept = () => { npm.serving -= 1; };
  return where;
}

/**
 * An engine at 1.1.0 whose job is loaded and idle, and a forge whose `main` holds the promotion to
 * 1.2.0, one commit after the engine's checkout. `sick` holds the versions whose doctor fails.
 */
export function upgrading({ answers = ['yes'], promoted = true, ...options } = {}) {
  const directory = temporaryDirectory('release-commands-');
  const pins = (commit) => ({
    '.github/workflows/rigger-gate.yml': `env:\n  RIGGER_COMMIT: ${commit}\n`,
    '.github/workflows/self-hosting.yml': `env:\n  SELF_HOSTING_COMMIT: '${commit}'\n`,
    'rigger.pin.json': `{\n  "config": "${commit}"\n}\n`,
  });
  const source = repositoryAt(join(directory, 'source'), pins('1'.repeat(40)));
  gitIn(source, 'branch', '-M', 'main');
  const commit = gitIn(source, 'rev-parse', 'HEAD').trim();
  gitIn(source, 'tag', 'v1.2.0');
  const remote = bareCloneInto(source, join(directory, 'origin.git'));
  const checkout = cloneInto(remote, join(directory, 'checkout'));
  /** Merges a commit that gives each file in `files` its text. */
  const merge = (files) => {
    for (const [path, text] of Object.entries(files)) writeFileSync(join(source, path), text);
    gitIn(source, 'commit', '-qam', 'merge');
    gitIn(source, 'push', '-q', remote, 'main');
  };
  /** Merges a commit in which each file `which` names pins the version's commit. */
  const promote = (which = Object.keys(pins(commit))) => merge(Object.fromEntries(which.map((path) => [path, pins(commit)[path]])));
  if (promoted) promote();

  const engine = join(directory, 'engine');
  const modules = (folder) => join(folder, 'node_modules', PACKAGE);
  /** Installs `version` in `folder`, as `npm install` run there does. */
  const install = (folder, version) => {
    mkdirSync(modules(folder), { recursive: true });
    writeFileSync(join(modules(folder), 'package.json'), JSON.stringify({ version }));
  };
  const installed = (folder = engine) => JSON.parse(readFileSync(join(modules(folder), 'package.json'), 'utf8')).version;
  install(engine, '1.1.0');
  const job = { loaded: true, state: 'not running' };
  const host = { processes: ['  101 /sbin/launchd'], sick: [] };

  const programs = {
    npm(args, cwd) {
      const version = /^install --save-exact @williacj\/rigger@(.+)$/.exec(args.join(' '))?.[1];
      if (!version) return undefined;
      install(cwd, version);
      return answer('changed 1 package');
    },
    // `rigger doctor` exits 1 where a check fails (src/cli/doctor.mjs). The version that answers is the
    // one installed around the executable named, about the checkout it is run in.
    rigger(args, cwd, line, command) {
      if (!command.endsWith('/node_modules/.bin/rigger')) return refused(`${command}: command not found`, 127);
      if (cwd !== checkout) return refused('no rigger.config.mjs here');
      return host.sick.includes(installed(command.slice(0, -'/node_modules/.bin/rigger'.length))) ? refused('a check failed') : answer('checks passed');
    },
    // Forms as gh 2.105.0 answered for williacj/rigger on 2026-12-30: the commit of a tag, HTTP 422
    // for a missing one, and a file's own bytes under the raw media type.
    gh(args, cwd, line) {
      if (line === 'gh api repos/williacj/rigger/commits/tags/v1.2.0 --jq .sha') return answer(commit);
      if (line === 'gh api repos/williacj/rigger/commits/heads/main --jq .sha') return answer(gitIn(remote, 'rev-parse', 'main').trim());
      if (line.startsWith('gh api repos/williacj/rigger/commits/tags/')) return refused('gh: No commit found for SHA (HTTP 422)');
      const [, path, ref] = /^gh api repos\/williacj\/rigger\/contents\/(.+)\?ref=(\S+) -H Accept: application\/vnd\.github\.raw$/.exec(line) ?? [];
      return path ? { status: 0, stdout: gitIn(remote, 'show', `${ref}:${path}`), stderr: '' } : undefined;
    },
    // `print`'s form as macOS 27.2 gave it on 2026-12-30: the job's own state one tab deep, others
    // deeper. Its 113 and `bootstrap`'s 5 are README.md's, "Installing the launchd job".
    launchctl(args) {
      if (args[0] === 'print') return job.loaded ? answer(`${args[1]} = {\n\ttype = LaunchAgent\n\tstate = ${job.state}\n\tendpoints = {\n\t\tstate = active\n\t}\n}`) : refused('Could not find service', 113);
      if (args[0] === 'bootout') { job.loaded = false; return answer(); }
      if (args[0] === 'bootstrap') {
        if (job.loaded) return refused('Bootstrap failed: 5: Input/output error', 5);
        job.loaded = true;
        return answer();
      }
    },
    ps: () => answer(host.processes.join('\n')),
  };
  return Object.assign(world({ answers, programs, ...options }), {
    engine, checkout, commit, installed, job, host, promote, merge, args: ['1.2.0'],
    refs: () => gitIn(checkout, 'for-each-ref') + gitIn(checkout, 'rev-parse', 'HEAD'),
    current: () => gitIn(checkout, 'rev-parse', 'HEAD') === gitIn(remote, 'rev-parse', 'main'),
  });
}
