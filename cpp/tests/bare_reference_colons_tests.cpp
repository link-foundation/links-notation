#include <gtest/gtest.h>

#include "test_support.hpp"

using namespace links_notation;

TEST(BareReferenceColonsTests, ColonSeparatesWithoutSpaces) {
  EXPECT_EQ(format_links(parse("(owl:Class)\nowl:Class")), "(owl: Class)\n(owl: Class)");
}

TEST(BareReferenceColonsTests, RejectsAmbiguousSyntax) {
  for (const char* source : {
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
       }) {
    EXPECT_THROW(parse(source), ParseError) << source;
    EXPECT_THROW(Parser().parse_cst(source), ParseError) << source;
  }
}

TEST(BareReferenceColonsTests, DupletFormatting) {
  const std::string source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)";
  const std::string normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)";
  const auto options = FormatConfig::builder().duplet(true).build();
  for (const std::string& input : {source, normal}) {
    const auto links = parse(input);
    EXPECT_EQ(format_links(links, options), normal);
    EXPECT_EQ(format_links(links), input);
  }
}
