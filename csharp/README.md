# Links Notation Parser for C&#35;

C&#35; implementation of the Links Notation parser using Pegasus parser
generator and Platform.Collections.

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

### Package Manager

```text
Install-Package links-notation
```

### .NET CLI

```bash
dotnet add package links-notation
```

### PackageReference

```xml
<PackageReference Include="links-notation" Version="0.31.2" />
```

## Build from Source

Clone the repository and build:

```bash
git clone https://github.com/link-foundation/links-notation.git
cd links-notation/csharp
dotnet build Link.Foundation.Links.Notation.sln
```

## Test

Run tests:

```bash
dotnet test
```

## Usage

### Basic Parsing

```csharp
using Link.Foundation.Links.Notation;

// Create parser
var parser = new Parser();

// Parse Links Notation format string
string input = @"papa (lovesMama: loves mama)
son lovesMama
daughter lovesMama
all (love mama)";

var links = parser.Parse(input);

// Access parsed links
foreach (var link in links)
{
    Console.WriteLine(link.ToString());
}
```

### Converting Back to String

```csharp
using Link.Foundation.Links.Notation;

// Format links back to string
string formatted = links.Format();
Console.WriteLine(formatted);
```

### Working with Links

```csharp
// Create link programmatically
var link = new Link<string>("id", new[] { "value1", "value2" });

// Access link properties
Console.WriteLine($"ID: {link.Id}");
foreach (var value in link.Values)
{
    Console.WriteLine($"Value: {value}");
}
```

### Advanced Usage with Generic Types

```csharp
// Using numeric link addresses
var parser = new Parser<ulong>();
var numericLinks = parser.Parse("(1: 2 3)");

// Working with custom address types
var customParser = new Parser<Guid>();
```

### Streaming Parsing

`StreamParser` accepts arbitrary chunks and raises `LinkParsed` only for
complete top-level records. Disable collection for bounded-memory event use.

```csharp
var stream = new StreamParser { Collect = false };
stream.LinkParsed += Console.WriteLine;
stream.Write("profile:\n  name Ada\n");
stream.Finish("next link");
```

`ParseChunks` and `ParseChunksAsync` expose native enumerable adapters. The
parser also provides `Position`, `Drain`, `Reset`, and `MaxBufferSize`.

### How a Document Was Written (CST)

Parsing keeps how every ID was written. Quoting never changes a reference: `1`
and `'1'` are the same reference, so `Equals`, `GetHashCode`, `ToString` and
`Format` stay as they were. Each parsed link also carries `RawId`, the ID
exactly as written, and `Quote`, the delimiter it was written between:

```csharp
var link = new Parser().Parse("(t 1 '1')")[0];
var (bare, quoted) = (link.Values![1], link.Values[2]);
bare == quoted;                // true: the same reference
(bare.RawId, bare.Quote);      // ("1", null)
(quoted.RawId, quoted.Quote);  // ("'1'", '\'')
link.ToString();               // "(t 1 1)"
```

`RawId` is `null` for links without an ID, links built in code, and links made
by indentation path combination; `StreamParser` keeps it. Set it on a link
built in code with `new Link<string>("a") { RawId = "'a'" }` or
`link.WithRawId("'a'")`. `Link<T>.ReferenceQuote(raw)` reads the delimiter of
one complete written reference. Use `new Parser { Syntax = false }` (AST mode)
to leave the metadata out.

`ParseCst(input)` returns the lossless concrete syntax tree. Every character,
including comments, blank lines, indentation, quotes and line endings, belongs
to exactly one token, so the original text is always recovered:

```csharp
var cst = new Parser().ParseCst("(t 1 '1') # note\n");
cst.ToString(); // "(t 1 '1') # note\n"
cst.Tokens().Select(token => (token.Kind, token.Text));
// (OpenParen, "("), (Reference, "t"), (Whitespace, " "), ...
cst.ToSExpression();
// (document (line (group open_paren:"(" (line reference:"t" ...)
//   close_paren:")") whitespace:" " comment:"# note" newline:"\n"))
```

A `Document` node holds `Line` nodes. A line holds its tokens up to and
including its line ending. A `Group` node holds `(`, the lines inside it, and
`)`. Reference tokens carry `Value` (what the reference means) and `Quote`.
`ParseCst` throws a `ParseException` exactly when `Parse` does. See
[the issue 364 case study](../docs/case-studies/issue-364/README.md).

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

```csharp
var links = new Parser().Parse(@"value (
  id ""1""
  label ""one""
)");

Console.WriteLine(links[0]); // (value ((id 1) (label one)))
```

### Colons, Empty Quotes and Quoting References

An unquoted colon separates an ID from its values. `(owl:Class)` reads as
`(owl: Class)`. Quote a reference containing a colon, for example
`'owl:Class'`, `'12:30'`, `'std::string'`, or `'https://example.com/a#b'`.

An even run of quotes followed by whitespace up to the end of its line (`a ""`)
is the empty reference, whatever later lines hold; an even run followed directly
by text (`""x`) still opens a reference that may span lines.

`Link<T>.QuoteReference` writes one reference so a parser reads it back as
exactly that text, and `Link<T>.NeedsQuoting` says whether it has to be quoted.
Both are deliberately conservative: colons, whitespace, parentheses, quotes and
a leading `#` are still quoted, so the text also reads back with older releases.

```csharp
var links = new Parser().Parse("meeting: '12:30' 'https://example.com/a#b'\n");
Console.WriteLine(links[0]); // (meeting: '12:30' 'https://example.com/a#b')

Link<string>.QuoteReference("plain");  // plain
Link<string>.QuoteReference("12:30");  // '12:30'
Link<string>.QuoteReference("");       // ~1{}
Link<string>.NeedsQuoting("#release"); // true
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
indentation, a `#` always opens a comment; later on a line it opens one only
when whitespace, `(`, `)`, `:` or the end of the document follows it. So
`a: b # why` and `a: b #` hold a comment, while `tag #release` is the link of
`tag` and `#release`: a value is never silently dropped.

A formatter keeps the same rule from the other side: a reference that begins
with a `#` is written quoted (`'#tag'`), so a document it writes reads back as
itself.

Comments are on by default, and a parser can be told to read `#` as an ordinary
character again, for documents written before comments existed:

```csharp
var links = new Parser().Parse("# the machines this deploys to\ndeploy staging # only staging, for now\n");
Console.WriteLine(links[0]); // (deploy staging)

var plain = new Parser(comments: false);
Console.WriteLine(plain.Parse("# a b\n")[0]); // (# a b)
```

## API Reference

### Classes

- **Parser\<TLinkAddress\>**: Main parser class for converting strings to links
  (`new Parser(comments: false)` reads `#` as an ordinary character)
- **Link\<TLinkAddress\>**: Represents a single link with ID and values
- **LinksGroup\<TLinkAddress\>**: Container for grouping related links
- **ParseException**: Thrown when a document does not parse
- **CstNode** / **CstKind**: The lossless concrete syntax tree returned by
  `Parser.ParseCst`

### Error Handling

`Parse` throws a `ParseException` whose message says where the document stopped
making sense and quotes the offending line with a caret under it:

```csharp
try
{
    new Parser().Parse("ci_gate x\nstage: rust: nextest\n");
}
catch (ParseException error)
{
    Console.Error.WriteLine(error.Message);
    Console.Error.WriteLine($"{error.Line}:{error.Column} (offset {error.Offset})");
}
```

```text
Syntax error at line 2, column 12: unexpected ":"
2 | stage: rust: nextest
  |            ^
```

`ParseException` derives from `FormatException`, so callers that already catch
`FormatException` keep working, and carries `Offset`, `Line`, `Column`, `Found`,
`LineText`, `Summary` and `Snippet` for callers that report errors themselves.

### Nesting Limit

`Parser.MaxDepth` is how deep links may nest (default: `Parser.DefaultMaxDepth`,
64, the same in every implementation). Every parenthesized group and every
indentation level is one level, and the lines of a document start at level 0,
so with `new Parser(comments: true, maxDepth: 1)` `(a)` is accepted while
`((a))`, `(a (b))` and a group on an indented line are refused. A document
nested deeper is refused with a `ParseException` whose `MaxDepth` is set, rather
than recursed into until the stack runs out, and which points at the group or
the line that is one level too deep:

```text
Nesting too deep at line 1, column 4: nesting depth exceeds the maximum of 3
1 | ((((a))))
  |    ^
```

`MaxDepth` is `null` for any other error. `StreamParser` reports the same error
as a `StreamParseException` whose `ParseError` is the `ParseException` and whose
`Line`, `Column` and `Offset` are counted from the start of the stream.

### Extension Methods

- **IListExtensions.Format()**: Converts list of links back to string format
- **ILinksGroupListExtensions**: Additional operations for link groups

## Maintenance

### Linting and Formatting

Check code formatting:

```bash
dotnet format --verify-no-changes --verbosity diagnostic
```

Auto-fix formatting:

```bash
dotnet format
```

### Pre-commit Hooks

This project uses pre-commit hooks. To set up pre-commit hooks locally:

```bash
# From repository root
pip install pre-commit
pre-commit install
```

Note: C# formatting checks are integrated into the CI pipeline using
`dotnet format`.

## Dependencies

- .NET 10.0
- Microsoft.CSharp (4.7.0)
- Pegasus (4.1.0)
- Platform.Collections (0.3.2)

## Maintenance

### Code Formatting

This project uses [dotnet format](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-format)
for code formatting.

#### Format all files

```bash
dotnet format
```

#### Check formatting (without modifying files)

```bash
dotnet format --verify-no-changes
```

These checks are also enforced in CI. Pull requests with formatting issues will
fail the format check.

## Documentation

For complete API documentation, visit:
[Link.Foundation.Links.Notation Documentation](https://link-foundation.github.io/links-notation/csharp/api/Link.Foundation.Links.Notation.html)

## Binary links notation

Version 1 codecs support raw packets and the marker-point LiNo mapping. See the
[shared specification](../docs/protocol/binary-links-notation.md) and
[cross-language example](../examples/binary/README.md) for APIs and options.

Exact Unicode identifiers and values round-trip with the [reference literal contract](../docs/protocol/reference-literals.md)
introduced in 0.24.0, including mixed quotes, empty strings, controls and multiline text.
