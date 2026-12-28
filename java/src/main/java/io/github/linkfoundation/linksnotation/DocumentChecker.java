package io.github.linkfoundation.linksnotation;

import static io.github.linkfoundation.linksnotation.CstKind.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Optional document diagnostics with one-based lines and UTF-16 columns. */
public final class DocumentChecker {
  public record Position(int line, int column) {}

  public record Diagnostic(
      String rule, String severity, String id, Position start, Position first) {}

  private static final Pattern PERCENT = Pattern.compile("%[0-9a-fA-F]{2}");
  private final Map<String, String> rules;
  private final Map<String, Position> definitions = new HashMap<>();
  private final HashSet<String> used = new HashSet<>();
  private final boolean checkUses;
  private final List<Diagnostic> reports = new ArrayList<>();
  private int line = 1, column = 1;

  private DocumentChecker(Map<String, String> rules) {
    this.rules = rules;
    checkUses = !rules.getOrDefault("unused-definition", "ignored").equals("ignored");
  }

  public static List<Diagnostic> check(String source) throws ParseException {
    return check(source, Map.of());
  }

  public static List<Diagnostic> check(String source, Map<String, String> rules)
      throws ParseException {
    var checker = new DocumentChecker(rules);
    checker.visit(new Parser().parseCst(source), false);
    checker.reports.removeIf(
        d -> d.rule().equals("unused-definition") && checker.used.contains(d.id()));
    return checker.reports;
  }

  private void advance(String text) {
    for (int i = 0; i < text.length(); i++) {
      char c = text.charAt(i);
      if (c == '\r' || c == '\n') {
        if (c != '\n' || i == 0 || text.charAt(i - 1) != '\r') line++;
        column = 1;
      } else column++;
    }
  }

  private void report(String rule, CstNode t, Position first) {
    String level = rules.getOrDefault(rule, "warning");
    if (!level.equals("ignored"))
      reports.add(new Diagnostic(rule, level, t.getValue(), new Position(line, column), first));
  }

  private void reference(CstNode t, boolean definition) {
    String value = t.getValue(), text = t.getText();
    if (definition) {
      var first = definitions.putIfAbsent(value, new Position(line, column));
      if (first != null) report("duplicate-definition", t, first);
      else if (checkUses) report("unused-definition", t, null);
      if (value.matches("[0-9]+")) report("numeric-id", t, null);
    } else if (checkUses) used.add(value);
    if (t.getQuote() == null && PERCENT.matcher(text).find()) report("percent-encoding", t, null);
    if (text.matches("0[xX][a-fA-F0-9]{4,}")) report("hex-encoding", t, null);
    if (text.length() >= 8 && text.length() % 4 == 0 && text.matches("[a-zA-Z0-9+/]+={1,2}"))
      report("base64-encoding", t, null);
    if (text.startsWith("~1{") && value.matches("[^\\x00-\\x1f\\x7f]+"))
      report("encoded-text", t, null);
  }

  private static List<CstNode> content(CstNode row) {
    return row.getChildren().stream()
        .filter(n -> n.getKind() == REFERENCE || n.getKind() == COLON || n.getKind() == GROUP)
        .toList();
  }

  private static int indent(CstNode row) {
    var head = row.getChildren().getFirst();
    return head.getKind() == WHITESPACE ? head.getText().length() : 0;
  }

  private void visit(CstNode container, boolean inherits) {
    var lines =
        container.getChildren().stream()
            .filter(n -> n.getKind() == LINE && !content(n).isEmpty())
            .toList();
    int index = 0, valueIndent = -1;
    for (var row : container.getChildren()) {
      var parts = content(row);
      if (parts.isEmpty()) {
        advance(row.getText());
        continue;
      }
      int depth = indent(row);
      boolean children = ++index < lines.size() && indent(lines.get(index)) > depth;
      if (depth <= valueIndent) valueIndent = -1;
      boolean named = parts.size() >= 2 && parts.get(1).getKind() == COLON;
      boolean definition =
          named && (parts.size() > 2 || children || (inherits && lines.size() == 1));
      if (named && parts.size() == 2 && children && valueIndent < 0) valueIndent = depth;
      for (var t : row.getChildren()) {
        if (t.getKind() == GROUP) {
          boolean list =
              named
                  && parts.size() > 3
                  && parts.get(2) == t
                  && parts.stream().skip(2).allMatch(p -> p.getKind() == GROUP);
          if ((list || container.getKind() == DOCUMENT && parts.size() == 1)
              && t.getChildren().size() == 3) {
            var body = content(t.getChildren().get(1));
            if (body.size() >= 2
                && body.getFirst().getKind() == REFERENCE
                && (body.size() > 2 || body.get(1).getKind() != COLON))
              report("prefer-indentation", t, null);
          }
          visit(t, parts.size() == 1 && children && valueIndent >= 0);
        } else {
          if (t.getKind() == REFERENCE) reference(t, definition && t == parts.getFirst());
          advance(t.getText());
        }
      }
    }
  }
}
