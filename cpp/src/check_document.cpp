#include "links_notation/check_document.hpp"

#include <algorithm>
#include <unordered_set>
#include <utility>

#include "links_notation/parser.hpp"
#include "unicode.hpp"

namespace links_notation {
namespace {
using Kind = CstKind;
using Rules = std::unordered_map<std::string, std::string>;

std::vector<const CstNode*> content(const CstNode& row) {
  std::vector<const CstNode*> parts;
  for (const auto& token : row.children) {
    if (token.kind == Kind::reference || token.kind == Kind::colon || token.kind == Kind::group)
      parts.push_back(&token);
  }
  return parts;
}
bool digit(char c) { return c >= '0' && c <= '9'; }
bool hex_digit(char c) { return digit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); }

bool padded_base64(std::string_view text) {
  if (text.size() < 8 || text.size() % 4 != 0 || text.back() != '=') return false;
  text.remove_suffix(1);
  if (text.back() == '=') text.remove_suffix(1);
  return std::all_of(text.begin(), text.end(), [](char c) {
    return digit(c) || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '+' || c == '/';
  });
}

struct Checker {
  explicit Checker(const Rules& levels) : rules(levels) {}
  const Rules& rules;
  const bool check_uses = rules.count("unused-definition") && rules.at("unused-definition") != "ignored";
  std::unordered_set<std::string> used;
  DocumentPosition pos;
  std::unordered_map<std::string, DocumentPosition> definitions;
  std::vector<DocumentDiagnostic> reports;
  void advance(std::string_view text) {
    for (std::size_t i = 0; i < text.size();) {
      auto c = detail::decode_at(text, i);
      if (c.code_point == '\r' || c.code_point == '\n') {
        if (c.code_point != '\n' || i == 0 || text[i - 1] != '\r') ++pos.line;
        pos.column = 1;
      } else
        pos.column += c.code_point > 0xffff ? 2u : 1u;
      i += c.length;
    }
  }
  void report(const std::string& rule, const CstNode& t, std::optional<DocumentPosition> first = std::nullopt) {
    auto level = rules.find(rule);
    std::string severity = level == rules.end() ? "warning" : level->second;
    if (severity != "ignored") reports.push_back({rule, severity, t.value, pos, first});
  }

  void reference(const CstNode& t, std::string_view text, bool definition) {
    const auto& id = t.value.value();
    if (definition) {
      auto entry = definitions.emplace(id, pos);
      if (!entry.second)
        report("duplicate-definition", t, entry.first->second);
      else if (check_uses)
        report("unused-definition", t);
      if (!id.empty() && std::all_of(id.begin(), id.end(), digit)) report("numeric-id", t);
    } else if (check_uses)
      used.insert(id);
    if (!t.quote) {
      for (std::size_t i = 0; i + 2 < text.size(); ++i) {
        if (text[i] == '%' && hex_digit(text[i + 1]) && hex_digit(text[i + 2])) {
          report("percent-encoding", t);
          break;
        }
      }
    }
    if (text.size() >= 6 && (text.substr(0, 2) == "0x" || text.substr(0, 2) == "0X") &&
        std::all_of(text.begin() + 2, text.end(), hex_digit))
      report("hex-encoding", t);
    if (padded_base64(text)) report("base64-encoding", t);
    if (text.substr(0, 3) == "~1{" && !id.empty() && !detail::has_control_character(id)) report("encoded-text", t);
  }

  void visit(const CstNode& container, bool inherits) {
    std::vector<std::size_t> depths;
    for (const auto& row : container.children) {
      if (row.kind == Kind::line && !content(row).empty()) {
        const auto& head = row.children.front();
        depths.push_back(head.kind == Kind::whitespace ? head.text().size() : 0);
      }
    }
    std::size_t index = 0;
    std::optional<std::size_t> value_indent;
    for (const auto& row : container.children) {
      auto parts = content(row);
      if (parts.empty()) {
        advance(row.text());
        continue;
      }
      auto depth = depths[index++];
      bool children = index < depths.size() && depths[index] > depth;
      if (value_indent && depth <= *value_indent) value_indent.reset();
      bool named = parts.size() >= 2 && parts[1]->kind == Kind::colon;
      bool definition = named && (parts.size() > 2 || children || (inherits && depths.size() == 1));
      if (named && parts.size() == 2 && children && !value_indent) value_indent = depth;
      for (const auto& t : row.children) {
        if (t.kind == Kind::group) {
          bool list = named && parts.size() > 3 && parts[2] == &t &&
                      std::all_of(parts.begin() + 2, parts.end(), [](auto p) { return p->kind == Kind::group; });
          if ((list || (container.kind == Kind::document && parts.size() == 1)) && t.children.size() == 3) {
            auto body = content(t.children[1]);
            if (body.size() >= 2 && body.front()->kind == Kind::reference &&
                (body.size() > 2 || body[1]->kind != Kind::colon))
              report("prefer-indentation", t);
          }
          visit(t, parts.size() == 1 && children && value_indent.has_value());
        } else {
          auto text = t.text();
          if (t.kind == Kind::reference) reference(t, text, definition && parts.front() == &t);
          advance(text);
        }
      }
    }
  }
};
}  // namespace

std::vector<DocumentDiagnostic> check_document(std::string_view source, const Rules& rules) {
  Checker checker(rules);
  checker.visit(Parser().parse_cst(source), false);
  auto& reports = checker.reports;
  reports.erase(
      std::remove_if(reports.begin(), reports.end(),
                     [&](const auto& d) { return d.rule == "unused-definition" && checker.used.count(*d.id); }),
      reports.end());
  return std::move(checker.reports);
}
}  // namespace links_notation
