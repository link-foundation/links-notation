use links_notation::{DuplicateDefinition, parse_lino_to_links, resolve_references};

#[test]
fn resolves_cycles_and_preserves_unresolved_references() {
    let links =
        parse_lino_to_links("(type: type type)\n(a: b 'missing:name' (01 1))\n(b: a)").unwrap();
    let original = links.clone();
    let graph = resolve_references(&links).unwrap();
    let key = |id: &str| graph.by_id[id];

    assert_eq!(graph.roots, [key("type"), key("a"), key("b")]);
    assert_eq!(graph.nodes[key("type")].values, [key("type"), key("type")]);
    let [b, missing, anonymous] = graph.nodes[key("a")].values[..] else {
        panic!("expected three edges for a");
    };
    assert_eq!(b, key("b"));
    assert_eq!(graph.nodes[b].values, [key("a")]);
    assert!(!graph.nodes[missing].defined);
    assert_eq!(graph.nodes[missing].id.as_deref(), Some("missing:name"));
    assert_eq!(graph.nodes[anonymous].id, None);
    assert_eq!(graph.nodes[anonymous].values, [key("01"), key("1")]);
    assert_ne!(key("01"), key("1"));
    assert_eq!(links, original);
}

#[test]
fn rejects_duplicate_definitions() {
    let links = parse_lino_to_links("(a: x)\n(a: y)").unwrap();
    assert_eq!(
        resolve_references(&links),
        Err(DuplicateDefinition("a".to_owned()))
    );
}
