//! Parser and formatter regressions for issue #455.

use links_notation::{
    format_config::FormatConfig, format_links, format_links_with_config, parse_lino,
    parse_lino_to_cst, parse_lino_to_links,
};

#[test]
fn colon_separates_without_spaces() {
    let source = "(owl:Class)\nowl:Class";
    assert_eq!(
        format_links(&parse_lino_to_links(source).unwrap()),
        "(owl: Class)\n(owl: Class)"
    );
}

#[test]
fn rejects_ambiguous_syntax() {
    for source in [
        "owl:Class: rdfs:Class owl:Class",
        "a: b:c",
        "time 12:30",
        "std::string",
        "(a b): c d",
        ": a",
        "stage: rust: nextest",
        "x:\n\tand\n\t\ta x\n\t\tb x\n",
        "x:\n \tchild\n",
        "a: (b\n  c)\n",
    ] {
        assert!(parse_lino(source).is_err(), "{source:?}");
        assert!(parse_lino_to_cst(source).is_err(), "{source:?}");
    }
}

#[test]
fn duplet_formatting() {
    let source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)";
    let normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)";
    let options = FormatConfig::builder().duplet(true).build();
    for input in [source, normal] {
        let links = parse_lino_to_links(input).unwrap();
        assert_eq!(format_links_with_config(&links, &options), normal);
        assert_eq!(format_links(&links), input);
    }
}
