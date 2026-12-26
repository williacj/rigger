// ABOUTME: Runs a clocked consumer's run or once verb over a held stand-in maker and fake forge.

import { join } from 'node:path';
import { forgeAt } from './fake-gh.mjs';
import { repositoryAt, withOrigin } from './git-repository.mjs';
import { positive } from './loop-world.mjs';
import { BACKSTOP } from './process-fixtures.mjs';
import { verbWorld } from './loop-agent.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { COLUMNS, FIELDS, PROJECT, REPO, card, consumerConfig, agentFiles } from './verb-consumer.mjs';
import { START } from './clock-report-world.mjs';

/**
 * Answers `call()`, a verb's run, with its event sink stamping each `ts` on `clock.now`, the time
 * base the test injects into L3 ("The envelope"). `recording.mjs` opens the sink on `Date.now`,
 * taking the function itself, within the verb's first synchronous turn, before its first await. So
 * `Date.now` reads `clock.now` for that turn alone and is restored as `call()` returns: the sink
 * keeps `clock.now`, and everything that reads `Date.now` afterwards, L0's deadlines among them,
 * reads real time. Where `clock` has no `now`, `call()` is answered as it is.
 */
export function onClock(clock, call) {
  if (clock?.now === undefined) return call();
  const real = Date.now;
  Date.now = clock.now;
  try { return call(); }
  finally { Date.now = real; }
}

/** A real verb invocation held mid-card, so the injected clock can advance before drain. */
export async function clockVerb(verb, clock) {
  const root = temporaryDirectory('rigger-clock-verb-');
  const settings = { ...consumerConfig(1), clock: { poll: 1000, triggers: { hourly: {
    interval: 1000, anchor: new Date(START).toISOString(), catchUp: 'skip', job: 'report',
  } } } };
  const consumer = withOrigin(repositoryAt(join(root, 'consumer'), {
    'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n`,
    ...agentFiles(settings),
  }), join(root, 'origin.git'));
  const fake = forgeAt(temporaryDirectory('rigger-clock-gh-'), {
    repo: REPO, project: PROJECT, board: { columns: COLUMNS, fields: FIELDS, items: [card(10, 'Ready')] },
  });
  const { agent, options } = verbWorld(consumer, fake, clock, { 10: { engineer: { hold: true } } });
  const running = onClock(clock, () => verb(options));
  let ended = false;
  running.then(() => { ended = true; }, () => { ended = true; });
  await positive(() => agent.held(10) || ended, BACKSTOP);
  if (ended) throw new Error('verb ended before its maker held: ' + JSON.stringify(await running));
  return { agent, consumer, running };
}
