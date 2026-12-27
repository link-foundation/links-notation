# Links Notation Parser for Python

[![PyPI version](https://img.shields.io/pypi/v/links-notation.svg)](https://pypi.org/project/links-notation/)
[![Python versions](https://img.shields.io/pypi/pyversions/links-notation.svg)](https://pypi.org/project/links-notation/)
[![License](https://img.shields.io/badge/license-Unlicense-blue.svg)](../LICENSE)

Python implementation of the Links Notation parser.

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
pip install links-notation
```

## Quick Start

```python
from links_notation import Parser

parser = Parser()
links = parser.parse("defaults timeout-ms 60000")

# Access parsed links
for link in links:
    print(link)
```

## Usage

### Basic Parsing

```python
from links_notation import Parser, format_links

parser = Parser()

# The database retrieves this record by its public ID.
links = parser.parse("(papa: loves mama)")
print(links[0].id)  # 'papa'
print(len(links[0].values))  # 2

# Format links back to string
output = format_links(links)
print(output)  # (papa: loves mama)
```

### Working with Link Objects

```python
from links_notation import Link

# Create links programmatically
link = Link('parent', [Link('child1'), Link('child2')])
print(str(link))  # (parent: child1 child2)

# Access link properties
print(link.id)  # 'parent'
print(link.values[0].id)  # 'child1'

# Combine links
combined = link.combine(Link('another'))
print(str(combined))  # ((parent: child1 child2) another)
```

### Indented Syntax

```python
parser = Parser()

# Parse indented notation
text = """3:
  papa
  loves
  mama"""

links = parser.parse(text)
# Produces: (3: papa loves mama)
```

### How a Document Was Written (CST)

Parsing keeps how every ID was written. Quoting never changes a reference:
`1` and `'1'` are the same reference, so equality, `str()`, `repr()` and
`format()` stay as they were. Each parsed link also carries `raw_id`, the ID
exactly as written, and `quote`, the delimiter it was written between:

```python
from links_notation import Parser

[link] = Parser().parse("(t 1 '1')")
_, bare, quoted = link.values
bare == quoted                # True: the same reference
(bare.raw_id, bare.quote)     # ('1', None)
(quoted.raw_id, quoted.quote) # ("'1'", "'")
link.format()                 # '(t 1 1)'
```

`raw_id` is `None` for links without an ID, links built in code, and links
made by indentation path combination. Use `Parser(syntax=False)` (AST mode) to
leave it out. `reference_quote(raw)` reads the delimiter of one written
reference.

`parse_cst(input)` returns the lossless concrete syntax tree. Every character,
including comments, blank lines, indentation, quotes and line endings, belongs
to exactly one token, so the original text is always recovered:

```python
cst = Parser().parse_cst("(t 1 '1') # note\n")
str(cst)  # "(t 1 '1') # note\n"
[(token.kind, token.text) for token in cst.tokens()]
# [('open_paren', '('), ('reference', 't'), ('whitespace', ' '), ...]
cst.to_s_expression()
# (document (line (group open_paren:"(" (line reference:"t" ...)
#   close_paren:")") whitespace:" " comment:"# note" newline:"\n"))
```

A `document` node holds `line` nodes. A line holds its tokens up to and
including its line ending. A `group` node holds `(`, the lines inside it, and
`)`. Reference tokens carry `value` (what the reference means) and `quote`.
`parse_cst` parses the document first, so it refuses what `parse` refuses,
and it also refuses unbalanced parentheses. See the
[issue 364 case study](../docs/case-studies/issue-364/README.md).

### Streaming Parsing

`StreamParser` accepts arbitrary chunks and emits only complete top-level
records. Set `collect=False` for bounded-memory callback or generator use.

```python
from links_notation import StreamParser, parse_chunks

stream = StreamParser(on_link=print, collect=False)
stream.write("profile:\n  name Ada\n")
stream.finish("next link")

for link in parse_chunks(["one li", "nk\ntwo link"]):
    print(link)
```

`parse_async_chunks` provides the equivalent native async generator. The
stream also exposes `position`, `drain()`, `reset()`, and a buffer-size limit.

### Type Checking

The package ships a [PEP 561](https://peps.python.org/pep-0561/) `py.typed`
marker, so mypy, Pyright and other type checkers use its inline annotations
instead of reporting `import-untyped`:

```python
from links_notation import Link, Parser

links: list[Link] = Parser().parse("defaults timeout-ms 60000")
```

Typing status: every public function, method and class is annotated, and CI
type-checks the package with mypy (`--disallow-untyped-defs`,
`--disallow-incomplete-defs`, `--no-implicit-reexport`; see `[tool.mypy]` in
`pyproject.toml`) and runs `mypy --strict` on a consumer of the installed
wheel. Two places are deliberately loose: the parser's internal parse-tree
nodes are plain `Dict`s, and `Link.needs_parentheses` returns its argument
itself (`None` or `""`) when that is falsy, so it is typed
`Union[bool, str, None]`.

## API Reference

### Parser

The main parser class for Links Notation.

- `__init__(max_input_size: int = 10 * 1024 * 1024, max_depth: int = DEFAULT_MAX_DEPTH, comments: bool = True, syntax: bool = True)`:
  Create a parser; with `comments=False` a `#` is an ordinary character instead
  of the start of a comment; with `syntax=False` (AST mode) parsed links leave
  `raw_id` and `quote` as `None`
- `parse(input_text: str) -> List[Link]`: Parse Links Notation text into Link
  objects; raises `ParseError` when the text does not parse or nests links
  deeper than `max_depth`
- `parse_cst(input_text: str) -> CstNode`: Read the lossless concrete syntax
  tree; `str()` of it is the input
- `DEFAULT_MAX_DEPTH`: The default `max_depth`, 64, the same in every
  implementation

`max_depth` is how deep links may nest (default: 64). Every parenthesized group
and every indentation level is one level, and the lines of a document start at
level 0, so with `max_depth=1` `(a)` is accepted while `((a))`, `(a (b))` and a
group on an indented line are refused. A document nested deeper is refused with
a `ParseError` rather than recursed into until Python's recursion limit is hit.

### ParseError

Raised when parsing fails. When a document nests links deeper than
`max_depth`, it points at the group or the line that is one level too deep:

```text
Nesting too deep at line 1, column 4: nesting depth exceeds the maximum of 3
1 | ((((a))))
  |    ^
```

- `max_depth`: The deepest nesting the parser accepts, when the document nests
  deeper; `None` for any other error
- `line`, `column`: Where the offending group or line starts, counted from 1
- `offset`: The same position as a character offset from the start of the
  document
- `line_text`: The offending line, as written

`StreamParser` reports the same error as a `StreamParseError` whose `error` is
the `ParseError` and whose `line`, `column` and `offset` are counted from the
start of the stream.

### Link

Represents a link in Links Notation.

- `__init__(id: Optional[str] = None, values: Optional[List[Link]] = None)`
- `format(less_parentheses: bool = False) -> str`: Format as string
- `simplify() -> Link`: Simplify link structure
- `combine(other: Link) -> Link`: Combine with another link
- `raw_id`: The ID exactly as the parsed document wrote it, or `None`; ignored
  by `==`, `str()`, `repr()` and `format()`
- `quote`: `'`, `"` or `` ` `` when `raw_id` is quoted, otherwise `None`

### format_links

Format a list of links into Links Notation.

- `format_links(links: List[Link], less_parentheses: bool = False) -> str`

### quote_reference and needs_quoting

- `quote_reference(reference: Optional[str]) -> str`: one reference written so
  a parser reads it back exactly, preserving line breaks and tabs
- `needs_quoting(reference: str) -> bool`: whether `quote_reference` changes
  the text; raises `TypeError` for anything but a string

## Examples

### Doublets (2-tuple)

```python
parser = Parser()
text = """
papa (lovesMama: loves mama)
son lovesMama
daughter lovesMama
"""
links = parser.parse(text)
```

### Triplets (3-tuple)

```python
text = """
papa has car
mama has house
(papa and mama) are happy
"""
links = parser.parse(text)
```

### Quoted References

```python
# References with special characters need quotes
text = '("has space": "value with: colon")'
links = parser.parse(text)
```

An unquoted colon separates an ID from its values. `(owl:Class)` reads as
`(owl: Class)`. Quote a reference containing a colon, for example
`'owl:Class'`, `'12:30'`, `'std::string'`, or `'https://example.com/a#b'`.

An even run of quotes (`""`, `''`, ...) followed by whitespace up to the end of
its line is the empty reference, so `a ""` on one line never reaches into the
lines after it.

`quote_reference(text)` writes one reference so that a parser reads it back as
exactly `text`, and
`needs_quoting(text)` reports whether that changes the text. Both stay
conservative: colons, whitespace, parentheses, quotes and a leading `#` are
still quoted.

```python
from links_notation import needs_quoting, quote_reference

quote_reference("plain")    # 'plain'
quote_reference("12:30")    # "'12:30'"
quote_reference("")         # '~1{}'
needs_quoting("#release")   # True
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

```python
text = """value (
  id "1"
  label "one"
)"""
print(format_links(parser.parse(text)))
# (value ((id 1) (label one)))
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
when a space, a tab, a line break, `(`, `)`, `:` or the end of the document
follows it, so a value is never dropped: `tag #release` is the link of `tag`
and `#release`, while `a: b # why` and `a: b #` hold a comment.

A formatter keeps the same rule from the other side: a reference that begins
with a `#` is written quoted (`'#tag'`), so a document it writes reads back as
itself.

Comments are on by default, and a parser can be told to read `#` as an ordinary
character again, for documents written before comments existed:

```python
document = "# the machines this deploys to\ndeploy staging # only staging, for now\n"
print(format_links(Parser().parse(document)))  # (deploy staging)

print(format_links(Parser(comments=False).parse("# a b\n")))  # (# a b)
```

## Development

### Running Tests

```bash
# Install development dependencies
pip install pytest

# Run tests
pytest
```

### Building

```bash
pip install build
python -m build
```

## Maintenance

### Linting and Formatting

This project uses [Black](https://github.com/psf/black) for code formatting,
[isort](https://pycqa.github.io/isort/) for import sorting,
[flake8](https://flake8.pycqa.org/en/latest/) for linting, and
[mypy](https://mypy-lang.org/) for type checking.

Install linting tools:

```bash
pip install ".[lint]"
# Or install all dev dependencies
pip install ".[dev]"
```

#### Format all code files

```bash
black .
isort .
```

#### Check formatting (without modifying files)

```bash
black --check --diff .
isort --check-only --diff .
flake8 --max-line-length=120
mypy
```

These checks are enforced in CI. Pull requests with unformatted code will fail
the lint check.

### Pre-commit Hooks

This project uses pre-commit hooks that automatically run Black, isort, and
flake8 before commits. To set up pre-commit hooks locally:

```bash
# From repository root
pip install pre-commit
pre-commit install
```

## License

This project is released into the public domain under the [Unlicense](../LICENSE).

## Links

- [Main Repository](https://github.com/link-foundation/links-notation)
- [PyPI Package](https://pypi.org/project/links-notation/)
- [Documentation](https://link-foundation.github.io/links-notation/)

Exact Unicode identifiers and values round-trip with the [reference literal contract](../docs/protocol/reference-literals.md)
introduced in 0.24.0, including mixed quotes, empty strings, controls and multiline text.
