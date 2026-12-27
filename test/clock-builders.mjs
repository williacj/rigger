// ABOUTME: Find test modules assembling both clock operations outside the shared fixtures.
import { parse } from 'acorn';

const key = node => node.computed ? node.property.value : node.property.name;
const pair = () => new Map([['now', new Map()], ['pause', new Map()]]);

// Track the statically named capabilities of each object. An alias shares writes,
// while a spread takes the fields available at the point of the copy.
export function buildsClock(source) {
  if (!/pause|clock/i.test(source)) return false;
  const tree = parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true });
  let found = false;
  const inputs = new WeakSet();
  const literals = new WeakSet();
  const operation = value => value && !literals.has(value);
  const both = keys => operation(keys.get('now')) && operation(keys.get('pause'));

  // A literal option cannot supply an operation and replaces an earlier spread.
  function write(target, name, value, scope) {
    if (typeof name === 'string' || typeof name === 'number') target.set(String(name), fields(value, scope));
  }

  function fields(node, scope) {
    if (!node) return new Map();
    switch (node.type) {
      case 'Literal': {
        const value = new Map();
        literals.add(value);
        return value;
      }
      case 'ArrayExpression': {
        const result = new Map();
        node.elements.forEach((item, index) => {
          if (item) write(result, index, item, scope);
        });
        return result;
      }
      case 'Identifier': return scope.get(node.name) ?? new Map();
      case 'MemberExpression': {
        const name = key(node);
        const object = fields(node.object, scope);
        return object.get(String(name)) ?? (name === 'clock' ? pair() : new Map());
      }
      case 'CallExpression':
        if (['manualClock', 'controlledClock', 'clockWith', 'immediateClock'].includes(node.callee.name)) return pair();
        if (node.callee.object?.name === 'Object' && key(node.callee) === 'assign') {
          const [target, ...parts] = node.arguments;
          const result = fields(target, scope);
          for (const part of parts) for (const [name, value] of fields(part, scope)) result.set(name, value);
          if (both(result)) found = true;
          return result;
        }
        break;
      case 'ObjectExpression': {
        const result = new Map();
        for (const property of node.properties) {
          if (property.type === 'SpreadElement') {
            const source = property.argument;
            const known = fields(source, scope);
            if (['clock', 'manual'].includes(source.name) && (!scope.has(source.name) || inputs.has(known)) && node.properties.some(p =>
              p.value && operation(fields(p.value, scope)) && ['now', 'pause'].includes(p.key?.name ?? p.key?.value))) {
              for (const [name, value] of pair()) result.set(name, value);
            }
            for (const [name, value] of known) result.set(name, value);
          } else {
            const name = property.key.value ?? (!property.computed && property.key.name);
            write(result, name, property.value, scope);
          }
        }
        if (both(result)) found = true;
        return result;
      }
    }
    return new Map();
  }

  // Destructuring binds the selected object itself, so writes through the
  // local name also change what a later spread of the original object sees.
  function bind(pattern, value, scope) {
    if (pattern.type === 'Identifier') {
      const object = value ?? new Map();
      if (!value) inputs.add(object);
      scope.set(pattern.name, object);
    }
    if (pattern.type === 'AssignmentPattern') bind(pattern.left, value ?? fields(pattern.right, scope), scope);
    if (pattern.type === 'ArrayPattern') {
      pattern.elements.forEach((item, index) => {
        if (item) bind(item, value?.get(String(index)), scope);
      });
    }
    if (pattern.type === 'ObjectPattern') {
      const rest = new Map(value);
      for (const property of pattern.properties) {
        if (property.type === 'RestElement') {
          bind(property.argument, rest, scope);
          break;
        }
        const name = property.key.value ?? (!property.computed && property.key.name);
        rest.delete(name);
        bind(property.value, value?.get(name) ?? (name === 'clock' ? pair() : undefined), scope);
      }
    }
  }

  function visit(node, scope) {
    if (!node?.type || found) return;
    if (node.type === 'BlockStatement' || node.params) {
      scope = new Map(scope);
      for (const param of node.params ?? []) bind(param, undefined, scope);
    }
    if (node.type === 'VariableDeclarator') bind(node.id, fields(node.init, scope), scope);
    if (node.type === 'ObjectExpression' || node.type === 'CallExpression') fields(node, scope);
    if (node.type === 'AssignmentExpression') {
      const { left, right } = node;
      if (left.type !== 'MemberExpression') bind(left, fields(right, scope), scope);
      if (left.type === 'MemberExpression') {
        const target = fields(left.object, scope);
        write(target, key(left), right, scope);
        if (['now', 'pause'].includes(key(left)) && both(target)) found = true;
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
