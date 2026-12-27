# Migration review

## Build tools

- [ktlint-gradle 15][plugin] needs a modern Gradle, Kotlin and JDK.
  The existing Gradle 9.9.4 and Kotlin 2.5.0 exceed its minimums.
  [ktlint 2][lint] switched to the Kotlin Analysis API and moved the
  CLI to io.github.ktlint.core. Update the freshness check to query the
  new group. Remove the old compiler and formatter dependency substitution
  list. Mixing compiler versions into the old formatter broke initialization.
- The new Analysis API pulls the retired org.lz4 artifact. Use the
  [maintained LZ4 coordinates][lz4] on formatter configurations. Use
  Gradle constraints for Guava, OpenTelemetry and other formatter
  libraries. [Caffeine 3][caffeine] requires Java 11 and changes the
  refresh API. [Vavr 1][vavr] drops experimental Task. No project source
  calls those interfaces. Run ktlint over all sources and build scripts
  with the resolved versions. There are no formatter dependencies in the
  published library.
- [Surefire 3.7][surefire] and Maven Source Plugin 3.5.0 both declare
  Maven 3.9.0 in META-INF/maven/plugin.xml. Keep a real minimum-version
  job alongside current Maven. The Enforcer range, archive digest and
  documentation now agree. The wrapper comes from the upstream 3.4.0
  distribution. Consumer bytecode levels are independent of the builder.
- The Android plugin's [published DSL][agp] provides compileSdk with
  release and minorApiLevel. The [SDK index][sdk] lists 37.2 as a base
  platform. Its 38 entries are previews. Use the new DSL to select 37.2.
- [walkdir 3][walk] uses descriptor-relative traversal. The templates
  use the high-level iterator, so they need no cursor implementation.
  Both Rust templates also use lino-arguments 0.6.0. Cargo resolves
  windows-sys and windows-link separately for disjoint 0.x requirements.
  The #316 timing experiment intentionally retains the older released
  parser it compares against the local implementation.

## JavaScript

- [Secretlint 14][secret14] bundles the preset. Remove the separate preset
  install and keep the recommended rule ID. [Version 15][secret15] expands
  that preset. The templates run on Node 26.15.1 and test for the exact
  CLI and the absence of duplicate rule installs.
- [command-stream 4][command] adopts cross-spawn 8. The templates use
  supported spawning methods and no longer need the cross-spawn override.
  The [cross-spawn migration][spawn] requires Node 22.13. [Hookified
  3][hook] and hashery 3 raise the minimum to 22.18. No consumer stores
  hashery experiment assignments or persistent FNV keys. Consumers still
  requiring older hashery releases remain separate in the locks.
- [glob 15][glob] and [path-scurry 4][scurry] change iteration and drop
  old runtime support. Test the public glob interface and file discovery
  on Node 26. Keep narrowly scoped resolutions for Mocha and the archived
  artifact actions. The probe in experiments/issue-522 exercises wildcard
  discovery through the Kotlin TeamCity reporter.
- Peggy 5.1.1 uses [from-mem 4][mem] and verkit on Node 22+. Replace the
  templates' transitive semver override by selecting the same Peggy patch
  used by the JS parser under meta-language. The two templates still use
  semver directly in setup-npm. Both clean installs and audits passed.

## Other libraries

- Microsoft.Identity.Client 4.94.0 requests Microsoft.Bcl.Cryptography
  10.0.16. Select [11.0.1][bcl] privately in the test project with the
  other .NET 11 test dependencies. The package provides compatibility
  types for older targets and has an empty net11.0 dependency group.
  No application call sites need to change. The library stays on net10.0.
- [cryptography 51][crypto] changes wheel support, CFFI minimums and
  validation of X.509 names. Python 3.15 requires CFFI 2.1.1 or newer.
  Regenerate the tool lock including platform hashes. The project uses
  this via packaging tools and calls no changed cryptography APIs.
  Sigstore pins sigstore-models exactly to 0.0.6.
- [agent-detector 3][detector] replaces the concrete Detector by an
  interface and EnvironmentDetector. Only Composer development tools
  consume it. The PHP library has no direct construction site. Composer
  resolution, lint and tests exercise the downstream tools.

[lz4]: https://github.com/yawkat/lz4-java#installation
[caffeine]: https://github.com/ben-manes/caffeine/releases/tag/v3.0.0
[vavr]: https://github.com/vavr-io/vavr/releases/tag/v1.0.0
[plugin]: https://github.com/JLLeitschuh/ktlint-gradle/releases/tag/v15.0.0
[lint]: https://ktlint.github.io/ktlint/latest/api/migrate-to-ktlint-2.x/
[surefire]: https://maven.apache.org/surefire/maven-surefire-plugin/plugin-info.html
[agp]: https://dl.google.com/dl/android/maven2/com/android/tools/build/gradle-common-api/9.5.3/gradle-common-api-9.5.3-sources.jar
[sdk]: https://dl.google.com/android/repository/repository2-3.xml
[walk]: https://github.com/BurntSushi/walkdir/blob/master/CHANGELOG.md
[secret14]: https://github.com/secretlint/secretlint/blob/HEAD/docs/migrations/v13-to-v14.md
[secret15]: https://github.com/secretlint/secretlint/blob/HEAD/docs/migrations/v14-to-v15.md
[command]: https://registry.npmjs.org/command-stream/4.0.0
[spawn]: https://github.com/moxystudio/node-cross-spawn/releases/tag/v8.0.0
[glob]: https://github.com/isaacs/node-glob/releases/tag/v15.0.0
[scurry]: https://github.com/isaacs/path-scurry/releases/tag/v4.0.0
[crypto]: https://cryptography.io/en/latest/changelog/#v51-0-0
[detector]: https://github.com/ergebnis/agent-detector/releases/tag/3.0.0
[mem]: https://github.com/peggyjs/from-mem/releases/tag/v4.0.0
[hook]: https://github.com/jaredwray/hookified/releases/tag/v3.0.0
[bcl]: https://www.nuget.org/packages/Microsoft.Bcl.Cryptography/11.0.1

## Inline Rust manifests

The two Cargo.lock files for the Rust templates omit the Cargo blocks in
the release scripts. A separate [script inventory](inline-rust.csv) covers
67 original declarations in 38 files, including the #298 archive. The
original scripts used chrono, which OSV flags at every version under
[RUSTSEC-2026-0543][chrono]. Replace it with time 0.3.55 for UTC dates
and filename timestamps as in [template #334][template334]. Both templates
now test zero padding on leap day. The checks also cover the change to
[getrandom::fill][random] and generation of random stop-command tokens.

Follow the [ureq migration][ureq] for headers, timeouts, HTTP status
errors and response bodies. Preserve transient handling for 429 and 5xx
and separate missing versions from failed lookups. The [TOML changelog][toml]
retains the value parsing API used here. Keep regex for shared path and
release naming modules. Remove unused serde declarations where registry
code works with serde_json values. Related upstream investigations cover
[unused dependencies][template270], [registry uncertainty][template218]
and [crate visibility][template143].

[chrono]: https://rustsec.org/advisories/RUSTSEC-2026-0543.html
[random]: https://github.com/rust-random/getrandom/blob/master/CHANGELOG.md
[ureq]: https://github.com/algesten/ureq/blob/main/MIGRATE-2-to-3.md
[toml]: https://github.com/toml-rs/toml/blob/main/crates/toml/CHANGELOG.md
[template334]: https://github.com/link-foundation/rust-ai-driven-development-pipeline-template/issues/334
[template270]: https://github.com/link-foundation/rust-ai-driven-development-pipeline-template/issues/270
[template218]: https://github.com/link-foundation/rust-ai-driven-development-pipeline-template/issues/218
[template143]: https://github.com/link-foundation/rust-ai-driven-development-pipeline-template/issues/143
