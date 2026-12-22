// ABOUTME: Find test modules assembling both clock operations outside the shared fixtures.
import { parse } from 'acorn';

const key = node => node.computed ? node.property.value : node.property.name;
const pair = () => new Set(['now', 'pause']);
const both = keys => keys.has('now') && keys.has('pause');

// Track the statically named capabilities of each object. An alias shares writes,
// while a spread takes the fields available at the point of the copy.
export function buildsClock(source) {
  if (!/pause|clock/i.test(source)) return false;
  const tree = parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true });
  let found = false;

  function fields(node, scope) {
    if (!node) return new Set();
    switch (node.type) {
      case 'Identifier': return scope.get(node.name) ?? new Set();
      case 'MemberExpression': return key(node) === 'clock' ? pair() : new Set();
      case 'CallExpression':
        if (['manualClock', 'controlledClock', 'clockWith', 'immediateClock'].includes(node.callee.name)) return pair();
        if (node.callee.object?.name === 'Object' && key(node.callee) === 'assign') {
          const [target, ...parts] = node.arguments;
          const result = fields(target, scope);
          for (const part of parts) for (const name of fields(part, scope)) result.add(name);
          if (both(result)) found = true;
          return result;
        }
        break;
      case 'ObjectExpression': {
        const result = new Set();
        for (const property of node.properties) {
          if (property.type === 'SpreadElement') {
            const source = property.argument;
            const known = fields(source, scope);
            if (source.name === 'clock' && node.properties.some(p => ['now', 'pause'].includes(p.key?.name ?? p.key?.value))) {
              for (const name of pair()) result.add(name);
            }
            for (const name of known) result.add(name);
          } else if (property.value.type !== 'Literal') {
            result.add(property.key.value ?? (!property.computed && property.key.name));
          }
        }
        if (both(result)) found = true;
        return result;
      }
    }
    return new Set();
  }

  function visit(node, scope) {
    if (!node?.type || found) return;
    if (node.type === 'BlockStatement' || node.params) {
      scope = new Map(scope);
      for (const param of node.params ?? []) scope.set(param.name ?? param.left?.name, fields(param.right, scope));
    }
    if (node.type === 'VariableDeclarator' && node.id.name) scope.set(node.id.name, fields(node.init, scope));
    if (node.type === 'ObjectExpression' || node.type === 'CallExpression') fields(node, scope);
    if (node.type === 'AssignmentExpression') {
      const { left, right } = node;
      if (left.type === 'Identifier') scope.set(left.name, fields(right, scope));
      if (left.type === 'MemberExpression' && ['now', 'pause'].includes(key(left))) {
        const target = fields(left.object, scope);
        target.add(key(left));
        if (both(target)) found = true;
      }
    }
    // The exit harness also writes JavaScript workers from raw templates.
    if (node.type === 'TaggedTemplateExpression' && node.tag.object?.name === 'String' && key(node.tag) === 'raw') {
      const worker = node.quasi.quasis.map(part => part.value.raw).join('"placeholder"');
      if (/\b(?:now|pause)\b/.test(worker) && /[{}]/.test(worker) && buildsClock(worker)) found = true;
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) for (const entry of child) visit(entry, scope);
      else visit(child, scope);
    }
  }
  visit(tree, new Map());
  return found;
}
