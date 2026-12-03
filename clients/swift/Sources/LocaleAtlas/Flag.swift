import Foundation
#if canImport(SwiftUI)
import SwiftUI
#endif
#if canImport(UIKit)
import UIKit
#elseif os(macOS)
import AppKit
#endif

extension LocaleAtlas {
    /// A region's flag from the package's asset catalog: a whole square (vector, 48 points) cropped to read in a
    /// circle, which the app clips where it draws it:
    ///
    ///     flag.image.resizable().frame(width: 32, height: 32).clipShape(Circle())
    ///
    /// A `Flag` exists only for a region the package has a flag of: `Flag.region("UY")`, `Flag.currency("UYU")`,
    /// `Flag.all`.
    public struct Flag: Hashable, Sendable, Identifiable {
        /// The region's code, upper case: ISO 3166-1 alpha-2 ("UY"), or "EU" for the European Union.
        public let region: String

        public var id: String { region }

        /// The flag of a region by its alpha-2 code ("UY", "uy", "EU"); nil when the package has none, and for an alpha-3
        /// or numeric code (`Country(code)?.flag` takes those).
        public static func region(_ code: String) -> Flag? {
            let code = code.uppercased()
            return regions.contains(code) ? Flag(region: code) : nil
        }

        /// The flag of a currency's region, by its code ("UYU" → UY, "EUR" → EU, "CNH" → CN): its `Currency.flagRegion`'s,
        /// where the package has that flag drawn. Nil for a currency of several places (XAF, XCD, XPF) or of none
        /// (XDR, XAU, the BCU's units UI, UP, UR), for one whose region has no flag yet, and for any code the package
        /// doesn't know. It reads the bundle's small index, not the currencies' table.
        public static func currency(_ code: String) -> Flag? {
            LocaleAtlas.Store.index.currencyFlags[code.uppercased()].map { Flag(region: $0) }
        }

        /// Every flag, by region code.
        public static var all: [Flag] { allFlags }

        private static let allFlags: [Flag] = regions.sorted().map { Flag(region: $0) }

        /// The regions with a flag: data/flags.json's, as the bundle's index lists them (the Swift tests check the
        /// asset catalog has each).
        static let regions: Set<String> = Set(LocaleAtlas.Store.index.flags)

        /// Its image's name in the asset catalog: flag-uy.
        var asset: String { "flag-" + region.lowercased() }

        /// The region's name in the user's language, as the system says it ("Uruguay"), for VoiceOver.
        var label: String { Locale.current.localizedString(forRegionCode: region) ?? region }
    }
}

/// `LocaleAtlas.Flag`.
public typealias Flag = LocaleAtlas.Flag

#if canImport(SwiftUI)
extension LocaleAtlas.Flag {
    /// The flag in SwiftUI (`Image(flag:)`).
    public var image: Image { Image(flag: self) }
}

extension Image {
    /// A flag from the package's asset catalog, square; VoiceOver reads the region's name ("Uruguay").
    public init(flag: LocaleAtlas.Flag) {
        self.init(flag.asset, bundle: .module, label: Text(flag.label))
    }
}
#endif

#if canImport(UIKit)
extension LocaleAtlas.Flag {
    /// The flag in UIKit, from the package's asset catalog: 48 x 48 points, its vector kept for drawing larger.
    public var uiImage: UIImage {
        UIImage(named: asset, in: .module, with: nil) ?? UIImage()
    }
}
#elseif os(macOS)
extension LocaleAtlas.Flag {
    /// The flag in AppKit, from the package's asset catalog: 48 x 48 points, its vector kept for drawing larger.
    public var nsImage: NSImage {
        Bundle.module.image(forResource: asset) ?? NSImage(size: .zero)
    }
}
#endif
