# Check a Links Notation document

Choose a policy for the reader of the file. Parsing checks syntax.
[Reference resolution](reference-graphs.md) gives each decoded ID a
single identity in a forest and rejects multiple definitions. Other
interpreters may allow reassignment or accumulate values. The checker
offers advice without changing either API or writing to your files.

## Decide what the name means

Save this as `bad.lino`.

```lino
inventory:
  first:
    implementations: js
  second:
    implementations: rust
```

A successful round trip preserves both definitions. The different parents
do not create separate scopes. The checker reports `implementations` at
5:5 and points back to 3:5. For a relation used in two statements, write
the [inventory example](../examples/inventory.lino) this way.

```lino
inventory:
  first:
    implementations js
  second:
    implementations rust
```

Each statement is an anonymous link with two values. Its first value
refers to the shared relation. A reference can come from outside the file.
If the two records share **one list**, define that list once instead.

```lino
implementations: js rust
first: implementations
second: implementations
```

If the records need **different named lists**, give each list its own ID.
Never remove colons mechanically. Either site could be the real definition,
and changing a definition to an anonymous link changes the graph.

## Run locally or in CI

Install the npm package with `npm install --save-dev links-notation`.
From this checkout use `node js/bin/lino-check.js` in place of
`npx lino-check`. Pass explicit UTF-8 filenames or pipe a document to
standard input with `-` or no filenames.

```sh
npx lino-check bad.lino
npx lino-check --json < bad.lino
npx lino-check --rule duplicate-definition=error examples/inventory.lino
```

All seven rules start at `warning`. Save a project policy in `lino.json`.

```json
{
  "rules": {
    "duplicate-definition": "error",
    "prefer-indentation": "info",
    "numeric-id": "ignored"
  }
}
```

Run `npx lino-check --config lino.json data/*.lino` in CI. Repeat
`--rule name=level` to override the file in order. Use `ignored` to
suppress a rule. Run generated fixtures separately with a policy for
their codec. No configuration is loaded implicitly.

- Exit 0 includes warnings and informational messages.
- Exit 1 signals an error-level finding or a syntax error.
- Exit 2 signals invalid arguments, configuration or unreadable files.
  The highest status wins. A bad input file leaves other files checkable.

## Prefer readable links

- **duplicate-definition** tracks named links with values in source
  order. `x: a`, `'x': b` and `~1{78}: c` define the same decoded ID.
  Every later definition points to the first. Bare `x` and childless
  `x:` are leaves. Forward references, cycles and repeated uses are fine.
- **prefer-indentation** suggests reviewing a single-line group that
  occupies a whole document line, or the first in a list of at least two
  grouped values after an ID. The group must begin with a reference and
  contain values. Try `a b` for `(a b)`. Keep structural parentheses such
  as `((a b))`, `()` and `(a)`. Check the parsed tree after editing.
- **numeric-id** flags definitions with an all-ASCII-digit ID. Prefer
  `language: rust` to opaque labels like `42: rust`. Counts and numeric
  references such as the value in `count: 42` are fine.
- **percent-encoding** detects a percent sign and two hex digits in an
  unquoted token. Write `'New York'` for a human name. Quote a literal
  URL as a whole to preserve punctuation, including its colon.
- **hex-encoding** flags an unquoted `0x` or `0X` followed by at least
  four hex digits forming a complete token. Keep intentional code points
  such as `0x0400` when the domain calls for them.
- **base64-encoding** checks unquoted Base64-shaped tokens of at least
  eight characters, length divisible by four, ending in one or two
  padding signs. Prefer `uuid` to `dXVpZA==` for a human label.
- **encoded-text** flags nonempty version 1 literals whose decoded text
  contains no ASCII controls or DEL. Prefer `x` to `~1{78}`. Keep literals
  for binary data, control characters or exact protocol requirements.

For example, consider replacing `root: (first x) (second y)` with

```lino
root:
  first x
  second y
```

An ID alone with a colon introduces indented values. Other indentation
can expand paths. Compare the structure and run the consumer's tests.
Encoding rules recognize shapes. They cannot infer intended bytes, rename
references consistently, or decide whether a wire format may change.

## Integrate with editors

```js
import { checkDocument } from 'links-notation';

const reports = checkDocument('x: a\n"x": b', {
  rules: { 'duplicate-definition': 'error' }
});
for (const { rule, severity, id, first, start, length, message } of reports) {
  console.log(rule, severity, id, first, start, length, message);
}
```

Pass a complete document per call. JavaScript throws on invalid syntax or
unknown rule names and levels. CLI JSON is an array of
`{ file, diagnostics }` entries, including clean files. File errors use
`syntax` or `io` with a message and a start position, defaulting to 1:1
when unavailable.

For checker findings, line and column are one-based. Columns, zero-based
offsets and lengths count UTF-16 code units. CRLF counts as one line break.
The span includes delimiters, and the optional `first` has its own length.
In the example, `start.offset` is 5, `length` is 3 and `first.offset` is 0.
Underline the later spelling and show the first as a related location.
A grouping suggestion points at the opening parenthesis and has no ID.
See the [binding contract](../parity/README.md#document-diagnostics).
