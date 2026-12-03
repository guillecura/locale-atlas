import Foundation

extension LocaleAtlas {
    /// Countries', currencies' and collections' names in one language: English, Spanish, Brazilian Portuguese, French,
    /// Italian, German, Russian, Arabic, or Chinese (simplified, traditional). Each language's file is read the first
    /// time it is asked for. Every language names every code: where one has no name of its own for a code, it has
    /// English's.
    ///
    ///     LocaleAtlas.Names("es").country("BR")        // "Brasil"
    ///     LocaleAtlas.Names.current.currency("UYU")    // in the user's language
    ///     let names = LocaleAtlas.Names.current        // once, to sort a list by name
    public struct Names: Sendable {
        /// The language they are in: one of `LocaleAtlas.languages`.
        public let language: String
        let tables: Tables

        struct Tables: Sendable, Decodable {
            let countries: [String: String]
            let currencies: [String: String]
            let collections: [String: String]
        }

        /// The names in the language of `languages` that best serves a BCP 47 tag ("es-UY" → es; English if none).
        public init(_ language: String) {
            self.init(preferring: [language])
        }

        /// The names in the language of `languages` that best serves someone who prefers `languages`, first preferred
        /// most (as `Locale.preferredLanguages` lists them).
        public init(preferring languages: [String]) {
            language = LocaleAtlas.language(for: languages)
            tables = Store.names(language)
        }

        /// The names in the user's language: `Names(preferring: Locale.preferredLanguages)`, kept while those languages
        /// stay the same.
        public static var current: Names { Store.currentNames(Locale.preferredLanguages) }

        /// A country's name by its alpha-2 code in any case ("UY" → "Uruguay", "EU" too); nil for any other string. For
        /// an alpha-3 or numeric code, ask `Country(code)?.code` first.
        public func country(_ code: String) -> String? { tables.countries[code.uppercased()] }

        /// A currency's name by its code in any case ("UYU" → "peso uruguayo"); nil for any other string.
        public func currency(_ code: String) -> String? { tables.currencies[code.uppercased()] }

        /// A collection's name by its id in any case ("mercosur" → "Mercosur"); nil for any other string.
        public func collection(_ id: String) -> String? { tables.collections[id.lowercased()] }
    }

    /// The languages the package names countries, currencies and collections in: BCP 47 tags, sorted.
    public static var languages: [String] { Store.index.languages }

    /// The language of `languages` that best serves someone who prefers `preferred` (BCP 47 tags, first preferred most):
    /// the first one the package has, matched by its exact tag, then its script (zh-TW, zh-HK and zh-MO read Traditional
    /// Chinese, the rest of Chinese Simplified; Cantonese, `yue`, Traditional), then its region, then the language alone
    /// (es-UY → es, pt-PT → pt-BR); English when none matches. The web's and Android's are the same steps.
    public static func language(for preferred: [String]) -> String {
        negotiate(preferred, languages)
    }

    static func negotiate(_ preferred: [String], _ available: [String]) -> String {
        func subtags(_ tag: String) -> [String] {
            tag.replacingOccurrences(of: "_", with: "-").split(separator: "-", omittingEmptySubsequences: false).map(String.init)
        }
        func isLetters(_ s: String, _ count: ClosedRange<Int>) -> Bool {
            count.contains(s.count) && s.unicodeScalars.allSatisfy { ("a"..."z").contains($0) || ("A"..."Z").contains($0) }
        }
        for raw in preferred {
            let parts = subtags(raw)
            var lang = parts[0].lowercased()
            guard isLetters(lang, 2...3) else { continue }
            if let exact = available.first(where: { $0.lowercased() == parts.joined(separator: "-").lowercased() }) {
                return exact
            }
            let rest = parts.dropFirst()
            var script = rest.first(where: { isLetters($0, 4...4) })?.lowercased()
            let region = rest.first(where: { isLetters($0, 2...2) || ($0.count == 3 && $0.allSatisfy(\.isNumber)) })?.uppercased()
            // Chinese by another name: Mandarin, and Cantonese, read Traditional unless written otherwise or in China.
            if lang == "yue", script == nil { script = region == "CN" ? "hans" : "hant" }
            if lang == "yue" || lang == "cmn" { lang = "zh" }
            let same = available.filter { subtags($0)[0].lowercased() == lang }
            guard let first = same.first else { continue }
            if lang == "zh", script == nil {
                script = ["TW", "HK", "MO"].contains(region ?? "") ? "hant" : "hans"
            }
            func by(_ test: (String) -> Bool) -> String? { same.first { subtags($0).dropFirst().contains(where: test) } }
            if let script, let match = by({ $0.lowercased() == script }) { return match }
            if let region, let match = by({ $0.uppercased() == region }) { return match }
            if let bare = same.first(where: { subtags($0).count == 1 }) { return bare }
            return first
        }
        return available.contains("en") ? "en" : available.first ?? "en"
    }
}
