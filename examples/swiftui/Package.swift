// swift-tools-version: 5.9
// A country picker in SwiftUI, on the package in this repository: `swift run` here, on a Mac. In an app, add the
// package from https://github.com/guillecura/locale-atlas (the README's Quick start) and copy CountryPicker.swift.
import PackageDescription

let package = Package(
    name: "CountryPicker",
    platforms: [.macOS(.v13), .iOS(.v16)],
    dependencies: [.package(name: "locale-atlas", path: "../..")],
    targets: [
        .executableTarget(name: "CountryPicker", dependencies: [.product(name: "LocaleAtlas", package: "locale-atlas")]),
    ]
)
