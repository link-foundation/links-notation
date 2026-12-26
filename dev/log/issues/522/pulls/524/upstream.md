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

## Existing reports checked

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
