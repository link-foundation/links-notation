# Check a Links Notation document

Start with ordinary statements. Use a bare name for a reference, including
an external ID supplied by the application. A single name can appear in
many links without a local definition.

```lino
defaults timeout-ms 60000
defaults json true
```

Parsing gives two anonymous roots with three ordered values each.
[Resolution](reference-graphs.md) turns the two `defaults` leaves into
edges to one node. The application decides that `60000` is a duration in
milliseconds. LiNo has no built-in configuration vocabulary or merge rules.

Choose a shape for the reader. Use a line per statement for independent
facts, a parenthesized group for one record of ordered fields, or plain
indentation when every step along a path matters. Repeating a leaf in
different branches can be exactly what the application needs. Compare
[seven examples from consumers](../examples/styles/README.md).

## Migrate by checking the graph

Ask **what needs a stable ID, and where is that ID used?** A name with a
colon and values defines that ID throughout the graph. A childless `x:`
is a leaf like `x`. Indentation never creates a namespace.

**Negative example.** This parses and resolves, yet the only statement
defines a node that nobody uses.

```lino
defaults: (timeout-ms 60000)
```

If the intended statement has three ordered references,
write `defaults timeout-ms 60000` as above. Removing only the colon would
leave two values including a nested link. Keeping indented children under
a plain head can expand paths into extra roots.

**Negative inventory example.** Save as `bad.lino`.

```lino
inventory:
  first:
    implementations: js
  second:
    implementations: rust
```

A round trip preserves both definitions of `implementations`. Strict
resolution rejects the second one. The checker reports 5:5 and points
back to 3:5. The three outer definitions also lack an observable use.
When these are two inventory facts, use [two anonymous roots](../examples/inventory.lino).

```lino
inventory first implementations js
inventory second implementations rust
```

If both records need one list, give that list an ID so each can refer to it.

```lino
implementations: js rust
inventory first uses implementations
inventory second uses implementations
```

| Source | Parsed | Resolved |
| --- | --- | --- |
| `implementations: js rust` | ID and two leaves | One node with two edges |
| `inventory first uses implementations` | Four leaves | Last edge to list |
| `inventory second uses implementations` | Four leaves | Same final handle |

### Checklist for reviewers and AI assistants

1. State the intended roots and ordered arguments. Identify the application
   responsible for interpreting them.
2. Justify each definition with a specific reference, public lookup or
   intentional syntax demonstration. Prefer an ordinary relation otherwise.
3. Check independent examples separately. Run the consumer before and after
   any migration. Compare resolved handles, root counts and ordered edges.
4. Preserve stored bytes and public IDs until compatibility is tested.
   Never remove colons automatically. The checker reads files without edits.

See [the runnable layers and negative fixtures](../examples/references/README.md)
and [consumer checklist](consumer-rollout.md).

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

The original seven rules default to warnings. Enable the additional
advisory explicitly for docs and configuration. Copy the
[recommended policy](../js/lino-docs.json) to `lino.json`.

```json
{
  "rules": {
    "duplicate-definition": "error",
    "unused-definition": "warning"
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

### Use the same policy in a consumer

Pin the package in your lockfile and run these commands after installation.

```sh
npx lino-check --config lino.json --rule unused-definition=error examples/*.lino
npx lino-check --config lino.json --rule unused-definition=error --markdown README.md
npx lino-check --config lino.json --scope vocabulary.lino references.lino
```

`--markdown` checks each top-level `lino` fence and each literal single-line
quoted `--config-lino` argument in prose or sh, bash, shell and console
fences. Use simple quotes without shell escapes or expansions. Reports
point into the Markdown source. Use standalone files for generated or
multiline CLI arguments.

`--scope` lets a leaf in any supplied file count as a use in the others.
It never joins documents or changes duplicate checks. Do not use it for
independent layers. It cannot be combined with `--markdown`.

For a public root looked up by a consumer, add a top-level
`"publicIds": ["entry point"]` alongside `rules`. List exact decoded names.
Limit this exception to files that expose that API. Check intentional
syntax and negative fixtures in separate runs with expected findings.
Use `--rule unused-definition=ignored` when the policy does not apply.

## Prefer readable links

- **unused-definition** reports the first definition of each ID with no
  observable leaf reference. Nested definitions count too. A bare use,
  a childless named leaf, a forward reference, a self-edge or a cycle
  counts as use. A comment, a substring in a longer string or a second
  definition does not. The check uses decoded IDs in parsed tokens.
  This is advice about local evidence, independent of reachability or
  syntax validity.

- **duplicate-definition** tracks named links with values in source
  order. `x: a`, `'x': b` and `~1{78}: c` define the same decoded ID.
  Every later definition points to the first. Bare `x` and childless
  `x:` are leaves. Forward references, cycles and repeated uses are fine.
- **prefer-indentation** suggests reviewing a single-line group that
  occupies a whole document line, or the first in a list of at least two
  grouped values after an ID. The group must begin with a reference and
  contain values. Try `a b` for `(a b)`. Keep structural parentheses such
  as `((a b))`, `()` and `(a)`. Check the parsed tree after editing.
- **numeric-id** flags definitions with an all-ASCII-digit ID. Choose a
  descriptive public name where possible. Counts like `count 42` are fine.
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

For a public entry point named `root`, consider replacing
`root: (first x) (second y)` with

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
