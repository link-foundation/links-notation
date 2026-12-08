package io.github.linkfoundation.linksnotation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;
import org.junit.jupiter.api.Test;

class BareReferenceColonsTest {

  private final Parser parser = new Parser();

  @Test
  void colonSeparatesWithoutSpaces() throws ParseException {
    assertEquals(
        "(owl: Class)\n(owl: Class)", Link.formatLinks(parser.parse("(owl:Class)\nowl:Class")));
  }

  @Test
  void rejectsAmbiguousSyntax() {
    for (String source :
        List.of(
            "owl:Class: rdfs:Class owl:Class",
            "a: b:c",
            "time 12:30",
            "std::string",
            "(a b): c d",
            "stage: rust: nextest",
            "x:\n\tand\n\t\ta x\n\t\tb x\n",
            "x:\n \tchild\n",
            "a: (b\n  c)\n")) {
      assertThrows(ParseException.class, () -> parser.parse(source), source);
      assertThrows(ParseException.class, () -> parser.parseCst(source), source);
    }
  }

  @Test
  void dupletFormatting() throws ParseException {
    String source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)";
    String normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)";
    for (String input : List.of(source, normal)) {
      List<Link> links = parser.parse(input);
      assertEquals(normal, Link.formatLinks(links, new FormatOptions(false, true)));
      assertEquals(input, Link.formatLinks(links));
    }
  }
}
