#!/usr/bin/env bash
# The pipeline snapshots omit examples/. Supply the two test fixtures from
# each recorded source commit in a scratch copy without changing inventory.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
mkdir -p ci-logs
for template in dev/log/issues/{330/pulls/331,377/pulls/378}/templates; do
  revision=$(awk '$1 == "js" {print $2}' "$template/SHAS.txt")
  [[ "$revision" =~ ^[0-9a-f]{40}$ ]]
  echo "Testing $template/js at $revision with current dependency pins"
  work="$PWD/ci-logs/template-$revision"
  mkdir -p "$work/examples/universal-app"
  for filename in index.html package-lock.json; do
    path="examples/universal-app/$filename"
    curl -fsSL --retry 3 "https://raw.githubusercontent.com/link-foundation/js-ai-driven-development-pipeline-template/$revision/$path" -o "$work/$path"
  done
  (
    cd "$template/js"
    npm ci --ignore-scripts --no-fund --prefer-offline
    npm audit
    tar --exclude=node_modules -cf - . | tar -xf - -C "$work"
    ln -sfn "$PWD/node_modules" "$work/node_modules"
    cd "$work"
    shopt -s nullglob
    node --test --test-concurrency=1 tests/{security-workflow,transient-links,workflow-reliability,pipeline-status,workflows-lint,action-versions,ci-workflow-policy}*.test.js
  )
done
