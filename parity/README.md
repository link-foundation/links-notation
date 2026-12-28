# Cross-language contract

JavaScript defines new behavior first. `language-features.json` lists the
implementation and executable evidence for each feature in all ten bindings.
`node scripts/ci/check-parity.mjs` rejects missing languages, missing evidence,
undocumented exceptions, uncovered text features, and changed source
inventories. After reviewing feature coverage, use `--refresh-inventory` to
record source changes and regenerate the text vectors. Inventory hashes detect
unreviewed source changes; they do not prove semantic equivalence.

`text-fixtures.json` is the reviewed golden corpus. Each case has an input,
expected recursive `{id, values}` tree, exact default formatted output, and
exact output with less parentheses. Every language's native tests check parsing,
formatting, round trips, and streamed input. Java, Rust and C++ consume
`text-vectors.tsv`, generated only from that JSON: five tab-separated fields
(case ID, input UTF-8 hex, expected tree, formatted UTF-8 hex, less parentheses
UTF-8 hex). Tree nodes contain the ID's hex bytes and their children;
`~` denotes null, while an empty ID remains distinct. CI verifies the two
representations agree. Empty inputs and outputs are represented by empty fields.

The corpus covers core text syntax, indentation, nested contexts, quoting, empty
IDs, Unicode, comments, quote runs, multiline strings, and version 1 reference
literals. The manifest additionally points to native binary and depth limit
suites. This is executable evidence for the listed contracts, not a claim that a
finite fixture corpus proves every possible input equivalent.

## Less parentheses

Less parentheses leaves out parentheses only where the text still reads back as
the same link: `parse(link.format(true))` gives `link`, as `parse(link.format())`
does. An anonymous link keeps its parentheses when they are what the link is,
so `((b c))` and `()` stay as they are, while `(a b)` becomes `a b`, `(a (b c))`
becomes `a (b c)` and `((b c) (d e))` becomes `(b c) (d e)`. Every binding checks
the text of each corpus case and that it reads back, on the boolean path and on
the `FormatConfig` path where it has one.

C#'s `Format(lessParentheses: true)` trims the parentheses from `ToString()`, so
it writes `('a b': c)` as `'a b': c`, which reads back as the same link. It is
checked for the round trip, and `FormatOptions` for the exact text.

Links that do not read back from `format()` either are outside this contract:
an empty link as a value (`(())`, `(() a)`), and a link with an ID and an empty
value list (`(a:)`, read back as `(a)`).

## Syntax metadata and concrete syntax tree

`syntax-fixtures.json` is the reviewed golden corpus for how a document was
written (issue 364). Each case has an input; the expected parse tree with each
link's `raw` ID text and `quote`; and the S-expression of its lossless concrete
syntax tree. `syntax-vectors.tsv` is its generated twin: four tab-separated
fields (case ID, input UTF-8 hex, tree, CST S-expression UTF-8 hex). Tree nodes
are `(ID|RAW|QUOTE children…)`, where each slot is UTF-8 hex or `~` for null.
The `syntax-metadata` and `concrete-syntax-tree` rows use the `shared-syntax`
contract. Every binding runs the corpus. It also checks that every text and
syntax fixture input comes back exactly from its CST, by string conversion and
by joining its tokens. The contract is in
`docs/case-studies/issue-364/specification.md`.

The metadata never changes equality, hashing, formatting or serialization.
Each binding's parser records it by default and has an AST mode that leaves it
out. Hosts express this in their own idiom:

- Rust keeps `LiNo<String>` for the existing functions, so their results and
  `PartialEq` stay as they were. `parse_lino_to_syntax_links` returns
  `LiNo<SyntaxReference>`, whose `raw_id()` and `quote()` hold the metadata, and
  `into_values()` turns it back into `LiNo<String>`.
- Go adds a `RawID` field and a `Quote()` method. `NewParser()` turns
  `Syntax` on, while the zero value `Parser{}` is AST mode.
- PHP exposes `getRawId()`/`getQuote()` and stores the text outside the object.
  This keeps `==`, `serialize()` and `json_encode()` unchanged; a `clone`
  therefore does not carry it.
- C# adds `RawId { get; init; }` and `Quote` to `Link<TLinkAddress>`; the
  parser's `Syntax { get; init; }` property defaults to true, so
  `new Parser { Syntax = false }` is AST mode.
- Java adds `getRawId()` and `getQuote()`, and the constructors
  `Parser(boolean comments, boolean syntax)` and
  `Parser(int, int, boolean comments, boolean syntax)`; the existing
  constructors keep the metadata on.
- Swift adds `rawId` and `quote` to the `Link` struct, which `==` and `hash`
  ignore; `ParserOptions(syntax: false)` is AST mode.
- Kotlin adds `rawId` and the derived `quote` to `Link`, outside the data
  class's constructor, so `equals` and `hashCode` ignore them;
  `ParserOptions(syntax = false)` is AST mode.
- Rust's `StreamParser::new()` yields `LiNo<String>` as before, and
  `StreamParser::syntax()` yields `LiNo<SyntaxReference>`.

`parseCst` parses the document first, so it fails whenever `parse` fails. In
bindings whose `parse` accepts unbalanced parentheses (`(a` or `a)`), the CST
cannot nest them, so `parseCst` also rejects them. The shared corpus contains
only balanced documents.

## Binary object transport

The [object-transport preset](../docs/protocol/binary-links-notation.md#object-transport-preset)
uses the existing external-reference and arity options in each binding. The
shared binary vectors pin the pure-doublet and transport bytes for the same
two records, including repeated Unicode text and numeric boundary values.
All ten native binary suites read and re-encode both layouts. Unary encoders
skip leading zero bits (whole zero bytes in PHP) and retain the order in
which powers and sums are created.

## Explicit API exceptions

`Parser.parseGroups` exists in JavaScript, C++ (`parse_groups`), Swift and
Kotlin. The other six parsers do not expose it, even where a `LinksGroup`
class exists. The `indented-id-groups` row records that existing API boundary.
For bare `id:` lines, the group element is a self reference with no values;
the indented children stay separate. Within that ID's value subtree, a leaf
single-reference line becomes a reference, while parenthesized and multi-value
lines retain their link structure. Folding the children into their elements'
values agrees with `parse`. Ordinary heads keep their existing child links and
path expansion, so this is not a general equivalence for arbitrary indentation.
`parse` remains the canonical shared text contract. All ten native suites run
the six `indented-id-*` text fixtures; the four group APIs also test folding
them. See the [example and migration note](../js/README.md#indented-id-groups).

PR 336 introduced `parseIndentedDocument`, `formatIndentedDocument`, and minimal
quoting as JavaScript convenience APIs. C++ ports them as
`parse_indented_document` and `format_indented_document`, and Swift and Kotlin
as `parseIndentedDocument` and `formatIndentedDocument`, with the JS tests
translated. The other six bindings retain the shared Link representation and
its syntax; they do not yet expose those convenience APIs. The
`indented-document-api` manifest row records this existing exception. Porting
it requires a JS-first contract and fixtures before removing the exception.

Language idioms also differ: Rust has compile-time macros and tuple conversions;
Java exposes boolean formatting options rather than the `FormatConfig` object;
callback and collection interfaces use their host language's types. These APIs
are hand-written adapters, and the common interchange contract is their parsed
tree, text output, and binary protocol. New shared syntax cannot use these
adapter differences as an implicit parity exception.

Python, PHP, and Go express link groups through nested links and collections;
they do not expose JS's `LinksGroup` class. The manifest records the class API
exception separately from the common nested-tree contract. Java lacks the full
`FormatConfig` object, while default formatting is covered by the shared corpus.
Rust's compile-time macro and tuple adapters are host-specific exceptions in the
other nine bindings. These existing differences must not be silently represented
as implemented APIs.

## Generated code

All ten language libraries are hand-written. JavaScript's Peggy parser and
C#'s Pegasus parser are generated from hand-written grammars within their own
language. There is currently no JS-to-Rust translation pipeline. Meta-language's
structural translation can be explored in `experiments/`, but a translated
module must prove semantic equivalence and have a regenerate-and-diff check
before it replaces the working library. See `CONTRIBUTING.md` for the
development order.

## Recursive nested formatting

`formatNested` writes leading atom values on the head line and eligible trailing
links on indented lines, recursively. Only a trailing run moves, so an atom after
a link retains its order. Parentheses stay for `()`, `((a b))`, and single-value
anonymous lines anywhere within a bare `name:` subtree. The formatter uses the
normal reference escaping, two spaces per level by default, and no final newline.
Custom indentation must be a nonempty string of spaces; tabs are not indentation
in the shared grammar.

`nested-fixtures.json` pins the output for every existing text fixture and the
issue-380 examples, including mixed value order and deeper bare-ID descendants.
Its generated `nested-vectors.tsv` contains three fields: case ID, input UTF-8
hex, nested output UTF-8 hex. All ten native suites check the same output.
JS, C++, Swift, and Kotlin also read it with `parseGroups` and recursively append
each group's children to the values of its element, checking the original tree.
Ordinary `parse` retains its path-expansion semantics and is not the inverse of
this format. The six bindings without a group parser keep that existing API
boundary; they can write this interchange format for group-aware consumers.

| Binding | Writer |
| --- | --- |
| JS | `formatNested(links, indent = '  ')` |
| Python | `format_nested(links, indent="  ")` |
| Rust | `format_nested(&links)`, `format_nested_with_indent(&links, "    ")` |
| Go | `FormatNested(links)`, `FormatNestedWithIndent(links, "    ")` |
| Java | `NestedFormat.formatNested(links)` (optional indentation overload) |
| C# | `links.FormatNested()` (optional indentation argument) |
| PHP | `Formatter::formatNested($links, $indent = '  ')` |
| C++ | `format_nested(links, indent = "  ")` |
| Swift | `formatNested(links, indent: "  ")` |
| Kotlin | `formatNested(links, indent = "  ")` |

Invalid indentation raises a host-language error (JS, Python, Java, C#, PHP,
C++, Kotlin), a panic (Go, Rust), or a precondition failure (Swift). The writer
never groups consecutive IDs or uses line-length thresholds. Existing threshold
formatters keep anonymous links inline because a headless indented list reads
back as separate links. Java has no threshold formatter, as documented above.
The existing exclusions for models that cannot read back from inline formatting
(empty links used as values, and named empty-value links used as values) apply
here too. A named empty-value root is written as `name:`.

## Layout, duplets, and resolved graphs

The shared text and syntax fixtures cover bare colon separators and quoted
identifiers, blank lines, contextual hash comments, explicit parenthesized
blocks, and tabs in values. Each native suite also rejects ambiguous inline
group continuations, tab-indented content, compound IDs, and bare colons
inside value references. The Go, Java, PHP, and Python parsers retain their
legacy acceptance of an empty ID before a colon. New documents can spell
an empty string ID portably with `~1{}`.

The ten native suites pin the same recursive right-nested duplet form,
unchanged default output, and idempotence. The option sits alongside the
native formatting configuration and is off by default.
See [duplet formatting](../docs/duplet-format.md).

The optional graph resolver is exposed in JavaScript and Rust. The other
eight bindings provide the same string-ID forest used by the resolver;
their consumers can follow the graph-building algorithm documented with
the [reference graph APIs](../docs/reference-graphs.md).

## Serializer quoting

Use the public quote helper for a single ID or value. It preserves CR, LF and
tabs. For each delimiter it can double embedded quotes. It also compares the
shortest safe odd raw wrapper used by the document formatter. The shorter
spelling wins. Ties favor doubling, then single quotes, double quotes and
backticks in that order. A matching leading character would enlarge the
opening run, so that delimiter is skipped. A trailing one can be doubled.
Empty text and other C0 controls or DEL still use a versioned literal.

- `force` quotes even bare tokens such as `42` and `true`.
- `delimiter` prefers a specific quote when quoting, with doubled escapes.
  If that quote opens the content, the shortest safe doubled alternative wins.
- `doubled` excludes raw runs. With no preference all three quotes compete.
- `canonical` selects the exact 0.33 document spelling and takes precedence.
  The existing document, nested, binary and escape writers retain this form.
- `legacy` in the four object codec bindings prefers single and double quotes,
  excluding matching edges, then unused backticks, then a literal. An explicit
  delimiter takes precedence. JS, Python and .NET can classify a sanitized
  copy while emitting the original in-memory surrogate code units, using a
  safe doubled wrapper if encoding would lose data. Rust strings are UTF-8.
  Never send unpaired surrogates through UTF-8 transport.

| Binding | Explicit string example |
| --- | --- |
| JS | `quoteReference('42', { force: true })` |
| Python | `quote_reference("42", force=True)` |
| Rust | `quote_reference_with("42", opts)` |
| C# | `Link<string>.QuoteReferenceWith("42", force: true)` |
| Go | `QuoteReferenceWith("42", QuoteOptions{Force: true})` |
| Java | `Link.quoteReference("42", true, null, false, false)` |
| PHP | `Link::quoteReference("42", force: true)` |
| Swift | `quoteReferenceWith("42", force: true)` |
| Kotlin | `quoteReferenceWith("42", force = true)` |
| C++ | `QuoteOptions o; o.force = true; quote_reference_with("42", o);` |

In Rust set `opts.force = true` on default `QuoteOptions`.
Java takes force, delimiter, doubled and canonical in that order. The
`serializer-quotes` corpus row pairs canonical, forced and legacy tokens with
one expected tree. Each native suite also exercises its public helper.

## Document diagnostics

[Checker rules](../docs/checking-documents.md) use the lossless CST.
`diagnostics.tsv` contains a case ID, source with literal `\n` and `\r`
escapes and ordered `rule@line:column/firstLine:firstColumn` findings
separated by commas. Omit the slash and first position for style advice.
A dash means no findings. Sites are one-based with UTF-16 columns.
All ten hand-written implementations run this corpus, one document at
a time. The shared relation also has text and nested formatting goldens.

Each entry point takes source text. Pass a rule-to-level map as a second
argument where supported. The seven original rules default to warnings.

- JS uses `checkDocument(source, { rules })` and validates configuration.
- Python uses `check_document` and returns positions as tuples.
- Rust uses `lint_document` or `lint_document_with_rules` with a borrowed
  hash map of rule names to `Severity`. Positions are tuples.
- Go uses `CheckDocument(source, nil)` or passes a map in place of nil.
- C++ uses `links_notation::check_document`.
- C# uses `DocumentChecker.Check`.
- Java uses `DocumentChecker.check`.
- PHP uses `DocumentChecker::check` and returns associative arrays.
- Kotlin uses `checkDocument`.
- Swift uses `checkDocument(_:rules:)`.

The portable fields are rule, severity, decoded ID where applicable,
start and optional first position. Each binding uses its native parser
error convention. Supply trusted maps of documented names and levels
to native libraries. Only the JS frontend provides config validation,
English repair messages, offsets, span lengths and the npm CLI.

The vectors explicitly enable `unused-definition` at `warning`. This rule is
off by default for existing consumers. Each checker keeps the first definition
site per decoded ID and filters those candidates after collecting leaf uses
throughout the parsed document. A repeated definition still gets its own
duplicate diagnostic. The npm frontend additionally supports a `publicIds`
list and CLI `--scope`. JS exposes decoded uses via `onReference` for that
purpose. Other bindings check one document per call and callers can filter
the resulting advisories against their external ID sets. These are policy
options. The parser, formatter, and resolver contracts are unchanged.
