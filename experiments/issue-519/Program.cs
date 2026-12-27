// Run from the repository root with dotnet run --project experiments/issue-519.
using Link.Foundation.Links.Notation;

static string At(DocumentChecker.Position p) => $"{p.Line}:{p.Column}";
foreach (var row in File.ReadLines("parity/diagnostics.tsv"))
{
    var fields = row.Split('\t');
    var diagnostics = DocumentChecker.Check(fields[1].Replace("\\n", "\n").Replace("\\r", "\r"), new Dictionary<string, string> { ["unused-definition"] = "warning" });
    var actual = string.Join(",", diagnostics.Select(d => d.Rule + "@" + At(d.Start) + (d.First == null ? "" : "/" + At(d.First))));
    if (fields[2] != (actual.Length == 0 ? "-" : actual)) throw new Exception(fields[0]);
}
Console.WriteLine("C# vectors passed");
