// ABOUTME: The world L3's merge activity is proven in: card 12 in Review on the shared fake forge, its
// one judge's sound marker on pull request 21 at `HEAD`, and the forge calls a test times or holds.

import { activitiesWorld, CARD } from './activities-world.mjs';
import { markerComment } from './fake-repository.mjs';
import { PASSING } from './loop-world.mjs';

/** The head the card's merge claim pulled, and the repository it is in. */
export const HEAD = 'a'.repeat(40);
const REPO = 'williacj/rigger';

/** The merge activity's input: the target the claim pulled. */
export const TARGET = Object.freeze({ card: CARD, pull: 21, head: HEAD });

/** The read of the board that begins each fresh read of the card. */
export const boardRead = ({ args }) => args[3]?.startsWith('query=query { repositoryOwner(');

/** A read of a commenter's permission on the repository. */
export const permissionRead = ({ args }) => /^repos\/[^/]+\/[^/]+\/collaborators\/[^/]+\/permission$/.test(args[1]);

/** The merge call's read of the pull request's head and state, which the repository-write side makes before its write. */
export const headCheck = ({ args }) => args.length === 4 && args[1] === `repos/${REPO}/pulls/21` && args[3] === 'GET';

/** The merge call's write. */
export const mergeCall = ({ args }) => args[1] === `repos/${REPO}/pulls/21/merge`;

/**
 * The activities over the card, as `activitiesWorld` gives them, its pull request read as
 * `mergeable`, with `commenters` people beside the judge commenting on it, each read for their
 * permission. The rest go to `activitiesWorld` as they are.
 */
export function mergeWorld({ mergeable = 'MERGEABLE', commenters = 0, ...given } = {}) {
  const comments = [
    markerComment({ card: CARD, pull: 21, head: HEAD, body: PASSING }),
    ...Array.from({ length: commenters }, (_, n) => ({ body: 'Looks fine to me.', createdAt: '2026-10-01T12:00:00Z', author: { login: `commenter-${n}` } })),
  ];
  return activitiesWorld({
    stage: 'review', kinds: { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] } },
    repository: { branches: ['rigger-12'], rules: { main: [] }, mergeable: { 21: mergeable }, pullRequests: [{ number: 21, head: 'rigger-12', sha: HEAD, mergeBase: 'd'.repeat(40), comments }] },
    ...given,
  });
}
