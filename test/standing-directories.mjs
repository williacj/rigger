// ABOUTME: Makes the directories an earlier Rigger left for a card, whole, through L1, with the
// card's pushed line of work and a pull request from it on the fake forge.

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { makeEscalationDirectory, makeJudgeDirectory, makeWorkspace } from '../src/execution/workspace.mjs';
import { openSink, readEvents, streamPath } from '../src/observation/sink.mjs';
import { put } from './directory-contents.mjs';
import { gitIn } from './git-repository.mjs';
import { loopAgent } from './loop-agent.mjs';
import { manualClock } from './loop-clock.mjs';
import { listingCommandLines } from './process-fixtures.mjs';

/**
 * The directories an earlier Rigger made for card `card` in `consumer`, each whole: its workspace at
 * `head`, judge `reviewer`'s and escalation role `pm`'s, made by L1 with what a build leaves in each.
 * `root` and `topic` are the config's. Its events carry the host's own time, as the files L1 makes do,
 * since the look for closed cards' directories compares the two. Answers their paths, and `asked`,
 * what L1 was handed.
 */
export async function standing(consumer, { card = 12, root = join(dirname(consumer), 'widgets-worktrees'), topic = 'rigger-{number}', head, built = true } = {}) {
  const { host } = loopAgent(manualClock());
  Object.assign(host, { execFile: listingCommandLines([]).execFile, pid: () => process.pid, uid: () => process.getuid() });
  const state = join(consumer, '.rigger');
  const sink = openSink({ directory: state, run: 'r-earlier', now: Date.now });
  const record = () => (existsSync(streamPath(state)) ? readEvents(state) : []);
  const asked = { host, state, root, topic, card, repository: consumer, sink, record };
  const { path: workspace } = await makeWorkspace({ ...asked, head });
  const at = head ?? gitIn(workspace, 'rev-parse', 'HEAD').trim();
  const { path: judge } = await makeJudgeDirectory({ ...asked, role: 'reviewer', head: at });
  const { path: escalation } = await makeEscalationDirectory({ ...asked, role: 'pm', head: at });
  // `built` leaves an untracked file in the workspace too, which `.gitignore` covers in none of these.
  for (const path of [...(built ? [workspace] : []), join(judge, 'head'), join(escalation, 'main')]) put(path, { 'built.o': 'built\n' });
  return { asked, workspace, judge, escalation };
}

/** The maker's commit for card `card`, pushed to its branch from a checkout of `consumer`'s main line, as its SHA. */
export function pushed(consumer, card = 12) {
  const tree = gitIn(consumer, 'rev-parse', 'HEAD^{tree}').trim();
  const commit = gitIn(consumer, 'commit-tree', '-p', 'HEAD', '-m', 'the work', tree).trim();
  gitIn(consumer, 'push', '-q', 'origin', `${commit}:refs/heads/rigger-${card}`);
  return commit;
}

/** Pull request #1000 + `card` from card `card`'s branch at `head`, holding `comments` and `over`. */
export const pullAt = (consumer, head, { card = 12, comments = [], ...over } = {}) => ({ number: 1000 + card, head: `rigger-${card}`, sha: head, mergeBase: gitIn(consumer, 'rev-parse', 'HEAD').trim(), diff: '', comments, ...over });
