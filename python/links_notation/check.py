"""Opt-in document diagnostics. See parity/README.md for the common rules."""

import re
from dataclasses import dataclass
from typing import Mapping

from .cst import CstNode
from .parser import Parser


@dataclass(frozen=True)
class DocumentDiagnostic:
    rule: str
    severity: str
    id: str | None
    start: tuple[int, int]
    first: tuple[int, int] | None = None


def _content(row: CstNode) -> list[CstNode]:
    return [t for t in row.children if t.kind in ("reference", "colon", "group")]


def _indent(row: CstNode) -> int:
    return len(row.children[0].text) if row.children[0].kind == "whitespace" else 0


def check_document(source: str, rules: Mapping[str, str] | None = None) -> list[DocumentDiagnostic]:
    """Report source sites as one-based (line, UTF-16 column) pairs."""
    levels = rules or {}
    used: set[str] | None = set() if levels.get("unused-definition", "ignored") != "ignored" else None
    result: list[DocumentDiagnostic] = []
    definitions: dict[str, tuple[int, int]] = {}
    line = column = 1

    def report(rule: str, node: CstNode, first: tuple[int, int] | None = None) -> None:
        severity = levels.get(rule, "warning")
        if severity != "ignored":
            result.append(DocumentDiagnostic(rule, severity, node.value, (line, column), first))

    def advance(text: str) -> None:
        nonlocal line, column
        parts = re.split(r"\r\n?|\n", text)
        line += len(parts) - 1
        column = (column if len(parts) == 1 else 1) + len(parts[-1].encode("utf-16-le", "surrogatepass")) // 2

    def reference(node: CstNode, definition: bool) -> None:
        value, text = node.value, node.text
        assert value is not None
        if definition:
            if value in definitions:
                report("duplicate-definition", node, definitions[value])
            else:
                definitions[value] = (line, column)
                if used is not None:
                    report("unused-definition", node)
            if re.fullmatch("[0-9]+", value):
                report("numeric-id", node)
        elif used is not None:
            used.add(value)
        if node.quote is None and re.search("%[0-9a-fA-F]{2}", text):
            report("percent-encoding", node)
        if re.fullmatch("0[xX][0-9a-fA-F]{4,}", text):
            report("hex-encoding", node)
        if len(text) >= 8 and len(text) % 4 == 0 and re.fullmatch("[A-Za-z0-9+/]+={1,2}", text):
            report("base64-encoding", node)
        if text.startswith("~1{") and re.fullmatch(r"[^\x00-\x1f\x7f]+", value):
            report("encoded-text", node)

    def visit(container: CstNode, inherits: bool = False) -> None:
        # A group opens a new indentation context. Blank lines never end a subtree.
        depths = [_indent(row) for row in container.children if row.kind == "line" and _content(row)]
        index, value_indent = 0, None
        for row in container.children:
            if not (parts := _content(row)):
                advance(row.text)
                continue
            depth = depths[index]
            index += 1
            children = index < len(depths) and depths[index] > depth
            if value_indent is not None and depth <= value_indent:
                value_indent = None
            named = len(parts) >= 2 and parts[1].kind == "colon"
            definition = named and (len(parts) > 2 or children or (inherits and len(depths) == 1))
            if named and len(parts) == 2 and children and value_indent is None:
                value_indent = depth
            for token in row.children:
                if token.kind == "group":
                    inner = [n for n in token.children if n.kind == "line"]
                    body = _content(inner[0]) if len(inner) == 1 else []
                    group_list = (
                        named and len(parts) > 3 and parts[2] is token and all(p.kind == "group" for p in parts[2:])
                    )
                    if ((container.kind == "document" and len(parts) == 1) or group_list) and len(body) >= 2:
                        if body[0].kind == "reference" and (len(body) > 2 or body[1].kind != "colon"):
                            report("prefer-indentation", token)
                    visit(token, len(parts) == 1 and children and value_indent is not None)
                else:
                    if token.kind == "reference":
                        reference(token, definition and token is parts[0])
                    advance(token.text)

    visit(Parser().parse_cst(source))
    if used is not None:
        return [d for d in result if d.rule != "unused-definition" or d.id not in used]
    return result
