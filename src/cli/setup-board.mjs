// ABOUTME: The `setup-board` verb: it reads the board the config names, works out what the config
// declares and the board lacks, and adds that through the schema-write side, one line per write.

import { declaredLabels, sameLabel, validate } from '../config/validate.mjs';
import { boardOf, readSide } from '../substrate/forge/read.mjs';
import { schemaWriteSide } from '../substrate/forge/schema-write.mjs';
import { unrecordedNamed } from '../workflow/transitions.mjs';
import { consumerConfig, settled, sharedWith } from './doctor.mjs';
import { recording } from './recording.mjs';

/** The type GitHub names a single-select field by, which is the only type a priority field may be. */
const SINGLE_SELECT = 'SINGLE_SELECT';

/**
 * A name as a printed line shows it: every control character and every line or paragraph
 * separator written as its `\u` escape, so a name the validator accepts, which may hold any of
 * them, prints on the one line its write is given and sends the terminal nothing but text.
 */
const shown = (name) => name.replace(/[\p{Cc}\u2028\u2029]/gu, (char) => `\\u${char.codePointAt(0).toString(16).padStart(4, '0')}`);

/**
 * What the board holds that setup-board compares the config against: the names of its columns,
 * every field's name and type, the repository's labels, and what the forge adapter reports of
 * the other repositories whose items are on it. Read before anything is written, each read sent
 * with the `L0` emitter `emitter`.
 */
async function survey(board, emitter) {
  const read = readSide(board, { emitter });
  return {
    others: await read.readOtherRepositories(),
    columns: (await boardOf('setup-board', board, { emitter })).columns.options.map((option) => option.name),
    fields: await read.readFieldTypes(),
    labels: await read.readLabels(),
  };
}

/**
 * The writes that add the declared and fixed labels and board fields `held` lacks, each as the schema-write
 * operation, its arguments and the line printed for it, or `{ refusal }` where the board holds
 * another repository's items or one it cannot read, or cannot take the config without changing
 * something it already holds. Nothing held is ever removed, renamed or changed: a priority
 * field already there is left as it is, whatever its options.
 */
function writesFor(config, held) {
  const shared = sharedWith(config.board.project, held.others);
  if (shared) return { refusal: `${shared}, and two engines never share one board, so nothing was written` };
  const writes = [];
  for (const name of new Set(Object.values(config.board.columns))) {
    if (!held.columns.includes(name)) writes.push({ operation: 'createColumn', args: [name], line: `added the column ${shown(name)}` });
  }
  const { priority } = config.board;
  if (priority) {
    const field = held.fields.find(({ name }) => name === priority.field);
    if (field && field.type !== SINGLE_SELECT) {
      return { refusal: `the board's field ${shown(field.name)} is a ${field.type} field, and a priority field is ${SINGLE_SELECT}, so nothing was written` };
    }
    if (!field) {
      writes.push({ operation: 'createField', args: [priority.field, priority.options], line: `created the field ${shown(priority.field)} with the options ${priority.options.map(shown).join(', ')}` });
    }
  }
  for (const name of declaredLabels(config)) {
    if (!held.labels.some((label) => sameLabel(label, name))) writes.push({ operation: 'createLabel', args: [name], line: `created the label ${shown(name)}` });
  }
  return { writes };
}

/**
 * What the command prints for a `setup-board` run, and the status it exits with. Every read and
 * write goes through L0 with an `L0` emitter on the sink `recording` opens.
 */
export const setupBoard = (options) => recording((opened) => settingUp(opened, options));

/** `setupBoard`'s work, recording through the sink `opened` holds once `settled` has named its state directory. */
async function settingUp(opened, { target = process.cwd() } = {}) {
  const { named, refusal } = await settled('setup-board', opened, { target });
  if (refusal) return refusal;
  const { sink } = opened;
  const { config, problem } = await consumerConfig(named, { emitter: sink.emitter({ layer: 'L0' }) });
  if (problem) return { text: `rigger setup-board: ${problem}`, code: 1 };
  const refusals = validate(config);
  if (refusals.length > 0) return { text: `rigger setup-board: \`${named}\`'s config earns refusals, so nothing was written: ${refusals.join('; ')}`, code: 1 };

  const board = { repo: config.repo, ...config.board };
  const where = `board ${board.project}`;
  const emitter = sink.emitter({ layer: 'L0' });
  let planned;
  try {
    planned = writesFor(config, await survey(board, emitter));
  } catch (error) {
    return { text: `rigger setup-board: ${shown(error.message)}, so nothing was written`, code: 1 };
  }
  if (planned.refusal) return { text: `rigger setup-board: ${planned.refusal}`, code: 1 };

  const side = schemaWriteSide(board, { emitter });
  const made = [];
  for (const { operation, args, line } of planned.writes) {
    try {
      await side[operation](...args);
    } catch (error) {
      if (!error.made) return { text: [`rigger setup-board: ${made.length} writes to ${where} before one failed`, ...made, `  ${shown(error.message)}`].join('\n'), code: 1 };
      // The schema-write side marked the write made: the board took it, and only its record was refused.
      made.push(`  ${line}`);
      return { text: [`rigger setup-board: ${made.length} writes to ${where}`, ...made, `  and the event sink refused to record the last of them: ${shown(unrecordedNamed(error))}`].join('\n'), code: 1 };
    }
    made.push(`  ${line}`);
  }
  return { text: [`rigger setup-board: ${made.length} writes to ${where}`, ...made].join('\n'), code: 0 };
}
