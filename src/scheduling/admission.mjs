// ABOUTME: L3's admission record, one immutable file per closer in `.rigger/admission/`: the one
// module that reads it, closes it, opens it and removes its closers on `resume`, recording each change.

import * as nodeFs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { printable as escaped } from '../substrate/printable.mjs';

/** The kinds of closer, each by the word its file's name starts with. */
const KINDS = ['owner', 'hold'];

/** An id: a non-empty run of `0`-`9` and `a`-`z`, holding no `-` and no `.`. */
const ID = /^[0-9a-z]+$/;

/**
 * A closer's name, by its kind; a hold's may carry the number after `after-`, 0 for a repository
 * that held no issue or pull request, or the positive number after `issue-`, which `beside-` and a
 * hold's id may follow.
 */
const OWNER = /^owner-([0-9a-z]+)\.json$/;
const HOLD = /^hold-([0-9a-z]+)(?:-after-(0|[1-9][0-9]*)|-issue-([1-9][0-9]*)(?:-beside-([0-9a-z]+))?)?\.json$/;

/** The admission directory inside state directory `directory`. */
export const admissionPath = (directory) => join(directory, 'admission');

/** The failures admission built itself, so a caller tells them from a value of the same shape another layer threw. */
const built = new WeakSet();
const own = (failure) => {
  built.add(failure);
  return failure;
};

/** Whether `value` is a failure admission built, read from admission's own record of them and never from `value`. */
export const admissions = (value) => built.has(value);

/** A fresh id, random enough that no other closer or temporary file has had it. */
const randomId = () => randomBytes(16).toString('hex');

/**
 * What a closer's name says of it, or undefined where the name is of no closer form. A hold's
 * number is the string of digits its name writes, so a number of any length reads back exactly; a
 * `beside-` name also says `beside`, the id of the hold whose notice on its issue stands for its own.
 */
function parseName(name) {
  const owner = OWNER.exec(name);
  if (owner) return { kind: 'owner', id: owner[1] };
  const hold = HOLD.exec(name);
  if (!hold) return undefined;
  return { kind: 'hold', id: hold[1], ...(hold[2] !== undefined && { after: hold[2] }), ...(hold[3] !== undefined && { issue: hold[3] }), ...(hold[4] !== undefined && { beside: hold[4] }) };
}

/** The first wait for a trial after a usage limit with no reset time, and the longest (`R-SCHED-181`). */
const HOUR = 3_600_000;
const LONGEST = 24 * HOUR;

/** Whether `limit` is a usage limit's as a hold records it: a provider, and a reset time and a trial's mark where given. */
const isLimit = (limit) => typeof limit === 'object' && limit !== null && typeof limit.provider === 'string' && limit.provider !== ''
  && (limit.resetsAt === undefined || Number.isFinite(Date.parse(limit.resetsAt))) && [undefined, true].includes(limit.trial);

/** Whether `content` is a closer's: an object with a non-empty reason and run, and a finite time. */
const isContent = (content) => typeof content === 'object' && content !== null && !Array.isArray(content)
  && typeof content.reason === 'string' && content.reason !== ''
  && typeof content.time === 'number' && Number.isFinite(content.time)
  && typeof content.run === 'string' && content.run !== '';

/** Whether `content` is a closer's whose limit, where it records one, is a usage limit's. */
const isCloser = (content) => isContent(content) && (content.limit === undefined || isLimit(content.limit));

/**
 * The key of a card's close for a hold of one cause, a usage limit's or two failures', so that a
 * limit's reset lifts only its own closer (`R-FAIL-8`, `R-SCHED-176`).
 */
export const heldAs = (card, limit) => `${card}:${limit === undefined ? 'failures' : 'limit'}`;

/**
 * Whether `closer` doubles its provider's wait among `closers` (`R-SCHED-181`): a trial's refusal
 * with no reset time, after an earlier closer of its provider's with none, so the earliest never does.
 */
const doubles = ({ id, time, limit }, closers) => limit?.trial === true && limit.resetsAt === undefined
  && closers.some((other) => other.id !== id && other.limit?.provider === limit.provider && other.limit.resetsAt === undefined && other.time <= time);

/**
 * Whether `closer` is a trial's refusal that doubles the wait after another of its provider's among
 * `closers` that did, whose notice then links it to the status issue without a comment (`R-SCHED-176`).
 */
export const refusedAgain = (closer, closers) => doubles(closer, closers) && closers.some((other) => other.id !== closer.id
  && other.limit?.provider === closer.limit.provider && other.time <= closer.time && doubles(other, closers));

/** When the wait of `its`, one provider's closers with no reset time, has run: an hour, doubled for each that doubles it, never more than 24 hours, from the latest. */
const waited = (its) => Math.max(...its.map(({ time }) => time)) + Math.min(HOUR * 2 ** its.filter((closer) => doubles(closer, its)).length, LONGEST);

/**
 * When the trial card is due that a trial's refusal with a reset time leaves, for `closer`'s notice
 * among `closers` (`R-SCHED-177`): the latest of each reset time and each provider's wait. A closer
 * after that refusal says it too, so a limit that moves the trial past the time its notice named says
 * the later. Undefined where `closer` and `closers` hold no such refusal, and where no limit with no
 * reset time is left to hold admission past the reset times.
 */
export function trialAt(closer, closers) {
  const all = [closer, ...closers.filter(({ id }) => id !== closer.id)];
  const undated = all.filter(({ limit }) => limit?.resetsAt === undefined);
  const refused = all.filter(({ limit }) => limit?.trial === true && limit.resetsAt !== undefined);
  if (!refused.some(({ time }) => time <= closer.time) || undated.length === 0 || undated.some(({ limit }) => limit === undefined)) return undefined;
  const ends = all.filter(({ limit }) => limit.resetsAt !== undefined).map(({ limit }) => Date.parse(limit.resetsAt));
  for (const provider of new Set(undated.map(({ limit }) => limit.provider))) ends.push(waited(undated.filter(({ limit }) => limit.provider === provider)));
  return new Date(Math.max(...ends)).toISOString();
}

/**
 * What admission's `closers` answer at `time` after a usage limit ("Admission after a usage limit"):
 * `reset`, each limit's closer whose reset time has passed; and `due`, whether a trial is, every
 * closer left being a limit's with no reset time and each provider's wait having run, as `waited`
 * gives it. `providers` names those providers.
 */
export function limitsAt(closers, time) {
  const reset = closers.filter(({ limit }) => limit?.resetsAt !== undefined && time >= Date.parse(limit.resetsAt));
  const left = closers.filter((closer) => !reset.includes(closer));
  const providers = [...new Set(left.map(({ limit }) => limit?.provider))];
  if (left.length === 0 || left.some(({ limit }) => limit === undefined || limit.resetsAt !== undefined)) return { reset, due: false, providers };
  const due = providers.every((provider) => time >= waited(left.filter(({ limit }) => limit.provider === provider)));
  return { reset, due, providers };
}

/**
 * One printable line for `thrown`, whatever value was thrown, never itself a throw: an Error's
 * message, a string, a Symbol's description, or the value's own string, and otherwise the kind of
 * value thrown. It stands apart from `causeOf` in `src/workflow/status-issue.mjs` because this
 * module is in the gate's import closure (as `.github/scripts/gate-closure.mjs` measures it), which that one is not.
 */
const printable = (thrown) => {
  try {
    const held = thrown instanceof Error ? thrown.message : thrown;
    const said = typeof held === 'string' ? held : typeof held === 'symbol' ? held.toString() : String(held);
    if (said !== '') return said;
  } catch {
    // The value refused to be read or converted; its kind is all that is left to say.
  }
  return `a thrown ${typeof thrown}`;
};

/**
 * A failure's code where it has one, so an answer names the cause, and otherwise its printable
 * line, whatever was thrown.
 */
const causeOf = (error) => {
  try {
    if (typeof error?.code === 'string') return error.code;
  } catch {
    // A value whose code cannot be read is said as `printable` says it.
  }
  return printable(error);
};

/**
 * The admission module over state directory `directory`, as its caller resolved it. `fs` is the
 * `node:fs` calls it makes, each replaceable so a test can inject what the file system will not
 * give on demand.
 *
 * `read` is synchronous, so that `take` can list inside its synchronous claim.
 */
export function admission({ directory, run, now, sink, ids = randomId, fs = nodeFs }) {
  const dir = admissionPath(directory);
  const emitter = sink.emitter({ layer: 'L3' });

  /** Records `event` after its write, a refusal failing the call and naming the event. */
  function record(event, fields) {
    try {
      emitter.emit(event, fields);
    } catch (cause) {
      // The sink's refusal is converted once, so a refusal that answers differently a second time is said as it first was.
      const why = printable(cause);
      throw new Error(`admission changed at ${fields.name}, and the sink refused its ${event} event: ${why}`, { cause: new Error(why) });
    }
  }

  /** The admission directory's entries, or why it cannot be listed as a directory. */
  function list() {
    try {
      if (!fs.lstatSync(dir).isDirectory()) return { failed: 'not a directory' };
      return { entries: fs.readdirSync(dir, { withFileTypes: true }) };
    } catch (error) {
      if (error.code === 'ENOENT') return { entries: [] };
      return { failed: causeOf(error) };
    }
  }

  /** A closer file's content, opened without following a link, or `gone` where it vanished. */
  function contentOf(path) {
    let fd;
    try {
      fd = fs.openSync(path, nodeFs.constants.O_RDONLY | nodeFs.constants.O_NOFOLLOW);
    } catch (error) {
      if (error.code === 'ENOENT') return { gone: true };
      return { failed: causeOf(error) };
    }
    try {
      if (!fs.fstatSync(fd).isFile()) return { failed: 'not a regular file' };
      return { content: JSON.parse(fs.readFileSync(fd, 'utf8')) };
    } catch (error) {
      return { failed: causeOf(error) };
    } finally {
      fs.closeSync(fd);
    }
  }

  /**
   * Whether admission is open, closed naming every closer, or unreadable naming every entry it
   * could not read. A name starting with `.` is no closer and is never opened. A closer listed and
   * gone at its read sends the read back to list again, so the answer comes from one listing
   * every name of which it read, and a closer renamed between the two is never read as open.
   */
  function read() {
    for (;;) {
      const listing = list();
      if (listing.failed) return { state: 'unreadable', unreadable: [{ path: dir, cause: listing.failed }], closers: [] };
      const closers = [];
      const unreadable = [];
      let vanished = false;
      for (const entry of listing.entries) {
        if (entry.name.startsWith('.')) continue;
        const path = join(dir, entry.name);
        const named = parseName(entry.name);
        if (!named) { unreadable.push({ path, cause: 'no closer form' }); continue; }
        if (!entry.isFile()) { unreadable.push({ path, cause: 'not a regular file' }); continue; }
        const found = contentOf(path);
        if (found.gone) { vanished = true; break; }
        if (found.failed || !isCloser(found.content)) { unreadable.push({ path, cause: found.failed ?? 'no reason, time or run' }); continue; }
        const { reason, time, run: by } = found.content;
        closers.push({ name: entry.name, path, ...named, reason, time, run: by });
        if (found.content.limit !== undefined) closers.at(-1).limit = found.content.limit;
      }
      if (vanished) continue;
      if (unreadable.length > 0) return { state: 'unreadable', unreadable, closers };
      return closers.length === 0 ? { state: 'open' } : { state: 'closed', closers };
    }
  }

  /** The admission directory, made where it is absent, refused where it is not one. */
  function directoryToWrite() {
    try {
      fs.mkdirSync(dir, { recursive: true });
      if (!fs.lstatSync(dir).isDirectory()) throw Object.assign(new Error('not a directory'), { code: 'ENOTDIR' });
    } catch (error) {
      throw new Error(`admission cannot close through ${dir}: ${causeOf(error)}`, { cause: error });
    }
  }

  /**
   * The name of a closer present that carries `id`, under any name form, or undefined. Only the
   * closers present can be checked; a removed closer's id rests on the id source (K39 D4).
   */
  function carrying(id) {
    const listing = list();
    if (listing.failed) throw new Error(`admission cannot list ${dir}: ${listing.failed}`);
    return listing.entries.map((entry) => entry.name).find((name) => parseName(name)?.id === id);
  }

  /**
   * Whether the closer holding `text` stands at `path`, as one read finds it: true; false where
   * nothing is there, or another's closer is; or, where the read failed, `{ failed }`, its cause.
   */
  function standsAt(path, text) {
    try {
      const { gone, failed, content } = contentOf(path);
      return failed === undefined ? !gone && JSON.stringify(content) === text : { failed };
    } catch (error) {
      return { failed: causeOf(error) };
    }
  }

  /**
   * Closes admission as `kind` for `reason`: writes a temporary file of its own, links its closer
   * to it, and removes the temporary file, so the closer is then the file's only name. It records
   * one `admission.close` event. A temporary file left after the link is named in the answer and
   * the event, and the close still stands. An id a present closer already carries is refused, and
   * no other id is drawn.
   *
   * A link whose call failed proves nothing, so the closer's name is read once: a closer found there
   * is saved, one not there is not, and where that read fails too the close rejects with a failure
   * of admission's own marked `unknown`. Where the sink refuses the event of a saved closer, the
   * close rejects with a failure of admission's own carrying that closer as `closed`.
   */
  async function close({ kind, reason, limit, card }) {
    if (!KINDS.includes(kind)) throw new Error(`admission closes only as owner or hold, not as ${JSON.stringify(kind)}`);
    // The trial's card meeting a limit it tries ends the trial; it is a refusal of that limit only
    // where a closer of the limit still stands, so none after the owner reopened admission (`R-SCHED-181`).
    const answers = limit !== undefined && held !== undefined && held.card === card && held.providers.includes(limit.provider);
    if (answers) held = undefined;
    const met = answers && (read().closers ?? []).some((each) => each.limit?.provider === limit.provider);
    const content = { reason, time: now(), run };
    if (limit !== undefined) content.limit = { provider: limit.provider, ...(limit.resetsAt && { resetsAt: limit.resetsAt }), ...(met && { trial: true }) };
    if (!isContent(content)) throw new Error(`admission cannot record the closer ${JSON.stringify(content)}: it needs a reason, a time and a run`);
    const id = ids();
    if (typeof id !== 'string' || !ID.test(id)) throw new Error(`admission was handed the id ${JSON.stringify(id)}, which is not a run of 0-9 and a-z`);
    directoryToWrite();
    const carrier = carrying(id);
    if (carrier) throw new Error(`admission was handed the id ${id}, which the closer ${join(dir, carrier)} already carries`);
    const name = `${kind}-${id}.json`;
    const path = join(dir, name);
    const temporary = join(dir, `.tmp-${id}`);
    const text = JSON.stringify(content);
    let fd;
    try {
      fd = fs.openSync(temporary, 'wx');
    } catch (error) {
      throw new Error(`admission cannot write ${temporary}: ${causeOf(error)}`, { cause: error });
    }
    let at = temporary;
    let refused;
    try {
      try { fs.writeFileSync(fd, text); } finally { fs.closeSync(fd); }
      at = path;
      fs.linkSync(temporary, path);
    } catch (error) {
      refused = error;
    }
    let leftover;
    try {
      fs.unlinkSync(temporary);
    } catch {
      if (standsAt(temporary, text) !== false) leftover = temporary;
    }
    if (refused !== undefined) {
      // Before the link was tried there was no closer to find.
      const stands = at === path && standsAt(path, text);
      if (stands.failed !== undefined) throw own(Object.assign(new Error(`admission cannot tell whether it closed at ${path}: its link failed (${causeOf(refused)}), and so did reading it (${stands.failed})`, { cause: refused }), { unknown: true }));
      if (!stands) throw new Error(`admission cannot close at ${at}: ${causeOf(refused)}`, { cause: refused });
    }
    try {
      record('admission.close', { kind, id, name, reason, ...(leftover && { leftover }) });
    } catch (refusal) {
      throw own(Object.assign(refusal, { closed: { name, path, kind, id, ...content, ...(leftover && { leftover }) } }));
    }
    return { name, path, kind, id, ...content, ...(leftover && { leftover }) };
  }

  /** Removes `name` from the directory: true where it removed it, false where it was already gone. */
  function remove(name) {
    try {
      fs.unlinkSync(join(dir, name));
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  }

  /**
   * Opens admission by one hold closer's name: removes exactly that closer and records one
   * `admission.open` event. A name that is no hold closer's is refused, so no opening lifts the
   * owner's `pause`. An entry under that name that is no readable closer, a directory, a link or a
   * file that does not parse, is refused and left in place, as `resume` leaves an unreadable
   * admission. A closer already gone answers so, and records nothing, since nothing changed. Where
   * the close of status issue `issue` reopened it, the event names that issue as what raised it. A
   * removal whose event the sink refused rejects carrying what it removed as `opened` (`R-RECORD-9`).
   */
  async function open(name, { issue, reset } = {}) {
    const named = parseName(name);
    if (named?.kind !== 'hold') throw new Error(`admission opens only by a hold closer's name, not ${JSON.stringify(name)}`);
    const path = join(dir, name);
    const found = contentOf(path);
    if (found.gone) return { name, ...named, alreadyGone: true };
    if (found.failed || !isContent(found.content)) {
      throw new Error(`admission opens only a readable closer, and ${path} is not one (${found.failed ?? 'no reason, time or run'}), so it removes nothing`);
    }
    if (!remove(name)) return { name, ...named, alreadyGone: true };
    const opened = { name, ...named, alreadyGone: false };
    try {
      record('admission.open', { kind: named.kind, id: named.id, name, ...(reset ? { by: 'reset' } : issue === undefined ? { by: 'opening' } : { by: 'issue', issue }) });
    } catch (refusal) {
      throw own(Object.assign(refusal, { opened }));
    }
    return opened;
  }

  /**
   * Renames the hold closer `name` to attach where its notice can be, as L2's notice answered:
   * `rename` is `after`, `issue` or `beside`, and `number` the number the new name carries beside the hold's
   * id, which may be 0 after `after` alone. Answers `{ name }`, the new name, and records one `admission.rename` event; or `{ gone }`
   * where the closer was gone, recording nothing.
   */
  function rename(name, { rename: to, number, beside }) {
    const named = parseName(name);
    if (named?.kind !== 'hold' || !['after', 'issue'].includes(to) || !Number.isSafeInteger(number) || number < (to === 'after' ? 0 : 1)
      || (beside !== undefined && (to !== 'issue' || !ID.test(beside)))) {
      throw new Error(`admission renames only a hold closer to after or issue a number, beside a hold's id only after issue, not ${JSON.stringify(name)} to ${JSON.stringify({ to, number, beside })}`);
    }
    const renamed = `hold-${named.id}-${to}-${number}${beside === undefined ? '' : `-beside-${beside}`}.json`;
    try {
      fs.renameSync(join(dir, name), join(dir, renamed));
    } catch (error) {
      if (error.code === 'ENOENT') return { gone: true };
      throw new Error(`admission cannot rename ${join(dir, name)}: ${causeOf(error)}`, { cause: error });
    }
    try {
      record('admission.rename', { kind: 'hold', id: named.id, from: name, to: renamed, name: renamed });
    } catch (refusal) {
      // The rename was made: L3's own failure names where the closer now is, the refusal its cause.
      throw own(Object.assign(new Error(`admission renamed ${name} to ${renamed}, and its record was refused: ${printable(refusal)}`, { cause: refusal }), { renamed }));
    }
    return { name: renamed };
  }

  /** The names in the directory now carrying hold id `id`. */
  function holdNames(id) {
    const listing = list();
    if (listing.failed) throw new Error(`admission cannot list ${dir}: ${listing.failed}`);
    return listing.entries.map((entry) => entry.name).filter((name) => {
      const named = parseName(name);
      return named?.kind === 'hold' && named.id === id;
    });
  }

  /**
   * Removes `closer`, a hold's under whatever name its id now carries, adding to `removed` each name
   * this call unlinked, so that a failure partway still leaves every removal it made named.
   */
  function removeCloser(closer, removed) {
    if (remove(closer.name)) removed.push(closer.name);
    if (closer.kind !== 'hold') return;
    for (let names = holdNames(closer.id); names.length > 0; names = holdNames(closer.id)) {
      for (const name of names) if (remove(name)) removed.push(name);
    }
  }

  /**
   * The names now carrying the ids of `closers`, which a `resume` that failed partway left: a hold
   * renamed since its listing is named as it now is. Where the directory cannot be listed, the
   * names as listed.
   */
  function leftOf(closers) {
    const listing = list();
    if (listing.failed) return closers.map(({ name }) => name);
    const ids = new Set(closers.map(({ kind, id }) => `${kind}-${id}`));
    return listing.entries.map((entry) => entry.name).filter((name) => {
      const named = parseName(name);
      return named && ids.has(`${named.kind}-${named.id}`);
    });
  }

  /**
   * `resume`'s removal: where every closer reads, removes each closer it read, a hold's under
   * whatever name its id then carries, and records one `admission.open` event raised by `resume`
   * for each name it unlinked, so two names carrying one hold's id are two events. A closer already
   * gone counts as removed, with no event. Where any closer is unreadable, it removes nothing and
   * rejects naming each, carrying as `unreadable` the entries `read` answered, unescaped. Where a
   * removal fails partway, it rejects naming the failure and each closer left, carrying as `removed`
   * every closer it removed. A refused removal record is returned as `unrecorded` after the removals.
   */
  async function resume() {
    const answer = read();
    if (answer.state === 'unreadable') {
      const { unreadable } = answer;
      throw own(Object.assign(new Error(`admission cannot be read, so resume removes nothing: ${unreadable.map(({ path, cause }) => `${path} (${cause})`).join(', ')}`), { unreadable }));
    }
    const closers = answer.closers ?? [];
    const unlinked = new Set();
    const removed = [];
    const gone = [];
    const unrecorded = [];
    /** One event for each name in `names`, the kind and id its name carries, after its unlink. */
    const recordEach = (names) => {
      for (const name of names) {
        unlinked.add(name);
        const { kind, id } = parseName(name);
        try {
          record('admission.open', { kind, id, name, by: 'resume' });
        } catch (refusal) {
          const why = escaped(printable(refusal));
          unrecorded.push({ name, why });
        }
      }
    };
    for (const [index, closer] of closers.entries()) {
      const names = [];
      try {
        removeCloser(closer, names);
      } catch (cause) {
        // The closers removed before this one, and this one where any of its names went, stay named.
        const done = names.length > 0 ? [...removed, closer] : [...removed];
        recordEach(names);
        const why = printable(cause);
        const said = `resume left ${leftOf(closers.slice(index)).join(', ')}: ${why}`;
        throw own(Object.assign(new Error(said, { cause: new Error(why) }), { removed: done, unrecorded }));
      }
      recordEach(names);
      if (names.length > 0 || unlinked.has(closer.name)) removed.push(closer);
      else gone.push(closer);
    }
    return { removed, gone, unrecorded };
  }

  /** The trial this handle holds in memory, the card it admitted and the providers it tries, or none (`D11`). */
  let held;

  /**
   * The engine's trial after a usage limit ("Admission after a usage limit"): `admit` holds one for
   * `card`, trying `providers`; `trial` answers it; `endTrial` ends it where `card` holds it, as the
   * release of its claim does. `close` ends it where its card's dispatch met a limit it tries, and
   * marks that closer a trial's where a closer of that limit still stands.
   */
  const trial = () => held;
  const admit = (card, providers) => { held = { card, providers }; };
  const endTrial = (card) => { if (held?.card === card) held = undefined; };

  /**
   * Opens admission by each hold closer of `closers` as their limits reset, as `open` does, each
   * event naming the reset. Answers `opened`, each closer this call removed, its record refused or
   * not, and `failed`, each opening's failure, one failing leaving the others to be tried.
   */
  async function reset(closers) {
    const opened = [];
    const failed = [];
    for (const { name } of closers) {
      try {
        const answer = await open(name, { reset: true });
        if (!answer.alreadyGone) opened.push(answer);
      } catch (failure) {
        if (admissions(failure) && failure.opened !== undefined) opened.push(failure.opened);
        failed.push(failure);
      }
    }
    return { opened, failed };
  }

  /**
   * A dispatch of `card` on `provider`, started at `started`, that exited within its time and met no
   * usage limit (`R-SCHED-178`): removes each closer of that provider's limits linked by then, as
   * `reset` does, and ends a trial it answers. Where admission cannot be read, it removes nothing,
   * and rejects naming each entry that could not be read, as `resume` does.
   */
  async function unlimited({ provider, started, card }) {
    if (held?.providers.includes(provider)) endTrial(card);
    const { closers = [], unreadable } = read();
    if (unreadable !== undefined) {
      throw own(Object.assign(new Error(`admission cannot be read, so the provider \`${provider}\`'s limits are left: ${unreadable.map(({ path, cause }) => `${path} (${cause})`).join(', ')}`), { unreadable }));
    }
    return reset(closers.filter(({ limit, time }) => limit?.provider === provider && time < started));
  }

  return { read, close, open, resume, rename, trial, admit, endTrial, reset, unlimited };
}
