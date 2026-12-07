// ABOUTME: Card #1501 step: finds which recorded decisions and requirements name L0's tracker, the double fork or
// R-STATE-29, so the report's proposal names each one its recommendation would change.
// SOURCES: src/lib.mjs
import { run } from '../src/lib.mjs';

const W = '/Users/cjwilliams/GitHub/rigger-worktrees/1501-spike-engineer';
await run('/usr/bin/grep', ['-n', '-i', '-E', 'tracker|double fork|R-STATE-29|M8-U98', `${W}/docs/spec/decisions.md`], { okCodes: [0, 1] });
await run('/usr/bin/grep', ['-n', '-E', 'R-STATE-29', `${W}/docs/spec/requirements.md`], { okCodes: [0, 1] });
await run('/usr/bin/grep', ['-n', '-i', '-E', 'double fork', `${W}/docs/spec/requirements.md`, `${W}/ARCHITECTURE.md`], { okCodes: [0, 1] });
