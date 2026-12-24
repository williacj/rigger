ABOUTME: Journal for #1877: the judge-start fixture's failed spawns follow Node's spawn-error
contract, with Node's source, the guarded mutations and the runs.

# The judge-start fixture fails a spawn as Node does (#1877)

`refuseSpawn` built an error holding only a code and let its caller choose between an event and a
throw. It now takes a code alone. Node's rule decides the delivery and the properties.

`EUNRECOGNIZED` is no errno, so the fixture now refuses it. The `host-error` cases use `EPERM`,
which `util.getSystemErrorName` names and L0's `SPAWN_CAUSES` does not list, and which Node
throws. One test's title names the code, so the matrix was regenerated.

## Node's source

Read from the `node` binary that runs the suite, v26.15.1, with
`node -p "process.binding('natives')['internal/child_process']"`.

`lib/internal/child_process.js`, `ChildProcess.prototype.spawn`, the delivery rule:

```js
  // Run-time errors should emit an error, not throw an exception.
  if (err === UV_EACCES ||
      err === UV_EAGAIN ||
      err === UV_EMFILE ||
      err === UV_ENFILE ||
      err === UV_ENOENT) {
    ...
    process.nextTick(onErrorNT, this, err);
    ...
  } else if (err) {
    ...
    throw new ErrnoException(err, 'spawn');
  }
```

The same file, the emitted error (`onErrorNT` calls `self._handle.onexit(err)`):

```js
    if (exitCode < 0) {
      const syscall = this.spawnfile ? 'spawn ' + this.spawnfile : 'spawn';
      const err = new ErrnoException(exitCode, syscall);

      if (this.spawnfile)
        err.path = this.spawnfile;

      err.spawnargs = ArrayPrototypeSlice(this.spawnargs, 1);
      this.emit('error', err);
```

`lib/internal/errors.js`, which gives a thrown errno its whole shape: message `spawn <code>`,
`errno`, `code` and `syscall` `spawn`, with no `path` and no `spawnargs`.

```js
class ErrnoException extends Error {
  constructor(err, syscall, original) {
    util ??= require('util');
    const code = util.getSystemErrorName(err);
    const message = original ?
      `${syscall} ${code} ${original}` : `${syscall} ${code}`;

    super(message);

    this.errno = err;
    this.code = code;
    this.syscall = syscall;
  }
```

`lib/child_process.js`, the null byte, refused before either:

```js
function validateArgumentNullCheck(arg, propName) {
  if (typeof arg === 'string' && StringPrototypeIncludes(arg, '\u0000')) {
    throw new ERR_INVALID_ARG_VALUE(propName, arg, 'must be a string without null bytes');
  }
}
```

So of the codes the callers pass, `ENOENT`, `EACCES`, `EAGAIN`, `EMFILE` and `ENFILE` are
emitted. `E2BIG`, `ENOMEM`, `EIO`, `EFAULT`, `EINVAL`, `EPIPE`, `EPERM` and
`ERR_INVALID_ARG_VALUE` are thrown.

## Real and fixture failures side by side

A temporary probe on this host (macOS, Node v26.15.1) printed, for a real `spawn` and for the
fixture's, the delivery, the constructor's name, the message and the own properties.

- `ENOENT` (emitted), `EACCES` (emitted) and `E2BIG` (thrown): the two lines were identical. For
  example `["throws","Error","spawn E2BIG",{"errno":-7,"code":"E2BIG","syscall":"spawn"}]`.
- The null byte: both threw a `TypeError` with code `ERR_INVALID_ARG_VALUE`. The messages
  differ only in the byte received: real `Received 'a\x00b'` for the command `a\x00b`, fixture
  `Received 'a\x00b\x00'`. The caller passes a command holding no null byte, so the fixture
  appends one to stand for the unpassable character.

## The fault class

The card's search, `grep -n "new Error(\`spawn" test/judge-start-fixture.mjs`, returned `:15` and
`:74` at `76a2ef64`. At the head neither line exists. `grep -nF 'Error(' test/judge-start-fixture.mjs`:

```
28:    return { thrown: true, error: Object.assign(new TypeError(message), { code }) };
35:  return { thrown, error: Object.assign(new Error(`${syscall} ${code}`), { errno, code, syscall, ...identity }) };
47:export const report = (startCause) => ({ status: 'rejected', reason: Object.assign(new Error('the judge could not start'), { code: NOT_STARTED, startCause }) });
```

`:28` and `:35` are the two failed spawns in the shape above. `:47` is L1's report, not a
failed spawn.

## The changed tests

- The callers no longer pass `synchronous`. The cwd test ran each errno twice, once thrown and
  once emitted. Node never does both for one errno, so it now runs each once. Its errnos still
  cover both of L0's routes: `EAGAIN`, `EMFILE` and `ENFILE` are emitted, the rest thrown.
- The test now titled `EPERM from the spawn …` was titled `EUNRECOGNIZED from the spawn …`. It
  asserts what it did: cause `host-error`, row `R37`, and the hold on a second dispatch. It
  declares `R-FAIL-8` still.

## Guarded mutations, under `npm test`

Each run was
`npm test -- test/judge-start-source.test.mjs test/environment-retry.test.mjs` at `d7e52373`. For
each mutation of `src/substrate/process.mjs`, a driver checked that the anchor occurred once, read
the replacement back, ran, restored the original bytes, checked `git status` of the file clean,
and ran the same command again. It required a named failing test, equal test counts in both runs
and a green reverted run. Every guard held.

Every reverted run ended: exit 0; `tests 250`, `pass 250`, `fail 0`, `cancelled 0`.

| Code | Mutated line | Mutated run (exit 1, `tests 250`) | A failing test passing the code | Its assertion |
|---|---|---|---|---|
| `ENOENT` | `ENOENT: ['host-error'],` | `pass 244`, `fail 6` | a missing CLI with an existing working directory … classed R2 | actual `{ kind: 'host-error' }`, expected `command-missing` |
| `EACCES` | `EACCES: ['host-error'],` | `pass 243`, `fail 7` | EACCES from the spawn … classed R3 | actual `{ kind: 'host-error' }`, expected `command-not-executable` |
| `E2BIG` | `E2BIG: ['host-error'],` | `pass 247`, `fail 3` | E2BIG from the spawn … classed R4 | actual `{ kind: 'host-error' }`, expected `command-too-long` |
| `EAGAIN` | `EAGAIN: ['host-error'],` | `pass 247`, `fail 3` | EAGAIN from the spawn … classed R28 | actual `{ kind: 'host-error' }`, expected `process-resources` |
| `ENOMEM` | `ENOMEM: ['host-error'],` | `pass 247`, `fail 3` | ENOMEM from the spawn … classed R28 | actual `{ kind: 'host-error' }`, expected `process-resources` |
| `EMFILE` | `EMFILE: ['host-error'],` | `pass 247`, `fail 3` | EMFILE from the spawn … classed R36 | actual `{ kind: 'host-error' }`, expected `file-descriptors` |
| `ENFILE` | `ENFILE: ['host-error'],` | `pass 247`, `fail 3` | ENFILE from the spawn … classed R36 | actual `{ kind: 'host-error' }`, expected `file-descriptors` |
| `ERR_INVALID_ARG_VALUE` | `ERR_INVALID_ARG_VALUE: ['host-error'],` | `pass 249`, `fail 1` | a synchronous spawn rejection for an unpassable character … classed R5 | actual `{ kind: 'host-error' }`, expected `command-character` |
| `EPERM` | `… ?? ['process-resources'];` | `pass 247`, `fail 3` | EPERM from the spawn … classed R37 | actual `{ kind: 'process-resources' }`, expected `host-error` |
| `EIO` | `failure.startCause = error.code !== 'EIO' && unusable(…)` | `pass 248`, `fail 2` | `EIO`, in the cwd recheck test | `an absent cwd and controlled EIO are the same R29 way`: `'stop' !== 'hold'` |
| `EFAULT` | the same, `'EFAULT'` | `pass 248`, `fail 2` | `EFAULT`, in the cwd recheck test | the same for `EFAULT`: `'stop' !== 'hold'` |
| `EINVAL` | the same, `'EINVAL'` | `pass 248`, `fail 2` | `EINVAL`, in the cwd recheck test | the same for `EINVAL`: `'stop' !== 'hold'` |
| `EPIPE` | the same, `'EPIPE'` | `pass 248`, `fail 2` | `EPIPE`, in the cwd recheck test | the same for `EPIPE`: `'stop' !== 'hold'` |

`npm run mutation:receipt` at `d7e52373`, base `8a07dcfe`, ran each of the thirteen mutations
again against one test pattern and reported `killed` for each, with the anchor found once, equal
test counts across its three runs and the source restored.

## The added test

The retitled `EPERM` test counts as one a change adds.

- **Defect it catches:** L0 giving a cause to an errno it does not list, as the `EPERM` mutation
  above does.
- **`proof:diff`** (`test/judge-start-source.test.mjs`, base `8a07dcfe`, head `d7e52373`): both
  runs exit 0 with 46 tests, and the test passes in each. No source changes on this card.
- **`mutation:receipt`, `survived`:** replacement `the process adapter never started` for
  `the process adapter did not start`. The test reads `reason.message` and requires only that it
  holds no editorial id. No requirement or title fixes that wording.

## `npm test` at the code head

At `d7e52373`, exit 0:

```
ℹ tests 8098
ℹ suites 0
ℹ pass 8096
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 2
ℹ duration_ms 234873.391333
```

The workspace then held one untracked scratch file, `compare-1877.test.mjs`, emptied to its header
line, which `node --test` counts as one passing test. A tree without it runs 8097.

The baseline before the change, at `8a07dcfe`, exited 0 with `tests 8106`, `pass 8104`, `fail 0`,
`todo 2`. Nine of the difference are the cwd test's second run of each errno. An earlier baseline
attempt on the same tree failed on 60-second test bounds in `test/once.test.mjs` while the host's
load average was about 30, and another was stopped at a 30-minute limit. `test/once.test.mjs`
passed alone, and the full run passed once the load fell.
