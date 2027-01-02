// ABOUTME: Applies the suite's file placements and process bounds inside each Node test worker.

const { isAbsolute, join } = require('node:path');
const { testPath } = require('./suite-path.cjs');
const { syncBuiltinESMExports } = require('node:module');
const { appendFileSync, existsSync, readFileSync, realpathSync, readdirSync, statSync, unlinkSync, writeFileSync } = require('node:fs');
const childProcess = require('node:child_process');

const file = process.argv[1] && testPath(process.argv[1]);
const normalized = (entries) => new Set((entries || '').split(/\s+/).filter(Boolean).map(testPath));
const hostFiles = normalized(process.env.RIGGER_SUITE_HOST_FILES);
const awaitingFiles = normalized(process.env.RIGGER_SUITE_AWAITING_FILES);
const convertingFiles = normalized(process.env.RIGGER_SUITE_CONVERTING_FILES);
const worker = process.env.NODE_TEST_CONTEXT === 'child-v8';
const timerRefusalFile = process.env.RIGGER_SUITE_TIMER_REFUSALS;
const unfinished = process.env.RIGGER_SUITE_UNFINISHED;

function globPattern(pattern) {
  let expression = '^';
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (character === '*') {
      expression += pattern[index + 1] === '*' ? '.*' : '[^/]*';
      if (pattern[index + 1] === '*') index += 1;
    } else if (character === '?') {
      expression += '[^/]';
    } else if (character === '[' && pattern.indexOf(']', index + 1) > index + 1) {
      const end = pattern.indexOf(']', index + 1);
      const members = pattern.slice(index + 1, end).replace(/^!/, '^');
      expression += `[${members}]`;
      index = end;
    } else {
      expression += character.replace(/[\\^$+?.()|{}\[\]]/g, '\\$&');
    }
  }
  return new RegExp(`${expression}$`, process.platform === 'darwin' ? 'i' : '');
}

// Node has already separated options from file operands when this preload runs in the parent.
if (!worker && process.env.RIGGER_SUITE_MODE) {
  const mode = process.env.RIGGER_SUITE_MODE;
  for (const argument of process.argv.slice(1)) {
    const file = testPath(argument);
    if (/[*?[\]]/.test(argument)) {
      const matches = globPattern(file);
      const candidates = readdirSync('test').filter((name) => name.endsWith('.test.mjs')).map((name) => `test/${name}`);
      const target = candidates.find((entry) => matches.test(entry) && (mode === 'host' ? !hostFiles.has(entry) : hostFiles.has(entry)));
      if (target) {
        console.error(mode === 'host'
          ? `test:host: ${target} is not on the host list`
          : `npm test: ${target} is on the host list; run npm run test:host`);
      } else {
        console.error(`${mode === 'host' ? 'test:host' : 'npm test'}: glob file argument ${argument} is not supported`);
      }
      process.exit(1);
    }
    if (!statSync(argument, { throwIfNoEntry: false })?.isFile()) {
      console.error(`${mode === 'host' ? 'test:host' : 'npm test'}: ${argument} is not a literal existing file path; ${mode === 'host' ? 'named test files must be on the host list' : 'host-listed tests require npm run test:host'}`);
      process.exit(1);
    }
    if (mode === 'host' && file.startsWith('test/') && file.endsWith('.test.mjs') && !hostFiles.has(file)) {
      console.error(`test:host: ${file} is not on the host list`);
      process.exit(1);
    }
    if (mode === 'deterministic' && hostFiles.has(file)) {
      console.error(`npm test: ${file} is on the host list; run npm run test:host`);
      process.exit(1);
    }
  }
  if (mode === 'host' && process.argv.length === 1) process.argv.push(...hostFiles);
  if (mode === 'host' && process.env.RIGGER_SUITE_HOST_KEY) console.log(process.env.RIGGER_SUITE_HOST_KEY);

  // Node passes a test file whose process exits 0, whatever the file had not reported, so the
  // suite looks for itself (#1762). Each worker holds a marker, named by its pid, until it has
  // sent every report. The runner learns how its own children ended from Node's `child_process`
  // channel, and records a file whose worker exited 0 still holding one. Any other ending
  // already fails the run.
  if (unfinished) {
    const earlyEnds = process.env.RIGGER_SUITE_EARLY_ENDS;
    require('node:diagnostics_channel').subscribe('child_process', ({ process: child }) => {
      child.once('exit', (code) => {
        const marker = join(unfinished, String(child.pid));
        if (!existsSync(marker)) return;
        if (code === 0) appendFileSync(earlyEnds, `${readFileSync(marker, 'utf8')}\n`);
        unlinkSync(marker);
      });
    });
  }
}

if (worker && process.env.RIGGER_SUITE_MODE === 'deterministic' && hostFiles.has(file)) {
  process.exit(0);
}
if (worker && process.env.RIGGER_SUITE_MODE === 'host' && file?.startsWith('test/') && !hostFiles.has(file)) {
  process.exit(0);
}

/**
 * Node's root test for this file. The hook registered here creates it before the file's code runs,
 * so no object the file makes is taken for a test.
 */
let root;
function rootTest() {
  if (root) return root;
  const { createHook } = require('node:async_hooks');
  const rooting = createHook({ init(_id, type, _trigger, resource) { if (type === 'Test') root ??= resource; } }).enable();
  require('node:test').before(() => {});
  rooting.disable();
  if (root === undefined) throw new Error(`npm test: ${file}: the suite guard found no root test`);
  return root;
}

// The worker's half of the early-end check above: the root test's report stream ends once every
// report has been read from it, which follows the file's last test and its file-level hooks.
if (worker && unfinished && file?.endsWith('.test.mjs')) {
  const marker = join(unfinished, String(process.pid));
  writeFileSync(marker, file);
  rootTest().reporter.once('end', () => unlinkSync(marker));
}

// The per-test bound's own line (#1615). Node fails a test or hook that declares no timeout of
// its own once it has run for `RIGGER_SUITE_TEST_BOUND` ms, and reports only that a test timed out
// or that a hook failed. This names the file, the test a timed-out hook ran for (the file, for a
// hook on the file itself), the bound, and where the run's traces are kept, so a failure the bound
// made reads apart from any other, a test's own deadline included. It reaches Node's own test
// class through the root test.
if (worker && process.env.RIGGER_SUITE_MODE === 'deterministic' && Number(process.env.RIGGER_SUITE_TEST_BOUND) > 0) {
  const { writeSync } = require('node:fs');
  const bound = Number(process.env.RIGGER_SUITE_TEST_BOUND);
  const traces = process.env.RIGGER_SUITE_TRACE_ROOT;
  const testClass = Object.getPrototypeOf(rootTest());
  const { createSubtest, createHook: addHook, fail } = testClass;
  // The tests and hooks that declare a timeout of their own, which the bound does not set.
  const ownDeadline = new WeakSet();
  testClass.createSubtest = function boundedSubtest(Factory, name, options, ...rest) {
    const subtest = Reflect.apply(createSubtest, this, [Factory, name, options, ...rest]);
    const given = name !== null && typeof name === 'object' ? name : options !== null && typeof options === 'object' ? options : undefined;
    if (given?.timeout != null) ownDeadline.add(subtest);
    return subtest;
  };
  testClass.createHook = function boundedHook(name, fn, options) {
    const before = new Set(this.hooks?.[name] ?? []);
    const answer = Reflect.apply(addHook, this, [name, fn, options]);
    if (options?.timeout != null) for (const hook of this.hooks?.[name] ?? []) if (!before.has(hook)) ownDeadline.add(hook);
    return answer;
  };
  // The tests whose hooks the bound failed: the hook's owner, and every test under it.
  const hookOwners = new Set();
  const reported = new WeakSet();
  const under = (test, owner) => { for (let each = test; each; each = each.parent) if (each === owner) return true; return false; };
  const bounded = (test) => test.timeout === bound && !ownDeadline.has(test);
  testClass.fail = function boundedFail(error) {
    const answer = Reflect.apply(fail, this, [error]);
    const timedOut = error?.failureType === 'testTimeoutFailure' && bounded(this);
    if (this.hookType !== undefined) {
      if (timedOut) hookOwners.add(this.parentTest);
    } else if (!reported.has(this) && ((timedOut && this.parent) || (error?.failureType === 'hookFailed' && [...hookOwners].some((owner) => under(this, owner))))) {
      reported.add(this);
      const title = this.parent ? this.name : file;
      writeSync(2, `npm test: ${file}: ${JSON.stringify(title)} exceeded the per-test bound of ${bound} ms${traces ? `; traces are kept at ${traces}` : ''}\n`);
    }
    return answer;
  };
}

let registerHostHooks = () => {};
if (worker && process.env.RIGGER_SUITE_MODE === 'host' && !awaitingFiles.has(file)) {
  // Node enters the same test context for a body and its per-test hooks. Bind inside
  // its AsyncResource so awaited work keeps that context even as a sibling runs.
  const { AsyncLocalStorage } = require('node:async_hooks');
  const current = new AsyncLocalStorage();
  const owners = new WeakMap();
  const started = new WeakSet();
  const nested = new WeakSet();
  const testClass = Object.getPrototypeOf(rootTest());
  const { runInAsyncScope } = testClass;
  testClass.runInAsyncScope = function hostScope(fn, context, ...args) {
    if (this.hookType === undefined && context) owners.set(context, this);
    return runInAsyncScope.call(this, () => current.run(context, () => Reflect.apply(fn, context, args)));
  };
  for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'fork', 'exec', 'execSync']) {
    const original = childProcess[name];
    childProcess[name] = function countedStart(...args) {
      const context = current.getStore();
      if (context) started.add(context);
      return original.apply(childProcess, args);
    };
  }
  syncBuiltinESMExports();
  registerHostHooks = (test) => {
    test.beforeEach((context) => started.delete(context));
    test.afterEach((context) => {
      // Throwing from this shared hook can also fail a concurrent sibling.
      const owner = owners.get(context);
      // Propagate at the child's boundary. Later callbacks cannot credit an ancestor.
      if (started.has(context) || nested.has(owner)) {
        // Suites in the parent chain do not run this per-test hook themselves.
        for (let ancestor = owner.parent; ancestor; ancestor = ancestor.parent) nested.add(ancestor);
      } else {
        owner.fail(new Error(`host tier: ${file}: ${context.name} started no process`));
      }
    });
  };
}

function watchTimers(recordFile) {
  const { createHook, executionAsyncResource } = require('node:async_hooks');
  const { appendFileSync, writeSync } = require('node:fs');
  const { promisify } = require('node:util');
  const kill = process.kill;
  const owners = new WeakMap();
  const tests = new WeakSet();
  const refusals = new Map();
  // node:test binds the timers its own timeouts use when it loads, so loading it before the
  // wrappers keeps those off them; no caller needs an exemption.
  const test = require('node:test');
  if (!recordFile) {
    test.afterEach((context) => {
      const refusal = refusals.get(context);
      refusals.delete(context);
      if (refusal) throw refusal;
    });
  }
  function owner() {
    const resource = executionAsyncResource();
    return tests.has(resource) && resource.parent ? resource : owners.get(resource) ?? null;
  }
  // The test owning an unwritable refusal, read only from own data properties: no getter, method
  // or prototype a test supplies runs before the worker ends. An accessor counts as absent.
  function ownData(object, key) {
    if (object === null || (typeof object !== 'object' && typeof object !== 'function')) return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    return descriptor && 'value' in descriptor ? descriptor.value : undefined;
  }
  function unwritableName() {
    try {
      const resource = executionAsyncResource();
      const test = tests.has(resource) && ownData(resource, 'parent') ? resource : owners.get(resource) ?? null;
      const name = ownData(test, 'name');
      return typeof name === 'string' ? name : null;
    } catch {
      return null;
    }
  }
  function topLevel(test) {
    while (test?.parent?.parent) test = test.parent;
    return test;
  }
  createHook({
    init(_id, type, _trigger, resource) {
      // Only Node's own Test has getCtx; a resource a test merely names 'Test' is not a test.
      if (type === 'Test' && typeof resource.getCtx === 'function') tests.add(resource);
      const test = owner();
      if (test) owners.set(resource, test);
    },
  }).enable();
  // A delay is converted once. The callback timers coerce an object delay themselves, so they get
  // the number the guard checked; the other APIs reject an object, so they get it unchanged.
  function wrapTimer(object, name, api, delayIndex, { iterator = false, coerces = false } = {}) {
    const original = object[name];
    function boundedTimer(...args) {
      const given = args[delayIndex];
      const delay = Number(given);
      if (coerces && given !== null && (typeof given === 'object' || typeof given === 'function')) args[delayIndex] = delay;
      if (delay > 0) {
        // The refusal is recorded before attribution runs: attribution reads objects a test can
        // reach, and nothing they do, exiting included, may stop the record. The record names the
        // file, API and delay; the test is named in the diagnostic and in node:test's failure.
        if (!recordFile) {
          try {
            appendFileSync(timerRefusalFile, JSON.stringify({ file, api, delay }) + '\n');
          } catch {
            try { writeSync(2, `deterministic tier: ${file}: cannot arm ${api} with delay ${delay}\n`); } catch {}
            const name = unwritableName();
            if (name !== null) {
              try { writeSync(2, `deterministic tier: ${file}: ${name} cannot arm ${api} with delay ${delay}\n`); } catch {}
            }
            kill.call(process, process.pid, 'SIGKILL');
          }
        }
        // Any failure while attributing gives no test.
        let test = null;
        let context = null;
        try {
          const running = owner();
          const name = (recordFile ? topLevel(running) : running)?.name ?? null;
          test = typeof name === 'string' ? name : null;
          if (!recordFile) context = running?.getCtx() ?? null;
        } catch {
          test = null;
          context = null;
        }
        if (recordFile) {
          appendFileSync(recordFile, JSON.stringify({ file, test, api, delay }) + '\n');
        } else {
          // A second line names the test, so the run's end names it even when the worker's stderr is
          // gone; the unnamed line above is the refusal, whether or not this one follows.
          if (test !== null) {
            try { appendFileSync(timerRefusalFile, JSON.stringify({ file, test, api, delay }) + '\n'); } catch {}
          }
          const refusal = new Error(`deterministic tier: ${file}: ${test ?? '<module>'} cannot arm ${api} with delay ${delay}`);
          refusals.set(context, refusal);
          writeSync(2, refusal.message + '\n');
          throw refusal;
        }
      }
      return Reflect.apply(original, this, args);
    }
    object[name] = iterator ? async function* boundedInterval(...args) {
      yield* Reflect.apply(boundedTimer, this, args);
    } : boundedTimer;
    const custom = Object.getOwnPropertyDescriptor(original, promisify.custom);
    // Node's promisify cache may hold a self-reference; it must name the guarded function.
    if (custom?.value === original) custom.value = object[name];
    if (custom) Object.defineProperty(object[name], promisify.custom, custom);
  }
  wrapTimer(globalThis, 'setTimeout', 'setTimeout', 1, { coerces: true });
  wrapTimer(globalThis, 'setInterval', 'setInterval', 1, { coerces: true });
  wrapTimer(require('node:timers'), 'setTimeout', 'node:timers.setTimeout', 1, { coerces: true });
  wrapTimer(require('node:timers'), 'setInterval', 'node:timers.setInterval', 1, { coerces: true });
  wrapTimer(require('node:timers/promises'), 'setTimeout', 'node:timers/promises.setTimeout', 0);
  // The scheduler's wait lives on its prototype, where every route to it looks it up.
  wrapTimer(Object.getPrototypeOf(require('node:timers/promises').scheduler), 'wait', 'scheduler.wait', 0);
  wrapTimer(require('node:timers/promises'), 'setInterval', 'node:timers/promises.setInterval', 0, { iterator: true });
  wrapTimer(AbortSignal, 'timeout', 'AbortSignal.timeout', 0);
  syncBuiltinESMExports();
}

if (worker && process.env.RIGGER_SUITE_MODE === 'deterministic' && file?.endsWith('.test.mjs') && !convertingFiles.has(file)) {
  watchTimers();
  const allowedPath = process.env.RIGGER_SUITE_ALLOWED_PATH;
  const programs = new Map(['git', 'tar'].map((name) => [name, realpathSync.native(join(allowedPath, name))]));
  const gitVariables = new Set([
    'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR', 'GIT_CEILING_DIRECTORIES',
    'GIT_NAMESPACE', 'GIT_PREFIX', 'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL',
    'GIT_AUTHOR_DATE', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL',
    'GIT_COMMITTER_DATE', 'GIT_REFLOG_ACTION',
  ]);
  const programVariables = new Set(['EDITOR', 'VISUAL', 'PAGER', 'SSH_ASKPASS']);
  function admitted(command) {
    for (const [name, actual] of programs) {
      if (command === name) return true;
      if (isAbsolute(command)) {
        try {
          if (realpathSync.native(command) === actual) return true;
        } catch {
          return false;
        }
      }
    }
    return false;
  }
  for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'fork']) {
    const original = childProcess[name];
    childProcess[name] = function boundedStart(command, ...rest) {
      const index = Array.isArray(rest[0]) ? 1 : 0;
      const options = rest[index] && typeof rest[index] === 'object' ? rest[index] : {};
      const program = name === 'fork' ? options.execPath ?? process.execPath : command;
      if (!admitted(program)) {
        throw new Error(`deterministic tier: ${file} cannot start ${program} through ${name}`);
      }
      if (options.shell) {
        throw new Error(`deterministic tier: ${file} cannot start ${program} through ${name} with shell`);
      }
      for (const option of ['timeout', 'killSignal', ...(['spawn', 'execFile', 'fork'].includes(name) ? ['signal'] : [])]) {
        if (Object.hasOwn(options, option)) {
          throw new Error(`deterministic tier: ${file} cannot start ${program} through ${name} with ${option}`);
        }
      }
      const env = {};
      for (const [key, value] of Object.entries(options.env ?? process.env)) {
        if (key.startsWith('GIT_') ? gitVariables.has(key) || key.startsWith('GIT_TRACE') : !programVariables.has(key)) {
          env[key] = value;
        }
      }
      Object.assign(env, { PATH: allowedPath, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' });
      rest.splice(index, rest[index] && typeof rest[index] === 'object' ? 1 : 0,
        { ...options, env, ...(name === 'fork' ? { execArgv: [] } : {}) });
      return original.call(childProcess, command, ...rest);
    };
  }
  for (const name of ['exec', 'execSync']) {
    childProcess[name] = function refusedShell(command) {
      throw new Error(`deterministic tier: ${file} cannot start shell command ${command} through ${name}`);
    };
  }
  childProcess.ChildProcess.prototype.kill = function refusedChildKill(signal) {
    throw new Error(`deterministic tier: ${file} cannot signal ${this.spawnfile ?? this.pid} with ${signal ?? 'SIGTERM'} through ChildProcess.kill`);
  };
  const kill = process.kill;
  process.kill = function boundedKill(pid, signal) {
    if (Number.isSafeInteger(pid) && pid > 0 && pid === process.pid) {
      return kill.call(process, pid, signal);
    }
    throw new Error(`deterministic tier: ${file} cannot signal ${pid} with ${signal ?? 'SIGTERM'}`);
  };
  syncBuiltinESMExports();
}

if (worker && process.env.RIGGER_SUITE_MODE === 'deterministic' && convertingFiles.has(file) && process.env.RIGGER_SUITE_TIMER_RECORD) {
  const { appendFileSync, mkdirSync } = require('node:fs');
  const directory = process.env.RIGGER_SUITE_TIMER_RECORD;
  mkdirSync(directory, { recursive: true });
  const recordFile = join(directory, `${process.pid}.jsonl`);
  appendFileSync(recordFile, JSON.stringify({ file, test: null, api: null, delay: null }) + '\n');
  watchTimers(recordFile);
}

// A test that starts its own node --test run gets a fresh tier decision from that run's script.
if (worker) {
  delete process.env.RIGGER_SUITE_TIMER_RECORD;
  delete process.env.RIGGER_SUITE_TIMER_REFUSALS;
  delete process.env.RIGGER_SUITE_UNFINISHED;
  delete process.env.RIGGER_SUITE_EARLY_ENDS;
  for (const name of ['RIGGER_SUITE_MODE', 'RIGGER_SUITE_HOST_FILES', 'RIGGER_SUITE_AWAITING_FILES', 'RIGGER_SUITE_CONVERTING_FILES', 'RIGGER_SUITE_ALLOWED_PATH', 'RIGGER_SUITE_HOST_KEY']) {
    delete process.env[name];
  }
}
module.exports = { registerHostHooks };
