package io.localeatlas

import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * The library's data: JSON among its Java resources (io/localeatlas/data/, written by scripts/data.ts from data/),
 * read with the library's own reader (Json) the first time something asks for it, so nothing from the platform is
 * needed: an app's local unit tests read it too.
 */
internal object Store {
    /** A resource, parsed: it must be UTF-8 and JSON throughout, or it throws rather than answers wrong. */
    private fun read(path: String): Any? {
        val bytes = (Store::class.java.getResourceAsStream("/io/localeatlas/data/$path") ?: error("locale-atlas: $path is not in the library"))
            .use { it.readBytes() }
        val text = try {
            Charsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString()
        } catch (e: CharacterCodingException) {
            error("locale-atlas: $path is not UTF-8")
        }
        return Json.parse(text, path)
    }

    private fun Map<String, Any?>.need(key: String): Any? = if (containsKey(key)) get(key) else error("locale-atlas: no \"$key\" in the data")
    /** A field that may not apply: null when it is null or left out. */
    private fun Map<String, Any?>.text(key: String): String? = get(key)?.let(Json::string)
    private fun Map<String, Any?>.string(key: String): String = Json.string(need(key))
    private fun Map<String, Any?>.obj(key: String): Map<String, Any?> = Json.obj(need(key))
    private fun Map<String, Any?>.strings(key: String): List<String> = Json.array(need(key)).map(Json::string)
    private fun Map<String, Any?>.natives(): List<LocaleAtlas.NativeName> =
        Json.array(need("nativeNames")).map { Json.obj(it).let { n -> LocaleAtlas.NativeName(n.string("lang"), n.string("name")) } }
    /** An object of strings, by its keys in order. */
    private fun Map<String, Any?>.table(): Map<String, String> = keys.sorted().associateWith { string(it) }

    /** What every lookup but a record's needs: small, so a flag never parses the countries' or currencies' tables. */
    class Index(val tzdb: String, val collectionsAsOf: String, val languages: List<String>, val currencyFlags: Map<String, String>)

    val index: Index by lazy {
        val o = Json.obj(read("index.json"))
        Index(o.string("tzdb"), o.string("collectionsAsOf"), o.strings("languages"), o.obj("currencyFlags").table())
    }

    val countries: List<LocaleAtlas.Country> by lazy {
        val all = Json.obj(read("countries.json"))
        val statuses = LocaleAtlas.Country.Status.entries.associateBy { it.id }
        val continents = LocaleAtlas.Country.Continent.entries.associateBy { it.id }
        all.keys.sorted().map { code ->
            val o = all.obj(code)
            LocaleAtlas.Country(
                code = code,
                alpha3 = o.text("alpha3"),
                numeric = o.text("numeric"),
                status = statuses.getValue(o.string("status")),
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

    /** Each name's key (`LocaleAtlas.nameKey`) → the code of the country it names: read the first time a name is asked. */
    private val named: Map<String, String> by lazy {
        Json.obj(read("named.json")).mapValues { Json.string(it.value) }
    }

    fun countryNamed(name: String): LocaleAtlas.Country? =
        LocaleAtlas.nameKey(name).takeIf { it.isNotEmpty() }?.let(named::get)?.let(byCode::get)

    val currencies: List<LocaleAtlas.Currency> by lazy {
        val all = Json.obj(read("currencies.json"))
        val kinds = LocaleAtlas.Currency.Kind.entries.associateBy { it.id }
        all.keys.sorted().map { code ->
            val o = all.obj(code)
            val symbols = o.obj("symbols")
            LocaleAtlas.Currency(
                code = code,
                numeric = o.text("numeric"),
                minorUnits = o["minorUnits"]?.let(Json::int),
                isIso = Json.boolean(o.need("iso")),
                kind = kinds.getValue(o.string("kind")),
                isoEquivalent = o.text("isoEquivalent"),
                symbols = LocaleAtlas.Currency.Symbols(code, symbols.string("international"), symbols.string("local")),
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
        val kinds = LocaleAtlas.Collection.Kind.entries.associateBy { it.id }
        Json.array(read("collections.json")).map { item ->
            val o = Json.obj(item)
            LocaleAtlas.Collection(
                id = o.string("id"),
                kind = kinds.getValue(o.string("kind")),
                definition = o.string("definition"),
                members = o.strings("members"),
                notes = o.strings("notes"),
                asOf = o.string("asOf"),
                sources = o.strings("sources"),
                volatility = o.string("volatility"),
            )
        }
    }

    private val names = ConcurrentHashMap<String, LocaleAtlas.Names>()

    fun names(language: String): LocaleAtlas.Names = names.getOrPut(language) {
        val o = Json.obj(read("names/$language.json"))
        LocaleAtlas.Names(language, o.obj("countries").table(), o.obj("currencies").table(), o.obj("collections").table())
    }

    /** `LocaleAtlas.names()`: matched once for the user's languages, and again only when they change. */
    @Volatile private var current: Pair<List<String>, LocaleAtlas.Names>? = null

    fun currentNames(preferred: List<String>): LocaleAtlas.Names =
        current?.takeIf { it.first == preferred }?.second ?: LocaleAtlas.names(preferred).also { current = preferred to it }
}
