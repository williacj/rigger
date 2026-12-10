// ABOUTME: Loaded by the release workflow tests' stand-in `node` before a step's program, it records
// each module the program loads from a file, each network request, process and evaluation of text it
// makes, and refuses the last three, so a test reads what an inline program did. With no record path it does nothing.

import { appendFileSync, readFileSync } from 'node:fs';
import Module, { registerHooks, syncBuiltinESMExports } from 'node:module';

const log = process.env.RELEASE_NODE_RECORD;

if (log) {
  // Reached through the process, so this file starts no process and names no spawner itself.
  const [childProcess, http, https, net, tls, dgram, dns, vm, workers, inspector] = ['child_process', 'http', 'https', 'net', 'tls', 'dgram', 'dns', 'vm', 'worker_threads', 'inspector']
    .map((name) => process.getBuiltinModule(`node:${name}`));
  const record = (entry) => appendFileSync(log, `${JSON.stringify(entry)}\n`);
  const refuse = (kind, detail, method) => {
    record(method === undefined ? { kind, detail } : { kind, detail, method });
    throw new Error(`the release workflow's tests refuse ${kind} from node: ${detail}`);
  };

  // Code loaded before this file, through the environment, which nothing here can refuse.
  if (process.env.NODE_OPTIONS) record({ kind: 'preloaded code', detail: process.env.NODE_OPTIONS });

  // Modules from files: CommonJS through its loader, and ES modules through a load hook. A module
  // compiled from text no file holds is evaluated text.
  const load = Module._load;
  Module._load = function recordedLoad(request, ...rest) {
    if (!Module.isBuiltin(request)) record({ kind: 'module', detail: String(request) });
    return load.call(this, request, ...rest);
  };
  // node compiles the wrapper that runs the command line's own program, or the program it read
  // from its input, once, as `[eval]-wrapper` or `[stdin]-wrapper`, before that program runs.
  const compile = Module.prototype._compile;
  let entry = true;
  Module.prototype._compile = function checkedCompile(content, filename, ...rest) {
    let held;
    if ((filename === '[eval]-wrapper' || filename === '[stdin]-wrapper') && entry && process._eval !== undefined) {
      held = content;
      entry = false;
    } else {
      try { held = readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''); } catch { held = undefined; }
    }
    if (held !== content) refuse('evaluated text', `a module compiled as ${filename}`);
    return compile.call(this, content, filename, ...rest);
  };
  registerHooks({
    load(url, context, next) {
      if (url.startsWith('file:')) record({ kind: 'module', detail: url });
      else if (!url.startsWith('node:')) refuse('evaluated text', `a module from ${url}`);
      return next(url, context);
    },
  });

  // The network, by every route a program reaches it: requests, sockets, datagrams and names.
  // Each request with the method it would use. `fetch` makes its request as `new Request(input,
  // init)` makes it (Fetch Standard, "fetch(input, init)"), so the recorder builds that request
  // and records its method. For `http` and `https` `get` and `request`, Node builds the request
  // from the call and hands it to its agent. Here `http.Agent.prototype.addRequest` is replaced for
  // that one call, so an agent that uses the prototype's, Node's default agent among them, opens no
  // socket, and the request is recorded with the method it then carries. An agent with an
  // `addRequest` of its own is called as Node calls it. A call Node itself rejects makes no
  // request, and its error is thrown as Node throws it.
  globalThis.fetch = (input, init) => {
    const request = new Request(input, init);
    refuse('a request', request.url, request.method);
  };
  globalThis.WebSocket = function refusedWebSocket(url) { refuse('a connection', String(url)); };
  const { Agent } = http;
  for (const module of [http, https]) {
    for (const name of ['get', 'request']) {
      const native = module[name];
      module[name] = (...args) => {
        const addRequest = Agent.prototype.addRequest;
        Agent.prototype.addRequest = function heldRequest() {};
        let request;
        try { request = native(...args); } finally { Agent.prototype.addRequest = addRequest; }
        refuse('a request', `${request.protocol}//${request.host}${request.path}`, request.method);
      };
    }
  }
  for (const [module, names] of [[net, ['connect', 'createConnection']], [tls, ['connect']], [dgram, ['createSocket']]]) {
    for (const name of names) module[name] = (...args) => refuse('a connection', JSON.stringify(args[0]));
  }
  net.Socket.prototype.connect = function refusedConnect(...args) { refuse('a connection', JSON.stringify(args[0])); };
  tls.TLSSocket = function refusedTLSSocket() { refuse('a connection', 'tls.TLSSocket'); };
  for (const module of [dns, dns.promises]) {
    for (const name of Object.keys(module).filter((key) => /^(?:lookup|resolve)/.test(key) && typeof module[key] === 'function')) {
      module[name] = (host) => refuse('a name lookup', String(host));
    }
  }
  dns.Resolver = function refusedResolver() { refuse('a name lookup', 'dns.Resolver'); };

  // Text evaluated as code: `eval`, the `vm` module, every function constructor by its global name
  // and as a function's `constructor`, a worker, the inspector, and compiled WebAssembly.
  globalThis.eval = (text) => refuse('evaluated text', String(text));
  for (const name of ['runInThisContext', 'runInNewContext', 'runInContext', 'compileFunction']) vm[name] = () => refuse('evaluated text', `vm.${name}`);
  vm.Script = function refusedScript() { refuse('evaluated text', 'vm.Script'); };
  const constructors = [Function, (async () => {}).constructor, function* generator() {}.constructor, async function* generator() {}.constructor];
  for (const original of constructors) {
    const refusing = new Proxy(original, {
      apply: (_, __, args) => refuse('evaluated text', `${original.name} ${String(args.at(-1))}`),
      construct: (_, args) => refuse('evaluated text', `new ${original.name} ${String(args.at(-1))}`),
    });
    Object.defineProperty(original.prototype, 'constructor', { value: refusing, writable: true, configurable: true });
    if (original === Function) globalThis.Function = refusing;
  }
  workers.Worker = function refusedWorker(code) { refuse('a worker', String(code)); };
  inspector.Session = function refusedSession() { refuse('evaluated text', 'inspector.Session'); };
  inspector.open = () => refuse('evaluated text', 'inspector.open');
  for (const name of ['compile', 'compileStreaming', 'instantiate', 'instantiateStreaming']) WebAssembly[name] = () => refuse('evaluated text', `WebAssembly.${name}`);
  WebAssembly.Module = function refusedModule() { refuse('evaluated text', 'WebAssembly.Module'); };

  // Processes: the module's functions, its class, replacing this process, native addons, and the
  // internal bindings, which reach a process without the module.
  for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
    childProcess[name] = (...args) => refuse('a process', String(args[0]));
  }
  childProcess.ChildProcess.prototype.spawn = function refusedSpawn(options) { refuse('a process', String(options?.file)); };
  process.execve = (file) => refuse('a process', String(file));
  process.dlopen = (_, file) => refuse('a process', `an addon ${String(file)}`);
  for (const name of ['binding', '_linkedBinding']) process[name] = (what) => refuse('a binding', String(what));
  syncBuiltinESMExports();
}
