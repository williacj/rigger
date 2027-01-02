// ABOUTME: What stands in for Rigger while a provisioning step runs: a worker running L3's dispatch
// activity over a consumer's board through the `gh` on PATH, dispatching one required step, `hold`,
// which runs a command the dispatch activity hands L1.

import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { nextAction } from '../src/workflow/next-action.mjs';
import { runEngine } from './engine-worker.mjs';
import { shellQuote } from './process-fixtures.mjs';

/**
 * Runs the engine over the board the config in `repository` names, as `runEngine` says. Every kind
 * of that config lists one step, `hold`, which runs `command`. The dispatch activity dispatches it
 * through L1 under an id it allocates, in the workspace the stand-in answers, `directory`, and no
 * maker is reached: the engine is killed mid-step.
 */
export async function engine({ directory, repository, command }) {
  const { default: config } = await import(pathToFileURL(join(repository, 'rigger.config.mjs')).href);
  const kinds = Object.fromEntries(Object.entries(config.kinds).map(([name, kind]) => [name, { ...kind, provisioning: ['hold'] }]));
  const provisioning = { hold: { run: `exec ${shellQuote(command)}`, required: true } };
  const decide = (card, outcomes, options) => nextAction(card, kinds, config.epicLabel, { provisioning, outcomes, ...options });
  await runEngine({
    config: { ...config, kinds }, repository, decide, provisioning,
    workspace: async () => ({ path: directory }), environment: process.env,
  });
}
