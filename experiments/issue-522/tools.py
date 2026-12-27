"""Fetch release metadata for toolchains outside package manifests."""

import json
import runpy
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

Path("ci-logs").mkdir(exist_ok=True)
check = runpy.run_path("scripts/ci/check-dependencies.py")
urls = {
    "node": "https://nodejs.org/dist/index.json",
    "bun": "https://registry.npmjs.org/bun/latest",
    "go": "https://go.dev/dl/?mode=json",
    "dotnet": "https://builds.dotnet.microsoft.com/dotnet/release-metadata/releases-index.json",
    "swift": "https://www.swift.org/api/v1/install/releases.json",
    "php": "https://www.php.net/releases/index.php?json&version=8",
    "python": "https://www.python.org/api/v2/downloads/release/?is_published=true",
    "java": "https://api.adoptium.net/v3/info/release_versions?release_type=ga&page_size=10",
    "docker": "https://hub.docker.com/v2/repositories/gitpod/workspace-dotnet/tags/?page_size=10",
    "rust": "https://static.rust-lang.org/dist/channel-rust-stable.toml",
    "walkdir": "https://raw.githubusercontent.com/BurntSushi/walkdir/master/CHANGELOG.md",
    "ktlint": "https://raw.githubusercontent.com/ktlint/ktlint/master/CHANGELOG.md",
}


def download(pair):
    name, url = pair
    try:
        body = check["get"](url)
        if name not in ("rust", "walkdir", "ktlint"):
            json.loads(body)
        Path(f"ci-logs/{name}.metadata").write_bytes(body)
        print(name, body[:85])
    except Exception as error:
        print(name, error)


with ThreadPoolExecutor(max_workers=3) as pool:
    list(pool.map(download, urls.items()))
