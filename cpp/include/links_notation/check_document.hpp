#ifndef LINKS_NOTATION_CHECK_DOCUMENT_HPP
#define LINKS_NOTATION_CHECK_DOCUMENT_HPP

#include <cstddef>
#include <optional>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>

namespace links_notation {
/// One-based line and UTF-16 column.
struct DocumentPosition {
  std::size_t line = 1;
  std::size_t column = 1;
};
struct DocumentDiagnostic {
  std::string rule, severity;
  std::optional<std::string> id;
  DocumentPosition start;
  std::optional<DocumentPosition> first;
};

/// Check one document. Enable unused-definition explicitly.
std::vector<DocumentDiagnostic> check_document(std::string_view source,
                                               const std::unordered_map<std::string, std::string>& rules = {});
}  // namespace links_notation
#endif
