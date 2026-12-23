// ABOUTME: The forge adapter's App side: asks GitHub to create the gate App, signs the App's token and
// reads its installation, each through the App runner, and composes the manifest and the pages the run names.

import { createPrivateKey, sign } from 'node:crypto';

import { EVENT_REFUSED, NOT_STARTED } from '../process.mjs';
import { ownerKind } from './read.mjs';
import { FORGE_TIMEOUT, appRunner } from './runners.mjs';

/** The reasons for a refusal the side recognises, each a `message` GitHub sends ("A refusal's reason"). */
const REASONS = ['Not Found'];

/** The failure the side builds for a call: the kind of request, `curl`'s exit and GitHub's status alone ("Where each secret goes"). */
function failed(kind, { exit, status, late, unsent }) {
  if (unsent) return new Error(`the ${kind} request was never sent, as curl did not start`, { cause: unsent });
  const answered = late ? 'no answer by its deadline' : status === undefined ? 'no HTTP status' : `HTTP status ${status}`;
  return new Error(`the ${kind} request ended with curl's exit ${exit} and ${answered}`);
}

/** The JSON object `body` holds, or null where it holds none. */
function parsed(body) {
  try {
    const value = JSON.parse(body);
    return value !== null && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

/** The events the sink refused for a call, as they go beside its answer. */
const beside = ({ unrecorded }) => unrecorded && { unrecorded };

/** `value` as JSON in base64url, one part of a token. */
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** A token for the App `id`, signed with its `key` at `now`, issued 60 seconds before and expiring 540 after ("The App's token"). */
function token(id, key, now) {
  const at = Math.floor(now / 1000);
  const signed = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: at - 60, exp: at + 540, iss: id })}`;
  return `${signed}.${sign('sha256', Buffer.from(signed), key).toString('base64url')}`;
}

/**
 * The App side, timing each call on `clock`, the clock the verb times its hour by. `send` stands in for
 * the runner's spawn in tests, and `emitter` records each call's `call.end`, as for every runner.
 */
export function appSide({ clock, send, emitter }) {
  /**
   * Sends `kind` with `values`, by `until`, the end of the verb's hour, and reads its result by "Each
   * call's deadline": `{ exit, status, whole, body }` for an answer, `{ exit, late }` or `{ exit }` for
   * none, and `{ unsent }` where `curl` never started. Events the sink refused are beside it as `unrecorded`.
   */
  const call = async (kind, values, until) => {
    const started = clock.now();
    const deadline = Math.min(started + FORGE_TIMEOUT, until);
    let result, unrecorded;
    try {
      result = await appRunner(kind, values, { send, emitter, timeout: deadline - started });
    } catch (failure) {
      const never = failure?.code === NOT_STARTED ? failure : failure?.cause?.code === NOT_STARTED ? failure.cause : undefined;
      if (failure?.code !== EVENT_REFUSED && !never) throw failure;
      ({ unrecorded } = failure);
      if (never) return { unsent: never, unrecorded };
      result = { status: failure.result.exit, stdout: String(failure.result.stdout) };
    }
    const line = /\n(\d{3})$/.exec(result.stdout);
    const read = clock.now() >= deadline ? { late: true } : !line || line[1] === '000' ? {}
      : { status: Number(line[1]), whole: result.status === 0, body: result.stdout.slice(0, line.index) };
    return { exit: result.status, ...read, unrecorded };
  };

  /** What the request to create the App hands the verb, for its read result `said`. */
  function created(said) {
    const failure = failed('conversion', said);
    if (said.unsent) return { outcome: 'unsent', failure };
    if (said.status >= 400 && said.status < 500) {
      const reason = said.whole && REASONS.find((each) => each === parsed(said.body)?.message);
      return { outcome: 'refused', status: said.status, ...(reason ? { reason } : { withheld: true }), failure };
    }
    if (!(said.status >= 200 && said.status < 300)) return { outcome: 'unconfirmed', ...(said.status && { status: said.status }), failure };
    if (!said.whole) return { outcome: 'confirmed', app: {}, failure };
    const answer = parsed(said.body);
    const kind = ownerKind(answer?.owner?.type);
    const login = answer?.owner?.login;
    const app = {
      ...(Number.isSafeInteger(answer?.id) && answer.id > 0 && { id: answer.id }),
      ...(typeof answer?.slug === 'string' && answer.slug !== '' && { slug: answer.slug }),
      ...(kind && typeof login === 'string' && login !== '' && { owner: { login, kind } }),
    };
    let key;
    try {
      key = typeof answer?.pem === 'string' && createPrivateKey(answer.pem) && answer.pem;
    } catch {
      key = undefined;
    }
    return Object.keys(app).length === 3 && key ? { outcome: 'confirmed', app: { ...app, key } } : { outcome: 'confirmed', app, failure };
  }

  return {
    /** Asks GitHub to create the App from the confirmation's `code`, by `until`, and hands the verb its answer. */
    async create(code, until) {
      const said = await call('conversion', { code }, until);
      return { ...created(said), ...beside(said) };
    },
    /**
     * Reads whether the App `id` is installed on `owner`/`name`, with a token signed with `key` for this
     * read, by `until`, and hands the verb `installed`, `none` or `refused` ("Waiting for the installation").
     */
    async installed({ id, key, owner, name }, until) {
      const said = await call('installation', { owner, name, token: token(id, key, clock.now()) }, until);
      if (said.status === undefined || (said.status >= 400 && said.status !== 404)) return { outcome: 'refused', failure: failed('installation', said), ...beside(said) };
      return { outcome: said.status === 200 && said.whole && parsed(said.body)?.app_id === id ? 'installed' : 'none', ...beside(said) };
    },
  };
}

/**
 * The manifest the browser posts ("What the browser asks GitHub for"): `name`, the repository's `page`, and
 * the `receiver`'s address for the confirmation, with `R-GATE-40`'s permissions, no events, not public,
 * and an inactive webhook to an address under `.invalid`.
 */
export const manifest = ({ page, receiver, name }) => ({
  name, url: page, default_permissions: { statuses: 'write', metadata: 'read' }, public: false,
  hook_attributes: { url: 'https://rigger.invalid/hook', active: false }, redirect_url: receiver,
});

/** The page listing the Apps of `owner`, a `{ login, kind }` in `readVisibility`'s terms. */
const settings = ({ login, kind }) => (kind === 'organization' ? `https://github.com/organizations/${login}/settings/apps` : 'https://github.com/settings/apps');

/** The address the manifest's form posts to, and the pages the run names ("The pages the run names"). */
export const pages = {
  form: (owner) => `${settings(owner)}/new`,
  install: (slug) => `https://github.com/apps/${slug}/installations/new`,
  remove: (slug, owner) => `${settings(owner)}/${slug}/advanced`,
  list: settings,
};
