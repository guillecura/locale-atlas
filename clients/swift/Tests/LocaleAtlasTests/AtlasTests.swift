import Foundation
import XCTest
@testable import LocaleAtlas

/// The Swift API answers what test/golden.json says the JavaScript one answers (scripts/golden.ts writes it, and npm
/// test checks it is current): the same countries, currencies, names, languages, collections and flags.
final class AtlasTests: XCTestCase {
    static let golden: [String: Any] = {
        let url = FlagTests.root.appendingPathComponent("test/golden.json")
        return try! JSONSerialization.jsonObject(with: Data(contentsOf: url)) as! [String: Any]
    }()

    /// Two JSON values are the same when they serialize alike, keys sorted.
    func assertSame(_ a: Any?, _ b: Any?, _ message: String, file: StaticString = #filePath, line: UInt = #line) {
        func text(_ v: Any?) -> String {
            let data = try! JSONSerialization.data(withJSONObject: [v ?? NSNull()], options: [.sortedKeys, .fragmentsAllowed])
            return String(decoding: data, as: UTF8.self)
        }
        XCTAssertEqual(text(a), text(b), message, file: file, line: line)
    }

    func json(_ c: LocaleAtlas.Country?) -> Any {
        guard let c else { return NSNull() }
        return [
            "code": c.code, "alpha3": c.alpha3 as Any? ?? NSNull(), "numeric": c.numeric as Any? ?? NSNull(),
            "status": c.status.rawValue, "emoji": c.emoji, "continent": c.continent?.rawValue as Any? ?? NSNull(),
            "languages": c.languages, "currencies": c.currencies, "callingCodes": c.callingCodes,
            "tld": c.tld as Any? ?? NSNull(), "timezones": c.timeZoneIdentifiers,
            "nativeNames": c.nativeNames.map { ["lang": $0.lang, "name": $0.name] },
        ] as [String: Any]
    }

    func json(_ c: LocaleAtlas.Currency?) -> Any {
        guard let c else { return NSNull() }
        return [
            "code": c.code, "numeric": c.numeric as Any? ?? NSNull(), "minorUnits": c.minorUnits as Any? ?? NSNull(),
            "iso": c.isISO, "kind": c.kind.rawValue, "isoEquivalent": c.isoEquivalent as Any? ?? NSNull(),
            "symbols": ["code": c.symbols.code, "international": c.symbols.international, "local": c.symbols.local],
            "nativeNames": c.nativeNames.map { ["lang": $0.lang, "name": $0.name] }, "countries": c.countries,
            "flagRegion": c.flagRegion as Any? ?? NSNull(),
        ] as [String: Any]
    }

    func testCountriesAsTheWebAnswers() throws {
        let golden = try XCTUnwrap(Self.golden["countries"] as? [String: Any])
        for (query, expected) in golden { assertSame(json(LocaleAtlas.Country(query)), expected, query) }
        let counts = try XCTUnwrap(Self.golden["counts"] as? [String: Int])
        XCTAssertEqual(LocaleAtlas.Country.all.count, counts["countries"])
        XCTAssertEqual(LocaleAtlas.Country.all.map(\.code), LocaleAtlas.Country.all.map(\.code).sorted())
        XCTAssertEqual(LocaleAtlas.tzdbVersion, Self.golden["tzdb"] as? String)
    }

    func testCountriesByNameAsTheWebAnswers() throws {
        // Entry by entry, as written: names that differ only as Swift's == doesn't tell (Côte composed and decomposed)
        // are each asked.
        let golden = try XCTUnwrap(Self.golden["named"] as? [[String: Any]])
        XCTAssertGreaterThan(golden.count, 2000)
        for row in golden {
            let name = try XCTUnwrap(row["name"] as? String)
            let key = try XCTUnwrap(row["key"] as? String)
            XCTAssertEqual(Array(LocaleAtlas.nameKey(name).unicodeScalars), Array(key.unicodeScalars), "key of \(name)")
            assertSame(LocaleAtlas.Country(named: name)?.code, row["code"], name)
        }
        XCTAssertEqual(LocaleAtlas.Country(named: "Uruguay"), LocaleAtlas.Country("UY"))
        XCTAssertNil(LocaleAtlas.Country(named: "UY"))
    }

    func testCurrenciesAsTheWebAnswers() throws {
        let golden = try XCTUnwrap(Self.golden["currencies"] as? [String: Any])
        for (query, expected) in golden { assertSame(json(LocaleAtlas.Currency(query)), expected, query) }
        let counts = try XCTUnwrap(Self.golden["counts"] as? [String: Int])
        XCTAssertEqual(LocaleAtlas.Currency.all.count, counts["currencies"])
    }

    func testNamesAsTheWebAnswers() throws {
        XCTAssertEqual(LocaleAtlas.languages, Self.golden["languages"] as? [String])
        let golden = try XCTUnwrap(Self.golden["names"] as? [String: [String: [String: Any]]])
        XCTAssertEqual(Set(golden.keys), Set(LocaleAtlas.languages))
        for (language, parts) in golden {
            let names = LocaleAtlas.Names(language)
            XCTAssertEqual(names.language, language)
            for (query, expected) in parts["countries"] ?? [:] { assertSame(names.country(query), expected, "\(language) \(query)") }
            for (query, expected) in parts["currencies"] ?? [:] { assertSame(names.currency(query), expected, "\(language) \(query)") }
            for (query, expected) in parts["collections"] ?? [:] { assertSame(names.collection(query), expected, "\(language) \(query)") }
        }
        // Every language names every code.
        for language in LocaleAtlas.languages {
            let names = LocaleAtlas.Names(language)
            for country in LocaleAtlas.Country.all { XCTAssertNotNil(names.country(country.code), "\(language) \(country.code)") }
            for currency in LocaleAtlas.Currency.all { XCTAssertNotNil(names.currency(currency.code), "\(language) \(currency.code)") }
            for collection in LocaleAtlas.Collection.all { XCTAssertNotNil(names.collection(collection.id), "\(language) \(collection.id)") }
        }
        XCTAssertEqual(LocaleAtlas.Country("UY")?.name(in: "es-UY"), LocaleAtlas.Names("es").country("UY"))
        XCTAssertEqual(LocaleAtlas.Currency("UYU")?.name(in: "en"), LocaleAtlas.Names("en").currency("UYU"))
    }

    func testLanguagesAsTheWebNegotiates() throws {
        let golden = try XCTUnwrap(Self.golden["language"] as? [[String: Any]])
        XCTAssertFalse(golden.isEmpty)
        for row in golden {
            let preferred = try XCTUnwrap(row["preferred"] as? [String])
            XCTAssertEqual(LocaleAtlas.language(for: preferred), row["language"] as? String, "\(preferred)")
        }
    }

    func testCollectionsAsTheWebHasThem() throws {
        let golden = try XCTUnwrap(Self.golden["collections"] as? [[String: Any]])
        XCTAssertEqual(LocaleAtlas.Collection.all.map(\.id), golden.map { $0["id"] as? String ?? "" })
        for (collection, expected) in zip(LocaleAtlas.Collection.all, golden) {
            let mine: [String: Any] = [
                "id": collection.id, "kind": collection.kind.rawValue, "definition": collection.definition,
                "members": collection.members, "countries": collection.countries.map(\.code), "notes": collection.notes,
                "asOf": collection.asOf, "sources": collection.sources, "volatility": collection.volatility,
            ]
            assertSame(mine, expected, collection.id)
        }
        let lookups = try XCTUnwrap(Self.golden["collection"] as? [String: Any])
        for (query, expected) in lookups { assertSame(LocaleAtlas.Collection(query)?.id, expected, query) }
        XCTAssertEqual(LocaleAtlas.collectionsAsOf, Self.golden["collectionsAsOf"] as? String)
    }

    func testSupportedAsTheWebAnswers() throws {
        let golden = try XCTUnwrap(Self.golden["supported"] as? [[String: Any]])
        for row in golden {
            // `include: null` is include left out.
            let include = row["include"] as? [String]
            let exclude = row["exclude"] as? [String] ?? []
            if let codes = row["codes"] as? [String] {
                XCTAssertEqual(try LocaleAtlas.supported(include: include, exclude: exclude).map(\.code), codes, "\(String(describing: include)) \(exclude)")
            } else {
                XCTAssertThrowsError(try LocaleAtlas.supported(include: include, exclude: exclude), "\(String(describing: include)) \(exclude)") { error in
                    XCTAssertTrue(error is LocaleAtlas.UnknownCollection)
                    XCTAssertEqual(error.localizedDescription, "locale-atlas: no collection \"no-such-collection\" (LocaleAtlas.Collection.all lists them)")
                }
            }
        }
    }

    func testFlagsAsTheWebAnswers() throws {
        let regions = try XCTUnwrap(Self.golden["currencyRegion"] as? [String: Any])
        XCTAssertEqual(regions.count, LocaleAtlas.Currency.all.count)
        for (code, region) in regions { assertSame(Flag.currency(code)?.region, region, code) }
        let flagged = try XCTUnwrap(Self.golden["hasFlag"] as? [String])
        XCTAssertEqual(LocaleAtlas.Country.all.filter { $0.flag != nil }.map(\.code), flagged)
    }

    func testSwiftOnly() throws {
        let uy = try XCTUnwrap(LocaleAtlas.Country("858"))
        XCTAssertEqual(uy, LocaleAtlas.Country("uy"))
        XCTAssertEqual(uy.id, "UY")
        XCTAssertEqual(uy.timeZones.map(\.identifier), ["America/Montevideo"])
        XCTAssertEqual(uy.flag?.region, "UY")
        XCTAssertEqual(LocaleAtlas.Currency("UYU")?.flag, Flag.region("UY"))
        XCTAssertEqual(LocaleAtlas.Country("EU")?.status, .exceptionallyReserved)
        XCTAssertEqual(LocaleAtlas.Country("XK")?.status, .userAssigned)
        XCTAssertNil(LocaleAtlas.Country("ÜY"))
        XCTAssertNil(LocaleAtlas.Currency("ÜYU"))
        XCTAssertEqual(LocaleAtlas.Names(preferring: ["ja", "zh-TW"]).language, "zh-Hant")
        XCTAssertEqual(LocaleAtlas.Names.current.language, LocaleAtlas.language(for: Locale.preferredLanguages))
        XCTAssertEqual(LocaleAtlas.Names.current.language, LocaleAtlas.Names.current.language)
        XCTAssertEqual(uy.name, LocaleAtlas.Names.current.country("UY"))
        XCTAssertEqual(try LocaleAtlas.supported().count, LocaleAtlas.Country.all.filter { $0.status != .exceptionallyReserved }.count)
        XCTAssertEqual(try LocaleAtlas.supported(include: []), [])
        // Names take a country's alpha-2 code; the country takes any.
        XCTAssertNil(LocaleAtlas.Names("es").country("URY"))
        XCTAssertEqual(LocaleAtlas.Country("URY").flatMap { LocaleAtlas.Names("es").country($0.code) }, "Uruguay")
        XCTAssertNil(LocaleAtlas.Currency("858"))
        XCTAssertEqual(LocaleAtlas.Currency.all.first { $0.numeric == "858" }?.code, "UYU")
        // Kinds: every currency's is one of the eight, and the Swift names are the data's.
        XCTAssertEqual(LocaleAtlas.Currency("UI")?.kind, .unitOfAccount)
        XCTAssertEqual(LocaleAtlas.Currency("GGP")?.kind, .localIssue)
        XCTAssertEqual(Set(LocaleAtlas.Currency.all.map(\.kind)), Set(LocaleAtlas.Currency.Kind.allCases))
        // A collection's names and countries.
        let collection = try XCTUnwrap(LocaleAtlas.Collection.all.first)
        XCTAssertEqual(collection.name(in: "es"), LocaleAtlas.Names("es").collection(collection.id))
        XCTAssertEqual(collection.name, LocaleAtlas.Names.current.collection(collection.id))
        XCTAssertEqual(collection.countries.map(\.code), collection.members)
        // A currency's flag and its region: the same wherever the flag is drawn.
        for currency in LocaleAtlas.Currency.all {
            XCTAssertEqual(currency.flag, Flag.currency(currency.code), currency.code)
            if let flag = currency.flag { XCTAssertEqual(flag.region, currency.flagRegion, currency.code) }
        }
    }
}
