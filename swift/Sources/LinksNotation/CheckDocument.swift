import Foundation

/// One-based line and UTF-16 column.
public struct DocumentPosition: Equatable, Sendable {
    public let line: Int
    public let column: Int
}

public struct DocumentDiagnostic: Equatable, Sendable {
    public let rule: String
    public let severity: String
    public let id: String?
    public let start: DocumentPosition
    public let first: DocumentPosition?
}

private func content(_ row: CstNode) -> [CstNode] {
    row.children.filter { $0.kind == .reference || $0.kind == .colon || $0.kind == .group }
}

private func indent(_ row: CstNode) -> Int {
    guard let head = row.children.first, head.kind == .whitespace else { return 0 }
    return head.text.utf16.count
}

/// Check one document. Enable unused-definition explicitly.
public func checkDocument(_ source: String, rules: [String: String] = [:]) throws -> [DocumentDiagnostic] {
    var reports = [DocumentDiagnostic]()
    // Swift strings use canonical equivalence. IDs compare by exact decoded spelling.
    let checkUses = (rules["unused-definition"] ?? "ignored") != "ignored"
    var used = Set<[UInt8]>()
    var definitions = [[UInt8]: DocumentPosition]()
    var line = 1
    var column = 1
    func advance(_ text: String) {
        var cr = false
        for c in text.utf16 {
            if c == 10 || c == 13 {
                if c != 10 || !cr { line += 1 }
                column = 1
            } else {
                column += 1
            }
            cr = c == 13
        }
    }
    func report(_ rule: String, _ node: CstNode, _ first: DocumentPosition? = nil) {
        let severity = rules[rule] ?? "warning"
        if severity != "ignored" {
            reports.append(
                DocumentDiagnostic(
                    rule: rule, severity: severity, id: node.value, start: DocumentPosition(line: line, column: column),
                    first: first))
        }
    }
    func reference(_ token: CstNode, definition: Bool) {
        guard let id = token.value else { return }
        let text = token.text
        if definition {
            let key = Array(id.utf8)
            if let first = definitions[key] {
                report("duplicate-definition", token, first)
            } else {
                definitions[key] = DocumentPosition(line: line, column: column)
                if checkUses { report("unused-definition", token) }
            }
            if !id.isEmpty && id.utf8.allSatisfy({ (48...57).contains($0) }) { report("numeric-id", token) }
        } else if checkUses {
            used.insert(Array(id.utf8))
        }
        if token.quote == nil && text.range(of: "%[a-fA-F0-9]{2}", options: .regularExpression) != nil {
            report("percent-encoding", token)
        }
        if text.range(of: "^0[xX][a-fA-F0-9]{4,}$", options: .regularExpression) != nil {
            report("hex-encoding", token)
        }
        if text.utf8.count >= 8 && text.utf8.count % 4 == 0
            && text.range(of: "^[a-zA-Z0-9+/]+={1,2}$", options: .regularExpression) != nil
        {
            report("base64-encoding", token)
        }
        if text.hasPrefix("~1{") && !id.isEmpty && id.utf8.allSatisfy({ $0 >= 32 && $0 != 127 }) {
            report("encoded-text", token)
        }
    }
    func visit(_ container: CstNode, inherits: Bool) {
        let lines = container.children.filter { $0.kind == .line && !content($0).isEmpty }
        var index = 0
        var valueIndent = -1
        for row in container.children {
            let parts = content(row)
            if parts.isEmpty {
                advance(row.text)
                continue
            }
            let depth = indent(row)
            index += 1
            let children = index < lines.count && indent(lines[index]) > depth
            if depth <= valueIndent { valueIndent = -1 }
            let named = parts.count >= 2 && parts[1].kind == .colon
            let definition = named && (parts.count > 2 || children || (inherits && lines.count == 1))
            if named && parts.count == 2 && children && valueIndent < 0 { valueIndent = depth }
            var part = 0
            for t in row.children {
                if t.kind == .group {
                    let list =
                        named && parts.count > 3 && part == 2 && parts.dropFirst(2).allSatisfy { $0.kind == .group }
                    if (list || container.kind == .document && parts.count == 1) && t.children.count == 3 {
                        let body = content(t.children[1])
                        if body.count >= 2 && body[0].kind == .reference && (body.count > 2 || body[1].kind != .colon) {
                            report("prefer-indentation", t)
                        }
                    }
                    visit(t, inherits: parts.count == 1 && children && valueIndent >= 0)
                    part += 1
                } else {
                    if t.kind == .reference { reference(t, definition: definition && part == 0) }
                    if t.kind == .reference || t.kind == .colon { part += 1 }
                    advance(t.text)
                }
            }
        }
    }
    try visit(Parser().parseCst(source), inherits: false)
    reports.removeAll { $0.rule == "unused-definition" && used.contains(Array(($0.id ?? "").utf8)) }
    return reports
}
