"""Compare native dependency trees after running jvm-graphs.sh."""

import csv
import json
import runpy
import xml.etree.ElementTree as ET
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

cache = Path("ci-logs/jvm")
snapshot = runpy.run_path("experiments/issue-522/snapshot.py")


def latest(key):
    # Guava JRE and its empty compatibility artifact have suffixed releases.
    ecosystem, name = key
    if name in {"com.google.guava:guava", "com.google.guava:listenablefuture"}:
        url = f"https://repo.maven.apache.org/maven2/com/google/guava/{name.split(':')[1]}/maven-metadata.xml"
        metadata = ET.fromstring(snapshot["check"].get(url))
        return ecosystem, name, metadata.findtext("./versioning/release"), None
    return snapshot["fetch"](key)


def graph(phase):
    result = defaultdict(set)

    def visit(node, project, parent=None):
        name = node["groupId"] + ":" + node["artifactId"]
        if parent and not name.startswith("io.github.link-foundation:"):
            result[project, name, node["version"]].add(parent)
        for child in node.get("children", []):
            visit(child, project, name + ":" + node["version"])

    for project in ("java", "benchmarks-java"):
        visit(json.loads((cache / f"{phase}-{project}.json").read_text()), project)
    for row in json.loads((cache / f"{phase}-gradle.json").read_text()):
        name = row["name"]
        if not name.startswith("io.github.link-foundation"):
            result["kotlin", name, row["after"]].add(row["parent"])
    return result


before = graph("before")
after = graph("after")
keys = sorted({(project, name) for project, name, _ in before.keys() | after.keys()})
registry = cache / "latest.json"
versions = json.loads(registry.read_text()) if registry.exists() else {}
missing = sorted({name for _, name in keys} - versions.keys())
with ThreadPoolExecutor(max_workers=4) as executor:
    for _, name, version, error in executor.map(
        latest, [("maven", n) for n in missing]
    ):
        if not version:
            print(name, error)
        else:
            versions[name] = version
registry.write_text(json.dumps(versions, indent=2, sort_keys=True))

with (cache / "audit.txt").open("w") as audit:
    for name, version in sorted({(n, v) for _, n, v in after}):
        print(f"   {name}:jar:{version}:compile", file=audit)


def pins(graph, project, name):
    return sorted(v for p, n, v in graph if p == project and n == name)


with Path("dev/log/issues/522/pulls/524/jvm.csv").open("w") as report:
    writer = csv.writer(report, lineterminator="\n")
    writer.writerow(
        ["Project", "Artifact", "Before", "After", "Registry", "Resolution"]
    )
    for project, name in keys:
        old, new = (pins(g, project, name) for g in (before, after))
        parents = sorted({p for v in new for p in after[project, name, v]})
        reason = "Current"
        if not new:
            reason = "Removed from graph"
        elif new != [versions[name]]:
            reason = "Selected by " + ", ".join(parents)
        writer.writerow(
            [project, name, " / ".join(old), " / ".join(new), versions[name], reason]
        )
