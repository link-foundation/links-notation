// Verify the positive selections against the linked consumer revisions.
// This optional online check never evaluates any source from the consumers.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { examples } from '../../js/bin/markdown.js';

const gallery = readFileSync('examples/styles/README.md', 'utf8');
const links = [
  ...gallery.matchAll(
    /^\[(\w+)\]: https:\/\/github\.com\/([\w-]+)\/([\w-]+)\/blob\/([a-f0-9]{40})\/(.+)$/gm,
  ),
];
const snippets = [...examples(gallery)];
assert.equal(links.length, snippets.length);
for (const [i, [, name, owner, repo, sha, path]] of links.entries()) {
  const original = execFileSync(
    'gh',
    [
      'api',
      'repos/' + owner + '/' + repo + '/contents/' + path + '?ref=' + sha,
      '-H',
      'Accept: application/vnd.github.raw+json',
    ],
    { encoding: 'utf8' },
  );
  const sample = snippets[i].source.trimEnd();
  if (name === 'calculator') {
    // The record keeps the expression and category, omitting the description
    // and outer parentheses. Both are present in the linked multi-record file.
    assert.equal(
      sample,
      original
        .split('\n')[0]
        .slice(1, -1)
        .replace(' (description "Simple addition")', ''),
    );
  } else {
    // Selections keep the original lines and indentation in order.
    let cursor = 0;
    const lines = original.split(/\r?\n/);
    for (const row of sample.split('\n')) {
      const found = lines.indexOf(row, cursor);
      assert.notEqual(found, -1, name + ' missing ' + row);
      cursor = found + 1;
    }
  }
  console.log(owner + '/' + repo, path);
}
