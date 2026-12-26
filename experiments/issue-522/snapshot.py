"""Extend the #405 inventory to compare declarations and native locks for #522."""

import json
import runpy
import subprocess
import sys
import urllib.parse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

root = Path(__file__).resolve().parents[2]
audit = root / "experiments/issue-405"
direct = runpy.run_path(str(audit / "inventory.py"))
locks = runpy.run_path(str(audit / "lock_inventory.py"))
check = direct["CHECK"]
cache = root / "ci-logs"


def inventory():
    rows = defaultdict(set)
    for d in direct["inventory"]():
        rows[d.ecosystem, d.name, str(d.path.relative_to(root))].add(d.declared)
    for name in subprocess.check_output(["git", "ls-files"], text=True).splitlines():
        path = Path(name)
        if path.name.endswith((".lock", "lock.json", "go.sum")):
            for ecosystem, package, version in locks["entries"](
                path.name, path.read_text()
            ):
                rows[ecosystem, package, name].add(version)
    return [[*key, sorted(values)] for key, values in sorted(rows.items())]


def fetch(key):
    ecosystem, name = key
    try:
        if ecosystem == "npm":
            url = (
                "https://registry.npmjs.org/"
                + urllib.parse.quote(name, safe="")
                + "/latest"
            )
            release = json.loads(check.get(url))["version"]
        elif ecosystem == "pypi":
            data = json.loads(check.get(f"https://pypi.org/pypi/{name}/json"))
            release = data["info"]["version"]
        else:
            release = check.latest(*key)
        return [*key, release, None]
    except Exception as exc:
        return [*key, None, str(exc)]


if __name__ == "__main__":
    cache.mkdir(exist_ok=True)
    phase = sys.argv[1]
    if phase not in ("before", "after"):
        raise SystemExit("Choose before or after")
    rows = inventory()
    (cache / f"{phase}.json").write_text(json.dumps(rows))
    queries = {(e, n) for e, n, _, _ in rows}
    results = cache / "answers.jsonl"
    if results.exists():
        for line in results.read_text().splitlines():
            e, n, version, error = json.loads(line)
            if version:
                queries.discard((e, n))
    if (cache / "registry.json").exists():
        for label in json.loads((cache / "registry.json").read_text()):
            queries.discard(tuple(label.split(":", 1)))
    print(len(rows), len(queries), flush=True)
    with ThreadPoolExecutor(max_workers=8) as pool, results.open("a") as out:
        for answer in pool.map(
            fetch, sorted(queries, key=lambda key: (key[0] != "npm", key))
        ):
            print(json.dumps(answer), file=out, flush=True)
