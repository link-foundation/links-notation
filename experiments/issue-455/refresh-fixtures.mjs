import { readFileSync, writeFileSync } from 'node:fs';
import { Parser, formatLinks, formatNested } from '../../js/src/index.js';

const parser = new Parser();
const textCases = new Map([
  ['colon-inside-references', ['named-links', "time '12:30'\nurl 'https://example.com/a#b'\ntype 'std::string'\n"]],
  ['colon-after-reference-id', ['named-links', "'a:b': c\nd:\"e f\"\ng:(h i)\nj :k\n"]],
  ['colon-without-spaces', ['named-links', '(owl:Class)\nowl:Class\n  kind owl.Class\n'] ],
  ['quoted-identifier-spelling', ['named-links', "'a b': c d\n'owl:Class': \"rdfs:Class\" `owl:Class` ~1{613a62}\n"]],
  ['ontology-bootstrap-comments', ['comments', "\n#x: hidden\nlink: link link\n\ntype: type type # self-edge\n'#x': b #x\n// a comment\n"]],
  ['explicit-group-block', ['nested-contexts', 'a: (\n  b\n    c\n)']],
  ['tab-in-values', ['comments', 'a:\n\t# comment\n\t\n  b\tc']],
]);
const syntaxCases = new Map([
  ['colon-inside-reference', ['concrete-syntax-tree', "at '12:30'\n'a:b': c\n(owl:Class)\nd:\"e\"\n"]],
]);

function tree(links, syntax = false) {
  return links.map(({ id, values, rawId, quote }) => ({
    id,
    ...(syntax ? { raw: rawId, quote } : {}),
    values: tree(values, syntax),
  }));
}

for (const name of ['text', 'syntax', 'nested']) {
  const file = new URL(`../../parity/${name}-fixtures.json`, import.meta.url);
  const cases = new Map(JSON.parse(readFileSync(file, 'utf8')).map((row) => [row.id, row]));
  for (const [id, [feature, input]] of (name === 'syntax' ? syntaxCases : textCases)) {
    const links = parser.parse(input);
    const row = { id, feature, input };
    switch (name) {
      case 'nested':
        delete row.feature;
        row.nested = formatNested(links);
        break;
      case 'text':
        row.expected = tree(links);
        row.format = formatLinks(links);
        row.lessParentheses = formatLinks(links, true);
        break;
      case 'syntax':
        row.links = tree(links, true);
        row.cst = parser.parseCst(input).toSExpression();
        break;
    }
    cases.set(id, row);
  }
  writeFileSync(file, `${JSON.stringify([...cases.values()], null, 2)}\n`);
}
