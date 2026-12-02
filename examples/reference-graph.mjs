import assert from 'node:assert/strict';
import { FormatOptions, Parser, formatLinks, resolveReferences } from '../js/src/index.js';

const links = new Parser().parse(`
# Ontology seed and mutually linked vocabulary entries
type: type type
'owl:Class': type 'rdfs:Class' label
'rdfs:Class': type 'owl:Class'
`);
const { byId, roots, nodes } = resolveReferences(links);
const type = byId.get('type');
assert.deepEqual(nodes[type].values, [type, type]);

// Work with ordered edges and visit each node at most once.
const pending = [...roots];
const visited = new Set();
for (const handle of pending) {
  if (visited.has(handle)) continue;
  visited.add(handle);
  const { id, defined, values } = nodes[handle];
  console.log(`${id}${defined ? '' : ' (unresolved)'}: ${values.map((edge) => nodes[edge].id).join(', ')}`);
  for (const edge of values) pending.push(edge);
}
assert.equal(visited.size, nodes.length);

console.log(formatLinks(links, new FormatOptions({ duplet: true })));
