#!/usr/bin/env node
// ABOUTME: The `rigger` command as `src/cli/rigger.mjs` gives it, with `rigger once` and `rigger run`
// bound to v0's inline per-card path, for deterministic tests that spawn the command and reach no
// Temporal Service, until #2054 and #2055 move each such test off it (#2043's grant).

import { LANDED, run } from '../src/cli/verbs.mjs';
import { once, run as runVerb } from './inline-verbs.mjs';

// Only this process's table changes: the surface dispatches through it, so every other step it
// takes, from reading the words to the exit status, is the command's own.
Object.assign(LANDED, { once, run: runVerb });

const { text, code } = await run(process.argv.slice(2));
(code === 0 ? process.stdout : process.stderr).write(`${text}\n`, () => process.exit(code));
