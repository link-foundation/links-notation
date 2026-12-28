//! Optional lint policy over lossless document tokens.
use crate::{CstKind as K, CstNode, ParseError, parse_lino_to_cst};
use std::collections::{HashMap, HashSet};

/// One-based line and UTF-16 column.
pub type DocumentPosition = (usize, usize);

#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum Severity {
    Ignored,
    Info,
    #[default]
    Warning,
    Error,
}

#[derive(Debug, PartialEq, Eq)]
pub struct DocumentDiagnostic {
    pub rule: &'static str,
    pub severity: Severity,
    pub id: Option<String>,
    pub start: DocumentPosition,
    pub first: Option<DocumentPosition>,
}

struct Checker<'a> {
    rules: &'a HashMap<&'a str, Severity>,
    pos: DocumentPosition,
    definitions: HashMap<String, DocumentPosition>,
    used: Option<HashSet<String>>,
    reports: Vec<DocumentDiagnostic>,
}

fn content(row: &CstNode) -> Vec<&CstNode> {
    row.children
        .iter()
        .filter(|n| matches!(n.kind, K::Reference | K::Colon | K::Group))
        .collect()
}

impl Checker<'_> {
    fn advance(&mut self, text: &str) {
        let mut cr = false;
        for ch in text.chars() {
            if matches!(ch, '\r' | '\n') {
                if ch != '\n' || !cr {
                    self.pos.0 += 1;
                }
                self.pos.1 = 1;
            } else {
                self.pos.1 += ch.len_utf16();
            }
            cr = ch == '\r';
        }
    }
    fn report(&mut self, rule: &'static str, t: &CstNode, first: Option<DocumentPosition>) {
        let severity = self.rules.get(rule).copied().unwrap_or_default();
        if severity != Severity::Ignored {
            self.reports.push(DocumentDiagnostic {
                rule,
                severity,
                id: t.value.clone(),
                start: self.pos,
                first,
            });
        }
    }
    fn reference(&mut self, t: &CstNode, text: &str, definition: bool) {
        let id = t.value.as_deref().expect("reference has a value");
        if definition {
            if let Some(first) = self.definitions.get(id) {
                self.report("duplicate-definition", t, Some(*first));
            } else {
                self.definitions.insert(id.to_owned(), self.pos);
                if self.used.is_some() {
                    self.report("unused-definition", t, None);
                }
            }
            if !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit()) {
                self.report("numeric-id", t, None);
            }
        } else if let Some(used) = &mut self.used {
            used.insert(id.to_owned());
        }
        if t.quote.is_none()
            && text
                .as_bytes()
                .windows(3)
                .any(|s| s[0] == b'%' && s[1..].iter().all(u8::is_ascii_hexdigit))
        {
            self.report("percent-encoding", t, None);
        }
        if text.len() >= 6
            && (text.starts_with("0x") || text.starts_with("0X"))
            && text[2..].bytes().all(|c| c.is_ascii_hexdigit())
        {
            self.report("hex-encoding", t, None);
        }
        let unpadded = text.trim_end_matches('=');
        if text.len() >= 8
            && text.len().is_multiple_of(4)
            && (1..=2).contains(&(text.len() - unpadded.len()))
            && unpadded
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/'))
        {
            self.report("base64-encoding", t, None);
        }
        if text.starts_with("~1{") && !id.is_empty() && !id.bytes().any(|b| b.is_ascii_control()) {
            self.report("encoded-text", t, None);
        }
    }
    fn visit(&mut self, container: &CstNode, inherits: bool) {
        // Compare nonempty lines in this indentation context only.
        let depths: Vec<_> = container
            .children
            .iter()
            .filter(|r| r.kind == K::Line && !content(r).is_empty())
            .map(|r| {
                if r.children[0].kind == K::Whitespace {
                    r.children[0].text().len()
                } else {
                    0
                }
            })
            .collect();
        let mut index = 0;
        let mut value_indent = None;
        for row in &container.children {
            let parts = content(row);
            if parts.is_empty() {
                self.advance(&row.text());
                continue;
            }
            let depth = depths[index];
            index += 1;
            let children = depths.get(index).is_some_and(|&n| n > depth);
            if value_indent.is_some_and(|n| depth <= n) {
                value_indent = None;
            }
            let named = parts.get(1).is_some_and(|p| p.kind == K::Colon);
            let definition =
                named && (parts.len() > 2 || children || (inherits && depths.len() == 1));
            if named && parts.len() == 2 && children {
                value_indent.get_or_insert(depth);
            }
            for t in &row.children {
                if t.kind == K::Group {
                    let list = named
                        && parts.len() > 3
                        && std::ptr::eq(parts[2], t)
                        && parts[2..].iter().all(|p| p.kind == K::Group);
                    if (list || container.kind == K::Document && parts.len() == 1)
                        && t.children.len() == 3
                    {
                        let body = content(&t.children[1]);
                        if body.len() >= 2
                            && body[0].kind == K::Reference
                            && (body.len() > 2 || body[1].kind != K::Colon)
                        {
                            self.report("prefer-indentation", t, None);
                        }
                    }
                    self.visit(t, parts.len() == 1 && children && value_indent.is_some());
                } else {
                    let text = t.text();
                    if t.kind == K::Reference {
                        self.reference(t, &text, definition && std::ptr::eq(parts[0], t));
                    }
                    self.advance(&text);
                }
            }
        }
    }
}

/// Check one document. Enable unused-definition explicitly.
pub fn lint_document(source: &str) -> Result<Vec<DocumentDiagnostic>, ParseError> {
    lint_document_with_rules(source, &HashMap::new())
}

pub fn lint_document_with_rules(
    source: &str,
    rules: &HashMap<&str, Severity>,
) -> Result<Vec<DocumentDiagnostic>, ParseError> {
    let mut checker = Checker {
        rules,
        pos: (1, 1),
        definitions: HashMap::new(),
        used: rules
            .get("unused-definition")
            .filter(|&&s| s != Severity::Ignored)
            .map(|_| HashSet::new()),
        reports: vec![],
    };
    checker.visit(&parse_lino_to_cst(source)?, false);
    if let Some(used) = checker.used {
        checker.reports.retain(|d| {
            d.rule != "unused-definition" || !d.id.as_ref().is_some_and(|id| used.contains(id))
        });
    }
    Ok(checker.reports)
}
