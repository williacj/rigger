// ABOUTME: The forge adapter's read side: the board's cards, columns and single-select fields, the
// repository's labels, branches, default branch, visibility, rulesets, branch rules, Actions event
// policies, issues, pull requests and files at a commit, and the IDs a write names, each read
// through the read runner.

import { literal } from './graphql.mjs';
import { API_VERSION_HEADER, COLUMNS, DIFF_HEADER, firstLine, graphqlRequest, readRunner } from './runners.mjs';

/** The most nodes GitHub answers in one page of a connection. */
const PAGE = 100;

/**
 * The user or organisation that holds the board: the `owner` the config declares under `board`,
 * and where it declares none, the repository's owner, named before the slash in `board.repo`.
 * This is the only place the repository's owner stands in for the key (`ARCHITECTURE.md`, below
 * the extension-point table).
 */
const ownerOf = (board) => board.owner ?? board.repo.split('/')[0];

/**
 * What a failure says of a request that found the board by its owner and number, so a board gh
 * says is not there is named as the one asked for, and a wrong owner shows.
 */
const asking = (board) => `asking for ${ownerOf(board)}'s board ${board.project}, `;

/**
 * The data `gh` answered to a request made for `operation` on `board`. Where `gh` did not answer
 * 0, it throws an error naming the operation, the board number, what the request `addressed` if
 * it found the board, and the first line `gh` said.
 */
export function answerOf(operation, board, said, addressed = '') {
  if (said.status !== 0) throw new Error(`${operation} on board ${board.project} failed: ${addressed}${firstLine(said)}`);
  return JSON.parse(said.stdout).data;
}

/**
 * What `gh` answered to the read `query`, made for `operation` on `board` and sent as `via` says:
 * the read runner's `send`, `emitter` and `timeout`.
 */
const asked = async (operation, board, query, via, addressed) =>
  answerOf(operation, board, await readRunner(graphqlRequest(query), via), addressed);

/** Throws the error a read gives when the board answered something it cannot use. */
function fail(operation, board, why, code) {
  const failure = new Error(`${operation} on board ${board.project} failed: ${why}`);
  if (code !== undefined) failure.code = code;
  throw failure;
}

/**
 * A query selecting `selection` on the board numbered `board.project` among the boards of its
 * owner.
 */
function boardQuery(operation, board, selection) {
  if (!Number.isInteger(board.project)) {
    throw new Error(`${operation} failed: the board number is ${board.project}, which is not a board number`);
  }
  return `query { repositoryOwner(login: ${literal(ownerOf(board))}) { ... on ProjectV2Owner { projectV2(number: ${board.project}) { ${selection} } } } }`;
}

/** A query selecting `selection` on the repository `board.repo` names as `owner/name`. */
function repositoryQuery(board, selection) {
  const [owner, name] = board.repo.split('/');
  return `query { repository(owner: ${literal(owner)}, name: ${literal(name)}) { ${selection} } }`;
}

/**
 * Every node of a connection, read a page at a time. `query` builds a page's document from its
 * `after` argument, and `connectionOf` finds the connection in what `gh` answered. A page that
 * fails fails the whole read, so no part of it is returned. `addressed` is what a failure says of
 * a read that finds the board, and is empty for one that does not.
 */
async function everyPage(operation, board, via, query, connectionOf, addressed = '') {
  const nodes = [];
  let after = '';
  for (;;) {
    const connection = connectionOf(await asked(operation, board, query(`first: ${PAGE}${after}`), via, addressed));
    if (!connection) fail(operation, board, `${addressed}gh answered no such board`);
    nodes.push(...connection.nodes);
    if (!connection.pageInfo.hasNextPage) return nodes;
    after = `, after: ${literal(connection.pageInfo.endCursor)}`;
  }
}

/**
 * The board numbered `board.project` among the boards of its owner: its ID, and the ID and
 * options of its field holding the columns, each option as `{ id, name, color, description }` in
 * board order, which is all a write adding an option has to send back of it.
 */
export async function boardOf(operation, board, via) {
  const query = boardQuery(operation, board, `id field(name: ${literal(COLUMNS)}) { ... on ProjectV2SingleSelectField { id options { id name color description } } }`);
  const project = (await asked(operation, board, query, via, asking(board)))?.repositoryOwner?.projectV2;
  if (!project) fail(operation, board, `${asking(board)}gh answered no such board`);
  if (!project.field?.options) fail(operation, board, `the board has no single-select field named ${COLUMNS}`);
  return { id: project.id, columns: project.field };
}

/** The ID of the repository `board.repo` names as `owner/name`. */
export async function repositoryOf(operation, board, via) {
  return (await asked(operation, board, repositoryQuery(board, 'id'), via)).repository.id;
}

/** The fields of an item the read asks for: its field values, and an issue's facts. */
const ITEM = `id fieldValues(first: ${PAGE}) { pageInfo { hasNextPage } nodes { ... on ProjectV2ItemFieldSingleSelectValue { name field { ... on ProjectV2FieldCommon { name } } } } } content { __typename ... on Issue { number title body repository { nameWithOwner } labels(first: ${PAGE}) { pageInfo { hasNextPage } nodes { name } } } }`;

/**
 * Whether the repository an item read answered as `nameWithOwner` is the board's repository,
 * `board.repo`. GitHub reads an owner and repository name alike whatever their case, so the names
 * are compared that way too. Every read deciding whether an item is the repository's asks this.
 */
const ofRepository = (board, nameWithOwner) => nameWithOwner.toLowerCase() === board.repo.toLowerCase();

/**
 * Whether the item read answered `node` as a card: an issue in the board's repository. A draft
 * issue, a pull request and another repository's issue are items and not cards.
 */
const isCard = (board, { content }) => content?.__typename === 'Issue' && ofRepository(board, content.repository.nameWithOwner);

/** The option an item read's `node` holds in the single-select field named `field`, or null. */
const valueIn = (node, field) => node.fieldValues.nodes.find((value) => value.field?.name === field)?.name ?? null;

/**
 * The card an item read answered as `node`: its board item ID, which a move names, the issue's
 * number, title, body and labels, and the column, which is the option it holds in the field
 * holding the columns, or null where it holds none.
 */
function cardOf(operation, board, node) {
  const { content, fieldValues } = node;
  if (content.labels.pageInfo.hasNextPage || fieldValues.pageInfo.hasNextPage) {
    fail(operation, board, `issue #${content.number} holds more than ${PAGE} labels or field values, and a card is read whole or not at all`);
  }
  return {
    id: node.id,
    number: content.number,
    title: content.title,
    body: content.body,
    labels: content.labels.nodes.map((label) => label.name),
    column: valueIn(node, COLUMNS),
  };
}

/**
 * Every node of the board's items connection, each item selected as `item`, in board order, each
 * once. The board can change between one page and the next, so an item moved meanwhile can be
 * answered on both: it is kept where it first appeared.
 */
async function itemNodes(operation, board, via, item) {
  const query = (page) => boardQuery(operation, board, `items(${page}) { pageInfo { hasNextPage endCursor } nodes { ${item} } }`);
  const nodes = await everyPage(operation, board, via, query, (data) => data?.repositoryOwner?.projectV2?.items, asking(board));
  const seen = new Set();
  return nodes.filter((node) => !seen.has(node.id) && seen.add(node.id));
}

/** The board's item nodes that are cards, in board order, each once. */
const cardNodes = async (operation, board, via) => (await itemNodes(operation, board, via, ITEM)).filter((node) => isCard(board, node));

/**
 * What the report of other repositories selects of an item: its type, and the repository of an
 * issue or a pull request. A draft issue answers its content as an empty object, and an item the
 * reader cannot see answers the type `REDACTED` (`ProjectV2ItemType`).
 */
const OWNED_ITEM = 'id type content { ... on Issue { repository { nameWithOwner } } ... on PullRequest { repository { nameWithOwner } } }';

/** The type GitHub gives a board item whose content the reader cannot see. */
const REDACTED = 'REDACTED';

/**
 * What the board holds that is not the repository's: `repositories`, every other repository an
 * issue or pull request on it belongs to, as `owner/name` in the order first met, and
 * `unreadable`, the count of items whose content GitHub withheld.
 */
async function otherRepositories(operation, board, via) {
  const repositories = [];
  let unreadable = 0;
  for (const { type, content } of await itemNodes(operation, board, via, OWNED_ITEM)) {
    if (type === REDACTED) unreadable += 1;
    const named = content?.repository?.nameWithOwner;
    if (named && !ofRepository(board, named) && !repositories.includes(named)) repositories.push(named);
  }
  return { repositories, unreadable };
}

/**
 * Every field on the board, whatever its type, as GitHub answers it: its `name` and `dataType`,
 * and a single-select field's `options` too. Listed rather than asked for by name, because `gh`
 * answers a field name the board does not hold by exiting 1 (measured with gh 2.99.0 on board 6,
 * 2026-09-25).
 */
function typedFields(operation, board, via) {
  const query = (page) => boardQuery(operation, board, `fields(${page}) { pageInfo { hasNextPage endCursor } nodes { ... on ProjectV2FieldCommon { name dataType } ... on ProjectV2SingleSelectField { options { name } } } }`);
  return everyPage(operation, board, via, query, (data) => data?.repositoryOwner?.projectV2?.fields, asking(board));
}

/**
 * The options of the board's single-select field named `name`, in board order. Every field is
 * read with its name and type, so a field that is not on the board and a field of another type
 * each fail the read, naming the field, and the type where it has one.
 */
async function priorityField(operation, board, via, name) {
  const field = (await typedFields(operation, board, via)).find((held) => held.name === name);
  if (!field) fail(operation, board, `the board has no field named ${name}`);
  if (!field.options) fail(operation, board, `the board's field ${name} is a ${field.dataType} field, not a single-select field`);
  return field.options.map((option) => option.name);
}

/**
 * The board's single-select fields, each as `{ name, options }` with its option names in board
 * order. A field of any other type answers as an empty object, and is left out.
 */
async function singleSelectFields(operation, board, via) {
  const query = (page) => boardQuery(operation, board, `fields(${page}) { pageInfo { hasNextPage endCursor } nodes { ... on ProjectV2SingleSelectField { name options { name } } } }`);
  return (await everyPage(operation, board, via, query, (data) => data?.repositoryOwner?.projectV2?.fields, asking(board)))
    .filter((field) => field.options)
    .map((field) => ({ name: field.name, options: field.options.map((option) => option.name) }));
}

/**
 * The reads on `board`, which names its `repo`, its `project` number, its `columns`, the display
 * names the config declares by key, and, where the config declares one, its `owner`. Every read is
 * sent through the read runner with `emitter`, the `L0` emitter its kills are recorded through, and
 * `timeout`, the runner's own where it is not given. `send` stands in for the runners' spawn in
 * tests.
 */
export function readSide(board, { send, emitter, timeout } = {}) {
  const via = { send, emitter, timeout };
  return {
    /**
     * The columns the config declares, by its keys, each the option of the field holding the
     * columns that the config names. This is where a declared column the board lacks is caught:
     * the read fails naming every one, by key and display name.
     */
    readColumns: async () => {
      const status = (await singleSelectFields('readColumns', board, via)).find((field) => field.name === COLUMNS);
      if (!status) fail('readColumns', board, `the board has no single-select field named ${COLUMNS}`);
      const missing = Object.entries(board.columns).filter(([, name]) => !status.options.includes(name));
      if (missing.length > 0) {
        const named = missing.map(([key, name]) => `${key} (${name})`).join(', ');
        fail('readColumns', board, `its ${COLUMNS} field has no option for the declared column${missing.length > 1 ? 's' : ''} ${named}`);
      }
      return { ...board.columns };
    },
    /** The board's single-select fields but the one holding the columns, as `{ name, options }`. */
    readFields: async () => (await singleSelectFields('readFields', board, via)).filter((field) => field.name !== COLUMNS),
    /** Every field on the board, whatever its type, as `{ name, type }`, the type as GitHub's `dataType` names it. */
    readFieldTypes: async () => (await typedFields('readFieldTypes', board, via)).map((field) => ({ name: field.name, type: field.dataType })),
    /** The names of the labels the board's repository holds. */
    readLabels: async () => {
      const query = (page) => repositoryQuery(board, `labels(${page}) { pageInfo { hasNextPage endCursor } nodes { name } }`);
      return (await everyPage('readLabels', board, via, query, (data) => data?.repository?.labels)).map((label) => label.name);
    },
    /**
     * What the board holds from outside the repository: every other repository whose issue or
     * pull request is on it, and how many items it holds that cannot be read. Its own read of the
     * items, so the item read `readItems` sends is left as it is.
     */
    readOtherRepositories: async () => otherRepositories('readOtherRepositories', board, via),
    /** Every card on the board, in board order, each once. */
    readItems: async () => (await cardNodes('readItems', board, via)).map((node) => cardOf('readItems', board, node)),
    /**
     * Issue `number`'s state, as `{ state }`: `open`, `closed`, or `none` where the repository
     * holds no such issue, as `issueIn` reads it. No label is read or answered.
     */
    readIssueState: (number) => {
      const addressed = reading(board, `issue #${number}'s state`);
      return labelled('readIssueState', board, addressed, async () => {
        const query = repositoryQuery(board, `issue(number: ${numbered('readIssueState', board, number)}) { state repository { nameWithOwner } }`);
        const issue = issueIn('readIssueState', board, await readRunner(graphqlRequest(query), via), addressed);
        return { state: issue === null ? 'none' : stateOf('readIssueState', board, issue, addressed) };
      });
    },
    /**
     * What L0 hands L3 to rank the board's cards by, from the config's priority declaration, a
     * field and its options highest rank first. It returns `items`, every card as `readItems`
     * reads it with its `priority` as `{ value, declared }`: the option it holds in the declared
     * field, or null, and whether the declaration names that option. Beside them, `declared` is
     * the declared order and `options` the field's own options in board order. Where the config
     * declares no priority, no field is read, and every card's `priority`, `declared` and
     * `options` are null.
     */
    readPriority: async () => {
      const declaration = board.priority;
      const options = declaration ? await priorityField('readPriority', board, via, declaration.field) : null;
      const priorityOf = (node) => {
        if (!declaration) return null;
        const value = valueIn(node, declaration.field);
        return { value, declared: declaration.options.includes(value) };
      };
      const items = (await cardNodes('readPriority', board, via)).map((node) => ({ ...cardOf('readPriority', board, node), priority: priorityOf(node) }));
      return { items, declared: declaration ? [...declaration.options] : null, options };
    },
  };
}

/**
 * What a failure of a repository read says it was reading: `what`, in the configured repository,
 * so a failure names the branch, issue or pull request asked for.
 */
const reading = (board, what) => `reading ${what} in ${board.repo}, `;

/**
 * `number`, where it is an issue or pull request number, or the failure of `operation`: a number
 * is written into a query and a path, so anything else is refused before a request is made.
 */
function numbered(operation, board, number) {
  if (!Number.isInteger(number) || number < 1) fail(operation, board, `${number} is not an issue or pull request number`);
  return number;
}

/** What gh answered of `field` under the repository, or the failure naming what was read. */
function heldIn(operation, board, data, field, addressed) {
  const held = data?.repository?.[field];
  if (!held) fail(operation, board, `${addressed}gh answered no ${data?.repository ? field : 'repository'}`);
  return held;
}

/**
 * What gh printed to the REST read `path` under the repository, sent with `headers`, or the
 * failure naming what was read and the first line gh said, with the `code` `codeOf` reads in what
 * gh said, where it reads one.
 */
async function restRead(operation, board, via, path, headers, addressed, codeOf = () => undefined) {
  const said = await readRunner(['api', `repos/${board.repo}/${path}`, '-X', 'GET', ...headers], via);
  if (said.status !== 0) fail(operation, board, `${addressed}${firstLine(said)}`, codeOf(said));
  return said.stdout;
}

/** The `code` of the failure of the diff read that says the forge found the diff too large to serve. */
export const DIFF_TOO_LARGE = 'DIFF_TOO_LARGE';

/**
 * `DIFF_TOO_LARGE` where the answer gh printed says the diff is too large, and nothing otherwise.
 * The forge owns that answer (`D16` rule 1). Measured with gh 2.105.0 on 2026-12-25 on #2062: gh
 * exits 1 and prints the response's body on standard output, whose `status` is `"406"` and whose
 * `errors` hold an entry of `code` `too_large`. Where this reading can differ (`D16` rule 3):
 * GitHub documents no status for a diff past its limits, so a refusal answered any other way is
 * read as an ordinary failure, which answers no diff and no list.
 */
function tooLarge(said) {
  if (said.timedOut) return undefined;
  let printed;
  try {
    printed = JSON.parse(said.stdout);
  } catch {
    return undefined;
  }
  return printed?.status === '406' && Array.isArray(printed.errors) && printed.errors.some((error) => error?.code === 'too_large') ? DIFF_TOO_LARGE : undefined;
}

/** The count of changed files the forge answers for pull request `number`, a whole number, or a failure naming that count. */
async function changedCount(board, via, number, addressed) {
  const what = `${addressed}its count of changed files: `;
  return labelled('readChangedPaths', board, what, async () => {
    const count = JSON.parse(await restRead('readChangedPaths', board, via, `pulls/${number}`, [], what))?.changed_files;
    if (!Number.isSafeInteger(count) || count < 0) fail('readChangedPaths', board, `${what}gh answered ${JSON.stringify(count) ?? 'none'}, which is no whole number`);
    return count;
  });
}

/** Whether `value` is a text that says something, as every name the forge lists must be. */
const isText = (value) => typeof value === 'string' && value !== '';

/** The statuses GitHub documents for a changed file (https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files). */
const FILE_STATUSES = ['added', 'removed', 'modified', 'renamed', 'copied', 'changed', 'unchanged'];

/** The one `ref` in the query of a `contents_url`, or null where it is no text or its query holds none or several. */
function commitIn(url) {
  const query = isText(url) ? /^[^?#]*\?([^#]*)/.exec(url)?.[1] ?? '' : '';
  const refs = query.split('&').filter((parameter) => parameter.startsWith('ref='));
  return refs.length === 1 ? refs[0].slice('ref='.length) : null;
}

/**
 * Every path pull request `number` changes, as GitHub lists its changed files: each entry's
 * `filename`, and a rename's or a copy's `previous_filename`, each path once. It answers them all
 * or fails, never a part. The pull request's own count of changed files is read before the first
 * page and again after the last, and the list must name that many different files both times,
 * which a list GitHub ends at its 3,000 with no error does not. A file that changed type is listed
 * once `removed` and once `added`, and counted once; any other name listed twice fails. Every
 * entry but a removed one must be read at `head`, the commit the caller rules on, so a list of
 * another commit fails; a removed one names another commit, so a list of removed files alone is
 * held to the counts only.
 */
async function changedPaths(board, via, number, head, addressed) {
  const refuse = (why) => fail('readChangedPaths', board, `${addressed}${why}`);
  numbered('readChangedPaths', board, number);
  const before = await changedCount(board, via, number, addressed);
  const entries = [];
  for (let page = 1, listed = []; page === 1 || listed.length === PAGE; page += 1) {
    listed = JSON.parse(await restRead('readChangedPaths', board, via, `pulls/${number}/files?per_page=${PAGE}&page=${page}`, [], addressed));
    if (!Array.isArray(listed)) refuse('gh answered no list of changed files');
    entries.push(...listed);
  }
  const after = await changedCount(board, via, number, addressed);
  const statuses = new Map();
  for (const entry of entries) {
    const { filename, status, previous_filename: previous } = entry ?? {};
    if (!isText(filename)) refuse('gh answered a changed file with no filename');
    if (!FILE_STATUSES.includes(status)) refuse(`gh answered ${filename} with the status ${JSON.stringify(status) ?? 'none'}, which GitHub does not document`);
    if (['renamed', 'copied'].includes(status) && !isText(previous)) refuse(`gh answered ${filename} as ${status} with no previous_filename`);
    const commit = commitIn(entry.contents_url);
    if (status !== 'removed' && commit !== head) refuse(`gh answered ${filename} at ${commit ?? 'no one commit'}, not at the head ${head}`);
    statuses.set(filename, [...(statuses.get(filename) ?? []), status]);
  }
  for (const [filename, listed] of statuses) {
    if (listed.length > 1 && listed.toSorted().join() !== 'added,removed') refuse(`gh listed ${filename} more than once, as ${listed.join(' and ')}`);
  }
  if (before !== after) refuse(`the pull request's count of changed files was ${before} before the first page and ${after} after the last, and the list named ${statuses.size} different files`);
  if (statuses.size !== before) refuse(`the list named ${statuses.size} different files and the pull request's own count is ${before}`);
  return [...new Set(entries.flatMap(({ filename, previous_filename: previous }) => (isText(previous) ? [filename, previous] : [filename])))];
}

/** An environment endpoint's JSON answer, or null only on Not Found (HTTP 404). Other failures name the read. */
async function environmentRead(operation, board, via, path, addressed) {
  const said = await readRunner(['api', `repos/${board.repo}/${path}`, '-X', 'GET'], via);
  if (said.status !== 0) {
    if (!said.timedOut && /Not Found \(HTTP 404\)/.test(firstLine(said))) return null;
    fail(operation, board, `${addressed}${firstLine(said)}`);
  }
  return JSON.parse(said.stdout);
}

/** An environment's bypass setting, branch-policy facts and custom policies, each `{ id, name, type }`, or null if absent. An unreadable policy list is null. */
async function environment(board, via, name, addressed) {
  const path = `environments/${encodeURIComponent(name)}`;
  const held = await environmentRead('readEnvironment', board, via, path, addressed);
  if (held === null) return null;
  if (!Object.hasOwn(held, 'deployment_branch_policy')) fail('readEnvironment', board, `${addressed}gh answered no deployment-branch policy`);
  let policies = [];
  if (held.deployment_branch_policy?.custom_branch_policies === true) {
    for (let page = 1;; page += 1) {
      const listed = await environmentRead('readEnvironment', board, via, `${path}/deployment-branch-policies?per_page=${PAGE}&page=${page}`, `${addressed}deployment-branch policy list, `);
      if (listed === null) { policies = null; break; }
      if (!Array.isArray(listed.branch_policies)) fail('readEnvironment', board, `${addressed}gh answered no deployment-branch policy list`);
      policies.push(...listed.branch_policies.map(({ id, name, type }) => ({ id, name, type })));
      if (listed.branch_policies.length < PAGE) break;
    }
  }
  const branchPolicy = held.deployment_branch_policy;
  return {
    canAdminsBypass: held.can_admins_bypass,
    deploymentBranchPolicy: branchPolicy === null ? null : {
      protectedBranches: branchPolicy.protected_branches,
      customBranchPolicies: branchPolicy.custom_branch_policies,
    },
    policies,
  };
}

/** Every REST page of a commit's checks or statuses. */
async function commitPages(operation, board, via, sha, kind, addressed) {
  const records = [];
  for (let page = 1;; page += 1) {
    const body = JSON.parse(await restRead(operation, board, via, `commits/${encodeURIComponent(sha)}/${kind}?per_page=${PAGE}&page=${page}`, [], addressed));
    const batch = kind === 'check-runs' ? body.check_runs : body;
    if (!Array.isArray(batch)) fail(operation, board, `${addressed}gh answered no ${kind}`);
    records.push(...batch);
    if (batch.length < PAGE) return records;
  }
}

/** GitHub's state of each required context at `sha`, with each commit status's creator. */
async function checkStates(board, via, sha, required, addressed) {
  const runs = await commitPages('readCheckStates', board, via, sha, 'check-runs', addressed);
  const statuses = await commitPages('readCheckStates', board, via, sha, 'statuses', addressed);
  const result = {};
  for (const { context, integration_id: pin = null } of required) {
    const matching = runs.filter((run) => run.name === context && (pin === null || run.app?.id === pin));
    const run = matching.sort((a, b) => b.id - a.id)[0];
    const status = statuses.find((record) => record.context === context);
    const runState = !run ? null : run.status !== 'completed' ? 'pending'
      : ['success', 'neutral', 'skipped'].includes(run.conclusion) ? 'passed' : 'failed';
    const statusState = !status ? null : status.state === 'success' ? 'passed'
      : status.state === 'pending' ? 'pending' : 'failed';
    const states = [runState, statusState];
    const state = states.includes('failed') ? 'failed' : states.includes('pending') ? 'pending' : states.includes('passed') ? 'passed' : 'absent';
    const prior = result[context]?.state;
    const combined = [prior, state].includes('failed') ? 'failed' : [prior, state].includes('pending') ? 'pending'
      : [prior, state].includes('absent') ? 'absent' : 'passed';
    result[context] = { state: combined, creator: status ? { login: status.creator?.login ?? null, id: status.creator?.id ?? null } : null };
  }
  return result;
}

/** The `code` of the failure of the effective-rules read that says the forge offers no such feature to this repository. */
export const EFFECTIVE_RULES_UNAVAILABLE = 'EFFECTIVE_RULES_UNAVAILABLE';

/** What `gh` prints where a branch has no classic protection: the one 404 that is the protection's absence (`### R-GATE-106 — The states setup-gate meets`). */
const NOT_PROTECTED = /Branch not protected \(HTTP 404\)/;

/** The first line `gh` prints where GitHub refuses a private repository on the Free plan its rules (gh 2.103.3, 2026-11-05). */
const RULES_FEATURE_REFUSED = 'gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)';

/**
 * Required contexts enforced on `branch` by active rulesets and classic protection. A rules read
 * the forge refuses in exactly `RULES_FEATURE_REFUSED`'s words fails with the code
 * `EFFECTIVE_RULES_UNAVAILABLE`, and any other failure with none. A success answer malformed in a
 * field the read uses fails naming that field, with no code; a missing or null list of checks names none.
 */
async function effectiveRules(board, via, branch, addressed) {
  const refuse = (why) => fail('readEffectiveRules', board, `${addressed}gh answered ${why}`);
  const parsed = (said, what) => {
    try { return JSON.parse(said.stdout); } catch { return refuse(`${what}, and the answer is not JSON`); }
  };
  const checked = (required, pin, what) => {
    if (!contexted(required)) refuse(`${what}, and a required check with no string context`);
    if (!required.every((check) => [undefined, null].includes(check[pin]) || Number.isSafeInteger(check[pin]))) refuse(`${what}, and a required check whose ${pin} is not a safe integer`);
    return required;
  };
  const checks = new Map();
  const requireCheck = (context, integration) => {
    const pin = integration === -1 ? null : integration ?? null;
    const held = checks.get(context) ?? new Set();
    if (pin === null && held.size === 0) held.add(null);
    if (pin !== null) {
      held.delete(null);
      held.add(pin);
    }
    checks.set(context, held);
  };
  for (let page = 1;; page += 1) {
    const path = `rules/branches/${encodeURIComponent(branch)}?per_page=${PAGE}&page=${page}`;
    const answered = await readRunner(['api', `repos/${board.repo}/${path}`, '-X', 'GET'], via);
    if (answered.status !== 0) fail('readEffectiveRules', board, `${addressed}${firstLine(answered)}`, firstLine(answered) === RULES_FEATURE_REFUSED ? EFFECTIVE_RULES_UNAVAILABLE : undefined);
    const rules = parsed(answered, `rules page ${page}`);
    if (!Array.isArray(rules)) refuse(`rules page ${page}, and the answer is not a list`);
    for (const rule of rules) {
      if (!isObject(rule)) refuse(`rules page ${page}, and the entry is not an object`);
      if (typeof rule.type !== 'string') refuse(`rules page ${page}, and a rule with no string type`);
      if (rule.type !== 'required_status_checks') continue;
      const required = isObject(rule.parameters) ? rule.parameters.required_status_checks : undefined;
      if (!Array.isArray(required)) refuse(`rules page ${page}, and a rule whose parameters hold no list of required_status_checks`);
      checked(required, 'integration_id', `rules page ${page}`).forEach((check) => requireCheck(check.context, check.integration_id));
    }
    if (rules.length < PAGE) break;
  }
  const path = `repos/${board.repo}/branches/${encodeURIComponent(branch)}/protection`;
  const said = await readRunner(['api', path, '-X', 'GET'], via);
  if (said.status !== 0 && !NOT_PROTECTED.test(firstLine(said))) {
    fail('readEffectiveRules', board, `${addressed}${firstLine(said)}`);
  }
  if (said.status === 0) {
    const guarded = parsed(said, 'protection');
    if (!isObject(guarded)) refuse('protection, and the answer is not an object');
    const classic = guarded.required_status_checks;
    if (classic !== undefined && !isObject(classic)) refuse('protection whose required_status_checks is not an object');
    const [listed, contexts] = [classic?.checks ?? [], classic?.contexts ?? []];
    if (!Array.isArray(listed)) refuse('protection whose checks is not a list');
    checked(listed, 'app_id', 'protection').forEach((check) => requireCheck(check.context, check.app_id));
    if (!Array.isArray(contexts) || !contexts.every((context) => typeof context === 'string')) refuse('protection whose contexts is not a list of strings');
    for (const context of contexts) {
      requireCheck(context, null);
    }
  }
  return [...checks].flatMap(([context, pins]) => [...pins].map((integration_id) => ({ context, integration_id })));
}

/**
 * What `read` answers, or a failure naming `operation`, what was `addressed` and why: a failure
 * the read gave already names them, and any other, such as a request that never reached `gh` or
 * an answer that is not JSON, is given them, keeping its `code` and carrying it as its cause.
 */
async function labelled(operation, board, addressed, read) {
  try {
    return await read();
  } catch (error) {
    const named = `${operation} on board ${board.project} failed: `;
    if (error.message.startsWith(named)) throw error;
    const failure = new Error(`${named}${addressed}${error.message}`, { cause: error });
    if (error.code !== undefined) failure.code = error.code;
    throw failure;
  }
}

/**
 * The data gh printed where a GraphQL read failed only because the forge holds nothing at
 * `path`, the field path of what was read, or null where it failed otherwise or did not fail. gh
 * exits 1 on any GraphQL error, printing the whole response on stdout, and GitHub answers each
 * thing it holds nothing at as a `NOT_FOUND` error at that field's path, with the field null
 * (measured with gh 2.99.0 on this repository on 2026-10-11, for an issue and a file).
 */
function notFoundAt(said, path) {
  if (said.status === 0 || said.timedOut) return null;
  let printed;
  try {
    printed = JSON.parse(said.stdout);
  } catch {
    return null;
  }
  if (printed === null || typeof printed !== 'object') return null;
  const { errors } = printed;
  const only = Array.isArray(errors) && errors.length > 0
    && errors.every((error) => error?.type === 'NOT_FOUND' && JSON.stringify(error.path) === JSON.stringify(path));
  const data = printed.data;
  const held = path.reduce((value, key) => (value === null || value === undefined ? undefined : value[key]), data);
  return only && held === null ? data : null;
}

/**
 * The issue gh answered in `said` to `operation`'s read of one issue, or null where the repository
 * holds no such issue: gh's not-found answer for it, or an issue the forge answers in another
 * repository, as it answers one transferred out. Any other failure throws naming what was `addressed`.
 */
function issueIn(operation, board, said, addressed) {
  if (notFoundAt(said, ['repository', 'issue'])) return null;
  const issue = heldIn(operation, board, answerOf(operation, board, said, addressed), 'issue', addressed);
  return ofRepository(board, issue.repository.nameWithOwner) ? issue : null;
}

/** `issue`'s state as the reads answer it, `open` or `closed`, or `operation`'s failure for any other. */
function stateOf(operation, board, issue, addressed) {
  const state = { OPEN: 'open', CLOSED: 'closed' }[issue.state];
  if (state === undefined) fail(operation, board, `${addressed}gh answered state ${issue.state}`);
  return state;
}

/**
 * One blocker as the blockers read answers it, from `node`, the `blockedBy` node gh answered, or
 * that read's failure where the node is not one an issue can be (boundary rule 4). GitHub's
 * `IssueStateReason` is read as any string, so a reason outside the values measured is kept as
 * the forge spells it rather than refused.
 */
function blockerOf(board, node, addressed) {
  if (!Number.isSafeInteger(node?.number) || node.number <= 0) fail('readBlockers', board, `${addressed}gh answered a blocker with no issue number`);
  const state = stateOf('readBlockers', board, node, addressed);
  if (node.stateReason !== null && typeof node.stateReason !== 'string') fail('readBlockers', board, `${addressed}gh answered blocker #${node.number}'s close reason as ${JSON.stringify(node.stateReason)}`);
  if (node.closedAt !== null && typeof node.closedAt !== 'string') fail('readBlockers', board, `${addressed}gh answered blocker #${node.number}'s close time as ${JSON.stringify(node.closedAt)}`);
  if (typeof node.repository?.nameWithOwner !== 'string') fail('readBlockers', board, `${addressed}gh answered blocker #${node.number} in no repository`);
  return { number: node.number, repository: node.repository.nameWithOwner, state, reason: node.stateReason, closedAt: node.closedAt };
}

/** A commit's full SHA, as the forge answers one and as a read at a commit is given one. */
const FULL_SHA = /^[0-9a-f]{40}$/i;

/** A pull request as the reads answer it: its number, head SHA and base branch. */
const pullRequestOf = ({ number, headRefOid, baseRefName }) => ({ number, head: headRefOid, base: baseRefName });

/**
 * The role `author` holds on the repository, as the collaborator permission endpoint names it, or
 * `none` where it answers Not Found.
 */
async function permissionOf(operation, board, via, author, addressed) {
  const said = await readRunner(['api', `repos/${board.repo}/collaborators/${encodeURIComponent(author)}/permission`, '-X', 'GET'], via);
  if (said.status !== 0) {
    if (/\b404\b/.test(firstLine(said))) return 'none';
    fail(operation, board, `${addressed}permission for ${author}: ${firstLine(said)}`);
  }
  const role = JSON.parse(said.stdout).role_name;
  if (typeof role !== 'string') fail(operation, board, `${addressed}permission for ${author}: gh answered no role_name`);
  return role;
}

/** What a read of comments selects of each, which `commentsOf` answers. */
const COMMENT_FIELDS = 'body createdAt id author { login } lastEditedAt includesCreatedEdit';

/** Comment nodes as L0 answers them, with each author's repository permission read once. */
async function commentsOf(operation, board, via, nodes, addressed) {
  const permissions = new Map();
  const permissionsOf = async (author) => {
    if (author === null) return 'none';
    if (!permissions.has(author)) permissions.set(author, permissionOf(operation, board, via, author, addressed));
    return permissions.get(author);
  };
  const comments = [];
  for (const node of nodes) {
    const author = node.author?.login ?? null;
    comments.push({ body: node.body, createdAt: node.createdAt, id: node.id, author, permission: await permissionsOf(author), edited: node.lastEditedAt != null || node.includesCreatedEdit === true });
  }
  return comments;
}

/**
 * The kinds of entry the timeline read answers, by the item type it asks GitHub for: each entry's
 * `kind`, and the `type` GitHub names its node by. A comment answers as `commentsOf` answers one,
 * with its author's permission and whether it was edited; any other entry answers its time, its
 * actor's login, or null where the account was deleted, and, for a label change, the label's name.
 */
const TIMELINE_ENTRIES = {
  ISSUE_COMMENT: { kind: 'comment', type: 'IssueComment' },
  LABELED_EVENT: { kind: 'labeled', type: 'LabeledEvent', label: true },
  UNLABELED_EVENT: { kind: 'unlabeled', type: 'UnlabeledEvent', label: true },
  CLOSED_EVENT: { kind: 'closed', type: 'ClosedEvent' },
  REOPENED_EVENT: { kind: 'reopened', type: 'ReopenedEvent' },
};

/** What the timeline read selects of each kind of entry. */
const TIMELINE_SELECTION = Object.values(TIMELINE_ENTRIES).map(({ type, kind, label }) => `... on ${type} { ${kind === 'comment' ? COMMENT_FIELDS : `createdAt actor { login }${label ? ' label { name }' : ''}`} }`).join(' ');

/**
 * The reads of a card's facts held in the repository `board.repo` names: its line of work's
 * branch and pull requests, a pull request's diff, merge base and comments, an issue's comments,
 * the repository's default branch, and one issue or pull request by its number. Each is sent
 * through the read runner, as `readSide`'s reads are, with `send`, `emitter` and `timeout`. Each
 * is given what it reads, and what a failure says it was reading. A read that fails rejects
 * naming what it read and why, and never answers none in its place.
 */
/**
 * The oldest gh release Rigger runs with, as `<major>.<minor>.<patch>`: `readDiff` sends
 * `--allow-escape-sequences`, which gh accepts only from this release (the owner's ruling M8-U91
 * on #1293). `README.md`'s "Prerequisites" states it, and `doctor` compares the version read
 * below with it.
 */
export const GH_MINIMUM = '2.97.0';

/** The first line `gh --version` prints for a release: its numbers, then a space or nothing. */
const GH_RELEASE = /^gh version (\d+\.\d+\.\d+)(?: |$)/;

/**
 * What `gh --version` answered, read through the read runner and sent as `via` says: gh's exit
 * `status`, whether the timeout ended it and that `timeout`, the first `line` of its standard
 * output, and the `version` that line names as `<major>.<minor>.<patch>`, or null where it names
 * none. A gh L0 could not start rejects as the runner rejects.
 *
 * gh owns which release it is (`D16` rule 1). Measured with gh 2.103.3 on macOS on 2026-11-21, it
 * exits 0 and prints `gh version 2.103.3 (2026-10-26)` and then the release's URL. Where this
 * reading can differ from gh's own answer (`D16` rule 3):
 * - a pre-release such as `gh version 2.97.0-rc.1` names a release gh has not shipped, and is read
 *   as naming none, whichever release it precedes;
 * - a build gh does not number, which prints `gh version DEV`, is read as naming none;
 * - only standard output's first line is read, so an update notice gh prints on standard error
 *   is never taken for the version, and a gh that moved its version off that line would read as
 *   naming none rather than as some other number;
 * - the numbers are read as written, so a number with a leading zero is the number it spells.
 * `test/forge-runners.test.mjs` asks the host's gh each run, and holds this read to its first line.
 */
export async function readGhVersion(via = {}) {
  const said = await readRunner(['--version'], via);
  const line = (said.stdout ?? '').split('\n')[0].replace(/\r$/, '');
  const version = said.status === 0 && !said.timedOut ? (line.match(GH_RELEASE)?.[1] ?? null) : null;
  return { status: said.status, timedOut: Boolean(said.timedOut), timeout: said.timeout, line, version };
}

const REPOSITORY_READS = {
  /**
   * The pull requests whose head is `branch` in the repository, as `{ open, merged, closed }`, each a list
   * of `{ number, head, base }` in the order gh answers them. A fork's branch of the same name is
   * another repository's, and is left out.
   */
  readPullRequests: {
    reading: (branch) => `the pull requests from branch ${branch}`,
    read: async (board, via, branch, addressed) => {
      const query = (page) => repositoryQuery(board, `pullRequests(headRefName: ${literal(branch)}, states: [OPEN, MERGED, CLOSED], ${page}) { pageInfo { hasNextPage endCursor } nodes { number state headRefOid baseRefName headRepository { nameWithOwner } } }`);
      const nodes = (await everyPage('readPullRequests', board, via, query, (data) => heldIn('readPullRequests', board, data, 'pullRequests', addressed), addressed))
        .filter((node) => node.headRepository && ofRepository(board, node.headRepository.nameWithOwner));
      for (const node of nodes.filter((node) => node.state === 'CLOSED')) {
        if (!Number.isSafeInteger(node.number) || node.number <= 0) fail('readPullRequests', board, `${addressed}gh answered an invalid CLOSED pull request number`);
        if (typeof node.headRefOid !== 'string' || node.headRefOid.length !== 40 || !FULL_SHA.test(node.headRefOid)) fail('readPullRequests', board, `${addressed}gh answered an invalid CLOSED pull request headRefOid`);
      }
      const inState = (state) => nodes.filter((node) => node.state === state).map(pullRequestOf);
      return { open: inState('OPEN'), merged: inState('MERGED'), closed: inState('CLOSED') };
    },
  },
  /**
   * For each of `names`, whether the repository holds a branch of that name, as an object keyed by
   * name, read from the repository's branches a page at a time.
   */
  readBranches: {
    reading: (names) => `the branches ${names.join(', ')}`,
    read: async (board, via, names, addressed) => {
      const query = (page) => repositoryQuery(board, `refs(refPrefix: "refs/heads/", ${page}) { pageInfo { hasNextPage endCursor } nodes { name } }`);
      const held = new Set((await everyPage('readBranches', board, via, query, (data) => heldIn('readBranches', board, data, 'refs', addressed), addressed)).map((ref) => ref.name));
      return Object.fromEntries(names.map((name) => [name, held.has(name)]));
    },
  },
  /**
   * Card `number`'s blockers: each issue GitHub's "blocked by" relationship on it names
   * (`R-SCHED-142`), read a page at a time, as `{ number, repository, state, reason, closedAt }`,
   * `repository` the `owner/name` it is in, `state` `open` or `closed`, `reason` the close reason
   * the forge shows, as its `IssueStateReason` spells it, or null, and `closedAt` its close time or
   * null. One card's read, never nested in the board read, so it fails alone (the architect's
   * placement P1 on #1815).
   */
  readBlockers: {
    reading: (number) => `card #${number}'s blockers`,
    read: async (board, via, number, addressed) => {
      const query = (page) => repositoryQuery(board, `issue(number: ${numbered('readBlockers', board, number)}) { blockedBy(${page}) { pageInfo { hasNextPage endCursor } nodes { number state stateReason closedAt repository { nameWithOwner } } } }`);
      const connectionOf = (data) => {
        const issue = heldIn('readBlockers', board, data, 'issue', addressed);
        if (!Array.isArray(issue.blockedBy?.nodes) || typeof issue.blockedBy.pageInfo?.hasNextPage !== 'boolean') fail('readBlockers', board, `${addressed}gh answered no blockedBy connection`);
        return issue.blockedBy;
      };
      return (await everyPage('readBlockers', board, via, query, connectionOf, addressed)).map((node) => blockerOf(board, node, addressed));
    },
  },
  /** The full SHA of the commit the repository holds branch `branch` at, or null where it holds no such branch. */
  readBranchHead: {
    reading: (branch) => `branch ${branch}'s head`,
    read: async (board, via, branch, addressed) => {
      const data = await asked('readBranchHead', board, repositoryQuery(board, `ref(qualifiedName: ${literal(`refs/heads/${branch}`)}) { target { oid } }`), via, addressed);
      if (!data?.repository) fail('readBranchHead', board, `${addressed}gh answered no repository`);
      const { ref } = data.repository;
      if (ref === null) return null;
      if (!FULL_SHA.test(ref?.target?.oid ?? '')) fail('readBranchHead', board, `${addressed}gh answered no head commit`);
      return ref.target.oid;
    },
  },
  /**
   * Pull request `number`'s diff, as the forge serves it under the diff's media type. A diff the
   * forge declines to serve rejects with the forge's reason, and with the code `DIFF_TOO_LARGE`
   * where the forge says it is too large.
   */
  readDiff: {
    reading: (number) => `pull request #${number}'s diff`,
    read: (board, via, number, addressed) => restRead('readDiff', board, via, `pulls/${numbered('readDiff', board, number)}`, ['-H', DIFF_HEADER, '--allow-escape-sequences'], addressed, tooLarge),
  },
  /**
   * The merge base the forge computes pull request `number`'s diff from, as `{ base, head,
   * mergeBase }`: its base branch and head SHA, read first, and the merge base of the two the
   * forge's comparison answers, which is what a pull request's diff is taken against.
   */
  readMergeBase: {
    reading: (number) => `pull request #${number}'s merge base`,
    read: async (board, via, number, addressed) => {
      const query = repositoryQuery(board, `pullRequest(number: ${numbered('readMergeBase', board, number)}) { baseRefName headRefOid }`);
      const { baseRefName: base, headRefOid: head } = heldIn('readMergeBase', board, await asked('readMergeBase', board, query, via, addressed), 'pullRequest', addressed);
      const compared = JSON.parse(await restRead('readMergeBase', board, via, `compare/${base}...${head}`, [], addressed));
      const mergeBase = compared?.merge_base_commit?.sha;
      if (!mergeBase) fail('readMergeBase', board, `${addressed}gh answered no merge base`);
      return { base, head, mergeBase };
    },
  },
  /** The forge's current mergeability answer for pull request `number`. */
  readMergeable: {
    reading: (number) => `pull request #${number}'s mergeability`,
    read: async (board, via, number, addressed) => {
      const query = repositoryQuery(board, `pullRequest(number: ${numbered('readMergeable', board, number)}) { mergeable }`);
      const pull = heldIn('readMergeable', board, await asked('readMergeable', board, query, via, addressed), 'pullRequest', addressed);
      const states = { MERGEABLE: 'mergeable', CONFLICTING: 'conflicting', UNKNOWN: 'unknown' };
      if (!Object.hasOwn(states, pull.mergeable)) fail('readMergeable', board, `${addressed}gh answered mergeable ${pull.mergeable}`);
      return states[pull.mergeable];
    },
  },
  /** Pull request `number`'s description, as the forge answers it. GitHub's schema gives it as `String!`, the empty string where it has none. */
  readPullRequestBody: {
    reading: (number) => `pull request #${number}'s description`,
    read: async (board, via, number, addressed) => {
      const query = repositoryQuery(board, `pullRequest(number: ${numbered('readPullRequestBody', board, number)}) { body }`);
      return heldIn('readPullRequestBody', board, await asked('readPullRequestBody', board, query, via, addressed), 'pullRequest', addressed).body;
    },
  },
  /** Every comment on pull request `number`, oldest first, with its author, edit and permission. */
  readComments: {
    reading: (number) => `pull request #${number}'s comments`,
    read: async (board, via, number, addressed) => {
      const query = (page) => repositoryQuery(board, `pullRequest(number: ${numbered('readComments', board, number)}) { comments(${page}) { pageInfo { hasNextPage endCursor } nodes { ${COMMENT_FIELDS} } } }`);
      const nodes = await everyPage('readComments', board, via, query, (data) => heldIn('readComments', board, data, 'pullRequest', addressed).comments, addressed);
      return commentsOf('readComments', board, via, nodes, addressed);
    },
  },
  /** Every comment on issue `number`, oldest first, with its author, edit and permission. */
  readIssueComments: {
    reading: (number) => `issue #${number}'s comments`,
    read: async (board, via, number, addressed) => {
      const query = (page) => repositoryQuery(board, `issue(number: ${numbered('readIssueComments', board, number)}) { comments(${page}) { pageInfo { hasNextPage endCursor } nodes { ${COMMENT_FIELDS} } } }`);
      const nodes = await everyPage('readIssueComments', board, via, query, (data) => heldIn('readIssueComments', board, data, 'issue', addressed).comments, addressed);
      return commentsOf('readIssueComments', board, via, nodes, addressed);
    },
  },
  /**
   * The repository's default branch, as `{ name, head }`: its name and the full SHA of its head
   * commit. A repository with no default branch, as an empty one has none, rejects naming it.
   */
  readDefaultBranch: {
    reading: () => 'the default branch',
    read: async (board, via, target, addressed) => {
      const data = await asked('readDefaultBranch', board, repositoryQuery(board, 'defaultBranchRef { name target { oid } }'), via, addressed);
      if (!data?.repository) fail('readDefaultBranch', board, `${addressed}gh answered no repository`);
      const branch = data.repository.defaultBranchRef;
      if (!branch) fail('readDefaultBranch', board, `${addressed}${board.repo} holds no default branch`);
      if (typeof branch.name !== 'string' || !FULL_SHA.test(branch.target?.oid ?? '')) fail('readDefaultBranch', board, `${addressed}gh answered no name or head commit`);
      return { name: branch.name, head: branch.target.oid };
    },
  },
  /**
   * Issue `number`, open or closed, as `{ number, title, body, state, author, labels }`: its title,
   * its body, the empty string where it has none, `open` or `closed`, its author's login, or null
   * where the account was deleted, and every label's name across pages, in the order gh answers them.
   */
  readIssue: {
    reading: (number) => `issue #${number}`,
    read: async (board, via, number, addressed) => {
      const query = (page) => repositoryQuery(board, `issue(number: ${numbered('readIssue', board, number)}) { number title body state author { login } repository { nameWithOwner } labels(${page}) { pageInfo { hasNextPage endCursor } nodes { name } } }`);
      const labels = [];
      for (let after = '';;) {
        const issue = issueIn('readIssue', board, await readRunner(graphqlRequest(query(`first: ${PAGE}${after}`)), via), addressed);
        if (issue === null) return null;
        labels.push(...issue.labels.nodes.map((label) => label.name));
        const state = stateOf('readIssue', board, issue, addressed);
        if (!issue.labels.pageInfo.hasNextPage) return { number: issue.number, title: issue.title, body: issue.body, state, author: issue.author?.login ?? null, labels };
        after = `, after: ${literal(issue.labels.pageInfo.endCursor)}`;
      }
    },
  },
  /**
   * The issue's opening, current body and body revisions, oldest first.
   *
   * D16 rule 3 measurements:
   * A, 2026-11-10: gh api graphql -f query='query { repository(owner: "williacj", name: "rigger") { issue(number: 1302) { createdAt author { login } body userContentEdits(first: 100) { pageInfo { hasNextPage endCursor } nodes { editedAt editor { login } deletedAt diff } } } } }'
   * A returned four full bodies (10021, 9926, 8192, 8209 characters); newest diff byte-equal
   * to body, oldest editedAt equal to createdAt. The fallback is inactive for that capture (W7).
   * A's edit times have second precision; the record cannot supply finer edit times (W9).
   * B, 2026-11-10: gh api graphql -f query='query { __type(name: "UserContentEdit") { name fields { name type { kind name ofType { kind name ofType { kind name } } } } } }'
   * B declares nullable deletedAt, deletedBy and diff. C's null deleted snapshot kept its
   * flag and identity, without digest/items (W1, W13).
   * C, 2026-11-11 UTC: npm test -- --test-timeout=120000 test/acceptance-history.test.mjs
   * C's edit after the last move produced no further read or history after manual time advanced
   * a minute: edits beyond the last column change remain outside its snapshots (W2).
   * C's failed first/continuation page, deadline and unavailable undeleted body left only the
   * accepted transition; an L0 write-record or transition refusal sent no history read (W8).
   * C's null opener/editor, including a deleted revision's editor, refused the whole read with
   * issue/revision context; L2 retained its accepted transition without history (M15).
   * C retained all 201 same-second revisions in connection order, without inventing precision (W9).
   */
  readIssueHistory: {
    reading: (number) => `issue #${number}'s body history`,
    read: async (board, via, number, addressed) => {
      const loginOf = (actor, revision) => {
        if (typeof actor?.login !== 'string' || actor.login === '') fail('readIssueHistory', board, `${addressed}${revision} has no login`);
        return actor.login;
      };
      const query = (page) => repositoryQuery(board, `issue(number: ${numbered('readIssueHistory', board, number)}) { createdAt author { login } body userContentEdits(${page}) { pageInfo { hasNextPage endCursor } nodes { editedAt editor { login } deletedAt diff } } }`);
      let opened, body;
      const nodes = await everyPage('readIssueHistory', board, via, query, (data) => {
        const found = heldIn('readIssueHistory', board, data, 'issue', addressed);
        const by = loginOf(found.author, 'opening revision');
        opened ??= { at: found.createdAt, by };
        body ??= found.body;
        return found.userContentEdits;
      }, addressed);
      return {
        opened, body,
        revisions: nodes.toReversed().map(({ editedAt, editor, deletedAt, diff }, index) => {
          if (deletedAt === null && typeof diff !== 'string') fail('readIssueHistory', board, `${addressed}revision ${index + 1} at ${editedAt} has no available body`);
          return { editedAt, editor: loginOf(editor, `revision ${index + 1} at ${editedAt}`), deleted: deletedAt !== null, body: diff };
        }),
      };
    },
  },
  /**
   * Issue `number`'s timeline of comments, label changes, closes and reopens, oldest first, across
   * every page, as `TIMELINE_ENTRIES` answers each entry. A page that fails fails the whole read.
   */
  readIssueTimeline: {
    reading: (number) => `issue #${number}'s timeline`,
    read: async (board, via, number, addressed) => {
      const query = (page) => repositoryQuery(board, `issue(number: ${numbered('readIssueTimeline', board, number)}) { timelineItems(itemTypes: [${Object.keys(TIMELINE_ENTRIES).join(', ')}], ${page}) { pageInfo { hasNextPage endCursor } nodes { __typename ${TIMELINE_SELECTION} } } }`);
      const nodes = await everyPage('readIssueTimeline', board, via, query, (data) => heldIn('readIssueTimeline', board, data, 'issue', addressed).timelineItems, addressed);
      const kinds = Object.values(TIMELINE_ENTRIES).map(({ type }) => type);
      const unknown = nodes.find((node) => !kinds.includes(node.__typename));
      if (unknown) fail('readIssueTimeline', board, `${addressed}gh answered an entry of type ${unknown.__typename}`);
      const comments = await commentsOf('readIssueTimeline', board, via, nodes.filter((node) => node.__typename === 'IssueComment'), addressed);
      return nodes.map((node) => {
        const [, { kind, label }] = Object.entries(TIMELINE_ENTRIES).find(([, { type }]) => type === node.__typename);
        if (kind === 'comment') return { kind, ...comments.shift() };
        return { kind, createdAt: node.createdAt, actor: node.actor?.login ?? null, ...(label && { label: node.label.name }) };
      });
    },
  },
  /**
   * Issue `number`'s label changes, each label added to it or removed from it, oldest first in the
   * order the forge answers its events, across every page, as `{ kind, label, actor, createdAt }`:
   * `kind` `labeled` or `unlabeled`, and `actor` the login that made it, or null where the account
   * was deleted. They are read from the issue's events over REST, apart from its timeline, so a
   * timeline read that fails leaves this one to answer whether the issue ever held a label. Any
   * other event is left out, and a page that fails fails the whole read.
   */
  readIssueLabelChanges: {
    reading: (number) => `issue #${number}'s label changes`,
    read: async (board, via, number, addressed) => {
      const issue = numbered('readIssueLabelChanges', board, number);
      const changes = [];
      for (let page = 1, listed = []; page === 1 || listed.length === PAGE; page += 1) {
        listed = JSON.parse(await restRead('readIssueLabelChanges', board, via, `issues/${issue}/events?per_page=${PAGE}&page=${page}`, [], addressed));
        if (!Array.isArray(listed)) fail('readIssueLabelChanges', board, `${addressed}gh answered no list of events`);
        for (const event of listed.filter((each) => ['labeled', 'unlabeled'].includes(each?.event))) {
          if (typeof event.label?.name !== 'string' || typeof event.created_at !== 'string') fail('readIssueLabelChanges', board, `${addressed}gh answered a label event with no label or time`);
          changes.push({ kind: event.event, label: event.label.name, actor: event.actor?.login ?? null, createdAt: event.created_at });
        }
      }
      return changes;
    },
  },
  /**
   * The numbers of the repository's open issues carrying `label`, read by label from its issues,
   * which hold no pull request, and never through the search index, across every page.
   */
  readLabelledIssues: {
    reading: (label) => `the open issues labelled ${label}`,
    read: async (board, via, label, addressed) => {
      const query = (page) => repositoryQuery(board, `issues(states: [OPEN], labels: [${literal(label)}], ${page}) { pageInfo { hasNextPage endCursor } nodes { number } }`);
      return (await everyPage('readLabelledIssues', board, via, query, (data) => heldIn('readLabelledIssues', board, data, 'issues', addressed), addressed)).map((node) => node.number);
    },
  },
  /**
   * The number of the repository's newest issue or pull request, or 0 where it holds none: the
   * issues list holds pull requests beside issues, newest created first.
   */
  readNewestNumber: {
    reading: () => 'the newest issue or pull request',
    read: async (board, via, target, addressed) => {
      const [newest] = JSON.parse(await restRead('readNewestNumber', board, via, 'issues?state=all&sort=created&direction=desc&per_page=1', [], addressed));
      return newest?.number ?? 0;
    },
  },
  /**
   * The repository's visibility and the kind of account that owns it, as `{ visibility, owner }`:
   * `public`, `private` or `internal`, and `user` or `organization`.
   */
  readVisibility: {
    reading: () => 'the visibility',
    read: async (board, via, target, addressed) => {
      const repository = (await asked('readVisibility', board, repositoryQuery(board, 'visibility owner { __typename }'), via, addressed))?.repository;
      const visibility = named({ PUBLIC: 'public', PRIVATE: 'private', INTERNAL: 'internal' }, repository?.visibility);
      const owner = ownerKind(repository?.owner?.__typename);
      if (!visibility || !owner) fail('readVisibility', board, `${addressed}gh answered no visibility or owner`);
      return { visibility, owner };
    },
  },
  /**
   * The repository's own Actions policies, those whose `source_type` is `Repository`, each as
   * `eventPolicyOf` answers its detail read, in the order the list answers them: the list read,
   * then each own policy's detail read, which alone answers its conditions and rules (measured on
   * williacj/rigger, 2026-11-09). A policy inherited from an organization or enterprise is never
   * read past the list. A read that fails fails the whole read, as `doctor` takes it.
   */
  readEventPolicies: {
    reading: () => 'the Actions event policies',
    read: async (board, via, target, addressed) => {
      const policies = [];
      for (const id of await policyIds('readEventPolicies', board, via, addressed)) policies.push(await policyOf('readEventPolicies', board, via, id, `${addressed}policy ${id}, `));
      return policies;
    },
  },
  /** The ids of the repository's own Actions policies, every page of their list read, as `readEventPolicies` reads them. */
  readEventPolicyList: {
    reading: () => 'the Actions event policies',
    read: (board, via, target, addressed) => policyIds('readEventPolicyList', board, via, addressed, { complete: true }),
  },
  /** Policy `id`'s detail, as `eventPolicyOf` answers it: a read of its own, refused alone. */
  readEventPolicy: {
    reading: (id) => `the Actions event policy ${id}`,
    read: (board, via, id, addressed) => policyOf('readEventPolicy', board, via, positive(id) ? id : fail('readEventPolicy', board, `${id} is not a policy id`), addressed, { whole: true }),
  },
  /**
   * The repository's own rulesets, active or not, each as `rulesetOf` answers it: the list, every
   * page read, names them, and only each one's detail answers its rules (measured with gh 2.105.0
   * on williacj/rigger, 2026-12-18).
   */
  readRulesets: {
    reading: () => 'the rulesets',
    read: async (board, via, target, addressed) => {
      const rulesets = [];
      for (const id of await rulesetIds('readRulesets', board, via, addressed)) rulesets.push(await rulesetOf('readRulesets', board, via, id, `${addressed}ruleset ${id}, `));
      return rulesets;
    },
  },
  /** The ids of the repository's own rulesets, every page of their list read, as `readRulesets` reads them. */
  readRulesetList: {
    reading: () => 'the rulesets',
    read: (board, via, target, addressed) => rulesetIds('readRulesetList', board, via, addressed),
  },
  /** Ruleset `id`'s detail, as `rulesetOf` answers it: a read of its own, refused alone. */
  readRuleset: {
    reading: (id) => `the ruleset ${id}`,
    read: (board, via, id, addressed) => rulesetOf('readRuleset', board, via, positive(id) ? id : fail('readRuleset', board, `${id} is not a ruleset id`), addressed),
  },
  /**
   * Each rule requiring a status check on `branch`, kept apart from every other: a ruleset's as
   * `{ source: 'ruleset', ruleset, sourceType, checks }`, its ruleset's id and source type, and
   * classic branch protection's as `{ source: 'protection', checks }`, each check `{ context,
   * integrationId }`, `integrationId` null where none is pinned or the pin is any App's (`-1`), and
   * classic protection's `contexts` each a check where its `checks` name no such context. Protection
   * the forge answers "Branch not protected" for is absent, and no rule. `readEffectiveRules` merges
   * what this keeps apart.
   */
  readBranchRules: {
    reading: (branch) => `the rules for branch ${branch}`,
    read: async (board, via, branch, addressed) => [...await rulesetRulesOf('readBranchRules', board, via, branch, addressed), ...await protectionOf('readBranchRules', board, via, branch, addressed)],
  },
  /** The rulesets' rules requiring a status check on `branch`, as `readBranchRules` reads them: a request of its own, refused alone. */
  readRulesetRules: {
    reading: (branch) => `the ruleset rules for branch ${branch}`,
    read: (board, via, branch, addressed) => rulesetRulesOf('readRulesetRules', board, via, branch, addressed),
  },
  /** Classic branch protection's rule on `branch`, as `readBranchRules` reads it: a request of its own, refused alone. */
  readProtection: {
    reading: (branch) => `the classic protection of branch ${branch}`,
    read: (board, via, branch, addressed) => protectionOf('readProtection', board, via, branch, addressed),
  },
  /** The role account `login` holds on the repository, as `permissionOf` answers it. */
  readPermission: {
    reading: (login) => `${login}'s permission`,
    read: (board, via, login, addressed) => permissionOf('readPermission', board, via, login, addressed),
  },
  /**
   * Pull request `number`, whatever its state or the repository its head is in, as `{ number,
   * head, branch, base, state, headRepository, fromRepository }`: `head` and `base` as
   * `pullRequestOf` names them, `branch` its head branch's name, `state` one of `open`, `closed` or `merged`, `headRepository` the head's repository
   * as `owner/name`, or null where it was deleted, and `fromRepository` whether that is the board's
   * repository. A fork's pull request is answered, not left out: refusing one is its caller's call.
   */
  readPullRequestByNumber: {
    reading: (number) => `pull request #${number}`,
    read: async (board, via, number, addressed) => {
      const query = repositoryQuery(board, `pullRequest(number: ${numbered('readPullRequestByNumber', board, number)}) { number state headRefOid headRefName baseRefName headRepository { nameWithOwner } }`);
      const pull = heldIn('readPullRequestByNumber', board, await asked('readPullRequestByNumber', board, query, via, addressed), 'pullRequest', addressed);
      const states = { OPEN: 'open', CLOSED: 'closed', MERGED: 'merged' };
      if (!Object.hasOwn(states, pull.state)) fail('readPullRequestByNumber', board, `${addressed}gh answered state ${pull.state}`);
      const headRepository = pull.headRepository?.nameWithOwner ?? null;
      const { head, base } = pullRequestOf(pull);
      return { number: pull.number, head, branch: pull.headRefName, base, state: states[pull.state], headRepository, fromRepository: headRepository !== null && ofRepository(board, headRepository) };
    },
  },
};

/** What a read of a GitHub enum answers for `said`, by `names`, or undefined for any other. */
const named = (names, said) => (typeof said === 'string' && Object.hasOwn(names, said) ? names[said] : undefined);

/** The one mapping of GitHub's owner kinds, `User` and `Organization`, to `readVisibility`'s, or undefined for any other ("The owner's kind"). */
export const ownerKind = (said) => named({ User: 'user', Organization: 'organization' }, said);

/** What the policy reads send after `-X GET`: the API version GitHub serves the policy endpoints at. */
const POLICY_HEADERS = ['-H', API_VERSION_HEADER];

/** Whether `value` is an id the forge gives: a positive whole number. */
const positive = (value) => Number.isSafeInteger(value) && value > 0;

/**
 * The ids of the repository's own Actions policies, those whose `source_type` is `Repository`, every
 * page of the list read for `operation`. Where `complete`, as setup-gate reads it, a policy listed
 * with no source type fails the read rather than being left out, as `doctor`'s read leaves it.
 */
async function policyIds(operation, board, via, addressed, { complete = false } = {}) {
  const own = [];
  for (let page = 1, listed = []; page === 1 || listed.length === PAGE; page += 1) {
    listed = JSON.parse(await restRead(operation, board, via, `actions/policies?per_page=${PAGE}&page=${page}`, POLICY_HEADERS, addressed))?.policies;
    if (!Array.isArray(listed)) fail(operation, board, `${addressed}gh answered no policies`);
    if (complete && !listed.every((policy) => positive(policy?.id))) fail(operation, board, `${addressed}gh answered a policy with no id`);
    if (complete && !listed.every((policy) => typeof policy?.source_type === 'string')) fail(operation, board, `${addressed}gh answered a policy with no source type`);
    own.push(...listed.filter((policy) => policy?.source_type === 'Repository').map(({ id }) => (positive(id) ? id : fail(operation, board, `${addressed}gh answered a policy with no id`))));
  }
  return own;
}

/** The ids of the repository's own rulesets, every page of the list read for `operation`. */
async function rulesetIds(operation, board, via, addressed) {
  const ids = [];
  for (let page = 1, listed = []; page === 1 || listed.length === PAGE; page += 1) {
    listed = JSON.parse(await restRead(operation, board, via, `rulesets?includes_parents=false&per_page=${PAGE}&page=${page}`, [], addressed));
    if (!Array.isArray(listed)) fail(operation, board, `${addressed}gh answered no list of rulesets`);
    for (const ruleset of listed) ids.push(positive(ruleset?.id) ? ruleset.id : fail(operation, board, `${addressed}gh answered ${isObject(ruleset) ? 'a ruleset with no id' : 'a ruleset that is not an object'}`));
  }
  return ids;
}

/**
 * Ruleset `id`'s detail, read for `operation`, as `{ id, name, enforcement, branches, rules }`,
 * `branches` its `ref_name` condition's `{ include, exclude }`, null where it has none, and its
 * rules each `{ type, parameters }`, `parameters` null where the forge answered none; `addressed`
 * names the ruleset.
 */
const rulesetOf = async (operation, board, via, id, addressed) => {
  const held = JSON.parse(await restRead(operation, board, via, `rulesets/${id}`, [], addressed));
  const missing = [['id', held?.id === id], ['name', typeof held?.name === 'string'], ['enforcement', typeof held?.enforcement === 'string'], ['list of rules', Array.isArray(held?.rules)]].find(([, present]) => !present);
  const refs = held?.conditions?.ref_name ?? null;
  const why = missing ? `no ${missing[0]}` : refs !== null && !(strings(refs.include ?? []) && strings(refs.exclude ?? [])) ? 'a ref_name that is not lists of patterns'
    : held.rules.some((rule) => typeof rule?.type !== 'string') ? 'a rule with no type' : held.rules.some((rule) => rule.type === 'required_status_checks' && !contexted(rule.parameters?.required_status_checks)) ? 'a required check with no context' : null;
  if (why) fail(operation, board, `${addressed}gh answered ${why}`);
  const branches = refs && { include: [...(refs.include ?? [])], exclude: [...(refs.exclude ?? [])] };
  return { id, name: held.name, enforcement: held.enforcement, branches, rules: held.rules.map(({ type, parameters = null }) => ({ type, parameters })) };
};

/** `checks` as `{ context, integrationId }`, each pin read from `pin`, `-1` any App's and so none, or `refuse` called where one names no context. */
const checksOf = (refuse, checks, pin) => {
  const pinned = (value) => value === undefined || value === null || Number.isSafeInteger(value);
  return contexted(checks) && checks.every((check) => pinned(check[pin]))
    ? checks.map((check) => ({ context: check.context, integrationId: check[pin] === -1 ? null : check[pin] ?? null })) : refuse('a required check with no context');
};

/** Each ruleset rule requiring a status check on `branch`, every page read for `operation`, as `readBranchRules` answers it. */
async function rulesetRulesOf(operation, board, via, branch, addressed) {
  const refuse = (why) => fail(operation, board, `${addressed}gh answered ${why}`);
  const rules = [];
  for (let page = 1, listed = []; page === 1 || listed.length === PAGE; page += 1) {
    listed = JSON.parse(await restRead(operation, board, via, `rules/branches/${encodeURIComponent(branch)}?per_page=${PAGE}&page=${page}`, [], addressed));
    if (!Array.isArray(listed)) refuse('no list of rules');
    for (const rule of listed) {
      if (typeof rule?.type !== 'string') refuse('a rule with no type');
      if (rule.type !== 'required_status_checks') continue;
      if (!positive(rule.ruleset_id) || typeof rule.ruleset_source_type !== 'string') refuse(positive(rule.ruleset_id) ? 'a rule with no ruleset source type' : 'a rule with no ruleset id');
      rules.push({ source: 'ruleset', ruleset: rule.ruleset_id, sourceType: rule.ruleset_source_type, checks: checksOf(refuse, rule.parameters?.required_status_checks, 'integration_id') });
    }
  }
  return rules;
}

/** Classic branch protection's rule on `branch`, read for `operation`, as `readBranchRules` answers it: none where the branch is not protected. */
async function protectionOf(operation, board, via, branch, addressed) {
  const refuse = (why) => fail(operation, board, `${addressed}gh answered ${why}`);
  const said = await readRunner(['api', `repos/${board.repo}/branches/${encodeURIComponent(branch)}/protection`, '-X', 'GET'], via);
  if (said.status !== 0 && (said.timedOut || !NOT_PROTECTED.test(firstLine(said)))) fail(operation, board, `${addressed}${firstLine(said)}`);
  const guarded = said.status === 0 ? JSON.parse(said.stdout) : {};
  if (!isObject(guarded)) refuse('protection that is not an object');
  const classic = guarded.required_status_checks;
  if (classic !== undefined && !isObject(classic)) refuse('required_status_checks that is not an object');
  if (!classic) return [];
  const checks = checksOf(refuse, classic.checks, 'app_id');
  const contexts = classic.contexts ?? [];
  if (!Array.isArray(contexts) || !contexts.every((context) => typeof context === 'string')) refuse('protection contexts that are not a list of names');
  const unnamed = contexts.filter((context) => !checks.some((check) => check.context === context));
  return [{ source: 'protection', checks: [...checks, ...unnamed.map((context) => ({ context, integrationId: null }))] }];
}

/** Whether `value` is a JSON object: not null and not a list. */
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Whether `checks` is a list of required checks, each naming its context. */
const contexted = (checks) => Array.isArray(checks) && checks.every((check) => typeof check?.context === 'string');

/**
 * Why a policy's detail does not say what it covers and allows, as setup-gate reads it (Table M),
 * or null where it does: `conditions` an object whose `workflow_path`, where it has one, is lists
 * of patterns, and `rules` a list each of whose rules is an object naming its type. A policy with
 * no `workflow_path` condition says what it covers.
 */
const incomplete = (held) => {
  const path = held?.conditions?.workflow_path;
  if (!isObject(held?.conditions)) return 'conditions that are not an object';
  if ('workflow_path' in held.conditions && !(isObject(path) && strings(path.include ?? []) && strings(path.exclude ?? []))) return 'a workflow_path that is not lists of patterns';
  if (!Array.isArray(held.rules)) return 'no list of rules';
  return held.rules.every((rule) => isObject(rule) && typeof rule.type === 'string') ? null : 'a rule with no type';
};

/**
 * Policy `id`'s detail, read for `operation`, as `eventPolicyOf` answers it; `addressed` names the
 * policy. Where `whole`, as setup-gate reads it, a detail `incomplete` names fails the read,
 * where `doctor`'s read takes missing conditions or rules as none and leaves an untyped rule out.
 */
const policyOf = async (operation, board, via, id, addressed, { whole = false } = {}) => {
  const held = JSON.parse(await restRead(operation, board, via, `actions/policies/${id}`, POLICY_HEADERS, addressed));
  const why = whole && incomplete(held);
  if (why) fail(operation, board, `${addressed}gh answered ${why}`);
  return eventPolicyOf(operation, board, held, id, addressed);
};

/** Whether `value` is an array of strings, as a policy's patterns and events are answered. */
const strings = (value) => Array.isArray(value) && value.every((each) => typeof each === 'string');

/**
 * One policy as its detail read for `operation` answered it, as `{ id, name, enforcement, workflowPath, events }`:
 * `workflowPath` null where it has no `workflow_path` condition, else its `include` and
 * `exclude` patterns; `events` each `restrict_action_events` rule's allowed events. Any other
 * rule is left out, and an answer of any other shape fails the read.
 */
function eventPolicyOf(operation, board, held, id, addressed) {
  const refuse = (why) => fail(operation, board, `${addressed}gh answered ${why}`);
  if (held?.id !== id || typeof held.name !== 'string' || typeof held.enforcement !== 'string' || !Array.isArray(held.rules ?? [])) refuse('no policy id, name, enforcement or list of rules');
  const path = held.conditions?.workflow_path ?? null;
  if (path !== null && (!strings(path.include ?? []) || !strings(path.exclude ?? []))) refuse('a workflow_path that is not lists of patterns');
  const events = (held.rules ?? []).filter((rule) => rule?.type === 'restrict_action_events').map((rule) => (strings(rule.parameters?.allowed_events) ? [...rule.parameters.allowed_events] : refuse('a restrict_action_events rule with no list of allowed events')));
  return { id, name: held.name, enforcement: held.enforcement, workflowPath: path && { include: [...(path.include ?? [])], exclude: [...(path.exclude ?? [])] }, events };
}

/** The git modes of a file whose text a read answers: a regular file, and an executable one. */
const FILE_MODES = [0o100644, 0o100755];

/** What each other git mode a tree entry can hold is, as a failure names it. */
const ENTRY_KINDS = { [0o040000]: 'a directory', [0o120000]: 'a symbolic link', [0o160000]: 'a submodule' };

/**
 * Whether `path` names an entry within a commit's tree as a read sends it: not empty, not from the
 * root, and with no empty, `.` or `..` segment, each of which names something else or nothing.
 */
const withinCommit = (path) => typeof path === 'string' && path !== '' && !path.startsWith('/')
  && path.split('/').every((segment) => !['', '.', '..'].includes(segment));

/**
 * The text of the file at `path` in `commit`, or null where the forge's answer shows the commit
 * holding no entry there. An answer that does not show the commit rejects naming it, so a missing
 * commit is never read as a missing file. A directory, a symbolic link, a submodule and a binary
 * file each reject naming the path and what it is, the link's target never answered in its place;
 * so does a file the forge does not send whole, with no part of its text.
 */
async function fileAt(board, via, commit, path, addressed) {
  const refuse = (why) => fail('readFileAt', board, `${addressed}${why}`);
  if (typeof commit !== 'string' || !FULL_SHA.test(commit)) refuse(`${commit} is not a commit's full SHA`);
  if (!withinCommit(path)) refuse(`${JSON.stringify(path)} is not a path within a commit`);
  const query = repositoryQuery(board, `object(oid: ${literal(commit)}) { ... on Commit { oid file(path: ${literal(path)}) { mode type object { ... on Blob { text isBinary isTruncated byteSize } } } } }`);
  const said = await readRunner(graphqlRequest(query), via);
  const data = notFoundAt(said, ['repository', 'object', 'file']) ?? answerOf('readFileAt', board, said, addressed);
  if (!data?.repository) refuse('gh answered no repository');
  const { object } = data.repository;
  if (typeof object?.oid !== 'string' || object.oid.toLowerCase() !== commit.toLowerCase() || !Object.hasOwn(object, 'file')) {
    refuse(`gh answered no commit ${commit}`);
  }
  const { file } = object;
  if (file === null) return null;
  if (!FILE_MODES.includes(file?.mode) || file.type !== 'blob') {
    refuse(`${path} is ${ENTRY_KINDS[file?.mode] ?? `an entry of mode ${file?.mode} and type ${file?.type}`}, not a file`);
  }
  const blob = file.object;
  if (blob?.isBinary !== false) refuse(`${path} is a binary file`);
  if (blob.isTruncated !== false || typeof blob.text !== 'string' || Buffer.byteLength(blob.text) !== blob.byteSize) {
    refuse(`gh did not send ${path} whole, ${blob.byteSize} bytes`);
  }
  return blob.text;
}

/**
 * `REPOSITORY_READS` on `board`, each taking what it reads, sent as `send`, `emitter` and
 * `timeout` say.
 */
export function repositoryReads(board, { send, emitter, timeout } = {}) {
  const via = { send, emitter, timeout };
  const reads = Object.fromEntries(Object.entries(REPOSITORY_READS).map(([operation, { reading: what, read }]) => [
    operation,
    (target) => {
      const addressed = reading(board, what(target));
      return labelled(operation, board, addressed, () => read(board, via, target, addressed));
    },
  ]));
  reads.readCheckStates = (sha, required) => {
    const addressed = reading(board, `checks at ${sha}`);
    return labelled('readCheckStates', board, addressed, () => checkStates(board, via, sha, required, addressed));
  };
  reads.readEffectiveRules = (branch) => {
    const addressed = reading(board, `effective rules for branch ${branch}`);
    return labelled('readEffectiveRules', board, addressed, () => effectiveRules(board, via, branch, addressed));
  };
  reads.readEnvironment = (name) => {
    const addressed = reading(board, `environment ${name}`);
    return labelled('readEnvironment', board, addressed, () => environment(board, via, name, addressed));
  };
  /** The named environment variable's value, or null when its endpoint answers not found. */
  reads.readEnvironmentVariable = (name, variable) => {
    const addressed = reading(board, `environment ${name}'s variable ${variable}`);
    return labelled('readEnvironmentVariable', board, addressed, async () => {
      const held = await environmentRead('readEnvironmentVariable', board, via, `environments/${encodeURIComponent(name)}/variables/${encodeURIComponent(variable)}`, addressed);
      if (held === null) return null;
      if (typeof held.value !== 'string') fail('readEnvironmentVariable', board, `${addressed}gh answered no variable value`);
      return held.value;
    });
  };
  /** Presence by name, without reading a secret value; false only when its endpoint answers not found. */
  reads.readEnvironmentSecret = (name, secret) => {
    const addressed = reading(board, `environment ${name}'s secret ${secret}`);
    return labelled('readEnvironmentSecret', board, addressed, async () => {
      const held = await environmentRead('readEnvironmentSecret', board, via, `environments/${encodeURIComponent(name)}/secrets/${encodeURIComponent(secret)}`, addressed);
      if (held === null) return false;
      if (held.name !== secret) fail('readEnvironmentSecret', board, `${addressed}gh answered no secret name`);
      return true;
    });
  };
  /** Pull request `number`'s changed paths at the commit `head`, as `changedPaths` answers them. */
  reads.readChangedPaths = (number, head) => {
    const addressed = reading(board, `pull request #${number}'s changed files`);
    return labelled('readChangedPaths', board, addressed, () => changedPaths(board, via, number, head, addressed));
  };
  /**
   * The diff of the forge's comparison of the commits `base` and `head`, two full SHAs, as the forge
   * serves it under the diff's media type. A comparison the forge declines to serve rejects with the
   * forge's reason.
   */
  reads.readComparisonDiff = (base, head) => {
    const addressed = reading(board, `the comparison of ${base} and ${head}`);
    return labelled('readComparisonDiff', board, addressed, () => restRead('readComparisonDiff', board, via, `compare/${base}...${head}`, ['-H', DIFF_HEADER, '--allow-escape-sequences'], addressed));
  };
  reads.readFileAt = (commit, path) => {
    const addressed = reading(board, `${path} at ${commit}`);
    return labelled('readFileAt', board, addressed, () => fileAt(board, via, commit, path, addressed));
  };
  return reads;
}
