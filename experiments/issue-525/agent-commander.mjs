// Compare checked-in fixtures to the public proposal before and after its edit.
import { execFileSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { examples } from '../../js/bin/markdown.js';
const query = `query($endCursor:String){
 repository(owner:"link-assistant",name:"agent-commander"){
  issue(number:103){
   userContentEdits(first:50,after:$endCursor){
    pageInfo {hasNextPage endCursor}
    nodes {editedAt diff}
   }
  }
 }
}`;
const pages = JSON.parse(
  execFileSync('gh', [
    'api',
    'graphql',
    '--paginate',
    '--slurp',
    '-f',
    'query=' + query,
  ]),
);
const history = pages.flatMap(
  (p) => p.data.repository.issue.userContentEdits.nodes,
);
for (const [prefix, edition] of [
  ['negative/', '2026-12-27T21:26:49Z'],
  ['', '2026-12-27T21:39:07Z'],
]) {
  const inputs = [
    ...examples(history.find((edit) => edit.editedAt === edition).diff),
  ];
  assert.equal(inputs.length, 3);
  for (const [i, name] of ['global', 'trial', 'once'].entries()) {
    const path = 'examples/references/' + prefix + name + '.lino';
    assert.equal(
      inputs[i].source.trimEnd(),
      readFileSync(path, 'utf8').trimEnd(),
    );
    console.log(edition, path);
  }
}
