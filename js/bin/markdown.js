// Extract literal examples only. Never expand variables or run a shell.
export function* examples(source) {
  let fence;
  let line = 0;
  for (const row of source.matchAll(/([^\r\n]*)(\r\n?|\n|$)/g)) {
    line++;
    const [, text] = row;
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    if (!fence && marker) {
      fence = {
        marker: marker[1],
        language: marker[2].trim().split(/\s/)[0].toLowerCase(),
        offset: row.index + row[0].length,
        line: line + 1,
        column: 1,
      };
      continue;
    }
    if (
      fence &&
      marker &&
      marker[1].startsWith(fence.marker) &&
      !marker[2].trim()
    ) {
      if (fence.language === 'lino') {
        yield { ...fence, source: source.slice(fence.offset, row.index) };
      }
      fence = undefined;
      continue;
    }
    if (fence && !['sh', 'shell', 'bash', 'console'].includes(fence.language))
      continue;
    for (const match of text.matchAll(
      /--config-lino(?:=|[ \t]+)(['"])(.*?)\1/g
    )) {
      const index = match.index + match[0].length - match[2].length - 1;
      yield {
        source: match[2],
        offset: row.index + index,
        line,
        column: index + 1,
      };
    }
  }
  if (fence?.language === 'lino')
    yield { ...fence, source: source.slice(fence.offset) };
}
