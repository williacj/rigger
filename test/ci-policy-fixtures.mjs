// ABOUTME: Shared literal CI source fixtures and in-process evaluation of the workflow's actual policy.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Literal Git/API contract fixture: a synthetic merge of known B and H, with a fresh PR read. */
export function ciFacts() {
  return {
    event: 'pull_request', action: 'synchronize', ref: 'refs/pull/7/merge', owner: 'williacj', sender: 'contributor',
    eventSha: 'a'.repeat(40), complete: true,
    main: { head: 'c'.repeat(40), defaultBranch: 'main' },
    checkout: { sha: 'a'.repeat(40), tree: 'b'.repeat(40), parents: ['c'.repeat(40), 'd'.repeat(40)] },
    pr: { number: 7, head: 'd'.repeat(40), base: 'c'.repeat(40), testedBase: 'c'.repeat(40), baseRef: 'main', state: 'open', draft: false },
    live: { head: 'd'.repeat(40), base: 'c'.repeat(40), baseRef: 'main', state: 'open', draft: false, labels: [] },
    changes: [{ status: 'A', oldMode: '000000', newMode: '100644', path: 'docs/journal/a.md' }],
  };
}

export function ciProof(mode = 'FAST_ELIGIBLE') {
  return {
    mode, demoNeeded: false, sourceValid: true,
    source: { event: 'pull_request', ref: 'refs/pull/7/merge', sha: 'a'.repeat(40), tree: 'b'.repeat(40), parents: ['c'.repeat(40), 'd'.repeat(40)], head: 'd'.repeat(40), base: 'c'.repeat(40), baseRef: 'main', eventBase: 'c'.repeat(40) },
    results: { plan: 'success', fast: 'success', full_ordinary: 'skipped', full_host: 'skipped', demo: 'skipped', cancel_superseded: 'success' },
  };
}

/** Owner full request and complete results, independent literal source identities from ciProof. */
export function ciFullFixture() {
  const facts = ciFacts();
  Object.assign(facts, { action: 'labeled', sender: 'williacj', label: 'ci:full' });
  facts.live.labels = ['ci:full']; facts.changes[0].path = 'test/package-budget.test.mjs';
  const proof = ciProof('BROAD_EXECUTED'); proof.results.full_ordinary = proof.results.full_host = 'success';
  return { facts, proof };
}

export function ciCollectorFixture() {
  const a = 'a'.repeat(40), b = 'b'.repeat(40), c = 'c'.repeat(40), d = 'd'.repeat(40);
  const git = {};
  for (const [args, output] of [
    [['rev-parse', 'HEAD'], a + '\n'],
    [['rev-parse', 'HEAD^{tree}'], b + '\n'],
    [['show', '-s', '--format=%P', 'HEAD'], c + ' ' + d + '\n'],
    [['diff', '--raw', '-z', '--no-renames', c, a], ':000000 100644 0000000 1234567 A\0docs/journal/a.md\0'],
  ]) git[JSON.stringify(args)] = Buffer.from(output).toString('base64');
  return {
    context: { eventName: 'pull_request', ref: 'refs/pull/7/merge', sha: a, repository: 'williacj/rigger', owner: 'williacj' },
    event: {
      action: 'synchronize', number: 7, sender: { login: 'contributor' },
      repository: { full_name: 'williacj/rigger' },
      pull_request: { head: { sha: d }, base: { sha: c, ref: 'main' }, state: 'open', draft: false },
    },
    git,
    api: {
      '/repos/williacj/rigger': { full_name: 'williacj/rigger', default_branch: 'main', owner: { login: 'williacj' } },
      '/repos/williacj/rigger/pulls/7': { number: 7, head: { sha: d }, base: { sha: c, ref: 'main' }, state: 'open', draft: false, labels: [] },
      '/repos/williacj/rigger/git/ref/heads/main': { object: { sha: c } },
      '/repos/williacj/rigger/issues/7/labels?per_page=100': [],
    },
  };
}

/**
 * The YAML a workflow file in this repository is written in, parsed: block mappings and block
 * sequences by indentation, plain, single- and double-quoted scalars, flow sequences of scalars,
 * literal block scalars (`|`), and comments on lines of their own. Anything else is refused, naming
 * the line, so a file this reads wrongly fails rather than passes. Every scalar is a string.
 */
export function parseWorkflow(text) {
  const lines = text.split('\n').map((line, at) => ({ at: at + 1, text: line, indent: line.length - line.trimStart().length }));
  let next = 0;
  // A sequence item anchored as `- &name`, and each later item `- *name` that reuses it.
  const anchors = new Map();
  const content = () => {
    while (next < lines.length && (lines[next].text.trim() === '' || lines[next].text.trim().startsWith('#'))) next += 1;
    return lines[next];
  };
  const refuse = (line, why) => {
    throw new Error(`line ${line.at}, ${JSON.stringify(line.text)}: ${why}`);
  };
  const scalar = (raw, line) => {
    const value = raw.trim();
    if (value.startsWith("'")) {
      if (!/^'(?:[^']|'')*'$/.test(value)) refuse(line, 'an unclosed single-quoted scalar');
      return value.slice(1, -1).replaceAll("''", "'");
    }
    if (value.startsWith('"')) {
      if (!/^"(?:[^"\\]|\\.)*"$/.test(value)) refuse(line, 'an unclosed double-quoted scalar');
      return JSON.parse(value);
    }
    if (value.startsWith('[')) {
      if (!value.endsWith(']')) refuse(line, 'a flow sequence on more than one line');
      const inner = value.slice(1, -1).trim();
      return inner === '' ? [] : inner.split(',').map((item) => scalar(item, line));
    }
    if (/^[{&*!%@`]/.test(value)) refuse(line, 'a form this reader does not read');
    return value;
  };
  const literal = (indent) => {
    const held = [];
    let block = null;
    while (next < lines.length && (lines[next].text.trim() === '' || lines[next].indent > indent)) {
      const line = lines[next];
      if (line.text.trim() !== '') block ??= line.indent;
      held.push(line);
      next += 1;
    }
    while (held.length > 0 && held.at(-1).text.trim() === '') held.pop();
    return `${held.map((line) => line.text.slice(block ?? 0)).join('\n')}\n`;
  };
  const entry = (rest, line, indent, into) => {
    const pair = /^([A-Za-z0-9_-]+):(?: (.*))?$/.exec(rest);
    if (!pair) refuse(line, 'not `key: value`');
    const [, key, value] = pair;
    if (Object.hasOwn(into, key)) refuse(line, `the key ${key} is given twice`);
    if (value === undefined || value.trim() === '') into[key] = block(indent);
    else if (value.trim() === '|') into[key] = literal(indent);
    else into[key] = scalar(value, line);
  };
  const block = (parent) => {
    const first = content();
    if (first === undefined || first.indent <= parent) return null;
    const indent = first.indent;
    if (first.text.trimStart().startsWith('- ')) {
      const items = [];
      for (let line = content(); line !== undefined && line.indent === indent && line.text.trimStart().startsWith('- '); line = content()) {
        next += 1;
        const rest = line.text.trimStart().slice(2);
        const anchor = /^&([A-Za-z0-9_-]+)$/.exec(rest);
        if (anchor) {
          const item = block(indent);
          if (item === null || Array.isArray(item) || typeof item !== 'object') refuse(line, 'an anchor on no mapping');
          anchors.set(anchor[1], item);
          items.push(item);
          continue;
        }
        const alias = /^\*([A-Za-z0-9_-]+)$/.exec(rest);
        if (alias) {
          if (!anchors.has(alias[1])) refuse(line, `an alias of ${alias[1]}, which no item above anchors`);
          items.push(anchors.get(alias[1]));
          continue;
        }
        if (/^[A-Za-z0-9_-]+:(?: |$)/.test(rest)) {
          const item = {};
          entry(rest, line, indent + 2, item);
          for (let more = content(); more !== undefined && more.indent === indent + 2; more = content()) {
            next += 1;
            entry(more.text.trimStart(), more, indent + 2, item);
          }
          items.push(item);
        } else items.push(scalar(rest, line));
      }
      const stray = content();
      if (stray !== undefined && stray.indent > parent && stray.indent !== indent) refuse(stray, 'indented as no sibling of the sequence above');
      return items;
    }
    const map = {};
    for (let line = content(); line !== undefined && line.indent === indent; line = content()) {
      next += 1;
      entry(line.text.trimStart(), line, indent, map);
    }
    const stray = content();
    if (stray !== undefined && stray.indent > parent && stray.indent !== indent) refuse(stray, 'indented as no sibling of the mapping above');
    return map;
  };
  const parsed = block(-1);
  if (content() !== undefined) refuse(content(), 'left unread');
  return parsed;
}

const ci = parseWorkflow(readFileSync(join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8'));
export const ciNodeMajor = ci.jobs.plan.steps.find((step) => step.uses === 'actions/setup-node@v5').with['node-version'];

/** States CI's installed Node major before a child's unaltered inline policy text. */
export function ciNodeVersionPrefix(major = ciNodeMajor) {
  return `Object.defineProperty(process.versions, 'node', { value: ${JSON.stringify(`${major}.0.0`)} });\n`;
}

const source = ci.env.CI_POLICY;
assert.equal(typeof source, 'string', 'the protected workflow has no inline CI_POLICY');
const hadAction = Object.hasOwn(process.env, 'CI_POLICY_ACTION');
const savedAction = process.env.CI_POLICY_ACTION;
let policy;
try {
  delete process.env.CI_POLICY_ACTION;
  policy = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
} finally {
  if (hadAction) process.env.CI_POLICY_ACTION = savedAction;
  else delete process.env.CI_POLICY_ACTION;
}

/** Calls actual inline exports; collector collaborators accept only literal recorded answers. */
export async function evaluateCiPolicy(operation, facts, extra = {}, major = ciNodeMajor) {
  const original = Object.getOwnPropertyDescriptor(process.versions, 'node');
  try {
    Object.defineProperty(process.versions, 'node', { value: `${major}.0.0` });
    if (operation === 'collect') {
      const calls = [];
      const answer = await policy.collect({
        event: facts.event, context: facts.context,
        run: (args) => { const key = JSON.stringify(args); calls.push(args); if (!Object.hasOwn(facts.git, key)) throw new Error('unexpected Git command ' + key); return Buffer.from(facts.git[key], 'base64'); },
        request: async (path) => { if (!Object.hasOwn(facts.api, path)) throw new Error('unavailable API page'); return facts.api[path]; },
      });
      return { answer, calls };
    }
    if (operation === 'localChanges') {
      const calls = [];
      const answer = policy.localChanges((args) => { const key = JSON.stringify(args); calls.push(args); if (!Object.hasOwn(facts.git, key)) throw new Error('unexpected Git command ' + key); return Buffer.from(facts.git[key], 'base64'); });
      return { answer, calls };
    }
    if (['policy', 'guard', 'runPolicy', 'policyStep'].includes(operation)) return await policy[operation](facts, extra);
    throw new Error('unsupported in-process CI operation ' + operation);
  } finally {
    Object.defineProperty(process.versions, 'node', original);
  }
}

/**
 * A workflow `${{ }}` expression evaluated by GitHub's documented rules
 * (https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#operators):
 * strings compare ignoring case, operands of different types compare as numbers, `&&` and `||` hand
 * back an operand, and a missing property is an empty string
 * (https://docs.github.com/en/actions/reference/workflows-and-actions/contexts). Context and property
 * names match ignoring case, as the runner's dictionary lookup does
 * (https://github.com/actions/runner/blob/main/src/Sdk/DTPipelines/Pipelines/ContextData/DictionaryContextData.cs). It reads literals,
 * property paths, `!`, `==`, `!=`, `&&`, `||`, grouping and the functions below, and refuses anything else by name.
 */
const arity = (name, count, call) => (args, contexts) => {
  if (args.length !== count) throw new Error(`expression function ${name} takes ${count} argument${count === 1 ? '' : 's'}`);
  return call(args, contexts);
};
/** Where a caller hands the status-check functions the state they answer from: `{ success, failure }`. */
export const STATUS = Symbol('status-check state');

/**
 * The functions this evaluator reads, by GitHub's documentation
 * (https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#functions):
 * `toJSON` pretty-prints its argument and `fromJSON` parses it. The status checks answer from
 * `contexts[STATUS]`: `success()` "when all previous steps have succeeded", `failure()` "when any
 * previous step of a job fails" or "if any ancestor job fails", `always()` true, and `cancelled()`
 * "if the workflow was canceled", which only a caller that states `cancelled` models.
 */
const FUNCTIONS = {
  tojson: arity('toJSON', 1, ([value]) => JSON.stringify(value, null, 2)),
  fromjson: arity('fromJSON', 1, ([value]) => JSON.parse(value)),
  always: arity('always', 0, () => true),
  success: arity('success', 0, (args, contexts) => contexts[STATUS]?.success ?? true),
  failure: arity('failure', 0, (args, contexts) => contexts[STATUS]?.failure ?? false),
  cancelled: arity('cancelled', 0, (args, contexts) => contexts[STATUS]?.cancelled ?? false),
};

/**
 * Whether GitHub runs a job or a step under its `if:`, as
 * https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#status-check-functions
 * gives it: "A default status check of `success()` is applied unless you include one of these
 * functions", and an absent `if:` is that check alone. `status` is `{ success, failure }` for the
 * job's dependencies or the step's earlier steps. The `${{ }}` around a condition is optional.
 */
export function githubAdmits(condition, contexts, status) {
  const body = condition === undefined ? '' : String(condition).trim().replace(/^\$\{\{([\s\S]*)\}\}$/, '$1').trim();
  // A status function counts where it is called, never where its name sits inside a string literal.
  const calls = body.replace(/'(?:[^']|'')*'/g, "''");
  const checked = /\b(?:always|success|failure|cancelled)\s*\(/i.test(calls) ? body : body === '' ? 'success()' : 'success() && (' + body + ')';
  return githubTruthy(githubExpression('${{ ' + checked + ' }}', { ...contexts, [STATUS]: status }));
}

/**
 * A job's status-check state from the results of the jobs it needs, as
 * https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds
 * gives it ("If a job fails or is skipped, all jobs that need it are skipped unless the jobs use a
 * conditional expression"): `success` where every needed job succeeded, `failure` where one failed
 * or carries a failed ancestor (`ancestorFailed`).
 */
export function needsStatus(needs) {
  const held = Object.values(needs ?? {});
  return { success: held.every(({ result }) => result === 'success'), failure: held.some(({ result, ancestorFailed }) => result === 'failure' || ancestorFailed === true) };
}

export function githubExpression(text, contexts) {
  const body = /^\$\{\{([\s\S]*)\}\}$/.exec(text.trim());
  if (!body) throw new Error(`not a \${{ }} expression: ${text}`);
  const tokens = [];
  const lexer = /\s*(?:('(?:[^']|'')*')|(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z0-9_-]*)|(==|!=|&&|\|\||[!().,]))/y;
  let at = 0;
  const source = body[1];
  while (at < source.length) {
    if (/^\s*$/.test(source.slice(at))) break;
    lexer.lastIndex = at;
    const match = lexer.exec(source);
    if (!match) throw new Error(`expression form this evaluator does not read, at ${JSON.stringify(source.slice(at))}`);
    at = lexer.lastIndex;
    if (match[1] !== undefined) tokens.push({ kind: 'value', value: match[1].slice(1, -1).replaceAll("''", "'") });
    else if (match[2] !== undefined) tokens.push({ kind: 'value', value: Number(match[2]) });
    else if (match[3] !== undefined) tokens.push(['true', 'false', 'null'].includes(match[3])
      ? { kind: 'value', value: JSON.parse(match[3]) } : { kind: 'name', name: match[3] });
    else tokens.push({ kind: 'op', op: match[4] });
  }
  let next = 0;
  const peek = (op) => tokens[next]?.kind === 'op' && tokens[next].op === op;
  const take = (op) => {
    if (!peek(op)) throw new Error(`expression expected ${op} at token ${next}`);
    next += 1;
  };
  const number = (value) => value === null ? 0 : typeof value === 'boolean' ? Number(value)
    : typeof value === 'number' ? value
    : typeof value === 'string' ? (value === '' ? 0 : /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value.trim()) ? Number(value) : NaN)
    : NaN;
  const equal = (left, right) => {
    if (typeof left === 'string' && typeof right === 'string') return left.toUpperCase() === right.toUpperCase();
    if (left === null || typeof left !== 'object' || right === null || typeof right !== 'object') {
      if (typeof left === typeof right && left !== null && right !== null) return left === right;
      if (left === null && right === null) return true;
      return number(left) === number(right);
    }
    return left === right;
  };
  const member = (object, name) => {
    if (object === null || typeof object !== 'object') return '';
    const key = Object.keys(object).find((held) => held.toUpperCase() === name.toUpperCase());
    return key === undefined ? '' : object[key];
  };
  const primary = () => {
    const token = tokens[next];
    if (token?.kind === 'value') { next += 1; return token.value; }
    if (token?.kind === 'op' && token.op === '(') { next += 1; const value = or(); take(')'); return value; }
    if (token?.kind === 'name') {
      next += 1;
      if (peek('(')) {
        const name = token.name.toLowerCase();
        if (!Object.hasOwn(FUNCTIONS, name)) throw new Error(`expression function this evaluator does not read: ${token.name}`);
        take('(');
        const args = [];
        if (!peek(')')) {
          args.push(or());
          while (peek(',')) { next += 1; args.push(or()); }
        }
        take(')');
        return FUNCTIONS[name](args, contexts);
      }
      let value = member(contexts, token.name);
      while (peek('.')) {
        next += 1;
        const property = tokens[next];
        if (property?.kind !== 'name') throw new Error('expression property name expected');
        next += 1;
        value = member(value, property.name);
      }
      return value;
    }
    throw new Error(`expression operand expected at token ${next}`);
  };
  const unary = () => {
    if (peek('!')) { next += 1; return !githubTruthy(unary()); }
    return primary();
  };
  const equality = () => {
    let value = unary();
    while (peek('==') || peek('!=')) {
      const op = tokens[next].op; next += 1;
      const same = equal(value, unary());
      value = op === '==' ? same : !same;
    }
    return value;
  };
  const and = () => {
    let value = equality();
    while (peek('&&')) { next += 1; const right = equality(); value = githubTruthy(value) ? right : value; }
    return value;
  };
  const or = () => {
    let value = and();
    while (peek('||')) { next += 1; const right = and(); value = githubTruthy(value) ? value : right; }
    return value;
  };
  const value = or();
  if (next !== tokens.length) throw new Error(`expression left unread from token ${next}`);
  return value;
}

/** GitHub's documented falsy values: false, 0, -0, '' and null. Everything else is truthy. */
export function githubTruthy(value) {
  return !(value === false || value === null || value === '' || value === 0);
}

/**
 * A workflow value as GitHub hands it on: each `${{ }}` in it replaced by its value as text, and
 * every other character kept as written, so whitespace or a block scalar's newline around an
 * expression survives (https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#about-expressions).
 */
export function githubInterpolate(value, contexts) {
  if (typeof value !== 'string') return value;
  return value.replace(/\$\{\{([\s\S]*?)\}\}/g, (whole, inner) => {
    const evaluated = githubExpression('${{' + inner + '}}', contexts);
    return typeof evaluated === 'string' ? evaluated : evaluated === null ? '' : typeof evaluated === 'object' ? JSON.stringify(evaluated) : String(evaluated);
  });
}

/**
 * The UTC minutes of one day a five-field cron entry fires in, for the forms GitHub documents for
 * `on.schedule` (https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule):
 * a number, `*`, a list and a step. Any day-of-month, month or weekday other than `*` is refused,
 * since an entry restricted by day does not fire every day.
 */
export function cronMinutesOfDay(cron) {
  const fields = cron.trim().split(/\s+/);
  assert.equal(fields.length, 5, 'a five-field cron: ' + cron);
  assert.deepEqual(fields.slice(2), ['*', '*', '*'], 'an entry restricted by day: ' + cron);
  const values = (field, size) => new Set(field.split(',').flatMap((part) => {
    const [range, step = '1'] = part.split('/');
    const [low, high] = range === '*' ? [0, size - 1] : range.includes('-') ? range.split('-').map(Number) : [Number(range), step === '1' ? Number(range) : size - 1];
    assert.ok(Number.isInteger(low) && Number.isInteger(high) && Number.isInteger(Number(step)), 'a field this reader does not read: ' + cron);
    const held = [];
    for (let value = low; value <= high; value += Number(step)) held.push(value);
    return held;
  }));
  const minutes = values(fields[0], 60), hours = values(fields[1], 24);
  return [...hours].flatMap((hour) => [...minutes].map((minute) => hour * 60 + minute));
}

/**
 * The schedule entries a workflow's text declares, split by how they fire: `daily` those that
 * fire in one hour of the day, `hourly` the rest.
 */
export function declaredSchedules(text) {
  const entries = parseWorkflow(text).on.schedule.map((entry) => entry.cron);
  const daily = entries.filter((cron) => new Set(cronMinutesOfDay(cron).map((minute) => Math.floor(minute / 60))).size === 1);
  return { daily, hourly: entries.filter((cron) => !daily.includes(cron)) };
}
