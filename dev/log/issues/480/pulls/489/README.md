# Reference quoting, issue 480 and PR 489

## Evidence and timeline

The JSON files preserve the public issue and PR descriptions, comments,
sub-issue list, inline comments and reviews at intake, including empty lists.
The codec excerpt comes from JS format.js blob
`fd4cafb7465fc205aa5d78bef6880c12d4bc403a`. The two numbered logs contain
the failing audit steps from the initial CI run. The issue contained inline
examples and no attached logs.

- October 8, 2026. [Issue 332](https://github.com/link-foundation/links-notation/issues/332)
  reported failures writing arbitrary strings. UTF-8 literals preserve exact
  bytes for empty and control-bearing references.
- November 25. [PR 446](https://github.com/link-foundation/links-notation/pull/446)
  exposed the same conservative writer for individual references and fixed
  ambiguities between empty pairs and runs spanning later lines.
- December 9. [Codec PR 105](https://github.com/link-foundation/lino-objects-codec/pull/105)
  began integrating 0.33.0. Its local quoteText still handled strings that
  resemble primitives, preferred delimiters, and human-readable layout.
- December 13. [Issue 480](https://github.com/link-foundation/links-notation/issues/480)
  requested configurable quoting at 22:18 UTC. The 22:29 follow-up added
  unpaired surrogate handling.
- December 16. The 07:47 clarification requested readable defaults, shortest
  output, compatibility, edge tests, research and downstream reporting.
  PR 489 opened at 07:51. The original SHA 06810d94 also failed archived
  template audits in run 49747517246. Lines 190 and 196 identify minimatch
  and semver. Updating minimatch alone left Peggy's nested semver 7.7.4.
  Reusing the templates' direct patched semver cleared both npm audits.

## Reproduction and decisions

Run `bun test tests/QuoteReference.test.js` from js after installing the
locked dependencies. Compare before.log and after.log. The seeded checks
exercise values and IDs in nested, indented and single-line documents.

1. The old helper delegated to the document writer. It had no scalar type
   information, so 42 and true stayed bare. Give serializers a force option
   instead of guessing the consumer's number grammar.
2. The writer classified every C0 character before selecting delimiters.
   Classify CR, LF and tab as spaces for wrapper selection and emit the
   original payload. Keep empty, NUL and other non-layout controls literal.
   Preserve byte-for-byte document output and provide canonical mode.
3. The second reported example already selects backticks in this checkout.
   Pin that behavior. With all three quotes present, choosing solely by
   longest run can cost more than doubling. Compare the three doubled
   candidates and the shortest canonical odd raw wrapper. Even runs can
   read as empty on a line boundary. Exclude them and leading matches.
   This bounds the number of linear scans regardless of run length.
4. For compatibility the four object bindings also support the codec's
   single/double preference and boundary exclusions. UTF-8 validation used
   to reject lone surrogates before classification. Limit replacement to a
   temporary probe. The codec's last fallback still tried UTF-8 when both
   edges and a backtick excluded its wrappers. See report.txt and
   [codec issue 109](https://github.com/link-foundation/lino-objects-codec/issues/109).
   A JS regression checks this case. Rust cannot construct such a str.
5. The [binding matrix](../../../../../../parity/README.md#serializer-quoting)
   maps the API options. Shared text and nested vectors check the parsed
   values and canonical reformatting of the three spellings. Native quote
   tests check the public entry points. The failures were deterministic,
   so extra parser tracing was unnecessary.

## Related implementations

[Python csv](https://docs.python.org/3/library/csv.html#csv.Dialect.doublequote)
separates quote policy from internal doubling. Its one delimiter cannot
model LiNo's opening runs. Reusing the existing LiNo classifier keeps hash
comments, literal prefixes and whitespace consistent across bindings.
[MDN on toWellFormed](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/toWellFormed)
explains why replacement is suitable for the probe and lossy for payloads.

## CI follow-up

The numbered excerpts in ci-646d3205.log show three independent failures.
Composer validation required refreshing the lock hash after the version bump.
Strict validation and PHP lint passed after regenerating it. Swift listed
fixture IDs explicitly and Kotlin asserted the count at line 43. Both now
include the new case, bringing the total to 48. The link checker resolved the
matrix under dev instead of the repository root. The corrected path traverses
all six parent directories.
