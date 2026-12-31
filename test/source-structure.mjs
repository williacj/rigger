// ABOUTME: Reads a module's structure for the gate and verdict tests: its imports, its loads, and
// whether its code names a clock or the environment. Spelling, comments and strings decide nothing.

import { parse } from 'acorn';

export const moduleProgram = (source) => parse(source, { ecmaVersion: 'latest', sourceType: 'module' });

/** The syntax nodes under `node`, `node` first. */
export function* nodesOf(node) {
  if (!node || typeof node.type !== 'string') return;
  yield node;
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc') continue;
    for (const held of Array.isArray(value) ? value : [value]) if (held && typeof held === 'object') yield* nodesOf(held);
  }
}

/** The name `key` spells, quoted or not. A computed key that is no fixed string spells none. */
function spelled(key, computed) {
  if (key.type === 'Literal') return key.value;
  if (key.type === 'TemplateLiteral' && key.expressions.length === 0) return key.quasis[0].value.cooked;
  return key.type === 'Identifier' && !computed ? key.name : undefined;
}

/** The names `node` takes from something else: a member's, a destructured key's or an import's. */
function namesTaken(node) {
  if (node.type === 'MemberExpression') return [spelled(node.property, node.computed)];
  if (node.type === 'ObjectPattern') return node.properties.filter(({ type }) => type === 'Property').map(({ key, computed }) => spelled(key, computed));
  if (node.type === 'ImportSpecifier') return [spelled(node.imported), node.local.name];
  if (node.type === 'ImportDefaultSpecifier' || node.type === 'ImportNamespaceSpecifier') return [node.local.name];
  return [];
}

/** Every name `node` puts in code: an identifier's own, or those it takes from something else. */
const namesUsed = (node) => (node.type === 'Identifier' ? [node.name] : namesTaken(node));

/** Whether `source` imports each of `names` from `from`, under its own name. */
export function importBindings(source, from, names) {
  const specifiers = moduleProgram(source).body.filter((node) => node.type === 'ImportDeclaration' && node.source.value === from)
    .flatMap((node) => node.specifiers).filter(({ type }) => type === 'ImportSpecifier');
  return names.every((name) => specifiers.some(({ imported, local }) => spelled(imported) === name && local.name === name));
}

/**
 * Each way `source` loads another module, and the module where the source names it. Any use of the
 * name `require` or `createRequire` counts as a load, called or not, so no shape of call hides one.
 */
export function moduleLoads(source) {
  const loads = [];
  for (const node of nodesOf(moduleProgram(source))) {
    if (node.type === 'ImportDeclaration') loads.push(['import', node.source.value]);
    if (node.type === 'ImportExpression') loads.push(['dynamic import']);
    if ((node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source) loads.push(['re-export', node.source.value]);
    if (namesUsed(node).some((name) => name === 'require' || name === 'createRequire')) loads.push(['require']);
  }
  return loads;
}

/** Whether the one thing `source` loads is `readMarkers`, imported from the marker module. */
export function gateDependency(source) {
  const imports = moduleProgram(source).body.filter((node) => node.type === 'ImportDeclaration');
  return moduleLoads(source).length === 1 && imports.length === 1 && imports[0].specifiers.length === 1
    && importBindings(source, './marker.mjs', ['readMarkers']);
}

/** Whether any code in `source` names `Date` or `performance`. */
export function clockReads(source) {
  const isClock = (name) => name === 'Date' || name === 'performance';
  return [...nodesOf(moduleProgram(source))].some((node) => namesUsed(node).some(isClock));
}

/** Whether `source` takes anything named `env` from an object or a module. */
export function environmentReads(source) {
  return [...nodesOf(moduleProgram(source))].some((node) => namesTaken(node).includes('env'));
}
