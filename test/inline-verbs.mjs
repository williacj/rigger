// ABOUTME: `rigger once` and `rigger run` bound to v0's inline per-card path, for deterministic tests
// that reach no Temporal Service, until #2054 and #2055 move each such test off it (#2043's grant).

import { once as onceVerb } from '../src/cli/once.mjs';
import { run as runVerb } from '../src/cli/run.mjs';

/**
 * `rigger once` as `src/cli/once.mjs` gives it, its claims taking v0's inline path. Neither this nor
 * `run` reads the live settings again, unless a test hands it `reread`: the read runs in a thread of
 * its own, so a poll is set in real time, which a test advancing its clock at once cannot wait for.
 */
export const once = (options = {}) => onceVerb({ reread: null, ...options, inline: true });

/** `rigger run` as `src/cli/run.mjs` gives it, its claims taking v0's inline path. */
export const run = (options = {}) => runVerb({ reread: null, ...options, inline: true });
