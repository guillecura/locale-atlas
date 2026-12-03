import Foundation

extension LocaleAtlas {
    /// A named set of countries, so an app can serve some and leave others out: a region (southern-cone,
    /// latin-america…), a bloc (mercosur, eu, eurozone…), or the countries an authority sanctions (the US, the EU, the UN).
    ///
    ///     try LocaleAtlas.supported(include: ["latin-america"], exclude: ["sanctions-us-comprehensive"])
    ///
    /// Sanctions change: `asOf` says when a collection was last checked. Treat them as a starting point that a lawyer
    /// confirms, not as advice. Inside an `extension LocaleAtlas`, `Collection` is this type, not Swift's protocol
    /// (`Swift.Collection`); elsewhere, write `LocaleAtlas.Collection`.
    public struct Collection: Hashable, Sendable, Identifiable {
        /// Its id, lower case and hyphenated: "latin-america", "sanctions-us-comprehensive".
        public let id: String
        public let kind: Kind
        /// What puts a country in it, in a sentence (in English; its name in a language is `name(in:)`).
        public let definition: String
        /// Its members' codes, sorted.
        public let members: [String]
        public let notes: [String]
        /// The day its members were last checked against its sources: "2026-12-03".
        public let asOf: String
        public let sources: [String]
        /// How often its members change: "stable" for a continent, more for a bloc or a sanctions list.
        public let volatility: String

        /// A collection by its id ("mercosur", in any case); nil for one the package doesn't have.
        public init?(_ id: String) {
            guard let collection = Store.collection(id) else { return nil }
            self = collection
        }

        init(
            id: String, kind: Kind, definition: String, members: [String], notes: [String], asOf: String,
            sources: [String], volatility: String
        ) {
            self.id = id
            self.kind = kind
            self.definition = definition
            self.members = members
            self.notes = notes
            self.asOf = asOf
            self.sources = sources
            self.volatility = volatility
        }

        /// Every collection, in data/collections.json's order.
        public static var all: [Collection] { Store.collections }

        /// Its members as countries.
        public var countries: [Country] { members.compactMap(Store.country) }

        /// Its name in the user's language: the first of `Locale.preferredLanguages` the package has (English if none).
        public var name: String { Names.current.collection(id) ?? id }

        /// Its name in a language, a BCP 47 tag ("es", "pt-BR") matched as `LocaleAtlas.language(for:)` does.
        public func name(in language: String) -> String { Names(language).collection(id) ?? id }

        /// What kind of collection it is.
        public enum Kind: String, Hashable, Sendable, Codable, CaseIterable {
            case geographic, bloc, currency, sanctions, other
        }
    }

    /// An id `supported` was given that no collection has: a typo, or a collection a newer data release renamed.
    public struct UnknownCollection: LocalizedError, Hashable, CustomStringConvertible {
        public let id: String
        public var description: String { "locale-atlas: no collection \"\(id)\" (LocaleAtlas.Collection.all lists them)" }
        public var errorDescription: String? { description }
    }

    /// The day the collections were last checked against their sources ("2026-12-03").
    public static var collectionsAsOf: String { Store.index.collectionsAsOf }

    /// The countries an app serves: the members of the collections it includes (or, with `include` left out, every
    /// ISO 3166-1 country and Kosovo: all but the exceptionally reserved codes), less the members of those it excludes,
    /// sorted by code. An empty `include` serves none, so a list built from settings that comes out empty serves nobody
    /// rather than everybody. Throws `UnknownCollection` for an id the package doesn't have, never silently keeping or
    /// dropping a country: catch it, don't fall back to `Country.all`.
    public static func supported(include: [String]? = nil, exclude: [String] = []) throws -> [Country] {
        func pick(_ ids: [String]) throws -> [Collection] {
            try ids.map { id in
                guard let collection = Collection(id) else { throw UnknownCollection(id: id) }
                return collection
            }
        }
        let excluded = Set(try pick(exclude).flatMap(\.members))
        let base: [Country]
        if let include {
            base = Set(try pick(include).flatMap(\.members)).sorted().compactMap(Store.country)
        } else {
            base = Country.all.filter { $0.status != .exceptionallyReserved }
        }
        return base.filter { !excluded.contains($0.code) }
    }
}
