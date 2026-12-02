import XCTest

@testable import LinksNotation

final class BareReferenceColonsTests: XCTestCase {
    private let parser = Parser()

    func testColonSeparatesWithoutSpaces() throws {
        XCTAssertEqual(
            formatLinks(try parser.parse("(owl:Class)\nowl:Class")), "(owl: Class)\n(owl: Class)")
    }

    func testRejectsAmbiguousSyntax() {
        for source in [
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
        ] {
            XCTAssertThrowsError(try parser.parse(source), source)
            XCTAssertThrowsError(try parser.parseCst(source), source)
        }
    }

    func testDupletFormatting() throws {
        let source = "(id: a b c d (nested: x y z))\n(u: a)\n(p: a b)"
        let normal = "(id: a (b (c (d (nested: x (y z))))))\n(u: a)\n(p: a b)"
        for input in [source, normal] {
            let links = try parser.parse(input)
            XCTAssertEqual(formatLinks(links, options: FormatOptions(duplet: true)), normal)
            XCTAssertEqual(formatLinks(links), input)
        }
    }
}
