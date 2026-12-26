// ABOUTME: The agent doubles the card workflow's host tests dispatch: run as a command, each changes
// the shared fake forge's state file as a maker or a judge would, and nothing else. Run with the
// state file's path, what to do, `push` or `mark`, and for `mark` the file holding the marker comment
// the test composed for the judge. It imports nothing of the tests' own, since L1 runs it with no
// environment. Imported, or run by the test runner with no argument, it does nothing.

import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The head the maker double pushes its line of work at, and the merge base it is from. */
export const TIP = 'b'.repeat(40);
const BASE = 'd'.repeat(40);

/** The card's pull request, as the maker double opens it: number 21, from `rigger-12` at `TIP`. */
export const PULL = 21;

/** Changes the forge's state at `path` by `edit(repository)`, writing it whole so a reader never sees half of it. */
function changed(path, edit) {
  const state = JSON.parse(readFileSync(path, 'utf8'));
  edit(state.repository);
  writeFileSync(`${path}.double`, JSON.stringify(state));
  renameSync(`${path}.double`, path);
}

/** What each double does to the repository: the maker pushes its line of work and opens its pull request; a judge posts the marker comment the file `marker` holds. */
const DOUBLES = {
  push: (repository) => Object.assign(repository, {
    branches: ['rigger-12'], rules: { main: [] }, mergeable: { [PULL]: 'MERGEABLE' },
    pullRequests: [{ number: PULL, head: 'rigger-12', sha: TIP, mergeBase: BASE, comments: [] }],
  }),
  mark: (repository, marker) => repository.pullRequests.find(({ number }) => number === PULL).comments.push(JSON.parse(readFileSync(marker, 'utf8'))),
  // A maker's or a role's escalation note on the card's issue, in category `category`, naming the dispatch L1 ran it as.
  note: (repository, category) => repository.issues.find(({ number }) => number === 12).comments.push({ body: ['```rigger-escalation', `category: ${category}`, 'item: 1', 'reason: the item names no verb', `dispatch: ${process.env.RIGGER_DISPATCH}`, '```'].join('\n'), createdAt: '2026-12-15T09:00:00Z' }),
};

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] !== undefined) {
  const [path, what, marker] = process.argv.slice(2);
  changed(path, (repository) => DOUBLES[what](repository, marker));
}
