// ABOUTME: Loaded by the release workflow tests' stand-in `node` before a step's program, it records
// each module the program loads from a file, each network request, process and evaluation of text it
// makes, and refuses the last three, so a test reads what an inline program did. With no record path it does nothing.

import { appendFileSync } from 'node:fs';
import Module, { register, syncBuiltinESMExports } from 'node:module';

const log = process.env.RELEASE_NODE_RECORD;

if (log) {
  // Reached through the process, so this file starts no process and names no spawner itself.
  const [childProcess, http, https, net, tls] = ['child_process', 'http', 'https', 'net', 'tls'].map((name) => process.getBuiltinModule(`node:${name}`));
  const record = (entry) => appendFileSync(log, `${JSON.stringify(entry)}\n`);
  const refuse = (kind, detail) => {
    record({ kind, detail });
    throw new Error(`the release workflow's tests refuse ${kind} from node: ${detail}`);
  };

  // Modules from files: CommonJS through its loader, and ES modules through a load hook.
  const load = Module._load;
  Module._load = function recordedLoad(request, ...rest) {
    if (!Module.isBuiltin(request)) record({ kind: 'module', detail: String(request) });
    return load.call(this, request, ...rest);
  };
  const hooks = [
    "import { appendFileSync } from 'node:fs';",
    'let log;',
    'export function initialize(data) { log = data.log; }',
    "export async function load(url, context, next) { if (url.startsWith('file:')) appendFileSync(log, JSON.stringify({ kind: 'module', detail: url }) + '\\n'); return next(url, context); }",
  ].join('\n');
  register(`data:text/javascript,${encodeURIComponent(hooks)}`, { data: { log } });

  // The network, by every route a program reaches it.
  globalThis.fetch = (input, init) => refuse('a request', `${init?.method ?? 'GET'} ${String(input?.url ?? input)}`);
  for (const module of [http, https]) {
    for (const name of ['request', 'get']) module[name] = (...args) => refuse('a request', String(args[0]?.href ?? args[0]?.host ?? args[0]));
  }
  for (const [module, names] of [[net, ['connect', 'createConnection']], [tls, ['connect']]]) {
    for (const name of names) module[name] = (...args) => refuse('a connection', JSON.stringify(args[0]));
  }
  // Text evaluated as code, by the routes a program reaches it: `eval`, and the `vm` module.
  const vm = process.getBuiltinModule('node:vm');
  globalThis.eval = (text) => refuse('evaluated text', String(text).slice(0, 120));
  for (const name of ['runInThisContext', 'runInNewContext', 'runInContext', 'compileFunction']) vm[name] = () => refuse('evaluated text', `vm.${name}`);
  vm.Script = function refusedScript() { refuse('evaluated text', 'vm.Script'); };
  // Processes.
  for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
    childProcess[name] = (...args) => refuse('a process', String(args[0]));
  }
  syncBuiltinESMExports();
}
