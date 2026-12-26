# When a field name becomes a definition

[Issue 519](https://github.com/link-foundation/links-notation/issues/519)
arose during an [inventory migration][origin]. The [follow-up][policy]
also requests configurable style checks, an ecosystem survey, reports
and examples. The JSON files here capture those requests and the initial
PR, conversation, review, inline comment and sub-issue lists. There were
no required sub-issues or initial review requests.

[origin]: https://github.com/link-foundation/universal-translator/pull/82#issuecomment-8077977517
[policy]: https://github.com/link-foundation/links-notation/issues/519#issuecomment-8078163796

## Failure mechanism

In the [original reproduction](issues-519.json), parsing and formatting
succeed. Both preserve two named links with the decoded ID
`implementations`. Moving them under different parents only changes
containment. [Graph resolution][graph] interns IDs across the entire
forest and throws on the second link with values. The graph walk can
encounter a shallow definition before an earlier nested one. It lacks
source spans and stops at the first conflict. A line search can also
mistake comments or quoted colons for definitions and miss equivalent
spellings. A single path head may occur in multiple expanded paths.

The [regression](../../../../../../js/tests/CheckDocument.test.js)
first confirmed parsing succeeded and resolution rejected the input,
then [failed on the missing checker](before.log). The
[passing run](after.log) checks both sites and confirms both corrected
links use one graph handle. To reproduce from the repository root, run

```sh
bun test ./js/tests/CheckDocument.test.js
printf 'a: b\n"a": c\n' | node js/bin/lino-check.js --json
node js/bin/lino-check.js examples/inventory.lino
```

[graph]: https://github.com/link-foundation/links-notation/pull/456

As a separate cross-check, `node experiments/issue-519/compare.mjs`
compares duplicate detection with actual graph resolution for 2,028
three-line documents. It combines 13 forms of a head and a middle line,
four endings and three indentation levels. All agreed. This covers the
case where a group such as `(x:)` acquires children under an indented
ID while the same group at the root remains a leaf.

For the package suite use `bun test ./js/tests/` from the root. Without
the leading dot and slash, Bun also selects archived template tests that
expect to run in other repositories.

## Decisions and evidence by requirement

1. **Keep the language open to other interpretations.** Rejecting duplicate
   definitions in the parser would break consumers that collect or reassign
   values. Leave parsing, formatting and strict resolution intact. Expose a
   separate read-only whole-document operation in every binding.
2. **Locate every conflict.** A resolver-only change would need a source map
   and changes to failure ordering. Walk the lossless CST in source order
   instead. Track the next content line within each group to distinguish a
   leaf from a link with indented values. Within an indented ID subtree an
   empty named group may acquire children. Remember the first site per
   decoded ID, including empty IDs, and point every repeat back to it.
   There is no cross-file state. Work scales with source tokens and their
   spelling lengths, with a table of distinct definitions and output per
   report. Existing parser input and depth limits still apply.
3. **Give actionable advice without rewriting.** Either occurrence might be
   intentional. Explain both anonymous relation use and defining an ID once.
   The [introduction](../../../../../../README.md#reuse-a-relation-across-records)
   shows the original inventory and the repaired document. The shared
   `shared-relation` goldens check its tree and serialization.
4. **Cover nested, quoted, bare and leaf occurrences, forward links, cycles
   and document isolation.** The [17 vectors][vectors] include all those
   cases plus comments, CRLF, Unicode, group contexts, literals and style.
   The JS test also compares with the resolver and checks spans. Native
   tests and [API differences][parity] are recorded for all ten hand-written
   libraries. The C# and Kotlin probes here allow testing with a local
   .NET 10 SDK and Kotlin compiler independently of the CI platforms.
5. **Support CI, editors and repository policy.** A warning by default
   avoids rejecting existing documents. An explicit JSON file plus ordered
   CLI overrides supports `error`, `warning`, `info` and `ignored`. Test
   standard input, multiple files, JSON output, syntax and input failures,
   config validation and exit codes. A packaged CLI smoke test used the
   local npm tarball and returned an empty list for the repaired inventory.
6. **Prefer readable structures and references.** Reformatting every file
   would disturb comments, intentional grouping and wire data. Flag a
   removable-looking outer group or grouped value list, numeric definition
   IDs, bare percent escapes, hex words, padded Base64 and printable v1
   literals separately. The [guide][guide] specifies thresholds, caveats
   and examples. Keep semantic parentheses, numeric values and controls.
   The [quoting work][quotes] helps writers emit literal data safely.
7. **Survey, report and evaluate alternatives.** The data and reproducible
   method below cover the three requested organizations. Each project with
   findings received a targeted report. No consumer files were changed.

[vectors]: ../../../../../../parity/diagnostics.tsv
[parity]: ../../../../../../parity/README.md#document-diagnostics
[guide]: ../../../../../../docs/checking-documents.md
[quotes]: https://github.com/link-foundation/links-notation/pull/489

## Public repository survey

On 2026-12-25 the [inventory](inventory.tsv) covered all 304 public
default branches returned by the paginated organization API. Columns are
repository, revision and matching blob count. Look for case-insensitive
`.lino` and `.linksnotation` suffixes. Two truncated listings (formal-ai
and router) required subtree traversal.

| Organization    | Repositories | With files | Matching paths |
| --------------- | -----------: | ---------: | -------------: |
| linksplatform   |           87 |          0 |              0 |
| link-foundation |          183 |         19 |          2,324 |
| link-assistant  |           34 |         12 |         11,391 |

The counts include this repository. A complementary GitHub code search
for `links-notation` surfaced [package manifests](manifest-hits.tsv)
after excluding archived research, translation copies and this project.
For instance, bridge and lino-objects-codec have package hits without
matching document paths. A filename or dependency alone cannot establish
a document policy. Search indexing can miss inline or generated inputs.

From the other 30 trees with matching paths, sample up to eight distinct
nonempty blobs per repository in tree order, at most 64 KiB each, skipping
top-level dev/log, docs/case-studies and vendor paths. Two repositories
had no eligible sample. [Samples](samples.tsv) records repository, path,
blob SHA, total findings and up to five `rule@line/firstLine` entries.
A syntax failure counts as one and stops checking that file. No downstream
programs were executed. To refresh with GitHub CLI access and a fresh
tree cache, run these from the root.

```sh
bash experiments/issue-519/survey.sh
node experiments/issue-519/subtrees.mjs
node experiments/issue-519/sample.mjs
```

Of 127 documents, 84 were clean, five failed syntax checks and 38 had
warnings. The checker agreed with strict resolution on the presence of
duplicate definitions in all 122 parseable samples. Document counts overlap.

| Rule                 | Files | Example interpretation                     |
| -------------------- | ----: | ------------------------------------------ |
| duplicate-definition |    18 | Repeated rule records or an unquoted URL   |
| prefer-indentation   |    28 | Parenthesized migrations and trace records |
| numeric-id           |     7 | Indexed metadata can require stable IDs    |
| percent-encoding     |    14 | Grammar literals may require escaping      |
| hex-encoding         |     1 | Unicode ranges are clearer in hex          |
| base64-encoding      |     1 | Historical codec fixture needs exact bytes |
| encoded-text         |     0 | Synthetic printable v1 case in the corpus  |

These are targeted examples, not prevalence estimates. Generated data
dominates some trees. A diagnostic alone cannot prove a downstream bug.
For instance, repeated `pattern:` in law can express a local field, while
the repeated `https` in meta-expression suggests an unquoted URL was split.
The survey added a specific padded Base64 heuristic and motivated
independent controls for different encodings.

[Reports](reports.txt) lists the 13 new issues and two comments on
existing issues, one per affected repository. They identify the sampled
revision, a reproduction command and a consumer-specific verification
step. Projects with clean samples or only manifest hits received no
speculative defect reports. Adoption and dialect decisions belong to
their maintainers.

## Related tools and trade-offs

- [ESLint rule configuration][eslint] separates rule identity from
  severity and lets projects promote selected warnings to errors. A small
  JSON map supports this need without a JS configuration runtime. This API
  also exposes the requested informational level.
- [yamllint key-duplicates][yaml] is useful precedent for an independent
  structural rule. Mapping-local key checks would miss the inventory
  example. The Links Notation checker follows document-wide graph identity.
- [Language Server Protocol diagnostics][lsp] associate a primary location
  with related information. The JS result provides both spans. An adapter
  can use offsets to calculate zero-based ranges, including multiline
  spellings. The CLI emits JSON without requiring an editor server.

[eslint]: https://eslint.org/docs/latest/use/configure/rules
[yaml]: https://yamllint.readthedocs.io/en/stable/rules.html#module-yamllint.rules.key_duplicates
[lsp]: https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#diagnostic
