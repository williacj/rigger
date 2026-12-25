// ABOUTME: A host test's scene for the card workflow under the workers `src/scheduling/workers.mjs`
// builds: directories of its own, the agent doubles, the engine process hosting both workers, the
// claims it starts on the dev server, and reads of what each run did.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import { DISPATCH_LIMITS, LIMITS } from '../src/scheduling/activities.mjs';
import { readEvents, streamPath } from '../src/observation/sink.mjs';
import { CARD } from './activities-world.mjs';
import { PULL, TIP } from './card-doubles.mjs';
import { markerComment } from './fake-repository.mjs';
import { PASSING } from './loop-world.mjs';
import { alive, fixture, until } from './process-fixtures.mjs';
import { temporalRelay } from './temporal-relay.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

export { CARD, PULL, TIP };

/** The engine process, and the agent doubles' script. */
const PROCESS = fileURLToPath(new URL('./workers-process.mjs', import.meta.url));
const DOUBLES = fileURLToPath(new URL('./card-doubles.mjs', import.meta.url));

/** Every activity's limits, as the engine hands them to the card workflow. */
export const ALL_LIMITS = Object.freeze({ ...LIMITS, ...DISPATCH_LIMITS });

/** The heartbeat values in force for each dispatch here: the least timeout and interval the validator admits. */
export const HEARTBEAT = Object.freeze({ timeout: 10_000, interval: 1_000 });

/** The Service's names, in its API's numbers: timeouts of type TIMEOUT_TYPE_START_TO_CLOSE and TIMEOUT_TYPE_HEARTBEAT. */
export const START_TO_CLOSE = 1;
export const HEARTBEAT_TIMEOUT = 4;

/** A kind whose maker is `engineer` and whose panel is `judges`. */
export const kinded = (judges) => ({ change: { select: { labels: ['type:change'] }, maker: 'engineer', judges } });

/** The card's pull request at `head`, as the maker double opens it, with `comments`. */
export const pushed = (comments = [], head = TIP) => ({ branches: ['rigger-12'], rules: { main: [] }, mergeable: { [PULL]: 'MERGEABLE' }, pullRequests: [{ number: PULL, head: 'rigger-12', sha: head, mergeBase: 'd'.repeat(40), comments }] });

/** The sound marker of judge `role` at `head` for the card's acceptance `body`. */
export const sound = (role = 'reviewer', head = TIP, body = PASSING) => markerComment({ card: CARD, pull: PULL, head, body, role });

/**
 * The agent doubles, by what each does when dispatched, each run by L1 as a real process: `push`
 * opens the card's pull request; `mark` posts its role's sound marker at `TIP`; `fail` exits 7
 * leaving nothing; `pass` exits 0 leaving nothing; `garbled` posts a marker Rigger cannot read and
 * exits 0; `hang` runs until killed; `mark-hang` posts its marker, then runs until killed;
 * `note:<category>` posts an escalation note naming its dispatch, then exits 0; `push-exit` opens
 * the pull request and exits 3; `pass-then-mark` and `hang-then-mark` exit 0 leaving nothing, or
 * run until killed, the first time, and post the marker each time after. Each records its pid in `<role>.pid` and each start in `<role>.ran`.
 */
const DOUBLE = {
  push: ({ board }) => `exec "${process.execPath}" "${DOUBLES}" "${board}" push`,
  mark: ({ board, root, role }) => {
    writeFileSync(join(root, `${role}.marker.json`), JSON.stringify(sound(role)));
    return `exec "${process.execPath}" "${DOUBLES}" "${board}" mark "${root}/${role}.marker.json"`;
  },
  fail: () => 'exit 7',
  pass: () => 'exit 0',
  garbled: ({ board, root, role }) => {
    writeFileSync(join(root, `${role}.marker.json`), JSON.stringify({ ...sound(role), body: '<!-- rigger-marker {"verdict": -->' }));
    return `exec "${process.execPath}" "${DOUBLES}" "${board}" mark "${root}/${role}.marker.json"`;
  },
  hang: ({ root, role }) => `: > "${root}/${role}.hold"\nexec /usr/bin/tail -f "${root}/${role}.hold"`,
  'mark-hang': (where) => `"${process.execPath}" "${DOUBLES}" "${where.board}" mark "${where.root}/${where.role}.marker.json"\n${DOUBLE.hang(where)}`,
  'push-exit': ({ board }) => `"${process.execPath}" "${DOUBLES}" "${board}" push\nexit 3`,
  'pass-then-mark': (where) => `if [ -e "${where.root}/${where.role}.once" ]; then ${DOUBLE.mark(where)}; fi\n: > "${where.root}/${where.role}.once"\nexit 0`,
  'hang-then-mark': (where) => `if [ -e "${where.root}/${where.role}.once" ]; then ${DOUBLE.mark(where)}; fi\n: > "${where.root}/${where.role}.once"\n${DOUBLE.hang(where)}`,
};

/** The body of `role`'s double doing `what`, recording its pid and start first. */
function doubleOf(what, where) {
  if (what.startsWith('note:')) return `echo $$ > "${where.root}/${where.role}.pid"\necho x >> "${where.root}/${where.role}.ran"\nexec "${process.execPath}" "${DOUBLES}" "${where.board}" note ${what.slice('note:'.length)}`;
  if (what === 'mark-hang') writeFileSync(join(where.root, `${where.role}.marker.json`), JSON.stringify(sound(where.role)));
  return `echo $$ > "${where.root}/${where.role}.pid"\necho x >> "${where.root}/${where.role}.ran"\n${DOUBLE[what](where)}`;
}

/** The first of `events` carrying `attributes`, where `where` holds of them, with its id as a number. */
export const first = (events, attributes, where = () => true) => events.map((each) => ({ ...each[attributes], id: Number(each.eventId) })).find((each, at) => events[at][attributes] && where(events[at][attributes]));

/** A payload's value, as the SDK's default converter writes JSON. */
export const decoded = (payload) => JSON.parse(Buffer.from(payload.data).toString('utf8'));

/** The scheduled activities of `events`, each with its type name, task queue and input. */
export const scheduledIn = (events) => events.filter((each) => each.activityTaskScheduledEventAttributes).map((each) => {
  const scheduled = each.activityTaskScheduledEventAttributes;
  return { ...scheduled, id: Number(each.eventId), name: scheduled.activityType.name, queue: scheduled.taskQueue.name, input: decoded(scheduled.input.payloads[0]) };
});

/** The settle of the activity scheduled as `scheduled` in `events`: its completion, failure, cancellation or timeout. */
export const settleOf = (events, scheduled) => ['activityTaskCompletedEventAttributes', 'activityTaskFailedEventAttributes', 'activityTaskCanceledEventAttributes', 'activityTaskTimedOutEventAttributes']
  .map((attributes) => first(events, attributes, ({ scheduledEventId }) => Number(scheduledEventId) === scheduled.id)).find(Boolean);

/** What a run did, for a failure message: each activity's name and input, and what it answered or the failure it left. */
export const trace = (events) => events.flatMap((each) => {
  if (each.activityTaskScheduledEventAttributes) return [`${each.activityTaskScheduledEventAttributes.activityType.name} ${JSON.stringify(decoded(each.activityTaskScheduledEventAttributes.input.payloads[0]))}`];
  if (each.activityTaskCompletedEventAttributes) return [`  => ${JSON.stringify(decoded(each.activityTaskCompletedEventAttributes.result.payloads[0]))}`];
  const ended = each.activityTaskFailedEventAttributes ?? each.activityTaskTimedOutEventAttributes ?? each.workflowExecutionFailedEventAttributes;
  return ended ? [`  !! ${ended.failure.message}`] : [];
}).join('\n');

/**
 * A scene for one card on the dev server reached at `address`, under `namespace`, with `client`
 * and the bundle in `bundle`: its own directories, each role's double as `doubles` names it, and
 * the engine process over them, polling the task queue `name`, given `options` as
 * `test/workers-process.mjs` takes them, through a relay where `relay` is set, with the card's
 * workspace already made where `premade` is. Each process it leaves is killed at the test's end.
 * With `RIGGER_ENGINE_LOG` set in the environment, the engine's log is written to the test's own.
 * `claim()` starts a claim of the card as the engine starts one, a merge claim where a target is
 * given; `ran(handle)` awaits a run's close and answers its history's events; `restart()` starts
 * another engine process over the same directories; `alter(edit)` hands `edit` the fake forge's
 * repository, board model and board writes to change in place. A run a claim leaves open is
 * terminated at the test's end.
 */
export async function workersScene(t, { address, namespace, client, bundle, converter, name, world = {}, doubles = {}, heartbeat = HEARTBEAT, relay: relayed = false, premade = false, ...options }) {
  const root = realpathSync.native(temporaryDirectory(`rigger-workers-${name}-`));
  const at = join(root, 'world');
  const paths = { root, doubles: join(root, 'doubles') };
  for (const directory of [at, paths.doubles]) mkdirSync(directory, { recursive: true });
  if (premade) mkdirSync(join(root, 'workspace'));
  for (const [role, what] of Object.entries(doubles)) fixture(paths.doubles, role, doubleOf(what, { board: join(at, 'board.json'), root, role }));
  t.after(() => {
    for (const role of Object.keys(doubles)) {
      const pid = join(root, `${role}.pid`);
      if (existsSync(pid) && alive(Number(readFileSync(pid, 'utf8')))) process.kill(Number(readFileSync(pid, 'utf8')), 'SIGKILL');
    }
  });
  const relay = relayed ? await temporalRelay(address) : undefined;
  if (relay) t.after(() => relay.close());
  const settings = { address: relay?.address ?? address, namespace, taskQueue: name, bundle, converter, at, world, heartbeat, ...paths, ...options };
  const file = join(root, 'options.json');
  writeFileSync(file, JSON.stringify(settings));
  const start = async () => {
    const child = spawn(process.execPath, [PROCESS, file], { stdio: ['pipe', 'pipe', 'pipe'] });
    t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL'); });
    const log = [];
    child.stderr.on('data', (chunk) => { log.push(chunk.toString('utf8')); if (process.env.RIGGER_ENGINE_LOG) process.stderr.write(chunk); });
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    const said = (await lines.next()).value;
    assert.equal(said, 'polling', `the engine process polls: ${log.join('')}`);
    return { child, log: () => log.join('') };
  };
  let engine = await start();
  const events = join(at, 'events');
  return {
    root, at, relay,
    get engine() { return engine; },
    restart: async () => { engine = await start(); return engine; },
    rewrite: (changes) => writeFileSync(file, JSON.stringify(Object.assign(settings, changes))),
    claim: async (target = {}, limits = ALL_LIMITS) => {
      const handle = await client.workflow.start('card', { taskQueue: name, workflowId: `card-${CARD}`, args: [{ card: CARD, ...target, limits }] });
      // A run a failing test leaves open would refuse the next test's claim of the same card.
      t.after(async () => { if ((await handle.describe()).status.name === 'RUNNING') await handle.terminate('the test ended'); });
      return handle;
    },
    ran: async (handle) => {
      const run = client.workflow.getHandle(handle.workflowId, handle.firstExecutionRunId);
      const [result] = await Promise.allSettled([run.result()]);
      return { result, events: (await run.fetchHistory()).events };
    },
    pid: async (role) => { await until(() => existsSync(join(root, `${role}.pid`)) && readFileSync(join(root, `${role}.pid`), 'utf8').endsWith('\n'), t); return Number(readFileSync(join(root, `${role}.pid`), 'utf8')); },
    runs: (role) => (existsSync(join(root, `${role}.ran`)) ? readFileSync(join(root, `${role}.ran`), 'utf8').split('\n').filter(Boolean).length : 0),
    instruction: (role) => readFileSync(join(root, `${role}.instruction`), 'utf8'),
    forge: () => JSON.parse(readFileSync(join(at, 'board.json'), 'utf8')),
    alter: (edit) => { const state = JSON.parse(readFileSync(join(at, 'board.json'), 'utf8')); edit(state.repository, state.model, state.writes); writeFileSync(join(at, 'board.json'), JSON.stringify(state)); },
    events: () => (existsSync(streamPath(events)) ? readEvents(events) : []),
    record: (event) => (existsSync(streamPath(events)) ? readEvents(events) : []).filter((each) => each.event === event),
    /** Each closer the admission record holds, as its file holds it: none where admission is open. */
    closers: () => (existsSync(join(at, 'state', 'admission')) ? readdirSync(join(at, 'state', 'admission')).filter((each) => !each.startsWith('.')).map((each) => JSON.parse(readFileSync(join(at, 'state', 'admission', each), 'utf8'))) : []),
  };
}
