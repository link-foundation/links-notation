"""Check rust-script Cargo blocks and prepare a single test workspace."""

import csv
import json
import re
import shutil
import subprocess
import sys
import tomllib
import urllib.request
from pathlib import Path

root = Path(__file__).resolve().parents[2]
cache = root / "ci-logs"
workspace = cache / "rust-scripts"
workspace.mkdir(exist_ok=True, parents=True)
report = root / "dev/log/issues/522/pulls/524/inline-rust.csv"
base = "4f0c4bf957a27cdb2704c16e1d7beeccc50308dd"
block = re.compile(r"^//! ```cargo\n(.*?)^//! ```", re.M | re.S)


def dependencies(raw):
    return tomllib.loads(raw.replace("//! ", ""))["dependencies"]


def release(name):
    index = cache / f"{name}.index"
    if not index.exists():
        url = f"https://index.crates.io/{name[:2]}/{name[2:4]}/{name}"
        with urllib.request.urlopen(url) as response:
            index.write_bytes(response.read())
    versions = [json.loads(line) for line in index.read_text().splitlines()]
    return next(
        v["vers"]
        for v in reversed(versions)
        if not v["yanked"] and "-" not in v["vers"].split("+")[0]
    )


def version(value):
    return value["version"] if isinstance(value, dict) else value


members = []
rows = []
latest = {}
for filename in subprocess.check_output(
    ["git", "ls-files", "*.rs"], cwd=root, text=True
).splitlines():
    path = root / filename
    match = block.search(path.read_text())
    if not match:
        continue
    baseline = subprocess.check_output(
        ["git", "show", f"{base}:{filename}"], cwd=root, text=True
    )
    before = dependencies(block.search(baseline)[1])
    current = dependencies(match[1])
    for name in sorted(before.keys() | current.keys()):
        value = current.get(
            name, "Replaced by time" if name == "chrono" else "Removed (unused)"
        )
        if name not in latest:
            latest[name] = release(name)
        rows.append(
            [
                filename,
                name,
                version(before.get(name, "")),
                version(value),
                latest[name],
            ]
        )
    member = f"probe{len(members)}-{path.stem}"
    members.append(member)
    directory = workspace / member
    directory.mkdir(exist_ok=True)
    if filename.startswith("dev/log/issues/298/"):
        helper = (
            root / "dev/log/issues/330/pulls/331/templates/rust/scripts/rust-paths.rs"
        )
        shutil.copyfile(helper, directory / helper.name)
        path = Path(shutil.copyfile(path, directory / path.name))
    target = "[lib]" if path.name == "registry.rs" else f'[[bin]]\nname="{member}"'
    (directory / "Cargo.toml").write_text(
        f'[package]\nname="{member}"\nversion="0.0.0"\nedition="2021"\n'
        f"{target}\npath={json.dumps(str(path))}\n" + match[1].replace("//! ", "")
    )

(workspace / "Cargo.toml").write_text(
    f'[workspace]\nresolver="3"\nmembers={json.dumps(members)}\n'
)
print(len(rows), "declarations in", len(members), "scripts")
outdated = [
    row
    for row in rows
    if row[3] not in ("Replaced by time", "Removed (unused)", row[4].split("+")[0])
]
if outdated or not rows:
    for row in outdated:
        print(*row)
    sys.exit(1)
with report.open("w") as stream:
    writer = csv.writer(stream, lineterminator="\n")
    writer.writerow(["Script", "Dependency", "Before", "After", "Registry"])
    writer.writerows(rows)
