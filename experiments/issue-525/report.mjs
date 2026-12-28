// Write a review queue. No downstream CI result can be inferred from a scan.
import { readFileSync, readdirSync } from 'node:fs';
const read = (path) => readFileSync(path, 'utf8');
const dir = 'ci-logs/survey/';
const followups = new Map(
  read('dev/log/issues/519/pulls/520/reports.txt')
    .trim()
    .split('\n')
    .map((url) => [url.split('/').slice(3, 5).join('/'), url]),
);
followups.set(
  'link-assistant/agent-commander',
  'https://github.com/link-assistant/agent-commander/issues/103',
);
const repos = readdirSync(dir)
  .filter((f) => f.endsWith('.tsv'))
  .flatMap((f) =>
    read(dir + f)
      .trim()
      .split('\n')
      .map((row) => row.split('\t')[0]),
  )
  .sort();
console.log(
  [
    'owner/repository',
    'revision',
    'LiNo files',
    'text files checked',
    'snippets',
    'files flagged',
    'status',
    'example paths and evidence',
    'follow-up',
  ].join('\t'),
);
for (const repo of repos) {
  const key = repo.replace('/', '-') + '.json';
  const { common, ...rest } = JSON.parse(read('ci-logs/audit/' + key));
  const head = common.head;
  const tree = head ? JSON.parse(read(dir + key)) : { paths: [] };
  if (tree.truncated) throw Error('Incomplete tree for ' + repo);
  const documents = tree.paths.filter(([path]) =>
    /\.(lino|linksnotation)$/i.test(path),
  );
  const scans = [common, ...Object.values(rest)];
  const checked = scans.flatMap((s) => s.checked);
  const files = scans.flatMap((s) => s.results);
  const snippets = files.reduce((n, f) => n + f.snippets, 0);
  const flags = files.filter((f) => f.findings.length);
  const status = !head
    ? 'empty'
    : repo === 'link-foundation/links-notation'
      ? 'local regression'
      : flags.length
        ? 'review findings'
        : snippets
          ? 'review interpretation'
          : files.length || tree.paths.length || followups.has(repo)
            ? 'verify scope'
            : 'no signal';
  const evidence = new Set();
  for (const group of [
    flags,
    files.filter((f) => f.snippets),
    common.results,
    files,
  ]) {
    for (const f of group.slice(0, 3)) {
      evidence.add(
        f.path +
          (f.findings.length
            ? ' ' + f.findings.slice(0, 2).join(',')
            : f.lines.length
              ? '@' + f.lines[0]
              : ''),
      );
    }
  }
  if (!snippets && tree.paths.length)
    evidence.add((documents[0] ?? tree.paths[0])[0] + ' (path)');
  const revisions = [
    ...new Set([tree.sha, ...scans.map((s) => s.head)].filter(Boolean)),
  ];
  console.log(
    [
      repo,
      revisions.join(',') || '-',
      documents.length,
      checked.length,
      snippets,
      flags.length,
      status,
      [...evidence].join(' | ') || '-',
      followups.get(repo) ?? 'link-foundation/links-notation#526',
    ]
      .map((x) => String(x).replace(/[\t\r\n]/g, ' '))
      .join('\t'),
  );
}
