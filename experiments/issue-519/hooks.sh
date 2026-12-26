#!/usr/bin/env bash
# Manual counterparts to .pre-commit-config.yaml in a checkout without pre-commit.
set -eu
staged() { git diff --cached --name-only --diff-filter=ACMR -z -- "$@"; }
staged . ':!parity/*-vectors.tsv' | xargs -0r trailing-whitespace-fixer
staged | xargs -0r end-of-file-fixer
staged '*.yml' '*.yaml' | xargs -0r check-yaml
staged | xargs -0r check-added-large-files --maxkb=1000
staged '*.json' | xargs -0r check-json
staged '*.toml' | xargs -0r check-toml
staged | xargs -0r check-merge-conflict --assume-in-merge
staged | xargs -0r mixed-line-ending --fix=no
staged 'js/src/*.js' 'js/tests/*.js' | xargs -0r js/node_modules/.bin/eslint --fix
staged '*.py' | xargs -0r black --check
staged '*.py' | xargs -0r isort --check-only
staged '*.py' | xargs -0r flake8 --max-line-length=120
if ! git diff --cached --quiet -- '*.rs'; then
  export CARGO_TARGET_DIR=/tmp/links-notation-cargo CARGO_INCREMENTAL=0 CARGO_BUILD_JOBS=1 CARGO_PROFILE_DEV_DEBUG=0 CARGO_PROFILE_TEST_DEBUG=0
  bash scripts/ci/check-rust-target-budget.sh
  trap 'bash scripts/ci/check-rust-target-budget.sh' EXIT
  (cd rust && cargo fmt --all --check && cargo check && cargo clippy --all-targets --all-features -- -D warnings)
fi
staged '*.md' | xargs -0r bunx markdownlint-cli@0.50.1
