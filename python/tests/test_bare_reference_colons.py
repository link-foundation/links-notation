"""Parser and formatter regressions for issue #455."""

import pytest

from links_notation import FormatConfig, Parser, format_links
from links_notation.parser import ParseError


def test_colon_separates_without_spaces():
    assert format_links(Parser().parse("(owl:Class)\nowl:Class")) == "(owl: Class)\n(owl: Class)"


@pytest.mark.parametrize(
    "source",
    [
        "owl:Class: rdfs:Class owl:Class",
        "a: b:c",
        "time 12:30",
        "std::string",
        "(a b): c d",
        "stage: rust: nextest",
        "x:\n\tand\n\t\ta x\n\t\tb x\n",
        "x:\n \tchild\n",
        "a: (b\n  c)\n",
    ],
)
def test_rejects_ambiguous_syntax(source):
    parser = Parser()
    with pytest.raises(ParseError):
        parser.parse(source)
    with pytest.raises(ParseError):
        parser.parse_cst(source)


def test_duplet_formatting():
    source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)"
    normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)"
    for text in (source, normal):
        links = Parser().parse(text)
        assert format_links(links, FormatConfig(duplet=True)) == normal
        assert format_links(links) == text
