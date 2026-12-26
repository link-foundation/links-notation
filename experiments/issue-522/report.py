"""Compare two snapshot.py runs, preserving separate versions and owners per path."""

import csv
import json
import re
import subprocess
import tomllib
from collections import defaultdict
from pathlib import Path

cache = Path("ci-logs")
destination = Path("dev/log/issues/522/pulls/524")
destination.mkdir(parents=True, exist_ok=True)


def rows(phase):
    return {
        (e, n, p): vs
        for e, n, p, vs in json.loads((cache / f"{phase}.json").read_text())
    }


def consumers(path, name):
    text = Path(path).read_text()
    if path.endswith("package-lock.json"):
        for location, package in json.loads(text)["packages"].items():
            for field in ("dependencies", "optionalDependencies", "peerDependencies"):
                requirement = package.get(field, {}).get(name)
                if requirement:
                    yield (
                        location.split("node_modules/")[-1] or "project"
                    ) + " " + requirement
    elif path.endswith("Cargo.lock"):
        for package in tomllib.loads(text)["package"]:
            for dep in package.get("dependencies", []):
                if dep.split()[0] == name:
                    yield package["name"] + " " + package["version"]
    elif path.endswith("yarn.lock"):
        for line in text.splitlines():
            if line.startswith((name + "@", '"' + name + "@")):
                yield line.rstrip(":")
    elif path.endswith("bun.lock"):
        for line in text.splitlines():
            match = re.search(r'"' + re.escape(name) + r'": "([^"]+)"', line)
            if match:
                yield line.split('"')[1] + " " + match[1]
    elif path.endswith("uv.lock"):
        for package in tomllib.loads(text)["package"]:
            if any(d["name"] == name for d in package.get("dependencies", [])):
                yield package["name"] + " " + package["version"]
    elif path.endswith(".lock"):
        match = re.search(
            r"^" + re.escape(name) + r"==.*?(?=^[\w.-]+==|\Z)", text, re.M | re.S
        )
        if match:
            yield from re.findall(r"^    # (?:via |  )([\w.-]+)", match[0], re.M)


def decision(name, path, pins, latest):
    if not pins:
        return "Removed from graph"
    if not latest:
        raise ValueError(f"Missing registry result for {name}")
    if all(latest.lstrip("v") == pin.lstrip("^v=~<>") for pin in pins):
        return "Current"
    if all(re.fullmatch(r"[0-9a-f]{40}", pin) for pin in pins):
        return "Immutable action ref, release tag in workflow"
    if name == "links-notation" and path.startswith("experiments/issue-316/"):
        return "Issue 316 compares local Rust against the release before the fix"
    if name == "link-foundation/links-notation":
        return "Local path to this release"
    parents = sorted(set(consumers(path, name)))
    if parents:
        return "Resolver constraints from " + ", ".join(parents)
    raise ValueError(f"Unexplained pin for {name} in {path}")


before = rows("before")
after = rows("after")
# The original checker missed both constraint declarations and the old
# resolutionStrategy map. Recover the original pins for the new constraints.
gradle = "kotlin/build.gradle.kts"
baseline = subprocess.check_output(
    ["git", "show", f"4f0c4bf957a27cdb2704c16e1d7beeccc50308dd:{gradle}"], text=True
)
for name, version in re.findall(r'"([\w.-]+:[\w.-]+)(?:" to "|:)([\d.]+)"', baseline):
    key = ("maven", name, gradle)
    if key in after:
        before[key] = [version]
registry = {}
if (cache / "registry.json").exists():
    registry = {
        tuple(k.split(":", 1)): v
        for k, v in json.loads((cache / "registry.json").read_text()).items()
    }
for line in (cache / "answers.jsonl").read_text().splitlines():
    eco, package, version, _ = json.loads(line)
    if version:
        registry[eco, package] = version

tables = defaultdict(list)
for key in sorted(before.keys() | after.keys()):
    eco, name, path = key
    latest = registry.get((eco, name))
    old, new = before.get(key, []), after.get(key, [])
    reason = decision(name, path, new, latest)
    tables[eco].append([name, path, " / ".join(old), " / ".join(new), latest, reason])
for eco, values in tables.items():
    with (destination / (eco + ".csv")).open("w") as out:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(
            ["Package", "Manifest or lock", "Before", "After", "Registry", "Resolution"]
        )
        writer.writerows(values)
    print(eco, len(values))
