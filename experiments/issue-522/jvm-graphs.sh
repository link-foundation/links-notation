#!/usr/bin/env bash
# Run from the repository root. Resolve the JVM graphs without compiling.
set -euo pipefail
out="$PWD/ci-logs/jvm"
mkdir -p "$out/baseline"
git archive 4f0c4bf957a27cdb2704c16e1d7beeccc50308dd \
  kotlin/build.gradle.kts kotlin/settings.gradle.kts kotlin/gradle.properties \
  java/pom.xml benchmarks/java/pom.xml | tar -xf - -C "$out/baseline"
for phase in after before; do
  dir="$PWD"
  if [[ "$phase" == before ]]; then dir="$out/baseline"; fi
  ISSUE_RESOLVED_GRAPH="$out/$phase-gradle.json" kotlin/gradlew \
    --no-daemon --no-configuration-cache --max-workers=1 \
    "-Dorg.gradle.jvmargs=-Xmx384m -XX:ActiveProcessorCount=2" \
    -p "$dir/kotlin" -I "$PWD/experiments/issue-405/resolved-graph.gradle" \
    issue405ResolvedGraph
  for project in java benchmarks/java; do
    java/mvnw -B -q -f "$dir/$project/pom.xml" dependency:tree \
      -DoutputType=json "-DoutputFile=$out/$phase-${project//\//-}.json"
  done
done
