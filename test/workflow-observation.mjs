// ABOUTME: Observe one Service execution through group death or a dispatch heartbeat timeout.
import assert from 'node:assert/strict';
import { turn } from './process-fixtures.mjs';

function pinned({ namespace, handle }) {
  const { workflowId, firstExecutionRunId: runId } = handle;
  assert.ok(namespace && workflowId && runId, 'the observation needs the original execution');
  return { namespace, execution: { workflowId, runId } };
}

// The SDK adds a cancellation listener for each RPC. Give each call its
// own signal and detach it from the observation once the call settles.
async function read(connection, signal, request) {
  signal.throwIfAborted();
  const rpc = new AbortController();
  const cancel = () => rpc.abort();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    return await connection.withAbortSignal(rpc.signal, request);
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

/** Wait only on the original execution. A continuation closes that execution too. */
export async function closesAfter(options, pids, what, alive, threshold) {
  const { connection, signal } = options;
  const run = pinned(options);
  const observing = new AbortController();
  const stop = () => observing.abort(signal.reason);
  const live = () => pids.some(alive);
  let witnessed = threshold === undefined;
  let ended;
  const disposed = new Error('process observation complete');

  async function watchClose() {
    let nextPageToken;
    do {
      const request = { ...run, nextPageToken, waitNewEvent: true, historyEventFilterType: 2 };
      let page;
      try {
        page = await read(connection, observing.signal, () => connection.workflowService.getWorkflowExecutionHistory(request));
      } catch (error) {
        if (observing.signal.reason === disposed && error.code === 1 && error.details === 'Cancelled on client') return;
        throw error;
      }
      if (page.history.events.length) {
        assert.ok(!live(), `${what}: the run closed while a process of its groups still ran`);
        return;
      }
      nextPageToken = page.nextPageToken;
    } while (!observing.signal.aborted && nextPageToken?.length);
    if (!observing.signal.aborted) assert.fail(`${what}: close observation ended without a close event`);
  }

  async function watchProcesses() {
    while (!observing.signal.aborted) {
      // Timestamp before probing. A slow probe or observer drain cannot
      // turn a sample taken before the threshold into a positive witness.
      const at = Date.now();
      if (!live()) {
        ended = Date.now();
        observing.abort(disposed);
        return;
      }
      if (at > threshold) witnessed = true;
      await turn(observing);
    }
  }

  signal.throwIfAborted();
  if (!live()) {
    assert.ok(witnessed, `${what}: no live member observed beyond the heartbeat timeout`);
    return Date.now();
  }
  signal.addEventListener('abort', stop, { once: true });
  try {
    const results = await Promise.allSettled([watchClose(), watchProcesses()].map(async task => {
      try { await task; } catch (error) { observing.abort(error); throw error; }
    }));
    const errors = results.filter(r => r.status === 'rejected').map(r => r.reason);
    if (errors.length > 1) throw new AggregateError(errors, `${what}: close and process observations failed`);
    if (errors.length) throw errors[0];
    signal.throwIfAborted();
    assert.ok(witnessed, `${what}: no live member observed beyond the heartbeat timeout`);
    return ended;
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

/** Select the intended role's schedule and confirm its timeout before relay recovery. */
export async function heartbeatEnded(options, target, heartbeat) {
  const { connection, signal } = options;
  const run = pinned(options);
  const service = connection.workflowService;
  let nextPageToken;
  let scheduled;
  do {
    const page = await read(connection, signal, () =>
      service.getWorkflowExecutionHistory({ ...run, waitNewEvent: true, nextPageToken }));
    signal.throwIfAborted();
    for (const event of page.history.events) {
      scheduled ??= target([event]);
      const timeout = event.activityTaskTimedOutEventAttributes;
      if (scheduled !== undefined && timeout && String(timeout.scheduledEventId) === String(scheduled)) {
        assert.equal(timeout.failure?.timeoutFailureInfo?.timeoutType, heartbeat, 'expected a heartbeat timeout');
        const raw = await read(connection, signal, () => service.describeWorkflowExecution(run));
        signal.throwIfAborted();
        assert.ok(!raw.pendingActivities.some(({ activityType }) => activityType.name === 'dispatchRole'),
          'a dispatchRole is still pending after the heartbeat timeout');
        return;
      }
    }
    nextPageToken = page.nextPageToken;
  } while (nextPageToken?.length);
  assert.fail('run closed without the expected heartbeat timeout');
}
