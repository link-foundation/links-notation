package io.github.linkfoundation.linksnotation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HexFormat;
import java.util.List;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

@Timeout(30)
class SharedTextParityTest {
  private String decode(String hex) {
    return new String(HexFormat.of().parseHex(hex), StandardCharsets.UTF_8);
  }

  private String tree(List<Link> links) {
    return links.stream()
        .map(link -> {
          String reference =
              link.getId() == null
                  ? "~"
                  : HexFormat.of().formatHex(link.getId().getBytes(StandardCharsets.UTF_8));
          return "("
              + reference
              + (link.getValues().isEmpty() ? "" : " " + tree(link.getValues()))
              + ")";
        })
        .collect(Collectors.joining(" "));
  }

  @Test
  void sharedTextParity() throws Exception {
    int count = 0;
    for (String line : Files.readAllLines(Path.of("../parity/text-vectors.tsv"))) {
      if (line.startsWith("#")) continue;
      String[] columns = line.split("\t", -1);
      assertEquals(5, columns.length);
      String input = decode(columns[1]);
      String formatted = decode(columns[3]);
      List<Link> parsed = new Parser().parse(input);
      assertEquals(columns[2], tree(parsed), columns[0]);
      // Formatted as formatLinks writes a document: one link per line.
      assertEquals(formatted, Link.formatLinks(parsed), columns[0]);
      assertEquals(columns[2], tree(new Parser().parse(formatted)), columns[0]);
      StreamParser stream = new StreamParser();
      for (int character : input.codePoints().toArray()) {
        stream.write(new String(Character.toChars(character)));
      }
      assertEquals(columns[2], tree(stream.finish()), columns[0]);
      count++;
    }
    assertTrue(count > 0, "empty fixture corpus");
  }

  @Test
  void sharedLessParenthesesRoundTrip() throws Exception {
    int count = 0;
    for (String line : Files.readAllLines(Path.of("../parity/text-vectors.tsv"))) {
      if (line.startsWith("#")) continue;
      String[] columns = line.split("\t", -1);
      String input = decode(columns[1]);
      String lessParentheses = decode(columns[4]);
      assertEquals(lessParentheses, Link.formatLinks(new Parser().parse(input), true), columns[0]);
      assertEquals(columns[2], tree(new Parser().parse(lessParentheses)), columns[0]);
      count++;
    }
    assertTrue(count > 0, "empty fixture corpus");
  }

  @Test
  void sharedNestedFormat() throws Exception {
    int count = 0;
    for (String line : Files.readAllLines(Path.of("../parity/nested-vectors.tsv"))) {
      if (line.startsWith("#")) continue;
      String[] columns = line.split("\t", -1);
      assertEquals(3, columns.length);
      assertEquals(
          decode(columns[2]),
          NestedFormat.formatNested(new Parser().parse(decode(columns[1]))),
          columns[0]);
      count++;
    }
    assertTrue(count > 0);
  }

  private String at(DocumentChecker.Position p) {
    return p.line() + ":" + p.column();
  }

  @Test
  void sharedDiagnostics() throws Exception {
    for (String line : Files.readAllLines(Path.of("../parity/diagnostics.tsv"))) {
      var fields = line.split("\t");
      var source = fields[1].replace("\\n", "\n").replace("\\r", "\r");
      var reports = DocumentChecker.check(source, java.util.Map.of("unused-definition", "warning"));
      var actual =
          reports.stream()
              .map(d ->
                  d.rule() + "@" + at(d.start()) + (d.first() == null ? "" : "/" + at(d.first())))
              .collect(Collectors.joining(","));
      assertEquals(fields[2], actual.isEmpty() ? "-" : actual, fields[0]);
    }
  }
}
