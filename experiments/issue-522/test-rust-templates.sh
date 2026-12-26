#!/usr/bin/env bash
# Test the two archived manifests with their original source and test files.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
: "${CARGO_TARGET_DIR:?Set a shared Rust target directory}"
export CARGO_INCREMENTAL=0 CARGO_BUILD_JOBS=1
export CARGO_PROFILE_DEV_DEBUG=0 CARGO_PROFILE_TEST_DEBUG=0
bash scripts/ci/check-rust-target-budget.sh
trap 'bash scripts/ci/check-rust-target-budget.sh' EXIT
for template in dev/log/issues/{330/pulls/331,377/pulls/378}/templates; do
  revision=$(awk '$1 == "rust" {print $2}' "$template/SHAS.txt")
  [[ "$revision" =~ ^[0-9a-f]{40}$ ]]
  work="$PWD/ci-logs/rust-$revision"
  archive="$PWD/ci-logs/$revision.tgz"
  mkdir -p "$work"
  if [[ ! -s "$archive" ]]; then
    curl -fsSL --retry 2 "https://codeload.github.com/link-foundation/rust-ai-driven-development-pipeline-template/tar.gz/$revision" -o "$archive"
  fi
  tar -xzf "$archive" --strip-components=1 -C "$work" --wildcards '*/src/*' '*/tests/*' '*/examples/*' '*/README.md' '*/docs/*' '*/CONTRIBUTING.md' '*/CHANGELOG.md'
  # Rust 2024 forbids mutating process-wide state in multithreaded tests.
  # Clear RUST_ROOT before the harness starts and assert the precondition.
  unset RUST_ROOT
  sed -i 's/std::env::remove_var("RUST_ROOT");/assert!(std::env::var_os("RUST_ROOT").is_none());/' \
    "$work/tests/unit/ci-cd/workspace_manifest_resolution.rs"
  # Match literal version assertions in the original tests to this PR.
  sed -i -E \
    -e 's/ubuntu-24\.04/ubuntu-26.04/g' \
    -e 's/macos-15/macos-26/g' \
    -e 's/1\.(29\.0|30\.1)/1.33.1/g' \
    -e 's#actions/checkout@v[67]"#actions/checkout@v7.0.1"#g' \
    -e 's/cargo-audit@0\.22\.2/cargo-audit@0.23.0/g' \
    "$work"/tests/unit/ci-cd/{issue_127,issue_141,issue_160,workflow_desktop_release,workflow_release,workflow_security}.rs
  if [[ -f "$work/tests/unit/ci-cd/issue_188.rs" ]]; then
    # The CLI now bundles the recommended preset. Require its configuration
    # and reject the redundant installation instead of expecting two pins.
    sed -i \
      -e 's/zizmor-action@v0\.6\.4/zizmor-action@v0.9.2/' \
      -e 's/version: 1\.30\.1/version: 1.33.1/' \
      -e 's/secretlint@13\.0\.7/secretlint@15.3.0/' \
      -e '/assert!.*secretlint-rule-preset-recommend@/c\    assert!(!release.contains("secretlint-rule-preset-recommend@")); assert!(read(".secretlintrc.json").contains("@secretlint/secretlint-rule-preset-recommend"));' \
      "$work/tests/unit/ci-cd/issue_188.rs"
    # Verified as an ancestor of dtolnay/rust-toolchain master on 2026-12-26.
    sed -i 's/e2a55d2ffb04f378e9626c28d38b36d230d1e12f/683b588c487a69d01f6c6ddf40f036ff682cc2c8/' \
      "$work/tests/unit/ci-cd/issue_147.rs"
  fi
  cp -R "$template/rust/." "$work/"
  (
    cd "$work"
    echo "Testing $revision"
    cargo build --locked --all-targets
    cargo test --locked -- --test-threads=1
    cargo clippy --locked --all-targets
  )
done
