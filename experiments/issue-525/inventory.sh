#!/usr/bin/env bash
# Public default branches. Cache path metadata only. Run from the repo root.
set -eu
mkdir -p ci-logs/survey
cd ci-logs/survey
owners=(link-assistant link-foundation linksplatform deep-foundation EfficiencyParadigm OSWS meteor-shuttler)
for org in "${owners[@]}"; do
  gh api --paginate "orgs/$org/repos?type=public&per_page=100" \
    --jq '.[] | [.full_name, .default_branch, .pushed_at, .size] | @tsv' >"$org.tsv"
done
cat ./*.tsv | while IFS=$'\t' read -r repo branch pushed size; do
  file="${repo//\//-}.json"
  if [[ -s "$file" ]] && [[ "$(jq -r .pushed "$file")" == "$pushed" ]]; then continue; fi
  echo "$repo"
  if gh api "repos/$repo/git/trees/${branch//#/%23}?recursive=1" \
      --jq '{sha,truncated,paths:[.tree[]|select(.type=="blob" and (.path|test("(?i)(lino|links[-_]?notation|\\.linksnotation$)")))|[.path,.size,.sha]]}' >tmp; then
    jq -c --arg pushed "$pushed" '. + {pushed:$pushed}' tmp >"$file"
  else
    echo "Failed $repo ($size KiB)"
  fi
done
