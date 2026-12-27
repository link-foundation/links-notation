# Links Notation (Lino) Grammar Specification

This guide explains the rules and examples for the Links Notation grammar.

## Table of Contents

1. [Overview](#overview)
2. [Formal grammar](#formal-grammar)
3. [Grammar Explained](#grammar-explained)
4. [Syntax Diagrams](#syntax-diagrams)
5. [Examples](#examples)

## Overview

Start with anonymous links such as `defaults timeout-ms 60000`. Each
word is a reference, which may be external. A colon with a body defines a
graph-wide ID. The syntax demonstrations below deliberately name nodes
to test how the parser preserves IDs at different depths and in different
spellings. For application examples, [justify each identity](../checking-documents.md).

Links Notation supports the following forms.

- **References** include bare, quoted and versioned strings
- **Links** connect values in order and may have an identifier
- **Parentheses** open a nested group
- **Indentation** creates a hierarchy
- **Comments** begin with `#` in the positions described below

Exact Unicode references can use [version 1 UTF-8 hex literals](../protocol/reference-literals.md),
introduced in 0.24.0. The prefix `~[0-9]+{` is reserved at reference
boundaries; quote an existing reference with that spelling.

## Formal grammar

[grammar.lino](grammar.lino) is the normative grammar for version 0.36.0,
including lexical conditions and indentation actions. The
[EBNF](links-notation.ebnf) and [syntax diagrams](syntax-diagrams.md) show the
same rules. The [JS grammar](../../js/src/grammar.pegjs) is executable, and the
[parity fixtures](../../parity/README.md) check the ten bindings against it.

## Grammar Explained

A link ID is a single decoded string. `'a b': c d` assigns the ID
`a b`. The grammar rejects `(a b): c d`. Link-valued IDs would need
a new identity and equality model across the syntax tree, APIs and
formatters. The [design analysis](../case-studies/issue-455/README.md)
records the alternatives.

Parsed links form a forest with unresolved references. A consumer that needs
identity, forward references or cycles can use the
[graph resolver](../reference-graphs.md).

### Document Structure

A **document** consists of zero or more links. Empty documents (containing
only whitespace) are valid.

```text
Document
├── Skip empty lines at the start
├── Parse links (hierarchical structure)
├── Allow trailing whitespace
└── End of file
```

### References

References are the atomic building blocks of Links Notation. A reference is
either simple or delimited:

| Type | Syntax | Example | Description |
| --- | --- | --- | --- |
| Simple | `identifier` | `papa`, `mama` | Alphanumeric and special |
| Delimited | `"text"` | `"hello world"` | Text between matching runs |
| Empty | `""` | `("" 1)` | A bare delimiter pair holds nothing |

#### Simple reference characters

- Space, tab, CR, LF, `(`, `)` and `:` end a simple reference.
- An unquoted colon separates one ID from its values. `(owl:Class)` reads
  as `(owl: Class)`. Quote a colon within an ID or value, as in
  `('owl:Class': 'rdfs:Class' '12:30' 'https://example.com/a#b')`.
- A `#` is valid inside a reference (`issue#1047`), and a reference can start
  with one later on a line (`tag #release`). At the start of a line, and when
  whitespace, a parenthesis, a colon or the end of the document follows it, a
  `#` opens a comment instead (see [Comments](#comments))

**Delimiters:**

The three delimiters `"`, `'` and `` ` `` behave identically, so `"text"`,
`'text'` and `` `text` `` are the same reference. Nothing else delimits: `«`,
`[`, `|` and the like are ordinary characters of a simple reference.

**N-Quoted References:**

A reference may open with a run of N identical delimiters and close with a run
of exactly N of the same delimiter, which lets the body hold the delimiter
itself:

```lino
(x "" " "")
```

reads as a single reference holding ` " `. Inside the body a run of 2N
delimiters stands for N literal delimiters.

**The Empty Reference:**

The shortest reading wins: a bare delimiter pair is the empty reference, and so
is any longer even run that does not open an n-quoted reference with a
substantive body. A body is substantive when it holds at least one
non-whitespace character and its parentheses are balanced.

| Source        | Reads as                                 |
|---------------|------------------------------------------|
| `(a "" b)`    | `a`, the empty reference, `b`            |
| `(a "" "" b)` | `a`, two empty references, `b`           |
| `(a """" b)`  | `a`, one empty reference, `b`            |
| `(a ""x"" b)` | `a`, `x` written with a 2-quote run, `b` |
| `(a " " b)`   | `a`, a reference holding one space, `b`  |
| `("" ("" 1))` | the empty reference linked to `("" 1)`   |

An even run never reaches past its line when whitespace follows it. If no run
closes it before a line break, it is the empty reference, so each line below
holds its own empty reference whatever the other lines hold:

```lino
a ""
b ""
```

reads as `(a "")` and `(b "")`. The same holds for `""""` and `""""""`. A
reference that spans lines opens with a run followed by its first character
(`""x\ny""`). The shortest way to write the single character `"` is `'"'`.

The empty reference is a reference like any other: it can be a value, an
identifier, and it nests. Formatters write it as `""` so it reads back as
itself instead of disappearing from the document.

### Comments

A `#` hides the rest of the line it stands on:

```lino
# the machines this deploys to
deploy: staging # only staging, for now
```

The document above is the single link `(deploy: staging)`.

A `#` opens a comment only after whitespace or at the start of the document,
and then only when one of these holds:

- it is the first thing on its line, after any indentation; or
- the character after it is whitespace, `(`, `:`, `)` or the end of the
  document.

Everywhere else a `#` is an ordinary character: inside a token
(`issue#1047`), inside a delimited reference (`"#"`), and at the start of a
value later on a line, so `tag #release` is the link of `tag` and `#release`,
and `colour #ff0000 # a note` keeps `#ff0000` and drops `# a note`.

`#x: b #x` is a comment when it starts a line. Write `'#x': b #x` to
define that ID. `a: #b a` keeps both values. A line containing
`// a comment` produces the link `(// a comment)`.

Comments are taken out before the rest of the grammar is applied, by replacing
each of their characters with a space rather than by cutting them out. Two
things follow. A position reported for a document is the position in the
document as it was written, so a parse error still points at the column it
broke at. And a line that held nothing but a comment becomes a line of
whitespace, which separates links the way an empty line does and does not end
an indented block, so a comment can stand on a line of its own inside one:

```lino
parent
  # what the child is for
  child
```

reads as `parent` with the single child `child`.

Writing a document follows the same rule from the other side: a reference that
begins with a `#` is written quoted (`'#tag'`), since it may land at the start
of a line, so a document a formatter writes reads back as itself. A `#` that
cannot open a comment needs no quotes, so `issue#1047` is written as it
stands. Every implementation exposes the quoting it uses as `quoteReference`
and `needsQuoting` (named the way its language names functions), so a writer
of Links Notation by hand need not reimplement it.

Every implementation reads comments by default and can be told to read `#` as
an ordinary character instead, for documents written before comments existed.

### Link Types

#### 1. Single-Line Value Link

A sequence of references on a single line without an explicit identifier:

```lino
papa loves mama
```

This creates an anonymous link with three values: `papa`, `loves`, `mama`.

#### 2. Single-Line Named Link

A link with an explicit identifier, using the `:` separator:

```lino
family: papa mama son daughter
```

This creates a link named `family` with four values.

#### 3. Nested Group (Parenthesized Link)

Links enclosed in parentheses can span multiple lines:

```lino
(family:
  papa
  mama
  son
  daughter)
```

A parenthesized group opens a **nested context**: its body starts fresh at
indentation level zero and follows exactly the same rules as the root
document, so indentation is structural inside parentheses too:

```lino
array (
  a
    b
  c
    d
)
```

The body above contains the four links produced by two indented branches
at the document root, nested under `array`.

A group body that produces a single link collapses to that link, so
`(a b c)` stays a single link. The only exception is a body that is itself a
single parenthesized group, which keeps `((a b))` distinct from `(a b)`.

#### 4. Anonymous Nested Group

Anonymous parenthesized links:

```lino
(papa loves mama)
```

#### 5. Indented ID Link

A named link where children are defined by indentation:

```lino
family:
  papa
  mama
  son
```

### Indentation Rules

Indentation is significant in Links Notation for defining hierarchical
structures:

1. **Base Indentation**: The first content line sets the base indentation
2. **Child Elements**: Must be indented more than their parent
3. **Sibling Elements**: Must have the same indentation level
4. **Spaces only**. A tab in the indentation of a nonblank content line is a
   syntax error. Tabs can separate values, appear inside quoted strings, and
   occur on blank or comment-only lines.

```text
document
├── first_line (sets base_indentation)
├── line (must be >= base_indentation)
│   └── children (must be > parent indentation)
└── line (sibling, same level)
```

### Nesting

An anonymous body that starts on the opening line and has indented children
must give the closing parenthesis its own line. `a: (b\n  c)` is
ambiguous and rejected. For a flat group, write `a: (b c)`. To keep the
indentation hierarchy, write the body on its own lines.

```lino
a: (
  b
    c
)
```

Links can be nested in two ways:

#### Inline Nesting (Parentheses)

```lino
(outer: (inner: value1 value2) value3)
```

Parentheses may also be broken across lines, in which case the indentation
inside them is structural:

```lino
(outer:
  (inner:
    value1
    value2)
  value3)
```

#### Hierarchical Nesting (Indentation)

```lino
outer:
  inner:
    value1
    value2
  value3
```

Both produce equivalent structures.

Each line beneath an indented ID becomes one of its values. A named line keeps
its name, so `file: path` is the value `(file: path)`. A nested indented ID
recursively gathers its own lines before it becomes a value.

A bare value may also have indented lines. They form an anonymous nested link
with that value first. For example:

```lino
root:
  child1
  child2
    grandchild
```

is equivalent to `(root: child1 (child2 grandchild))`.

## Syntax Diagrams

### Document

```text
              ┌─────────────────────┐
──────────────┤  skip_empty_lines   ├──────┬──────────────┐
              └─────────────────────┘      │              │
                                           │              │
              ┌─────────────────────┐      │              │
              │       links         │◄─────┘              │
              └─────────┬───────────┘                     │
                        │                                 │
              ┌─────────▼───────────┐                     │
              │     whitespace      │◄────────────────────┘
              └─────────┬───────────┘
                        │
              ┌─────────▼───────────┐
              │        EOF          │
              └─────────────────────┘
```

### Reference

```text
              ┌─────────────────────────┐
      ┌───────┤  n_quoted_reference     ├───────┐
      │       └─────────────────────────┘       │
      │                                         │
──────┼───────┌─────────────────────────┐───────┼──────▶
      │       │  empty_reference        │       │
      │       └─────────────────────────┘       │
      │                                         │
      │       ┌─────────────────────────┐       │
      └───────┤    simple_reference     ├───────┘
              └─────────────────────────┘
```

### Simple Reference

```text
              ┌─────────────────────┐
──────────────┤  reference_symbol   ├──────┬──────▶
              └─────────────────────┘      │
                        ▲                  │
                        └──────────────────┘
```

An unquoted colon ends a simple reference.

### N-Quoted Reference

```text
        ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
────────┤ N delimiters ├───┤   any char   ├───┤ N delimiters ├──────▶
        └──────────────┘   └──────┬───────┘   └──────────────┘
                               │     ▲
                               └─────┘
```

Both runs use the same delimiter and the same length N, and the closing run is
not followed by another delimiter. A run of 2N delimiters inside the body
stands for N literal delimiters.

### Empty Reference

```text
              ┌───┐   ┌───┐
──────────────┤ d ├───┤ d ├──────┬──────▶
              └───┘   └───┘      │
                ▲                │
                └────────────────┘
```

An even run of the same delimiter `d` that does not open an n-quoted reference
with a substantive body is the empty reference, and so is an even run followed
by whitespace that nothing closes on its own line.

### Any Link

```text
              ┌─────────────────────────┐   ┌─────┐
      ┌───────┤      nested_group       ├───┤ eol ├───┐
      │       └─────────────────────────┘   └─────┘   │
      │                                               │
──────┼───────┌─────────────────────────┐─────────────┼──────▶
      │       │    indented_id_link     │             │
      │       └─────────────────────────┘             │
      │                                               │
      │       ┌─────────────────────────┐             │
      └───────┤  single_line_any_link   ├─────────────┘
              └─────────────────────────┘
```

### Nested Group

```text
              ┌───┐   ┌──────────────────────┐
──────────────┤ ( ├───┤ ENTER_NESTED_CONTEXT ├───┐
              └───┘   └──────────────────────┘   │
                                                 │
      ┌──────────────────────────────────────────┘
      │
      │       ┌───────────────────┐   ┌───────┐   ┌───┐   ┌───┐
      ├───────┤ skip_empty_lines  ├───┤ links ├───┤ _ ├───┤ ) ├───┐
      │       └───────────────────┘   └───────┘   └───┘   └───┘   │
      │                                                           │
      │       ┌───┐   ┌───┐                                       │
      └───────┤ _ ├───┤ ) ├───────────────────────────────────────┤
              └───┘   └───┘                                       │
                                                                  │
              ┌──────────────────────┐                            │
              │ EXIT_NESTED_CONTEXT  │◄───────────────────────────┘
              └──────────┬───────────┘
                         │
                         ▼

                      (_ = whitespace)
```

### Single-Line Link

```text
              ┌────┐   ┌───────────┐   ┌────┐   ┌───┐
──────────────┤ __ ├───┤ reference ├───┤ __ ├───┤ : ├───┐
              └────┘   └───────────┘   └────┘   └───┘   │
                                                         │
              ┌──────────────────────────────────────────┘
              │
              │       ┌─────────────────────┐
              └───────┤ single_line_values  ├──────▶
                      └─────────────────────┘

              (__ = horizontal_whitespace)
```

### Indented ID Link

```text
              ┌───────────┐   ┌────┐   ┌───┐   ┌─────┐
──────────────┤ reference ├───┤ __ ├───┤ : ├───┤ eol ├──────▶
              └───────────┘   └────┘   └───┘   └─────┘
```

### Element with Children

```text
              ┌──────────┐
──────────────┤ any_link ├───┬─────────────────────────────────▶
              └──────────┘   │
                             │
                             │   ┌─────────────────────┐
                             └───┤ PUSH_INDENTATION    ├───┐
                                 └─────────────────────┘   │
                                                           │
                                 ┌─────────────────────┐   │
                                 │       links         │◄──┘
                                 └─────────┬───────────┘
                                           │
                                           ▼
```

## Examples

### Basic Examples

#### Single Reference (Singlet)

```lino
hello
```

**Parse result:** One anonymous link with a single reference value `"hello"`.

#### Doublet (2-tuple)

```lino
papa loves
```

**Parse result:** Anonymous link with values `["papa", "loves"]`.

#### Triplet (3-tuple)

```lino
papa loves mama
```

**Parse result:** Anonymous link with values `["papa", "loves", "mama"]`.

### Named Links

#### Named Link with Values

```lino
family: papa mama son daughter
```

**Parse result:** Link with id `"family"` and values
`["papa", "mama", "son", "daughter"]`.

#### Parenthesized Named Link

```lino
(family: papa mama son daughter)
```

**Parse result:** Same as above.

### Nested Structures

#### Inline Nesting

```lino
(statement: (subject: I) (verb: love) (object: (you: very much)))
```

#### Indented Nesting

```lino
statement:
  subject:
    I
  verb:
    love
  object:
    you:
      very
      much
```

### Complex Examples

#### Mixed Syntax

```lino
document:
  (metadata: title author date)
  content:
    paragraph1
    (paragraph2: text (with: nested structure))
    paragraph3
```

#### Quoted References

```lino
"full name": "John Doe"
'greeting': 'Hello, World!'
mixed: "can contain 'single' quotes" 'and "double" quotes'
backtick: `also a delimiter`
empty: ""
(nested: ("" ("" 1)))
```

### Configuration statements

Here the application uses the first reference to select a service and
the second to select a setting. Repeated services need no definition.

```lino
database host localhost
database port 5432
database name myapp
server port 8080
server ssl-enabled true
server ssl-cert "/path/to/cert.pem"
```

## Reference Implementation

The grammar is implemented in multiple languages:

- **JavaScript**: Uses PEG.js parser generator
  ([grammar.pegjs](../../js/src/grammar.pegjs))
- **Python**: Hand-written recursive descent parser
  ([parser.py](../../python/links_notation/parser.py))
- **Rust**: Uses nom parser combinator library
  ([parser.rs](../../rust/links-notation/src/parser.rs))
- **Go**: Hand-written recursive descent parser
  ([parser.go](../../go/parser.go))
- **Java**: Hand-written recursive descent parser
  ([Parser.java](../../java/src/main/java/io/github/linkfoundation/linksnotation/Parser.java))
- **C#**: Uses the Pegasus parser generator
  ([Parser.peg](../../csharp/Link.Foundation.Links.Notation/Parser.peg))

C++, PHP, Swift and Kotlin also maintain native ports. The [parity matrix](../../parity/README.md)
records the shared text contract and the binding-specific APIs.

## Version History

- **0.12.0** introduced the formal specification.
- **0.14.0** introduced structural indentation in parenthesized contexts
  and skipped blank lines between elements of an indented block.
- **0.15.0** defined n-quoted references and empty delimiter pairs for all
  three delimiters.
- **0.19.0** defined comments, blanking before parsing, and the comment opt-out.
- **0.21.0** defined singlets, CR line breaks, and the four whitespace characters.
- **0.21.1** preserved names and nested values beneath indented IDs.
- **0.32.0** kept trailing even quote runs on their own line, narrowed when
  hashes open comments later on a line, and allowed bare inner colons.
- **0.33.0** reserved unquoted colons as ID separators, specified spaces-only
  indentation, and rejected ambiguous group continuations.
