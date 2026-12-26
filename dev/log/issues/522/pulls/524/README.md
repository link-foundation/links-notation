# Dependency review for issue 522

[Issue 522](https://github.com/link-foundation/links-notation/issues/522)
and [pull request 524](https://github.com/link-foundation/links-notation/pull/524)
cover the repository at 4f0c4bf on 2026-12-26. The [issue snapshot](issue.json)
includes the comment about the main run after #486 and the empty list of
sub-issues. No inline
review, review summary or conversation comment added scope at intake.

## Requirements and decisions

1. **Keep #486 and investigate CI on main.** The merge updated walkdir in the
   #330 Rust template. Keep it at 3.1.1, update the second template and
   compare the actual run SHA before attributing any failure to that change.
   See [CI evidence](ci.md).
2. **Supersede all 17 outstanding updates in one branch.** Compare the
   separate patches to the combined resolution below. Branch protection
   requires all ten language checks on the same commit. Keep those checks,
   the existing retry for jobs that never acquired runners and all release
   checks. Do not merge individual bot branches or change repository rules.
3. **Cover all manifests and native locks.** Start with the tracked file
   inventory, including templates, experiments, examples and benchmarks.
   Resolve direct versions against the release indexes and use native
   resolvers for compatible transitives. [Tables](#inventory) include
   packages that disappeared and list parent constraints for older versions.
   Global overrides across major versions can break callers. Use scoped
   overrides only for edges with a tested migration or advisory.
4. **Migrate majors, lift obsolete floors and replace workarounds.** Check
   the upstream [migration notes](migrations.md), synchronize copies,
   regenerate both locks when two package managers share a manifest and
   keep compatibility tests for published APIs. No change to the grammar,
   public parser semantics or port generation is intended. Prepare 0.35.1
   across all ten implementations and add a release fragment.
5. **Prevent drift.** Keep Dependabot, check every directory and verify
   the labels exist. Renovate could also group updates, but running both
   would create competing changes. The manifest test now covers nested
   workflows, composite actions and NuGet props. The C# debug project uses
   the current parser and compiles its own source. The Kotlin reproducer
   uses current KGP by default with an explicit historical mode. Both are
   now tracked without exclusions.
6. **Verify builds, tests, lint, deprecations and security.** Reproduce
   failures first. Recheck the combined tree, including release probes,
   examples and parity. See [verification](ci.md) for the exact scope.
7. **Report reusable fixes upstream.** Search the owning trackers and
   supply targeted evidence on existing reports where possible. Preserve
   workarounds until the corresponding releases ship. See
   [upstream tracking](upstream.md).

## Dependabot patches

The numbers refer to pull requests in link-foundation/links-notation.

| PR | Integrated change |
| --- | --- |
| #487 | walkdir 3.1.1 in the second Rust template |
| #491 | Gradle ktlint plugin 15.0.1 and CLI 2.0.0 |
| #502 | Refresh Bun dependency ranges and lock alongside npm |
| #504, #508 | mypy mirror v2.5.0 across both Python templates |
| #505, #507 | Ruff v0.17.8 across both templates and retry audit deadlines |
| #506 | clang-format v23.1.8 hook and tool pins |
| #509 | setup-node, setup-php, Pages artifact, CodeQL and TruffleHog |
| #510 | uv projects with current Ruff, mypy and MyST floors |
| #512 | docutils 0.23.1 and matching hashed locks |
| #513 | Refresh seven npm directories and update Vite to 8.4.6 |
| #515, #516 | lino-arguments 0.6.0 in both Rust templates |
| #517 | clang-format, clang-tidy, Conan and uv with hashed locks |
| #518 | Microsoft.IdentityModel.Abstractions 8.26.0 and NuGet locks |
| #521 | Maven, wrapper, plugins, annotations and tested floor 3.9.0 |

## Inventory

Each CSV gives the dependency, owning path, old and new pins, registry
answer and resolution. Multiple versions in one lock are separated by
slashes. An empty old or new field means added or removed. Stable releases
exclude prereleases. GitHub action SHAs preserve immutable pinning.

| Area | Inventory and approach |
| --- | --- |
| JavaScript and TypeScript | [npm, Bun and Yarn](npm.csv) |
| Rust | [Cargo](cargo.csv) and [inline scripts](inline-rust.csv) |
| Python | [PyPI, uv and requirements locks](pypi.csv) |
| PHP | [Composer](composer.csv) |
| Java and Kotlin | [Maven](maven.csv), [Gradle](gradle.csv), [plugins](gradle-plugin.csv) |
| JVM and formatter trees | [Gradle and Maven runtime dependencies](jvm.csv) |
| C# | [NuGet](nuget.csv) |
| Swift | [SwiftPM toolchains](toolchains.csv), only local targets |
| Go | [Modules and checksums](go.csv) |
| Docker | [Images and toolchains](toolchains.csv) |
| Actions | [GitHub releases](github.csv) and [action inputs](github-input.csv) |
| Infrastructure | [Pre-commit refs](github.csv), [inline pins](toolchains.csv) |

Kotlin owns the generated Yarn workspace. Its stored lock has no adjacent
standalone package.json. Gradle updates the JS inputs. uv owns pyprojects
with uv.lock, and pip owns independent requirements. These avoid two bots
writing different halves of a single change. SwiftPM has no remote package
to put in Package.resolved. There are no Scala, CocoaPods, Terraform, Helm
or submodule manifests. HTML and PEG.js tooling use npm. Shell lint uses
PyPI and Actions. CMake consumes C++ sources, Python tools and the template
vcpkg registry. The Conan recipe and CI use 2.36.0.

## Reproduction

Use the [dependency update guide][guide]. From the repository root run
`python3 experiments/issue-522/snapshot.py before` with the original
manifests and then repeat with `after` on the updated tree. To reconstruct
the baseline, copy the experiment scripts to a separate clean checkout of
4f0c4bf and keep its ci-logs/before.json for the second run. Use the
dependency checker from each revision for its corresponding snapshot.
Delete cached answers in ci-logs for an independent refresh. Run
`python3 experiments/issue-522/report.py` to write the package CSVs.
The second snapshot reuses the same registry answers. Run
`python3 experiments/issue-522/tools.py` for vendor feeds and verify
the remaining inline pins at the URLs in the toolchain table.
For the JVM comparison run
`bash experiments/issue-522/jvm-graphs.sh` followed by
`python3 experiments/issue-522/jvm-report.py`. The experiment restores
the original build files under ci-logs and uses the same resolver for both
revisions. Run `python3 experiments/issue-348/osv-maven.py ci-logs/jvm/audit.txt`
to audit the current Java, benchmark, JVM test and formatter trees.
A newer registry snapshot can give different results.

[guide]: https://github.com/link-assistant/hive-mind/blob/main/docs/DEPENDENCY-UPDATE-BEST-PRACTICES.md
