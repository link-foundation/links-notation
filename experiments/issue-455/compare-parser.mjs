import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [beforePath, afterPath, bootstrapPath] = process.argv.slice(2);
if (!beforePath || !afterPath) {
  throw new Error('Provide the baseline and current JS distribution paths');
}
const before = await import(pathToFileURL(resolve(beforePath)));
const after = await import(pathToFileURL(resolve(afterPath)));

const cases = [
  ['blank-lines', '\nlink: link link\n \ntype: type type\n\n'],
  ['hash-comments', '# whole line\na: b#c # why\n#x: b #x\na: #b a\n\'#x\': b #x'],
  ['slash-references', '// a comment\na: b a'],
  ['bare-colon', '(owl:Class)'],
  ['bare-colon-value', 'kind: owl:Class'],
  ['quoted-colon', "'owl:Class': 'rdfs:Class' 'owl:Class'"],
  ['compound-id', '(a b): c d'],
  ['quoted-id', "'a b': c d"],
  ['tab-indentation', 'x:\n\tand\n\t\ta x\n\t\tb x\n'],
  ['inline-tab', 'x: a\tb'],
  ['ambiguous-group', 'a: (b\n  c)\n'],
  ['explicit-group', 'a: (\n  b\n    c\n)'],
];

function result(api, source) {
  try {
    return api.formatLinks(new api.Parser().parse(source));
  } catch (error) {
    return `error: ${error.message}`;
  }
}

for (const [id, source] of cases) {
  console.log(JSON.stringify({ id, source, before: result(before, source), after: result(after, source) }));
}

const parser = new after.Parser();
const spec = readFileSync(new URL('../../docs/grammar/grammar.lino', import.meta.url), 'utf8');
const [grammar] = parser.parse(spec);
assert.equal(grammar.id, 'grammar');
assert.equal(grammar.values.find((link) => link.id === 'version').values[0].id, '0.33.0');
assert.equal(grammar.values.find((link) => link.id === 'status').values[0].id, 'normative');
assert.ok(grammar.values.some((link) => link.id === 'reference_symbol'));
assert.ok(grammar.values.some((link) => link.id === 'comment_start'));
console.error('Normative grammar parses and declares version 0.33.0.');

if (bootstrapPath) {
  const forest = parser.parse(readFileSync(bootstrapPath, 'utf8'));
  const graph = after.resolveReferences(forest);
  const type = graph.byId.get('type');
  assert.equal(forest.length, 34);
  assert.equal(graph.nodes.length, 41);
  assert.deepEqual(graph.nodes[type].values, [type, type]);
  console.error('Pinned kernel bootstrap resolves 34 roots and 41 nodes, including both type self-edges.');
}
