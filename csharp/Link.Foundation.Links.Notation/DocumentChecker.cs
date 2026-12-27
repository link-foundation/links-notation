using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace Link.Foundation.Links.Notation;

/// <summary>Optional document diagnostics with one-based lines and UTF-16 columns.</summary>
public static class DocumentChecker
{
    public record Position(int Line, int Column);
    public record Diagnostic(string Rule, string Severity, string? Id, Position Start, Position? First);

    private static CstNode[] Content(CstNode row) =>
        row.Children.Where(t => t.Kind is CstKind.Reference or CstKind.Colon or CstKind.Group).ToArray();

    private static int Indent(CstNode row) =>
        row.Children[0].Kind == CstKind.Whitespace ? row.Children[0].Text.Length : 0;

    public static IReadOnlyList<Diagnostic> Check(string source, IReadOnlyDictionary<string, string>? rules = null)
    {
        var reports = new List<Diagnostic>();
        var checkUses = (rules?.GetValueOrDefault("unused-definition") ?? "ignored") != "ignored";
        var used = new HashSet<string>();
        var definitions = new Dictionary<string, Position>();
        int line = 1, column = 1;

        void Advance(string text)
        {
            for (var i = 0; i < text.Length; i++)
            {
                if (text[i] is '\n' or '\r')
                {
                    if (text[i] != '\n' || i == 0 || text[i - 1] != '\r') line++;
                    column = 1;
                }
                else column++;
            }
        }

        void Report(string rule, CstNode token, Position? first = null)
        {
            var severity = rules?.GetValueOrDefault(rule) ?? "warning";
            if (severity != "ignored")
                reports.Add(new Diagnostic(rule, severity, token.Value, new Position(line, column), first));
        }

        void Reference(CstNode token, bool definition)
        {
            var id = token.Value!;
            var text = token.Text;
            if (definition)
            {
                if (!definitions.TryAdd(id, new Position(line, column)))
                    Report("duplicate-definition", token, definitions[id]);
                else if (checkUses) Report("unused-definition", token);
                if (Regex.IsMatch(id, @"^[0-9]+\z")) Report("numeric-id", token);
            }
            else if (checkUses) used.Add(id);
            if (token.Quote == null && Regex.IsMatch(text, "%[a-fA-F0-9]{2}")) Report("percent-encoding", token);
            if (Regex.IsMatch(text, @"^0[xX][a-fA-F0-9]{4,}\z")) Report("hex-encoding", token);
            if (text.Length >= 8 && text.Length % 4 == 0 && Regex.IsMatch(text, @"^[a-zA-Z0-9+/]+={1,2}\z"))
                Report("base64-encoding", token);
            if (text.StartsWith("~1{", System.StringComparison.Ordinal) && Regex.IsMatch(id, @"^[^\x00-\x1f\x7f]+\z"))
                Report("encoded-text", token);
        }

        void Visit(CstNode container, bool inherits)
        {
            var lines = container.Children.Where(n => n.Kind == CstKind.Line && Content(n).Length > 0).ToArray();
            int index = 0, valueIndent = -1;
            foreach (var row in container.Children)
            {
                var parts = Content(row);
                if (parts.Length == 0)
                {
                    Advance(row.Text);
                    continue;
                }
                var depth = Indent(row);
                var children = ++index < lines.Length && Indent(lines[index]) > depth;
                if (depth <= valueIndent) valueIndent = -1;
                var named = parts.Length >= 2 && parts[1].Kind == CstKind.Colon;
                var definition = named && (parts.Length > 2 || children || (inherits && lines.Length == 1));
                if (named && parts.Length == 2 && children && valueIndent < 0) valueIndent = depth;
                foreach (var token in row.Children)
                {
                    if (token.Kind == CstKind.Group)
                    {
                        var list = named && parts.Length > 3 && parts[2] == token && parts.Skip(2).All(t => t.Kind == CstKind.Group);
                        if ((list || container.Kind == CstKind.Document && parts.Length == 1) && token.Children.Count == 3)
                        {
                            var body = Content(token.Children[1]);
                            if (body.Length >= 2 && body[0].Kind == CstKind.Reference && (body.Length > 2 || body[1].Kind != CstKind.Colon))
                                Report("prefer-indentation", token);
                        }
                        Visit(token, parts.Length == 1 && children && valueIndent >= 0);
                    }
                    else
                    {
                        if (token.Kind == CstKind.Reference) Reference(token, definition && token == parts[0]);
                        Advance(token.Text);
                    }
                }
            }
        }

        Visit(new Parser().ParseCst(source), false);
        reports.RemoveAll(d => d.Rule == "unused-definition" && used.Contains(d.Id!));
        return reports;
    }
}
