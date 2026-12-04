// The Android side of locale-atlas (clients/android): LocaleAtlas, the countries, currencies, names and collections
// as JSON among its Java resources (src/main/resources/io/localeatlas/data, made by scripts/data.ts from data/, read
// by the library's own reader, Json.kt), and the flags as vector drawables (res/drawable/locale_atlas_flag_uy.xml, made
// by scripts/platforms.py from data/flags). No dependency at run time, and none in an app's local unit tests either.
// Published from the repository's tags through JitPack (jitpack.yml at the root):
// com.github.guillecura:locale-atlas:<tag>.
import java.util.Properties

plugins {
    id("com.android.library") version "9.4.1"
    // AGP 9 compiles Kotlin itself; this only pins the Kotlin Gradle plugin it compiles with (as the apps' root builds).
    kotlin("jvm") version "2.4.21" apply false
    `maven-publish`
}

android {
    namespace = "io.localeatlas"
    // The library calls no Android API: 35, which JitPack's builders are known to have, rather than the newest.
    compileSdk = 35
    // The library's resources all start with this, so they never meet an app's own (lint checks it).
    resourcePrefix = "locale_atlas_"
    defaultConfig {
        // The flags' gradients (aapt:attr, BZ, GT, MX, …) need 24.
        minSdk = 24
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint {
        // The flags' paths are their drawing, already flattened, rounded and written short by scripts/flags.py: 59 of
        // the 258 drawables have a path longer than lint's 800 characters (263 paths in all).
        disable += "VectorPath"
    }
    publishing {
        singleVariant("release") {
            withSourcesJar()
        }
    }
}

kotlin {
    jvmToolchain(17)
    // Compiled with Kotlin 2.4, but readable by apps on Kotlin 2.1 and later: a compiler reads metadata at most one
    // version ahead, so it is written as 2.2's, with 2.2's standard library (the Kotlin runtime every such app has).
    coreLibrariesVersion = "2.2.20"
    compilerOptions {
        apiVersion.set(org.jetbrains.kotlin.gradle.dsl.KotlinVersion.KOTLIN_2_2)
        languageVersion.set(org.jetbrains.kotlin.gradle.dsl.KotlinVersion.KOTLIN_2_2)
    }
}

dependencies {
    // @DrawableRes on LocaleAtlas.flag: compile time only (class-retained, so an app's lint still reads it), never in
    // the POM.
    compileOnly("androidx.annotation:annotation:1.11.0")
    // The only test dependency: the tests run on a plain JVM, as an app's local unit tests do (JsonTest checks it).
    testImplementation("junit:junit:4.13.2")
}

// The tests also read files outside their sources: test/golden.json (GoldenTest), package.json, data/flags and the
// drawables (LocaleAtlasTest). As inputs, a change to any of them runs the tests again, where Gradle would otherwise
// call the task up to date and pass it without running it.
tasks.withType<Test>().configureEach {
    inputs.file("../../test/golden.json").withPathSensitivity(PathSensitivity.RELATIVE).withPropertyName("golden")
    inputs.file("../../package.json").withPathSensitivity(PathSensitivity.RELATIVE).withPropertyName("packageJson")
    inputs.file("gradle.properties").withPathSensitivity(PathSensitivity.RELATIVE).withPropertyName("gradleProperties")
    inputs.dir("../../data/flags").withPathSensitivity(PathSensitivity.RELATIVE).withPropertyName("flags")
    inputs.dir("src/main/res/drawable").withPathSensitivity(PathSensitivity.RELATIVE).withPropertyName("drawables")
}

// LocaleAtlas.VERSION is package.json's version, as gradle.properties keeps it (scripts/version.ts writes it there,
// and npm test fails when it disagrees). Read from the file rather than the project's version, which JitPack replaces
// with the tag (or a commit), so every platform says the same.
val packageVersion: String = Properties()
    .apply { file("gradle.properties").inputStream().use(::load) }
    .getProperty("version")

abstract class VersionSource : DefaultTask() {
    @get:Input abstract val version: Property<String>
    @get:OutputDirectory abstract val output: DirectoryProperty

    @TaskAction
    fun write() {
        val file = output.get().file("io/localeatlas/Version.kt").asFile
        file.parentFile.mkdirs()
        file.writeText(
            """
            |// Made by build.gradle.kts from gradle.properties' version.
            |package io.localeatlas
            |
            |internal const val PACKAGE_VERSION = "${version.get()}"
            |""".trimMargin(),
        )
    }
}

val versionSource = tasks.register<VersionSource>("versionSource") {
    version.set(packageVersion)
    output.set(layout.buildDirectory.dir("generated/source/localeAtlasVersion"))
}

androidComponents {
    onVariants { variant ->
        variant.sources.kotlin?.addGeneratedSourceDirectory(versionSource, VersionSource::output)
    }
}

// No version here: it is the project's, from gradle.properties or JitPack's -Pversion=<tag>.
publishing {
    publications {
        register<MavenPublication>("release") {
            groupId = "com.github.guillecura"
            artifactId = "locale-atlas"
            afterEvaluate { from(components["release"]) }
            pom {
                name.set("locale-atlas")
                description.set("The Android side of locale-atlas: countries, currencies, names in ten languages, collections of countries, and square, circle-ready flags as vector drawables.")
                url.set("https://github.com/guillecura/locale-atlas")
                licenses {
                    license {
                        name.set("MIT")
                        url.set("https://opensource.org/licenses/MIT")
                    }
                }
            }
        }
    }
}
