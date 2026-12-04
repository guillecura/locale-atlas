// swift-tools-version: 5.9
// The Swift side of locale-atlas (clients/swift): add this repository in Xcode or as
// .package(url: "https://github.com/guillecura/locale-atlas", from: "1.1.0").
import PackageDescription

let package = Package(
    name: "LocaleAtlas",
    platforms: [.iOS(.v15), .macOS(.v12), .tvOS(.v15), .watchOS(.v8), .visionOS(.v1)],
    products: [
        .library(name: "LocaleAtlas", targets: ["LocaleAtlas"]),
    ],
    targets: [
        // Resources/Flags.xcassets is made by scripts/platforms.py from data/flags (flag-uy, flag-eu, …); Resources/Data,
        // the countries, currencies, collections and names as JSON, by scripts/data.ts from data/.
        .target(
            name: "LocaleAtlas", path: "clients/swift/Sources/LocaleAtlas",
            resources: [.process("Resources/Flags.xcassets"), .copy("Resources/Data")]
        ),
        // The tests read data/ and test/golden.json from the checkout.
        .testTarget(name: "LocaleAtlasTests", dependencies: ["LocaleAtlas"], path: "clients/swift/Tests/LocaleAtlasTests"),
    ]
)
