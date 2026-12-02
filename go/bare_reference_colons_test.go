package lino

import "testing"

func TestColonSeparatesWithoutSpaces(t *testing.T) {
	for _, source := range []string{"(owl:Class)", "owl:Class"} {
		if got := formatted(t, source); got != "(owl: Class)" {
			t.Errorf("format(%q) = %q", source, got)
		}
	}
}

func TestRejectsAmbiguousSyntax(t *testing.T) {
	for _, source := range []string{
		"owl:Class: rdfs:Class owl:Class",
		"a: b:c",
		"time 12:30",
		"std::string",
		"(a b): c d",
		"stage: rust: nextest",
		"x:\n\tand\n\t\ta x\n\t\tb x\n",
		"x:\n \tchild\n",
		"a: (b\n  c)\n",
	} {
		if _, err := Parse(source); err == nil {
			t.Errorf("parse(%q) accepted invalid syntax", source)
		}
		if _, err := NewParser().ParseCst(source); err == nil {
			t.Errorf("ParseCst(%q) accepted invalid syntax", source)
		}
	}
}

func TestDupletFormatting(t *testing.T) {
	const source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)"
	const normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)"
	config := DefaultFormatConfig()
	config.Duplet = true
	for _, input := range []string{source, normal} {
		links, err := Parse(input)
		if err != nil {
			t.Fatal(err)
		}
		if got := FormatWithConfig(links, config); got != normal {
			t.Errorf("duplet formatting = %q, want %q", got, normal)
		}
		if got := Format(links); got != input {
			t.Errorf("default formatting = %q, want %q", got, input)
		}
	}
}
