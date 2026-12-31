// ABOUTME: A test-only workflow that throws, through the card workflow's catch-all, a value that is
// no `ApplicationFailure`: an `Error`, a `TypeError`, a string or `undefined`, as its argument names.

import { typed } from '../src/scheduling/workflows.mjs';

/** Each value the workflow throws, by name. */
const THROWN = {
  error: () => new Error('an error the workflow code threw'),
  type: () => new TypeError('a type error the workflow code threw'),
  string: () => 'a string the workflow code threw',
  undefined: () => undefined,
};

/** Throws the value `kind` names through the card workflow's catch-all. */
export async function throwing(kind) {
  return typed(() => { throw THROWN[kind](); });
}
