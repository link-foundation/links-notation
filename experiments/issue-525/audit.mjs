// Public source only. Never execute consumers or rewrite stored data.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
} from 'node:fs';
import { checkDocument } from '../../js/dist/index.js';
import { examples } from '../../js/bin/markdown.js';

const dir = 'ci-logs/survey/';
const cache = 'ci-logs/audit/';
mkdirSync(cache, { recursive: true });
const read = (file) => readFileSync(file, 'utf8');
const owners = readdirSync(dir).filter((file) => file.endsWith('.tsv'));
const repos = owners
  .flatMap((file) =>
    read(dir + file)
      .trim()
      .split('\n')
      .map((row) => row.split('\t')[0]),
  )
  .sort();
const key = (repo) => repo.replace('/', '-') + '.json';
const tree = (repo) =>
  existsSync(dir + key(repo)) ? JSON.parse(read(dir + key(repo))) : null;
const hits = new Map();
for (const file of readdirSync('ci-logs/hits')) {
  for (const [repo, path] of JSON.parse(read('ci-logs/hits/' + file) || '[]')) {
    if (!hits.has(repo)) hits.set(repo, new Set());
    hits.get(repo).add(path);
  }
}

// Revisit previous manifest and example hits on the current default branches.
for (const list of ['manifest-hits', 'samples']) {
  for (const row of read('dev/log/issues/519/pulls/520/' + list + '.tsv')
    .trim()
    .split('\n')) {
    const [repo, path] = row.split('\t');
    if (!hits.has(repo)) hits.set(repo, new Set());
    hits.get(repo).add(path);
  }
}

const common = [
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'package.json',
  'js/package.json',
  'Cargo.toml',
  'rust/Cargo.toml',
  'pyproject.toml',
  'go.mod',
  'composer.json',
  'pom.xml',
  'web/package.json',
  'js/client/package.json',
  'js/server/package.json',
];
const extension = /\.(lino|linksnotation)$/i;
const relevant =
  /\blino\b|links[-_ .]?notation|(?:parse|format|to|from|serialize)Lino/i;
const rules = { 'unused-definition': 'warning' };
function analyze(path, blob) {
  const { oid, text } = blob;
  const md = /\.mdx?$/i.test(path);
  const example = extension.test(path);
  const matches =
    text
      ?.split(/\r?\n/)
      .map((s, i) => (relevant.test(s) ? i + 1 : 0))
      .filter(Boolean) ?? [];
  if (!example && !matches.length && !relevant.test(path)) return;
  const snippets = example
    ? [{ source: text, line: 1 }]
    : md && text
      ? [...examples(text)]
      : [];
  const findings = [];
  for (const { source, line } of snippets) {
    try {
      for (const d of checkDocument(source, { rules })) {
        if (d.rule.endsWith('definition'))
          findings.push(d.rule + '@' + (line + d.start.line - 1));
      }
    } catch {
      findings.push('syntax@' + line);
    }
  }
  return {
    path,
    oid,
    lines: matches.slice(0, 3),
    snippets: snippets.length,
    findings: findings.slice(0, 5),
  };
}

function scan(batch, plans) {
  const query = batch.map((repo, i) => {
    const [owner, name] = repo.split('/');
    const fields = plans[i].map(
      (path, j) =>
        'b' +
        j +
        ':object(expression:' +
        JSON.stringify('HEAD:' + path) +
        '){... on Blob{oid text}}',
    );
    return (
      'r' +
      i +
      ':repository(owner:"' +
      owner +
      '",name:"' +
      name +
      '"){head:object(expression:"HEAD"){oid} ' +
      fields.join(' ') +
      '}'
    );
  });
  const { data } = JSON.parse(
    execFileSync(
      'gh',
      ['api', 'graphql', '-f', 'query=query{' + query.join(' ') + '}'],
      { maxBuffer: 12 * 1024 * 1024 },
    ),
  );
  for (const [i, repo] of batch.entries()) {
    const info = data['r' + i];
    const results = [];
    for (const [j, path] of plans[i].entries()) {
      const blob = info['b' + j];
      if (!blob?.text) continue;
      const entry = analyze(path, blob);
      if (entry) results.push(entry);
    }
    const file = cache + key(repo);
    const old = existsSync(file) ? JSON.parse(read(file)) : {};
    const previous = old[mode] ?? { checked: [], results: [] };
    const checked = plans[i].filter((_, j) => info['b' + j]?.text);
    writeFileSync(
      file,
      JSON.stringify({
        ...old,
        [mode]: {
          head: info.head?.oid,
          checked: previous.checked.concat(checked),
          results: previous.results.concat(results),
        },
      }),
    );
  }
}

const mode = process.argv[2] ?? 'common';
const plans = new Map();
for (const repo of repos) {
  const file = cache + key(repo);
  if (mode !== 'fixtures' && existsSync(file) && JSON.parse(read(file))[mode])
    continue;
  if (mode === 'common') {
    plans.set(repo, common);
    continue;
  }
  const candidates =
    tree(repo)
      ?.paths.filter(([path, size]) => size > 0 && size <= 65536)
      .map(([p]) => p) ?? [];
  const paths = [...new Set([...candidates, ...(hits.get(repo) ?? [])])].filter(
    (p) =>
      !common.includes(p) &&
      !/(^|\/)(dev\/log|case-studies|vendor|node_modules|changelog.d|\.changeset|translations)\/|\.lock$|lock.json$/i.test(
        p,
      ),
  );
  if (mode === 'fixtures') {
    const checked = Object.values(JSON.parse(read(file))).flatMap(
      (x) => x.checked,
    );
    const pending = paths.filter(
      (p) =>
        extension.test(p) &&
        /(?:^|\/)(example|config|tutorial|template|fixture|guide|test)/i.test(
          p,
        ) &&
        !checked.includes(p),
    );
    if (pending.length) plans.set(repo, pending);
    continue;
  }
  const selected = new Set(
    paths
      .filter((p) =>
        /^(?:.*\/)?(?:package\.json|Cargo\.toml|pyproject\.toml|composer\.json|pom\.xml|.*\.csproj)$/.test(
          p,
        ),
      )
      .slice(0, 5),
  );
  for (const pattern of [
    /\.mdx?$/i,
    /\.ya?ml$/i,
    /example|tutorial|guide/i,
    /template|AGENTS|CLAUDE/i,
    /fixture|test/i,
    /config|setting/i,
    /generat|serializ|format|writer/i,
    /parser|adapter|loader|reader|src\//i,
    /lino|notation/i,
    extension,
  ]) {
    for (const p of paths.filter((p) => pattern.test(p)).slice(0, 5))
      selected.add(p);
  }
  if (selected.size) plans.set(repo, [...selected]);
}
const pending = [...plans.keys()];
const step = mode === 'common' ? 6 : mode === 'fixtures' ? 1 : 2;
for (let i = 0; i < pending.length; i += step) {
  const batch = pending.slice(i, i + step);
  console.log(i, batch[0]);
  try {
    const count = Math.max(...batch.map((repo) => plans.get(repo).length));
    for (let j = 0; j < count; j += 30)
      scan(
        batch,
        batch.map((repo) => plans.get(repo).slice(j, j + 30)),
      );
  } catch (error) {
    console.error('Failed', batch, error.status);
    if (error.stderr?.toString().includes('429')) break;
  }
}
