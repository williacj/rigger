// ABOUTME: The source forms the gate and verdict tests' structural checks accept and refuse (#1357).

import './gh-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moduleProgram, importBindings, gateDependency, clockReads, environmentReads } from './source-structure.mjs';

/** Runs `check` over each named source. One that does not parse is a broken case, never a refusal. */
async function answers(t, check, cases) {
  for (const [label, source, expected] of cases) {
    await t.test(label, () => {
      moduleProgram(source);
      assert.equal(check(source), expected, label);
    });
  }
}

test('the import check accepts the bindings however they are spelled, and refuses a changed one', (t) => answers(t,
  (source) => importBindings(source, './rule.mjs', ['kindOf', 'panelOf']), [
    ['single quotes', "import { kindOf, panelOf } from './rule.mjs';", true],
    ['double quotes', 'import { kindOf, panelOf } from "./rule.mjs";', true],
    ['names in another order', "import { panelOf, kindOf } from './rule.mjs';", true],
    ['several lines', "import {\n  kindOf,\n  panelOf,\n} from './rule.mjs';", true],
    ['other spacing', "import{kindOf,panelOf}from'./rule.mjs';", true],
    ['comments between tokens', "import /* a */ { kindOf, /* b */ panelOf } from /* c */ './rule.mjs';", true],
    ['a missing name', "import { kindOf } from './rule.mjs';", false],
    ['a name from another module', "import { kindOf } from './rule.mjs';\nimport { panelOf } from './other.mjs';", false],
    ['another export under the expected local name', "import { other as kindOf, panelOf } from './rule.mjs';", false],
    ['the expected export under another local name', "import { kindOf as other, panelOf } from './rule.mjs';", false],
  ]));

test('the gate import check accepts the marker reader however it is spelled, and refuses any other load', (t) => answers(t,
  gateDependency, [
    ['single quotes', "import { readMarkers } from './marker.mjs';", true],
    ['double quotes', 'import { readMarkers } from "./marker.mjs";', true],
    ['several lines', "import {\n  readMarkers,\n} from './marker.mjs';", true],
    ['other spacing', "import{readMarkers}from'./marker.mjs';", true],
    ['comments between tokens', "import /* a */ { readMarkers } from /* b */ './marker.mjs';", true],
    ['no readMarkers', 'export const fixed = 1;', false],
    ['another export in its place', "import { composeMarker } from './marker.mjs';", false],
    ['another export under its name', "import { composeMarker as readMarkers } from './marker.mjs';", false],
    ['another module', "import { readMarkers } from './other.mjs';", false],
    ['a second import', "import { readMarkers } from './marker.mjs';\nimport './extra.mjs';", false],
    ['a dynamic import', "import { readMarkers } from './marker.mjs';\nconst load = () => import('./extra.mjs');", false],
    ['a re-export', "import { readMarkers } from './marker.mjs';\nexport { other } from './extra.mjs';", false],
    ['a require', "import { readMarkers } from './marker.mjs';\nconst load = () => require('./extra.mjs');", false],
    ['a require member by a template key', "import { readMarkers } from './marker.mjs';\nconst load = (m) => m[`require`]('node:fs');", false],
    ['a parenthesized optional require member', "import { readMarkers } from './marker.mjs';\nconst load = (m) => (m?.require)('node:path');", false],
    ['an optional call of require', "import { readMarkers } from './marker.mjs';\nconst load = () => require?.('./extra.mjs');", false],
    ['require under another name', "import { readMarkers } from './marker.mjs';\nconst load = require;\nload('./extra.mjs');", false],
    ['require through call', "import { readMarkers } from './marker.mjs';\nconst load = () => require.call(null, './extra.mjs');", false],
    ['require destructured by a quoted key', "import { readMarkers } from './marker.mjs';\nconst load = (m) => { const { 'require': r } = m; return r('node:fs'); };", false],
    ['a createRequire member', "import { readMarkers } from './marker.mjs';\nconst load = (m) => m.createRequire(import.meta.url)('node:fs');", false],
    ['the word require in a comment and a string', "import { readMarkers } from './marker.mjs';\n// no require here\nexport const words = ['require', 'createRequire'];", true],
  ]));

test('the clock check accepts the words in a comment or a string, and refuses either name in code', (t) => answers(t,
  clockReads, [
    ['both words in a comment', '// Date and performance are clocks.\nexport const fixed = 1;', false],
    ['both words in strings', "export const words = ['Date', 'performance', 'Date and performance'];", false],
    ['Date.now()', 'export const read = () => Date.now();', true],
    ['new Date()', 'export const read = () => new Date();', true],
    ['Date()', 'export const read = () => Date();', true],
    ['performance.now()', 'export const read = () => performance.now();', true],
    ['performance.timeOrigin', 'export const read = () => performance.timeOrigin;', true],
    ['globalThis.Date.now()', 'export const read = () => globalThis.Date.now();', true],
    ['new globalThis.Date()', 'export const read = () => new globalThis.Date();', true],
    ['globalThis.performance.now()', 'export const read = () => globalThis.performance.now();', true],
    ['const clock = Date', 'const clock = Date;', true],
    ['const { now } = Date', 'const { now } = Date;', true],
    ['Date.now passed uncalled', 'export const read = (use) => use(Date.now);', true],
    ['a quoted member', "export const read = () => globalThis['performance'].now();", true],
    ['a quoted destructured key', "const { 'Date': clock } = globalThis;", true],
  ]));

test('the environment check accepts a local object named env, and refuses a member, key or import of that name', (t) => answers(t,
  environmentReads, [
    ['a local object named env', 'export function ruling(args) { const env = { args }; return env.args; }', false],
    ['env in a comment', '// process.env is not read.\nexport const fixed = 1;', false],
    ['env in a string', "export const words = ['env', 'process.env'];", false],
    ['process.env.NAME', 'export const read = () => process.env.NAME;', true],
    ["process['env'].NAME", "export const read = () => process['env'].NAME;", true],
    ['process[`env`].NAME', 'export const read = () => process[`env`].NAME;', true],
    ['globalThis.process.env.NAME', 'export const read = () => globalThis.process.env.NAME;', true],
    ['const p = process; p.env.NAME', 'const p = process;\nexport const read = () => p.env.NAME;', true],
    ['destructured from process', 'const { env: settings } = process;', true],
    ['destructured from process by a quoted key', "const { 'env': settings } = process;", true],
    ['assigned from process', 'let settings;\n({ env: settings } = process);', true],
    ['destructured from globalThis.process', 'const { env: settings } = globalThis.process;', true],
    ['assigned from globalThis.process', 'let settings;\n({ env: settings } = globalThis.process);', true],
    ['imported from node:process', "import { env as settings } from 'node:process';", true],
    ['imported from process', "import { env as settings } from 'process';", true],
    ['imported by a quoted name', "import { 'env' as settings } from 'node:process';", true],
    ['read from a namespace import of node:process', "import * as p from 'node:process';\nexport const read = () => p.env.NAME;", true],
    ['destructured from a default import of node:process', "import p from 'node:process';\nconst { env: settings } = p;", true],
  ]));
