# Build and CI investigation

## Reproductions from issue 522

- [Release audit on #505][audit] failed at lines 198 and 202 of the
  individual job log. Java and Kotlin registry requests exceeded their
  deadlines. A fake fetch throwing a timeout reproduced the single-attempt
  failure. Run `node --test experiments/issue-339/release-audit.test.mjs`.
  Each attempt now has its own deadline. Persistent timeouts still fail
  after the bounded retry budget. This also covers HTTP 429 backoff.
- [The initial audit on #524][swift503] failed at line 201 of its job log.
  The Swift manifest host returned HTTP 503. The release audit tests
  reproduce a transient 503 and a persistent outage. Retry HTTP 502, 503
  and 504 up to three total attempts and respect bounded Retry-After.
  A persistent outage still fails on a PR. HTTP 403 fails immediately.
- [Freshness on #513][fresh] failed at line 269 of the run log. Vite
  ^8.4.5 lagged 8.4.6. Refresh ranges and locks together and run
  `python3 scripts/ci/check-dependencies.py`. The registry check returned
  159 releases across 244 declarations.
- [Maven floor on #521][floor] failed at line 714 of the job log. Surefire
  3.7.0 rejects Maven 3.6.3. The Source Plugin now has the same minimum.
  Both 3.9.0 and the 3.10.3 wrapper ran the Java suite with the new plugins.
- [#513][mac1], [#515][mac2] and [#516][mac3] also show runner acquisition
  failures. Check runs 160667857664, 160671465192, 160675721976 and
  160676386196 have annotations reporting macOS arm64 capacity limits.
  There is no job log for a test that never ran. The existing recovery
  workflow checks these annotations before retrying. Keep the Apple jobs.
- [Main after #486][main] targets 4f0c4bf. Its first attempt lost the iOS
  runner before test execution. [The initial PR run][original] targets 6e90d11 and
  predates all changes. Neither provides validation of the new commits.
  The first attempt of the [Swift gate][swiftgate] reported an abandoned
  job at lines 35 and 37. The runner annotation for job 160764510260
  confirms that no hosted runner acquired it. The automatic retry started.
  The separate [recovery job][recovery] at 6e8c643 reported at line 173
  that #516 exhausted three attempts. Its input at line 170 was 51964555719.
  The #517 dependency pins merged into main matched the local updates.
  Consult the PR checks for the current head and remaining platform jobs.

## Main after #486

The [Kotlin gate][iosgate] shows an abandoned job on line 35 and an
exit code of 1 on line 37. Job 160801705368 has the runner acquisition
annotation and no test log. Publishing was skipped. The [audit job][central]
reported missing Java and Kotlin 0.35.0 at lines 186 and 190. Its
[archived response](registry-audit-51980960430-attempt1.json) records
eight confirmed registry and release pairs. Independent requests for
both Maven POMs and the java_0.35.0 and kotlin_0.35.0 GitHub releases
returned 404. The latest published versions observed for both were 0.32.0.
This is a snapshot of attempt 1. Automatic retries can change the result.

The audit checks exact versions and retains failures on main. On a PR,
an absent version is expected, but an unavailable registry fails the
check. A retry must pass the iOS stage before publishing can proceed.
No PR run establishes that the prepared version has been released.

[iosgate]: https://github.com/link-foundation/links-notation/actions/runs/51980960430/job/160851500151
[central]: https://github.com/link-foundation/links-notation/actions/runs/51980960430/job/160852219138

## Main after #517

[Run 52012462948][dispatch] on 6e8c643 used workflow_dispatch. All ten
language gates passed. Only the [audit][dispatched-audit] failed. Its
artifact matched the first #486 audit byte for byte. Java and Kotlin
0.35.0 were still missing at lines 186 and 190. The suggested rerun of
that same workflow cannot publish because only pushes to main can do so.

The test named `read-only main audits direct recovery to the original push`
recreates a missing Maven version and a missing GitHub release in both
scheduled and manually dispatched runs. The audit still fails and points
to the push for the corresponding version. Check its validation and
provider logs before retrying failed jobs. Keep immutable release tags on
the original source. A later dispatch can verify the result.

[dispatch]: https://github.com/link-foundation/links-notation/actions/runs/52012462948
[dispatched-audit]: https://github.com/link-foundation/links-notation/actions/runs/52012462948/job/160868140065

## Hosted dependency checks

Run 52025537813 on 20fb77b2 passed all ten language gates. The other
five workflows passed, including the stable dependency check. The eight
Dependabot alerts on main were compared against the exact lock paths.
Alerts 57 and 58 affect docutils below 0.23.1. Both Python templates
resolve 0.23.2. Alerts 49, 51 and 53 through 56 affect minimatch 11.0.6
through 11.0.9. All six locks resolve minimatch 11.0.27. The two artifact
actions also resolve 5.1.9, outside that range.

## Local checks

| Component | Evidence |
| --- | --- |
| JavaScript | Build, lint, format, 413 tests and release audit tests |
| Docs | Website lint and build, comparison formats and SVG checks |
| Benchmarks | 12 dataset files and 81 generated documents verified |
| Templates | Both JS suites, artifact discovery and ZIP roundtrip |
| Rust | fmt, Clippy, default and no-default tests, benchmark fixtures |
| Python | sdist, wheel, Black, isort, flake8, mypy and 865 tests |
| PHP | Composer, lint and 319 tests with 18,171 assertions |
| Java | Spotless, package and 249 tests on both Maven versions |
| Kotlin | ktlint, 390 JVM, 381 JS and 381 Wasm tests with zero skips |
| Kotlin JS | Yarn lock audit and Mocha discovery with TeamCity reporter |
| C# | SDK 11.0.101 restore, format, build, 398 tests and debug example |
| Swift | Build, format, tests and a separate 20,000-vector differential |
| Go | Module tidy, tests and vet on packages, verify on templates |
| C++ | CMake build, 406 tests and formatting |
| CI | ShellCheck, actionlint, zizmor, parity and workflow contract tests |

Run `bash scripts/ci/registry-probe.test.sh` to exercise early matches in
large input. A producer used to receive SIGPIPE when grep stopped early,
which made a successful match fail under pipefail. The test exercises both
match and miss cases. The dependency checker tests cover the ktlint group
migration. The Dependabot tests exercise missing directories and labels.

A combined clean build ran into memory pressure while running Wasm.
Two quote timing assertions exceeded their two-second limit and the
process was stopped. Running the Gradle tasks in separate invocations
with one worker and a 416 MiB heap passed without changing any bounds.
The Wasm tests ran with the global browser tools directory moved aside.
KGP left it absent. The Wasm lock contained no dependencies. The JS lock
matched the committed file byte for byte.

Before the formatter constraints, OSV flagged Guava 33.3.1-jre,
OpenTelemetry API 1.41.0 and org.lz4 1.7.1. The final OSV query across
100 distinct [JVM artifacts](jvm.csv) returned zero known advisories.
The unused global browser lock had 52 advisory matches across 23 packages.
The Node-only runner no longer installs that lock.

Security checks used npm audit in all ten npm roots, Bun audit, Yarn
lock audit, pip-audit, Composer audit, dotnet package list with transitive
packages, and OSV queries for Maven, Cargo, NuGet and Go. These local
reports returned no known advisories in their queried sets. They do not
establish the status of hosted scans, container scans or release delivery.

[swift503]: https://github.com/link-foundation/links-notation/actions/runs/51993014366/job/160848366099
[swiftgate]: https://github.com/link-foundation/links-notation/actions/runs/51993014366/job/160848364587
[recovery]: https://github.com/link-foundation/links-notation/actions/runs/52019495940
[audit]: https://github.com/link-foundation/links-notation/actions/runs/50921200224/job/157280261159
[fresh]: https://github.com/link-foundation/links-notation/actions/runs/51964162517/job/160663971902
[floor]: https://github.com/link-foundation/links-notation/actions/runs/51964358532/job/160671869872
[mac1]: https://github.com/link-foundation/links-notation/actions/runs/51964162730/job/160667857664
[mac2]: https://github.com/link-foundation/links-notation/actions/runs/51964479052/job/160671465192
[mac3]: https://github.com/link-foundation/links-notation/actions/runs/51964555719/job/160675721976
[main]: https://github.com/link-foundation/links-notation/actions/runs/51980960430
[original]: https://github.com/link-foundation/links-notation/actions/runs/51993014366

## Rust snapshots

Use one shared CARGO_TARGET_DIR, one build job, CARGO_INCREMENTAL=0 and
Rust 1.101.0. Run the repository's Rust target budget check before and
after the build. Run `python3 experiments/issue-522/inline-rust.py`, then
run Cargo check, test and Clippy with
`--workspace --manifest-path ci-logs/rust-scripts/Cargo.toml`. The
scratch workspace isolates each script's declared dependencies and runs
278 tests. The three scripts in #298 omit rust-paths.rs, so only their
scratch copies use the #330 helper. The scripts still have Clippy style
suggestions and 33 rustfmt differences, also present before this update.
No new deprecation surfaced.

Run `python3 experiments/issue-437/osv-scan.py ci-logs/rust-scripts/Cargo.lock`
to include the scratch workspace in the advisory check. The first run
flagged chrono 0.4.46. After the [migration](migrations.md#inline-rust-manifests),
183 packages from 36 locks returned no advisory matches.

Run `bash experiments/issue-522/test-rust-templates.sh` to restore the
original sources, documentation and tests at both recorded revisions.
The archive omits those files. Overlay this PR's manifests, locks, scripts
and workflows. Update version assertions in scratch tests for the new
pins, including checking for the bundled Secretlint preset. The test
harness clears RUST_ROOT before starting and checks the precondition
instead of mutating process state inside a Rust 2024 test. These restored
suites passed 242 and 299 tests respectively. Clippy reported style
suggestions in the archived code.
