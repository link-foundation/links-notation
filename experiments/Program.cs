using System;
using Link.Foundation.Links.Notation;

var version1 = @"empInfo
  employees:
    (
      name (James Kirk)
      age 40
    )
    (
      name (Jean-Luc Picard)
      age 45
    )";

var parser = new Parser();
var result1 = parser.Parse(version1);

Console.WriteLine("=== INPUT ===");
Console.WriteLine(version1);
Console.WriteLine("\n=== PARSED AND FORMATTED ===");
Console.WriteLine(result1.Format());
