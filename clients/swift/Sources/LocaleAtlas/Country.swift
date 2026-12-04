import Foundation

extension LocaleAtlas {
    /// A country, or a region ISO 3166-1 gives a code to: the 249 of ISO 3166-1, Kosovo (XK), and the codes ISO reserves
    /// for places and bodies that are not countries (EU, UN, AC, CP, DG, EA, IC, TA).
    ///
    ///     let uy = LocaleAtlas.Country("UY")      // or "uy", "URY", "858"; Country(named: "Uruguay") by a name
    ///     uy?.name                                // "Uruguay", in the user's language
    ///     uy?.callingCodes                        // ["+598"]
    ///     uy?.emoji                               // "🇺🇾"
    public struct Country: Hashable, Sendable, Identifiable {
        /// ISO 3166-1 alpha-2, upper case: "UY".
        public let code: String
        /// ISO 3166-1 alpha-3: "URY"; nil for XK and the exceptionally reserved codes.
        public let alpha3: String?
        /// ISO 3166-1 numeric, three digits: "858", "076"; nil where `alpha3` is.
        public let numeric: String?
        /// Where ISO 3166-1 stands on the code.
        public let status: Status
        /// The continent it is on; nil for UN.
        public let continent: Continent?
        /// Its official languages, BCP 47 tags: ["es"], ["de", "fr", "it", "rm"].
        public let languages: [String]
        /// The currencies in use there: ["UYU"]. Each is a `Currency`'s code.
        public let currencies: [String]
        /// Its international calling codes, with the plus: ["+598"]. Empty where it has none.
        public let callingCodes: [String]
        /// Its internet country-code domain, with the dot: ".uy"; nil where it has none of its own.
        public let tld: String?
        /// The IANA time zones of the region, by identifier, as the tzdb lists them for it ("America/Montevideo");
        /// `LocaleAtlas.tzdbVersion` says which release. `timeZones` are the same as Foundation's.
        public let timeZoneIdentifiers: [String]
        /// Its names in its own official languages: [NativeName(lang: "es", name: "Uruguay")].
        public let nativeNames: [NativeName]

        public var id: String { code }

        /// A country by its ISO 3166-1 code, alpha-2 ("UY"), alpha-3 ("URY") or numeric ("858"), in any case; nil for a
        /// code the package doesn't know.
        public init?(_ code: String) {
            guard let country = Store.country(code) else { return nil }
            self = country
        }

        init(
            code: String, alpha3: String?, numeric: String?, status: Status, continent: Continent?, languages: [String],
            currencies: [String], callingCodes: [String], tld: String?, timeZoneIdentifiers: [String], nativeNames: [NativeName]
        ) {
            self.code = code
            self.alpha3 = alpha3
            self.numeric = numeric
            self.status = status
            self.continent = continent
            self.languages = languages
            self.currencies = currencies
            self.callingCodes = callingCodes
            self.tld = tld
            self.timeZoneIdentifiers = timeZoneIdentifiers
            self.nativeNames = nativeNames
        }

        /// Every country the package knows, sorted by code.
        public static var all: [Country] { Store.countries }

        /// The emoji flag: the code as two regional indicator symbols, "🇺🇾".
        public var emoji: String {
            String(String.UnicodeScalarView(code.unicodeScalars.compactMap { Unicode.Scalar(0x1F1E6 + $0.value - 65) }))
        }

        /// Its name in the user's language: the first of `Locale.preferredLanguages` the package has (English if none),
        /// as `Names.current` gives it. To sort many by name, take `Names.current` once and ask it.
        public var name: String { Names.current.country(code) ?? code }

        /// Its name in a language, a BCP 47 tag ("es", "pt-BR", "zh-Hant-TW") matched as `LocaleAtlas.language(for:)` does.
        public func name(in language: String) -> String { Names(language).country(code) ?? code }

        /// Its flag, if the package has one.
        public var flag: Flag? { Flag.region(code) }

        /// Its time zones as Foundation's, leaving out any the system's tzdb doesn't know yet.
        public var timeZones: [TimeZone] { timeZoneIdentifiers.compactMap(TimeZone.init(identifier:)) }

        /// Where ISO 3166-1 stands on a code.
        public enum Status: String, Hashable, Sendable, Codable {
            /// Assigned to a country or territory: UY, AQ, PR.
            case official
            /// Not ISO's, but the one everybody uses: XK, Kosovo.
            case userAssigned = "user-assigned"
            /// Reserved for a place or body that is not a country: EU, UN, AC, CP, DG, EA, IC, TA.
            case exceptionallyReserved = "exceptionally-reserved"
        }

        /// A continent, by the convention of seven.
        public enum Continent: String, Hashable, Sendable, Codable {
            case africa, antarctica, asia, europe, oceania
            case northAmerica = "north-america"
            case southAmerica = "south-america"
        }
    }

    /// A name in one of a place's own languages: `NativeName(lang: "es", name: "Uruguay")`.
    public struct NativeName: Hashable, Sendable, Codable {
        /// A BCP 47 language tag: "es", "pt", "zh", "pap".
        public let lang: String
        public let name: String
    }

    /// The IANA time zone database release `Country.timeZoneIdentifiers` are from ("2026f").
    public static var tzdbVersion: String { Store.index.tzdb }
}
