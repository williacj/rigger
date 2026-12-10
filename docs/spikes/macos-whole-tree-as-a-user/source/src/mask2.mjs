// ABOUTME: Card #1501 second masking pass, under the privacy check of 1ef3a095 and the owner's rulings: processes
// the spike did not start that its records name (the harness's shells, s032's walk, a route's outside label or
// targets), and the filesystem's device number, each written as a fixed placeholder. It prints no masked value.
import { outsidePids } from './outside.mjs';

export function maskerFor({ commandRecord, processRecord, deviceValues }) {
  const { harness, walk, outsideAt } = outsidePids(commandRecord, processRecord);
  // Every argv element naming a pid while that pid was a harness shell or a walked ancestor, at time t (ms).
  const argvMasked = (argvText, t) => argvText.replace(/"(\d+)"/g, (m, p) => (outsideAt(Number(p), t) ? (counts.startOfArg++, '"<outside>"') : m));
  const H = new Set([...harness, ...walk]);
  const counts = { walkWithdrawn: 0, orchParent: 0, pgid: 0, ppid: 0, startOfArg: 0, label: 0, routeId: 0, device: 0 };
  const devices = [...deviceValues].filter((d) => /^\d+$/.test(d));
  const deviceRe = devices.length ? new RegExp(`(?<![0-9])(?:${devices.join('|')})(?![0-9])`, 'g') : null;
  const device = (t) => (deviceRe ? t.replace(deviceRe, () => { counts.device++; return '<device>'; }) : t);
  // Identities the record holds, by pid and kernel start, for a route's identified targets.
  const named = new Set();
  for (const m of processRecord.matchAll(/^\{"pid":(\d+),"start_us":(\d+)/gm)) named.add(`${m[1]}:${m[2]}`);

  /** The command record: s032's walk withdrawn, each orch's parent, and every pgid naming a harness pid. */
  function command(text) {
    let t = text;
    const at = t.indexOf('\n### step s032\n');
    if (at >= 0) {
      const out = t.indexOf('- output', at);
      const first = t.indexOf('"start-of"', out);
      const lineStart = t.lastIndexOf('\n', first) + 1;
      const stop = t.indexOf('recorded identities read:', first);
      const stopLine = t.lastIndexOf('\n', stop) + 1;
      if (first > 0 && stop > first) { t = `${t.slice(0, lineStart)}[withdrawn to private item P107: the step's start-of reads of its own ancestors, which name processes the spike did not start]\n${t.slice(stopLine)}`; counts.walkWithdrawn++; }
    }
    // Each logged argv, by its line's time.
    t = t.replace(/^\[([0-9T:.\-]+Z)\] \$ (\[.*\])/gm, (m, ts, argv) => `[${ts}] $ ${argvMasked(argv, Date.parse(ts))}`);
    t = t.replace(/- orch pid (\d+), parent (\d+)/g, (m, pid, parent) => (H.has(Number(parent)) ? (counts.orchParent++, `- orch pid ${pid}, parent <outside>`) : m));
    t = t.replace(/"pgid":(\d+)/g, (m, g) => (H.has(Number(g)) ? (counts.pgid++, '"pgid":"<outside>"') : m));
    return device(t);
  }

  /** The process record: the ppid of each go and orch entry, and any start-of argument naming a walk pid. */
  function processes(text) {
    const t = text.split('\n').map((line) => {
      if (!line.startsWith('{')) return line;
      let l = line;
      const isGo = l.includes('"prog":"go"');
      const isOrch = l.includes('"ev":"self"') && l.includes('/src/orch.mjs');
      if (isGo || isOrch) l = l.replace(/"ppid":(\d+)/, (m, p) => (H.has(Number(p)) ? (counts.ppid++, '"ppid":"<outside>"') : m));
      const t = Date.parse(/"written":"([^"]+)"/.exec(l)?.[1]);
      l = l.replace(/"args":\[[^\]]*\]/, (a) => argvMasked(a, t));
      return l;
    }).join('\n');
    return device(t);
  }

  /** A run's files: an outside label or target in its route state, and the device number. */
  function runFile(run, name, text) {
    let t = text;
    if (name === 'route-state.txt') {
      t = t.split('\n').map((line) => {
        const parts = line.split(' ');
        if (parts[0] === 'label') {
          // A coalition the spike did not make, and a responsible process it did not start, are outside.
          const outsideLabel = /^fx1501(C[12]n\d+|cpuC|cpuR)$/.test(run);
          return outsideLabel ? (counts.label++, `label <outside> ${parts[2]}`) : line;
        }
        if (parts[0] === 'id' && !named.has(`${parts[1]}:${parts[2]}`) && !windowNamed(parts[1], parts[2])) {
          counts.routeId++;
          return 'id <outside>';
        }
        return line;
      }).join('\n');
    }
    return device(t);
  }
  // An identity the record names by its starter's window rather than a kernel start.
  const windows = new Map();
  for (const m of processRecord.matchAll(/^\{"pid":(\d+),"start_us":null,[^\n]*"t0_us":(\d+),"t1_us":(\d+)/gm)) {
    if (!windows.has(m[1])) windows.set(m[1], []);
    windows.get(m[1]).push([Number(m[2]), Number(m[3])]);
  }
  const windowNamed = (pid, start) => (windows.get(pid) ?? []).some(([a, b]) => Number(start) + 1000 >= a && Number(start) <= b + 1000);
  return { command, processes, runFile, device, counts };
}
