#!/usr/bin/env bash
# Supplement extension scans with indexed source, manifests and fenced examples.
set -eu
owners=()
for name in link-foundation link-assistant linksplatform deep-foundation EfficiencyParadigm OSWS meteor-shuttler; do
  owners+=(--owner "$name")
done
mkdir -p ci-logs/hits
for query in 'links-notation' 'links_notation' 'LinksNotation' 'formatLino' 'parseLino' 'toLino' 'lino extension:md' 'lino extension:mdx' 'lino extension:yml'; do
  file="ci-logs/hits/${query// /-}.json"
  if [[ -s "$file" ]]; then continue; fi
  echo "$query"
  limit=100
  if [[ "$query" == links-notation ]]; then limit=500; fi
  gh search code "${owners[@]}" --limit "$limit" --json repository,path,sha --jq \
    '[.[]|[.repository.nameWithOwner,.path,.sha]]' "$query" >"$file" || { echo "Failed $query"; exit 1; }
  sleep 10
done
