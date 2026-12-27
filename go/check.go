package lino

import (
	"regexp"
	"slices"
	"strings"
	"unicode/utf16"
)

// DocumentPosition counts lines and UTF-16 columns from one.
type DocumentPosition struct{ Line, Column int }

// DocumentDiagnostic relates each redefinition to its first site.
type DocumentDiagnostic struct {
	Rule, Severity string
	ID             *string
	Start          DocumentPosition
	First          *DocumentPosition
}

var (
	numericID       = regexp.MustCompile("^[0-9]+$")
	percentEncoding = regexp.MustCompile("%[0-9a-fA-F]{2}")
	hexEncoding     = regexp.MustCompile("^0[xX][0-9a-fA-F]{4,}$")
	paddedBase64    = regexp.MustCompile("^[A-Za-z0-9+/]+={1,2}$")
	readableText    = regexp.MustCompile("^[^\x00-\x1f\x7f]+$")
)

func lineContent(n *CstNode) (parts []*CstNode) {
	for _, t := range n.Children {
		if t.Kind == CstReference || t.Kind == CstColon || t.Kind == CstGroup {
			parts = append(parts, t)
		}
	}
	return
}

// CheckDocument checks one document with optional per-rule levels (nil for warnings).
func CheckDocument(source string, rules map[string]string) ([]DocumentDiagnostic, error) {
	root, err := NewParser().ParseCst(source)
	if err != nil {
		return nil, err
	}
	var used map[string]bool
	if level := rules["unused-definition"]; level != "" && level != "ignored" {
		used = make(map[string]bool)
	}
	pos := DocumentPosition{1, 1}
	definitions := map[string]DocumentPosition{}
	var reports []DocumentDiagnostic
	report := func(rule string, n *CstNode, first *DocumentPosition) {
		severity := rules[rule]
		if severity == "" {
			severity = "warning"
		}
		if severity != "ignored" {
			reports = append(reports, DocumentDiagnostic{rule, severity, n.Value, pos, first})
		}
	}
	advance := func(text string) {
		var previous rune
		for _, c := range text {
			if c == '\r' || c == '\n' {
				if c != '\n' || previous != '\r' {
					pos.Line++
				}
				pos.Column = 1
			} else {
				pos.Column += utf16.RuneLen(c)
			}
			previous = c
		}
	}
	reference := func(t *CstNode, definition bool) {
		id, text := *t.Value, t.text
		if definition {
			if first, ok := definitions[id]; ok {
				report("duplicate-definition", t, &first)
			} else {
				definitions[id] = pos
				if used != nil {
					report("unused-definition", t, nil)
				}
			}
			if numericID.MatchString(id) {
				report("numeric-id", t, nil)
			}
		}
		if !definition && used != nil {
			used[id] = true
		}
		if t.Quote == "" && percentEncoding.MatchString(text) {
			report("percent-encoding", t, nil)
		}
		if hexEncoding.MatchString(text) {
			report("hex-encoding", t, nil)
		}
		if len(text) >= 8 && len(text)%4 == 0 && paddedBase64.MatchString(text) {
			report("base64-encoding", t, nil)
		}
		if strings.HasPrefix(text, "~1{") && readableText.MatchString(id) {
			report("encoded-text", t, nil)
		}
	}
	var visit func(*CstNode, bool)
	visit = func(container *CstNode, inherits bool) {
		// Each group starts an independent indentation context.
		var depths []int
		for _, row := range container.Children {
			if row.Kind == CstLine && len(lineContent(row)) > 0 {
				depth := 0
				if row.Children[0].Kind == CstWhitespace {
					depth = len(row.Children[0].text)
				}
				depths = append(depths, depth)
			}
		}
		index, valueIndent := 0, -1
		for _, row := range container.Children {
			parts := lineContent(row)
			if len(parts) == 0 {
				advance(row.Text())
				continue
			}
			depth := depths[index]
			index++
			children := index < len(depths) && depths[index] > depth
			if depth <= valueIndent {
				valueIndent = -1
			}
			named := len(parts) >= 2 && parts[1].Kind == CstColon
			definition := named && (len(parts) > 2 || children || (inherits && len(depths) == 1))
			if named && len(parts) == 2 && children && valueIndent < 0 {
				valueIndent = depth
			}
			for _, t := range row.Children {
				if t.Kind == CstGroup {
					list := named && len(parts) > 3 && parts[2] == t
					if list {
						for _, p := range parts[2:] {
							if p.Kind != CstGroup {
								list = false
								break
							}
						}
					}
					if (list || container.Kind == CstDocument && len(parts) == 1) && len(t.Children) == 3 {
						body := lineContent(t.Children[1])
						if len(body) >= 2 && body[0].Kind == CstReference && (len(body) > 2 || body[1].Kind != CstColon) {
							report("prefer-indentation", t, nil)
						}
					}
					visit(t, len(parts) == 1 && children && valueIndent >= 0)
				} else {
					if t.Kind == CstReference {
						reference(t, definition && t == parts[0])
					}
					advance(t.text)
				}
			}
		}
	}
	visit(root, false)
	return slices.DeleteFunc(reports, func(d DocumentDiagnostic) bool {
		return d.Rule == "unused-definition" && used[*d.ID]
	}), nil
}
