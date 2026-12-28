# Choose the shape your reader needs

A document can hold many independent facts, one grouped record, a set of
paths, or a graph of named nodes. Try each example separately. These small
selections and adaptations come from real consumers. Follow the links for
the complete files and their application vocabulary.

## Ordered rules

[Start's substitutions][start] use the first matching rule. Each line is
one anonymous link. Quotes keep spaces inside a single argument. The
application interprets the variables and chooses which command to run.

```lino
rule "install $packageName npm package" "npm install $packageName"
rule "install $packageName globally" "npm install -g $packageName"
```

## A statement with grouped fields

[Calculator examples][calculator] pair an expression with metadata.
Here is a shortened record. The root has three values, the reference
`example` and two anonymous pairs. Each pair stays together when moved.

```lino
example (expression "2 + 3") (category "arithmetic")
```

## One anonymous record across several lines

The [verdict schema][schema] uses parentheses when the reader needs one
record containing four ordered fields. The nested list after `required`
has one item. Both occurrences of `verdict` refer to the same name.

```lino
(
  type "object"
  properties (
    verdict (
      type "string"
    )
  )
  required (
    "verdict"
  )
  additionalProperties false
)
```

## Branches with repeated leaves

This selection from [human-language][languages] keeps one fact per
language. A plain indented path contributes a root at each step. The
five roots represent the catalog, English, its word order, Russian and
its word order. Both branches point to the same `SVO` leaf. Repeating
the entire fact under another language is useful.

```lino
languages
  language en
    word-order SVO
  language ru
    word-order SVO
```

## Message paths and placeholders

In [lino-i18n][i18n], the path selects the language, key and plural
form. The application substitutes a count into the selected string.
The two forms share their path through `en` and `items`.

```lino
en
  items
    one "{{count}} item"
    other "{{count}} items"
```

## External IDs with punctuation

The [UI icon catalog][icons] refers to icons supplied by the renderer.
Each quoted colon belongs to the ID. A local definition is unnecessary.

```lino
icons
  'brand:github'
  'lucide:star'
```

## Database identities

The [links-client seed][types] needs stable names for database lookups.
The first definition makes `type` its own source and target. The second
identifies the user marker as an instance of that type. Its target is
itself. These intentional self-references need no exception.

```lino
type: type type
user: type user
```

## Try the examples

Run these commands from the checkout root after the JS build. The
[graph tests][tests] also compare each snippet with its standalone file.

```sh
node js/bin/lino-check.js --config js/lino-docs.json examples/styles/*.lino
node js/bin/lino-check.js --config js/lino-docs.json --markdown examples/styles/README.md
bun test ./js/tests/ReferenceExamples.test.js
```

[tests]: ../../js/tests/ReferenceExamples.test.js
[start]: https://github.com/link-foundation/start/blob/4cc6c763c9fb3714f47638868e8948c414925ea8/js/src/lib/substitutions.lino
[calculator]: https://github.com/link-assistant/calculator/blob/5ef486f014c417aacb2c4501adcc5d8489f21704/data/examples.lino
[schema]: https://github.com/link-foundation/lino-schema/blob/081db5725f645547057cbadfa6215f448790dcbd/examples/verdict.lino
[languages]: https://github.com/link-assistant/human-language/blob/68a2799f11066e306547ae8edeee7baea77e7672/rust/data/languages.lino
[i18n]: https://github.com/link-foundation/lino-i18n/blob/d58a660cbbdbf837ada8c5102573936c1614bb62/js/examples/browser-usage/en.lino
[icons]: https://github.com/link-foundation/ui/blob/6506d8502542503917f5ae90acccb803271052b8/packages/ui-components/examples/inline-icons.lino
[types]: https://github.com/link-foundation/links-client/blob/48676b5a58b1545780682206bceae8761c357376/js/src/types.lino
