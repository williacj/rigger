// ABOUTME: The forge adapter's repository-write side: merges, issue and PR comments, labels,
// and issue opening and closing, sent through its own runner. Only L2 reaches it.

import { firstLine, readRunner, repositoryWriteRunner } from './runners.mjs';
import { carried, written } from './write-made.mjs';
import { sameLabel } from '../../config/validate.mjs';

/**
 * The HTTP status and message `gh api` printed for a refused write. Where no body gives the status,
 * it is the one `gh` writes after the message, and never one the message itself names.
 */
function refusal(said) {
  let body;
  try { body = JSON.parse(said.stdout); } catch { /* gh can fail before receiving an HTTP body. */ }
  body ??= {};
  return { status: Number(body.status ?? [...(said.stderr ?? '').matchAll(/\(HTTP (\d+)\)/g)].at(-1)?.[1]), message: typeof body.message === 'string' ? body.message : firstLine(said) };
}

/** What a refusal says of a required check, by the cause it is. */
const CHECK_STATES = { 'is failing': 'failing', 'is pending': 'pending', 'is expected': 'no record', 'was not set by the expected GitHub app': 'set by another app' };

const CHECK_STATE = Object.keys(CHECK_STATES).join('|');

/** What stands for a letter in the copy L0 reads: `\w` matches it, and no word a pattern below looks for holds it. */
const LETTER = '_';

/**
 * The copy of `message` every pattern below reads, so that they need know only ASCII letters, spaces
 * and line feeds: a letter, an accent or a digit of any other script stands there as `LETTER`, which
 * makes no word a pattern looks for, each line break as a line feed, and any other space as a space.
 * Each stands at its own index, so a name is taken from `message` itself.
 */
const readable = (message) => message.replace(/\r\n/g, ' \n').replace(/[\v\f\r\u0085\u2028\u2029]/g, '\n').replace(/[^\S\n]/g, ' ')
  .replace(/(?!\p{ASCII})[\p{L}\p{M}\p{N}]/gu, (letter) => LETTER.repeat(letter.length));

/**
 * Each whole quoted name of a line, and a quote left open once `LETTER` stands for each of those. An
 * apostrophe is no quote, after a word or after a quoted name.
 */
const QUOTED = /"[^"]*"|`[^`]*`|“[^”]*”|‘[^’]*’|(?<![\w"`”’)])'[^']*'/g;
const UNCLOSED = /["`“‘]|(?<![\w)])'/;

/**
 * A whole sentence on a required check that starts its line or follows a full stop there. A check's
 * name holds no double quote, so a sentence ends with its own state, whatever stands after it.
 */
const CHECK = new RegExp(`(?:^ *|(?<=\\. +))Required status check "([^"\\n]+)" (${CHECK_STATE})\\.(?=\\s|$)`, 'dgm');

/**
 * Every check a refusal names, in order, each with its `cause` and `context`, whatever else the
 * refusal says (`R-SCHED-171`). None is named where the text beside the sentences leaves a quote
 * open on its line, since a sentence may then stand inside a name.
 */
function checksNamed(message) {
  const words = readable(message);
  const beside = words.replace(CHECK, '\n').split('\n');
  if (beside.some((text) => UNCLOSED.test(text.replace(QUOTED, LETTER)))) return [];
  return [...words.matchAll(CHECK)].map(({ 2: state, indices: [, name] }) => ({ cause: CHECK_STATES[state], context: message.slice(...name) }));
}

/**
 * The causes L0 names from a refusal's own words, in the order it looks for them, but for a check's.
 * One that passes without a person is named only by a whole sentence that starts the message, before
 * any name somebody chose.
 */
const CAUSES = [
  ['head moved', /^(?:gh: )?Head branch was modified(?=\.|\s*$)/],
  ['conflict', /^(?:gh: )?Pull Request has merge conflicts(?=\.|\s*$)/],
  ['base modified', /^(?:gh: )?Base branch was modified(?=\.|\s*$)/],
  ['behind', /\bbranch is (?:out of date|behind)\b/i],
  ['method', /\bmerge (?:commits?|methods?)\b.*\bnot allowed\b/i],
  ['already merged', /\balready merged\b/i],
  ['closed', /\bpull request is closed\b/i],
  ['unknown', /^(?:gh: )?(?:the )?(?:pull request(?:'s)? )?mergeab(?:ility|le)(?: state)?(?: is)? unknown(?=\.|\s*$)/i],
];

/**
 * A refusal's own words: all before its first quote, since what the forge quotes is a name somebody
 * chose, which may hold line breaks and quotes. A quote stands for the rest, so a sentence cut there
 * never reads as a whole one.
 */
const ownWords = (message) => readable(message).replace(/(?:["`“‘]|(?<!\w)')[^]*/, '"');

/**
 * The cause the merge API's `message` names, whatever status refused it, or null where L0 has no name
 * for it. A check it names comes before any other cause: the first gives `cause` and `context`, and
 * `checks` holds them all. Where the refusal holds a sentence on a check and L0 reads none, it names
 * no cause, so no weaker one hides that check.
 */
function mergeRefusal(message) {
  const checks = checksNamed(message);
  if (checks.length > 0) return { ...checks[0], checks };
  if (readable(message).includes('Required status check "')) return null;
  const words = ownWords(message);
  const cause = CAUSES.find(([, pattern]) => pattern.test(words))?.[0];
  return cause === undefined ? null : { cause };
}

/**
 * The merge API's answer of `status` and `message` as a refusal, or null where it is a failure of the
 * call: any status but a 4xx, a 408, a 429, or a message L0 has no name for that holds the words
 * "rate limit" outside a quoted name. `said` is the forge's message unchanged, or its status where
 * the message is empty. `cause` is the one L0 names, and absent where it has no name for it. `reason`
 * is for people to read: that cause, or else `said` on one line, which no code may compare.
 */
function refusedMerge(status, message) {
  if (!(status >= 400 && status < 500) || [408, 429].includes(status)) return null;
  const named = mergeRefusal(message);
  if (named === null && /\brate limit\b/i.test(ownWords(message))) return null;
  const said = message.trim() === '' ? `HTTP ${status}` : message;
  return { outcome: 'refused', reason: named?.cause ?? said.replace(/\s+/g, ' ').trim(), ...named, said };
}

/** The read gives a pull request's state and head before a merge. */
async function pullOf(board, number, via) {
  if (!Number.isInteger(number) || number < 1) throw new Error(`pull request #${number} is not a pull request number`);
  const said = await readRunner(['api', `repos/${board.repo}/pulls/${number}`, '-X', 'GET'], via);
  if (said.status !== 0) throw new Error(`reading pull request #${number} failed: ${firstLine(said)}`);
  return JSON.parse(said.stdout);
}

/**
 * Name an issue write's target and reason, keeping transport and event-refusal codes, and an event
 * refusal's result, unrecorded events and mark.
 */
async function issueWrite(operation, kind, number, write) {
  const named = `${operation} on ${kind} #${number} failed: `;
  try {
    return await write();
  } catch (error) {
    if (error.message.startsWith(named)) throw error;
    throw carried(new Error(`${named}${error.message}`, { cause: error }), error);
  }
}

export function repositoryWriteSide(board, { send, emitter, timeout } = {}) {
  const via = { send, emitter, timeout };
  /** The parsed answer of an issue write's call `said`, where it exited 0 within its timeout. */
  const issueAnswer = (said) => {
    if (said.status !== 0 || said.timedOut) throw new Error(firstLine(said));
    return JSON.parse(said.stdout);
  };
  /**
   * Sends the issue write `args` and answers what `accept` makes of its parsed answer. A refused
   * event on the call is marked made where that check passes or marks its own refusal made.
   */
  const sendIssue = async (args, accept = (answer) => answer) => {
    const check = (said) => accept(issueAnswer(said));
    return check(await written(repositoryWriteRunner(args, via), check));
  };
  const postIssue = (number, endpoint, value, operation, kind = 'issue') => issueWrite(operation, kind, number, async () => {
    if (!Number.isSafeInteger(number) || number < 1) throw new Error(`${operation} on ${kind} #${number} failed: not an ${kind} number`);
    const args = ['api', `repos/${board.repo}/issues/${number}/${endpoint}`, '-X', 'POST', '-f', value];
    // The error names its operation here, so `issueWrite` passes it on as it stands, whatever gh said.
    const posted = (said) => {
      if (said.status !== 0 || said.timedOut) throw new Error(`${operation} on ${kind} #${number} failed: ${firstLine(said)}`);
      return JSON.parse(said.stdout);
    };
    return posted(await written(repositoryWriteRunner(args, via), posted));
  });
  return {
    /**
     * Merge by merge commit only at `expectedHead`, or answer why the forge refused it. A refusal
     * the merge call itself met carries the forge's words, `said`, as `refusedMerge` gives them.
     */
    mergePullRequest: async (number, expectedHead) => {
      if (!/^[0-9a-f]{40}$/.test(expectedHead ?? '')) throw new Error('mergePullRequest requires an expected head SHA');
      const pull = await pullOf(board, number, via);
      if (pull.head?.sha !== expectedHead) return { outcome: 'refused', reason: 'head moved' };
      if (!pull.merged && pull.state !== 'open') return { outcome: 'refused', reason: 'closed' };
      if (!pull.merged && pull.mergeable === null) return { outcome: 'refused', reason: 'unknown' };
      if (!pull.merged && pull.mergeable === false) return { outcome: 'refused', reason: 'conflict' };
      const args = ['api', `repos/${board.repo}/pulls/${number}/merge`, '-X', 'PUT', '-f', `sha=${expectedHead}`, '-f', 'merge_method=merge'];
      const merged = (made) => {
        if (made.status !== 0 || made.timedOut) throw new Error(firstLine(made));
        const body = JSON.parse(made.stdout);
        if (body.merged !== true) throw new Error(`mergePullRequest #${number} answered merged ${body.merged}`);
        return { outcome: pull.merged ? 'already merged' : 'merged', sha: body.sha };
      };
      const said = await written(repositoryWriteRunner(args, via), merged);
      if (said.timedOut) throw new Error(`mergePullRequest #${number} failed: ${firstLine(said)}`);
      if (said.status === 0) {
        const body = JSON.parse(said.stdout);
        if (body.merged === true) return { outcome: pull.merged ? 'already merged' : 'merged', sha: body.sha };
      }
      const { status, message } = refusal(said);
      const refused = refusedMerge(status, message);
      if (refused !== null) return refused;
      throw new Error(`mergePullRequest #${number} failed: ${Number.isFinite(status) ? `HTTP ${status} ` : ''}${message}`);
    },
    /** Post `body` on a pull request, refusing an issue number that is not a pull request. */
    postComment: (number, body) => issueWrite('postComment', 'pull request', number, async () => {
      if (!Number.isSafeInteger(number) || number < 1) throw new Error(`postComment on pull request #${number} failed: not a pull request number`);
      const confirmed = await readRunner(['api', `repos/${board.repo}/pulls/${number}`, '-X', 'GET'], via);
      if (confirmed.status !== 0 || confirmed.timedOut) throw new Error(`postComment on pull request #${number} failed: the forge did not confirm a pull request: ${firstLine(confirmed)}`);
      let pull;
      try { pull = JSON.parse(confirmed.stdout); } catch { /* An unreadable response cannot confirm a PR. */ }
      if (typeof pull?.head?.sha !== 'string' || !/^[0-9a-f]{40}$/.test(pull.head.sha)) throw new Error(`postComment on pull request #${number} failed: the forge did not confirm a pull request`);
      return postIssue(number, 'comments', `body=${body}`, 'postComment', 'pull request');
    }),
    /** Append `body` to an issue, including the issue behind a pull request. */
    postIssueComment: (number, body) => postIssue(number, 'comments', `body=${body}`, 'postIssueComment'),
    /** Add one label without replacing the issue's existing labels. */
    addIssueLabel: async (number, label) => {
      if (typeof label !== 'string' || label.length === 0) throw new Error(`addIssueLabel on issue #${number} failed: requires one label name`);
      return postIssue(number, 'labels', `labels[]=${label}`, 'addIssueLabel');
    },
    /** Open one issue with all its labels in the same request, and return its issue number. */
    openIssue: async (title, body, ...labels) => issueWrite('openIssue', 'repository', board.repo, async () => {
      if (typeof title !== 'string' || !title || typeof body !== 'string' || !body || labels.length === 0 || labels.some((label) => typeof label !== 'string' || !label)) {
        throw new Error('requires a title, body and one or more label names');
      }
      const args = ['api', `repos/${board.repo}/issues`, '-X', 'POST', '-f', `title=${title}`, '-f', `body=${body}`, ...labels.flatMap((label) => ['-f', `labels[]=${label}`])];
      return sendIssue(args, (opened) => {
        if (!Number.isSafeInteger(opened?.number) || opened.number < 1) throw new Error('openIssue answered no issue number');
        const missing = labels.filter((name) => !Array.isArray(opened.labels) || !opened.labels.some((held) => sameLabel(held?.name, name)));
        if (missing.length > 0) {
          throw Object.assign(new Error(`openIssue created issue #${opened.number} without label ${missing.join(', ')}`), { made: { answer: opened.number } });
        }
        return opened.number;
      });
    }),
    /** Close one issue. */
    closeIssue: (number) => issueWrite('closeIssue', 'issue', number, async () => {
      if (!Number.isSafeInteger(number) || number < 1) throw new Error('not an issue number');
      return sendIssue(['api', `repos/${board.repo}/issues/${number}`, '-X', 'PATCH', '-f', 'state=closed']);
    }),
    /** Remove one label from one issue. */
    removeIssueLabel: (number, label) => issueWrite('removeIssueLabel', 'issue', number, async () => {
      if (!Number.isSafeInteger(number) || number < 1) throw new Error('not an issue number');
      if (typeof label !== 'string' || !label) throw new Error('requires one label name');
      return sendIssue(['api', `repos/${board.repo}/issues/${number}/labels/${encodeURIComponent(label)}`, '-X', 'DELETE']);
    }),
  };
}
