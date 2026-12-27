// Read candidate examples around findings on the audited revision, locally.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
for (const file of readdirSync('ci-logs/survey').filter((f) =>
  f.endsWith('.tsv'),
)) {
  for (const row of readFileSync('ci-logs/survey/' + file, 'utf8')
    .trim()
    .split('\n')) {
    const [repo] = row.split('\t');
    const data = JSON.parse(
      readFileSync('ci-logs/audit/' + repo.replace('/', '-') + '.json'),
    );
    for (const { head, results } of Object.values(data)) {
      for (const { path, findings } of results) {
        if (
          !findings.length ||
          !path.endsWith('.md') ||
          repo === 'link-foundation/links-notation'
        )
          continue;
        const line = Number(findings[0].split('@')[1]);
        const [owner, name] = repo.split('/');
        const query =
          'query{repository(owner:"' +
          owner +
          '",name:"' +
          name +
          '"){object(expression:' +
          JSON.stringify(head + ':' + path) +
          '){... on Blob{text}}}}';
        const source = execFileSync(
          'gh',
          [
            'api',
            'graphql',
            '-f',
            'query=' + query,
            '--jq',
            '.data.repository.object.text',
          ],
          { encoding: 'utf8', maxBuffer: 4194304 },
        );
        console.log(repo, path, line);
        console.log(
          source
            .split('\n')
            .slice(Math.max(0, line - 9), line + 6)
            .map((s) => s.slice(0, 150))
            .join('\n'),
        );
      }
    }
  }
}
