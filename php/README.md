# Links Notation Parser for PHP

PHP implementation of the Links Notation (lino) parser and formatter.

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

### Composer

```bash
composer require link-foundation/links-notation
```

Or add the dependency to your `composer.json`:

```json
{
    "require": {
        "link-foundation/links-notation": "^0.35"
    }
}
```

### Local Development Setup

For contributors working on the source code:

```bash
cd php
composer install
```

## Test

Run tests:

```bash
composer run-script test
```

## Lint

Check the coding standard (PSR-12):

```bash
composer run-script lint
```

Fix what can be fixed automatically:

```bash
composer run-script lint:fix
```

## Usage

### Basic Parsing

```php
<?php

require __DIR__ . '/vendor/autoload.php';

use LinkFoundation\LinksNotation\Parser;

$parser = new Parser();

$input = <<<'LINO'
papa (lovesMama: loves mama)
son lovesMama
daughter lovesMama
all (love mama)
LINO;

foreach ($parser->parse($input) as $link) {
    echo $link, PHP_EOL;
}
```

### Working with Links

```php
use LinkFoundation\LinksNotation\Link;

$parent = new Link('parent', [new Link('child1'), new Link('child2')]);

echo $parent;                    // (parent: child1 child2)
echo $parent->id;                // parent
echo count($parent->values);     // 2
echo $parent->format(true);      // parent: child1 child2
```

### Formatting a Document

```php
use LinkFoundation\LinksNotation\Formatter;
use LinkFoundation\LinksNotation\Parser;

$parser = new Parser();
$links = $parser->parse("papa lovesMama\nson lovesMama");

echo Formatter::formatLinks($links);        // (papa lovesMama)\n(son lovesMama)
echo Formatter::formatLinks($links, true);  // papa lovesMama\nson lovesMama
```

### Formatting Options

```php
use LinkFoundation\LinksNotation\FormatConfig;
use LinkFoundation\LinksNotation\Link;

$link = new Link('id', [new Link('1'), new Link('2'), new Link('3'), new Link('4')]);

$config = new FormatConfig(maxInlineRefs: 3, preferInline: false);

echo $link->format($config);
// id:
//   1
//   2
//   3
//   4
```

### Nested Structures

```php
use LinkFoundation\LinksNotation\Formatter;
use LinkFoundation\LinksNotation\Parser;

$parser = new Parser();

$input = <<<'LINO'
parent
  child1
  child2
    grandchild
LINO;

echo Formatter::formatLinks($parser->parse($input));
```

### Streaming Parsing

`StreamParser` accepts arbitrary chunks and invokes a callback only for complete
top-level records. Set `collect: false` for bounded-memory processing.

```php
use LinkFoundation\LinksNotation\StreamParser;

$stream = new StreamParser(
    onLink: static fn ($link) => print "$link\n",
    collect: false,
);
$stream->write("profile:\n  name Ada\n");
$stream->finish('next link');
```

`StreamParser::parseChunks($chunks)` returns a lazy `Generator`; position,
drain, reset, and maximum-buffer controls are also available.

### How References Were Written

A parsed link remembers how its ID was written. `1` and `'1'` are still the same
reference, but `getRawId()` returns the ID exactly as written, and `getQuote()`
the quote character it was written between:

```php
[$link] = (new Parser())->parse("(t 1 '1')");
[, $bare, $quoted] = $link->values;

$bare->getRawId();    // '1'
$quoted->getRawId();  // "'1'"
$quoted->getQuote();  // "'"
$bare->getQuote();    // null
$bare->equals($quoted); // true
echo $link;             // (t 1 1)
```

`equals()`, `==`, formatting, `__toString()`, `json_encode()` and `serialize()`
ignore this metadata. `getRawId()` is `null` for a link without an ID, a link
built in code, and a link made by combining the lines of an indented document.
`new Parser(syntax: false)` (AST mode) does not record it at all.

### Concrete Syntax Tree

`parseCst()` returns a lossless concrete syntax tree: every character, including
comments, whitespace and line endings, belongs to exactly one token, so
`(string) $cst === $input`.

```php
use LinkFoundation\LinksNotation\CstKind;

$cst = (new Parser())->parseCst("(t 1 '1') # note\n");
echo $cst->toSExpression();
// (document (line (group open_paren:"(" (line reference:"t" whitespace:" " reference:"1"
//   whitespace:" " reference:"'1'") close_paren:")") whitespace:" " comment:"# note" newline:"\n"))

foreach ($cst->tokens() as $token) {
    if ($token->kind === CstKind::REFERENCE) {
        echo $token->text(), ' => ', $token->value, ' ', $token->quote ?? '-', "\n";
    }
}
```

The input is parsed first, so `parseCst()` throws whatever `parse()` throws; it
also throws a `ParseException` when the parentheses are unbalanced.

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

### Indented ID Syntax

Here an external database looks up the record by ID `3`.

```lino
3:
  papa
  loves
  mama
```

This is equivalent to:

```lino
(3: papa loves mama)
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

```php
$input = <<<'LINO'
value (
  id "1"
  label "one"
)
LINO;

echo Formatter::formatLinks($parser->parse($input)); // (value ((id 1) (label one)))
```

### Comments

A `#` hides the rest of the line it stands on, so a document can carry prose
about itself:

```lino
# the machines this deploys to
deploy staging # only staging, for now
```

Both comments are gone by the time the document is read, leaving the single
link `(deploy staging)`. A `#` opens a comment at the start of a line, and
later on a line when it follows whitespace and is followed by whitespace, a
parenthesis, a colon or the end of the document. Every other `#` is an
ordinary character: inside a token (`issue#1047`), inside a delimited
reference (`"#"`), and at the start of a value (`tag #release` reads as the
link of `tag` and `#release`). `Comments::stripComments($document)` blanks
exactly the comments the parser skips.

An unquoted colon separates an ID from its values. `(owl:Class)` reads as
`(owl: Class)`. Quote a reference containing a colon, for example
`'owl:Class'`, `'12:30'`, `'std::string'`, or `'https://example.com/a#b'`.

An even run of quotes followed by whitespace never
reaches past its line, so `a ""` followed by `b ""` on the next line reads as
two links, each holding the empty reference.

A formatter keeps the same rule from the other side: a reference that begins
with a `#` is written quoted (`'#tag'`), so a document it writes reads back as
itself.

Comments are on by default, and a parser can be told to read `#` as an ordinary
character again, for documents written before comments existed:

```php
$document = "# the machines this deploys to\ndeploy staging # only staging, for now\n";
echo Formatter::formatLinks((new Parser())->parse($document)); // (deploy staging)

$plain = new Parser(comments: false);
echo Formatter::formatLinks($plain->parse("# a b\n")); // (# a b)
```

### Multi-Quote Strings

Any number of identical quote characters (`'`, `"` or `` ` ``) opens a string,
and the same number closes it. Doubling the opening sequence inside the string
escapes it.

```lino
("simple" 'simple' `simple`)
(""text with " inside"")
(```const x = 1;```)
```

## API Reference

### Classes

#### `LinkFoundation\LinksNotation\Parser`

Main parser class for converting strings into links.

- `__construct(int $maxInputSize = 10485760, int $maxDepth = Parser::DEFAULT_MAX_DEPTH, bool $comments = true,
  bool $syntax = true)` - create a parser with optional limits, with `#` comments on unless `$comments` is
  `false`, and recording how IDs were written unless `$syntax` is `false` (AST mode)
- `parse(string $input): Link[]` - parse a lino string and return the links
  - throws `InvalidArgumentException` when the input exceeds `$maxInputSize`
  - throws `LinkFoundation\LinksNotation\ParseException` when the input cannot be parsed,
    or nests links deeper than `$maxDepth`
- `parseCst(string $input): CstNode` - parse, then return the lossless concrete syntax tree
- `Parser::DEFAULT_MAX_DEPTH` - the default `$maxDepth`, 64, the same in every implementation

`$maxDepth` is how deep links may nest (default: 64). Every parenthesized group
and every indentation level is one level, and the lines of a document start at
level 0, so with `maxDepth: 1` `(a)` is accepted while `((a))`, `(a (b))` and a
group on an indented line are refused. A document nested deeper is refused with
a `ParseException` rather than recursed into until PHP runs out of memory.

#### `LinkFoundation\LinksNotation\Link`

Represents a single link with an id and values.

- `__construct(?string $id = null, ?Link[] $values = null)` - create a link
- `public ?string $id` - link identifier
- `public Link[] $values` - child values/links
- `__toString(): string` - convert the link to its string form
- `format(bool|FormatConfig $lessParentheses = false, bool $isCompoundValue = false): string` - format the link
- `equals(mixed $other): bool` - structural equality with another link
- `simplify(): Link` - unwrap a link that only holds a single value
- `combine(Link $other): Link` - combine two links into a single one
- `getValuesString(): string` - format the values without the surrounding link
- `toLinkOrIdString(): string` - format as an id when the link is a bare reference
- `static escapeReference(?string $reference): string` - quote a reference when needed
- `static quoteReference(?string $reference): string` - preserve tabs and line breaks
- `static needsQuoting(string $reference): bool` - `true` when `quoteReference` would change the reference
- `getRawId(): ?string` / `setRawId(?string $rawId): void` - the ID exactly as the document wrote it
- `getQuote(): ?string` - the quote character the ID was written between, or `null`
- `static referenceQuote(?string $raw): ?string` - the quote character of one complete
  quoted reference, or `null`

#### `LinkFoundation\LinksNotation\CstNode`

One node (`document`, `line`, `group`) or token (`whitespace`, `newline`,
`comment`, `open_paren`, `close_paren`, `colon`, `reference`) of a concrete
syntax tree; the kinds are the `CstKind` constants.

- `public string $kind`, `public CstNode[] $children` - empty for a token
- `public ?string $value` - a reference token's decoded value
- `public ?string $quote` - a quoted reference token's delimiter
- `text(): string`, `__toString(): string` - the exact text
- `tokens(): CstNode[]` - every token in document order
- `toSExpression(): string` - the tree as an S-expression

#### `LinkFoundation\LinksNotation\Formatter`

- `static formatLinks(Link[] $links, bool|FormatConfig $lessParentheses = false): string` - format a document

#### `LinkFoundation\LinksNotation\FormatConfig`

Formatting options.

- `lessParentheses` - omit the outer parentheses (default `false`)
- `maxLineLength` - line length that triggers indentation (default `80`)
- `indentLongLines` - enable the line length rule (default `false`)
- `maxInlineRefs` - number of inline references that triggers indentation (default `null`)
- `groupConsecutive` - merge consecutive links with the same id (default `false`)
- `indentString` - string used for one indentation level (default two spaces)
- `preferInline` - keep links inline whenever possible (default `true`)
- `shouldIndentByLength(string $line): bool`
- `shouldIndentByRefCount(int $refCount): bool`

#### `LinkFoundation\LinksNotation\ParseException`

Exception thrown when parsing fails. When a document nests links deeper than
`$maxDepth`, it points at the group or the line that is one level too deep:

```text
Nesting too deep at line 1, column 4: nesting depth exceeds the maximum of 3
1 | ((((a))))
  |    ^
```

- `getMaxDepth(): ?int` - the deepest nesting the parser accepts, when the
  document nests deeper; `null` for any other error
- `getLineNumber(): ?int`, `getColumn(): ?int` - where the offending group or
  line starts, counted from 1
- `getOffset(): ?int` - the same position as a byte offset from the start of the
  document
- `getLineText(): ?string` - the offending line, as written
- `getSnippet(): ?string` - the offending line with a caret under the offending
  column

`StreamParser` reports the same error as a `StreamParseException` whose
`parseError` is the `ParseException` and whose line, column and offset are
counted from the start of the stream.

## Project Structure

- `src/Link.php` - link data structure
- `src/Formatter.php` - document formatting
- `src/FormatConfig.php` - formatting options
- `src/Parser.php` - parser implementation
- `src/ParseException.php` - parse exception
- `src/CstNode.php`, `src/CstKind.php`, `src/CstBuilder.php` - concrete syntax tree
- `tests/` - PHPUnit test suite

## Requirements

- PHP 8.4 or higher
- `ext-mbstring`
- Composer 2

## Package Information

- Package: `link-foundation/links-notation`
- Namespace: `LinkFoundation\LinksNotation`
- License: Unlicense (see [LICENSE](../LICENSE))

Exact Unicode identifiers and values round-trip with the [reference literal contract](../docs/protocol/reference-literals.md)
introduced in 0.24.0, including mixed quotes, empty strings, controls and multiline text.
