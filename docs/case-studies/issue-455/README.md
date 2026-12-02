<!-- markdownlint-configure-file { "MD013": { "tables": false } } -->

# Links Notation parser and graph audit

[Issue 455](https://github.com/link-foundation/links-notation/issues/455)
started as an audit of `0f92313` for the
[meta-ontology ecosystem audit](https://github.com/link-foundation/meta-ontology/issues/11).
Its initial observations came from Rust crate 0.13. The maintainer reran
29 small inputs on 0.32 and corrected the findings about blank lines,
comments, and colons. The follow-up sets the 0.33 syntax decision
explicitly. `(owl:Class)` must read as `(owl: Class)` in every binding, and
the single string `owl:Class` must be delimited. The ecosystem audit covers
more repositories. This change addresses the Links Notation follow-up.
[Issue discussion](https://github.com/link-foundation/links-notation/issues/455#issuecomment-7356243161)

## Evidence

- The upstream probe used two to five lines per case and printed the parsed
  root count and tree. Its 29 cases include leading and trailing blanks, a
  blank inside indentation, both comment positions, Windows line endings,
  references with hashes and colons, compound IDs, and nested groups.
  [Rust 0.32 probe](https://github.com/link-foundation/meta-ontology/blob/04f94925362ff046ff6713e55d2b8c777b058b02/experiments/lino_parser_limits.rs)
- The pinned bootstrap vocabulary parsed into 34 roots and resolved into 41
  nodes with the JS 0.33.0 bundle. The `type` node had two edges to itself.
  The vocabulary also exercises qualified IDs such as `en.type` and indented
  pattern definitions.
  [Bootstrap vocabulary](https://github.com/link-foundation/meta-ontology/blob/04f94925362ff046ff6713e55d2b8c777b058b02/networks/kernel/bootstrap.lino)
- The audit identified the string-ID, arbitrary-arity model as suitable for
  duplets. It identified a separate gap between the parser's forest and the
  kernel's resolved graph.
  [Audit findings and migration](https://github.com/link-foundation/meta-ontology/blob/04f94925362ff046ff6713e55d2b8c777b058b02/docs/case-studies/ecosystem-foundation-audit.md#links-notation)

The [before/after probe](../../../experiments/issue-455/compare-parser.mjs)
runs 12 finite inputs against the exact audited JavaScript bundle and the
0.33.0 bundle. These are representative outputs. Error locations are
1-based. The probe also loads the normative grammar as LiNo data and checks
its declared version, status, and rules.

| Input or case | JS at `0f92313` | JS 0.33.0 |
| --- | --- | --- |
| `(owl:Class)` | `('owl:Class')` | `(owl: Class)` |
| `kind: owl:Class` | `(kind: 'owl:Class')` | Error at the second colon, line 1 column 10 |
| `'owl:Class': 'rdfs:Class' 'owl:Class'` | One named link | Same decoded IDs and values |
| `(a b): c d` / `'a b': c d` | Error / string ID `a b` | Error / string ID `a b` |
| `x:\n\tand\n\t\ta x\n\t\tb x\n` | Four unrelated roots | Indentation error at line 2 column 1 |
| `a: (b\n  c)\n` | `(a: ((b) ((b) (c))))` | Group error at line 2 column 4 |
| `a: (\n  b\n    c\n)` | `(a: ((b) ((b) (c))))` | Same explicit indentation paths |
| `// a comment` | `(// a comment)` | `(// a comment)` |
| `#x: b #x` / `'#x': b #x` | Comment / definition of `#x` | Comment / definition of `#x` |

```sh
git show 0f92313:js/dist/index.js > /tmp/links-notation-455-before.mjs
bun run --cwd js build
(
  ulimit -s 8192
  ulimit -v 1572864
  node --max-old-space-size=96 --stack-size=512 \
    experiments/issue-455/compare-parser.mjs \
    /tmp/links-notation-455-before.mjs js/dist/index.js
)
node examples/reference-graph.mjs
```

To repeat the upstream kernel check, download the pinned bootstrap vocabulary
linked above and pass its local path as the third argument to the probe.

## Requirements and decision record

| Finding or migration step | Alternatives and decision | Verification |
| --- | --- | --- |
| 1. Blank lines | Preserve line skipping between statements and inside indentation. Preprocessors that strip lines would lose source coordinates and can alter quoted text. | Existing indentation cases in all ten bindings and the new bootstrap fixture |
| 2. Hash comments | Keep separator-aware comments and existing opt-out. Replacing with unconditional `#` stripping would corrupt string IDs. | Text and CST fixtures for comment and reference positions |
| 3. Colons and RDF/OWL names | Reserve unquoted colon, including before values without whitespace. Keeping 0.32's lookahead rule would let a string consume the delimiter. Turtle prefix expansion would change the notation and name model. Quote raw names and preserve their exact decoded text. | Native AST and CST tests for `(owl:Class)`, quoted names, repeated colons, URLs, times, and versioned literals |
| 4. Compound IDs | Keep one string reference in the ID slot, including delimited strings such as `'a b'`. Structural keys would require changing equality, storage, formatting and foreign APIs together. | All ten reject `(a b): c d` and use the shared quoted-ID fixture |
| 5. Tab indentation | Reject tabs in the prefix of a physical content line. Expanding tabs would require choosing tab stops and accepting mixtures. Keep inline separators, quoted data, and blank or comment-only lines. | Native parser and CST checks plus shared inline-tab and comment fixtures |
| 6. Inline anonymous group with indented continuation | Reject the ambiguous layout. Flattening all continuations would remove structural indentation inside groups. Start the body on the next line or put the closing delimiter on its own line to express indentation. Place the values on one line to express a flat list. | Native error tests, shared explicit layout fixture, and existing nested-group tests |
| 7. Double slash | Document `//` as ordinary reference text. Reserving it would change the meaning of existing IDs and paths. | Shared bootstrap fixture and before/after probe |
| 8. Leading hash as data | Retain comment precedence at the start of a line. Use a quoted ID such as `'#x'`. A value like `#b` later on a line can already be read as a reference. | Shared bootstrap fixture and probe with both positions |
| (a), (c). Variable arity and string IDs | Keep the existing tree model. Internal graph handles are local indexes, and the same exact string appears in the graph and in the syntax. | Existing native tree tests and resolver tests distinguishing `01` from `1` |
| (b). Forest and graph | Use an optional consumer-side resolver. Resolving in the parser would impose global identity and change parsing, formatting, and the acceptance of partial documents. | JS and Rust graph tests for string interning, ordering, anonymous nodes, forward and unresolved references, duplicate definitions, and cycles |
| (d), (e). Primitive rules and specification | Put the ID, comment, layout, quoting and literal rules in `grammar.lino`. Keep the EBNF and diagrams aligned. Test executable recognizers against shared fixtures rather than translate the written ports from a new generator. | Normative file probe and reviewed parity inventory |
| (f). Cycle-aware use | Traverse the optional graph by handle with a visited set. Trees remain the input to syntax formatters. Use symbolic IDs to serialize an edge back to an existing definition. | Self-edges, mutual cycles, the JS in-memory back-edge test, and the runnable traversal |
| Duplet normal form | Right-nest as `(a (b c))` under a formatting option. Left nesting would match the existing kernel convention. Explicit cons cells need reserved syntax or vocabulary and a separate reader. Right nesting gives one stable convention without changing default arity. | All ten test nested values, ordering, unchanged defaults and idempotence |

## Implementation analysis

The 0.32 grammar and handwritten tokenizers allowed an internal colon run
when a following character could start a reference. That made `owl:Class`
a single atom. The 0.33 reference alphabet excludes colons. A grammar rule
can consume a colon following one reference as the ID separator. The CST
lexers use the same boundary so the text is exposed as two references and
a separator, with whitespace and comments still available. Quoting
helpers already escape colons conservatively, so canonical output that
those helpers wrote remains readable.

The older tab behavior came from reading a tab as separator whitespace
after indentation had been measured in spaces. The parser could then
treat the content as a different root instead of rejecting an unsupported
prefix. Checking physical line starts after comment blanking distinguishes
indentation from tabs between tokens or inside a delimited reference.
Python's lexical analyzer treats indentation separately and defines tab
expansion. YAML disallows tab indentation while allowing tabs in other
separation contexts. This issue has an established spaces-only formatter,
so a targeted error follows the YAML precedent while retaining LiNo's
own comment and indentation grammar.
[Python lexical analysis][python-indentation] · [YAML 1.2.2 indentation][yaml-indentation]

The repeated `b` in the old multiline example came from the existing
indentation transformation, which emits the head and a path from the head
to its child. Inline parenthesis layout made that transformation look like
line-wrapping a value sequence. The ambiguity check runs before that
transformation. An explicit block keeps indentation paths. An inline pair
keeps ordinary list semantics. Peggy provides predicates, location-aware
errors, and per-parse state for these checks in JavaScript. The other
bindings preserve their own parser implementations.
[Peggy parser documentation](https://peggyjs.org/documentation.html)

Turtle qualified names combine a prefix and local part to denote an IRI.
LiNo has a string reference at the same position, with no prefix table.
For imported data, choose the exact expanded IRI or the exact qualified
spelling at the application boundary and quote it with the binding's
reference helper. Parentheses always surround link syntax. To use the
characters of a pair as a label, quote them as one string. In both cases,
quote style is source metadata and string identity uses the decoded text.
[W3C Turtle prefixed names](https://www.w3.org/TR/turtle/#prefixed-name)

## Graph resolution and pair encoding

The resolver allocates each string handle once. A queue of definitions
fills adjacency lists without following edges during interning, so a
definition can refer to an existing node before its edges are populated.
Repeating a reference creates another ordered edge. A found definition
sets the node's `defined` flag. Separate definitions of one ID raise an
error because overwriting or merging adjacency lists would require an
application-specific policy, including for repeated IDs produced by
indentation paths. JavaScript uses an additional identity map for
programmatically shared objects. Rust owns its tree values and stores
graph edges as indexes.

Rust consumers could instead use `petgraph` and attach the decoded
identifiers in a separate map. Its graph indexes and visit interfaces are
suitable once links are resolved. The built-in result uses a map and
ordered adjacency lists with no dependency and preserves repeated value
positions directly. An application can convert it to a graph library for
reachability, components, or other graph algorithms. A cycle-safe walker
uses visited handles and can render an edge symbolically, as in the
[reference graph APIs](../../reference-graphs.md).
[Petgraph graph and visit APIs](https://docs.rs/petgraph/latest/petgraph/)

For an ordered list of three or more values, duplet formatting keeps the
first value and right-nests the rest inside anonymous pairs. It applies
the same rule recursively inside existing named or anonymous links.
Scheme's pairs provide a precedent for representing ordered sequences
through a pair's second field. LiNo has no reserved empty-list tail in
this mode, so the final pair contains exactly the last two values. An
existing anonymous pair can look identical to an introduced pair on
output, and a wide list becomes a deep tree. These constraints matter
when adopting the form downstream. Preserve original arity where the
schema requires it and select a suitable depth budget.
[Revised⁷ Report on Scheme, §6.4](https://standards.scheme.org/official/r7rs.pdf)

## Conformance and release

- `grammar.lino` is the [normative 0.33.0 specification](../../grammar/grammar.lino).
  The JS grammar and shared tree and CST fixtures provide executable evidence.
  The ports keep their existing API shapes and documented legacy leniency.
  See [parity coverage](../../../parity/README.md).
- Existing files that intentionally use unquoted qualified names, times or
  URLs should quote those references before parsing with 0.33.0. A blanket
  colon replacement loses ID separators and would corrupt quoted content.
- Use [duplet formatting](../../duplet-format.md) when exporting for
  pair-oriented consumers. Converting the kernel's existing left-nested
  encoding requires the original sequence or its schema.

[python-indentation]: https://docs.python.org/3/reference/lexical_analysis.html#indentation
[yaml-indentation]: https://yaml.org/spec/1.2.2/#61-indentation-spaces
