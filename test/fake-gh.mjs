// ABOUTME: The fake `gh`: an executable a test places first on `PATH`, answering the forge
// adapter's commands from the fake board and the fake repository, and an agent's `gh pr`
// commands from the fake repository. Test-only, and never named from src/.

import { chmodSync, closeSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

import { createFakeBoard } from './fake-board.mjs';
import { parseDocument } from '../src/substrate/forge/graphql.mjs';
import { dirname } from 'node:path';
import { branchesIn, checkedOut, commentOf, comparedIn, createFakeRepository, headIn } from './fake-repository.mjs';
import { EXIT_IF_WARMING, warmed } from './process-fixtures.mjs';
import { defaultBranchIn, entryIn, pullStateOf, recordEvent, timelineNodes } from './fake-repository.mjs';
import { blockerNode, bodyHistoryOf } from './fake-repository.mjs';
import { changedCountOf, changedFilesOf } from './fake-repository.mjs';
import { comparisonIn } from './fake-repository.mjs';

/** How the fake `gh` names a command it was run with: as the command line itself. */
const spelled = (args) => ['gh', ...args].join(' ');

/**
 * A GraphQL document with every value it carries written as `_` and every list as `[]`, and its
 * whitespace collapsed: what is left is what the request asks for, and not of what.
 */
function shapeOf(document) {
  let shape = document.replace(/"(?:[^"\\\n]|\\.)*"|-?\b\d+(?:\.\d+)?\b/g, '_');
  for (let emptied = shape.replace(/\[[^[\]]*\]/g, '[]'); emptied !== shape; emptied = shape.replace(/\[[^[\]]*\]/g, '[]')) {
    shape = emptied;
  }
  return shape.replace(/\s+/g, ' ').trim();
}

/**
 * The command `args` run as `gh`, written so that two requests differing only in the values they
 * carry are one command: a `gh api graphql -f query=` request is written with its document's
 * shape, and anything else as it was run.
 * A REST read under `repos/` is written with its path's shape, as `pathShapeOf` gives it.
 */
export function commandOf(args) {
  const [subcommand, endpoint, flag, query, ...rest] = args;
  if (subcommand === 'api' && endpoint?.startsWith('repos/')) {
    const path = pathShapeOf(endpoint);
    const valuePrefix = path.endsWith('/merge') ? 'sha=' : path.endsWith('/comments') ? 'body=' : path.endsWith('/labels') ? 'labels[]=' : null;
    if (path === 'repos/_/_/issues' && args[2] === '-X' && args[3] === 'POST'
      && args[4] === '-f' && args[5]?.startsWith('title=') && args[6] === '-f' && args[7]?.startsWith('body=')) {
      const labels = args.slice(8);
      if (labels.length >= 2 && labels.length % 2 === 0 && labels.every((word, index) => index % 2 === 0 ? word === '-f' : word.startsWith('labels[]='))) {
        return spelled(['api', path, '-X', 'POST', '-f', 'title=_', '-f', 'body=_', '-f', 'labels[]=_']);
      }
    }
    const fields = args.slice(2).map((word) => {
      if (path === 'repos/_/_/issues') {
        for (const name of ['title=', 'body=', 'labels[]=']) if (word.startsWith(name)) return `${name}_`;
      }
      return valuePrefix !== null && word.startsWith(valuePrefix) ? `${valuePrefix}_` : word;
    });
    return spelled(['api', path, ...fields]);
  }
  // `gh secret set` names the secret, then its environment and repository by flag, as `secretSet` reads them.
  if (subcommand === 'secret' && endpoint === 'set' && args.length === 7 && args[5] === '--repo') return spelled(['secret', 'set']);
  if (subcommand !== 'api' || endpoint !== 'graphql' || flag !== '-f' || !query?.startsWith('query=') || rest.length > 0) {
    return spelled(args);
  }
  return spelled(['api', 'graphql', '-f', `query=${shapeOf(query.slice('query='.length))}`]);
}

/** The command a `gh api graphql -f query=` request carrying a document of `shape` is. */
const graphql = (shape) => commandOf(['api', 'graphql', '-f', `query=${shape}`]);

/** A failure the fake `gh` answers as `gh` does: its message on stderr, and exit 1. */
class GhFailure extends Error {}

/**
 * A REST path under `repos/` with the repository written as `_/_`, every number in it as `_`, and
 * the two sides a comparison names as `_..._`, so one command answers every pull request, and
 * every comparison, of every repository. A base branch's name can hold a `/`, so a comparison's
 * sides are the whole of the path after `compare/`.
 */
function pathShapeOf(path) {
  const tail = path.split('/').slice(3).join('/');
  if (/^issues\/\d+\/labels\/[^/]+$/.test(tail)) return 'repos/_/_/issues/_/labels/_';
  if (/^environments\/[^/]+$/.test(tail)) return 'repos/_/_/environments/_';
  if (/^environments\/[^/]+\/deployment-branch-policies\?per_page=100&page=\d+$/.test(tail)) return 'repos/_/_/environments/_/deployment-branch-policies?per_page=100&page=_';
  if (/^environments\/[^/]+\/(variables|secrets)\/[^/]+$/.test(tail)) return `repos/_/_/environments/_/${tail.split('/')[2]}/_`;
  if (/^rules\/branches\/[^?]+\?per_page=100&page=\d+$/.test(tail)) return 'repos/_/_/rules/branches/_?per_page=100&page=_';
  if (/^branches\/[^/]+\/protection$/.test(tail)) return 'repos/_/_/branches/_/protection';
  if (/^commits\/[^/]+\/(check-runs|statuses)\?per_page=100&page=\d+$/.test(tail)) return `repos/_/_/commits/_/${tail.split('/')[2].replace(/page=\d+$/, 'page=_')}`;
  if (/^issues\/\d+\/events\?per_page=100&page=\d+$/.test(tail)) return 'repos/_/_/issues/_/events?per_page=100&page=_';
  if (/^collaborators\/[^/]+\/permission$/.test(tail)) return 'repos/_/_/collaborators/_/permission';
  if (/^actions\/policies\?per_page=100&page=\d+$/.test(tail)) return 'repos/_/_/actions/policies?per_page=100&page=_';
  if (/^rulesets\?includes_parents=false&per_page=100&page=\d+$/.test(tail)) return 'repos/_/_/rulesets?includes_parents=false&per_page=100&page=_';
  if (tail.startsWith('compare/') && tail.includes('...')) return 'repos/_/_/compare/_..._';
  if (/^pulls\/\d+\/files\?per_page=100&page=\d+$/.test(tail)) return 'repos/_/_/pulls/_/files?per_page=100&page=_';
  return `repos/_/_/${tail.split('/').map((segment) => (/^\d+$/.test(segment) ? '_' : segment)).join('/')}`;
}

/**
 * A failure of a request answered over HTTP, which `gh` reports as it does any failure and for
 * which it also prints the response's body, `printed`, on stdout.
 */
class GhPrinted extends GhFailure {
  constructor(message, printed) {
    super(message);
    this.printed = printed;
  }
}

/** What the fake `gh` says of a command it does not model: the command, as it was run. */
const notModelled = (args) => `the fake gh does not model \`${spelled(args)}\``;

/** The failure of a command the fake `gh` does not model, which `gh` itself might have answered. */
// Where real gh can differ (D29 rule 12.5): real gh answers many commands this refuses as not
// modelled, by sending them to GitHub; no contract case ties a refusal, and none is measured.
class NotModelled extends GhFailure {
  constructor(args) {
    super(notModelled(args));
  }
}

/** The first field named `name` among `selections`, looked for depth first. */
function fieldIn(selections, name) {
  for (const selection of selections) {
    if (selection.kind === 'field' && selection.name === name) return selection;
    const found = fieldIn(selection.selections ?? [], name);
    if (found) return found;
  }
  return null;
}

/** The value `field` is given for its argument or input field `name`, as the parser reads it. */
const argument = (field, name) => (field.arguments ?? field.fields).find((held) => held.name === name)?.value;

/** The string or scalar `field` is given for `name`, or undefined where it is given none. */
const valueOf = (field, name) => argument(field, name)?.value;

/** The IDs the fake `gh` gives the board, its fields, their options and the repository. */
// Where real gh can differ (D29 rule 12.5): these IDs are fixed strings here, where GitHub's are opaque
// and its own. The contract ties their form, and that the board read's IDs are the ones the item-write
// and schema-write reads resolve, never their values.
const PROJECT_ID = 'PVT_fake';
const REPOSITORY_ID = 'R_fake';
const fieldId = (name) => `PVTSSF_${name}`;
const optionId = (index) => `option-${index}`;

/** The field holding the columns, whose options are the column display names (`ARCHITECTURE.md`). */
const COLUMNS = 'Status';

/**
 * The page of `nodes` a connection selected as `field` answers: `first` of them, after the cursor
 * `after` names. The cursor is the count of nodes before it, which the fake `gh` alone reads.
 */
// Where real gh can differ (D29 rule 12.5): the cursor is a count of nodes here, where GitHub's is
// opaque; an empty page answers a cursor here, where GitHub answers null. The contract ties a
// cursor's form, and that the page after it is answered, never its value.
function page(nodes, field) {
  const start = Number(valueOf(field, 'after') ?? 0);
  const end = start + Number(valueOf(field, 'first'));
  return { pageInfo: { hasNextPage: end < nodes.length, endCursor: String(end) }, nodes: nodes.slice(start, end) };
}

/** A connection nested in an item, selected one page deep with no cursor, as the item read asks. */
const nested = (nodes, field) => ({ pageInfo: { hasNextPage: nodes.length > Number(valueOf(field, 'first')) }, nodes: nodes.slice(0, Number(valueOf(field, 'first'))) });

/** Throws the failure `gh` gives where the board queried is not the one the fake holds. */
// Where real gh can differ (D29 rule 12.5): untied and unmeasured. For a board it cannot resolve, real
// gh may print the response, with its error, on stdout as it does for an unresolved issue; this
// prints nothing there.
function onTheBoard(state, operation) {
  const owner = fieldIn(operation.selections, 'repositoryOwner');
  const project = fieldIn(operation.selections, 'projectV2');
  const held = state.owner ?? state.repo.split('/')[0];
  if (valueOf(owner, 'login').toLowerCase() !== held.toLowerCase() || Number(valueOf(project, 'number')) !== state.project) {
    throw new GhFailure(`gh: Could not resolve to a ProjectV2 with the number ${valueOf(project, 'number')}.`);
  }
}

/** Throws the failure `gh` gives where the repository queried is not the one the fake holds. */
// Where real gh can differ (D29 rule 12.5): untied and unmeasured. For a repository it cannot resolve,
// real gh may print the response, with its error, on stdout; this prints nothing there.
function inTheRepository(state, operation) {
  const repository = fieldIn(operation.selections, 'repository');
  const asked = `${valueOf(repository, 'owner')}/${valueOf(repository, 'name')}`;
  if (asked.toLowerCase() !== state.repo.toLowerCase()) {
    throw new GhFailure(`gh: Could not resolve to a Repository with the name '${asked}'.`);
  }
}

/** The board's single-select fields as GitHub holds them: the one holding the columns, and the rest. */
async function fieldsOf(board) {
  const columns = await board.operations.readColumns();
  return [{ name: COLUMNS, options: columns }, ...(await board.operations.readFields())];
}

/**
 * A field's options as GitHub answers them, each with its ID, colour and description. The fake
 * board holds an option's name alone, so every option is given the neutral grey and no
 * description, which is what the schema-write side gives an option it adds.
 */
// Where real gh can differ (D29 rule 12.5): every option is `GRAY` with no description here, and its ID
// `option-<index>`; GitHub answers each option's own colour, description and ID. The contract ties
// their form and the options' names, never these values.
const optionsOf = (field) => field.options.map((name, index) => ({ id: optionId(index), name, color: 'GRAY', description: '' }));

/** The content of an item as the item read's selection answers it, by the item's type. */
// Where real gh can differ (D29 rule 12.5): the contract ties a draft's, a pull request's and a redacted
// item's content in form only where the live board holds such an item when it runs.
function contentOf(item, operation) {
  if (item.type === 'redacted') return null;
  if (item.type === 'draftIssue') return { __typename: 'DraftIssue' };
  if (item.type === 'pullRequest') return { __typename: 'PullRequest' };
  const labels = (item.labels ?? []).map((name) => ({ name }));
  return {
    __typename: 'Issue',
    number: item.number,
    title: item.title ?? '',
    body: item.body ?? '',
    repository: { nameWithOwner: item.repository },
    labels: nested(labels, fieldIn(operation.selections, 'labels')),
  };
}

/** An item as the item read's selection answers it. */
// Where real gh can differ (D29 rule 12.5): the field values start with the column here and hold only
// single-select values; GitHub answers them in the board's field order, with an empty object for a
// value of any other type. The contract ties their form only.
function itemNode(item, operation) {
  const values = Object.entries({ ...(item.column ? { [COLUMNS]: item.column } : {}), ...(item.fieldValues ?? {}) })
    .map(([field, name]) => ({ name, field: { name: field } }));
  return { id: item.id, fieldValues: nested(values, fieldIn(operation.selections, 'fieldValues')), content: contentOf(item, operation) };
}

/** A board query selecting `selection` on the board, as the forge adapter's read side writes it. */
const boardShape = (selection) => `query { repositoryOwner(login: _) { ... on ProjectV2Owner { projectV2(number: _) { ${selection} } } } }`;

/** A repository query selecting `selection`, as the forge adapter's read side writes it. */
const repositoryShape = (selection) => `query { repository(owner: _, name: _) { ${selection} } }`;

/** The fields of an item the item read selects. */
const ITEM = 'id fieldValues(first: _) { pageInfo { hasNextPage } nodes { ... on ProjectV2ItemFieldSingleSelectValue { name field { ... on ProjectV2FieldCommon { name } } } } } content { __typename ... on Issue { number title body repository { nameWithOwner } labels(first: _) { pageInfo { hasNextPage } nodes { name } } } }';

/** Answers a page of the board's items. */
async function items(board, state, operation) {
  onTheBoard(state, operation);
  const nodes = (await board.operations.readItems()).map((item) => itemNode(item, operation));
  return { repositoryOwner: { projectV2: { items: page(nodes, fieldIn(operation.selections, 'items')) } } };
}

/** The fields of an item the report of other repositories selects. */
const OWNED_ITEM = 'id type content { ... on Issue { repository { nameWithOwner } } ... on PullRequest { repository { nameWithOwner } } }';

/** The `ProjectV2ItemType` GitHub answers for an item of each type the fake board holds. */
const ITEM_TYPES = { issue: 'ISSUE', pullRequest: 'PULL_REQUEST', draftIssue: 'DRAFT_ISSUE', redacted: 'REDACTED' };

/**
 * An item as the report of other repositories selects it. An issue or pull request answers its
 * repository, a draft answers its content as an empty object, matching neither fragment.
 *
 * A redacted item's answer is constructed from the schema, not captured: `ProjectV2ItemType`
 * holds `REDACTED`, and no redacted item has been seen on a real board (the architect's ruling on
 * #285, comment 5835129833). Its content is answered as null, which the schema allows.
 */
// Where real gh can differ (D29 rule 12.5): a draft's empty content and a redacted item's null are
// tied in form only where the live board holds such an item when the contract runs.
function ownedItemNode(item) {
  const content = { issue: { repository: { nameWithOwner: item.repository } }, draftIssue: {}, redacted: null };
  content.pullRequest = content.issue;
  return { id: item.id, type: ITEM_TYPES[item.type], content: content[item.type] };
}

/** Answers a page of the board's items as the report of other repositories selects them. */
async function ownedItems(board, state, operation) {
  onTheBoard(state, operation);
  const nodes = (await board.operations.readItems()).map(ownedItemNode);
  return { repositoryOwner: { projectV2: { items: page(nodes, fieldIn(operation.selections, 'items')) } } };
}

/** The type GitHub names a single-select field by. */
const SINGLE_SELECT = 'SINGLE_SELECT';

/** What the typed field query selects of a page of fields: every field's name and type. */
const TYPED_FIELD = 'pageInfo { hasNextPage endCursor } nodes { ... on ProjectV2FieldCommon { name dataType } ... on ProjectV2SingleSelectField { options { name } } }';

/**
 * Answers a page of the typed field query: every field with its name and type, and a
 * single-select field with its options too, as GitHub answers it.
 */
async function typedFields(board, state, operation) {
  onTheBoard(state, operation);
  const selects = await fieldsOf(board);
  const nodes = (await board.operations.readFieldTypes()).map(({ name, type }) => {
    if (type !== SINGLE_SELECT) return { name, dataType: type };
    return { name, dataType: type, options: selects.find((field) => field.name === name).options.map((option) => ({ name: option })) };
  });
  return { repositoryOwner: { projectV2: { fields: page(nodes, fieldIn(operation.selections, 'fields')) } } };
}

/** Answers a page of the repository's labels. */
async function labels(board, state, operation) {
  inTheRepository(state, operation);
  const nodes = (await board.operations.readLabels()).map((name) => ({ name }));
  return { repository: { labels: page(nodes, fieldIn(operation.selections, 'labels')) } };
}

/**
 * The test's bare repository the fake `gh` answers from: the `origin` it was installed with, or
 * else the one the test seeded its repository with, where it was given one.
 */
const originOf = (state) => state.origin ?? state.repository?.origin;

/**
 * The repository the fake `gh` answers from: the one the test seeded, named as the fake's own, as
 * every agent command since has left it. By default it holds no branch, no pull request and no edit.
 */
const repositoryOf = (state) => createFakeRepository({ ...state.repository, repo: state.repo, origin: originOf(state) });

/** What `repository` holds after a write, its issues left out where the world seeded none, since its board's cards then stand for them. */
const heldAfter = (state, repository) => {
  const { issues, ...held } = repository.held();
  return state.repository?.issues === undefined ? held : { ...held, issues };
};

/**
 * The repository a pull request's head is in, as GitHub answers it: the fork it is from, this
 * repository where it is from none, or null where that repository was deleted.
 */
// Where real gh can differ (D29 rule 12.5): untied. A fork's pull request, answered with the fork's
// name, and one whose head repository was deleted, answered as null, have no contract case.
const headRepositoryOf = (state, pull) => (pull.headRepositoryDeleted ? null : { nameWithOwner: pull.from ?? state.repo });

/** The address GitHub gives pull request `number` of the fake's repository. */
const pullUrl = (state, number) => `https://github.com/${state.repo}/pull/${number}`;

/** What the pull request read selects of a page of pull requests. */
const PULLS = 'pageInfo { hasNextPage endCursor } nodes { number state headRefOid baseRefName headRepository { nameWithOwner } }';

/**
 * Answers a page of the pull requests from the branch the read names, in the states the query
 * asks for, including closed requests when selected.
 */
// Where real gh can differ (D29 rule 12.5): an open or closed pull request's state is the seed's
// here; the contract ties a merged one's whole answer and the others' form only.
async function pullRequests(board, state, operation) {
  inTheRepository(state, operation);
  const field = fieldIn(operation.selections, 'pullRequests');
  const states = argument(field, 'states').values.map((state) => state.value);
  const nodes = repositoryOf(state).held().pullRequests
    .filter((pull) => pull.head === valueOf(field, 'headRefName') && states.includes(pullStateOf(pull)))
    .map((pull) => ({ number: pull.number, state: pullStateOf(pull), headRefOid: pull.sha, baseRefName: pull.base, headRepository: headRepositoryOf(state, pull) }));
  return { repository: { pullRequests: page(nodes, field) } };
}

/** What the branch read selects of a page of branches. */
const NAMES = 'pageInfo { hasNextPage endCursor } nodes { name }';

/**
 * Answers a page of the repository's branches: those the test seeded, those an opened pull
 * request is from, and, where the fake was given the test's `origin`, every branch it holds.
 */
// Where real gh can differ (D29 rule 12.5): the names come in seed and then `origin` order here, where
// GitHub answers its own order; the contract ties their form only.
async function branches(board, state, operation) {
  inTheRepository(state, operation);
  const names = [...new Set([...repositoryOf(state).held().branches, ...(state.origin ? branchesIn(state.origin) : [])])];
  return { repository: { refs: page(names.map((name) => ({ name })), fieldIn(operation.selections, 'refs')) } };
}

/** The pull request the read names, or the failure `gh` gives for a number the repository lacks. */
// Where real gh can differ (D29 rule 12.5): measured with gh 2.98.0 on 2026-11-08, for pull request
// 999999 of williacj/rigger, real gh prints the response, `data` with the pull request null and a
// `NOT_FOUND` error at `repository.pullRequest`, on stdout; this prints nothing there. Untied.
function pullNamed(state, operation) {
  const number = Number(valueOf(fieldIn(operation.selections, 'pullRequest'), 'number'));
  const pull = repositoryOf(state).pull(number);
  if (!pull) throw new GhFailure(`gh: Could not resolve to a PullRequest with the number of ${number}.`);
  return pull;
}

/** What the comment read selects of a page of comments. */
const COMMENTS = 'pageInfo { hasNextPage endCursor } nodes { body createdAt id author { login } lastEditedAt includesCreatedEdit }';

/** Answers a page of a pull request's comments, oldest first. */
// Where real gh can differ (D29 rule 12.5): each comment's ID is `IC_<number>_<index>`, its author
// `rigger-fake` where the seed names none, and its edit fields `null` and `false` where none are given
// (`commentOf`); GitHub answers its own. The contract ties their form only.
async function comments(board, state, operation) {
  inTheRepository(state, operation);
  const pull = pullNamed(state, operation);
  return { repository: { pullRequest: { comments: page(pull.comments.map((comment, index) => commentOf(comment, pull.number, index)), fieldIn(operation.selections, 'comments')) } } };
}

/** Answers a page of an issue's comments in the forge's order. */
// Where real gh can differ (D29 rule 12.5): untied. An issue held only on the board answers its
// comments here; GitHub answers what the repository holds, whatever the board does.
// Where real gh can differ (D29 rule 12.5): untied. An issue neither the repository nor the board holds
// answers `unresolved`'s not-found here, which the contract ties only for the issue read.
async function issueComments(board, state, operation) {
  inTheRepository(state, operation);
  const number = Number(valueOf(fieldIn(operation.selections, 'issue'), 'number'));
  const held = repositoryOf(state).held().issues.find((candidate) => candidate.number === number)
    ?? (await board.operations.readItems()).find((candidate) => candidate.type === 'issue' && candidate.number === number && candidate.repository.toLowerCase() === state.repo.toLowerCase());
  if (!held) throw unresolved({ repository: { issue: null } }, ['repository', 'issue'], `Could not resolve to an Issue with the number of ${number}.`);
  return { repository: { issue: { comments: page((held.comments ?? []).map((comment, index) => commentOf(comment, number, index)), fieldIn(operation.selections, 'comments')) } } };
}

/** What GitHub answers over REST for a path it holds nothing at, as `gh` reports it. */
// Where real gh can differ (D29 rule 12.5): measured with gh 2.98.0 on 2026-11-08, real gh prints
// `message`, `documentation_url` and `status` for a missing environment, variable and secret, as this
// does; the documentation address each endpoint names is untied.
const notFound = (documentation) => new GhPrinted('gh: Not Found (HTTP 404)', JSON.stringify({ message: 'Not Found', documentation_url: documentation, status: '404' }));

/** The API version the Actions policy endpoints are read at, the one header those reads send. */
const POLICY_API_VERSION = 'X-GitHub-Api-Version: 2026-03-10';

/**
 * The one Actions policy every fake repository holds, its own, shaped as gh printed policy 12504's
 * detail on williacj/rigger on 2026-11-09 (`test/fixtures/rigger-actions-policy-2026-11-09.json`):
 * option 1 of #1336, covering the gate workflows and allowing their events.
 */
const actionsPolicy = (repo) => ({
  id: 12504, name: 'rigger gate events', target: 'actions', source_type: 'Repository', source: repo, enforcement: 'active',
  conditions: { workflow_path: { exclude: [], include: ['.github/workflows/rigger-gate.yml', '.github/workflows/self-hosting.yml'] } },
  rules: [{ type: 'restrict_action_events', parameters: { allowed_events: ['pull_request_target', 'issues', 'issue_comment'] } }],
  node_id: 'MDE0OkFjdGlvbnNSdWxlc2V0MTI1MDQ=', created_at: '2026-11-09T12:42:08.683-06:00', updated_at: '2026-11-09T12:42:08.851-06:00',
  _links: { self: { href: `https://api.github.com/repos/${repo}/actions/policies/12504` }, html: { href: `https://github.com/${repo}/settings/actions/rules/12504` } },
});

/** The Actions policies the fake repository holds: the test's seed, else `actionsPolicy` alone. */
const policiesIn = (state) => state.repository?.policies ?? [actionsPolicy(state.repo)];

/** The next id the fake gives a setting it creates. */
const settingId = (state) => {
  state.repository.nextSettingId = (state.repository.nextSettingId ?? 9000) + 1;
  return state.repository.nextSettingId;
};

/**
 * `ruleset`, once the default branch's rules hold what it requires there: each of its required
 * checks, where it is active and its `ref_name` condition includes `~DEFAULT_BRANCH`, `~ALL` or the
 * branch's own ref, and excludes neither `~DEFAULT_BRANCH` nor that ref, as GitHub applies a
 * repository ruleset. A glob is not modelled: one names no branch here.
 */
function appliedRuleset(state, ruleset) {
  const branch = originOf(state) ? defaultBranchIn(originOf(state))?.name : undefined;
  if (branch === undefined) return ruleset;
  const rules = (state.repository.rules ??= {});
  rules[branch] = (rules[branch] ?? []).filter((rule) => rule.ruleset_id !== ruleset.id);
  const { include = [], exclude = [] } = ruleset.conditions?.ref_name ?? {};
  const own = `refs/heads/${branch}`;
  if (ruleset.enforcement === 'active' && include.some((ref) => ['~DEFAULT_BRANCH', '~ALL', own].includes(ref)) && !exclude.some((ref) => ['~DEFAULT_BRANCH', own].includes(ref))) {
    for (const rule of ruleset.rules ?? []) rules[branch].push({ ...rule, ruleset_source_type: 'Repository', ruleset_source: state.repo, ruleset_id: ruleset.id });
  }
  return ruleset;
}

/**
 * Answers `gh secret set`, naming the secret, its environment and its repository, as gh 2.105.0 does once
 * GitHub accepts the secret (`pkg/cmd/secret/set/set.go`): nothing on stdout, where the terminal is
 * not one. The environment holds the secret's name and never its value, as GitHub answers it.
 */
// Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
// 12.4). The public-key read gh makes first fails only for an environment the repository lacks, and
// the value is not kept.
async function secretSet(board, state, args, now, cwd, input) {
  const [, , name, , environment, , repository] = args;
  if (repository.toLowerCase() !== state.repo.toLowerCase()) throw notFound('https://docs.github.com/rest/actions/secrets');
  input();
  const held = state.repository?.environments?.[environment];
  // gh reads the environment's public key first, and prints a failure of that read in this form.
  if (!held) throw new GhFailure(`failed to fetch public key: HTTP 404: Not Found (https://api.github.com/repos/${repository}/environments/${encodeURIComponent(environment)}/secrets/public-key)`);
  held.secrets = [...new Set([...(held.secrets ?? []), name])];
  return '';
}

/** The path a REST read asks for, below the repository, or a 404 where the repository is not the fake's. */
// Where real gh can differ (D29 rule 12.5): untied. A REST read naming another repository answers
// 404 here, whatever GitHub would answer for that repository.
function pathIn(state, args) {
  const [, owner, name, ...rest] = args[1].split('/');
  if (`${owner}/${name}`.toLowerCase() !== state.repo.toLowerCase()) throw notFound('https://docs.github.com/rest');
  return rest.join('/');
}

/** The environment a REST request names, or the measured not-found answer on #659. */
// Where real gh can differ (D29 rule 12.5): a scripted `environmentFailures` refusal is a copy no
// read-only case can make the forge give, and is untied.
function environmentIn(state, args) {
  const path = pathIn(state, args);
  const refused = state.repository?.environmentFailures?.[path];
  if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
  const environment = state.repository?.environments?.[decodeURIComponent(path.split('/')[1])];
  if (!environment) throw notFound('https://docs.github.com/rest/deployments/environments');
  return environment;
}

/**
 * What `gh` answers where GitHub resolves nothing at `path` in a GraphQL read: the response, which
 * holds `data` and a `NOT_FOUND` error at that path, printed on stdout, and its message on stderr
 * (measured with gh 2.99.0 on this repository on 2026-10-11, for an issue and a file).
 */
const unresolved = (data, path, message) => new GhPrinted(`gh: ${message}`, JSON.stringify({ data, errors: [{ type: 'NOT_FOUND', path, locations: [{ line: 1, column: 1 }], message }] }));

/** What the issue read selects of an issue, but its labels. */
const ISSUE = 'number title body state author { login } repository { nameWithOwner }';

/** What the issue read selects of a page of an issue's labels. */
const LABELS = 'pageInfo { hasNextPage endCursor } nodes { name }';

/**
 * Answers the issue the read names, with a page of its labels, in the repository the forge
 * answers it in; an issue the repository does not hold, a pull request's number among them, is
 * answered as GitHub answers one.
 */
// Where real gh can differ (D29 rule 12.5): the author is always `rigger-fake` here, where GitHub answers
// the issue's real author; the contract ties the author's form only.
// Where real gh can differ (D29 rule 12.5): untied. An issue the fake holds as another repository's,
// as one transferred out, answers that repository's name, which no contract case reads.
async function issue(board, state, operation) {
  // A world that seeds no issues still has the one behind each card on its board, as `seedRepositoryAt` holds them.
  const held = heldIssue(state, operation, state.repository?.issues === undefined ? board.issues() : []);
  const { number } = held;
  const field = fieldIn(operation.selections, 'issue');
  const labels = page(held.labels.map((name) => ({ name })), fieldIn(field.selections, 'labels'));
  return { repository: { issue: { number, title: held.title, body: held.body, state: state.repository?.issueStates?.[number] === 'closed' ? 'CLOSED' : 'OPEN', author: { login: 'rigger-fake' }, repository: { nameWithOwner: held.repository ?? state.repo }, labels } } };
}

/** The held issue the read names in the repository the forge answers it in, or GitHub's not-found answer for it. */
// Where real gh can differ (D29 rule 12.5): untied. The not-found answer for the state read is
// `unresolved`'s, which the contract ties only for the issue read.
function heldIssue(state, operation, fallback = []) {
  inTheRepository(state, operation);
  const number = Number(valueOf(fieldIn(operation.selections, 'issue'), 'number'));
  const held = repositoryOf(state).held().issues.find((candidate) => candidate.number === number)
    ?? fallback.find((candidate) => candidate.number === number && candidate.repository?.toLowerCase() === state.repo.toLowerCase());
  if (!held) throw unresolved({ repository: { issue: null } }, ['repository', 'issue'], `Could not resolve to an Issue with the number of ${number}.`);
  return held;
}

/** History fields from the captured #1302 reply; page cursors use this fake's existing page contract. */
const BODY_EDITS = 'pageInfo { hasNextPage endCursor } nodes { editedAt editor { login } deletedAt diff }';

/** Answers one body-history page without changing any other read's answer. */
async function issueHistory(board, state, operation) {
  const held = heldIssue(state, operation, board.issues());
  const { userContentEdits, ...opening } = bodyHistoryOf(held);
  return { repository: { issue: { ...opening, userContentEdits: page(userContentEdits.nodes, fieldIn(operation.selections, 'userContentEdits')) } } };
}

/** What the blockers read selects of a page of an issue's blockers. */
const BLOCKERS = 'pageInfo { hasNextPage endCursor } nodes { number state stateReason closedAt repository { nameWithOwner } }';

/**
 * Answers a page of the blockers of the issue the read names, each as `blockerNode` holds it: none
 * for an issue only the board holds, as GitHub answers an issue no relationship names.
 */
// Where real gh can differ (D29 rule 12.5): the cursor is the fake's own page contract, where GitHub
// answers an opaque one; the contract ties the answer's form, and a cursor's round trip.
async function blockers(board, state, operation) {
  const held = heldIssue(state, operation, board.issues());
  const field = fieldIn(fieldIn(operation.selections, 'issue').selections, 'blockedBy');
  return { repository: { issue: { blockedBy: page((held.blockedBy ?? []).map((blocker) => blockerNode(blocker, state.repo)), field) } } };
}

/** Answers the state of the issue the read names, and the repository the forge answers it in. */
async function issueState(board, state, operation) {
  const held = heldIssue(state, operation);
  return { repository: { issue: { state: state.repository?.issueStates?.[held.number] === 'closed' ? 'CLOSED' : 'OPEN', repository: { nameWithOwner: held.repository ?? state.repo } } } };
}

/** What the timeline read selects of each entry. */
const TIMELINE = 'pageInfo { hasNextPage endCursor } nodes { __typename ... on IssueComment { body createdAt id author { login } lastEditedAt includesCreatedEdit } ... on LabeledEvent { createdAt actor { login } label { name } } ... on UnlabeledEvent { createdAt actor { login } label { name } } ... on ClosedEvent { createdAt actor { login } } ... on ReopenedEvent { createdAt actor { login } } }';

/** Answers a page of the timeline of the issue the read names, as `timelineNodes` holds it. */
// Where real gh can differ (D29 rule 12.5): an event's actor is `rigger-fake` and its time fixed here
// (`timelineNodes`), where GitHub answers who made it and when; the contract ties their form only.
// Where real gh can differ (D29 rule 12.5): a comment entry's ID, author and edit fields are
// `commentOf`'s defaults, as for a pull request's comments; the contract ties their form only.
async function timeline(board, state, operation) {
  // An issue only the board holds answers its timeline from the board's issue, as its comments are
  // answered: the labels it was opened with, and no comment.
  inTheRepository(state, operation);
  const number = Number(valueOf(fieldIn(operation.selections, 'issue'), 'number'));
  if (!repositoryOf(state).held().issues.some((issue) => issue.number === number)) {
    const onBoard = (await board.operations.readItems()).find((item) => item.type === 'issue' && item.number === number && item.repository.toLowerCase() === state.repo.toLowerCase());
    if (onBoard) return { repository: { issue: { timelineItems: page(timelineNodes({ number, labels: onBoard.labels ?? [] }), fieldIn(fieldIn(operation.selections, 'issue').selections, 'timelineItems')) } } };
  }
  const held = heldIssue(state, operation);
  const field = fieldIn(fieldIn(operation.selections, 'issue').selections, 'timelineItems');
  return { repository: { issue: { timelineItems: page(timelineNodes(held), field) } } };
}

/**
 * Answers a page of the repository's open issues carrying the label the read names, in number
 * order: the issues it holds, an issue closed through the fake `gh` left out, as GitHub's issues
 * connection holds no pull request.
 */
// Where real gh can differ (D29 rule 12.5): the numbers come in ascending order here, where GitHub
// answers its own order; the contract ties their form only.
async function labelledIssues(board, state, operation) {
  inTheRepository(state, operation);
  const field = fieldIn(operation.selections, 'issues');
  const [label] = argument(field, 'labels').values.map((value) => value.value);
  const open = repositoryOf(state).held().issues
    .filter((issue) => issue.repository === null && state.repository?.issueStates?.[issue.number] !== 'closed' && issue.labels.includes(label))
    .map(({ number }) => ({ number }))
    .sort((one, other) => one.number - other.number);
  return { repository: { issues: page(open, field) } };
}

/** What the file read selects of the tree entry at its path. */
const ENTRY = 'mode type object { ... on Blob { text isBinary isTruncated byteSize } }';

/**
 * Answers the entry at the path the read names in the commit it names, as git holds it in the
 * test's `origin`, and as GitHub answers it: an object the repository does not hold as null, an
 * object that is not a commit as matching no fragment, and a path the commit holds nothing at as
 * not resolved. A blob is answered whole and never truncated, as no fixture's file is past
 * GitHub's limit. Where the fake was given no `origin`, it holds no commit.
 */
// Where real gh can differ (D29 rule 12.5): untied. The answers for an object the repository lacks, an
// object that is not a commit, and an entry that is not a blob have no contract case.
// Where real gh can differ (D29 rule 12.5): untied. A binary blob answers `text: null` with
// `isBinary: true` here, a tree entry an empty object, and no blob is ever answered truncated.
async function fileAt(board, state, operation) {
  inTheRepository(state, operation);
  const commit = valueOf(fieldIn(operation.selections, 'object'), 'oid');
  const path = valueOf(fieldIn(operation.selections, 'file'), 'path');
  const found = originOf(state) ? entryIn(originOf(state), commit, path) : null;
  if (!found) return { repository: { object: null } };
  if (found.type !== 'commit') return { repository: { object: {} } };
  if (!found.entry) throw unresolved({ repository: { object: { oid: found.oid, file: null } } }, ['repository', 'object', 'file'], `Could not resolve file for path '${path}'.`);
  const { mode, type, text, byteSize, isBinary } = found.entry;
  const object = { blob: { text: isBinary ? null : text, isBinary, isTruncated: false, byteSize }, tree: {} }[type] ?? null;
  return { repository: { object: { oid: found.oid, file: { mode, type, object } } } };
}

/**
 * gh 2.103.3's raw diff contract, measured on 2026-11-20 on #1441:
 * https://github.com/williacj/rigger/issues/1441#observed-gh-behaviour
 * It refuses ESC anywhere unless escape output is allowed; HTTP 406 remains the forge's answer.
 */
async function diffReply(board, state, args) {
  const pull = repositoryOf(state).pull(Number(pathIn(state, args).split('/')[1]));
  if (!pull) throw notFound('https://docs.github.com/rest/pulls/pulls#get-a-pull-request');
  return printedDiff(args, pull.diff, pull.declined, pull.declinedErrors);
}

/** What gh prints of `diff`, asked for with `args`, or of the forge's refusal `declined` to serve it. */
function printedDiff(args, diff, declined, declinedErrors) {
  const errors = declinedErrors ?? [{ resource: 'PullRequest', field: 'diff', code: 'too_large' }];
  if (declined) throw new GhPrinted(`gh: ${declined} (HTTP 406)`, JSON.stringify({ message: declined, errors, status: '406' }));
  if (diff.includes('\x1b') && !args.includes('--allow-escape-sequences')) {
    throw new GhFailure('the response contains terminal escape sequences; pass --allow-escape-sequences to output it anyway');
  }
  return diff;
}

/** The `changed_files` of a pull request the test listed files or gave a count for, `null` answering none. */
// Where real gh can differ (D29 rule 12.5): GitHub answers `changed_files` for every pull request,
// where this answers none for one the test gave neither; the contract ties a listed one's count.
const changedFilesCount = (pull) => {
  if (pull.changedFiles === undefined && pull.files.length === 0) return {};
  const count = changedCountOf(pull);
  return count === null ? {} : { changed_files: count };
};

/**
 * The commands the fake `gh` answers, each keyed by how `commandOf` writes it, with what answers
 * it. A GraphQL request's answer is the data `gh` prints, given the board, the fake's state and the
 * document's one operation; a REST read's is the text `gh` prints, given the board, the fake's
 * state and the command's arguments. Nothing else is answered: an unmodelled command fails,
 * printing itself.
 */
const COMMANDS = {
  [graphql(repositoryShape(`issue(number: _) { createdAt author { login } body userContentEdits(first: _) { ${BODY_EDITS} } }`))]: issueHistory,
  [graphql(repositoryShape(`issue(number: _) { createdAt author { login } body userContentEdits(first: _, after: _) { ${BODY_EDITS} } }`))]: issueHistory,
  [graphql(boardShape(`items(first: _) { pageInfo { hasNextPage endCursor } nodes { ${ITEM} } }`))]: items,
  [graphql(boardShape(`items(first: _, after: _) { pageInfo { hasNextPage endCursor } nodes { ${ITEM} } }`))]: items,
  [graphql(boardShape(`items(first: _) { pageInfo { hasNextPage endCursor } nodes { ${OWNED_ITEM} } }`))]: ownedItems,
  [graphql(boardShape(`items(first: _, after: _) { pageInfo { hasNextPage endCursor } nodes { ${OWNED_ITEM} } }`))]: ownedItems,
  // A field of any other type answers the single-select fragment as an empty object, as GitHub does.
  [graphql(boardShape('fields(first: _) { pageInfo { hasNextPage endCursor } nodes { ... on ProjectV2SingleSelectField { name options { name } } } }'))]: async (board, state, operation) => {
    onTheBoard(state, operation);
    const selects = await fieldsOf(board);
    const nodes = (await board.operations.readFieldTypes()).map(({ name, type }) => {
      if (type !== SINGLE_SELECT) return {};
      return { name, options: selects.find((field) => field.name === name).options.map((option) => ({ name: option })) };
    });
    return { repositoryOwner: { projectV2: { fields: page(nodes, fieldIn(operation.selections, 'fields')) } } };
  },
  [graphql(boardShape(`fields(first: _) { ${TYPED_FIELD} }`))]: typedFields,
  [graphql(boardShape(`fields(first: _, after: _) { ${TYPED_FIELD} }`))]: typedFields,
  [graphql(repositoryShape('labels(first: _) { pageInfo { hasNextPage endCursor } nodes { name } }'))]: labels,
  [graphql(repositoryShape('labels(first: _, after: _) { pageInfo { hasNextPage endCursor } nodes { name } }'))]: labels,
  [graphql(repositoryShape('id'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    return { repository: { id: REPOSITORY_ID } };
  },
  // Where real gh can differ (D29 rule 12.5): untied. A field name the board lacks answers `field: null`
  // here; gh answers a field name the board does not hold by exiting 1 (`read.mjs`, `typedFields`).
  [graphql(boardShape('id field(name: _) { ... on ProjectV2SingleSelectField { id options { id name color description } } }'))]: async (board, state, operation) => {
    onTheBoard(state, operation);
    const named = valueOf(fieldIn(operation.selections, 'field'), 'name');
    const field = (await fieldsOf(board)).find(({ name }) => name === named);
    return { repositoryOwner: { projectV2: { id: PROJECT_ID, field: field ? { id: fieldId(field.name), options: optionsOf(field) } : null } } };
  },
  // The schema-write runner's own read: the name and options of the field an options write names.
  // Where real gh can differ (D29 rule 12.5): untied. A node ID GitHub does not resolve fails here with
  // nothing on stdout, where real gh may print the response there.
  [graphql('query { field: node(id: _) { ... on ProjectV2SingleSelectField { name options { id name color description } } } }')]: async (board, state, operation) => {
    const [node] = operation.selections;
    const field = (await fieldsOf(board)).find(({ name }) => fieldId(name) === valueOf(node, 'id'));
    if (!field) throw new GhFailure(`gh: Could not resolve to a node with the global id of '${valueOf(node, 'id')}'`);
    return { field: { name: field.name, options: optionsOf(field) } };
  },
  // Way B, the one options write the fake models: every held option sent with its id, name, colour
  // and description as the fake answers them, and at least one new option without an id, which it
  // adds as a column in the order sent. Anything else it does not model.
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub admits options writes this refuses as not modelled, and gives a new option an ID,
  // colour and description of its own; this adds a column named as sent, with the next `option-N` ID.
  [graphql('mutation { updateProjectV2Field(input: {fieldId: _, singleSelectOptions: []}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }')]: async (board, state, operation) => {
    const input = argument(operation.selections[0], 'input');
    const id = valueOf(input, 'fieldId');
    if (id !== fieldId(COLUMNS)) throw new GhFailure(`gh: Could not resolve to a node with the global id of '${id}'`);
    const sent = argument(input, 'singleSelectOptions').values;
    const held = optionsOf((await fieldsOf(board))[0]);
    const echoed = (option) => sent.some((entry) => ['id', 'name', 'color', 'description'].every((name) => valueOf(entry, name) === option[name]));
    const added = sent.filter((option) => valueOf(option, 'id') === undefined);
    if (!held.every(echoed) || added.length === 0) {
      throw new GhFailure('the fake gh does not model an updateProjectV2Field that leaves out or changes a held option, or adds none');
    }
    for (const entry of added) await board.operations.createColumn(valueOf(entry, 'name'));
    return { updateProjectV2Field: { projectV2Field: { id } } };
  },
  // The item-write runner's own read: which field of the board holds the columns, and what the
  // field a write names is called. Its two nodes are answered under the aliases it gives them.
  // Where real gh can differ (D29 rule 12.5): untied. An unknown node answers null here; GitHub may
  // answer it as an error instead.
  [graphql('query { project: node(id: _) { ... on ProjectV2 { field(name: _) { ... on ProjectV2SingleSelectField { id } } } } target: node(id: _) { ... on ProjectV2FieldCommon { name } } }')]: async (board, state, operation) => {
    const [project, target] = operation.selections;
    const fields = await fieldsOf(board);
    const field = fields.find(({ name }) => fieldId(name) === valueOf(target, 'id'));
    const named = valueOf(fieldIn(project.selections, 'field'), 'name');
    const held = fields.some(({ name }) => name === named);
    return {
      project: valueOf(project, 'id') === PROJECT_ID ? { field: held ? { id: fieldId(named) } : null } : null,
      target: field ? { name: field.name } : null,
    };
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub can refuse a move for reasons this never gives, such as an archived item or a missing
  // permission; this refuses only an ID it does not hold.
  [graphql('mutation { updateProjectV2ItemFieldValue(input: {projectId: _, itemId: _, fieldId: _, value: {singleSelectOptionId: _}}) { projectV2Item { id } } }')]: async (board, state, operation) => {
    const input = argument(operation.selections[0], 'input');
    const [projectId, itemId, field] = ['projectId', 'itemId', 'fieldId'].map((name) => valueOf(input, name));
    const option = valueOf(argument(input, 'value'), 'singleSelectOptionId');
    const columns = await board.operations.readColumns();
    const column = columns.find((_, index) => optionId(index) === option);
    const item = (await board.operations.readItems()).find(({ id }) => id === itemId);
    for (const [id, found] of [[projectId, projectId === PROJECT_ID], [itemId, item], [field, field === fieldId(COLUMNS)], [option, column]]) {
      if (!found) throw new GhFailure(`gh: Could not resolve to a node with the global id of '${id}'`);
    }
    await board.operations.moveItem(itemId, column);
    return { updateProjectV2ItemFieldValue: { projectV2Item: { id: itemId } } };
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). This resolves only the content IDs `I_issue<number>` of the issues seeded, and adds a new item
  // even for an issue the board already holds, where GitHub may answer with that item.
  [graphql('mutation { addProjectV2ItemById(input: {projectId: _, contentId: _}) { item { id } } }')]: async (board, state, operation) => {
    const input = argument(operation.selections[0], 'input');
    const projectId = valueOf(input, 'projectId');
    const contentId = valueOf(input, 'contentId');
    if (projectId !== PROJECT_ID) throw new GhFailure(`gh: Could not resolve to a node with the global id of '${projectId}'`);
    const issue = state.repository?.issues?.find(({ number }) => `I_issue${number}` === contentId);
    if (!issue) throw new GhFailure(`gh: Could not resolve to a node with the global id of '${contentId}'`);
    const id = await board.operations.addIssue(issue.number, state.repo);
    return { addProjectV2ItemById: { item: { id } } };
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). This adds a field of any name, with the ID `PVTSSF_<name>`; GitHub gives its own ID and can
  // refuse a name the board already holds.
  [graphql('mutation { createProjectV2Field(input: {projectId: _, dataType: SINGLE_SELECT, name: _, singleSelectOptions: []}) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }')]: async (board, state, operation) => {
    const input = argument(operation.selections[0], 'input');
    if (valueOf(input, 'projectId') !== PROJECT_ID) throw new GhFailure(`gh: Could not resolve to a node with the global id of '${valueOf(input, 'projectId')}'`);
    const name = valueOf(input, 'name');
    await board.operations.createField(name, argument(input, 'singleSelectOptions').values.map((option) => valueOf(option, 'name')));
    return { createProjectV2Field: { projectV2Field: { id: fieldId(name) } } };
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). This adds a label of any name, with the ID `LA_<name>`; GitHub gives its own ID and can refuse
  // a name the repository already holds.
  [graphql('mutation { createLabel(input: {repositoryId: _, name: _, color: _}) { label { id } } }')]: async (board, state, operation) => {
    const input = argument(operation.selections[0], 'input');
    if (valueOf(input, 'repositoryId') !== REPOSITORY_ID) throw new GhFailure(`gh: Could not resolve to a node with the global id of '${valueOf(input, 'repositoryId')}'`);
    await board.operations.createLabel(valueOf(input, 'name'));
    return { createLabel: { label: { id: `LA_${valueOf(input, 'name')}` } } };
  },
  // The repository reads: a card's line of work and its pull requests.
  [graphql(repositoryShape(`pullRequests(headRefName: _, states: [], first: _) { ${PULLS} }`))]: pullRequests,
  [graphql(repositoryShape(`pullRequests(headRefName: _, states: [], first: _, after: _) { ${PULLS} }`))]: pullRequests,
  [graphql(repositoryShape(`refs(refPrefix: _, first: _) { ${NAMES} }`))]: branches,
  [graphql(repositoryShape(`refs(refPrefix: _, first: _, after: _) { ${NAMES} }`))]: branches,
  [graphql(repositoryShape(`pullRequest(number: _) { comments(first: _) { ${COMMENTS} } }`))]: comments,
  [graphql(repositoryShape(`pullRequest(number: _) { comments(first: _, after: _) { ${COMMENTS} } }`))]: comments,
  [graphql(repositoryShape(`issue(number: _) { comments(first: _) { ${COMMENTS} } }`))]: issueComments,
  [graphql(repositoryShape(`issue(number: _) { comments(first: _, after: _) { ${COMMENTS} } }`))]: issueComments,
  [graphql(repositoryShape('pullRequest(number: _) { baseRefName headRefOid }'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    const { base, sha } = pullNamed(state, operation);
    return { repository: { pullRequest: { baseRefName: base, headRefOid: sha } } };
  },
  // The reads of one pull request or issue by its number, the default branch, and a file at a commit.
  // Where real gh can differ (D29 rule 12.5): an open or closed pull request's state, and the head branch
  // and repository, are the seed's here; the contract ties a merged one's whole answer.
  [graphql(repositoryShape('pullRequest(number: _) { number state headRefOid headRefName baseRefName headRepository { nameWithOwner } }'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    const pull = pullNamed(state, operation);
    return { repository: { pullRequest: { number: pull.number, state: pullStateOf(pull), headRefOid: pull.sha, headRefName: pull.head, baseRefName: pull.base, headRepository: headRepositoryOf(state, pull) } } };
  },
  [graphql(repositoryShape(`issue(number: _) { ${ISSUE} labels(first: _) { ${LABELS} } }`))]: issue,
  [graphql(repositoryShape('issue(number: _) { state repository { nameWithOwner } }'))]: issueState,
  [graphql(repositoryShape(`issue(number: _) { blockedBy(first: _) { ${BLOCKERS} } }`))]: blockers,
  [graphql(repositoryShape(`issue(number: _) { blockedBy(first: _, after: _) { ${BLOCKERS} } }`))]: blockers,
  [graphql(repositoryShape(`issue(number: _) { timelineItems(itemTypes: [], first: _) { ${TIMELINE} } }`))]: timeline,
  [graphql(repositoryShape(`issue(number: _) { timelineItems(itemTypes: [], first: _, after: _) { ${TIMELINE} } }`))]: timeline,
  [graphql(repositoryShape(`issue(number: _) { ${ISSUE} labels(first: _, after: _) { ${LABELS} } }`))]: issue,
  [graphql(repositoryShape(`issues(states: [], labels: [], first: _) { ${LABELS.replace('name', 'number')} }`))]: labelledIssues,
  [graphql(repositoryShape(`issues(states: [], labels: [], first: _, after: _) { ${LABELS.replace('name', 'number')} }`))]: labelledIssues,
  // The newest issue or pull request, as the REST issues list answers its first, newest-created, entry.
  // Where real gh can differ (D29 rule 12.5): untied. A repository holding no issue or pull request
  // answers `[]` here; the contract's case reads the live repository, which holds both, and rejects an
  // empty answer.
  [commandOf(['api', 'repos/_/_/issues?state=all&sort=created&direction=desc&per_page=1', '-X', 'GET'])]: async (board, state, args) => {
    pathIn(state, args);
    const { issues, pullRequests } = repositoryOf(state).held();
    const newest = Math.max(0, ...[...issues, ...pullRequests].map(({ number }) => number));
    return JSON.stringify(newest === 0 ? [] : [{ number: newest }]);
  },
  // The default branch is the one the test's `origin` names as its `HEAD`; with no `origin`, or no
  // commit on that branch, the repository holds none, which GitHub answers as null
  // (https://docs.github.com/en/graphql/reference/objects#repository).
  // Where real gh can differ (D29 rule 12.5): untied. A repository with no default branch has no
  // contract case, as the live one has one.
  [graphql(repositoryShape('defaultBranchRef { name target { oid } }'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    const branch = originOf(state) ? defaultBranchIn(originOf(state)) : null;
    return { repository: { defaultBranchRef: branch && { name: branch.name, target: { oid: branch.head } } } };
  },
  // A branch's head is the commit the test's `origin` holds it at; a ref the repository does not hold
  // GitHub answers as null (https://docs.github.com/en/graphql/reference/objects#repository, `ref`).
  // Where real gh can differ (D29 rule 12.5): a branch only seeded by name, which no `origin` holds,
  // answers null here, where GitHub answers its commit. The contract ties the answer's form.
  [graphql(repositoryShape('ref(qualifiedName: _) { target { oid } }'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    const name = valueOf(fieldIn(operation.selections, 'ref'), 'qualifiedName').replace(/^refs\/heads\//, '');
    const head = originOf(state) ? headIn(originOf(state), name) : null;
    return { repository: { ref: head && { target: { oid: head } } } };
  },
  [graphql(repositoryShape(`object(oid: _) { ... on Commit { oid file(path: _) { ${ENTRY} } } }`))]: fileAt,
  // A seeded pull request giving no body holds the empty string: GitHub's GraphQL schema documents `PullRequest.body` as `String!`, never null.
  [graphql(repositoryShape('pullRequest(number: _) { body }'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    return { repository: { pullRequest: { body: pullNamed(state, operation).body ?? '' } } };
  },
  // Where real gh can differ (D29 rule 12.5): the value is the test's seed, `UNKNOWN` where none is
  // given; GitHub computes it. The contract ties its form only.
  [graphql(repositoryShape('pullRequest(number: _) { mergeable }'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    const pull = pullNamed(state, operation);
    return { repository: { pullRequest: { mergeable: state.repository?.mergeable?.[pull.number] ?? 'UNKNOWN' } } };
  },
  // A pull request's diff, or the forge's refusal to serve it, which GitHub gives as HTTP 406.
  // Where real gh can differ (D29 rule 12.5): a declined diff (HTTP 406) is scripted, and untied.
  // Where real gh can differ (D29 rule 12.5): untied. A pull request the repository lacks answers
  // `notFound`'s 404 here.
  [commandOf(['api', 'repos/_/_/pulls/_', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff'])]: async (board, state, args) => {
    return diffReply(board, state, args);
  },
  [commandOf(['api', 'repos/_/_/pulls/_', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff', '--allow-escape-sequences'])]: diffReply,
  // The comparison of a pull request's base and head, answered with the merge base the fake holds
  // for that pull request, or, where the fake was given the test's `origin`, the one git finds there.
  // Where real gh can differ (D29 rule 12.5): untied. A comparison this holds no merge base for answers
  // 404 here; GitHub computes one for any two commits it holds.
  // Where real gh can differ (D29 rule 12.5): untied. With no merge base seeded, this answers the one git
  // computes in the test's `origin` (`comparedIn`).
  [commandOf(['api', 'repos/_/_/compare/_..._', '-X', 'GET'])]: async (board, state, args) => {
    const [base, head] = pathIn(state, args).slice('compare/'.length).split('...');
    const held = repositoryOf(state).held().pullRequests.find((pull) => pull.base === base && pull.sha === head && pull.mergeBase !== null);
    const mergeBase = held?.mergeBase ?? (state.origin ? comparedIn(state.origin, base, head).mergeBase : null);
    if (!mergeBase) throw notFound('https://docs.github.com/rest/commits/commits#compare-two-commits');
    return JSON.stringify({ merge_base_commit: { sha: mergeBase } });
  },
  // The comparison's diff, served as a pull request's is (`comparisonIn`).
  // Where real gh can differ (D29 rule 12.5): a refusal is scripted and untied, in the form of a
  // pull request diff's HTTP 406; a comparison the fake holds none of answers 404 here.
  [commandOf(['api', 'repos/_/_/compare/_..._', '-X', 'GET', '-H', 'Accept: application/vnd.github.diff', '--allow-escape-sequences'])]: async (board, state, args) => {
    const [base, head] = pathIn(state, args).slice('compare/'.length).split('...');
    const compared = comparisonIn(repositoryOf(state).held().pullRequests, state.origin, base, head);
    if (!compared) throw notFound('https://docs.github.com/rest/commits/commits#compare-two-commits');
    return printedDiff(args, compared.diff, compared.declined);
  },
  // Where real gh can differ (D29 rule 12.5): scripted `permissionFailures`, the default role `write` for
  // an account no seed names, and the `permission` this derives from a role are copies no read-only
  // case ties. The contract ties `admin` for the owner's account.
  [commandOf(['api', 'repos/_/_/collaborators/_/permission', '-X', 'GET'])]: async (board, state, args) => {
    const path = pathIn(state, args);
    const login = decodeURIComponent(path.split('/')[1]);
    const refused = state.repository?.permissionFailures?.[login];
    if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
    const role = state.repository?.permissions?.[login] ?? (state.repository?.permissions ? null : 'write');
    if (role === null) throw notFound('https://docs.github.com/rest/collaborators/collaborators#get-repository-permissions-for-a-user');
    return JSON.stringify({ permission: { maintain: 'write', triage: 'read' }[role] ?? role, role_name: role });
  },
  // Where real gh can differ (D29 rule 12.5): each check run is the test's seed, and a scripted
  // `checkFailures` refusal is untied; the contract ties the fields the adapter reads.
  // Where real gh can differ (D29 rule 12.5): untied. A commit with no check run seeded answers
  // `total_count: 0` and no runs here.
  [commandOf(['api', 'repos/_/_/commits/_/check-runs?per_page=100&page=_', '-X', 'GET'])]: async (board, state, args) => {
    const path = pathIn(state, args);
    const [, sha, endpoint] = path.split('/');
    const refused = state.repository?.checkFailures?.[sha];
    if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
    const pageNumber = Number(new URLSearchParams(endpoint.split('?')[1]).get('page'));
    const all = state.repository?.checks?.[sha] ?? [];
    return JSON.stringify({ total_count: all.length, check_runs: all.slice((pageNumber - 1) * 100, pageNumber * 100) });
  },
  // An issue's events, of which this answers its label changes alone, in its timeline's order.
  // GitHub's REST reference documents each issue event with its `event`, `actor` and `created_at`, and a
  // label event with its `label`
  // (https://docs.github.com/en/rest/issues/events#list-issue-events).
  // Where real gh can differ (D29 rule 12.5): GitHub answers every kind of event and each whole; this
  // answers only `labeled` and `unlabeled`, with the fields the adapter reads, its actor and time as
  // `timelineNodes` gives them. The contract ties those fields' form. An issue the repository does not
  // hold answers 404 here, untied, and one only the board holds, as an issue's comments are answered
  // here, answers no event, since the fake holds none of its label changes.
  [commandOf(['api', 'repos/_/_/issues/_/events?per_page=100&page=_', '-X', 'GET'])]: async (board, state, args) => {
    const [, number, endpoint] = pathIn(state, args).split('/');
    const held = repositoryOf(state).held().issues.find((issue) => issue.number === Number(number))
      ?? ((await board.operations.readItems()).some((item) => item.type === 'issue' && item.number === Number(number) && item.repository.toLowerCase() === state.repo.toLowerCase()) ? {} : undefined);
    if (!held) throw notFound('https://docs.github.com/rest/issues/events#list-issue-events');
    const kinds = { LabeledEvent: 'labeled', UnlabeledEvent: 'unlabeled' };
    const events = timelineNodes(held).filter((node) => Object.hasOwn(kinds, node.__typename))
      .map((node) => ({ event: kinds[node.__typename], actor: node.actor, created_at: node.createdAt, label: { name: node.label.name } }));
    const pageNumber = Number(new URLSearchParams(endpoint.split('?')[1]).get('page'));
    return JSON.stringify(events.slice((pageNumber - 1) * 100, pageNumber * 100));
  },
  // Where real gh can differ (D29 rule 12.5): each status is the test's seed; the contract ties the
  // fields the adapter reads.
  // Where real gh can differ (D29 rule 12.5): untied. A commit with no status seeded answers `[]` here.
  [commandOf(['api', 'repos/_/_/commits/_/statuses?per_page=100&page=_', '-X', 'GET'])]: async (board, state, args) => {
    const path = pathIn(state, args);
    const [, sha, endpoint] = path.split('/');
    const pageNumber = Number(new URLSearchParams(endpoint.split('?')[1]).get('page'));
    return JSON.stringify((state.repository?.statuses?.[sha] ?? []).slice((pageNumber - 1) * 100, pageNumber * 100));
  },
  // The repository's own rulesets, listed without their conditions and rules, as gh 2.105.0 printed
  // this repository's on 2026-12-18.
  // Where real gh can differ (D29 rule 12.5): the rulesets are the test's seed, `[]` where none are
  // seeded; the contract ties a listed ruleset's form for the live repository. A seeded ruleset whose
  // `source_type` is not `Repository` is an inherited one, which `includes_parents=false` leaves out.
  [commandOf(['api', 'repos/_/_/rulesets?includes_parents=false&per_page=100&page=_', '-X', 'GET'])]: async (board, state, args) => {
    const number = Number(new URLSearchParams(pathIn(state, args).split('?')[1]).get('page'));
    const listed = (state.repository?.rulesets ?? []).filter(({ source_type: source = 'Repository' }) => source === 'Repository').map(({ conditions, rules, bypass_actors, current_user_can_bypass, ...ruleset }) => ruleset);
    return JSON.stringify(listed.slice((number - 1) * 100, number * 100));
  },
  // A ruleset's detail, which alone holds its conditions and rules, as gh 2.105.0 printed this
  // repository's on 2026-12-18.
  // Where real gh can differ (D29 rule 12.5): the detail is the test's seed, and any other ID answers
  // `notFound`'s 404, untied, as is a scripted `rulesetFailures` refusal. The contract ties the form of
  // the detail its list names.
  [commandOf(['api', 'repos/_/_/rulesets/_', '-X', 'GET'])]: async (board, state, args) => {
    const id = Number(pathIn(state, args).split('/')[1]);
    const refused = state.repository?.rulesetFailures?.[id];
    if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
    const ruleset = (state.repository?.rulesets ?? []).find((held) => held.id === id);
    if (!ruleset) throw notFound('https://docs.github.com/rest/repos/rules#get-a-repository-ruleset');
    return JSON.stringify(ruleset);
  },
  // Where real gh can differ (D29 rule 12.5): each rule is the test's seed, and a scripted `ruleFailures`
  // refusal is untied; the contract ties a rule's type.
  // Where real gh can differ (D29 rule 12.5): untied. A rule seeded with an `enforcement` other than
  // `active` is left out here, and a branch with no rule seeded answers `[]`.
  [commandOf(['api', 'repos/_/_/rules/branches/_?per_page=100&page=_', '-X', 'GET'])]: async (board, state, args) => {
    const path = pathIn(state, args);
    const branch = decodeURIComponent(path.split('/')[2].split('?')[0]);
    const refused = state.repository?.ruleFailures?.[branch];
    if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
    const pageNumber = Number(new URLSearchParams(path.split('?')[1]).get('page'));
    const active = (state.repository?.rules?.[branch] ?? []).filter((rule) => rule.enforcement === undefined || rule.enforcement === 'active');
    return JSON.stringify(active.slice((pageNumber - 1) * 100, pageNumber * 100).map(({ enforcement, ...rule }) => rule));
  },
  // Where real gh can differ (D29 rule 12.5): a protection a test seeds is untied, as the live `main`
  // holds none; the contract ties the answer for a branch without one.
  [commandOf(['api', 'repos/_/_/branches/_/protection', '-X', 'GET'])]: async (board, state, args) => {
    const branch = decodeURIComponent(pathIn(state, args).split('/')[1]);
    const protection = state.repository?.protections?.[branch];
    if (protection === undefined) throw new GhPrinted('gh: Branch not protected (HTTP 404)', JSON.stringify({ message: 'Branch not protected', status: '404' }));
    return JSON.stringify(protection);
  },
  // Where real gh can differ (D29 rule 12.5): the two fields are the seed's, a policy of null among them;
  // GitHub answers the whole environment. The contract ties their form for the live `gate`.
  [commandOf(['api', 'repos/_/_/environments/_', '-X', 'GET'])]: async (board, state, args) => {
    const { can_admins_bypass, deployment_branch_policy } = environmentIn(state, args);
    return JSON.stringify({ can_admins_bypass, deployment_branch_policy });
  },
  // Where real gh can differ (D29 rule 12.5): the policies are the seed's, `[]` with `total_count: 0`
  // where none are seeded; the contract ties their form for the live `gate`.
  [commandOf(['api', 'repos/_/_/environments/_/deployment-branch-policies?per_page=100&page=_', '-X', 'GET'])]: async (board, state, args) => {
    const policies = environmentIn(state, args).branch_policies ?? [];
    const number = Number(new URLSearchParams(pathIn(state, args).split('?')[1]).get('page'));
    return JSON.stringify({ total_count: policies.length, branch_policies: policies.slice((number - 1) * 100, number * 100) });
  },
  // Where real gh can differ (D29 rule 12.5): the value is the test's seed, and a variable the
  // environment lacks answers `notFound`'s 404, untied; the contract ties a held variable's name and
  // form.
  [commandOf(['api', 'repos/_/_/environments/_/variables/_', '-X', 'GET'])]: async (board, state, args) => {
    const name = decodeURIComponent(pathIn(state, args).split('/')[3]);
    const value = environmentIn(state, args).variables?.[name];
    if (value === undefined) throw notFound('https://docs.github.com/rest/actions/variables');
    return JSON.stringify({ name, value });
  },
  // Where real gh can differ (D29 rule 12.5): the times are fixed here; GitHub answers when the secret
  // was made and changed. The contract ties their form only.
  // Where real gh can differ (D29 rule 12.5): untied. A secret the environment lacks answers `notFound`'s
  // 404 here.
  [commandOf(['api', 'repos/_/_/environments/_/secrets/_', '-X', 'GET'])]: async (board, state, args) => {
    const name = decodeURIComponent(pathIn(state, args).split('/')[3]);
    if (!environmentIn(state, args).secrets?.includes(name)) throw notFound('https://docs.github.com/rest/actions/secrets');
    return JSON.stringify({ name, created_at: '2026-10-13T12:00:00Z', updated_at: '2026-10-13T12:00:00Z' });
  },
  // Every fake repository is public, owned by a user, as gh answered for williacj/rigger on
  // 2026-11-09 (`test/fixtures/rigger-visibility-2026-11-09.json`), and holds `actionsPolicy` alone,
  // unless the test seeds `visibility` (`PUBLIC` or `PRIVATE`) or `owner` (`User` or `Organization`).
  // Where real gh can differ (D29 rule 12.5): every repository is `PUBLIC` and user-owned here unless
  // seeded. The contract ties the answer's form only: the owner can change the live repository's
  // visibility, so its value is not a state that does not change.
  [graphql(repositoryShape('visibility owner { __typename }'))]: async (board, state, operation) => {
    inTheRepository(state, operation);
    return { repository: { visibility: state.repository?.visibility ?? 'PUBLIC', owner: { __typename: state.repository?.owner ?? 'User' } } };
  },
  // The list answers each policy without its conditions and rules, which only its detail holds.
  // Where real gh can differ (D29 rule 12.5): the list is the test's seeded `policies`, else
  // `actionsPolicy` alone, `total_count: 1`, as measured on 2026-11-09. The contract ties its form
  // only, as the owner can add, edit or delete the live repository's policies.
  [commandOf(['api', 'repos/_/_/actions/policies?per_page=100&page=_', '-X', 'GET', '-H', POLICY_API_VERSION])]: async (board, state, args) => {
    const number = Number(new URLSearchParams(pathIn(state, args).split('?')[1]).get('page'));
    const listed = policiesIn(state).map(({ conditions, rules, ...policy }) => policy);
    return JSON.stringify({ total_count: listed.length, policies: listed.slice((number - 1) * 100, number * 100) });
  },
  // Where real gh can differ (D29 rule 12.5): the detail is the seeded policy, else `actionsPolicy`, its
  // conditions and rules as measured on 2026-11-09; any other ID answers `notFound`'s 404, and a scripted
  // `policyFailures` refusal is untied. The contract ties the form of the detail its list names, as the
  // owner can edit or delete the live policy.
  [commandOf(['api', 'repos/_/_/actions/policies/_', '-X', 'GET', '-H', POLICY_API_VERSION])]: async (board, state, args) => {
    const id = Number(pathIn(state, args).split('/')[2]);
    const refused = state.repository?.policyFailures?.[id];
    if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
    const policy = policiesIn(state).find((held) => held.id === id);
    if (!policy) throw notFound('https://docs.github.com/rest/actions/policies#get-a-repository-actions-policy');
    return JSON.stringify(policy);
  },
  // Where real gh can differ (D29 rule 12.5): `mergeable` is the test's seed, `true` where none is
  // given, and `merge_commit_sha` the seeded `mainSha`; GitHub computes both.
  // Where real gh can differ (D29 rule 12.5): untied. A pull request the repository lacks answers
  // `notFound`'s 404 here.
  // Where real gh can differ (D29 rule 12.5): untied. An unmerged pull request answers `open`, or the
  // seeded `pullStates` value; the contract ties a merged one's state.
  [commandOf(['api', 'repos/_/_/pulls/_', '-X', 'GET'])]: async (board, state, args) => {
    const number = Number(pathIn(state, args).split('/')[1]);
    const pull = repositoryOf(state).pull(number);
    if (!pull) throw notFound('https://docs.github.com/rest/pulls/pulls#get-a-pull-request');
    return JSON.stringify({ state: state.repository?.pullStates?.[number] ?? (pull.merged ? 'closed' : 'open'), merged: pull.merged, mergeable: state.repository?.mergeable && Object.hasOwn(state.repository.mergeable, number) ? state.repository.mergeable[number] : true, head: { sha: pull.sha }, merge_commit_sha: state.repository?.mainSha ?? null, ...changedFilesCount(pull) });
  },
  // A page of a pull request's changed files, at most 100 entries, the list itself ending at 3,000.
  // Where real gh can differ (D29 rule 12.5): the entries are the test's seed, and each `contents_url`
  // not seeded is this fake's (`changedFilesOf`); the contract ties an added and a modified file's.
  // A pull request the repository lacks answers `notFound`'s 404 here, untied.
  [commandOf(['api', 'repos/_/_/pulls/_/files?per_page=100&page=_', '-X', 'GET'])]: async (board, state, args) => {
    const [, number, endpoint] = pathIn(state, args).split('/');
    const pull = repositoryOf(state).pull(Number(number));
    if (!pull) throw notFound('https://docs.github.com/rest/pulls/pulls#list-pull-requests-files');
    const page = Number(new URLSearchParams(endpoint.split('?')[1]).get('page'));
    return JSON.stringify(changedFilesOf(pull, state.repo).slice((page - 1) * 100, page * 100));
  },
  // Where real gh can differ (D29 rule 12.5): the node ID is `I_issue<number>` here; GitHub's is opaque.
  // Where real gh can differ (D29 rule 12.5): untied. An issue the repository lacks answers `notFound`'s
  // 404 here.
  [commandOf(['api', 'repos/_/_/issues/_', '-X', 'GET'])]: async (board, state, args) => {
    const number = Number(pathIn(state, args).split('/')[1]);
    const issue = state.repository?.issues?.find((candidate) => candidate.number === number);
    if (!issue) throw notFound('https://docs.github.com/rest/issues/issues#get-an-issue');
    return JSON.stringify({ number, node_id: `I_issue${number}` });
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub's REST reference documents the whole issue as the answer, numbered after every issue
  // and pull request the repository ever held; this answers five fields, numbered after those seeded.
  [commandOf(['api', 'repos/_/_/issues', '-X', 'POST', '-f', 'title=_', '-f', 'body=_', '-f', 'labels[]=_'])]: async (board, state, args) => {
    pathIn(state, args);
    state.repository ??= {};
    state.repository.issues ??= [];
    const numbers = [...state.repository.issues, ...(state.repository.pullRequests ?? [])].map(({ number }) => number);
    const number = Math.max(0, ...numbers) + 1;
    const title = args[5].slice('title='.length);
    const body = args[7].slice('body='.length);
    const labels = args.slice(8).filter((_, index) => index % 2 === 1).map((field) => field.slice('labels[]='.length));
    state.repository.issues.push({ number, title, body, labels });
    return JSON.stringify({ number, title, body, labels: labels.map((name) => ({ name })), node_id: `I_issue${number}` });
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub's REST reference documents the whole issue as the answer; this answers its number and
  // state alone.
  [commandOf(['api', 'repos/_/_/issues/_', '-X', 'PATCH', '-f', 'state=closed'])]: async (board, state, args) => {
    const number = Number(pathIn(state, args).split('/')[1]);
    const issue = state.repository?.issues?.find((candidate) => candidate.number === number);
    if (!issue) throw notFound('https://docs.github.com/rest/issues/issues#update-an-issue');
    state.repository.issueStates ??= {};
    if (state.repository.issueStates[number] !== 'closed') recordEvent(issue, 'closed');
    state.repository.issueStates[number] = 'closed';
    return JSON.stringify({ number, state: 'closed' });
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub's REST reference documents whole labels as the answer; this answers their names alone.
  [commandOf(['api', 'repos/_/_/issues/_/labels/_', '-X', 'DELETE'])]: async (board, state, args) => {
    const [, number, , encoded] = pathIn(state, args).split('/');
    const issue = state.repository?.issues?.find((candidate) => candidate.number === Number(number));
    if (!issue) throw notFound('https://docs.github.com/rest/issues/labels#remove-a-label-from-an-issue');
    const label = decodeURIComponent(encoded);
    if (!issue.labels?.includes(label)) throw notFound('https://docs.github.com/rest/issues/labels#remove-a-label-from-an-issue');
    recordEvent(issue, 'unlabeled', { label });
    issue.labels = issue.labels.filter((held) => held !== label);
    return JSON.stringify(issue.labels.map((name) => ({ name })));
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub answers the merge commit's own SHA and refuses for reasons this gives only as scripted
  // `mergeReplies`; this answers 40 `m`s.
  [commandOf(['api', 'repos/_/_/pulls/_/merge', '-X', 'PUT', '-f', 'sha=_', '-f', 'merge_method=merge'])]: async (board, state, args) => {
    const number = Number(pathIn(state, args).split('/')[1]);
    const pull = state.repository?.pullRequests?.find((candidate) => candidate.number === number);
    if (!pull) throw notFound('https://docs.github.com/rest/pulls/pulls#merge-a-pull-request');
    const expected = args[5].slice('sha='.length);
    if (pull.sha !== expected) throw new GhPrinted('gh: Conflict (HTTP 409)', JSON.stringify({ status: '409', message: 'Head branch was modified. Review and try the merge again.' }));
    if (pull.merged) return JSON.stringify({ sha: state.repository.mainSha, merged: true, message: 'Pull Request successfully merged' });
    const reply = state.repository?.mergeReplies?.[number];
    if (reply) throw new GhPrinted(`gh: Method Not Allowed (HTTP ${reply.status})`, JSON.stringify(reply));
    pull.merged = true;
    state.repository.mainSha = 'm'.repeat(40);
    return JSON.stringify({ sha: state.repository.mainSha, merged: true, message: 'Pull Request successfully merged' });
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub's REST reference documents the whole comment, with GitHub's own ID, as the answer;
  // this answers the comment's count as its ID, and the body.
  [commandOf(['api', 'repos/_/_/issues/_/comments', '-X', 'POST', '-f', 'body=_'])]: async (board, state, args, now) => {
    const number = Number(pathIn(state, args).split('/')[1]);
    const target = state.repository?.pullRequests?.find((candidate) => candidate.number === number)
      ?? state.repository?.issues?.find((candidate) => candidate.number === number && (candidate.repository == null || candidate.repository.toLowerCase() === state.repo.toLowerCase()));
    if (!target) throw notFound('https://docs.github.com/rest/issues/comments#create-an-issue-comment');
    const refused = state.repository?.commentReplies?.[number];
    if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
    const body = args[5].slice('body='.length);
    target.comments ??= [];
    target.comments.push({ body, createdAt: now() });
    return JSON.stringify({ id: target.comments.length, body });
  },
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). GitHub's REST reference documents whole labels as the answer, and makes a label the
  // repository lacks; this answers names alone.
  [commandOf(['api', 'repos/_/_/issues/_/labels', '-X', 'POST', '-f', 'labels[]=_'])]: async (board, state, args) => {
    const number = Number(pathIn(state, args).split('/')[1]);
    const target = state.repository?.pullRequests?.find((candidate) => candidate.number === number)
      ?? state.repository?.issues?.find((candidate) => candidate.number === number && (candidate.repository == null || candidate.repository.toLowerCase() === state.repo.toLowerCase()));
    if (!target) throw notFound('https://docs.github.com/rest/issues/labels#add-labels-to-an-issue');
    const refused = state.repository?.labelReplies?.[number];
    if (refused) throw new GhPrinted(`gh: ${refused.message} (HTTP ${refused.status})`, JSON.stringify(refused));
    const label = args[5].slice('labels[]='.length);
    target.labels ??= [];
    if (!target.labels.includes(label) && state.repository.issues?.includes(target)) recordEvent(target, 'labeled', { label });
    if (!target.labels.includes(label)) target.labels.push(label);
    return JSON.stringify(target.labels.map((name) => ({ name })));
  },
  // The settings writes `rigger setup-gate` sends, each changing the seeded repository as GitHub's REST
  // reference documents the endpoint and answering the body it documents: "Create or update an
  // environment" (200, the environment), "Create a deployment branch policy" (200, the policy with its
  // id), "Delete a deployment branch policy" (204, no body), "Create an environment variable" (201,
  // `{}`), "Update an environment variable" (204), "Create a repository ruleset" (201) and "Update a
  // repository ruleset" (200), each answering the ruleset with its id, and the Actions policy
  // endpoints, read as test/fixtures/rigger-actions-policy-2026-11-09.json shapes a policy.
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). Ids count up from 9001; GitHub assigns its own. An environment's answer holds only the two
  // fields its read answers. A ruleset written active on `~DEFAULT_BRANCH` becomes the default
  // branch's rule here, as GitHub applies it; no other condition is modelled.
  [commandOf(['api', 'repos/_/_/environments/_', '-X', 'PUT', '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const name = decodeURIComponent(pathIn(state, args).split('/')[1]);
    const { can_admins_bypass, deployment_branch_policy = null } = JSON.parse(input());
    const environments = (state.repository.environments ??= {});
    environments[name] = { branch_policies: [], ...environments[name], can_admins_bypass, deployment_branch_policy };
    return JSON.stringify({ name, can_admins_bypass, deployment_branch_policy });
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/environments/gate/deployment-branch-policies', '-X', 'POST', '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const { name, type } = JSON.parse(input());
    const policy = { id: settingId(state), node_id: 'MDE2OkdhdGVCcmFuY2hQb2xpY3k=', name, type };
    environmentIn(state, args.with(1, args[1].replace(/\/deployment-branch-policies$/, ''))).branch_policies.push(policy);
    return JSON.stringify(policy);
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/environments/gate/deployment-branch-policies/_', '-X', 'DELETE'])]: async (board, state, args) => {
    const id = Number(pathIn(state, args).split('/')[3]);
    const environment = environmentIn(state, args.with(1, args[1].replace(/\/deployment-branch-policies\/\d+$/, '')));
    if (!environment.branch_policies.some((policy) => policy.id === id)) throw notFound('https://docs.github.com/rest/deployments/branch-policies');
    environment.branch_policies = environment.branch_policies.filter((policy) => policy.id !== id);
    return '';
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/environments/gate/variables', '-X', 'POST', '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const { name, value } = JSON.parse(input());
    const environment = environmentIn(state, args.with(1, args[1].replace(/\/variables$/, '')));
    environment.variables = { ...environment.variables, [name]: value };
    return '{}';
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/environments/_/variables/_', '-X', 'PATCH', '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const { name, value } = JSON.parse(input());
    const environment = environmentIn(state, args);
    if (environment.variables?.[name] === undefined) throw notFound('https://docs.github.com/rest/actions/variables');
    environment.variables[name] = value;
    return '';
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['secret', 'set', '_', '_', '_', '--repo', '_'])]: secretSet,
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/rulesets', '-X', 'POST', '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const ruleset = { id: settingId(state), source_type: 'Repository', source: state.repo, ...JSON.parse(input()) };
    (state.repository.rulesets ??= []).push(ruleset);
    return JSON.stringify(appliedRuleset(state, ruleset));
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/rulesets/_', '-X', 'PUT', '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const id = Number(pathIn(state, args).split('/')[1]);
    const at = (state.repository.rulesets ?? []).findIndex((held) => held.id === id);
    if (at === -1) throw notFound('https://docs.github.com/rest/repos/rules#update-a-repository-ruleset');
    state.repository.rulesets[at] = { ...state.repository.rulesets[at], ...JSON.parse(input()), id };
    return JSON.stringify(appliedRuleset(state, state.repository.rulesets[at]));
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/actions/policies', '-X', 'POST', '-H', POLICY_API_VERSION, '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const policy = { id: settingId(state), target: 'actions', source_type: 'Repository', source: state.repo, ...JSON.parse(input()) };
    state.repository.policies = [...policiesIn(state), policy];
    return JSON.stringify(policy);
  },
  // Where real gh can differ (D29 rule 12.5): as the environment write above.
  [commandOf(['api', 'repos/_/_/actions/policies/_', '-X', 'PUT', '-H', POLICY_API_VERSION, '--input', '-'])]: async (board, state, args, now, cwd, input) => {
    const id = Number(pathIn(state, args).split('/')[2]);
    const policies = policiesIn(state);
    const at = policies.findIndex((held) => held.id === id);
    if (at === -1) throw notFound('https://docs.github.com/rest/actions/policies');
    policies[at] = { ...policies[at], ...JSON.parse(input()), id };
    state.repository.policies = policies;
    return JSON.stringify(policies[at]);
  },
  [commandOf(['--version'])]: () => 'gh version 2.103.3 (2026-10-26)\nhttps://github.com/cli/cli/releases/tag/v2.103.3\n', // gh 2.103.3 on macOS, 2026-11-21 (#1448)
};

/** Every command the fake `gh` answers, as `commandOf` writes it. */
export const ANSWERED = Object.keys(COMMANDS);

/**
 * The flags each agent command is modelled with, by every spelling `gh` gives it, each with the
 * name it is read under. A flag outside these is not modelled.
 */
const FLAGS = {
  create: { '--head': 'head', '-H': 'head', '--base': 'base', '-B': 'base', '--title': 'title', '-t': 'title', '--body': 'body', '-b': 'body', '--body-file': 'bodyFile', '-F': 'bodyFile', '--repo': 'repo', '-R': 'repo', '--fill': 'fill', '-f': 'fill', '--draft': 'draft', '-d': 'draft' },
  comment: { '--body': 'body', '-b': 'body', '--body-file': 'bodyFile', '-F': 'bodyFile', '--repo': 'repo', '-R': 'repo' },
  view: { '--json': 'json', '--repo': 'repo', '-R': 'repo' },
  diff: { '--color': 'color', '--repo': 'repo', '-R': 'repo' },
};

/** The flags among `FLAGS` that take no value, read as `true` where they are given. */
const SWITCHES = new Set(['fill', 'draft']);

/**
 * The flags and the words that are not flags of the agent command `args`, read as `FLAGS` models
 * its subcommand; a flag it does not model, a flag missing its value, or one naming a repository
 * other than the fake's, fails as not modelled.
 */
function agentArgs(state, args) {
  const known = FLAGS[args[1]];
  const flags = {};
  const words = [];
  for (let i = 2; i < args.length; i += 1) {
    if (!args[i].startsWith('-') || args[i] === '-') {
      words.push(args[i]);
      continue;
    }
    const [flag, inline] = args[i].startsWith('--') && args[i].includes('=') ? [args[i].slice(0, args[i].indexOf('=')), args[i].slice(args[i].indexOf('=') + 1)] : [args[i], undefined];
    const name = known[flag];
    if (name === undefined) throw new NotModelled(args);
    if (SWITCHES.has(name)) {
      flags[name] = true;
      continue;
    }
    flags[name] = inline ?? args[(i += 1)];
    if (flags[name] === undefined) throw new NotModelled(args);
  }
  if (flags.repo !== undefined && flags.repo.toLowerCase() !== state.repo.toLowerCase()) throw new NotModelled(args);
  return { flags, words };
}

/** The body a `--body` or `--body-file` gives, reading standard input for a file named `-`. */
const bodyOf = (flags, cwd, input) => flags.body ?? (flags.bodyFile === undefined ? undefined : (flags.bodyFile === '-' ? input() : readFileSync(isAbsolute(flags.bodyFile) ? flags.bodyFile : resolve(cwd, flags.bodyFile), 'utf8')));

/**
 * `gh issue comment --help` (read 2026-11-10) names --body-file as the body text's source.
 * The existing REST writer owns the issue model and its refusals for this CLI route too.
 */
// Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
// 12.4). This answers only `<number> --body-file <path>` and refuses gh's other forms as not modelled,
// and it inherits every difference the REST comment writer it calls records.
async function issueComment(board, state, args, now, cwd, input) {
  if (args.length !== 5 || !/^[1-9][0-9]*$/.test(args[2]) || args[3] !== '--body-file') throw new NotModelled(args);
  const body = bodyOf({ bodyFile: args[4] }, cwd, input);
  const rest = ['api', `repos/${state.repo}/issues/${args[2]}/comments`, '-X', 'POST', '-f', `body=${body}`];
  const made = JSON.parse(await COMMANDS[commandOf(rest)](board, state, rest, now));
  return `https://github.com/${state.repo}/issues/${args[2]}#issuecomment-${made.id}\n`;
}

/** The time `gh` is answered at, to the second, as GitHub writes one. */
const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

/**
 * The pull request `selector` names, as `gh pr` reads one: a number, its address, or a branch,
 * whose open pull request it names before a merged one. With none, the branch checked out where
 * the command runs is the selector.
 */
// Where real gh can differ (D29 rule 12.5): the failures for no branch and no pull request are untied.
// Where real gh can differ (D29 rule 12.5): untied. A branch or address selector names the branch's open
// pull request before a merged one here, and the address of another repository fails; the contract
// selects by number alone.
function selected(state, repository, selector, cwd) {
  const named = selector ?? checkedOut(cwd);
  if (named === null) throw new GhFailure('could not determine current branch: not on any branch');
  const number = /^\d+$/.test(named) ? Number(named) : Number(new RegExp(`^${pullUrl(state, '(\\d+)').replace(/[./]/g, '\\$&')}$`, 'i').exec(named)?.[1]);
  if (Number.isInteger(number)) {
    const pull = repository.pull(number);
    if (!pull) throw new GhFailure(`GraphQL: Could not resolve to a PullRequest with the number of ${number}. (repository.pullRequest)`);
    return pull;
  }
  const from = repository.held().pullRequests.filter((pull) => pull.head === named && pull.from === null);
  const pull = from.find((candidate) => !candidate.merged) ?? from.at(-1);
  if (!pull) throw new GhFailure(`no pull requests found for branch "${named}"`);
  return pull;
}

/** How `gh pr view` names a pull request's state. */
// Where real gh can differ (D29 rule 12.5): untied. An unmerged pull request is `OPEN` here, a closed
// one included; the contract ties a merged one's `MERGED`.
const stateOf = (pull) => (pull.merged ? 'MERGED' : 'OPEN');

/** The fields `gh pr view --json` answers from the fake's model, each as `gh` prints it. */
// Where real gh can differ (D29 rule 12.5): `comments` answers the comments as the fake holds them,
// untied; real gh answers its own comment objects. The contract ties the other fields.
const VIEW_FIELDS = {
  number: (state, pull) => pull.number,
  title: (state, pull) => pull.title,
  body: (state, pull) => pull.body,
  state: (state, pull) => stateOf(pull),
  url: (state, pull) => pullUrl(state, pull.number),
  headRefName: (state, pull) => pull.head,
  headRefOid: (state, pull) => pull.sha,
  baseRefName: (state, pull) => pull.base,
  comments: (state, pull) => pull.comments,
};

/** The lines a diff adds and removes, which `gh pr view` prints as its additions and deletions. */
function changedLines(diff) {
  const lines = diff.split('\n');
  return {
    additions: lines.filter((line) => line.startsWith('+') && !line.startsWith('+++')).length,
    deletions: lines.filter((line) => line.startsWith('-') && !line.startsWith('---')).length,
  };
}

/**
 * The commands an agent runs on the forge and the forge adapter never does, each keyed by its
 * `gh pr` subcommand, with what answers it: what `gh` prints, given the board, the fake's state and
 * the command's arguments. They are outside `ANSWERED`, which holds the adapter's commands alone.
 * What each prints was measured with gh 2.99.0 on this repository on 2026-10-01, for `view` and
 * `diff`; `create` and `comment` print the address of what they made, as `gh` documents.
 */
const AGENT_COMMANDS = {
  // A pull request from a branch the test's `origin` holds, at that branch's head, with the diff
  // and merge base git computes there, as the forge computes them.
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). The number is the next after the board's items and the pull requests held, where GitHub
  // numbers after every issue and pull request the repository ever held.
  create: async (board, state, args, _now, cwd, input) => {
    const { flags } = agentArgs(state, args);
    if (!state.origin) throw new NotModelled(args);
    const head = flags.head ?? checkedOut(cwd);
    const base = flags.base ?? 'main';
    const body = bodyOf(flags, cwd, input);
    if (flags.title === undefined && !flags.fill) throw new GhFailure('must provide `--title` and `--body` (or `--fill` or `fill-first` or `--fillverbose`) when not running interactively');
    const sha = head && headIn(state.origin, head);
    if (!sha) throw new GhFailure('aborted: you must first push the current branch to a remote, or use the --head flag');
    if (!headIn(state.origin, base)) throw new GhFailure('pull request create failed: GraphQL: Base ref must be a branch (createPullRequest)');
    const repository = repositoryOf(state);
    const open = repository.held().pullRequests.find((pull) => pull.head === head && pull.base === base && !pull.merged && !pull.closed && pull.from === null);
    if (open) throw new GhFailure(`a pull request for branch "${head}" into branch "${base}" already exists:\n${pullUrl(state, open.number)}`);
    const numbers = [...(await board.operations.readItems()).map((item) => item.number ?? 0), ...repository.held().pullRequests.map((pull) => pull.number)];
    const number = Math.max(0, ...numbers) + 1;
    repository.open({ number, head, sha, base, title: flags.title ?? '', body: body ?? '', ...comparedIn(state.origin, base, sha) });
    state.repository = heldAfter(state, repository);
    return `${pullUrl(state, number)}\n`;
  },
  // A comment on the pull request named, made now, and held with it.
  // Where real gh can differ (D29 rule 12.5): untied and unmeasured, as no contract case writes (rule
  // 12.4). The address ends in the comment's index among the pull request's comments, where GitHub's
  // ends in its own comment ID.
  comment: async (board, state, args, now, cwd, input) => {
    const { flags, words } = agentArgs(state, args);
    const body = bodyOf(flags, cwd, input);
    if (body === undefined) throw new NotModelled(args);
    const repository = repositoryOf(state);
    const { number } = selected(state, repository, words[0], cwd);
    repository.comment(number, body, now());
    state.repository = heldAfter(state, repository);
    return `${pullUrl(state, number)}#issuecomment-${repository.pull(number).comments.length}\n`;
  },
  // The pull request named, as `gh` prints it to a reader that is not a terminal, or the fields
  // `--json` names, in the order `gh` prints them.
  // Where real gh can differ (D29 rule 12.5): as text, `author` is always `rigger-fake` and `labels`,
  // `assignees`, `reviewers`, `projects` and `milestone` blank; the contract ties the lines' names, and
  // the state, number and address.
  // Where real gh can differ (D29 rule 12.5): the title and body, as text and as JSON, are the seed's. The
  // contract ties their form, the text's one `--` separator and non-empty body included, and never their
  // value, as a merged pull request's title and body can still be edited.
  view: async (board, state, args, _now, cwd) => {
    const { flags, words } = agentArgs(state, args);
    const fields = flags.json?.split(',').sort();
    if (fields?.some((field) => !Object.hasOwn(VIEW_FIELDS, field))) throw new NotModelled(args);
    const pull = selected(state, repositoryOf(state), words[0], cwd);
    if (fields) {
      return `${JSON.stringify(Object.fromEntries(fields.map((field) => [field, VIEW_FIELDS[field](state, pull)])))}\n`;
    }
    const { additions, deletions } = changedLines(pull.diff);
    const lines = [['title', pull.title], ['state', stateOf(pull)], ['author', 'rigger-fake'], ['labels', ''], ['assignees', ''], ['reviewers', ''], ['projects', ''], ['milestone', ''], ['number', pull.number], ['url', pullUrl(state, pull.number)], ['additions', additions], ['deletions', deletions], ['auto-merge', 'disabled']];
    return `${lines.map(([name, value]) => `${name}:\t${value}`).join('\n')}\n--\n${pull.body}\n`;
  },
  // The pull request's diff as the forge serves it, which `gh pr diff` prints byte for byte.
  // Where real gh can differ (D29 rule 12.5): a declined diff is scripted, and untied.
  diff: async (board, state, args, _now, cwd) => {
    const { words } = agentArgs(state, args);
    const pull = selected(state, repositoryOf(state), words[0], cwd);
    if (pull.declined) throw new GhFailure(`could not find pull request diff: HTTP 406: ${pull.declined} (https://api.github.com/repos/${state.repo}/pulls/${pull.number})`);
    return pull.diff;
  },
};

/** Every agent command the fake `gh` answers, by its `gh pr` subcommand. */
export const AGENT_ANSWERED = Object.keys(AGENT_COMMANDS);

/** The board a fake `gh` answers from: the model it was given, with every write since replayed. */
async function boardOf(state) {
  const board = createFakeBoard(state.model);
  for (const { operation, args } of state.writes) await board.operations[operation](...args);
  for (const issue of state.repository?.issues ?? []) {
    if (issue.labels !== undefined) board.setIssueLabels(issue.repository ?? state.repo, issue.number, issue.labels);
  }
  return board;
}

/**
 * Answers the command this process was run with from the board held at `statePath`. What it
 * prints and its exit code are what `gh` would give; a command it does not model fails, printing
 * itself.
 *
 * L3 moves the cards it claims at once, so several fake `gh`s can run together over one board.
 * Each holds the board's lock from its first read of the board to its last write, so no write is
 * lost to another's. It waits for the lock by trying again until it is free, and never by a sleep.
 */
export async function main(statePath) {
  const lock = `${statePath}.lock`;
  for (;;) {
    try {
      closeSync(openSync(lock, 'wx'));
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  try {
    await answering(statePath);
  } finally {
    rmSync(lock);
  }
}

/** `main`'s answer, given while it holds the board's lock. */
async function answering(statePath) {
  const answer = await answerFakeGh(statePath, process.argv.slice(2), { now, cwd: process.cwd(), input: () => readFileSync(0, 'utf8') });
  if (answer.stdout !== '') process.stdout.write(answer.stdout);
  if (answer.stderr !== '') process.stderr.write(answer.stderr);
  if (answer.status !== 0) process.exitCode = answer.status;
}

/**
 * Answers one explicit request from the existing fixture state file; executable locking stays in main.
 * `gate`, a test's, is awaited after the request is recorded and again before a success commits.
 */
export async function answerFakeGh(statePath, args, { now, cwd, input, gate } = {}) {
  const state = JSON.parse(readFileSync(statePath, 'utf8'));
  state.sent.push(args);
  writeFileSync(statePath, JSON.stringify(state));
  if (gate) await gate('recorded');
  const answer = COMMANDS[commandOf(args)] ?? (args[0] === 'issue' && args[1] === 'comment' ? issueComment : args[0] === 'pr' && Object.hasOwn(AGENT_COMMANDS, args[1]) ? AGENT_COMMANDS[args[1]] : undefined);
  if (!answer) {
    return { status: 1, stdout: '', stderr: `the fake gh does not model \`${spelled(args)}\`\n` };
  }
  const board = await boardOf(state);
  let data;
  try {
    // A REST read and an agent command are answered with what `gh` prints for each, and a GraphQL
    // request with its data, which `gh` prints as one line.
    if (args[1] !== 'graphql') {
      const printed = await answer(board, state, args, now, cwd, input);
      if (gate) await gate('answered');
      writeFileSync(statePath, JSON.stringify({ ...state, writes: board.writes() }));
      return { status: 0, stdout: printed, stderr: '' };
    }
    data = await answer(board, state, parseDocument(args[3].slice('query='.length)).operations[0]);
  } catch (error) {
    if (!(error instanceof GhFailure)) throw error;
    return { status: 1, stdout: error.printed ?? '', stderr: `${error.message}\n` };
  }
  if (gate) await gate('answered');
  writeFileSync(statePath, JSON.stringify({ ...state, writes: board.writes() }));
  return { status: 0, stdout: `${JSON.stringify({ data })}\n`, stderr: '' };
}

/** The one argument the warming run of the fake `gh` is given, which no `gh` command is. */
export const WARMING = '--rigger-fixture-warm';

/**
 * Installs a fake `gh` in `dir`, answering as `gh` would for the board numbered `project` among
 * the boards of `owner`, or of `repo`'s owner where no `owner` is given, which holds `board`: the
 * fake board's own arguments.
 *
 * It returns the executable's path, `gh`; `model()`, the fake board as the fake `gh` now holds
 * it, whose write record holds every write the fake `gh` was sent; and `sent()`, the arguments of
 * every command the fake `gh` was run with, oldest first, whether or not it answered it.
 *
 * `origin`, where given, is the path of the test's local bare repository, which the fake `gh`
 * reads the branches of, and opens a pull request from with `gh pr create`.
 *
 * The executable is run once before this returns (`warmed`), so the system's hold on its first
 * exec is paid here. The fake `gh` reads no environment variable, so that run is given `WARMING` as
 * its one argument, and the entry exits before it loads this module or records a command when that
 * is the only argument it has. Any other command, one with no argument among them, is recorded.
 */
export function installFakeGh(dir, { repo, owner, project, board = {}, origin }) {
  const fake = forgeAt(dir, { repo, owner, project, board, origin });
  const { model, sent, statePath } = fake;
  const gh = join(dir, 'gh');
  // CommonJS, because nothing beside it says otherwise, and so it loads this module dynamically.
  const entry = `(process.argv.length !== 3 || process.argv[2] !== ${JSON.stringify(WARMING)}) && import(${JSON.stringify(import.meta.url)}).then(({ main }) => main(${JSON.stringify(statePath)}));\n`;
  writeFileSync(gh, `#!${process.execPath}\n${entry}`);
  chmodSync(gh, 0o755);
  warmed(gh, [WARMING]);
  return { gh, model, sent };
}

/** The same disk-backed board, without installing or starting a CLI. */
export function forgeAt(dir, { repo, owner, project, board = {}, origin }) {
  const statePath = join(dir, 'board.json');
  writeFileSync(statePath, JSON.stringify({ repo, owner, project, model: board, origin, writes: [], sent: [] }));
  const state = () => JSON.parse(readFileSync(statePath, 'utf8'));
  return { statePath, model: () => boardOf(state()), sent: () => state().sent };
}

/**
 * Seeds the repository the fake `gh` installed as `fake` answers from, as `createFakeRepository`
 * takes it: for a card, its branch, and an open or merged pull request from it with its head SHA,
 * a diff and comments. Made before the fake `gh` is first run, it replaces what the repository held.
 */
export function seedRepository(fake, seed) {
  seedRepositoryAt(join(dirname(fake.gh), 'board.json'), seed);
}

/** Seeds the existing fake repository model at an explicit fixture state file. */
export function seedRepositoryAt(statePath, seed) {
  const state = JSON.parse(readFileSync(statePath, 'utf8'));
  seed = { issues: createFakeBoard(state.model).issues(), ...seed };
  createFakeRepository(seed);
  writeFileSync(statePath, JSON.stringify({ ...state, repository: seed }));
}

/**
 * A transport's `send` answering as the fake `gh` does, in process, from a state file made in
 * `directory` for `board`, its repository seeded with `seed`, with the arguments of each request
 * it was sent. A path under the repository in `unmodelled` is answered with what it holds instead,
 * for an answer the fake gh does not give, once the fake has checked the command, its headers
 * included, as one it models.
 */
export function inProcessGh(directory, board, seed = {}, unmodelled = {}) {
  const statePath = join(directory, 'board.json');
  writeFileSync(statePath, JSON.stringify({ repo: board.repo, project: board.project, model: {}, writes: [], sent: [] }));
  seedRepositoryAt(statePath, seed);
  const sent = [];
  const send = async (command, args) => {
    sent.push(args);
    const path = args[1].slice(`repos/${board.repo}/`.length);
    const answered = { ...(await answerFakeGh(statePath, args)), timedOut: false };
    return Object.hasOwn(unmodelled, path) && !/does not model/.test(answered.stderr) ? unmodelled[path] : answered;
  };
  return { send, sent };
}

/** The mutation the item-write side sends for a column move (`src/substrate/forge/item-write.mjs`). */
const MOVE = 'updateProjectV2ItemFieldValue';

/**
 * A `gh` at `dir/gh` that answers as the fake `gh` at `fake` does and, once it has answered a
 * move, replaces the event stream at `stream` with a directory of that name, which no append
 * can open: the board has taken the claim move, and the record then refuses its event. Placed
 * on PATH ahead of the fake, whose own directory must follow it there.
 * It is run once before this returns (`warmed`), exiting before it runs the fake.
 */
export function installGhRefusingStreamAfterMove(dir, fake, stream) {
  const gh = join(dir, 'gh');
  for (const path of [fake, stream]) {
    if (path.includes("'")) throw new Error(`${path} holds a quote the wrapper cannot carry`);
  }
  writeFileSync(gh, [
    '#!/bin/sh',
    EXIT_IF_WARMING,
    `'${fake}' "$@"`,
    'status=$?',
    `case "$*" in *${MOVE}*) rm -f '${stream}'; mkdir -p '${stream}' ;; esac`,
    'exit $status',
    '',
  ].join('\n'));
  chmodSync(gh, 0o755);
  warmed(gh);
  return gh;
}
