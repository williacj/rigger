// ABOUTME: Controlled diagnostics for the forge tests' registered callbacks and their fixture premises.

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parse } from 'acorn';

const refusalTitle = 'the read runner refuses a GraphQL request carrying more than one operation, naming them, and sends nothing';

function registeredCallback(file, title, declarations, context) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  const { body } = parse(source, { ecmaVersion: 'latest', sourceType: 'module' });
  const matches = body.filter(({ type, expression }) => type === 'ExpressionStatement'
    && expression.type === 'CallExpression' && expression.callee.name === 'test'
    && expression.arguments[0]?.type === 'Literal' && expression.arguments[0].value === title);
  assert.equal(matches.length, 1, `exactly one registration of ${title}`);
  const callback = matches[0].expression.arguments[1];
  assert.equal(callback.type, 'ArrowFunctionExpression', `registered callback of ${title}`);

  const setup = declarations.map((name) => {
    const matches = body.filter((node) => node.type === 'VariableDeclaration'
      && node.declarations.length === 1 && node.declarations[0].id.name === name);
    assert.equal(matches.length, 1, `exactly one declaration of ${name}`);
    return source.slice(matches[0].start, matches[0].end);
  });
  return runInNewContext(`${setup.join('\n')}\n(${source.slice(callback.start, callback.end)})`, context);
}

function heldRefusal() {
  // The original async refuses helper awaits assert.rejects and returns its recording send
  // function only after the assertions finish. Hold that completion without running the runner.
  const helper = Promise.withResolvers();
  helper.promise.catch(() => {});
  let calls = 0;
  const callback = registeredCallback('./forge-runners.test.mjs', refusalTitle, ['graphql'], {
    readRunner: () => assert.fail('the controlled assertion owns the runner'),
    refuses: () => {
      calls += 1;
      return helper.promise;
    },
  });
  const returned = callback();
  assert.equal(calls, 1, 'the callback reached its held refusal assertion');
  return { helper, returned };
}

test('the registered multi-operation refusal propagates its deferred assertion failure', async () => {
  const failure = new assert.AssertionError({ message: 'controlled refusal assertion failed' });
  const { helper, returned } = heldRefusal();

  helper.reject(failure);
  await assert.rejects(returned, (error) => error === failure,
    'the registered callback must reject with the held refusal assertion failure');
});

test('the registered multi-operation refusal fulfills after its held assertion succeeds', async () => {
  const { helper, returned } = heldRefusal();
  helper.resolve(Object.assign(() => assert.fail('no command should be sent'), { sent: [] }));
  await returned;
});

test('the registered repository-read fixture seeds issue 215 closed before reading', async () => {
  const title = 'the repository read answers each issue the fake gh holds: every label past one page in order, a closed one as an open one, an empty body, and null for an issue in another repository, a pull request and nothing';
  const fake = Symbol('installed fake');
  const seedReached = new Error('stop at the seed boundary');
  let seed;
  const callback = registeredCallback('./fake-gh.test.mjs', title, ['sha', 'CARDS'], {
    // installed returns the handle that seedRepository consumes; no fake program runs here.
    installed: () => fake,
    seedRepository: (handle, supplied) => {
      assert.equal(handle, fake, 'the callback seeds the fake it installed');
      seed = supplied;
      throw seedReached;
    },
  });

  await assert.rejects(callback(), (error) => error === seedReached);
  assert.ok(seed.issues.some(({ number }) => number === 215), 'the fixture includes issue 215');
  assert.equal(seed.issueStates?.[215], 'closed', 'the fixture seeds issue 215 closed');
});
