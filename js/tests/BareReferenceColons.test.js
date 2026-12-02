import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import {
  FormatOptions,
  Link,
  ParseError,
  Parser,
  StreamParser,
  formatLinks,
} from '../src/index.js';

const parser = new Parser();
const render = (source) => formatLinks(parser.parse(source));

test('a bare colon always separates an ID and its values', () => {
  expect(render('(owl:Class)\nowl:Class')).toBe('(owl: Class)\n(owl: Class)');
  expect(render('a: b\na:"b"\na:(b c)\na:~1{62}\na :b')).toBe(
    '(a: b)\n(a: b)\n(a: (b c))\n(a: b)\n(a: b)'
  );
  const cst = parser.parseCst('(owl:Class)');
  expect(cst.tokens().map(({ kind, text }) => [kind, text])).toEqual([
    ['open_paren', '('],
    ['reference', 'owl'],
    ['colon', ':'],
    ['reference', 'Class'],
    ['close_paren', ')'],
  ]);
});

test('quote a colon-bearing name, URL or time', () => {
  expect(
    render("'owl:Class': 'rdfs:Class' \"owl:Class\" `other:name` ~1{613a62}")
  ).toBe("('owl:Class': 'rdfs:Class' 'owl:Class' 'other:name' 'a:b')");
  expect(
    render("url 'https://example.com/a#b'\ntime '12:30'\ntype 'std::string'")
  ).toBe(
    "(url 'https://example.com/a#b')\n(time '12:30')\n(type 'std::string')"
  );
  expect(render("'a b': c d")).toBe("('a b': c d)");
});

test.each([
  'owl:Class: rdfs:Class owl:Class',
  'a: b:c',
  'time 12:30',
  'std::string',
  '(a b): c d',
  ': a',
  'stage: rust: nextest',
  'x:\n\tand\n\t\ta x\n\t\tb x\n',
  'x:\n \tchild\n',
  'a: (b\n  c)\n',
])(
  'rejects ambiguous or invalid syntax %j in all parser entry points',
  (input) => {
    expect(() => parser.parse(input)).toThrow(ParseError);
    expect(() => parser.parseCst(input)).toThrow(ParseError);
    expect(() => parser.parseGroups(input)).toThrow(ParseError);
    expect(() => new StreamParser().end(input)).toThrow();
  }
);

test('explicit blocks and inline tabs remain meaningful', () => {
  expect(render('a: (\n  b\n    c\n)')).toBe('(a: ((b) ((b) (c))))');
  expect(render('a: (b c)')).toBe('(a: (b c))');
  expect(render('a:\n\t# comment\n\t\n  b\tc')).toBe('(a: (b c))');
  expect(render("a: 'b\n\tc'")).toBe('(a: ~1{620a0963})');
});

test('duplet formatting is recursive, ordered, and opt-in', () => {
  const forest = parser.parse('id: a b c d (nested: x y z)\nu: a\np: a b');
  const normal = '(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)';
  const options = new FormatOptions({ duplet: true });
  expect(formatLinks(forest, options)).toBe(normal);
  expect(formatLinks(parser.parse(normal), options)).toBe(normal);
  expect(formatLinks(forest)).toBe(
    '(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)'
  );
});

test('duplet formatting rejects a cyclic in-memory tree', () => {
  const cyclic = new Link(null, []);
  cyclic.values.push(cyclic);
  expect(() =>
    formatLinks([cyclic], new FormatOptions({ duplet: true }))
  ).toThrow(/graph edges/);
});

test('the normative grammar reads as versioned LiNo data', () => {
  const spec = readFileSync(
    new URL('../../docs/grammar/grammar.lino', import.meta.url),
    'utf8'
  );
  const version = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8')
  ).version;
  const [grammar] = parser.parse(spec);
  const fields = new Map(grammar.values.map((link) => [link.id, link.values]));

  expect(grammar.id).toBe('grammar');
  expect(fields.get('version')[0].id).toBe(version);
  expect(fields.get('status')[0].id).toBe('normative');
  expect(fields.has('reference_symbol')).toBe(true);
  expect(fields.has('comment_start')).toBe(true);
});
