# Node-only Wasm tests install unrelated browser tooling

With Kotlin Gradle plugin 2.5.0, Gradle 9.9.4, JDK 25 and Yarn 1.22.22,
create a Kotlin Multiplatform project with Maven Central, this target and
one passing kotlin.test test in commonTest.

```kotlin
kotlin {
    wasmJs { nodejs() }
    sourceSets.commonTest.dependencies { implementation(kotlin("test")) }
}
```

Run `./gradlew wasmJsNodeTest` in a clean Kotlin user directory.
KotlinNodeJsIr.configureTestDependencies calls dependsOnNpmTooling.
This starts kotlinWasmToolingSetup and installs a global package including
Karma, Playwright, Sass, Webpack and their dependencies. The bundled
yarn.lock under kotlin-npm-tooling/yarn contains 422 distinct packages.
KotlinWasmNode.requiredNpmDependencies returns an empty set.

The node-only test should require the runtime, test runner and declared
project dependencies. Please select the tools per consuming task. Keep the
full installation for tasks which actually use those tools, including
browser testing and bundling. A regression test could use a fresh Kotlin
user directory, run wasmJsNodeTest, assert that it ran the test and check
that no browser tooling was installed. Exercise browser tests separately.

The local workaround uses the public wasmNpmTooling.installationDir setting
with a project-local directory for the empty tooling set. No task is removed
from the test graph. This differs from [KT-82365][wasi], which concerns
WASI, and [KT-88140][lock], which concerns registry traffic during setup.

[wasi]: https://youtrack.jetbrains.com/issue/KT-82365
[lock]: https://youtrack.jetbrains.com/issue/KT-88140
