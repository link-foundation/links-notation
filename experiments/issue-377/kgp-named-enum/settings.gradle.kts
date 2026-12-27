// Minimal reproduction for the Gradle 9.8 deprecation "Using the enum type
// KotlinNativeBundleArtifactsTypes as an attribute value type" (issue #377).
// Run: kotlin/gradlew -p experiments/issue-377/kgp-named-enum --warning-mode all help
// Pass -PreproduceKT89265=true to compare with the affected compiler.
pluginManagement {
    repositories { gradlePluginPortal(); mavenCentral() }
    if (providers.gradleProperty("reproduceKT89265").orNull == "true") {
        resolutionStrategy.eachPlugin {
            if (requested.id.id == "org.jetbrains.kotlin.multiplatform") useVersion("2.4.21")
        }
    }
}
dependencyResolutionManagement { repositories { mavenCentral() } }
rootProject.name = "kgp-named-enum"
