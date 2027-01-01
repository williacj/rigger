// ABOUTME: Proves escalation-role wiring through the once verb over a local origin and fake gh.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import template from '../templates/rigger.config.mjs';
import { ROUTING_LINE } from '../src/workflow/escalation.mjs';
import { readEvents } from '../src/observation/sink.mjs';
import { installFakeGh, seedRepository } from './fake-gh.mjs';
import { gitIn, repositoryAt, withOrigin } from './git-repository.mjs';
import { standInAgent } from './stub-claude.mjs';
import { warmed } from './process-fixtures.mjs';
import { temporaryDirectory } from './temporary-directory.mjs';
import { BODY, REASON } from './escalation-world.mjs';
import { agentFiles } from './verb-consumer.mjs';
import { serviceTemporalNow } from './service-consumer.mjs';

/** Existing stand-in acts make/push the PR; the wrapper only posts the new escalation note. */
function world({ pull = false, pushed = false, refuseRoute = false, left = false } = {}) {
  const root = temporaryDirectory('rigger-escalation-once-');
  const settings = { ...template, repo: 'acme/widgets', board: { ...template.board, project: 3 }, temporal: serviceTemporalNow(import.meta.url),
    kinds: { change: { select: { labels: ['type:change'] }, maker: 'engineer', judges: ['reviewer'] } },
    provisioning: {}, escalate: { ambiguous: 'pm' } };
  const consumer = repositoryAt(join(root, 'consumer'), { 'rigger.config.mjs': `export default ${JSON.stringify(settings)};\n`, ...agentFiles(settings) });
  gitIn(consumer, 'branch', '-M', 'main');
  const origin = join(root, 'origin.git');
  withOrigin(consumer, origin);
  const fakeDir = temporaryDirectory('rigger-escalation-gh-');
  const fake = installFakeGh(fakeDir, { repo: settings.repo, project: 3, origin, board: {
    columns: Object.values(settings.board.columns), fields: [{ name: 'Priority', options: ['Low', 'High', 'Normal'] }],
    items: [{ type: 'issue', repository: settings.repo, number: 12, title: 'Choose a widget colour', body: BODY, labels: ['type:change'], column: 'Coding' }],
  } });
  seedRepository(fake, { origin, issues: [{ number: 12, body: BODY, comments: [] }] });
  const refusing = refuseRoute ? temporaryDirectory('rigger-route-refusal-') : undefined;
  if (refusing !== undefined) {
    const script = [
      `#!${process.execPath}`,
      "import { execFileSync } from 'node:child_process';",
      'if (!process.env.RIGGER_FIXTURE_WARMING) {',
      `if (process.argv.some((arg) => arg.startsWith(${JSON.stringify('body=' + ROUTING_LINE)}))) { console.error('forge denied routing'); process.exit(1); }`,
      `try { execFileSync(${JSON.stringify(fake.gh)}, process.argv.slice(2), { stdio: 'inherit', env: process.env }); } catch (failure) { process.exit(failure.status ?? 1); }`,
      '}',
    ].join('\n');
    writeFileSync(join(refusing, 'gh'), script);
    chmodSync(join(refusing, 'gh'), 0o755);
    warmed(join(refusing, 'gh'));
  }
  const agent = standInAgent({ 12: { engineer: { pr: pull, push: pushed, exit: left ? 0 : 7 } } });
  // What the role found in the maker's workspace while its dispatch ran, and the instruction it was given.
  const report = join(temporaryDirectory('rigger-escalation-report-'), 'role.json');
  renameSync(join(agent.dir, 'claude'), join(agent.dir, 'stand-in'));
  const wrapper = [
    `#!${process.execPath}`,
    "import { existsSync, readFileSync, writeFileSync } from 'node:fs';",
    "import { execFileSync } from 'node:child_process';",
    'if (!process.env.RIGGER_FIXTURE_WARMING) {',
    "const input = readFileSync(0, 'utf8');",
    "const args = process.argv.slice(2);",
    `try { execFileSync(${JSON.stringify(join(agent.dir, 'stand-in'))}, args, { input, env: process.env }); } catch (failure) { if (failure.status !== 7) throw failure; }`,
    // A maker that delivers nothing, leaving one file uncommitted and one commit unpushed.
    `if (${left} && args.some((word) => word.endsWith('/engineer.md'))) {`,
    "writeFileSync('uncommitted.txt', 'kept'); writeFileSync('committed.txt', 'kept');",
    "execFileSync('git', ['add', 'committed.txt']);",
    "execFileSync('git', ['-c', 'user.name=maker', '-c', 'user.email=maker@example.invalid', 'commit', '-q', '-m', 'unpushed']);",
    '}',
    `if (${left} && args.some((word) => word.endsWith('/pm.md'))) {`,
    'const [, path, tip] = /^Workspace: (.*), its line of work at ([0-9a-f]{40})$/m.exec(input);',
    `writeFileSync(${JSON.stringify(report)}, JSON.stringify({ input, path, tip, uncommitted: existsSync(path + '/uncommitted.txt'), head: execFileSync('git', ['-C', path, 'rev-parse', 'HEAD']).toString().trim() }));`,
    '}',
    `if (!${left} && args.some((word) => word.endsWith('/engineer.md'))) {`,
    "const dispatch =/^dispatch: (d-[^\\n]+)/m.exec(input)[1];",
    `const body = ['\u0060\u0060\u0060rigger-escalation', 'category: ambiguous', 'item: 2', ${JSON.stringify(`reason: ${REASON}`)}, 'dispatch: ' + dispatch, '\u0060\u0060\u0060'].join('\\n');`,
    "execFileSync('gh', ['api', 'repos/acme/widgets/issues/12/comments', '-X', 'POST', '-f', 'body=' + body], { env: process.env });",
    '}', '}',
  ].join('\n');
  writeFileSync(join(agent.dir, 'claude'), wrapper);
  chmodSync(join(agent.dir, 'claude'), 0o755);
  warmed(join(agent.dir, 'claude'));
  const bin = fileURLToPath(new URL('../src/cli/rigger.mjs', import.meta.url));
  const invoke = () => spawnSync(process.execPath, [bin, 'once'], { cwd: consumer, encoding: 'utf8', timeout: 60000,
    env: { ...process.env, PATH: agent.first(`${refusing === undefined ? '' : `${refusing}:`}${fakeDir}:${process.env.PATH}`) } });
  return { consumer, origin, fake, agent, invoke, report: () => JSON.parse(readFileSync(report, 'utf8')), events: () => readEvents(join(consumer, '.rigger')) };
}

// The counterexample is forgetting the CLI-to-L3 directory handle, despite a passing loop double.
// proves R-ESCALATE-23
test('once posts the route and dispatches the destination with real escalation and scratch directories', { timeout: 60000 }, async () => {
  const here = world();
  const ran = here.invoke();
  assert.equal(ran.error, undefined);
  assert.deepEqual(here.agent.runs().map((run) => run.role), ['engineer', 'pm'], ran.stdout + ran.stderr);
  const role = here.agent.runs()[1];
  assert.match(role.cwd, /\/escalations\/rigger-12\/pm\/main$/);
  const root = dirname(dirname(dirname(dirname(role.cwd))));
  const routed = here.events().find(({ layer, event, role: named }) => layer === 'L3' && event === 'dispatch' && named === 'pm');
  const scratch = join(root, 'scratch', 'rigger-12', routed.dispatch.slice(2, 10));
  assert.deepEqual(here.events().filter(({ event, dispatch, role: named }) => ['workspace.made', 'workspace.removed'].includes(event) && dispatch === routed.dispatch && named === 'pm').map(({ event, path }) => [event, path]), [['workspace.made', scratch], ['workspace.removed', scratch]]);
  assert.equal(existsSync(scratch), false);
  const card = (await (await here.fake.model()).operations.readItems())[0];
  assert.equal(card.column, 'Coding');
  assert.deepEqual(card.labels, ['type:change']);
});

// The counterexample is a workspace remade or emptied under the role, or an instruction naming it by a path it cannot use.
// Host reason: OS behaviour; the maker's uncommitted file and unpushed commit are in its real workspace, read by a real process that runs as the role.
// Ordinary decision counterpart: test/escalation-role.test.mjs :: for each cause the routing comment and the role instruction give the loop's reason and the work, name no item as their subject and call it no maker's note
// proves R-ESCALATE-38
test('once dispatches the role for a maker that delivered nothing with that maker\'s workspace as it left it, and names its usable path and what else the cause lists', { timeout: 60000 }, async () => {
  const here = world({ left: true });
  const ran = here.invoke();
  assert.equal(ran.error, undefined);
  assert.deepEqual(here.agent.runs().map((run) => run.role), ['engineer', 'pm'], ran.stdout + ran.stderr);
  const { input, path, tip, uncommitted, head } = here.report();
  assert.equal(uncommitted, true, 'the uncommitted file is in the workspace while the role runs');
  assert.equal(tip, head, 'the instruction names the tip of the line of work there');
  assert.equal(gitIn(path, 'log', '-1', '--format=%s', head).trim(), 'unpushed', 'the unpushed commit is in the workspace');
  assert.equal(gitIn(here.origin, 'branch', '--list', 'rigger-12').trim(), '', 'the premise: nothing was pushed');
  const { reason } = here.events().find(({ layer, event }) => layer === 'L2' && event === 'review.escalate');
  for (const text of ['card #12', 'Choose a widget colour', 'The widget prints "ready".', 'A second press stops it.', reason, 'Line of work: rigger-12', `Workspace: ${path}`]) {
    assert.ok(input.includes(text), `the instruction holds ${text}: ${input}`);
  }
});

// An open PR must enter Review after the role settles, and the verb must report that outcome.
test('once moves an open pull to Review after the escalation role exits zero and reports the role', { timeout: 60000 }, async () => {
  const here = world({ pull: true });
  const ran = here.invoke();
  assert.equal(ran.error, undefined);
  const card = (await (await here.fake.model()).operations.readItems())[0];
  assert.equal(card.column, 'Review', ran.stdout + ran.stderr);
  assert.deepEqual(here.agent.runs().map((run) => run.role), ['engineer', 'pm']);
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  assert.match(ran.stdout, /role `pm`.*handled.*Review/);
  assert.doesNotMatch(ran.stdout, /undefined/);
});

// The counterexample is starting over and discarding pushed work after the role exits zero.
// proves R-ESCALATE-12
test('a handled role with a pushed line and no pull leaves Coding then the next once escalates R-WORK-19 to the owner', { timeout: 60000 }, async () => {
  const here = world({ pushed: true });
  const first = here.invoke();
  assert.equal(first.error, undefined);
  assert.equal((await (await here.fake.model()).operations.readItems())[0].column, 'Coding');
  assert.deepEqual(here.agent.runs().map((run) => run.role), ['engineer', 'pm']);
  const second = here.invoke();
  assert.equal(second.error, undefined);
  assert.equal((await (await here.fake.model()).operations.readItems())[0].column, 'Owner');
  assert.deepEqual(here.agent.runs().map((run) => run.role), ['engineer', 'pm'], 'pushed work must refuse a fresh maker');
  const escalation = here.events().filter((event) => event.event === 'review.escalate').at(-1);
  assert.equal(escalation.raiser, 'loop');
  assert.equal(escalation.destination, 'owner');
  assert.match(escalation.reason, /forge holds its line of work/);
});

// The verb and event must expose the refused write, with no role or escalation directory created.
test('once reports a refused routing post and records that write without dispatching its role', { timeout: 60000 }, async () => {
  const here = world({ refuseRoute: true });
  const ran = here.invoke();
  assert.equal(ran.error, undefined);
  assert.equal(ran.status, 1);
  assert.match(ran.stdout + ran.stderr, /routing comment was refused.*forge denied routing/s);
  assert.deepEqual(here.agent.runs().map((run) => run.role), ['engineer']);
  assert.equal(here.events().filter((event) => event.event === 'escalation.route-refused').length, 1);
  assert.equal((await (await here.fake.model()).operations.readItems())[0].column, 'Coding');
  assert.equal(existsSync(join(dirname(here.consumer), 'widgets-worktrees', 'escalations')), false);
});
