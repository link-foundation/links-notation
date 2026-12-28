package lino

import (
	"fmt"
	"os"
	"strings"
	"testing"
)

func TestSharedDiagnostics(t *testing.T) {
	data, err := os.ReadFile("../parity/diagnostics.tsv")
	if err != nil {
		t.Fatal(err)
	}
	at := func(pos DocumentPosition) string { return fmt.Sprintf("%d:%d", pos.Line, pos.Column) }
	for row := range strings.SplitSeq(strings.TrimSpace(string(data)), "\n") {
		fields := strings.Split(row, "\t")
		reports, err := CheckDocument(strings.NewReplacer("\\n", "\n", "\\r", "\r").Replace(fields[1]), map[string]string{"unused-definition": "warning"})
		if err != nil {
			t.Fatal(fields[0], err)
		}
		var actual []string
		for _, d := range reports {
			s := d.Rule + "@" + at(d.Start)
			if d.First != nil {
				s += "/" + at(*d.First)
			}
			actual = append(actual, s)
		}
		if len(actual) == 0 {
			actual = append(actual, "-")
		}
		if strings.Join(actual, ",") != fields[2] {
			t.Errorf("%s: %v, want %s", fields[0], actual, fields[2])
		}
	}
}
