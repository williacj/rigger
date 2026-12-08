// ABOUTME: Runs a clocked consumer's `run` verb, kept up by a clock trigger, over a fake forge and
// planned stand-in agents, with a writer the test reads and a stop the test fires.

import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { installFakeGh } from './fake-gh.mjs';
import { gitIn, repositoryAt, withOrigin } from './git-repository.mjs';
import { fixture, shellQuote, withFirstOnPath } from './process-fixtures.mjs';
import { waitFor } from './loop-world.mjs';
import { standInAgent } from './stub-claude.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { COLUMNS, FIELDS, PROJECT, REPO, consumerConfig } from './verb-consumer.mjs';
import { START } from './clock-report-world.mjs';
import { onClock } from './clock-report-verb-world.mjs';
import { run as runVerb } from '../src/cli/run.mjs';

/** A report trigger whose first occurrence is an hour after `START`. */
export const HOURLY_REPORT = { hourly: { interval: 3_600_000, anchor: new Date(START).toISOString(), catchUp: 'skip', job: 'report' } };

/**
 * Starts the `run` verb in a consumer declaring `triggers` and a poll of 1000 ms, over a board
 * holding `items` and stand-in agents planned by `plan`, on `clock`. Answers the consumer, the
 * agent, `written`, each text the verb wrote through its writer, `running`, the verb's answer,
 * `fake`, the forge, `stop()`, which fires the verb's stop and answers its answer, and `ended()`,
 * a test's teardown: it fires the stop and releases each held stand-in as it is seen, however late
 * its maker or judge started, until the verb has answered. Where
 * `failingRead` is given, the first forge command whose arguments hold that text fails, as a `gh`
 * that exits 1 does, and every other command reaches the fake forge.
 * Where `heldStart` is given, the first agent run waits at its start, before the stand-in runs,
 * until the test opens it, and every later run goes straight on: the answer's `start.reached`
 * settles once that first run has started and waits, and `start.open()` lets it go on.
 */
export function keptUpRunVerb({ items = [], plan = {}, clock, triggers = HOURLY_REPORT, concurrency = 1, failingRead, heldStart = false }) {
  const root = temporaryDirectory('rigger-kept-up-verb-');
  const settings = { ...consumerConfig(concurrency), clock: { poll: 1000, triggers } };
  const repository = repositoryAt(join(root, 'consumer'), {
    'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n`,
  });
  // The fake forge opens a pull request against `main`, so the consumer's line is `main`, whatever
  // the host's `init.defaultBranch` names.
  gitIn(repository, 'branch', '-M', 'main');
  const consumer = withOrigin(repository, join(root, 'origin.git'));
  const fake = installFakeGh(temporaryDirectory('rigger-kept-up-gh-'), {
    repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items }, origin: join(root, 'origin.git'),
  });
  const gh = failingRead === undefined ? fake.gh : fixture(temporaryDirectory('rigger-kept-up-gh-once-'), 'gh', [
    `case "$*" in *${shellQuote(failingRead)}*) if [ ! -e "$here/failed" ]; then : > "$here/failed"; echo 'the test fails this forge read once' >&2; exit 1; fi ;; esac`,
    `exec ${shellQuote(fake.gh)} "$@"`,
  ].join('\n'));
  const agent = standInAgent(plan);
  const start = heldStart ? startGate(agent.dir) : undefined;
  const written = [];
  const controller = new AbortController();
  const running = onClock(clock, () => withFirstOnPath(dirname(fake.gh), () => withFirstOnPath(dirname(gh), () => withFirstOnPath(agent.dir, () => withFirstOnPath(start?.dir ?? agent.dir, () => runVerb({
    target: consumer, clock, write: (text) => written.push(text), stop: controller.signal,
  }))))));
  running.catch(() => {});
  let answered = false;
  running.then(() => { answered = true; }, () => { answered = true; });
  const stop = () => {
    controller.abort();
    return running;
  };
  return {
    consumer, agent, written, running, fake, stop, start,
    ended: async () => {
      stop();
      // Each holder is released once: a stand-in still holds until it has heard its release, and a
      // second `SIGUSR1` after its one listener has gone ends it with its marker left behind.
      const released = new Set();
      await waitFor(() => {
        for (const [card, roles] of Object.entries(plan)) for (const role of Object.keys(roles)) {
          const holder = agent.holder(Number(card), role);
          if (holder !== undefined && !released.has(holder)) {
            released.add(holder);
            agent.release(Number(card), role);
          }
        }
        return answered;
      }, 30_000);
    },
  };
}

/**
 * A `claude` whose first run waits at its start until the test opens it, then runs the stand-in in
 * `agentDir` as it was called; a later run, a judge's after the maker's, never waits, since the
 * test opens the gate once. `reached` settles once the first run waits; `open()` lets it go on.
 * Both are FIFOs, so neither side waits on a clock: the run's write of `reached` and its read of
 * `gate` each block until the test's side is open.
 */
function startGate(agentDir) {
  const dir = temporaryDirectory('rigger-kept-up-start-');
  for (const name of ['reached', 'gate']) execFileSync('/usr/bin/mkfifo', [join(dir, name)]);
  fixture(dir, 'claude', [
    'if /bin/mkdir "$here/first" 2>/dev/null; then',
    `  printf 'reached\\n' > "$here/reached"`,
    '  read -r _ < "$here/gate"',
    'fi',
    `exec ${shellQuote(join(agentDir, 'claude'))} "$@"`,
  ].join('\n'));
  const reached = new Promise((resolve, reject) => {
    const stream = createReadStream(join(dir, 'reached'));
    stream.once('data', () => { stream.destroy(); resolve(); });
    stream.once('error', reject);
  });
  return { dir, reached, open: () => writeFile(join(dir, 'gate'), 'open\n') };
}
