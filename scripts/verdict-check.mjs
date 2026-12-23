// ABOUTME: The check a judge Rigger dispatched runs on the verdict it has written, before posting it:
// the gate's own read of that file, at the round its instruction names, reading no forge.

// Run as `node verdict-check.mjs <file> --card <n> --pull <n> --head <sha> --digest <digest> --items <n>
// --role <role> --provider <provider> --dispatch <id> --evidence <digest>`, each value as the judge's
// instruction gives it. It prints `readable` and exits 0, or prints `refused` and each fault on a line
// of its own and exits 1. A file it cannot read, or an argument missing, exits 2 naming it.

import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { checkVerdict } from '../src/workflow/verdict-check.mjs';

const NAMES = ['card', 'pull', 'head', 'digest', 'items', 'role', 'provider', 'dispatch', 'evidence'];

/** The check's answer for `argv`, as the exit status and the lines it prints. */
export function verdictCheck(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, options: Object.fromEntries(NAMES.map((name) => [name, { type: 'string' }])) });
  } catch (refusal) {
    return { status: 2, lines: [refusal.message] };
  }
  const { positionals: [file, ...extra], values } = parsed;
  const missing = NAMES.filter((name) => values[name] === undefined);
  if (file === undefined || extra.length > 0 || missing.length > 0) {
    return { status: 2, lines: [`give one verdict file and every one of --${NAMES.join(', --')}${missing.length > 0 ? `; missing: --${missing.join(', --')}` : ''}`] };
  }
  let body;
  try {
    body = readFileSync(file, 'utf8');
  } catch (failure) {
    return { status: 2, lines: [`the verdict file ${file} could not be read: ${failure.message}`] };
  }
  const { items, ...given } = values;
  const checked = checkVerdict(body, { ...given, count: Number(items) });
  return checked.readable ? { status: 0, lines: ['readable'] } : { status: 1, lines: ['refused', ...checked.faults.map((fault) => `- ${fault}`)] };
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { status, lines } = verdictCheck(process.argv.slice(2));
  (status === 2 ? process.stderr : process.stdout).write(`${lines.join('\n')}\n`);
  process.exitCode = status;
}
