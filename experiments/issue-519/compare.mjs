// Exercise the boundary between empty definitions, paths and indented values.
import assert from 'node:assert/strict';
import {
  checkDocument,
  Parser,
  resolveReferences,
} from '../../js/src/index.js';

const parser = new Parser();
const forms = [
  'x',
  'x:',
  'x: v',
  'x v',
  "'x': v",
  '(x:)',
  '(x: v)',
  '((x:))',
  'parent:',
  'parent: x',
  'parent: (x:)',
  'parent: (x: v)',
  'parent',
];
let cases = 0;
for (const head of forms) {
  for (const middle of forms) {
    for (const end of ['x:', 'x: v', 'v', '(x: v)']) {
      for (const spaces of ['', '  ', '    ']) {
        const source = head + '\n  ' + middle + '\n' + spaces + end;
        const links = parser.parse(source);
        const duplicate = checkDocument(source).some(
          (d) => d.rule === 'duplicate-definition',
        );
        try {
          resolveReferences(links);
          assert.equal(duplicate, false, source);
        } catch (e) {
          if (!e.message.startsWith('Multiple definitions')) throw e;
          assert.equal(duplicate, true, source);
        }
        cases++;
      }
    }
  }
}
console.log(cases, 'documents agree with the resolver');
