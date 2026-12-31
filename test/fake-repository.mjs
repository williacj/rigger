// ABOUTME: The fake repository the fake forge holds beside the fake board: its branches, its issues,
// and the pull requests from them with their head SHAs, diffs and comments. Test-only, never
// imported from src/.

import { gitIn } from './git-repository.mjs';
import { acceptanceDigest, composeMarker } from '../src/workflow/marker.mjs';

/** A marker comment at a card's acceptance and pull-request head, with the requested ruling. */
export function markerComment({ card, pull, head, body, role = 'reviewer', provider = role === 'owner' ? undefined : 'claude', createdAt = '2026-10-01T11:00:00Z', ...ruling }) {
  return {
    body: composeMarker({ card, pull, head, digest: acceptanceDigest(body), role, provider, verdict: 'sound', items: ['met'], coverage: 'covered', ...ruling }, `Ruled, by ${role}`),
    createdAt,
  };
}

/**
 * Everything the fake holds of one pull request. `head` is the branch it is from and `sha` that
 * branch's head commit, which every pull request is given. `base` is the branch it is into, `main`
 * where none is given, and `merged` whether it was merged, where it is open otherwise. `diff` is
 * the text the forge serves as its diff, empty where none is given; `declined` is the reason the
 * forge gives where it declines to serve one. `mergeBase` is the commit the forge compares its head
 * with, where none is given one the forge cannot answer. `comments` carry body, creation time,
 * identity, author and edit fields, oldest first. `from` names another repository a fork's pull
 * request is from, and is null for this
 * repository's own. `title` and `body` are what it was opened with. `mergeable` is the forge's
 * mergeability answer, `unknown` where none is given, and `checks` each context's check state at
 * its head, by context, a required context it does not name being `absent`. `closed` is whether it
 * was closed without a merge, and `headRepositoryDeleted` whether the repository its head is in was
 * deleted, which GitHub answers as a head repository of null
 * (https://docs.github.com/en/graphql/reference/objects#pullrequest). The line-of-work read
 * includes closed pulls and excludes a deleted head repository. `files` are the entries of the
 * forge's list of its changed files, as `changedFilesOf` answers them, none where none are given;
 * `changedFiles` is the count the forge answers for them, `changedCountOf`'s where not given, and
 * null where it answers none. `declinedErrors` are the errors of a declined diff's answer, the one
 * saying the diff is too large where not given.
 */
const PULL_FACTS = ['number', 'head', 'sha', 'base', 'merged', 'diff', 'declined', 'mergeBase', 'comments', 'from', 'title', 'body', 'mergeable', 'checks', 'closed', 'headRepositoryDeleted', 'labels', 'files', 'changedFiles', 'declinedErrors', 'comparisonDeclined'];

/**
 * Everything the fake holds of one issue: its `number`, its `title`, `Card <number>` where none is
 * given, its `body`, empty where none is given, its
 * `labels` by name, in the order GitHub answers them, and `repository`, the `owner/name` the forge
 * answers it in, which is another repository's for an issue transferred out of this one and null
 * for this repository's own. Its `comments` carry the comments appended to that issue. Its
 * `blockedBy` are the issues GitHub's "blocked by" relationship on it names, none where none are
 * given, each as `blockerNode` holds one.
 */
const ISSUE_FACTS = ['number', 'title', 'body', 'labels', 'repository', 'comments', 'opened', 'events', 'history', 'blockedBy'];

/**
 * A blocker as the fake holds one, in the form GitHub's `blockedBy` node answers it: `number`,
 * `state` `OPEN` or `CLOSED`, `stateReason` one of `IssueStateReason`'s values or null, `closedAt`,
 * and `repository`, the `owner/name` it is in, null for the fake's own. Source: the live
 * `blockedBy` answers for #1759, #1802, #22 and #1533 on `williacj/rigger`, measured with
 * `gh api graphql` on 2026-12-22 and quoted in `test/forge-blockers.test.mjs`.
 */
export const blockerNode = (held, repo) => {
  if (held.repository == null && repo === undefined) throw new Error(`the fake repository was given no repo, so it cannot name blocker #${held.number}'s repository`);
  return {
    number: held.number, state: held.state, stateReason: held.stateReason ?? null, closedAt: held.closedAt ?? null,
    repository: { nameWithOwner: held.repository ?? repo },
  };
};

/** The time the fake answers for every timeline entry but a comment: the timeline's order is what it models. */
const EVENT_TIME = '2026-10-01T00:00:00Z';

/**
 * The body-history reply, shaped as the raw #1302 capture in
 * fixtures/rigger-issue-history-2026-11-10.json (its exact gh query is recorded in
 * acceptance-history.test.mjs). `history` supplies createdAt, author and userContentEdits;
 * bodies are newest first, as that capture answers them. An unedited issue has no nodes.
 * The default opening time and login are fixed fixture values, not a host-clock claim.
 */
export function bodyHistoryOf(issue) {
  return {
    createdAt: EVENT_TIME, author: { login: 'rigger-fake' }, ...issue.history,
    body: issue.body ?? '', userContentEdits: issue.history?.userContentEdits ?? { nodes: [] },
  };
}

/** The node GitHub answers for each kind of timeline event the fake holds. */
const EVENT_TYPES = { labeled: 'LabeledEvent', unlabeled: 'UnlabeledEvent', closed: 'ClosedEvent', reopened: 'ReopenedEvent' };

/**
 * Issue `issue`'s timeline as the timeline read's GraphQL nodes, oldest first: a label event for
 * each label it carried at its opening, `opened` where a write has since changed them and its
 * `labels` otherwise, then its `events` and `comments` interleaved. Each event is `{ kind, actor,
 * label, after }`: `kind` one of `EVENT_TYPES`' keys, `actor` the login that made it, `rigger-fake`
 * where none is given and null for a deleted account, `label` a label change's label, and `after`
 * how many of the issue's comments came before it, 0 where none is given.
 */
export function timelineNodes(issue) {
  const actor = (login) => (login === null ? null : { login: login ?? 'rigger-fake' });
  const event = ({ kind, actor: login, label }) => ({ __typename: EVENT_TYPES[kind], createdAt: EVENT_TIME, actor: actor(login), ...(label === undefined ? {} : { label: { name: label } }) });
  const comments = issue.comments ?? [];
  const events = issue.events ?? [];
  const nodes = (issue.opened ?? issue.labels ?? []).map((label) => event({ kind: 'labeled', label }));
  for (let at = 0; at <= comments.length; at += 1) {
    nodes.push(...events.filter(({ after = 0 }) => after === at).map(event));
    if (at < comments.length) nodes.push({ __typename: 'IssueComment', ...commentOf(comments[at], issue.number, at) });
  }
  return nodes;
}

/**
 * Records event `kind`, with `fields`, on held issue `issue`, after its comments so far, keeping
 * the labels it carried at its opening before the first event changes them.
 */
export function recordEvent(issue, kind, fields = {}) {
  issue.opened ??= [...(issue.labels ?? [])];
  (issue.events ??= []).push({ kind, ...fields, after: (issue.comments ?? []).length });
}

/** The SHA the fake's merge answers as the merge commit. */
const MERGE_SHA = 'e'.repeat(40);

/** The fields a comment read selects, filled as the fake forge gives an agent's comment. */
export function commentOf(comment, number, index) {
  return {
    body: comment.body,
    createdAt: comment.createdAt,
    id: comment.id ?? `IC_${number}_${index + 1}`,
    author: comment.author === undefined ? { login: 'rigger-fake' } : comment.author,
    lastEditedAt: comment.lastEditedAt ?? null,
    includesCreatedEdit: comment.includesCreatedEdit ?? false,
  };
}

/** A pull request as the fake holds it, with every fact it was not given at its default. */
function heldPull(pull) {
  const unmodelled = Object.keys(pull).filter((fact) => !PULL_FACTS.includes(fact));
  if (unmodelled.length > 0) throw new Error(`the fake repository does not hold a pull request's ${unmodelled.join(', ')}`);
  for (const fact of ['number', 'head', 'sha']) {
    if (pull[fact] === undefined) throw new Error(`the fake repository holds every pull request with its ${fact}, and was given one without`);
  }
  return { base: 'main', merged: false, diff: '', declined: null, mergeBase: null, comments: [], from: null, title: '', body: '', closed: false, headRepositoryDeleted: false, files: [], ...pull };
}

/** The most entries GitHub's list of a pull request's changed files answers, with no error past it. */
const LISTED_AT_MOST = 3000;

/** The commit the fake names in a removed file's `contents_url`, which is not the pull request's head. */
const REMOVED_AT = '0'.repeat(40);

/**
 * The entries of pull request `pull`'s list of changed files in repository `repo`, each as it was
 * given, with the `contents_url` GitHub answers where none was given: its `ref` is the head, or
 * another commit for a removed file (measured on #2062, #2017 and #1558, card #1569).
 */
export const changedFilesOf = (pull, repo) => pull.files.slice(0, LISTED_AT_MOST).map((entry) => ('contents_url' in entry ? entry : {
  ...entry,
  contents_url: `https://api.github.com/repos/${repo}/contents/${encodeURIComponent(entry.filename)}?ref=${entry.status === 'removed' ? REMOVED_AT : pull.sha}`,
}));

/** The count of changed files the forge answers for `pull`: each name once, past the list's cap too. */
export const changedCountOf = (pull) => (pull.changedFiles === undefined ? new Set((pull.files ?? []).map((entry) => entry.filename)).size : pull.changedFiles);

/** An issue as the fake holds it, with every fact it was not given at its default. */
function heldIssue(issue) {
  const unmodelled = Object.keys(issue).filter((fact) => !ISSUE_FACTS.includes(fact));
  if (unmodelled.length > 0) throw new Error(`the fake repository does not hold an issue's ${unmodelled.join(', ')}`);
  if (!Number.isInteger(issue.number)) throw new Error('the fake repository holds every issue with its number, and was given one without');
  return { title: `Card ${issue.number}`, body: '', labels: [], repository: null, ...issue };
}

/** The state GitHub answers for pull request `pull`, as the fake holds it. */
export const pullStateOf = (pull) => (pull.merged ? 'MERGED' : pull.closed ? 'CLOSED' : 'OPEN');

/**
 * A repository holding `branches`, by name, and `pullRequests` as `PULL_FACTS` describes each. By
 * default it holds no branch and no pull request, which is what the forge holds for a card nobody
 * worked. `rules` are the effective rules every base branch's required checks come from, as
 * `readEffectiveRules` answers them, none where none are given. `issues` are its issues, as
 * `ISSUE_FACTS` describes each, none where none are given. `repo` is its own name, as `owner/name`,
 * which a pull request from it is answered as being from. `origin`, where given, is the test's bare
 * repository, whose branches, default branch and files the forge holds.
 *
 * Its `operations` are the forge adapter's repository reads, and nothing else is. `open` and
 * `comment` are what an agent does on the forge, `postComment` the repository-write side's comment
 * L2 makes, and `pull` and `held` the fake gh's own controls.
 */
export function createFakeRepository({ branches = [], pullRequests = [], issues = [], rules, origin, repo, environments = {}, permissions } = {}) {
  const held = structuredClone({ branches, pullRequests: pullRequests.map(heldPull), issues: issues.map(heldIssue) });
  const current = (candidate) => {
    if (candidate === undefined) return null;
    // GitHub keeps a pull request closed without merging at the head it was closed at, whatever its branch holds since.
    // Measured with gh 2.105.0 on 2026-12-10: `gh api graphql -f query='query { repository(owner: "williacj", name: "rigger")
    // { pullRequest(number: 877) { state headRefName headRefOid headRef { target { oid } } } } }'` answered state CLOSED,
    // headRefOid 01e331e02681671e3030e7461885330c78d5c60d, and its branch rigger-813 at 54b26bc7e0d6a3ed8a64405a06f178a17e8d52da.
    if (candidate.closed) return candidate;
    if (origin !== undefined && !candidate.merged) candidate.sha = headIn(origin, candidate.head) ?? candidate.sha;
    return candidate;
  };
  const pull = (number) => current(held.pullRequests.find((candidate) => candidate.number === number));
  const known = (operation, number) => {
    const found = pull(number);
    if (!found) throw new Error(`the fake repository holds no pull request #${number}, so ${operation} has nothing to read`);
    return found;
  };
  /** Whether `named`, a repository an issue or pull request is in, is this one: null names it too. */
  const isOwn = (named) => named === null || (repo !== undefined && named.toLowerCase() === repo.toLowerCase());
  const issue = (number) => held.issues.find((candidate) => candidate.number === number && isOwn(candidate.repository));
  const asAnswered = (candidate) => {
    const { number, sha, base } = current(candidate);
    return { number, head: sha, base };
  };
  const operations = {
    /** The same environment settings the executable fake serves through its REST handlers. */
    readEnvironment: async (name) => {
      const environment = environments[name];
      return environment ? structuredClone({
        canAdminsBypass: environment.can_admins_bypass,
        deploymentBranchPolicy: environment.deployment_branch_policy === null ? null : {
          protectedBranches: environment.deployment_branch_policy.protected_branches,
          customBranchPolicies: environment.deployment_branch_policy.custom_branch_policies,
        },
        policies: environment.deployment_branch_policy?.custom_branch_policies === true ? environment.branch_policies ?? [] : [],
      }) : null;
    },
    readEnvironmentVariable: async (name, variable) => environments[name]?.variables?.[variable] ?? null,
    readEnvironmentSecret: async (name, secret) => environments[name]?.secrets?.includes(secret) ?? false,
    /** Public and owned by a user, as the executable fake answers every repository. */
    readVisibility: async () => ({ visibility: 'public', owner: 'user' }),
    /** The one policy the executable fake holds, option 1 of #1336, as the read side answers it. */
    readEventPolicies: async () => [{
      id: 12504,
      name: 'rigger gate events',
      enforcement: 'active',
      workflowPath: { include: ['.github/workflows/rigger-gate.yml', '.github/workflows/self-hosting.yml'], exclude: [] },
      events: [['pull_request_target', 'issues', 'issue_comment']],
    }],
    /** The policy `readEventPolicies` answers, listed and read alone as the read side's own reads answer it. */
    readEventPolicyList: async () => (await operations.readEventPolicies()).map(({ id }) => id),
    readEventPolicy: async (id) => {
      const [policy] = (await operations.readEventPolicies()).filter((held) => held.id === id);
      if (!policy) throw new Error(`the fake repository holds no Actions event policy ${id}, so readEventPolicy has nothing to read`);
      return policy;
    },
    /** No ruleset of its own, as the executable fake answers its rulesets list where none is seeded. */
    readRulesets: async () => [],
    readRulesetList: async () => [],
    readRuleset: async (id) => {
      throw new Error(`the fake repository holds no ruleset ${id}, so readRuleset has nothing to read`);
    },
    /** Each effective rule as a rule of its own ruleset, numbered from 1 in order; the fake models no classic protection here. */
    readBranchRules: async () => (rules ?? []).map(({ context, integration_id: pin = null }, index) => ({ source: 'ruleset', ruleset: index + 1, sourceType: 'Repository', checks: [{ context, integrationId: pin }] })),
    readRulesetRules: async () => (rules ?? []).map(({ context, integration_id: pin = null }, index) => ({ source: 'ruleset', ruleset: index + 1, sourceType: 'Repository', checks: [{ context, integrationId: pin }] })),
    readProtection: async () => [],
    readPullRequests: async (branch) => {
      const from = held.pullRequests.filter((candidate) => candidate.head === branch && candidate.from === null && !candidate.headRepositoryDeleted);
      const inState = (state) => from.filter((candidate) => pullStateOf(candidate) === state).map(asAnswered);
      return { open: inState('OPEN'), merged: inState('MERGED'), closed: inState('CLOSED') };
    },
    readBranches: async (names) => Object.fromEntries(names.map((name) => [name, held.branches.includes(name)])),
    /**
     * Card `number`'s blockers, as the blockers read answers them from `blockerNode`'s form. A card
     * the fake holds no issue for has none, as a card held only on the fake board has no
     * relationship the fake could answer.
     */
    readBlockers: async (number) => (issue(number)?.blockedBy ?? []).map((held) => {
      const { number: blocker, state, stateReason, closedAt, repository } = blockerNode(held, repo);
      return { number: blocker, repository: repository.nameWithOwner, state: state.toLowerCase(), reason: stateReason, closedAt };
    }),
    readDiff: async (number) => {
      const { declined, diff } = known('readDiff', number);
      if (declined) throw new Error(`the forge declines to serve pull request #${number}'s diff: ${declined}`);
      return diff;
    },
    readComparisonDiff: async (base, head) => {
      const compared = comparisonIn(held.pullRequests, origin, base, head);
      if (!compared) throw new Error(`the fake repository holds no comparison of ${base} and ${head}`);
      if (compared.declined) throw new Error(`the forge declines to serve the comparison of ${base} and ${head}: ${compared.declined}`);
      return compared.diff;
    },
    readChangedPaths: async (number) => {
      const found = known('readChangedPaths', number);
      const listed = changedFilesOf(found, repo);
      const named = new Set(listed.map((entry) => entry.filename)).size;
      if (named !== changedCountOf(found)) throw new Error(`the fake repository's list names ${named} changed files of pull request #${number}, and its count is ${changedCountOf(found)}`);
      return [...new Set(listed.flatMap((entry) => [entry.filename, entry.previous_filename].filter(Boolean)))];
    },
    readMergeBase: async (number) => {
      const { base, sha, mergeBase } = known('readMergeBase', number);
      if (mergeBase === null) throw new Error(`the fake repository holds no merge base for pull request #${number}`);
      return { base, head: sha, mergeBase };
    },
    /** The description, the empty string where the seed gives none: GitHub's GraphQL schema documents `PullRequest.body` as `String!`. */
    readPullRequestBody: async (number) => known('readPullRequestBody', number).body ?? '',
    readMergeable: async (number) => known('readMergeable', number).mergeable ?? 'unknown',
    readCheckStates: async (sha, required) => {
      const checks = held.pullRequests.find((candidate) => current(candidate).sha === sha)?.checks ?? {};
      return Object.fromEntries(required.map(({ context }) => [context, checks[context] ?? { state: 'absent', creator: null }]));
    },
    readEffectiveRules: async () => structuredClone(rules ?? []),
    readComments: async (number) => structuredClone(known('readComments', number).comments.map((comment, index) => {
      const node = commentOf(comment, number, index);
      return { body: node.body, createdAt: node.createdAt, id: node.id, author: node.author?.login ?? null, permission: 'write', edited: node.lastEditedAt !== null || node.includesCreatedEdit };
    })),
    readIssueComments: async (number) => {
      const found = issue(number);
      if (!found && held.issues.length > 0) throw new Error(`the fake repository holds no issue #${number}, so readIssueComments has nothing to read`);
      return structuredClone((found?.comments ?? []).map((comment, index) => {
        const node = commentOf(comment, number, index);
        const author = node.author?.login ?? null;
        return { body: node.body, createdAt: node.createdAt, id: node.id, author, permission: author === null ? 'none' : permissions === undefined ? 'write' : permissions[author] ?? 'none', edited: node.lastEditedAt !== null || node.includesCreatedEdit };
      }));
    },
    /** Body revisions and opening, independently normalised from the captured history contract. */
    readIssueHistory: async (number) => {
      const identified = (actor, revision) => {
        if (typeof actor?.login !== 'string' || actor.login === '') throw new Error(`issue #${number}'s ${revision} has no login`);
        return actor.login;
      };
      const found = issue(number);
      if (!found && held.issues.length > 0) throw new Error(`the fake repository holds no issue #${number}, so readIssueHistory has nothing to read`);
      const { createdAt, author, body, userContentEdits } = bodyHistoryOf(found ?? {});
      return structuredClone({
        opened: { at: createdAt, by: identified(author, 'opening revision') }, body,
        revisions: userContentEdits.nodes.toReversed().map((edit, index) => {
          if (edit.deletedAt === null && typeof edit.diff !== 'string') throw new Error(`issue #${number}'s revision ${index + 1} at ${edit.editedAt} has no available body`);
          return { editedAt: edit.editedAt, editor: identified(edit.editor, `revision ${index + 1} at ${edit.editedAt}`), deleted: edit.deletedAt !== null, body: edit.diff };
        }),
      });
    },
    /** Issue `number`'s timeline, as `timelineNodes` holds it, each entry as the timeline read answers it. */
    readIssueTimeline: async (number) => {
      const found = issue(number);
      if (!found) throw new Error(`the fake repository holds no issue #${number}, so readIssueTimeline has nothing to read`);
      const kinds = Object.fromEntries(Object.entries(EVENT_TYPES).map(([kind, type]) => [type, kind]));
      return structuredClone(timelineNodes(found).map((node) => {
        if (node.__typename !== 'IssueComment') return { kind: kinds[node.__typename], createdAt: node.createdAt, actor: node.actor?.login ?? null, ...(node.label && { label: node.label.name }) };
        const author = node.author?.login ?? null;
        return { kind: 'comment', body: node.body, createdAt: node.createdAt, id: node.id, author, permission: author === null ? 'none' : permissions === undefined ? 'write' : permissions[author] ?? 'none', edited: node.lastEditedAt !== null || node.includesCreatedEdit };
      }));
    },
    /**
     * Issue `number`'s label changes, as the label-change read answers them, from `timelineNodes`.
     * An issue the fake does not hold answers none: a card held only on the fake board has no
     * label change the fake could answer.
     */
    readIssueLabelChanges: async (number) => {
      const found = issue(number);
      if (!found) return [];
      const kinds = { LabeledEvent: 'labeled', UnlabeledEvent: 'unlabeled' };
      return timelineNodes(found).filter((node) => Object.hasOwn(kinds, node.__typename))
        .map((node) => ({ kind: kinds[node.__typename], label: node.label.name, actor: node.actor?.login ?? null, createdAt: node.createdAt }));
    },
    /** The commit the test's `origin` holds `branch` at, or null where it holds none or there is no `origin`. */
    readBranchHead: async (branch) => (origin === undefined ? null : headIn(origin, branch)),
    readDefaultBranch: async () => {
      const branch = origin === undefined ? null : defaultBranchIn(origin);
      if (!branch) throw new Error('the fake repository holds no default branch');
      return branch;
    },
    readIssue: async (number) => {
      const issue = held.issues.find((candidate) => candidate.number === number);
      if (!issue || !isOwn(issue.repository)) return null;
      return { number, title: issue.title, body: issue.body, state: 'open', author: 'rigger-fake', labels: [...issue.labels] };
    },
    // The fake holds no issue's state, so every issue it holds is open.
    readLabelledIssues: async (label) => held.issues.filter((candidate) => isOwn(candidate.repository) && candidate.labels.includes(label)).map(({ number }) => number),
    readNewestNumber: async () => Math.max(0, ...[...held.issues, ...held.pullRequests].map(({ number }) => number)),
    readPermission: async (login) => (permissions === undefined ? 'write' : permissions[login] ?? 'none'),
    readPullRequestByNumber: async (number) => {
      const found = known('readPullRequestByNumber', number);
      if (repo === undefined) throw new Error(`the fake repository was given no repo, so it cannot name pull request #${number}'s head repository`);
      const headRepository = found.headRepositoryDeleted ? null : found.from ?? repo;
      return { number, head: found.sha, branch: found.head, base: found.base, state: pullStateOf(found).toLowerCase(), headRepository, fromRepository: headRepository !== null && isOwn(found.from) };
    },
    readFileAt: async (commit, path) => {
      const found = origin === undefined ? null : entryIn(origin, commit, path);
      if (found?.type !== 'commit') throw new Error(`the fake repository holds no commit ${commit}`);
      if (found.entry === null) return null;
      const { mode, text, isBinary } = found.entry;
      const kind = { [0o040000]: 'a directory', [0o120000]: 'a symbolic link', [0o160000]: 'a submodule' }[mode];
      if (kind) throw new Error(`${path} is ${kind}, not a file`);
      if (isBinary) throw new Error(`${path} is a binary file`);
      return text;
    },
  };
  /**
   * Appends `body` on a held issue or pull request as the engine's account, which holds write access, at the next minute after
   * its newest comment, and answers the comment as the forge does, with its id.
   */
  const appendComment = (target, number, body) => {
    const comments = target.comments ??= [];
    const newest = comments.at(-1)?.createdAt;
    const createdAt = new Date((newest === undefined ? Date.parse('2026-10-01T12:00:00Z') : Date.parse(newest)) + 60_000).toISOString().replace('.000Z', 'Z');
    const id = `IC_${number}_${comments.length + 1}`;
    comments.push({ body, createdAt, id, author: { login: 'rigger-engine' } });
    return { id, body };
  };
  // Every write call made through the repository, in order, whether or not it changed what it holds.
  const written = [];
  const postComment = async (number, body) => {
    written.push({ operation: 'postComment', number, body });
    return appendComment(known('postComment', number), number, body);
  };
  const postIssueComment = async (number, body) => {
    written.push({ operation: 'postIssueComment', number, body });
    const target = pull(number) ?? issue(number);
    if (!target) throw new Error(`the fake repository holds no issue #${number}, so postIssueComment has nothing to write`);
    return appendComment(target, number, body);
  };
  const addIssueLabel = async (number, label) => {
    written.push({ operation: 'addIssueLabel', number, label });
    const target = pull(number) ?? issue(number);
    if (!target) throw new Error(`the fake repository holds no issue #${number}, so addIssueLabel has nothing to write`);
    // The forge's timeline lists a label added after the comments before it (#1876's timeline).
    if (!(target.labels ?? []).includes(label)) recordEvent(target, 'labeled', { label, actor: 'rigger-engine' });
    const labels = target.labels ??= [];
    if (!labels.includes(label)) labels.push(label);
    return labels.map((name) => ({ name }));
  };
  // Every merge call L2 made, in order, and the answers a test scripted for the next ones.
  const merges = [];
  const scripted = [];
  /**
   * The forge's own merge of pull request `number` at `expectedHead`, answered as M5-04's
   * `mergePullRequest` maps the forge's answers: refused `head moved` where its head is not
   * `expectedHead`, `already merged` where it is merged, refused `unknown` or `conflict` where its
   * mergeability is unknown or conflicting, and otherwise merged, which the fake then holds.
   */
  const forgeMerge = async (number, expectedHead) => {
    const held = known('mergePullRequest', number);
    if (held.sha !== expectedHead) return { outcome: 'refused', reason: 'head moved' };
    if (held.merged) return { outcome: 'already merged', sha: MERGE_SHA };
    if ((held.mergeable ?? 'unknown') === 'unknown') return { outcome: 'refused', reason: 'unknown' };
    if (held.mergeable === 'conflicting') return { outcome: 'refused', reason: 'conflict' };
    held.merged = true;
    return { outcome: 'merged', sha: MERGE_SHA };
  };
  /**
   * The forge adapter's merge, beside the reads and never among them: records the call, then
   * answers as the next scripted answer says, or as `forgeMerge` does where none is scripted. A
   * scripted answer is a function handed `{ number, head, merge }`, `merge` being `forgeMerge` for
   * this call, so a script can hold, throw, merge and then throw, or answer a refusal of its own.
   */
  const mergePullRequest = async (number, expectedHead) => {
    written.push({ operation: 'mergePullRequest', number, head: expectedHead });
    merges.push({ number, head: expectedHead });
    const script = scripted.shift();
    const merge = () => forgeMerge(number, expectedHead);
    return script === undefined ? merge() : script({ number, head: expectedHead, merge });
  };
  return {
    operations,
    postComment,
    postIssueComment,
    addIssueLabel,
    mergePullRequest,
    /** Has the next merge call answer as `script` says, as `mergePullRequest` describes. */
    answerMerge: (script) => scripted.push(script),
    /** Every merge call made so far, each `{ number, head }`, in order. */
    merges: () => structuredClone(merges),
    /**
     * Every write call made so far, in order, each `{ operation, number }` and what it was handed:
     * a label written that the issue already carries is a write call too.
     */
    writes: () => structuredClone(written),
    /** Sets the issues GitHub's "blocked by" relationship on issue `number` names, as `blockerNode` holds each. */
    block: (number, blockers) => {
      const found = issue(number);
      if (!found) throw new Error(`the fake repository holds no issue #${number}, so block has nothing to change`);
      found.blockedBy = structuredClone(blockers);
    },
    /** A person taking `label` off issue `number`, where it carries it, as the issue's timeline then lists. */
    removeLabelByHand: (number, label) => {
      const found = issue(number);
      if (!found?.labels?.includes(label)) return;
      recordEvent(found, 'unlabeled', { label, actor: 'the-owner' });
      found.labels = found.labels.filter((each) => each !== label);
    },
    /** Sets what the forge holds of pull request `number`, as `PULL_FACTS` names each of `facts`. */
    update: (number, facts) => {
      const held = known('update', number);
      Object.assign(held, heldPull({ ...held, ...facts }));
    },
    /** Opens a pull request, `PULL_FACTS` as each is given, and holds its branch. */
    open: (opened) => {
      held.pullRequests.push(heldPull(opened));
      if (!held.branches.includes(opened.head)) held.branches.push(opened.head);
    },
    /** Adds the comment `body`, made at `createdAt`, to pull request `number`. */
    comment: (number, body, createdAt) => known('comment', number).comments.push({ body, createdAt }),
    /** Pull request `number` as the fake holds it, or null where it holds none. */
    pull: (number) => structuredClone(pull(number)),
    /** Everything the repository holds, in the form it was built from. */
    held: () => structuredClone({ ...held, pullRequests: held.pullRequests.map(current) }),
  };
}

/** What the git run `read` printed, or null where git refused it. */
function orNull(read) {
  try {
    return read();
  } catch {
    return null;
  }
}

/** The branches the bare repository at `origin` holds, by name, read as the fixture reads git. */
export const branchesIn = (origin) => (orNull(() => gitIn(origin, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/')) ?? '').split('\n').filter(Boolean);

/** The head commit of `branch` in the repository at `origin`, or null where it holds no such branch. */
export const headIn = (origin, branch) => orNull(() => gitIn(origin, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}^{commit}`))?.trim() || null;

/**
 * What the forge computes for a pull request from `sha` into `base` in the repository at
 * `origin`: the merge base of the two, and the diff of `sha` against it, as `git diff` prints it.
 */
export function comparedIn(origin, base, sha) {
  const mergeBase = orNull(() => gitIn(origin, 'merge-base', `refs/heads/${base}`, sha))?.trim() || null;
  return { mergeBase, diff: mergeBase ? orNull(() => gitIn(origin, 'diff', mergeBase, sha)) ?? '' : '' };
}

/**
 * The forge's comparison of the commits `base` and `head` under the diff media type, as
 * `{ diff, declined }`, or null where the fake holds no such comparison: GitHub serves the diff from
 * the two commits' merge base to `head`
 * (https://docs.github.com/en/rest/commits/commits#compare-two-commits). It is the diff of the pull
 * request among `pullRequests` whose merge base and head they are, with its scripted refusal
 * `comparisonDeclined`, and otherwise what git answers for them in the test's `origin`.
 */
export function comparisonIn(pullRequests, origin, base, head) {
  const pull = pullRequests.find((each) => each.mergeBase === base && each.sha === head);
  if (pull) return { diff: pull.diff, declined: pull.comparisonDeclined ?? null };
  const diff = origin ? orNull(() => gitIn(origin, 'diff', `${base}...${head}`)) : null;
  return diff === null ? null : { diff, declined: null };
}

/** The branch the repository at the working directory `cwd` has checked out, or null where none is. */
export const checkedOut = (cwd) => orNull(() => gitIn(cwd, 'symbolic-ref', '--quiet', '--short', 'HEAD'))?.trim() || null;

/**
 * The default branch of the bare repository at `origin`, which its `HEAD` names, as `{ name, head }`,
 * or null where that branch holds no commit, as in a repository nothing was pushed to.
 */
export function defaultBranchIn(origin) {
  const name = orNull(() => gitIn(origin, 'symbolic-ref', '--quiet', '--short', 'HEAD'))?.trim() || null;
  const head = name && headIn(origin, name);
  return head ? { name, head } : null;
}

/**
 * What the repository at `origin` holds at `path` in the object `commit`, as git answers it: null
 * where it holds no such object, and otherwise `{ type, oid, entry }`, `type` git's type for the
 * object. For a commit, `entry` is the tree entry at `path`, null where it holds none, and otherwise
 * `{ mode, type, text, byteSize, isBinary }`: its git mode as a number, its type, and for a blob its
 * text, its size in bytes and whether it holds a NUL byte, git's own test for a binary file.
 */
export function entryIn(origin, commit, path) {
  const type = orNull(() => gitIn(origin, 'cat-file', '-t', commit))?.trim();
  if (!type) return null;
  const oid = gitIn(origin, 'rev-parse', '--verify', `${commit}^{object}`).trim();
  if (type !== 'commit') return { type, oid, entry: null };
  const listed = gitIn(origin, 'ls-tree', '-z', oid, '--', path).split('\0').filter(Boolean)
    .map((line) => {
      const [described, named] = line.split('\t');
      const [mode, kind, object] = described.split(' ');
      return { mode: Number.parseInt(mode, 8), type: kind, object, path: named };
    })
    .find((held) => held.path === path);
  if (!listed) return { type, oid, entry: null };
  const { mode, type: kind, object } = listed;
  if (kind !== 'blob') return { type, oid, entry: { mode, type: kind, text: null, byteSize: null, isBinary: false } };
  const text = gitIn(origin, 'cat-file', 'blob', object);
  return { type, oid, entry: { mode, type: kind, text, byteSize: Number(gitIn(origin, 'cat-file', '-s', object)), isBinary: text.includes('\0') } };
}
