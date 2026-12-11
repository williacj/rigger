// ABOUTME: The stand-in `curl` the release workflow's tests put on PATH: it answers the forge REST
// requests that workflow makes from a state file, records each, and refuses any other request once
// it has recorded it, as far as it read it.
//
// `installCurl` writes the executable, which hands its arguments to `main`. Each answer follows GitHub's
// REST documentation (API version 2022-11-28), cited at its route. Curl's own contract is its man
// page: `-o` writes the body to a file, `-w '%{http_code}'` prints the status after the transfer,
// `-f` makes a status of 400 or above exit 22 with nothing on stdout, and `-d` makes the request a
// POST where no `-X` names a method. `-X` sends the method as written. `-d` and `--data-binary` read
// a file named after `@`, `-d` stripping its carriage returns and newlines; `--data-raw` sends `@` as
// written; repeated data joins with `&`. An option missing its value sends no request.

import { createVerify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { gitEnvironment } from '../src/substrate/git-environment.mjs';
import { join } from 'node:path';

/** The creation time the forge gives its `number`th issue or pull request: one second apart, in order. */
export const createdAt = (number) => new Date(Date.UTC(2026, 10, 1) + number * 1000).toISOString().replace('.000', '');

/** Answers one run of the stand-in `curl` with `args`, from and into the state at `statePath`. */
export function main(statePath, args) {
  const state = JSON.parse(readFileSync(statePath, 'utf8'));
  // Each run is recorded before its arguments are read, with no method, so a request this stand-in
  // refuses or fails on before it records it in full is still seen, and is no GET.
  const at = state.calls.push({ route: null, method: null, path: null, authorization: null, body: null }) - 1;
  writeFileSync(statePath, JSON.stringify(state));
  const record = (call) => {
    state.calls[at] = call;
    writeFileSync(statePath, JSON.stringify(state));
  };

  let method = null;
  let out = null;
  let format = null;
  let fail = false;
  let data = null;
  let url = null;
  const headers = {};
  // Each option in its short, long, attached and `=` spellings; a cluster of short flags; and the
  // flags that change nothing here (`-L`, `--retry`). Any other argument is refused.
  const LONG = {
    '--request': '-X', '--header': '-H', '--output': '-o', '--write-out': '-w', '--data': '-d', '--data-raw': 'raw', '--data-binary': 'binary',
    '--url': 'url', '--user-agent': 'retry', '-A': 'retry', '--retry': 'retry', '--max-time': 'retry', '--connect-timeout': 'retry',
  };
  const FLAGS = { '--silent': 's', '--show-error': 'S', '--fail': 'f', '--fail-with-body': 'f', '--location': 'L', '--no-progress-meter': 's' };
  for (let at = 0; at < args.length; at += 1) {
    let word = args[at];
    let value = null;
    const equals = /^(--[\w-]+)=(.*)$/s.exec(word);
    if (equals) [, word, value] = equals;
    if (FLAGS[word]) word = `-${FLAGS[word]}`;
    if (LONG[word]) word = LONG[word];
    // A cluster of flags may end in one option that takes a value: `-sSo FILE`.
    const cluster = /^-([sSfL]+)([XHowdA])$/.exec(word);
    if (cluster) {
      fail ||= cluster[1].includes('f');
      word = cluster[2] === 'A' ? 'retry' : `-${cluster[2]}`;
    }
    const attached = /^-([XHowd])(.+)$/s.exec(word);
    if (attached) [, word, value] = [null, `-${attached[1]}`, attached[2]];
    const take = () => {
      const taken = value ?? args[(at += 1)];
      if (taken === undefined) throw new Error(`the option ${word} has no value`);
      return taken;
    };
    if (/^-[sSfL]+$/.test(word)) fail ||= word.includes('f');
    else if (word === '-o') out = take();
    else if (word === '-w') format = take();
    else if (word === '-X') method = take();
    else if (word === 'retry') take();
    else if (word === 'url') url = take();
    else if (word === '-H') {
      const header = take();
      headers[header.slice(0, header.indexOf(':')).toLowerCase()] = header.slice(header.indexOf(':') + 1).trim();
    } else if (word === '-d' || word === 'binary' || word === 'raw') {
      const given = take();
      let part = given;
      if (word !== 'raw' && given.startsWith('@')) part = readFileSync(given.slice(1), 'utf8');
      if (word === '-d' && given.startsWith('@')) part = part.replace(/[\r\n]/g, '');
      data = data === null ? part : `${data}&${part}`;
    } else if (/^https?:\/\//.test(word)) url = word;
    else {
      // The arguments after this one are not read, so the request's method is not known.
      record({ route: null, method: null, path: url, authorization: headers.authorization ?? null, body: data });
      process.stderr.write(`the stand-in curl does not model the argument ${word}\n`);
      process.exit(2);
    }
  }
  method ??= data === null ? 'GET' : 'POST';
  /** Records a request this stand-in refuses to answer, so a test sees every request a step made. */
  const unanswered = (why) => {
    record({ route: null, method, path: url, authorization: headers.authorization ?? null, body: data });
    process.stderr.write(`the stand-in curl does not model ${why}\n`);
    process.exit(2);
  };
  if (!url?.startsWith(`${state.api}/`)) unanswered(`the URL ${url}`);
  const address = new URL(url);
  const path = address.pathname;
  const query = Object.fromEntries(address.searchParams);
  const body = data === null ? null : JSON.parse(data);
  const repo = `/repos/${state.repository}`;

  /** The App's JWT, verified as GitHub does: RS256 over its first two parts, under the App's key. */
  function appToken() {
    const jwt = /^Bearer (.+)$/.exec(headers.authorization ?? '')?.[1] ?? '';
    const [header, claims, signature] = jwt.split('.');
    if (!signature) return false;
    const verify = createVerify('RSA-SHA256');
    verify.update(`${header}.${claims}`);
    if (!verify.verify(state.publicKey, Buffer.from(signature, 'base64url'))) return false;
    return JSON.parse(Buffer.from(claims, 'base64url').toString()).iss === state.appId;
  }

  const notFound = { status: 404, json: { message: 'Not Found' } };

  /** The route a request takes: its name, and the answer it gives. */
  function route() {
    // "Get a release": 404 where the forge holds no release of that id.
    const release = new RegExp(`^${repo}/releases/(\\d+)$`).exec(path);
    if (method === 'GET' && release) return ['release', state.releases[release[1]] ? { status: 200, json: state.releases[release[1]] } : notFound];
    // "Get a repository installation for the authenticated app", under the App's JWT.
    if (method === 'GET' && path === `${repo}/installation`) return ['installation', appToken() ? { status: 200, json: { id: state.installation } } : { status: 401, json: { message: 'A JSON web token could not be decoded' } }];
    // "Create an installation access token for an app": 201 with the token.
    if (method === 'POST' && path === `/app/installations/${state.installation}/access_tokens`) {
      return ['mint', appToken() ? { status: 201, json: { token: state.token, expires_at: '2026-12-01T00:00:00Z', permissions: body?.permissions ?? {} } } : { status: 401, json: { message: 'A JSON web token could not be decoded' } }];
    }
    // "List repository issues": pull requests are issues too, and carry a `pull_request` key.
    if (method === 'GET' && path === `${repo}/issues`) {
      const per = Number(query.per_page ?? 30);
      const page = Number(query.page ?? 1);
      const labelled = state.issues.filter((issue) => (query.labels ?? '').split(',').every((name) => name === '' || issue.labels.some((label) => label.name === name)));
      const listed = labelled.filter((issue) => (query.state ?? 'open') === 'all' || issue.state === (query.state ?? 'open')).sort((a, b) => b.number - a.number)
        .map((issue) => ({ created_at: createdAt(issue.number), ...issue }));
      return ['cards', { status: 200, json: listed.slice((page - 1) * per, page * per) }];
    }
    // "Create an issue": 201 with the issue.
    if (method === 'POST' && path === `${repo}/issues`) {
      const issue = { number: state.next, title: body.title, body: body.body, state: 'open', labels: (body.labels ?? []).map((name) => ({ name })), created_at: createdAt(state.next) };
      // Labels a test has the forge add to every issue it opens, beside those the request names.
      issue.labels.push(...(state.addLabels ?? []).map((name) => ({ name })));
      return ['card', { status: 201, json: issue }, () => { state.next += 1; state.issues.push(issue); }];
    }
    // "List pull requests": `head` filters by `user:ref-name`; `sort=created`, the default, orders by
    // creation, and `direction` defaults to `desc` for it; `per_page` and `page` page the result.
    if (method === 'GET' && path === `${repo}/pulls`) {
      const [, ref] = (query.head ?? '').split(':');
      const per = Number(query.per_page ?? 30);
      const page = Number(query.page ?? 1);
      const listed = state.pulls.filter((pull) => (query.state ?? 'open') === 'all' || pull.state === (query.state ?? 'open')).filter((pull) => !query.head || pull.head.ref === ref);
      const ordered = [...listed].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.number - b.number));
      if (query.sort && query.sort !== 'created') throw new Error(`the stand-in curl does not model sort=${query.sort}`);
      if ((query.direction ?? 'desc') === 'desc') ordered.reverse();
      return ['pulls', { status: 200, json: ordered.slice((page - 1) * per, page * per) }];
    }
    // "Create a pull request": 422 where the head branch does not exist, or an open pull request
    // already has that head and base.
    if (method === 'POST' && path === `${repo}/pulls`) {
      const held = spawnSync('git', ['-C', state.bare, 'rev-parse', '--verify', '--quiet', `refs/heads/${body.head}`], { encoding: 'utf8', env: gitEnvironment() });
      if (held.status !== 0) return ['pull', { status: 422, json: { message: 'Validation Failed', errors: [{ field: 'head', code: 'invalid' }] } }];
      if (state.pulls.some((pull) => pull.state === 'open' && pull.head.ref === body.head && pull.base.ref === body.base)) return ['pull', { status: 422, json: { message: 'Validation Failed', errors: [{ message: `A pull request already exists for ${body.head}.` }] } }];
      const pull = { number: state.next, title: body.title, body: body.body, state: 'open', merged_at: null, auto_merge: null, head: { ref: body.head, sha: held.stdout.trim() }, base: { ref: body.base }, created_at: createdAt(state.next) };
      return ['pull', { status: 201, json: pull }, () => { state.next += 1; state.pulls.push(pull); }];
    }
    return [null, null];
  }

  const [name, answer, apply] = route();
  if (name === null) unanswered(`${method} ${path}`);
  const refused = state.refuse[name];
  const given = refused ? { status: refused, json: { message: 'refused by the test' } } : answer;
  if (!refused) apply?.();
  record({ route: name, method, path, authorization: headers.authorization ?? null, body });

  const text = JSON.stringify(given.json);
  if (fail && given.status >= 400) {
    process.stderr.write(`curl: (22) The requested URL returned error: ${given.status}\n`);
    process.exit(22);
  }
  if (out) writeFileSync(out, text);
  else process.stdout.write(text);
  if (format !== null) {
    // Only `%{http_code}` among curl's variables, with `\n` and `\t` as curl writes them.
    if (/%\{(?!http_code\})/.test(format)) {
      process.stderr.write(`the stand-in curl does not model the format ${format}\n`);
      process.exit(2);
    }
    process.stdout.write(format.replaceAll('%{http_code}', String(given.status)).replaceAll('\\n', '\n').replaceAll('\\t', '\t'));
  }
}

/** Writes the stand-in `curl` into the directory `bin`, answering from the state at `statePath`. */
export function installCurl(bin, statePath) {
  const curl = join(bin, 'curl');
  writeFileSync(curl, `#!${process.execPath}\nimport(${JSON.stringify(import.meta.url)}).then(({ main }) => main(${JSON.stringify(statePath)}, process.argv.slice(2)));\n`);
  chmodSync(curl, 0o755);
  return curl;
}
