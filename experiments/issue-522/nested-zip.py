"""Probe streaming nested ZIP extraction with an installed unzip-stream."""

import io
import subprocess
import sys
import zipfile


class StreamingBuffer(io.BytesIO):
    def seekable(self):
        return False

    def seek(self, *args):
        raise io.UnsupportedOperation("Use streaming data descriptors")


def archive(name, data):
    buffer = StreamingBuffer()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED, compresslevel=0) as z:
        z.writestr(name, data)
    return buffer.getvalue()


inner = archive("fixture.txt", b"links-notation")
outer = archive("inner.zip", inner)
assert zipfile.ZipFile(io.BytesIO(outer)).read("inner.zip") == inner
reader = """
const {Parse} = require("unzip-stream");
process.stdin.pipe(Parse())
  .on("entry", entry => entry.pipe(process.stdout))
  .on("error", err => { console.error(err); process.exitCode = 1; });
"""
result = subprocess.run(
    ["node", "--pending-deprecation", "--throw-deprecation", "-e", reader],
    input=outer,
    stdout=subprocess.PIPE,
    cwd=sys.argv[1],
    check=True,
)
assert result.stdout == inner, (len(result.stdout), len(inner))
print(f"Extracted {len(inner)} bytes intact")
