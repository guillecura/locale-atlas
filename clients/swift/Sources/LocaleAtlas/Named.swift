import Foundation

extension LocaleAtlas.Country {
    /// A country by a name of it: its name in any of the package's languages, one of its native names, or an alias
    /// (Turkey, Czech Republic, UAE, "Korea, Republic of"), matched in any case, without accents, apostrophes or full
    /// stops, with "St" for "Saint", "&" for "and", and without "the". Nil for a name the package doesn't have, for a
    /// name of two countries, and for a code: `Country(_:)` takes codes.
    ///
    ///     LocaleAtlas.Country(named: "Alemania")?.code        // "DE"
    ///     LocaleAtlas.Country(named: "Cote d'Ivoire")?.code   // "CI"
    ///     LocaleAtlas.Country(named: "UY")                    // nil: a code, not a name
    public init?(named name: String) {
        guard let country = LocaleAtlas.Store.countryNamed(name) else { return nil }
        self = country
    }
}

extension LocaleAtlas {
    /// What a country's name is matched by: `Country(named:)` looks up this key of what it is given in the index
    /// scripts/data.ts makes of the same key of every name. The web's `nameKey` and Kotlin's `LocaleAtlas.nameKey` take
    /// the same steps, and test/golden.json checks that the three answer alike:
    ///
    /// 0. U+00B4 (an acute accent written as an apostrophe) becomes U+0027;
    /// 1. Unicode NFKD (fullwidth letters become plain ones, ligatures letters, accents combining marks);
    /// 2. lower case, the same in every locale (`lowercased()`);
    /// 3. every combining mark (general category M) goes, after lower-casing, so İ's dot goes too;
    /// 4. final sigma (ς) becomes σ, which `lowercased()` never gives but the other platforms do;
    /// 5. apostrophes (' ‘ ’ ʼ ʻ `), full stops and the joiners U+200C and U+200D go: "U.S.A." is "usa", "Côte d'Ivoire"
    ///    "cote divoire", "Oʻzbekiston" "ozbekiston";
    /// 6. & becomes " and ";
    /// 7. every run of what is neither a letter nor a number (general categories L and N) becomes one space, and the
    ///    spaces at either end go;
    /// 8. of the words, every "the" goes, "st" becomes "saint" and "ste" "sainte".
    ///
    /// "" for a name with no letters or numbers, which matches nothing. It works on Unicode scalars throughout.
    static func nameKey(_ name: String) -> String {
        let apostrophe = String(String.UnicodeScalarView(name.unicodeScalars.map { $0 == "\u{B4}" ? "'" : $0 }))
        let lower = apostrophe.decomposedStringWithCompatibilityMapping.lowercased()
        var words: [String.UnicodeScalarView] = []
        var word = String.UnicodeScalarView()
        func end() {
            if !word.isEmpty { words.append(word) }
            word = String.UnicodeScalarView()
        }
        // Steps 3 to 7, each scalar on its own: ʼ and ʻ are letters (Lm), so they go before letters are kept.
        for scalar in lower.unicodeScalars {
            switch scalar.properties.generalCategory {
            case .nonspacingMark, .spacingMark, .enclosingMark:
                continue
            default:
                break
            }
            switch scalar {
            case "\u{3C2}":
                word.append("\u{3C3}")
            case "'", "\u{2018}", "\u{2019}", "\u{2BC}", "\u{2BB}", "`", ".", "\u{200C}", "\u{200D}":
                continue
            case "&":
                end()
                words.append("and".unicodeScalars)
            default:
                switch scalar.properties.generalCategory {
                case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter,
                     .decimalNumber, .letterNumber, .otherNumber:
                    word.append(scalar)
                default:
                    end()
                }
            }
        }
        end()
        return words.compactMap { scalars -> String? in
            let word = String(scalars)
            return word == "the" ? nil : word == "st" ? "saint" : word == "ste" ? "sainte" : word
        }.joined(separator: " ")
    }
}
