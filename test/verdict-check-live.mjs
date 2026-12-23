// ABOUTME: What the gated live runs of a dispatched judge checking its verdict share: a consumer
// `rigger init` made, a judge dispatched through L1 from `main` under the instruction L2 composes,
// and the fake forge its verdict is posted to.

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';

import { init } from '../src/cli/init.mjs';
import { roleDispatch } from '../src/execution/role.mjs';
import { dispatch } from '../src/execution/run.mjs';
import { openSink } from '../src/observation/sink.mjs';
import { judgeAnswer } from '../src/workflow/judges.mjs';
import { dispatched } from '../src/workflow/marker.mjs';
import { pastRefusing, put } from './claude-live.mjs';
import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { detachedWorktreeAt, gitIn, repositoryAt } from './git-repository.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';

/** The judge's agent file: rule everything met, write, check and post exactly as instructed. */
const AGENT = [
  '---',
  '# ABOUTME: A judge for one live run of the verdict check.',
  'name: judge-live',
  'description: Writes, checks and posts one verdict.',
  '---',
  '',
  'You judge a pull request in a live test of the verdict check. Rule every acceptance item met,',
  'the verdict sound and the coverage covered. Write the verdict to the file your instructions name,',
  'then run the check command exactly as your instructions give it, as a command of its own. Once it',
  'prints `readable`, post the file exactly as your instructions say, then end. Run no test or build,',
  'do not change configuration or request broader permissions, and never retry a refused command.',
  '',
].join('\n');

/**
 * A reviewer on `provider` dispatched through L1, in the `main` directory of a consumer `rigger init`
 * made, from the judge answer L2 composes for card 42's pull request 70, with `gh` the fake forge's.
 * `settings`, where given, rewrites `main`'s `.claude/settings.json` before the dispatch. `shell`,
 * where given, lays a provider's own shell world over what L1 hands. It answers the dispatch id,
 * the judge's answer, the command line L1 handed, the dispatch's result and the comments the fake
 * forge holds after it.
 */
export async function liveVerdictCheck(t, provider, { settings, shell = (handed) => handed } = {}) {
  const base = realpathSync.native(temporaryDirectory(`rigger-${provider}-verdict-live-`, { context: t }));
  const repository = repositoryAt(join(base, 'repository'), { 'README.md': 'Live verdict check fixture.\n' });
  gitIn(repository, 'remote', 'add', 'origin', 'https://github.com/acme/widgets.git');
  const initialized = await init({ target: repository });
  assert.equal(initialized.code, 0, initialized.text);
  put(repository, '.claude/agents/judge-live.md', AGENT);
  gitIn(repository, 'add', '-A');
  gitIn(repository, 'commit', '-qm', 'Consumer initialized for the verdict check');
  gitIn(repository, 'branch', '-M', 'main');
  const sha = gitIn(repository, 'rev-parse', 'HEAD').trim();
  const judge = join(base, 'judges', 'rigger-42', 'reviewer');
  mkdirSync(judge, { recursive: true });
  const main = detachedWorktreeAt(repository, join(judge, 'main'), 'main');
  if (settings !== undefined) {
    const path = join(main, '.claude', 'settings.json');
    writeFileSync(path, JSON.stringify(settings(JSON.parse(readFileSync(path, 'utf8'))), null, 2));
  }
  // The fake forge answers from a file in `main`, a directory the judge may write in.
  mkdirSync(join(main, '.c1800-forge'));
  const fake = installFakeGh(join(main, '.c1800-forge'), { repo: 'acme/widgets', project: 3 });
  seedRepository(fake, { pullRequests: [{ number: 70, head: 'rigger-42', sha, base: 'main', diff: '' }] });
  const card = {
    number: 42, title: 'Check a verdict', body: '## Acceptance\n\n- The widget turns blue when pressed.\n- The widget exits 0.\n', labels: ['type:change'], column: 'Review',
    forge: { pull: { status: 'fulfilled', value: { number: 70, base: sha, head: sha } }, diff: { status: 'fulfilled', value: '' }, comments: { status: 'fulfilled', value: [] } },
  };
  const state = join(base, 'state');
  const sink = openSink({ directory: state, run: 'r-verdict-live', now: Date.now });
  const kinds = { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] } };
  const roles = { reviewer: { agent: '.claude/agents/judge-live.md', provider, tier: 'standard', timeout: 600_000 } };
  const answered = judgeAnswer(card, kinds, undefined, { roles, sink });
  assert.equal(answered.action, 'judge', JSON.stringify(answered));
  const id = `d-${randomUUID()}`;
  const [answer] = answered.judges.map((judged) => dispatched(judged, id));
  const home = join(base, 'claude-home');
  const ghConfig = join(base, 'gh-config');
  mkdirSync(home);
  mkdirSync(ghConfig);
  const inherited = process.env.PATH;
  process.env.PATH = pastRefusing();
  t.after(() => { process.env.PATH = inherited; });
  const env = { ...process.env, PATH: `${dirname(fake.gh)}${delimiter}${pastRefusing()}`, CLAUDE_CONFIG_DIR: home, GH_CONFIG_DIR: ghConfig };
  const handed = shell(await roleDispatch({ answer, cwd: main, directory: judge, scratch: join(base, 'scratch', 'rigger-42'), repository, reach: [], env, sink, id, card: 42, judge: true }), ghConfig);
  const result = await dispatch({ id, card: 42, directory: state, sink, ...handed });
  t.diagnostic(`c1800-live ${provider} dispatch ${id} exit ${result.exit}; stdout:\n${result.stdout.toString('utf8')}\nstderr:\n${result.stderr.toString('utf8')}`);
  const held = JSON.parse(readFileSync(join(dirname(fake.gh), 'board.json'), 'utf8')).repository.pullRequests[0].comments ?? [];
  return { id, answer, handed, result, held };
}
