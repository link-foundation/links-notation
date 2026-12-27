# Links Notation Parser for Go

[![Actions Status](https://github.com/link-foundation/links-notation/actions/workflows/js.yml/badge.svg)](https://github.com/link-foundation/links-notation/actions/workflows/js.yml)
[![Go Reference](https://pkg.go.dev/badge/github.com/link-foundation/links-notation/go.svg)](https://pkg.go.dev/github.com/link-foundation/links-notation/go)

Go implementation of Link Foundation's Links Notation (Lino) parser and formatter.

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
two profiles. See the [authoring guide](../docs/checking-documents.md).

## Installation

```bash
go get github.com/link-foundation/links-notation/go
```

## Quick Start

```go
package main

import (
    "fmt"
    "log"

    lino "github.com/link-foundation/links-notation/go"
)

func main() {
    // Parse links notation
    links, err := lino.Parse("defaults timeout-ms 60000")
    if err != nil {
        log.Fatal(err)
    }

    // Format back to string
    output := lino.Format(links)
    fmt.Println(output)
}
```

## Features

- Parse Links Notation (Lino) into structured Link objects
- Format Link objects back to Lino notation
- Support for inline and indented syntax
- `#` comments, on by default and switchable off
- Quoted strings with special characters
- Triple-quoted strings for embedded quotes
- Configurable formatting with `FormatConfig`
- Full compatibility with the other six implementations (C#, JavaScript, Rust, Python, Java, PHP)

## Streaming Parsing

`StreamParser` accepts arbitrary string or byte chunks and emits complete
top-level records through returned slices or `OnLink`. Disable collection when
the callback should retain only the unresolved record.

```go
stream := lino.NewStreamParser()
stream.Collect = false
stream.OnLink = func(link *lino.Link) { fmt.Println(link) }
stream.Feed("profile:\n  name Ada\n")
stream.Finish("next link")
```

It also implements `io.Writer`; `ParseChunks` exposes a lazy `iter.Seq2`.
`Position`, `Drain`, `Reset`, and `MaxBufferSize` support long-lived streams.

## How References Were Written

A parsed link records its ID exactly as the document wrote it in `RawID`, and
`Quote()` derives the delimiter from it. `1` and `'1'` are still the same
reference: `Equal`, `String`, `Format` and `FormatWithConfig` ignore `RawID`.

```go
links, _ := lino.Parse("(t 1 '1')")
bare, quoted := links[0].Values[1], links[0].Values[2]
fmt.Println(*bare.RawID, *quoted.RawID)      // 1 '1'
fmt.Printf("%q %q\n", bare.Quote(), quoted.Quote()) // "" "'"
fmt.Println(bare.Equal(quoted), links[0])    // true (t 1 1)
```

`RawID` is `nil` for a link without an ID, a link built in code, a link made by
combining the lines of an indented document, and every link read in AST mode
(`parser.Syntax = false`). `Quote()` returns `"'"`, `"\""` or `` "`" `` for a
quoted ID and `""` otherwise; `ReferenceQuote(raw)` does the same for any
reference text. The stream parser keeps the metadata of the parser it wraps.

## Concrete Syntax Tree

`parser.ParseCst(input)` parses the document with the parser's options, so it
fails whenever `Parse` fails (and also when parentheses do not balance, with
`ErrUnbalancedParentheses`), then returns a lossless `*CstNode` tree: every byte
of the input, comments, whitespace and line endings included, belongs to exactly
one token, so `cst.String() == input`.

```go
cst, _ := lino.NewParser().ParseCst("(t 1 '1') # note")
fmt.Println(cst.String() == "(t 1 '1') # note") // true
fmt.Println(cst.SExpression())
// (document (line (group open_paren:"(" (line reference:"t" whitespace:" " reference:"1" whitespace:" " reference:"'1'") close_paren:")") whitespace:" " comment:"# note"))
```

Nodes are `document`, `line` (up to and including its line ending) and `group`
(`(`, its lines, `)`); tokens are `whitespace`, `newline`, `comment`,
`open_paren`, `close_paren`, `colon` and `reference`. A `CstNode` has `Kind`,
`Children`, `Value` (a reference token's decoded value, else `nil`), `Quote`
(a quoted reference's delimiter, else `""`), `Text()`, `String()`, `Tokens()`
and `SExpression()`.

## API Reference

### Types

#### Link

```go
type Link struct {
    ID     *string
    Values []*Link
    RawID  *string // How a parsed ID was written; ignored by Equal and formatting
}
```

Represents a link in Lino notation. A link can be:
- A reference (ID only, no values)
- A link with ID and values
- A link with only values (no ID)

#### FormatConfig

```go
type FormatConfig struct {
    LessParentheses  bool   // Omit parentheses when safe
    IndentString     string // String for indentation (default: "  ")
    PreferInline     bool   // Prefer inline over indented format
    IndentByRefCount int    // Indent when ref count >= this value
    IndentByLength   int    // Indent when line length > this value
    GroupConsecutive bool   // Group consecutive links with same ID
}
```

### Functions

#### Parse

```go
func Parse(input string) ([]*Link, error)
```

Parses Lino notation text into a slice of Link objects.

#### NewParser

```go
func NewParser() *Parser
```

Creates a parser with the default limits and with `#` comments on. Setting
`Comments` to `false` on it reads `#` as an ordinary character instead.

- `MaxInputSize` - The largest document accepted, in bytes (default: 10 MB)
- `MaxDepth` - How deep links may nest (default: `DefaultMaxDepth`, which is
  64); see [Nesting Depth](#nesting-depth)
- `Comments` - Whether `#` starts a comment (default: `true`)
- `Syntax` - Whether parsed links record `RawID`; `false` is AST mode
  (default: `true`)

#### Format

```go
func Format(links []*Link) string
```

Formats a collection of Links as a multi-line string.

#### FormatWithConfig

```go
func FormatWithConfig(links []*Link, config *FormatConfig) string
```

Formats Links using the specified FormatConfig.

#### QuoteReference and NeedsQuoting

```go
func QuoteReference(reference string) string
func NeedsQuoting(reference string) bool
```

`QuoteReference` writes one reference so that a parser reads it back as exactly
that text. Tabs and line breaks stay readable. `NeedsQuoting` reports whether
`QuoteReference`
changes the text. Both are conservative: a colon, whitespace, a parenthesis, a
quote and a leading `#` are always quoted, so the text reads back with older
releases too.

```go
lino.QuoteReference("plain")    // plain
lino.QuoteReference("12:30")    // '12:30'
lino.QuoteReference("#release") // '#release'
lino.NeedsQuoting("plain")      // false
```

### Link Methods

#### NewRef

```go
func NewRef(id string) *Link
```

Creates a new reference Link (ID only, no values).

#### NewLink

```go
func NewLink(id *string, values []*Link) *Link
```

Creates a new Link with optional ID and values.

#### Link.IsRef

```go
func (l *Link) IsRef() bool
```

Returns true if this Link is a simple reference (ID only).

#### Link.IsLink

```go
func (l *Link) IsLink() bool
```

Returns true if this Link has values.

#### Link.Format

```go
func (l *Link) Format(lessParentheses bool) string
```

Formats the link as a string.

#### Link.Equal

```go
func (l *Link) Equal(other *Link) bool
```

Checks equality with another Link.

## Examples

### Basic Parsing

```go
// Parse a simple link
links, _ := lino.Parse("(papa has car)")

// Parse with ID and values
links, _ := lino.Parse("(address: source target)")

// Parse multiple links
links, _ := lino.Parse(`(papa has car)
(mama has house)`)
```

### Quoted References

```go
// References with spaces need quotes
links, _ := lino.Parse(`("New York": city state)`)

// Special characters
links, _ := lino.Parse(`('key with: colons': 'value')`)

// Quote references with colons.
links, _ = lino.Parse("time '12:30'\n" +
    "url 'https://example.com/a#b'\n'std::string': type")
```

### Indented Syntax

```go
// Indented format is equivalent to inline
indented := `id:
  value1
  value2`

inline := "(id: value1 value2)"

// Both produce the same result
indentedLinks, _ := lino.Parse(indented)
inlineLinks, _ := lino.Parse(inline)
```

### Nested Links

```go
links, _ := lino.Parse("(outer: (inner: value))")

// Deep nesting
links, _ := lino.Parse("(a: (b: (c: (d: value))))")
```

### Custom Formatting

```go
id := "id"
link := lino.NewLink(&id, []*lino.Link{
    lino.NewRef("value1"),
    lino.NewRef("value2"),
})

// Less parentheses mode
output := link.Format(true) // "id: value1 value2"

// Using FormatConfig
config := lino.DefaultFormatConfig().
    WithLessParentheses(true).
    WithIndentByRefCount(3)
output = link.FormatWithConfig(config)
```

## Syntax Overview

### Doublets (2-tuple)

```lino
papa (lovesMama: loves mama)
son lovesMama
daughter lovesMama
```

### Triplets (3-tuple)

```lino
papa has car
mama has house
(papa and mama) are happy
```

### Sequences (N-tuple)

```lino
I'm a friendly AI.
(I'm a friendly AI too.)
(linksNotation: links notation)
use linksNotation
```

### Indented Syntax

Here an external database looks up the record by ID `3`.

```lino
3:
  papa
  loves
  mama
```

Equivalent to: `(3: papa loves mama)`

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

```go
document := `value (
  id "1"
  label "one"
)`

links, _ := lino.Parse(document)
fmt.Println(lino.Format(links)) // (value ((id 1) (label one)))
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
reference (`"#"`) stay ordinary characters. Where a reference could begin, a
`#` opens a comment when only indentation stands before it on its line, or when
whitespace, `(`, `)`, `:` or the end of the document follows it. Otherwise it
starts a value: `tag #release` is the link of `tag` and `#release`, while
`a: b # why`, `a: b #` and a line that starts with `#release` hold comments.

A formatter keeps the same rule from the other side: a reference that begins
with a `#` is written quoted (`'#tag'`), so a document it writes reads back as
itself.

Comments are on by default, and a parser can be told to read `#` as an ordinary
character again, for documents written before comments existed:

```go
document := "# the machines this deploys to\ndeploy staging # only staging, for now\n"
links, _ := lino.Parse(document)
fmt.Println(lino.Format(links)) // (deploy staging)

parser := lino.NewParser()
parser.Comments = false
plain, _ := parser.Parse("# a b\n")
fmt.Println(lino.Format(plain)) // (# a b)
```

### Nesting Depth

Every parenthesized group and every indentation level is one level of nesting;
the lines of a document are at level 0, and indentation inside a group counts on
top of the group's own level. The parser recurses once per level, so it refuses
a document nested deeper than `MaxDepth` (default: `DefaultMaxDepth`, which is
64) with an error instead of recursing until the goroutine stack is exhausted,
which would end the whole process.

The error is a `*ParseError` that `errors.Is` matches against
`ErrNestingTooDeep`. It points at the group or the line that is one level too
deep:

- `MaxDepth` - The deepest nesting allowed, when the document is nested deeper;
  `0` for any other error
- `Pos` - Byte offset of the offending position from the start of the document
- `Line`, `Column` - Where the offending position is, counted from 1
- `LineText` - The offending line, as written
- `Summary()` and `Snippet()` - The first line of the message, and the offending
  line with a caret under the offending column

```go
parser := lino.NewParser()
parser.MaxDepth = 3
_, err := parser.Parse("((((a))))")

var parseError *lino.ParseError
if errors.Is(err, lino.ErrNestingTooDeep) && errors.As(err, &parseError) {
    fmt.Println(parseError.Line, parseError.Column) // 1 4
    fmt.Println(err)
}
```

```text
Nesting too deep at line 1, column 4: nesting depth exceeds the maximum of 3
1 | ((((a))))
  |    ^
```

A `StreamParser` uses the limit of the parser it is created with, and wraps the
error in a `*StreamParseError` whose `Line`, `Column` and `Offset` count from
the start of the stream.

## Testing

```bash
cd go
go test -v
```

## License

[Unlicense](../LICENSE)

Exact Unicode identifiers and values round-trip with the [reference literal contract](../docs/protocol/reference-literals.md)
introduced in 0.24.0, including mixed quotes, empty strings, controls and multiline text.
