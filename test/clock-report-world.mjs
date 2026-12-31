// ABOUTME: Gives clock-trigger tests a controllable clock and a loop world with a report job.

import config from '../rigger.config.mjs';
import { controlledWorld, world } from './loop-world.mjs';

import { START } from './loop-clock.mjs';
export { START, manualClock } from './loop-clock.mjs';

export function reportWorld(clock, { triggers = { hourly: {
  interval: 1000, anchor: new Date(START).toISOString(), catchUp: 'skip', job: 'report',
} }, ...options } = {}) {
  const hadClock = Object.hasOwn(config, 'clock');
  const former = config.clock;
  config.clock = { poll: 1000, triggers };
  const build = clock === undefined ? world : controlledWorld;
  try { return build({ cards: [1], concurrency: 1, clock, ...options }); }
  finally {
    if (hadClock) config.clock = former;
    else delete config.clock;
  }
}
