"""
Links Notation - Python implementation

Lino (Links Notation) is a simple, intuitive format for representing
structured data as links between references.
"""

import tomllib
from importlib.metadata import PackageNotFoundError
from importlib.metadata import version as _distribution_version
from pathlib import Path

from .binary import (
    ArityRange,
    BinaryLinoCodec,
    BinaryLinoOptions,
    DecodeLimits,
    External,
    LinksPacket,
    Section,
)
from .binary import format_document as format_binary_document
from .check import DocumentDiagnostic, check_document
from .comments import strip_comments
from .cst import CstKind, CstNode, build_cst
from .format_config import FormatConfig
from .formatter import format_links
from .link import Link, needs_quoting, quote_reference
from .nested_format import format_nested
from .parser import DEFAULT_MAX_DEPTH, ParseError, Parser
from .quotes import reference_quote
from .reference_literal import decode_reference_literal, encode_reference_literal
from .reference_literal import format_reference as format_binary_reference
from .stream_parser import StreamParseError, StreamParser, StreamPosition, parse_async_chunks, parse_chunks


def _read_version() -> str:
    """Report the version of the installed distribution.

    It used to be a literal here, and had been left at 0.7.0 while the package
    released 0.16.1, so ``links_notation.__version__`` answered for a release
    nine minor versions old. pyproject.toml is the one place the version is
    written; when the package is imported from a source checkout that was never
    installed, that file is still next to us, so read it there.
    """
    try:
        return _distribution_version("links-notation")
    except PackageNotFoundError:
        pass

    pyproject = Path(__file__).resolve().parent.parent / "pyproject.toml"
    try:
        with pyproject.open("rb") as file:
            return tomllib.load(file)["project"]["version"]
    except (OSError, tomllib.TOMLDecodeError, KeyError):
        return "unknown"


__version__ = _read_version()

__all__ = [
    "DocumentDiagnostic",
    "check_document",
    "decode_reference_literal",
    "encode_reference_literal",
    "ArityRange",
    "BinaryLinoCodec",
    "BinaryLinoOptions",
    "DecodeLimits",
    "External",
    "LinksPacket",
    "Section",
    "format_binary_document",
    "format_binary_reference",
    "DEFAULT_MAX_DEPTH",
    "Link",
    "quote_reference",
    "needs_quoting",
    "ParseError",
    "Parser",
    "StreamParseError",
    "StreamParser",
    "StreamPosition",
    "format_links",
    "format_nested",
    "parse_async_chunks",
    "parse_chunks",
    "FormatConfig",
    "strip_comments",
    "CstKind",
    "CstNode",
    "build_cst",
    "reference_quote",
    "__version__",
]
