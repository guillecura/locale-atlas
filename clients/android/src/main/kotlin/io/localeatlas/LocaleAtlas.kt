package io.localeatlas

import android.os.LocaleList
import androidx.annotation.DrawableRes
import java.text.Normalizer
import java.util.Locale

/**
 * locale-atlas on Android: countries (ISO 3166-1, with their emoji, languages, currencies, calling codes, domains,
 * continents, time zones and native names), currencies (ISO 4217 and the market's own, with three symbols each), names
 * in ten languages, collections of countries (regions, blocs, sanctions), and each region's flag as a vector drawable,
 * a whole 48 dp square. The data is JSON inside the library, read by the library itself the first time it is asked
 * for, so it runs on a plain JVM too (an app's local unit tests); no Context is needed.
 *
 * ```kotlin
 * LocaleAtlas.country("UY")?.callingCodes                 // ["+598"]
 * LocaleAtlas.countryNamed("Alemania")?.code              // "DE": by its name in any of the ten languages, a native name or an alias
 * LocaleAtlas.currency("UYU")?.symbols?.local             // "$"
 * LocaleAtlas.names("es").country("BR")                   // "Brasil"
 * LocaleAtlas.supported(include = listOf("mercosur"))     // [Argentina, …, Uruguay]
 * LocaleAtlas.currencyFlag("UYU")?.let { Image(painterResource(it), null, Modifier.size(32.dp).clip(CircleShape)) }
 * ```
 *
 * Codes are ISO's, in any case: `country` takes any ISO 3166-1 code ("UY", "URY" or "858"; "EU" for the European
 * Union), and names and flags a country's alpha-2 ("UY", which `country(code)?.code` gives for the others); a currency
 * is its ISO 4217 alphabetic code ("UYU", "EUR") or the market's where ISO has none (CNH, GGP, and the BCU's units UI,
 * UP, UR). `LocaleAtlas.Collection` shares its name with Kotlin's `Collection`: write it so, rather than importing it.
 */
object LocaleAtlas {
    /** This library's version, the package's (locale-atlas on npm, the Swift package). */
    const val VERSION: String = PACKAGE_VERSION

    /** Every region with a flag, its code in upper case, sorted: "AE", "AF", …, "EU", …, "ZW". */
    val regions: List<String> = REGIONS

    /**
     * A region's flag by its alpha-2 code (`R.drawable.locale_atlas_flag_uy` for "UY", "EU" too), or null when there is
     * none, and for an alpha-3 or numeric code (`country(code)?.flag` takes those).
     */
    @DrawableRes
    fun flag(region: String): Int? = FLAGS[region.uppercase(Locale.ROOT)]

    /** The flag of a currency's region ("UYU": Uruguay's, "EUR": the European Union's), or null when it has none. */
    @DrawableRes
    fun currencyFlag(code: String): Int? = currencyRegion(code)?.let(FLAGS::get)

    /**
     * A currency's region, the one whose flag it shows ("UYU": "UY", "EUR": "EU", "CNH": "CN"): its `flagRegion`,
     * wherever the package has that flag drawn. Null for a code this doesn't know, for one of several places (XAF,
     * XCD, XPF), for one of none (XDR, XAU, UI, UP, UR), and for one whose region has no flag yet. It reads the
     * library's small index, not the currencies' table.
     */
    fun currencyRegion(code: String): String? = Store.index.currencyFlags[code.uppercase(Locale.ROOT)]

    /** A country by its ISO 3166-1 code, alpha-2 ("UY"), alpha-3 ("URY") or numeric ("858"), in any case; null if unknown. */
    fun country(code: String): Country? = Store.country(code)

    /**
     * A country by a name of it: its name in any of the package's languages, one of its native names, or an alias
     * (Turkey, Czech Republic, UAE, "Korea, Republic of"), matched in any case, without accents, apostrophes or full
     * stops, with "St" for "Saint", "&" for "and", and without "the". Null for a name the package doesn't have, for a
     * name of two countries, and for a code: `country` takes codes. `countryNamed("Alemania")?.code` is "DE".
     */
    fun countryNamed(name: String): Country? = Store.countryNamed(name)

    /** Every country the package knows, sorted by code: the 249 of ISO 3166-1, XK, and the exceptionally reserved codes. */
    val countries: List<Country> get() = Store.countries

    /**
     * A currency by its alphabetic code, in any case ("UYU", "uyu", "UI"); null if unknown, and for a numeric code
     * ("858"), which `currencies.firstOrNull { it.numeric == "858" }` finds.
     */
    fun currency(code: String): Currency? = Store.currency(code)

    /** Every currency the package knows, sorted by code. */
    val currencies: List<Currency> get() = Store.currencies

    /** A collection by its id ("mercosur", in any case); null if the package doesn't have it. */
    fun collection(id: String): Collection? = id.lowercase(Locale.ROOT).let { lower -> Store.collections.firstOrNull { it.id == lower } }

    /** Every collection, in data/collections.json's order. */
    val collections: List<Collection> get() = Store.collections

    /** The day the collections were last checked against their sources ("2026-12-03"). */
    val collectionsAsOf: String get() = Store.index.collectionsAsOf

    /** The IANA time zone database release `Country.timezones` are from ("2026f"). */
    val tzdbVersion: String get() = Store.index.tzdb

    /**
     * The countries an app serves: the members of the collections it includes (or, with `include` left out, every
     * ISO 3166-1 country and Kosovo: all but the exceptionally reserved codes), less the members of those it excludes,
     * sorted by code. An empty `include` serves none, so a list built from settings that comes out empty serves nobody
     * rather than everybody. An id the package doesn't have throws IllegalArgumentException, never silently keeping or
     * dropping a country.
     */
    fun supported(include: List<String>? = null, exclude: List<String> = emptyList()): List<Country> {
        fun pick(ids: List<String>) = ids.map { id ->
            requireNotNull(collection(id)) { "locale-atlas: no collection \"$id\" (LocaleAtlas.collections lists them)" }
        }
        val excluded = pick(exclude).flatMap { it.members }.toSet()
        val base = if (include == null) {
            countries.filter { it.status != Country.Status.EXCEPTIONALLY_RESERVED }
        } else {
            pick(include).flatMap { it.members }.toSortedSet().mapNotNull(Store::country)
        }
        return base.filter { it.code !in excluded }
    }

    /** The languages the package names countries, currencies and collections in: BCP 47 tags, sorted. */
    val languages: List<String> get() = Store.index.languages

    /**
     * The language of `languages` that best serves someone who prefers `preferred` (BCP 47 tags, first preferred most):
     * the first one the package has, matched by its exact tag, then its script (zh-TW, zh-HK and zh-MO read Traditional
     * Chinese, the rest of Chinese Simplified; Cantonese, `yue`, Traditional), then its region, then the language alone
     * (es-UY → es, pt-PT → pt-BR); English when none matches. The web's and Swift's are the same steps.
     */
    fun language(preferred: List<String>): String = negotiate(preferred, languages)

    /**
     * The names in the user's language: the first of the device's languages, in order (`LocaleList.getDefault()`), the
     * package has; English if none. Matched once, and again only when those languages change. An app whose own
     * language differs from the device's (AppCompat's app locales) passes its own:
     * `names(AppCompatDelegate.getApplicationLocales().toLanguageTags().split(","))`.
     */
    fun names(): Names = Store.currentNames(userLanguages())

    /** The names in the language that best serves a BCP 47 tag ("es-UY" → es; English if none). */
    fun names(language: String): Names = names(listOf(language))

    /** The names in the language that best serves someone who prefers `preferred`, first preferred most. */
    fun names(preferred: List<String>): Names = Store.names(language(preferred))

    /** The user's languages, first preferred most: the device's (`LocaleList`), or the JVM's locale where there is none. */
    internal fun userLanguages(): List<String> = languagesOf({ LocaleList.getDefault().toLanguageTags() }, Locale.getDefault())

    /** `tags`' languages ("ja-JP,es-UY"), or `fallback`'s where it has none or there is no LocaleList (a plain JVM). */
    internal fun languagesOf(tags: () -> String?, fallback: Locale): List<String> {
        val list = try {
            tags().orEmpty().split(',').map(String::trim).filter(String::isNotEmpty)
        } catch (e: RuntimeException) {
            emptyList()
        }
        return list.ifEmpty { listOf(fallback.toLanguageTag()) }
    }

    /** A country, or a region ISO 3166-1 gives a code to. */
    data class Country(
        /** ISO 3166-1 alpha-2, upper case: "UY". */
        val code: String,
        /** ISO 3166-1 alpha-3: "URY"; null for XK and the exceptionally reserved codes. */
        val alpha3: String?,
        /** ISO 3166-1 numeric, three digits: "858", "076"; null where alpha3 is. */
        val numeric: String?,
        val status: Status,
        /** The continent it is on; null for UN. */
        val continent: Continent?,
        /** Its official languages, BCP 47 tags: ["es"]. */
        val languages: List<String>,
        /** The currencies in use there: ["UYU"]. */
        val currencies: List<String>,
        /** Its international calling codes, with the plus: ["+598"]. */
        val callingCodes: List<String>,
        /** Its internet country-code domain, with the dot: ".uy"; null where it has none of its own. */
        val tld: String?,
        /** The IANA time zones of the region ("America/Montevideo"); `tzdbVersion` says which release. */
        val timezones: List<String>,
        /** Its names in its own official languages. */
        val nativeNames: List<NativeName>,
    ) {
        /** The emoji flag: the code as two regional indicator symbols, "🇺🇾". */
        val emoji: String
            get() = code.map { String(Character.toChars(0x1F1E6 + (it - 'A'))) }.joinToString("")

        /** Its flag's drawable, or null when the package has none. */
        @get:DrawableRes
        val flag: Int?
            get() = FLAGS[code]

        /** Its name in the user's language, as `names()` gives it. To sort many by name, take `names()` once and ask it. */
        fun name(): String = names().country(code) ?: code

        /** Its name in a language, a BCP 47 tag matched as `language` does ("es-UY" → es). */
        fun name(language: String): String = names(language).country(code) ?: code

        /** Where ISO 3166-1 stands on a code. */
        enum class Status(val id: String) {
            /** Assigned to a country or territory: UY, AQ, PR. */
            OFFICIAL("official"),
            /** Not ISO's, but the one everybody uses: XK, Kosovo. */
            USER_ASSIGNED("user-assigned"),
            /** Reserved for a place or body that is not a country: EU, UN, AC, CP, DG, EA, IC, TA. */
            EXCEPTIONALLY_RESERVED("exceptionally-reserved"),
        }

        /** A continent, by the convention of seven. */
        enum class Continent(val id: String) {
            AFRICA("africa"), ANTARCTICA("antarctica"), ASIA("asia"), EUROPE("europe"),
            NORTH_AMERICA("north-america"), OCEANIA("oceania"), SOUTH_AMERICA("south-america"),
        }
    }

    /** A name in one of a place's own languages: NativeName("es", "Uruguay"). */
    data class NativeName(val lang: String, val name: String)

    /** A currency. */
    data class Currency(
        /** ISO 4217 alphabetic code, or the market's where ISO has none (CNH, GGP, UI): upper case. */
        val code: String,
        /** ISO 4217 numeric code, three digits: "858"; null for a code ISO has not given one. */
        val numeric: String?,
        /** Digits after the decimal point: 2 for UYU, 0 for JPY, 3 for KWD; null where ISO gives none (XAU, XDR). */
        val minorUnits: Int?,
        /** Whether the code is ISO 4217's. */
        val isIso: Boolean,
        /** What it is: a country's own, several places', a fund code, a metal, a local issue, a unit of account… */
        val kind: Kind,
        /** The ISO code a non-ISO one stands for: CNH → CNY, GGP → GBP, UI → UYI; null otherwise. */
        val isoEquivalent: String?,
        val symbols: Symbols,
        /** Its names in the languages of the places that use it. */
        val nativeNames: List<NativeName>,
        /**
         * The places where it is used or issued, sorted: every country that lists it among its `currencies`, and for a
         * fund code, a unit of account, a local issue or an offshore code, the country it belongs to.
         */
        val countries: List<String>,
        /**
         * The region whose flag stands for it, its issuer's ("USD": "US", "EUR": "EU"); null for one of several
         * places or none. `flag` is that region's drawable wherever the package has one.
         */
        val flagRegion: String?,
    ) {
        /** Its flag's drawable (its `flagRegion`'s), or null when the package has none: `currencyFlag(code)`. */
        @get:DrawableRes
        val flag: Int?
            get() = flagRegion?.let(FLAGS::get)

        /** Its name in the user's language, as `names()` gives it. */
        fun name(): String = names().currency(code) ?: code

        /** Its name in a language, a BCP 47 tag matched as `language` does. */
        fun name(language: String): String = names(language).currency(code) ?: code

        /** The three ways to write a currency, from the most to the least explicit. */
        data class Symbols(
            /** Its code, unambiguous anywhere: "USD". */
            val code: String,
            /** The symbol that tells it apart from others written alike: "US$", "$U", "CN¥"; the code where there is none. */
            val international: String,
            /** The symbol its own country writes, which may be another's too: "$", "¥", "€". */
            val local: String,
        )

        /** What a currency is. */
        enum class Kind(val id: String) {
            /** A country's own: UYU, USD. */
            NATIONAL("national"),
            /** Several places': EUR, XAF, XPF; or none's: XDR. */
            SUPRANATIONAL("supranational"),
            /** An index or fund code beside a national one: UYI, CLF, USN. */
            FUND("fund"),
            /** A troy ounce of a precious metal: XAU, XAG. */
            METAL("metal"),
            /** The offshore market's: CNH. */
            OFFSHORE("offshore"),
            /** A territory's notes at par with another's money: GGP, FOK, KID. */
            LOCAL_ISSUE("local-issue"),
            /** A unit of account a central bank quotes: UI, UP, UR. */
            UNIT_OF_ACCOUNT("unit-of-account"),
            /** Withdrawn, kept because the market still quotes it: HRK, BGN. */
            HISTORIC("historic"),
        }
    }

    /**
     * A named set of countries: a region (southern-cone, latin-america…), a bloc (mercosur, eu, eurozone…), or the
     * countries an authority sanctions. Sanctions change: `asOf` says when it was last checked. Treat them as a
     * starting point that a lawyer confirms, not as advice. Write it `LocaleAtlas.Collection`: imported bare, it hides
     * Kotlin's `Collection` in that file.
     */
    data class Collection(
        /** Its id, lower case and hyphenated: "latin-america". */
        val id: String,
        val kind: Kind,
        /** What puts a country in it, in a sentence (in English; its name in a language is `name(language)`). */
        val definition: String,
        /** Its members' codes, sorted. */
        val members: List<String>,
        val notes: List<String>,
        /** The day its members were last checked against its sources: "2026-12-03". */
        val asOf: String,
        val sources: List<String>,
        /** How often its members change: "stable" for a continent, more for a bloc or a sanctions list. */
        val volatility: String,
    ) {
        /** Its members as countries. */
        val countries: List<Country> get() = members.mapNotNull(Store::country)

        /** Its name in the user's language, as `names()` gives it. */
        fun name(): String = names().collection(id) ?: id

        /** Its name in a language, a BCP 47 tag matched as `language` does. */
        fun name(language: String): String = names(language).collection(id) ?: id

        /** What kind of collection it is. */
        enum class Kind(val id: String) {
            GEOGRAPHIC("geographic"), BLOC("bloc"), CURRENCY("currency"), SANCTIONS("sanctions"), OTHER("other"),
        }
    }

    /**
     * Countries', currencies' and collections' names in one language. Every language names every code: where one has
     * no name of its own for a code, it has English's.
     */
    class Names internal constructor(
        /** The language they are in: one of `languages`. */
        val language: String,
        private val countries: Map<String, String>,
        private val currencies: Map<String, String>,
        private val collections: Map<String, String>,
    ) {
        /**
         * A country's name by its alpha-2 code in any case ("UY" → "Uruguay", "EU" too); null for any other string. For
         * an alpha-3 or numeric code, ask `country(code)?.code` first.
         */
        fun country(code: String): String? = countries[code.uppercase(Locale.ROOT)]

        /** A currency's name by its code in any case ("UYU" → "peso uruguayo"); null for any other string. */
        fun currency(code: String): String? = currencies[code.uppercase(Locale.ROOT)]

        /** A collection's name by its id in any case ("mercosur" → "Mercosur"); null for any other string. */
        fun collection(id: String): String? = collections[id.lowercase(Locale.ROOT)]
    }

    /**
     * What a country's name is matched by: `countryNamed` looks up this key of what it is given in the index
     * scripts/data.ts makes of the same key of every name. The web's `nameKey` and Swift's `LocaleAtlas.nameKey` take the
     * same steps, and test/golden.json checks that the three answer alike:
     *
     * 0. U+00B4 (an acute accent written as an apostrophe) becomes U+0027;
     * 1. Unicode NFKD (fullwidth letters become plain ones, ligatures letters, accents combining marks);
     * 2. lower case, the same in every locale (`lowercase(Locale.ROOT)`);
     * 3. every combining mark (general category M) goes, after lower-casing, so İ's dot goes too;
     * 4. final sigma (ς) becomes σ;
     * 5. apostrophes (' ‘ ’ ʼ ʻ `), full stops and the joiners U+200C and U+200D go: "U.S.A." is "usa", "Côte d'Ivoire"
     *    "cote divoire", "Oʻzbekiston" "ozbekiston";
     * 6. & becomes " and ";
     * 7. every run of what is neither a letter nor a number (general categories L and N) becomes one space, and the
     *    spaces at either end go;
     * 8. of the words, every "the" goes, "st" becomes "saint" and "ste" "sainte".
     *
     * "" for a name with no letters or numbers, which matches nothing. It works on code points, not UTF-16 units.
     */
    internal fun nameKey(name: String): String {
        val lower = Normalizer.normalize(name.replace('\u00B4', '\''), Normalizer.Form.NFKD).lowercase(Locale.ROOT)
        val words = mutableListOf<String>()
        val word = StringBuilder()
        fun end() {
            if (word.isNotEmpty()) words.add(word.toString())
            word.setLength(0)
        }
        var i = 0
        while (i < lower.length) {
            val cp = lower.codePointAt(i)
            i += Character.charCount(cp)
            // Steps 3 to 7, each code point on its own: ʼ and ʻ are letters (Lm), so they go before letters are kept.
            val type = Character.getType(cp)
            when {
                type == Character.NON_SPACING_MARK.toInt() || type == Character.COMBINING_SPACING_MARK.toInt() ||
                    type == Character.ENCLOSING_MARK.toInt() -> {}
                cp == 0x3C2 -> word.appendCodePoint(0x3C3)
                cp == 0x27 || cp == 0x2018 || cp == 0x2019 || cp == 0x2BC || cp == 0x2BB || cp == 0x60 || cp == 0x2E ||
                    cp == 0x200C || cp == 0x200D -> {}
                cp == 0x26 -> {
                    end()
                    words.add("and")
                }
                type in LETTERS_AND_NUMBERS -> word.appendCodePoint(cp)
                else -> end()
            }
        }
        end()
        return words.filter { it != "the" }.joinToString(" ") { if (it == "st") "saint" else if (it == "ste") "sainte" else it }
    }

    private val LETTERS_AND_NUMBERS = setOf(
        Character.UPPERCASE_LETTER, Character.LOWERCASE_LETTER, Character.TITLECASE_LETTER, Character.MODIFIER_LETTER,
        Character.OTHER_LETTER, Character.DECIMAL_DIGIT_NUMBER, Character.LETTER_NUMBER, Character.OTHER_NUMBER,
    ).map { it.toInt() }.toSet()

    private val letters = Regex("[A-Za-z]+")

    internal fun negotiate(preferred: List<String>, available: List<String>): String {
        fun subtags(tag: String) = tag.replace('_', '-').split('-')
        for (raw in preferred) {
            val parts = subtags(raw)
            var lang = parts[0].lowercase(Locale.ROOT)
            if (lang.length !in 2..3 || !letters.matches(lang)) continue
            available.firstOrNull { it.lowercase(Locale.ROOT) == parts.joinToString("-").lowercase(Locale.ROOT) }?.let { return it }
            val rest = parts.drop(1)
            var script = rest.firstOrNull { it.length == 4 && letters.matches(it) }?.lowercase(Locale.ROOT)
            val region = rest.firstOrNull { (it.length == 2 && letters.matches(it)) || (it.length == 3 && it.all(Char::isDigit)) }
                ?.uppercase(Locale.ROOT)
            // Chinese by another name: Mandarin, and Cantonese, read Traditional unless written otherwise or in China.
            if (lang == "yue" && script == null) script = if (region == "CN") "hans" else "hant"
            if (lang == "yue" || lang == "cmn") lang = "zh"
            val same = available.filter { subtags(it)[0].lowercase(Locale.ROOT) == lang }
            if (same.isEmpty()) continue
            if (lang == "zh" && script == null) script = if (region in setOf("TW", "HK", "MO")) "hant" else "hans"
            fun by(test: (String) -> Boolean) = same.firstOrNull { subtags(it).drop(1).any(test) }
            script?.let { s -> by { it.lowercase(Locale.ROOT) == s } }?.let { return it }
            region?.let { r -> by { it.uppercase(Locale.ROOT) == r } }?.let { return it }
            same.firstOrNull { subtags(it).size == 1 }?.let { return it }
            return same[0]
        }
        return if ("en" in available) "en" else available.firstOrNull() ?: "en"
    }
}
