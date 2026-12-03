// A country picker in Compose, on the library in this repository: from here, ../../clients/android/gradlew installDebug
// with a phone or an emulator attached (JDK 17 and the Android SDK, as for the library). In an app, leave includeBuild
// out: JitPack builds the library from the repository's tag.
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io") { content { includeGroup("com.github.guillecura") } }
    }
}

rootProject.name = "country-picker"

// The library from this checkout (clients/android) rather than from JitPack.
includeBuild("../../clients/android") {
    dependencySubstitution {
        substitute(module("com.github.guillecura:locale-atlas")).using(project(":"))
    }
}
