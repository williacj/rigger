// ABOUTME: L1's record of the process group each running dispatch holds, one file in the state
// directory, including signs a settled dispatch leaves for the next start to resolve.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { atExit } from '../substrate/process.mjs';
import { writeWhole } from '../substrate/standard-error.mjs';
import { withoutUserinfo } from '../substrate/userinfo.mjs';
import { processSigns } from '../substrate/process.mjs';
import { isAbsolute, join } from 'node:path';

const RECORD = 'groups.json';
const written = new Map();
const failedWrites = new Map();
/** The signs each write that settles a dispatch would have left where the record refused it, by the entry as the record then held it. */
const refusedSettles = new Map();
const asHeld = (directory, entry) => `${directory}\n${JSON.stringify(entry)}`;

/**
 * L1's memory of each dispatch, command of a role's preparation and group ending it has under way,
 * from its start until it settles (`holding` and `passing` in `src/execution/run.mjs`). Each names the
 * `directory` of its record and, once it has a group, its `entry`; `view` answers that entry with the
 * signs that stand, where a failed read of the dispatch may not yet; and `exit` is its step on Rigger's own exit.
 */
export const holds = new Set();

/** Whether `one` and `other` are the entry of one dispatch's group: the system can give an emptied group's id to a later dispatch's. */
export const sameEntry = (one, other) => one.group === other.group && one.dispatch === other.dispatch;

/**
 * `entries`, the record in `directory`'s, as L1's memory has their signs: an entry a dispatch still
 * holds carries the signs that stand alone, whatever failed read or process the record names, and one
 * the record refused to settle those its settling would have left, for as long as the record holds it unchanged.
 */
export function viewed(directory, entries) {
  const live = [...holds].filter((hold) => hold.directory === directory && hold.entry !== undefined && hold.view !== undefined);
  const held = (entry) => live.find((hold) => sameEntry(hold.entry, entry));
  return [...entries.map((entry) => held(entry)?.view(entry) ?? { ...entry, ...refusedSettles.get(asHeld(directory, entry)) }),
    ...live.filter((hold) => !entries.some((entry) => sameEntry(hold.entry, entry))).map((hold) => hold.view(hold.entry))];
}

/** The record's file, inside the state directory the caller names. */
export const recordPath = (directory) => join(directory, RECORD);

/** The file a write of the record in `directory` fills before it renames it over the record. */
export const partialPath = (directory) => `${recordPath(directory)}.partial`;

/**
 * Every entry the record in `directory` holds, or none where there is no record. A record whose
 * content is not a list of entries fails whole, naming its file, so nothing acts on part of it.
 */
export const readGroups = (directory) => readEntries(recordPath(directory));

/** Reads an unfinished write without removing or replacing it. */
export const readPartial = (directory) => readEntries(partialPath(directory));

/**
 * Validates a whole record before any entry reaches a caller, each command line it holds read with
 * no address's user information (`R-SAFE-1`).
 */
function readEntries(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  let entries;
  try {
    entries = JSON.parse(text, (key, value) => (key === 'cmd' && typeof value === 'string' ? withoutUserinfo(value) : value));
  } catch (cause) {
    throw new Error(`L1's record of process groups ${path} cannot be read as entries: ${cause.message}`, { cause });
  }
  const unreadable = Array.isArray(entries) ? entries.find((entry) => !isEntry(entry)) : entries;
  if (!Array.isArray(entries) || unreadable !== undefined) {
    throw new Error(`L1's record of process groups ${path} cannot be read as entries: it holds ${JSON.stringify(unreadable)}`);
  }
  return entries;
}

/**
 * Whether `entry` names a group a dispatch can hold, the start of its leader, the dispatch's
 * directory by an absolute path where it has one, with its device and inode as decimal strings
 * where it has them, its scratch directory as `scratch`, an absolute `path` with its device and
 * inode likewise, where it has one, its tracked processes as `tracked` where it has any, what its
 * group is known by once its command has returned as `members`, each likewise by pid and start, whether a
 * read or a signal has shown that the group's id has left the dispatch as `vacated`, the
 * attempt at its card it was made for as `attemptId`, a string, where its caller named one, and a
 * dispatch the record can hold. No group
 * Rigger creates has an id of 1 or less, and L0 signals a group by its id negated, so 1, 0 or a
 * negative id would reach launchd, the caller's own group, or every process.
 */
const isEntry = (entry) => typeof entry === 'object' && entry !== null
  && Number.isSafeInteger(entry.group) && entry.group > 1
  && Number.isSafeInteger(entry.started)
  && (entry.workspace === undefined || (typeof entry.workspace === 'string' && isAbsolute(entry.workspace)))
  && [entry.device, entry.inode].every(isDecimal)
  && (entry.scratch === undefined || (typeof entry.scratch === 'object' && entry.scratch !== null && typeof entry.scratch.path === 'string' && isAbsolute(entry.scratch.path) && [entry.scratch.device, entry.scratch.inode].every(isDecimal)))
  && [entry.tracked, entry.members].every((named) => named === undefined || (Array.isArray(named) && named.every(isTracked)))
  && [entry.settled, entry.vacated].every((mark) => mark === undefined || typeof mark === 'boolean')
  && (entry.unended === undefined || (Array.isArray(entry.unended) && entry.unended.every(isUnended)))
  && (entry.unread === undefined || (Array.isArray(entry.unread) && entry.unread.every(isUnread)))
  && (entry.attemptId === undefined || (typeof entry.attemptId === 'string' && entry.attemptId !== ''))
  && holdsDispatch(entry.dispatch, entry.card);

/**
 * Whether `each` names a tracked process by a pid L0 may signal and its start time. A pid of 1 or
 * less would reach launchd, the caller's own group, or every process, as a group's id would.
 */
const isTracked = (each) => typeof each === 'object' && each !== null && Number.isSafeInteger(each.pid) && each.pid > 1 && Number.isSafeInteger(each.started);

/** Whether `field` is absent or a decimal string, as a device or an inode is recorded. */
const isDecimal = (field) => field === undefined || (typeof field === 'string' && /^\d+$/.test(field));

/**
 * Whether the record can hold dispatch `id` of `card`: an id is a string that is not empty, and a
 * card is an issue number, where there is one. L1 asks before it starts a dispatch, because an
 * entry the record would refuse on its next read would refuse every later dispatch and start.
 */
export const holdsDispatch = (id, card) => typeof id === 'string' && id !== ''
  && (card === undefined || (Number.isSafeInteger(card) && card > 0));

/**
 * Replaces the record in `directory` with `entries`.
 *
 * The whole record is written beside it and renamed over it, so a reader finds it as it was
 * before the write or as it is after, never part of one: a rename within one directory replaces
 * the name in one step (POSIX `rename`). A writer stopped before the rename leaves the partial
 * file beside the record. A start reads it before reaping and replaces it with its kept entries. Nothing
 * is flushed to the disk, as in L5's stream: what this buys is surviving the engine's death, not
 * the machine's.
 */
export function writeGroups(directory, entries, options = {}) {
  try {
    mkdirSync(directory, { recursive: true });
    const partial = partialPath(directory);
    const text = JSON.stringify(entries);
    writeFileSync(partial, text);
    renameSync(partial, recordPath(directory));
    written.set(directory, JSON.parse(text));
  } catch (cause) {
    const before = new Set((written.get(directory) ?? []).filter(isEntry).flatMap(processesOf).map(keyOf));
    const failures = failedWrites.get(directory) ?? [];
    for (const entry of entries.filter(isEntry)) {
      const processes = processesOf(entry).filter((each) => !before.has(keyOf(each)));
      if (processes.length > 0) failures.push({ entry, processes, reason: cause.message, options });
    }
    if (failures.length > 0) failedWrites.set(directory, failures);
    throw cause;
  }
}

/** The identities a record names, including its group leader. */
const processesOf = (entry) => [{ pid: entry.group, started: entry.started }, ...(entry.tracked ?? []), ...(entry.unended ?? [])];
const keyOf = ({ pid, started }) => `${pid}:${started}`;

/** A failed write remains a sign until L0's successful whole-table read shows its omitted processes gone. */
export function failedWriteSigns(directory, options = {}) {
  const failures = failedWrites.get(directory) ?? [];
  for (const failure of failures) failure.processes = processSigns(failure.processes, { ...failure.options, ...options }).unended;
  const standing = failures.filter(({ processes }) => processes.length > 0);
  if (standing.length === 0) failedWrites.delete(directory);
  else failedWrites.set(directory, standing);
  return standing.map(({ reason }) => ({ kind: 'write', path: recordPath(directory), reason }));
}

/**
 * Why the record in `directory` cannot show ended every process of the entries `names` takes, or
 * nothing where it can: one of them is unsettled or holds a sign that stands, or a failed write left
 * out a process of one. A record that cannot be read throws, since it may hold one.
 */
export function entriesHeld(directory, names, options = {}) {
  failedWriteSigns(directory, options);
  const failed = failedWrites.get(directory)?.find(({ entry }) => names(entry));
  if (failed !== undefined) return `L1's record of process groups could not be written with a process of the dispatch, which still stands: ${failed.reason}`;
  const entries = readGroups(directory).filter(names);
  if (entries.some(({ settled }) => settled !== true)) return "L1's record of process groups holds an entry for it that is not settled";
  // One a dispatch still holds is not settled, so these are of dispatches that have, whose signs all stand.
  const signs = entrySigns(entries.map((entry) => ({ ...entry, unended: entry.unended?.length > 0 ? processSigns(entry.unended, options).unended : [] })));
  return signs.length === 0 ? undefined : `signs of its processes stand: ${JSON.stringify(signs)}`;
}

/**
 * Why L1 cannot show dispatch `dispatch`, whose scratch directory's real path is `scratch`, ended with its
 * processes gone, or nothing where it can, by the entries of the record in `directory` that name the
 * dispatch or that directory (`entriesHeld`).
 */
export function dispatchHeld(directory, { dispatch, scratch }, options = {}) {
  return entriesHeld(directory, (entry) => entry.dispatch === dispatch || entry.scratch?.path === scratch, options);
}

/** Adds `entry` to the record in `directory`. */
export const addGroup = (directory, entry) => writeGroups(directory, [...readGroups(directory), entry]);

/** Whether `entry` is `group`'s, and of the dispatch of `held` where the caller names that entry. */
const isOf = (entry, group, held) => entry.group === group && (held === undefined || sameEntry(entry, held));

/** Names the tracked processes `added` in the entry of `group`, or in `held` alone where named, in the record in `directory`, after those it names. */
export const addTracked = (directory, group, added, { held, ...options } = {}) => writeGroups(directory, readGroups(directory).map((entry) => (isOf(entry, group, held) ? { ...entry, tracked: [...(entry.tracked ?? []), ...added] } : entry)), options);

/** Signs held by entries, in L3's reporting vocabulary. */
export const entrySigns = (entries) => entries.flatMap((entry) => [
  ...(entry.unended ?? []).map(({ pid, name, cmd }) => ({ kind: 'unended', pid, name, cmd })),
  ...(entry.unread ?? []).map(({ kind, reason, ...identity }) => ({ kind: 'read', reason, ...(kind === 'dispatch' ? { dispatch: entry.dispatch } : kind === 'group' ? { group: identity.group } : { directory: identity.directory }) })),
]);

/** The refusal whose command a sign kept from starting. */
export const SIGN_STOPPED = 'SIGN_STOPPED';

/** A refusal distinct from an environment failure; L3 counts no attempt for it. */
export const signFailure = (signs) => Object.assign(new Error(`signs of an earlier dispatch's process: ${JSON.stringify(signs)}`), { code: SIGN_STOPPED, signs });

/** What `sign`, a failed read, could not read: the dispatch, its group or one of its directories. */
export const partOf = ({ kind, group, directory }) => `${kind}:${group ?? directory ?? ''}`;
const processOf = ({ pid }) => `process:${pid}`;

/**
 * The signs of `entry` once its dispatch, which wrote those `wrote` names, has `unended` and `unread`
 * instead. Any other sign the record holds stands beside them.
 */
export const signsOf = (entry, wrote, { unended = [], unread = [] }) => {
  const beside = (kept = [], own, key) => [...new Map([...kept.filter((sign) => !wrote.has(key(sign))), ...own].map((sign) => [key(sign), sign])).values()];
  return { unended: beside(entry.unended, unended, processOf), unread: beside(entry.unread, unread, partOf) };
};

/**
 * Writes `fields` over those of `held`'s entry in the record in `directory`, adding the entry where the
 * record holds none. An empty list leaves the entry without that field, and any other field stays.
 * Given `wrote`, the signs the entry's dispatch wrote before, `fields` replaces those signs alone,
 * and `wrote` then names what they hold. What `held` says of the group, `vacated` and `members`, goes in with every write.
 */
export function keepEntry(directory, held, fields, { wrote, ...options } = {}) {
  const entries = readGroups(directory);
  const at = entries.findIndex((entry) => sameEntry(entry, held));
  const before = { ...(at < 0 ? held : entries[at]), ...(held.vacated === true ? { vacated: true } : {}), ...(held.members === undefined ? {} : { members: held.members }) };
  const kept = Object.fromEntries(Object.entries({ ...before, ...fields, ...(wrote === undefined ? {} : signsOf(before, wrote, fields)) }).filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0)));
  for (const sign of fields.unended ?? []) wrote?.add(processOf(sign));
  for (const sign of fields.unread ?? []) wrote?.add(partOf(sign));
  if (at < 0) entries.push(kept);
  else if (JSON.stringify(entries[at]) === JSON.stringify(kept)) return;
  else entries[at] = kept;
  writeGroups(directory, entries, options);
}

/** Marks `entry`, whose group's id has left the dispatch, so in memory and at once in the record in `directory`, whatever ends the step that learned it. */
export function markVacated(directory, entry, options) {
  entry.vacated = true;
  try { keepEntry(directory, entry, {}, options); } catch { /* The next write of the entry carries the mark. */ }
}

/**
 * Settles the entry of `group`, or `held` alone where named, in the record in `directory`: marked
 * `settled` with its `unended` and `unread` signs beside any other the record holds, or gone where
 * there is none. A failed read a later one `answered` stands only beside another sign, since only
 * an ending with none shows the group's processes gone. `held` is added where it has signs and the
 * record refused it. Where the record refuses this write, L1 keeps the signs it would have left (`viewed`).
 */
export function settleGroup(directory, group, { unended = [], unread = [], answered = [], ...fields } = {}, { held, wrote = new Set(), ...options } = {}) {
  const entries = readGroups(directory);
  const entry = entries.find((each) => isOf(each, group, held)) ?? held;
  const signs = signsOf(entry ?? {}, wrote, { unended, unread });
  const none = signs.unended.length + signs.unread.length === 0;
  const left = none ? signs : signsOf(signs, new Set(), { unread: answered });
  try {
    if (none) writeGroups(directory, entries.filter((each) => !isOf(each, group, held)), options);
    else if (entry !== undefined) keepEntry(directory, held ?? entry, { ...fields, settled: true, ...left }, options);
  } catch (refusal) {
    refusedSettles.set(asHeld(directory, entry), left);
    throw refusal;
  }
}

/**
 * The normal exit takes the step of each dispatch, preparation and group ending L1 still holds, and
 * then makes omitted processes durable, without marking budget-limited cleanup settled.
 */
atExit(() => {
  for (const hold of [...holds]) {
    try { hold.exit(); } catch (failure) { writeWhole(`L1's step on Rigger's exit: ${failure.message}\n`); }
  }
  for (const directory of failedWrites.keys()) {
    const signs = failedWriteSigns(directory);
    if (signs.length === 0) continue;
    try {
      const entries = readGroups(directory);
      for (const { entry, processes } of failedWrites.get(directory)) {
        let kept = entries.find((each) => sameEntry(each, entry));
        if (kept === undefined) { kept = { ...entry }; entries.push(kept); }
        kept.unended = [...new Map([...(kept.unended ?? []), ...processes].map((each) => [keyOf(each), each])).values()];
      }
      writeGroups(directory, entries);
    } catch (cause) { signs.push({ kind: 'write', path: recordPath(directory), reason: cause.message }); }
    writeWhole(`${signFailure(signs).message}\n`);
  }
});

/** Sign identities may omit a start time only where no read gave one. */
const isUnended = (each) => each !== null && typeof each === 'object' && Number.isSafeInteger(each.pid) && each.pid > 1
  && (each.started === undefined || Number.isSafeInteger(each.started)) && [each.name, each.cmd].every((field) => field === undefined || typeof field === 'string');
const isUnread = (each) => each !== null && typeof each === 'object' && typeof each.reason === 'string'
  && (each.kind === 'dispatch' || (each.kind === 'group' && Number.isSafeInteger(each.group) && each.group > 1)
    || (each.kind === 'directory' && typeof each.directory === 'string' && isAbsolute(each.directory)));
