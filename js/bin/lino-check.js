#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { checkDocument } from '../dist/index.js';

function main() {
  const { values, positionals: files } = parseArgs({
    options: {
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
      'Usage: lino-check [--json] [--scope] [--config FILE] [--rule NAME=warning|info|error|ignored] [FILE ...]\nUse - or omit files to read stdin.\n--scope shares reference uses across the files for unused-definition.'
    );
    return;
  }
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
    let diagnostics;
    try {
      source = readFileSync(file === '-' ? 0 : file, 'utf8');
      diagnostics = checkDocument(source, {
        rules,
        publicIds: config.publicIds,
        onReference,
      });
    } catch (error) {
      status = Math.max(status, source === undefined ? 2 : 1);
      diagnostics = [
        {
          rule: source === undefined ? 'io' : 'syntax',
          severity: 'error',
          start: error.location?.start ?? { line: 1, column: 1, offset: 0 },
          message: error.message,
        },
      ];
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
