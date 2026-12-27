# Reference semantics in consumers

The [public checklist](consumer-inventory.tsv) records each owner and
repository, revision, sample paths, findings, follow-up and review status.
The rollout remains open. A change here cannot install CI in another
repository or establish how its application interprets stored data.

## First checks

- [x] Compare both editions of [agent-commander #103][proposal] with the
  [six fixtures](../examples/references/README.md). The original global,
  overlay and command-line inputs parse and resolve with seven, four and
  one unreferenced definitions. The revised inputs have nine, five and
  one anonymous statements. The [comparison script][compare] checks
  the public edit history. The normal tests use local files offline.
- [x] Check this repository's introductory examples in English and Russian.
  [JS tests][tests] check real fences, the literal CLI argument, standalone
  documents, the two references to one policy and the inventory edges.
  The inventory row records the default branch before those corrections.
- [ ] Verify the proposed settings in the actual agent-commander adapters.
  The proposal describes a future interface. Checking its graph alone
  cannot establish precedence, permissions or connector selection.
- [ ] For each candidate, review the files below, test its reader and
  writer, and link a downstream change or a tested reason for retention.
  Record a successful policy run for that revision before closing its row.

[proposal]: https://github.com/link-assistant/agent-commander/issues/103
[compare]: ../experiments/issue-525/agent-commander.mjs
[tests]: ../js/tests/ReferenceExamples.test.js

The [style examples](../examples/styles/README.md) show seven positive
cases from this inventory. Compare their source lines with the pinned
consumer revisions using `node experiments/issue-525/styles.mjs`. This
check needs GitHub access. CI tests the local shapes offline.

## How to review the sample

The scan found 13,768 LiNo files across 31 default branches. It inspected
1,686 text files and checked 822 independent snippets and documents.
Of 431 repositories, 8 were empty and 336 showed no signal in this search.
That leaves this project and 86 candidates. The latter include incidental
mentions and tools that generate or read their own dialects.

- **Review findings** covers 23 repositories. Inspect each indicated
  definition and syntax finding in the context of its consumer.
- **Review interpretation** covers 10 more with examples that produced
  no definition or syntax finding in the sample.
- **Verify scope** covers 53 with other evidence, such as a dependency,
  source reference or file name. Identify actual users and generators.
- **No signal** and **empty** describe the limits of this snapshot.
  Repeat the search when adding dependencies or documentation.

The file count includes both `.lino` and `.linksnotation`. A flagged file
has at least one definition advisory, duplicate or parse failure. The
evidence column shows representative paths and one-based lines. A syntax
marker points at the start of the snippet. A path alone shows a discovery
hit. The follow-up column links related reports from the duplicate-ID
survey where available. [PR 526][tracking] tracks the remaining rows.
A prior report does not establish that this new policy is in use.

[tracking]: https://github.com/link-foundation/links-notation/pull/526

### Findings that affect compatibility

- In `link-assistant/any-ai-api`, the README's `config:` at line 522
  is the first named section. The [reader][reader] selects the first
  section and the writer emits section IDs. Preserve that contract.
  Test a load/save cycle and alias lookups before changing the example.
- In `link-foundation/lino-objects-codec`, the Python README at line 218
  explains how `o:` distinguishes dictionaries from lists. Preserve the
  object marker, including nested occurrences. Test codec round trips
  separately from ordinary graph examples.
- In `link-foundation/link-cli` the README at line 374 imports a named
  child. Confirm database lookup and re-export by ID. In
  `link-foundation/ui` line 227 shows a persisted dock layout. Check
  restored region IDs before changing any names.
- In `link-foundation/start` compare `examples/natural-language.lino` with
  the reader's target selection. In `link-foundation/watermarks-remover`
  compare the README with the output of `--init` and reload the settings.
  In `link-foundation/transformer` verify rule order and match results.
  These are possible application fields. Removing punctuation would
  change the structures.
- For generated traces, locales, model catalogs and logic fixtures,
  first identify the generator, dialect and expected public IDs. Preserve
  historical golden files as compatibility controls.

[reader]: https://github.com/link-assistant/any-ai-api/blob/97629b6b026000d1be7aff246a15dd93fd590277/src/links-notation.js#L234-L265

## Adopt the policy

Review READMEs, tutorials, templates, agent instructions, test fixtures,
configuration, generator output and literal CLI examples independently.
Follow the [canonical migration guide](checking-documents.md). State the
reason for every introductory definition. Pin a package with the rule,
copy [the policy](../js/lino-docs.json) to `lino.json` and add a job
like this after dependency installation, adjusting paths to the project.

```sh
npx lino-check --markdown --config lino.json --rule unused-definition=error README.md
npx lino-check --config lino.json --rule unused-definition=error examples/*.lino
```

Test intentional exceptions separately. Use explicit public IDs only for
the appropriate consumer and declare scope only for files read together.
Compare the interpreted settings, stored bytes and public lookup results
before and after any format change. Record the consumer test, CI run,
reviewed revision and guide link in the follow-up.

## Reproduce the public survey

Use a fresh checkout with the JS package built, Node, Bash, jq and
authenticated GitHub CLI. Run from the root. The scripts cache results
under `ci-logs`. Use a fresh cache for a new snapshot.

```sh
bash experiments/issue-525/inventory.sh
node experiments/issue-525/subtrees.mjs
bash experiments/issue-525/search.sh
for scan in common selected fixtures
do
  node experiments/issue-525/audit.mjs "$scan"
done
node experiments/issue-525/report.mjs > ci-logs/consumer-inventory.tsv
node experiments/issue-525/review.mjs
node experiments/issue-525/agent-commander.mjs
```

The December 27, 2026 snapshot covers public repositories in
link-foundation, link-assistant, linksplatform, deep-foundation,
EfficiencyParadigm, OSWS and meteor-shuttler. It combines paginated
repository lists and recursive tree walks with common manifest and
instruction paths, previous hits and bounded GitHub code searches for
package names, imports, generators, Markdown and workflows. Large trees
are split by subtree. Code search is ranked and limited to 100 hits per
term or 500 for `links-notation`. Targeted text sampling uses up to five
hits per category plus matching example, configuration, tutorial, template,
fixture, guide and test paths. Tree candidates are limited to 64 KiB.
Archived logs, vendor trees and case studies are excluded from this pass.
Search indexing, unsupported fences and dynamically generated documents
can hide uses. This survey does not execute downstream code.
