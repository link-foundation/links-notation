<?php

declare(strict_types=1);

namespace LinkFoundation\LinksNotation\Tests;

use LinkFoundation\LinksNotation\FormatConfig;
use LinkFoundation\LinksNotation\Formatter;
use LinkFoundation\LinksNotation\ParseException;
use LinkFoundation\LinksNotation\Parser;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class BareReferenceColonsTest extends TestCase
{
    public function testColonSeparatesWithoutSpaces(): void
    {
        $links = (new Parser())->parse("(owl:Class)\nowl:Class");
        self::assertSame("(owl: Class)\n(owl: Class)", Formatter::formatLinks($links));
    }

    /** @return iterable<array{string}> */
    public static function invalidSyntax(): iterable
    {
        yield ["owl:Class: rdfs:Class owl:Class"];
        yield ["a: b:c"];
        yield ["time 12:30"];
        yield ["std::string"];
        yield ["(a b): c d"];
        yield ["stage: rust: nextest"];
        yield ["x:\n\tand\n\t\ta x\n\t\tb x\n"];
        yield ["x:\n \tchild\n"];
        yield ["a: (b\n  c)\n"];
    }

    #[DataProvider('invalidSyntax')]
    public function testRejectsAmbiguousSyntax(string $source): void
    {
        $this->expectException(ParseException::class);
        (new Parser())->parse($source);
    }

    #[DataProvider('invalidSyntax')]
    public function testRejectsAmbiguousCst(string $source): void
    {
        $this->expectException(ParseException::class);
        (new Parser())->parseCst($source);
    }

    public function testDupletFormatting(): void
    {
        $source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)";
        $normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)";
        foreach ([$source, $normal] as $input) {
            $links = (new Parser())->parse($input);
            self::assertSame($normal, Formatter::formatLinks($links, new FormatConfig(duplet: true)));
            self::assertSame($input, Formatter::formatLinks($links));
        }
    }
}
