import CoreGraphics
import Foundation
import XCTest
@testable import LocaleAtlas
#if canImport(SwiftUI)
import SwiftUI
#endif
#if os(macOS)
import AppKit
#endif

final class FlagTests: XCTestCase {
    /// The checkout's root, where package.json and data/ are.
    static let root: URL = {
        var url = URL(fileURLWithPath: #filePath)
        for _ in 0..<5 { url.deleteLastPathComponent() }
        return url
    }()

    func read(_ file: String) throws -> Data { try Data(contentsOf: Self.root.appendingPathComponent(file)) }

    func testRegions() {
        XCTAssertEqual(Flag.region("UY")?.region, "UY")
        XCTAssertEqual(Flag.region("uy"), Flag.region("UY"))
        XCTAssertEqual(Flag.region("EU")?.region, "EU")
        XCTAssertEqual(LocaleAtlas.Flag.region("BR")?.id, "BR")
        for code in ["ZZ", "URY", "", " UY"] { XCTAssertNil(Flag.region(code), code) }
    }

    func testCurrencies() {
        let cases: [(String, String?)] = [
            ("UYU", "UY"), ("usd", "US"), ("EUR", "EU"), ("CNH", "CN"), ("CNY", "CN"), ("FOK", "FO"), ("GGP", "GG"),
            ("IMP", "IM"), ("JEP", "JE"), ("KID", "KI"), ("TVD", "TV"), ("XAF", nil), ("XOF", nil), ("XCD", nil),
            ("XPF", nil), ("XCG", nil), ("ANG", nil), ("XDR", nil), ("XAU", nil), ("UI", nil), ("UP", nil), ("UR", nil),
            ("ZZZ", nil), ("", nil),
        ]
        for (code, region) in cases { XCTAssertEqual(Flag.currency(code)?.region, region, code) }
        XCTAssertEqual(Flag.currency("UYU"), Flag.region("UY"))
    }

    /// The flags are data/flags.json's and the asset catalog's, one image each.
    func testTheFlagsAreTheRepositorys() throws {
        let flags = try XCTUnwrap(JSONSerialization.jsonObject(with: read("data/flags.json")) as? [String: Any])
        XCTAssertEqual(Flag.all.map(\.region), flags.keys.sorted())
        XCTAssertEqual(Set(Flag.all).count, Flag.all.count)
        let catalog = Self.root.appendingPathComponent("clients/swift/Sources/LocaleAtlas/Resources/Flags.xcassets").path
        let sets = try FileManager.default.contentsOfDirectory(atPath: catalog).filter { $0.hasSuffix(".imageset") }
        XCTAssertEqual(Set(sets).symmetricDifference(Flag.all.map { $0.asset + ".imageset" }), [])
        // Every currency's flag is its region's, when the region has one.
        for currency in LocaleAtlas.Currency.all {
            XCTAssertEqual(Flag.currency(currency.code)?.region, currency.flagRegion.flatMap(Flag.region)?.region, currency.code)
        }
    }

    func testVersionIsPackageJSONs() throws {
        struct Package: Decodable { let version: String }
        XCTAssertEqual(LocaleAtlas.version, try JSONDecoder().decode(Package.self, from: read("package.json")).version)
    }

    #if os(macOS)
    /// Every flag is in Bundle.module's compiled catalog, 48 points, and draws a whole square.
    func testEveryFlagDrawsInAppKit() throws {
        for flag in Flag.all {
            let image = flag.nsImage
            XCTAssertEqual(image.size, NSSize(width: 48, height: 48), flag.region)
            var rect = NSRect(x: 0, y: 0, width: 96, height: 96)
            let drawn = try XCTUnwrap(image.cgImage(forProposedRect: &rect, context: nil, hints: nil), flag.region)
            XCTAssertTrue(covers(drawn), flag.region)
        }
    }
    #endif

    #if canImport(SwiftUI)
    /// `Image(flag:)` finds every flag in Bundle.module (a missing one would draw nothing).
    @MainActor
    func testEveryFlagDrawsInSwiftUI() throws {
        guard #available(macOS 13, iOS 16, tvOS 16, watchOS 9, *) else { throw XCTSkip("ImageRenderer needs macOS 13") }
        for flag in Flag.all {
            let renderer = ImageRenderer(content: flag.image.resizable().frame(width: 48, height: 48))
            renderer.scale = 2
            XCTAssertTrue(covers(try XCTUnwrap(renderer.cgImage, flag.region)), flag.region)
        }
    }
    #endif
}

/// Whether an image covers its whole square: opaque at its corners, the middles of its edges and its centre.
func covers(_ image: CGImage) -> Bool {
    let side = 96
    guard let context = CGContext(
        data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: side * 4,
        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ), let data = context.data else { return false }
    context.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
    let pixels = data.bindMemory(to: UInt8.self, capacity: side * side * 4)
    let at = [2, side / 2, side - 3]
    return at.allSatisfy { y in at.allSatisfy { x in pixels[(y * side + x) * 4 + 3] >= 250 } }
}
