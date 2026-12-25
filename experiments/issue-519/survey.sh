#!/usr/bin/env bash
# Public default branches only. Cache compact tree summaries for resumable scans.
set -eu
mkdir -p ci-logs/trees
for org in linksplatform link-foundation link-assistant; do
  gh api "orgs/$org/repos?per_page=100&type=public" --paginate \
    --jq '.[]|[.full_name,.default_branch,.archived,.fork,.has_issues,.size]|@tsv' > "ci-logs/$org.tsv"
  while IFS=$'\t' read -r repo branch _; do
    file=ci-logs/trees/${repo//\//-}.json
    if grep -qs '"files"' "$file"; then continue; fi
    echo "$repo"
    gh api "repos/$repo/git/trees/${branch//#/%23}?recursive=1" \
      --jq '{sha,truncated,files:[.tree[]|select(.type=="blob" and (.path|test("(?i)\\.(lino|linksnotation)$")))|{path,size,sha}]}' \
      > "$file" || echo "failed $repo"
  done < "ci-logs/$org.tsv"
done
