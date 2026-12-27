import { expect, test } from 'bun:test';
import * as lino from '../src/index.js';

const inventory = `inventory:
  first:
    implementations: js
  second:
    implementations: rust`;

test('reports both global definition sites without changing parsing or resolution', () => {
  const links = new lino.Parser().parse(inventory);
  expect(() => lino.resolveReferences(links)).toThrow(
    'Multiple definitions of "implementations"'
  );
  const reports = lino.checkDocument(inventory);
  expect(reports).toHaveLength(1);
  expect(reports[0]).toMatchObject({
    rule: 'duplicate-definition',
    severity: 'warning',
    id: 'implementations',
    start: { line: 5, column: 5 },
    first: { line: 3, column: 5 },
  });
  expect(reports[0].message).toContain('drop the colon');
  const fixed = inventory.replaceAll('implementations:', 'implementations');
  expect(lino.checkDocument(fixed)).toEqual([]);
  const graph = lino.resolveReferences(new lino.Parser().parse(fixed));
  for (const name of ['first', 'second']) {
    const [link] = graph.nodes[graph.byId.get(name)].values;
    expect(graph.nodes[link].values[0]).toBe(graph.byId.get('implementations'));
  }
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const fixture = fileURLToPath(
  import.meta.resolve('../../parity/diagnostics.tsv')
);
const at = (p) => p.line + ':' + p.column;
test('shared document diagnostics and resolver agree', () => {
  for (const row of readFileSync(fixture, 'utf8').trimEnd().split('\n')) {
    const [name, raw, expected] = row.split('\t');
    const source = raw.replaceAll('\\n', '\n').replaceAll('\\r', '\r');
    const reports = lino.checkDocument(source, { rules: docsRules });
    expect(
      reports
        .map(
          (d) => d.rule + '@' + at(d.start) + (d.first ? '/' + at(d.first) : '')
        )
        .join(',') || '-',
      name
    ).toBe(expected);
    const resolve = () =>
      lino.resolveReferences(new lino.Parser().parse(source));
    if (expected.includes('duplicate-definition'))
      expect(resolve).toThrow('Multiple definitions');
    else expect(resolve).not.toThrow();
    for (const d of reports) {
      expect(d.severity).toBe('warning');
      const rules = { ...docsRules, [d.rule]: 'ignored' };
      expect(
        lino
          .checkDocument(source, { rules })
          .some((other) => other.rule === d.rule)
      ).toBe(false);
    }
  }
});
test('distinguishes leaf groups from indented definitions and retains token spans', () => {
  expect(lino.checkDocument('(x:)\n  a\nx: b')).toEqual([]);
  const [d] = lino.checkDocument("root:\n  ('x':)\n    a\nx: b", {
    rules: { 'duplicate-definition': 'info' },
  });
  expect(d).toMatchObject({
    severity: 'info',
    id: 'x',
    first: { offset: 9, length: 3 },
    length: 1,
  });
  expect(() => lino.checkDocument('(')).toThrow();
  expect(() => lino.checkDocument('', { rules: { typo: 'error' } })).toThrow();
});

const cli = fileURLToPath(import.meta.resolve('../bin/lino-check.js'));
const run = (args, input = inventory) =>
  spawnSync('node', [cli, ...args], { input, encoding: 'utf8' });
test('lino-check supports stdin, JSON, files, repository rules and CI failure modes', () => {
  const text = run([]);
  expect(text.status).toBe(0);
  expect(text.stdout).toContain(
    '-:5:5 warning duplicate-definition "implementations" (first at 3:5)'
  );
  const config = fileURLToPath(import.meta.resolve('./fixtures/check.json'));
  const strict = run(['--json', '--config', config, '-']);
  expect(strict.status).toBe(1);
  expect(JSON.parse(strict.stdout)[0].diagnostics[0].severity).toBe('error');
  expect(
    run(['--config', config, '--rule', 'duplicate-definition=ignored']).stdout
  ).toBe('');
  expect(run(['--rule', 'duplicate-definition=maybe']).status).toBe(2);
  expect(run(['missing.lino']).status).toBe(2);
  const example = fileURLToPath(
    import.meta.resolve('../../examples/inventory.lino')
  );
  const result = run(['--json', example, example, '-'], '(');
  expect(result.status).toBe(1);
  expect(
    JSON.parse(result.stdout).map((r) => r.diagnostics.map((d) => d.rule))
  ).toEqual([[], [], ['syntax']]);
});

const docsRules = { 'unused-definition': 'warning' };
const exampleDir = fileURLToPath(
  import.meta.resolve('../../examples/references/')
);
const exampleSource = (file) =>
  readFileSync(exampleDir + file + '.lino', 'utf8');
test('agent-commander #103 layers parse and resolve but define unused IDs', () => {
  for (const [file, ids] of [
    [
      'global',
      ['defaults', 'tools', 'codex', 'claude', 'qwen', 'profiles', 'review'],
    ],
    ['trial', ['defaults', 'tools', 'codex', 'pi']],
    ['once', ['defaults']],
  ]) {
    const source = exampleSource('negative/' + file);
    const graph = lino.resolveReferences(new lino.Parser().parse(source));
    expect(graph.nodes.filter((n) => n.id !== null && n.defined)).toHaveLength(
      ids.length
    );
    expect(lino.checkDocument(source)).toEqual([]);
    const reports = lino.checkDocument(source, { rules: docsRules });
    expect(reports.map((d) => d.id)).toEqual(ids);
    expect(reports[0]).toMatchObject({
      rule: 'unused-definition',
      severity: 'warning',
      start: { line: file === 'global' ? 2 : 1, column: 1 },
    });
    expect(reports[0].message).toContain('defaults timeout-ms 60000');
  }
});

test('public IDs and cross-file uses require explicit scope', () => {
  const config = fileURLToPath(import.meta.resolve('./fixtures/public.json'));
  const args = ['--json', '--config', config];
  const definition = exampleDir + 'negative/once.lino';
  const ref = 'read "defaults"';
  expect(run([...args, definition, '-'], ref).status).toBe(1);
  expect(run([...args, '--scope', definition, '-'], ref).status).toBe(0);
  expect(run([...args, '--scope', '-', definition], ref).status).toBe(0);
  expect(
    run([...args, '--scope', definition, '-'], 'read "defaults:"').status
  ).toBe(1);
  const result = run(args, "'public root': x\nexternal: y\n'local': z");
  expect(result.status).toBe(1);
  expect(JSON.parse(result.stdout)[0].diagnostics).toMatchObject([
    {
      id: 'local',
      rule: 'unused-definition',
      severity: 'error',
      start: { line: 3, column: 1 },
      length: 7,
    },
  ]);
  expect(
    run([...args, '--rule', 'unused-definition=ignored'], 'example: value')
      .status
  ).toBe(0);
  expect(() => lino.checkDocument('', { publicIds: 'abc' })).toThrow();
});

test('Markdown examples keep independent scopes and source positions', () => {
  const md = [
    '```lino',
    'a: value',
    '```',
    '```lino',
    'read a',
    '```',
    '```sh',
    "start-agent --config-lino 'defaults: (timeout-ms 60000)'",
    '```',
    '~~~lino',
    'x: a',
    "'x': b",
    '~~~',
  ].join('\r\n');
  const args = ['--markdown', '--json', '--rule', 'unused-definition=error'];
  const result = run(args, md);
  expect(result.status).toBe(1);
  const [{ diagnostics }] = JSON.parse(result.stdout);
  expect(
    diagnostics.map((d) => [d.rule, d.start.line, d.start.column])
  ).toEqual([
    ['unused-definition', 2, 1],
    ['unused-definition', 8, 28],
    ['unused-definition', 11, 1],
    ['duplicate-definition', 12, 1],
  ]);
  expect(diagnostics[1].start.offset).toBe(md.indexOf('defaults'));
  expect(diagnostics[3].first.line).toBe(11);
  expect(run([...args, '--scope'], md).status).toBe(2);
});
