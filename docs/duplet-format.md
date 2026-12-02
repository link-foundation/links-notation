# Duplet formatting

A Links Notation link has an optional string ID and an ordered list of values.
The default formatter preserves its arity. Enable duplet formatting to write
lists with more than two values as right-nested pairs.

| Input | Duplet output |
| --- | --- |
| `(id: a b c)` | `(id: a (b c))` |
| `(a b c d)` | `(a (b (c d)))` |
| `(id: a (nested: b c d) e)` | `(id: a ((nested: b (c d)) e))` |

For each list, keep its first value in place and use an anonymous pair for
the tail. Apply the same rule to every original child. Empty lists,
singletons, and pairs keep their arity. IDs and value order are preserved.
The transformation is idempotent and leaves the input forest intact.

```js
import { FormatOptions, Parser, formatLinks } from 'links-notation';

const forest = new Parser().parse('id: a b c');
console.log(formatLinks(forest, new FormatOptions({ duplet: true })));
// (id: a (b c))
```

| Binding | Document formatter and option |
| --- | --- |
| JavaScript | `formatLinks(links, new FormatOptions({duplet: true}))` |
| Rust | `format_links_with_config(&links, &config)` with `.duplet(true)` |
| Go | `FormatWithConfig(links, config)` with `config.Duplet = true` |
| Python | `format_links(links, FormatConfig(duplet=True))` |
| C# | `links.Format(new FormatOptions { Duplet = true })` |
| C++ | `format_links(links, config)` with `config.duplet = true` |
| Swift | `formatLinks(links, options: FormatOptions(duplet: true))` |
| Kotlin | `formatLinks(links, FormatOptions(duplet = true))` |
| Java | `Link.formatLinks(links, new FormatOptions(false, true))` |
| PHP | `Formatter::formatLinks($links, new FormatConfig(duplet: true))` |

When read back, the result is the duplet tree. It carries no marker that
distinguishes a pair introduced by formatting from one already present in the
input. A consumer that needs the original arity should retain that tree or
use the default formatter. A flat list of *n* values adds up to *n − 2* group
levels, so choose a parser depth limit appropriate to the formatted output.

The meta-ontology kernel's existing left-nested trees encode a different
association. To adopt this right-nested form, start from the original ordered
value list or decode the previous association with knowledge of its schema.
See the [case study](case-studies/issue-455/README.md).
