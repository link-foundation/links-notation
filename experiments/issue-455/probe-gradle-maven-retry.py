"""Reproduce the Kotlin test job's dependency-download failure on loopback.

Run with no arguments to observe Gradle's default retry budget. Pass the
repository retry flags from the Kotlin workflow to verify the CI budget.
"""

import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from time import monotonic

ROOT = Path(__file__).resolve().parents[2]
ARTIFACT = "/probe/fixture/1.0/fixture-1.0.klib"
PAYLOAD = b"Gradle only needs to resolve this fixture."


def main():
    attempts = []

    class MavenRepository(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_HEAD(self):
            self.send_response(200 if self.path == ARTIFACT else 404)
            self.send_header("Content-Length", str(len(PAYLOAD)))
            self.end_headers()

        def do_GET(self):
            if self.path != ARTIFACT:
                self.send_error(404)
                return
            attempts.append(monotonic())
            if len(attempts) <= 3:
                self.send_error(429)
                return
            self.do_HEAD()
            self.wfile.write(PAYLOAD)

    with HTTPServer(("127.0.0.1", 0), MavenRepository) as server:
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as temporary:
                project = Path(temporary)
                (project / "settings.gradle").touch()
                (project / "build.gradle").write_text(
                    f"""
repositories {{
    maven {{
        url = uri('http://127.0.0.1:{server.server_port}')
        allowInsecureProtocol = true
        metadataSources {{ artifact() }}
    }}
}}
configurations {{ probe }}
dependencies {{ probe 'probe:fixture:1.0@klib' }}
tasks.register('resolve') {{
    doLast {{ assert configurations.probe.singleFile.text == '{PAYLOAD.decode()}' }}
}}
""",
                    encoding="utf-8",
                )
                result = subprocess.run(
                    [
                        str(ROOT / "kotlin/gradlew"),
                        "--no-daemon",
                        "--console=plain",
                        "--max-workers=1",
                        "-Dorg.gradle.jvmargs=-Xmx256m",
                        *sys.argv[1:],
                        "resolve",
                    ],
                    cwd=project,
                    check=False,
                )
        finally:
            server.shutdown()
            thread.join()

    gaps = [
        round(current - previous, 1)
        for previous, current in zip(attempts, attempts[1:])
    ]
    print(f"Artifact GETs: {len(attempts)}; seconds between requests: {gaps}")
    return result.returncode or int(len(attempts) != 4)


if __name__ == "__main__":
    sys.exit(main())
