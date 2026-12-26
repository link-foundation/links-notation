"""Offline regressions for the latest-dependency CI gate."""

import contextlib
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location(
    "dependencies",
    Path(__file__).resolve().parents[2] / "scripts/ci/check-dependencies.py",
)
CHECK = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = CHECK
SPEC.loader.exec_module(CHECK)


class DependencyCheckTests(unittest.TestCase):
    def test_unpinned_manifest_requirements_are_rejected(self):
        for folder, filename, source in (
            ("python", "requirements.txt", "demo\n"),
            (
                "csharp",
                "Demo.csproj",
                '<Project><PackageReference Include="Demo" /></Project>',
            ),
        ):
            with (
                self.subTest(filename=filename),
                tempfile.TemporaryDirectory() as temporary,
            ):
                root = Path(temporary)
                (root / folder).mkdir()
                (root / folder / filename).write_text(source)
                with self.assertRaisesRegex(ValueError, "unpinned dependency"):
                    CHECK.manifests(root)

    def test_unversioned_dependencies_and_excluding_constraints_cannot_bypass_gate(
        self,
    ):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "js").mkdir()
            (root / "js/package.json").write_text(
                json.dumps({"dependencies": {"demo": "*"}})
            )
            self.assertEqual([d.name for d in CHECK.manifests(root)], ["demo"])
        for requirement in ("*", ">2.0.0", "<2.0.0", "!=2.0.0"):
            dependency = CHECK.Dependency(
                CHECK.ROOT / "js/package.json", "npm", "demo", requirement, requirement
            )
            self.assertEqual(dependency.floor, "")
        for requirement in ("^2.0.0", ">=2.0.0", "==2.0.0", "2.0.0"):
            dependency = CHECK.Dependency(
                CHECK.ROOT / "js/package.json", "npm", "demo", requirement, requirement
            )
            self.assertEqual(dependency.floor, "2.0.0")

    def test_self_referencing_extra_is_not_a_registry_pin(self):
        # Issue #348: `dev = ["links-notation[test,lint]"]` reuses the pinned
        # extras instead of repeating them; it has no version of its own.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "python").mkdir()
            (root / "python/pyproject.toml").write_text(
                '[project]\nname = "demo"\n'
                "[project.optional-dependencies]\n"
                'test = ["pytest>=9.1.1"]\n'
                'dev = ["demo[test]"]\n'
            )
            self.assertEqual(
                [(d.name, d.declared) for d in CHECK.manifests(root)],
                [("pytest", ">=9.1.1")],
            )
            (root / "python/pyproject.toml").write_text(
                '[project]\nname = "demo"\n'
                '[project.optional-dependencies]\ndev = ["other[test]"]\n'
            )
            with self.assertRaisesRegex(ValueError, "unsupported dependency"):
                CHECK.manifests(root)

    def test_github_preserves_real_tag_spelling(self):
        with patch.object(
            CHECK.subprocess,
            "run",
            return_value=SimpleNamespace(stdout="v2\n2.37.2\n2.40.0-beta\n"),
        ):
            self.assertEqual(CHECK.latest("github", "shivammathur/setup-php"), "2.37.2")
        with tempfile.TemporaryDirectory() as temporary:
            workflow = Path(temporary) / "php.yml"
            workflow.write_text("- uses: shivammathur/setup-php@v2.37.2\n")
            CHECK.update(
                CHECK.Dependency(
                    workflow, "github", "shivammathur/setup-php", "v2.37.2", "v2.37.2"
                ),
                "2.37.2",
            )
            self.assertEqual(
                workflow.read_text(), "- uses: shivammathur/setup-php@2.37.2\n"
            )

    def test_action_tool_input_is_checked_and_updated(self):
        # Issue #330: trufflehog's scanner pin (`version:`) went stale while
        # only the action ref was compared against the latest release.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / ".github/workflows").mkdir(parents=True)
            workflow = root / ".github/workflows/security.yml"
            workflow.write_text(
                "steps:\n"
                "  - name: Scan\n"
                "    uses: trufflesecurity/trufflehog@v3.99.0\n"
                "    with:\n"
                "      path: ./\n"
                "      # pins the scanner\n"
                "      version: 3.97.1\n"
                "  - uses: actions/setup-node@v7.0.0\n"
                "    with:\n"
                "      version: 1.0.0\n"
            )
            pins = [
                (d.ecosystem, d.name, d.literal)
                for d in CHECK.manifests(root)
                if d.ecosystem == "github-input"
            ]
            self.assertEqual(
                pins, [("github-input", "trufflesecurity/trufflehog", "3.97.1")]
            )
            dependency = CHECK.Dependency(
                workflow,
                "github-input",
                "trufflesecurity/trufflehog",
                "3.97.1",
                "3.97.1",
            )
            CHECK.update(dependency, "v3.99.0")
            text = workflow.read_text()
            self.assertIn("      version: 3.99.0\n", text)
            self.assertIn("trufflehog@v3.99.0\n", text)
            self.assertIn("      version: 1.0.0\n", text)

    def test_pre_commit_hook_dependencies_are_pinned_checked_and_updated(self):
        # Issue #348: the eslint hook installed an unpinned `eslint`, so each
        # machine ran whatever release was newest when its hook was built.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            config = root / ".pre-commit-config.yaml"
            config.write_text(
                "repos:\n"
                "  - repo: https://github.com/pre-commit/mirrors-eslint\n"
                "    rev: v10.12.0\n"
                "    hooks:\n"
                "      - id: eslint\n"
                "        additional_dependencies:\n"
                "          - eslint@10.12.0\n"
                "          - '@eslint/js@10.0.1'\n"
                "        args: ['--fix']\n"
            )
            pins = [
                (d.ecosystem, d.name, d.literal)
                for d in CHECK.manifests(root)
                if d.path == config
            ]
            self.assertEqual(
                pins,
                [
                    ("github", "pre-commit/mirrors-eslint", "v10.12.0"),
                    ("npm", "eslint", "10.12.0"),
                    ("npm", "@eslint/js", "10.0.1"),
                ],
            )
            CHECK.update(
                CHECK.Dependency(config, "npm", "eslint", "10.12.0", "10.12.0"),
                "10.13.0",
            )
            text = config.read_text()
            self.assertIn("          - eslint@10.13.0\n", text)
            self.assertIn("    rev: v10.12.0\n", text)
            self.assertIn("'@eslint/js@10.0.1'", text)

            config.write_text(text.replace("eslint@10.13.0", "eslint"))
            with self.assertRaisesRegex(ValueError, "unpinned dependency"):
                CHECK.manifests(root)

    def test_stable_versions_ignore_prereleases_and_sort_numerically(self):
        self.assertEqual(
            CHECK.newest(["v1.9.0", "v1.10.0", "2.0.0-rc1", "stable"]), "1.10.0"
        )
        with self.assertRaises(ValueError):
            CHECK.newest(["2.0.0-beta.1"])

    def test_active_manifests_exclude_archives_local_dependencies_and_build_output(
        self,
    ):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for folder in (
                "js",
                "js/node_modules/demo",
                "dev/log/snapshot",
                "experiments/old",
            ):
                directory = root / folder
                directory.mkdir(parents=True)
                (directory / "package.json").write_text(
                    json.dumps(
                        {"dependencies": {"demo": "^1.0.0", "local": "file:../source"}}
                    )
                )
            records = CHECK.manifests(root)
            self.assertEqual(
                [(d.name, d.declared) for d in records], [("demo", "^1.0.0")]
            )

    def test_update_changes_only_the_named_dependency(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            cargo = root / "Cargo.toml"
            cargo.write_text('[dependencies]\nquote = "1.0"\nproc-macro2 = "1.0"\n')
            CHECK.update(
                CHECK.Dependency(cargo, "cargo", "quote", "1.0", "1.0"), "1.0.47"
            )
            self.assertIn('quote = "1.0.47"', cargo.read_text())
            self.assertIn('proc-macro2 = "1.0"', cargo.read_text())
            cs = root / "Example.csproj"
            cs.write_text(
                '<PackageReference Include="A" Version="1.0.0" /><PackageReference Include="B" Version="1.0.0" />'
            )
            CHECK.update(CHECK.Dependency(cs, "nuget", "A", "1.0.0", "1.0.0"), "2.0.0")
            self.assertIn('Include="B" Version="1.0.0"', cs.read_text())

    def test_formatter_in_a_maven_profile_is_updated(self):
        # Issue #377: java/pom.xml declares google-java-format as a dependency
        # of the format profile, not in Spotless's <googleJavaFormat>, and
        # --update left it stale while the check kept failing.
        with tempfile.TemporaryDirectory() as temporary:
            pom = Path(temporary) / "pom.xml"
            pom.write_text(
                "<project><profiles><profile><id>format</id><dependencies><dependency>"
                "<groupId>com.google.googlejavaformat</groupId>"
                "<artifactId>google-java-format</artifactId>"
                "<version>1.37.0</version>"
                "</dependency></dependencies></profile></profiles></project>"
            )
            dependency = CHECK.Dependency(
                pom,
                "maven",
                "com.google.googlejavaformat:google-java-format",
                "1.37.0",
                "1.37.0",
            )
            self.assertIs(CHECK.update(dependency, "2.0.0"), True)
            self.assertIn("<version>2.0.0</version>", pom.read_text())

    def test_update_that_rewrites_nothing_fails(self):
        with tempfile.TemporaryDirectory() as temporary:
            pom = Path(temporary) / "pom.xml"
            pom.write_text("<project/>")
            dependency = CHECK.Dependency(pom, "maven", "g:a", "1.0.0", "1.0.0")
            with contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertIs(CHECK.update(dependency, "2.0.0"), False)
            self.assertIn("edit the declaration by hand", output.getvalue())

    def test_cmake_fetchcontent_archive_pin_is_checked_and_rehashed(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            cmake = root / "cpp/tests/CMakeLists.txt"
            cmake.parent.mkdir(parents=True)
            cmake.write_text(
                "FetchContent_Declare(googletest\n"
                "  URL https://github.com/google/googletest/releases/download/v1.17.0/googletest-1.17.0.tar.gz\n"
                "  URL_HASH SHA256=" + "0" * 64 + ")\n"
            )
            # A configured build tree holds the fetched project's own CMakeLists.
            fetched = root / "cpp/build/_deps/demo-src/CMakeLists.txt"
            fetched.parent.mkdir(parents=True)
            fetched.write_text(
                "URL https://github.com/demo/demo/releases/download/v0.1/demo.tar.gz\n"
            )
            records = CHECK.manifests(root)
            self.assertEqual(
                [(d.ecosystem, d.name, d.literal) for d in records],
                [("github", "google/googletest", "v1.17.0")],
            )
            with patch.object(CHECK, "get", return_value=b"archive") as get:
                CHECK.update(records[0], "v1.18.0")
            get.assert_called_once_with(
                "https://github.com/google/googletest/releases/download/v1.18.0/googletest-1.18.0.tar.gz",
                accept="*/*",
            )
            text = cmake.read_text()
            self.assertIn("download/v1.18.0/googletest-1.18.0.tar.gz", text)
            self.assertIn(
                "URL_HASH SHA256=" + CHECK.hashlib.sha256(b"archive").hexdigest() + ")",
                text,
            )

    def test_maven_wrapper_distribution_is_checked_and_rehashed(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            properties = root / "java/.mvn/wrapper/maven-wrapper.properties"
            properties.parent.mkdir(parents=True)
            url = "https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/{0}/apache-maven-{0}-bin.zip"
            properties.write_text(
                "# The Maven ./mvnw runs.\n"
                "wrapperVersion=3.3.4\n"
                "distributionType=only-script\n"
                "distributionUrl=" + url.format("3.9.15") + "\n"
                "distributionSha256Sum=" + "0" * 64 + "\n"
            )
            records = CHECK.manifests(root)
            self.assertEqual(
                [(d.ecosystem, d.name, d.literal) for d in records],
                [
                    ("maven", "org.apache.maven.wrapper:maven-wrapper", "3.3.4"),
                    ("maven", "org.apache.maven:apache-maven", "3.9.15"),
                ],
            )
            with patch.object(CHECK, "get", return_value=b"archive") as get:
                CHECK.update(records[1], "3.10.0")
            get.assert_called_once_with(url.format("3.10.0"), accept="*/*")
            text = properties.read_text()
            self.assertIn("distributionUrl=" + url.format("3.10.0") + "\n", text)
            self.assertIn(
                "distributionSha256Sum="
                + CHECK.hashlib.sha256(b"archive").hexdigest()
                + "\n",
                text,
            )
            # The scripts come with the wrapper release, so --update only says
            # how to regenerate them and leaves every file as it was.
            with (
                patch.object(CHECK, "ROOT", root),
                contextlib.redirect_stdout(io.StringIO()) as output,
            ):
                CHECK.update(records[0], "3.3.5")
            self.assertIn("wrapper:wrapper", output.getvalue())
            self.assertEqual(properties.read_text(), text)

    def test_gradle_plugins_ktlint_and_wrapper_are_checked_and_updated(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            build = root / "kotlin/build.gradle.kts"
            build.parent.mkdir(parents=True)
            build.write_text(
                "plugins {\n"
                '    kotlin("multiplatform") version "2.4.21"\n'
                '    id("com.vanniktech.maven.publish") version "0.37.0"\n'
                "}\n"
                'version = "0.29.0"\n'
                'ktlint {\n    version.set("2.0.0")\n}\n'
            )
            properties = root / "kotlin/gradle/wrapper/gradle-wrapper.properties"
            properties.parent.mkdir(parents=True)
            url = "https\\://services.gradle.org/distributions/gradle-{0}-bin.zip"
            properties.write_text(
                "distributionSha256Sum=" + "0" * 64 + "\n"
                "distributionUrl=" + url.format("9.8.2") + "\n"
            )
            # Kotlin/JS writes package.json files into build/js.
            generated = root / "kotlin/build/js/package.json"
            generated.parent.mkdir(parents=True)
            generated.write_text('{"devDependencies": {"mocha": "1.0.0"}}')
            records = CHECK.manifests(root)
            self.assertEqual(
                [(d.ecosystem, d.name, d.literal) for d in records],
                [
                    ("gradle-plugin", "org.jetbrains.kotlin.multiplatform", "2.4.21"),
                    ("gradle-plugin", "com.vanniktech.maven.publish", "0.37.0"),
                    ("maven", "io.github.ktlint.core:ktlint-cli", "2.0.0"),
                    ("gradle", "gradle", "9.8.2"),
                ],
            )
            CHECK.update(records[0], "2.5.0")
            CHECK.update(records[1], "0.38.0")
            CHECK.update(records[2], "2.1.0")
            text = build.read_text()
            self.assertIn('kotlin("multiplatform") version "2.5.0"', text)
            self.assertIn('id("com.vanniktech.maven.publish") version "0.38.0"', text)
            self.assertIn('version.set("2.1.0")', text)
            self.assertIn('version = "0.29.0"', text)
            digest = "a" * 64
            with (
                patch.object(CHECK, "ROOT", root),
                patch.object(CHECK, "get", return_value=digest.encode() + b"\n") as get,
                contextlib.redirect_stdout(io.StringIO()) as output,
            ):
                CHECK.update(records[3], "9.9.0")
            get.assert_called_once_with(
                "https://services.gradle.org/distributions/gradle-9.9.0-bin.zip.sha256",
                accept="*/*",
            )
            self.assertEqual(
                properties.read_text(),
                "distributionSha256Sum=" + digest + "\n"
                "distributionUrl=" + url.format("9.9.0") + "\n",
            )
            self.assertIn("./gradlew wrapper --gradle-version 9.9.0", output.getvalue())

    def test_formatter_constraints_and_relocated_modules_are_checked(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            build = root / "kotlin/build.gradle.kts"
            build.parent.mkdir()
            build.write_text(
                'ktlint { version.set("2.0.0") }\n'
                'add("ktlint", "com.google.guava:guava:33.3.1-jre")\n'
                'add("jvmTestImplementation", "org.example:other:2.0.0")\n'
                'substitute(module("org.lz4:lz4-java")).using(module("at.yawk.lz4:lz4-java:1.8.1"))\n'
            )
            records = {d.name: d for d in CHECK.manifests(root)}
            self.assertNotIn("org.lz4:lz4-java", records)
            CHECK.update(records["com.google.guava:guava"], "33.8.0-jre")
            CHECK.update(records["at.yawk.lz4:lz4-java"], "1.17.0")
            CHECK.update(records["org.example:other"], "2.1.0")
            text = build.read_text()
            self.assertIn('guava:33.8.0-jre"', text)
            self.assertIn('at.yawk.lz4:lz4-java:1.17.0"', text)
            self.assertIn('org.example:other:2.1.0"', text)
            self.assertIn('ktlint { version.set("2.0.0") }', text)

    def test_guava_jre_does_not_switch_to_android_or_an_unsuffixed_release(self):
        metadata = (
            b"<metadata><versioning><versions><version>23.0</version>"
            b"<version>33.8.0-jre</version><version>34.0-android</version>"
            b"<version>34.0-rc1-jre</version></versions></versioning></metadata>"
        )
        with patch.object(CHECK, "get", return_value=metadata):
            version = CHECK.latest("maven", "com.google.guava:guava")
        self.assertEqual(version, "33.8.0-jre")
        self.assertEqual(CHECK.version_key(version), (33, 8, 0))

    def test_gradle_plugin_is_looked_up_in_every_plugin_repository(self):
        def fake(url, accept="application/json"):
            if url.startswith("https://dl.google.com/"):
                return (
                    b"<metadata><versioning><versions><version>9.5.0</version>"
                    b"<version>9.6.0-alpha01</version></versions></versioning></metadata>"
                )
            raise CHECK.urllib.error.HTTPError(url, 404, "Not Found", {}, None)

        with patch.object(CHECK, "get", side_effect=fake):
            self.assertEqual(
                CHECK.latest(
                    "gradle-plugin", "com.android.kotlin.multiplatform.library"
                ),
                "9.5.0",
            )
        with patch.object(
            CHECK,
            "get",
            side_effect=CHECK.urllib.error.HTTPError("u", 404, "Not Found", {}, None),
        ):
            with self.assertRaisesRegex(ValueError, "no plugin marker"):
                CHECK.latest("gradle-plugin", "missing.plugin")

    def test_maven_property_is_resolved_without_changing_other_versions(self):
        with tempfile.TemporaryDirectory() as temporary:
            pom = Path(temporary) / "pom.xml"
            pom.write_text(
                "<project><properties><junit.version>6.0.0</junit.version></properties>"
                "<dependency><groupId>org.junit.jupiter</groupId><artifactId>junit-jupiter</artifactId>"
                "<version>${junit.version}</version></dependency></project>"
            )
            CHECK.update(
                CHECK.Dependency(
                    pom, "maven", "org.junit.jupiter:junit-jupiter", "6.0.0", "6.0.0"
                ),
                "6.1.3",
            )
            self.assertIn("<junit.version>6.1.3</junit.version>", pom.read_text())
            self.assertIn("${junit.version}", pom.read_text())

    def test_registry_response_and_network_errors_are_visible(self):
        with patch.object(
            CHECK, "get", return_value=b'{"dist-tags":{"latest":"2.0.0"}}'
        ):
            self.assertEqual(CHECK.latest("npm", "example"), "2.0.0")
        with patch.object(CHECK, "get", side_effect=OSError("registry unavailable")):
            with self.assertRaisesRegex(OSError, "registry unavailable"):
                CHECK.latest("npm", "example")

    def test_changed_since_selects_only_declarations_the_revision_lacks(self):
        # Issue #350: a pull request is gated on the declarations it changes,
        # not on every other package in the same or another manifest.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)

            def git(*args):
                subprocess.run(
                    ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
                    cwd=root,
                    check=True,
                    capture_output=True,
                )

            (root / "js").mkdir()
            (root / "js/package.json").write_text(
                json.dumps({"dependencies": {"bumped": "^1.0.0", "kept": "^1.0.0"}})
            )
            (root / "php").mkdir()
            (root / "php/composer.json").write_text(
                json.dumps({"require": {"demo/kept": "^1.0.0"}})
            )
            git("init", "-q")
            git("add", ".")
            git("commit", "-qm", "base")
            (root / "js/package.json").write_text(
                json.dumps(
                    {
                        "dependencies": {
                            "bumped": "^1.0.1",
                            "kept": "^1.0.0",
                            "added": "^3.0.0",
                        }
                    }
                )
            )
            # A manifest the base revision does not have at all.
            (root / "go").mkdir()
            (root / "go/go.mod").write_text(
                "module demo\n\nrequire (\n\texample.com/new v1.2.3\n)\n"
            )
            selected = CHECK.changed(CHECK.manifests(root), "HEAD", root)
            self.assertEqual(
                sorted((d.name, d.declared) for d in selected),
                [
                    ("added", "^3.0.0"),
                    ("bumped", "^1.0.1"),
                    ("example.com/new", "v1.2.3"),
                ],
            )

    def test_changed_since_checks_everything_when_the_revision_is_unpinned(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "js").mkdir()
            (root / "js/package.json").write_text(
                json.dumps({"dependencies": {"a": 1}})
            )
            for args in (["init", "-q"], ["add", "."], ["commit", "-qm", "base"]):
                subprocess.run(
                    ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
                    cwd=root,
                    check=True,
                    capture_output=True,
                )
            (root / "js/package.json").write_text(
                json.dumps({"dependencies": {"a": "^1.0.0", "b": "^2.0.0"}})
            )
            current = CHECK.manifests(root)
            with contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertEqual(CHECK.changed(current, "HEAD", root), current)
            self.assertIn("cannot be compared", output.getvalue())

    def test_changed_since_fails_only_for_changed_declarations(self):
        bumped = CHECK.Dependency(
            CHECK.ROOT / "js/package.json", "npm", "bumped", "^1.0.1", "^1.0.1"
        )
        other = CHECK.Dependency(
            CHECK.ROOT / "java/pom.xml", "maven", "demo:other", "1.0.0", "1.0.0"
        )
        releases = {"bumped": "1.0.1", "demo:other": "2.0.0"}
        with (
            patch.object(CHECK, "manifests", return_value=[bumped, other]),
            patch.object(CHECK, "changed", return_value=[bumped]) as changed,
            patch.object(sys, "argv", ["check", "--changed-since", "HEAD^1"]),
        ):
            with (
                patch.object(CHECK, "latest", side_effect=lambda _, n: releases[n]),
                contextlib.redirect_stdout(io.StringIO()) as output,
            ):
                self.assertFalse(CHECK.main())
            changed.assert_called_with([bumped, other], "HEAD^1")
            self.assertIn(
                "NOTE java/pom.xml: demo:other 1.0.0 -> 2.0.0 (not changed by this pull request)",
                output.getvalue(),
            )
            self.assertNotIn("OUTDATED", output.getvalue())
            # The changed declaration is still held to the latest release.
            with (
                patch.object(CHECK, "latest", return_value="1.0.2"),
                contextlib.redirect_stdout(io.StringIO()) as output,
            ):
                self.assertTrue(CHECK.main())
            self.assertIn(
                "OUTDATED js/package.json: bumped ^1.0.1 -> 1.0.2", output.getvalue()
            )

            # A registry error fails only for a package that can fail the check.
            def unavailable(failing):
                def latest(_, name):
                    if name == failing:
                        raise OSError("registry unavailable")
                    return releases[name]

                return latest

            for failing, expected in (("demo:other", False), ("bumped", True)):
                with (
                    self.subTest(failing=failing),
                    patch.object(CHECK, "latest", side_effect=unavailable(failing)),
                    contextlib.redirect_stdout(io.StringIO()),
                    contextlib.redirect_stderr(io.StringIO()),
                ):
                    self.assertEqual(CHECK.main(), expected)

    def test_gate_fails_for_stale_dependencies_and_registry_errors(self):
        dependency = CHECK.Dependency(
            CHECK.ROOT / "js/package.json", "npm", "demo", "^1.0.0", "^1.0.0"
        )
        with (
            patch.object(CHECK, "manifests", return_value=[dependency]),
            patch.object(sys, "argv", ["check"]),
        ):
            with (
                patch.object(CHECK, "latest", return_value="2.0.0"),
                contextlib.redirect_stdout(io.StringIO()),
            ):
                self.assertTrue(CHECK.main())
            with (
                patch.object(CHECK, "latest", return_value="1.0.0"),
                contextlib.redirect_stdout(io.StringIO()),
            ):
                self.assertFalse(CHECK.main())
            with (
                patch.object(
                    CHECK, "latest", side_effect=OSError("registry unavailable")
                ),
                contextlib.redirect_stdout(io.StringIO()),
                contextlib.redirect_stderr(io.StringIO()) as errors,
            ):
                self.assertTrue(CHECK.main())
                self.assertIn("registry unavailable", errors.getvalue())

    def test_warn_only_turns_outdated_declarations_into_warnings(self):
        # Push and scheduled runs on main (issue #377, best practice 17).
        dependency = CHECK.Dependency(
            CHECK.ROOT / "js/package.json", "npm", "demo", "^1.0.0", "^1.0.0"
        )
        with (
            patch.object(CHECK, "manifests", return_value=[dependency]),
            patch.object(sys, "argv", ["check", "--warn-only"]),
        ):
            with (
                patch.object(CHECK, "latest", return_value="2.0.0"),
                contextlib.redirect_stdout(io.StringIO()) as output,
            ):
                self.assertFalse(CHECK.main())
            self.assertIn(
                "::warning file=js/package.json::demo ^1.0.0 is behind the latest "
                "stable release 2.0.0",
                output.getvalue(),
            )
            self.assertNotIn("OUTDATED", output.getvalue())
            self.assertIn("check-dependencies.py --update", output.getvalue())
            # Not knowing whether a package is current is still a failure.
            with (
                patch.object(
                    CHECK, "latest", side_effect=OSError("registry unavailable")
                ),
                contextlib.redirect_stdout(io.StringIO()),
                contextlib.redirect_stderr(io.StringIO()),
            ):
                self.assertTrue(CHECK.main())


if __name__ == "__main__":
    # A leaked HTTP response surfaces only as a ResourceWarning in a
    # destructor, which never fails a test by itself (issue #377).
    import gc
    import warnings

    leaks = []
    warnings.simplefilter("error", ResourceWarning)
    sys.unraisablehook = leaks.append
    result = unittest.main(exit=False).result
    gc.collect()
    for leak in leaks:
        print(f"leaked resource: {leak.exc_value}", file=sys.stderr)
    sys.exit(0 if result.wasSuccessful() and not leaks else 1)
