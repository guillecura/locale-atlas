package io.localeatlas

import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import org.json.JSONArray
import org.json.JSONObject

/**
 * The library's data: JSON among its Java resources (io/localeatlas/data/, written by scripts/data.ts from data/),
 * parsed with org.json, the platform's own, the first time something asks for it.
 */
internal object Store {
    private fun read(path: String): String =
        (Store::class.java.getResourceAsStream("/io/localeatlas/data/$path") ?: error("locale-atlas: $path is not in the library"))
            .use { String(it.readBytes(), Charsets.UTF_8) }

    private fun JSONObject.text(key: String): String? = if (isNull(key)) null else getString(key)
    private fun JSONArray.strings(): List<String> = List(length()) { getString(it) }
    private fun JSONObject.strings(key: String): List<String> = getJSONArray(key).strings()
    private fun JSONObject.natives(): List<LocaleAtlas.NativeName> = getJSONArray("nativeNames").let { a ->
        List(a.length()) { a.getJSONObject(it).let { n -> LocaleAtlas.NativeName(n.getString("lang"), n.getString("name")) } }
    }
    private fun JSONObject.keyList(): List<String> = keys().asSequence().toList().sorted()

    /** What every lookup but a record's needs: small, so a flag never parses the countries' or currencies' tables. */
    class Index(val tzdb: String, val collectionsAsOf: String, val languages: List<String>, val currencyFlags: Map<String, String>)

    val index: Index by lazy {
        val o = JSONObject(read("index.json"))
        val flags = o.getJSONObject("currencyFlags")
        Index(o.getString("tzdb"), o.getString("collectionsAsOf"), o.strings("languages"), flags.keyList().associateWith(flags::getString))
    }

    val countries: List<LocaleAtlas.Country> by lazy {
        val all = JSONObject(read("countries.json"))
        val statuses = LocaleAtlas.Country.Status.entries.associateBy { it.id }
        val continents = LocaleAtlas.Country.Continent.entries.associateBy { it.id }
        all.keyList().map { code ->
            val o = all.getJSONObject(code)
            LocaleAtlas.Country(
                code = code,
                alpha3 = o.text("alpha3"),
                numeric = o.text("numeric"),
                status = statuses.getValue(o.getString("status")),
                continent = o.text("continent")?.let(continents::getValue),
                languages = o.strings("languages"),
                currencies = o.strings("currencies"),
                callingCodes = o.strings("callingCodes"),
                tld = o.text("tld"),
                timezones = o.strings("timezones"),
                nativeNames = o.natives(),
            )
        }
    }

    private val byCode by lazy { countries.associateBy { it.code } }
    private val byAlpha3 by lazy { countries.filter { it.alpha3 != null }.associateBy { it.alpha3!! } }
    private val byNumeric by lazy { countries.filter { it.numeric != null }.associateBy { it.numeric!! } }
    private val two = Regex("[A-Za-z]{2}")
    private val three = Regex("[A-Za-z]{3}")
    private val digits = Regex("[0-9]{3}")

    fun country(code: String): LocaleAtlas.Country? = when {
        two.matches(code) -> byCode[code.uppercase(Locale.ROOT)]
        three.matches(code) -> byAlpha3[code.uppercase(Locale.ROOT)]
        digits.matches(code) -> byNumeric[code]
        else -> null
    }

    val currencies: List<LocaleAtlas.Currency> by lazy {
        val all = JSONObject(read("currencies.json"))
        val kinds = LocaleAtlas.Currency.Kind.entries.associateBy { it.id }
        all.keyList().map { code ->
            val o = all.getJSONObject(code)
            val symbols = o.getJSONObject("symbols")
            LocaleAtlas.Currency(
                code = code,
                numeric = o.text("numeric"),
                minorUnits = if (o.isNull("minorUnits")) null else o.getInt("minorUnits"),
                isIso = o.getBoolean("iso"),
                kind = kinds.getValue(o.getString("kind")),
                isoEquivalent = o.text("isoEquivalent"),
                symbols = LocaleAtlas.Currency.Symbols(code, symbols.getString("international"), symbols.getString("local")),
                nativeNames = o.natives(),
                countries = o.strings("countries"),
                flagRegion = o.text("flag"),
            )
        }
    }

    private val currencyByCode by lazy { currencies.associateBy { it.code } }
    private val currencyCode = Regex("[A-Za-z]{2,3}")

    fun currency(code: String): LocaleAtlas.Currency? =
        if (currencyCode.matches(code)) currencyByCode[code.uppercase(Locale.ROOT)] else null

    val collections: List<LocaleAtlas.Collection> by lazy {
        val all = JSONArray(read("collections.json"))
        val kinds = LocaleAtlas.Collection.Kind.entries.associateBy { it.id }
        List(all.length()) { i ->
            val o = all.getJSONObject(i)
            LocaleAtlas.Collection(
                id = o.getString("id"),
                kind = kinds.getValue(o.getString("kind")),
                definition = o.getString("definition"),
                members = o.strings("members"),
                notes = o.strings("notes"),
                asOf = o.getString("asOf"),
                sources = o.strings("sources"),
                volatility = o.getString("volatility"),
            )
        }
    }

    private val names = ConcurrentHashMap<String, LocaleAtlas.Names>()

    fun names(language: String): LocaleAtlas.Names = names.getOrPut(language) {
        val o = JSONObject(read("names/$language.json"))
        fun table(key: String) = o.getJSONObject(key).let { t -> t.keyList().associateWith { t.getString(it) } }
        LocaleAtlas.Names(language, table("countries"), table("currencies"), table("collections"))
    }

    /** `LocaleAtlas.names()`: matched once for the user's languages, and again only when they change. */
    @Volatile private var current: Pair<List<String>, LocaleAtlas.Names>? = null

    fun currentNames(preferred: List<String>): LocaleAtlas.Names =
        current?.takeIf { it.first == preferred }?.second ?: LocaleAtlas.names(preferred).also { current = preferred to it }
}
