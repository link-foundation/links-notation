// GitHub limits recursive trees. Retry truncated listings by subtree.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = 'ci-logs/trees/';
for (const file of readdirSync(dir)) {
  const tree = JSON.parse(readFileSync(dir + file));
  if (!tree.truncated) continue;
  const repo = file
    .replace(/^(link-assistant|link-foundation|linksplatform)-/, '$1/')
    .slice(0, -5);
  const files = [];
  function walk(sha, prefix, recurse) {
    const data = JSON.parse(
      execFileSync(
        'gh',
        [
          'api',
          `repos/${repo}/git/trees/${sha}${recurse ? '?recursive=1' : ''}`,
          '--jq',
          '{truncated,items:[.tree[] | select(.type=="tree" or (.path|test("(?i)\\\\.(lino|linksnotation)$"))) | {path,size,sha,type}]}',
        ],
        { maxBuffer: 16777216 },
      ),
    );
    if (data.truncated) return walk(sha, prefix, false);
    for (const entry of data.items) {
      if (entry.type === 'tree') {
        if (!recurse) walk(entry.sha, prefix + entry.path + '/', true);
      } else files.push({ ...entry, path: prefix + entry.path });
    }
  }
  console.log(repo);
  walk(tree.sha, '', false);
  writeFileSync(
    dir + file,
    JSON.stringify({ sha: tree.sha, files, truncated: false }),
  );
}
