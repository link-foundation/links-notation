import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { URL, fileURLToPath } from 'node:url';
import { examples } from '../bin/markdown.js';
import { Parser, resolveReferences, checkDocument } from '../src/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path) => readFileSync(root + path, 'utf8');
const policy = JSON.parse(read('js/lino-docs.json'));
const source = (name) => read('examples/references/' + name + '.lino');
const parse = (text) => resolveReferences(new Parser().parse(text));
const edges = (g, root) => g.nodes[root].values.map((h) => g.nodes[h].id);
const named = (g) =>
  g.nodes.filter((n) => n.defined && n.id !== null).map((n) => n.id);

function checkStatements(text, expected) {
  expect(checkDocument(text, policy)).toEqual([]);
  const g = parse(text);
  expect(named(g)).toEqual([]);
  expect(g.roots.map((h) => edges(g, h))).toEqual(
    expected.map((line) => line.split(' '))
  );
}

const globalSettings = [
  'schema 1',
  'defaults timeout-ms 900000',
  'defaults json true',
  'tool codex reasoning-effort high',
  'tool codex native agents.max_concurrent_threads_per_session 256',
  'tool claude model sonnet',
  'tool qwen model qwen3-coder',
  'profile review read-only true',
  'profile review timeout-ms 300000',
];

function checkShared(text) {
  expect(checkDocument(text, policy)).toEqual([]);
  const g = parse(text);
  expect(named(g)).toEqual(['review-policy']);
  expect(g.roots).toHaveLength(3);
  const [policyHandle, review, audit] = g.roots;
  expect(g.nodes[policyHandle].values.map((h) => edges(g, h))).toEqual([
    ['read-only', 'true'],
    ['timeout-ms', '300000'],
  ]);
  for (const [h, profile] of [
    [review, 'review'],
    [audit, 'audit'],
  ]) {
    expect(edges(g, h)).toEqual(['profile', profile, 'uses', 'review-policy']);
    expect(g.nodes[h].values[3]).toBe(policyHandle);
  }
}

test('agent-commander settings, overlay, CLI and policy have exactly the documented edges', () => {
  const snippets = [...examples(read('examples/references/README.md'))];
  const files = ['global', 'trial', 'once', 'shared'];
  expect(snippets.map((s) => s.source.trimEnd())).toEqual(
    files.map((f) => source(f).trimEnd())
  );
  checkStatements(source('global'), globalSettings);
  checkStatements(source('trial'), [
    'defaults timeout-ms 120000',
    'tool codex connector app-server',
    'tool codex transport stdio',
    'tool pi connector rpc',
    'tool pi transport stdio',
  ]);
  checkStatements(source('once'), ['defaults timeout-ms 60000']);
  checkShared(source('shared'));
  const combined = files
    .slice(0, 3)
    .map((f) => source('negative/' + f))
    .join('\n');
  expect(checkDocument(combined).map((d) => d.id)).toEqual([
    'defaults',
    'tools',
    'codex',
    'defaults',
  ]);
});

test('Quick Starts and inventory show reuse without assigning outer IDs', () => {
  const inventory = read('examples/inventory.lino');
  checkStatements(inventory, [
    'inventory first implementations js',
    'inventory second implementations rust',
  ]);
  const g = parse(inventory);
  expect(g.nodes[g.roots[0]].values[2]).toBe(g.nodes[g.roots[1]].values[2]);
  for (const path of ['README.md', 'README.ru.md']) {
    const [ordinary, group, paths, shared, records] = examples(read(path));
    checkStatements(
      ordinary.source,
      [1, 2, 3, 5, 7, 8].map((i) => globalSettings[i])
    );
    expect(anonymousRoots(group.source)).toEqual([
      [
        ['timeout-ms', '60000'],
        ['json', 'true'],
      ],
    ]);
    checkPaths(paths.source);
    checkShared(shared.source);
    expect(records.source).toBe(inventory);
  }
});

test('check every introductory fence independently and pin intentional IDs and negative examples', () => {
  const packages = [
    '',
    'js/',
    'rust/links-notation/',
    'cpp/',
    'csharp/',
    'go/',
    'java/',
    'kotlin/',
    'php/',
    'python/',
    'swift/',
  ];
  const paths = packages.flatMap((p) => [p + 'README.md', p + 'README.ru.md']);
  for (const path of paths.slice(2)) {
    const [first] = examples(read(path));
    checkStatements(first.source, [
      'defaults timeout-ms 60000',
      'defaults json true',
    ]);
  }
  const result = spawnSync(
    'node',
    [
      'js/bin/lino-check.js',
      '--json',
      '--config',
      'js/lino-docs.json',
      '--markdown',
      ...paths,
      'docs/checking-documents.md',
    ],
    { cwd: root, encoding: 'utf8' }
  );
  expect(result.status).toBe(1);
  const docs = JSON.parse(result.stdout);
  const guide = docs.pop();
  expect(guide.diagnostics.map((d) => [d.rule, d.id])).toEqual([
    ...['defaults', 'inventory', 'first', 'implementations', 'second'].map(
      (id) => ['unused-definition', id]
    ),
    ['duplicate-definition', 'implementations'],
    ['unused-definition', 'root'],
  ]);
  for (const { file, diagnostics } of docs) {
    // The indented ID example demonstrates an external database lookup.
    for (const d of diagnostics.filter(
      (d) => d.rule.endsWith('definition') || d.severity === 'error'
    )) {
      expect([d.rule, d.id], file).toEqual(['unused-definition', '3']);
      expect(read(file)).toContain('ID `3`');
    }
  }
});

// Expand only anonymous nodes. Repeated decoded leaves stay visible on each path.
function anonymousRoots(text) {
  expect(checkDocument(text, policy)).toEqual([]);
  const graph = parse(text);
  expect(named(graph)).toEqual([]);
  const expand = (h) => graph.nodes[h].id ?? graph.nodes[h].values.map(expand);
  return graph.roots.map(expand);
}

function checkPaths(text) {
  const root = ['languages'];
  const en = [root, ['language', 'en']];
  const ru = [root, ['language', 'ru']];
  const order = ['word-order', 'SVO'];
  expect(anonymousRoots(text)).toEqual([
    root,
    en,
    [en, order],
    ru,
    [ru, order],
  ]);
  const g = parse(text);
  const last = (i) => g.nodes[g.nodes[g.roots[i]].values[1]].values[1];
  expect(last(2)).toBe(last(4));
  expect(g.nodes[last(2)].id).toBe('SVO');
}

test('consumer styles preserve groups, repeated paths, quoted values and type identities', () => {
  const snippets = [...examples(read('examples/styles/README.md'))].map(
    (s) => s.source
  );
  const files = [
    'rules',
    'fields',
    'schema',
    'languages',
    'messages',
    'icons',
    'types',
  ];
  expect(snippets).toEqual(
    files.map((f) => read('examples/styles/' + f + '.lino'))
  );
  const [rules, fields, schema, languages, messages, icons, types] = snippets;
  expect(anonymousRoots(rules)).toEqual([
    ['rule', 'install $packageName npm package', 'npm install $packageName'],
    ['rule', 'install $packageName globally', 'npm install -g $packageName'],
  ]);
  expect(anonymousRoots(fields)).toEqual([
    ['example', ['expression', '2 + 3'], ['category', 'arithmetic']],
  ]);
  expect(anonymousRoots(schema)).toEqual([
    [
      ['type', 'object'],
      ['properties', ['verdict', ['type', 'string']]],
      ['required', ['verdict']],
      ['additionalProperties', 'false'],
    ],
  ]);
  checkPaths(languages);
  const en = ['en'];
  const items = [en, ['items']];
  expect(anonymousRoots(messages)).toEqual([
    en,
    items,
    [items, ['one', '{{count}} item']],
    [items, ['other', '{{count}} items']],
  ]);
  expect(anonymousRoots(icons)).toEqual([
    ['icons'],
    [['icons'], ['brand:github']],
    [['icons'], ['lucide:star']],
  ]);
  expect(checkDocument(types, policy)).toEqual([]);
  const g = parse(types);
  const [type, user] = g.roots;
  expect(g.roots).toHaveLength(2);
  expect(named(g)).toEqual(['type', 'user']);
  expect(g.nodes[type].values).toEqual([type, type]);
  expect(g.nodes[user].values).toEqual([type, user]);
});

test('grammar syntax demonstrations parse and configuration statements stay anonymous', () => {
  const snippets = [...examples(read('docs/grammar/GRAMMAR.md'))];
  for (const { source } of snippets) {
    // Syntax demonstrations intentionally define names without external uses.
    expect(
      checkDocument(source, policy).filter((d) => d.severity === 'error')
    ).toEqual([]);
  }
  expect(anonymousRoots(snippets.at(-1).source)).toEqual([
    ['database', 'host', 'localhost'],
    ['database', 'port', '5432'],
    ['database', 'name', 'myapp'],
    ['server', 'port', '8080'],
    ['server', 'ssl-enabled', 'true'],
    ['server', 'ssl-cert', '/path/to/cert.pem'],
  ]);
});
