#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { checkDocument } from '../dist/index.js';
import { examples } from './markdown.js';

function checkSnippet(snippet, options) {
  const position = (p) => ({
    ...p,
    offset: p.offset + snippet.offset,
    line: p.line + snippet.line - 1,
    column: p.column + (p.line === 1 ? snippet.column - 1 : 0),
  });
  try {
    return checkDocument(snippet.source, options).map((d) => ({
      ...d,
      start: position(d.start),
      ...(d.first && { first: position(d.first) }),
    }));
  } catch (error) {
    return [
      {
        rule: 'syntax',
        severity: 'error',
        message: error.message,
        start: position(
          error.location?.start ?? { line: 1, column: 1, offset: 0 }
        ),
      },
    ];
  }
}

function main() {
  const { values, positionals: files } = parseArgs({
    options: {
      markdown: { type: 'boolean' },
      scope: { type: 'boolean' },
      config: { type: 'string' },
      rule: { type: 'string', multiple: true },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
    allowPositionals: true,
  });
  if (values.help) {
    console.log(
      'Usage: lino-check [--json] [--scope | --markdown] [--config FILE] [--rule NAME=warning|info|error|ignored] [FILE ...]\nUse - or omit files to read stdin.\n--scope shares reference uses across the files for unused-definition.\n--markdown checks independent lino fences and quoted --config-lino arguments.'
    );
    return;
  }
  if (values.scope && values.markdown)
    throw Error('Markdown examples must be checked independently');
  const config =
    values.config === undefined
      ? {}
      : JSON.parse(readFileSync(values.config, 'utf8'));
  if (
    !config ||
    typeof config !== 'object' ||
    Array.isArray(config) ||
    Object.keys(config).some((key) => key !== 'rules' && key !== 'publicIds')
  )
    throw Error('Expected a config object with rules and optional publicIds');
  checkDocument('', config);
  const rules = { ...config.rules };
  for (const pair of values.rule ?? []) {
    const [name, level, extra] = pair.split('=');
    if (!name || !level || extra !== undefined)
      throw Error('Expected --rule NAME=LEVEL');
    Object.defineProperty(rules, name, {
      value: level,
      enumerable: true,
      configurable: true,
    });
  }
  checkDocument('', { rules });
  const results = [];
  const used = values.scope ? new Set() : null;
  const onReference = used ? (id) => used.add(id) : undefined;
  if (!files.length) files.push('-');
  let status = 0;
  for (const file of files) {
    let source;
    try {
      source = readFileSync(file === '-' ? 0 : file, 'utf8');
    } catch (error) {
      status = 2;
      results.push({
        file,
        diagnostics: [
          {
            rule: 'io',
            severity: 'error',
            start: { line: 1, column: 1, offset: 0 },
            message: error.message,
          },
        ],
      });
      continue;
    }
    const snippets = values.markdown
      ? examples(source)
      : [{ source, line: 1, column: 1, offset: 0 }];
    const diagnostics = [];
    for (const snippet of snippets) {
      for (const d of checkSnippet(snippet, {
        rules,
        publicIds: config.publicIds,
        onReference,
      }))
        diagnostics.push(d);
    }
    results.push({ file, diagnostics });
  }
  for (const result of results) {
    if (used) {
      result.diagnostics = result.diagnostics.filter(
        (d) => d.rule !== 'unused-definition' || !used.has(d.id)
      );
    }
    const { file, diagnostics } = result;
    for (const d of diagnostics) {
      if (d.severity === 'error') status = Math.max(status, 1);
      if (values.json) continue;
      const id = d.id == null ? '' : ' ' + JSON.stringify(d.id);
      const first = d.first
        ? ` (first at ${d.first.line}:${d.first.column})`
        : '';
      console.log(
        `${file}:${d.start.line}:${d.start.column} ${d.severity} ${d.rule}${id}${first} ${d.message}`
      );
    }
  }
  if (values.json) console.log(JSON.stringify(results));
  process.exitCode = status;
}
try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
