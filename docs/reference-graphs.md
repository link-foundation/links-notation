# Resolve a forest into a graph

Start with an anonymous statement like `defaults timeout-ms 60000`.
Parsing yields three ordered references. Resolution assigns handles to
their decoded IDs. An application can then interpret the last value as a
duration. Introduce a definition when another statement needs its identity.

Run the optional [document checker](checking-documents.md) on the source
to locate repeated definitions before resolving. Parsing alone allows
them, and other interpreters can choose their own policy.

The parser returns a forest whose IDs and references are decoded strings.
For example, the values in `(type: type type)` are two leaves with the text
`type`. A separate resolver interns these strings and adds ordered graph
edges. In the resolved graph, both edges of node `type` point back to itself.

```js
import { Parser, resolveReferences } from 'links-notation';

const links = new Parser().parse('(type: type type)\n(a: b)\n(b: a missing)');
const graph = resolveReferences(links);
const type = graph.byId.get('type');
console.log(graph.nodes[type].values); // [type, type] as local handles
```

```rust
use links_notation::{parse_lino_to_links, resolve_references};

let links = parse_lino_to_links("(type: type type)\n(a: b)\n(b: a missing)")?;
let graph = resolve_references(&links)?;
let type_handle = graph.by_id["type"];
assert_eq!(graph.nodes[type_handle].values, vec![type_handle, type_handle]);
# Ok::<(), Box<dyn std::error::Error>>(())
```

The graph has three fields.

- `byId` / `by_id` maps each exact decoded identifier to one graph-local
  handle. For example, `01` and `1` are distinct strings.
- `roots` holds the input root handles in document order.
- `nodes` is indexed by handle. Each node has an optional string ID, a
  `defined` flag, and a list of outgoing handles in its original value order.

A named node with values defines its ID. A named leaf, including a bare
`name:` with no children, refers to that ID. A name without a definition
retains a node with `defined = false`. Anonymous links have their own
handles and are defined even when empty. Separate definitions of one ID
raise an error. Repeated references, forward references, self-edges, and
cycles all share the interned handles. The AST stays available for ordinary
formatting and source-level tools.

The JavaScript and Rust libraries expose this optional API. To build the
same representation from another binding, visit the forest with a work
queue. Intern the ID when first seen. For each definition, attach the
ordered handles for its children, enqueue any child definitions, and reject
a second definition of the same ID. Allocate an independent handle for each
anonymous link. Track visited object identities if the host lets you construct
shared or cyclic link objects directly.

When traversing the resolved graph, visit each handle at most once and keep
the edges as data. For serialization, write each definition once and use
references for further occurrences. This preserves back-edges without
expanding them recursively. The ordinary and duplet formatters operate on
syntax trees. The parser's configured nesting limit governs those trees.

See [the runnable JavaScript example](../examples/reference-graph.mjs) and
[the case study](case-studies/issue-455/README.md).
