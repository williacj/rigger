// ABOUTME: What stands in for Rigger mid-dispatch: a worker running L3's dispatch activity over a
// consumer's board through the `gh` on PATH, whose maker L1 dispatches to a stand-in `claude` that
// runs the test's command.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { judgeDirectoryHandle } from '../src/execution/workspace.mjs';
import { realHost } from '../src/substrate/host.mjs';
import { nextAction } from '../src/workflow/next-action.mjs';
import { runEngine } from './engine-worker.mjs';
import { holdAgentFiles, oneOpenFromEveryLine, readsWith } from './loop-world.mjs';
import { installStandInAgent } from './stub-claude.mjs';

/**
 * Runs the engine over the board the config in `repository` names, as `runEngine` says, claiming
 * each ready or coding card for its maker. L3's `decide` allocates each maker dispatch its id, and
 * L1 dispatches the maker the config's roles name, under the role's own timeout, to a stand-in
 * `claude` first on the `PATH` of the engine's
 * `environment`. The stand-in replaces itself with `/bin/sh` on `command`, so the shell keeps its
 * pid and leads the dispatch's process group. The workspace handle answers `workspace` where it is
 * given, and otherwise makes and answers `workspaces/rigger-<card>` under `directory`. That keeps
 * each dispatch's directory, whose processes L0's census kills, apart from the consumer's
 * repository and the fake `gh`, where the engine's own reads run. `ps` is handed to the dispatch
 * activity, which hands it to L1 for the process table's reads where it is given.
 */
export async function engine({ directory, repository, command, ps, workspace }) {
  const { default: config } = await import(pathToFileURL(join(repository, 'rigger.config.mjs')).href);
  const kinds = Object.fromEntries(Object.entries(config.kinds).map(([name, kind]) => [name, { ...kind, provisioning: [] }]));
  const decide = (card, outcomes, options) => nextAction(card, kinds, config.epicLabel, { roles: config.roles, provisioning: config.provisioning ?? {}, outcomes, ...options });
  const stand = join(directory, 'stand-in');
  mkdirSync(stand, { recursive: true });
  const agent = installStandInAgent(stand, { '*': { engineer: { exec: ['/bin/sh', command] } } });
  const handle = async (number) => {
    const path = workspace ?? join(directory, 'workspaces', `rigger-${number}`);
    mkdirSync(path, { recursive: true });
    holdAgentFiles(path);
    return { path, scratch: join(directory, 'workspaces', 'scratch', `rigger-${number}`), repository };
  };
  await runEngine({
    config, repository, decide, reads: readsWith(oneOpenFromEveryLine), workspace: handle,
    environment: { ...process.env, PATH: agent.first() }, host: { ...realHost, ...(ps === undefined ? {} : { ps }) },
  });
}
