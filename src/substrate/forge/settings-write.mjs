// ABOUTME: The forge adapter's settings-write side: the gate's environment, its deployment-branch
// policies, variable and secret, and the rulesets and Actions event policies setup-gate writes, each
// sent through the settings-write runner and its answer sorted. Only the CLI's setup-gate verb reaches it.

import { EVENT_REFUSED } from '../process.mjs';
import { GATE_APP_ID, GATE_APP_PRIVATE_KEY, settingsRequest, settingsWriteRunner } from './runners.mjs';

/**
 * The status `gh` printed for a request that failed, by how each command prints one: `gh api` as
 * `(HTTP nnn)` on stderr, and `gh secret set` as go-gh's `HTTP nnn:` after the step that failed
 * (gh 2.105.0, `pkg/cmd/secret/set/set.go`, and go-gh 2.17.0, `pkg/api/errors.go`).
 */
const API_STATUS = /\(HTTP (\d{3})\)/;
const KEY_READ_STATUS = /^failed to fetch public key: HTTP (\d{3})\b/;
const SECRET_STATUS = /^failed to set secret "[^"\n]*": HTTP (\d{3})\b/;

/**
 * How a write that did not succeed is sorted ("What the owner provisions", "What each write
 * answers"), by the status `gh` printed, whether or not L0's timeout then ended the call: refused
 * on a 4xx, with the status and the forge's reason; unconfirmed on any other status; and
 * unconfirmed with no answer where `gh` showed no status for the write. `gh secret set` sends no
 * write where its read of the public key fails, so a status for that read is a refusal whatever it is.
 */
function unsuccessful(said, secret) {
  const printed = (pattern) => {
    const line = said.stderr.split('\n').find((each) => pattern.test(each));
    return line === undefined ? {} : { status: Number(pattern.exec(line)[1]), reason: line };
  };
  const keyRead = secret ? printed(KEY_READ_STATUS) : {};
  if (keyRead.status) return { outcome: 'refused', ...keyRead };
  const { status, reason } = printed(secret ? SECRET_STATUS : API_STATUS);
  if (!status) return { outcome: 'unconfirmed' };
  return status >= 400 && status < 500 ? { outcome: 'refused', status, reason } : { outcome: 'unconfirmed', status };
}

/**
 * The writes of the gate's settings on `board.repo`, each sent with `emitter` and `timeout` as the
 * other sides send theirs; `send` stands in for the runner's spawn in tests. Each answers one of
 * `{ outcome: 'confirmed', answer }`, `{ outcome: 'refused', status, reason }` or
 * `{ outcome: 'unconfirmed', status }`, `status` absent where none came back. A command that never
 * started rejects with the process adapter's `NOT_STARTED` failure. Where the sink refused an event
 * of the call, the `EVENT_REFUSED` failure carries that sort as `answer`, and is marked `made` where
 * it is confirmed.
 */
export function settingsWriteSide(board, { send, emitter, timeout } = {}) {
  const via = { repo: board.repo, send, emitter, timeout };
  /** The confirmed answer of `name`: the forge's JSON, null where it printed none, and for a creation one holding its id. */
  const confirmed = (name, said, creates) => {
    let answer = null;
    try {
      if (said.stdout.trim() !== '') answer = JSON.parse(said.stdout);
    } catch {
      throw Object.assign(new Error(`${name} on ${board.repo}: the forge made the write, and gh answered no JSON`), { made: { answer: null } });
    }
    if (creates && !(Number.isSafeInteger(answer?.id) && answer.id > 0)) {
      throw Object.assign(new Error(`${name} on ${board.repo}: the forge made the write, and gh answered no ${creates} id`), { made: { answer } });
    }
    return { outcome: 'confirmed', answer };
  };
  /** Records `settings.created` for a confirmed creation, answering the event unrecorded where the sink refused it. */
  const created = (kind, answer) => {
    const fields = { kind, id: answer.answer.id };
    try {
      emitter.emit('settings.created', fields);
      return null;
    } catch (cause) {
      return { event: 'settings.created', ...fields, cause };
    }
  };
  /** Sends the write `name`, `args` with `input` on standard input, and sorts its answer; `creates` names what a creation makes. */
  const write = async (name, args, input, creates) => {
    const secret = args[0] === 'secret';
    const sort = (said) => (said.status === 0 && !said.timedOut ? (secret ? { outcome: 'confirmed', answer: null } : confirmed(name, said, creates)) : unsuccessful(said, secret));
    let answer;
    try {
      answer = sort(await settingsWriteRunner(args, { ...via, input }));
    } catch (failure) {
      if (failure?.code !== EVENT_REFUSED || failure.result === undefined) throw failure;
      const { exit, timedOut, stdout, stderr } = failure.result;
      try {
        failure.answer = sort({ status: exit, timedOut, stdout: String(stdout), stderr: String(stderr) });
      } catch (refusal) {
        failure.made = refusal.made;
        failure.message = `${refusal.message}; ${failure.message}`;
        throw failure;
      }
      if (failure.answer.outcome !== 'confirmed') throw failure;
      failure.made = { answer: failure.answer.answer };
      const unrecorded = creates ? created(creates, failure.answer) : null;
      if (unrecorded) {
        failure.unrecorded.push(unrecorded);
        failure.message += `\nsettings.created ${JSON.stringify({ kind: unrecorded.kind, id: unrecorded.id })} went unrecorded: ${unrecorded.cause.message}`;
      }
      throw failure;
    }
    const unrecorded = creates && answer.outcome === 'confirmed' ? created(creates, answer) : null;
    if (unrecorded) {
      const { event, cause, ...fields } = unrecorded;
      throw Object.assign(new Error(`the sink refused L0's ${event} ${JSON.stringify(fields)}, so it went unrecorded: ${cause.message}`, { cause }), {
        code: EVENT_REFUSED, unrecorded: [unrecorded], made: { answer: answer.answer }, answer,
      });
    }
    return answer;
  };
  /** Sends the `gh api` write `method` on `path`, with `body` as its JSON. */
  const api = (name, method, path, body, creates) => write(name, settingsRequest(board.repo, method, path), body === undefined ? undefined : JSON.stringify(body), creates);
  return {
    /** Creates or updates `gate`, with `deploymentBranchPolicy` as its mode where given, never letting admins bypass it. */
    writeEnvironment: (deploymentBranchPolicy) => api('writeEnvironment', 'PUT', 'environments/gate', { can_admins_bypass: false, deployment_branch_policy: deploymentBranchPolicy }),
    /** Adds a deployment-branch policy admitting the branch `name` to `gate`. */
    addBranchPolicy: (name) => api('addBranchPolicy', 'POST', 'environments/gate/deployment-branch-policies', { name, type: 'branch' }),
    /** Removes the deployment-branch policy `id` from `gate`. */
    removeBranchPolicy: (id) => api('removeBranchPolicy', 'DELETE', `environments/gate/deployment-branch-policies/${id}`),
    /** Creates the variable `GATE_APP_ID` in `gate`, holding `value`. */
    createVariable: (value) => api('createVariable', 'POST', 'environments/gate/variables', { name: GATE_APP_ID, value }),
    /** Sets the variable `GATE_APP_ID` in `gate` to `value`. */
    updateVariable: (value) => api('updateVariable', 'PATCH', `environments/gate/variables/${GATE_APP_ID}`, { name: GATE_APP_ID, value }),
    /** Writes `key` as the secret `GATE_APP_PRIVATE_KEY` in `gate`, handing it to `gh secret set` on standard input alone. */
    writeKey: (key) => write('writeKey', ['secret', 'set', GATE_APP_PRIVATE_KEY, '--env', 'gate', '--repo', board.repo], key),
    /** Creates the ruleset `ruleset`, recording `settings.created` with the id the forge answers. */
    createRuleset: (ruleset) => api('createRuleset', 'POST', 'rulesets', ruleset, 'ruleset'),
    /** Changes the ruleset `id` to `ruleset`. */
    changeRuleset: (id, ruleset) => api('changeRuleset', 'PUT', `rulesets/${id}`, ruleset),
    /** Creates the Actions event policy `policy`, recording `settings.created` with the id the forge answers. */
    createPolicy: (policy) => api('createPolicy', 'POST', 'actions/policies', policy, 'policy'),
    /** Changes the Actions event policy `id` to `policy`. */
    changePolicy: (id, policy) => api('changePolicy', 'PUT', `actions/policies/${id}`, policy),
  };
}
