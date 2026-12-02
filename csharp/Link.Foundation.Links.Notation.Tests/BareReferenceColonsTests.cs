using System;
using System.Collections.Generic;
using System.Linq;
using Xunit;

namespace Link.Foundation.Links.Notation.Tests
{
    public static class BareReferenceColonsTests
    {
        [Fact]
        public static void ColonSeparatesWithoutSpaces()
        {
            var links = new Parser().Parse("(owl:Class)\nowl:Class");
            Assert.Equal("(owl: Class)\n(owl: Class)", string.Join("\n", links));
        }

        [Theory]
        [InlineData("owl:Class: rdfs:Class owl:Class")]
        [InlineData("a: b:c")]
        [InlineData("time 12:30")]
        [InlineData("std::string")]
        [InlineData("(a b): c d")]
        [InlineData(": a")]
        [InlineData("stage: rust: nextest")]
        [InlineData("x:\n\tand\n\t\ta x\n\t\tb x\n")]
        [InlineData("x:\n \tchild\n")]
        [InlineData("a: (b\n  c)\n")]
        public static void RejectsAmbiguousSyntax(string source)
        {
            Assert.ThrowsAny<ParseException>(() => new Parser().Parse(source));
            Assert.ThrowsAny<ParseException>(() => new Parser().ParseCst(source));
        }

        [Fact]
        public static void DupletFormatting()
        {
            const string source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)";
            const string normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)";
            foreach (var input in new[] { source, normal })
            {
                var links = new Parser().Parse(input);
                var options = new FormatOptions { Duplet = true };
                Assert.Equal(normal, string.Join("\n", links.Select(link => link.FormatWithOptions(options))));
                Assert.Equal(input, string.Join("\n", links));
            }
        }

        [Fact]
        public static void DupletFormattingRejectsCyclicValueLists()
        {
            var values = new List<Link<string>>();
            var link = new Link<string>(values);
            values.Add(link);

            Assert.Throws<ArgumentException>(() => link.FormatWithOptions(new FormatOptions { Duplet = true }));
        }

        [Fact]
        public static void DupletFormattingUsesAnonymousPairsWithValueTypeIds()
        {
            var link = new Link<int>(5, new[] { new Link<int>(0), new Link<int>(1), new Link<int>(2) });

            Assert.Equal("(5: 0 (1 2))", link.FormatWithOptions(new FormatOptions { Duplet = true }));
        }
    }
}
