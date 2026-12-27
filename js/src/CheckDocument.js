import { Parser } from './Parser.js';

const messages = {
  'unused-definition':
    'No reference to this ID was found. For a setting, try an anonymous statement such as defaults timeout-ms 60000. Declare externally used IDs in publicIds.',
  'duplicate-definition':
    'Multiple definitions of this ID. For a shared relation, drop the colon at each use. Otherwise define it once and refer to it by ID.',
  'prefer-indentation':
    'Consider fewer parentheses or indented values. Check that the intended links stay the same.',
  'numeric-id': 'Prefer a descriptive ID to a number.',
  'percent-encoding': 'Prefer readable text to percent escapes.',
  'base64-encoding': 'Prefer readable text to padded Base64.',
  'hex-encoding': 'Prefer a descriptive reference to hexadecimal text.',
  'encoded-text':
    'Prefer readable text or quotes to a literal for printable text.',
};

function content(line) {
  return line.children.filter(({ kind }) =>
    ['reference', 'colon', 'group'].includes(kind)
  );
}

function indent(line) {
  const head = line.children[0];
  return head?.kind === 'whitespace' ? head.text.length : 0;
}

/** Check one document. Enable unused-definition explicitly. Syntax errors still throw. */
export function checkDocument(
  source,
  { rules = {}, publicIds = [], onReference } = {}
) {
  if (
    !Array.isArray(publicIds) ||
    publicIds.some((id) => typeof id !== 'string')
  )
    throw new TypeError('Expected publicIds to be an array of strings');
  if (onReference !== undefined && typeof onReference !== 'function')
    throw new TypeError('Expected an onReference function');
  if (!rules || typeof rules !== 'object' || Array.isArray(rules))
    throw new TypeError('Expected a rules object');
  for (const [rule, severity] of Object.entries(rules)) {
    if (!Object.hasOwn(messages, rule))
      throw new TypeError(`Unknown rule ${rule}`);
    if (!['warning', 'info', 'error', 'ignored'].includes(severity))
      throw new TypeError(`Invalid severity for ${rule}`);
  }
  const diagnostics = [];
  const definitions = new Map();
  const used =
    rules['unused-definition'] && rules['unused-definition'] !== 'ignored'
      ? new Set(publicIds)
      : null;
  let line = 1,
    column = 1,
    offset = 0;
  function advance(token) {
    const { text } = token;
    offset += text.length;
    const parts = text.split(/\r\n?|\n/);
    line += parts.length - 1;
    column = (parts.length === 1 ? column : 1) + parts.at(-1).length;
  }
  function report(rule, token, first) {
    const severity = rules[rule] ?? 'warning';
    if (severity === 'ignored') return;
    diagnostics.push({
      rule,
      severity,
      message: messages[rule],
      id: token.value,
      start: { line, column, offset },
      length: token.isToken ? token.text.length : 1,
      ...(first && { first }),
    });
  }
  function reference(token, definition) {
    const { value, text } = token;
    if (definition) {
      const first = definitions.get(value);
      if (first) report('duplicate-definition', token, first);
      else {
        definitions.set(value, { line, column, offset, length: text.length });
        if (used) report('unused-definition', token);
      }
      if (/^[0-9]+$/.test(value)) report('numeric-id', token);
    } else {
      used?.add(value);
      onReference?.(value);
    }
    if (token.quote === null && /%[a-fA-F0-9]{2}/.test(text))
      report('percent-encoding', token);
    if (/^0[xX][a-fA-F0-9]{4,}$/.test(text)) report('hex-encoding', token);
    if (
      text.length >= 8 &&
      text.length % 4 === 0 &&
      /^[a-zA-Z0-9+/]+={1,2}$/.test(text)
    )
      report('base64-encoding', token);
    if (text.startsWith('~1{') && /^[^\x00-\x1f\x7f]+$/.test(value))
      report('encoded-text', token);
  }

  // Inspect each source line once, before path expansion can repeat its head.
  // Groups start fresh indentation contexts. Only a bare ID starts a value
  // subtree, in which a line like "(x:)" can itself acquire indented values.
  function visit(container, inherits = false) {
    const lines = container.children.filter(
      (n) => n.kind === 'line' && content(n).length
    );
    let index = 0,
      valueIndent = Infinity;
    for (const row of container.children) {
      const parts = content(row);
      if (!parts.length) {
        if (row.isToken) advance(row);
        else row.children.forEach(advance);
        continue;
      }
      const depth = indent(row);
      const next = lines[++index];
      const children = next && indent(next) > depth;
      if (depth <= valueIndent) valueIndent = Infinity;
      const named = parts[1]?.kind === 'colon';
      const definition =
        named &&
        (parts.length > 2 || children || (inherits && lines.length === 1));
      if (named && parts.length === 2 && children && valueIndent === Infinity)
        valueIndent = depth;
      for (const token of row.children) {
        if (token.kind === 'group') {
          const inner = token.children.filter((n) => n.kind === 'line');
          const body = inner.length === 1 ? content(inner[0]) : [];
          const groupList =
            named &&
            parts.length > 3 &&
            parts[2] === token &&
            parts.slice(2).every((p) => p.kind === 'group');
          if (
            ((container.kind === 'document' && parts.length === 1) ||
              groupList) &&
            body[0]?.kind === 'reference' &&
            body.length > (body[1]?.kind === 'colon' ? 2 : 1)
          )
            report('prefer-indentation', token);
          visit(token, parts.length === 1 && children && depth > valueIndent);
        } else {
          if (token.kind === 'reference')
            reference(token, definition && token === parts[0]);
          advance(token);
        }
      }
    }
  }
  visit(new Parser().parseCst(source));
  // Defer the decision until forward uses and cycles have been seen.
  return used
    ? diagnostics.filter(
        (d) => d.rule !== 'unused-definition' || !used.has(d.id)
      )
    : diagnostics;
}
