import io.github.linkfoundation.linksnotation.checkDocument
import java.io.File

fun main() {
    for (row in File("parity/diagnostics.tsv").readLines()) {
        val (name, raw, expected) = row.split('\t')
        val reports = checkDocument(raw.replace("\\n", "\n").replace("\\r", "\r"), mapOf("unused-definition" to "warning"))
        val actual = reports.joinToString(",") { d ->
            d.rule + "@" + d.start.line + ":" + d.start.column + (d.first?.let { "/" + it.line + ":" + it.column } ?: "")
        }
        check(actual.ifEmpty { "-" } == expected) { name + " " + actual }
    }
}
