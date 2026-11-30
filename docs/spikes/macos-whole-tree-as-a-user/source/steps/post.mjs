// ABOUTME: Card #1501 step: posts one comment on card #1501, from a file of the spike's own, and prints the
// comment's URL. Used only for the stated intent the card requires before a host change.
// Usage (as step arguments): <file holding the comment body>
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { log, run } from '../src/lib.mjs';

const [file] = process.argv.slice(2);
log('the comment, as posted:');
console.log(readFileSync(file, 'utf8'));
await run('/opt/homebrew/bin/gh', ['issue', 'comment', '1501', '-R', 'williacj/rigger', '--body-file', file], { cwd: homedir() });
