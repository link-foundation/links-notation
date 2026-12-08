import { expect, test } from 'bun:test';
import { Link, Parser, formatLinks, resolveReferences } from '../src/index.js';

test('interns references and definitions with ordered, cycle-safe edges', () => {
  const links = new Parser().parse(
    "(type: type type)\n(a: b 'missing:name' (01 1))\n(b: a)"
  );
  const original = formatLinks(links);
  const graph = resolveReferences(links);
  const key = (id) => graph.byId.get(id);
  const { nodes, roots } = graph;

  expect(roots).toEqual(['type', 'a', 'b'].map(key));
  expect(nodes[key('type')].values).toEqual([key('type'), key('type')]);
  const [b, missing, anonymous] = nodes[key('a')].values;
  expect(b).toBe(key('b'));
  expect(nodes[b].values).toEqual([key('a')]);
  expect(nodes[missing]).toEqual({
    id: 'missing:name',
    defined: false,
    values: [],
  });
  expect(nodes[anonymous]).toEqual({
    id: null,
    defined: true,
    values: [key('01'), key('1')],
  });
  expect(key('01')).not.toBe(key('1'));
  expect(formatLinks(links)).toBe(original);
});

test('rejects multiple definitions of an identifier', () => {
  const links = new Parser().parse('(a: x)\n(a: y)');
  expect(() => resolveReferences(links)).toThrow('Multiple definitions of "a"');
});

test('reuses shared tree nodes and handles an in-memory back-edge', () => {
  const node = new Link(null, []);
  node.values.push(node);
  const { roots, nodes } = resolveReferences([node, node]);
  expect(roots[0]).toBe(roots[1]);
  expect(nodes[roots[0]].values).toEqual([roots[0]]);
});
