import Foundation

extension LocaleAtlas {
    /// A currency: ISO 4217's in use, those without an ISO code that the market or a central bank quotes (CNH, GGP,
    /// Uruguay's UI, UP and UR…), and the withdrawn ones the market still quotes (HRK, BGN…).
    ///
    ///     let uyu = LocaleAtlas.Currency("UYU")
    ///     uyu?.symbols.local            // "$"
    ///     uyu?.symbols.international    // "$U"
    ///     uyu?.minorUnits               // 2
    public struct Currency: Hashable, Sendable, Identifiable {
        /// ISO 4217 alphabetic code, or the market's where ISO has none (CNH, GGP, UI): upper case.
        public let code: String
        /// ISO 4217 numeric code, three digits: "858"; nil for a code ISO has not given one.
        public let numeric: String?
        /// Digits after the decimal point: 2 for UYU, 0 for JPY, 3 for KWD; nil where ISO gives none (XAU, XDR).
        public let minorUnits: Int?
        /// Whether the code is ISO 4217's.
        public let isISO: Bool
        /// What it is: a country's own, several places', a fund code, a metal, the offshore market's, a territory's
        /// local issue, a unit of account, or withdrawn and still quoted.
        public let kind: Kind
        /// The ISO code a non-ISO one stands for: CNH → CNY, GGP → GBP, UI → UYI; nil otherwise.
        public let isoEquivalent: String?
        public let symbols: Symbols
        /// Its names in the languages of the places that use it.
        public let nativeNames: [NativeName]
        /// The places where it is used or issued, sorted: every country that lists it among its `currencies`, and for a
        /// fund code, a unit of account, a local issue or an offshore code, the country it belongs to.
        public let countries: [String]
        /// The region whose flag stands for it, its issuer's ("USD" → "US", "EUR" → "EU", "CNH" → "CN"); nil for a
        /// currency of several places (XAF, XPF) or of none (XDR, XAU, UI). `flag` is that region's flag wherever the
        /// package has one drawn.
        public let flagRegion: String?

        public var id: String { code }

        /// A currency by its alphabetic code, in any case ("UYU", "uyu", "UI"); nil for one the package doesn't know, and
        /// for a numeric code ("858"), which `Currency.all.first { $0.numeric == "858" }` finds.
        public init?(_ code: String) {
            guard let currency = Store.currency(code) else { return nil }
            self = currency
        }

        init(
            code: String, numeric: String?, minorUnits: Int?, isISO: Bool, kind: Kind, isoEquivalent: String?,
            symbols: Symbols, nativeNames: [NativeName], countries: [String], flagRegion: String?
        ) {
            self.code = code
            self.numeric = numeric
            self.minorUnits = minorUnits
            self.isISO = isISO
            self.kind = kind
            self.isoEquivalent = isoEquivalent
            self.symbols = symbols
            self.nativeNames = nativeNames
            self.countries = countries
            self.flagRegion = flagRegion
        }

        /// Every currency the package knows, sorted by code.
        public static var all: [Currency] { Store.currencies }

        /// Its name in the user's language: the first of `Locale.preferredLanguages` the package has (English if none),
        /// as `Names.current` gives it.
        public var name: String { Names.current.currency(code) ?? code }

        /// Its name in a language, a BCP 47 tag ("es", "pt-BR") matched as `LocaleAtlas.language(for:)` does.
        public func name(in language: String) -> String { Names(language).currency(code) ?? code }

        /// The flag of its region (`flagRegion`), if the package has one drawn: `Flag.currency(code)`.
        public var flag: Flag? { flagRegion.flatMap(Flag.region) }

        /// What a currency is.
        public enum Kind: String, Hashable, Sendable, Codable, CaseIterable {
            /// A country's own: UYU, USD.
            case national
            /// Several places': EUR, XAF, XPF; or none's: XDR.
            case supranational
            /// An index or fund code beside a national one: UYI, CLF, USN.
            case fund
            /// A troy ounce of a precious metal: XAU, XAG.
            case metal
            /// The offshore market's: CNH.
            case offshore
            /// A territory's notes at par with another's money: GGP, FOK, KID.
            case localIssue = "local-issue"
            /// A unit of account a central bank quotes: UI, UP, UR.
            case unitOfAccount = "unit-of-account"
            /// Withdrawn, kept because the market still quotes it: HRK, BGN.
            case historic
        }

        /// The three ways to write a currency, from the most to the least explicit.
        public struct Symbols: Hashable, Sendable {
            /// Its code, unambiguous anywhere: "USD".
            public let code: String
            /// The symbol that tells it apart from others written alike: "US$", "$U", "CN¥"; the code where there is none.
            public let international: String
            /// The symbol its own country writes, which may be another's too: "$", "¥", "€".
            public let local: String
        }
    }
}
