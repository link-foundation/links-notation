import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { audit as auditReal } from "../../scripts/release-audit.mjs";
import { mavenResponse } from "../issue-192/maven-fixture.mjs";

const audit = (options) =>
  auditReal({ verifySignature: async () => {}, ...options });

const versions = Object.fromEntries(
  [
    "js",
    "rust",
    "python",
    "java",
    "go",
    "csharp",
    "php",
    "cpp",
    "swift",
    "kotlin",
  ].map((name) => [name, "1.2.3"]),
);
function mockFetch(change = () => null) {
  return async (url) => {
    const changed = change(url);
    if (changed) return changed;
    const maven = mavenResponse(url);
    if (maven) return maven;
    let body = {};
    if (url.includes("registry.npmjs.org")) body = { version: "1.2.3" };
    if (url.includes("pypi.org")) body = { info: { version: "1.2.3" } };
    if (url.includes("crates.io")) body = { version: { num: "1.2.3" } };
    if (url.endsWith("index.json")) body = { versions: ["1.2.3", "9.0.0"] };
    if (url.includes("proxy.golang.org")) body = { Version: "v1.2.3" };
    if (url.includes("packagist.org"))
      body = {
        packages: {
          "link-foundation/links-notation": [
            {
              version: "v1.2.3",
              source: {
                type: "git",
                url: "https://github.com/link-foundation/links-notation.git",
                reference: "a".repeat(40),
              },
            },
          ],
        },
      };
    if (url.includes("/git/ref/tags/"))
      body = { object: { type: "commit", sha: "a".repeat(40) } };
    if (url.endsWith("/Package.swift"))
      return new Response(
        'let package = Package(\n    name: "links-notation",',
      );
    if (url.endsWith(".pom"))
      return new Response(
        `<artifactId>links-notation</artifactId><version>1.2.3</version>`,
      );
    return new Response(JSON.stringify(body));
  };
}
const run = (fetcher, expectPublished = true) =>
  audit({
    versions,
    fetcher,
    expectPublished,
    log: () => {},
    pause: async () => {},
  });
test("a transient NuGet connection reset is retried before verification", async () => {
  let attempts = 0;
  const fetcher = mockFetch();
  const result = await audit({
    versions,
    log: () => {},
    pause: async () => {},
    fetcher: async (url, options) => {
      if (
        url.includes("api.nuget.org") &&
        url.endsWith("index.json") &&
        ++attempts === 1
      )
        throw new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
      return fetcher(url, options);
    },
  });
  assert.equal(attempts, 2);
  assert.equal(result.failures, 0);
});
test("persistent transport errors fail after three attempts", async () => {
  let attempts = 0;
  const result = await audit({
    versions,
    log: () => {},
    pause: async () => {},
    fetcher: mockFetch((url) => {
      if (url.includes("api.nuget.org")) {
        attempts++;
        throw new TypeError("fetch failed", { cause: { code: "ETIMEDOUT" } });
      }
    }),
  });
  assert.equal(attempts, 3);
  assert.equal(result.failures, 1);
  assert.equal(
    result.findings.find((item) => item.language === "csharp").published,
    false,
  );
});
test("a Packagist source mismatch fails even when the version and release exist", async () => {
  const result = await run(
    mockFetch((url) =>
      url.includes("/git/ref/tags/")
        ? new Response(
            JSON.stringify({ object: { type: "commit", sha: "b".repeat(40) } }),
          )
        : null,
    ),
  );
  assert.equal(result.failures, 1);
  assert.match(
    result.findings.find((item) => item.language === "php").error,
    /Packagist source/,
  );
});
test("every exact version and release is verified", async () =>
  assert.equal((await run(mockFetch())).failures, 0));
test("exact Central artifacts verify even while the parent directory is absent", async () =>
  assert.equal(
    (
      await run(
        mockFetch((url) =>
          url.endsWith("/io/github/link-foundation/")
            ? new Response("", { status: 404 })
            : null,
        ),
      )
    ).failures,
    0,
  ));
test("a missing GitHub release is actionable on main and visible on a PR", async () => {
  const fetcher = mockFetch((url) =>
    url.endsWith("/releases/tags/kotlin_1.2.3")
      ? new Response(null, { status: 404 })
      : null,
  );
  for (const expectPublished of [false, true]) {
    const lines = [];
    const result = await audit({
      versions,
      fetcher,
      expectPublished,
      log: (line) => lines.push(line),
    });
    const kotlin = result.findings.find((item) => item.language === "kotlin");
    assert.equal(result.failures, expectPublished ? 1 : 0);
    assert.equal(kotlin.published, true);
    assert.equal(kotlin.release, false);
    assert.ok(
      lines.some((line) =>
        line.startsWith(
          expectPublished
            ? "::error::kotlin: registry version 1.2.3 has no GitHub release kotlin_1.2.3. To complete delivery,"
            : "::notice::kotlin: registry version 1.2.3 has no GitHub release kotlin_1.2.3",
        ),
      ),
    );
  }
});

test("an unpublished PR version is expected", async () =>
  assert.equal(
    (
      await run(
        mockFetch(() => new Response("", { status: 404 })),
        false,
      )
    ).failures,
    0,
  ));
test("main rejects missing GitHub release or tag verification", async () =>
  assert.equal(
    (
      await run(
        mockFetch((url) =>
          url.includes("api.github.com")
            ? new Response("", { status: 404 })
            : null,
        ),
      )
    ).failures,
    10,
  ));
test("a missing C++ source archive fails main", async () =>
  assert.equal(
    (
      await run(
        mockFetch((url) =>
          url.endsWith("/cpp_1.2.3/links-notation-cpp-1.2.3.tar.gz")
            ? new Response("", { status: 404 })
            : null,
        ),
      )
    ).failures,
    1,
  ));
test("a missing Swift tag fails main", async () =>
  assert.equal(
    (
      await run(
        mockFetch((url) =>
          url.endsWith("/links-notation/1.2.3/Package.swift")
            ? new Response("", { status: 404 })
            : null,
        ),
      )
    ).failures,
    1,
  ));
test("a Swift tag on another package's manifest is not a publication", async () =>
  assert.equal(
    (
      await run(
        mockFetch((url) =>
          url.endsWith("/Package.swift")
            ? new Response('let package = Package(name: "Other")')
            : null,
        ),
      )
    ).failures,
    1,
  ));
test("the Swift GitHub release is the bare version tag", async () => {
  const urls = [];
  await audit({
    versions,
    fetcher: async (url, options) => {
      urls.push(url);
      return mockFetch()(url, options);
    },
    log: () => {},
  });
  assert.ok(
    urls.includes(
      "https://api.github.com/repos/link-foundation/links-notation/releases/tags/1.2.3",
    ),
  );
});
test("a Maven Central rate limit is retried, honouring Retry-After (issue #437)", async () => {
  let attempts = 0;
  const waits = [];
  const fetcher = mockFetch();
  const result = await audit({
    versions,
    log: () => {},
    pause: async (milliseconds) => waits.push(milliseconds),
    fetcher: async (url, options) => {
      if (url.includes("repo1.maven.org") && ++attempts <= 2)
        return new Response("", {
          status: 429,
          headers: attempts === 1 ? { "retry-after": "2" } : {},
        });
      return fetcher(url, options);
    },
  });
  assert.deepEqual(waits, [2000, 10000]);
  assert.equal(result.failures, 0);
});
test("a persistent Maven Central rate limit fails after five attempts", async () => {
  let attempts = 0;
  const result = await audit({
    versions,
    log: () => {},
    pause: async () => {},
    fetcher: mockFetch((url) => {
      if (url.includes("repo1.maven.org/maven2/io/github/link-foundation/links-notation/")) {
        attempts++;
        return new Response("", { status: 429 });
      }
    }),
  });
  assert.equal(attempts, 5);
  assert.equal(result.failures, 1);
});
test("registry outages fail instead of being reported as absence", async () =>
  assert.equal(
    (
      await run(
        mockFetch((url) =>
          url.includes("repo1.maven.org")
            ? new Response("", { status: 503 })
            : null,
        ),
      )
    ).failures,
    2,
  ));
test("latest versions cannot stand in for the declared version", async () =>
  assert.equal(
    (
      await run(
        mockFetch((url) =>
          url.includes("registry.npmjs.org")
            ? new Response('{"version":"9.0.0"}')
            : null,
        ),
      )
    ).failures,
    1,
  ));
test("missing signing credentials fail without leaking values", () => {
  const result = spawnSync("bash", ["scripts/ci/require-java-credentials.sh"], {
    env: { PATH: process.env.PATH, CENTRAL_TOKEN: "never-print-this-token" },
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /CENTRAL_USERNAME/);
  assert.doesNotMatch(result.stdout, /never-print-this-token/);
});
test("a version missing on main says what a maintainer must do", async () => {
  const lines = [];
  await audit({
    versions,
    fetcher: mockFetch((url) =>
      url.includes("repo1.maven.org") || url.includes("packagist.org")
        ? new Response("", { status: 404 })
        : null,
    ),
    log: (line) => lines.push(line),
  });
  const errors = lines.filter((line) => line.startsWith("::error::"));
  assert.equal(errors.length, 3);
  assert.match(
    errors[0],
    /^::error::java: 1\.2\.3 is absent from Maven Central\. /,
  );
  assert.match(errors[0], /CENTRAL_USERNAME, CENTRAL_TOKEN, GPG_PRIVATE_KEY/);
  assert.match(errors[1], /https:\/\/packagist\.org\/packages\/submit/);
  assert.match(errors[1], /PACKAGIST_USERNAME and PACKAGIST_TOKEN/);
  assert.match(
    errors[2],
    /^::error::kotlin: 1\.2\.3 is absent from Maven Central\. /,
  );
  assert.match(errors[2], /CENTRAL_USERNAME, CENTRAL_TOKEN, GPG_PRIVATE_KEY/);
  for (const error of errors)
    assert.match(error, /re-run the main CI run \(docs\/releases\.md\)\.$/);
});
test("a release job that never ran names the failed stage, not credentials (issue #377)", async () => {
  const lines = [];
  const result = await audit({
    versions,
    fetcher: mockFetch((url) =>
      url.includes("api.github.com") ? null : new Response("", { status: 404 }),
    ),
    releaseResult: "skipped",
    log: (line) => lines.push(line),
  });
  assert.equal(result.failures, 10);
  for (const error of lines.filter((line) => line.startsWith("::error::"))) {
    assert.match(error, /did not run to completion \(skipped\)/);
    assert.match(error, /Fix or re-run the failed jobs of this CI run/);
    assert.doesNotMatch(error, /To publish it/);
  }
});
test("an absence after a successful release still names the credentials", async () => {
  const lines = [];
  await audit({
    versions,
    fetcher: mockFetch((url) =>
      url.includes("api.nuget.org") ? new Response("", { status: 404 }) : null,
    ),
    releaseResult: "success",
    log: (line) => lines.push(line),
  });
  const errors = lines.filter((line) => line.startsWith("::error::"));
  assert.equal(errors.length, 1);
  assert.match(
    errors[0],
    /To publish it, configure NuGet.org trusted publishing for publish-csharp.yml with the NUGET_USER variable, or renew the NUGET_API_KEY secret/,
  );
});
test("partial publication names the missing provider without blaming validation", async () => {
  for (const releaseResult of ["failure", "cancelled"]) {
    const lines = [];
    const result = await audit({
      versions,
      fetcher: mockFetch((url) =>
        url.includes("packagist.org")
          ? new Response("", { status: 404 })
          : null,
      ),
      releaseResult,
      log: (line) => lines.push(line),
    });
    assert.equal(result.failures, 1);
    assert.equal(
      result.findings.filter((item) => item.published && item.release).length,
      9,
    );
    const errors = lines.filter((line) => line.startsWith("::error::"));
    assert.match(errors[0], /php: .*Packagist/);
    assert.match(errors[0], /PACKAGIST_USERNAME and PACKAGIST_TOKEN/);
    assert.doesNotMatch(
      lines.join("\n"),
      /nothing was published|a language stage failed/,
    );
  }
});
test("a pull request ignores the release result", async () =>
  assert.equal(
    (
      await audit({
        versions,
        fetcher: mockFetch(() => new Response("", { status: 404 })),
        expectPublished: false,
        releaseResult: "skipped",
        log: () => {},
      })
    ).failures,
    0,
  ));

test("Maven audit retries a timed out GET with a fresh deadline", async () => {
  const signals = [];
  const fetcher = mockFetch();
  const result = await audit({
    versions,
    log: () => {},
    pause: async () => {},
    fetcher: async (url, options) => {
      if (url.includes("repo1.maven.org") && signals.length < 2) {
        signals.push(options.signal);
        if (signals.length === 1) throw new DOMException("timeout", "TimeoutError");
      }
      return fetcher(url, options);
    },
  });
  assert.equal(result.failures, 0);
  assert.ok(signals[0] && signals[1]);
  assert.notEqual(signals[0], signals[1]);
});

test("rate limits followed by socket timeouts still exhaust the retry budget", async () => {
  let attempts = 0;
  const result = await audit({
    versions,
    log: () => {},
    pause: async () => {},
    fetcher: mockFetch((url) => {
      if (!url.includes("repo1.maven.org/maven2/io/github/link-foundation/links-notation/")) return;
      if (++attempts <= 3) return new Response("", { status: 429 });
      if (attempts > 5) throw new Error("unbounded retries");
      throw new TypeError("fetch failed", { cause: { code: "ETIMEDOUT" } });
    }),
  });
  assert.equal(attempts, 4);
  assert.equal(result.failures, 1);
});

test("Swift manifest verification recovers from an HTTP 503", async () => {
  let attempts = 0;
  const waits = [];
  const result = await audit({
    versions,
    log: () => {},
    pause: async (milliseconds) => waits.push(milliseconds),
    fetcher: mockFetch((url) => {
      if (url.endsWith("/Package.swift") && ++attempts === 1)
        return new Response("", {
          status: 503,
          headers: { "retry-after": "2" },
        });
    }),
  });
  assert.equal(result.failures, 0);
  assert.equal(attempts, 2);
  assert.deepEqual(waits, [2000]);
});

test("a persistent manifest outage fails after three attempts even on a PR", async () => {
  const waits = [];
  let attempts = 0;
  const result = await audit({
    versions,
    expectPublished: false,
    log: () => {},
    pause: async (milliseconds) => waits.push(milliseconds),
    fetcher: mockFetch((url) => {
      if (!url.endsWith("/Package.swift")) return;
      attempts++;
      return new Response("", { status: 503 });
    }),
  });
  assert.equal(result.failures, 1);
  assert.equal(attempts, 3);
  assert.deepEqual(waits, [1000, 2000]);
});

test("registry permission errors fail immediately", async () => {
  let attempts = 0;
  const result = await run(
    mockFetch((url) => {
      if (!url.endsWith("/Package.swift")) return;
      attempts++;
      return new Response("", { status: 403 });
    }),
    false,
  );
  assert.equal(attempts, 1);
  assert.equal(result.failures, 1);
});

test("read-only main audits direct recovery to the original push", async () => {
  for (const eventName of ["workflow_dispatch", "schedule"]) {
    const errors = [];
    const result = await audit({
      versions,
      eventName,
      releaseResult: "skipped",
      fetcher: mockFetch((url) =>
        url.includes("maven2/io/github/link-foundation/links-notation/") ||
        url.endsWith("/releases/tags/kotlin_1.2.3")
          ? new Response(null, { status: 404 })
          : null,
      ),
      log: (line) => {
        if (line.startsWith("::error::")) errors.push(line);
      },
    });
    assert.equal(result.failures, 2);
    assert.equal(errors.length, 2);
    for (const error of errors) {
      assert.ok(error.includes(eventName));
      assert.match(error, /original push to main for 1\.2\.3/);
      assert.doesNotMatch(error, /failed jobs of this CI run/);
    }
  }
});
