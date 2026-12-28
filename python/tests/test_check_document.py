from pathlib import Path

from links_notation import check_document


def test_shared_diagnostics():
    def at(pos):
        return f"{pos[0]}:{pos[1]}"

    fixtures = Path(__file__).resolve().parents[2] / "parity/diagnostics.tsv"
    for row in fixtures.read_text(encoding="utf-8").splitlines():
        case, raw, expected = row.split("\t")
        reports = check_document(raw.replace("\\n", "\n").replace("\\r", "\r"), {"unused-definition": "warning"})
        actual = [f"{d.rule}@{at(d.start)}" + ("/" + at(d.first) if d.first else "") for d in reports]
        assert (",".join(actual) or "-") == expected, case
    assert not check_document("a: b\na: c", {"duplicate-definition": "ignored"})
