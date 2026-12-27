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
    const [ordinary, shared, records] = examples(read(path));
    checkStatements(
      ordinary.source,
      [1, 2, 3, 5, 7, 8].map((i) => globalSettings[i])
    );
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
