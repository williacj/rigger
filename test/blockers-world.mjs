// ABOUTME: Shared fixtures for the tests of a card's blockers: each way L0's read of one card's
// blockers ends without an answer, a request read as the GraphQL it asks, and `plan`'s lines read
// apart from their spacing.

import { parseDocument } from '../src/substrate/forge/graphql.mjs';

/** A page of blockers as gh prints one, holding `nodes`, with `next` the cursor of a later page or null. */
export const pageOf = (nodes, next = null) => ({ status: 0, stdout: `${JSON.stringify({ data: { repository: { issue: { blockedBy: { pageInfo: { hasNextPage: next !== null, endCursor: next ?? 'END' }, nodes } } } } })}\n`, stderr: '' });

/**
 * Each way one card's blockers read ends without an answer, as a `send` answering it: the forge's
 * error answer, which gh prints on stdout and exits 1 on (its form measured for an unresolved
 * issue in `notFoundAt`'s note in src/substrate/forge/read.mjs, here with GitHub's FORBIDDEN type);
 * gh exiting non-zero with only a message; the read runner's answer for a call its timeout ended
 * (`throughL0` in src/substrate/forge/runners.mjs); and an answer whose shape the read refuses.
 */
export const BLOCKER_READ_FAILURES = {
  'the forge refuses it with an error answer': () => ({ status: 1, stdout: JSON.stringify({ data: { repository: { issue: null } }, errors: [{ type: 'FORBIDDEN', path: ['repository', 'issue'], message: 'Resource not accessible by integration' }] }), stderr: 'gh: Resource not accessible by integration\n' }),
  'gh exits non-zero': () => ({ status: 1, stdout: '', stderr: 'gh: HTTP 502: Bad Gateway (https://api.github.com/graphql)\n' }),
  'it times out under the forge timeout': () => ({ status: null, timedOut: true, timeout: 60_000, stdout: '', stderr: '' }),
  'its answer has a shape the read refuses': () => pageOf([{ number: 7, state: 'MERGED', stateReason: null, closedAt: null, repository: { nameWithOwner: 'williacj/rigger' } }]),
};

/** A parsed argument value as a plain value: a string as its text, a number as a number, a list as a list. */
const valueOf = (value) => (value.kind === 'list' ? value.values.map(valueOf)
  : value.kind === 'scalar' && /^-?\d+(?:\.\d+)?$/.test(value.value) ? Number(value.value) : value.value);

/**
 * `selections`, as `parseDocument` reads them, each field as `{ name, arguments, selections }`, its
 * arguments by name with their plain values: spacing and the commas between arguments change nothing.
 */
const fieldsOf = (selections) => selections.filter(({ kind }) => kind === 'field').map(({ name, arguments: args, selections: nested }) => ({
  name, arguments: Object.fromEntries(args.map((arg) => [arg.name, valueOf(arg.value)])), selections: fieldsOf(nested ?? []),
}));

/** Each field of `fields` as its name followed by its own selections' names, nested, so a selection compares as a value. */
export const selectionOf = (fields) => fields.map(({ name, selections }) => (selections.length === 0 ? name : { [name]: selectionOf(selections) }));

/**
 * The request `args`, a `gh api graphql` call, as the repository field it asks under, `{ repository,
 * issue, fields }`: the repository's arguments, the issue's arguments and the issue's selected fields.
 * Undefined for any other request, read by L0's own GraphQL parser.
 */
export function issueRequest(args) {
  const [subcommand, endpoint, flag, query] = args;
  if (subcommand !== 'api' || endpoint !== 'graphql' || flag !== '-f' || !query?.startsWith('query=')) return undefined;
  let document;
  try {
    document = parseDocument(query.slice('query='.length));
  } catch {
    return undefined;
  }
  if (document.operations.length !== 1) return undefined;
  const [repository] = fieldsOf(document.operations[0].selections);
  const issue = repository?.name === 'repository' ? repository.selections.find(({ name }) => name === 'issue') : undefined;
  return issue === undefined ? undefined : { repository: repository.arguments, issue: issue.arguments, fields: issue.selections };
}

/**
 * Each line of `rigger plan`'s `text` about card `number`, as `[what, said]`: the word it opens
 * with, and what follows the card's number with its spacing collapsed, so a line's columns may be
 * padded either way.
 */
export const entriesOf = (text, number) => text.split('\n')
  .map((line) => line.trim().match(new RegExp(`^(\\w+)\\s+#${number}(?![\\w])\\s*(.*)$`)))
  .filter((match) => match !== null)
  .map(([, what, said]) => [what, said.replace(/\s+/g, ' ')]);
