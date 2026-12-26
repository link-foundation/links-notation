// Run after survey.sh. Sample each distinct public repository, without
// executing downstream code or publishing a copy of downstream data.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  checkDocument,
  Parser,
  resolveReferences,
} from '../../js/src/index.js';

const read = (file) => readFileSync('ci-logs/' + file, 'utf8');
const inventory = [],
  samples = [],
  counts = new Map();
for (const org of ['linksplatform', 'link-foundation', 'link-assistant']) {
  for (const row of read(org + '.tsv')
    .trim()
    .split('\n')) {
    const [repo] = row.split('\t');
    const tree = JSON.parse(read('trees/' + repo.replace('/', '-') + '.json'));
    if (tree.truncated || !tree.files) throw Error(repo);
    inventory.push([repo, tree.sha, tree.files.length]);
    if (repo === 'link-foundation/links-notation') continue;
    const seen = new Set();
    for (const { path, sha, size } of tree.files) {
      if (seen.size >= 8) break;
      if (
        !size ||
        size > 65536 ||
        seen.has(sha) ||
        /^(dev\/log|docs\/case-studies|vendor)\//.test(path)
      )
        continue;
      seen.add(sha);
      const cache = 'ci-logs/' + sha + '.lino';
      if (!existsSync(cache)) {
        const blob = execFileSync('gh', [
          'api',
          'repos/' + repo + '/git/blobs/' + sha,
          '--jq',
          '.content',
        ]);
        writeFileSync(cache, Buffer.from(blob.toString(), 'base64'));
      }
      let result;
      try {
        const source = readFileSync(cache, 'utf8');
        const findings = checkDocument(source);
        let duplicate = false;
        try {
          resolveReferences(new Parser().parse(source));
        } catch (e) {
          if (!e.message.includes('Multiple definitions')) throw e;
          duplicate = true;
        }
        if (
          findings.some((d) => d.rule === 'duplicate-definition') !== duplicate
        ) {
          throw Error('Resolver disagreement in ' + repo + '/' + path);
        }
        result = findings.map(
          (d) =>
            d.rule + '@' + d.start.line + (d.first ? '/' + d.first.line : ''),
        );
      } catch (e) {
        if (!e.message.includes('Parse error') && e.name !== 'ParseError')
          throw e;
        result = ['syntax@' + (e.line ?? '?')];
      }
      for (const rule of new Set(result.map((item) => item.split('@')[0]))) {
        counts.set(rule, (counts.get(rule) ?? 0) + 1);
      }
      samples.push([repo, path, sha, result.length, ...result.slice(0, 5)]);
    }
  }
}
for (const [file, rows] of Object.entries({ inventory, samples })) {
  writeFileSync(
    'dev/log/issues/519/pulls/520/' + file + '.tsv',
    rows.map((row) => row.join('\t')).join('\n') + '\n',
  );
}
console.log(
  inventory.length,
  'repositories,',
  samples.length,
  'samples',
  Object.fromEntries(counts),
);
