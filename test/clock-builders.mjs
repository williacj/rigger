// ABOUTME: Find test modules assembling both clock operations outside the shared fixtures.
import { parse } from 'acorn';

const pair = () => new Map([['now', new Map()], ['pause', new Map()]]);

// Track the statically named capabilities of each object. An alias shares writes,
// while a spread takes the fields available at the point of the copy.
export function buildsClock(source) {
  const tree = parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true });
  let found = false;
  const literals = new WeakMap();
  function key(node, scope) {
    const property = node.property ?? node.key;
    const name = node.computed ? literals.get(fields(property, scope)) : property.name ?? property.value;
    return name === undefined ? undefined : String(name);
  }
  const lengths = new WeakMap();
  function lengthOf(array) {
    let length = lengths.get(array) ?? 0;
    for (const name of array.keys()) {
      if (/^\d+$/.test(name)) length = Math.max(length, Number(name) + 1);
    }
    return length;
  }
  const clockInputs = new WeakSet();
  const assignments = new WeakMap();
  const noncallable = new WeakSet();
  const operation = value => value && !noncallable.has(value);
  const both = keys => operation(keys.get('now')) && operation(keys.get('pause'));

  // A literal option cannot supply an operation and replaces an earlier spread.
  function write(target, name, value, scope) {
    if (typeof name === 'string' || typeof name === 'number') target.set(String(name), fields(value, scope));
  }

  function primitiveValue() {
    const value = new Map();
    noncallable.add(value);
    return value;
  }

  function fields(node, scope) {
    if (!node) return new Map();
    switch (node.type) {
      case 'AssignmentExpression': {
        // The value of a chained assignment is the same object at every destination.
        if (!assignments.has(node)) {
          const value = fields(node.right, scope);
          bind(node.left, value, scope, true);
          assignments.set(node, value);
        }
        return assignments.get(node);
      }
      case 'ChainExpression': return fields(node.expression, scope);
      case 'SequenceExpression': return fields(node.expressions.at(-1), scope);
      case 'UnaryExpression':
        if (node.operator === 'void') return fields({ type: 'Literal', value: undefined }, scope);
        return primitiveValue();
      case 'UpdateExpression':
      case 'BinaryExpression': {
        return primitiveValue();
      }
      case 'TemplateLiteral':
        if (node.expressions.length) return primitiveValue();
        return fields({ type: 'Literal', value: node.quasis[0].value.cooked }, scope);
      case 'Literal': {
        const value = new Map();
        literals.set(value, node.value);
        noncallable.add(value);
        return value;
      }
      case 'ArrayExpression': {
        const result = new Map();
        noncallable.add(result);
        let index = 0;
        for (const item of node.elements) {
          if (item?.type === 'SpreadElement') {
            const source = fields(item.argument, scope);
            for (const [name, value] of source) {
              if (/^\d+$/.test(name)) result.set(String(index + Number(name)), value);
            }
            index += lengthOf(source);
          } else {
            if (item) write(result, index, item, scope);
            index++;
          }
        }
        lengths.set(result, index);
        return result;
      }
      case 'Identifier': return scope.get(node.name)?.value ?? new Map();
      case 'MemberExpression': {
        const name = key(node, scope);
        const object = fields(node.object, scope);
        return object.get(String(name)) ?? (name === 'clock' ? pair() : new Map());
      }
      case 'CallExpression':
        if (['manualClock', 'controlledClock', 'clockWith', 'immediateClock'].includes(node.callee.name)) return pair();
        if (node.callee.object?.name === 'Object' && key(node.callee, scope) === 'assign') {
          const args = fields({ type: 'ArrayExpression', elements: node.arguments }, scope);
          const result = args.get('0') ?? new Map();
          for (const [index, part] of args) {
            if (index === '0') continue;
            for (const [name, value] of part) {
              result.set(name, value);
              if (['now', 'pause'].includes(name) && both(result)) found = true;
            }
          }
          return result;
        }
        break;
      case 'ObjectExpression': {
        const result = new Map();
        noncallable.add(result);
        for (const property of node.properties) {
          if (property.type === 'SpreadElement') {
            const source = property.argument;
            const known = fields(source, scope);
            if ((clockInputs.has(known) || (['clock', 'manual'].includes(source.name) && !scope.has(source.name))) && node.properties.some(p =>
              p.value && operation(fields(p.value, scope)) && ['now', 'pause'].includes(key(p, scope)))) {
              for (const [name, value] of pair()) result.set(name, value);
            }
            for (const [name, value] of known) result.set(name, value);
          } else {
            const name = key(property, scope);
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
  function bind(pattern, value, scope, assign = false, names) {
    if (pattern.type === 'MemberExpression') {
      const target = fields(pattern.object, scope);
      const name = key(pattern, scope);
      if (name !== undefined) target.set(String(name), value ?? new Map());
      if (['now', 'pause'].includes(name) && both(target)) found = true;
    }
    if (pattern.type === 'Identifier') {
      names?.add(pattern.name);
      const object = value ?? new Map();
      if (!value && ['clock', 'manual'].includes(pattern.name)) clockInputs.add(object);
      // A block shares the outer binding until a declaration shadows it.
      if (assign && scope.has(pattern.name)) scope.get(pattern.name).value = object;
      else scope.set(pattern.name, { value: object });
    }
    if (pattern.type === 'AssignmentPattern') {
      const missing = !value || (literals.has(value) && literals.get(value) === undefined);
      bind(pattern.left, missing ? fields(pattern.right, scope) : value, scope, assign, names);
    }
    if (pattern.type === 'ArrayPattern') {
      pattern.elements.forEach((item, index) => {
        if (item?.type === 'RestElement') {
          const rest = new Map();
          for (const [name, field] of value ?? []) {
            if (/^\d+$/.test(name) && Number(name) >= index) rest.set(String(Number(name) - index), field);
          }
          if (value) lengths.set(rest, Math.max(0, lengthOf(value) - index));
          noncallable.add(rest);
          bind(item.argument, rest, scope, assign, names);
        } else if (item) bind(item, value?.get(String(index)), scope, assign, names);
      });
    }
    if (pattern.type === 'ObjectPattern') {
      const rest = new Map(value);
      for (const property of pattern.properties) {
        if (property.type === 'RestElement') {
          if (both(rest)) found = true;
          noncallable.add(rest);
          bind(property.argument, rest, scope, assign, names);
          break;
        }
        const name = key(property, scope);
        rest.delete(name);
        bind(property.value, value?.get(name) ?? (name === 'clock' ? pair() : undefined), scope, assign, names);
      }
    }
  }

  // Analyze each function against a snapshot. Aliases and cycles survive
  // inside the snapshot, but a declaration does not execute its body.
  function functionScope(scope) {
    const copies = new Map();
    function copy(value) {
      if (copies.has(value)) return copies.get(value);
      const result = new Map();
      copies.set(value, result);
      if (lengths.has(value)) lengths.set(result, lengths.get(value));
      if (literals.has(value)) literals.set(result, literals.get(value));
      if (clockInputs.has(value)) clockInputs.add(result);
      if (noncallable.has(value)) noncallable.add(result);
      for (const [name, field] of value) result.set(name, copy(field));
      return result;
    }
    return new Map(Array.from(scope, ([name, binding]) => [name, { ...binding, value: copy(binding.value) }]));
  }

  // A var belongs to the whole function. Install the binding before any
  // nested block copies the map. An initializer later writes that binding.
  function declareVars(node, scope, names) {
    if (!node?.type || node.params || node.type === 'StaticBlock') return;
    if (node.type === 'VariableDeclaration' && node.kind === 'var') {
      for (const { id } of node.declarations) {
        const bindings = new Map();
        bind(id, undefined, bindings);
        for (const [name, binding] of bindings) {
          if (!names.has(name)) scope.set(name, binding);
          names.add(name);
        }
      }
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) for (const entry of child) declareVars(entry, scope, names);
      else declareVars(child, scope, names);
    }
  }

  // A block declaration shadows the outer binding throughout its lexical scope.
  function declarations(statements, scope) {
    for (const statement of statements) {
      const declaration = statement.declaration ?? statement;
      if (['FunctionDeclaration', 'ClassDeclaration'].includes(declaration.type) && declaration.id) {
        bind(declaration.id, new Map(), scope);
      }
    }
  }

  function visit(node, scope) {
    if (!node?.type || found) return;
    if (node.type === 'Program') {
      declareVars(node, scope, new Set());
      declarations(node.body, scope);
    }
    if (node.type === 'ClassExpression' && node.id) {
      scope = new Map(scope);
      bind(node.id, new Map(), scope);
    }
    if (node.type === 'StaticBlock') {
      scope = new Map(scope);
      declareVars({ type: 'BlockStatement', body: node.body }, scope, new Set());
      declarations(node.body, scope);
    }
    if (node.type === 'ForOfStatement' && node.right.type === 'ArrayExpression') {
      const iterable = fields(node.right, scope);
      if (lengths.has(iterable)) {
        visit(node.right, scope);
        const declaration = node.left.type === 'VariableDeclaration';
        const pattern = declaration ? node.left.declarations[0].id : node.left;
        for (const [index, item] of iterable) {
          if (!/^\d+$/.test(index)) continue;
          const local = new Map(scope);
          bind(pattern, item, local, !declaration || node.left.kind === 'var');
          visit(node.body, local);
        }
        return;
      }
    }
    if (node.type === 'SwitchStatement') {
      visit(node.discriminant, scope);
      const local = new Map(scope);
      declarations(node.cases.flatMap(branch => branch.consequent), local);
      for (const branch of node.cases) visit(branch, local);
      return;
    }
    if (node.params) {
      scope = functionScope(scope);
      if (node.type === 'FunctionExpression' && node.id) bind(node.id, new Map(), scope);
      const params = new Set();
      for (const param of node.params) bind(param, undefined, scope, false, params);
      declareVars(node.body, scope, params);
    } else if (['BlockStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement', 'CatchClause'].includes(node.type)) {
      scope = new Map(scope);
      if (node.type === 'BlockStatement') declarations(node.body, scope);
      if (node.param) bind(node.param, undefined, scope);
    }
    if (node.type === 'VariableDeclaration') {
      for (const { id, init } of node.declarations) {
        visit(init, scope);
        if (init || node.kind !== 'var') bind(id, fields(init, scope), scope, node.kind === 'var');
        visit(id, scope);
      }
      return;
    }
    if (node.type === 'ObjectExpression' || node.type === 'CallExpression') fields(node, scope);
    if (node.type === 'AssignmentExpression') {
      fields(node, scope);
    }
    if (node.type === 'UnaryExpression' && node.operator === 'delete') {
      const target = node.argument.type === 'ChainExpression' ? node.argument.expression : node.argument;
      if (target.type === 'MemberExpression') {
        const name = key(target, scope);
        if (name !== undefined) fields(target.object, scope).delete(String(name));
      }
    }
    // The exit harness also writes JavaScript workers from raw templates.
    if (node.type === 'TaggedTemplateExpression' && node.tag.object?.name === 'String' && key(node.tag, scope) === 'raw') {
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
