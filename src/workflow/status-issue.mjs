// ABOUTME: L2's status issue: the title, body and comment a hold's notice writes, the hold's id
// parsed back from them, and the notice function, phased so that L3 makes every rename it answers,
// which also follows the notice on an issue a closer names and closes the status issues for `resume`.

import { FIXED_LABELS } from '../config/validate.mjs';
import { withoutHome } from '../substrate/home-path.mjs';

import { WRITERS } from './marker.mjs';
import { firstAbove } from './first-above.mjs';

/** The status issue's title (`R-SCHED-20`). */
export const TITLE = 'Rigger closed admission';

/** The line naming a hold's id, which `holdOf` parses back. */
const holdLine = (id) => `Hold: \`${id}\``;

/** What failed in an attempt, as L2's failure names it: a step, the maker, the workspace or the judge. */
const failedPart = (failure) => (failure.step !== undefined ? `step \`${failure.step}\``
  : failure.maker !== undefined ? `maker \`${failure.maker}\`` : failure.judge !== undefined ? `judge \`${failure.judge}\`` : failure.workspace !== undefined ? 'workspace' : 'dispatch');

/**
 * Why admission closed for L2's `hold` answer for one dispatch its provider stopped at a usage
 * limit (`R-FAIL-9`), as the closer records it: the card, the role, the dispatch, the provider, and
 * the time the limit resets, or that it is not known.
 */
export const limitReason = ({ card, role, dispatch, limit: { provider, resetsAt } }) => `card #${card}'s role \`${role}\` was stopped at a usage limit of its provider \`${provider}\`, in dispatch ${dispatch}, and ${resetsAt === undefined ? 'its reset time is not known' : `the limit resets at ${resetsAt}`}`;

/**
 * The status issue's body for hold `id`: its closer's `reason` and `run`, and, where it is opened at
 * the hold, from L2's `hold` answer, the failing card, each attempt's class and what failed, the
 * dispatch ids of the attempts that recorded one, and `admission`, the admission directory's path.
 * A hold one dispatch caused, stopped at a usage limit, names no attempt: its provider, the time the
 * limit resets, or that it is not known, and that dispatch's id stand in their place.
 * Where no `hold` answer is at hand, as at a later trigger, the closer's usage limit `limit` says
 * the same of the limit (`R-SCHED-177`). It names no home directory (`R-SAFE-13`).
 */
export function holdBody({ id, reason, run, hold, admission, limit: linked, trialAt }) {
  const limit = hold?.limit ?? linked;
  const attempts = hold === undefined || limit !== undefined ? [] : [hold.firstFailure, hold.failure];
  const dispatches = (limit === undefined ? attempts : [hold]).map((failure) => failure?.dispatch).filter((dispatch) => dispatch !== undefined);
  const lines = [
    ...(hold === undefined ? [] : [`- Card: #${hold.card}`]),
    ...(limit === undefined ? [] : [`- Provider: ${limit.provider}`, `- Limit resets: ${limit.resetsAt ?? 'not known'}`, `- ${admitsAgain(limit, trialAt)}`]),
    ...attempts.map((failure, at) => `- Attempt ${at + 1}: ${failure.class}, ${failedPart(failure)}`),
    ...(dispatches.length === 0 ? [] : [`- Dispatch ids: ${dispatches.join(', ')}`]),
    `- Run: ${run}`,
    ...(admission === undefined ? [] : [`- Admission record: ${admission}`]),
  ];
  return withoutHome(`${TITLE}: ${reason}\n\n${lines.join('\n')}\n\n${holdLine(id)}\n`);
}

/**
 * When Rigger admits cards again after usage limit `limit` (`R-SCHED-177`, `R-SCHED-178`): at its
 * reset time where its CLI gave one, and otherwise once a trial card's dispatch meets no limit. A
 * trial's refusal with a reset time that leaves a limit with none says when its trial card comes, `trialAt`.
 */
const admitsAgain = ({ provider, resetsAt }, trialAt) => (trialAt !== undefined
  ? `Rigger admits one trial card at ${trialAt}, and admits cards again once that card's dispatch on ${provider} meets no usage limit`
  : resetsAt === undefined
  ? `Rigger admits cards again once a trial card's dispatch on ${provider} meets no usage limit; it admits one an hour after this close, and doubles that wait, up to 24 hours, for each trial the limit refuses`
  : `Rigger admits cards again at ${resetsAt}, when the limit resets`);

/**
 * The comment for hold `id` on a status issue already open (`R-SCHED-25`): its closer's `reason`,
 * the failing `card` where the hold names one, and, for a usage limit `limit`, when Rigger admits
 * cards again, as `admitsAgain` says with `trialAt`. A trial's refused dispatch says so. It names no home directory (`R-SAFE-13`).
 */
export const holdComment = ({ id, reason, card, limit, trialAt }) => withoutHome(`${limit?.trial ? 'Rigger\'s trial card met the usage limit again, so admission stays closed' : 'Rigger closed admission again'}: ${reason}\n\n${card === undefined ? '' : `- Card: #${card}\n`}${limit === undefined ? '' : `- ${admitsAgain(limit, trialAt)}\n`}${card === undefined && limit === undefined ? '' : '\n'}${holdLine(id)}\n`);

/** The comment Rigger leaves on each status issue it closes once usage limits reset (`R-SCHED-180`). */
const RESET = 'Rigger reopened admission: the usage limit that closed it has reset.\n';

/**
 * One printable line saying what `thrown` was, whatever value was thrown, and never itself a
 * throw: an Error's message, a string, a Symbol's description, `null` or `undefined` as written,
 * and otherwise the value's own string. Reading an Error's message, or converting the value, runs
 * code its thrower supplied, which can throw in turn; then the line says only what kind of value
 * was thrown.
 */
export function causeOf(thrown) {
  try {
    const held = thrown instanceof Error ? thrown.message : thrown;
    const said = typeof held === 'string' ? held : typeof held === 'symbol' ? held.toString() : String(held);
    if (said !== '') return said;
  } catch {
    // The value refused to be read or converted; its kind is all that is left to say.
  }
  return `a thrown ${typeof thrown}`;
}

/** `failure`'s `made` mark, or undefined where it has none or reading it throws. */
const madeOf = (failure) => {
  try {
    return failure?.made;
  } catch {
    return undefined;
  }
};

/**
 * Each step a limit's reset left undone of `notice.close`'s answer, its `left` and `unread`, as L3
 * records a failed notice's step: the listing of the labelled issues, then each issue left open.
 */
export const closeFailures = ({ left = [], unread }) => [...(unread === undefined ? [] : [{ step: `read the open issues labelled ${FIXED_LABELS.status}`, why: unread }]), ...left.map(({ issue, why }) => ({ issue, why, step: issue === undefined ? 'close the status issues' : `close the status issue #${issue}` }))];

/** The hold's id the body or comment `text` names, or null where it names none. */
export const holdOf = (text) => /^Hold: `([0-9a-z]+)`$/m.exec(String(text ?? ''))?.[1] ?? null;

/**
 * Where the notice of the holds `ids` stands on an issue L2 read: `closed` where the timeline shows
 * a close after the notice reached it, made while the issue carried the status label `status`;
 * otherwise `reached` where the opening or a comment names one of the holds' ids. `opened` is
 * whether the issue's opening names one, by an account with write access. A comment counts only
 * where an account with write access wrote it and it was never edited. The timeline's order is the
 * order that counts, so a close and a reopen between two reads still count, and a label applied at
 * the opening is carried from it.
 */
function noticeIn(ids, status, opened, timeline) {
  let reached = opened;
  let labelled = false;
  for (const entry of timeline) {
    if (entry.label === status) labelled = entry.kind === 'labeled';
    if (entry.kind === 'comment' && ids.includes(holdOf(entry.body)) && WRITERS.includes(entry.permission) && !entry.edited) reached = true;
    if (entry.kind === 'closed' && reached && labelled) return { closed: true, reached };
  }
  return { closed: false, reached };
}

/**
 * The hold whose notice is the latest on an issue L2 read, counting a comment as `noticeIn` does: the
 * last of `opened`, the hold the opening names by an account with write access, or null, and the
 * comments naming a hold. Null where none names one, or where a close, made while the issue carried
 * the status label `status`, follows that notice.
 */
function latestNotice(status, opened, timeline) {
  let latest = opened;
  let labelled = false;
  for (const entry of timeline) {
    if (entry.label === status) labelled = entry.kind === 'labeled';
    if (entry.kind === 'comment' && holdOf(entry.body) !== null && WRITERS.includes(entry.permission) && !entry.edited) latest = holdOf(entry.body);
    if (entry.kind === 'closed' && labelled) latest = null;
  }
  return latest;
}

/**
 * L2's notice function, over the forge adapter's `reads`, repository `writes`, `board` reads and
 * item writes `items`, placing by `columns` and recording through `sink`. It answers, for one hold's
 * `closer` as L3 listed it, an async generator L3 drives (the architect's placement ruling on
 * #1016): each value it yields is the rename the closer is to take, `{ rename: 'after' | 'issue',
 * number }`, with `beside`, a hold's id, for a silent refusal's. L3 makes it through `admission.mjs`
 * and hands it back unread, as `next(outcome)`, before L2 writes again. L2 holds no admission handle and no callback. Where a rename found its closer
 * gone, L3 ends the call, and L2 writes nothing more. It returns `{ issue }`, the status issue, or
 * `{ failed }`, naming the step it stopped at and the cause, and, where the forge made that step's
 * write, its `made` mark, and any `unrecorded` events where the sink refused them. Where the step was
 * a read of the issue the closer names, or of its timeline or its opener's permission, it also
 * answers `unread`: the issue counts as unreadable, and L3 admits no trial at that trigger.
 *
 * For a closer naming an issue, L3 hands over `state`, the issue's state as it read it, and L2
 * follows the notice there, as `ARCHITECTURE.md`, "Failure model", says: it answers `{ issue,
 * closed: true }` where the notice closed for that hold, for L3 to remove its closer; places the
 * issue in Owner where it is still the notice, first commenting where the notice never reached it;
 * and otherwise finds or opens another, as the hold's steps 2 to 6 do. A `beside-` closer follows
 * the notice of the hold its name records where its own never reached the issue; any other closer
 * follows its own alone. Either comments where no notice it follows reached the issue. A trial's
 * refusal reads the timeline of the issue it picks before L3 attaches it, and, `quiet`, is attached
 * beside the latest notice there with no close after it, naming that notice's hold, with no
 * comment, so no close before it lifts it. `trialAt` is when the trial card a trial's refusal with a reset time leaves is due, for
 * the comment or body to say.
 *
 * The function also carries `close`, `rigger resume`'s third step.
 */
export function statusNotice({ reads, writes, board, items, columns, sink }) {
  const status = FIXED_LABELS.status;
  /** Whether `issue`, as `readIssue` answers it, is open and carries the status label. */
  const isStatus = (issue) => issue !== null && issue.state === 'open' && issue.labels.includes(status);
  async function* notice({ closer, others = [], hold, admission, state, quiet = false, trialAt }) {
    let at;
    // Whether the step that failed read the issue the closer names, so that issue counts as unreadable.
    let reading = false;
    /** Answers `act`'s answer as the step `named`, so that a failure names that step. */
    const step = (named, act) => {
      at = named;
      return act();
    };
    /** The hold `issue`'s opening names, where an account with write access opened it, or null. */
    const opener = async (issue) => (holdOf(issue?.body) !== null && issue.author !== null
      && WRITERS.includes(await step(`read ${issue.author}'s permission`, () => reads.readPermission(issue.author))) ? holdOf(issue.body) : null);
    /**
     * Answers the rename to `rename` `number`, beside the notice of hold `beside` where given, for L3 to
     * make; the outcome L3 hands back failing it fails the call.
     */
    async function* renamed(rename, number, beside = null) {
      const outcome = yield { rename, number, ...(beside !== null && { beside }) };
      at = 'rename the closer';
      if (outcome?.status === 'rejected') throw outcome.reason;
    }
    /**
     * The number of the issue above the after-name's `k` and up to the newest whose body names the
     * hold's id, written by an account with write access, or undefined where none is.
     */
    const scanned = async () => (await firstAbove(Number(closer.after), {
      readNewestNumber: () => step('read the newest number', () => reads.readNewestNumber()),
      readIssue: (number) => step(`read issue #${number}`, () => reads.readIssue(number)),
      readPermission: (author) => step(`read ${author}'s permission`, () => reads.readPermission(author)),
    }, (issue) => holdOf(issue.body) === closer.id))?.number;
    /**
     * How the notice stands on the issue the closer names: `closed`, `notice` once L2 has commented
     * where the notice never reached the open labelled issue, or `gone` where it is no longer the
     * hold's notice.
     */
    const followed = async (number) => {
      if (state === 'none') return 'gone';
      reading = true;
      const issue = await step(`read issue #${number}`, () => reads.readIssue(number));
      if (issue === null) return 'gone';
      const timeline = await step(`read issue #${number}'s timeline`, () => reads.readIssueTimeline(number));
      /** Where the notice of the holds `ids` stands on the issue, as `noticeIn` says. */
      const standing = async (ids) => noticeIn(ids, status, ids.includes(holdOf(issue.body)) && issue.author !== null
        && WRITERS.includes(await step(`read ${issue.author}'s permission`, () => reads.readPermission(issue.author))), timeline);
      // A `beside-` closer, linked without a comment, has as its notice that of the hold its name
      // records, read from the issue alone; one its own notice reached, or any other, has only that,
      // so no close before it counts, and a notice it still owes is made below.
      const own = await standing([closer.id]);
      const { closed, reached } = own.reached || closer.beside === undefined ? own : await standing([closer.id, closer.beside]);
      reading = false;
      if (closed) return 'closed';
      if (!isStatus(issue)) return 'gone';
      if (!reached) await step(`comment on issue #${number}`, () => writes.postIssueComment(number, holdComment({ id: closer.id, reason: closer.reason, card: hold?.card, limit: closer.limit, trialAt })));
      return 'notice';
    };
    try {
      let number = closer.after === undefined ? undefined : await scanned();
      const named = closer.issue === undefined ? undefined : Number(closer.issue);
      const follows = named === undefined ? undefined : await followed(named);
      if (follows === 'closed') return { issue: named, closed: true };
      if (follows === 'notice') number = named;
      else if (number !== undefined) yield* renamed('issue', number);
      else number = yield* written();
      const item = (await step('read the board', () => board.readItems())).find((each) => each.number === number);
      if (item?.column !== columns.owner) {
        const id = item?.id ?? await step(`add issue #${number} to the board`, () => items.addIssue(number));
        await step(`move issue #${number} to Owner`, () => items.moveItem(id, columns.owner));
      }
      return { issue: number };
    } catch (failure) {
      // L2 returns a made write with its mark and any refused events rather than recording it
      // as an undone step. The verb names the side's refusal and only events actually refused.
      const made = madeOf(failure);
      if (made !== undefined) {
        let unrecorded;
        try {
          ({ unrecorded } = failure);
        } catch {
          unrecorded = [{ event: 'events it could not name' }];
        }
        return { failed: { step: at, cause: causeOf(failure), made, ...(unrecorded === undefined ? {} : { unrecorded }) } };
      }
      const failed = { step: at, cause: causeOf(failure) };
      const unread = reading ? { unread: true } : {};
      try {
        sink.emitter({ layer: 'L2' }).emit('notice.failed', { hold: closer.id, ...failed });
      } catch (refusal) {
        // The failure stays the answer, whatever it says was made, and the refused record of it is
        // added to its cause, so neither is lost to the caller.
        return { failed: { ...failed, cause: `${failed.cause}; and the sink refused its notice.failed event: ${causeOf(refusal)}` }, ...unread };
      }
      return { failed, ...unread };
    }

    /** The hold's steps 2 to 5: picks an issue and comments on it, or opens one, answering its number. */
    async function* written() {
      let number;
      for (const other of others) {
        if (isStatus(await step(`read issue #${other}`, () => reads.readIssue(other)))) {
          number = other;
          break;
        }
      }
      number ??= (await step(`read the open issues labelled ${status}`, () => reads.readLabelledIssues(status)))[0];
      if (number !== undefined) {
        // A trial's refusal reads the timeline first; a quiet one is attached beside the latest notice
        // standing there with no close after it, naming its hold, with no comment (`R-SCHED-176`). The
        // reads come before the closer names the issue, so one that fails leaves it naming none.
        const timeline = closer.limit?.trial === true ? await step(`read issue #${number}'s timeline`, () => reads.readIssueTimeline(number)) : undefined;
        const leans = quiet ? latestNotice(status, await opener(await step(`read issue #${number}`, () => reads.readIssue(number))), timeline) : null;
        yield* renamed('issue', number, leans);
        if (leans === null) await step(`comment on issue #${number}`, () => writes.postIssueComment(number, holdComment({ id: closer.id, reason: closer.reason, card: hold?.card, limit: closer.limit, trialAt })));
      } else {
        yield* renamed('after', await step('read the newest number', () => reads.readNewestNumber()));
        number = await step('open the status issue', () => writes.openIssue(TITLE, holdBody({ id: closer.id, reason: closer.reason, run: closer.run, hold, admission, limit: closer.limit, trialAt }), status));
        yield* renamed('issue', number);
      }
      return number;
    }
  }

  /**
   * `rigger resume`'s third step, once it has removed the closers it read: closes each issue in
   * `named`, the numbers the closers' file names gave, and every other open issue carrying the
   * status label. For each, it removes the label where the issue carries it, then closes it. An
   * issue the repository no longer holds, or already closed, takes no write. A read or write refused
   * for one issue leaves it open, and L2 goes on to the next; where its label was already removed,
   * the issue left open says so, since no later read by label finds it. A write the forge made whose record
   * the sink refused, a failure the write side marks `made`, is a write made: L2 goes on as it
   * would had it been recorded, and keeps the failure. Answers `{ closed, left, unrecorded, unread }`:
   * the numbers it closed, each issue left open as `{ issue, why }`, each write made and left
   * unrecorded as `{ issue, write, why }`, `write` being `label` or `close`, and, where the read of
   * the labelled issues was refused, why, in which case only the issues `named` gave were closed.
   * With `reset`, the close a limit's reset makes, each issue is first commented on, saying the limit
   * reset, and an issue in `named` no longer carrying the label is left as it stands.
   */
  notice.close = async (named, { reset = false } = {}) => {
    let labelled = [];
    let unread;
    try {
      labelled = await reads.readLabelledIssues(status);
    } catch (failure) {
      unread = causeOf(failure);
    }
    const closed = [];
    const left = [];
    const unrecorded = [];
    /** Awaits `write`, the write named `kind` for issue `number`, keeping a made write's refused record. */
    const made = async (number, kind, write) => {
      try {
        await write();
      } catch (failure) {
        if (madeOf(failure) === undefined) throw failure;
        unrecorded.push({ issue: number, write: kind, why: causeOf(failure) });
      }
    };
    for (const number of [...new Set([...named, ...labelled])]) {
      let unlabelled = false;
      try {
        const issue = await reads.readIssue(number);
        if (issue === null || issue.state === 'closed') continue;
        // A reset closes the issues the status label marks: an issue a closer named whose label was
        // since removed is no longer one, and only `rigger resume` closes it (`R-SCHED-180`).
        if (reset && !issue.labels.includes(status)) continue;
        if (reset) await made(number, 'comment', () => writes.postIssueComment(number, RESET));
        if (issue.labels.includes(status)) {
          await made(number, 'label', () => writes.removeIssueLabel(number, status));
          unlabelled = true;
        }
        await made(number, 'close', () => writes.closeIssue(number));
        closed.push(number);
      } catch (failure) {
        left.push({ issue: number, why: causeOf(failure), ...(unlabelled && { unlabelled }) });
      }
    }
    return { closed, left, unrecorded, ...(unread === undefined ? {} : { unread }) };
  };
  return notice;
}
