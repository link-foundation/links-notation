# Upstream tracking

## Reports updated for this change

- [Kotlin web helpers #19][reporter]. Under Mocha 12.0.3 the 3.5.4
  TeamCity reporter calls the ES class Base as a function. Keep the
  local preload until the reporter subclasses Base. The reporter test
  exercises successful, skipped and failing tests. The wildcard probe
  also verifies discovery through the new glob dependency.
- [Mocha #6532][mocha]. The published dependency ranges still select
  old glob and minimatch lines. The report includes a discovery example
  with glob 15.0.15 and minimatch 11.0.27. Retain Gradle resolutions until
  the compatible releases are selected upstream.
- [meta-language #230][meta]. The published 0.46.0 pins Peggy 5.1.0.
  The tested 5.1.1 release upgrades from-mem and removes its old semver
  dependency. Use the Peggy override in the two JS templates until the
  next publication. See also [from-mem #34][frommem].
- [Actions toolkit #2003][zip]. The artifact SDK 6.3.1 still requests
  unzip-stream ^0.3.1. With Node 26.15.1 and both deprecation flags, even
  0.3.5 raised DEP0005. Select 0.4.0 for both copies. To reproduce, install
  the selected version in a scratch directory and run
  `python3 experiments/issue-522/nested-zip.py DIRECTORY`. The 0.4.0
  reader extracted the inner 155 bytes intact. This fixture does not
  reproduce the descriptor collision in [toolkit #2601][collision].
  Keep archive validation independent of the reader dependency.

- [ktlint #3625][ktlint] records a minimal Java plugin project resolving
  the 2.0.0 runtime dependencies through Maven Central. It reproduces
  the Guava, OpenTelemetry and LZ4 versions without the Gradle plugin.
  Use constraints and a substitution for the relocated library until
  the published metadata includes the updated libraries.

## Kotlin reports blocked by the tracker

JetBrains hosts Kotlin issues in YouTrack and disables GitHub issues.
Both submissions returned HTTP 403 Forbidden. No issue number was assigned.

- [Node-only Wasm tooling](wasm-tooling.md) includes a reproducer and
  proposal. The public tooling directory option avoids installing a
  browser dependency graph for a runner with no npm tool dependencies.
- [Root package generation][inputs] still misses changes to resolutions
  with KGP 2.5.0 and Gradle 9.9.4. Run
  `python3 experiments/issue-405/root-package-inputs.py`. Changing only
  ^11.0.7 to ^11.0.8 left the old generated range. Explicitly rerunning
  rootPackageJson picked up the new range. The upstream task should
  declare the normalized resolution map as a Gradle input.

## Existing reports checked

- [ktlint-gradle #944][unsafe] reports the IntelliJ use of Unsafe also
  seen on JDK 25 with ktlint 2.0.0. The warning also occurred with the
  previous compiler. No JVM flags were added to suppress it.

- [glob-parent #92][parent] documents the exact minimatch 10.2.6 pin and
  GHSA-g3hv-75wg-m249. The maintainer closed it. Limit the override to
  that edge. [archiver-utils #208][archiver] already includes a passing
  glob 15.0.15 test on Node 26.15.1. Both action templates pass file
  discovery with the new overrides. [toolkit #2564][actions-glob] covers
  the incompatible private minimatch API and [deploy-pages #413][pages]
  covers the Pages bundle's built-in punycode import.
- [Yarn #9210][yarn] already includes a Corepack reproduction on Node 26.
  Corepack's Yarn Classic 1.22.22 emitted DEP0169 during standalone lock
  generation. The Kotlin plugin uses Yarn Classic's lock format. Keep
  the warning visible pending migration to the WHATWG URL API.

[ktlint]: https://github.com/ktlint/ktlint/issues/3625
[inputs]: ../../../408/pulls/409/upstream/kotlin-root-package-inputs.md
[unsafe]: https://github.com/JLLeitschuh/ktlint-gradle/issues/944#issuecomment-7956345748
[reporter]: https://github.com/Kotlin/kotlin-web-helpers/issues/19#issuecomment-8101431294
[mocha]: https://github.com/mochajs/mocha/issues/6532#issuecomment-8101430021
[meta]: https://github.com/link-foundation/meta-language/issues/230#issuecomment-8101495128
[frommem]: https://github.com/peggyjs/from-mem/issues/34
[zip]: https://github.com/actions/toolkit/issues/2003#issuecomment-8101724612
[collision]: https://github.com/actions/toolkit/issues/2601
[parent]: https://github.com/gulpjs/glob-parent/issues/92
[archiver]: https://github.com/archiverjs/archiver-utils/issues/208#issuecomment-8094263606
[actions-glob]: https://github.com/actions/toolkit/issues/2564#issuecomment-6865793053
[pages]: https://github.com/actions/deploy-pages/issues/413
[yarn]: https://github.com/yarnpkg/yarn/issues/9210#issuecomment-6802632931
