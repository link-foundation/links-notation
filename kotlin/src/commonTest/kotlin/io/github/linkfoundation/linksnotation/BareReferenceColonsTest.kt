package io.github.linkfoundation.linksnotation

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class BareReferenceColonsTest {
    private val parser = Parser()

    @Test
    fun colonSeparatesWithoutSpaces() = assertEquals("(owl: Class)\n(owl: Class)", formatLinks(parser.parse("(owl:Class)\nowl:Class")))

    @Test
    fun rejectsAmbiguousSyntax() {
        val invalid =
            listOf(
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
            )
        for (source in invalid) {
            assertFailsWith<ParseException.Syntax>(source) { parser.parse(source) }
            assertFailsWith<ParseException.Syntax>(source) { parser.parseCst(source) }
        }
    }

    @Test
    fun dupletFormatting() {
        val source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)"
        val normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)"
        for (input in listOf(source, normal)) {
            val links = parser.parse(input)
            assertEquals(normal, formatLinks(links, FormatOptions(duplet = true)))
            assertEquals(input, formatLinks(links))
        }
    }
}
