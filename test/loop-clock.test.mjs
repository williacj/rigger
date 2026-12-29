// ABOUTME: Proves that loop pauses follow only their own clock and selected deadline.
import { buildsClock } from './clock-builders.mjs';
import './gh-guard.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { manualClock } from './loop-clock.mjs';

test('a loop pause releases on its own deadline, independently of immediate pauses and other clocks', async () => {
  const first = manualClock(10);
  const second = manualClock(10);
  const releases = [];
  const waiting = first.pause(5).then(() => releases.push(first.now()));
  await second.advance(20);
  await first.pause(0);
  assert.equal(first.now(), 10);
  await first.advance(14);
  assert.deepEqual(releases, []);
  await first.advance(15);
  await waiting;
  assert.deepEqual(releases, [15]);
  assert.equal(second.now(), 20);
  assert.equal(first.pending(), 0);
});

// The repository guard must find clocks in nested helpers without
// interpreting prose, CLI verb tables or unrelated options as clocks.
test('clock construction guard follows spreads, methods and later writes within each scope', () => {
  for (const source of [
    'const a = { now }; const { ref = a } = { ref: void 0 }; ref.pause = wait;',
    'const a = { now }; class C { static { var a = {}; } } a.pause = wait;',
    'const a = { now }; const f = class a { static { delete a.now; } }; a.pause = wait;',
    'const a = { now }; const b = (0, a); b.pause = wait;',
    'const a = { now }; for (const b of [a]) b.pause = wait;',
    'const a = { now }; Object.assign(a, ...[{ pause }]);',
    'const { a = { now } } = { a: void 0 }; a.pause = wait;',
    'const a = { now }; class C { static { const a = {}; delete a.now; } } a.pause = wait;',
    'const { clock } = world.world.host; clock.pause = wait;',
    'const a = { now }; { function a() {} delete a.now; } a.pause = wait;',
    'const a = { now }; switch (1) { default: const a = {}; } a.pause = wait;',
    'const a = { now }; const b = { a }; const c = b?.a; c.pause = wait;',
    'const a = { now }; const k = "pa\\u0075se"; a[k] = wait;',
    'const a = { now }; { class a {} delete a.now; } a.pause = wait;',
    'const a = { now }; const [...refs] = [a]; refs[0].pause = wait;',
    'const a = { now }; const [target] = [...[a]]; target.pause = wait;',
    'const a = { now }; const { 0: target } = [a]; target.pause = wait;',
    'const a = { now }; const key = `pause`; a[key] = wait;',
    'function build(clock) { const key = "pause"; const x = clock; return { ...x, [key]: wait }; }',
    'const { ...copy } = manualClock();',
    'const a = { now }; const [first, ...refs] = [null, a]; refs[0].pause = wait;',
    'const a = { now }; const [...refs] = [a]; const [ref] = refs; ref.pause = wait;',
    'function rogue(clock) { const local = clock; return { ...local, pause: wait }; }',
    'function build(manual) { const x = manual; return { ...x, now: read }; }',
    'let b; const a = b = { now }; a.pause = wait;',
    'let a, b; a = b = { now }; b.pause = wait;',
    'let b; const a = b = {}; b.now = read; a.pause = wait;',
    'const base = { now }; function build(a = base) { a.pause = wait; }',
    'const base = { now }; function build(a = base, b = a) { b.pause = wait; }',
    'function build() { { var target = { now }; } target.pause = wait; }',
    'const a = { now }; var b = a; var b; b.pause = wait;',
    'const k = "pause"; const alias = k; const a = { now }; a[alias] = wait;',
    'function build() { if (ready) { var { a } = { a: { now } }; } a.pause = wait; }',
    'const a = { now }; const key = "pause"; a[key] = wait;',
    'const key = "pause"; const a = { now, [key]: wait };',
    'const a = { now }; function unused() { delete a.now; } a.pause = wait;',
    'const a = {}; { var b = a; } b.now = read; a.pause = wait;',
    'const a = {}; const b = a; function build() { b.now = read; a.pause = wait; }',
    'let a; { a = { now: Date.now }; } a.pause = async () => {};',
    'const a = { now: Date.now }; ({ pause: a.pause } = { pause: async () => {} });',
    'const xs = [{ now }]; xs[0].pause = wait;',
    'const xs = []; xs[0] = { now }; xs[0].pause = wait;',
    'const xs = [{ pause }]; const [target] = xs; target.now = read;',
    'function acceptanceFirst(manual) { const clock = { ...manual, pause: async () => {} }; }',
    'const x = { now: Date.now }; const { ...y } = x; y.pause = async () => {};',
    'function assemble(target) { target.now = read; const alias = target; alias.pause = wait; }',
    'const box = { timing: { now } }; box.timing.pause = wait;',
    'const box = { timing: { now } }; const { timing } = box; timing.pause = wait;',
    'const box = { inner: { timing: { now } } }; const { inner: { timing: t } } = box; t.pause = wait;',
    'let target; ({ timing: target } = { timing: { now } }); target.pause = wait;',
    'const box = {}; box.timing = { now }; const copy = { ...box }; copy.timing.pause = wait;',
    'const box = { inner: { timing: { pause } } }; Object.assign(box.inner.timing, { now });',
    'use({ nested: { now, pause } });',
    "const x = { 'now': read, pause() {} };",
    'const a = { now }; const b = { ...a, pause };',
    'const a = { now }; const b = { pause }; make({ ...a, ...b });',
    'const x = {}; x.now = read; x["pause"] = wait;',
    'const x = { now }; const y = x; y.pause = wait;',
    'const x = { pause }; Object.assign(x, { now });',
    'const x = manualClock(); Object.assign(x, { pause: wait });',
    'const x = { ...manualClock(), pause: wait };',
    'const x = manualClock(); x.pause = wait;',
    'const x = { ...immediateClock(manualClock()) };',
    'const x = { ...clock, pause };',
    'function trackerWorld(clock) { return { clock: { ...clock, pause: delay => clock.advance(clock.now() + delay) } }; }',
    'const x = { ...host.clock, now: read };',
    'const x = String.raw`const y = { now, pause };`;',
  ]) assert.equal(buildsClock(source), true, source);

  for (const source of [
    'const a = { now }; delete a?.now; a.pause = wait;',
    'const a = { now }; const C = class a { static { a.pause = wait; } };',
    'const a = { now }; class C { static { var a = {}; a.pause = wait; } }',
    'const opts = { now, pause: `delay ${ms}` };',
    'const options = { clock: { poll: 2 } }; const copy = { ...options.clock, now };',
    'const options = { timing: { now } }; options.timing = {}; options.timing.pause = wait;',
    'const clock = { poll: 2 }; const copy = { ...clock, pause };',
    '// const x = { now, pause };',
    'const text = "clock: {now,pause}";',
    'const verbs = { pause, resume }; const sink = { now };',
    'function f() { const x = { now }; } function g() { const x = { pause }; }',
    'const a = { now: Date.now }; delete a.now; a.pause = async () => {};',
    'const a = { now }; function inner() { var a; a = {}; a.pause = wait; }',
    'const a = {}; function unused() { a.now = read; } a.pause = wait;',
    'const a = {}; for (const a of items) { a.now = read; } a.pause = wait;',
    'const a = {}; for (let a = {}; pending;) { a.now = read; } a.pause = wait;',
    'const a = {}; try {} catch (a) { a.now = read; } a.pause = wait;',
    'const key = "pause"; const a = { now }; { const key = "idle"; a[key] = wait; }',
    'const a = { now: [], pause: {} };',
    'let a = {}; { const a = { now }; } a.pause = wait;',
    'const now = true, pause = false; const settings = { now, pause };',
    'const flags = { now: true, pause: false }; const { now, pause } = flags; use({ now, pause });',
    'const xs = [{ now }, {}]; xs[1].pause = wait;',
    'const flags = { now: false }; const x = { now, ...flags, pause };',
    'const x = { now }; const { now: read, ...y } = x; y.pause = wait;',
    'const x = { now }; const { ...y } = x; y.now = false; y.pause = wait;',
    'const flags = { now: true, pause: false };',
    'const a = { now }; { function a() {} a.pause = wait; }',
    'const a = { now }; { a.pause = wait; function a() {} }',
    'const ready = true; const flags = { now: !ready, pause: !ready };',
    'const a = { now }; switch (1) { default: const a = {}; a.pause = wait; }',
    'const { pause, ...rest } = manualClock();',
    'const a = { now }; const [first, ...refs] = [a, {}]; refs[0].pause = wait;',
    'const a = { now }; const [first, second] = [...[a], {}]; second.pause = wait;',
    'const flags = {}; flags.now = true; flags.pause = false;',
    'function settings(clock) { return { ...clock, pause: false }; }',
    'const read = { now }; const opts = { ...read, now: false, pause };',
    'const clock = manualClock(); clock.schedule = schedule;',
    'const clock = manualClock(); Object.assign(clock, { pauses, after });',
    'const x = manualClock(); x.pause(1); use({ clock: x });',
    'function settings(clock) { return { ...clock, poll: 2 }; }',
    'const manual = {}; use({ ...manual, pause });',
    'function options(value) { const x = value; return { ...x, pause: wait }; }',
    'const settings = { clock: { poll: 2 } };',
  ]) assert.equal(buildsClock(source), false, source);
});

test('only the shared loop clock and fake host construct test clocks', () => {
  const root = dirname(fileURLToPath(import.meta.url));
  const offenders = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name).slice(root.length + 1);
    if (file === 'loop-clock.mjs' || file === 'fake-host.mjs') continue;
    if (extname(file) && !/\.[cm]?js$/.test(file)) continue;
    const source = readFileSync(join(root, file), 'utf8');
    if (!extname(file) && source.startsWith('#!') && !/^#!.*\bnode\b/.test(source)) continue;
    if (buildsClock(source)) offenders.push(file);
  }
  assert.deepEqual(offenders.sort(), []);
});
