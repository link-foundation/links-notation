package io.github.linkfoundation.linksnotation

/** One-based line and UTF-16 column. */
data class DocumentPosition(
    val line: Int,
    val column: Int,
)

data class DocumentDiagnostic(
    val rule: String,
    val severity: String,
    val id: String?,
    val start: DocumentPosition,
    val first: DocumentPosition? = null,
)

private fun CstNode.content() = children.filter { it.kind == CstKind.REFERENCE || it.kind == CstKind.GROUP || it.kind == CstKind.COLON }

private fun CstNode.indent() =
    children
        .first()
        .takeIf { it.kind == CstKind.WHITESPACE }
        ?.text
        ?.length ?: 0

private val numericId = Regex("[0-9]+")
private val percentEscape = Regex("%[0-9a-fA-F]{2}")
private val hexEncoding = Regex("0[xX][a-fA-F0-9]{4,}")
private val paddedBase64 = Regex("[a-zA-Z0-9+/]+={1,2}")

/** Check one document. Enable unused-definition explicitly. */
fun checkDocument(
    source: String,
    rules: Map<String, String> = emptyMap(),
): List<DocumentDiagnostic> {
    val reports = mutableListOf<DocumentDiagnostic>()
    val checkUses = (rules["unused-definition"] ?: "ignored") != "ignored"
    val used = mutableSetOf<String>()
    val definitions = mutableMapOf<String, DocumentPosition>()
    var line = 1
    var column = 1

    fun advance(text: String) {
        for ((i, c) in text.withIndex()) {
            if (c == '\n' || c == '\r') {
                if (c != '\n' || i == 0 || text[i - 1] != '\r') line++
                column = 1
            } else {
                column++
            }
        }
    }

    fun report(
        rule: String,
        t: CstNode,
        first: DocumentPosition? = null,
    ) {
        val level = rules[rule] ?: "warning"
        if (level != "ignored") reports.add(DocumentDiagnostic(rule, level, t.value, DocumentPosition(line, column), first))
    }

    fun reference(
        t: CstNode,
        definition: Boolean,
    ) {
        val id = checkNotNull(t.value)
        val text = t.text
        if (definition) {
            val first = definitions[id]
            if (first != null) {
                report("duplicate-definition", t, first)
            } else {
                definitions[id] = DocumentPosition(line, column)
                if (checkUses) report("unused-definition", t)
            }
            if (numericId.matches(id)) report("numeric-id", t)
        } else if (checkUses) {
            used.add(id)
        }
        if (t.quote == null && percentEscape.containsMatchIn(text)) report("percent-encoding", t)
        if (hexEncoding.matches(text)) report("hex-encoding", t)
        if (text.length >= 8 && text.length % 4 == 0 && paddedBase64.matches(text)) report("base64-encoding", t)
        if (text.startsWith("~1{") && id.isNotEmpty() && id.none { it.code < 32 || it.code == 127 }) report("encoded-text", t)
    }

    fun visit(
        container: CstNode,
        inherits: Boolean,
    ) {
        val lines = container.children.filter { it.kind == CstKind.LINE && it.content().isNotEmpty() }
        var index = 0
        var valueIndent = -1
        for (row in container.children) {
            val parts = row.content()
            if (parts.isEmpty()) {
                advance(row.text)
                continue
            }
            val depth = row.indent()
            index++
            val children = index < lines.size && lines[index].indent() > depth
            if (depth <= valueIndent) valueIndent = -1
            val named = parts.getOrNull(1)?.kind == CstKind.COLON
            val definition = named && (parts.size > 2 || children || (inherits && lines.size == 1))
            if (named && parts.size == 2 && children && valueIndent < 0) valueIndent = depth
            for (t in row.children) {
                if (t.kind == CstKind.GROUP) {
                    val list = named && parts.size > 3 && parts[2] === t && parts.drop(2).all { it.kind == CstKind.GROUP }
                    val alone = container.kind == CstKind.DOCUMENT && parts.size == 1
                    if ((alone || list) && t.children.size == 3) {
                        val body = t.children[1].content()
                        if (body.size >= 2 && body[0].kind == CstKind.REFERENCE && (body.size > 2 || body[1].kind != CstKind.COLON)) {
                            report("prefer-indentation", t)
                        }
                    }
                    visit(t, parts.size == 1 && children && valueIndent >= 0)
                } else {
                    if (t.kind == CstKind.REFERENCE) reference(t, definition && t === parts[0])
                    advance(t.text)
                }
            }
        }
    }

    visit(Parser().parseCst(source), false)
    reports.removeAll { it.rule == "unused-definition" && it.id in used }
    return reports
}
