# Links Notation Parser for Rust

Rust implementation of the Links Notation parser using nom parser combinator
library.

Start with anonymous links. Each line has three ordered references.

```lino
defaults timeout-ms 60000
defaults json true
```

Parsing gives two links without IDs. Resolution points both first edges
at one `defaults` node. External IDs need no local definition. The app
chooses the time unit. A colon with a body defines an ID graph-wide,
even under indentation. Childless `name:` is a reference like `name`.
Give a link an ID only for a concrete use, such as a policy shared by
two profiles. See the [authoring guide](../../docs/checking-documents.md).

## Installation

The minimum supported Rust version (MSRV) is **1.87**, including the optional
`links-notation-macro` crate. CI builds and tests on Rust 1.87 and stable.

Add this to your `Cargo.toml`:

```toml
[dependencies]
links-notation = { path = "." }  # For local development
# Or from a registry:
# links-notation = "0.36.0"
```

### From Source

Clone the repository and build:

```bash
git clone https://github.com/link-foundation/links-notation.git
cd links-notation/rust
cargo build
```

## Build

Build the project:

```bash
cargo build
```

Build with optimizations:

```bash
cargo build --release
```

## Test

Run tests:

```bash
cargo test
```

Run tests with output:

```bash
cargo test -- --nocapture
```

## Usage

### Using the `lino!` Macro (Recommended)

The `lino!` macro provides compile-time validation and a convenient way to work with Links Notation. It supports two syntax options:

#### Direct Syntax (Recommended for Simple Cases)

Write Links Notation directly without quotes for a cleaner, more native feel:

```rust
use links_notation::lino;

fn main() {
    // Direct syntax - no quotes needed!
    let result = lino!(papa (lovesMama: loves mama));

    // Simple triplets
    let triplet = lino!(papa has car);

    // Nested links with IDs
    let nested = lino!((outer: (inner: value)));

    // Multiple links
    let multi = lino!((a x) (b y));

    println!("Parsed: {}", result);
}
```

#### String Literal Syntax (For Complex Cases)

Use string literals when you need special characters, newlines, or quoted strings:

```rust
use links_notation::lino;

fn main() {
    // String literal for content with newlines
    let multiline = lino!("papa has car\nmama has house");

    // String literal for quoted identifiers with spaces
    let quoted = lino!(r#"("quoted id": "quoted value")"#);

    // Indented syntax requires string literal
    let indented = lino!(r#"3:
  papa
  loves
  mama"#);

    println!("Parsed: {}", multiline);
}
```

#### Benefits

The `lino!` macro:
- **Direct syntax**: Write Links Notation natively without quotes
- **Compile-time validation**: Syntax errors are caught at compile time
- **Clear error messages**: Descriptive errors for invalid syntax
- **Type-safe**: Returns fully typed `LiNo<String>` structures
- **Zero overhead**: Validation happens at compile time

#### When to Use Each Syntax

| Use Case | Syntax |
|----------|--------|
| Simple identifiers | `lino!(papa has car)` |
| Nested links | `lino!(papa (loves mama))` |
| Links with IDs | `lino!((myId: value))` |
| Multiline content | `lino!("line1\nline2")` |
| Quoted strings with spaces | `lino!(r#"("my id": "my value")"#)` |
| Indented syntax | `lino!(r#"id:\n  child"#)` |

### Basic Runtime Parsing

For dynamic content, use the runtime parser:

```rust
use links_notation::{parse_lino, LiNo};

fn main() {
    // Parse Links Notation format string
    let input = r#"papa (lovesMama: loves mama)
son lovesMama
daughter lovesMama
all (love mama)"#;

    match parse_lino(input) {
        Ok(parsed) => {
            println!("Parsed: {}", parsed);

            // Access the structure
            if let LiNo::Link { values, .. } = parsed {
                for link in values {
                    println!("Link: {}", link);
                }
            }
        }
        Err(e) => eprintln!("Parse error: {}", e),
    }
}
```

### Working with Links

```rust
use links_notation::LiNo;

// Create links programmatically
let reference = LiNo::Ref("some_value".to_string());
let link = LiNo::Link {
    id: Some("parent".to_string()),
    values: vec![
        LiNo::Ref("child1".to_string()),
        LiNo::Ref("child2".to_string()),
    ],
};

// Check link types
if link.is_link() {
    println!("This is a link");
}
if reference.is_ref() {
    println!("This is a reference");
}
```

### Formatting Output

```rust
use links_notation::parse_lino;

let input = "(parent: child1 child2)";
let parsed = parse_lino(input).unwrap();

// Regular formatting (parenthesized)
println!("Regular: {}", parsed);

// Alternate formatting (line-based)
println!("Alternate: {:#}", parsed);
```

### Handling Different Input Formats

```rust
use links_notation::parse_lino;

// Single line format
let single_line = "id: value1 value2";
let parsed = parse_lino(single_line)?;

// Parenthesized format
let parenthesized = "(id: value1 value2)";
let parsed = parse_lino(parenthesized)?;

// Multi-line with indentation
let indented = r#"parent
  child1
  child2"#;
let parsed = parse_lino(indented)?;

// Quoted identifiers and values
let quoted = r#"("quoted id": "value with spaces")"#;
let parsed = parse_lino(quoted)?;
```

### Streaming Parsing

`StreamParser` accepts arbitrary chunks and invokes callbacks only for complete
top-level records. Disable collection for bounded-memory callback use.

```rust
use links_notation::StreamParser;

let mut stream = StreamParser::new();
stream.set_collect(false).on_link(|link| println!("{link}"));
stream.write("profile:\n  name Ada\n")?;
stream.write("next link")?;
stream.finish()?;
```

`StreamParser::parse_chunks(chunks)` returns a lazy `Iterator`. The parser also
provides position, drain, reset, and maximum-buffer controls. See the
[runnable example](examples/streaming_parser.rs).

## Tuple Conversion

The library supports ergonomic conversion from Rust tuples to Links Notation, similar to C#'s tuple conversion feature. This allows you to create links using native Rust tuple syntax.

### Basic Usage

```rust
use links_notation::LiNo;

// Convert a 2-tuple to a link
let link: LiNo<String> = ("papa", "mama").into();
println!("{}", link); // (papa: mama)

// Convert a 3-tuple to a link
let link: LiNo<String> = ("papa", "loves", "mama").into();
println!("{}", link); // (papa: loves mama)

// Convert a 4-tuple to a link
let link: LiNo<String> = ("id", "val1", "val2", "val3").into();
println!("{}", link); // (id: val1 val2 val3)
```

### Mixed Tuple Types

You can also mix strings and `LiNo` values in tuples:

```rust
use links_notation::LiNo;

// Mix string and LiNo
let child = LiNo::Ref("child".to_string());
let link: LiNo<String> = ("parent", child).into();
println!("{}", link); // (parent: child)

// Create anonymous links from multiple LiNo values
let a = LiNo::Ref("a".to_string());
let b = LiNo::Ref("b".to_string());
let link: LiNo<String> = (a, b).into();
println!("{}", link); // (a b)
```

### Complex Nested Structures

Tuples can be nested to create complex link structures:

```rust
use links_notation::{format_links, LiNo};

// Create nested links using tuples
let loves_mama: LiNo<String> = ("lovesMama", "loves", "mama").into();
let papa: LiNo<String> = ("papa", loves_mama).into();
let son: LiNo<String> = ("son", "lovesMama").into();
let daughter: LiNo<String> = ("daughter", "lovesMama").into();

let links = vec![papa, son, daughter];
let result = format_links(&links);
println!("{}", result);
// Output:
// (papa: (lovesMama: loves mama))
// (son: lovesMama)
// (daughter: lovesMama)
```

### Supported Tuple Conversions

Tuple conversions are supported for tuples of size 2 through 12 (following Rust's standard library convention). For each tuple size N, four conversion types are implemented:

1. **All `&str`** - First element becomes ID, rest become values
   - `("id", "v1", ...)` → `(id: v1 ...)`

2. **All `String`** - Same as above but with owned strings
   - `(id.to_string(), v1.to_string(), ...)` → `(id: v1 ...)`

3. **`&str` ID with `LiNo<String>` values** - For nested links
   - `("id", lino1, lino2, ...)` → `(id: <lino1> <lino2> ...)`

4. **All `LiNo<String>`** - Creates anonymous link (no ID)
   - `(lino1, lino2, ...)` → `(<lino1> <lino2> ...)`

#### Examples by Tuple Size

```rust
use links_notation::LiNo;

// 2-tuple
let link: LiNo<String> = ("id", "value").into();  // (id: value)

// 5-tuple
let link: LiNo<String> = ("id", "v1", "v2", "v3", "v4").into();  // (id: v1 v2 v3 v4)

// 8-tuple
let link: LiNo<String> = ("id", "v1", "v2", "v3", "v4", "v5", "v6", "v7").into();

// 12-tuple (maximum)
let link: LiNo<String> = ("id", "v1", "v2", "v3", "v4", "v5", "v6", "v7", "v8", "v9", "v10", "v11").into();

// Anonymous links from LiNo tuples
let refs: Vec<LiNo<String>> = (1..=6).map(|i| LiNo::Ref(format!("v{}", i))).collect();
let link: LiNo<String> = (refs[0].clone(), refs[1].clone(), refs[2].clone(),
                          refs[3].clone(), refs[4].clone(), refs[5].clone()).into();
// Result: (v1 v2 v3 v4 v5 v6)
```

This macro-generated implementation reduces code duplication while providing compile-time type safety for all tuple sizes.

## Alternative APIs for Arbitrary-Length Links

Since Rust doesn't support variadic generics, tuples are limited to 12 elements (following Rust's standard library convention). For links with more than 12 values or when the number of values is determined at runtime, use one of these alternative APIs:

### Vec-based Conversions

Convert vectors directly to links:

```rust
use links_notation::LiNo;

// Anonymous link from Vec<&str>
let values: Vec<&str> = vec!["a", "b", "c", "d", "e"];
let link: LiNo<String> = values.into();
println!("{}", link); // (a b c d e)

// Named link from (id, Vec) tuple
let values: Vec<&str> = vec!["v1", "v2", "v3", "v4", "v5"];
let link: LiNo<String> = ("myLink", values).into();
println!("{}", link); // (myLink: v1 v2 v3 v4 v5)

// Large links with more than 12 values
let values: Vec<&str> = (1..=100).map(|_| "val").collect();
let link: LiNo<String> = ("big", values).into();
```

### LiNoBuilder (Fluent API)

Build links using a fluent API for maximum flexibility:

```rust
use links_notation::{LiNo, LiNoBuilder};

// Build a link with chained method calls
let link: LiNo<String> = LiNoBuilder::new()
    .id("myLink")
    .value("v1")
    .value("v2")
    .value("v3")
    .build();
println!("{}", link); // (myLink: v1 v2 v3)

// Build anonymous link (no ID)
let link: LiNo<String> = LiNoBuilder::new()
    .value("a")
    .value("b")
    .value("c")
    .build();
println!("{}", link); // (a b c)

// Mix values and nested LiNo elements
let nested: LiNo<String> = ("inner", "a", "b").into();
let link: LiNo<String> = LiNoBuilder::new()
    .id("outer")
    .lino(nested)
    .value("c")
    .build();
println!("{}", link); // (outer: (inner: a b) c)

// Add multiple values at once
let link: LiNo<String> = LiNoBuilder::new()
    .id("batch")
    .values(vec!["a", "b", "c", "d"])
    .build();
println!("{}", link); // (batch: a b c d)
```

### LiNo Static Methods

Create links directly using static methods:

```rust
use links_notation::LiNo;

// Create a named link with LiNo::new()
let values: Vec<LiNo<String>> = vec![
    LiNo::Ref("a".to_string()),
    LiNo::Ref("b".to_string()),
];
let link = LiNo::new(Some("myId".to_string()), values);
println!("{}", link); // (myId: a b)

// Create an anonymous link with LiNo::anonymous()
let values: Vec<LiNo<String>> = vec![
    LiNo::Ref("x".to_string()),
    LiNo::Ref("y".to_string()),
    LiNo::Ref("z".to_string()),
];
let link = LiNo::anonymous(values);
println!("{}", link); // (x y z)

// Create a reference with LiNo::reference()
let r: LiNo<String> = LiNo::reference("hello".to_string());
println!("{}", r); // hello

// Create links with arbitrary number of values
let values: Vec<LiNo<String>> = (1..=100)
    .map(|i| LiNo::Ref(format!("item{}", i)))
    .collect();
let link = LiNo::new(Some("hundred".to_string()), values);
```

### API Summary

| API | Max Length | Use Case |
|-----|-----------|----------|
| Tuple conversion | 12 | Most common cases, ergonomic syntax |
| Vec conversion | Unlimited | Runtime-determined or large fixed sets |
| LiNoBuilder | Unlimited | Fluent construction, mixing types |
| LiNo::new() | Unlimited | Direct construction with Vec |

## Syntax Examples

### Doublets (2-tuple)

```lino
papa (lovesMama: loves mama)
son lovesMama
daughter lovesMama
all (love mama)
```

### Triplets (3-tuple)

```lino
papa has car
mama has house
(papa and mama) are happy
```

### N-tuples with References

```lino
(linksNotation: links notation)
(This is a linksNotation as well)
(linksNotation supports (unlimited number (of references) in each link))
```

### Indented Structure

```lino
parent
  child1
  child2
    grandchild1
    grandchild2
```

### Multi-line Groups

A parenthesized group opens a *nested context*: its body starts fresh at
indentation level zero and follows the same rules as the root document, so a
line break inside parentheses is structure rather than decoration.

```lino
value (
  id "1"
  label "one"
)
```

The document above parses to `(value ((id 1) (label one)))` - two children, each
a link of its own - rather than to one flat list in which the boundary between
`id` and `label` would be lost. A body that stays on a single line still
collapses to a single link, so `(a b c)` is unchanged.

```rust
use links_notation::{format_links, parse_lino_to_links};

let input = r#"value (
  id "1"
  label "one"
)"#;

let links = parse_lino_to_links(input)?;
println!("{}", format_links(&links)); // (value ((id 1) (label one)))
```

### Comments

A `#` hides the rest of the line it stands on, so a document can carry prose
about itself:

```lino
# the machines this deploys to
deploy staging # only staging, for now
```

Both comments are gone by the time the document is read, leaving the single
link `(deploy staging)`. A `#` only opens a comment where a reference could
begin, so a `#` inside a token (`issue#1047`) and a `#` inside a delimited
reference (`"#"`) stay ordinary characters. At the start of a line, after any
indentation, a `#` always opens a comment. Later on a line it opens one only
when whitespace, `(`, `)`, `:` or the end of the document follows it, so
`deploy staging #` and `a b #(note)` hold a comment while `tag #release` is the
link of `tag` and `#release`: a value is never silently dropped.

A formatter keeps the same rule from the other side: a reference that begins
with a `#` is written quoted (`'#tag'`), so a document it writes reads back as
itself.

### Colons inside references

An unquoted colon separates an ID from its values. `(owl:Class)` reads as
`(owl: Class)`. Quote a reference containing a colon, for example
`'owl:Class'`, `'12:30'`, `'std::string'`, or `'https://example.com/a#b'`.

Use the `FormatConfig` builder's `.duplet(true)` to right-nest lists of more than
two values. `resolve_references(&links)` constructs ordered graph edges from
the parsed forest. See [duplet formatting](../../docs/duplet-format.md) and
[reference graph APIs](../../docs/reference-graphs.md).

### Quoting a reference

`quote_reference(text)` writes one reference so a parser reads it back as
exactly `text`, quoting it (or writing a versioned literal) only when it has
to; `needs_quoting(text)` says whether it has to. Both stay conservative, so
the result also reads back with older releases: a colon, whitespace, a
parenthesis, a quote and a leading `#` are always quoted.

```rust
use links_notation::{needs_quoting, quote_reference};

assert_eq!(quote_reference("plain"), "plain");
assert_eq!(quote_reference("12:30"), "'12:30'");
assert_eq!(quote_reference(""), "~1{}");
assert!(needs_quoting("#release"));
```

Comments are on by default, and a parser can be told to read `#` as an ordinary
character again, for documents written before comments existed:

```rust
use links_notation::{format_links, parse_lino_to_links, parse_lino_to_links_with_config, ParserConfig};

let document = "# the machines this deploys to\ndeploy staging # only staging, for now\n";
let links = parse_lino_to_links(document)?;
println!("{}", format_links(&links)); // (deploy staging)

let config = ParserConfig::without_comments();
let links = parse_lino_to_links_with_config("# a b\n", &config)?;
println!("{}", format_links(&links)); // (# a b)
```

### How references were written

`parse_lino_to_links` reads what each reference means, so `1` and `'1'` are the
same reference. `parse_lino_to_syntax_links` reads the same links with each ID
held in a `SyntaxReference`, which keeps the `value` and also the `raw` text the
reference was written as; `quote()` gives its delimiter. Equality, hashing and
formatting use the value only, and `into_values()` (or `LiNo::<String>::from`)
turns the links back into the plain ones:

```rust
use links_notation::{format_links, parse_lino_to_syntax_links, LiNo};

let links = parse_lino_to_syntax_links("(t 1 '1')")?;
let LiNo::Link { values, .. } = &links[0] else { unreachable!() };
assert_eq!(values[1], values[2]);
assert_eq!((values[1].raw_id(), values[1].quote()), (Some("1"), None));
assert_eq!((values[2].raw_id(), values[2].quote()), (Some("'1'"), Some('\'')));
let plain: Vec<LiNo<String>> = links.into_iter().map(LiNo::into_values).collect();
assert_eq!(format_links(&plain), "(t 1 1)");
```

The raw text is taken from the document as passed, comments included. A link
without a written ID (a group, or a path combined from indentation) has none.
`reference_quote(raw)` reads the delimiter from raw text on its own.
`StreamParser::syntax()` (and `StreamParser::parse_syntax_chunks`) streams the
same `LiNo<SyntaxReference>` links; `StreamParser::new()` stays in AST mode.

### Lossless syntax tree

`parse_lino_to_cst` returns a concrete syntax tree whose tokens hold every
character of the document, so printing it gives the document back exactly:
whitespace, comments, line endings and the way each reference was written.
It rejects exactly what the parser rejects.

```rust
use links_notation::parse_lino_to_cst;

let cst = parse_lino_to_cst("(t 1 '1') # note\n")?;
assert_eq!(cst.to_string(), "(t 1 '1') # note\n");
for token in cst.tokens() {
    println!("{} {:?} {:?}", token.kind, token.text(), token.quote);
}
println!("{}", cst.to_s_expression());
```

A tree is a `document` of `line`s; a `group` holds its `open_paren`, its own
lines and its `close_paren`. Tokens are `whitespace`, `newline`, `comment`,
`colon`, `open_paren`, `close_paren` and `reference`; a reference token also
carries its `value` and `quote`.

## API Reference

### Enums

#### `LiNo<T>`

Represents either a Link or a Reference:

- `Link { id: Option<T>, values: Vec<Self> }` - A link with optional ID and
  child values
- `Ref(T)` - A reference to another link

### Methods

#### Methods for `LiNo<T>`

- `is_ref() -> bool` - Returns true if this is a reference
- `is_link() -> bool` - Returns true if this is a link

### Functions

#### `parse_lino(document: &str) -> Result<LiNo<String>, ParseError>`

Parses a Links Notation document string and returns the parsed structure or an error.

#### `parse_lino_with_config(document: &str, config: &ParserConfig) -> Result<LiNo<String>, ParseError>`

Parses the same way, with the parser configured. `parse_lino_to_links` and
`parse_lino_to_links_with_config` are the same pair, returning the top-level
links rather than one document link.

These functions are the AST mode: they read what references mean.
`parse_lino_to_syntax_links[_with_config]` returns
`Vec<LiNo<SyntaxReference>>`, keeping how each ID was written, and
`parse_lino_to_cst[_with_config]` returns the lossless `CstNode` tree.

### Configuration

#### `ParserConfig`

- `comments: bool` - Whether a `#` opens a comment that runs to the end of its
  line (default: `true`)
- `max_depth: usize` - How deep links may nest: every parenthesized group and
  every indentation level is one level (default: `DEFAULT_MAX_DEPTH`, 64)
- `ParserConfig::new()` - The defaults
- `ParserConfig::without_comments()` - `#` as an ordinary character
- `ParserConfig::new().with_max_depth(n)` - Refuse links nested deeper than `n`

### Formatting

The `Display` trait is implemented for `LiNo<T>` where `T: ToString`:

- Regular format: `format!("{}", lino)` - Parenthesized output
- Alternate format: `format!("{:#}", lino)` - Line-based output

## Maintenance

### Linting and Formatting

Check code formatting:

```bash
cargo fmt --all -- --check
```

Auto-fix formatting:

```bash
cargo fmt --all
```

Run Clippy linter:

```bash
cargo clippy --all-targets --all-features -- -D warnings
```

### Pre-commit Hooks

This project uses pre-commit hooks that automatically run `cargo fmt` and
`cargo check` before commits. To set up pre-commit hooks locally:

```bash
# From repository root
pip install pre-commit
pre-commit install
```

## Dependencies

- nom (8.0) - Parser combinator library

## Error Handling

A parse error says where the document stopped making sense. Printing it gives
the line and the column, what could have stood there, and the offending line
with a caret under it:

```rust
match parse_lino("ci_gate x\nstage: rust: nextest\n") {
    Ok(parsed) => println!("Parsed: {}", parsed),
    Err(error) => eprintln!("{}", error),
}
```

```text
Syntax error at line 2, column 12: expected "(", a reference or end of line, found ":"
2 | stage: rust: nextest
  |            ^
```

The same position is available as fields, for callers that report errors
themselves rather than printing them:

```rust
use links_notation::{parse_lino, ParseError};

if let Err(ParseError::SyntaxError(error)) = parse_lino("a: b: c") {
    println!("{}:{} (byte offset {})", error.line, error.column, error.offset);
    println!("expected {:?}, found {:?}", error.expected, error.found);
}
```

`ParseError::NestingTooDeep` is returned for links nested deeper than
`ParserConfig::max_depth`, at the group or the line that is one level too deep.
The parser recurses once per level, so the limit is what turns a document that
would overflow the stack, and abort the process, into an error:

```text
Nesting too deep at line 1, column 65: nesting depth exceeds the maximum of 64
```

`ParseError::EmptyInput` is returned for input that is empty or only
whitespace. `cargo run --example parse_error_positions` prints what several
broken documents report.

## Maintenance

### Code Formatting

This project uses [rustfmt](https://github.com/rust-lang/rustfmt) for code
formatting and [clippy](https://github.com/rust-lang/rust-clippy) for linting.

#### Format all files

```bash
cargo fmt
```

#### Check formatting (without modifying files)

```bash
cargo fmt --check
```

#### Run linter

```bash
cargo clippy
```

These checks are also enforced in CI. Pull requests with formatting issues will
fail the format check.

## Binary links notation

`links_notation::binary` provides version 1 packet and LiNo document codecs.
See the [shared specification](../../docs/protocol/binary-links-notation.md) and
[cross-language example](../../examples/binary/README.md) for APIs and options.

Exact Unicode identifiers and values round-trip with the [reference literal contract](../../docs/protocol/reference-literals.md)
introduced in 0.24.0, including mixed quotes, empty strings, controls and multiline text.
