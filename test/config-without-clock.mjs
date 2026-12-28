// ABOUTME: This repository's live config with no clock, for a test whose loop is to poll nothing, or
// that declares a clock of its own.

import live from '../rigger.config.mjs';

const { clock: liveClock, ...config } = live;

export default config;
