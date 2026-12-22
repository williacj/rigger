// ABOUTME: L0's receiver of the browser's confirmation: serves the page that asks GitHub for the gate
// App, and checks what the browser brings back.

import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { URLSearchParams } from 'node:url';

import { TIMER_MAX } from './process.mjs';

/** The text an HTML attribute value holds, with every character that could end or open markup escaped. */
const attribute = (text) => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The page holding `manifest` in a form with one button, posting it with `state` to `address`. */
const formPage = ({ manifest, address }, state) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Create the gate App</title></head>
<body><form method="post" action="${attribute(`${address}?state=${state}`)}">
<input type="hidden" name="manifest" value="${attribute(JSON.stringify(manifest))}">
<button type="submit">Create the gate App on GitHub</button>
</form></body></html>
`;

/** A code GitHub's confirmation may carry: one or more ASCII letters, digits, `-` and `_`. */
const CODE = /^[A-Za-z0-9_-]+$/;

/** Why a request to the confirmation path is no confirmation of this run, holding none of its values. */
function refusal(method, states, codes, state) {
  if (method !== 'GET') return 'the confirmation came by a method other than GET';
  if (states.length !== 1) return states.length === 0 ? 'the confirmation carried no state' : 'the confirmation carried more than one state';
  if (states[0] !== state) return 'the confirmation carried a state that is not this run\'s';
  if (codes.length !== 1) return codes.length === 0 ? 'the confirmation carried no code' : 'the confirmation carried more than one code';
  if (!CODE.test(codes[0])) return 'the confirmation carried a code holding a character other than an ASCII letter, a digit, - or _';
  return undefined;
}

/**
 * Starts the receiver on `127.0.0.1`, at a port the operating system picks (`ARCHITECTURE.md`,
 * "Creating the gate App", "The receiver"). It is the entry point for each request a browser sends
 * (boundary rule 4).
 *
 * `form` is handed the confirmation address once the port is known, and answers the manifest and the
 * GitHub address the page's form posts to. `refused` is handed the reason for each confirmation the
 * receiver refuses before it takes one, and never the code or the `state` it carried. `draw` is
 * `node:crypto`'s `randomBytes`, and `serve` is `node:http`'s `createServer`; a test may replace
 * either.
 *
 * It answers the page's address, the confirmation address, `confirmed`, which settles on the code of
 * the run's own confirmation, and `stop`, which closes every connection the receiver holds. It stops
 * itself once it has answered the request it took. Where it cannot listen, it answers `why` alone.
 *
 * node:http arms a repeating connection check on every listen, at `connectionsCheckingInterval`,
 * and offers no way to arm none; 0 repeats it every millisecond. The receiver asks for the longest
 * delay Node's timers take, which never fires within the verb's hour: every connection it holds
 * ends when it stops, at the confirmation or where the verb stops it.
 */
export async function receiveConfirmation({ form, refused, draw = randomBytes, serve = createServer }) {
  const state = draw(32).toString('hex');
  let page, port, take;
  const confirmed = new Promise((resolve) => { take = resolve; });
  let taken = false;
  let stopping;
  const answer = (response, status, text) => {
    response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
    response.end(`${text}\n`);
  };
  const server = serve({ connectionsCheckingInterval: TIMER_MAX }, (request, response) => {
    // An absolute-form target, or any target not opening with `/`, names no path of this receiver.
    const target = request.url;
    const at = target.indexOf('?');
    const path = at === -1 ? target : target.slice(0, at);
    if (request.headers.host !== `127.0.0.1:${port}` || !target.startsWith('/')) return answer(response, 400, 'Rigger answers only requests to 127.0.0.1 at its own port.');
    if (path === '/') {
      if (request.method !== 'GET') return answer(response, 405, 'Rigger serves this page to GET alone.');
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return response.end(page);
    }
    if (path !== '/confirmed') return answer(response, 404, 'Rigger serves no such page.');
    if (taken) return answer(response, 409, 'Rigger has already taken this run\'s confirmation.');
    if (stopping) return answer(response, 503, 'Rigger has stopped waiting for this run\'s confirmation.');
    // A string handed to URLSearchParams loses one leading `?`, so a doubled `?` would turn `?state`
    // into `state`. The `&` before the query keeps every key as the request spelled it.
    const values = new URLSearchParams(`&${at === -1 ? '' : target.slice(at + 1)}`);
    const codes = values.getAll('code');
    const why = refusal(request.method, values.getAll('state'), codes, state);
    if (why !== undefined) {
      refused(why);
      return answer(response, 400, 'Rigger refused this confirmation. Its run names why.');
    }
    // The receiver takes the confirmation in the step that finds it matching, before it answers.
    taken = true;
    take(codes[0]);
    response.once('close', stop);
    answer(response, 200, 'Rigger has the confirmation. You can close this page.');
  });
  const stop = () => {
    stopping ??= new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
    return stopping;
  };
  const why = await new Promise((resolve) => {
    server.once('error', (error) => resolve(`Rigger could not listen on 127.0.0.1: ${error.message}`));
    server.listen(0, '127.0.0.1', () => resolve(undefined));
  });
  if (why !== undefined) return { why };
  ({ port } = server.address());
  const confirmation = `http://127.0.0.1:${port}/confirmed`;
  page = formPage(form(confirmation), state);
  return { page: `http://127.0.0.1:${port}/`, confirmation, confirmed, stop };
}
