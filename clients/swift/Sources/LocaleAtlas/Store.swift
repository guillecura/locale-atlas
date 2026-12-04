import Foundation

extension LocaleAtlas {
    /// The package's data: JSON in the module's bundle (Resources/Data, written by scripts/data.ts from data/), each file
    /// decoded with Foundation the first time something asks for it, once, on whichever thread asks first.
    enum Store {
        static func read<T: Decodable>(_ name: String, in folder: String = "Data") -> T {
            guard let url = Bundle.module.url(forResource: name, withExtension: "json", subdirectory: folder) else {
                fatalError("locale-atlas: \(folder)/\(name).json is not in the module's bundle")
            }
            do {
                return try JSONDecoder().decode(T.self, from: Foundation.Data(contentsOf: url))
            } catch {
                fatalError("locale-atlas: \(folder)/\(name).json: \(error)")
            }
        }

        /// What every lookup but a record's needs: small, so a flag never decodes the countries' or currencies' tables.
        struct Index: Decodable {
            let tzdb: String
            let collectionsAsOf: String
            let languages: [String]
            let flags: [String]
            /// Each currency's flag region, where the package has that flag drawn.
            let currencyFlags: [String: String]
        }

        static let index: Index = read("index")

        private struct CountryRecord: Decodable {
            let alpha3: String?
            let numeric: String?
            let status: Country.Status
            let continent: Country.Continent?
            let languages: [String]
            let currencies: [String]
            let callingCodes: [String]
            let tld: String?
            let timezones: [String]
            let nativeNames: [NativeName]
        }

        static let countries: [Country] = {
            let records: [String: CountryRecord] = read("countries")
            return records.keys.sorted().map { code in
                let r = records[code]!
                return Country(
                    code: code, alpha3: r.alpha3, numeric: r.numeric, status: r.status, continent: r.continent,
                    languages: r.languages, currencies: r.currencies, callingCodes: r.callingCodes, tld: r.tld,
                    timeZoneIdentifiers: r.timezones, nativeNames: r.nativeNames
                )
            }
        }()

        static let countriesByCode: [String: Country] = Dictionary(uniqueKeysWithValues: countries.map { ($0.code, $0) })
        static let countriesByAlpha3: [String: Country] = Dictionary(
            uniqueKeysWithValues: countries.compactMap { c in c.alpha3.map { ($0, c) } })
        static let countriesByNumeric: [String: Country] = Dictionary(
            uniqueKeysWithValues: countries.compactMap { c in c.numeric.map { ($0, c) } })

        /// A country by alpha-2, alpha-3 or numeric code, in any case.
        static func country(_ code: String) -> Country? {
            let ascii = code.unicodeScalars.allSatisfy { $0.isASCII }
            guard ascii else { return nil }
            if code.count == 2, code.unicodeScalars.allSatisfy({ CharacterSet.letters.contains($0) }) {
                return countriesByCode[code.uppercased()]
            }
            if code.count == 3, code.unicodeScalars.allSatisfy({ CharacterSet.letters.contains($0) }) {
                return countriesByAlpha3[code.uppercased()]
            }
            if code.count == 3, code.unicodeScalars.allSatisfy({ ("0"..."9").contains($0) }) {
                return countriesByNumeric[code]
            }
            return nil
        }

        /// Each name's key (`LocaleAtlas.nameKey`) → the code of the country it names: the names' index, read the first
        /// time a country is asked for by name.
        static let named: [String: String] = read("named")

        /// A country by a name of it, as `Country(named:)`.
        static func countryNamed(_ name: String) -> Country? {
            let key = LocaleAtlas.nameKey(name)
            guard !key.isEmpty, let code = named[key] else { return nil }
            return countriesByCode[code]
        }

        private struct CurrencyRecord: Decodable {
            let numeric: String?
            let minorUnits: Int?
            let iso: Bool
            let kind: Currency.Kind
            let isoEquivalent: String?
            let symbols: [String: String]
            let nativeNames: [NativeName]
            let countries: [String]
            let flag: String?
        }

        static let currencies: [Currency] = {
            let records: [String: CurrencyRecord] = read("currencies")
            return records.keys.sorted().map { code in
                let r = records[code]!
                return Currency(
                    code: code, numeric: r.numeric, minorUnits: r.minorUnits, isISO: r.iso, kind: r.kind,
                    isoEquivalent: r.isoEquivalent,
                    symbols: .init(code: code, international: r.symbols["international"] ?? code, local: r.symbols["local"] ?? code),
                    nativeNames: r.nativeNames, countries: r.countries, flagRegion: r.flag
                )
            }
        }()

        static let currenciesByCode: [String: Currency] = Dictionary(uniqueKeysWithValues: currencies.map { ($0.code, $0) })

        static func currency(_ code: String) -> Currency? {
            guard (2...3).contains(code.count), code.unicodeScalars.allSatisfy({ $0.isASCII && CharacterSet.letters.contains($0) })
            else { return nil }
            return currenciesByCode[code.uppercased()]
        }

        private struct CollectionRecord: Decodable {
            let id: String
            let kind: Collection.Kind
            let definition: String
            let members: [String]
            let notes: [String]
            let asOf: String
            let sources: [String]
            let volatility: String
        }

        static let collections: [Collection] = {
            let records: [CollectionRecord] = read("collections")
            return records.map { r in
                Collection(
                    id: r.id, kind: r.kind, definition: r.definition, members: r.members, notes: r.notes, asOf: r.asOf,
                    sources: r.sources, volatility: r.volatility
                )
            }
        }()

        static func collection(_ id: String) -> Collection? {
            let id = id.lowercased()
            return collections.first { $0.id == id }
        }

        /// Each language's names, read the first time it is asked for.
        private static let names = Cache()

        static func names(_ language: String) -> Names.Tables {
            names.lock.lock()
            defer { names.lock.unlock() }
            if let tables = names.tables[language] { return tables }
            let tables: Names.Tables = read(language, in: "Data/names")
            names.tables[language] = tables
            return tables
        }

        /// `Names.current`: matched once for the user's languages, and again only when they change.
        static func currentNames(_ preferred: [String]) -> Names {
            names.lock.lock()
            if let (languages, current) = names.current, languages == preferred {
                names.lock.unlock()
                return current
            }
            names.lock.unlock()
            let current = Names(preferring: preferred)
            names.lock.lock()
            names.current = (preferred, current)
            names.lock.unlock()
            return current
        }

        private final class Cache: @unchecked Sendable {
            let lock = NSLock()
            var tables: [String: Names.Tables] = [:]
            var current: ([String], Names)?
        }
    }
}
